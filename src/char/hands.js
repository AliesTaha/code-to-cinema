// hands.js (v11 jaw jawhands): THE HANDS OF THE SEVEN NAMED UNITS, BUILT. The stock figure's hand was three glossy lumps a finger between woven balls and a blank
//   mitten for a back. Here every phalanx of the four candidates and of the three black units is a made part: an enamel body 0.6 mm under the stock surface with a
//   rim at each boot, a matt PAD on its palm side standing at the stock surface (on the last one fine ridges in a whorl, each unit its own), a tendon CABLE in a
//   channel down its back that goes under the boots at each joint, a steel PIN through each joint whose two heads sit in round cheeks on the boot, a black GLASS
//   window on the back of the last phalanx that mirrors the unit's own screen, a part mark on the first; and the back of the hand (the stock shell's own shape
//   and normals, split fine): four tendon covers, a hatch with two screws, L or R, drawn by the shader. The black units' hands are another make: gun-metal, satin, the backs a size fuller, knurled steel caps on the knuckles.
//
//   import { dressHands } from '/src/char/hands.js';   dressHands(F);          // once, after the four and the three black units exist (src/film/film.js: ONE line)
//   dressUnit({ id, rig, look }, { kind: 'white' | 'black' })                  // one unit (the lab page); returns its handle (also left on the actor as .hands)
//
// WHAT DOES NOT MOVE (the brief's item 4). Nothing of the rig is touched: bones, rig.handPoint, the fingertip balls. The new surface is MEASURED from the stock one:
//   each stock lump is sampled by rays from its own centre line (a capsule map), the samples are smoothed (they carry the stock mesh's facets) and the made part
//   is cut out of that blank INWARDS, so every pad lies on the stock surface (within the smoothing: lab/v11/fix/jawhands/README.md has the numbers) and nothing
//   stands outside it but the pin cheeks (0.15 mm over the boot's two sides) and, on the black units, the fuller backs (0.25 mm) and the knuckle caps (0.7 mm,
//   on the backs of the joints). The back of the hand is the stock shell's own shape. No palm-side point is outside the stock surface by more than 0.07 mm.
// ROUND 2 (30 Nov, after two watchers; lab/v11/fix/jawhands/README.md, its first section):
//   THE THUMB'S END. The stock thumb ends in a point, and made as it was (rim, pad's seam and glass all running to that point) it read as a pen's nib. The blank of a
//   thumb's last phalanx is now the stock lump cut by the rig's own thumb-tip ball (pose.js handPoint 'thumbTip'), its back's shoulder rounded, and it wears its pad as a
//   thimble: the enamel ends in a blunt line across the thumb 3 mm from the end. Nothing stands outside the stock lump; the ball's centre and the pad point did not move.
//   THE STOCK'S WEAR. The shell's program wears the enamel by two numbers the look bakes on the stock mesh (occlusion, curvature). The made parts now carry the stock
//   hand's own, read where each made point lies on the stock surface (the candidates' make; the black make is as it was): the fingers are the worn cream they were.
//   THE PADS of the candidates are pale (two thirds of the enamel's colour) and matt. ITEM 7's lamp and its switch are taken out.
// WHAT THE SCENES' OWN MEASURING SEES. src/film/bodymesh.js (blockscene, cellscene, coming) measures hands on shoulders against the skinned meshes under rig.root.
//   (1) The stock hand's triangles are NOT deleted: each of the seven gets its own BufferGeometry (the vertex buffers and one re-ordered index are shared with
//   nobody but the seven: the crowd, the vault and the well draw another geometry and are untouched) whose index keeps every triangle, the hands' last, and whose
//   draw range ends before them. So partPoints / partTris give exactly the points and triangles they gave. (2) The new hands hang under a holder whose traverse()
//   does nothing: no walk over rig.root finds them (bodymesh, a later look, a counter), and the scenes' solved contacts are the same numbers as before. The renderer
//   does not use traverse(): it draws them, hides them with rig.root and casts their shadows.
// TWO DRAW CALLS A UNIT AT MOST: it is one (both hands are one skinned mesh with rigid weights).
// LEVELS OF DETAIL, in one geometry: the index holds three meshes one after another (macro, near, far) and the draw range is set for each draw from how many pixels
//   a millimetre of the nearer hand covers in THAT view (onBeforeRender, onBeforeShadow: nothing is kept from frame to frame). A light's shadow map is drawn with
//   the level the picture draws: the caster is the very mesh that is seen.
// THE PAD GIVES (item 5): when a finger is in the typing hand's pose with its key going down (pose.js typingHand: the press is read back from the three joint
//   angles, a pure function of the pose) the pad's vertices that would stand within the give of the key's plane are laid on that plane (vertex shader, bind space).
// Everything is a pure function of the pose and of the view. No texture, no file: geometry and shading are made here.
import * as THREE from 'three';
import { patchAndroidMaterial } from './androidlook.js';
import { UHD } from '../engine/uhd.js';

const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'], DEG = Math.PI / 180, TAU = 2 * Math.PI;
/** Every number of the make (millimetres unless said). ?k={"hands":{...}} on the film page and k=<json> on the lab page override any of them before the first build. */
export const HANDS = {
  inset: 0.6,            // the enamel body lies this far under the stock surface; pads and rims stand AT the stock surface
  rim: [1.5, 2.0],       // the rim at a boot: flat this far from the boot line, down to the body by here
  padGap: 2.6,           // a pad begins this far from a boot line
  padRamp: 0.5,          // width of the pad's shoulder
  padHalf: 62,           // half angle of the pads of the first and second phalanx (degrees round the finger from the palm line)
  capAngle: 78, capTilt: 33,      // the last phalanx's pad: a cap of this half angle round a direction tilted this far from the palm towards the tip
  nail: [0.40, 0.88, 0.40, 1.5],  // the glass: from / to (share of the back's visible length), half width (share of the finger's radius), corner radius
  nailDeep: 0.12,        // the glass lies this far under the body
  chan: [0.8, 0.75, 0.5],         // the cable's channel: half width, depth under the body, the cable's radius
  cheek: [0.15, 26, 28.5, 1.9],   // pin cheeks: height over the boot, half angle of the flat, of the chamfer's foot (degrees), radius of the pin's head
  knuckle: [0.7, 31, 34.5, 26],    // black units' knuckle caps: height over the boot, half angles, tilt back from the back of the finger (degrees)
  fuller: 0.25,          // black units: the back of each phalanx stands this far over the stock surface
  rib: [0.15, 2.3],      // tendon covers on the back of the hand: height, half width
  give: 0.8,             // the pad gives this much under a key that is down
  lodPx: [5.0, 0.7],     // pixels a millimetre: above the first the macro mesh, above the second the near one, else the far one
  dome: [10.5, 1.0, 1.2, 3.2],    // the thumb's last phalanx ends on the rig's own thumb-tip ball (assets/characters/pose.js handPoint 'thumbTip'): its radius, how far short of the bone's end it ends, the fillet where it meets the flank on the pad's side and on the back; null = the stock's point
  thimble: 3.0,          // the domed thumb: its pad is carried over the end and this far up the back from the end, so that the enamel ends in a blunt line across the thumb
  // the pads: colour (linear), roughness [of the pad, less on a ridge's crest], reflectance. The candidates' are a pale warm elastomer, two thirds of the enamel's own colour (0.70, 0.68, 0.62 where
  // it has yellowed) and dead matt (round 2: at 0.105 and a roughness of 0.72 a hand seen palm first read as a dark hand, and an open palm as the darkest thing in its frame)
  // bake: how much of what the look had baked on the STOCK hand the made parts carry (its occlusion and its curvature, read where each made point lies on the stock surface). The shell's
  // program wears the enamel by those two: between the fingers it is soiled and takes less ambient light, on the fingers' tight curves it is scuffed dull. Round 1's parts carried
  // only their own rims' numbers and came out as new: glossy bands between black boots where the stock fingers had been worn cream (round 2: 'steel rings').
  white: { pad: [0.49, 0.455, 0.40], padRough: [0.9, 0.06], padF0: 0.03, bake: 1.0 },
  // the black units' make (the reviewer's point 3: these are the numbers the package jawshell finishes the body beside)
  black: { body: [0.11, 0.115, 0.125], metal: 0.9, rough: 0.42, coat: 0.0, pad: [0.018, 0.018, 0.02], padRough: [0.72, 0.14], padF0: 0.035, bake: 0.0, steel: [0.56, 0.57, 0.59] },
};
const hash1 = n => { let h = Math.imul(n | 0, 0x9E3779B1) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x85EBCA6B) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const sdBox = (x, y, hx, hy, r) => { const qx = Math.abs(x) - hx + r, qy = Math.abs(y) - hy + r; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const nameOf = b => b.name.replace(/^mixamorig:?/, '');

// ------------------------------------------------------------------------------------------------------------------------------------------------------
// 1. The stock hand, read once from the units' shared shell (bind pose): which bone carries each vertex, the fifteen lumps a hand, the balls of the joints
// ------------------------------------------------------------------------------------------------------------------------------------------------------
const DOM = new WeakMap();
/** The bone that carries each vertex of a skinned geometry most (cached per geometry). */
function dominantOf(g) { let d = DOM.get(g); if (d) return d; const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = g.attributes.position.count; d = new Uint16Array(n);
  for (let i = 0; i < n; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } } d[i] = best; }
  DOM.set(g, d); return d; }
