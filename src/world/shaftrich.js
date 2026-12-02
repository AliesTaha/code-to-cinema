// v11 owner21 wellrich: (this whole file) shaftrich.js, 30 Nov 2026: THE WELL AS A PLACE THAT HAS BEEN WORKED IN FOR YEARS.
//   The owner, 18:50: "add more detail, add more quality, and add more attention to ... the fall, the place where he falls and it ends."
//   src/world/shaftunits.js (the piece jawwell: the stored as people, cradles, the black) calls this file from dressWell. What is here, and why:
//     THE SHROUDED          one stored unit in fifteen has a dust sheet thrown over it, tied at the neck and the waist, a paper label on the cord: its shins and feet
//                           show under the hem. (The watchers of jawwell: "the right wall is a ladder of identical poses" from above: a sheeted body is another
//                           silhouette, and another story.) Never on the four tiers round the gangway: nothing new stands behind the three who act there.
//     THE PICKERS           three stacker lifts: a mast of two rails and a toothed strip up the whole height of a wall, and a carriage parked where it was last
//                           used, its platform out over the drop, WITH THE UNIT IT WAS CARRYING STILL ON IT in its cradle (one of them sheeted). They are extra
//                           bays of the plan: shaftunits dresses them like every other (cradle, lead, tag plate, number).
//     THE TRUNKS            cable trunks down the rack fronts at some post lines: three cables, clips, a junction box on every deck beam with a conduit stub
//     THE COLD              icicles under the deck beams of the tiers nearest the lamp and under the gangway's side beams (not at its lip)
//     THE CONCRETE          the walls: water runs, lime, formwork joints and tie holes with rust under them (laid over the well's own darkness)
//     THE BLINK             (the shader part is in shaftunits.js, marked) once he has fallen out of the lamp's reach, a tag plate that is alive blinks, a few
//                           milliseconds long, and catches its own unit SHARP inside the shutter's streak: here and there a whole body stands still in the wall
//                           that is rushing past (the watchers: "the stored are streaks, not people, in the fall")
//   Everything is a pure function of time. Nothing here touches an actor, a lens, a cut or the white.
//   THE PAGE'S KEYS: ?k={"rich":0} the well as jawwell left it; ?k={"rich":{...}} any level of RICH.
import * as THREE from 'three';

