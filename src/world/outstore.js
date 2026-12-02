// v11 jaw10 jawstore2: outstore.js: WHO IS IN THE STORE, and the store's own light. (A new module; called from src/world/outrich.js, which built the racks.)
//   The racks behind the STORAGE door held plain grey forms. They hold the film's own android now: the same body as the one who is dragged in, yellowed and
//   dusty, bowed in its cradle, five ways of hanging a head (src/char/crowd.js, the look of src/char/androidlook.js, as the vault and the well are made).
//   TWO of them are whole units (their own rig and look, as the four candidates are): they are not asleep. As he is brought over the sill the eyes of one come
//   on, dim and unsteady, and its head comes up; then the other's. Nobody else moves.
//   THE LIGHT: three banks of cold work light under the store's soffit, over the aisle (never in a frame: the soffit is above every lens of this scene; no
//   fixture is drawn). They are OUT while the lens is in the corridor: the doorway is black. With the lens inside, they STRIKE one after the other as the three
//   come over the sill, the nearest the door first, towards the lens (a tired tube's stutter, a third of a second): the bodies beside us are seen last, and
//   largest. They go out together as the shutter lands: the store is black but for four eyes.
//   Everything is a pure function of the shot's own clock: out.params.storeTau (seconds into `out_dark`, set by src/film/outscene.js look(); under 0 = the
//   store sleeps: banks out, eyes out, heads down), carried through the sub-frames by out.params.storeT (the frame's own time).
//
//   import { storePeople } from './outstore.js';
//   const people = await storePeople(engine, { group, DK, W, P, fog, rx, zB0, nBay, tierY, empty, tube, hash });      // inside dressOut
//   people.update(t, ctx, on);                                                                                       // every sub-frame, after dressOut's own update
// params added to out.params: bank (cd of each bank, 34), bankHaze (their share in the haze), storeEye (the two wakers' eyes, 0..1), storeTube (what the old
//   tube keeps while the banks are out, as a share).
// ctx.rand dims used: 17 (the crowd's level of detail).
import * as THREE from 'three';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const h1 = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };

