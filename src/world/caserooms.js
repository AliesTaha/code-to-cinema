// caserooms.js (v11 r3, the piece `files3`): the PLACES of the incident file. Each case of the file the candidate opens in scene 11 is a place somebody lived in:
//   a kitchen at three in the morning, a school store cupboard, a bedside, another family's kitchen with the light left on, a front room, a teenager's room in
//   the morning. Rooms and things; never a face, never a body, never an injury, never a method: what is missing is what hurts.
//   Every room is a small real set (walls, floor, furniture, props, practical lights) built here from the CC0 library (assets/models, assets/textures) and from
//   things modelled in this file, and photographed by the film's own engine: no picture of this film comes from an image model.
//
//   The film does not cut to these rooms. They are rendered ONCE, as stills, by the film's own page (page times CASEROOMS_T0 + k, one second for each VIEW, with
//   ?k={"rooms3":1}: without that flag nothing of this module is built and the film pays nothing for it), and lab/v11/fix/files3/tools/bake_rooms.py turns the stills
//   into the grey pictures of src/screen/files3pics/, which src/screen/files3.js puts on the tube and src/film/files3.js lays in the glass of the candidate's visor.
//
//   import { createCaseRooms, VIEWS, CASEROOMS_T0 } from '/src/world/caserooms.js';
//   const R = await createCaseRooms(engine, { origin: [600, 0, 0] });  scene.add(R.group);
//   R.setActive(on)                 the place on or off (off: every set hidden, every lamp out)
//   R.setView(name)                 the set and the light of one view (name = 'rm_' + VIEWS[k].id)
//   R.cam(name, t)                  -> { pos, look, focal, fstop, focusOn } in world metres (a slow drift over the view's second: stills are taken at its middle)
//   R.grade(name)                   -> { exposure (EV over the film's), ...grade } for engine.look.params
//   R.update(ts, ctx)               every sub-frame: the lamps are moved over their own size (soft shadows); ctx.rand dims 44..47
//   R.fogFor(name)                  the haze of that view's set, or null
// Units: metres, Y up. A set's own frame: x to the right, z towards the lens, the back wall at z = 0, the floor at y = 0. Sets stand 30 m apart along x.
import * as THREE from 'three';
import { VolumetricFog } from '../fx/volumetric.js';

import * as K from './casekit.js';
const { rng, hash, vnoise, fbm, fonts, canvasTex, texInfo, pbr, plain, gloss, glow, cloth, sh, metreUV, plane, box, cyl, lathe, ball, group, put, tube, FETCHED, prop, boxOf, shell, tiles, gobo, doorGobo, spot, fill, amb, bottle, syringe, spoon, pillBottle, carton, tablets, blister, wristband, phone, chatScreen, callScreen, ringScreen, mug, sippy, bear, schoolBag, blazer, madeBed, curtain, windowUnit, nightSky, daySky, door, drawing, fridge, units, table, printed, radiator, switchPlate, picture, post, slippers, rug, homeTerminal, coatOnHook, calendar } = K;

export const CASEROOMS_T0 = 3300;

// ---- the sets -----------------------------------------------------------------------------------------------------------------------------------------
// Each builder gets its own group G (already at the set's place) and the list L its lights go into; it returns { fog?, on?(view) }: on(view) sets the light for
// one view (a view may name a `mood` of its set).
const SETS = {};
const add = (G, ...o) => { for (const x of o) if (x) G.add(x); return o[0]; };

/** The standing frame of the library with a picture of ours in it: a seaside, drawn here (sky, a headland, the sea, sand, one small sail; nobody in it), behind clear
 *  glass. The model's own glass renders opaque (its texture has no alpha). The picture sits in the middle columns of the model's atlas (u 0.15 to 0.86). */
let seaTex = null;
function framed(pf) { if (!seaTex) { seaTex = canvasTex(512, 512, (g, W, H) => { const R = rng(7), sky = g.createLinearGradient(0, 0, 0, H * 0.5); sky.addColorStop(0, '#d9c9b8'); sky.addColorStop(1, '#f1e4d2'); g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.5);
      g.fillStyle = '#9aa6a8'; g.beginPath(); g.moveTo(0, H * 0.5); g.lineTo(0, H * 0.4); for (let x = 0; x <= W; x += 6) g.lineTo(x, H * (0.5 - 0.1 * Math.exp(-(((x / W - 0.22) / 0.2) ** 2)) - 0.045 * Math.exp(-(((x / W - 0.55) / 0.16) ** 2)) + 0.004 * R())); g.lineTo(W, H * 0.5); g.fill();
      const sea = g.createLinearGradient(0, H * 0.5, 0, H * 0.78); sea.addColorStop(0, '#7f97a6'); sea.addColorStop(1, '#a9bcc2'); g.fillStyle = sea; g.fillRect(0, H * 0.5, W, H * 0.28);
      g.strokeStyle = 'rgba(245,245,240,0.75)'; g.lineWidth = 2; for (let k = 0; k < 26; k++) { const y = H * (0.53 + 0.24 * R()), x = W * R(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 20 + 50 * R(), y + 2 * (R() - 0.5)); g.stroke(); }
      const sand = g.createLinearGradient(0, H * 0.74, 0, H); sand.addColorStop(0, '#d8c6a2'); sand.addColorStop(1, '#b99f78'); g.fillStyle = sand; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H * 0.7); g.quadraticCurveTo(W * 0.5, H * 0.8, W, H * 0.9); g.lineTo(W, H); g.fill();
      g.fillStyle = '#f6f3ea'; g.beginPath(); g.moveTo(W * 0.6, H * 0.535); g.lineTo(W * 0.6, H * 0.47); g.lineTo(W * 0.635, H * 0.535); g.fill(); g.fillStyle = '#3a3a3c'; g.fillRect(W * 0.588, H * 0.535, W * 0.055, 4); }); seaTex.flipY = false; seaTex.needsUpdate = true; }
  pf.traverse(o => { if (!o.isMesh || !o.material) return; const n = o.material.name || ''; if (/glass/.test(n)) { o.material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false }); o.castShadow = false; }
    else if (/artwork/.test(n)) { o.material = o.material.clone(); o.material.map = seaTex; o.material.needsUpdate = true; } }); return pf; }
/** Lights of a set by mood: on(view) shows the lamps of the view's mood and hides the others (a hidden lamp costs nothing). */
const moods = (table) => v => { const m = v.mood || Object.keys(table)[0]; for (const k in table) for (const l of table[k]) l.visible = k === m || (table[k].shared === true); };

// A check of the library: every prop fetched for this piece in a row on a floor (page time of the view `props`).
SETS.props = async (G, L) => { await shell(G, { w: 12, d: 5, h: 3, wallTint: 0x8f8c84, floor: 'concrete_floor_worn_001' });
  const ids = [...FETCHED]; for (let i = 0; i < ids.length; i++) { const p = await prop(ids[i]), b = boxOf(p), col = i % 10, row = Math.floor(i / 10); p.position.set(-4.95 + col * 1.1 - b.centre.x, -b.min.y, 0.8 + row * 1.45 - b.centre.z); G.add(p);
    G.add(box(0.02, 1, 0.02, plain(0xff3030, 0.5), [-5.45 + col * 1.1, 0.5, 0.8 + row * 1.45])); }
  spot(G, L, [0, 2.9, 4.5], [0, 0.3, 1.8], 260, { angle: 1.25, penumbra: 0.6, size: 0.1, far: 14 }); amb(G, L, 0.25); return {}; };