const QK = (() => { try { const s = typeof location !== 'undefined' && location.search ? new URLSearchParams(location.search).get('k') : null; return s ? JSON.parse(s) : {}; } catch (e) { return {}; } })();
export const RICH = {
  on: !(QK.rich === 0 || QK.rich === false),
  shroud: [0.22, 0.5], shroudWays: [0, 1, 4], shroudOff: [-1, 2],      // the share of the units that stand straight enough for a sheet (upright, head on chest, hung): on the left and far walls, and on the
                              // right wall (the one the lens over the gangway looks down: its 'ladder of identical poses'); no sheet on these tiers of the left and far walls (the close set-ups look at them)
  pickers: [{ wall: -1, j: 6, tier: -4, sheet: 0 }, { wall: 1, j: 9, tier: -2, sheet: 1 }, { wall: 0, j: 12, tier: -7, sheet: 0 }],      // wall: -1 / +1 the long walls, 0 the far wall; j: the post line; tier: where it was left
  trunks: { left: [0, 3, 21], right: [3, 6, 15, 21], far: [3] },      // post lines; none on the left wall where it stands behind the three who act (the lenses look that way)
  ice: [-6, 5, 2.4], iceOff: [1, 2], iceGang: 0,      // icicles: from / to tier, how many candidates a metre of beam; none on these tiers' beams (they stand behind the heads of the three in the close set-ups); under the gangway from so far behind its lip (0 = none: in look 2 the foot lamps made them two glowing bars beside her in `below`)
  stain: 1,
  blink: [11.0, 0.0034, 0.7, 1.3, 7.0, 15.0],      // level; how long a blink lasts (s); its period: from, and so much more by the unit (s); his depth under the deck from / to which it comes on (m)
  ...(QK.rich && typeof QK.rich === 'object' ? QK.rich : {}),
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h1 = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V3(0, 1, 0);
const rotY = a => new THREE.Quaternion().setFromAxisAngle(UP, a);

// ---- where things stand: a wall's own frame (X along the wall, Y up, Z out of the rack's front into the well) ------------------------------------------
const wallFrame = (S, wall, j) => { const Lz = S.zDoor - S.zFar;
  if (wall === 0) { const farL = S.farBays * S.pitch; return { pos: [-farL / 2 + j * S.pitch, 0, S.zFar + S.rack], rot: 0 }; }
  return { pos: [wall * (S.hw - S.rack), 0, S.zFar + (Lz - S.bays * S.pitch) / 2 + j * S.pitch], rot: wall > 0 ? -Math.PI / 2 : Math.PI / 2 }; };
const wallM = (S, wall, j, y = 0) => { const f = wallFrame(S, wall, j); return new THREE.Matrix4().compose(V3(f.pos[0], y, f.pos[2]), rotY(f.rot), V3(1, 1, 1)); };
const deckY = (S, k) => S.tier0 + S.tier * k;
const PICK_Z = 0.62;      // the carried unit stands this far out of the rack's front

/** The extra bays of the plan: the unit each picker was carrying (shaft.unitSlots' own form; world positions). */
export function pickerSlots(shaft) { if (!RICH.on) return []; const S = shaft.plan, O = shaft.origin;
  return RICH.pickers.map((p, n) => { const f = wallFrame(S, p.wall, p.j), out = [Math.sin(f.rot), Math.cos(f.rot)];
    return { position: [f.pos[0] + out[0] * PICK_Z + O[0], deckY(S, p.tier) + 0.036 + O[1], f.pos[2] + out[1] * PICK_Z + O[2]], rotationY: f.rot, tier: p.tier, side: 7 + n, bay: 0, picker: n }; }); }

/** Which of the stored are sheeted (plan: shaftunits.planBays' entries, changed in place). The carried units are never empty, never slipped. */
export function markPlan(plan, slots, WAYS) { if (!RICH.on) return; const ok = new Set(RICH.shroudWays);
  plan.forEach((b, i) => { const s = slots[i];
    if (s.picker !== undefined) { const P = RICH.pickers[s.picker]; b.empty = false; b.slip = ''; b.free = ''; b.way = P.sheet ? 0 : 1; b.dy = WAYS[b.way].dy; b.offset = 2 * b.way + h1(i * 43 + 43); if (!(b.plate > 0)) b.plate = 0.9; b.shroud = !!P.sheet; return; }
    b.shroud = !b.empty && !b.slip && !b.free && ok.has(b.way) && !(b.gen === 0 && b.num >= 398) && !(s.side < 1 && s.tier >= RICH.shroudOff[0] && s.tier <= RICH.shroudOff[1]) && h1(i * 71 + 301) < RICH.shroud[s.side === 1 ? 1 : 0]; }); }

// ---- the dust sheet --------------------------------------------------------------------------------------------------------------------------------------
// In the unit's own frame (+z the way it faces, y = 0 its foot plate). Rows: [y, half width, depth to the front, depth to the back, centre z, how square]
function sheetGeo(KIT, seed, bowed) {
  const hz = bowed ? 0.085 : 0.03, hy = bowed ? -0.05 : 0;
  // (the sheet lies over the helmet and tents over the two shoulder clamps; a cord round the chest under them and one round the knees)
  const rows = [[1.812 + hy, 0.015, 0.015, 0.015, hz, 1], [1.785 + hy, 0.105, 0.105, 0.10, hz, 1], [1.72 + hy, 0.16, 0.165, 0.15, hz, 1], [1.63 + hy, 0.178, 0.183, 0.165, hz, 1], [1.575 + hy * 0.5, 0.205, 0.172, 0.165, hz * 0.7, 0.9],
    [1.52, 0.252, 0.166, 0.185, hz * 0.3, 0.8], [1.455, 0.305, 0.17, 0.195, 0, 0.72], [1.40, 0.327, 0.19, 0.20, 0, 0.74], [1.30, 0.30, 0.176, 0.19, 0, 0.8], [1.20, 0.336, 0.205, 0.20, 0, 0.84], [0.80, 0.385, 0.215, 0.19, 0, 0.9],
    [0.55, 0.33, 0.196, 0.18, 0, 0.92], [0.45, 0.366, 0.22, 0.19, 0, 0.93], [0.34, 0.36, 0.225, 0.19, 0, 0.94]];
  const NS = 26, sub = 2, ring = [], p1 = h1(seed * 7 + 1) * 6.28, p2 = h1(seed * 7 + 2) * 6.28, p3 = h1(seed * 7 + 3) * 6.28;
  for (let r = 0; r < rows.length - 1; r++) for (let u = 0; u < sub; u++) { const t = u / sub, a = rows[r], b = rows[r + 1], e = t * t * (3 - 2 * t); ring.push(a.map((v, k) => lerp(v, b[k], k === 0 ? t : e))); }
  ring.push(rows[rows.length - 1]);
  const pos = [], idx = [];
  ring.forEach((R, ri) => { const [y, ax, zf, zb, cz, sq] = R, fold = sm(1.42, 0.5, y) * (1 - 0.6 * Math.max(1 - sm(0, 0.06, Math.abs(y - 1.30)), 1 - sm(0, 0.06, Math.abs(y - 0.55)))), last = ri === ring.length - 1;
    for (let s = 0; s < NS; s++) { const th = s / NS * Math.PI * 2, c = Math.cos(th), si = Math.sin(th);
      const k = 1 + fold * (0.055 * Math.sin(9 * th + p1 + 2.1 * y) + 0.035 * Math.sin(4 * th + p2 - 1.3 * y) + 0.02 * Math.sin(15 * th + p3 + 5 * y));
      const x = ax * Math.sign(c) * Math.pow(Math.abs(c), sq) * k, z = cz + (si > 0 ? zf : zb) * Math.sign(si) * Math.pow(Math.abs(si), sq) * k;
      pos.push(x, y + (last ? 0.028 * Math.sin(5 * th + p2) + 0.016 * Math.sin(11 * th + p1) : 0), z); } });
  for (let r = 0; r < ring.length - 1; r++) for (let s = 0; s < NS; s++) { const a = r * NS + s, b = r * NS + (s + 1) % NS, c = a + NS, d = b + NS; idx.push(a, c, b, b, c, d); }
  const g0 = new THREE.BufferGeometry(); g0.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g0.setIndex(idx); g0.computeVertexNormals();
  const g = KIT.metreUV(g0), P = g.attributes.position, col = new Float32Array(P.count * 3);
  // the cords (a dark band at the chest and at the knees) and the cloth's own unevenness ride in the vertex colours
  for (let i = 0; i < P.count; i++) { const y = P.getY(i), cord = Math.max(1 - sm(0.0, 0.016, Math.abs(y - 1.30)), 1 - sm(0.0, 0.016, Math.abs(y - 0.55))), v = lerp(1, 0.16, cord); col[i * 3] = v; col[i * 3 + 1] = v * (cord > 0.5 ? 0.9 : 1); col[i * 3 + 2] = v * (cord > 0.5 ? 0.78 : 1); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // the paper label on the chest cord, a little askew
  const tag = KIT.metreUV(new THREE.PlaneGeometry(0.062, 0.105), new THREE.Matrix4().compose(V3(0.055 * (h1(seed * 5 + 9) > 0.5 ? 1 : -1), 1.235, 0.214), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.16, 0, 0.14 * (h1(seed * 3 + 4) - 0.5) * 4)), V3(1, 1, 1)));
  const tc = new Float32Array(tag.attributes.position.count * 3); for (let i = 0; i < tc.length; i += 3) { tc[i] = 1.55; tc[i + 1] = 1.42; tc[i + 2] = 1.12; } tag.setAttribute('color', new THREE.BufferAttribute(tc, 3));
  return KIT.merge([g, tag]);
}
function clothTexture(KIT) { const w = 256, cv = document.createElement('canvas'); cv.width = cv.height = w; const g = cv.getContext('2d'), im = g.createImageData(w, w), d = im.data, n1 = KIT.valueNoise(71), n2 = KIT.valueNoise(73), n3 = KIT.valueNoise(79);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, weave = ((x & 1) ^ (y & 1)) ? 0.97 : 1.03, blot = n1(x / 37, y / 41), run = n2(x / 5, y / 90), fine = n3(x / 2.1, y / 2.1);
      const v = 150 * weave * (0.8 + 0.3 * blot) * (0.9 + 0.16 * run) * (0.94 + 0.12 * fine), st = sm(0.66, 0.9, n1(x / 19 + 9, y / 60 + 3)); d[i] = lerp(v, v * 0.62, st); d[i + 1] = lerp(v * 0.985, v * 0.55, st); d[i + 2] = lerp(v * 0.93, v * 0.42, st); d[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = KIT.canvasTex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 0.42, 1 / 0.42); return t; }

