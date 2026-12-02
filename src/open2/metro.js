// metro.js (v11 r3 open2, Amendment A of the bible). THE SYSTEM `metro`: THE CITY THAT DOES NOT MOVE. A machine city of the review, round and over the yard and
// on and beyond the wall: the sky-bridge with THE EYE on it, the elevated rail and its dock of stored units, a city on stilts either side of the yard (rack
// halls, blocks, cooling plant, tanks, masts, cranes), the two great screens of the map, service rails, catwalks and ducts on the wall's face, the skyline.
// Contract: lab/v11/open2/BIBLE.md (Amendment A, A.1 and 9.1). Hand-over: lab/v11/open2/metro/README.md. What other systems may read: lab/v11/open2/metro/DECISIONS.md.
//
//   export async function createMetro(rig) -> { group, update(ts, ctx, cam), frame(t, cam), stats(), body, seenFrom,
//       plan, rail, bridge, dock, wall, screens, work, solids, railAt(x), roadAt(x, lane), wallRailAt(i, y), catwalkAt(j, x), inSolid(p, pad), lampsAt(frame) }
//
// How it is made (src/open2/metro/):
//   plan.js      where everything stands, as numbers and pure functions (no three.js: tools load it in node)
//   kit.js       a builder that pushes steel and concrete, quad by quad, into a few big vertex arrays (one mesh a region)
//   mat.js       ONE material for all of it: it takes the light table as uniforms (no three.js light loop), wets and rusts every surface, cuts gratings and mesh
//   lamps.js     the city's own lamps: shining glass, light baked into the vertices round them, glow cards in rig.late, glints on wet steel
//   bridge.js rail.js wallface.js ranks.js     the things themselves
//   screens.js   the great screens: the hall's own telescreen (its eye, its board, its type), in white phosphor
// It makes no light and no shadow map. It uses no ctx.rand dimension (gratings are cut by ctx.sample). Test switches: ?k={"o2":{"metro":{...}}}:
//   noTex (flat grey for the two texture sets), only: "bridge,rail,dock,wall,right,left,sky,screens" (some parts only), noGlow, noScreens, noSteam, noDrips, noShadow,
//   dark: "4.5,22.5" (the bridge's work lamps at these x are out), hall: "x,z,yaw" (THE HALL from outside, at a place of the test's choosing), always (no cull).
// ROUND 2 (30 Nov, after the critic: lab/v11/open2/metro/critic/CRITIC_1.md; the hand-over's first section says what was found and what was done):
//   over.js      THE CITY INTO THE LENS'S CONE: the store line (a second, higher crossing with hanging units), the rack on the crane's hook, the store tower, yard control,
//                the second dock, the files' number plates
//   unit.js      the stored unit is the film's own android now, baked once into a static mesh
//   pools.js     what the lamps and the eye throw on the yard, the helmets, the files (additive, in rig.late)
//   more switches: noPools, noEyeWash, poolGain, eyeGain, glowSigma (0.024), thin (the least size of a lamp's glass in pixels: 4.5; 0 = as built), veil (a multiplier on the screens' veils), kitUnits (the kit figure),
//   noOrder (the regions drawn in the order they were made, as in round 1: the same picture, more of it shaded twice),
//   noOwnJit (a lamp's glass takes the engine's sub-pixel offset again: metro/mat.js ownJitter),
//   noOver: "high,rack,stack,ctrl,dock2,plates" (leave some of round 2's things out)
// Bible B.1.7: it DRAWS NOTHING before frame SEEN_FROM (the lens is at the Register and looks away from the city until the saccade): its meshes are in one inner
// group whose `visible` follows the frame (the outer group's `visible` is the place's: ?k={"o2only":...}), its things of light in rig.late with it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CITY, WALL } from './map.js';
import { UHD } from '../engine/uhd.js';
import { Geo } from './metro/kit.js';
import { metroMaterial, signMaterial, setLights, ownJitter, loadTextures, NP } from './metro/mat.js';
import { Signs } from './metro/signs.js';
import { Lamps, bake, makeGlows, COL } from './metro/lamps.js';
import { buildBridge } from './metro/bridge.js';
import { buildRail, buildDock } from './metro/rail.js';
import { buildWallFace } from './metro/wallface.js';
import { buildRanks, buildSkyline, STEAM, DECK } from './metro/ranks.js';
import { makeSteam, makeDrips } from './metro/wet.js';
import { makeScreens } from './metro/screens.js';
import { buildHall } from './metro/hall.js';
import { PLAN, BRIDGE, RAIL, DOCK, WALLFACE, SCREENS, WORK, SOLIDS, HIGH, RACK, STACK, CTRL, DOCK2, railAt, roadAt, wallRailAt, catwalkAt, inSolid } from './metro/plan.js';
import { buildHighLine, buildRack, buildStack, buildControl, buildDock2, buildPlates, buildVents, OVER } from './metro/over.js';
import { loadUnits, UNITS } from './metro/unit.js';
import { makePools } from './metro/pools.js';

