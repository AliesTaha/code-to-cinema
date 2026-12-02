// corridornave.js: v11 jaw10 jawcorr3 (30 Nov, the director: "THE CORRIDOR'S OWN DESIGN in the opening's language ... it should belong to the same building" as the hall,
//   which src/world/hallnave.js has just rebuilt as a nave with light in its ribs). The cell block's corridor keeps its plan, its doors, its names, its wells and every
//   light the film's faces are lit by (src/world/corridor.js); what changes is what the building is made of and where its light is seen to come from:
//     out      the conduit, the pipes and their brackets, the horn loudspeaker, the camera, the bulkhead lamps' bodies, the wells' rusted gratings, the duct's hatch leaf
//     walls    the board-marked concrete drawn down to a dark satin cast (tone only: the textures are the cell's own and are not touched)
//     portals  at every downstand beam a dark blade: a pylon on the far wall that turns into the beam's soffit, a bracket over the door rail on the door wall;
//              a gold line of light let into the soffit and 0.4 m down the pylon (never lower than 2.3 m: no line stands behind a head)
//     floor    one gold line let into the floor along the far wall; a sill line in the floor before every door
//     doors    a line of light in a dark lintel over every door, where the bulkhead lamp was: THE DOOR'S SIGNAL (red: shut; green: called; out: the leaf is under way)
//   Every line is drawn by ONE material whose colour is a pure function of two clocks the scene gives (corridor.js params):
//     wake     seconds since the block was woken: the ribs and the floor line come on one after another from the hall end (blk_wide)
//     order    seconds since the overseer's order (-1: not yet): everything goes RED one bay after another, from the overseer up the row into the dark
//   import { buildCorridorNave } from './corridornave.js';   const nave = buildCorridorNave({ ... });   nave.update(P, S, on);   nave.order(S, P)
import * as THREE from 'three';
import { rbox, at, merge } from '/src/world/cell.js';

export const CNAVE = { wall: 0.5, ceiling: 0.55, reveal: 0.6, normal: 0.55, lineW: 0.025, ribY: 2.3, gold: [1.0, 0.60, 0.22], red: [1.0, 0.05, 0.025], green: [0.10, 1.0, 0.32],
  level: 4.2, redLevel: 7.0, wash: 0.11, wakeV: 12, wakeLead: -0.2, orderV: 12, idle: 0.02, seg: 0.3 };
if (globalThis.__cnave) Object.assign(CNAVE, globalThis.__cnave);

/** Seconds after the order at which the red reaches local x (the overseer stands at xo; it runs up the row, towards +x). */
export const orderDelay = (x, xo) => Math.max(0, x - xo) / CNAVE.orderV;

function washTexture() { const h = 64, cv = document.createElement('canvas'); cv.width = 4; cv.height = h; const g = cv.getContext('2d'), im = g.createImageData(4, h);
  for (let y = 0; y < h; y++) { const v = 1 - (y + 0.5) / h, a = Math.pow(1 - v, 2.6) / (1 + 6 * v); for (let x = 0; x < 4; x++) { const i = (y * 4 + x) * 4, k = Math.round(255 * Math.min(1, a)); im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255; } }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.NoColorSpace; return t; }      // v = 0 (bright) at the line, 1 (nothing) away from it