// ---- a picker: its mast (the whole height of the wall) and its carriage (where it was left) ---------------------------------------------------------------
function mastGeo(KIT, S, tiers) { const { box, bar } = KIT, Ya = S.bottom + 2, Yb = S.ceil - 0.75, H = Yb - Ya, yc = (Ya + Yb) / 2, g = [];
  for (const sx of [-1, 1]) g.push(box(0.06, H, 0.085, sx * 0.21, yc, 0.092), box(0.10, H, 0.012, sx * 0.21, yc, 0.140));      // two channel rails and their running faces
  g.push(box(0.036, H, 0.03, 0, yc, 0.07));                                                                                    // the toothed strip
  for (const k of tiers) { const y = deckY(S, k); g.push(box(0.56, 0.07, 0.05, 0, y - 0.085, 0.028), box(0.07, 0.022, 0.11, 0.30, y + 0.011, 0.06)); }      // a tie to every deck beam, and the stop flag the carriage reads
  g.push(box(0.66, 0.46, 0.44, 0, Yb + 0.05, 0.24, 0.02), bar([-0.2, Yb - 0.02, 0.36], [0.2, Yb - 0.02, 0.36], 0.11, 14), box(0.2, 0.3, 0.2, 0.36, Yb + 0.02, 0.2, 0.02));      // the drive at the head: housing, sheave, gearbox
  return KIT.merge(g); }