// where the work lamps hang under the bridge and the tubes under the viaduct (x). They are placed so that none stands over or behind a head of the hero file
// or of the two that turn, as the lens sees them from frame 129 to 176 (lab/v11/open2/metro/tools/heads.mjs prints the table).
// lab/v11/open2/metro/tools/columns.mjs: while the lens hangs over the two heads that turn (139 to 145), the column over the white one sweeps the bridge's lamp line from
// x = 6.5 to 22.8 and the rail's from 10.7 to 37, the black one's from -12.3 to -21.6 and from -19.4 to -35.4. So two of the bridge's work lamps hang there DARK
// (bridgeOut: their lamps have failed), and the rail has no tube at 15, 21, -21 (one more test switch: ?k={"o2":{"metro":{"dark":"4.5,22.5"}}} puts others out).
export const LAMPX = { bridge: [-85.5, -76.5, -67.5, -58.5, -49.5, -40.5, -31.5, -22.5, -13.5, -4.5, 4.5, 13.5, 22.5, 31.5, 40.5, 49.5, 58.5, 67.5, 76.5, 85.5], bridgeOut: [-13.5, 13.5], bridgeIn: [-72, -54, -36, 36, 54, 72],
  rail: [-75, -69, -57, -51, -39, -33, -15, -3, 3, 33, 39, 51, 57, 69, 75] };

/** the first frame of the flight in which anything of `metro` can be in the picture (the saccade begins at 68 and the lens first looks north of east at 71) */
export const SEEN_FROM = 70;