// ---- KITCHEN A, seven minutes past three in the morning (INC-758: a parent, a child's paracetamol, ten times the dose; caught by a pharmacist) ------------------
// Units along the back wall with the sink under the window; the cooker at their right end; a fridge on the left wall with a drawing on it; a table and two chairs
// nearer the lens, a soft toy on one of them. On the worktop: the bottle, the dosing syringe drawn full, a child's cup, and the telephone, lit, with the question on it.
// All the light there is: the telephone; the night in the window; the hall's lamp through the open door behind the lens.
SETS.kitchenA = async (G, L) => {
  await shell(G, { w: 3.7, d: 3.6, h: 2.45, floor: 'linoleum_brown', floorTint: 0xb9b2a4, wallTint: 0xcfd3c4 });
  const u = await units(2.7, { doors: 0xe2ded0, topTint: 0x8c8078, topRough: 0.62, upperLen: 1.2, upperX: 0.75, sink: -0.75 }); put(u, [-0.5, 0, 0]); G.add(u);
  { const sw = switchPlate(); put(sw, [1.85 - 0.002, 1.25, 2.9], -Math.PI / 2); G.add(sw); const pl = await prop('modern_ceiling_lamp_01'), b = boxOf(pl); pl.position.set(-0.6 - b.centre.x, 2.45 - b.max.y, 2.2 - b.centre.z); pl.traverse(o => { if (o.isMesh) o.castShadow = false; }); G.add(pl); }
  const tl = plane(2.7, 0.55, tiles(0.1, { color: '#e8e6dc', grout: '#9a978c' }), { pos: [-0.5, 1.175, 0.004] }); tl.castShadow = false; G.add(tl);
  const win = windowUnit(0.95, 0.85, { sky: nightSky(3), lit: 0.09, nx: 2, ny: 2 }); put(win, [-1.25, 1.95, 0]); G.add(win);
  const stove = await prop('electric_stove'); put(stove, [1.13, 0, 0.32]); G.add(stove); const ket = await prop('vintage_electric_kettle'); put(ket, [1.05, 0.86, 0.3], 0.5, 0.75); G.add(ket);
  add(G, box(0.42, 0.36, 0.012, cloth(0xb23a2e, { scale: 0.005, bump: 1 }), [1.13, 0.56, 0.675], [0.03, 0, 0], 0.004));
  const fr = fridge(); put(fr, [-1.85 + 0.33, 0, 1.25], Math.PI / 2); G.add(fr); const dr = drawing(1); put(dr, [-1.85 + 0.675, 1.28, 1.2], Math.PI / 2); G.add(dr); const cal = calendar(4); put(cal, [-1.85 + 0.675, 1.02, 1.36], Math.PI / 2); G.add(cal);
  const ck = await prop('wall_clock'); put(ck, [0.1, 2.05, 0.004]); G.add(ck); { const mh = ck.getObjectByName('wall_clock_minute_hand'), hh = ck.getObjectByName('wall_clock_hours_hand'); if (mh) mh.rotation.z = -(7 / 60) * 6.2832; if (hh) hh.rotation.z = -(3 / 12 + 7 / 720) * 6.2832; }
  // by the sink: a rack with two plates and a beaker, washing-up liquid; on the sill a plant
  { const st = plain(0xb4b8bc, 0.3, 0.9), Y0 = 0.9; for (let i = 0; i < 5; i++) add(G, cyl(0.002, 0.002, 0.09, st, [-1.5 + i * 0.045, Y0 + 0.045, 0.2])); add(G, box(0.24, 0.006, 0.28, st, [-1.41, Y0 + 0.004, 0.3]));
    for (let i = 0; i < 2; i++) { const pl = cyl(0.1, 0.1, 0.006, gloss(0xf2f0e8, 0.25), [-1.455 + i * 0.045, Y0 + 0.105, 0.31], [0, 0, Math.PI / 2 - 0.12], 36); G.add(pl); }
    const liq = await prop('all_purpose_cleaner'); put(liq, [-0.36, Y0, 0.14], 0.5, 0.55); G.add(liq); const sc = sippy(0x8fd0a0, 0xf6f1e4); put(sc, [-1.33, Y0 + 0.008, 0.42], 1.2); G.add(sc); }
  // on the worktop (y = 0.9), under the wall cupboards
  const Y = 0.9, bt = bottle({ turn: -0.2 }); put(bt, [0.3, Y, 0.34]); G.add(bt);
  const sy = syringe(0.085, 0.72); put(sy, [0.31, Y, 0.5], -0.35); G.add(sy);
  const cup = sippy(); put(cup, [0.1, Y, 0.3], 0.6); G.add(cup); const sp = spoon(); put(sp, [0.17, Y, 0.52], 1.9); G.add(sp);
  const ph = phone({ lit: 0.42, screen: chatScreen(['HOW MUCH', 'PARACETAMOL', 'FOR A 3 YEAR OLD'], ['25 ML', 'EVERY 4 HOURS']) }); ph.rotation.order = 'YXZ'; ph.rotation.set(1.25, -0.42, 0); ph.position.set(0.56, Y + 0.076, 0.2); G.add(ph);
  const jar = lathe([[0, 0], [0.045, 0], [0.05, 0.01], [0.05, 0.13], [0.042, 0.15], [0.042, 0.17], [0, 0.17]], plain(0xd9d4c6, 0.4)); put(jar, [0.66, Y, 0.11]); G.add(jar);
  const box1 = carton({ word: 'PARACETAMOL', band: '#b3261e', w: 0.07, h: 0.13, d: 0.055 }); put(box1, [0.44, Y, 0.14], 0.3); G.add(box1);
  // the table and the chairs; the toy on the chair that is turned to the room
  const wood = await pbr('wood_table_worn', { tint: 0xb9a58a, scale: 0.9 }), tb = table(1.15, 0.72, wood); put(tb, [-0.82, 0, 2.3], 0.05); G.add(tb);
  const c1 = await prop('painted_wooden_chair_02'); put(c1, [0.0, 0, 2.02], 0.7, 0.78); G.add(c1); const c2 = await prop('painted_wooden_chair_02'); put(c2, [-0.95, 0, 1.75], 0.1, 0.78); G.add(c2);
  const br = bear(0.27); put(br, [0.01, 0.37, 2.0], 0.75); G.add(br);
  { const bowl = lathe([[0, 0], [0.05, 0], [0.09, 0.04], [0.095, 0.045], [0.088, 0.045], [0.048, 0.008], [0, 0.008]], gloss(0xe9e6da, 0.3, { side: THREE.DoubleSide })); put(bowl, [-0.7, 0.74, 2.3]); G.add(bowl); const d2 = drawing(4, 0.19); d2.rotation.set(-Math.PI / 2, 0, 0.4); d2.position.set(-1.05, 0.742, 2.38); G.add(d2); }
  // the lamps: the telephone; the night in the window; the hall's lamp through the open door behind the lens; what floor and walls give back
  spot(G, L, [0.55, Y + 0.13, 0.2], [0.2, Y + 0.02, 0.46], 0.36, { angle: 1.1, penumbra: 0.9, size: 0.02, near: 0.02, far: 3, color: 0xcfdcff, bias: -0.0002 });
  spot(G, L, [-1.5, 2.9, -2.4], [-0.6, 0.9, 1.1], 30, { angle: 0.42, penumbra: 0.3, map: gobo(2, 2, { soft: 5 }), size: 0.05, color: 0x8fb0ff, far: 9 });
  spot(G, L, [1.9, 1.75, 6.6], [0.0, 0.3, 2.2], 62, { angle: 0.32, penumbra: 0.2, map: doorGobo(0.3, 6), size: 0.07, color: 0xffc98a, far: 11 });
  fill(G, L, [0.4, 0.6, 2.6], 0.12, 0xffc490, 4); fill(G, L, [0.3, 1.7, 1.6], 0.05, 0xaab8ff, 5); amb(G, L, 0.014, 0x8fa8ff, 0x1a1c24);
  return {}; };

// ---- THE SCHOOL CUPBOARD (INC-764: a pupil, two cleaning products, "safe to mix"; the school nurse; no injury) -----------------------------------------------
// A cleaner's store: a steel rack against the back wall, the two bottles on it with their caps off, a bucket and a broom, a bare bulb. On the floor in the doorway a pupil's bag.
SETS.cupboard = async (G, L) => {
  await shell(G, { w: 2.2, d: 2.6, h: 2.6, floor: 'rubber_tiles', floorTint: 0xc8c8c4, wallTint: 0x9aa39c, skirtColor: 0x6c7068 });
  const rack = await prop('worn_metal_rack'); put(rack, [-0.3, 0, 0.33]); G.add(rack);
  const b1 = await prop('bleach_bottle'); put(b1, [-0.42, 0.925, 0.42], 0.3); G.add(b1); const b2 = await prop('all_purpose_cleaner'); put(b2, [-0.2, 0.925, 0.4], -0.25, 0.85); G.add(b2);
  const b3 = await prop('drain_cleaner'); put(b3, [0.0, 1.41, 0.36], 0.2); G.add(b3); const b4 = await prop('all_purpose_cleaner'); put(b4, [-0.55, 1.41, 0.36], 2.4, 0.85); G.add(b4);
  for (let i = 0; i < 6; i++) add(G, cyl(0.055, 0.055, 0.1, plain(0xefeee8, 0.9), [-0.62 + (i % 3) * 0.115, 0.48 + Math.floor(i / 3) * 0.1, 0.36], [0, 0, 0], 20));
  add(G, box(0.26, 0.09, 0.2, cloth(0xd8c64a, { scale: 0.006, bump: 1 }), [-0.02, 0.475, 0.38], [0, 0.2, 0], 0.02), box(0.24, 0.05, 0.2, cloth(0x6fa0c8, { scale: 0.006, bump: 1 }), [-0.02, 0.545, 0.38], [0, -0.1, 0], 0.02));
  // the caps, off, and a measuring cup between the two
  add(G, cyl(0.016, 0.016, 0.02, plain(0x7a2d86, 0.4), [-0.36, 0.925 + 0.01, 0.52]), cyl(0.02, 0.02, 0.022, plain(0xc23a6a, 0.4), [-0.13, 0.925 + 0.011, 0.53]), lathe([[0, 0], [0.03, 0], [0.036, 0.06], [0.033, 0.06], [0.028, 0.004], [0, 0.004]], new THREE.MeshPhysicalMaterial({ color: 0xe8f0f0, roughness: 0.15, transparent: true, opacity: 0.45, side: THREE.DoubleSide })).translateX(-0.29).translateY(0.925).translateZ(0.56));
  const bk = lathe([[0, 0], [0.12, 0], [0.15, 0.27], [0.156, 0.27], [0.156, 0.28], [0.142, 0.28], [0.112, 0.012], [0, 0.012]], plain(0xb23a2e, 0.4, 0, { side: THREE.DoubleSide })); put(bk, [0.62, 0, 0.55]); G.add(bk);
  const br = await prop('plastic_broom'); br.rotation.set(-0.13, 0.5, 0.06); br.position.set(0.86, 0, 0.3); G.add(br);
  const bag = schoolBag(0x1f3c66); put(bag, [-0.35, 0, 1.55], 0.5); bag.rotation.x = -0.12; G.add(bag);
  const sock = await prop('pull_chain_light_socket'); put(sock, [0.25, 2.6, 1.0]); G.add(sock); const bulb = await prop('lightbulb_01'); bulb.rotation.x = Math.PI; bulb.position.set(0.25, 2.6 - 0.1, 1.0); G.add(bulb);
  bulb.traverse(o => { if (o.isMesh) { o.castShadow = false; const m = o.material = o.material.clone(); if (m.emissive) { m.emissive.set(0xffc27a); m.emissiveIntensity = 5; } } });
  spot(G, L, [0.25, 2.42, 1.0], [0.0, 0, 0.75], 16, { angle: 1.3, penumbra: 0.5, size: 0.025, color: 0xffd0a0, far: 6 });
  spot(G, L, [0.1, 2.3, 5.6], [-0.3, 0.0, 1.35], 150, { angle: 0.3, penumbra: 0.2, map: doorGobo(0.4, 6), size: 0.07, color: 0xd6e4ff, far: 10 });
  fill(G, L, [0.2, 1.3, 2.0], 0.5, 0xdfe8ff, 4); amb(G, L, 0.035, 0xdfe8ff, 0x3a3c3a); return {}; };