function carriageGeo(KIT) { const { box, bar } = KIT, st = [], rail = [], paint = [], Z0 = 0.2, Z1 = 1.26, HW = 0.66;
  // the back frame that rides the mast, its guide shoes
  for (const sx of [-1, 1]) { paint.push(box(0.07, 2.3, 0.07, sx * 0.25, 1.13, 0.175)); st.push(box(0.13, 0.16, 0.09, sx * 0.21, 0.12, 0.13), box(0.13, 0.16, 0.09, sx * 0.21, 2.1, 0.13)); }
  for (const y of [-0.02, 1.12, 2.26]) paint.push(box(0.57, 0.07, 0.06, 0, y, 0.175));
  st.push(box(0.18, 0.2, 0.12, 0, 0.42, 0.13, 0.01));                                                                           // the pinion's box on the toothed strip
  // the platform: chequer plate on two beams, braced back to the frame; toe boards
  st.push(box(2 * HW, 0.045, Z1 - Z0, 0, -0.0225, (Z0 + Z1) / 2));
  for (const sx of [-1, 1]) { paint.push(box(0.06, 0.11, Z1 - Z0, sx * (HW - 0.06), -0.10, (Z0 + Z1) / 2)); st.push(bar([sx * (HW - 0.06), -0.14, Z1 - 0.1], [sx * 0.25, -0.62, 0.19], 0.014, 8), box(0.07, 0.07, 0.07, sx * 0.25, -0.62, 0.175));
    paint.push(box(0.008, 0.10, Z1 - Z0, sx * HW, 0.05, (Z0 + Z1) / 2)); }
  paint.push(box(2 * HW, 0.10, 0.008, 0, 0.05, Z1), box(0.07, 0.7, 0.07, -0.25, -0.33, 0.175), box(0.07, 0.7, 0.07, 0.25, -0.33, 0.175));
  // the guard rail: three sides, open to the rack
  for (const sx of [-1, 1]) { for (const z of [Z0 + 0.05, Z1 - 0.02]) rail.push(bar([sx * (HW - 0.02), 0, z], [sx * (HW - 0.02), 1.08, z], 0.017, 8)); rail.push(bar([sx * (HW - 0.02), 1.08, Z0 + 0.05], [sx * (HW - 0.02), 1.08, Z1 - 0.02], 0.017, 8), bar([sx * (HW - 0.02), 0.56, Z0 + 0.05], [sx * (HW - 0.02), 0.56, Z1 - 0.02], 0.012, 8)); }
  rail.push(bar([-(HW - 0.02), 1.08, Z1 - 0.02], [HW - 0.02, 1.08, Z1 - 0.02], 0.017, 8), bar([-(HW - 0.02), 0.56, Z1 - 0.02], [HW - 0.02, 0.56, Z1 - 0.02], 0.012, 8));
  // the pendant on its stalk, the foot plate the cradle stands on, two ratchet straps' winders on the frame
  st.push(bar([0.52, 0, Z0 + 0.12], [0.52, 1.02, Z0 + 0.12], 0.012, 6), box(0.10, 0.16, 0.06, 0.52, 1.08, Z0 + 0.12, 0.008), box(0.72, 0.035, 0.95, 0, 0.0175, PICK_Z - 0.02), box(0.06, 0.06, 0.05, -0.30, 1.45, 0.215), box(0.06, 0.06, 0.05, 0.30, 1.45, 0.215));
  return { steel: KIT.merge(st), rail: KIT.merge(rail), paint: KIT.merge(paint) }; }