/** ctx: { group, C, D, bays, doors, beamsX, X0, X1, zc, zf, H, beam, opening, M, mesh, lamps, hatch: [x0, x1, z0, z1], xo (the overseer's x) } */
export function buildCorridorNave(ctx) {
  const { group, C, D, bays, doors, beamsX, X0, X1, zc, zf, H, beam, opening, M, mesh, lamps, hatch, xo } = ctx, K = CNAVE;
  // ---- out ----
  const gone = new Set(['conduit', 'far-wall-conduit', 'far-wall-pipes', 'well-gratings', 'speaker-lead', 'loudspeaker', 'loudspeaker-bracket', 'duct-hatch-leaf', 'duct-hatch-frame', 'duct-hatch-hinges', 'duct-bulb', 'duct-lamp-guard',
    // v11 jaw10 jawcorr4: (the rusted rails over the doors and the rusted linings of the doorways: the doors of this building run behind a fascia, below)
    'door-rails', 'door-linings']);
  group.traverse(m => { if (gone.has(m.name)) m.visible = false; });
  for (const L of lamps) if (L.prop) L.prop.visible = false;
  // ---- walls: tone and relief only ----
  for (const [k, f] of [['wall', K.wall], ['ceiling', K.ceiling], ['reveal', K.reveal]]) { const m = M[k]; if (m.userData.tone) m.userData.tone.value.multiplyScalar(f); if (m.normalScale) m.normalScale.multiplyScalar(K.normal); }
  // ---- the dark blades ----
  const satin = new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.36, metalness: 0.6, envMapIntensity: 1.1 }), g = [], yS = H - beam.d;
  const inOpening = x => x > opening.x0 - 0.25 && x < opening.x1 + 0.25;
  for (const x of beamsX) { g.push(at(rbox(0.36, 0.014, zf - zc - 0.004, 0.003), x, yS - 0.007, (zc + zf) / 2));                       // the soffit's plate
    g.push(at(rbox(0.36, beam.d + 0.02, 0.012, 0.003), x, H - beam.d / 2, zc + 0.006)); g.push(at(rbox(0.30, 0.22, 0.10, 0.006), x, yS - 0.11, zc + 0.05));      // the bracket over the door rail
    if (!inOpening(x)) g.push(at(rbox(0.30, yS, 0.10, 0.006), x, yS / 2, zf - 0.05)); else g.push(at(rbox(0.30, yS - opening.h, 0.10, 0.006), x, (yS + opening.h) / 2, zf - 0.05)); }
  for (const d of doors) g.push(at(rbox(D.w + 0.16, 0.08, 0.028, 0.004), d.x, 2.62, zc + 0.014));                                         // the lintel that carries the door's signal
  if (hatch) g.push(at(rbox(hatch[1] - hatch[0] + 0.1, 0.012, hatch[3] - hatch[2] + 0.1, 0.003), (hatch[0] + hatch[1]) / 2, H - 0.006, (hatch[2] + hatch[3]) / 2));
  { const frame = 0.035; for (const b of bays) { const x = b.wx, L = C.well.len, z0 = C.well.z0, z1 = C.well.z1;                          // the wells: a plain dark frame where the gratings were
      g.push(at(rbox(L + 2 * frame, 0.01, frame, 0.002), x, H - 0.005, z0 - frame / 2), at(rbox(L + 2 * frame, 0.01, frame, 0.002), x, H - 0.005, z1 + frame / 2), at(rbox(frame, 0.01, z1 - z0, 0.002), x - L / 2 - frame / 2, H - 0.005, (z0 + z1) / 2), at(rbox(frame, 0.01, z1 - z0, 0.002), x + L / 2 + frame / 2, H - 0.005, (z0 + z1) / 2)); } }
  // v11 jaw10 jawcorr4: THE DOORS OF THIS BUILDING. The leaf is the same leaf (its size, its slide, its port, its occupant's name in stencil: the cell's own picture of this door,
  //   jawcell4's, is a heavy sliding leaf with a lamp and shoot-bolts on the inside, and stays that); what the corridor sees of it is a flush plate of dark blue lacquer
  //   with a bright edge, a kick strip, one bar to pull it by and a slim bezel round the port. No welded frame, no bolt heads, no lock case, no hangers: it runs behind a
  //   dark fascia that goes the whole length of the door wall where the rail and its brackets were, and the doorways are lined in the blades' own material.
  { const lw = D.leafW, lh = D.leafH, y0 = 0.014, zF = 0.012, port = { y: 1.56, w: 0.22, h: 0.30 }, old = new Set([M.paint, M.rust, M.plate]);
    const sh = new THREE.Shape(); sh.moveTo(-lw / 2, 0); sh.lineTo(lw / 2, 0); sh.lineTo(lw / 2, lh); sh.lineTo(-lw / 2, lh); sh.closePath();
    const ph = new THREE.Path(); ph.moveTo(-port.w / 2, port.y - port.h / 2 - y0); ph.lineTo(-port.w / 2, port.y + port.h / 2 - y0); ph.lineTo(port.w / 2, port.y + port.h / 2 - y0); ph.lineTo(port.w / 2, port.y - port.h / 2 - y0); ph.closePath(); sh.holes.push(ph);
    const slab = new THREE.ExtrudeGeometry(sh, { depth: zF, bevelEnabled: false }).translate(0, y0, 0);
    const lacquer = new THREE.MeshStandardMaterial({ color: 0x1b2a3c, roughness: 0.44, metalness: 0.3, envMapIntensity: 0.9 }), bright = new THREE.MeshStandardMaterial({ color: 0x9aa1aa, roughness: 0.38, metalness: 0.85, envMapIntensity: 0.9 });
    const e = 0.012, zt = zF + 0.001, tr = [at(rbox(e, lh - 0.01, 0.003, 0.001), -lw / 2 + e / 2 + 0.003, y0 + lh / 2, zt), at(rbox(e, lh - 0.01, 0.003, 0.001), lw / 2 - e / 2 - 0.003, y0 + lh / 2, zt), at(rbox(lw - 0.03, e, 0.003, 0.001), 0, y0 + lh - e / 2 - 0.003, zt),
      at(rbox(lw - 0.03, 0.13, 0.003, 0.001), 0, y0 + 0.07, zt), at(rbox(0.024, 0.46, 0.022, 0.008), -lw / 2 + 0.11, 1.08, zF + 0.011)];
    for (const [bx, by, bw, bh] of [[0, port.y - port.h / 2 - 0.007, port.w + 0.028, 0.014], [0, port.y + port.h / 2 + 0.007, port.w + 0.028, 0.014], [-port.w / 2 - 0.007, port.y, 0.014, port.h], [port.w / 2 + 0.007, port.y, 0.014, port.h]]) tr.push(at(rbox(bw, bh, 0.004, 0.001), bx, by, zt));
    const trim = merge(tr);
    for (const d of doors) { d.leaf.traverse(c => { if (c.isMesh && old.has(c.material)) c.visible = false; });
      const a = new THREE.Mesh(slab, lacquer); a.castShadow = true; a.receiveShadow = true; a.name = 'cnave-leaf'; d.leaf.add(a); const b = new THREE.Mesh(trim, bright); b.castShadow = false; b.receiveShadow = true; b.name = 'cnave-leaf-trim'; d.leaf.add(b); }
    { const fm = new THREE.MeshStandardMaterial({ color: 0x0c0e11, roughness: 0.7, metalness: 0.05, envMapIntensity: 0.5 }); mesh(at(rbox(X1 - X0 - 0.04, 0.26, 0.06, 0.004), (X0 + X1) / 2, lh + 0.13, zc + 0.062), fm).name = 'cnave-fascia'; }      // (matte and near black: in the blades' satin it stood as a pale band in the wells' light, over the walking figure)                                                    // the fascia the leaves run behind
    const hl = zc - D.t; for (const d of doors) if (d.k >= 0) { const a = d.x - D.w / 2, b = d.x + D.w / 2; g.push(at(rbox(0.008, D.h, D.t + 0.01, 0.002), a + 0.004, D.h / 2, hl + D.t / 2), at(rbox(0.008, D.h, D.t + 0.01, 0.002), b - 0.004, D.h / 2, hl + D.t / 2), at(rbox(D.w, 0.008, D.t + 0.01, 0.002), d.x, D.h - 0.004, hl + D.t / 2)); } }
  mesh(merge(g), satin).name = 'cnave-blades';
  // ---- the lines: boxes with (x along the corridor, kind, index) on every vertex ----
  const pos = [], uv = [], aL = [], wpos = [], wuv = [], waL = [];
  const box = (x0, y0, z0, x1, y1, z1, kind, idx = 0, xs = null) => { const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2).toNonIndexed(), p = b.attributes.position, u = b.attributes.uv;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); uv.push(u.getX(i), u.getY(i)); aL.push(xs ?? p.getX(i), kind, idx); } b.dispose(); };
  // a wash: a quad from the line edge a to the far edge b (v 0 at a), four corners
  const wash = (a0, a1, b1, b0, kind, idx, xs) => { const P = [a0, a1, b1, a0, b1, b0], V = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; for (let i = 0; i < 6; i++) { wpos.push(...P[i]); wuv.push(...V[i]); waL.push(xs ?? P[i][0], kind, idx); } };
  const w = K.lineW / 2;
  // v11 jaw10 jawcorr4: (each soffit's line is two: the half over the door side, where the four walk (index 1: a shot may take it down), and the half over the far side. The 0.4 m of line
  //  down each pylon is gone: in blk_wide it stood, flaring, at the height of the walking figure's head. It was one box from zc + 0.30 to zf - 0.10, and one down the pylon.)
  { const zm = (zc + zf) / 2 + 0.1; for (const x of beamsX) { box(x - w, yS - 0.022, zc + 0.30, x + w, yS - 0.013, zm, 0, 1, x); box(x - w, yS - 0.022, zm, x + w, yS - 0.013, zf - 0.10, 0, 0, x); } }
  for (let x = X0 + 0.05; x < X1 - 0.05; x += K.seg) { if (x + K.seg > opening.x0 - 0.1 && x < opening.x1 + 0.1) continue; const x1 = Math.min(x + K.seg, X1 - 0.05);
    box(x, 0.001, zf - 0.15, x1, 0.004, zf - 0.13, 1); wash([x, 0.012, zf - 0.003], [x1, 0.012, zf - 0.003], [x1, 0.75, zf - 0.003], [x, 0.75, zf - 0.003], 1, 0); }
  // v11 jaw10 jawcorr6: THE EMERGENCY STRIP (kind 4): a band of dark red glass in the fascia over the doors, the whole length of the row, in a bright housing: SEEN UNLIT in blk_wide
  //   (review26, a stranger: the corridor goes "to black, then red, for no visible reason"); with the order it STRIKES, bay after bay, as every other line does, and it
  //   is what is red down the door wall in blk_line. params.lineStrip (0..1). Unlit it is glass at under 1 % of its red (at 3 % it read as a lit red line).
  { const ys = D.leafH + 0.13, zs = zc + 0.0925; for (let x = X0 + 0.05; x < X1 - 0.05; x += K.seg) box(x, ys - 0.017, zs, Math.min(x + K.seg - 0.012, X1 - 0.05), ys + 0.017, zs + 0.003, 4);
    // v11 jaw10 jawcorr7: THE STRIP'S JUNCTION LAMPS (kind 5): under the fascia at every beam, where two lengths of the strip meet, a small housing with a red lens hangs from the fascia's
    //   face, proud of the leaves' path (0.13 wide, 1.9 to 2.2 m). Unlit they are dark glass like the strip; they do NOT strike with it (lit, they would stand at head height beside the file in blk_line); in blk_both, where the strip itself is above the picture, ONE of them is at
    //   the picture's left edge, high, four helmet radii from the nearest helmet: THE LAMP THAT IS SEEN TO FIRE as the red comes (params.beacon 0..1, beaconX: only
    //   the lamps on the hall's side of that x).
    { const hb = []; for (const x of beamsX) { hb.push(at(rbox(0.13, 0.31, 0.046, 0.006), x, 2.05, zc + 0.117)); box(x - 0.04, 1.92, zc + 0.14, x + 0.04, 2.08, zc + 0.143, 5, 0, x); } mesh(merge(hb), satin).name = 'cnave-junctions'; }
    const hm = new THREE.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.4, metalness: 0.8, envMapIntensity: 0.8 }); mesh(merge([at(rbox(X1 - X0 - 0.06, 0.007, 0.006, 0.002), (X0 + X1) / 2, ys + 0.024, zs), at(rbox(X1 - X0 - 0.06, 0.007, 0.006, 0.002), (X0 + X1) / 2, ys - 0.024, zs)]), hm, false, true).name = 'cnave-strip-housing'; }
  for (const d of doors) { const kind = d.k >= 0 ? 3 : 2, idx = Math.max(0, d.k), xa = d.x - D.w / 2 + 0.04, xb = d.x + D.w / 2 - 0.04;
    box(xa, 2.608, zc + 0.0285, xb, 2.632, zc + 0.031, kind, idx, d.x); box(xa, 0.001, zc + 0.20, xb, 0.004, zc + 0.225, kind, idx, d.x);
    wash([xa - 0.1, 2.67, zc + 0.003], [xb + 0.1, 2.67, zc + 0.003], [xb + 0.1, 2.98, zc + 0.003], [xa - 0.1, 2.98, zc + 0.003], kind, idx, d.x); }
  const U = { uCnLv: { value: new THREE.Vector4(1, 1, 1, 1) }, uCnT: { value: new THREE.Vector2(99, -1) }, uCnX: { value: new THREE.Vector2(X0, xo) }, uCnDoor: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 0)) }, uCnRib: { value: new THREE.Vector3(1, 1, 1e4) }, uCnRel: { value: new THREE.Vector3(-1, 0, 14) }, uCnFail: { value: new THREE.Vector3(-1, 0, 11) }, uCnStrip: { value: new THREE.Vector2(1, 0.008) }, uCnBeacon: { value: new THREE.Vector2(0, -1e4) },
    uCnGold: { value: new THREE.Vector3(...K.gold).multiplyScalar(K.level) }, uCnRed: { value: new THREE.Vector3(...K.red).multiplyScalar(K.redLevel) }, uCnV: { value: new THREE.Vector4(K.wakeV, K.orderV, K.idle, K.wakeLead) } };
  const lineMat = (gain, opts) => { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, ...opts }); m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U, { uCnGain: { value: gain } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
attribute vec3 aL; varying vec3 vCnLine; uniform vec4 uCnLv; uniform vec2 uCnT; uniform vec2 uCnX; uniform vec3 uCnDoor[4]; uniform vec3 uCnRib; uniform vec3 uCnRel; uniform vec3 uCnFail; uniform vec2 uCnStrip; uniform vec2 uCnBeacon; uniform vec3 uCnGold; uniform vec3 uCnRed; uniform vec4 uCnV; uniform float uCnGain;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
{ float cx = aL.x, kind = aL.y; int di = int(aL.z + 0.5);
  float wk = smoothstep(0.0, 0.10, uCnT.x + uCnV.w - (cx - uCnX.x) / uCnV.x); wk = mix(uCnV.z, 1.0, wk * (0.82 + 0.18 * smoothstep(0.10, 0.5, uCnT.x + uCnV.w - (cx - uCnX.x) / uCnV.x)));
  float rd = uCnT.y < 0.0 ? 0.0 : smoothstep(0.0, 0.05, uCnT.y - max(0.0, cx - uCnX.y) / uCnV.y);
  // v11 jaw10 jawcorr4: (uCnRel: the red lets go: seconds since, the x it starts from, m/s: gold again one bay after another TOWARDS THE HALL, ahead of the file)
  if (uCnRel.x >= 0.0) rd *= 1.0 - smoothstep(0.0, 0.07, uCnRel.x - max(0.0, uCnRel.y - cx) / uCnRel.z);
  // v11 jaw10 jawcorr6: (uCnFail: THE GOLD FAILS, bay after bay from the dark end towards the hall: seconds since, the x it starts from, m/s; a bay flares, dips, catches once and is out)
  if (uCnFail.x >= 0.0) { float ff = uCnFail.x - max(0.0, uCnFail.y - (floor(cx / 3.0) * 3.0 + 1.5)) / uCnFail.z; if (ff > 0.0) wk *= ff < 0.09 ? 1.7 : ff < 0.15 ? 0.15 : ff < 0.21 ? 1.1 : 0.0; }
  vec3 c;
  if (kind < 1.5) c = mix(uCnGold * wk * uCnLv.w, uCnRed, rd) * (kind < 0.5 ? uCnLv.x * (di == 1 ? uCnRib.x : 1.0) * mix(uCnRib.y, 1.0, smoothstep(1.6, 3.8, abs(cx - uCnRib.z))) : uCnLv.y);      // v11 jaw10 jawcorr4: (uCnRib: the door-side half's level; how far a rib is taken down while somebody is under it; where that somebody is)
  else if (kind < 2.5) c = uCnRed * mix(0.55 * uCnLv.w, 1.0, rd) * uCnLv.z;
  else if (kind > 4.5) c = uCnRed * max(uCnStrip.y * uCnStrip.x, uCnBeacon.x * step(cx, uCnBeacon.y));
  else if (kind > 3.5) c = uCnRed * mix(uCnStrip.y, 1.0, rd) * uCnStrip.x;
  else c = uCnDoor[di] * uCnLv.z;
  vCnLine = c * uCnGain; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCnLine;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vCnLine;')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = ' + (opts && opts.transparent ? 'gl_FragColor.a' : '0.0') + ';'); };
    m.customProgramCacheKey = () => 'cnave-line' + (opts && opts.transparent ? 'w' : ''); return m; };
  const geo = (p, u, a) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setAttribute('aL', new THREE.Float32BufferAttribute(a, 3)); q.computeVertexNormals(); return q; };
  const lines = mesh(geo(pos, uv, aL), lineMat(1), false, false); lines.name = 'cnave-lines'; lines.frustumCulled = false;
  const washM = lineMat(K.wash, { map: washTexture(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, side: THREE.DoubleSide });
  const washes = mesh(geo(wpos, wuv, waL), washM, false, false); washes.name = 'cnave-wash'; washes.frustumCulled = false;
  const hero = doors.filter(d => d.k >= 0);
  // v11 jaw10 jawcorr6: THE ROLL-CALL: the name stencilled on the wall beside each of the four doors LIGHTS as that door is called (green with its signal, then a quiet white: called);
  //   params.lineName (0..1; blockscene.js gives it to blk_wide alone: in the close set-ups those names stand beside helmets)
  // v11 jaw10 jawcorr8: (the name on each of the four LEAVES lights with it: slid open, the leaf stands beside its doorway with RELEASE CANDIDATE and the name on it: in the front lens
  //  that is the name that is read as Kimi steps out)
  const leafNames = []; group.traverse(m => { if (m.name === 'leaf-name') leafNames.push(m); }); for (const m of leafNames) { m.material.emissiveMap = m.material.map; m.material.emissive = new THREE.Color(0, 0, 0); m.material.needsUpdate = true; }
  const names = []; group.traverse(m => { if (m.name === 'wall-name') names.push(m); }); for (const m of names) { m.material.emissiveMap = m.material.map; m.material.emissive = new THREE.Color(0, 0, 0); m.material.needsUpdate = true; }
  return {
    lines, washes, uniforms: U,
    /** After the order the candidates' own doors show red again, each when the red reaches it (S = the corridor's state: changed in place). */
    order(S, P) { if (!(P.order >= 0)) return; for (const d of hero) { const k = P.order - orderDelay(d.x, xo); if (k > 0) { const s = S.doors[d.k], f = Math.min(1, k / 0.05); s.red = Math.max(s.red, f); s.green *= 1 - f; } } },
    /** Every sub-frame. P: the corridor's params (lineRib, lineFloor, lineDoor, lineDim, wake, order, bladeMatte); S: its state. */
    update(P, S, on) { { const m = P.bladeMatte ? 1 : 0; satin.roughness = m ? 0.62 : 0.5; satin.metalness = m ? 0.1 : 0.25; satin.envMapIntensity = m ? 0.8 : 0.9; U.uCnRib.value.set(P.lineRibDoor ?? 1, P.lineNearDim ?? 1, P.lineHeadX ?? 1e4); U.uCnRel.value.set(P.release ?? -1, P.releaseX ?? 0, 14); U.uCnFail.value.set(P.fail ?? -1, P.failX ?? 0, 11); U.uCnStrip.value.set((P.lineStrip ?? 1) * on, 0.008); U.uCnBeacon.value.set((P.beacon ?? 0) * on, P.beaconX ?? -1e4);
        for (let k = 0; k < names.length && k < S.doors.length; k++) { const s = S.doors[k], n = (P.lineName ?? 0) * on, called = s.red < 0.5 ? 1 : 0, g = Math.max(s.green * 1.5, 0.8 * called) /* v11 jaw10 jawcorr8: a called door's name STAYS green (it went to a quiet white when the signal went out: by the time Kimi is seen stepping out its name was white) */, w = 0; names[k].material.emissive.setRGB((0.5 * g + 0.9 * w) * n, (1.0 * g + 0.95 * w) * n, (0.6 * g + 1.0 * w) * n); if (leafNames[k]) leafNames[k].material.emissive.copy(names[k].material.emissive); } }      /* v11 jaw10 jawcorr4: (the sheen was 0.36 / 0.6: in blk_wide a pylon mirrored the wells as a white flare at head height; uCnRib) */      // (bladeMatte: a set-up that looks up the row from eye height takes the sheen off the blades: a far soffit mirrored the lit end as a white disc beside a helmet)
      U.uCnLv.value.set((P.lineRib ?? 1) * on, (P.lineFloor ?? 1) * on, (P.lineDoor ?? 1) * on, P.lineDim ?? 1); U.uCnT.value.set(P.wake ?? 99, P.order ?? -1);
      for (const d of hero) { const s = S.doors[d.k], lv = (P.order >= 0 && s.red > 0.5 ? 1 : (P.lineDim ?? 1)); U.uCnDoor.value[d.k].set((K.red[0] * s.red * K.redLevel + K.green[0] * s.green * K.level) * lv, (K.red[1] * s.red * K.redLevel + K.green[1] * s.green * K.level) * lv, (K.red[2] * s.red * K.redLevel + K.green[2] * s.green * K.level) * lv); } },
  };
}