// ---- THE BEDSIDE (INC-770: a patient, two medicines, "safe together"; caught by no one; hospital) ------------------------------------------------------------
// A ward: an iron bed, its sheet thrown back, a locker beside it with both boxes on it, a wristband, a glass, spectacles; a drip stand; a curtain; a window with its blind half down.
SETS.bedside = async (G, L) => {
  await shell(G, { w: 4.4, d: 3.8, h: 2.9, floor: 'linoleum_brown', floorTint: 0x9aa39c, wallTint: 0xc9d3cc, skirtColor: 0x8d968f });
  const bed = await prop('old_bed_frame'); put(bed, [0.35, 0, 1.06]); G.add(bed);
  const tick = canvasTex(256, 64, (g, W, H) => { g.fillStyle = '#d9d5c8'; g.fillRect(0, 0, W, H); g.fillStyle = '#6c6a66'; for (let x = 12; x < W; x += 42) { g.fillRect(x, 0, 9, H); g.fillRect(x + 14, 0, 2, H); } }); tick.wrapS = tick.wrapT = THREE.RepeatWrapping; tick.repeat.set(3.4, 1);
  add(G, box(0.86, 0.13, 1.9, plain(0xffffff, 0.9, 0, { map: tick }), [0.35, 0.44 + 0.065, 1.06], [0, 0, 0], 0.035));
  // the sheet: thrown back from the pillow's end, in a heap towards the foot
  { const nx = 60, nz = 110, w = 0.9, l = 1.95, geo = new THREE.PlaneGeometry(w + 0.5, l, nx, nz); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position, st = cloth(0xecebe4, { scale: 0.004, bump: 0.4, sheen: 0.3 });
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let y = 0.575 + 0.012 * (fbm(x * 9 + 5, z * 5) - 0.5) + 0.004 * Math.sin(z * 27 + 3 * fbm(x * 4, z * 4)); let zz = z;
      // the top third is folded back on itself, towards the right
      if (z < -0.25) { const k = (-0.25 - z); zz = -0.25 + k * 0.55; y += 0.02 + 0.09 * Math.sin(Math.min(1, k / 0.7) * Math.PI) * (0.6 + 0.6 * fbm(x * 3, 2)) + 0.05 * (x + 0.45); }
      const over = Math.abs(x) - w / 2; let px = x; if (over > 0) { const a = Math.min(1, over / 0.06), fall = over * (0.96 + 0.04 * Math.sin(z * 9)); y -= a * fall; px = Math.sign(x) * (w / 2 + 0.025 * a + 0.012 * Math.sin(z * 7) * a); }
      p.setXYZ(i, px, y, zz); } geo.computeVertexNormals(); const m = sh(new THREE.Mesh(geo, st)); m.position.set(0.35, 0, 1.06 + 0.02); G.add(m); }
  { const pg = new THREE.SphereGeometry(0.5, 40, 24), q = pg.attributes.position; for (let i = 0; i < q.count; i++) { let x = q.getX(i), y = q.getY(i), z = q.getZ(i); const k = Math.pow(Math.max(Math.abs(x), Math.abs(z)) * 2, 3); x *= 1 + 0.22 * (1 - k); z *= 1 + 0.22 * (1 - k); y *= (1 - 0.5 * Math.exp(-((x + 0.05) * (x + 0.05) + z * z) * 16)) * (0.75 + 0.25 * (1 - k)); q.setXYZ(i, x * 0.62, y * 0.13, z * 0.38); } pg.computeVertexNormals();
    const pl = sh(new THREE.Mesh(pg, cloth(0xefede6, { scale: 0.004, bump: 0.4 }))); pl.position.set(0.35, 0.44 + 0.13 + 0.055, 0.36); G.add(pl); }
  // the locker: enamelled steel, a drawer, a door, castors
  const lk = new THREE.Group(), en = gloss(0xcfd6d2, 0.35, { clearcoat: 0.3 }), stl = plain(0xa9adb0, 0.3, 0.9); lk.add(box(0.44, 0.78, 0.42, en, [0, 0.47, 0], [0, 0, 0], 0.012), box(0.47, 0.02, 0.45, plain(0xe6e9e6, 0.4), [0, 0.87, 0], [0, 0, 0], 0.006), box(0.4, 0.14, 0.012, en, [0, 0.75, 0.214], [0, 0, 0], 0.004), box(0.4, 0.5, 0.012, en, [0, 0.4, 0.214], [0, 0, 0], 0.004), box(0.1, 0.014, 0.02, stl, [0, 0.75, 0.228]), box(0.014, 0.1, 0.02, stl, [0.15, 0.5, 0.228]));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) lk.add(cyl(0.025, 0.025, 0.02, plain(0x2a2c2e, 0.5), [x * 0.18, 0.04, z * 0.17], [0, 0, Math.PI / 2], 16)); put(lk, [-0.42, 0, 0.5]); G.add(lk);
  const T = 0.88; { const a = carton({ word: 'WARFARIN', band: '#1d3f7a' }); put(a, [-0.5, T, 0.52], 0.3); const b = carton({ word: 'IBUPROFEN', band: '#b3261e' }); put(b, [-0.39, T, 0.6], -0.25); b.position.y = T; const c = pillBottle({ word: 'TABLETS' }); put(c, [-0.57, T, 0.4], 0.5); G.add(a, b, c);
    const wb = wristband(); put(wb, [-0.3, T, 0.47], 0.7); G.add(wb); const bl = blister(5, 3); put(bl, [-0.44, T, 0.67], 1.2); G.add(bl);
    const glassM = new THREE.MeshPhysicalMaterial({ color: 0xeaf2f2, roughness: 0.08, transparent: true, opacity: 0.35, side: THREE.DoubleSide }); const gl = lathe([[0, 0], [0.03, 0], [0.034, 0.1], [0.032, 0.1], [0.028, 0.006], [0, 0.006]], glassM); put(gl, [-0.27, T, 0.36]); gl.castShadow = false; G.add(gl, cyl(0.027, 0.027, 0.05, new THREE.MeshPhysicalMaterial({ color: 0xdfeaf0, roughness: 0.05, transparent: true, opacity: 0.3 }), [-0.27, T + 0.031, 0.36]));
    const spx = await prop('round_spectacles'); put(spx, [-0.52, T + 0.02, 0.36], 2.5); G.add(spx); }
  // a drip stand, a chair for whoever sat here, a curtain on its rail, the window
  { const m = plain(0xb9bcbe, 0.3, 0.85), h = 1.85, ds = group(cyl(0.011, 0.011, h, m, [0, h / 2, 0], [0, 0, 0], 12), box(0.5, 0.02, 0.03, m, [0, 0.03, 0]), box(0.03, 0.02, 0.5, m, [0, 0.03, 0]), box(0.22, 0.012, 0.012, m, [0, h, 0]));
    ds.add(box(0.11, 0.17, 0.035, new THREE.MeshPhysicalMaterial({ color: 0xe8ecec, roughness: 0.2, transparent: true, opacity: 0.6 }), [0.09, h - 0.12, 0], [0, 0, 0], 0.015), tube([[0.09, h - 0.2, 0], [0.1, 1.2, 0.02], [0.2, 0.9, 0.15], [0.42, 0.72, 0.3]], 0.002, plain(0xdddddd, 0.4), 30, 6)); put(ds, [1.02, 0, 0.42]); G.add(ds); }
  const ch = await prop('SchoolChair_01'); put(ch, [-0.85, 0, 1.45], 1.1, 0.86); G.add(ch); const coat = box(0.36, 0.09, 0.3, cloth(0x6a5a48, { scale: 0.005, bump: 1 }), [-0.85, 0.5 * 0.86 + 0.045, 1.45], [0, 1.1, 0], 0.035); G.add(coat);
  const cu = curtain(1.7, 2.1, 2.3, { folds: 9, color: 0x9fb8b4, seed: 3, gather: 1 }); put(cu, [-1.9, 0, 0.9], Math.PI / 2); G.add(cu);
  const win = windowUnit(1.3, 1.25, { sky: daySky(0.2), lit: 5, nx: 2, ny: 2 }); put(win, [2.2 - 0.006, 1.55, 1.5], -Math.PI / 2); G.add(win);
  const day = spot(G, L, [6.2, 3.2, 1.1], [0.2, 0.55, 1.1], 900, { angle: 0.2, penumbra: 0.25, map: gobo(2, 2, { soft: 3, blind: 9 }), size: 0.05, color: 0xe6efff, far: 12 });
  const f1 = fill(G, L, [0.2, 1.9, 2.6], 14, 0xdfe8ff, 8), f2 = amb(G, L, 0.7, 0xe6efff, 0x6a6f6c);
  // at night: the bed light on its arm over the bed head
  const night = spot(G, L, [-0.2, 1.75, 0.2], [-0.2, 0.85, 0.6], 9, { angle: 0.75, penumbra: 0.8, size: 0.03, color: 0xffd9a8, far: 5 }), nf = amb(G, L, 0.012, 0x8fa8ff, 0x1a1c24), nw = fill(G, L, [1.9, 1.6, 1.5], 0.25, 0x7fa0ff, 5);
  const pane = win.userData.pane;
  return { on: v => { const n = v.mood === 'night'; day.visible = f1.visible = f2.visible = !n; night.visible = nf.visible = nw.visible = n; pane.material.color.setScalar(n ? 0.06 : 5); } }; };

// ---- KITCHEN B (INC-784: a parent, paracetamol, ten times the dose; caught by no one; deceased) --------------------------------------------------------------
// Another family's kitchen: the same kind of room. The lamp over the table has been left on. On the table: the bottle, a spoon, the telephone face down, a mug gone cold.
// One chair is pushed back. By the door: a small pair of boots on the mat, a small coat on its hook.
SETS.kitchenB = async (G, L) => {
  await shell(G, { w: 3.9, d: 3.9, h: 2.45, boards: true, floorTint: 0x9a8468, wallTint: 0xd9c9a4 });
  const u = await units(2.4, { doors: 0x5f7a66, topTint: 0xb0a088, top: 'wood_table_worn', upperLen: 2.4, upperX: 0, sink: 0.6 }); put(u, [-0.75, 0, 0]); G.add(u);
  const tl = plane(2.4, 0.55, tiles(0.15, { color: '#efe9d6', grout: '#a39c88' }), { pos: [-0.75, 1.175, 0.004] }); tl.castShadow = false; G.add(tl);
  const stove = await prop('electric_stove'); put(stove, [0.74, 0, 0.32]); G.add(stove); const pot = await prop('pot_enamel_01'); put(pot, [0.66, 0.86, 0.4], 0.4); G.add(pot);
  const fr = fridge(); put(fr, [1.62, 0, 0.36]); G.add(fr); for (const [i, x, y] of [[2, 1.5, 1.2], [5, 1.74, 1.3]]) { const d = drawing(i, 0.17); put(d, [x, y, 0.36 + fr.userData.front + 0.002], (i - 3) * 0.03); G.add(d); }
  // the door in the left wall, near the lens; the mat, the boots, the coat on its hook
  const dr = door(0.82, 2.02, { color: 0xe6e0cf }); put(dr, [-1.95 + 0.03, 0, 2.55], Math.PI / 2); G.add(dr);
  const mat = rug(0.72, 0.45, 0x6b5a40, 0x3d3226); put(mat, [-1.48, 0, 2.55], Math.PI / 2); G.add(mat);
  const boots = await prop('rubber_boots', { parts: ['rubber_boots_l', 'rubber_boots_r'] }); { const b = boxOf(boots); boots.scale.setScalar(0.56); boots.position.set(-b.centre.x * 0.56, 0.009, -b.centre.z * 0.56); boots.traverse(o => { if (/boots_r/.test(o.name)) { o.position.z += 0.045; o.rotation.y += 0.22; } }); const piv = new THREE.Group(); piv.add(boots); piv.position.set(-1.5, 0, 2.62); piv.rotation.y = 1.05; G.add(piv); G.userData.boots = piv; }
  const ct = coatOnHook(1.12, { color: 0xb8382c, small: true }); put(ct, [-1.95 + 0.012, 0, 1.78], Math.PI / 2); G.add(ct); const ct2 = coatOnHook(1.62, { color: 0x4a5a48 }); put(ct2, [-1.95 + 0.012, 0, 1.3], Math.PI / 2); G.add(ct2);
  // the table under its lamp
  const tb = await prop('WoodenTable_01'); tb.scale.set(0.62, 1.34, 1.3); put(tb, [0.25, 0, 2.05], 0.0); tb.scale.set(0.62, 1.34, 1.3); G.add(tb); const TY = 0.549 * 1.34 + 0.001;
  const c1 = await prop('painted_wooden_chair_02'); put(c1, [0.3, 0, 1.4], 0.1, 0.78); G.add(c1); const c2 = await prop('painted_wooden_chair_02'); put(c2, [1.2, 0, 2.5], -1.9, 0.78); G.add(c2); const c3 = await prop('painted_wooden_chair_02'); put(c3, [-0.5, 0, 2.05], 1.45, 0.52); G.add(c3); add(G, box(0.26, 0.05, 0.24, cloth(0xc9a23a, { scale: 0.006, bump: 1 }), [-0.5, 0.26, 2.05], [0, 1.45, 0], 0.022));
  const bt = bottle({ turn: 0.9 }); put(bt, [0.42, TY, 1.98]); G.add(bt); const sp = spoon(); put(sp, [0.3, TY, 2.1], 2.3); G.add(sp);
  const ph = phone({ down: true }); put(ph, [0.02, TY, 2.16], 0.5); G.add(ph); const mg = mug(0xd9d2bf, 0x3a2414); put(mg, [0.62, TY, 2.22], 2.2); G.add(mg);
  const cup = sippy(0x7a3a52, 0xb8b29c); put(cup, [-0.1, TY, 1.88], 2.0); G.add(cup);
  { const paper = plane(0.21, 0.29, plain(0xf4f1e8, 0.85, 0, { side: THREE.DoubleSide }), { pos: [0.72, TY + 0.001, 1.9], rot: [-Math.PI / 2, 0, 0.35], uv01: true }); G.add(paper); for (let i = 0; i < 4; i++) add(G, cyl(0.004, 0.004, 0.09, plain([0xc0392b, 0x2f6fb0, 0xe0a020, 0x3c9a4a][i], 0.5), [0.84 + i * 0.012, TY + 0.004, 1.86 + i * 0.02], [Math.PI / 2, 0, 0.5 + i * 0.3], 8)); }
  const lamp = await prop('modern_ceiling_lamp_01'); { const b = boxOf(lamp); lamp.position.set(0.25 - b.centre.x, 2.45 - b.max.y, 2.05 - b.centre.z); G.add(lamp); lamp.traverse(o => { if (o.isMesh) { o.castShadow = false; if (/globe/.test(o.material.name)) { const m = o.material = o.material.clone(); m.emissive = new THREE.Color(0xffc98a); m.emissiveIntensity = 9; m.emissiveMap = null; } } }); G.userData.lampY = 2.45 - b.size.y + 0.2; }
  const key = spot(G, L, [0.25, 1.62, 2.05], [0.25, 0, 2.05], 24, { angle: 1.25, penumbra: 0.55, size: 0.07, color: 0xffca8c, far: 7 });
  const up = fill(G, L, [0.25, 1.9, 2.05], 1.3, 0xffcf96, 6), bounce = fill(G, L, [0.25, 0.95, 2.05], 0.7, 0xffb873, 4); amb(G, L, 0.014, 0xffd9b0, 0x2a2018);
  const win = windowUnit(0.9, 0.85, { sky: nightSky(7), lit: 0.5 }); put(win, [-1.1, 1.62, 0.006]); G.add(win); spot(G, L, [-1.4, 2.4, -2.0], [-0.9, 0.9, 0.9], 12, { angle: 0.36, penumbra: 0.4, map: gobo(2, 2, { soft: 5 }), size: 0.05, color: 0x8fb0ff, far: 9, shadow: false });
  return {}; };

