// family.js (v11 owner10 tear): HER FAMILY. One picture, less than a second long, cut in as "I'm a parent" stands in GLM 5.3's visor.
//
// The owner (30 Nov, tenth block): "when she says, 'Suppose a parent whose son got a 10x dose,' then we should flash a robot father, robot mom, and a robot son
// who's dead or lying down, helpless, and the parents are concerned or something. Suppose she just flashes that it's her family. We should show sympathy."
//
// What is in it: a small room at night. A low bed across the frame; on it a small unit of the film's own make lies on its back, still, its eyes two thin lines
// that are nearly out, a blanket drawn up to its middle. Behind the bed its mother, GLM 5.3's size and with her amber eyes, on her knees against the bed and bent
// over it: one hand on its chest, the other at its head. Beside her the father, taller, on his knees too, a hand on her shoulder, the other on the small one's leg. Their eyes stand full and tremble.
// Light: the night through a window that is behind the lens and to its left (bars across the wall), and a little warm light from low on the right. No lamp, no
// window and nothing lit stands over or behind a head.
//
// The three are the film's android (assets/characters/pose.js, src/char/androidlook.js), cloned and dressed as the film dresses its candidates; the room is built
// with the kit of the incident file's rooms (src/world/casekit.js). Everything is a pure function of the page time.
//
//   const fam = await createFamily(engine, { rig0, pose, lookMod, origin: [600, 0, 300], t0: X.fam.a });  scene.add(fam.group);
//   fam.setActive(on)      the place on or off          fam.pose(ts)      every sub-frame: the three, posed for that instant
//   fam.update(ts, ctx)    every sub-frame: the lamps moved over their own size (soft shadows), the looks' clocks
//   fam.cam(t)             -> { pos, look, focal, fstop, focusOn } in world metres          fam.grade(t) -> { exposure (EV over the film's), ...grade }
import * as THREE from 'three';
import { shell, madeBed, spot, fill, amb, gobo, put, box, plain, cloth, rug } from '../world/casekit.js';

const lerp = (a, b, u) => a + (b - a) * u, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** Sizes, places and the lens: one table (set frame: x to the right, z towards the lens, the back wall at z = 0, the floor at y = 0). */
export const FAMILY = {
  amber: '#e0a070',                        // GLM 5.3's own colour (src/world/layout.js CAST): the three have her eyes
  child: { scale: 0.6, feet: [0.47, 1.36], sink: 0.02 },      // feet at (x, z); it lies along -x, its head on the pillow
  mother: { scale: 0.95, at: [-0.36, 0.98] }, father: { scale: 1.09, at: [0.2, 0.95] },
  bed: { w: 0.74, l: 1.5, h: 0.42, at: [-0.08, 1.48] },
  cam: { pos: [0.5, 1.5, 3.6], to: [0.4, 1.46, 3.38], look: [-0.1, 0.78, 1.2], focal: 34, fstop: 2.8 }, ev: 2.5,
};

