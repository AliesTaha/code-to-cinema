// towers.js (v11 towers). THE SYSTEM `towers`: THE ARCHITECTURE OF THE OPENING AT THE WIDE AND THE MIDDLE DISTANCE. The owner, 1 Dec 02:10, on the held sky: "The
// towers are just like long gray sticks. There should be more detail with them." What a Register IS: a prison-archive of minds: every band a floor of cells, every
// cell a slit of light with a name plate; so every tower here is built to say that, and none is a plain cylinder or a box:
//   SOUTH (seen from the Register: the macro's far discs, the dart up, THE HELD SKY; drawn while the flight's frame is under 114)
//     the four OLDER REGISTERS (map.js REGISTER.older: the same places), each of its own form: II stepped with a tiara and a mast, III belted under a brim,
//     IV a ziggurat with a needle, V the oldest and fullest of light with a crown of arrays; spines of service shafts with lift cabins that climb, collars of cooling
//     fins that steam, galleries, an engraver at work on its ring rail, bridges from II to III and from III to IV, doors and vehicles of light at II's foot;
//     and THE HERO REGISTER'S LIFT MAST: a lattice that hangs from its crown clear of the turning rings, at the limb the held sky looks along, its cabin climbing.
//     (`register`'s own four plain drums are put out: place.js, one marked line; its far discs of frame 0 are its own and stay.)
//   NORTH (the city beyond the wall, from frame 70: `metro`'s 22 boxes and 5 thin drums stood there: metro.js, one marked line)
//     stepped slabs of cells with end shafts and fin crowns, twins tied by bridges, small Registers, cooling stacks that steam: the same places and heights.
// One material (towers/skin.js), one mesh a set, the few things that move as small meshes of their own. No light, no shadow map, no texture.
//
//   export async function createTowers(ctx, opts) -> { group, update(ts, ctx2, cam), frame(), stats(), sets: { south, north }, clock(f) }
//       ctx: the place's rig (src/open2/place.js), or anything with { K?, frameOf(ts), lightsAt(f), engine?, late?, register? }
//       opts (also ?k={"o2":{"towers":{...}}}): sets: "south,north" (which to build), lod: 0 | 1 | 2 added to every tower's own level of detail,
//             lv: [cold slits, warm slits, glass, spill], noSteam, noLife (nothing moves), noHero (no lift mast on the hero Register), keepOlder / keepSkyline
//             (the old drums and boxes stay as well: for a before picture), always (no cull by the frame)
//   export function createTowerSet(U, build, opts) -> { group, mesh, movers, steam, update(tau), triangles }
//       for another place (the subway intro's canyon: lab/v11/fix/towers/README.md): U = register/steel.js UNIFORMS() kept up by setLights; build(g, life) calls the
//       families of towers/forms.js with specs of its own.
// THE CLOCK. In the held sky the place runs at 0.29 of its speed (skycut.js): a lift at 9 m/s would crawl. The towers' life runs on the FILM's time instead:
// clock(f) = the seconds of film that have passed when the flight is at frame f (the hold's 24 added frames included), so a cabin keeps climbing while the rain hangs,
// and nothing jumps at either join.
import * as THREE from 'three';
import { REGISTER, WALL, O2_ORIGIN } from './map.js';
import { SKY_ON, SKY, worldFrame } from './skycut.js';
import { UNIFORMS, setLights } from './register/steel.js';
import { Geo, hash } from './towers/kit.js';
import { towerSkin } from './towers/skin.js';
import { HERO_FACE } from './towers/heroface.js';
import { WALL_CELLS } from './towers/wallcells.js';
import { wallFace, washYs, WASH_FROM } from './towers/wallface.js';
import { wallSkin } from './towers/wallskin.js';
import { cityLights } from './city/light.js';
import { radiusAt } from './towers/forms.js';
import { skyW } from './skycut.js';
import { SKY_PLACE } from './sky.js';
import { lateMaterial, lateCone } from './late.js';
import { loadUnits } from './metro/unit.js';
import { registerTower, slabTower, stackTower, bridge, heroSpine, ropeway, heroGantry, facingBoard } from './towers/forms.js';
import { hash as mhash } from './metro/kit.js';
import { makeSteam } from './metro/wet.js';

/** seconds of film at the flight's frame f */
export const clock = f => { if (!SKY_ON || f <= SKY.J1) return f / 24; if (f >= SKY.J2) return (f + SKY.add) / 24; let a = 0, b = SKY.frames; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; if (worldFrame(m) < f) a = m; else b = m; } return (SKY.J1 + (a + b) / 2) / 24; };