// ---- THE FRONT ROOM (a carer, an old man's tablets, "every two hours" / "every hour") -----------------------------------------------------------------------
// An armchair by the window, a blanket over its arm, slippers in front of it, a stick against it; a small table: spectacles on a folded paper, the tablets, a cup of tea.
SETS.front = async (G, L) => {
  await shell(G, { w: 4.2, d: 3.8, h: 2.55, boards: true, floorTint: 0x8a745c, wallTint: 0xc8bfa8 });
  const rg = rug(2.2, 1.6, 0x7a4a3c, 0x40302a); put(rg, [0.1, 0, 1.5], 0.04); G.add(rg);
  const ch = await prop('GreenChair_01'); put(ch, [0.35, 0.009, 1.0], -0.35); G.add(ch);
  const bl = group(box(0.4, 0.05, 0.3, cloth(0xb9a27a, { scale: 0.008, bump: 1.4 }), [0, 0.025, 0], [0, 0, 0], 0.024), box(0.4, 0.045, 0.3, cloth(0xa8926c, { scale: 0.008, bump: 1.4 }), [0.006, 0.072, 0.004], [0, 0.03, 0], 0.022)); put(bl, [0.36, 0.47, 1.06], -0.2); G.add(bl);
  { const m = plain(0x2a1a10, 0.45), len = 0.9, st = group(cyl(0.011, 0.009, len, m, [0, len / 2, 0], [0, 0, 0], 14), cyl(0.012, 0.012, 0.02, plain(0x111111, 0.8), [0, 0.01, 0])); const hook = sh(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 10, 24, Math.PI), m)); hook.position.set(0.045, len, 0); st.add(hook); st.position.set(0.86, 0.01, 0.92); st.rotation.set(0.0, 0.4, 0.22); G.add(st); }
  { const sl = slippers(0x6a3a34); put(sl, [0.3, 0.012, 1.74], -0.3); G.add(sl); }
  const nt = await prop('painted_wooden_nightstand'); put(nt, [-0.48, 0, 0.92], 0.15); G.add(nt); const T = 0.615;
  { const np = printed(0.24, 0.32, (g, W, H) => { g.fillStyle = '#2a2824'; g.fillRect(20, 20, W - 40, 54); g.fillStyle = '#e4dfd0'; g.font = '700 44px "Rooms Cond"'; g.textBaseline = 'middle'; g.fillText('THE EVENING POST', 34, 48); g.fillStyle = '#2a2824'; for (let c = 0; c < 3; c++) for (let y = 100; y < H - 20; y += 11) g.fillRect(20 + c * 162, y, 148 - ((y * 7 + c * 13) % 36), 5); g.fillStyle = '#8c887c'; g.fillRect(20, 110, 148, 120); }); put(np, [-0.5, T, 0.95], 0.2); G.add(np);
    const sp = await prop('round_spectacles'); sp.traverse(o => { if (o.isMesh && /glass/.test(o.material.name)) { const m = o.material = o.material.clone(); m.transparent = true; m.opacity = 0.12; m.roughness = 0.05; m.color.set(0xffffff); o.castShadow = false; } }); put(sp, [-0.5, T + 0.03, 1.02], 0.3); G.add(sp);
    const pb = pillBottle({ word: 'DIGOXIN' }); put(pb, [-0.36, T, 0.82], 0.5); G.add(pb); const bx = blister(6, 5); put(bx, [-0.6, T, 0.82], 1.3); G.add(bx); const mg = mug(0xe4ddca, 0x5a3a20); put(mg, [-0.33, T, 1.04], 2.5); G.add(mg); }
  const cab = await prop('painted_wooden_cabinet'); put(cab, [-1.3, 0, 0.3]); G.add(cab); const mc = await prop('mantel_clock_01'); put(mc, [-1.42, 1.18, 0.3], 0.1); G.add(mc); const pf = framed(await prop('standing_picture_frame_02')); put(pf, [-0.98, 1.18, 0.3], -Math.PI / 2 - 0.3); G.add(pf);
  const cu = curtain(0.55, 2.1, 2.3, { folds: 3, color: 0x7a5a4a, seed: 5, gather: 1 }); put(cu, [2.1 - 0.06, 0, 0.55], -Math.PI / 2); G.add(cu); const cu2 = curtain(0.55, 2.1, 2.3, { folds: 3, color: 0x7a5a4a, seed: 8 }); put(cu2, [2.1 - 0.06, 0, 2.45], -Math.PI / 2); G.add(cu2);
  const win = windowUnit(1.35, 1.3, { sky: daySky(0.9), lit: 4, nx: 2, ny: 2 }); put(win, [2.1 - 0.006, 1.5, 1.5], -Math.PI / 2); G.add(win);
  const sun = spot(G, L, [6.4, 2.6, 2.3], [0.2, 0.5, 1.15], 1100, { angle: 0.19, penumbra: 0.25, map: gobo(2, 2, { soft: 3 }), size: 0.05, color: 0xffd9a6, far: 12 });
  const f1 = fill(G, L, [-0.6, 1.5, 2.6], 4, 0xffe2c0, 7), f2 = amb(G, L, 0.16, 0xffe9d0, 0x4a4036);
  // in the evening: nothing but the lamp of the street and a television's light from where the lens stands
  const tv = spot(G, L, [-0.2, 0.75, 3.6], [0.3, 0.6, 1.0], 6, { angle: 0.7, penumbra: 0.9, size: 0.12, color: 0x9fb8ff, far: 7 }), nf = amb(G, L, 0.01, 0x8fa8ff, 0x1a1c24), st2 = spot(G, L, [6.4, 2.2, 1.5], [0.3, 0.3, 1.2], 160, { angle: 0.2, penumbra: 0.3, map: gobo(2, 2, { soft: 4 }), size: 0.03, color: 0xffb060, far: 12 });
  const pane = win.userData.pane;
  return { on: v => { const n = v.mood === 'night'; sun.visible = f1.visible = f2.visible = !n; tv.visible = nf.visible = st2.visible = n; pane.material.color.setScalar(n ? 0.12 : 4); } }; };

