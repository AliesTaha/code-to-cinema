// city.js (v11 r3 open2). THE SYSTEM `city`: ROBOTLAND. The wall of ten thousand lit slits (the same white as the Register's pins) and his dark window in it, the
// plinth with THE GATE and a throat for every file, the yard's wet slab and what is painted on it, the two searchlight towers and the four sodium masts, and THE FILES:
// 2,300 white candidates and more in fifty single files, black units beside them, marching the film's own march; the two heads that turn to the fly.
// Contract: lab/v11/open2/BIBLE.md (9.1, 9.2 `city`, B.1.6). Hand-over: lab/v11/open2/city/README.md; what was decided where the bible is silent: lab/v11/open2/city/DECISIONS.md.
//
//   export async function createCity(rig) -> { group, update(ts, ctx, cam), frame(t, cam), stats(), ... }
//
// The parts (src/open2/city/*):
//   light.js    the light table as uniforms and the shading every hard surface here uses (no three.js light loop: bible, section 6)
//   wall.js     the skin: ONE surface with every window drawn in it, band-limited at any distance
//   windows.js  the windows the lens comes near, real (casing, lattice, panes, drops), and HIS WINDOW from outside
//   plinth.js   the plinth, the gate, the throats, the parapet, the aircraft lamp
//   yard.js     the slab (the film's mirror floor, on from frame 100 to 190) and the paint
//   towers.js   towers, searchlights, masts
//   files.js    the crowd; march.js: the film's march, carried
//   heads.js    the two that turn
// NOTHING OF THIS SYSTEM IS DRAWN BEFORE FRAME 70 (bible B.1.7): everything stands in `body`, whose `visible` follows the frame (rig.city.body: whoever captures
// the place earlier and wants robotland in the capture sets body.visible = true round it; update() puts it back).
// Test switches: ?k={"o2":{"city":{"noFiles":1,"noMirror":1,"noNear":1,"level":0,"seenFrom":0}}}
import * as THREE from 'three';
import { WALL, HERO, YARD, O2_ORIGIN } from './map.js';
import { cityLights } from './city/light.js';
import { citySurface, cityGlow } from './city/surface.js';
import { createWallSkin } from './city/wall.js';
import { createPlinth, fileLines, PORTAL } from './city/plinth.js';
import { createTowers } from './city/towers.js';
import { createYard, fallbackEnv, captureYardEnv, MIRROR } from './city/yard.js';
import { createFiles, FILES } from './city/files.js';
import { createWindows, NEAR } from './city/windows.js';
import { createHeads, HEADS } from './city/heads.js';
import { createMarks } from './city/marks.js';
import { loadSet, paneTexture, noiseTexture } from '../world/cell.js';
import { cellsTexture, lampsAt, cell as cellOf } from './city/plan.js';

export const SEEN_FROM = 70, YARD_OFF = 190;
const V = a => new THREE.Vector3(a[0], a[1], a[2]);