// ---- THE SPECS -------------------------------------------------------------------------------------------------------------------------------------------------
// The older Registers (tiers: [top, radius] from the ground; every height a whole number of 6 m rings). share: the cells that are lit (the older, the fuller).
export const OLDER = (() => { const o = REGISTER.older; return [
  { name: 'II', at: o[0].at, seed: 2.1, turn: 0.35, share: 0.24, warm: 0.34, tiers: [[114, 30], [150, 26.5], [174, 22]], spines: 6, fins: 0, gallery: [60, 114, 132, 150, 174], engraver: 23, engraverAt: 5.25, crown: 'blades', base: true, lod: 0, sign: { number: 2, y: 156.5, ang: -0.40, cap: 3.6 } /* v11 towers5: (its own number, towards the hold's lens) */ },
  // v11 towers2: (III STANDS OUT FROM BEHIND II. At the map's place (121.4, -254.5) it stood within 5 degrees of II's axis from the hold's lens: hidden. Here it is 51 degrees
  //  east of south and 215 m from that lens: its upper third rises at the right of II, paler in the air, and the bridge from II (y 144) is in the picture.
  //  NOT at 42 degrees, where the first try stood: from the lens of FRAME 0 that covered Registers IV and V, and the macro lost its far discs (`register`'s `glow`: the
  //  pairs showed it). From frame 0's lens this place spans 46 to 61 degrees: clear of V, which ends at 44.)
  { name: 'III', at: [164.2, -155.7], seed: 3.4, turn: 1.1, share: 0.22, warm: 0.42, tiers: [[108, 29], [120, 33], [198, 27]], spines: 5, gallery: [48, 120, 144, 162, 180, 198], crown: 'brim', lod: 0, sign: { number: 3, y: 168.5, ang: -0.89, cap: 4.2 } /* v11 towers5: (more galleries where the hold sees it, five shafts, its number) */ },
  { name: 'IV', at: o[2].at, seed: 4.7, turn: 2.0, share: 0.32, warm: 0.50, tiers: [[60, 31], [108, 27], [144, 23], [168, 19], [186, 15]], spines: 4, fins: 1, gallery: [108], crown: 'needle', lod: 1 },
  { name: 'V', at: o[3].at, seed: 5.9, turn: 0.2, share: 0.50, warm: 0.60, tiers: [[168, 30], [198, 24]], spines: 8, fins: 0, gallery: [84, 168], crown: 'array', lod: 1 }]; })();
/** where the hero Register's lift spine stands, round the drum from the hero azimuth towards +t */
export const HERO_MAST = Math.atan2(REGISTER.n[0], REGISTER.n[2]) + 12 * Math.PI / 180;      // v11 towers2: (was 38: beside the limb, in the sky. 12 degrees = 6.3 m of arc: on the face, inside the limb in the hold: forms.js heroSpine)
/** the city beyond the wall: `metro`'s skyline (metro/ranks.js buildSkyline: the same places, widths and heights), each a building now */
export function citySpecs() { const L = [], q = v => Math.max(6, Math.round(v / 6) * 6);
  for (let k = 0; k < 22; k++) { const h = mhash(k * 13, 1), x = (k % 2 ? 1 : -1) * (40 + 330 * mhash(k * 7, 2)), z = WALL.z + 40 + 230 * mhash(k * 5, 9), hh = q(130 + 190 * h), w = 26 + 40 * mhash(k * 3, 4), seed = 10 + k * 1.37, share = 0.22 + 0.3 * hash(k, 21), warm = 0.25 + 0.5 * hash(k, 22);
    if (k % 3 === 0) L.push({ fam: 'slab', at: [x, z], w, d: w * 0.62, h: hh, seed, share, warm, yaw: (hash(k, 23) - 0.5) * 0.5 });
    else if (k % 3 === 1) L.push({ fam: 'twin', at: [x, z], w, d: w * 0.6, h: hh, seed, share, warm });
    else { const r = Math.min(24, Math.max(13, w * 0.42)); L.push({ fam: 'register', at: [x, z], seed, turn: k, share, warm, tiers: [[q(hh * 0.5), r], [q(hh * 0.8), r - 3], [hh, r - 6.5]], spines: 3, fins: 0, crown: ['tiara', 'brim', 'needle', 'array'][(k >> 1) % 4] }); } }
  for (let k = 0; k < 5; k++) L.push({ fam: 'stack', at: [-260 + 130 * k + 40 * mhash(k, 31), WALL.z + 60 + 90 * mhash(k, 32)], r: 6.5, h: 210 + 50 * mhash(k, 33), seed: 40 + k });
  return L; }