function paintTexture(KIT) { const w = 256, cv = document.createElement('canvas'); cv.width = cv.height = w; const g = cv.getContext('2d'), im = g.createImageData(w, w), d = im.data, n1 = KIT.valueNoise(83), n2 = KIT.valueNoise(89), n3 = KIT.valueNoise(97);
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, chip = sm(0.6, 0.68, 0.6 * n1(x / 13, y / 17) + 0.4 * n2(x / 3.1, y / 3.1)), rust = sm(0.5, 0.8, n3(x / 9, y / 31)) * chip, k = 0.82 + 0.3 * n2(x / 5, y / 47);
      const c = [168 * k, 124 * k, 22 * k], s = [58, 60, 64], r = [92, 44, 18]; for (let q = 0; q < 3; q++) d[i + q] = lerp(lerp(c[q], s[q], chip), r[q], rust * 0.8); d[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = KIT.canvasTex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 0.5, 1 / 0.5); return t; }

// ---- a cable trunk: one tier of it (Y = 0 the deck) -----------------------------------------------------------------------------------------------------------
function trunkGeo(KIT, S, seed) { const { box, bar, metreUV } = KIT, cab = [], st = [], T = S.tier;
  const tube = (pts, r) => metreUV(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), false, 'centripetal', 0.5), 10, r, 6, false));
  [[-0.034, 0.013], [0.004, 0.018], [0.04, 0.010]].forEach(([x, r], q) => { const w = (h1(seed * 11 + q) - 0.5) * 0.022; cab.push(tube([[x, 0, 0.02 + r], [x + w, 0.55, 0.022 + r], [x - w * 0.6, 1.3, 0.02 + r], [x + w * 0.8, 2.05, 0.023 + r], [x, T, 0.02 + r]], r)); });
  for (const y of [0.9, 2.0]) st.push(box(0.14, 0.03, 0.05, 0, y, 0.03, 0.004));
  st.push(box(0.17, 0.14, 0.07, 0, -0.085, 0.035, 0.006), bar([0.085, -0.06, 0.03], [0.62, -0.06, 0.03], 0.009, 6), bar([-0.085, -0.10, 0.03], [-0.48, -0.10, 0.03], 0.007, 6));
  return { cab: KIT.merge(cab), steel: KIT.merge(st) }; }

