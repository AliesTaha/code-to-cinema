// engraver.js (v11 r3 open2, Amendment B of the bible). THE SYSTEM `engraver`: THE ENGRAVER AND ITS SPARKS: the machine that writes the Register.
//   the rail on ring 27's lower lip and the carriage on it, in the gap behind the gallery;
//   ARM 1 and its CUTTING HEAD (a gouging torch, leaning: the dark nozzle beyond the fly in frame 0, its white-orange point; it finishes the 4 of GLM 5.4 at 13,
//     lifts, slides to GLM 5.4's empty verdict cell, is there at 21 and WAITS, its nib pointing into the cell, its tip going dark, a wisp of steam off it);
//   THE SPARKS: ballistic bodies that become streaks by the open shutter, strike the wet steel and skip off it, burst into forks, and die orange (never red);
//     their images in the wet steel; THE spark that lands 1 cm from the fly at 14 and pops; its FLARE, flung out past the fly, whose light throws
//     THE FLY'S GIANT SHADOW across GLM 5.4 (16 to 19);
//   ARM 2 and its SPINDLE: three metres to the left it cuts a verdict cell through (sparks 44 to 48): at 47 a new star opens;
//   six carriages a ring.
// Frames 0 to 60. Contract: lab/v11/open2/BIBLE.md, B.1 (B.1.3, B.1.6); what is decided beyond it: lab/v11/open2/engraver/DECISIONS.md.
//
//   export async function createEngraver(rig) -> { group, update(ts, ctx, cam), frame(t, cam), stats(), sparksAt(frame), flareAt(frame), arcLightAt(frame), headAt(frame), drillAt(frame) }
//     sparksAt(f)    -> [{ p [s, v, w] (plate coordinates), vel, age (s), k (0 .. 1.3: how hot), r (m), kind }]: for `air`'s puffs and `fly`'s flinch
//     flareAt(f)     -> { p (plate), cd, color, on }: the flare as a light (14 to 20.5), for `air` if it gives the fly's own body that light
//     arcLightAt(f)  -> { p (plate), on }: where the cutting arc's light really stands
// EVERYTHING IS IN PLATE COORDINATES (`group` stands at rig.plateFrame: bible B.1.4, point 2); the things of light are in rig.late, in a group that stands there too.
// Switches for its own pictures: ?k={"o2":{"engraver":{"sparks":0,"mirror":0,"flare":0,"star":0,"far":0,"gain":0.33}}}
// HARD EDGES KEPT: nothing of arm 1 nearer the lens's path than 0.25 m from 15 to 34 (measured: tools/kincheck.mjs); no spark within 20 mm of the lens before 15.5;
// none between the lens and the fly; none within 13 mm of the fly but THE spark of 14; the arc out by 14.5 (map.js PLATE.arcOn) and never red; nothing of the head
// over v = 0.02; nothing before the cast words.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLATE, REGISTER, o2ToPlate } from './map.js';
import { COLOR } from './lights.js';
import { fbm1 } from '../film/util.js';
import * as KIN from './engraver/kin.js';
import { materials, buildArm, poseArm, buildCarriage, carriageSkin } from './engraver/machine.js';
import { buildHead, buildSpindle } from './engraver/head.js';
import { makeStreaks, makeSegment, makeGlow, makePool } from './engraver/sparks.js';
import { fallbackEnv } from './engraver/tex.js';
import { makeSteam } from './engraver/steam.js';
// v11 owner18 open3:
import { NOFLY } from './nofly.js';

export const sparksAt = KIN.sparksAt, flareAt = KIN.flareAt, arcLightAt = KIN.arcLightAt;
const GAIN = 0.33;      // the share of the shutter each sub-frame's stretch of a streak covers (sparks.js; DECISIONS.md, 1)
const HEAT = k => [k, k * (0.50 + 0.24 * Math.min(k, 1)), k * (0.15 + 0.31 * Math.min(k, 1))];

