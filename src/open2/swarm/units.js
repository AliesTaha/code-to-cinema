// units.js (v11 r3 open2, system `swarm`). THE FILM'S OWN UNIT, through src/char/crowd.js, where this system needs it:
//   BLACK UNITS WALKING THEIR ROUNDS across the files' line of march, two abreast on the yard's cross lanes: the X Bot in the black shell of
//     src/char/androidlook.js OVERSEER_LOOK, walking the X Bot's own walk (the clip the hall files out by: heel first, 0.76 m a step), slowed to three quarters:
//     1.25 m/s, the pace of the files. Each one's place is a function of the frame (src/open2/swarm/paths.js PATROLS); its step is the clip at that same instant, so
//     no foot slides. The red bar across its visor is a small thing that shines, given to swarm.js to draw (bars(f)).
//   THE ONE THAT IS DRAGGED (bible, Amendment B, 15 c): two black units haul ONE WHITE UNIT up an aisle to a low door (paths.js DOOR, HAUL): they walk the same
//     walk, slower (1.0 m/s), each with its inner hand on the white one's upper arm (the clip, with that arm put where the grip is: loops `haulL`, `haulR`); the
//     white one hangs between them in the candidates' own white shell: its trunk fallen forward, its head down, its arms loose, its knees and toes trailing (one
//     posed loop, `drag`, that sways with their step).
//
//   createUnits(rig, PATROLS, HAUL) -> { object, update(ts, f, ctx), bars(f), stats() } or null (if the film has no android to copy: it says so and goes on without)
// The source is a copy of one of the film's own androids (rig.F.actors: its geometry is baked already, so nothing is loaded or baked twice); if there is none,
// the X Bot is loaded and baked here. Sampling dimension: ctx.rand(211).
import * as THREE from 'three';
import { hash } from './paths.js';