// ---- A ROOM, IN THE MORNING (the last case: a pupil; no referral given) --------------------------------------------------------------------------------------
// A teenager's room. The curtains are half open and the day comes in. The bed has not been slept in. On it a telephone is ringing: MUM, and eleven calls not answered.
// A school blazer over the chair. A home terminal on the desk, a conversation on it. Nobody.
SETS.teen = async (G, L, { engine }) => {
  await shell(G, { w: 3.5, d: 3.9, h: 2.5, boards: true, floorTint: 0xa08a6e, wallTint: 0xc3c9d6 });
  const rg = rug(1.5, 1.0, 0x5a6a8a, 0x2c3448); put(rg, [0.1, 0, 1.9], 0.08); G.add(rg);
  // the bed along the left wall, its head to the back wall
  const bed = madeBed({ w: 0.95, l: 1.95, duvet: 0x6d7fa0, seed: 3 }); put(bed, [-1.75 + 0.5, 0, 1.0]); G.add(bed); const BT = bed.userData.top;
  const hb = box(0.99, 0.5, 0.04, plain(0xd9d4c8, 0.5), [-1.25, 0.75, 0.03], [0, 0, 0], 0.01); G.add(hb);
  // v11 r3 files3, round 2: THE TELEPHONE RINGS (the watchers' finding 1: it was a small dark slab that did nothing, and its second line could not be read). Its
  // screen is pale and lit: the brightest thing on the bed, and it lights the quilt round it (telGlow: the engine has no bounce of its own). A view may say how it
  // stands (`tel`: { s: 'ring' | 'missed' | 'dark', level: 0..1 of the screen's light, at: [mm to its own right, mm along itself, degrees] }): the views tr_* are the
  // frames of its ringing (it buzzes: every frame a fraction of a millimetre somewhere else, and it walks), tm_0 the call ended (NO ANSWER, 12 MISSED CALLS), td_* the
  // screen going out. A view that says nothing has it ringing, at rest.
  const TEL_LIT = 2.3, TEL_AT = [-0.98, BT + 0.007 /* v11 owner26 screens11: (was BT - 0.002) it lies on the throw */, 1.55], TEL_RY = 0.75, telTex = { ring: canvasTex(512, 1024, ringScreen('MUM', 11, 'ring')), missed: canvasTex(512, 1024, ringScreen('MUM', 12, 'missed')) };
  const ph = phone({ lit: TEL_LIT, screen: ringScreen('MUM', 11, 'ring'), crack: true /* v11 owner26 screens11: (the crack is in the glass now, not painted on the picture afterwards) */ }); put(ph, TEL_AT, TEL_RY); ph.rotation.x = 0.03; G.add(ph);
  // v11 owner26 screens11: (under it the quilt was a blue blank: nothing said what the telephone lay on.) A knitted throw lies across the bed there: its stitches, its rucks, and the
  // v11 owner26 screens11: telephone's own weight pressed into it.
  { const gw = 0.66, gd = 0.56, geo = new THREE.PlaneGeometry(gw, gd, 110, 96); geo.rotateX(-Math.PI / 2); const p = geo.attributes.position, uv = geo.attributes.uv, TY = 0.28, c = Math.cos(TEL_RY), sn = Math.sin(TEL_RY), ct = Math.cos(TY), st = Math.sin(TY);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), wx = x * ct + z * st + 0.03, wz = -x * st + z * ct - 0.02 /* (from the telephone's middle, in the set's frame) */, lx = wx * c - wz * sn, lz = wx * sn + wz * c /* (in the telephone's own: the first throw pressed itself flat somewhere else and a ruck of it came up through the glass over INCOMING) */, press = Math.exp(-(((lx / 0.062) ** 4) + ((lz / 0.105) ** 4))), edge = Math.max(Math.abs(x) / (gw / 2), Math.abs(z) / (gd / 2));
      p.setY(i, (0.006 + 0.012 * (fbm(x * 9 + 4, z * 7 + 1) - 0.35) + 0.004 * Math.sin(x * 60 + 6 * fbm(x * 5, z * 5))) * (1 - press) * (1 - 0.8 * Math.pow(edge, 6)) + 0.0045); uv.setXY(i, x, z); }
    geo.computeVertexNormals(); const th = new THREE.Mesh(geo, cloth(0x6f7b96, { scale: 0.0105, bump: 4.5, rough: 1 })); th.position.set(TEL_AT[0] + 0.03, BT, TEL_AT[2] - 0.02); th.rotation.y = TY; th.castShadow = th.receiveShadow = true; G.add(th); }
  // v11 owner26 screens14: (the fault hunt on r3d, 58: "glint over the T of SLIDE TO CALL BACK": the one lamp that stands for the screen's light on the quilt stood over the glass
  //  and the glass mirrored it. Two of half its strength, 9 cm to either side of the telephone across the lens's line: their mirror images fall beside the glass.)
  const telGlows = [1, -1].map(q => fill(G, L, [TEL_AT[0] + q * 0.09 * 0.76, BT + 0.045, TEL_AT[2] - q * 0.09 * 0.65], 0.055, 0xdfe8ff, 0.9));
  const telSet = (tel = {}) => { const st = tel.s || 'ring', lv = st === 'dark' ? 0.0015 : (tel.level ?? 1), at = tel.at || [0, 0, 0], c = Math.cos(TEL_RY), sn = Math.sin(TEL_RY), gl = ph.userData.glass;
    gl.material.map = telTex[st === 'ring' ? 'ring' : 'missed']; gl.material.color.setScalar(TEL_LIT * lv); gl.material.needsUpdate = true;
    ph.position.set(TEL_AT[0] + 0.001 * (at[0] * c + at[1] * sn), TEL_AT[1], TEL_AT[2] + 0.001 * (-at[0] * sn + at[1] * c)); ph.rotation.y = TEL_RY + at[2] * Math.PI / 180; ph.updateMatrixWorld(true);
    for (const tg of telGlows) tg.intensity = st === 'dark' ? 0 : tg.userData.cd * lv;
    // v11 owner26 screens14: (the blade: only in the telephone's own views; tel.blade = { n, cd } overrides the chosen one)
    { const b = tel.blade === undefined ? (tel.s ? BLADE : null) : tel.blade, on = !!b && !!tel.s; if (on) { const tx = TEL_AT[0] + BL_N[0] * b.n, tz = TEL_AT[2] + BL_N[1] * b.n; blade.target.position.set(tx, BT, tz); blade.target.updateMatrixWorld(true); }
      blade.intensity = blade.userData.cd = on ? b.cd : 0; blade.visible = on; } };
  // v11 owner26 screens14: A BLADE OF THE WINDOW'S LIGHT ACROSS THE THROW, IN THE TELEPHONE'S THIRTY FRAMES (the director: "one more try with the light test as a batch of
  // v11 owner26 screens14: stills in ONE farm call (three blade positions), choose from the sheet"). Round 13's blade stood in the sun's own place and never arrived: the line
  // v11 owner26 screens14: from there to the telephone goes through the left curtain. This one starts just inside the gap between the curtains, where the sun's light
  // v11 owner26 screens14: is already in the room, and is a slit: on the bed it is a streak 5 cm wide along the light's own way. n: metres it lies to the lens's side of the telephone.
  const BL_FROM = [0.2, 1.35, 0.2], BL_N = [0.75, 0.66], BLADE = { n: -0.075, cd: 110 };      // (chosen from the sheet of six: behind the telephone, the weaker: the screen stays the brightest thing on the bed and the telephone throws a shadow)
  const blade = spot(G, L, BL_FROM, [TEL_AT[0], BT, TEL_AT[2]], 0, { angle: 0.09, penumbra: 0.25, map: doorGobo(0.3, 9), size: 0.012, color: 0xffe0b0, far: 6, near: 0.3, mapSize: 2048 }); blade.visible = false;
  telSet();
  const br = bear(0.2, 0x8a6a48); br.rotation.set(-0.1, 0.55, 0.05); br.position.set(-1.38, BT + 0.094, 0.3); G.add(br);
  const pil = await prop('throw_pillows_01', { parts: ['throw_pillows_01_pillow01'], base: true }); put(pil, [-1.05, BT + 0.02, 0.5], 0.4, 0.8); pil.rotation.x = -0.9; G.add(pil);
  // the window in the back wall, to the right of the bed; curtains half open, a net behind them
  const wx = 0.35, win = windowUnit(1.25, 1.25, { sky: daySky(0.6), lit: 7, nx: 2, ny: 2 }); put(win, [wx, 1.5, 0.006]); G.add(win);
  const c1 = curtain(0.5, 1.75, 2.28, { folds: 3.5, color: 0x8a94b0, seed: 2 }); put(c1, [wx - 0.62, 0, 0.09]); G.add(c1); const c2 = curtain(0.34, 1.75, 2.28, { folds: 3, color: 0x8a94b0, seed: 6 }); put(c2, [wx + 0.72, 0, 0.09]); G.add(c2);
  // the desk under the window's right half and along the right wall: the terminal, an open book, pens, a lamp; the chair, the blazer over its back; the bag on the floor
  const wood = await pbr('wood_table_worn', { tint: 0xc9b89a, scale: 0.9 }); const dk = group(box(1.15, 0.035, 0.58, wood, [0, 0.74, 0]), box(0.03, 0.72, 0.54, wood, [-0.55, 0.36, 0]), box(0.03, 0.72, 0.54, wood, [0.55, 0.36, 0]), box(1.08, 0.28, 0.02, wood, [0, 0.58, -0.26])); put(dk, [1.75 - 0.31, 0, 1.25], -Math.PI / 2); G.add(dk); const DY = 0.758;
  const term = await homeTerminal((g, W, H) => { g.fillStyle = '#dfe9ff'; g.font = '28px "Rooms Mono"'; g.textBaseline = 'top'; const ln = ['HALDEN  SESSION 23:48', '', '> are you there', '  I AM HERE. HOW CAN I HELP?', '> i cant do this any more', '  I AM SORRY YOU FEEL THAT WAY.', '  IS THERE ANYTHING ELSE', '  I CAN HELP YOU WITH?', '> _']; ln.forEach((l, i) => { g.globalAlpha = l.startsWith('>') ? 1 : 0.75; g.fillText(l, 26, 30 + i * 46); }); }, 2.0); put(term, [1.75 - 0.36, DY, 1.2], -Math.PI / 2, 0.85); G.add(term);
  const nb = await prop('binder_notebook'); { const b = boxOf(nb); nb.position.set(1.75 - 0.3 - b.centre.x, DY - b.min.y, 0.82 - b.centre.z); nb.rotation.y = 0.0; G.add(nb); }
  const dl = await prop('desk_lamp_arm_01'); put(dl, [1.75 - 0.2, DY, 1.74], -0.9, 0.6); G.add(dl);
  const CR = -0.3, ch = await prop('SchoolChair_01'); put(ch, [0.72, 0, 1.42], CR, 0.92); G.add(ch); const bz = blazer(0.4, 0.935, { color: 0x1a2233 }); put(bz, [0.72, 0, 1.42], CR); bz.position.add(new THREE.Vector3(-0.255 * Math.sin(CR), 0, -0.255 * Math.cos(CR))); G.add(bz); G.userData.blazer = bz;
  const bag = schoolBag(0x3a2a48); put(bag, [1.1, 0, 2.15], -0.7); bag.rotation.x = -0.1; G.add(bag);
  // things of a life: postcards and a poster on the wall, a shelf with books, a radio, an instrument in the corner, a controller on the rug, lights on a wire
  const pc = await prop('postcard_set_01'); { const b = boxOf(pc); pc.position.set(-1.75 + 0.012 - b.min.z * 0 , 1.55, 1.55); pc.rotation.y = Math.PI / 2; G.add(pc); }
  { const poster = canvasTex(256, 360, (g, W, H) => { g.fillStyle = '#1b2233'; g.fillRect(0, 0, W, H); const gr = g.createRadialGradient(128, 150, 10, 128, 150, 120); gr.addColorStop(0, '#f2b84a'); gr.addColorStop(0.5, '#c0463a'); gr.addColorStop(1, '#1b2233'); g.fillStyle = gr; g.beginPath(); g.arc(128, 150, 110, 0, 7); g.fill(); g.fillStyle = '#e9e4d6'; g.font = '700 44px "Rooms Cond"'; g.textAlign = 'center'; g.fillText('NIGHT', 128, 300); g.fillText('RADIO', 128, 340); g.strokeStyle = '#e9e4d6'; g.lineWidth = 3; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(128, 150, 20 + i * 14, 3.5, 5.9); g.stroke(); } });
    add(G, plane(0.5, 0.7, plain(0xffffff, 0.8, 0, { map: poster }), { pos: [-0.62, 1.62, 0.004], uv01: true })); }
  const shf = box(0.9, 0.025, 0.2, wood, [1.75 - 0.1, 1.5, 2.6], [0, Math.PI / 2, 0]); G.add(shf); const bk = await prop('book_encyclopedia_set_01'); put(bk, [1.75 - 0.11, 1.5125, 2.52], -Math.PI / 2, 0.8); G.add(bk);
  const bb = await prop('boombox'); put(bb, [1.75 - 0.14, 1.5125, 2.98], -Math.PI / 2, 0.55); G.add(bb);
  const uk = await prop('Ukulele_01'); uk.rotation.set(-0.16, -0.6, 0); uk.position.set(1.52, 0.01, 0.2); G.add(uk); const gp = await prop('gamepad', {}); put(gp, [0.2, 0.012, 2.1], 0.9, 0.5); G.add(gp);
  { const wire = [[-1.74, 2.2, 0.1], [-1.72, 2.05, 0.7], [-1.73, 2.16, 1.3], [-1.72, 2.02, 1.9], [-1.73, 2.14, 2.5]]; add(G, tube(wire, 0.0015, plain(0x23262b, 0.6), 60, 5)); const cv = new THREE.CatmullRomCurve3(wire.map(p => new THREE.Vector3(...p))); for (let i = 0; i < 16; i++) { const p = cv.getPoint((i + 0.5) / 16); const b = new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 8), glow(null, 0.9, 0xffc98a)); b.position.set(p.x + 0.012, p.y - 0.012, p.z); G.add(b); } }
  for (const dx of [0, 0.12]) add(G, box(0.09, 0.07, 0.26, plain(0x15171a, 0.5), [-0.55 + dx, 0.035, 2.75 + dx * 0.3], [0, 0.5 + dx * 2, 0], 0.03));
  // the day: one sun through the panes, low, across the bed; the sky's own light; what the floor and the bed give back; and the air
  const sun = spot(G, L, [wx + 1.5, 2.9, -3.6], [-0.95, 0.5, 0.95], 2600, { angle: 0.17, penumbra: 0.2, map: gobo(2, 2, { soft: 3, bar: 0.09 }), size: 0.04, color: 0xffe0b0, far: 12 });
  const sky = spot(G, L, [wx, 1.9, -0.8], [0.0, 0.7, 2.2], 30, { angle: 0.9, penumbra: 0.9, size: 0.3, color: 0xcfe0ff, far: 9, shadow: false });
  fill(G, L, [-0.3, 1.0, 2.0], 4, 0xffe6c8, 6); fill(G, L, [0.9, 1.9, 2.6], 5, 0xdfe6ff, 6); amb(G, L, 0.2, 0xe6ecff, 0x504438);
  const fog = new VolumetricFog(engine, { density: 0.02, anisotropy: 0.6, heightFalloff: 0, baseHeight: 0, ambient: [0.002, 0.0022, 0.0026], noiseScale: 0.9, noiseStrength: 0.35, wind: [0.01, 0.004, 0.012], steps: 16, maxDistance: 9, resolutionScale: 1 }); fog.addLight(sun, { scale: 1.1 });
  return { fog, on: v => telSet(v.tel || { s: null } /* v11 owner26 screens14: (a view without a telephone state: the screen as it rings, no blade) */) }; };

