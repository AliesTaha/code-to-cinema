// register.js (v11 r3 open2, Amendment B of the bible). THE SYSTEM `register`: THE REGISTER: a drum of wet gunmetal 60 m across and 168 m tall, of 28 rings that turn
// slowly against each other; every candidate ever reviewed cut into its plates; the pins of white light (the released); the cast rim band with the words
// HALDEN / RELEASE REVIEW and the tally; the lips and their veils of water; the gallery of ring 27 with its sodium floods and its black overseers (one of which the
// fly passes at arm's length); the crown and its booms; and the four older Registers in the haze. Contract: lab/v11/open2/BIBLE.md, B.1 (B.1.3, B.1.4, B.1.6).
//
//   export async function createRegister(rig) -> { group, update(ts, ctx, cam), frame(t, cam), stats(), names, glyphs, pinsOf(ring), ringAngle(ring, frame), overseerAt(name, frame), heroL1From }
//
// Its parts (src/open2/register/): steel.js (the light table as uniforms, the two mirrors of the wet steel, the lamps), atlas.js (the distance fields of the writing,
// who is written where), rings.js (the plates at levels L1 to L3, the bands, the lips), pins.js (the released, near and far; the four older Registers), band.js (the
// cast words as real letters on ring 27), gallery.js (the deck, the floods, the crown), overseers.js (the film's black unit, five of them), veils.js (the water).
// Where its things stand: src/open2/map.js REGISTER. A plate is FLAT: the drum is a prism of 157 plates a ring, and the hero plate is the one whose middle is the hero
// azimuth. THE HERO PLATE'S PLACE IS LEFT EMPTY while the lens is nearer the wall than 0.55 m (`plate` builds it: level L0); beyond that this system draws it at
// level L1, 2.5 mm behind the wall's plane, so that `plate` fades over it however it likes (lab/v11/open2/register/DECISIONS.md, 1).
// HARD EDGES: no lamp over or behind a head (the floods are 1.6 m under the overseers' heads); nothing of the gallery nearer the lens's path than 0.45 m; no veil within
// REGISTER.veil.dry of the hero column; the pins the same white as the wall's windows (lights.js COLOR.window).
import * as THREE from 'three';
import { REGISTER, PLATE, arcToO2, plateToO2 } from './map.js';
import { COLOR, heat, cutAge } from './lights.js';
import * as glyphs from './register/glyphs.js';
import * as names from './register/names.js';
import { UNIFORMS, setLights, steelMaterial } from './register/steel.js';
import { glyphAtlas, textData, bandField, bandTexture } from './register/atlas.js';
import { createRings } from './register/rings.js';
import { createPins, createOlder, createFlares } from './register/pins.js';
import { createGallery } from './register/gallery.js';
import { createVeils } from './register/veils.js';
import { createOverseers } from './register/overseers.js';
import { createGlow } from './register/glow.js';

const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/** the lens's distance from the wall's steel at which this system's level L1 of the hero plate comes on (`plate` fades its level L0 out between 0.6 and 1.2 m) */
export const HERO_L1_FROM = 0.55;