const HAND_RE = /^(Left|Right)Hand((Thumb|Index|Middle|Ring|Pinky)[123])?$/;
const BASES = new WeakMap();
function analyse(rig) {
  const mesh = rig.surface, g = mesh.geometry.userData.cutFrom || mesh.geometry; let base = BASES.get(g); if (base) return base;
  const sk = mesh.skeleton, B = mesh.bindMatrix, bones = {}, inv = new THREE.Matrix4(), v = new THREE.Vector3();
  sk.bones.forEach((b, i) => { inv.copy(sk.boneInverses[i]).invert(); v.setFromMatrixPosition(inv); bones[nameOf(b)] = { i, p: [v.x, v.y, v.z] }; });
  const P = g.attributes.position, I = g.index, BK = g.attributes.aBake || null, dom = dominantOf(g), lumps = new Map(), handTris = { L: [], R: [] };      // (BK: what the look baked on the stock shell; its x is the occlusion)
  const pt = i => { v.fromBufferAttribute(P, i).applyMatrix4(B); return [v.x, v.y, v.z]; };
  for (let t = 0; t < I.count; t += 3) { const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2), d = dom[a]; if (dom[b] !== d || dom[c] !== d) continue; const nm = nameOf(sk.bones[d]), m = HAND_RE.exec(nm); if (!m) continue;
    if (!m[2]) handTris[m[1] === 'Left' ? 'L' : 'R'].push(a, b, c); else { let L = lumps.get(nm); if (!L) lumps.set(nm, L = []); L.push(a, b, c); } }
  // the balls of the joint mesh: a sphere round each finger joint; the knuckle's ball is part of the palm and is fitted
  const jm = rig.joints, jg = jm.geometry, jd = dominantOf(jg), JP = jg.attributes.position, jb = jm.skeleton.bones, ballR = {}, palmPts = { L: [], R: [] };
  { const sum = {}, cnt = {}; for (let i = 0; i < JP.count; i++) { const nm = nameOf(jb[jd[i]]), m = HAND_RE.exec(nm); if (!m) continue; v.fromBufferAttribute(JP, i).applyMatrix4(jm.bindMatrix);
      if (!m[2]) { palmPts[m[1] === 'Left' ? 'L' : 'R'].push(v.x, v.y, v.z); continue; } const c = bones[nm].p; sum[nm] = (sum[nm] || 0) + Math.hypot(v.x - c[0], v.y - c[1], v.z - c[2]); cnt[nm] = (cnt[nm] || 0) + 1; }
    for (const nm in sum) ballR[nm] = sum[nm] / cnt[nm] * 1000; }
  // A lump is one closed capsule. The model file also carries a STRAY BALL inside the right middle finger's last joint, on the shell's own bones (its triangles fall to
  // RightHandMiddle2 and RightHandMiddle3). assets/characters/pose.js takes it out of every rig it makes (removeStrayKnuckle), so in the film this changes nothing; it is
  // here for a rig that was not made there (the lab's node tools read the file itself): of the pieces a bone carries only the largest is the phalanx.
  const largest = idx => { const key = new Map(), par = [], find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
    const vid = idx.map(i => { v.fromBufferAttribute(P, i); const k = Math.round(v.x * 2e5) + ',' + Math.round(v.y * 2e5) + ',' + Math.round(v.z * 2e5); let j = key.get(k); if (j === undefined) { j = par.length; key.set(k, j); par.push(j); } return j; });
    for (let t = 0; t < vid.length; t += 3) { const a = find(vid[t]); par[find(vid[t + 1])] = a; par[find(vid[t + 2])] = a; }
    const cnt = new Map(); for (let t = 0; t < vid.length; t += 3) { const r = find(vid[t]); cnt.set(r, (cnt.get(r) || 0) + 1); }
    if (cnt.size < 2) return idx; let best = -1, bn = 0; for (const [r, n] of cnt) if (n > bn) { bn = n; best = r; }
    const out = []; for (let t = 0; t < vid.length; t += 3) if (find(vid[t]) === best) out.push(idx[t], idx[t + 1], idx[t + 2]); out.pieces = cnt.size; out.dropped = (idx.length - out.length) / 3; return out; };
  const fitBall = (pts, c0, rad) => { const M = Array.from({ length: 4 }, () => new Float64Array(5)); let n = 0;      // |p|^2 = 2 p.c + (r^2 - |c|^2), least squares, about c0
    for (let i = 0; i < pts.length; i += 3) { const x = pts[i] - c0[0], y = pts[i + 1] - c0[1], z = pts[i + 2] - c0[2], d2 = x * x + y * y + z * z; if (d2 > rad * rad) continue; const r = [2 * x, 2 * y, 2 * z, 1, d2]; for (let a = 0; a < 4; a++) for (let b = 0; b < 5; b++) M[a][b] += r[a] * r[b]; n++; }
    if (n < 24) return null;
    for (let a = 0; a < 4; a++) { let pv = a; for (let b = a + 1; b < 4; b++) if (Math.abs(M[b][a]) > Math.abs(M[pv][a])) pv = b; [M[a], M[pv]] = [M[pv], M[a]]; if (Math.abs(M[a][a]) < 1e-18) return null; for (let b = 0; b < 4; b++) if (b !== a) { const f = M[b][a] / M[a][a]; for (let k = a; k < 5; k++) M[b][k] -= f * M[a][k]; } }
    const c = [M[0][4] / M[0][0], M[1][4] / M[1][1], M[2][4] / M[2][2]], r2 = M[3][4] / M[3][3] + c[0] * c[0] + c[1] * c[1] + c[2] * c[2]; return r2 > 0 ? { c: [c[0] + c0[0], c[1] + c0[1], c[2] + c0[2]], r: Math.sqrt(r2) * 1000, n } : null; };
  const sides = {};
  for (const side of ['L', 'R']) { const S = side === 'L' ? 'Left' : 'Right', chir = side === 'L' ? 1 : -1, fingers = {}, wrist = bones[S + 'Hand'].p;
    FINGERS.forEach((F, f) => { fingers[F] = [1, 2, 3].map(k => { const nm = `${S}Hand${F}${k}`, a = bones[nm].p, nx = bones[`${S}Hand${F}${k + 1}`].p, eu = unit(sub(nx, a)), len = Math.hypot(nx[0] - a[0], nx[1] - a[1], nx[2] - a[2]) * 1000;
        let ep = F === 'Thumb' ? [0.129 * chir, -0.580, -0.804] : [0, -1, 0]; const d = dot(ep, eu); ep = unit([ep[0] - d * eu[0], ep[1] - d * eu[1], ep[2] - d * eu[2]]); const el = cross(eu, ep).map(x => x * chir);
        const loc = p => { const q = sub(p, a); return [dot(q, eu) * 1000, dot(q, ep) * 1000, dot(q, el) * 1000]; };
        const idx = largest(lumps.get(nm) || []), T = new Float64Array(idx.length * 3), O = new Float32Array(idx.length * 2); for (let i = 0; i < idx.length; i++) { const q = loc(pt(idx[i])); T[i * 3] = q[0]; T[i * 3 + 1] = q[1]; T[i * 3 + 2] = q[2]; if (BK) { O[i * 2] = BK.getX(idx[i]); O[i * 2 + 1] = BK.getY(idx[i]); } }
        let ballA = null, ballB = null;
        if (ballR[nm]) ballA = { c: [0, 0, 0], r: ballR[nm] }; else if (k === 1) { const fb = fitBall(palmPts[side], a, 0.0165); if (fb && fb.r > 7 && fb.r < 20) ballA = { c: loc(fb.c), r: fb.r }; }
        const nb = `${S}Hand${F}${k + 1}`; if (k < 3 && ballR[nb]) ballB = { c: [len, 0, 0], r: ballR[nb] };
        return { name: nm, bi: bones[nm].i, a, eu, ep, el, len, T, O, ballA, ballB, k, f, F, side, chir, slot: (side === 'L' ? 0 : 5) + f, stray: idx.dropped || 0 }; }); });
    const hi = handTris[side], HT = new Float64Array(hi.length * 3), HO = new Float32Array(hi.length * 2); for (let i = 0; i < hi.length; i++) { const q = pt(hi[i]); HT[i * 3] = q[0]; HT[i * 3 + 1] = q[1]; HT[i * 3 + 2] = q[2]; if (BK) { HO[i * 2] = BK.getX(hi[i]); HO[i * 2 + 1] = BK.getY(hi[i]); } }
    sides[side] = { side, S, chir, wrist, bi: bones[S + 'Hand'].i, fingers, HT, HO }; }
  base = { bones, sides, geo: {}, source: g, baked: !!BK }; BASES.set(g, base); return base;
}

// ------------------------------------------------------------------------------------------------------------------------------------------------------
// 2. The blank: a stock lump as a radius over a capsule map (rays from its own centre line: a half sphere at each end, a cylinder between), smoothed
// ------------------------------------------------------------------------------------------------------------------------------------------------------
function sampleLump(ph) {
  if (ph.S) return ph.S; const T = ph.T, OB = ph.O, nt = T.length / 9; let u0 = 1e9, u1 = -1e9; for (let i = 0; i < T.length; i += 3) { u0 = Math.min(u0, T[i]); u1 = Math.max(u1, T[i]); }
  const cen = (uc, half) => { let y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9, n = 0; for (let i = 0; i < T.length; i += 3) if (Math.abs(T[i] - uc) < half) { y0 = Math.min(y0, T[i + 1]); y1 = Math.max(y1, T[i + 1]); z0 = Math.min(z0, T[i + 2]); z1 = Math.max(z1, T[i + 2]); n++; } return n > 5 ? [(y0 + y1) / 2, (z0 + z1) / 2, (y1 - y0 + z1 - z0) / 4] : null; };
  const mid = cen((u0 + u1) / 2, (u1 - u0) * 0.2), rho = Math.min(0.5 * mid[2], 0.3 * (u1 - u0)), cA = cen(u0 + rho, 1.8) || mid, cB = cen(u1 - rho, 1.8) || mid;
  const A = [u0 + rho, cA[0], cA[1]], Bp = [u1 - rho, cB[0], cB[1]], w = unit(sub(Bp, A)), Lc = Math.hypot(Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]);
  const p = unit([0 - w[1] * w[0], 1 - w[1] * w[1], 0 - w[1] * w[2]]), l = cross(w, p), qa = rho * Math.PI / 2, V = 2 * qa + Lc;
  // triangles by the angle round the centre line
  const NB = 48, bins = Array.from({ length: NB }, () => []), all = [];
  for (let t = 0; t < nt; t++) { const th = []; let wide = false; for (let k = 0; k < 3; k++) { const r = [T[t * 9 + k * 3] - A[0], T[t * 9 + k * 3 + 1] - A[1], T[t * 9 + k * 3 + 2] - A[2]], x = dot(r, w), pe = [r[0] - x * w[0], r[1] - x * w[1], r[2] - x * w[2]]; if (Math.hypot(pe[0], pe[1], pe[2]) < 0.6) wide = true; th.push(Math.atan2(dot(pe, l), dot(pe, p))); }
    if (!wide) { th.sort((a, b) => a - b); const gaps = [th[1] - th[0], th[2] - th[1], th[0] + TAU - th[2]], gi = gaps.indexOf(Math.max(...gaps)), arc = TAU - gaps[gi]; if (arc > 2.6) wide = true; else { const start = th[(gi + 1) % 3], b0 = Math.floor((start / TAU + 1) * NB) - 1, nb = Math.ceil(arc / TAU * NB) + 2; for (let b = 0; b <= nb; b++) bins[((b0 + b) % NB + NB) % NB].push(t); } }
    if (wide) all.push(t); }
  // (the first wall a ray meets: every lump is a closed capsule, and a ray from its own centre line meets one wall)
  let hitO = 0, hitC = 0; const ray = (o, d, list) => { let best = Infinity;
    for (let s = 0; s < 2; s++) { const L = s ? all : list; if (!L) continue; for (let q = 0; q < L.length; q++) { const t = L[q] * 9, ax = T[t], ay = T[t + 1], az = T[t + 2], e1x = T[t + 3] - ax, e1y = T[t + 4] - ay, e1z = T[t + 5] - az, e2x = T[t + 6] - ax, e2y = T[t + 7] - ay, e2z = T[t + 8] - az;
        const px = d[1] * e2z - d[2] * e2y, py = d[2] * e2x - d[0] * e2z, pz = d[0] * e2y - d[1] * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue; const id = 1 / det, tx = o[0] - ax, ty = o[1] - ay, tz = o[2] - az, uu = (tx * px + ty * py + tz * pz) * id; if (uu < -1e-7 || uu > 1 + 1e-7) continue;
        const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, vv = (d[0] * qx + d[1] * qy + d[2] * qz) * id; if (vv < -1e-7 || uu + vv > 1 + 1e-7) continue; const tt = (e2x * qx + e2y * qy + e2z * qz) * id; if (tt > 1e-6 && tt < best) { best = tt; if (OB) { const k6 = L[q] * 6, w0 = 1 - uu - vv; hitO = OB[k6] * w0 + OB[k6 + 2] * uu + OB[k6 + 4] * vv; hitC = OB[k6 + 1] * w0 + OB[k6 + 3] * uu + OB[k6 + 5] * vv; } } } }
    return best; };
  const frame = (v, th) => { const c = Math.cos(th), s = Math.sin(th), rad = [c * p[0] + s * l[0], c * p[1] + s * l[1], c * p[2] + s * l[2]];
    if (v <= qa) { const f = v / rho, cf = Math.cos(f), sf = Math.sin(f); return { o: A, d: [-cf * w[0] + sf * rad[0], -cf * w[1] + sf * rad[1], -cf * w[2] + sf * rad[2]] }; }
    if (v <= qa + Lc) { const x = v - qa; return { o: [A[0] + x * w[0], A[1] + x * w[1], A[2] + x * w[2]], d: rad }; }
    const f = Math.min((v - qa - Lc) / rho, Math.PI / 2), cf = Math.cos(f), sf = Math.sin(f); return { o: Bp, d: [sf * w[0] + cf * rad[0], sf * w[1] + cf * rad[1], sf * w[2] + cf * rad[2]] }; };
  const NV = Math.max(8, Math.ceil(V / 0.5) + 1), NT = 96, dv = V / (NV - 1), R = new Float32Array(NV * NT), OC = new Float32Array(NV * NT), CC = new Float32Array(NV * NT); let miss = 0;
  for (let i = 0; i < NV; i++) for (let j = 0; j < NT; j++) { const th = (j / NT) * TAU - Math.PI, f = frame(i * dv, th), pole = i === 0 || i === NV - 1; if (pole && j > 0) { R[i * NT + j] = R[i * NT]; OC[i * NT + j] = OC[i * NT]; CC[i * NT + j] = CC[i * NT]; continue; }
    let r = ray(f.o, f.d, pole ? null : bins[Math.floor(((th / TAU + 1) % 1) * NB) % NB]); if (pole && !(r < 1e9)) r = ray(f.o, f.d, [...Array(nt).keys()]); if (!(r < 1e9)) { r = NaN; miss++; hitO = 0; hitC = 0; } R[i * NT + j] = r; OC[i * NT + j] = hitO; CC[i * NT + j] = hitC; }
  if (miss) for (let pass = 0; pass < 6 && miss; pass++) { miss = 0; for (let i = 0; i < NV; i++) for (let j = 0; j < NT; j++) { if (!Number.isNaN(R[i * NT + j])) continue; let s = 0, n = 0; for (const [di, dj] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const ii = i + di, jj = (j + dj + NT) % NT; if (ii < 0 || ii >= NV) continue; const x = R[ii * NT + jj]; if (!Number.isNaN(x)) { s += x; n++; } } if (n) R[i * NT + j] = s / n; else miss++; } }
  // the stock mesh's facets go: one binomial pass each way (a circle about its own centre is a constant here: smoothing does not shrink it)
  { const Q = new Float32Array(R.length); for (let i = 0; i < NV; i++) for (let j = 0; j < NT; j++) Q[i * NT + j] = 0.25 * R[i * NT + (j + NT - 1) % NT] + 0.5 * R[i * NT + j] + 0.25 * R[i * NT + (j + 1) % NT];
    for (let i = 0; i < NV; i++) for (let j = 0; j < NT; j++) { const a = Q[Math.max(i - 1, 0) * NT + j], b = Q[i * NT + j], c = Q[Math.min(i + 1, NV - 1) * NT + j]; R[i * NT + j] = i === 0 || i === NV - 1 ? b : 0.25 * a + 0.5 * b + 0.25 * c; }
    for (const i of [0, NV - 1]) { let s = 0; for (let j = 0; j < NT; j++) s += R[i * NT + j]; for (let j = 0; j < NT; j++) R[i * NT + j] = s / NT; } }
  // (what the look baked on the stock lump, read where each ray hit it: occlusion and curvature. Two binomial passes each way: it was baked at the stock's coarse vertices.)
  for (const G of [OC, CC]) for (let pass = 0; pass < 2; pass++) { const Q = new Float32Array(G.length); for (let i = 0; i < NV; i++) for (let j = 0; j < NT; j++) Q[i * NT + j] = 0.25 * G[i * NT + (j + NT - 1) % NT] + 0.5 * G[i * NT + j] + 0.25 * G[i * NT + (j + 1) % NT];
    for (let i = 0; i < NV; i++) for (let j = 0; j < NT; j++) G[i * NT + j] = 0.25 * Q[Math.max(i - 1, 0) * NT + j] + 0.5 * Q[i * NT + j] + 0.25 * Q[Math.min(i + 1, NV - 1) * NT + j]; }
  const bil = (G, v, th) => { const fi = Math.min(Math.max(v / dv, 0), NV - 1 - 1e-9), i1 = Math.floor(fi), ti = fi - i1, fj = ((th + Math.PI) / TAU % 1 + 1) % 1 * NT, j1 = Math.floor(fj) % NT, j2 = (j1 + 1) % NT, tj = fj - Math.floor(fj);
    return (G[i1 * NT + j1] * (1 - tj) + G[i1 * NT + j2] * tj) * (1 - ti) + (G[(i1 + 1) * NT + j1] * (1 - tj) + G[(i1 + 1) * NT + j2] * tj) * ti; }, evalO = (v, th) => bil(OC, v, th), evalC = (v, th) => bil(CC, v, th);
  const cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), row = new Float64Array(4);
  const evalR = (v, th) => { const fi = Math.min(Math.max(v / dv, 0), NV - 1 - 1e-9), i1 = Math.floor(fi), ti = fi - i1, fj = ((th + Math.PI) / TAU % 1 + 1) % 1 * NT, j1 = Math.floor(fj) % NT, tj = fj - Math.floor(fj);
    for (let a = 0; a < 4; a++) { const i = Math.min(Math.max(i1 - 1 + a, 0), NV - 1) * NT; row[a] = cr(R[i + (j1 + NT - 1) % NT], R[i + j1], R[i + (j1 + 1) % NT], R[i + (j1 + 2) % NT], tj); }
    return cr(row[0], row[1], row[2], row[3], ti); };
  let rs = 0, rn = 0; for (let i = 0; i < NV; i++) { const v = i * dv; if (v < qa || v > qa + Lc) continue; for (let j = 0; j < NT; j += 4) { rs += R[i * NT + j]; rn++; } }
  const exact = (v, th) => { const f = frame(v, th); return ray(f.o, f.d, bins[Math.floor(((th / TAU + 1) % 1) * NB) % NB]); };      // the stock lump itself along the map's ray (for the audit)
  return (ph.S = { A, B: Bp, w, p, l, rho, Lc, qa, V, u0, u1, frame, evalR, evalO, evalC, exact, rRef: rn ? rs / rn : mid[2] });
}