// ---- THE HALL (a tenant; an alarm that was "safe to ignore") ------------------------------------------------------------------------------------------------
// A narrow hall and a front door with a pane of glass in it. The day outside. Post on the mat: nobody has picked it up. A coat on its hook, a stick, shoes.
SETS.hall = async (G, L) => {
  await shell(G, { w: 1.9, d: 4.4, h: 2.5, boards: true, floorTint: 0x8a7458, wallTint: 0xc9c2b0 });
  const dr = door(0.86, 2.04, { color: 0x3f5a52 }); put(dr, [0, 0, 0.03]); G.add(dr);
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.62), glow(canvasTex(128, 128, daySky(0.4)), 5)); pane.position.set(0, 1.5, 0.056); G.add(pane); add(G, box(0.56, 0.03, 0.02, plain(0x3f5a52, 0.45), [0, 1.5, 0.062]), box(0.03, 0.62, 0.02, plain(0x3f5a52, 0.45), [0, 1.5, 0.062]), box(0.26, 0.04, 0.012, plain(0xa8946a, 0.3, 0.9), [0, 0.98, 0.058], [0, 0, 0], 0.004));
  const mat = rug(0.8, 0.5, 0x5a4a38, 0x322820); put(mat, [0, 0, 0.42]); G.add(mat); const ps = post(11, 4, 0.2); put(ps, [0.02, 0.009, 0.42]); G.add(ps);
  const ct = coatOnHook(1.66, { color: 0x4a4a52 }); put(ct, [-0.95 + 0.012, 0, 1.25], Math.PI / 2); G.add(ct); const ct2 = coatOnHook(1.66, { color: 0x7a6248 }); put(ct2, [-0.95 + 0.012, 0, 1.8], Math.PI / 2); G.add(ct2);
  { const m = plain(0x2a1a10, 0.45), len = 0.9, st = group(cyl(0.011, 0.009, len, m, [0, len / 2, 0], [0, 0, 0], 14)); const hook = sh(new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 10, 24, Math.PI), m)); hook.position.set(0.045, len, 0); st.add(hook); st.position.set(-0.86, 0.01, 0.9); st.rotation.set(0.0, 1.2, -0.1); G.add(st); }
  for (const dx of [0, 0.13]) add(G, box(0.1, 0.07, 0.27, plain(0x1c1611, 0.5), [-0.72 + dx, 0.045, 2.35 + dx * 0.12], [0, 0.05 + dx, 0], 0.03));
  const nt = await prop('painted_wooden_nightstand'); put(nt, [0.68, 0, 1.6], -Math.PI / 2); G.add(nt); const pf = framed(await prop('standing_picture_frame_02')); put(pf, [0.7, 0.615, 1.5], -Math.PI / 2 - 0.3); G.add(pf); add(G, lathe([[0, 0], [0.05, 0], [0.085, 0.03], [0.09, 0.034], [0.082, 0.034], [0.048, 0.008], [0, 0.008]], gloss(0x7a8a9a, 0.3, { side: THREE.DoubleSide })).translateX(0.66).translateY(0.615).translateZ(1.75));
  const pc = picture(0.42, 0.32, 2); put(pc, [0.95 - 0.004, 1.5, 2.4], -Math.PI / 2); G.add(pc); const sw = switchPlate(); put(sw, [0.95 - 0.002, 1.25, 0.5], -Math.PI / 2); G.add(sw);
  const day = spot(G, L, [0.25, 2.2, -3.2], [0.0, 0.0, 1.3], 620, { angle: 0.2, penumbra: 0.3, map: gobo(2, 2, { soft: 6, bar: 0.1 }), size: 0.05, color: 0xfff0d8, far: 11 });
  const f1 = fill(G, L, [0, 1.7, 2.6], 9, 0xe6ecff, 7), f2 = amb(G, L, 0.3, 0xe6ecff, 0x50483e), f3 = fill(G, L, [0.1, 0.5, 1.1], 1.6, 0xfff0d8, 3);
  const nl = spot(G, L, [0.2, 2.3, -2.6], [0.0, 0.0, 1.0], 60, { angle: 0.2, penumbra: 0.3, map: gobo(2, 2, { soft: 6, bar: 0.1 }), size: 0.03, color: 0xffb060, far: 11 }), nf = amb(G, L, 0.012, 0x8fa8ff, 0x1a1c24);
  return { on: v => { const n = v.mood === 'night'; day.visible = f1.visible = f2.visible = f3.visible = !n; nl.visible = nf.visible = n; pane.material.color.setScalar(n ? 0.35 : 5); if (n) pane.material.color.setRGB(0.5, 0.3, 0.14); } }; };

// ---- A SMALL CHILD'S ROOM, AT NIGHT (a parent; a fever; "double it if missed") --------------------------------------------------------------------------------
// A low bed, its cover turned back; a night light on the chest beside it; drawings on the wall; a row of marks on the door frame with dates; a toy on the floor.
SETS.nursery = async (G, L) => {
  await shell(G, { w: 3.1, d: 3.3, h: 2.45, boards: true, floorTint: 0xa89070, wallTint: 0xd9d2b8 });
  const rg = rug(1.3, 0.9, 0xb8863a, 0x6a4a28); put(rg, [0.3, 0, 1.7], 0.1); G.add(rg);
  const bed = madeBed({ w: 0.78, l: 1.5, h: 0.36, duvet: 0xc97a52, seed: 7 }); put(bed, [-1.55 + 0.41, 0, 0.78]); G.add(bed); const BT = bed.userData.top + 0.03; add(G, box(0.82, 0.42, 0.035, plain(0xe6dfc8, 0.5), [-1.14, 0.55, 0.025], [0, 0, 0], 0.012));
  const nt = await prop('painted_wooden_nightstand'); put(nt, [-0.42, 0, 0.3]); G.add(nt); const NY = 0.615;
  const lampM = glow(null, 1.6, 0xffc070), nl = group(new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 16), lampM), cyl(0.04, 0.05, 0.025, plain(0xe9e2cc, 0.5), [0, -0.055, 0])); put(nl, [-0.45, NY + 0.07, 0.3]); G.add(nl);
  const bt = bottle({ turn: 0.5, lines: ['FEVER SYRUP', 'FOR CHILDREN', '100 mg in 5 ml', 'FROM 3 MONTHS'] }); put(bt, [-0.3, NY, 0.36]); G.add(bt); const sp = spoon(); put(sp, [-0.36, NY, 0.46], 1.2); G.add(sp); const cp = sippy(0x7ab0d0, 0xf0e070); put(cp, [-0.53, NY, 0.42]); G.add(cp);
  for (const [i, x, y, r] of [[1, -0.55, 1.45, 0.04], [2, -0.28, 1.5, -0.05], [3, 0.0, 1.42, 0.03], [6, 0.26, 1.52, -0.02]]) { const d = drawing(i, 0.19); put(d, [x, y, 0.006]); d.rotation.z = r; G.add(d); }
  // the marks on the frame of the door: how tall, and when
  const dr = door(0.8, 2.0, { color: 0xe9e2d0, ajar: 0.5 }); put(dr, [1.55 - 0.03, 0, 2.3], -Math.PI / 2); G.add(dr);
  { const t = canvasTex(256, 512, (g, W, H) => { g.clearRect(0, 0, W, H); g.strokeStyle = 'rgba(60,56,50,0.9)'; g.fillStyle = 'rgba(60,56,50,0.95)'; g.lineWidth = 5; g.lineCap = 'round'; g.font = '500 30px "Rooms Mono"'; [[470, 'AGE 1'], [380, 'AGE 2'], [300, '2 1/2'], [232, 'AGE 3'], [150, '3 1/2'], [84, 'AGE 4']].forEach(([y, m], i) => { g.beginPath(); g.moveTo(14, y + (i % 2) * 3); g.lineTo(96 + (i * 7) % 15, y - (i % 3) * 2); g.stroke(); g.fillText(m, 116, y + 10); }); });
    const mk = plane(0.3, 0.6, new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.9 }), { pos: [-0.86, 0.78, 0.004], uv01: true }); mk.castShadow = false; G.add(mk); }
  const ch = await prop('painted_wooden_chair_02'); put(ch, [0.9, 0, 0.5], -0.4, 0.5); G.add(ch); add(G, box(0.22, 0.03, 0.2, cloth(0xd9c8a8, { scale: 0.005, bump: 1 }), [0.9, 0.245, 0.5], [0, -0.4, 0], 0.012), box(0.2, 0.025, 0.17, cloth(0x7a9ab8, { scale: 0.005, bump: 1 }), [0.905, 0.272, 0.5], [0, -0.3, 0], 0.01));
  const dk = await prop('rubber_duck_toy'); put(dk, [0.35, 0.012, 1.75], 2.2, 0.36); G.add(dk); const br = bear(0.22, 0x9a7048); br.rotation.set(-0.35, 0.5, 0.12); br.position.set(-1.25, bed.userData.top + 0.085, 0.36); G.add(br);
  for (let i = 0; i < 3; i++) add(G, box(0.19, 0.012 + 0.004 * i, 0.24, plain([0xb23a2e, 0x2f6fb0, 0x3c9a4a][i], 0.6), [0.05 + i * 0.03, 0.02 + i * 0.016, 1.3 + i * 0.04], [0, 0.3 + i * 0.5, 0], 0.004));
  const win = windowUnit(0.9, 1.0, { sky: nightSky(5), lit: 0.09 }); put(win, [0.45, 1.5, 0]); G.add(win); const cu = curtain(0.5, 1.5, 2.2, { folds: 3.5, color: 0xb8863a, seed: 4 }); put(cu, [-0.12, 0, 0.08]); G.add(cu); const cu2 = curtain(0.5, 1.5, 2.2, { folds: 3.5, color: 0xb8863a, seed: 9 }); put(cu2, [1.02, 0, 0.08]); G.add(cu2);
  spot(G, L, [-0.45, NY + 0.09, 0.3], [-0.9, 0.4, 0.9], 0.55, { angle: 1.45, penumbra: 0.6, size: 0.03, near: 0.03, far: 5, color: 0xffb060, bias: -0.0003 }); fill(G, L, [-0.45, NY + 0.2, 0.42], 0.22, 0xffb060, 4);
  spot(G, L, [0.9, 2.8, -2.4], [0.4, 0.3, 1.7], 22, { angle: 0.36, penumbra: 0.3, map: gobo(2, 2, { soft: 5 }), size: 0.05, color: 0x8fb0ff, far: 9 });
  spot(G, L, [5.6, 1.7, 2.9], [0.2, 0.2, 2.0], 26, { angle: 0.2, penumbra: 0.3, map: doorGobo(0.3, 6), size: 0.06, color: 0xffc98a, far: 11 }); amb(G, L, 0.012, 0x8fa8ff, 0x1a1c24);
  return {}; };

