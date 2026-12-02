// fly.js (v11 r3 open2). THE SYSTEM `fly`: the fly itself at macro quality; its cleaning, its take-off; where it is while it is seen and not yet the lens
// (seenAt); its hand on the lens while the lens is the fly (dynamics: flight.js setDynamics); the passage of the bars; and the cell scene's first shot (cell_fly).
// Contract: lab/v11/open2/BIBLE.md (B.1.6 and 9.2). Hand-over: lab/v11/open2/fly/README.md. Decisions: lab/v11/open2/fly/DECISIONS.md.
// AMENDMENT B: it stands on THE REGISTER's hero plate (map.js PLATE.fly): head up on vertical wet steel, astride the stem of the G of GLM 5.4; it rubs its forelegs
// (0 to 12), turns at the spark (14), jumps at 15 straight at the lens and over it (16), and is gone by 18.5. From 17 the lens is the fly.
//
//   export async function createFly(rig) -> { group, update(ts, ctx, cam), frame(t, cam), stats(), seenAt(f), shadowAt(f), animal }
//   seenAt(f) -> [x, y, z] O2 metres: where the middle of the fly is at frame f (0 .. 19). Until 15: 2.3 mm along the text from PLATE.fly (PLATE.fly is under its
//   left side: its near eye is on the point flight.js focuses frame 0 on; fly/act.js ON_FOCUS). After 15: its own leap (DECISIONS.md, 1).
//   shadowAt(f) -> what its body keeps off the steel (balls in plate coordinates), for `plate` if the arc's shadow map does not hold it (B.1.6)
// THE FILES: fly/model.js (the animal's shape: skin, eyes, legs, 2,900 bristles; its bones), fly/shade.js (what it is made of and how it is lit), fly/animal.js (the
// two put together: the cell scene's fly is the same animal), fly/act.js (what it does on the plate, frame by frame), fly/dyn.js (its hand on the lens, the cell's path).
// Test switches (?k={"o2":{"fly":{...}}}): at: <frame> (hold the act at that frame), after: <0..1> (the light that is left of the cut after the arc is out),
//   dust, hair, sheen, thru, facet (shade.js), arcShadow: 1 (let the blockout's arc throw a shadow: to see what the fly throws into a shadow map), level, dyn: <0..1> (its hand on the lens), wet: 0 (no beads of rain on it), sh: 0 (no shadows of its own: the four balls), shift: [s, v, w] mm (a TEST: the fly moved on the plate, feet and all: [-2.3, 0, 0] puts its middle back on PLATE.fly and its near eye out of focus), soft: 0 (the star and the arc as points), beam: <n> (how much more of the star's light goes along its bore: 2.2),
//   retreat: 1 (a float of 0.7 mm while GLM 5.4 is read, 19 to 31: OUTSIDE the contract, which has the lens's dynamics at zero there: DECISIONS.md, 10).
import * as THREE from 'three';
import { SIZES, PLATE, o2ToPlate } from './map.js';
import { UHD } from '../engine/uhd.js';
import { makeAnimal } from './fly/animal.js';
import { actAt, seenAt, shadowAt, GONE } from './fly/act.js';
import { setDynamics } from './flight.js';
import { dynamics } from './fly/dyn.js';
// v11 owner18 open3:
import { NOFLY } from './nofly.js';