// ------------------------------------------------------------------------------------------------------------------------------------------------------
// 3. The made parts
// ------------------------------------------------------------------------------------------------------------------------------------------------------
class Buf {      // growing vertex and index store: position, normal (bind space, metres), the bone, aBake (the shell program's), aHa, aHb (this module's)
  constructor() { this.n = 0; this.cap = 1 << 16; this.P = new Float32Array(this.cap * 3); this.N = new Float32Array(this.cap * 3); this.K = new Float32Array(this.cap * 4); this.A = new Float32Array(this.cap * 4); this.Bq = new Float32Array(this.cap * 4); this.J = new Uint16Array(this.cap); this.I = new Uint32Array(1 << 18); this.ni = 0; }
  need(nv, ni) { if (this.n + nv > this.cap) { let c = this.cap; while (this.n + nv > c) c *= 2; for (const [k, s] of [['P', 3], ['N', 3], ['K', 4], ['A', 4], ['Bq', 4]]) { const a = new Float32Array(c * s); a.set(this[k].subarray(0, this.n * s)); this[k] = a; } const j = new Uint16Array(c); j.set(this.J.subarray(0, this.n)); this.J = j; this.cap = c; }
    if (this.ni + ni > this.I.length) { let c = this.I.length; while (this.ni + ni > c) c *= 2; const a = new Uint32Array(c); a.set(this.I.subarray(0, this.ni)); this.I = a; } }
}
/** A grid of nr x nc points (Float64Array, bind metres) as triangles with normals from the grid itself. wrap: the last column is the first again (kept as its own vertices).
 *  out(i, j): a direction that points out of the part there (it decides which way the normals and the triangles face). write(i, j, K, A, B, o): fills the 3 x vec4. */
function emitGrid(buf, nr, nc, wrap, X, bone, out, write) {
  buf.need(nr * nc, (nr - 1) * (nc - 1) * 6); const v0 = buf.n, P = buf.P, N = buf.N; let flip = 0, votes = 0;
  for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { const k = (i * nc + j) * 3, o = (v0 + i * nc + j) * 3, ia = Math.max(i - 1, 0), ib = Math.min(i + 1, nr - 1); let ja = j - 1, jb = j + 1; if (wrap) { if (ja < 0) ja = nc - 2; if (jb > nc - 1) jb = 1; } else { ja = Math.max(ja, 0); jb = Math.min(jb, nc - 1); }
    const a = (ia * nc + j) * 3, b = (ib * nc + j) * 3, c = (i * nc + ja) * 3, d = (i * nc + jb) * 3, ux = X[b] - X[a], uy = X[b + 1] - X[a + 1], uz = X[b + 2] - X[a + 2], wx = X[d] - X[c], wy = X[d + 1] - X[c + 1], wz = X[d + 2] - X[c + 2];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx; const l = Math.hypot(nx, ny, nz), og = out(i, j);
    if (l < 1e-16) { nx = og[0]; ny = og[1]; nz = og[2]; } else { nx /= l; ny /= l; nz /= l; const s = nx * og[0] + ny * og[1] + nz * og[2]; if (s < 0) { nx = -nx; ny = -ny; nz = -nz; flip++; } votes++; }
    P[o] = X[k]; P[o + 1] = X[k + 1]; P[o + 2] = X[k + 2]; N[o] = nx; N[o + 1] = ny; N[o + 2] = nz; buf.J[v0 + i * nc + j] = bone; write(i, j, buf.K, buf.A, buf.Bq, (v0 + i * nc + j) * 4); }
  const rev = flip * 2 > votes, I = buf.I; let q = buf.ni;      // (cross(d/drow, d/dcol) points in: the triangles are wound the other way)
  for (let i = 0; i < nr - 1; i++) for (let j = 0; j < nc - 1; j++) { const a = v0 + i * nc + j, b = a + nc, c = b + 1, d = a + 1; if (rev) { I[q++] = a; I[q++] = d; I[q++] = b; I[q++] = d; I[q++] = c; I[q++] = b; } else { I[q++] = a; I[q++] = b; I[q++] = d; I[q++] = b; I[q++] = c; I[q++] = d; } }
  buf.ni = q; buf.n += nr * nc; return v0;
}
const spread = (a, b, step) => { const n = Math.max(1, Math.ceil((b - a) / step - 1e-9)), o = []; for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };
/** Grid lines: `step` apart over [a, b], and `fine` apart inside each zone [z0, z1]. Sorted, none closer than half the fine step. */
function lines(a, b, step, zones, fine) { let L = spread(a, b, step); for (const z of zones || []) { const z0 = Math.max(a, z[0]), z1 = Math.min(b, z[1]); if (z1 > z0) L = L.concat(spread(z0, z1, z[2] || fine)); }
  L.sort((x, y) => x - y); const o = [L[0]], eps = (fine || step) * 0.45; for (let i = 1; i < L.length; i++) if (L[i] - o[o.length - 1] > eps) o.push(L[i]); if (b - o[o.length - 1] > 1e-9) o.push(b); else o[o.length - 1] = b; return o; }
const toWorld = (ph, q) => [ph.a[0] + (q[0] * ph.eu[0] + q[1] * ph.ep[0] + q[2] * ph.el[0]) * 0.001, ph.a[1] + (q[0] * ph.eu[1] + q[1] * ph.ep[1] + q[2] * ph.el[1]) * 0.001, ph.a[2] + (q[0] * ph.eu[2] + q[1] * ph.ep[2] + q[2] * ph.el[2]) * 0.001];
const dirWorld = (ph, d) => [d[0] * ph.eu[0] + d[1] * ph.ep[0] + d[2] * ph.el[0], d[0] * ph.eu[1] + d[1] * ph.ep[1] + d[2] * ph.el[1], d[0] * ph.eu[2] + d[1] * ph.ep[2] + d[2] * ph.el[2]];
const bootS = (q, ball, sgn) => { const x = (q[0] - ball.c[0]) * sgn, rp2 = (q[1] - ball.c[1]) ** 2 + (q[2] - ball.c[2]) ** 2; return x - Math.sqrt(Math.max(ball.r * ball.r - rp2, 0)); };