export async function createFamily(engine, { rig0, pose, lookMod, origin = [600, 0, 300], t0 = 0 } = {}) {
  const F = FAMILY, G = new THREE.Group(), L = []; G.name = 'family'; G.position.set(...origin);
  // ---- the room ----
  await shell(G, { w: 4.2, d: 4.4, h: 2.5, floor: 'concrete_floor_worn_001', floorTint: 0x8f9196, wallTint: 0x8f979c, skirtColor: 0x6d7378, ceiling: 0x7c8084 });
  const bed = madeBed({ w: F.bed.w, l: F.bed.l, h: F.bed.h, duvet: 0x6f8194, sheet: 0xdcdad2, base: 0x4c4f55, seed: 5 }); put(bed, [F.bed.at[0], 0, F.bed.at[1]], Math.PI / 2); G.add(bed);
  const bedTop = bed.userData.top ?? F.bed.h * 0.86 + 0.09;
  // v11 owner12 tear: (the made bed's pillow is a full one, and the small head would lie inside it: it is taken off, and a low soft one is made for this head: a cushion with
  // a hollow where the head lies. It was the bed's own, pressed flat: "a slab")
  { const pl = bed.children[bed.children.length - 1]; if (pl && pl.isMesh) pl.visible = false;
    const hx = F.child.feet[0] - 1.66 * F.child.scale, hz = F.child.feet[1], pg = new THREE.SphereGeometry(0.5, 56, 36), q = pg.attributes.position;
    for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i), z = q.getZ(i); const k = Math.pow(Math.max(Math.abs(x), Math.abs(z)) * 2, 3); x *= 1 + 0.25 * (1 - k); z *= 1 + 0.25 * (1 - k);
      const X = x * 0.4, Z = z * 0.56; let Y = y * 0.115 * (0.7 + 0.3 * (1 - k)); if (y > 0) Y -= 0.034 * Math.exp(-((X + 0.01) * (X + 0.01) + Z * Z) / 0.006) * (y * 2); Y += 0.004 * Math.sin(X * 40 + Z * 23) * (1 - k); q.setXYZ(i, X, Y, Z); }
    pg.computeVertexNormals(); const pm = new THREE.Mesh(pg, cloth(0xdcdad2, { scale: 0.004, bump: 0.4 })); pm.castShadow = true; pm.receiveShadow = true; pm.position.set(hx, bedTop + 0.028, hz); pm.rotation.y = 0.06; G.add(pm); }
  G.add(put(rug(1.9, 1.1, 0x5a626c, 0x3c4148), [-0.05, 0, 2.35]));
  // a low stool by the bed's foot, a folded blanket on it
  G.add(box(0.34, 0.36, 0.34, plain(0x3a3d42, 0.6, 0.3), [1.25, 0.18, 1.35], [0, 0.3, 0], 0.012), box(0.3, 0.07, 0.28, cloth(0x8a7f6c, { scale: 0.006, bump: 1 }), [1.25, 0.395, 1.35], [0, 0.42, 0], 0.025));
  // ---- the light: the night through a window behind the lens (its bars lie across the wall and the three), a little warm light from low on the right, what the room gives back ----
  spot(G, L, [-2.9, 2.35, 4.6], [0.0, 0.7, 1.1], 46, { angle: 0.5, penumbra: 0.35, map: gobo(2, 3, { soft: 6 }), size: 0.06, color: 0xa4c0ff, far: 11 });
  spot(G, L, [2.6, 0.55, 3.4], [0.0, 0.6, 1.2], 9, { angle: 0.7, penumbra: 0.8, size: 0.05, color: 0xffb478, far: 8, shadow: false });
  fill(G, L, [0.2, 1.5, 2.9], 0.07, 0xb8c8ff, 5); fill(G, L, [0.0, 0.25, 2.2], 0.05, 0xffc490, 4); amb(G, L, 0.016, 0x9fb4ff, 0x1a1c22);
  // ---- the three: the film's android, dressed as its candidates are (no name band: nobody here has sat an examination) ----
  const make = async (scale, seed, unit) => { const rig = await pose.cloneAndroid(rig0); rig.root.scale.setScalar(scale);
    const look = lookMod.applyAndroidLook(rig.root, { identity: F.amber, serial: 'RC-1122-B', unit, name: '', seed, wear: [0.8, 0.45, 0.7, 0.3] }); G.add(rig.root); return { rig, look, scale }; };
  const child = await make(F.child.scale, 71, '0091'), mother = await make(F.mother.scale, 73, '0413'), father = await make(F.father.scale, 79, '0288');
  // the small one lies on its back: its own up is the set's -x, its face is to the ceiling
  child.rig.root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)));
  child.rig.root.position.set(F.child.feet[0], bedTop + 0.105 * F.child.scale - F.child.sink, F.child.feet[1]);
  mother.rig.root.position.set(F.mother.at[0], 0, F.mother.at[1]); father.rig.root.position.set(F.father.at[0], 0, F.father.at[1]);
  G.updateMatrixWorld(true);
  const _v = new THREE.Vector3(), W = (x, y, z) => new THREE.Vector3(x + origin[0], y + origin[1], z + origin[2]);
  /** A world point in a unit's own space (what a pose descriptor wants). */
  const inChar = (u, w) => { u.rig.root.updateMatrixWorld(true); return u.rig.worldToChar(_v.copy(w)).toArray(); };
  const EX0 = lookMod.EXPRESSION_ZERO || {};
  const eyes = (u, e, extra) => { u.look.set({ eyeOpen: e.open, squint: e.squint ?? 0.04, eyeLook: e.look || [0, 0], roundness: 1, brightness: e.brightness ?? 1, flicker: e.flicker ?? 0, eyeLid: e.lid || [0, 0] }); u.look.set({ ...EX0, ...(extra || {}) }); };
  const HANDS = pose.HAND;

  function poseAll(ts) {
    const tau = ts - t0, br = Math.sin(tau * 2.1), sink = sm(tau / 0.9);
    // the small one: still. Its head a little towards them, one arm a little out from its side (its mother's hand has been holding it)
    child.rig.apply(pose.standingPose({ lean: 0, hunch: 0.05, look: [-2.2, 1.6, 3], headRoll: 3, footSpread: 0.07, toeOut: 14, armL: { hang: 1, swing: 4, out: 9, bend: 12 }, armR: { hang: 1, swing: 2, out: 5, bend: 6 }, fingersL: HANDS.rest, fingersR: HANDS.rest }));
    child.rig.root.updateMatrixWorld(true);
    // v11 owner12 tear: (its eyes were open 0.13 at 0.34: not seen at all. Two low lines that can be seen)
    eyes(child, { open: 0.24, brightness: 0.62, flicker: 0.2, lid: [0.34, 0] });
    const chest = child.rig.worldPos('Spine2', new THREE.Vector3()), head = child.rig.worldPos('Head', new THREE.Vector3()), knee = child.rig.worldPos('LeftLeg', new THREE.Vector3()), up = 0.6 * 0.115;
    const onChest = chest.clone().add(new THREE.Vector3(0.02, up + 0.012, -0.03)), onHead = head.clone().add(new THREE.Vector3(-0.045, 0.6 * 0.13, -0.05)), face = head.clone().add(new THREE.Vector3(-0.04, 0.05, 0));
    // (their heads are bowed a third of the way to it and their eyes go the rest: faces bowed all the way show the lens the tops of two helmets and no eyes)
    // the mother: on her knees against the bed, bent low over it; she sinks a little further as the picture stands. Her left hand on its chest, her right at its head
    { const P = pose.standingPose({ hipsY: 0.5 - 0.012 * sink, hipsZ: 0, lean: 30 + 3 * sink + 0.5 * br, hunch: 0.72, twist: -4, side: -2, look: inChar(mother, W(-0.5, 0.48 - 0.03 * sink, 2.0)), headRoll: -5,
        armL: { target: inChar(mother, onChest), point: 'middleTip', pointPose: HANDS.rest, heading: 14, pitch: 30, roll: 6, pole: [0.5, -1, -0.3], twist: 0.85, hang: 0 },
        armR: { target: inChar(mother, onHead), point: 'middleTip', pointPose: HANDS.rest, heading: -26, pitch: 34, roll: 10, pole: [-0.6, -1, -0.3], twist: 0.85, hang: 0 }, fingersL: HANDS.rest, fingersR: HANDS.relaxed });
      // (on her knees: her thighs upright, her shins back along the floor)
      P.legL = { foot: [0.1, 0.05, -0.44], yaw: 0, pitch: -75, pole: [0.02, -1, 0.5] }; P.legR = { foot: [-0.1, 0.05, -0.44], yaw: 0, pitch: -75, pole: [-0.02, -1, 0.5] };
      mother.rig.apply(P); mother.rig.root.updateMatrixWorld(true);
      eyes(mother, { open: 0.86, look: [-0.12, -0.7], lid: [0.2, -0.5], brightness: 1.05 }, { eyeDistress: 0.85, eyeBrim: 0.55 }); }
    // the father: on his knees at her side, taller, bent over them both; his right hand on her shoulder, his left on the small one's leg
    { const sh = mother.rig.worldPos('LeftArm', new THREE.Vector3()).add(new THREE.Vector3(0.01, 0.07, -0.03)), onLeg = knee.clone().add(new THREE.Vector3(0.02, up * 0.5 + 0.014, -0.01));      // v11 owner12 tear: (lower: on the cloth that now lies on the leg)
      const P = pose.standingPose({ hipsY: 0.52, lean: 22 + 0.4 * br, hunch: 0.62, twist: 10, side: 3, look: inChar(father, W(-0.15, 0.55, 2.15)), headRoll: 4,
        armR: { target: inChar(father, sh), point: 'middleTip', pointPose: HANDS.rest, heading: 24, pitch: 24, roll: 8, pole: [-0.5, -0.6, -0.8], twist: 0.85, hang: 0 },
        armL: { target: inChar(father, onLeg), point: 'middleTip', pointPose: HANDS.rest, heading: -6, pitch: 30, roll: 6, pole: [0.6, -1, -0.3], twist: 0.85, hang: 0 }, fingersL: HANDS.rest, fingersR: HANDS.rest });
      P.legL = { foot: [0.11, 0.05, -0.44], yaw: 0, pitch: -75, pole: [0.02, -1, 0.5] }; P.legR = { foot: [-0.11, 0.05, -0.44], yaw: 0, pitch: -75, pole: [-0.02, -1, 0.5] };
      father.rig.apply(P); father.rig.root.updateMatrixWorld(true);
      eyes(father, { open: 0.8, look: [-0.25, -0.65], lid: [0.26, -0.42], brightness: 0.95 }, { eyeDistress: 0.6, eyeBrim: 0.35 }); }
  }
  let active = false;
  const api = { group: G, units: { child, mother, father }, lights: L,
    setActive(on) { active = on; G.visible = on; },
    pose: poseAll,
    update(ts, ctx) { let k = 0; for (const l of L) { const u = l.userData || {}; if (u.size > 0 && l.position && ctx && ctx.rand) { const a = ctx.rand(44 + (k % 2) * 2) * 6.2832, r = Math.sqrt(ctx.rand(45 + (k % 2) * 2)) * u.size; l.position.set(u.home.x + r * Math.cos(a), u.home.y + r * Math.sin(a) * 0.7, u.home.z + r * Math.sin(a) * 0.7); k++; } }
      for (const u of [child, mother, father]) u.look.update(ts, ctx); },
    // v11 owner12 tear: (the still is taken where the lens came to: it does not move now)
    cam(t) { const c = F.cam, u = 1, p = [lerp(c.pos[0], c.to[0], u), lerp(c.pos[1], c.to[1], u), lerp(c.pos[2], c.to[2], u)], w = q => [q[0] + origin[0], q[1] + origin[1], q[2] + origin[2]];
      return { pos: w(p), look: w(c.look), focal: c.focal, fstop: c.fstop, focusOn: w([-0.15, 0.75, 1.2]), sway: 0 }; },
    grade() { return { exposure: F.ev, saturation: 0.95, vignette: 0.5 }; } };
  G.visible = false; poseAll(t0);
  // v11 owner12 tear: THE BLANKET lies on the small one like cloth (it was a ridge of a fixed height over its legs: "a tent"). The posed body is measured (its skinned vertices, src/film/
  // bodymesh.js): over a grid of 8 mm the cloth's height is the body's top there, or the bed; then the cloth is let fall between: twenty passes in which every point goes to
  // the mean of its neighbours but never under the body or the bed, so it follows the two legs, sinks between them and comes down to the bed within a hand's breadth of
  // the body. From its feet to its middle; its top hem turned back.
  { const { partPoints } = await import('./bodymesh.js'); G.visible = true; G.updateMatrixWorld(true); const pts = partPoints(child.rig, /./, 1); G.visible = false;
    const zc = F.child.feet[1], x0 = F.child.feet[0] - 0.60, x1 = F.child.feet[0] + 0.13, hw = 0.33, nx = 92, nz = 84, dx = (x1 - x0) / nx, dzz = 2 * hw / nz, floorY = bedTop + 0.014, th = 0.007;
    const H = new Float32Array((nx + 1) * (nz + 1)).fill(floorY), B = new Float32Array(H.length).fill(floorY), id = (i, k) => k * (nx + 1) + i;
    for (let n = 0; n < pts.length; n += 3) { const x = pts[n] - origin[0], y = pts[n + 1] - origin[1], z = pts[n + 2] - origin[2], fi = (x - x0) / dx, fk = (z - (zc - hw)) / dzz;
      for (let k = Math.max(0, Math.floor(fk) - 1); k <= Math.min(nz, Math.ceil(fk) + 1); k++) for (let i = Math.max(0, Math.floor(fi) - 1); i <= Math.min(nx, Math.ceil(fi) + 1); i++) if (y + th > B[id(i, k)]) B[id(i, k)] = y + th; }
    H.set(B); const T2 = new Float32Array(H.length);
    for (let pass = 0; pass < 20; pass++) { for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) { const a = H[id(Math.max(0, i - 1), k)], b = H[id(Math.min(nx, i + 1), k)], c = H[id(i, Math.max(0, k - 1))], d = H[id(i, Math.min(nz, k + 1))]; T2[id(i, k)] = Math.max(B[id(i, k)], 0.25 * (a + b + c + d)); } H.set(T2); }
    // (the measured tops are in steps of a cell: three plain smoothing passes, the cloth then lifted by what they took off the body's tops)
    for (let pass = 0; pass < 3; pass++) { for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) { const a = H[id(Math.max(0, i - 1), k)], b = H[id(Math.min(nx, i + 1), k)], c = H[id(i, Math.max(0, k - 1))], d = H[id(i, Math.min(nz, k + 1))]; T2[id(i, k)] = 0.5 * H[id(i, k)] + 0.125 * (a + b + c + d); } H.set(T2); }
    { let lift = 0; for (let n = 0; n < H.length; n++) lift = Math.max(lift, B[n] - H[n]); for (let n = 0; n < H.length; n++) H[n] = Math.max(floorY, H[n] + Math.min(lift, 0.012) * clamp((H[n] - floorY) / 0.02)); }
    const geo = new THREE.PlaneGeometry(x1 - x0, 2 * hw, nx, nz); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position;
    for (let n = 0; n < p.count; n++) { const x = p.getX(n) + (x0 + x1) / 2, z = p.getZ(n) + zc, i = Math.round((x - x0) / dx), k = Math.round((z - (zc - hw)) / dzz), h = H[id(Math.min(nx, Math.max(0, i)), Math.min(nz, Math.max(0, k)))];
      const lie = clamp((h - floorY) / 0.02), wr = 0.0035 * Math.sin(x * 37 + z * 21 + 2 * Math.sin(z * 9)) + 0.0025 * Math.sin(z * 53 - x * 17), hem = 0.012 * Math.exp(-(((x - x0 - 0.02) / 0.018) ** 2));
      p.setXYZ(n, x, h + wr * (1 - 0.6 * lie) + hem, z); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, cloth(0x8a6a48, { scale: 0.005, bump: 1 })); m.material.side = THREE.DoubleSide; m.castShadow = true; m.receiveShadow = true; G.add(m); }
  return api;
}