export async function createFly(rig) {
  const group = new THREE.Group(); group.name = 'open2-fly'; if (rig.plateFrame) { group.position.copy(rig.plateFrame.position); group.quaternion.copy(rig.plateFrame.quaternion); }
  const K = (rig.K && rig.K.o2 && rig.K.o2.fly) || {};
  const A = makeAnimal({ length: SIZES.fly, detail: rig.draft ? 0.6 : 1, copies: 16, wingSize: UHD.px(2048, 4096), wet: K.wet === undefined ? true : !!K.wet }); group.add(A.root);
  for (const [k, u] of [['dust', 'uDust'], ['hair', 'uHair'], ['facet', 'uFacet']]) if (K[k] !== undefined) A.mats.body.uniforms[u].value = +K[k];
  for (const [k, u] of [['sheen', 'uSheen'], ['thru', 'uThru']]) if (K[k] !== undefined) A.mats.wing.uniforms[u].value = +K[k];
  if (K.arcShadow && rig.lights && rig.lights.arc) { const l = rig.lights.arc; l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.camera.near = 0.002; l.shadow.camera.far = 0.6; l.shadow.bias = -0.00002; l.shadow.normalBias = 0.00004; l.shadow.radius = 1.5;
    if (rig.plate && rig.plate.group) rig.plate.group.traverse(o => { if (o.isMesh) o.receiveShadow = true; }); }      // (a TEST: the blockout's arc throws no shadow and its plate takes none)
  // its hand on the lens while the lens is the fly (flight.js; zero in the frames the contract names). ?k={"o2":{"fly":{"dyn":0}}} takes it off; a number scales it
  { const g = K.dyn === undefined ? 1 : +K.dyn, opt = { retreat: +(K.retreat || 0) }; setDynamics(g > 0 ? f => { const d = dynamics(f, opt); return d && g !== 1 ? { dpos: d.dpos.map(x => x * g), droll: d.droll * g } : d; } : null); }
  const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const SHADOWS = K.sh === undefined ? true : !!K.sh;
  /** the lights of frame f, from the table (lights.js), in plate coordinates: the arc, the star, the trench under it, and what is left of the cut when the arc is out */
  const lightsFor = (f, ctx, flyAt = null) => { const T = rig.lightsAt(f), P = o2ToPlate, rnd = d => (ctx && ctx.rand ? ctx.rand(d) : 0.5), sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // (B.1.2: at 16 it is "lit orange from below by the trench and the last of the arc"; map.js PLATE.arcOn puts the arc out at 14.5. What is left then: the white-hot
    //  end of the cut, the nozzle's tip, the last sparks: a light of 3.2 cd where the cut ended (the arc itself is 2.4), gone in a quarter of a second. `air` owns the table: DECISIONS.md, 2)
    const after = (K.after ?? 1) * 3.2 * sm(13, 14.5, f) * Math.exp(-Math.max(f - 14.5, 0) / 2.2), cut = T.arc.cd + after;
    const sky = mul(T.ambient.sky, T.ambient.level), bounce = mul(T.arc.color, cut * 2.5);
    // (THE STAR IS A HOLE OF 9 mm: a light with a size. Its SHADOWS are thrown from another place of its disc in every sub-frame (dims 150, 151): the shadows of its
    //  legs on its body are soft. Its LIGHT is counted from its middle: a glint that jumped with the light from sub-frame to sub-frame was a row of 128 dots along
    //  every glossy leg (seen in frame 16, where the star is 17 mm under it). The arc is a millimetre wide (152, 153).)
    const sr = 0.0040 * Math.sqrt(rnd(150)), sa = 6.2832 * rnd(151), star = P(T.star.pos), ar = 0.0006 * Math.sqrt(rnd(152)), aa = 6.2832 * rnd(153), arc = P(T.arc.pos), SOFT = K.soft === undefined ? 1 : +K.soft;
    const starJ = [star[0] + SOFT * sr * Math.cos(sa), star[1] + SOFT * sr * Math.sin(sa), star[2]], arcJ = [arc[0], arc[1] + SOFT * ar * Math.cos(aa), arc[2] + SOFT * ar * Math.sin(aa)], cutJ = [0.090, 0.011 + SOFT * ar * Math.cos(aa), 0.010 + SOFT * ar * Math.sin(aa)];
    // (THE STAR SHINES OUT OF A BORE: more of its light goes along the bore's axis than along the wall. The table has one number for it (0.06 cd): the fly reads that
    //  number beside the bore (frame 0: it stands 23 mm along the wall from it) and up to 3.2 times it over the bore (the hang of frame 16). K.beam; DECISIONS.md, 3)
    const fp = flyAt || PLATE.fly, dsx = fp[0] - star[0], dsy = fp[1] - star[1], dsz = Math.max(fp[2] - star[2], 0), ca = dsz / Math.max(Math.hypot(dsx, dsy, dsz), 1e-6), beam = 1 + (K.beam === undefined ? 2.2 : +K.beam) * ca * ca;
    return { points: [{ pos: arc, color: mul(T.arc.color, T.arc.cd), range: T.arc.range }, { pos: star, color: mul(T.star.color, T.star.cd * beam), range: T.star.range },
        { pos: P(T.belly.pos), color: mul(T.belly.color, T.belly.cd), range: T.belly.range, fill: true }, { pos: [0.090, 0.011, 0.010], color: mul(T.arc.color, after), range: 2.5 }],
      dir: null, sky, gnd: add(mul(T.ambient.ground, T.ambient.level), bounce), up: [0, 0.7071, 0.7071], plane: { n: [0, 0, 1], p: [0, 0, 0] },
      env: [add(mul(T.arc.color, cut * 2.1), mul(sky, 0.12)), mul(sky, 1 / Math.PI), mul(sky, 0.3 / Math.PI)], level: K.level ?? 1, cast: [starJ, f < 13.5 ? arcJ : cutJ] }; };
  const pose = (f, ctx) => { if (K.at !== undefined) f = +K.at; const a = actAt(f, { spp: ctx ? ctx.spp : 1, fps: 24, shutter: rig.engine && rig.engine.lens ? rig.engine.lens.shutter ?? 0.5 : 0.5, copies: A.copies });
    /* v11 owner18 open3: NO FLY: the animal is never drawn (the lens's own small dynamics stay: the flight is not changed) */ group.visible = a.visible && !NOFLY; if (!group.visible) return; if (K.shift) { a.p[0] += K.shift[0] * 0.001; a.p[1] += K.shift[1] * 0.001; a.p[2] += K.shift[2] * 0.001; } A.root.position.set(a.p[0], a.p[1], a.p[2]); A.root.quaternion.copy(a.q); A.pose(a.S); const Lt = lightsFor(f, ctx, a.p); A.mats.wing.uniforms.uFly.value = a.flying ? Math.min(1, (f - 15) / 0.08) : 0; A.mats.body.uniforms.uShed.value = Math.min(1, Math.max(0, (f - 15) / 0.12)); A.setLights(Lt);
    // its own shadows: from the star (its left side, its legs on its body) and from the cut (its back; the abdomen's shadow in its wings): fly/animal.js castOwn
    if (SHADOWS && rig.engine && rig.engine.renderer) A.castOwn(rig.engine.renderer, [{ pos: Lt.cast[0], slots: [1] }, { pos: Lt.cast[1], slots: [0, 3] }], { size: UHD.px(2048, 3072) }); else A.castOwn(null); };
  pose(0, null);
  return { group, seenAt, shadowAt, animal: A, GONE,
    update(ts, ctx, cam) { pose(rig.frameOf(ts), ctx); },
    frame(t, cam) {},
    stats: () => ({ triangles: A.stats.triangles, drawCalls: A.stats.drawCalls, textures: A.stats.textures, lights: 0, shadowMaps: 0, bristles: A.stats.bristles, buildMs: A.stats.buildMs }) };
}