// ---- the concrete: laid over wellShade's patch (its varyings and its noise are there) ---------------------------------------------------------------------------
function stain(mat) { if (!mat || mat.userData.wellRich) return; mat.userData.wellRich = true; const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey;
  mat.onBeforeCompile = (shader, r) => { if (prev) prev.call(mat, shader, r); const at = '#include <metalnessmap_fragment>'; if (!shader.fragmentShader.includes(at) || !shader.fragmentShader.includes('wellN3')) return;
    shader.fragmentShader = shader.fragmentShader.replace(at, at + /* glsl */`
{ vec3 richL = vWellW - uWellO; if (abs(vWellUp) < 0.5 && richL.z < 12.02) {      // (the well's own walls: not the corridor behind the door)
    float richH = richL.x + richL.z, richV = richL.y;
    // water that has run down it for years, darker and smoother where it still runs; lime under the ring beams
    float richRun = smoothstep(0.52, 0.80, wellN3(vec3(richH * 2.7, richV * 0.055, 1.7))) * (0.45 + 0.55 * wellN3(vec3(richH * 13.0, richV * 0.45, 4.0)));
    float richLime = smoothstep(0.66, 0.9, wellN3(vec3(richH * 1.4 + 31.0, richV * 0.12 + 7.0, 9.0))) * wellN3(vec3(richH * 21.0, richV * 1.1, 2.0));
    // the formwork: a joint every 0.9 m, a tie hole every 1.2 m along it, rust under each hole
    float richJ = 1.0 - smoothstep(0.003, 0.009, abs(fract(richV / 0.9 + 0.5) - 0.5) * 0.9);
    vec2 richC = vec2((fract(richH / 1.2) - 0.5) * 1.2, (fract(richV / 0.9) - 0.5) * 0.9); float richHole = 1.0 - smoothstep(0.016, 0.024, length(richC));
    float richRust = (1.0 - smoothstep(0.008, 0.03, abs(richC.x))) * smoothstep(-0.40, -0.02, richC.y) * step(richC.y, 0.0) * wellN3(vec3(floor(richH / 1.2) * 3.1, floor(richV / 0.9) * 1.7, 5.0));
    diffuseColor.rgb *= (1.0 - 0.42 * richRun) * (1.0 - 0.3 * richJ) * (1.0 - 0.85 * richHole); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.50, 0.47), 0.3 * richLime);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.10, 0.05), 0.55 * richRust); roughnessFactor = mix(roughnessFactor, 0.38, 0.6 * richRun); } }`); };
  mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + ':rich'; mat.needsUpdate = true; }