/** What a phalanx is cut to: everything that depends on the part and not on the level of detail. */
function planPhalanx(ph, kind, H) {
  const key = 'plan:' + kind; if (ph[key]) return ph[key]; const S = sampleLump(ph), k = ph.k, black = kind === 'black', rr = S.rRef;
  // THE THUMB'S END (round 2). The stock thumb's last lump ends in a point: seen from its side its nose has a radius of about 3 mm where a forefinger's has 8.6 (thumb_probe.mjs).
  // Made as it was, with a rim, a pad's seam and a glass that all run to that point, it read as a pen's nib: a claw on the hand that closes over hers. The blank of that one part is
  // therefore the stock lump CUT BY THE RIG'S OWN THUMB-TIP BALL (pose.js handPoint 'thumbTip': centre len - r - 1 mm along the bone, r = 10.5 mm): what stood outside that ball goes
  // (1.7 mm of length at the point, nothing before the last 5 mm) and a small fillet rounds the line where the ball meets the flanks. The ball's centre and the pad point (0.6 len
  // along the bone) are where they were, the made end lies ON the ball the rig reckons with, and nothing stands outside the stock lump.
  const dome = k === 3 && ph.F === 'Thumb' && H.dome ? { c: [ph.len - H.dome[1] - H.dome[0], 0, 0], r: H.dome[0], k: H.dome[2], kb: H.dome[3] ?? H.dome[2] } : null;
  // (the fillet: on the pad's side the ball meets the flank at 17 degrees and a small one will do, and the pad must stay where it was; on the back it meets a nearly straight flank
  //  at 56 degrees a millimetre from the end, and a corner there is what the eye takes for the point when the light runs down the back: there the round begins 3 mm back)
  const cut = (f, R, th) => { const ox = f.o[0] - dome.c[0], oy = f.o[1] - dome.c[1], oz = f.o[2] - dome.c[2], ux = ox + f.d[0] * R; if (ux <= 0) return R;      // (only beyond the ball's own middle: behind it the ball is wider than the lump)
    const kk = dome.k + (dome.kb - dome.k) * ss(75 * DEG, 135 * DEG, Math.abs(th)), b = ox * f.d[0] + oy * f.d[1] + oz * f.d[2], cc = ox * ox + oy * oy + oz * oz - dome.r * dome.r, te = -b + Math.sqrt(Math.max(b * b - cc, 0)), h = Math.max(kk - Math.abs(R - te), 0) / kk; return Math.min(R, te) - h * h * kk * 0.25 * ss(0, 3, ux) * (1 - ss(0.55, 0.85, f.d[0])); };      // (no fillet on the end's own face: there the part is the ball itself, the same for every angle)
  const stock = (v, th) => { const f = S.frame(v, th), R0 = S.evalR(v, th), R = dome ? cut(f, R0, th) : R0; return { f, R, cutBy: R0 - R, q: [f.o[0] + f.d[0] * R, f.o[1] + f.d[1] * R, f.o[2] + f.d[2] * R] }; };
  const sA = q => (ph.ballA ? bootS(q, ph.ballA, 1) : 99), sB = q => (ph.ballB ? bootS(q, ph.ballB, -1) : 99);
  // along the palm line and along the back: where the boots end, in u (mm from the joint) and in v (the map's own length)
  const scan = th => { const o = []; for (let v = 0; v <= S.V + 1e-9; v += 0.1) { const s = stock(v, th); o.push({ v, u: s.q[0], a: sA(s.q), b: sB(s.q) }); } return o; };
  const first = (L, f) => { for (const e of L) if (f(e)) return e; return null; }, last = (L, f) => { for (let i = L.length - 1; i >= 0; i--) if (f(L[i])) return L[i]; return null; };
  const palm = scan(0), back = scan(Math.PI), G = H.padGap, vOf = (L, u) => { let b = L[0]; for (const e of L) if (Math.abs(e.u - u) < Math.abs(b.u - u)) b = e; return b.v; };
  const uPadA = (first(palm, e => e.a > G) || palm[0]).u, uPadB = ph.ballB ? (last(palm, e => e.b > G) || palm[palm.length - 1]).u : 1e9;
  const uBack0 = (first(back, e => e.a > 0) || back[0]).u, uCap = dome && H.thimble ? dome.c[0] + dome.r - H.thimble : 1e9, uBack1 = ph.ballB ? (last(back, e => e.b > 0) || back[back.length - 1]).u : uCap < 1e8 ? uCap - 0.2 : (dome ? dome.c[0] + dome.r : S.u1) - 2.2, Ld = uBack1 - uBack0;      // (the domed thumb: its glass lies on the enamel before the thimble's line)
  // rows that are seen at all (a row every point of which lies 1.2 mm inside a boot is left out: the boot is a ball round the joint, so that end stays inside it at any bend)
  let vLo = S.V, vHi = 0; for (let v = 0; v <= S.V + 1e-9; v += 0.2) { let seen = false; for (let j = 0; j < 12 && !seen; j++) { const s = stock(v, j * TAU / 12 - Math.PI); if (Math.min(sA(s.q), sB(s.q)) > -1.2) seen = true; } if (seen) { vLo = Math.min(vLo, v); vHi = Math.max(vHi, v); } }
  vLo = Math.max(0, vLo - 0.2); vHi = Math.min(S.V, vHi + 0.2); if (k === 3) vHi = S.V;
  // (a finger's first phalanx is made down to its closed end: its knuckle's boot is no ball round the joint, it is the palm piece, and what lies inside it with the hand flat
  //  comes out on the back of the knuckle when the hand is a fist: there must be no open end to see)
  if (k === 1 && ph.F !== 'Thumb') vLo = 0;
  // where along the map the boots' rims and the pads' ends lie, for any angle (the fine rows go there)
  const zone = f => { let lo = 1e9, hi = -1e9; for (let v = vLo; v <= vHi; v += 0.15) for (let j = 0; j < 8; j++) { const s = stock(v, j * TAU / 8 - Math.PI); if (f(s.q)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } } return hi > lo ? [lo - 0.15, hi + 0.15] : null; };
  const zA = zone(q => { const a = sA(q); return a > -0.3 && a < G + 0.5; }), zB = ph.ballB ? zone(q => { const b = sB(q); return b > -0.3 && b < G + 0.5; }) : null;
  // THE LIP. Where a stock lump goes into a boot it runs along the ball's own surface, a few tenths of a millimetre off it, for a millimetre or more: two coarse meshes
  // crossed there in a clean line, but a fine smooth surface against the ball's facets shows as shreds. So the made part ends in a lip: for every angle round the
  // part, the last place (from the boot outwards) where the stock surface is inside the ball or within a quarter of a millimetre of it; from there inwards the part
  // goes 0.8 mm down within 0.45 mm. lipA / lipB: that place along the map, by angle.
  const NL = 72, lipA = new Float32Array(NL).fill(-1), lipB = new Float32Array(NL).fill(-1), depth = (q, b) => (b ? b.r - Math.hypot(q[0] - b.c[0], q[1] - b.c[1], q[2] - b.c[2]) : -9), vMid = (vLo + vHi) / 2;
  for (let j = 0; j < NL; j++) { const th = j / NL * TAU - Math.PI; for (let v = vLo; v <= vHi; v += 0.1) { const q = stock(v, th).q; if (v < vMid && depth(q, ph.ballA) > -0.25) lipA[j] = v; if (v > vMid && lipB[j] < 0 && depth(q, ph.ballB) > -0.25) lipB[j] = v; } }
  const fair = (L, up) => { if (!L.some(x => x >= 0)) return null; const M = new Float32Array(NL), O = new Float32Array(NL); for (let j = 0; j < NL; j++) { let m = up ? -1 : 1e9; for (let k = -2; k <= 2; k++) { const x = L[(j + k + NL) % NL]; if (x < 0) continue; m = up ? Math.max(m, x) : Math.min(m, x); } M[j] = m < 0 || m > 1e8 ? (up ? -9 : 1e9) : m; }
    for (let j = 0; j < NL; j++) { let sum = 0, n = 0; for (let k = -2; k <= 2; k++) { const x = M[(j + k + NL) % NL]; if (x > -8 && x < 1e8) { sum += x; n++; } } O[j] = n ? sum / n : M[j]; } return O; };
  // (a lip only well inside the stretch of angles where the stock went in, fading over forty degrees: a hood's lip must not end in a notch)
  const wOf = L => { const W = new Float32Array(NL), O = new Float32Array(NL); for (let j = 0; j < NL; j++) { let n = 0; for (let k = -3; k <= 3; k++) if (L[(j + k + NL) % NL] >= 0) n++; W[j] = n / 7; }
    for (let j = 0; j < NL; j++) { let m = 1, sum = 0; for (let k = -5; k <= 5; k++) { const x = W[(j + k + NL) % NL]; m = Math.min(m, x); sum += x; } O[j] = ss(0.15, 0.95, 0.5 * m + 0.5 * sum / 11); } return O; }, WA = wOf(lipA), WB = wOf(lipB), wAt = (W, th) => { const f = ((th + Math.PI) / TAU % 1 + 1) % 1 * NL, j = Math.floor(f) % NL, t = f - Math.floor(f); return W[j] + (W[(j + 1) % NL] - W[j]) * t; };
  const LA = fair(lipA, true), LB = fair(lipB, false), lipAt = (L, th) => { const f = ((th + Math.PI) / TAU % 1 + 1) % 1 * NL, j = Math.floor(f) % NL, t = f - Math.floor(f), a = L[j], b = L[(j + 1) % NL]; return Math.abs(a) > 1e8 || Math.abs(b) > 1e8 || a < -8 || b < -8 ? (a < -8 || Math.abs(a) > 1e8 ? b : a) : a + (b - a) * t; };
  const ca = Math.cos(H.capAngle * DEG), tilt = H.capTilt * DEG, m = [Math.sin(tilt), Math.cos(tilt), 0];      // the cap's pole, in the part's own frame (u, palm, side)
  const thPad = k === 3 ? Math.acos(Math.min(1, ca / Math.cos(tilt))) : H.padHalf * DEG;
  const nail = k === 3 ? { u0: uBack0 + H.nail[0] * Ld, u1: uBack0 + H.nail[1] * Ld, hw: H.nail[2] * rr, r: H.nail[3] } : null;
  const chan = { u0: k === 1 && ph.F !== 'Thumb' ? uBack0 + 0.36 * Ld : -99, u1: k === 3 ? nail.u0 - 1.4 : 99, hw: H.chan[0] };
  const mark = k === 1 ? { u0: (ph.F === 'Thumb' ? uBack0 + 0.3 * Ld : chan.u0 + 1.5) } : null;
  const P = { S, k, black, rr, stock, padAt: stock(vOf(palm, 0.6 * ph.len), 0).q, sA, sB, uPadA, uPadB, uBack0, uBack1, vLo, vHi, zA, zB, thPad, ca, m, nail, chan, mark, vNail: nail ? [vOf(back, nail.u0), vOf(back, nail.u1)] : null, vCap: uCap < 1e8 ? vOf(back, uCap) : null, uCap, vChan: [vOf(back, chan.u0), vOf(back, chan.u1)], vDome: S.qa + S.Lc };
  /** One point of the made part: where it is (the part's own frame, mm), and what the shader is told of it. */
  P.node = (v, th) => { const s = stock(v, th), so = S.evalO(v, th), sc = S.evalC(v, th), q = s.q, a = sA(q), b = sB(q), u = q[0], ath = Math.abs(th), t = th * rr, td = (Math.PI - ath) * rr * (th < 0 ? -1 : 1);
    const hood = k === 1 && ph.F !== 'Thumb', ar = hood ? 99 : a;      // (a finger's first phalanx hoods its knuckle: no rim there, the body comes out of the boot in one sweep; and a lip on its palm side only, where it goes into the palm: over the back its edge is free)
    const la = LA ? lipAt(LA, th) : -9, lb = LB ? lipAt(LB, th) : 1e9, wa = LA ? wAt(WA, th) * (hood ? 1 - ss(65 * DEG, 105 * DEG, ath) : 1) : 0, wb = LB ? wAt(WB, th) : 0, fa = la > -8 && wa > 0.99 ? v - la : a, fb = lb < 1e8 && wb > 0.99 ? lb - v : b;      // mm out of the boot at either end: from the lip where there is one
    const rim = Math.max(hood ? 1 - ss(0.4, 5.5, a) : 1 - ss(H.rim[0], H.rim[1], fa), 1 - ss(H.rim[0], H.rim[1], fb)), dorsal = ss(80 * DEG, 115 * DEG, ath);
    let padD;
    if (k === 3) { const g = Math.acos(Math.max(-1, Math.min(1, s.f.d[0] * P.m[0] + s.f.d[1] * P.m[1] + s.f.d[2] * P.m[2]))); padD = smax((g - H.capAngle * DEG) * rr, G - a, 1.2);
      if (uCap < 1e8) padD = -smax(-padD, u - uCap, 1.0); }      // (the domed thumb wears its pad as a thimble: everything beyond a line across it is pad)
    else padD = sdBox(u - (uPadA + uPadB) / 2, t, (uPadB - uPadA) / 2, thPad * rr, 1.4);
    const along = Math.abs(s.f.d[0] * S.w[0] + s.f.d[1] * S.w[1] + s.f.d[2] * S.w[2]), backOnly = dorsal * (1 - ss(0.12, 0.55, along)) * ss(0.2, 1.2, padD);      // (the back of the shaft alone: not the tip's dome, where every angle meets, and never a pad)
    let d = -H.inset * (1 - rim) * (black ? 1 - backOnly : 1) + (black ? H.fuller * backOnly * ss(0.2, 1.4, Math.min(a, b)) : 0);      // the body; the black make's back is fuller
    d = Math.max(d, -H.inset * ss(-H.padRamp, 0, padD));                                                                               // the pad stands at the stock surface
    const fr = Math.min(hood ? 99 : fa, fb);
    let nailD = 9, occ = 0.5 * ss(H.rim[0] - 0.1, H.rim[0] + 0.25, fr) * (1 - ss(H.rim[1] - 0.1, H.rim[1] + 0.5, fr)) * (padD > 0 ? 1 : 0);
    occ = Math.max(occ, 0.55 * (1 - ss(0, 0.5, Math.abs(padD + 0.02))));
    if (nail) { nailD = sdBox(u - (nail.u0 + nail.u1) / 2, td, (nail.u1 - nail.u0) / 2, nail.hw, nail.r); d -= H.nailDeep * (1 - ss(-0.25, 0, nailD)); occ = Math.max(occ, 0.45 * (1 - ss(0, 0.35, Math.abs(nailD - 0.12)))); }
    else if (k === 1 && ph.F !== 'Thumb') { nailD = Math.abs(q[2]) > 4.5 ? Math.hypot(q[0] - 0.8, q[1] + 0.6) - H.cheek[3] : 9; }      // (the first phalanx has no glass: this slot carries the knuckle pin's head)
    const chanD = smax(smax(Math.abs(td) - chan.hw, chan.u0 - u, 0.8), u - chan.u1, 0.8), inCh = 1 - ss(-0.25, 0.05, chanD);
    if (ath > 2.4) { d -= H.chan[1] * inCh; d += H.chan[2] * Math.sqrt(Math.max(0, 1 - (td / H.chan[2]) ** 2)) * (chanD < 0 ? 1 : 0) * 1.04; occ = Math.max(occ, 0.8 * inCh * ss(0.3, 0.55, Math.abs(td))); }
    // what the stock lump kept inside a boot's ball stays inside it, by a margin: there the lump's end runs along the ball's own surface, and the two would show through each other in shreds
    if (la > -8) d -= 0.8 * wa * (1 - ss(0, hood ? 1.1 : 0.45, v - la)); if (lb < 1e8) d -= 0.8 * wb * (1 - ss(0, 0.45, lb - v));      // (the lip, above; a hood's is a slow one)
    const R = Math.max(s.R + d, 0.3), uRel = k === 3 ? u - (nail.u0 + nail.u1) / 2 : mark ? u - mark.u0 : u;
    return { q: [s.f.o[0] + s.f.d[0] * R, s.f.o[1] + s.f.d[1] * R, s.f.o[2] + s.f.d[2] * R], R, cutBy: s.cutBy, so, sc, d: s.f.d, padD, nailD, chanD, td, t, uRel, occ, curv: 0.12 + 0.5 * (1 - ss(0.3, 1.3, Math.abs(fr - H.rim[0]))), hidden: Math.min(a, b) < -0.2 || (la > -8 && wa > 0.5 && v < la + 0.3) || (lb < 1e8 && wb > 0.5 && v > lb - 0.3) }; };
  return (ph[key] = P);
}
/** One phalanx at one level of detail (0 macro, 1 near, 2 far) into the store. Returns its pad's sample points (bind metres) for the last phalanx. */
function buildPhalanx(buf, ph, kind, lod, H) {
  const P = planPhalanx(ph, kind, H), S = P.S, k = P.k, rr = P.rr, bk = (H[kind] && H[kind].bake) ?? HANDS[kind].bake, mmA = x => x / rr, q2 = UHD.q > 1 ? 1 : 1.5;      // (below 4K the macro mesh is half as fine again: a frame of 1080 lines shows nothing of the difference)
  const rowStep = [0.5 * q2, 1.7, 4.5][lod], fineR = [0.13 * q2, 0.8, 0][lod], domeStep = [0.24 * q2, 1.0, 2.6][lod], colStep = [(k === 3 ? 2.0 : 3.6) * q2, 12, 30][lod] * DEG, fineC = [0.11 * q2, 0.7, 0][lod];
  const zr = [], zc = [];
  if (lod < 2) { if (P.zA) zr.push(P.zA); if (P.zB) zr.push(P.zB); if (P.vNail) for (const v of P.vNail) zr.push([v - 0.5, v + 0.5]); if (k === 3) zr.push([P.vChan[1] - 0.9, P.vChan[1] + 0.4]); if (P.vCap !== null) zr.push([P.vCap - 0.9, P.vCap + 0.5]); if (k === 1 && P.chan.u0 > -90) zr.push([P.vChan[0] - 0.4, P.vChan[0] + 0.9]);
    for (const s of [-1, 1]) { zc.push([s * P.thPad - mmA(0.55), s * P.thPad + mmA(0.55)]); if (P.nail) zc.push([s * (Math.PI - mmA(P.nail.hw)) - mmA(0.45), s * (Math.PI - mmA(P.nail.hw)) + mmA(0.45)]); }
    zc.push([-Math.PI, -Math.PI + mmA(1.4)], [Math.PI - mmA(1.4), Math.PI]); }
  if (k === 3) zr.push([P.vDome - 1.5, S.V, domeStep]);
  const rows = lines(P.vLo, P.vHi, rowStep, zr.map(z => [z[0], z[1], z[2] || fineR]), fineR || rowStep), cols = lines(-Math.PI, Math.PI, colStep, zc.map(z => [z[0] / 1, z[1] / 1, mmA(fineC || 1)]), mmA(fineC || 1) || colStep).map(x => x);
  const nr = rows.length, nc = cols.length, X = new Float64Array(nr * nc * 3), Nd = new Array(nr * nc);
  for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { const n = P.node(rows[i], cols[j]), w = toWorld(ph, n.q), o = (i * nc + j) * 3; X[o] = w[0]; X[o + 1] = w[1]; X[o + 2] = w[2]; Nd[i * nc + j] = n; }
  const id = hash1(ph.bi * 7 + 5), type = k - 1;
  emitGrid(buf, nr, nc, true, X, ph.bi, (i, j) => dirWorld(ph, Nd[i * nc + j].d), (i, j, K, A, B, o) => { const n = Nd[i * nc + j]; K[o] = 1 - (1 - n.occ) * (1 - Math.min(1, Math.max(0, n.so * bk))); K[o + 1] = Math.max(n.curv, n.sc * bk); K[o + 2] = id; K[o + 3] = 1; A[o] = n.padD; A[o + 1] = n.nailD; A[o + 2] = n.chanD; A[o + 3] = n.td; B[o] = n.uRel; B[o + 1] = n.t; B[o + 2] = type; B[o + 3] = ph.slot; });
  if (H.audit && lod === 0) { const A = { part: ph.name, pad: [1e9, -1e9, 0], all: [1e9, -1e9, 0], dome: [1e9, -1e9, 0] };      // made surface minus stock surface along the ray, mm: [least, most, how many points]; dome: the points the thumb's ball took more than 0.02 mm from (they are in no other count)
    for (let i = 0; i < nr; i += 2) for (let j = 0; j < nc; j += 2) { const n = Nd[i * nc + j]; if (n.hidden) continue; const ex = S.exact(rows[i], cols[j]); if (!(ex < 1e9)) continue; const e = n.R - ex;
      for (const g of n.cutBy > 0.02 ? [A.dome] : n.padD < -0.6 ? [A.pad, A.all] : [A.all]) { g[0] = Math.min(g[0], e); g[1] = Math.max(g[1], e); g[2]++; } }
    (buf.audit ||= []).push(A); }
  if (k === 3 && lod === 0) { const pts = []; for (let i = 0; i < nr; i += 2) for (let j = 0; j < nc; j += 3) { const n = Nd[i * nc + j]; if (n.padD < -0.8 && !n.hidden) pts.push(X[(i * nc + j) * 3], X[(i * nc + j) * 3 + 1], X[(i * nc + j) * 3 + 2]); } return new Float32Array(pts); }
  return null;
}
/** A round cap on a joint's boot: about `axis` (the part's own frame), `h` mm over the ball, flat to a0 degrees, down into the ball by a1. type 3: a pin's cheek; 5: a knuckle cap. */
function buildCap(buf, ph, lod, axis, h, a0, a1, type) {
  if (!ph.ballA || lod === 2) return; const rb = ph.ballA.r, c = ph.ballA.c, ax = unit(axis), e1 = unit(sub([1, 0, 0], ax.map(x => x * ax[0]))), e2 = cross(ax, e1);
  const ringsA = lines(0, a0, [a0 / 14, a0 / 4][lod], [], 0), ringsB = lines(a0, a1, [(a1 - a0) / 5, (a1 - a0) / 2][lod], [], 0).slice(1), rings = ringsA.concat(ringsB), ns = [56, 16][lod], nr = rings.length, nc = ns + 1, X = new Float64Array(nr * nc * 3), Q = new Array(nr * nc);
  for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { const psi = rings[i] * DEG, al = j / ns * TAU, R = rb + h - (rings[i] > a0 ? (h + 0.55) * ss(a0, a1, rings[i]) : 0), cp = Math.cos(psi), sp = Math.sin(psi), ca = Math.cos(al), sa = Math.sin(al);
    const d = [cp * ax[0] + sp * (ca * e1[0] + sa * e2[0]), cp * ax[1] + sp * (ca * e1[1] + sa * e2[1]), cp * ax[2] + sp * (ca * e1[2] + sa * e2[2])], w = toWorld(ph, [c[0] + d[0] * R, c[1] + d[1] * R, c[2] + d[2] * R]), o = (i * nc + j) * 3; X[o] = w[0]; X[o + 1] = w[1]; X[o + 2] = w[2];
    Q[i * nc + j] = { d, cx: (rb + h) * sp * ca, cy: (rb + h) * sp * sa, e: rings[i] / a0 }; }
  const id = hash1(ph.bi * 13 + type * 31 + Math.round(axis[2] * 3 + 5));
  emitGrid(buf, nr, nc, true, X, ph.bi, (i, j) => dirWorld(ph, Q[i * nc + j].d), (i, j, K, A, B, o) => { const n = Q[i * nc + j]; K[o] = 0.35 * ss(0.85, 1.05, n.e); K[o + 1] = 0.5 * ss(0.8, 1.0, n.e); K[o + 2] = id; K[o + 3] = 1; A[o] = n.cx; A[o + 1] = n.cy; A[o + 2] = 9; A[o + 3] = 0; B[o] = 0; B[o + 1] = 0; B[o + 2] = type; B[o + 3] = ph.slot; });
}

