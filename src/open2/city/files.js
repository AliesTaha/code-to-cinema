// city/files.js (v11 r3 open2, system `city`). THE FILES: 2,300 white candidates and more in fifty single files, marching to the wall, each file into its own throat
// (the hero file into THE GATE), black units beside them. The film's own android and the film's own crowd (src/char/crowd.js: every pose baked into a texture, each
// instance skinned at its own loop time, levels of detail by size on screen), THE FILM'S OWN MARCH (city/march.js = the piece `march`: tall, the pelvis at standing
// height, a narrow track, the heel first, the foot rolled flat and pinned where it landed: never a waddle), baked here as two loops: one for a candidate at
// YARD.file.speed, one for a black unit (6 % taller: the same speed is a slower beat for it); and a third: a black unit that STANDS and watches (a sentry).
//   A file is a conveyor of figures: figure j of file a stands at z = z0 + j * pitch + speed * t (and a few centimetres of its own), and is drawn while it is between
//   the file's two ends: nobody pops, a figure that reaches its throat walks into it and is lost in its light, and one comes in at the fence end as it goes.
//   The loop moves a figure exactly one stride per cycle and each instance goes forward at exactly that pace: A PLANTED FOOT STAYS WHERE IT LANDED.
//   A wave runs down every file: each figure is a fixed part of a stride behind the one before it (FILES.wave), and each file begins elsewhere in the stride.
//   THE BLACK UNITS: two rows beside the hero file (the map), one unit beside every other file every 23 m, all marching with the files; and SENTRIES between the files
//   before each cross lane and along the fence, standing, their heads going slowly from side to side, FACING THE WAY THE FILES COME FROM: their red eyes are the red
//   pins of the picture (a unit that marches shows the lens its back). Nobody of them pops: a marching one is where it was at frame 0 plus the march.
//   Rain is beaded on every helmet and shoulder (beads.js).
import * as THREE from 'three';
import { YARD } from '../map.js';
import { blackWalk } from './march.js';
import { CLIP } from '../../film/gait.js';
import { FILES, yardPlan, rnd } from './plan.js';
import { beadPatch } from './beads.js';
import { UHD } from '../../engine/uhd.js';
export { FILES };

const F = YARD.file, STRIDE = FILES.stride, BLACK = FILES.black;
/** One baked loop of the march: a figure of scale 1 that goes `pace` m/s; its period is one stride. who: the march's own style ('guard' | 'overseer'). */
function marchLoop(rig0, name, who, pace, o = {}) {
  const W = blackWalk({ who, scale: 1, start: { x: 0, z: 0, yaw: 0 }, t0: 0, moving: true, pace, stride: STRIDE, path: [['l', 300]] }), L2 = 2 * CLIP.step * STRIDE, T2 = L2 / pace, A = { rig: rig0, s: 1 };
  const home = () => { rig0.root.position.set(0, 0, 0); rig0.root.rotation.set(0, 0, 0); rig0.root.updateMatrixWorld(true); };
  return { name, duration: T2, frames: Math.round(T2 * 60), stride: L2, pace,
    pose: tl => { const t = 6 * T2 + tl, R = W.root(t); rig0.reset(); W.pose(A, t, { look: [R.x, o.lookY ?? 1.50, R.z + (o.lookZ ?? 6)], lean: o.lean, hunch: o.hunch }); home(); } };
}
const frac = x => x - Math.floor(x);

