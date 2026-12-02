// v11 jaw10 jawstore5: outcity.js: WHAT IS BEYOND THE DEPLOYMENT DOOR. (A new module; called from src/world/out.js.) The fault hunt of 1 Dec called `out_back` "the
//   cheapest-looking frame in the film (flat grey fog)": outside the door there were a fence, two masts and a shed in a white sky. Now the day has a place in it:
//   the city the film opens on, far off, in three ranks of towers one behind the other, each rank paler and bluer than the one before (the air between), a few of
//   them with a lit flank (the low sun is behind and a little to one side: OUT.sun); and on the wet apron the lanes the deployed walk out along: two long lines and
//   a row of chevrons that run to the horizon, so that the ground has a distance. No sun, no disc, no lamp is drawn (the film's law): only what the light falls on.
//   Everything is a child of the place's group, unlit (its levels follow out.params.sky, as the sky's own plane does), and stands still.
//
//   import { createCity } from './outcity.js';
//   const city = createCity({ group, seed });      // inside createOut, after the sky
//   city.update(P);                                // from out.update: the levels
import * as THREE from 'three';

const h1 = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/** The ranks: [z, how many, width of the rank (m), height from..to (m), share of the sky's radiance (the nearest is the darkest), blue]. */
export const CITY = { ranks: [[-118, 9, 150, 16, 44, 0.030, 0.02], [-140, 13, 230, 22, 66, 0.052, 0.05], [-162, 17, 320, 26, 88, 0.085, 0.09]], lit: 1.7, lanes: 0.34 };

// v11 jaw10 jawstore6: THE FILM'S OWN CITY (review25: "the cheapest-looking frame in the film ... no depth"). The three ranks of pale boxes and the painted lanes of round five
//  are not built any more (CITY.old = 1 brings them back). Beyond the fence stand REGISTERS: the towers of the opening, by the builder `towers`' own kit
//  (src/open2/towers.js createTowerSet, towers/forms.js): rings of cells with their slits of light, galleries, spines, crowns; two slabs and a stack between them.
//  They are lit by this place's day (the low sun of OUT.sun, the white sky) through the kit's own light table (register/steel.js setLights), and they stand in
//  the kit's own air (uAir): the nearest is dark steel, the furthest a pale shape in the sky. Their levels follow out.params.sky as everything out there does.
//  The sky's plane is taken back behind them (it stood at 170 m).
export const TOWERS = { air: [160, 0.0017, 0.66], sun: 1.0, amb: 0.15, win: 2.5,
  // v11 jaw10 jawstore7: (the first: ONE REGISTER NEAR, 215 m off and in the door's light for `out_back`: a ring of it is a tenth of that frame's height: its rings and slits read when the focus is out there)
  reg: [{ at: [30, -150] /* v11 jaw10 jawstore8: (was [26, -215]) ON THE LINE'S AXIS, 150 m off: the file of the deployed stands towards it */, seed: 4.4, turn: 1.2, share: 0.4, warm: 0.5, tiers: [[96, 22], [138, 18], [168, 15]], spines: 4, fins: 0, gallery: [48, 96], crown: 'tiara' }, { at: [84, -330], seed: 7.3, turn: 0.4, share: 0.34, warm: 0.5, tiers: [[96, 24], [138, 20], [168, 16]], spines: 4, fins: 0, gallery: [48, 96], crown: 'tiara' },
    { at: [-52, -390], seed: 3.1, turn: 1.9, share: 0.5, warm: 0.4, tiers: [[108, 26], [162, 22], [198, 17]], spines: 6, fins: 0, gallery: [54, 108], crown: 'tiara' },
    { at: [-118, -330], seed: 11.7, turn: 2.6, share: 0.3, warm: 0.6, tiers: [[84, 22], [126, 18]], spines: 4, fins: 0, gallery: [42], crown: 'tiara' },
    { at: [112, -430], seed: 5.9, turn: 0.9, share: 0.42, warm: 0.5, tiers: [[120, 28], [156, 22], [186, 18]], spines: 6, fins: 0, gallery: [60, 120], crown: 'tiara' }],
  slab: [{ at: [78, -250], w: 44, d: 26, h: 132, seed: 9.1, share: 0.3, warm: 0.4, yaw: 0.25 }, { at: [-22, -470], w: 60, d: 30, h: 150, seed: 2.2, share: 0.36, warm: 0.5, yaw: -0.15 }, { at: [-170, -260], w: 38, d: 24, h: 96, seed: 6.4, share: 0.28, warm: 0.4, yaw: 0.5 }] };