export async function createCity(rig) {
  const t0 = performance.now(), group = new THREE.Group(); group.name = 'open2-city'; const body = new THREE.Group(); body.name = 'open2-city-body'; group.add(body);
  const K = (rig.K && rig.K.o2 && rig.K.o2.city) || {}, renderer = rig.engine.renderer, aniso = renderer.capabilities.getMaxAnisotropy(), seenFrom = K.seenFrom ?? SEEN_FROM;
  // (of the set of stains only the colour is used: its two other maps are not loaded)
  const one = url => new THREE.TextureLoader().loadAsync(url).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = THREE.SRGBColorSpace; return { map: t }; });
  const [layers, stain, ribbed, floorSet, plate] = await Promise.all([loadSet('concrete_layers_02', 2, aniso), one('/assets/textures/concrete_wall_006/concrete_wall_006_diff_2k.jpg'), loadSet('concrete', 4, aniso), loadSet('concrete_floor_worn_001', 3, aniso), loadSet('metal_plate_02', 2, aniso)]);
  const noise = noiseTexture(256), textures = [['concrete_layers_02', 2048, 2048, 3], ['concrete_wall_006', 2048, 2048, 1], ['concrete', 2048, 2048, 3], ['concrete_floor_worn_001', 2048, 2048, 3], ['metal_plate_02', 2048, 2048, 3], ['noise', 256, 256, 1]];
  // the panes: four of the cell scene's own pane pictures side by side
  const pane = (() => { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640; const g = cv.getContext('2d'); [5, 11, 23, 37].forEach((s, i) => { const t = paneTexture(s); g.drawImage(t.image, i * 256, 0); t.dispose(); });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; textures.push(['panes', 1024, 640, 1]); return t; })();
  const L = cityLights(), T0 = rig.lightsAt(seenFrom); L.set(T0, seenFrom); if (K.level !== undefined) L.uniforms.uCityLevel.value = K.level;
  // (`low`: what stands on the ground or in the plinth. From frame YARD_OFF the lens is on the wall's face, 14 m up and more, looking up it or down it at his
  //  window: nothing of the ground can be in the frame, and the cell's own passes (its mirror floor, its probe's six faces, its shadow) would each draw it again)
  const env = rig.env || fallbackEnv(renderer), low = []; let tris = 0, calls = 0, ground = false; const add = (o, n = 0) => { body.add(o); tris += n; calls++; if (ground) low.push(o); return o; };
  // ---- the wall: its skin (face and wings), the plinth with the gate and the throats, the parapet ----
  const cellsInfo = cellsTexture(), cells = new THREE.DataTexture(cellsInfo.data, cellsInfo.width, cellsInfo.height, THREE.RGBAFormat, THREE.UnsignedByteType); cells.minFilter = cells.magFilter = THREE.NearestFilter; cells.generateMipmaps = false; cells.needsUpdate = true; textures.push(['cells', cellsInfo.width, cellsInfo.height, 1]);
  const skin = createWallSkin(L, { A: layers, B: stain, pane, noise, cells, cellsInfo }); for (const m of skin.meshes) add(m); tris += skin.triangles; skin.material.uniforms.uNear.value.set(NEAR.i0, NEAR.i1, NEAR.k0, NEAR.k1);
  ground = true;
  const gateRad = [T0.gate.color[0] * T0.gate.glow, T0.gate.color[1] * T0.gate.glow, T0.gate.color[2] * T0.gate.glow], pl = createPlinth(gateRad);
  const concrete = citySurface(L, { set: ribbed, tile: 4, tint: [0.165, 0.170, 0.180], wet: 0.8, noise, streak: 5, rust: 0.08, mean: 0.42, sat: 0.15 });
  { const m = add(new THREE.Mesh(pl.solid, concrete), pl.triangles); m.name = 'open2-city-plinth'; m.castShadow = true; add(pl.tunnels); add(pl.mist); add(pl.lamp);
    const mk = await createMarks(L, pl.openings, PORTAL.front); add(mk.mesh, mk.triangles); textures.push(mk.texture); }
  // ---- towers, searchlights, masts ----
  const tw = createTowers(), steel = citySurface(L, { set: plate, tile: 2, tint: [0.050, 0.052, 0.056], rough: 0.9, wet: 0.9, metal: 0.55, noise, streak: 4, rust: 0.55, mean: 0.45 });
  { const m = add(new THREE.Mesh(tw.steel, steel), tw.triangles); m.name = 'open2-city-iron'; m.castShadow = true;
    const sod = T0.masts[0]; add(new THREE.Mesh(tw.sodium, cityGlow([sod.color[0] * sod.glow, sod.color[1] * sod.glow, sod.color[2] * sod.glow], { side: THREE.DoubleSide }))).name = 'open2-city-mast-glass';
    add(new THREE.Mesh(tw.cabin, cityGlow([0.84 * 2.2, 0.92 * 2.2, 2.2], { side: THREE.DoubleSide }))).name = 'open2-city-cabin-glass'; }
  const search = tw.search.map((s, i) => { const g = new THREE.Group(), inner = new THREE.Group(), S = T0.search[i]; inner.rotation.y = Math.PI; g.position.set(s.at[0], s.at[1], s.at[2]); g.name = 'open2-city-searchlight-' + i;
    inner.add(new THREE.Mesh(s.steel, steel), new THREE.Mesh(s.glass, cityGlow([S.color[0] * S.glow, S.color[1] * S.glow, S.color[2] * S.glow], { side: THREE.DoubleSide }))); g.add(inner); add(g, 400); return g; });
  ground = false;
  // ---- the windows the lens comes near, real; his window from outside ----
  const winSteel = citySurface(L, { set: plate, tile: 1.3, tint: [0.034, 0.036, 0.040], rough: 0.85, wet: 0.9, metal: 0.4, noise, streak: 1.4, rust: 0.45, mean: 0.45 });
  const win = createWindows(L, { pane, noise }, winSteel); add(win.group, win.triangles); calls += win.drawCalls;
  // ---- the yard ----
  ground = true;
  const yard = createYard(rig, L, { floor: floorSet, noise }, env); add(yard.group, 4);
  // ---- the files ----
  const files = K.noFiles ? null : await createFiles(rig, { env, shadows: !K.noShadow }); if (files) add(files.group);
  // ---- the two heads that turn, and the six round them that are real while the lens is over them ----
  const heads = files && !K.noHeads ? await createHeads(rig, files, env) : null; if (heads) add(heads.group);
  // what the slab holds while its mirror is off: the wall of lights and the night, from the middle of the yard (the fixed things only, under frame 90's table)
  if (!K.noYardEnv) { L.set(rig.lightsAt(90), 90); skin.material.uniforms.uWin.value.set(T0.windows.color[0], T0.windows.color[1], T0.windows.color[2]).multiplyScalar(T0.windows.radiance);
    const tE = performance.now(); yard.setEnv(captureYardEnv(renderer, body, [yard.group, win.near, ...(files ? [files.group] : []), ...(heads ? [heads.group] : [])], [0, 0.6, 34], fileLines())); L.set(T0, seenFrom); console.log(`[open2] city: the slab's environment taken in ${Math.round(performance.now() - tE)} ms`); }
  body.visible = false;
  const _w = new THREE.Vector3(), lampCol = new THREE.Color();
  console.log(`[open2] city built in ${Math.round(performance.now() - t0)} ms`);
  return { group, body, seenFrom, lights: L, files, heads, yard, skin, windows: win, lines: fileLines(), portal: PORTAL, mirror: MIRROR, march: FILES, near: NEAR, headsPlan: HEADS,
    /** what of this system shines at a frame: [{ kind, pos, r, radiance }] (the gate, the throats, the masts' floods, the searchlights, the cabins, the aircraft lamp); cellAt(i, k).lit: a window */
    lampsAt: f => lampsAt(rig.lightsAt(f)), cellAt: cellOf,
    update(ts, ctx, cam) { const f = rig.frameOf(ts), on = f >= seenFrom - 1e-6 && f <= 241; body.visible = on; if (!on) { yard.floor.params.enabled = false; return; }
      const T = rig.lightsAt(f); L.set(T, f); skin.material.uniforms.uTime.value = f / 24; skin.material.uniforms.uWin.value.set(T.windows.color[0], T.windows.color[1], T.windows.color[2]).multiplyScalar(T.windows.radiance);
      search.forEach((g, i) => { const to = T.search[i].to; _w.set(to[0] + O2_ORIGIN[0], to[1] + O2_ORIGIN[1], to[2] + O2_ORIGIN[2]); g.lookAt(_w); });
      { const A = T.aircraft, k = A.glow * A.level; pl.lamp.material.color.setRGB(A.color[0] * k, A.color[1] * k, A.color[2] * k); }
      skin.material.uniforms.uNearW.value = K.noNear ? (win.near.visible = false, win.paneMat.uniforms.uNearW.value = 0, 0) : win.update(cam.pos[2], ctx.rand(141));
      const lowOn = f < YARD_OFF; for (const o of low) o.visible = lowOn;
      if (!lowOn) { yard.floor.params.enabled = false; return; }
      yard.update(ts, ctx, f); if (K.noMirror) yard.floor.params.enabled = false;
      if (heads) { const hon = heads.shown(f, ctx.rand(142)); for (const k of heads.keys) { if (hon) files.hidden.add(k); else files.hidden.delete(k); } heads.update(ts, ctx, f, cam.pos, hon); }
      // (the crowd is placed at the quarter frame the sub-frame is in, three times a frame at most, and carried on from there in its shader: files.js)
      if (files) files.update(ts, ctx, f, rig.engine.camera, yard.floor.params.enabled ? O2_ORIGIN[1] : undefined, Math.floor(f * 4 + 1e-7) / 4); },
    frame(t, cam) {},
    stats: () => { const fs = files ? files.stats() : { figures: 0, triangles: 0, drawCalls: 0 }, hs = heads ? heads.stats() : { units: 0, triangles: 0 };
      return { triangles: Math.round(tris + fs.triangles), drawCalls: calls + fs.drawCalls, textures, lights: 0, shadowMaps: 0, figures: fs.figures, crowd: fs.view, real: hs.units, realTriangles: hs.triangles, fixedTriangles: Math.round(tris) }; } };
}