// ---- the back of the hand: the stock shell's own facets and normals, split fine to carry the plan of four tendon covers, a hatch and the marks
function buildBack(buf, base, sd, kind, lod, H) {
  const T = sd.HT, HO = sd.HO, bk = (H[kind] && H[kind].bake) ?? HANDS[kind].bake; if (!T.length) return; const keys = new Map(), W = [], WO = [], WC = [], idx = [];      // weld
  for (let i = 0; i < T.length; i += 3) { const k = Math.round(T[i] * 2e5) + ',' + Math.round(T[i + 1] * 2e5) + ',' + Math.round(T[i + 2] * 2e5); let j = keys.get(k); if (j === undefined) { j = W.length / 3; keys.set(k, j); W.push(T[i], T[i + 1], T[i + 2]); WO.push(HO ? HO[i / 3 * 2] : 0); WC.push(HO ? HO[i / 3 * 2 + 1] : 0); } idx.push(j); }
  // THE STOCK SHELL'S OWN SHAPE AND ITS OWN SMOOTH NORMALS, SPLIT FINE. Each triangle goes in four with the new points on the stock's facet and the new normals between their
  // neighbours', as the stock shell itself is shaded; the split is there to carry the plan of the covers, the hatch and the marks, which the shader draws (the covers' bevel too).
  // Three other ways were built, rendered and thrown out: the points pushed out onto the curve the normals describe (Phong) stood up to 0.5 mm over the stock's facets on the
  // tight edge of the hand, and a pen that leans on the knuckle there went that much deeper into the hand; held to 0.15 mm over the facets, and also with the points on the
  // facets and only the normals taken from the smooth shape, the edge of the light on the shoulder of the hand (between its back and its side, where the light grazes it) was
  // torn into streaks, and the covers' bevel, raised in the mesh, into a comb (g6_mouse at 3840x2160): a Phong-split surface has a crease in its normals along every stock
  // edge. With the stock's normals that edge is the clean one every other part of the body has.
  let pos = W, tri = idx; const levels = [UHD.q > 1 ? 3 : 2, 1, 0][lod];
  const normals = (P, I) => { const N = new Float64Array(P.length); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; for (const k of [a, b, c]) { N[k] += nx; N[k + 1] += ny; N[k + 2] += nz; } }
    for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } return N; };
  let nrm = normals(pos, tri), occ = WO, cur = WC;
  for (let L = 0; L < levels; L++) { const P2 = Array.from(pos), N2 = Array.from(nrm), O2 = Array.from(occ), C2 = Array.from(cur), mids = new Map(), I2 = [];
    const mid = (a, b) => { const key = a < b ? a * 4194304 + b : b * 4194304 + a; let m = mids.get(key); if (m !== undefined) return m; m = P2.length / 3; mids.set(key, m); const A = a * 3, B = b * 3;
      P2.push((pos[A] + pos[B]) / 2, (pos[A + 1] + pos[B + 1]) / 2, (pos[A + 2] + pos[B + 2]) / 2); const nx = nrm[A] + nrm[B], ny = nrm[A + 1] + nrm[B + 1], nz = nrm[A + 2] + nrm[B + 2], l = Math.hypot(nx, ny, nz) || 1; N2.push(nx / l, ny / l, nz / l); O2.push((occ[a] + occ[b]) / 2); C2.push((cur[a] + cur[b]) / 2); return m; };
    for (let t = 0; t < tri.length; t += 3) { const a = tri[t], b = tri[t + 1], c = tri[t + 2], ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); I2.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
    pos = P2; tri = I2; nrm = N2; occ = O2; cur = C2; }
  const wr = sd.wrist, ch = sd.chir;
  // the back's own plan: x from the wrist towards the fingers, z towards the thumb (mm; the same numbers on both hands)
  const kn = ['Index', 'Middle', 'Ring', 'Pinky'].map(F => { const a = sd.fingers[F][0].a; return [(a[0] - wr[0]) * ch * 1000, (a[2] - wr[2]) * 1000]; });
  const segs = kn.map((k, i) => [[k[0] - 13, k[1]], [24, k[1] * 0.52 - 3 + i * 0.6]]), hatch = { c: [(kn[1][0] + kn[2][0]) / 2 - 40, (kn[1][1] + kn[2][1]) / 2 + 2], h: [8.5, 6.5], r: 1.6 };
  const plan = (x, y, z, ny) => { const bx = (x - wr[0]) * ch * 1000, bz = (z - wr[2]) * 1000; let rib = 99; for (const [a, b] of segs) { const ex = b[0] - a[0], ez = b[1] - a[1], u = Math.min(1, Math.max(0, ((bx - a[0]) * ex + (bz - a[1]) * ez) / (ex * ex + ez * ez))); rib = Math.min(rib, Math.hypot(bx - a[0] - u * ex, bz - a[1] - u * ez)); }
    const hd = sdBox(bx - hatch.c[0], bz - hatch.c[1], hatch.h[0], hatch.h[1], hatch.r); let sc = 99; for (const s of [-1, 1]) sc = Math.min(sc, Math.hypot(bx - hatch.c[0] - s * (hatch.h[0] - 2.3), bz - hatch.c[1] + s * (hatch.h[1] - 2.3)) - 1.0);
    for (const [a, b] of segs) for (const e of [a, b]) { const ex = (e === a ? 1 : -1) * 0.6; sc = Math.min(sc, Math.hypot(bx - e[0] + ex * Math.sign(a[0] - b[0]), bz - e[1]) - 0.8); }      // a rivet inside each end of each cover
    return { bx, bz, rib, hd, sc, up: ss(0.25, 0.7, ny) }; };
  const nv = pos.length / 3; buf.need(nv, tri.length); const v0 = buf.n, id = hash1(sd.bi * 3 + 1), inf = new Array(nv);
  for (let i = 0; i < nv; i++) inf[i] = plan(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], nrm[i * 3 + 1]);
  for (let i = 0; i < nv; i++) { const o = (v0 + i) * 3, q = (v0 + i) * 4, f = inf[i]; buf.P[o] = pos[i * 3]; buf.P[o + 1] = pos[i * 3 + 1]; buf.P[o + 2] = pos[i * 3 + 2]; buf.N[o] = nrm[i * 3]; buf.N[o + 1] = nrm[i * 3 + 1]; buf.N[o + 2] = nrm[i * 3 + 2]; buf.J[v0 + i] = sd.bi;
    buf.K[q] = 1 - (1 - 0.3 * f.up * (1 - ss(0, 0.5, Math.abs(f.rib - H.rib[1])))) * (1 - Math.min(1, Math.max(0, occ[i] * bk))); buf.K[q + 1] = bk > 0 ? 0.12 + (cur[i] - 0.12) * bk : 0.12; buf.K[q + 2] = id; buf.K[q + 3] = 1; buf.A[q] = f.rib; buf.A[q + 1] = f.hd; buf.A[q + 2] = f.sc; buf.A[q + 3] = f.up; buf.Bq[q] = f.bx; buf.Bq[q + 1] = f.bz; buf.Bq[q + 2] = 4; buf.Bq[q + 3] = sd.side === 'L' ? 0 : 5; }
  for (let t = 0; t < tri.length; t++) buf.I[buf.ni + t] = v0 + tri[t]; buf.ni += tri.length; buf.n += nv;
}