async function buildTowers(c, g) { const T = await import('../open2/towers.js'), F = await import('../open2/towers/forms.js'), S = await import('../open2/register/steel.js');
  const U = S.UNIFORMS(); U.uO2.value.copy(c.group.position);
  const set = T.createTowerSet(U, (geo, life) => { for (const r of TOWERS.reg) F.registerTower(geo, r, life, 1); for (const b of TOWERS.slab) F.slabTower(geo, b, life, 1); }, { wall: false, name: 'out-city', noLife: true });
  g.add(set.group); if (c.sky) { c.sky.position.z = -560; c.sky.scale.set(3.4, 3.4, 1); }
  const sun = c.sun || [0.06, -0.216, 0.974];
  return { set, U, S, light(P, engine) { const k = P.sky * (P.city ?? 1) / 46, A = TOWERS.air;
      S.setLights(U, { moon: { dir: sun, color: [1.0, 0.95, 0.86], lux: 60 * TOWERS.sun * k }, ambient: { sky: [0.80, 0.90, 1.0], ground: [0.30, 0.31, 0.33], level: 46 * Math.PI * TOWERS.amb * k }, windows: { color: [0.9, 0.95, 1.0], radiance: 30 * TOWERS.win * k, dark: 0.1 }, apronMasts: [] }, 0, engine);
      set.material.uniforms.uAir.value.set(A[0], A[1], A[2] / TOWERS.amb, 0); } }; }