/** One set of towers: one mesh, its movers, its steam sources. build(g, life) fills them. */
const _look = new THREE.Vector3();
export function createTowerSet(U, build, { wall = true, lv, name = 'open2-towers', noLife = false, material: own = null } = {}) {
  const group = new THREE.Group(); group.name = name; const material = own || towerSkin(U, { wall, lv }), g = new Geo(), life = { movers: [], steam: [], glows: [] }; build(g, life);
  const mesh = new THREE.Mesh(g.geometry(), material); mesh.frustumCulled = false; mesh.name = name + '-fixed'; group.add(mesh); let tris = g.triangles;
  const movers = life.movers.map((mv, i) => { const m = new Geo(); mv.build(m); const o = new THREE.Mesh(m.geometry(), material); o.frustumCulled = false; o.name = `${name}-mover-${i}`; if (mv.c) o.position.set(mv.c[0], 0, mv.c[1]); group.add(o); tris += m.triangles; return { o, mv }; });
  const pose = tau => { material.uniforms.uTw.value = tau; if (material.uniforms.uPool) { const P = material.uniforms.uPool.value; let n = 0; for (const { mv } of movers) if (mv.light && n < 6 && !noLife) { const l = mv.light(tau); mv._l = l; P[n++].set(l[0], l[1], l[2], l[3]); if (mv.hero) HERO_FACE.uniforms.uTwCab.value.set(l[0], l[1], l[2], l[3]); } for (; n < 6; n++) P[n].w = 0; }      // v11 towers2: (the lights that move)
    for (const { o, mv } of movers) { const p = mv.at(noLife ? 0 : tau); if (mv.tick) mv.tick(o, noLife ? 0 : tau); /* v11 towers9: (a mover that moves its own vertices: the sparks, one mesh) */ if (mv.yaw !== undefined) o.rotation.y = mv.yaw; if (p.turn !== undefined) o.rotation.y = p.turn; if (p.y !== undefined) o.position.y = p.y; if (p.pos) o.position.set(p.pos[0], p.pos[1], p.pos[2]); if (p.look) { _look.set(p.look[0] + O2_ORIGIN[0], p.look[1] + O2_ORIGIN[1], p.look[2] + O2_ORIGIN[2]); o.lookAt(_look); }      /* v11 towers7: (a mover that turns to a place: the searchlight) */ } };
  pose(0);
  return { group, mesh, material, movers, spot: life.spot || null, steam: life.steam, glows: life.glows /* v11 towers3: [{ at, r, color }] fixed lights in the air; a mover's own: mv.glow */, update: pose, triangles: tris, drawCalls: 1 + movers.length };
}