/** Both hands of one make at three levels of detail: one BufferGeometry (cached per source shell and make). userData.lod: [{ start, count }] x 3; userData.pads: per finger slot, points of its pad. */
function handGeometry(base, kind, H) {
  if (base.geo[kind]) return base.geo[kind]; const t0 = performance.now(), buf = new Buf(), lod = [], pads = new Array(10).fill(null), black = kind === 'black';
  for (let L = 0; L < 3; L++) { const start = buf.ni;
    for (const side of ['L', 'R']) { const sd = base.sides[side];
      for (const F of FINGERS) for (const ph of sd.fingers[F]) { if (!ph.T.length) continue; const pts = buildPhalanx(buf, ph, kind, L, H); if (pts) pads[ph.slot] = { bi: ph.bi, pts, c: toWorld(ph, planPhalanx(ph, kind, H).padAt), ea: ph.eu, eb: ph.el };
        if (ph.k >= 2) { for (const s of [-1, 1]) buildCap(buf, ph, L, [0, 0, s], H.cheek[0], H.cheek[1], H.cheek[2], 3);
          if (black) { const tl = H.knuckle[3] * DEG; buildCap(buf, ph, L, [-Math.sin(tl), -Math.cos(tl), 0], H.knuckle[0], H.knuckle[1], H.knuckle[2], 5); } } }
      buildBack(buf, base, sd, kind, L, H); }
    lod.push({ start, count: buf.ni - start }); }
  const g = new THREE.BufferGeometry(), n = buf.n, SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4); for (let i = 0; i < n; i++) { SI[i * 4] = buf.J[i]; SW[i * 4] = 1; }
  g.setAttribute('position', new THREE.BufferAttribute(buf.P.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(buf.N.slice(0, n * 3), 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4));
  g.setAttribute('aBake', new THREE.BufferAttribute(buf.K.slice(0, n * 4), 4)); g.setAttribute('aHa', new THREE.BufferAttribute(buf.A.slice(0, n * 4), 4)); g.setAttribute('aHb', new THREE.BufferAttribute(buf.Bq.slice(0, n * 4), 4));
  g.setIndex(new THREE.BufferAttribute(buf.I.slice(0, buf.ni), 1)); g.userData = { lod, pads, kind, vertices: n, triangles: lod.map(l => l.count / 3), buildMs: performance.now() - t0, audit: buf.audit || null }; g.setDrawRange(lod[1].start, lod[1].count);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.4, 0), 2); g.boundingBox = new THREE.Box3(new THREE.Vector3(-1.2, 1, -0.6), new THREE.Vector3(1.2, 1.8, 0.6));
  return (base.geo[kind] = g);
}