/** When each bank strikes and when it dies (seconds into `out_dark`), nearest the door first; the two that wake: [side, tier, bay], when its eyes come on, when its head comes up (from, to). */
export const STORE = {
  // v11 jaw10 jawstore3: (round two) the banks do not die any more (off was [4.36, 4.30, 4.24]: the shutter comes down across the lens now, and the room behind it stays lit);
  //  SEVEN whole units wake: the six of the right-hand rack's lower tier (bays 1 to 6: the wave that runs down the aisle ahead of him) and the one in profile on the left.
  //  eyes: when its eyes catch; lift: its head comes up (from, to); track: from when its head follows HIM (his head, wherever he is), by at most `turn` degrees.
  on: [1.6, 1.8, 2.0] /* v11 jaw10 jawstore5: (were 2.3, 2.5, 2.7: the inside second is ten frames sooner) */, off: [99, 99, 99], bankZ: [1.9, 4.3, 6.9],      // (bankZ: metres inside the store's near face)
  // v11 jaw10 jawstore4: (round three) NINE whole units wake: the lower tier's bays 1 to 3 of the right-hand rack (the rest of that tier is behind the two black backs for
  //  the threshold's lens) and the UPPER tier of that rack, bays 0 to 6 (4 is empty): the gallery over their heads, each turning its head DOWN to him, one after another
  //  down the aisle. Times: `eyes`, `lift`, `track` in seconds of the shot, or, with `dt`, that many seconds after the wave begins (STORE.wave[0], or out.params.storeWave0).
  //  (the profile on the left is one of the crowd again: it was not seen)
  // v11 jaw10 jawstore5: (round five: the lower three by their own times, as he is hauled in past them; the upper six `dt` after the wave begins, 0.09 s apart: all six
  //  have caught within the gallery's sixteen frames)
  wake: [{ slot: [1, 0, 1], eyes: 2.0, lift: [2.08, 2.6], track: [2.4, 2.9], turn: 66, seed: 7 },      // v11 jaw10 jawstore6: (banks 1.6 / 1.8 / 2.0 s; the lower three 0.3 to 0.5 s sooner; the wave from 2.55 s, 0.11 s apart)
    { slot: [1, 0, 2], eyes: 2.7, lift: [2.78, 3.3], track: [2.78, 3.3], turn: 66, seed: 13 }, { slot: [1, 0, 3], eyes: 2.95, lift: [3.03, 3.55], track: [3.03, 3.55], turn: 66, seed: 17 },
    { slot: [1, 1, 0], dt: 0.0, turn: 70, seed: 31 }, { slot: [1, 1, 1], dt: 0.11, turn: 70, seed: 37 }, { slot: [1, 1, 2], dt: 0.22, turn: 70, seed: 41 },
    { slot: [1, 1, 3], dt: 0.33, turn: 70, seed: 43 }, { slot: [1, 1, 5], dt: 0.46, turn: 70, seed: 47 }, { slot: [1, 1, 6], dt: 0.57, turn: 70, seed: 53 }],
  // (the rest, the crowd: each lifts its head too, towards the door, as the wave passes its bay: from `wave[0]` s, `wave[1]` s a bay, the upper tier `wave[2]` s after the lower)
  wave: [2.55, 0.11, 0.05, 0.5],      // v11 jaw10 jawstore5: (was [3.7, 0.14, 0.1, 0.55])      // v11 jaw10 jawstore4: (was [3.95, 0.2, 0.18, 0.6])
  gain: [1, 1, 0.45],      // v11 jaw10 jawstore4: each bank's share (the far one is held down: the far wall behind the two black heads stays a dim surface)
  eyeGain: 1.5,      // v11 jaw10 jawstore4: (was 6: a lit visor; now two eyes)
  ways: [{ look: [0.05, 0.72, 1.0], lean: 5, hunch: 0.5, roll: 4 }, { look: [-0.28, 0.95, 1.0], lean: 3, hunch: 0.36, roll: -8 }, { look: [0.12, 0.5, 0.8], lean: 7, hunch: 0.62, roll: 2 },
    { look: [0.32, 1.05, 1.0], lean: 2, hunch: 0.3, roll: 10 }, { look: [-0.1, 0.62, 0.9], lean: 6, hunch: 0.56, roll: -3 }],
  wear: [1.0, 0.8, 0.8, 0.5], eye: '#cfe2ff',
};
/** A bank's level at u seconds after it was struck: it stutters for a third of a second, then burns. */
const strike = (u, k) => { if (u <= 0) return 0; if (u < 0.34) { const i = Math.floor(u * 24), a = h1(i * 13 + k * 101 + 5); return a < 0.42 ? 0.04 : a < 0.7 ? 0.55 : 1.35; } return 0.96 + 0.04 * Math.sin(u * 37 + k); };
/** ... and u seconds after it was cut: gone in two frames (the tube's after-glow). */
const cutOff = u => 1 - sm(u / 0.085);