export async function createEngraver(rig) {
  const Kx = (rig.K && rig.K.o2 && rig.K.o2.engraver) || {}, group = new THREE.Group(); group.name = 'open2-engraver';
  // (?k o2.engraver.off = 1: nothing of it is built: for measuring what it costs against the same frame with it)
  if (Kx.off) return { group, sparksAt: KIN.sparksAt, flareAt: KIN.flareAt, arcLightAt: KIN.arcLightAt, headAt: KIN.headAt, drillAt: KIN.drillAt, update() {}, frame() {}, stats: () => ({ triangles: 0, drawCalls: 0, textures: [], lights: 0, shadowMaps: 0 }) };
  const place = g => { if (rig.plateFrame) { g.position.copy(rig.plateFrame.position); g.quaternion.copy(rig.plateFrame.quaternion); } return g; }; place(group);
  const env = rig.env || fallbackEnv(rig.engine.renderer, REGISTER.n), { M, texList } = materials(env); let tris = 0, calls = 0;
  const countCalls = g => { let n = 0; g.traverse(o => { if (o.isMesh) n++; }); return n; };
  // ---- the rail, the carriage ----
  const skin = carriageSkin(M); texList.push(skin.tex);
  const carriage = buildCarriage({ ...M, paint: skin.mat }); group.add(carriage); tris += carriage.userData.tris;
  // ---- arm 1 and THE CUTTING HEAD; arm 2 and THE SPINDLE ----
  const arm1 = buildArm(M, KIN.ARM[0], 1.45), arm2 = buildArm(M, KIN.ARM[1], 1.75); group.add(arm1.upper, arm1.fore, arm2.upper, arm2.fore); tris += arm1.tris + arm2.tris;
  const head = buildHead(M); { const B = KIN.HEAD_BASIS; head.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...B.x), new THREE.Vector3(...B.y), new THREE.Vector3(...B.z))); } group.add(head); tris += head.userData.tris; if (head.userData.sleeveTex) texList.push(head.userData.sleeveTex);
  const spindle = buildSpindle(M); { const d = KIN.drillAt(44), z = new THREE.Vector3(...d.axis), y = new THREE.Vector3(0, 1, 0), x = new THREE.Vector3().crossVectors(y, z); spindle.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); } group.add(spindle); tris += spindle.userData.tris;
  // ---- the five other carriages of ring 27 (far, cheap; nothing of them is in the flight's frames but in a mirror or a bead) ----
  const farG = new THREE.Group(); farG.name = 'open2-engraver-far'; farG.position.set(0, 0, -KIN.R); group.add(farG);
  // (where they stand: `register`'s own list of the plates the six carriages write at (register/names.js CARRIAGES: 0, 26, 52, 79, 105, 131 of 157) when it has one; every sixth of the ring otherwise)
  const CAR = rig.register && rig.register.names && Array.isArray(rig.register.names.CARRIAGES) && rig.register.names.CARRIAGES.length === REGISTER.engraver.perRing ? rig.register.names.CARRIAGES : null;
  const farArcOf = i => (CAR ? CAR[i] / REGISTER.perRing : i / REGISTER.engraver.perRing) * 2 * Math.PI * KIN.R;
  if (Kx.far !== 0) { const proto = buildCarriage(M, { far: true }), mats = new Map(), mx = new THREE.Matrix4(), tr = new THREE.Matrix4().makeTranslation(0, 0, KIN.R);
    for (let i = 1; i < REGISTER.engraver.perRing; i++) { mx.makeRotationY(farArcOf(i) / KIN.R).multiply(tr); proto.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(mx); if (!mats.has(o.material)) mats.set(o.material, []); mats.get(o.material).push(g); }); tris += proto.userData.tris; }
    for (const [mat, list] of mats) { const m = new THREE.Mesh(mergeGeometries(list, false), mat); m.name = 'open2-engraver-far-part'; m.frustumCulled = true; farG.add(m); } }
  // their arcs: each of the five is cutting names in its own sixth of the ring: a white-orange point that flickers and rests (a pure function of the frame; one draw call)
  const farArc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), REGISTER.engraver.perRing - 1), farCol = new THREE.Color();
  { const m4 = new THREE.Matrix4(); for (let i = 1; i < REGISTER.engraver.perRing; i++) { const p = KIN.bend(0.09 + farArcOf(i), 0.011 + 0.032 * ((i * 7) % 30), 0.006); m4.makeTranslation(p[0], p[1], p[2]); farArc.setMatrixAt(i - 1, m4); farArc.setColorAt(i - 1, farCol.setRGB(0, 0, 0)); }
    farArc.name = 'open2-engraver-far-arcs'; farArc.frustumCulled = false; if (Kx.far !== 0) { group.add(farArc); tris += 80 * (REGISTER.engraver.perRing - 1); } }
  // ---- THE NEW STAR that arm 2 opens at 47 (`register` owns the pin: this one stands in for it in the engraver's own pictures; ?k o2.engraver.star = 0 puts it out) ----
  const D = KIN.DRILL, star = new THREE.Mesh(new THREE.CircleGeometry(0.0046, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(COLOR.window[0] * 96, COLOR.window[1] * 96, COLOR.window[2] * 96), fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }));
  { const n = D.F.n; star.position.set(D.P[0] + n[0] * 0.0004, D.P[1], D.P[2] + n[2] * 0.0004); star.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n)); star.name = 'open2-engraver-newstar'; group.add(star); tris += 20; }
  // ---- the things of light, in rig.late ----
  const late = place(new THREE.Group()); late.name = 'open2-engraver-late'; if (rig.late) rig.late.add(late); else console.warn('[open2] engraver: no rig.late: its sparks, arcs and glows are not drawn');
  const S = makeStreaks(PLATE.extent); if (Kx.sparks !== 0) late.add(S.streaks); if (Kx.sparks !== 0 && Kx.mirror !== 0) late.add(S.mirror); tris += S.triangles * (Kx.mirror !== 0 ? 2 : 1);
  const arcSeg = makeSegment(0.0005), arcSegM = makeSegment(0.0005, true), arcGlow = makeGlow({ core: 0.062, halo: 0.022, fall: 0.15, soft: 0.003 }), arcVeil = makeGlow({ core: 0.001, halo: 0.010, fall: 0.30, soft: 0.02 }); late.add(arcSeg, arcSegM, arcGlow, arcVeil);
  const drillGlow = makeGlow({ core: 0.05, halo: 0.035, fall: 0.16, soft: 0.05 }), burstGlow = makeGlow({ core: 0.20, halo: 0.07, fall: 0.25, soft: 0.05 }), starGlow = makeGlow({ core: 0.09, halo: 0.05, fall: 0.22, soft: 0.02 }), tipGlow = makeGlow({ core: 0.18, halo: 0.03, fall: 0.3, soft: 0.002 }); late.add(drillGlow, burstGlow, starGlow, tipGlow);
  const pool = makePool(PLATE.extent, 0.014); if (Kx.flare !== 0) late.add(pool);
  // (the sheet of the globule's and the flare's light is a STAND-IN for a lamp: flat light, as on dark mill scale (albedo 0.028), by three.js's own distance rule; on real steel it is a veil: DECISIONS 2)
  pool.material.uniforms.uAlbedo.value = Kx.albedo ?? 0.028; pool.material.uniforms.uMinD2.value = 0.01;
  const ST = makeSteam(); if (Kx.steam !== 0) late.add(ST.mesh);
  // the light the hot nib throws on the steel before it (the empty cell is seen by it, 19 to 31): a sheet as the flare's, without a shadow
  const tipPool = makePool({ s: [0.05, 0.45], v: [-0.12, 0.14] }, 0.014); tipPool.material.uniforms.uShadow.value = 0; tipPool.material.uniforms.uR0.value = 0.004; tipPool.name = 'open2-engraver-nib-pool'; late.add(tipPool);
  // the white light that comes out of the new hole stands in the cutter's dust as a shaft (47 to about 54)
  const beam = makeSegment(0.05); late.add(beam);
  tris += 60;
  const gq = new THREE.Quaternion(), V = a => new THREE.Vector3(a[0], a[1], a[2]), fz = new THREE.Vector3(), fy = new THREE.Vector3(), fx = new THREE.Vector3(), nW = new THREE.Vector3(0, 0, 1);
  const flick = f => 1 + 0.12 * fbm1(f / 24 * 50.0, 5, 2);      // (lights.js's own flicker of the arc: the glow and the light breathe together)
  // where the fly is (the `fly` system's own path when it gives one that is a place; otherwise the table of the `fly` builder's path in kin.js, which THE FLARE is solved against)
  // (the fly is "gone by 18.5": whatever a path says after that, the shadow's fly goes on as it was going at 18.5: straight, at its speed of 18.25 to 18.5)
  const seenRaw = f => { const p = rig.fly && rig.fly.seenAt ? rig.fly.seenAt(f) : null; return p && isFinite(p[0]) && isFinite(p[1]) && isFinite(p[2]) ? o2ToPlate(p) : KIN.flyAt1(f); };
  const seen = f => { if (f <= 18.5) return seenRaw(f); const a = seenRaw(18.5), b = seenRaw(18.25), k = (f - 18.5) / 0.25; return [a[0] + (a[0] - b[0]) * k, a[1] + (a[1] - b[1]) * k, a[2] + (a[2] - b[2]) * k]; };

  // how the fly is turned (x its left, y its back, z its head): from the `fly` system's own shadowAt (its head and tail balls, its two wings' discs) when it gives
  // them; else head up on the steel to 15 and along its path after. (Its path turns back on itself where it hangs, at 16: the path alone would spin the shadow.)
  const turned = fc => { const sh = fc > 15.02 && rig.fly && rig.fly.shadowAt ? rig.fly.shadowAt(Math.min(fc, 18.5)) : null;
    if (sh && sh.balls && sh.balls.length >= 4 && sh.wings && sh.wings.length >= 2) { const hd = sh.balls[0], tl = sh.balls[3], a = sh.wings[0], b = sh.wings[1]; fz.set(hd[0] - tl[0], hd[1] - tl[1], hd[2] - tl[2]); fx.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      if (fz.lengthSq() > 1e-12 && fx.lengthSq() > 1e-12) { fz.normalize(); fx.addScaledVector(fz, -fx.dot(fz)); if (fx.lengthSq() > 1e-12) { fx.normalize(); fy.crossVectors(fz, fx).normalize(); if (isFinite(fy.x + fz.x + fx.x)) return; } } }
    if (fc <= 15.02) { fz.set(0, 1, 0); fy.set(0, 0, 1); } else { const a = seen(fc - 0.2), b = seen(fc + 0.2); fz.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); if (fz.lengthSq() < 1e-14) fz.set(0, 1, 0); fz.normalize(); fy.copy(nW).addScaledVector(fz, -nW.dot(fz)); if (fy.lengthSq() < 1e-8) fy.set(0, 1, 0); fy.normalize(); }
    fx.crossVectors(fy, fz).normalize(); };

  function pose(f, ts, ctx) {
    const on = f > -2 && f < 61; group.visible = on; late.visible = on; if (!on) return;
    const fc = Math.max(f, 0), h = KIN.headAt(fc), d = KIN.drillAt(fc);
    // (for the engraver's own pictures: ?k o2.engraver.noSpill = 1 puts out, to frame 33, the blockout floods that spill on the names: the bible has nothing of them under y = 10)
    if (Kx.noSpill && rig.lights && rig.lights.floods) { const k = KIN.smooth((fc - 33) / 3); for (const l of rig.lights.floods) l.intensity *= k; }
    head.position.set(h.M[0], h.M[1], h.M[2]); poseArm(arm1, KIN.armAt(0, fc));
    spindle.position.set(d.tip[0], d.tip[1] + d.shake, d.tip[2]); spindle.userData.cutter.rotation.z = d.spin; poseArm(arm2, KIN.armAt(1, fc));
    // the five far arcs: each cuts for a second or two and rests, on its own clock
    if (Kx.far !== 0) { const c = COLOR.arc; for (let i = 0; i < REGISTER.engraver.perRing - 1; i++) { const ph = (fc / 24 + i * 1.37) % 3.1, on = ph < 1.9 ? 1 : 0, lv = 96 * on * (1 + 0.12 * fbm1(fc / 24 * 50.0 + i * 17.3, 5, 2)); farArc.setColorAt(i, farCol.setRGB(c[0] * lv, c[1] * lv, c[2] * lv)); } farArc.instanceColor.needsUpdate = true; }
    // the beads of water on the head throw back whatever is bright in the night as points of light: discs when the head is still and out of focus (frame 0), and
    // while it SLIDES (13 to 21, 0.6 m/s) 128 copies of each, strewn along its way: the engine's lens makes a cloud of blocks of a small bright thing that moves
    // out of focus (the gallery's floods do it in frame 15 as the lens starts to move: lab/v11/open2/engraver/work/d15_compare.jpg, its third picture is without
    // this system). So their shine goes down as the head moves and comes back as it settles at the cell
    { const mv = KIN.smooth((fc - 13.2) / 1.0) * (1 - KIN.smooth((fc - 20.3) / 1.2)); M.water.envMapIntensity = (Kx.beads === 0 ? 0 : 2.0) * (1 - 0.93 * mv); head.userData.beadMesh.visible = Kx.beads !== 0; }
    // the nozzle's own heat: white-orange while it cuts, dimming to nothing after (never through red)
    { const hh = h.tipHeat ** 1.5, e = HEAT(Math.max(0.3, Math.min(1, 0.25 + 0.75 * (h.on > 0.05 ? 1 : hh * 0.6)))).map((x, i, a) => x / a[0]), k = (h.on > 0.05 ? 22 : 9) * hh; M.copper.emissive.setRGB(e[0] * k, e[1] * k, e[2] * k);      // (white-orange in the arc, orange after: the same hue law as the trenches' heat)
      // (the cup, the ring and the insulator glow by the steel the nib lights: less as the head lifts off it: at 12 mm of lift a fifth)
      const prox = (PLATE.arcStandoff / (PLATE.arcStandoff + Math.max(h.lift, 0))) ** 2;
      for (const q of head.userData.glow) q.m.emissive.setRGB(e[0] * q.k * hh * prox, e[1] * q.k * hh * prox * 0.92, e[2] * q.k * hh * prox * 0.8);
      // (the way the torch points, in view space: the lens's shift over its aperture does not turn it)
      gq.copy(rig.engine.camera.quaternion).invert(); head.userData.glowDir.value.set(KIN.AXIS[0], KIN.AXIS[1], KIN.AXIS[2]).applyQuaternion(group.quaternion).applyQuaternion(gq).normalize();
      // (?k o2.engraver.pilot = 1: while it waits its igniter ticks, twice a second, a frame long: the light on the empty cell beats like a cursor. OFF by default: the bible has "its arc out")
      const tq = (((fc - 22) % 6 + 6) % 6 - 0.5) / 0.45, tick = Kx.pilot && fc > 21 ? Math.exp(-tq * tq) : 0;
      const u = tipPool.material.uniforms, cd = 0.011 * (typeof Kx.nib === 'number' ? Kx.nib : 1) * hh * (1 - 0.6 * h.on) * (1 + 3.5 * tick); tipPool.visible = cd > 1e-5 && fc < 60;
      if (tipPool.visible) { u.uL.value.set(h.M[0], h.M[1], h.M[2]); u.uAim.value.set(KIN.AXIS[0], KIN.AXIS[1], KIN.AXIS[2]); u.uCd.value = cd; u.uColor.value.set(1.0, 0.60, 0.28); } }
    // THE STREAKS: the stretch of each path that this sub-frame's share of the shutter covers
    { const L = rig.engine.lens, T = (L.shutter ?? 0.5) / (ctx.fps || 24), n = ctx.spp || 1, tau = f / KIN.FPS; let tc = tau, wh = 0.5 * T;
      if (n > 1) { const ph = L.shutterPhase || 0, u0 = (ts - ctx.t) / T + 0.5 - ph, k = Math.min(n - 1, Math.max(0, Math.floor(u0 * n))), m = Math.max(1, Math.round((Kx.gain ?? GAIN) * n)); tc = tau + ((k + 0.5) / n - 0.5 + ph) * T - (ts - ctx.t); wh = m * T / n; }
      S.set(tc, wh, 1); const any = (f > -1 && f < 29) || (f > 43.5 && f < 61); S.streaks.visible = any; S.mirror.visible = f < 29; }
    // THE ARC of arm 1: a white point where it meets the steel, its jet from the nozzle's mouth, its glow and a veil in the wet air
    { const lv = h.on * flick(fc), c = COLOR.arc; arcSeg.visible = arcSegM.visible = arcGlow.visible = arcVeil.visible = lv > 0.002;
      if (lv > 0.002) { const u = arcSeg.material.uniforms; u.uA.value.set(h.K[0], h.K[1], 0.0002); u.uB.value.set(h.M[0], h.M[1], h.M[2]); u.uRad.value = 0.00085 * (0.85 + 0.3 * lv); u.uColor.value.set(1.0 * 150 * lv, 0.88 * 150 * lv, 0.70 * 150 * lv); u.uAlong.value.set(1.0, 0.22);
        const um = arcSegM.material.uniforms; um.uA.value.set(h.K[0], h.K[1], -0.0002); um.uB.value.set(h.M[0], h.M[1], -h.M[2]); um.uRad.value = 0.0013; um.uColor.value.set(1.0 * 40 * lv, 0.88 * 40 * lv, 0.70 * 40 * lv); um.uAlong.value.set(1.0, 0.0);      // (its image in the wet steel)
        const g = arcGlow.material.uniforms; g.uAt.value.set(h.K[0] + 0.0006, h.K[1] - 0.0002, 0.0011); g.uRad.value = 0.020; g.uColor.value.set(c[0] * 170 * lv, c[1] * 170 * lv, c[2] * 170 * lv);
        const w = arcVeil.material.uniforms; w.uAt.value.set(h.K[0] + 0.002, h.K[1] + 0.004, 0.006); w.uRad.value = 0.075; w.uColor.value.set(c[0] * 96 * lv, c[1] * 96 * lv, c[2] * 96 * lv); } }
    // the nozzle's glow after the arc (a small warm bloom at its mouth while it is still hot)
    { const k = h.tipHeat ** 1.5 * (1 - h.on) * (f < 44 ? 1 : 0); tipGlow.visible = k > 0.01; if (tipGlow.visible) { const g = tipGlow.material.uniforms; g.uAt.value.set(h.M[0], h.M[1], h.M[2]); g.uRad.value = 0.012; g.uColor.value.set(7 * k, 7 * 0.60 * k, 7 * 0.28 * k); } }      // (orange: the arc's white is gone with the arc)
    // ARM 2: the cutter's fire (44 to 48), the white light that comes through at 47, the new star
    { const lv = d.on * flick(fc + 31.7) * Math.min(1, (fc - D.from) / 0.4 + 0.3), c = COLOR.arc, n = D.F.n, at = [D.P[0] + n[0] * 0.006, D.P[1], D.P[2] + n[2] * 0.006]; drillGlow.visible = lv > 0.002;
      if (drillGlow.visible) { const g = drillGlow.material.uniforms; g.uAt.value.set(at[0], at[1], at[2]); g.uRad.value = 0.30; g.uColor.value.set(c[0] * 110 * lv, c[1] * 110 * lv, c[2] * 110 * lv); }
      const br = fc >= D.open ? Math.exp(-(fc - D.open) / 0.9) : 0, w = COLOR.window; burstGlow.visible = br > 0.01; if (burstGlow.visible) { const g = burstGlow.material.uniforms; g.uAt.value.set(at[0], at[1], at[2]); g.uRad.value = 0.42; g.uColor.value.set(w[0] * 96 * br, w[1] * 96 * br, w[2] * 96 * br); }
      const so = Kx.star === 0 ? 0 : d.through; star.visible = so > 0; starGlow.visible = so > 0; if (so) { const g = starGlow.material.uniforms; g.uAt.value.set(at[0], at[1], at[2]); g.uRad.value = 0.11; g.uColor.value.set(w[0] * 96, w[1] * 96, w[2] * 96); } }
    // the smoke, the steam, the dust: what lights them now
    { const u = ST.uniforms, c = COLOR.arc, w = COLOR.window, n = D.F.n, e = HEAT(1.0), S = 0.0012; u.uT.value = f / KIN.FPS; ST.mesh.visible = (f > -1 && f < 42) || (f > 43.5 && f < 61);
      if (d.on) { const lv = 60 * flick(fc + 31.7) * S; u.uArcPos.value.set(D.P[0] + n[0] * 0.012, D.P[1], D.P[2] + n[2] * 0.012); u.uArcI.value.set(c[0] * lv, c[1] * lv, c[2] * lv); }
      else { const al = KIN.arcLightAt(fc), lv = 2.4 * h.on * flick(fc) * S; u.uArcPos.value.set(al.p[0], al.p[1], al.p[2]); u.uArcI.value.set(c[0] * lv, c[1] * lv, c[2] * lv); }
      const th = h.tipHeat * 0.0020; u.uTipPos.value.set(h.M[0], h.M[1], h.M[2]); u.uTipI.value.set(e[0] * th, e[1] * th, e[2] * th);
      const hk = 1.6 * Math.exp(-Math.max(fc - 13, 0) / 22); u.uHeatI.value.set(e[0] * hk, e[1] * hk, e[2] * hk); u.uAmb.value.set(0.10, 0.15, 0.24);
      const be = fc >= D.open ? (1 - Math.exp(-(fc - D.open) / 0.25)) * Math.exp(-Math.max(fc - D.open - 0.3, 0) / 3.2) : 0; u.uBeamI.value.set(w[0] * 2.2 * be, w[1] * 2.2 * be, w[2] * 2.2 * be);
      beam.visible = be > 0.01 && Kx.star !== 0; if (beam.visible) { const b = beam.material.uniforms; b.uA.value.set(D.P[0] + n[0] * 0.004, D.P[1], D.P[2] + n[2] * 0.004); b.uB.value.set(D.P[0] + n[0] * 0.95, D.P[1] - 0.01, D.P[2] + n[2] * 0.95); b.uRad.value = 0.017; b.uColor.value.set(w[0] * 16 * be, w[1] * 16 * be, w[2] * 16 * be); b.uAlong.value.set(1.0, 0.0); } }
    // THE FLARE'S LIGHT ON THE STEEL and THE FLY'S SHADOW in it
    // (when `air` gives the flare a lamp of its own (rig.lights.flare, from rig.lights.flareFrom: DECISIONS 2) the lamp lights the steel and the real fly throws the
    //  shadow: this sheet is then not drawn from that frame, unless ?k o2.engraver.flare is a number: the sheet's level, whatever `air` does)
    { const fl = KIN.flareAt(fc), u = pool.material.uniforms, lamp = typeof Kx.flare !== 'number' && rig.lights && rig.lights.flare ? (rig.lights.flareFrom ?? 14.5) : Infinity; pool.visible = fl.on > 0.002 && fc < lamp;
      if (pool.visible) { u.uL.value.set(fl.p[0], fl.p[1], fl.p[2]); u.uCd.value = fl.cd * (typeof Kx.flare === 'number' ? Kx.flare : 1); u.uColor.value.set(fl.color[0], fl.color[1], fl.color[2]);
        const p = seen(fc); u.uFlyP.value.set(p[0], p[1], p[2]); const fa = KIN.smooth((fc - 15) / 0.35); u.uFlight.value = fa; u.uWing.value = Math.sin(2 * Math.PI * 190 * (f / KIN.FPS));
        turned(fc); u.uFx.value.copy(fx); u.uFy.value.copy(fy); u.uFz.value.copy(fz); u.uShadow.value = NOFLY ? 0 : 1 - KIN.smooth((fc - 18.9) / 0.4); /* v11 owner18 open3: NO FLY: nothing throws a shadow in the flare */ } }      // (by 19 the shadow has grown past the frame's right edge (kin.js FLARE); from 19.3 there is none, whatever `seenAt` says of the fly then: no shadow comes back while the name is read)
  }
  pose(0, 0, { t: 0, spp: 1, fps: 24 });
  calls = countCalls(group) + countCalls(late);
  return { group, sparksAt: KIN.sparksAt, flareAt: KIN.flareAt, arcLightAt: KIN.arcLightAt, headAt: KIN.headAt, drillAt: KIN.drillAt,
    update(ts, ctx, cam) { pose(rig.frameOf(ts), ts, ctx); }, frame(t, cam) {},
    stats: () => ({ triangles: Math.round(tris), drawCalls: calls, textures: texList, lights: 0, shadowMaps: 0, sparks: KIN.SPARKS.length }) };
}