// ------------------------------------------------------------------------------------------------------------------------------------------------------
// 4. The material: the shell's own program (the same enamel, wear, grime, screen light as the body beside it) with the hand's parts laid over it
// ------------------------------------------------------------------------------------------------------------------------------------------------------
const V_PARS = /* glsl */`
attribute vec4 aHa; attribute vec4 aHb; varying vec4 vHa; varying vec4 vHb;
uniform vec4 uHPl[10]; uniform float uHAm[10]; float hndDown = 0.0; vec3 hndPn = vec3(0.0, 1.0, 0.0);
`;
const V_NORMAL = /* glsl */`
{ int hs = int(aHb.w + 0.5); float hA = uHAm[hs];      // the pad gives: this finger's key plane (bind space) and how far the pad is pressed into it (m)
  if (hA > 0.0 && aHb.z > 1.5 && aHb.z < 2.5) { hndPn = uHPl[hs].xyz; float hh = dot(position, hndPn) - uHPl[hs].w, wp = smoothstep(0.0, -1.2, aHa.x), a = hA * wp, e = hh - a, k = 0.35 * a + 1e-7;
    hndDown = (hh - 0.5 * (e + sqrt(e * e + k * k))) * (1.0 - smoothstep(0.004, 0.009, hh)) * step(1e-7, a);
    objectNormal = normalize(mix(objectNormal, -hndPn, (1.0 - smoothstep(0.5 * a, 1.6 * a, hh)) * step(1e-7, a))); } }
`;
const V_BEGIN = /* glsl */`
transformed -= hndPn * hndDown; vHa = aHa; vHb = aHb;
`;
const F_PARS = /* glsl */`
varying vec4 vHa; varying vec4 vHb; uniform vec4 uHSeed; float hndGlass = 0.0;
float hndHex(vec2 p, float r) { p = abs(p); return max(dot(p, vec2(0.8660254, 0.5)), p.y) - r; }
// the ridges of a fingertip: a whorl about a core of this unit's own, a spiral or rings by its seed, bent by a slow noise; 0.42 mm from ridge to ridge
uniform vec3 uHCc[10], uHCa[10], uHCb[10];      // per finger: the core of its whorl (bind space, m; each unit its own) and the pad's two axes there
float hndWhorl(vec3 cp, vec3 ea, vec3 eb, vec4 sd) { vec2 p = vec2(dot(cp, ea), dot(cp, eb)); float r = length(cp), a = atan(p.y, p.x), sp = floor(sd.w * 2.999) - 1.0;      // cp: mm from the core
  float ov = 1.0 + (0.12 + 0.2 * sd.z) * (p.x * p.x - p.y * p.y) / max(r * r, 1e-4) * smoothstep(0.0, 2.5, r);
  float ph = r * ov / 0.42 + sp * a / 6.2831853 + 1.2 * (andN3(cp * 0.45 + sd.xyz * 31.0) - 0.5) + 0.4 * (andN3(cp * 1.5 + sd.yzw * 17.0) - 0.5); return 0.5 + 0.5 * cos(6.2831853 * ph); }
float hndGrip(vec2 q) { vec2 c = fract(q / 0.62) - 0.5; return smoothstep(0.42, 0.18, length(c)); }
float hndKnurl(vec2 q) { vec2 a = fract(vec2(q.x + q.y, q.x - q.y) / 0.62) - 0.5; return 1.0 - 2.0 * max(abs(a.x), abs(a.y)); }
// a stencil glyph from the marks' atlas (the look's own): g = its number in the atlas, st = 0..1 across it
float hndGlyph(float g, vec2 st, vec2 dx, vec2 dy) { vec2 cell = vec2(${64}.0, ${96}.0) / 1024.0; return textureGrad(uAndDecal, (vec2(mod(g, 16.0) * 64.0, 256.0 + floor(g / 16.0) * 96.0) + vec2(0.1 + 0.8 * st.x, st.y) * vec2(64.0, 96.0)) / 1024.0, dx * cell, dy * cell).r; }
`;
const F_SURFACE = (kind, dbg, M) => /* glsl */`
{ float hT = vHb.z, mmpp = max(andFp * 1000.0, 0.003), aaH = 0.75 * mmpp, hSide = vHb.w > 4.5 ? 1.0 : 0.0;
  vec3 hSteel = ${kind === 'black' ? 'vec3(0.56, 0.57, 0.59)' : 'vec3(0.50, 0.50, 0.49)'}, hPadC = vec3(${M.pad.map(x => (+x).toFixed(4)).join(', ')});
  float hA0 = 0.0, hAx = 0.0, hAy = 0.0, hBody = 1.0;      // relief of the hand's own (m) here, one pixel right, one up; what is left of the enamel body
  ${kind === 'black' ? /* glsl */`andAlb = vec3(${HANDS.black.body.join(', ')}) * (0.86 + 0.28 * andMid) * (1.0 - 0.5 * andCav); andMetal = ${HANDS.black.metal.toFixed(2)}; andRgh = ${HANDS.black.rough.toFixed(2)} + 0.12 * (andMid - 0.5) + 0.2 * andCav; andCoat = 0.0; andCoatR = 0.3;` : ''}
  if (hT < 2.5) {      // a phalanx
    float padD = vHa.x, chanD = vHa.z, td = vHa.w; vec2 uv = vHb.xy, ux = dFdx(uv), uy = dFdy(uv);
    float pad = 1.0 - smoothstep(-aaH, aaH, padD), seam = (1.0 - smoothstep(0.05, 0.11 + aaH, abs(padD - 0.02))) * (0.12 / max(0.12, 2.0 * aaH));
    andAlb = mix(andAlb, andAlb * 0.25, seam * (1.0 - pad)); andCoat *= 1.0 - seam;
    if (pad > 0.0) {      // the pad: matt, a grip of small studs; on the last phalanx the ridges
      float wf = 1.0 - smoothstep(0.09, 0.2, mmpp), h0, hx, hy;
      if (hT > 1.5) { int hs = int(vHb.w + 0.5); vec3 cp = (andP - uHCc[hs]) * 1000.0; h0 = hndWhorl(cp, uHCa[hs], uHCb[hs], uHSeed); hx = hndWhorl(cp + andDPx * 1000.0, uHCa[hs], uHCb[hs], uHSeed); hy = hndWhorl(cp + andDPy * 1000.0, uHCa[hs], uHCb[hs], uHSeed); }
      else { h0 = hndGrip(uv); hx = hndGrip(uv + ux); hy = hndGrip(uv + uy); }
      float edge = smoothstep(0.0, -0.9, padD); h0 = mix(0.5, h0, wf * edge); hx = mix(0.5, hx, wf * edge); hy = mix(0.5, hy, wf * edge);
      vec3 pc = hPadC * (0.8 + 0.4 * andMid) * (0.88 + 0.24 * h0);
      ${kind === 'black' ? 'pc += 0.010 * uAndWear.y * (1.0 - h0) * wf;      // (the black make: pale dust in the valleys)' : 'pc = mix(pc, uAndGrime * 1.5, (0.25 + 0.6 * uAndWear.y) * (1.0 - h0) * wf);      // (the pale make: grime in the valleys: the ridges of a fingertip, the ground between the studs)'}
      andAlb = mix(andAlb, pc, pad); andRgh = mix(andRgh, ${(+M.padRough[0]).toFixed(3)} - ${(+M.padRough[1]).toFixed(3)} * h0 * wf, pad); andCoat *= 1.0 - pad; andMetal *= 1.0 - pad; andF0 = mix(andF0, ${(+M.padF0).toFixed(4)}, pad); hBody *= 1.0 - pad;
      float amp = (hT > 1.5 ? 0.00007 : 0.00004) * pad; hA0 += amp * h0; hAx += amp * hx; hAy += amp * hy; }
    float ch = 1.0 - smoothstep(-aaH, aaH, chanD);
    if (ch > 0.0) {      // the tendon: a steel cable of twisted strands in its channel
      float cab = 1.0 - smoothstep(0.42 - aaH, 0.42 + aaH, abs(td)), tw = 0.5 + 0.5 * cos((uv.x * 1.15 + td * 1.9) * 6.2831853 / 0.5), twf = 1.0 - smoothstep(0.07, 0.16, mmpp);
      vec3 cc = mix(andAlb * 0.22, hSteel * (0.55 + 0.45 * mix(0.6, tw, twf)), cab); andAlb = mix(andAlb, cc, ch); andMetal = mix(andMetal, cab, ch); andRgh = mix(andRgh, mix(0.7, 0.42, cab), ch); andCoat *= 1.0 - ch; hBody *= 1.0 - ch;
      hA0 += 0.00004 * tw * twf * cab * ch; hAx += 0.00004 * (0.5 + 0.5 * cos(((uv.x + ux.x) * 1.15 + (td + dFdx(td)) * 1.9) * 6.2831853 / 0.5)) * twf * cab * ch; hAy += 0.00004 * (0.5 + 0.5 * cos(((uv.x + uy.x) * 1.15 + (td + dFdy(td)) * 1.9) * 6.2831853 / 0.5)) * twf * cab * ch; }
    if (hT > 1.5) {      // the glass in the back of the last phalanx, in a dark steel bezel
      float nailD = vHa.y, nail = 1.0 - smoothstep(-aaH, aaH, nailD), bez = (1.0 - smoothstep(0.30 - aaH, 0.30 + aaH, nailD)) * (1.0 - nail);
      andAlb = mix(andAlb, hSteel * 0.16, bez); andMetal = mix(andMetal, 1.0, bez); andRgh = mix(andRgh, 0.42, bez); andCoat *= 1.0 - bez - nail;
      andAlb = mix(andAlb, vec3(0.004, 0.004, 0.006), nail); andMetal *= 1.0 - nail; andRgh = mix(andRgh, mix(0.075, 0.30, smoothstep(0.04, 0.5, mmpp)), nail); andF0 = mix(andF0, 0.20, nail); hndGlass = nail;      /* (a coated glass: it mirrors a fifth of what stands before it, the visor's pane a twelfth) */ hBody *= 1.0 - nail - bez;
      hA0 -= 0.00006 * uv.x * uv.x * nail; hAx -= 0.00006 * (uv.x + ux.x) * (uv.x + ux.x) * nail; hAy -= 0.00006 * (uv.x + uy.x) * (uv.x + uy.x) * nail; }      // (26 degrees at its two ends: over RETURN the screen stands a hand's breadth over the line the flat glass would mirror)
    else if (hT < 0.5) {      // the first phalanx: the knuckle pin's two heads, and the part mark beside the cable
      float pinD = vHa.y, pin = 1.0 - smoothstep(-aaH, aaH, pinD), ring = (1.0 - smoothstep(0.26 - aaH, 0.26 + aaH, pinD)) * (1.0 - pin);
      andAlb = mix(andAlb, andAlb * 0.2, ring); andAlb = mix(andAlb, hSteel, pin); andMetal = mix(andMetal, 1.0, pin); andRgh = mix(andRgh, 0.36, pin); andCoat *= 1.0 - pin - ring; hBody *= 1.0 - pin;
      vec2 mk = vec2(uv.x / 1.9, (abs(td) - 2.1) / 2.9);      // seven glyphs 1.9 mm wide, 2.9 tall: L or R, the finger, a dash, the unit's four digits
      if (td > 0.0 && mk.y > 0.0 && mk.y < 1.0 && mk.x > 0.0 && mk.x < 7.0 && mmpp < 0.5) { float i = hSide > 0.5 ? floor(mk.x) : 6.0 - floor(mk.x), g = i < 0.5 ? mix(21.0, 27.0, hSide) : i < 1.5 ? mod(vHb.w, 5.0) + 1.0 : i < 2.5 ? 36.0 : uGlyph[int(10.0 + i - 3.0 + 0.5)];
        vec2 st = vec2(hSide > 0.5 ? fract(mk.x) : 1.0 - fract(mk.x), mk.y);
        float ink = hndGlyph(g, st, dFdx(mk), dFdy(mk)) * smoothstep(0.5, 0.2, mmpp) * smoothstep(0.2, 0.5, andMid * 0.8 + 0.4);
        andAlb = mix(andAlb, ${kind === 'black' ? 'vec3(0.55, 0.56, 0.58)' : 'uAndPaint'}, ink * 0.9); andRgh = mix(andRgh, 0.6, ink); andCoat *= 1.0 - 0.7 * ink; } }
  } else if (hT < 3.5 || hT > 4.5) {      // a pin's cheek on the boot (3), or a black unit's knuckle cap (5)
    vec2 c = vHa.xy; float r = length(c);
    if (hT < 3.5) { float pin = 1.0 - smoothstep(${HANDS.cheek[3].toFixed(2)} - aaH, ${HANDS.cheek[3].toFixed(2)} + aaH, r), ring = (1.0 - smoothstep(${(HANDS.cheek[3] + 0.26).toFixed(2)} - aaH, ${(HANDS.cheek[3] + 0.26).toFixed(2)} + aaH, r)) * (1.0 - pin);
      float hx0 = hndHex(c, 0.82), sock = 1.0 - smoothstep(-aaH, aaH, hx0), brush = andN2(vec2(r * 9.0, atan(c.y, c.x) * 1.2 + vHb.w));
      andAlb = mix(andAlb, andAlb * 0.2, ring); andAlb = mix(andAlb, hSteel * (0.8 + 0.3 * brush), pin); andAlb = mix(andAlb, vec3(0.012), sock); andMetal = mix(andMetal, 1.0, pin * (1.0 - sock)); andRgh = mix(andRgh, 0.34 + 0.1 * brush, pin); andRgh = mix(andRgh, 0.7, sock); andCoat *= 1.0 - pin - ring; hBody *= 1.0 - pin;
      hA0 -= 0.00035 * sock; hAx -= 0.00035 * (1.0 - smoothstep(-aaH, aaH, hndHex(c + dFdx(c), 0.82))); hAy -= 0.00035 * (1.0 - smoothstep(-aaH, aaH, hndHex(c + dFdy(c), 0.82))); }
    else { float kf = 1.0 - smoothstep(0.1, 0.22, mmpp), k0 = hndKnurl(c), kx = hndKnurl(c + dFdx(c)), ky = hndKnurl(c + dFdy(c));
      andAlb = hSteel * (0.30 + 0.25 * mix(0.5, k0, kf)); andMetal = 1.0; andRgh = 0.42; andCoat = 0.0; hBody = 0.0; hA0 += 0.00012 * k0 * kf; hAx += 0.00012 * kx * kf; hAy += 0.00012 * ky * kf; }
  } else {      // the back of the hand: the tendon covers' feet, the hatch with its two screws, L or R
    float rib = vHa.x, hd = vHa.y, sc = vHa.z, up = vHa.w; vec2 b = vHb.xy;
    float open = hd > 0.6 ? 1.0 : 0.0, cover = (1.0 - smoothstep(${HANDS.rib[1].toFixed(2)} - aaH, ${HANDS.rib[1].toFixed(2)} + aaH, rib)) * up * open;
    float foot = (1.0 - smoothstep(0.02, 0.2 + aaH, abs(rib - ${(HANDS.rib[1] + 0.12).toFixed(2)}))) * up * open * (0.2 / max(0.2, 2.0 * aaH));
    andAlb *= 1.0 + 0.05 * cover; andCoat = mix(andCoat, 0.85, 0.55 * cover); andCoatR = mix(andCoatR, 0.09, 0.55 * cover); andRgh -= 0.04 * cover;
    float gro = (1.0 - smoothstep(0.07, 0.16 + aaH, abs(hd))) * up * (0.16 / max(0.16, 2.0 * aaH)), screw = (1.0 - smoothstep(-aaH, aaH, sc)) * up, sock = (1.0 - smoothstep(-aaH, aaH, hndHex(vec2(sc + 1.0, 0.0), 0.5))) * screw;
    andAlb = mix(andAlb, andAlb * 0.22, max(foot, gro)); andCoat *= 1.0 - max(foot, gro); andRgh = mix(andRgh, 0.7, gro);
    andAlb = mix(andAlb, hSteel, screw); andAlb = mix(andAlb, vec3(0.012), sock); andMetal = mix(andMetal, 1.0, screw * (1.0 - sock)); andRgh = mix(andRgh, 0.36, screw); andCoat *= 1.0 - screw; hBody *= 1.0 - screw;
    // (the covers stand ${HANDS.rib[0].toFixed(2)} mm on the shell with a bevel 0.45 mm wide: made here, pixel by pixel, from the distance to the cover's middle line. Made in the mesh, the
    //  bevel was a comb of teeth where the light grazes the hand: a mesh of half a millimetre cannot carry it.)
    { float hb = -(0.00025 * gro + 0.0003 * sock), hc = ${(HANDS.rib[0] * 0.001).toFixed(6)} * up * open, r0 = ${(HANDS.rib[1] - 0.45).toFixed(2)}, r1 = ${HANDS.rib[1].toFixed(2)};
      hA0 += hb + hc * (1.0 - smoothstep(r0, r1, rib)); hAx += hb + hc * (1.0 - smoothstep(r0, r1, rib + dFdx(rib))); hAy += hb + hc * (1.0 - smoothstep(r0, r1, rib + dFdy(rib))); }
    vec2 lr = vec2((b.y - 7.2) / 2.6, (b.x - 58.0) / 3.9);      // L or R, 3.9 mm tall, beside the hatch
    if (up > 0.5 && lr.x > 0.0 && lr.x < 1.0 && lr.y > 0.0 && lr.y < 1.0 && mmpp < 0.6) { vec2 st = hSide > 0.5 ? vec2(1.0 - lr.x, 1.0 - lr.y) : vec2(lr.x, 1.0 - lr.y); float ink = hndGlyph(mix(21.0, 27.0, hSide), st, dFdx(lr), dFdy(lr)) * smoothstep(0.6, 0.25, mmpp) * smoothstep(0.2, 0.5, andMid * 0.8 + 0.4);
      andAlb = mix(andAlb, ${kind === 'black' ? 'vec3(0.55, 0.56, 0.58)' : 'uAndPaint'}, ink * 0.9); andRgh = mix(andRgh, 0.6, ink); andCoat *= 1.0 - 0.7 * ink; }
  }
  ${dbg ? 'andEmis += 0.6 * (hT < 0.5 ? vec3(1.0, 0.1, 0.1) : hT < 1.5 ? vec3(0.1, 1.0, 0.1) : hT < 2.5 ? vec3(0.1, 0.2, 1.0) : hT < 3.5 ? vec3(1.0, 1.0, 0.0) : vec3(1.0, 0.0, 1.0));' : ''}
  andH0 = andH0 * hBody + hA0; andHx = andHx * hBody + (hAx == 0.0 && hAy == 0.0 ? hA0 : hAx); andHy = andHy * hBody + (hAx == 0.0 && hAy == 0.0 ? hA0 : hAy);
  diffuseColor.rgb = andAlb; roughnessFactor = clamp(andRgh, 0.03, 1.0); metalnessFactor = andMetal; }
`;
const F_LIGHT = /* glsl */`
#ifdef AND_SCREEN
  if (uScrP.x > 0.0 && hndGlass > 0.02) reflectedLight.directSpecular += andScrSpec(geometryPosition, geometryNormal, geometryViewDir, material.roughness, material.specularColor) * hndGlass;      // the unit's own screen, mirrored in the glass
#endif
`;
function handMaterial(look, kind, HU, dbg, H = HANDS) {
  const M = { ...HANDS[kind], ...(H[kind] || {}) };
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.38, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.14, ior: 1.5 }); m.name = 'android_hand_' + kind; m.side = THREE.FrontSide;
  m.onBeforeCompile = shader => { patchAndroidMaterial(m, shader, 'shell', { uniforms: look.raw, screen: 'world', v10: false }); Object.assign(shader.uniforms, HU);
    const at = (src, tag, add, before) => { if (!src.includes(tag)) console.warn('[hands] the shader has no ' + tag); return src.replace(tag, before ? add + '\n' + tag : tag + '\n' + add); };
    let vs = shader.vertexShader, fs = shader.fragmentShader;
    vs = at(vs, '#include <common>', V_PARS); vs = at(vs, '#include <beginnormal_vertex>', V_NORMAL); vs = at(vs, '#include <skinning_vertex>', V_BEGIN, true);
    fs = fs.replace('void main() {', F_PARS + '\nvoid main() {'); fs = at(fs, '#include <normal_fragment_begin>', F_SURFACE(kind, dbg, M), true); fs = at(fs, '#include <lights_fragment_end>', F_LIGHT);
    shader.vertexShader = vs; shader.fragmentShader = fs; };
  m.customProgramCacheKey = () => 'android:hand:' + kind + (dbg ? ':dbg' : '') + ':' + [M.pad, M.padRough, M.padF0].join(',');
  return m;
}

// ------------------------------------------------------------------------------------------------------------------------------------------------------
// 5. Dressing a unit
// ------------------------------------------------------------------------------------------------------------------------------------------------------
const CUTS = new WeakMap();
/** The shared shell without the stock hands: the same triangles in another order (the hands' last) and how many come before them. One per shared geometry. */
function cutOf(g, sk) { let c = CUTS.get(g); if (c) return c; const dom = dominantOf(g), I = g.index, n = I.count, hand = sk.bones.map(b => HAND_RE.test(nameOf(b))), out = new Uint32Array(n), tail = []; let k = 0;
  for (let t = 0; t < n; t += 3) { const a = I.getX(t), b = I.getX(t + 1), d = I.getX(t + 2); if (hand[dom[a]] && hand[dom[b]] && hand[dom[d]]) tail.push(a, b, d); else { out[k++] = a; out[k++] = b; out[k++] = d; } }
  out.set(tail, k); c = { index: new THREE.BufferAttribute(out, 1), keep: k, cut: tail.length / 3 }; CUTS.set(g, c); return c; }