export async function createTowers(ctx, opts = {}) {
  const K = { ...((ctx.K && ctx.K.o2 && ctx.K.o2.towers) || {}), ...opts }, t0 = performance.now(), group = new THREE.Group(); group.name = 'open2-towers';
  const want = String(K.sets || 'south,north').split(','), dl = K.lod | 0, lodOf = l => Math.min(2, Math.max(0, (l | 0) + dl)), reg = ctx.register && ctx.register._parts;
  // (the Register's own uniforms when it stands in the same place: one light table, and what the place does to it (the sky's indigo in the hold) is done to these too)
  const own = !(reg && reg.U), U = own ? UNIFORMS() : reg.U, sets = {}, steams = [];
  let gantryLamps = [], haldenAt = null; if (want.includes('south')) { sets.south = createTowerSet(U, (g, life) => { OLDER.forEach((T, i) => { if (K.noIII && i === 1) return; registerTower(g, i === 0 && K.crownScale !== undefined ? { ...T, crownScale: K.crownScale } : T, life, lodOf(T.lod)); });      // v11 towers6: (noIII: the sky's owner asks for the hold without Register III; crownScale: the fault hunt's #35)
      if (!K.noIII) { bridge(g, OLDER[0], OLDER[1], 144, lodOf(0), 1, life, K.noLife ? 0 : 4); bridge(g, OLDER[0], OLDER[1], 162, lodOf(0), 4, life, K.noLife ? 0 : 2); }      // v11 towers5: (lit traffic on the bridge; a second, higher bridge)      // v11 towers2: (y 144: in the hold's picture; the bridge III-IV went with III's move)
      if (!K.noHero) { heroSpine(g, REGISTER, HERO_MAST, life, lodOf(0), { tally: !K.noTally }); if (!K.noGantry) { // v11 towers8: (where HALDEN / RELEASE REVIEW is cast on ring 25 or 26 at the hold's middle: the band is cast 12 times round every ring, its middle s0 = 0.30 m from the hero azimuth in the ring's own frame; the rings turn: register.ringAngle)
          // v11 towers9: WHY ROUND 8 MISSED: the place it worked out WAS cast words (ring 25's eighth, 31 degrees round), chosen as the nearest to a bearing: but from the hold's lens those
          //   stand at the limb, 0.21 to the line of sight: edge-on. The words the lens READS are the ones that face it: so now every cast band of rings 24 to 26 is put through the flight's
          //   own lens at frame 64 and the one that is inside the frame and faces the lens most is taken (today: ring 25's seventh, 1 degree round, y 23.1, 17.5 m from the lens).
          let hold = null; if (!K.noHalden && ctx.flight && ctx.flight.flightAt) { const tH = Math.atan2(REGISTER.n[0], REGISTER.n[2]), cm = ctx.flight.flightAt(64 / 24), f = new THREE.Vector3(cm.look[0] - cm.pos[0], cm.look[1] - cm.pos[1], cm.look[2] - cm.pos[2]).normalize(), rt = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(rt, f), th = 12 / cm.focal, d = new THREE.Vector3(); let best = 0;
            for (const k of [24, 25, 26]) { const ra = ctx.register && ctx.register.ringAngle ? ctx.register.ringAngle(k, 64) : 0, y = REGISTER.ringY(k)[1] - 0.9; for (let j = 0; j < 12; j++) { const a = tH + REGISTER.band.s0 / REGISTER.R + j * Math.PI / 6 + ra; d.set(REGISTER.centre[0] + Math.sin(a) * REGISTER.R - cm.pos[0], y - cm.pos[1], REGISTER.centre[1] + Math.cos(a) * REGISTER.R - cm.pos[2]); const z = d.dot(f); if (z <= 0) continue;
                const x = d.dot(rt) / z / th, yy = d.dot(up) / z / th, face = -(d.x * Math.sin(a) + d.z * Math.cos(a)) / d.length(); if (Math.abs(x) < 1.5 && Math.abs(yy) < 0.9 && face > best) { best = face; hold = [a, y + 0.8, k]; /* (0.8 m up: look 1: the pool's hot core sat under the letters) */ } } } }
          if (K.haldenAt) hold = [Math.atan2(REGISTER.n[0], REGISTER.n[2]) + K.haldenAt[0] * Math.PI / 180, K.haldenAt[1], 0];      // (by hand, for a look)
          haldenAt = hold;
          gantryLamps = [null, heroGantry(g, REGISTER, HERO_MAST, HERO_MAST - 7 * Math.PI / 180 /* v11 towers8: (was + 8: 20 degrees round, at the limb: the raised machine stood out into the sky. 5 degrees round: on the face, left of the spine) */, life, lodOf(0), { hold, y: K.gantryY ?? 36.3, scale: K.gantryScale ?? 1.6, noSparks: !!K.noSparks })];
          // v11 towers7: AN OFFER (off unless ?k={"o2":{"towers":{"tally2":1}}}): a second board that faces the hold's lens squarely (the flight's own lens at frame 64), hung from the machine's rail: the place's name and the tally
          if (K.tally2 && ctx.flight && ctx.flight.flightAt) { const cm = ctx.flight.flightAt(64 / 24), f = new THREE.Vector3(cm.look[0] - cm.pos[0], cm.look[1] - cm.pos[1], cm.look[2] - cm.pos[2]).normalize(), rt = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(rt, f), a = HERO_MAST + 4 * Math.PI / 180;
            facingBoard(g, [REGISTER.centre[0] + Math.sin(a) * (REGISTER.R + 2.6), 21.6, REGISTER.centre[1] + Math.cos(a) * (REGISTER.R + 2.6)], [rt.x, rt.y, rt.z], [up.x, up.y, up.z], [-f.x, -f.y, -f.z], K.tally2Cap ?? 0.24); } } }      // v11 towers6: (the tally under the first landing; the gantry on the low rings: 20 degrees round)
      // THE TRANSFER LINE from the hero Register's crown to II's: it crosses the held sky from the hero's limb to the tower under the moon
      // v11 towers2: (one catenary from a pylon on the hero's crown to II's mast; lanterns)
      }, { wall: true, lv: K.lv, name: 'open2-towers-south', noLife: !!K.noLife });
    group.add(sets.south.group); if (reg && reg.older && !K.keepOlder) reg.older.mesh.visible = false;
    // v11 towers6: THE TRANSFER LINE IS A SET OF ITS OWN and IS NOT DRAWN WHILE THE LENS IS ON THE SKY (the director, 1 Dec 06:15, on the sky owner's note lab/v11/fix/skyr8/FOR_TOWERS.md: "take the
    //   transfer line out of the hold ... on the hold's weight only, so the flight is unchanged"): it is there at every frame whose hold weight is 0, as it was. ?k={"o2":{"towers":{"lineInHold":1}}} keeps it.
    if (!K.noLine) { sets.line = createTowerSet(U, (g, life) => { const A = REGISTER.centre, B = OLDER[0].at, dx = B[0] - A[0], dz = B[1] - A[1], D = Math.hypot(dx, dz);
        ropeway(g, life, [A[0] + dx / D * 24, REGISTER.crown.y[1] + 7, A[1] + dz / D * 24], [B[0] - dx / D * 3, OLDER[0].tiers[2][0] + 31, B[1] - dz / D * 3], { sag: K.sag ?? 20, pods: 7, v: 6, lod: lodOf(0), seed: 3 }); }, { wall: true, lv: K.lv, name: 'open2-towers-line', noLife: !!K.noLife }); group.add(sets.line.group); } }
  if (want.includes('north')) { sets.north = createTowerSet(U, (g, life) => { for (const S of citySpecs()) { const lod = lodOf(2);
        if (S.fam === 'slab') slabTower(g, S, life, lod); else if (S.fam === 'register') registerTower(g, S, life, lod); else if (S.fam === 'stack') stackTower(g, S, life, lod);
        else { const off = S.w * 0.30, A = { ...S, at: [S.at[0] - off, S.at[1]], w: S.w * 0.44 }, B = { ...S, at: [S.at[0] + off, S.at[1]], w: S.w * 0.44, h: S.h - 24, seed: S.seed + 0.5 }; const a = slabTower(g, A, life, lod), b = slabTower(g, B, life, lod);
          for (const f of [0.34, 0.52]) bridge(g, { at: A.at, r: A.w / 2 }, { at: B.at, r: B.w / 2 }, Math.round(b.h * f / 6) * 6, lod, S.seed); } } }, { wall: false, lv: K.lv, name: 'open2-towers-north', noLife: !!K.noLife });
    group.add(sets.north.group); }
  // v11 towers5: THE WALL'S BUILDING is a set of its own, in a material lit by `city`'s own light table (towers/wallskin.js; its own cityLights(), set every sub-frame below)
  const Lc = cityLights(); if (want.includes('north') && !K.noWallFace) { sets.wall = createTowerSet(null, (g, life) => wallFace(g, life, lodOf(1)), { name: 'open2-towers-wall', noLife: !!K.noLife, material: wallSkin(Lc, { lv: K.lv || [1, 1, 1, 1] }) }); group.add(sets.wall.group); }
  // what the fins and the stacks breathe out: things of light in the air (drawn after the haze: ctx.late)
  if (ctx.late && !K.noSteam) for (const n of ['south', 'north']) { const S = sets[n]; if (S && S.steam.length) { const st = makeSteam(S.steam, { puffs: 9, level: (K.steam ?? 1) * (n === 'south' ? 0.9 : 0.8), name: 'open2-towers-steam-' + n, soft: 6 }); ctx.late.add(st.mesh); steams.push({ st, n }); } }
  // v11 towers2: the hero Register's own face from ring 24 up (towers/heroface.js: three hooks in register/rings.js), the spine's washes on it, the towers' own air
  { const F = HERO_FACE.uniforms, on = !!sets.south && !K.noFace; F.uTwFace.value.set(on ? 1 : 0, K.faceLv ?? 1, K.noHero ? 0 : (K.washLv ?? 1), 0); F.uTwMast.value.set(HERO_MAST, 24, 12, REGISTER.crown.y[1] + 2.5); F.uTwCab.value.set(0, -999, 0, 0);
    // v11 towers6: the gantry's lamps on the plates; THE ONE ROOM somebody stands in: ring 24's middle tier, the cell that faces 7 degrees round from the hero azimuth at the hold's middle
    //   (flight frame 64: the ring turns; register.ringAngle says where it is then), the nearest column of cells that is not a number's plate
    F.uTwLamp.value.forEach(v => v.set(0, -999, 0, 0));
    { const N = REGISTER.perRing, dth = 2 * Math.PI / N, a24 = ctx.register && ctx.register.ringAngle ? ctx.register.ringAngle(24, 64) : 0; let p = Math.round((7 * Math.PI / 180 - a24) / dth); p = ((p % N) + N) % N; for (let i = 0; i < 12 && (p % 2 !== 0 || p % 13 < 3 || p > 155); i++) p = (p + 1) % N;
      F.uTwWho.value.set(24, p, 1, on && !K.noWho ? 1 : 0); }
    if (sets.south) { const a = K.air ?? [150, 0.0045, 1.0]; sets.south.material.uniforms.uAir.value.set(a[0], 0, a[2], a[1]); } }      // (.w keeps the density: update() brings it in after the macro)
  // v11 towers3: THE LIGHT IN THE WET AIR round the lanterns, the cabin and the landings: one soft card each in ctx.late (drawn after the haze, additive, hidden by what stands
  //   before it), turned to the lens. Small and low: a breath of colour round a light, not a lamp.
  const glows = []; if (ctx.late && sets.south && !K.noGlow) { const geo = new THREE.PlaneGeometry(2, 2), mats = {}, mat = c => { const k = c.map(v => v.toFixed(3)).join(); return mats[k] || (mats[k] = lateMaterial({ color: c.map(v => v * (K.glow ?? 1)), soft: 2.5,
        body: 'float lateShape() { vec2 q = vUv * 2.0 - 1.0; float r2 = dot(q, q); return exp(-r2 * 5.0) * (1.0 - smoothstep(0.7, 1.0, r2)); }' })); };
    const add = (r, color, pos) => { const m = new THREE.Mesh(geo, mat(color)); m.frustumCulled = false; m.scale.setScalar(r); m.name = 'open2-towers-glow'; m.renderOrder = 5; ctx.late.add(m); glows.push({ m, pos }); };
    for (const G of sets.south.glows) add(G.r, G.color, () => G.at);
    for (const sn of ['south', 'line']) if (sets[sn]) for (const { o, mv } of sets[sn].movers) if (mv.glow) { add(mv.glow.r, mv.glow.color, mv.glow.lit ? () => mv._l || [0, -999, 0] : () => [o.position.x, o.position.y + mv.glow.dy, o.position.z]); glows[glows.length - 1].set = sn; } }
  // v11 towers3: the wall's cells (towers/wallcells.js: two hooks in city/wall.js)
  WALL_CELLS.uniforms.uTwWall.value.set(K.noWall ? 0 : 1, K.wallWarm ?? 0.18, sets.wall ? (K.wallWash ?? 1) : 0, WASH_FROM); { const ys = washYs(), G = WALL_CELLS.uniforms.uTwGal.value; for (let i = 0; i < 6; i++) G[i] = ys[i] ?? -999; }
  // v11 towers4: the sky alone in the slits' glass (skyr5's rig.skyMirror), the Register's glyph atlas for the signs
  { const cube = ctx.skyMirror && !K.noMirror ? ctx.skyMirror.cube : null; let glyph = null; if (reg && reg.rings) reg.rings.group.traverse(o => { const t = o.material && o.material.uniforms && o.material.uniforms.tGlyph; if (t && t.value) glyph = t.value; });
    HERO_FACE.uniforms.tTwMirror.value = cube; HERO_FACE.uniforms.uTwMir.value = cube ? 1 : 0; for (const n in sets) { const u = sets[n].material.uniforms; if (u.tSkyMirror) u.tSkyMirror.value = cube; u.tGlyphT.value = glyph; u.uOpt.value.set(cube ? 1 : 0, glyph ? 1 : 0); } }
  // v11 towers5: THE LIT ROWS' LIGHT IN THE WET AIR: one long soft card a row (a band round the drum, 0.55 m off it), in ctx.late: before the hero's lit rows (the same rows
  //   heroface.js lights: rowKind) and before the washed bands of II and III. Brightest where the wall faces the lens, nothing at the limb.
  const rowKind = row => { const rk = (row * 7 + 3) % 16; return rk < 3.5 ? 'cold' : rk < 6.5 ? 'warm' : null; }, bands = [];
  if (ctx.late && sets.south && !K.noBands) { const body = 'float lateShape() { float v = vUv.y * 2.0 - 1.0; vec3 n = normalize(vec3(vLocal.x, 0.0, vLocal.z)); float f = max(dot(n, normalize(cameraPosition - vWorld)), 0.0); return exp(-v * v * 3.0) * (1.0 - v * v) * smoothstep(0.03, 0.4, f) * f; }';
    const strip = (rows, c, color, name) => { if (!rows.length) return; const P = [], UV = [], I = []; let n = 0; for (const [y, r, hh] of rows) { const SEG = 72; for (let i = 0; i <= SEG; i++) { const a = i / SEG * 2 * Math.PI, sx = Math.sin(a), cz = Math.cos(a); P.push(r * sx, y - hh, r * cz, r * sx, y + hh, r * cz); UV.push(i / SEG, 0, i / SEG, 1); } for (let i = 0; i < SEG; i++) { const q = n + i * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } n += (SEG + 1) * 2; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); geo.setIndex(I);
      const m = new THREE.Mesh(geo, lateMaterial({ color: color.map(v => v * (K.bands ?? 1)), soft: 1.2, body })); m.position.set(c[0], 0, c[1]); m.frustumCulled = false; m.name = name; m.renderOrder = 4; ctx.late.add(m); bands.push(m); };
    if (!K.noFace) { const cold = [], warm = []; for (let ring = 1; ring <= 24; ring++) for (let tier = 0; tier < 3; tier++) { const k = rowKind(ring * 3 + tier); if (k) (k === 'cold' ? cold : warm).push([(28 - ring) * 6 + tier * 1.4 + 0.7, REGISTER.R + 0.55, 1.5]); }
      strip(cold, REGISTER.centre, [0.84 * 0.22, 0.92 * 0.22, 0.22], 'open2-towers-rows-cold'); strip(warm, REGISTER.centre, [0.28, 0.16, 0.056], 'open2-towers-rows-warm'); }
    for (const T of [OLDER[0], OLDER[1]]) strip((T.gallery || []).map(y => [y - 2.6, radiusAt(T.tiers, y - 1) + 3.5, 3.2]), T.at, [0.30, 0.17, 0.062], 'open2-towers-bands-' + T.name); }
  // v11 towers7: THE SEARCHLIGHT'S BEAM in the wet air (late.js lateCone: its apex at the lamp, its mouth on the plates), and THE FILM'S OWN ANDROID baked as two silhouettes for the bright rooms
  const _d = new THREE.Vector3(), _down = new THREE.Vector3(0, -1, 0); let beam = null; if (ctx.late && sets.south && sets.south.spot && !K.noGantry && !K.noBeam) { beam = lateCone([0.84, 0.92, 1.0], 0); beam.frustumCulled = false; beam.name = 'open2-towers-beam'; ctx.late.add(beam); }
  if (!K.noWhoMask && ctx.engine && ctx.engine.renderer && typeof document !== 'undefined') { try { const TPL = await loadUnits((ctx.K && ctx.K.o2 && ctx.K.o2.metro) || {}); const u = TPL && TPL.stand && TPL.stand[0];
      if (u) { const r = ctx.engine.renderer, rt = new THREE.WebGLRenderTarget(128, 320, { depthBuffer: true }), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(u.pos, 3)); geo.setIndex(new THREE.BufferAttribute(u.idx, 1)); geo.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(Array.from(u.mat).flatMap(k => (k === 2 ? [1, 0, 1] : [1, 0, 0]))), 3));
        const sc = new THREE.Scene(), me = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })), hy = u.head ? u.head[1] + 0.09 : 1.69, cam = new THREE.OrthographicCamera(-0.35, 0.35, hy + 0.165, hy - 0.71, 0.1, 10); sc.add(me); cam.position.set(0, 0, 4); cam.updateMatrixWorld(true);
        const old = r.getRenderTarget(), ac = r.autoClear, cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha(); r.setRenderTarget(rt); r.setClearColor(0x000000, 1); r.autoClear = false; r.clear();
        rt.viewport.set(0, 0, 128, 320); rt.scissor.set(0, 0, 128, 320); rt.scissorTest = true; r.setRenderTarget(rt); me.rotation.y = 0; me.updateMatrixWorld(true); r.render(sc, cam);
        // (v11 towers9: the second, turned view is no longer baked: the turn went in round 8)
        r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = ac; rt.scissorTest = false; rt.viewport.set(0, 0, 128, 320); rt.texture.minFilter = THREE.LinearFilter; rt.texture.magFilter = THREE.LinearFilter; rt.texture.generateMipmaps = false;
        HERO_FACE.uniforms.tTwWhoTex.value = rt.texture; HERO_FACE.uniforms.uTwWhoOn.value = 1; console.log('[open2] towers: the android\'s silhouette baked'); } } catch (e) { console.warn('[open2] towers: the android\'s silhouette could not be baked: ' + (e && e.message)); } }
  const seen = { south: f => f < 114, north: f => f >= 70 - 1e-6 && f <= 241, wall: f => f >= 70 - 1e-6 && f <= 241, line: f => f < 114 && (K.lineInHold || !(skyW(f) > 0)) };
  console.log(`[open2] towers built in ${Math.round(performance.now() - t0)} ms`);
  return { group, sets, clock, older: OLDER, heroMast: HERO_MAST, get haldenAt() { return haldenAt; },
    /** true when this system stands in for `metro`'s skyline */
    city: !!sets.north && !K.keepSkyline,
    update(ts, c2, cam) { const f = ctx.frameOf(ts), tau = clock(f); if (sets.wall) Lc.set(ctx.lightsAt(f), f); { const on = (K.always || seen.south(f)) && group.visible && !!group.parent; for (const b of bands) b.visible = on; if (beam) beam.visible = on && skyW(f) > 0.3; }      // v11 towers5 HERO_FACE.uniforms.uTwFace.value.w = tau;
      // v11 towers3: the vast moon's lit limb on the towers and on the hero's face (skyr5's rig.skyLight when it is there; else the moon's place of sky.js), by the hold's weight
      //   alone: 0 at every frame of the flight outside the hold; and that weight for the hero's low rings
      { const hold = skyW(f), L = ctx.skyLight ? ctx.skyLight(ts) : null, F = HERO_FACE.uniforms; let to, E, gold = [0, 0, 0];
        if (L && L.crescent) { to = L.crescent.to; E = L.crescent.color.map(v => v * L.crescent.lux * hold); if (L.goldLux) gold = L.goldColor.map(v => v * L.goldLux); }
        else { const y = SKY_PLACE.moon[0] * Math.PI / 180, e = SKY_PLACE.moon[1] * Math.PI / 180; to = [-Math.sin(y) * Math.cos(e), Math.sin(e), Math.cos(y) * Math.cos(e)]; E = [1.0, 0.93, 0.80].map(v => v * 5 * hold); }
        const k = K.skyLv ?? 0.45; { const u2 = Math.min(1, Math.max(0, (hold - 0.3) / 0.5)), hold2 = u2 * u2 * (3 - 2 * u2); F.uTwSky.value.set(to[0], to[1], to[2], hold2); { const sp = sets.south && sets.south.spot, L0 = F.uTwLamp.value[0], L1 = F.uTwLamp.value[1], lb = gantryLamps[1], lv = (K.lampLv ?? 1) * hold2;      // v11 towers7: (the searchlight's spot and the work head's lamp)
            if (sp && !K.noGantry) { const l = sp.light(tau); L0.set(l[0], l[1], l[2], l[3] * lv); if (beam) { const t = sp.target(tau), h = sp.head(tau), d = _d.set(t[0] - h[0], t[1] - h[1], t[2] - h[2]), len = d.length(); beam.position.set(h[0], h[1], h[2]); beam.scale.set(1.5, len, 1.5); beam.quaternion.setFromUnitVectors(_down, d.normalize()); { const bl = (K.beam ?? 2.4) * hold2; beam.material.uniforms.uLateColor.value.setRGB(0.84 * bl, 0.92 * bl, bl); }      /* v11 towers8: (more scatter in the cone: 0.5 -> 2.4, and wider; the spot's own level is as it was) */ } } else L0.w = 0;
            if (lb && !K.noGantry) { const q = lb(tau); L1.set(q[0], q[1], q[2], q[3] * lv); } else L1.w = 0; } }      // v11 towers6: (the low rings' life and the gantry's lamps come in LATER than the hold's own weight: 0 until that weight is 0.3 (flight frame 57.4). The first finals showed the raking light inside the shutter of flight frame 54 (page frame 81654: largest difference 26): the frame before the hold must be live's) F.uTwSkyE.value.set(E[0] * k, E[1] * k, E[2] * k);
        for (const n in sets) { const u = sets[n].material.uniforms; if (!u.uSkyDir) continue; u.uSkyDir.value.set(to[0], to[1], to[2]); u.uSkyE.value.set(E[0] * k, E[1] * k, E[2] * k); u.uGoldE.value.set(gold[0], gold[1], gold[2]); } } if (sets.south) { const A = sets.south.material.uniforms.uAir.value, u = Math.min(1, Math.max(0, (f - 40) / 14)); A.y = A.w * u * u * (3 - 2 * u); }      // v11 towers2: (the towers' own haze comes in between flight frames 40 and 54: in the macro the far towers' lights are discs of the lens and stay as they were) if (own) setLights(U, ctx.lightsAt(f), f, ctx.engine);
      for (const n in sets) { const on = K.always || seen[n](f); sets[n].group.visible = on; if (on) sets[n].update(tau); }
      { const on0 = (K.always || seen.south(f)) && group.visible && !!group.parent, cq = ctx.engine && ctx.engine.camera ? ctx.engine.camera.quaternion : null; for (const G of glows) { const on = on0 && (G.set !== 'line' || seen.line(f)); G.m.visible = on; if (on) { const p = G.pos(); G.m.position.set(p[0], p[1], p[2]); if (cq) G.m.quaternion.copy(cq); } } }      // v11 towers3: (the glows)
      for (const { st, n } of steams) { const on = (K.always || seen[n](f)) && group.visible && !!group.parent; st.mesh.visible = on; if (on && cam) st.update(cam.pos, tau); } },
    frame() {},
    stats: () => ({ triangles: Object.values(sets).reduce((a, s) => a + s.triangles, 0), drawCalls: Object.values(sets).reduce((a, s) => a + s.drawCalls, 0) + steams.length, textures: [], lights: 0, shadowMaps: 0 }) };
}