export async function createMetro(rig) {
  const K = (rig.K && rig.K.o2 && rig.K.o2.metro) || {}, t0 = performance.now(), only = K.only ? String(K.only).split(',') : null, on = n => !only || only.includes(n);
  const group = new THREE.Group(); group.name = 'open2-metro'; const lamps = new Lamps(); STEAM.length = 0; OVER.drips.length = 0; OVER.steam.length = 0; UNITS.lod.fill(0); UNITS.hang = 0;
  const noOver = K.noOver ? String(K.noOver).split(',') : [], over = n => !noOver.includes(n) && on('over');
  await loadUnits(K);      // (the film's android, baked for the racks: the page only; in node the kit figure stands in)
  // THE EYE's lit face lights the steel round it (baked: lamps.js bake, the fourth number) and the yard before it (pools.js)
  const EYE = SCREENS[2], eyeArea = { p: EYE.at, n: EYE.n, w: EYE.w, h: EYE.h, rad: 25, reach: 34 }; lamps.addArea(eyeArea);
  const tex = K.noTex ? {} : await loadTextures(rig.engine && rig.engine.renderer), mat = metroMaterial(tex), t1 = performance.now();
  // ---- build: one Geo a region ----
  const G = {}, SG = { atlas: new Signs(2048 * Math.min(2, UHD.q), 96 * Math.min(2, UHD.q)), g: new Geo('signs', 1 << 10) };      // (above 1080 the stencils are drawn twice as fine: src/engine/uhd.js)
  const EYE_BOARD = rig.K && rig.K.openEyeBoard ? 1 : 0;      // v11 owner10 openeye: THE OPENING'S EYE FLOATS FREE: no board, no frame, no housing behind it (the owner, 30 Nov). ?k={"openEyeBoard":1} = the board as it was. The hall's Eye and board are another scene: untouched
  if (on('bridge')) buildBridge(G.bridge = new Geo('bridge', 1 << 17), lamps, { eyeBoard: EYE_BOARD /* v11 owner10 openeye: */, lampX: LAMPX.bridge, lampOut: [...LAMPX.bridgeOut, ...(K.dark ? String(K.dark).split(',').map(Number) : [])], lampX2: LAMPX.bridgeIn, signs: SG });
  if (on('rail')) buildRail(G.rail = new Geo('rail', 1 << 17), lamps, { lampX: LAMPX.rail, signs: SG });
  if (on('dock')) buildDock(G.dock = new Geo('dock', 1 << 16), lamps, { signs: SG });
  if (on('wall')) buildWallFace(G.wall = new Geo('wall', 1 << 17), lamps, { signs: SG });
  if (on('right')) buildRanks(G.right = new Geo('right', 1 << 18), lamps, -1, { detail: 1, signs: SG });
  if (on('left')) buildRanks(G.left = new Geo('left', 1 << 18), lamps, 1, { detail: 1, signs: SG });      // (the left of the city is what stands behind the fly as discs of light in frame 0 of Amendment B's flight: as whole as the right)
  if (on('sky') && !(rig.towers && rig.towers.city)) buildSkyline(G.sky = new Geo('sky', 1 << 12), lamps);      // v11 towers: (the skyline's 22 boxes and 5 thin drums are buildings now: src/open2/towers.js, its set `north`, at the same places)
  // ---- ROUND 2: over the yard and at its inner edges (metro/over.js) ----
  let plates = 0; if (on('over')) { const g = G.over = new Geo('over', 1 << 18), o2 = { signs: SG, eyeBoard: EYE_BOARD /* v11 owner10 openeye: */ };
    if (over('high')) buildHighLine(g, lamps, o2); if (over('rack')) buildRack(g, lamps, o2); if (over('stack')) buildStack(g, lamps, o2); if (over('ctrl')) buildControl(g, lamps, o2); if (over('dock2')) buildDock2(g, lamps, o2); if (over('plates')) plates = buildPlates(g, o2); if (over('vents')) buildVents(g, o2); }
  // which lamps throw a pool on the yard (pools.js): the bridge's string, the viaduct's tubes, the floods on the decks' edges and under the control cab
  for (const l of lamps.list) { if (l.kind === 'work' && l.p[1] < BRIDGE.soffit && Math.abs(l.p[2] - BRIDGE.z[0]) < 1) l.pool = 1; else if (l.kind === 'tube' && Math.abs(l.p[1] - (RAIL.soffit + 0.2)) < 0.05) l.pool = 1.2; else if (l.kind === 'flood' && l.p[1] < 16.5 && l.p[1] > 12 && Math.abs(l.p[0]) < 44 && l.dir[1] < -0.7) l.pool = 0.5; else if (l.kind === 'flood' && Math.abs(l.p[1] - CTRL.floodY) < 0.3 && l.col === 'sodium') l.pool = 0.5; }
  // THE HALL FROM OUTSIDE (Amendment B, 15 b): built where the architect's map places it (CITY.hall), or where a test asks (?k={"o2":{"metro":{"hall":"x,z,yaw degrees"}}}); not placed otherwise
  { const Hm = CITY.hall || (K.hall ? (a => ({ at: [a[0], a[1]], yaw: (a[2] || 0) * Math.PI / 180 }))(String(K.hall).split(',').map(Number)) : null);
    if (Hm && on('hall')) { const hb = buildHall(G.hall = new Geo('hall', 1 << 14), lamps, { at: Hm.at, yaw: Hm.yaw || 0, ground: Hm.ground || 0, signs: SG }).box, r = Math.hypot(hb[2], hb[3]); SOLIDS.push([hb[0] - r, 0, hb[1] - r, hb[0] + r, hb[4], hb[1] + r]); } }
  const t2 = performance.now(); let tris = 0, verts = 0; const meshes = [];
  // (THE ORDER THEY ARE DRAWN IN: all of these have one material and one origin, so three.js would draw them as they were made: the wall before what stands in front of it.
  //  They are drawn after every other system's solid things, and from the lens outward: what a file, a mast, the bridge or a screen hides is then never shaded. The picture is the same.)
  const ORDER = { bridge: 1, over: 2, dock: 3, rail: 4, right: 5, left: 5, wall: 6, sky: 7 };
  // (ROUND 3: the bake gives the piers the pools' own light: lamps.js poolShape; without pools it does not)
  const BK = { pools: !K.noPools && !!rig.late, poolGain: K.poolGain ?? undefined };
  for (const k in G) { const m = G[k].mesh(mat, bake(G[k], lamps, { bounce: k !== 'sky', ...BK })); if (!K.noOrder) m.renderOrder = ORDER[k] ?? 1; if (!K.noOwnJit && rig.engine) m.onBeforeRender = () => ownJitter(mat, rig.engine.ctx, rig.engine.width, rig.engine.height); group.add(m); meshes.push(m); tris += G[k].triangles; verts += G[k].n; }
  const t3 = performance.now();
  // ---- the glows of the lamps, the screens ----
  const glows = K.noGlow ? null : makeGlows(lamps, { sigma: K.glowSigma ?? undefined }), lateMeshes = glows ? [...glows.meshes] : [];
  const pools = K.noPools || !rig.late ? null : makePools(lamps, on('bridge') ? eyeArea : null, K); if (pools) lateMeshes.push(...pools.meshes);
  const screens = K.noScreens || !on('screens') || !rig.engine ? null : makeScreens(rig, SCREENS); if (screens) { group.add(screens.group); lateMeshes.push(...screens.late); await screens.ready; }
  // the signs: their atlas is drawn now (the film's font came with the screens), their mesh stands a polygon offset before what it is painted on
  if (SG.g.n && typeof document !== 'undefined') { if (!screens) { try { const f = new FontFace('HaldenOswald', 'url(/assets/fonts/Oswald-Variable.ttf)', { weight: '200 700' }); await f.load(); document.fonts.add(f); } catch (e) {} }
    const m = SG.g.mesh(signMaterial(mat, SG.atlas.draw()), bake(SG.g, lamps, BK)); group.add(m); meshes.push(m); tris += SG.g.triangles; }
  // ---- steam over the cooling drums; drips from the edges the rain has left full ----
  const cw = WALLFACE.catwalks, steam = K.noSteam || !STEAM.length ? null : makeSteam(STEAM, { puffs: 15, level: 6.0 * (K.steamLevel ?? 1), lamps }), steam2 = K.noSteam || !OVER.steam.length ? null : makeSteam(OVER.steam.map(v => [v[0], v[1], v[2], v[3], v[4] ?? (v[2] > 74 ? 1.6 : 3.5), v[5] ?? (v[2] > 74 ? -2.4 : 1.2), v[6] ?? (v[2] > 74 ? 9 : 12)]), { puffs: 20, level: 8.4 * (K.steamLevel ?? 1), name: 'open2-metro-steam2', soft: 1.2, lamps }), drips = K.noDrips ? null : makeDrips([
    ...OVER.drips,
    { a: [-62, BRIDGE.soffit, BRIDGE.z[0] - 0.05], b: [62, BRIDGE.soffit, BRIDGE.z[0] - 0.05], n: 90, level: 0.8 }, { a: [-62, BRIDGE.soffit, BRIDGE.z[1] + 0.05], b: [62, BRIDGE.soffit, BRIDGE.z[1] + 0.05], n: 50, level: 0.6 },
    { a: [-50, RAIL.soffit, RAIL.z[0]], b: [50, RAIL.soffit, RAIL.z[0]], n: 70, level: 0.9 }, { a: [-50, RAIL.soffit, RAIL.z[1]], b: [50, RAIL.soffit, RAIL.z[1]], n: 50, level: 0.7, keep: 2.6 },
    { a: [7.2, 20.72, 45.06], b: [24.8, 20.72, 45.06], n: 14, level: 0.22, keep: 0, floor: 12.5 }, { a: [DOCK.x[0], DOCK.y - 0.5, DOCK.z[0]], b: [DOCK.x[1], DOCK.y - 0.5, DOCK.z[0]], n: 16, level: 0.8 },
    // (four places where a gutter has given way and the water comes down in a broken thread)
    ...[[-18, BRIDGE.soffit, BRIDGE.z[0] - 0.04], [36, BRIDGE.soffit, BRIDGE.z[0] - 0.04], [-12, RAIL.soffit, RAIL.z[0] - 0.02], [21, RAIL.soffit, RAIL.z[0] - 0.02]].map(p => ({ a: p, b: [p[0] + 0.05, p[1], p[2]], n: 16, level: 1, keep: 2.6 })),
    ...cw.slice(0, 2).flatMap(c => [{ a: [-34, c.y - 0.14, c.z[0]], b: [-8.2, c.y - 0.14, c.z[0]], n: 16, level: 0.7 }, { a: [11.2, c.y - 0.14, c.z[0]], b: [34, c.y - 0.14, c.z[0]], n: 14, level: 0.7 }]),
    { a: [-DECK.xi + 0.2, DECK.y - 1, 10], b: [-DECK.xi + 0.2, DECK.y - 1, 28], n: 14, level: 0.6, keep: 0 }, { a: [-DECK.xi + 0.2, DECK.y - 1, 32], b: [-DECK.xi + 0.2, DECK.y - 1, 42], n: 9, level: 0.6, keep: 0 }]);
  if (steam) lateMeshes.push(steam.mesh); if (steam2) lateMeshes.push(steam2.mesh); if (drips) lateMeshes.push(drips.mesh);
  // ---- what the moon's shadow map may draw of the city (if `air` lays one over the yard): a few plain boxes, never seen ----
  { const pm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), parts = [], bxg = (x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parts.push(g); };
    bxg(BRIDGE.x[0], BRIDGE.soffit, BRIDGE.z[0], BRIDGE.x[1], BRIDGE.deck, BRIDGE.z[1]); for (const x of BRIDGE.piers) bxg(x - 0.45, 0, 46.4, x + 0.45, 10, 48.6); bxg(6.8, 12.8, 45.6, 25.2, 20.8, 46.1);
    bxg(RAIL.x[0], RAIL.soffit, RAIL.z[0], RAIL.x[1], RAIL.parapet.top, RAIL.z[1]); for (let x = RAIL.pier.x0 - 5 * RAIL.pier.pitch; x <= 100; x += RAIL.pier.pitch) bxg(x - RAIL.pier.w / 2, 0, 60.9, x + RAIL.pier.w / 2, 9.4, 63.1); bxg(DOCK.x[0], DOCK.y - 0.5, DOCK.z[0], DOCK.x[1], DOCK.y, DOCK.z[1]);
    for (const s of [-1, 1]) for (const [za, zb] of DECK.slabs) bxg(Math.min(s * DECK.xi, s * DECK.xo), DECK.y - DECK.t, za, Math.max(s * DECK.xi, s * DECK.xo), DECK.y, zb);
    if (on('over')) { if (over('high')) { for (const y of HIGH.y) bxg(HIGH.x[0], y - 0.17, HIGH.z[0] - 0.17, HIGH.x[1], y + 0.17, HIGH.z[1] + 0.17); for (const Sc of [SCREENS[0], SCREENS[1]]) bxg(Sc.at[0] - Sc.w / 2, Sc.at[1] - Sc.h / 2, Sc.at[2], Sc.at[0] + Sc.w / 2, Sc.at[1] + Sc.h / 2, Sc.at[2] + 0.4); }
      if (over('rack')) bxg(RACK.x[0], RACK.y[0], RACK.z[0], RACK.x[1], RACK.y[1], RACK.z[1]); if (over('stack')) bxg(STACK.x[0], STACK.y[0], STACK.z[0], STACK.x[1], STACK.y[1], STACK.z[1]); if (over('ctrl')) { bxg(CTRL.shaft.x[0], CTRL.y[0], CTRL.shaft.z[0], CTRL.shaft.x[1], CTRL.y[1], CTRL.shaft.z[1]); bxg(CTRL.x[0], CTRL.cab[0], CTRL.z[0], CTRL.x[1], CTRL.cab[1], CTRL.z[1]); }
      if (over('dock2')) bxg(DOCK2.x[0], DOCK2.y - 0.5, DOCK2.z[0], DOCK2.x[1], DOCK2.y, DOCK2.z[1]); }
    const m = new THREE.Mesh(mergeGeometries(parts), pm); m.castShadow = true; m.name = 'open2-metro-shadowcasters'; m.matrixAutoUpdate = false; if (!K.noShadow) group.add(m); }
  if (rig.late) for (const m of lateMeshes) { m.visible = false; rig.late.add(m); }      // (they are shown by update(), frame by frame)
  // everything that is drawn stands in one inner group: `body.visible` is the frame's (SEEN_FROM), `group.visible` the place's
  const body = new THREE.Group(); body.name = 'open2-metro-body'; for (const c of [...group.children]) body.add(c); group.add(body);
  const seenAt = f => !!K.always || f >= SEEN_FROM - 1e-6;
  group.updateMatrixWorld(true);
  // (whoever captures an environment of the place before SEEN_FROM and wants the city in it: set metro.body.visible = true round the capture; the material holds
  //  the light table of frame SEEN_FROM from the start, and update() puts `visible` back at the next sub-frame)
  if (rig.lightsAt) setLights(mat, rig.lightsAt(SEEN_FROM), SEEN_FROM, 0, []);
  // the city's own lamps nearest the lens: their glints on wet steel
  const own = [], byDist = lamps.list.map(l => ({ l, d: 0, pos: l.p, col: [COL[l.col][0] * l.cd, COL[l.col][1] * l.cd, COL[l.col][2] * l.cd], range: Math.min(l.range, 16) }));
  const nearest = p => { for (const e of byDist) { const q = e.l.p; e.d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; } byDist.sort((a, b) => a.d - b.d); own.length = 0; for (let i = 0; i < NP - 1 && i < byDist.length; i++) own.push(byDist[i]); return own; };
  /** every lamp and screen of `metro` that shines, for whoever projects lamps against heads: [{ pos, color, radiance, r, kind }] */
  const unitsBuilt = { weights: [...UNITS.lod], hanging: UNITS.hang };
  const lampsAt = f => [...lamps.list.map(l => ({ pos: l.p, color: COL[l.col], radiance: l.rad, r: l.size / 2, kind: l.kind })), ...(screens ? screens.lamps() : [])];
  console.log(`[open2] metro: textures ${Math.round(t1 - t0)} ms, geometry ${Math.round(t2 - t1)} ms, bake ${Math.round(t3 - t2)} ms, screens ${Math.round(performance.now() - t3)} ms; ${Math.round(tris)} triangles, ${verts} vertices, ${lamps.list.length} lamps`);
  return { group, body, seenFrom: SEEN_FROM, plan: PLAN, rail: RAIL, bridge: BRIDGE, dock: DOCK, wall: WALLFACE, screens: SCREENS, work: WORK, solids: SOLIDS, railAt, roadAt, wallRailAt, catwalkAt, inSolid, lampsAt, lamps, high: HIGH, rack: RACK, stack: STACK, ctrl: CTRL, dock2: DOCK2,
    // (`here`: the place has this system in it. place.js takes a system that ?k={"o2only":...} leaves out OUT of its group (it did hide it until 04:53): the things in rig.late go with it)
    update(ts, ctx, cam) { const f = rig.frameOf(ts), here = group.visible && (!!group.parent || !rig.late), vis = here && seenAt(f); body.visible = seenAt(f); for (const m of lateMeshes) m.visible = vis; if (!vis) return;
      const Hpx = (rig.engine && rig.engine.height) || 1080, ppr = Hpx / (2 * (18 / (cam.focal || 20)) * 9 / 16), ev = screens ? screens.eyeLevel() : 1;      // (pixels a radian: for what may not be smaller than so many pixels)
      setLights(mat, rig.lightsAt(f), f, ctx ? ctx.sample : 0, nearest(cam.pos), { height: Hpx, thin: K.thin ?? 4.5, eye: [COL.white[0] * ev, COL.white[1] * ev, COL.white[2] * ev] });
      if (glows) glows.update(cam.pos, ppr); if (pools) pools.update(ev); if (steam) steam.update(cam.pos, f / 24); if (steam2) steam2.update(cam.pos, f / 24); if (drips) drips.update(cam.pos, f / 24); },
    frame(t, cam) { const f = rig.frameOf(t); if (screens && group.visible && group.parent && seenAt(f + 1)) { screens.frame(f, cam); if (!this._said && f >= 100) { this._said = 1; const a = screens.list[2] && screens.list[2].tele.average; if (a) console.log(`[open2] metro: the eye's mean at frame ${f.toFixed(0)}: ${a.r.toFixed(3)}, ${a.g.toFixed(3)}, ${a.b.toFixed(3)} (level ${screens.eyeLevel().toFixed(2)})`); } } },      // (the screens' pictures are drawn from one frame before they can be seen)
    stats: () => ({ triangles: Math.round(tris) + (screens ? 12 : 0) + (glows ? glows.count * 2 : 0), drawCalls: meshes.length + 1 + (screens ? 6 : 0) + (glows ? glows.meshes.length : 0) + (pools ? pools.count : 0) + (steam ? 1 : 0) + (steam2 ? 1 : 0) + (drips ? 1 : 0), vertices: verts, plates,
      textures: [['signs (stencil atlas)', SG.atlas.size, SG.atlas.height], ...(tex.diffA ? ['concrete_layers_02 diff', 'concrete_layers_02 nor', 'concrete_layers_02 arm', 'rusty_metal_sheet diff', 'rusty_metal_sheet nor', 'rusty_metal_sheet arm'].map(n => [n, 2048, 2048]) : []), ...(screens ? screens.stats().textures : [])],
      lights: 0, shadowMaps: 0, lamps: lamps.list.length, units: unitsBuilt, pools: pools ? pools.lamps : 0, seenFrom: SEEN_FROM, parts: Object.fromEntries(Object.entries(G).map(([k, g]) => [k, Math.round(g.triangles)])) }) };
}