export async function storePeople(engine, c) {
  const { group, DK, W, P, fog, rx, zB0, nBay, tierY, empty, tube } = c, { scene } = engine, t00 = performance.now(), O = group.position, zr = DK.z + W;
  const poseMod = await import('/assets/characters/pose.js'), lookMod = await import('/src/char/androidlook.js'), { createCrowd } = await import('/src/char/crowd.js'), { makeLOD } = await import('/src/char/lod.js');
  const rig0 = await poseMod.loadAndroid('/assets/characters/Xbot.glb');
  const cl = lookMod.androidCrowdLook({ brightness: 0, wear: STORE.wear, palette: ['#cfe2ff', '#bcd4ff', '#dfe9ff', '#a9c8ff'] /* v11 jaw10 jawstore4: (the crowd's eyes, for the black of the other ending) */, screen: { centre: [0, 1.0, 9], halfRight: [0.01, 0, 0], halfUp: [0, 0.01, 0], intensity: 0 } }); if (cl.prepare) cl.prepare(rig0.root); else lookMod.bakeAndroidGeometry(rig0.root);
  const stand = w => poseMod.standingPose({ look: w.look, lean: w.lean, hunch: w.hunch, headRoll: w.roll, twist: w.twist || 0, footSpread: 0.095, footZ: 0 });
  const bake = STORE.ways.map((w, i) => ({ name: 'stored' + i, duration: 2, frames: 2, pose: () => rig0.apply(stand(w)) }));
  // v11 jaw10 jawstore3: the crowd's two awake ways: the head up and round to the door (for the right-hand rack the door is to its right, -X of its own frame)
  for (const [nm, sx] of [['upR', -1], ['upL', 1]]) bake.push({ name: nm, duration: 2, frames: 2, pose: () => rig0.apply(stand({ look: [sx * 1.5, 1.28, 1.0], lean: 2.5, hunch: 0.26, roll: 0 })) });
  // ---- the bays (the same count as src/world/outrich.js: side, tier, bay; the same four empty) ----------------------------------------------------------
  const isWaker = (s, tier, k) => STORE.wake.findIndex(q => q.slot[0] === s && q.slot[1] === tier && q.slot[2] === k), instances = [], wakers = [], wakeAt = [];
  let n = 0;
  for (const s of [-1, 1]) for (let tier = 0; tier < 2; tier++) for (let k = 0; k < nBay; k++) { if (empty.has(`${s},${tier},${k}`)) continue; const i = n++, at = [s * rx, tier ? tierY : 0, zB0 + 0.5 + k], wi = isWaker(s, tier, k);
    const sc = 0.955 + 0.075 * h1(i * 13 + 5), wv = STORE.wave, tWake = wv[0] + wv[1] * k + wv[2] * tier + 0.12 * h1(i * 31 + 2) /* v11 jaw10 jawstore3 */, yaw = -s * Math.PI / 2 + (h1(i * 7 + 8) - 0.5) * 0.16;
    if (wi >= 0) { wakers[wi] = { ...STORE.wake[wi], at, yaw: -s * Math.PI / 2, sc: 1, s }; continue; }
    instances.push({ position: [at[0] + O.x, at[1] + O.y, at[2] + O.z], rotationY: yaw, scale: sc, loop: Math.floor(h1(i * 3 + 6) * STORE.ways.length) % STORE.ways.length, offset: 0, speed: 0, seed: 700 + i * 7, loop2: s > 0 ? 'upR' : 'upL', offset2: 0, speed2: 0, mix: 0 }); wakeAt.push(tWake); }
  const crowd = await createCrowd({ source: rig0.root, bake, instances, lods: [{ source: await makeLOD(rig0.root, 0.3), below: 0.22 }], material: cl.material, materialPatch: cl.patch });
  crowd.object.name = 'store-people'; scene.add(crowd.object); rig0.reset();
  // ---- the two that wake: whole units ---------------------------------------------------------------------------------------------------------------------
  for (const [i, w] of wakers.entries()) { if (!w) continue; const rig = await poseMod.cloneAndroid(rig0), look = lookMod.applyAndroidLook(rig.root, { identity: STORE.eye, serial: 'RC-0398-A', unit: String(398 + 13 * i).padStart(4, '0'), name: '', seed: 60 + w.seed, wear: STORE.wear });
    rig.root.name = 'store-waker' + i; scene.add(rig.root); w.rig = rig; w.look = look; w.way = STORE.ways[[0, 3, 2, 4, 1, 0, 2, 3, 4][i % 9]]; }
  // ---- the banks ------------------------------------------------------------------------------------------------------------------------------------------
  P.bank ??= 26; P.bankHaze ??= 0.3; P.storeEye ??= 1; P.storeTube ??= 0.12; P.storeTau ??= -10; P.storeT ??= 0;
  const banks = STORE.bankZ.map((dz, i) => { const l = new THREE.SpotLight(new THREE.Color(0.70, 0.86, 1.0), 0, 10.5, 1.02, 0.75, 1.5); l.position.set(i % 2 ? 0.22 : -0.22, 5.22, zr + dz); l.target.position.set(i % 2 ? -0.1 : 0.1, 0, zr + dz + (i ? 0 : 0.25));
    l.castShadow = i < 2; if (l.castShadow) { l.shadow.mapSize.set(1024, 1024); l.shadow.camera.near = 0.3; l.shadow.camera.far = 10.5; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; } l.name = 'store-bank' + i; group.add(l, l.target);
    return { l, hz: fog ? fog.addLight(l, { scale: P.bankHaze, shadows: l.castShadow }) : null }; });
  const _v = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), W0 = () => P.storeWave0 ?? STORE.wave[0], timesOf = w => (w.dt === undefined ? w : { eyes: W0() + w.dt, lift: [W0() + w.dt + 0.06, W0() + w.dt + 0.5], track: [W0() + w.dt + 0.06, W0() + w.dt + 0.5] /* v11 jaw10 jawstore5: (were +0.08 to +0.62) */ }) /* v11 jaw10 jawstore4 */, tauOf = t => (P.storeTau < 0 ? -10 : P.storeTau + (t - P.storeT));
  // v11 jaw10 jawstore7: HIS HEELS DRAG: where each heel has just been the wet floor is torn pale for half a metre behind it (a wake), dying off: two thin strips laid on the
  //  floor behind his heels (read off his rig every sub-frame). They show that the heels are DOWN and that it is he who is moved.
  const wakes = (() => { const cv = document.createElement('canvas'); cv.width = 8; cv.height = 64; const x = cv.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); x.fillStyle = gr; x.fillRect(0, 0, 8, 64);
    const tx = new THREE.CanvasTexture(cv); return ['Left', 'Right'].map(S => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 4.2), new THREE.MeshStandardMaterial({ color: 0x030303, map: tx, roughness: 1, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })) /* v11 jaw10 jawstore10: (was a pale additive strip 0.62 m long: a half-effect) TWO DARK SCUFF LINES: matt rubber left on the floor's sheen, 4.2 m back from each heel, fading */; m.rotation.x = -Math.PI / 2; m.renderOrder = 4; m.visible = false; m.name = 'store-wake' + S; group.add(m); return { m, S }; }); })();
  P.wake ??= 0.1;      // v11 jaw10 jawstore8: (was 0.05: not seen on the frames)
  // v11 jaw10 jawstore7: THE SLIT. The door has a slit of wired glass at the height of a chest (outrich.js). When the door is down and the banks are out, what the corridor's
  //  lamp sends through it is a thin blade of cold light down the aisle: it lies across his face and chest as he is hauled back into the dark, and stands in the dust.
  //  It says where the door is (behind the lens) and which way he faces (to it). out.params.storeSlit (0 | 1, set by outscene.js look()), slit (cd).
  // v11 jaw10 jawstore8: (the director: "a lit face in a dark room": the owner loved the black with his EYES held: the blade is thin now (a cone of 0.075, was 0.19), aimed at his eyes, and a third as strong: his visor's edge and his eyes, not his face)
  P.slit ??= 58;   // v11 jaw10 jawstore8: a blade no wider than his head: the eyes and the visor edge, not a lit face
  const slit = new THREE.SpotLight(new THREE.Color(0.74, 0.86, 1.0), 0, 9, 0.11, 0.3, 1.2); slit.position.set(0.02, 1.36, zr - 0.2); slit.target.position.set(0.0, 0.92, zr + 2.6); slit.castShadow = true; slit.shadow.mapSize.set(512, 512); slit.shadow.camera.near = 0.2; slit.shadow.camera.far = 9; slit.shadow.bias = -0.0006; slit.name = 'store-slit'; group.add(slit, slit.target);
  // v11 jaw10 jawstore9: THE BLADE: the slit is a slot: its light is a horizontal blade (a mask on the lamp: 0.3 m wide and 6 cm high at his face), not a round pool: his eyes and the visor's edge
  { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); const gr = x.createLinearGradient(0, 112, 0, 144); gr.addColorStop(0, '#000'); gr.addColorStop(0.3, '#fff'); gr.addColorStop(0.7, '#fff'); gr.addColorStop(1, '#000'); x.fillStyle = gr; x.fillRect(108, 114, 40, 28) /* v11 jaw10 jawstore10: (was 84 wide: a patch of it lay on the helmet's side) */; const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; slit.map = tx; }
  // v11 jaw10 jawstore10: THE ROOM BEHIND HIM carries the black's level, not the air round him: a cold work light high over the aisle a metre beyond him, thrown AWAY from the lens onto the racks and the far wall (out.params.storeBack, cd; on with the slit)
  P.storeBack ??= 15; const back = new THREE.SpotLight(new THREE.Color(0.7, 0.82, 1.0), 0, 8, 0.85, 0.8, 1.2); back.name = 'store-back'; group.add(back, back.target);
  const slitHz = fog ? fog.addLight(slit, { scale: 0.3, shadows: true }) : null;
  const api = { crowd, wakers, banks, look: cl,
    /** How bright bank i is at tau (0..1.35). */
    level(i, tau) { return strike(tau - STORE.on[i], i) * cutOff(tau - Math.min(STORE.off[i], P.storeOff ?? 99)) * STORE.gain[i]; },      // v11 jaw10 jawstore4: storeOff, gain
    update(t, ctx, on = 1) { const tau = tauOf(t), live = on && tau >= 0;
      slit.intensity = on && P.storeSlit ? P.slit : 0; { const F = globalThis.film, hm = F && F.actors && F.actors.glm54; if (P.storeSlit && hm && hm.rig.root.visible) { const p = hm.rig.worldPos('Head', _v); slit.target.position.set(p.x - O.x, p.y - O.y + 0.045, p.z - O.z); back.position.set(0, 3.3, p.z - O.z + 1.1); back.target.position.set(0, 0.4, p.z - O.z + 3.6); } back.intensity = on && P.storeSlit ? P.storeBack : 0; /* v11 jaw10 jawstore10 */ }      // v11 jaw10 jawstore7: the slit follows his face
      crowd.object.visible = !!live; banks.forEach((b, i) => { b.l.intensity = live ? P.bank * api.level(i, tau) : 0; if (b.hz) b.hz.scale = P.bankHaze; });
      // (the old tube: all but out until the first bank strikes, with them while they burn, and it goes with the nearest bank)
      if (tube) tube.intensity *= live ? lerp(P.storeTube, 1, sm((tau - STORE.on[0]) / 0.1)) * cutOff(tau - Math.min(STORE.off[0], P.storeOff ?? 99)) : 0;
      { const F = globalThis.film, hm = F && F.actors && F.actors.glm54, show = on && P.storeTau >= 0 && !P.storeGlowBlack && hm && hm.rig.root.visible;      // v11 jaw10 jawstore7: the wakes
        for (const q of wakes) { q.m.visible = !!show && (P.scuff ?? 0) > 0 /* v11 jaw10 jawstore10: CUT (out.params.scuff 0): on the frames the floor under his heels is dark and smeared by the move: neither the pale wake nor a dark scuff line read. No half-effect. */; if (!q.m.visible) continue; const p = hm.rig.worldPos(q.S + 'Foot', _v); q.m.position.set(p.x - O.x, 0.006, p.z - O.z - 2.13); q.m.material.opacity = P.scuff ?? 0; /* v11 jaw10 jawstore10 */ } }
      for (const w of wakers) { if (!w || !w.rig) continue; const r = w.rig; r.root.visible = !!live; if (!live) continue;
        r.root.position.set(w.at[0] + O.x, w.at[1] + O.y, w.at[2] + O.z); r.root.quaternion.setFromAxisAngle(Y, w.yaw); r.root.scale.setScalar(w.sc); r.root.updateMatrixWorld(true);
        const T = timesOf(w);      // v11 jaw10 jawstore4
        const up = sm((tau - T.lift[0]) / (T.lift[1] - T.lift[0])), over = 0.06 * Math.sin(Math.PI * clamp((tau - T.lift[1] + 0.12) / 0.4)), k = up + over;
        // (its head comes up from where it hung to level)
        // v11 jaw10 jawstore3: ... and then FOLLOWS HIM: round to where his head is (his own head, read off his rig), by at most `turn` degrees, and down to his height
        const B = w.way.look; let A = [0, 1.58, 2];
        { const F = globalThis.film, hm = F && F.actors && F.actors.glm54, tk = sm((tau - T.track[0]) / (T.track[1] - T.track[0]));
          if (tk > 0 && hm && hm.rig.root.visible) { const p = r.worldToChar(hm.rig.worldPos('Head', _v)), lim = w.turn * Math.PI / 180, a = clamp(Math.atan2(p.x, p.z), -lim, lim) * tk, d = Math.max(0.8, Math.hypot(p.x, p.z)); A = [Math.sin(a) * 2, lerp(1.58, 1.58 + (p.y - 1.58) * 2 / d, tk), Math.cos(a) * 2]; } }
        const lk = [lerp(B[0], A[0], k), lerp(B[1], A[1], k), lerp(B[2], A[2], k)];
        r.apply(poseMod.standingPose({ look: lk, lean: lerp(w.way.lean, 2.5, up), hunch: lerp(w.way.hunch, 0.24, up), headRoll: lerp(w.way.roll, 0, up), twist: 0, footSpread: 0.095, footZ: 0 }));
        // its eyes: nothing; then they catch (three tries), then they burn low and unsteady; they go to the door before its head does
        const e = tau - T.eyes, lit = e <= 0 ? 0 : e < 0.3 ? [0, 0.9, 0.1, 0.0, 0.7, 0.2, 1.0, 0.8][Math.floor(e * 24) % 8] : 0.82 + 0.18 * Math.sin(e * 9 + w.seed), gl = 0;
        w.look.set({ eyeOpen: 0.3 + 0.7 * sm(e / 0.4), squint: 0.05, eyeLook: [gl, 0.05 * up], roundness: 1, brightness: STORE.eyeGain * lit * P.storeEye, flicker: 0.25, eyeLid: [0.2 * (1 - up), -0.08 * (1 - up)] }); if (w.look.setExpression) w.look.setExpression({});
        if (w.look.update) w.look.update(t, ctx); }
      // v11 jaw10 jawstore3: the wave in the crowd
      if (live && crowd.setInstance) wakeAt.forEach((tw, i) => crowd.setInstance(i, { mix: sm((tau - tw - (W0() - STORE.wave[0])) / STORE.wave[3]) }));
      // v11 jaw10 jawstore4: in the black of the other ending the crowd's eyes glow (out.params.storeGlow)
      if (cl.uniforms && cl.uniforms.uBrightness) cl.uniforms.uBrightness.value = P.storeGlow || 0;
      if (live) { if (cl.update) cl.update(t); crowd.update(t, ctx && ctx.rand ? { camera: engine.camera, fov: engine.fovFor(engine.lens.focal), rand: ctx.rand(17), mirrorY: 0 } : undefined); }
    } };
  api.update(0, null, 0);
  console.log(`[outstore] ${instances.length} stored and ${wakers.filter(Boolean).length} that wake, in ${Math.round(performance.now() - t00)} ms`);
  return api;
}