export const UNIT = { scale: 1.06, speed: 0.75, v: 1.5685 * 1.06 * 0.75, bar: 1.718 };      // a black unit is 6 % taller; the clip's pace; its speed over the ground (m/s); the height of its bar
export async function createUnits(rig, PATROLS, HAUL = null) {
  try {
    const pose = await import('/assets/characters/pose.js'), lookMod = await import('../../char/androidlook.js'), { createCrowd } = await import('../../char/crowd.js'), { makeLOD } = await import('../../char/lod.js');
    const A = rig.F && rig.F.actors ? (rig.F.actors.overseer || rig.F.actors.glm54 || Object.values(rig.F.actors)[0]) : null;
    let rig0; if (A && A.rig) { rig0 = await pose.cloneAndroid(A.rig); rig0.root.scale.setScalar(1); rig0.root.position.set(0, 0, 0); rig0.root.rotation.set(0, 0, 0); rig0.root.visible = true; } else { rig0 = await pose.loadAndroid('/assets/characters/Xbot.glb'); }
    lookMod.bakeAndroidGeometry(rig0.root);
    if (!rig0.clips || !rig0.clips.walk) { console.log('[open2] swarm: the android has no walk clip: no black units on their rounds'); return null; }
    const cl = lookMod.androidCrowdLook({ brightness: 0, wear: [0, 0.15, 0.35, 0.2] }); if (cl.prepare) cl.prepare(rig0.root);
    { const U = cl.uniforms, S = lookMod.OVERSEER_LOOK.set; if (U.uAndShell) U.uAndShell.value.setRGB(...S.shellColor); if (U.uAndJoint) U.uAndJoint.value.setRGB(...S.jointColor); if (U.uAndPaint) U.uAndPaint.value.setRGB(...S.paintColor); if (U.uAndGrime) U.uAndGrime.value.setRGB(...S.grimeColor); }
    const d = rig0.clips.walk.duration, home = () => { rig0.root.position.set(0, 0, 0); rig0.root.rotation.set(0, 0, 0); rig0.root.updateMatrixWorld(true); };
    const walk = tl => { home(); rig0.reset(); rig0.sampleClip('walk', tl, { inPlace: true }); };
    // the hand that hauls: on the white one's upper arm, 0.27 m to that side, 0.92 m up, a hand before the hip (the grip is where paths.js HAUL puts the white one)
    const grip = side => { const s = side === 'L' ? 1 : -1; return { ['arm' + side]: { target: [s * 0.27, 0.92, 0.14], point: 'palm', heading: 0, pitch: -74, roll: 0, pole: [s * 0.6, -0.2, -0.8], twist: 0.6 } }; };
    const bake = [{ name: 'walk', duration: d, frames: Math.round(d * 60), pose: walk },
      { name: 'stand', duration: 2, frames: 2, pose: () => { home(); rig0.reset(); rig0.apply(pose.standingPose({ look: [0, 1.62, 3], lean: 1, hunch: 0.1 })); } }];
    const hauls = !!HAUL && PATROLS.some(P => P.loop);
    if (hauls) for (const side of ['L', 'R']) bake.push({ name: 'haul' + side, duration: d, frames: Math.round(d * 40), pose: tl => { walk(tl); rig0.apply({ ...grip(side), look: { target: [side === 'L' ? 0.5 : -0.5, 0.9, 0.9], weight: 0.5 } }); } });
    const lods = [{ source: await makeLOD(rig0.root, 0.22), below: 0.7 }, { source: await makeLOD(rig0.root, 0.06), below: 0.12 }];
    const crowd = await createCrowd({ source: rig0.root, bake, lods, material: cl.material, materialPatch: cl.patch, castShadow: false,
      instances: PATROLS.map((P, i) => ({ position: [0, 0, 0], rotationY: 0, scale: UNIT.scale, loop: P.loop || 'walk', offset: (P.loop ? 0.37 + 0.5 * (i % 2) : hash(i * 53 + 9)) * d, speed: P.clip || UNIT.speed, seed: 4100 + i * 7 })) });
    const group = new THREE.Group(); group.name = 'open2-swarm-units'; crowd.object.name = 'open2-swarm-patrols'; group.add(crowd.object);
    // THE WHITE ONE: the candidates' own shell (the look's own colours), one posed loop that sways with the step of the two that haul it
    let white = null, cw = null;
    if (hauls) { cw = lookMod.androidCrowdLook({ brightness: 0, wear: [0.25, 0.3, 0.3, 0.2] }); if (cw.prepare) cw.prepare(rig0.root);
      const drag = tl => { const ph = 2 * Math.PI * tl / d, s2 = Math.sin(2 * ph), s1 = Math.sin(ph); home(); rig0.reset();
        rig0.apply({ hips: { pos: [0.012 * s1, 0.70 + 0.014 * s2, -0.06], pitch: 38 + 2 * s2, yaw: 0, roll: 2.5 * s1 }, spine: { pitch: [10, 16, 14], yaw: 0, side: 1.5 * s1 }, clavL: { fwd: -4, up: 15 }, clavR: { fwd: -4, up: 15 },
          handL: pose.HAND.relaxed, handR: pose.HAND.relaxed, armL: { hang: 1, swing: 8 + 3 * s2, out: 22, bend: 26 }, armR: { hang: 1, swing: 8 - 3 * s2, out: 22, bend: 26 },
          look: { target: [0.04 * s1, 0.05, 0.42], weight: 1, neckShare: 0.5, neckPitch: 14 },
          legL: { foot: [0.10, 0.10, -0.66 - 0.03 * s1], yaw: 6, pitch: -60, pole: [0.05, -0.7, 0.7] }, legR: { foot: [-0.10, 0.10, -0.66 + 0.03 * s1], yaw: 6, pitch: -60, pole: [-0.05, -0.7, 0.7] } }); };
      white = await createCrowd({ source: rig0.root, bake: [{ name: 'drag', duration: d, frames: Math.round(d * 30), pose: drag }], lods, material: cw.material, materialPatch: cw.patch, castShadow: false,
        instances: [{ position: [0, 0, 0], rotationY: 0, scale: 1, loop: 'drag', offset: 0.37 * d, speed: HAUL.clip, seed: 2349 }] });
      white.object.name = 'open2-swarm-dragged'; group.add(white.object); }
    rig0.reset();
    const tris = crowd.stats.triangles.slice(), calls = c => c.meshes.filter(m => !m.userData.crowd.shadow).length;
    return { object: group, crowd, white,
      update(ts, f, ctx) { const t = f / 24, view = { camera: rig.engine.camera, fov: rig.engine.fovFor(rig.engine.lens.focal), rand: ctx && ctx.rand ? ctx.rand(211) : 0.5 };
        PATROLS.forEach((P, i) => { crowd.setInstance(i, { position: P.pos(f), rotationY: P.yaw !== undefined ? P.yaw : P.dir > 0 ? Math.PI / 2 : -Math.PI / 2, loop2: 'stand', mix: P.stand ? P.stand(f) : 0 }); });
        if (cl.update) cl.update(t); crowd.update(t, view);
        if (white) { white.setInstance(0, { position: HAUL.pos(f), rotationY: HAUL.yaw }); if (cw.update) cw.update(t); white.update(t, view); } },
      /** the red bars: [x, y, z, yaw] of each one's visor */
      bars(f) { return PATROLS.map(P => { const p = P.pos(f), yaw = P.yaw !== undefined ? P.yaw : P.dir > 0 ? Math.PI / 2 : -Math.PI / 2; return [p[0] + Math.sin(yaw) * 0.122, UNIT.bar + 0.012 * Math.sin(f * 0.61 + p[2]), p[2] + Math.cos(yaw) * 0.122, yaw]; }); },
      stats: () => ({ triangles: Math.round((PATROLS.length + (white ? 1 : 0)) * (tris[1] || tris[0])), drawCalls: calls(crowd) + (white ? calls(white) : 0), units: PATROLS.length, dragged: white ? 1 : 0 }) };
  } catch (e) { console.log('[open2] swarm: no black units on their rounds (' + (e && e.message) + ')'); return null; }
}