function ownGeometry(g, sk) { const c = cutOf(g, sk), o = new THREE.BufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(c.index); o.setDrawRange(0, c.keep);
  o.boundingBox = g.boundingBox; o.boundingSphere = g.boundingSphere; o.userData = { ...g.userData, cutFrom: g, handsCut: c.cut }; return o; }
// the typing hand's own numbers (assets/characters/pose.js HAND.typing and typingHand): knuckle, middle and end joint at rest, and what a press of 1 adds
const TYPING = { Index: [32.5, 40, 20], Middle: [31, 42, 21], Ring: [30, 41, 21], Pinky: [31.7, 36, 18] }, PRESS = [11.5, -6, 2];
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _n = new THREE.Vector3(), _c = new THREE.Vector3(), _s = new THREE.Vector2();
/** How far a finger's key is pressed, read back from its three joints: the typing hand's pose with a press p has knuckle = rest + 11.5 p, middle = rest - 6 p, end = rest + 2 p.
 *  Any other pose does not fit those three lines at once and gives 0. */
function pressOf(rig, side, F) { const S = side === 'L' ? 'Left' : 'Right', sg = side === 'L' ? -1 : 1, T = TYPING[F]; if (!T) return 0; const ang = k => { const q = rig.bones[`${S}Hand${F}${k}`].quaternion; return sg * 2 * Math.atan2(q.z, q.w) / DEG; };
  const p1 = (ang(1) - T[0]) / PRESS[0], p2 = (ang(2) - T[1]) / PRESS[1], p3 = (ang(3) - T[2]) / PRESS[2]; return Math.abs(p1 - p2) < 0.1 && Math.abs(p3 - p1) < 0.3 ? p1 : 0; }

/** Dress one unit. actor: { id, rig, look }; o: { kind: 'white' | 'black', keyNormal: unit that finds a key's plane, hands: HANDS overrides, lod }. */
export function dressUnit(actor, o = {}) {
  const { rig, look } = actor, mesh = rig.surface, sk = mesh.skeleton, kind = o.kind || 'white', H = { ...HANDS, ...(o.hands || {}) }, base = analyse(rig), t0 = performance.now();
  // the unit's own shell geometries (the standard one and the close shots' one), drawn without the stock hands
  const own = new Map(), mine = g => { if (g.userData.cutFrom) return g; let c = own.get(g); if (!c) own.set(g, c = ownGeometry(g, sk)); return c; };
  const setFine0 = look.setFine; if (setFine0) { setFine0(true); mine(mesh.geometry); setFine0(false); }
  mesh.geometry = mine(mesh.geometry);
  if (setFine0) look.setFine = on => { setFine0(on); mesh.geometry = mine(mesh.geometry); return look; };
  const geo = handGeometry(base, kind, H), HU = { uHPl: { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 1, 0, 0)) }, uHAm: { value: new Float32Array(10) }, uHSeed: { value: new THREE.Vector4(hash1((actor.seed ?? look.raw.uAndSeed.value.x * 1e6) * 11 + 1), hash1((actor.seed ?? look.raw.uAndSeed.value.y * 1e6) * 13 + 2), hash1((actor.seed ?? look.raw.uAndSeed.value.z * 1e6) * 17 + 3), hash1((actor.seed ?? look.raw.uAndSeed.value.w * 1e6) * 19 + 4)) },
    uHCc: { value: Array.from({ length: 10 }, () => new THREE.Vector3()) }, uHCa: { value: Array.from({ length: 10 }, () => new THREE.Vector3(1, 0, 0)) }, uHCb: { value: Array.from({ length: 10 }, () => new THREE.Vector3(0, 0, 1)) } };
  { const sd = HU.uHSeed.value; geo.userData.pads.forEach((pd, s) => { if (!pd) return; const dx = (hash1(s * 5 + 1 + Math.floor(sd.x * 9973)) - 0.5) * 0.0032, dz = (hash1(s * 7 + 2 + Math.floor(sd.y * 9973)) - 0.5) * 0.0026;      // each finger of each unit: its core up to 1.6 mm along, 1.3 mm across from the middle of the pad
      HU.uHCc.value[s].set(pd.c[0] + dx * pd.ea[0] + dz * pd.eb[0], pd.c[1] + dx * pd.ea[1] + dz * pd.eb[1], pd.c[2] + dx * pd.ea[2] + dz * pd.eb[2]); HU.uHCa.value[s].fromArray(pd.ea); HU.uHCb.value[s].fromArray(pd.eb); }); }
  const ug = new THREE.BufferGeometry(); for (const k in geo.attributes) ug.setAttribute(k, geo.attributes[k]); ug.setIndex(geo.index); ug.userData = geo.userData; ug.boundingSphere = geo.boundingSphere; ug.boundingBox = geo.boundingBox;      // (its own draw range: the level of detail is this unit's)
  const mat = handMaterial(look, kind, HU, !!H.debug, H), sm = new THREE.SkinnedMesh(ug, mat); sm.name = 'android_hands'; sm.frustumCulled = false; sm.castShadow = sm.receiveShadow = true; sm.bind(sk, new THREE.Matrix4());
  const holder = new THREE.Group(); holder.name = 'android_hands_holder'; holder.traverse = () => {}; holder.traverseVisible = () => {}; holder.add(sm); rig.root.add(holder);
  // The level of detail: by the pixels a millimetre of the nearer hand covers in the view that is being drawn. `shadow`: the pass that fills a light's shadow map, which is given the
  // PICTURE's camera too; it must draw the very mesh the picture draws (the frame's own height stands in for the shadow map's), because a caster that is not the receiver, even by
  // a few hundredths of a millimetre, throws streaks along the edge of the light where it grazes the hand (seen in g6_mouse at 3840x2160: a torn, combed edge to the shadow on the
  // side of the hand, where the stock hand has a clean one).
  const mid = [rig.bones.LeftHandMiddle1, rig.bones.RightHandMiddle1], lodOf = (renderer, camera, shadow) => { const e = camera.projectionMatrix.elements; if (e[15] !== 0) return 2; let d = 1e9; for (const b of mid) d = Math.min(d, _c.setFromMatrixPosition(b.matrixWorld).distanceTo(_v.setFromMatrixPosition(camera.matrixWorld)));
    const rt = shadow ? null : renderer.getRenderTarget(), hpx = shadow ? Math.max(UHD.h, renderer.getDrawingBufferSize(_s).y) : rt ? rt.height : renderer.getDrawingBufferSize(_s).y, pxmm = e[5] * hpx / 2 / Math.max(d - 0.07, 0.02) / 1000; return o.lod ?? (pxmm > H.lodPx[0] ? 0 : pxmm > H.lodPx[1] ? 1 : 2); };
  const range = L => { const r = ug.userData.lod[L]; ug.setDrawRange(r.start, r.count); };
  const up = o.keyNormal || (() => _n.set(0, 1, 0));
  sm.onBeforeRender = (renderer, scene, camera) => { range(lodOf(renderer, camera)); const amt = HU.uHAm.value;
    for (let s = 0; s < 10; s++) { amt[s] = 0; const side = s < 5 ? 'L' : 'R', F = FINGERS[s % 5], pad = ug.userData.pads[s]; if (!pad || F === 'Thumb') continue; const p = pressOf(rig, side, F), a = H.give * 0.001 * ss(0.62, 0.98, p); if (!(a > 0)) continue;
      // the key's plane in this fingertip's own bind space: its normal turned back through the bone, set against the pad's lowest point along it
      const bi = pad.bi; _m.multiplyMatrices(sk.bones[bi].matrixWorld, sk.boneInverses[bi]); const e = _m.elements, nw = up(actor, side, F), sc = Math.hypot(e[0], e[1], e[2]) || 1, nx = (e[0] * nw.x + e[1] * nw.y + e[2] * nw.z) / sc, ny = (e[4] * nw.x + e[5] * nw.y + e[6] * nw.z) / sc, nz = (e[8] * nw.x + e[9] * nw.y + e[10] * nw.z) / sc;
      let lo = 1e9; const P = pad.pts; for (let i = 0; i < P.length; i += 3) { const h = P[i] * nx + P[i + 1] * ny + P[i + 2] * nz; if (h < lo) lo = h; } HU.uHPl.value[s].set(nx, ny, nz, lo); amt[s] = a; } };
  sm.onBeforeShadow = (renderer, object, camera) => range(lodOf(renderer, camera, true));
  // (ITEM 7, the pin-point lamp on the back of each hand, was offered behind a switch in round 1 and is TAKEN OUT in round 2: on the four answer sheets it tinted nothing, and with
  //  a hand at a head it lit the helmet beside it; both watchers and the builder would leave it off, and a switch that can light a point beside a head is better not there.
  //  The module as it stood with the lamp: lab/v11/fix/jawhands/work/r2/hands_r1_handed_over_0740.js.)
  const handle = { id: actor.id, kind, rig, look, mesh: sm, holder, geometry: ug, material: mat, uniforms: HU, base, own, ms: performance.now() - t0, cut: [...own.values()].map(g => g.userData.handsCut) };
  actor.hands = handle; return handle;
}
/** The made hands' own surface as the unit is posed now (the scenes' walks over rig.root do not see it): world positions of the vertices of one level of detail (0 the finest)
 *  whose bone's name matches `re`, and the triangles among them (9 numbers each, counter-clockwise seen from outside, as src/film/bodymesh.js gives them). For measuring. */
export function handSurface(handle, re = /Hand/, L = 0) { const g = handle.geometry, sk = handle.mesh.skeleton, P = g.attributes.position, J = g.attributes.skinIndex, I = g.index, r = g.userData.lod[L]; handle.rig.root.updateMatrixWorld(true);
  const ok = sk.bones.map(b => re.test(nameOf(b))), mats = new Map(), slot = new Int32Array(P.count).fill(-1), pts = [], tris = [], v = new THREE.Vector3();
  const at = i => { let s = slot[i]; if (s >= 0) return s; const b = J.getX(i); let m = mats.get(b); if (!m) mats.set(b, m = new THREE.Matrix4().multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b])); v.fromBufferAttribute(P, i).applyMatrix4(m); s = slot[i] = pts.length / 3; pts.push(v.x, v.y, v.z); return s; };
  for (let t = r.start; t < r.start + r.count; t += 3) { const a = I.getX(t); if (!ok[J.getX(a)]) continue; tris.push(at(a), at(I.getX(t + 1)), at(I.getX(t + 2))); }
  const T = new Float32Array(tris.length * 3); for (let i = 0; i < tris.length; i++) { T[i * 3] = pts[tris[i] * 3]; T[i * 3 + 1] = pts[tris[i] * 3 + 1]; T[i * 3 + 2] = pts[tris[i] * 3 + 2]; }
  return { points: new Float32Array(pts), tris: T }; }
/** For the lab's tools only (lab/v11/fix/jawhands/tools/hand_node.mjs builds the geometry in node, without a page): nothing in the film uses it. */
export const _lab = { analyse, handGeometry, sampleLump, planPhalanx };
/** Dress the seven named units of the film: the four candidates and the three black units. F: the film (F.actors, F.K). ?k={"noHands":1} leaves the stock hands. */
export function dressHands(F, o = {}) {
  const K = F.K || {}; if (K.noHands) return null; const out = {}, t0 = performance.now();
  // a key's plane: the keyboard deck of the unit's own terminal (its keys' tops lie within a few degrees of it)
  const keyNormal = (actor, side, Fn) => { const crt = actor.crt, deck = crt && crt.keyAt && crt.keyAt('h') && crt.keyAt('y') && crt.keyAt('j'); if (!deck) return _n.set(0, 1, 0);
    const a = crt.keyAt('z').position, b = crt.keyAt('/').position, c = crt.keyAt('q').position; _n.subVectors(b, a).cross(_v.subVectors(c, a)).normalize(); if (_n.y < 0) _n.negate(); return _n; };
  for (const id of ['glm54', 'glm53', 'kimi', 'deepseek', 'overseer', 'overseer2', 'overseer3']) { const a = F.actors[id]; if (!a || !a.rig || !a.look) continue;
    out[id] = dressUnit(a, { kind: /^overseer/.test(id) ? 'black' : 'white', hands: K.hands, keyNormal, lod: K.handLod, ...o }); }
  F.hands = out; const g = Object.values(out)[0]; if (g) console.log(`[hands] ${Object.keys(out).length} units dressed in ${(performance.now() - t0).toFixed(0)} ms; triangles a unit (macro, near, far): ${g.geometry.userData.triangles.join(', ')}; stock hand triangles left undrawn: ${g.cut.join(', ')}`);
  return out;
}