// v11 jaw10 jawstore7: WHERE THE DEPLOYED GO. On the apron, 9 to 18 m outside the door and a little to +X (in the door's light for `out_back`'s lens), a LINE of nine of
//  the film's own android stands in file before a GATE: a steel portal with the building's stencil, GATE 02, a boom up, a kerb; beyond it a carrier with its side
//  open. The two who walk on go to the end of that line (src/film/outscene.js OUT_ACT.leave). Unlit of their own: the day's light and the sky's.
export const LINE = { from: [1.8, -9.0], dir: 15, step: 1.06, n: 9, gate: 4.4, carrier: 11 };
async function buildLine(c, g) { const { engine, group } = c, O = group.position, a = LINE.dir * Math.PI / 180, dx = Math.sin(a), dz = -Math.cos(a), yaw = Math.PI - a;
  const poseMod = await import('/assets/characters/pose.js'), lookMod = await import('/src/char/androidlook.js'), { createCrowd } = await import('/src/char/crowd.js'), { makeLOD } = await import('/src/char/lod.js');
  const rig0 = await poseMod.loadAndroid('/assets/characters/Xbot.glb'), cl = lookMod.androidCrowdLook({ brightness: 0.35, wear: [0.5, 0.3, 0.5, 0.2], screen: { centre: [0, 1.0, 9], halfRight: [0.01, 0, 0], halfUp: [0, 0.01, 0], intensity: 0 } }); if (cl.prepare) cl.prepare(rig0.root);
  const ways = [{ look: [0, 1.5, 3], lean: 2, hunch: 0.16 }, { look: [0.5, 1.45, 3], lean: 3, hunch: 0.2 }, { look: [-0.4, 1.3, 3], lean: 1.5, hunch: 0.24 }], bake = ways.map((w, i) => ({ name: 'line' + i, duration: 2, frames: 2, pose: () => rig0.apply(poseMod.standingPose({ ...w, footSpread: 0.095, footZ: 0 })) }));
  const inst = []; for (let i = 0; i < LINE.n; i++) { const d = i * LINE.step + 0.08 * (h1(i * 5 + 2) - 0.5); inst.push({ position: [LINE.from[0] + dx * d + 0.07 * (h1(i * 7 + 1) - 0.5) + O.x, O.y, LINE.from[1] + dz * d + O.z], rotationY: yaw + 0.2 * (h1(i * 3 + 9) - 0.5), scale: 0.96 + 0.07 * h1(i * 11 + 4), loop: i % 3, offset: 0, speed: 0, seed: 300 + i * 7 }); }
  const crowd = await createCrowd({ source: rig0.root, bake, instances: inst, lods: [{ source: await makeLOD(rig0.root, 0.3), below: 0.25 }], material: cl.material, materialPatch: cl.patch }); crowd.object.name = 'out-line'; engine.scene.add(crowd.object); rig0.reset();
  // the gate and the carrier (the place's own metres; in g)
  { const end = (LINE.n - 1) * LINE.step + LINE.gate, gx = LINE.from[0] + dx * end, gz = LINE.from[1] + dz * end, st = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.22, 0.24, 0.27), roughness: 0.62, metalness: 0.7 }), dk = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.7, metalness: 0.3 }), gate = new THREE.Group(); gate.position.set(gx, 0, gz); gate.rotation.y = -a; g.add(gate);
    const bx = (w, h, d, x, y, z, m = st) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; gate.add(o); return o; };
    for (const s of [-1, 1]) { bx(0.3, 4.4, 0.3, s * 1.9, 2.2, 0); bx(0.5, 0.25, 0.5, s * 1.9, 0.125, 0, dk); bx(0.12, 3.6, 0.12, s * 1.9, 2.2, 0.26, dk); for (let k = 0; k < 6; k++) bx(0.34, 0.03, 0.34, s * 1.9, 0.7 + k * 0.6, 0, dk); }
    bx(4.4, 0.42, 0.34, 0, 4.4, 0); bx(4.0, 0.08, 0.5, 0, 4.66, 0, dk); bx(3.3, 0.62, 0.06, 0, 3.86, 0.2, dk); bx(0.1, 0.1, 3.4, -1.75, 3.2, -1.6, dk).rotation.x = 0.9;      // the head beam, its cap, the sign's plate, the boom up
    for (const s of [-1, 1]) bx(0.18, 0.16, 9, s * 2.3, 0.08, 4.5, dk);      // kerbs that lead the line in
    if (c.font && c.stencilCanvas) { const cv = c.stencilCanvas(c.font, 1024, 192, [{ text: 'GATE 02', x: 512, y: 100, size: 150, track: 0.58 }], { ink: '#e9e4cf', seed: 77, wear: 0.4 }), tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 0.58), new THREE.MeshStandardMaterial({ map: tx, transparent: true, roughness: 0.9 })); m.position.set(0, 3.86, 0.235); gate.add(m); }
    // the carrier: a long body on six wheels, its side open (a dark mouth), a cab; beyond the gate
    const cz = -LINE.carrier; bx(3.0, 2.9, 11, 0.4, 2.15, cz, st); bx(3.06, 0.5, 11.06, 0.4, 3.75, cz, dk); bx(0.08, 2.2, 3.0, -1.12, 1.9, cz + 2.4, dk); bx(2.8, 2.2, 2.4, 0.4, 1.9, cz - 6.9, dk); bx(2.6, 0.9, 0.06, 0.4, 2.5, cz - 8.12, new THREE.MeshStandardMaterial({ color: 0x0b0c0e, roughness: 0.2 }));
    for (const s of [-1, 1]) for (const zz of [3.6, 0, -3.6, -7]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 20), dk); w.rotation.z = Math.PI / 2; w.position.set(0.4 + s * 1.45, 0.55, cz + zz); w.castShadow = true; gate.add(w); } }
  // v11 jaw10 jawstore8: THE APRON. Outside the sill the floor was the corridor's wet mirror: under the low sun a white sheet (fault B12, three times). Over it now, from
  //  the sill out to the fence, worn asphalt: tar seams, the slabs' joints, tyre arcs from the carrier's bay, a drain across the door, a hatched bay where the line forms.
  { const w = 1024, h = 2048, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), im = x.createImageData(w, h), d = im.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const n = 0.5 * h1(((i >> 1) * 73856093) ^ ((j >> 1) * 19349663)) + 0.3 * h1(((i >> 4) * 83492791) ^ ((j >> 4) * 2971215)) + 0.2 * h1(((i >> 6) * 4256249) ^ ((j >> 6) * 9973)), v = 26 + 150 * n * n /* v11 jaw10 jawstore9: (was 34 + 26 n: flat under the day) */, k = (j * w + i) * 4; d[k] = v; d[k + 1] = v * 1.02; d[k + 2] = v * 1.06; d[k + 3] = 255; }
    x.putImageData(im, 0, 0); x.strokeStyle = 'rgba(8,8,9,0.8)'; x.lineWidth = 3; for (let j = 0; j <= h; j += 128) { x.beginPath(); x.moveTo(0, j + 3 * Math.sin(j)); x.lineTo(w, j + 3 * Math.cos(j)); x.stroke(); } for (let i = 0; i <= w; i += 256) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 4, h); x.stroke(); }
    x.strokeStyle = 'rgba(5,5,6,0.35)'; x.lineWidth = 9; for (let q = 0; q < 14; q++) { const r = 300 + 90 * q + 40 * h1(q * 7); x.beginPath(); x.arc(w * (0.2 + 0.6 * h1(q * 3 + 1)), h * 1.05, r, Math.PI * 1.1, Math.PI * 1.9); x.stroke(); }
    x.fillStyle = 'rgba(4,4,5,0.9)'; x.fillRect(0, h - 26, w, 14); x.strokeStyle = 'rgba(150,152,150,0.25)'; x.lineWidth = 5; for (let q = -6; q < 14; q++) { x.beginPath(); x.moveTo(w * 0.52 + q * 46, h - 250); x.lineTo(w * 0.52 + q * 46 + 150, h - 560); x.stroke(); } x.strokeRect(w * 0.5, h - 560, 300, 310);
    // v11 jaw10 jawstore10: a painted LANE (two pale worn lines 3.4 m apart, from the sill to the gate) and TWO PUDDLES that hold the sky (holes in the asphalt's sheet: the wet floor under it shows), large enough to read through out_back's blur. 39.4 px to the metre; the sill is the canvas' foot, x = 0 its middle.
    { const px = 39.385, X = m_ => w / 2 + m_ * px, Z = m_ => h - (m_ - 0.2) * px; x.fillStyle = 'rgba(232,226,196,0.92)'; for (const lx of [-1.2, 2.2]) { x.fillRect(X(lx) - 4, Z(31), 8, Z(1.2) - Z(31)); } x.fillStyle = 'rgba(40,40,42,0.75)'; for (let q = 0; q < 260; q++) { const lx = q % 2 ? -1.2 : 2.2; x.fillRect(X(lx) - 5 + 9 * h1(q * 13 + 1), Z(1.2 + 29.8 * h1(q * 7 + 5)), 2 + 5 * h1(q * 3), 3 + 22 * h1(q * 5 + 2)); }
      x.globalCompositeOperation = 'destination-out'; for (const [cx, cz, rx, rz] of [[-1.7, 4.6, 0.85, 2.2], [-1.3, 6.3, 0.5, 1.2], [-2.7, 9.2, 1.1, 2.7], [-0.9, 13.4, 1.0, 2.5], [3.0, 8.4, 1.2, 2.6]]) { x.save(); x.translate(X(cx), Z(cz)); x.scale(rx * px, rz * px); const gr = x.createRadialGradient(0, 0, 0.55, 0, 0, 1); gr.addColorStop(0, 'rgba(0,0,0,0.96)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); /* (holes in the sheet: the wet floor under it holds the sky. Look 2 tried them as dark water: the asphalt is as dark, nothing read) */ x.fillStyle = gr; x.beginPath(); x.arc(0, 0, 1, 0, 6.2832); x.fill(); x.restore(); } x.globalCompositeOperation = 'source-over'; }
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 52), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.93, metalness: 0, transparent: true, opacity: 1.0 /* v11 jaw10 jawstore9: (was 0.9: a tenth of the wet mirror under it was still a white sheet) */, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.004, -26.2); m.receiveShadow = true; m.name = 'out-apron'; g.add(m); g.userData.apron = m; }
  // v11 jaw10 jawstore9: THE DOOR'S MAT. Inside the sill the corridor's wet floor mirrored the low sun: the white that out_door clipped on (four rounds). A ribbed rubber mat lies there
  //  now, the door's width and 3.2 m deep, hazard-edged: boots are wiped before deployment; it takes the glare.
  { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 1024; const x = cv.getContext('2d'); x.fillStyle = '#1c1d1f'; x.fillRect(0, 0, 512, 1024); for (let j = 8; j < 1024; j += 14) { x.fillStyle = j % 28 < 14 ? '#2b2c2f' : '#232427'; x.fillRect(22, j, 468, 6); } x.strokeStyle = '#8a7420'; x.lineWidth = 10; x.strokeRect(9, 9, 494, 1006); x.fillStyle = 'rgba(70,72,76,0.35)'; for (let q = 0; q < 60; q++) x.fillRect(40 + 430 * h1(q * 5 + 2), 1024 * h1(q * 11 + 3), 30 + 60 * h1(q), 3);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.2), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.96, metalness: 0, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.006, 1.55); m.receiveShadow = true; m.name = 'out-mat'; g.add(m); }
  return { crowd, cl }; }