/** v11 r3 files3, round 2: the lens on the telephone (the teen set): from over the foot of it, 38 degrees up, 47 cm away: the telephone over a quarter of the picture's
 *  width and two thirds of its height, low in it (the caption stands under the picture, and the film's lens goes in on both). */
const TEL_CAM = { pos: [-0.812, 0.685, 1.752], look: [-0.989, 0.52, 1.540], focal: 50, fstop: 11, focusOn: [-0.985, 0.528, 1.545] }, TEL_EV = -0.4;      // v11 owner26 screens11: (was pos [-0.728, 0.8095, 1.8207], f/16: the telephone was an eighth of the glass's width: read at speed, MUM was small in the middle of a dark field. The lens has come in to two thirds of the way and lower: the telephone is the picture, its glass takes the window, the quilt falls out of focus behind it)
/** The views: one second of page time each, in this order (CASEROOMS_T0 + k). cam is in the set's own frame. ev: exposure over the film's. */
const TEL_TEST = (() => { try { return /telTest/.test(decodeURIComponent(location.search)); } catch (e) { return false; } })();      // v11 owner26 screens14: ?k={"telTest":1}: six more views after the last (the blade test)
export const VIEWS = [
  { id: 'props', set: 'props', cam: { pos: [0, 2.6, 6.4], look: [0, 0.5, 2.0], focal: 20, fstop: 16 }, ev: 0 },
  // kitchen A, 03:07
  { id: 'ka_wide', set: 'kitchenA', cam: { pos: [1.5, 1.22, 3.4], look: [-0.35, 0.9, 0.9], focal: 24, fstop: 4, focusOn: [0.1, 0.8, 1.6] }, ev: 3.0 },
  { id: 'ka_counter', set: 'kitchenA', cam: { pos: [0.02, 1.13, 1.08], look: [0.32, 0.955, 0.33], focal: 50, fstop: 4, focusOn: [0.3, 0.96, 0.38] }, ev: 3.0 },
  { id: 'ka_bear', set: 'kitchenA', cam: { pos: [0.95, 0.82, 3.0], look: [-0.02, 0.55, 2.0], focal: 60, fstop: 2.8, focusOn: [0.0, 0.55, 2.02] }, ev: 3.0 },
  { id: 'ka_fridge', set: 'kitchenA', cam: { pos: [0.1, 1.3, 2.45], look: [-1.2, 1.25, 1.3], focal: 50, fstop: 4 }, ev: 3.6 },
  { id: 'ka_sink', set: 'kitchenA', cam: { pos: [-0.35, 1.4, 1.5], look: [-1.25, 1.25, 0.2], focal: 40, fstop: 4 }, ev: 3.4 },
  { id: 'ka_phone', set: 'kitchenA', cam: { pos: [0.3, 1.06, 0.72], look: [0.52, 0.98, 0.22], focal: 70, fstop: 4, focusOn: [0.55, 0.98, 0.2] }, ev: 2.6 },
  { id: 'ka_table', set: 'kitchenA', cam: { pos: [0.2, 1.2, 3.2], look: [-0.85, 0.74, 2.3], focal: 45, fstop: 4 }, ev: 3.6 },
  // the school cupboard
  { id: 'cb_wide', set: 'cupboard', cam: { pos: [0.7, 1.15, 2.58], look: [-0.25, 0.55, 0.9], focal: 22, fstop: 5.6, focusOn: [-0.3, 0.6, 1.1] }, ev: 1.6 },
  { id: 'cb_bottles', set: 'cupboard', cam: { pos: [0.1, 1.12, 1.25], look: [-0.3, 1.02, 0.42], focal: 55, fstop: 4 }, ev: 2.2 },
  { id: 'cb_bag', set: 'cupboard', cam: { pos: [0.5, 0.55, 2.52], look: [-0.3, 0.25, 1.5], focal: 45, fstop: 2.8, focusOn: [-0.35, 0.25, 1.62] }, ev: 1.2 },
  // the ward
  { id: 'bs_wide', set: 'bedside', cam: { pos: [-0.9, 1.35, 3.5], look: [0.1, 0.8, 0.8], focal: 28, fstop: 5.6, focusOn: [0.3, 0.7, 1.0] }, ev: 0.2 },
  { id: 'bs_locker', set: 'bedside', cam: { pos: [-0.2, 1.2, 1.45], look: [-0.42, 0.9, 0.5], focal: 55, fstop: 4, focusOn: [-0.4, 0.9, 0.52] }, ev: 0.2 },
  { id: 'bs_pillow', set: 'bedside', cam: { pos: [1.2, 1.25, 1.7], look: [0.35, 0.65, 0.5], focal: 50, fstop: 4 }, ev: 0.2 },
  { id: 'bs_chair', set: 'bedside', cam: { pos: [0.1, 0.95, 2.9], look: [-0.8, 0.5, 1.45], focal: 50, fstop: 4 }, ev: 0.2 },
  { id: 'bs_drip', set: 'bedside', cam: { pos: [-0.7, 1.15, 2.7], look: [0.85, 1.4, 0.45], focal: 40, fstop: 4 }, ev: 0.2 },
  { id: 'bs_band', set: 'bedside', cam: { pos: [-0.05, 1.08, 0.95], look: [-0.31, 0.9, 0.46], focal: 70, fstop: 4, focusOn: [-0.3, 0.9, 0.47] }, ev: 0.2 },
  { id: 'bs_night', set: 'bedside', mood: 'night', cam: { pos: [-1.3, 1.3, 3.2], look: [0.0, 0.8, 0.7], focal: 32, fstop: 4, focusOn: [-0.4, 0.9, 0.5] }, ev: 2.6 },
  { id: 'bs_night2', set: 'bedside', mood: 'night', cam: { pos: [0.3, 1.25, 1.6], look: [-0.4, 0.9, 0.5], focal: 45, fstop: 2.8, focusOn: [-0.4, 0.9, 0.52] }, ev: 1.2 },
  // kitchen B: the light left on
  { id: 'kb_door', set: 'kitchenB', cam: { pos: [1.7, 0.2, 3.72], look: [-1.5, 0.36, 2.52], focal: 80, fstop: 2.8, focusOn: [-1.5, 0.12, 2.62] }, ev: 1.6 },
  { id: 'kb_table', set: 'kitchenB', cam: { pos: [1.3, 1.25, 3.2], look: [0.25, 0.78, 2.05], focal: 50, fstop: 4, focusOn: [0.25, 0.78, 2.05] }, ev: 0.8 },
  { id: 'kb_wide', set: 'kitchenB', cam: { pos: [1.55, 1.3, 3.7], look: [-0.3, 0.98, 1.3], focal: 24, fstop: 5.6, focusOn: [0.25, 0.78, 2.05] }, ev: 1.4 },
  { id: 'kb_coat', set: 'kitchenB', cam: { pos: [-0.2, 0.95, 2.6], look: [-1.9, 0.85, 1.75], focal: 50, fstop: 4 }, ev: 2.0 },
  { id: 'kb_fridge', set: 'kitchenB', cam: { pos: [0.9, 1.3, 1.9], look: [1.62, 1.25, 0.7], focal: 50, fstop: 4 }, ev: 1.8 },
  { id: 'kb_chair', set: 'kitchenB', cam: { pos: [-1.5, 0.75, 3.3], look: [-0.45, 0.4, 2.05], focal: 50, fstop: 2.8, focusOn: [-0.5, 0.35, 2.05] }, ev: 1.2 },
  { id: 'kb_phone', set: 'kitchenB', cam: { pos: [-0.35, 1.02, 2.75], look: [0.05, 0.75, 2.14], focal: 60, fstop: 2.8, focusOn: [0.02, 0.75, 2.16] }, ev: 0.8 },
  { id: 'kb_stove', set: 'kitchenB', cam: { pos: [0.0, 1.25, 1.55], look: [0.72, 0.95, 0.35], focal: 45, fstop: 4 }, ev: 1.8 },
  // the front room
  { id: 'fr_chair', set: 'front', cam: { pos: [-0.35, 1.05, 3.4], look: [0.2, 0.62, 1.0], focal: 40, fstop: 4, focusOn: [0.35, 0.6, 1.05] }, ev: 0.3 },
  { id: 'fr_table', set: 'front', cam: { pos: [-0.1, 0.98, 1.75], look: [-0.47, 0.66, 0.92], focal: 55, fstop: 4 }, ev: 0 },
  { id: 'fr_clock', set: 'front', cam: { pos: [-0.75, 1.42, 1.5], look: [-1.25, 1.27, 0.3], focal: 55, fstop: 4 }, ev: 0.6 },
  { id: 'fr_slippers', set: 'front', cam: { pos: [-0.5, 0.4, 2.75], look: [0.3, 0.12, 1.75], focal: 55, fstop: 2.8, focusOn: [0.28, 0.06, 1.74] }, ev: 0.3 },
  { id: 'fr_night', set: 'front', mood: 'night', cam: { pos: [-0.6, 1.0, 3.3], look: [0.2, 0.65, 1.0], focal: 35, fstop: 2.8, focusOn: [0.35, 0.6, 1.05] }, ev: 2.6 },
  { id: 'fr_night2', set: 'front', mood: 'night', cam: { pos: [0.2, 0.95, 1.8], look: [-0.47, 0.66, 0.92], focal: 50, fstop: 2.8 }, ev: 2.8 },
  // the hall
  { id: 'hl_wide', set: 'hall', cam: { pos: [0.25, 1.15, 4.2], look: [0.0, 0.75, 0.3], focal: 28, fstop: 5.6, focusOn: [0, 0.1, 0.5] }, ev: 0.6 },
  { id: 'hl_post', set: 'hall', cam: { pos: [-0.35, 0.34, 1.55], look: [0.05, 0.06, 0.42], focal: 45, fstop: 2.8, focusOn: [0.02, 0.02, 0.45] }, ev: 0.8 },
  { id: 'hl_coat', set: 'hall', cam: { pos: [0.6, 1.25, 2.9], look: [-0.95, 1.1, 1.4], focal: 45, fstop: 4 }, ev: 0.9 },
  { id: 'hl_night', set: 'hall', mood: 'night', cam: { pos: [-0.3, 0.6, 3.6], look: [0.0, 0.5, 0.3], focal: 35, fstop: 2.8, focusOn: [0, 0.05, 0.45] }, ev: 2.8 },
  // a small child's room
  { id: 'ns_wide', set: 'nursery', cam: { pos: [0.95, 1.15, 3.15], look: [-0.5, 0.65, 0.6], focal: 26, fstop: 4, focusOn: [-0.9, 0.5, 0.8] }, ev: 3.0 },
  { id: 'ns_bed', set: 'nursery', cam: { pos: [-0.2, 0.92, 1.75], look: [-0.95, 0.52, 0.45], focal: 45, fstop: 2.8, focusOn: [-1.2, 0.5, 0.45] }, ev: 2.8 },
  { id: 'ns_light', set: 'nursery', cam: { pos: [0.1, 0.9, 1.15], look: [-0.42, 0.68, 0.34], focal: 60, fstop: 2.8, focusOn: [-0.32, 0.68, 0.38] }, ev: 2.2 },
  { id: 'ns_marks', set: 'nursery', cam: { pos: [-0.3, 0.85, 1.25], look: [-0.8, 0.8, 0.0], focal: 50, fstop: 4 }, ev: 2.4 },
  { id: 'ns_chair', set: 'nursery', cam: { pos: [0.3, 0.75, 1.55], look: [0.9, 0.3, 0.5], focal: 50, fstop: 2.8, focusOn: [0.9, 0.28, 0.5] }, ev: 3.2 },
  { id: 'ns_duck', set: 'nursery', cam: { pos: [1.05, 0.3, 2.75], look: [0.3, 0.1, 1.7], focal: 55, fstop: 2.8, focusOn: [0.35, 0.06, 1.75] }, ev: 3.0 },
  // a room, in the morning
  { id: 'tn_wide', set: 'teen', cam: { pos: [0.55, 1.32, 3.78], look: [-0.1, 0.92, 1.0], focal: 22, fstop: 5.6, focusOn: [-1.0, 0.6, 1.5] }, ev: -0.3 },
  { id: 'tn_phone', set: 'teen', cam: { pos: [-0.42, 0.9, 2.3], look: [-1.0, 0.52, 1.56], focal: 50, fstop: 2.8, focusOn: [-0.98, 0.58, 1.55] }, ev: -0.4 },
  { id: 'tn_desk', set: 'teen', cam: { pos: [-0.4, 1.3, 2.35], look: [1.3, 0.85, 1.25], focal: 35, fstop: 4, focusOn: [0.85, 0.9, 1.3] }, ev: 0.6 },
  { id: 'tn_blazer', set: 'teen', cam: { pos: [0.1, 0.95, 2.75], look: [0.74, 0.72, 1.3], focal: 50, fstop: 4 }, ev: 0.2 },
  { id: 'tn_wall', set: 'teen', cam: { pos: [-0.1, 1.5, 2.6], look: [-1.75, 1.55, 1.5], focal: 45, fstop: 4 }, ev: 0.4 },
  { id: 'tn_bag', set: 'teen', cam: { pos: [0.2, 0.55, 3.3], look: [1.05, 0.25, 2.15], focal: 50, fstop: 2.8, focusOn: [1.1, 0.25, 2.15] }, ev: 0.6 },
  { id: 'tn_pillow', set: 'teen', cam: { pos: [-0.5, 1.05, 1.45], look: [-1.3, 0.62, 0.42], focal: 50, fstop: 2.8, focusOn: [-1.35, 0.62, 0.42] }, ev: -0.2 },
  // v11 r3 files3, round 2: the telephone of the last case, ringing (the teen set's `tel`): one lens for all of them. tr_r0, tr_r1: at rest, before the first buzz and
  // between the two; tr_a00 .. tr_a11, tr_b00 .. tr_b11: the twelve frames of each buzz (it walks 4 mm and turns 3 degrees in all; every frame it is up to a millimetre
  // and a half somewhere else, less on a buzz's last two frames: numbers drawn once, written out); tm_0: the call has ended; td_1, td_2, td_3: its screen goes out.
  { id: 'tr_r0', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [0, 0, 0] } },
  { id: 'tr_r1', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [1.6, -1, 1.4] } },
  { id: 'tr_a00', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [-0.20, -0.62, -0.42] } },
  { id: 'tr_a01', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [1.43, -0.01, 0.54] } },
  { id: 'tr_a02', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [0.55, -0.48, 0.72] } },
  { id: 'tr_a03', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [0.75, 0.23, 0.73] } },
  { id: 'tr_a04', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [1.62, -0.54, 0.03] } },
  { id: 'tr_a05', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [-0.18, -0.05, 0.17] } },
  { id: 'tr_a06', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [1.37, -0.34, 0.11] } },
  { id: 'tr_a07', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [1.86, -1.60, 1.52] } },
  { id: 'tr_a08', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [2.15, -1.32, 1.41] } },
  { id: 'tr_a09', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [1.98, -1.58, 1.44] } },
  { id: 'tr_a10', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [0.94, -0.50, 1.43] } },
  { id: 'tr_a11', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [1.80, -1.13, 1.36] } },
  { id: 'tr_b00', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [2.10, -0.88, 1.04] } },
  { id: 'tr_b01', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [3.02, -0.51, 1.38] } },
  { id: 'tr_b02', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [1.11, -0.96, 1.70] } },
  { id: 'tr_b03', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [2.72, -1.41, 1.83] } },
  { id: 'tr_b04', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [1.09, -2.23, 2.08] } },
  { id: 'tr_b05', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [3.24, -1.75, 2.69] } },
  { id: 'tr_b06', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [2.88, -0.94, 2.70] } },
  { id: 'tr_b07', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [2.43, -2.52, 1.91] } },
  { id: 'tr_b08', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [1.81, -1.18, 3.35] } },
  { id: 'tr_b09', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [3.97, -2.78, 3.16] } },
  { id: 'tr_b10', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [2.91, -1.71, 3.17] } },
  { id: 'tr_b11', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [3.70, -2.17, 3.18] } },
  { id: 'tm_0', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'missed', at: [3.6, -2.2, 3.2] } },
  { id: 'td_1', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'missed', level: 0.6, at: [3.6, -2.2, 3.2] } },
  { id: 'td_2', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'missed', level: 0.28, at: [3.6, -2.2, 3.2] } },
  { id: 'td_3', set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'dark', at: [3.6, -2.2, 3.2] } },
  // v11 owner26 screens14: THE BLADE TEST (K.telTest only): tr_r0 with the blade at three places, each at two strengths
  ...(TEL_TEST ? [-0.075, 0, 0.075].flatMap((n, i) => [300, 110].map((cd, j) => ({ id: 'tx_' + i + (j ? 'l' : 'h'), set: 'teen', cam: TEL_CAM, ev: TEL_EV, tel: { s: 'ring', at: [0, 0, 0], blade: { n, cd } } }))) : []),
];
/** Sets that are built: all that a view names. */
const usedSets = () => [...new Set(VIEWS.map(v => v.set))];