/** Called by shaftunits.dressWell after the cradles are built. M: its materials (cradle, rubber, jaw ...); plan / slots: the bays (with the pickers' extra ones). */
export function enrichWell(shaft, { KIT, M, plan, slots, wellShade }) {
  if (!RICH.on) return null; const S = shaft.plan, O = shaft.origin, t00 = performance.now(), group = new THREE.Group(); group.name = 'shaft-rich'; shaft.group.add(group);
  const tiers = []; for (let k = Math.ceil((S.bottom + 30 - S.tier0) / S.tier); deckY(S, k) < S.ceil - 3; k++) tiers.push(k);
  const put = (geo, mat, mats, name, cast = false) => { if (!mats.length) return null; const m = KIT.instanced(geo, mat, mats, { cast, receive: true }); m.name = name; group.add(m); return m; };
  const count = { sheets: 0, pickers: 0, trunks: 0, ice: 0 };
  // ---- the sheets
  { const cloth = wellShade(new THREE.MeshStandardMaterial({ map: clothTexture(KIT), vertexColors: true, color: new THREE.Color(0.86, 0.85, 0.80), roughness: 0.97, metalness: 0, side: THREE.DoubleSide }), { dust: 1 });
    const kinds = [[], [], []]; plan.forEach((b, i) => { if (!b.shroud) return; const sl = slots[i], k = b.way === 1 ? 2 : (h1(i * 83 + 5) < 0.5 ? 0 : 1);
      kinds[k].push(new THREE.Matrix4().compose(V3(sl.position[0] - O[0], sl.position[1] - O[1] + b.dy, sl.position[2] - O[2]), rotY(sl.rotationY + (h1(i * 89 + 7) - 0.5) * 0.12), V3(1, 0.985 + 0.03 * h1(i * 97 + 3), 1))); count.sheets++; });
    kinds.forEach((ms, k) => put(sheetGeo(KIT, 3 + k * 5, k === 2), cloth, ms, 'rich-sheets-' + k)); }
  // ---- the pickers
  { const paint = wellShade(new THREE.MeshStandardMaterial({ map: paintTexture(KIT), roughness: 0.72, metalness: 0.25 }), { dust: 0.6 }), C = carriageGeo(KIT), mast = mastGeo(KIT, S, tiers);
    put(mast, M.cradle, RICH.pickers.map(p => wallM(S, p.wall, p.j, 0)), 'rich-masts', true);
    const cm = RICH.pickers.map(p => wallM(S, p.wall, p.j, deckY(S, p.tier))); put(C.steel, M.plate || M.cradle, cm, 'rich-carriage-steel', true); put(C.rail, M.cradle, cm, 'rich-carriage-rail', true); put(C.paint, paint, cm, 'rich-carriage-paint', true); count.pickers = cm.length; }
  // ---- the trunks: every tier of some post lines (never the picker's own line)
  { const lines = []; for (const j of RICH.trunks.left) lines.push([-1, j]); for (const j of RICH.trunks.right) lines.push([1, j]); for (const j of RICH.trunks.far) lines.push([0, j]);
    const free = lines.filter(([w, j]) => !RICH.pickers.some(p => p.wall === w && p.j === j)), ms = [[], []];
    free.forEach(([w, j], q) => { for (const k of tiers) ms[(q + k) & 1].push(wallM(S, w, j, deckY(S, k))); }); count.trunks = free.length;
    [0, 1].forEach(v => { const T = trunkGeo(KIT, S, 5 + v * 9); put(T.cab, M.rubber, ms[v], 'rich-trunk-cables-' + v); put(T.steel, M.cradle, ms[v], 'rich-trunk-boxes-' + v); }); }
  // ---- the cold: icicles under the deck beams of the tiers the lamp reaches, and under the gangway's two side beams (from 3 m behind its lip)
  { const ice = wellShade(new THREE.MeshStandardMaterial({ color: new THREE.Color(0.78, 0.87, 0.96), roughness: 0.12, metalness: 0, transparent: true, opacity: 0.66, depthWrite: false }), { dust: 0 });
    const cone = new THREE.ConeGeometry(0.5, 1, 6, 2, true); cone.rotateX(Math.PI); cone.translate(0, -0.5, 0); const geo = KIT.metreUV(cone), ms = [], Lz = S.zDoor - S.zFar, zc = (S.zFar + S.zDoor) / 2;
    const one = (x, y, z, n) => { const l = 0.035 + 0.27 * Math.pow(h1(n * 3 + 1), 2.2), w = 0.008 + 0.018 * l / 0.3 + 0.006 * h1(n * 3 + 2); ms.push(new THREE.Matrix4().compose(V3(x, y, z), rotY(h1(n) * 6.28), V3(w, l, w))); };
    const along = (len, per, seed, f) => { const n = Math.floor(len * per); for (let i = 0; i < n; i++) { const u = (i + h1(seed + i * 7)) / n, cl = h1(seed + Math.floor(u * len / 0.8) * 13); if (cl < 0.5 || h1(seed + i * 5 + 3) < 0.35) continue; f((u - 0.5) * len, seed + i * 17); } };
    for (let k = RICH.ice[0]; k <= RICH.ice[1]; k++) { if (k >= RICH.iceOff[0] && k <= RICH.iceOff[1]) continue; const y = deckY(S, k) - 0.17, near = 1 - 0.07 * Math.abs(k);
      for (const s of [-1, 1]) along(S.bays * S.pitch + 0.5, RICH.ice[2] * near, 1000 + k * 37 + s * 11, (a, n) => one(s * (S.hw - S.rack + 0.035) + (h1(n + 1) - 0.5) * 0.04, y, zc + a, n));
      along(S.farBays * S.pitch + 0.3, RICH.ice[2] * near, 5000 + k * 41, (a, n) => one(a, y, S.zFar + S.rack - 0.035 + (h1(n + 1) - 0.5) * 0.04, n)); }
    const G = S.gang; for (const s of [-1, 1]) if (RICH.iceGang > 0) { const z0 = RICH.iceGang, len = G.len - 0.4 - z0; along(len, 3.2, 9000 + s * 7, (a, n) => one(s * (G.hw + 0.04) + (h1(n + 1) - 0.5) * 0.1, -0.252, z0 + len / 2 + a, n)); }
    count.ice = ms.length; const m = put(geo, ice, ms, 'rich-ice'); if (m) m.renderOrder = 2; }
  // ---- the concrete
  if (RICH.stain) for (const k of ['wall', 'rib']) stain(shaft.materials[k]);
  console.log(`[shaftrich] the well enriched in ${Math.round(performance.now() - t00)} ms: ${count.sheets} sheeted, ${count.pickers} pickers, ${count.trunks} trunk lines, ${count.ice} icicles`);
  return { group, count };
}