export async function createCity(c) {
  const { group } = c, seed = c.seed ?? 5, mats = [], g = new THREE.Group(); g.name = 'city'; group.add(g);
  let towers = null; if (!CITY.old) { try { towers = await buildTowers(c, g); console.log('[outcity] towers:', towers.set.triangles, 'triangles'); } catch (e) { console.warn('[outcity] no towers (the old ranks stand in):', e.message); } }
  let line = null; if (!CITY.old && !CITY.noLine) { try { line = await buildLine(c, g); } catch (e) { console.warn('[outcity] no line:', e.message); } }      // v11 jaw10 jawstore7:
  if (towers) return { group: g, towers, line, update(P, t, ctx, on = 1) { towers.light(P, c.engine); if (g.userData.apron) g.userData.apron.material.color.setScalar(P.apron ?? 0.35) /* v11 jaw10 jawstore9: the asphalt's own level, by the shot */; if (line) { line.crowd.object.visible = !!on; if (on) { if (line.cl.update) line.cl.update(t || 0); line.crowd.update(t || 0, ctx && ctx.rand ? { camera: c.engine.camera, fov: c.engine.fovFor(c.engine.lens.focal), rand: ctx.rand(16), mirrorY: 0 } : undefined); } } } };
  CITY.ranks.forEach(([z, n, span, h0, h1m, share, blue], r) => { const body = [], flank = [];
    for (let i = 0; i < n; i++) { const k = r * 100 + i + seed * 7, u = (i + 0.5) / n - 0.5, x = u * span + (h1(k) - 0.5) * span / n * 0.9; if (Math.abs(x) < 7 && r === 0) continue;      // (the middle of the nearest rank is left open: the lane goes through it)
      const w = 7 + 16 * h1(k + 1), hgt = h0 + (h1m - h0) * Math.pow(h1(k + 2), 1.6), d = 8 + 10 * h1(k + 3), steps = h1(k + 4) < 0.45 ? 2 : 1;
      for (let s = 0; s < steps; s++) { const ww = w * (1 - 0.38 * s), hh = hgt * (s ? 0.34 : 1), y0 = s ? hgt : 0, b = new THREE.BoxGeometry(ww, hh, d); b.translate(x, y0 + hh / 2, z - d / 2); body.push(b);
        // (the flank the low sun finds: a thin lighter face on the side towards OUT.sun's azimuth, for one tower in three)
        if (h1(k + 5) < 0.36) { const f = new THREE.PlaneGeometry(ww * 0.16, hh * 0.98); f.translate(x + ww * 0.42, y0 + hh / 2, z + 0.05); flank.push(f); } } }
    const merge = list => { const pos = []; for (const b of list) { const nb = b.toNonIndexed(); pos.push(...nb.attributes.position.array); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return o; };
    for (const [list, gain, nm] of [[body, 1, 'rank'], [flank, CITY.lit, 'flank']]) { if (!list.length) continue; const m = new THREE.MeshBasicMaterial({ fog: false }), mesh = new THREE.Mesh(merge(list), m); mesh.name = 'city-' + nm + r; mesh.castShadow = mesh.receiveShadow = false; g.add(mesh); mats.push({ m, share: share * gain, blue }); } });
  // ---- the lanes on the apron: two lines and chevrons, worn, from 3 m outside the door to the fence ----------------------------------------------------------
  { const w = 256, h = 2048, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'); x.fillStyle = '#d9dde0';
    for (const px of [22, w - 34]) x.fillRect(px, 0, 12, h); for (let y = 40; y < h; y += 150) { x.beginPath(); x.moveTo(w / 2, y); x.lineTo(w / 2 + 44, y + 54); x.lineTo(w / 2 + 44, y + 78); x.lineTo(w / 2, y + 24); x.lineTo(w / 2 - 44, y + 78); x.lineTo(w / 2 - 44, y + 54); x.closePath(); x.fill(); }
    const im = x.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < w * h; i++) { const n = h1(i * 3 + seed) * 0.5 + h1(((i / w) | 0) * 7 + ((i % w) >> 3)) * 0.5; if (d[i * 4 + 3]) d[i * 4 + 3] = Math.round(255 * (n < 0.3 ? 0.25 : 0.55 + 0.45 * n)); } x.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.85, metalness: 0, opacity: CITY.lanes, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), mesh = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 47), m);
    mesh.rotation.x = -Math.PI / 2; mesh.position.set(0, 0.004, -26.5); mesh.receiveShadow = true; mesh.castShadow = false; mesh.name = 'city-lanes'; g.add(mesh); }
  return { group: g, update(P) { const s = P.sky * (P.city ?? 1); for (const q of mats) q.m.color.setRGB(s * q.share * (0.93 - q.blue), s * q.share * (0.965 - q.blue * 0.4), s * q.share); } };
}