export async function createRegister(rig) {
  const group = new THREE.Group(); group.name = 'open2-register'; const R = REGISTER, N = R.perRing, dth = 2 * Math.PI / N, thH = Math.atan2(R.n[0], R.n[2]), K = (rig.K && rig.K.o2 && rig.K.o2.register) || {};
  const drum = new THREE.Group(); drum.name = 'open2-register-drum'; drum.position.set(R.centre[0], 0, R.centre[1]); group.add(drum);
  const U = UNIFORMS(), t0 = performance.now(); let tris = 0, calls = 0; const textures = [];
  // ---- the writing: the font's distance fields, who is written where, the cast words
  const glyphTex = glyphAtlas(), text = textData(names, R), field = bandField(R.band), bandTex = bandTexture(field, R.band, K.bandW || 2048);
  textures.push(['glyph atlas (RGBA16F)', 512, 640], ['who is written where (R8)', text.W, text.H], ['cast words (RGBA16F)', bandTex.W, bandTex.H]);
  // ---- the 28 rings
  const rings = createRings({ R, U, glyphTex, text, bandTex, field, tally: field.tally, heroCut: !K.flatWords }); drum.add(rings.group); tris += rings.tris; calls += rings.calls;
  // each ring's angle: where it stood when the flight began (ring 27, the one being written, is locked at 0) and how it turns
  const phase0 = k => (k === 27 ? 0 : 2 * Math.PI * hash(k * 7717 + 11)), ringAngle = (k, f) => phase0(k) + R.speed(k) * (f / 24) / R.R;
  // ---- the pins: every RELEASED cell of the list, on its plate
  const pinList = [], pinsBy = {}; const cellX = c => -0.55 + c * PLATE.col + PLATE.cell, cellY = (k, tier, l) => R.ringY(k)[0] + tier * R.plateH + 0.2 + (36 - l) * PLATE.line + PLATE.cellV;
  for (let k = 1; k <= R.rings; k++) { pinsBy[k] = []; for (const [tier, p, c, l] of text.released[k] || []) { const hero = k === 27 && tier === 2 && p === 0, th = (thH + p * dth) % (2 * Math.PI), x = cellX(c), y = cellY(k, tier, l);
      // (a pin stands behind its ring's veil, but in the dry span of ring 27)
      const arc = (((p + 78) % N) - 78) * rings.PW + x, veil = !(k === 27 && arc > R.veil.dry[0] - 2.2 && arc < R.veil.dry[1] + 2.2);
      pinList.push({ theta: th, x, y, ring: k, hero, veil, lip: R.ringY(k)[1] - 0.215, seed: hash(k * 31 + p * 7 + c * 3 + l) }); pinsBy[k].push([th + Math.atan2(x, R.R), y]); } }
  // the cell the second arm drills through (map.js REGISTER.engraver.drill: plate coordinates): its light comes on at `open`
  { const D = R.engraver.drill, P = plateToO2([D.at[0], D.at[1], 0]), th = Math.atan2(P[0] - R.centre[0], P[2] - R.centre[1]), j = Math.round((th - thH) / dth), x = R.R * Math.tan(th - thH - j * dth);
    pinList.push({ theta: thH + j * dth, x, y: R.lineY + D.at[1], ring: 27, open: D.open, seed: 0.5 }); pinsBy[27].push([th, R.lineY + D.at[1]]); }
  const pins = createPins({ R, U, list: pinList, core: K.pinCore || 4000, color: COLOR.window }); drum.add(pins.mesh); tris += pins.tris; calls++;
  // the released of ring 27 (it does not turn) light the steel round them: up to five small lamps in the plates' shader (rings.js)
  const stars27 = pinList.filter(p => p.ring === 27).slice(0, 5).map(p => { const sn = Math.sin(p.theta), cs = Math.cos(p.theta), r = rings.Rv + 0.05; return { at: [R.centre[0] + sn * r + cs * p.x, p.y, R.centre[1] + cs * r - sn * p.x], open: p.open }; });
  // ---- the four older Registers (in O2 metres: they are not the drum's)
  const older = createOlder({ R, U, core: K.pinCore || 4000, color: COLOR.window }); group.add(older.mesh); tris += older.tris; calls++;
  // ---- the gallery and the crown
  const gallery = createGallery({ R, U }); drum.add(gallery.group); tris += gallery.tris; calls += gallery.calls;
  // ---- the veils of water off every lip (water in the air: drawn after the haze, with rig.late)
  const veils = createVeils({ R, U, late: rig.late, level: K.veil ?? 1 }); veils.mesh.position.set(R.centre[0], 0, R.centre[1]); (rig.late || group).add(veils.mesh); tris += veils.tris; calls++;
  // ---- the wet flare of every pin on the veil before it
  const flares = createFlares({ R, U, list: pinList, core: K.pinCore || 4000, color: COLOR.window, late: rig.late, gain: K.flare ?? 1 }); flares.mesh.position.set(R.centre[0], 0, R.centre[1]); (rig.late || group).add(flares.mesh); tris += flares.tris; calls++;
  // ---- the overseers: the film's own black unit, five of them (a stand-in of a capsule and a bar if the unit cannot be had)
  const G = R.gallery, ov = K.noUnit ? { ok: false } : await createOverseers({ rig, R, group, K }); tris += ov.tris || 0; calls += ov.calls || 0; if (ov.cube) textures.push(['overseer A cube (RGBA16F x 6)', ov.cubeSize, ov.cubeSize]);
  if (!ov.ok) { const lac = steelMaterial(U, { albedo: [0.004, 0.004, 0.005], f0: [0.05, 0.05, 0.055], rough: 0.12, coat: 1, flood: 1, wet: 0.6 }), bar = steelMaterial(U, { albedo: [0, 0, 0], f0: [0.04, 0.04, 0.04], rough: 0.2, emit: [60, 2.5, 1.6], flood: 0 });
    const b = new THREE.CapsuleGeometry(0.19, 1.0, 4, 14); b.translate(0, 0.72, 0); const h = new THREE.SphereGeometry(0.135, 28, 20); h.translate(0, 1.615, 0);
    for (const o of G.overseers) { const th = thH + o.s / R.R, g = new THREE.Group(); g.add(new THREE.Mesh(b, lac), new THREE.Mesh(h, lac)); const br = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.03), bar); br.position.set(0, 1.62, 0.125); g.add(br); g.scale.setScalar(1.06);
      g.position.set(Math.sin(th) * (R.R + o.w), G.y, Math.cos(th) * (R.R + o.w)); g.rotation.y = th; g.name = 'open2-register-overseer-' + o.name; drum.add(g); tris += 900; calls += 3; } }
  // ---- what the macro lens makes of the far lights (bible B.1.11, 1b): the older Registers' pins and the two bars that look at the lens of frame 0, as its own discs
  const glow = (K.glow === 0 || !rig.late) ? null : createGlow({ R, U, rig, K, color: COLOR.window, bars: ov.ok ? ['C', 'D'].map(n => ov.list[n]).filter(Boolean).map(L => ({ at: L.head, yaw: L.yaw, color: [1, 0.03, 0.015] })) : [] });
  if (glow) { rig.late.add(glow.mesh); tris += glow.tris; calls++; }
  const wallDist = cam => Math.hypot(cam.pos[0] - R.centre[0], cam.pos[2] - R.centre[1]) - R.R;
  // the tally: RELEASED counts one more when the second arm's cell breaks through (its last wheel rolls from 0 to 1 from frame 47: the map's 12 041 stands from 50.5)
  const dOpen = R.engraver.drill.open, sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, lastR = +R.band.tally.released.replace(/[^0-9]/g, '').slice(-1);
  const pose = (f, cam, engine) => { for (let k = 1; k <= R.rings; k++) U.uRot.value[k] = ringAngle(k, f); setLights(U, rig.lightsAt(f), f, engine); if (K.sky !== undefined) { U.uSkyA.value.multiplyScalar(K.sky); U.uGroundA.value.multiplyScalar(K.sky); } rings.digR.value[4] = K.noRoll ? lastR : lastR - 1 + sm((f - dOpen) / 3.5);
    for (let i = 0; i < 8; i++) { const h = heat(cutAge(PLATE.heroLen * i / 7, f)); U.uHeat.value[i].set(h[0], h[1], h[2]); }
    stars27.forEach((s, i) => U.uStar.value[i].set(s.at[0], s.at[1], s.at[2], (K.starLight ?? 0.3) * (s.open === undefined ? 1 : sm((f - s.open + 0.1) / 0.6))));      // the hero line's heat, eight places along the word
    const d = cam ? wallDist(cam) : 0, l1 = K.heroL1 !== undefined ? !!K.heroL1 : d > HERO_L1_FROM; rings.heroL1.visible = l1; pins.material.uniforms.uHeroOn.value = l1 ? 1 : 0; group.visible = f < 114; veils.mesh.visible = flares.mesh.visible = group.visible && !!group.parent; if (glow) { glow.mesh.visible = veils.mesh.visible && f < 40; glow.frame(f, f < 20); } };
  pose(0, null, rig.engine);
  // ---- ?k={"o2":{"register":{"bench":1}}}: WHAT THE SYSTEM COSTS ON THIS CARD, written into the picture (a farm job's page log does not come back: its pictures do).
  // Once a frame, before its sub-frames: the scene is drawn 6 times with the lens of this frame, with and without this system (the main pass), and the things of light
  // in the air (rig.late: the veils and the flares) the same way; each timed to the card's own finish. Milliseconds a sub-frame at the frame's own size.
  const bench = (t, f) => { const e = rig.engine, r = e.renderer, cam = e.camera, C = rig.flight.camAt(f / 24), px = new Uint16Array(4), N = 6, lateRoot = (() => { let o = veils.mesh; while (o.parent) o = o.parent; return o.isScene ? o : null; })();
    cam.position.set(C.pos[0], C.pos[1], C.pos[2]); cam.up.set(0, 1, 0); cam.lookAt(C.look[0], C.look[1], C.look[2]); cam.fov = e.fovFor(C.focal); cam.near = C.near; cam.far = C.far; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    const was = rig.group.visible, tmp = new THREE.WebGLRenderTarget(e.width, e.height, { type: THREE.HalfFloatType, depthBuffer: false }); rig.group.visible = true; pose(f, C && { pos: [C.pos[0] - rig.map.O2_ORIGIN[0], 0, C.pos[2] - rig.map.O2_ORIGIN[2]] }, e);
    // (each is timed three times and the least is taken: the first drawing of a thing on a card compiles its program)
    const once = (target, scene, n) => { r.setRenderTarget(target); for (let i = 0; i < 2; i++) r.render(scene, cam); r.readRenderTargetPixels(target, 0, 0, 1, 1, px); const t1 = performance.now(); for (let i = 0; i < n; i++) r.render(scene, cam); r.readRenderTargetPixels(target, 0, 0, 1, 1, px); return (performance.now() - t1) / n; }, time = (target, scene, n) => Math.min(once(target, scene, n), once(target, scene, n), once(target, scene, n));
    const others = rig.group.children.filter(o => o !== group), show = (mine, rest) => { group.visible = mine; for (const o of others) { if (o.userData._was === undefined) o.userData._was = o.visible; o.visible = rest && o.userData._was; } };
    show(true, true); const all = time(e.rtScene, rig.scene, N); show(false, true); const without = time(e.rtScene, rig.scene, N); show(true, false); const alone = time(e.rtScene, rig.scene, N); show(false, false); const none = time(e.rtScene, rig.scene, N);
    for (const o of others) { o.visible = o.userData._was; delete o.userData._was; } group.visible = true;
    let lateAll = 0, lateWithout = 0; if (lateRoot) { const gv = glow && glow.mesh.visible; veils.mesh.visible = flares.mesh.visible = true; lateAll = time(tmp, lateRoot, N); veils.mesh.visible = flares.mesh.visible = false; if (glow) glow.mesh.visible = false; lateWithout = time(tmp, lateRoot, N); if (glow) glow.mesh.visible = gv; }
    tmp.dispose(); r.setRenderTarget(null); rig.group.visible = was; const info = r.info.render;
    const g = e.overlayCtx, lines = [`register, frame ${Math.round(f)}, ${e.width}x${e.height}, ms a sub-frame on this card`, `main pass: the place ${all.toFixed(2)}   without register ${without.toFixed(2)}   =>  ${(all - without).toFixed(2)}`, `register alone ${alone.toFixed(2)}   nothing ${none.toFixed(2)}   =>  ${(alone - none).toFixed(2)}`, `in the air (veils, flares, glow cards): ${lateAll.toFixed(2)} - ${lateWithout.toFixed(2)}  =>  ${(lateAll - lateWithout).toFixed(2)}`, `triangles ${Math.round(tris)}   draw calls ${calls}`];
    g.font = `${Math.round(e.height / 34)}px Menlo, monospace`; g.fillStyle = 'rgba(0,0,0,0.72)'; g.fillRect(0, 0, e.width * 0.62, e.height / 34 * 1.35 * lines.length + 14); g.fillStyle = '#fff'; lines.forEach((l, i) => g.fillText(l, 12, e.height / 34 * 1.35 * (i + 1))); e.overlayUsed = true; console.log('[open2] register bench: ' + lines.join(' | ')); };
  console.log(`[open2] register: fields ${Math.round(performance.now() - t0)} ms; pins ${pinList.length}; ring 27 released ${JSON.stringify(text.released[27])}`);
  return { group, names, glyphs, heroL1From: HERO_L1_FROM, pinsOf: k => pinsBy[k] || [], ringAngle, _parts: { U, rings, pins, older, gallery, veils, ov, field, glow },
    overseerAt: (name, f) => (ov.ok ? ov.at(name, f) : (o => (o ? { head: arcToO2(o.s, G.headY, o.w), bar: 0 } : null))(G.overseers.find(x => x.name === name))),
    update(ts, ctx, cam) { const f = rig.frameOf(ts); pose(f, cam, rig.engine); if (ov.ok) ov.update(ts, ctx, f); },
    // once a FRAME, before its sub-frames: what A's shell holds is captured once (this system posed as at frame 49; what flies and sparks put out for the instant)
    frame(t, cam) { if (ov.ok && group.parent && !K.noCube) { const f = rig.frameOf(t); if (f < 114) { const hide = ['swarm', 'engraver', 'fly', ...String(K.cubeHide || '').split(',')].map(n => rig[n] && rig[n].group).filter(Boolean);
          try { pose(49, null, rig.engine); group.visible = true; veils.mesh.visible = flares.mesh.visible = false; if (glow) glow.mesh.visible = false; if (ov.capture(rig.engine.renderer, rig.scene, hide)) console.log('[open2] register: the cube at A\'s head is made'); } catch (e) { console.warn('[open2] register: frame(): ' + e.message); }
          pose(f, cam, rig.engine); } }
      if (K.bench && group.parent) { try { bench(t, rig.frameOf(t)); } catch (e) { console.warn('[open2] register bench: ' + e.message); } } },
    stats: () => ({ triangles: Math.round(tris), drawCalls: calls, textures, lights: 0, shadowMaps: 0 }) };
}