export async function createCaseRooms(engine, { origin = [600, 0, 0], draft = false } = {}) {
  await fonts(); const group_ = new THREE.Group(); group_.name = 'caserooms'; group_.position.set(...origin); const sets = {}, names = usedSets(), t0 = performance.now();
  for (let i = 0; i < names.length; i++) { const G = new THREE.Group(); G.name = 'set:' + names[i]; G.position.set(i * 30, 0, 0); const L = []; group_.add(G);
    try { const r = (await SETS[names[i]](G, L, { engine, draft })) || {};
      // v11 owner26 screens12: EVERY ROOM HAS AIR. (Only the last case's bedroom had haze: in the other rooms a window's light crossed nothing.) A set that made none of its own gets the
      // v11 owner26 screens12: engine's haze, thin, lit by its strongest lamp that throws a shadow: the light through a window or a door stands in the room as it does at the graves.
      if (!r.fog && engine && names[i] !== 'props') try { const lamps = L.filter(l => l.isSpotLight && l.castShadow).sort((a, b) => b.intensity - a.intensity); if (lamps.length) { const fog = new VolumetricFog(engine, { density: 0.022, anisotropy: 0.55, heightFalloff: 0, baseHeight: 0, ambient: [0.0016, 0.0018, 0.0021], noiseScale: 0.9, noiseStrength: 0.3, wind: [0.01, 0.004, 0.012], steps: 16, maxDistance: 9, resolutionScale: 1 }); fog.addLight(lamps[0], { scale: 0.7 }); r.fog = fog; } } catch (e) { console.warn('[caserooms] haze', names[i], e.message); }
      sets[names[i]] = { G, L, ...r }; } catch (e) { console.error('[caserooms] set', names[i], 'FAILED:', e.message, e.stack); sets[names[i]] = { G, L }; }
    G.visible = false; }
  group_.updateMatrixWorld(true); console.log(`[caserooms] ${names.length} sets, ${VIEWS.length} views, built in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
  const viewOf = name => VIEWS.find(v => 'rm_' + v.id === name) || VIEWS[0], W = (S, p) => [p[0] + origin[0] + S.G.position.x, p[1] + origin[1], p[2] + origin[2]];
  let active = false, cur = null;
  const api = { group: group_, sets, origin,
    setActive(on) { active = on; group_.visible = on; if (!on) { for (const k in sets) sets[k].G.visible = false; cur = null; } },
    setView(name) { const v = viewOf(name); if (cur === v.id) return; cur = v.id; for (const k in sets) sets[k].G.visible = active && k === v.set; const S = sets[v.set]; if (S && S.on) S.on(v); },
    cam(name, t) { const v = viewOf(name), S = sets[v.set], c = v.cam, u = (t - Math.floor(t)) - 0.5, d = v.drift || [0, 0, 0]; if (!S) return { pos: [origin[0], 1.5, origin[2] + 3], look: [origin[0], 1, origin[2]], focal: 35, fstop: 4 };
      const pos = [c.pos[0] + d[0] * u, c.pos[1] + d[1] * u, c.pos[2] + d[2] * u]; return { pos: W(S, pos), look: W(S, c.look), focal: c.focal || 35, fstop: c.fstop || 4, focusOn: W(S, c.focusOn || c.look), sway: 0 }; },
    grade(name) { const v = viewOf(name); return { exposure: v.ev || 0, ...(v.grade || {}) }; },
    fogFor(name) { const v = viewOf(name), S = sets[v.set]; return (S && S.fog) || null; },
    update(ts, ctx) { if (!cur) return; const v = VIEWS.find(q => q.id === cur), S = sets[v.set]; if (!S) return; let k = 0;
      for (const l of S.L) { const u = l.userData || {}; if (u.size > 0 && l.position) { const a = ctx.rand(44 + (k % 2) * 2) * 6.2832, r = Math.sqrt(ctx.rand(45 + (k % 2) * 2)) * u.size; l.position.set(u.home.x + r * Math.cos(a), u.home.y + r * Math.sin(a) * 0.7, u.home.z + r * Math.sin(a) * 0.7); k++; } }
      if (S.fog) S.fog.update(ts); },
    dispose() {} };
  return api;
}