/** @returns { group, update(ts, ctx, frame, camera, mirrorY), stats(), lines, crowds, whiteAt, blackAt, phaseOf, phaseOfBlack, figureAt, hidden, ... } */
export async function createFiles(rig, opts = {}) {
  const group = new THREE.Group(); group.name = 'open2-city-files';
  const pose = await import('/assets/characters/pose.js'), lookMod = await import('../../char/androidlook.js'), { createCrowd } = await import('../../char/crowd.js'), { makeLOD } = await import('../../char/lod.js');
  const rig0 = await pose.loadAndroid('/assets/characters/Xbot.glb');
  // the film has baked this very mesh once already (creases, occlusion: 4 numbers a vertex): take its bake, not seconds of the page's time
  { const fc = rig.F && rig.F.parts && rig.F.parts.crowd, src = {}; if (fc) for (const m of fc.meshes) { const u = m.userData.crowd, n = (m.name.split(':')[1] || ''); if (u && !u.shadow && u.level === 0 && m.geometry.attributes.aBake) src[n] = m.geometry.attributes.aBake; }
    let ok = 0, n = 0; rig0.root.traverse(o => { if (!o.isSkinnedMesh) return; n++; const a = src[o.name]; if (a && a.count === o.geometry.attributes.position.count) { o.geometry.setAttribute('aBake', a); ok++; } });
    if (ok !== n) console.log(`[open2] city: the film's bake of the android was not there (${ok} of ${n}): baking it again`); lookMod.bakeAndroidGeometry(rig0.root); }
  // (10,700 / 2,700 / 920 triangles: the last from 26 m off at 20 mm in a 1080 frame; in a larger frame each level is kept to the same size in pixels: UHD.q)
  const lods = [{ source: await makeLOD(rig0.root, 0.22), below: 0.42 / UHD.q }, { source: await makeLOD(rig0.root, 0.055), below: 0.16 / UHD.q }, { source: await makeLOD(rig0.root, 0.016, 0.12), below: 0.065 / UHD.q }];
  const eyesWhite = [[0.74, 0.86, 1.0], [0.80, 0.90, 1.0], [0.70, 0.84, 1.0], [0.78, 0.88, 0.98]], eyesRed = [[1.0, 0.045, 0.03], [1.0, 0.045, 0.03], [1.0, 0.05, 0.03], [1.0, 0.04, 0.03]];
  // THE MARCH BETWEEN TWO FRAMES IS THE SHADER'S: everybody is placed once a frame (at the frame's own instant), and within the frame's shutter every marching
  // instance is carried on by uCityAdv metres in the vertex stage (colour and shadow passes alike): 3,100 instances are not written again for every sub-frame.
  // (a marching instance is one whose loop is the bake's first: aAnim.x = 0; a sentry stands)
  const ADV = { value: 0 }, advPatch = sh => { if (sh.vertexShader.includes('uCityAdv')) return; sh.uniforms.uCityAdv = ADV;
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', 'transformed.z += uCityAdv * step(aAnim.x, 0.5) / max(length(instanceMatrix[2].xyz), 1e-4);\n#include <project_vertex>').replace('void main() {', 'uniform float uCityAdv;\nvoid main() {'); };
  const env = opts.env || null, withEnv = m => { if (env) { m.envMap = env; m.envMapIntensity = 1; } return m; }, patchOf = look => (m, sh, kind) => { look.patch(m, sh, kind); advPatch(sh); if (!kind || kind === 'color') beadPatch(sh); };
  // ---- the white candidates ----
  const plan = yardPlan(), { lines, slots, bslots, nMarch, whiteAt, blackAt } = plan;
  const wl = lookMod.androidCrowdLook({ brightness: 0.9, wear: [0.55, 0.5, 0.6, 0.3] }); wl.prepare(rig0.root); eyesWhite.forEach((c, i) => wl.uniforms.uCrowdEye.value[i].setRGB(c[0], c[1], c[2]));
  const whiteLoop = marchLoop(rig0, 'march', 'guard', F.speed, { lookY: 1.42, lookZ: 3.0, hunch: 0.2, lean: 4.5 });
  const white = await createCrowd({ source: rig0.root, bake: [whiteLoop], lods, material: src => withEnv(wl.material(src)), materialPatch: patchOf(wl), castShadow: opts.shadows !== false, shadowCell: 24,
    instances: slots.map((s, k) => ({ position: [s.x, 0, F.z0 + s.i * F.pitch], rotationY: 0, scale: 1, loop: 0, offset: 0, speed: 1, seed: k * 7 + 3 })) });
  white.look = wl; group.add(white.object); rig0.reset();
  // ---- the black units ----
  // (their eyes and the status light at the nape of each neck are RED and bright: they are the picture's red pins, from before and from behind, at any distance)
  const bl = lookMod.androidCrowdLook({ brightness: 26, wear: [0, 0.2, 0.4, 0.2], marks: 'overseer' }); bl.uniforms.uStatusCol.value.setRGB(1.0, 0.10, 0.04); bl.uniforms.uCollar.value.z = 60; bl.prepare(rig0.root); eyesRed.forEach((c, i) => bl.uniforms.uCrowdEye.value[i].setRGB(c[0], c[1], c[2]));
  bl.uniforms.uAndShell.value.setRGB(0.020, 0.021, 0.024); bl.uniforms.uAndJoint.value.setRGB(0.010, 0.010, 0.012); bl.uniforms.uAndGrime.value.setRGB(0.050, 0.047, 0.043); bl.uniforms.uAndPaint.value.setRGB(0.55, 0.56, 0.58);
  const blackLoop = marchLoop(rig0, 'march', 'overseer', F.speed / BLACK, { lookY: 1.60, lookZ: 9 });
  // a sentry: it stands, its weight on both feet, and its head goes from side to side over the files (7 s; each begins elsewhere in it)
  const watch = { name: 'watch', duration: 7, frames: 84, pose: tl => { const ph = 2 * Math.PI * tl / 7; rig0.root.position.set(0, 0, 0); rig0.root.rotation.set(0, 0, 0); rig0.reset();
    rig0.apply(pose.standingPose({ look: [2.6 * Math.sin(ph), 1.50, 5], lean: 1.5, hunch: 0.08, twist: 7 * Math.sin(ph + 0.4), footSpread: 0.11, toeOut: 5 })); rig0.root.updateMatrixWorld(true); } };
  const black = await createCrowd({ source: rig0.root, bake: [blackLoop, watch], lods, material: src => withEnv(bl.material(src)), materialPatch: patchOf(bl), castShadow: opts.shadows !== false, shadowCell: 24,
    instances: bslots.map((s, k) => (s.sentry ? { position: [s.x, 0, s.z], rotationY: s.yaw, scale: BLACK, loop: 1, offset: s.ph, speed: 1, seed: k * 13 + 5 } : { position: [s.x, 0, s.z], rotationY: 0, scale: BLACK, loop: 0, offset: 0, speed: 1, seed: k * 13 + 5 })) });
  black.look = bl; group.add(black.object); rig0.reset(); rig0.root.position.set(0, 0, 0); rig0.root.rotation.set(0, 0, 0); rig0.root.updateMatrixWorld(true);
  console.log(`[open2] city: files: ${slots.length} white in ${lines.length} files, ${nMarch} black marching, ${bslots.length - nMarch} sentries; march loops ${whiteLoop.duration.toFixed(3)} s (seam ${white.loops[0].seam ? white.loops[0].seam.ratio.toFixed(2) : '-'}) and ${blackLoop.duration.toFixed(3)} s (seam ${black.loops[0].seam ? black.loops[0].seam.ratio.toFixed(2) : '-'}); triangles a level ${white.stats.triangles.map(Math.round).join(' ')}`);
  // ---- where everybody is at an instant ----
  // The figure in slot i at time t is figure j = i - floor(speed * t / pitch). Where in its stride a figure is follows from the metres it has walked alone (its own
  // odometer: its z, and a start of its own): so it keeps its walk as it passes from slot to slot, and a planted foot stays planted.
  const TW = whiteLoop.duration, TB = blackLoop.duration, SW = whiteLoop.stride, SB = blackLoop.stride * BLACK, hidden = new Set();
  const phaseOf = (a, j, z) => frac(z / SW + rnd(a, 9, 79) + FILES.wave * j);
  const phaseOfBlack = (n, z) => frac(z / SB + rnd(n, 7, 79));
  let placedKey = '';
  const place = t => { const k = Math.floor(F.speed * t / F.pitch);
    for (let n = 0; n < slots.length; n++) { const s = slots[n], j = s.i - k, p = whiteAt(s.a, j, t); white.setInstance(n, { position: [p.x, 0, p.z], offset: phaseOf(s.a, j, p.z) * TW - t, speed: 1, visible: !hidden.has('w' + s.a + ':' + j) }); }
    for (let n = 0; n < nMarch; n++) { const p = blackAt(n, t); black.setInstance(n, { position: [p.x, 0, p.z], offset: phaseOfBlack(n, p.z) * TB - t, speed: 1, visible: !hidden.has('b' + n) }); } };
  return { group, crowds: { white, black }, lines, slots, bslots, loops: { white: whiteLoop, black: blackLoop }, rig0, pose, lookMod, hidden, black: BLACK, whiteAt, blackAt, phaseOf, phaseOfBlack, nMarch,
    figureAt: plan.figureAt, headsAt: plan.headsAt, plan,
    /** frame: the sub-frame's frame of the flight (a real number); frame0: the frame's own instant (what ctx.t is): everybody is placed there, once, and carried on from it */
    update(ts, ctx, frame, camera, mirrorY, frame0 = frame) { const t = frame / 24, t0 = frame0 / 24, key = t0.toFixed(6) + '|' + [...hidden].sort().join(',');
      if (key !== placedKey) { place(t0); placedKey = key; } ADV.value = F.speed * (t - t0);
      const view = { camera, fov: rig.engine.fovFor(rig.engine.lens.focal), rand: ctx.rand(140), mirrorY: mirrorY ?? undefined, margin: 0.12 };
      wl.update(t); bl.update(t); white.update(t, view); black.update(t, view); },
    /** triangles: of the figures drawn in the last sub-frame (before the first one: as if every figure were at its third level, which is what a frame of the reveal comes to) */
    stats() { const sorted = c => c.stats.view[0] < c.count, tri = c => (sorted(c) ? c.stats.view.reduce((s, n, i) => s + n * c.stats.triangles[i], 0) : c.count * c.stats.triangles[2]);
      return { figures: slots.length + bslots.length, triangles: Math.round(tri(white) + tri(black)), view: [white.stats.view.slice(), black.stats.view.slice()], levels: white.stats.triangles.map(Math.round), drawCalls: white.meshes.filter(m => !m.userData.crowd.shadow).length + black.meshes.filter(m => !m.userData.crowd.shadow).length }; } };
}
