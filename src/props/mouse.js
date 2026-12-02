// mouse.js: the pointing device of the HALDEN CR-TERM, built in code: a one-button desk mouse of about 1980 in the terminal's own aged grey-green ABS
// (a wedge with a crowned back, a base tray under a shadow gap, one wide keycap-coloured button hinged across the front, a ribbed strain relief and a rubber lead
// that runs to the desk's cable grommet), on a thin rubber mat. It lies to the LEFT of the keyboard: the right of the desk is the answer sheet's and the pen's,
// so the candidate points with its left hand and writes, and presses RETURN, with its right.
// Units are metres. The prop's origin is the middle of the DESK TOP (layout.js: desk centre x / z, y = DESK.height), +Z towards the sitter, +Y up: place the group
// there and everything is where it belongs.
//
//   import { createMouse } from '/src/props/mouse.js';
//   const mouse = createMouse({ seed: 5 });  mouse.group.position.set(desk.x, DESK.height, desk.z);  scene.add(mouse.group);
//   mouse.follow(gui);                                   // any source with pointerAt(t) -> { u, v } (-1..1, u right, v up) and clickTimes() -> [{ t, up }]: src/screen/gui.js
//   engine.onSubframe = (ts, ctx) => { ...; mouse.update(ts, ctx); };      // moves it, dips the button, lays the lead: a pure function of ts
//   mouse.mouseAt(t)  -> { x, z (desk-top frame: the mouse's centre), yaw (rad about +Y), press (0..1: how far the button is down), speed (m/s) }
//   mouse.worldAt(t)  -> [x, y, z] world, the middle of its back (for a camera)
//   mouse.gripAt(t)   -> { finger, middle, thumb, palm, heel: [x, y, z] world; floor (world y of the mat's top); yaw (world, rad); press }      where a LEFT hand meets it:
//                        the forefinger's and the middle finger's place on the button (they go down with it), the thumb's on its right flank, the crown of its back
//   mouse.useAt(t)    -> 0..1   how far the LEFT hand is on the mouse: on it while the pointer travels or clicks, on the keys for the keys a left hand types (A B C D
//                        are all left-hand keys), going over in the gap between the two so that it arrives 0.04 s before it is needed. From follow(gui). mouse.needs = the list
//   mouse.handAt(t, actor, w = useAt(t), opts) -> the `reach.L` entry of an Actor's direction (src/char/actor.js) that lays its left hand on the mouse: forefinger on the
//                        button, heel of the palm on the mat, the click in the finger (its knuckle bends, its tip stays on the button's top and goes down with it, the
//                        back of the hand rises a little):   d.reach = { ...d.reach, L: mouse.handAt(t, actor) };   (README: the lines for direction.js)
//   mouse.info        { size: [w, h, l], rest, travel, yaw, side }
//
// createMouse options: rest [x, z] where it lies when the pointer is at the middle of the glass (default [-0.335, 0.165]); travel [x, z] metres of travel for the pointer's
//   full half-width / half-height (default [0.050, 0.036]: the whole glass in 10 x 7 cm); yaw (rad, default -0.14: its nose turned a little towards the screen, as a left
//   hand holds it); swing (rad of extra yaw at the ends of its sideways travel, 0.07); mat (true), matSize [w, d, t]; cable (true), anchor [x, z] where the lead leaves the
//   desk top (default the lamp's grommet, [-0.275, -0.252]); casingColor, trayColor, buttonColor (hex); dust 0..1, wear 0..1, seed; shadow (true: casts and receives);
//   handHome (where the left hand is when the script never needs it: 1 = on the mouse), handMove (seconds it takes at most to go between mouse and keys, 0.42).
import * as THREE from 'three';

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// the keys a LEFT hand types (touch typing; src/char/actor.js FINGER), the radius of an android's fingertip (pose.js DIM.fingerRadius), and the hand that lies on the mouse:
// a finger table as pose.js HAND ([knuckle, middle joint, end joint, spread] degrees; thumb [in, down, roll, curl2, curl3]): forefinger and middle finger on the button,
// the ring finger on the button's left shoulder, the little finger on the mat beside the mouse, the thumb along its right flank. With this table the solved pitch is
// about 22 degrees: the palm clears the crown of the back by 6 mm and grazes its rear edge (measured: tools/hand_probe.sh)
const LEFT_KEYS = new Set([...'12345qwertasdfgzxcvb`']), FINGER_R = 0.0088;
export const MOUSE_HAND = { Thumb: [0, -1, 10, 10, 8], Index: [24, 34, 16, 4], Middle: [26, 33, 16, 0], Ring: [26.5, 34, 16, -1], Pinky: [40, 46, 22, -6] };
// width, length; loft y of back, front and of the split under the button; tray height; top fillet
const W = 0.062, LEN = 0.100, YB = -LEN / 2, YF = LEN / 2, YS = 0.0115, GAP = 0.0008, TRAY = 0.0088, RT = 0.0052;
/** Height of the top along the body (loft y: + = the nose) and across it (a crowned back, falling 3 mm to the flanks). */
function top(x, y) { const s = (y - YB) / LEN, h = s < 0.42 ? lerp(0.0215, 0.0312, smooth(0, 0.42, s)) : lerp(0.0312, 0.0192, smooth(0.42, 1.02, s)), u = clamp(Math.abs(x) / (W / 2)); return h - 0.0030 * u * u; }

// ------------------------------------------------------------------------------------------------ geometry: lofted rings with a corner radius of their own at each corner
/** Outline of a rectangle x0..x1, y0..y1 with corner radii [x1y0, x1y1, x0y1, x0y0] (counter-clockwise seen from +Z): [{ x, y, nx, ny, c }]. */
function ringPts(x0, x1, y0, y1, r, nc, nx, ny) {
  const out = [], R = r.map(v => Math.max(1e-5, Math.min(v, (x1 - x0) / 2, (y1 - y0) / 2)));
  const edge = (ax, ay, bx, by, n, ux, uy) => { for (let i = 1; i < n; i++) out.push({ x: lerp(ax, bx, i / n), y: lerp(ay, by, i / n), nx: ux, ny: uy, c: 0 }); };
  const arc = (cx, cy, rr, a0) => { for (let i = 0; i <= nc; i++) { const a = a0 + (Math.PI / 2) * i / nc; out.push({ x: cx + rr * Math.cos(a), y: cy + rr * Math.sin(a), nx: Math.cos(a), ny: Math.sin(a), c: rr > 0.002 ? 1 : 0.4 }); } };
  edge(x1, y0 + R[0], x1, y1 - R[1], ny, 1, 0); arc(x1 - R[1], y1 - R[1], R[1], 0); edge(x1 - R[1], y1, x0 + R[2], y1, nx, 0, 1); arc(x0 + R[2], y1 - R[2], R[2], Math.PI / 2);
  edge(x0, y1 - R[2], x0, y0 + R[3], ny, -1, 0); arc(x0 + R[3], y0 + R[3], R[3], Math.PI); edge(x0 + R[3], y0, x1 - R[0], y0, nx, 0, -1); arc(x1 - R[0], y0 + R[0], R[0], 1.5 * Math.PI);
  return out;
}
/** Loft a skin through rings in order (as src/props/crt.js loft): ring = { pts, z | zf(x, y), edge (0..1 exposed edge: wears), cav (0..1 crease: holds dirt), hard (a new smoothing group) }. */
function loft(rings, { capStart = false, capEnd = false, matrix = null } = {}) {
  const P = rings.map(r => r.pts.map(p => ({ ...p, z: r.zf ? r.zf(p.x, p.y) : r.z })));
  const N = P.length, M = P[0].length, pos = [], nor = [], uv = [], wear = [], idx = [], a = new THREE.Vector3(), b = new THREE.Vector3(), v = new THREE.Vector3(); let vAcc = 0;
  for (let i = 0; i < N; i++) { const r = rings[i], up = i + 1 < N && !rings[i + 1].hard ? P[i + 1] : P[i], dn = i > 0 && !r.hard ? P[i - 1] : P[i];
    if (i > 0) vAcc += Math.hypot(P[i][0].x - P[i - 1][0].x, P[i][0].y - P[i - 1][0].y, P[i][0].z - P[i - 1][0].z);
    for (let j = 0; j < M; j++) { const p = P[i][j], pa = P[i][(j + 1) % M], pb = P[i][(j + M - 1) % M], dxy = Math.hypot(pa.x - pb.x, pa.y - pb.y), nl = Math.hypot(p.nx, p.ny) || 1;
      a.set(-p.ny / nl, p.nx / nl, dxy > 1e-7 ? (pa.z - pb.z) / dxy : 0); b.set(up[j].x - dn[j].x, up[j].y - dn[j].y, up[j].z - dn[j].z); v.crossVectors(a, b); if (v.lengthSq() < 1e-18) v.set(p.nx, p.ny, 0); v.normalize();
      if (r.nf) { const q = r.nf(p.x, p.y); v.set(q[0], q[1], q[2]).normalize(); }
      pos.push(p.x, p.y, p.z); nor.push(v.x, v.y, v.z); uv.push(j / M, vAcc); wear.push(Math.max(r.edge || 0, p.c * (r.corner ?? 0.3)), r.cav || 0); } }
  for (let i = 0; i + 1 < N; i++) { if (rings[i + 1].hard) continue; for (let j = 0; j < M; j++) { const A = i * M + j, B = i * M + (j + 1) % M; idx.push(A, B, B + M, A, B + M, A + M); } }
  const cap = (i, sign, mode) => { const pts = P[i], c = { x: 0, y: 0, z: 0 }; for (const p of pts) { c.x += p.x / M; c.y += p.y / M; c.z += p.z / M; }
    v.set(0, 0, 0); for (let j = 0; j < M; j++) { const p = pts[j], q = pts[(j + 1) % M]; v.x += (p.y - q.y) * (p.z + q.z); v.y += (p.z - q.z) * (p.x + q.x); v.z += (p.x - q.x) * (p.y + q.y); } v.normalize().multiplyScalar(sign);
    const r = rings[i], base = pos.length / 3; let first = i * M; if (mode === 'smooth') { if (r.zf) c.z = r.zf(c.x, c.y); if (r.nf) { const q = r.nf(c.x, c.y); v.set(q[0], q[1], q[2]).normalize().multiplyScalar(sign); } } else first = base + 1;
    pos.push(c.x, c.y, c.z); nor.push(v.x, v.y, v.z); uv.push(0.5, vAcc); wear.push(0, r.cav || 0);
    if (mode !== 'smooth') for (const p of pts) { pos.push(p.x, p.y, p.z); nor.push(v.x, v.y, v.z); uv.push(0.5, vAcc); wear.push(0, r.cav || 0); }
    for (let j = 0; j < M; j++) { const A = first + j, B = first + (j + 1) % M; if (sign > 0) idx.push(base, A, B); else idx.push(base, B, A); } };
  if (capStart) cap(0, -1, capStart); if (capEnd) cap(N - 1, 1, capEnd);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aWear', new THREE.Float32BufferAttribute(wear, 2)); g.setIndex(idx); if (matrix) g.applyMatrix4(matrix); return g;
}
// loft (x, y, z) -> (x, z, -y): rings lie flat, the loft climbs +Y, loft +y (the nose) points to -Z
const UPRIGHT = new THREE.Matrix4().makeRotationX(-Math.PI / 2);

// ------------------------------------------------------------------------------------------------ aged ABS (the terminal's own plastic: src/props/crt.js, without its keycap and slot branches)
const NOISE = /* glsl */`
float mh13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float mn3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(mh13(i), mh13(i + vec3(1, 0, 0)), f.x), mix(mh13(i + vec3(0, 1, 0)), mh13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(mh13(i + vec3(0, 0, 1)), mh13(i + vec3(1, 0, 1)), f.x), mix(mh13(i + vec3(0, 1, 1)), mh13(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
float mfbm(vec3 p) { return 0.5 * mn3(p) + 0.3 * mn3(p * 2.03 + 7.1) + 0.2 * mn3(p * 4.1 + 3.3); }
`;
const FRAG_PARS = NOISE + /* glsl */`
uniform float uGrain, uDust, uWear, uAge, uSeed, uWeave; uniform vec4 uShine; varying vec3 vOP; varying vec3 vON; varying vec2 vWear;
float plasticH(vec3 p, float fine, float meso) { return uGrain * (fine * 0.000026 * (mn3(p * 4200.0) + 0.6 * mn3(p * 9300.0 + 5.0)) + meso * 0.00004 * mn3(p * 950.0 + 2.0) + 0.00010 * mn3(p * 60.0 + 9.0))
  + uWeave * fine * 0.00005 * (sin(p.x * 5200.0) * sin(p.z * 5200.0)); }
vec3 bumpN(vec3 N, float h0, float hx, float hy) { vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition), r1 = cross(dpdy, N), r2 = cross(N, dpdx); float det = dot(dpdx, r1);
  return normalize(abs(det) * N - sign(det) * ((hx - h0) * r1 + (hy - h0) * r2)); }
`;
const FRAG_MAIN = /* glsl */`
{
  vec3 pp = vOP + uSeed, dpx = dFdx(vOP), dpy = dFdy(vOP); float px = max(length(dpx), length(dpy));
  float fFine = 1.0 - smoothstep(0.3, 0.8, px * 4200.0), fMeso = 1.0 - smoothstep(0.3, 0.8, px * 950.0), tone = mfbm(pp * 9.0 + 1.7), up = smoothstep(0.25, 0.95, vON.y);
  // where a palm and a fingertip have lain for years the grain is rubbed down to a sheen
  float shine = uShine.w * up * (1.0 - smoothstep(0.35, 1.0, length((vOP.xz - uShine.xy) / vec2(uShine.z, uShine.z * 1.5)))) * (0.55 + 0.45 * mn3(pp * 260.0));
  fFine *= 1.0 - 0.9 * shine;
  float h0 = plasticH(pp, fFine, fMeso), hx = plasticH(pp + dpx, fFine, fMeso), hy = plasticH(pp + dpy, fFine, fMeso);
  normal = bumpN(normal, h0, hx, hy);
  diffuseColor.rgb *= 0.89 + 0.22 * tone;
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.16, 1.03, 0.78), uAge * smoothstep(0.35, 0.8, mfbm(pp * 5.0 + 11.0)));
  float smudge = smoothstep(0.45, 0.78, mfbm(pp * 23.0 + 4.0));
  roughnessFactor += 0.12 * (tone - 0.5) - 0.17 * smudge * uWear + (1.0 - fFine) * 0.04;
  float wear = uWear * smoothstep(0.30, 0.75, vWear.x * (0.5 + 0.95 * mn3(pp * 170.0)));
  roughnessFactor -= 0.20 * wear; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.30 + 0.010, 0.6 * wear);
  roughnessFactor = mix(roughnessFactor, 0.22, 0.8 * shine); diffuseColor.rgb *= 1.0 - 0.10 * shine;
  float grime = uDust * vWear.y * (0.6 + 0.4 * mn3(pp * 380.0)); diffuseColor.rgb *= 1.0 - 0.55 * grime; roughnessFactor += 0.25 * grime;
  float dust = uDust * clamp(up * (0.25 + 0.75 * mfbm(pp * 31.0 + 2.0)) * (1.0 - 0.8 * shine) + 0.25 * vWear.y, 0.0, 1.0);
  dust += uDust * fFine * up * 0.5 * step(0.972, mn3(pp * 2600.0)); dust = clamp(dust, 0.0, 1.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.285, 0.26), 0.5 * dust);
  roughnessFactor = clamp(mix(roughnessFactor, 0.95, 0.75 * dust), 0.08, 1.0);
}
`;
function plastic({ color = 0x414d46, roughness = 0.5, grain = 1, dust = 0.4, wear = 0.6, age = 0.4, seed = 0, shine = [0, 0, 0.02, 0], weave = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 });
  const U = { uGrain: { value: grain }, uDust: { value: dust }, uWear: { value: wear }, uAge: { value: age }, uSeed: { value: seed * 0.371 }, uShine: { value: new THREE.Vector4(...shine) }, uWeave: { value: weave } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aWear; varying vec3 vOP; varying vec3 vON; varying vec2 vWear;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal; vWear = aWear;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS).replace('#include <normal_fragment_maps>', FRAG_MAIN); };
  m.customProgramCacheKey = () => 'halden-mouse-plastic'; m.userData.uniforms = U; return m;
}

// ------------------------------------------------------------------------------------------------ the parts
function shellRings(y0, y1, radii, lift, { nc = 5, nx = 8, ny = 12 } = {}) {
  const hw = W / 2, R = [], q = Math.PI / 2, ring = (d, o) => ({ pts: ringPts(-hw + d, hw - d, y0 + d, y1 - d, radii.map(r => Math.max(r - d, 0.0004)), nc, nx, ny), ...o }), T = (x, y) => top(x, y) + lift;
  R.push(ring(0.0012, { z: TRAY + GAP }), ring(0.0002, { z: TRAY + GAP + 0.0002, edge: 0.5 }), ring(0, { z: TRAY + GAP + 0.0010, edge: 0.6 }), ring(0, { zf: (x, y) => T(x, y) - RT }));
  for (let k = 1; k <= 5; k++) { const f = q * k / 5; R.push(ring(RT * (1 - Math.cos(f)), { zf: (x, y) => T(x, y) - RT + RT * Math.sin(f), edge: 0.9, corner: 0.9 })); }
  // the crowned top itself: its normals come from the height function
  const e = 0.0004, nf = (x, y) => [-(top(x + e, y) - top(x - e, y)) / (2 * e), -(top(x, y + e) - top(x, y - e)) / (2 * e), 1], i1 = RT + 0.003, i3 = Math.min(hw, (y1 - y0) / 2) - 0.003;
  for (const k of [0, 0.3, 0.62, 1]) R.push(ring(lerp(i1, i3, k), { zf: T, nf }));
  return R;
}
function buildParts(o, mats) {
  const flat = o.look === 'flat';      // v11 owner27 deskfuture: the slim device: the back and the button are the old ones to the micrometre (the hand's own measures, top(), lie on them); the tray is a small dark plinth they float on; no lead, no sleeve, no maker's line
  const hw = W / 2, rc = 0.0095, cast = m => { m.castShadow = m.receiveShadow = !!o.shadow; return m; };
  const body = new THREE.Group(), ring = (d, z, extra) => ({ pts: ringPts(-hw + d, hw - d, YB + d, YF - d, [rc, rc, rc, rc].map(r => Math.max(r - d, 0.0004)), 5, 6, 12), z, ...extra });
  // the base tray, and the dark gap between it and the two shells
  const tray = flat ? cast(new THREE.Mesh(loft([ring(0.0105, 0.0004), ring(0.0095, 0.0012), ring(0.0095, TRAY + GAP + 0.0004)], { capStart: true, matrix: UPRIGHT }), mats.tray)) /* v11 owner27 deskfuture */ : cast(new THREE.Mesh(loft([ring(0.0032, 0.0004), ring(0.0012, 0.0007, { edge: 0.4 }), ring(0, 0.0024, { edge: 0.6 }), ring(0, TRAY - 0.0006, { edge: 0.3 }), ring(0.0005, TRAY, { edge: 0.8 }), ring(0.0016, TRAY, { cav: 1 }), ring(0.0016, TRAY + GAP + 0.0004, { cav: 1 })],
    { capStart: true, capEnd: true, matrix: UPRIGHT }), mats.tray));
  // the back shell (under the palm) and the button, one section of the same wedge each, a hair's gap between them
  // (ringPts takes radii as [x1y0, x1y1, x0y1, x0y0]: with loft +y the nose, the back shell's two rear corners are the y0 pair and its split edge the y1 pair)
  const back = cast(new THREE.Mesh(loft(shellRings(YB, YS, [rc, 0.0007, 0.0007, rc], 0), { capStart: true, capEnd: 'smooth', matrix: UPRIGHT }), mats.shell));
  const hingeY = top(0, YS + GAP) + 0.0003, btnGeo = loft(shellRings(YS + GAP, YF, [0.0007, rc, rc, 0.0007], 0.0003), { capStart: true, capEnd: 'smooth', matrix: UPRIGHT });
  // the hinge line (world -z = loft +y) becomes the button's origin
  btnGeo.translate(0, -hingeY, YS + GAP);
  const button = cast(new THREE.Mesh(btnGeo, mats.button)), hinge = new THREE.Group(); hinge.position.set(0, hingeY, -(YS + GAP)); hinge.add(button);
  // strain relief: a ribbed rubber sleeve out of the tray's nose
  const prof = [[0.0040, 0], [0.0040, 0.0012], [0.0036, 0.0020]]; for (let i = 0; i < 5; i++) { const y = 0.0026 + i * 0.0026, r = 0.0035 - i * 0.00022; prof.push([r, y], [r, y + 0.0014], [r - 0.0006, y + 0.0018], [r - 0.0006, y + 0.0024]); } prof.push([0.0024, 0.0162], [0.0022, 0.0170]);
  const boot = cast(new THREE.Mesh(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(p[0], p[1])), 20), mats.rubber)); boot.rotation.x = -Math.PI / 2; boot.position.set(0, 0.0046, -YF + 0.0008);
  body.add(tray, back, hinge, boot); if (flat) boot.visible = false;      // v11 owner27 deskfuture:
  // the maker's name, silk-screened on the back shell by the heel of the hand (legible only in a macro)
  { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const draw = () => { const g = c.getContext('2d'); g.clearRect(0, 0, 512, 96); g.fillStyle = 'rgba(206,202,182,0.82)'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '600 64px "CRT Label", "Barlow Condensed", "Helvetica Neue", Arial, sans-serif'; try { g.letterSpacing = '14px'; } catch (e) { /* older canvas */ } g.fillText('HALDEN', 256, 50); t.needsUpdate = true; };
    draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
    const yl = YB + 0.0145, e = 0.0004, sl = Math.atan2(top(0, yl + e) - top(0, yl - e), 2 * e), lab = new THREE.Mesh(new THREE.PlaneGeometry(0.024, 0.0045), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    lab.rotation.set(-Math.PI / 2 + sl, 0, 0); lab.position.set(0, top(0, yl) + 0.00012, -yl); lab.receiveShadow = !!o.shadow; body.add(lab); body.userData.label = lab; if (flat) lab.visible = false; /* v11 owner27 deskfuture */ }
  return { body, tray, back, button, hinge, boot, bootTip: new THREE.Vector3(0, 0.0046, -YF - 0.0160) };
}
function blobShadow() { const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 192);
  g.filter = 'blur(13px)'; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(30, 34, 68, 124, 16); g.fill(); g.filter = 'none';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; }

// ------------------------------------------------------------------------------------------------ createMouse
export function createMouse(opts = {}) {
  const o = { rest: [-0.335, 0.165], travel: [0.050, 0.036], yaw: -0.14, swing: 0.07, mat: true, matSize: [0.215, 0.190, 0.0022], cable: true, anchor: [-0.275, -0.252], casingColor: 0x414d46, trayColor: 0x1d221f, buttonColor: 0x8d8a7c, dust: 0.4, wear: 0.6, seed: 1, shadow: true, handHome: 1, handMove: 0.42, look: 'old', ...opts };
  const group = new THREE.Group(); group.name = 'mouse';
  const flat = o.look === 'flat'; if (flat) o.cable = false;      // v11 owner27 deskfuture: (look: 'flat': src/film/film.js; a device of this city has no lead)
  const mats = { shell: plastic({ color: o.casingColor, dust: o.dust, wear: o.wear, seed: o.seed, shine: [0, 0.010, 0.026, 0.5 * o.wear / 0.6] }), tray: plastic({ color: o.trayColor, roughness: 0.55, dust: o.dust * 1.4, wear: o.wear * 0.6, age: 0, seed: o.seed + 1 }),
    button: plastic({ color: o.buttonColor, roughness: 0.5, grain: 0.8, dust: o.dust * 0.7, wear: o.wear, age: 0.7, seed: o.seed + 2, shine: [0.004, -0.034, 0.015, 0.6 * o.wear / 0.6] }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0b0b0a, roughness: 0.42 }), mat: plastic({ color: 0x0d1210, roughness: 0.86, grain: 1.2, dust: o.dust * 1.6, wear: 0.25, age: 0, seed: o.seed + 3, weave: 1, shine: [0, 0.002, 0.058, 0.5] /* v11 owner21 deskrich: the mat is rubbed smooth where the mouse has run for years */ }) };
  if (flat) { mats.shell = new THREE.MeshPhysicalMaterial({ color: 0xaeb2b6, roughness: 0.3, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.14 }); mats.button = new THREE.MeshPhysicalMaterial({ color: 0x08090b, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 });
    mats.tray = new THREE.MeshStandardMaterial({ color: 0x040405, roughness: 0.85 }); mats.mat = new THREE.MeshPhysicalMaterial({ color: 0x0b0c0f, roughness: 0.24, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.12 });
    /* v11 owner27 deskfuture5: THE GLASS PAD HAS BEEN USED: the streaks of the last wipe (long, along one diagonal) and the prints of a palm's heel lie in its gloss alone: seen where the lamp and the hall mirror in it, moving as the lens moves. They fade before they could alias. */
    mats.mat.onBeforeCompile = sh => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPadP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPadP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPadP;' + NOISE).replace('#include <lights_physical_fragment>', /* glsl */`#include <lights_physical_fragment>
        { vec2 pp = vPadP.xz, wd = vec2(0.92, 0.39); float px = max(length(dFdx(pp)), length(dFdy(pp))), fine = 1.0 - smoothstep(0.0004, 0.0012, px);
          float streak = smoothstep(0.38, 0.78, mfbm(vec3(dot(pp, wd) * 16.0, dot(pp, vec2(-wd.y, wd.x)) * 380.0, 1.3))) * fine;
          float prints = smoothstep(0.52, 0.78, mfbm(vec3(pp * 42.0, 4.0))) * (0.5 + 0.5 * mn3(vec3(pp * 1300.0, 2.0)) * fine);
          float used = clamp(0.42 * streak + 0.5 * prints, 0.0, 1.0);      /* (the local probe: at 0.75 the pad read as brushed metal) */
          material.roughness = clamp(material.roughness + 0.30 * used, 0.04, 1.0); material.clearcoatRoughness = clamp(material.clearcoatRoughness + 0.42 * used, 0.02, 1.0); material.clearcoat *= 1.0 - 0.35 * used; }`); };
    mats.mat.customProgramCacheKey = () => 'halden-mouse-pad-used'; }      // v11 owner27 deskfuture: ceramic, black glass, a pad of dark glass
  const P = buildParts(o, mats), matY = o.mat ? o.matSize[2] : 0; group.add(P.body);
  // the mat: a thin rubber sheet with a rolled edge
  let mat = null; if (o.mat) { const [mw, md, mt] = o.matSize, ring = (d, z, extra) => ({ pts: ringPts(-mw / 2 + d, mw / 2 - d, -md / 2 + d, md / 2 - d, [0.012, 0.012, 0.012, 0.012].map(r => Math.max(r - d, 0.0004)), 5, 10, 8), z, ...extra });
    mat = new THREE.Mesh(loft([ring(0.0010, 0.0001), ring(0, 0.0007, { edge: 0.5 }), ring(0.0002, mt - 0.0005, { edge: 0.8 }), ring(0.0009, mt, { edge: 1 }), ring(0.004, mt), ring(0.03, mt), ring(0.07, mt)], { capEnd: 'smooth', matrix: UPRIGHT }), mats.mat);
    mat.position.set(o.rest[0], 0, o.rest[1] + 0.004); mat.rotation.y = 0.035; mat.receiveShadow = !!o.shadow; mat.castShadow = false; group.add(mat);
    // v11 owner21 deskrich: the mat's print: a fine tracking grid and a border line in pale ink, the maker's line in one corner, all worn away where the mouse
    //   works and scuffed elsewhere. A picture 0.06 mm over the rubber: nothing a hand lies on has moved.
    if (!flat) /* v11 owner27 deskfuture: (the glass pad carries no print) */ { const c = document.createElement('canvas'), K = 9, cw = Math.round(mw * 1000 * K), ch = Math.round(md * 1000 * K); c.width = cw; c.height = ch; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
      const draw = () => { const g = c.getContext('2d'), mmx = v => v * K; let a = (o.seed * 2654435761) >>> 0; const r = () => { a = (a + 0x6D2B79F5) | 0; let q = Math.imul(a ^ (a >>> 15), 1 | a); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296; };
        g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, cw, ch); g.strokeStyle = 'rgba(150,158,146,0.20)'; g.lineWidth = mmx(0.12);
        for (let x = 10; x <= mw * 1000 - 10 + 0.01; x += 3) { g.beginPath(); g.moveTo(mmx(x), mmx(10)); g.lineTo(mmx(x), ch - mmx(10)); g.stroke(); } for (let y = 10; y <= md * 1000 - 10 + 0.01; y += 3) { g.beginPath(); g.moveTo(mmx(10), mmx(y)); g.lineTo(cw - mmx(10), mmx(y)); g.stroke(); }
        g.strokeStyle = 'rgba(176,180,164,0.5)'; g.lineWidth = mmx(0.35); g.beginPath(); g.roundRect(mmx(6.5), mmx(6.5), cw - mmx(13), ch - mmx(13), mmx(7)); g.stroke();
        g.fillStyle = 'rgba(184,186,170,0.62)'; g.textBaseline = 'alphabetic'; g.textAlign = 'right'; g.font = `600 ${mmx(3.1)}px "CRT Label", "Barlow Condensed", "Helvetica Neue", Arial, sans-serif`; try { g.letterSpacing = `${mmx(0.5)}px`; } catch (e) { /* older canvas */ }
        g.clearRect(cw - mmx(72), ch - mmx(10.2), mmx(63), mmx(5.4)); g.fillText('HALDEN  CR-M  TRACKING SURFACE', cw - mmx(11), ch - mmx(5.6));
        g.globalCompositeOperation = 'destination-out';
        const wear = g.createRadialGradient(cw * 0.5, ch * 0.47, mmx(8), cw * 0.5, ch * 0.47, mmx(62)); wear.addColorStop(0, 'rgba(0,0,0,0.96)'); wear.addColorStop(0.55, 'rgba(0,0,0,0.7)'); wear.addColorStop(1, 'rgba(0,0,0,0)'); g.save(); g.translate(0, ch * 0.47 * (1 - 0.78)); g.scale(1, 0.78); g.fillStyle = wear; g.fillRect(0, 0, cw, ch / 0.78); g.restore();
        const heel = g.createRadialGradient(cw * 0.5, ch * 0.86, 0, cw * 0.5, ch * 0.86, mmx(34)); heel.addColorStop(0, 'rgba(0,0,0,0.85)'); heel.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = heel; g.fillRect(0, 0, cw, ch);
        g.lineCap = 'round'; for (let i = 0; i < 150; i++) { g.strokeStyle = `rgba(0,0,0,${0.25 + 0.6 * r()})`; g.lineWidth = mmx(0.1 + r() * r() * 0.9); const x = r() * cw, y = r() * ch, an = r() * 6.283, l = mmx(2 + r() * r() * 30); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(an) * l, y + Math.sin(an) * l); g.stroke(); }
        g.globalCompositeOperation = 'source-over'; t.needsUpdate = true; };
      draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
      const pr = new THREE.Mesh(new THREE.PlaneGeometry(mw, md), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      pr.rotation.x = -Math.PI / 2; pr.position.y = mt + 0.00006; pr.receiveShadow = !!o.shadow; pr.name = 'mat-print'; mat.add(pr); } }
  // a soft contact shadow that goes with it (no light near the desk casts a shadow map for it in most shots)
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(W * 128 / 68 * 1.06, LEN * 192 / 124 * 1.05), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: blobShadow(), transparent: true, opacity: 0.7, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.renderOrder = 2; group.add(blob);
  // the lead: from the strain relief over the desk to the grommet, laid again whenever the mouse moves
  const SEG = 72, RAD = 8, cr = 0.0021; let cable = null, cableKey = '';
  if (o.cable) { const g = new THREE.BufferGeometry(), n = (SEG + 1) * RAD, idx = []; g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    for (let i = 0; i < SEG; i++) for (let k = 0; k < RAD; k++) { const A = i * RAD + k, B = i * RAD + (k + 1) % RAD; idx.push(A, A + RAD, B + RAD, A, B + RAD, B); } g.setIndex(idx);
    cable = new THREE.Mesh(g, mats.rubber); cable.castShadow = cable.receiveShadow = !!o.shadow; cable.frustumCulled = false; group.add(cable); }
  const _a = new THREE.Vector3(), _d = new THREE.Vector3(), _n = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _p = new THREE.Vector3();
  function layCable(m) {
    const key = m.x.toFixed(5) + '|' + m.z.toFixed(5) + '|' + m.yaw.toFixed(4); if (key === cableKey) return; cableKey = key;
    // the mouse's nose points along -Z turned by yaw
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw), tip = P.bootTip, A = new THREE.Vector3(m.x + tip.x * c + tip.z * s, matY + tip.y, m.z - tip.x * s + tip.z * c), dir = new THREE.Vector3(-s, 0, -c);
    const edge = o.mat ? o.rest[1] + 0.004 - o.matSize[1] / 2 : -1e9, onMat = z => (z > edge ? matY : 0);
    const B = A.clone().addScaledVector(dir, 0.020); B.y = onMat(B.z) + cr + 0.0005; const C = B.clone().addScaledVector(dir, 0.03); C.y = onMat(C.z) + cr;
    // what the lead has to spare bows out to the left
    const W1 = new THREE.Vector3(o.rest[0] - 0.012, cr, o.rest[1] - 0.205), slack = 0.012 + 0.8 * Math.max(0, 0.105 - C.distanceTo(W1)), M = C.clone().lerp(W1, 0.5); M.x -= slack; M.y = onMat(M.z) + cr;
    const ax = o.anchor[0], az = o.anchor[1], pts = [A, B, C, M, W1, new THREE.Vector3(lerp(W1.x, ax, 0.45) - 0.012, cr, lerp(W1.z, az, 0.55)), new THREE.Vector3(ax - 0.012, cr + 0.0006, az + 0.02), new THREE.Vector3(ax - 0.001, cr - 0.001, az + 0.003), new THREE.Vector3(ax, -0.012, az)];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), pos = cable.geometry.attributes.position, nor = cable.geometry.attributes.normal; let prevN = null;
    for (let i = 0; i <= SEG; i++) { const u = i / SEG; curve.getPoint(u, _a); curve.getTangent(u, _t).normalize();
      if (!prevN) { _n.set(0, 1, 0).addScaledVector(_t, -_t.y).normalize(); } else { _n.copy(prevN).addScaledVector(_t, -prevN.dot(_t)).normalize(); } prevN = (prevN || new THREE.Vector3()).copy(_n); _b.crossVectors(_t, _n);
      for (let k = 0; k < RAD; k++) { const a = k / RAD * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); _d.copy(_n).multiplyScalar(ca).addScaledVector(_b, sa); _p.copy(_a).addScaledVector(_d, cr); pos.setXYZ(i * RAD + k, _p.x, _p.y, _p.z); nor.setXYZ(i * RAD + k, _d.x, _d.y, _d.z); } }
    pos.needsUpdate = true; nor.needsUpdate = true; cable.geometry.computeBoundingSphere();
  }
  let src = null, clicks = [], needs = [];
  const pressAt = t => { let p = 0; for (const c of clicks) { if (c.t > t + 0.05) break; if (c.up < t - 0.12) continue; p = Math.max(p, t < c.t ? smooth(c.t - 0.03, c.t, t) : t < c.up ? 1 : 1 - smooth(c.up, c.up + 0.07, t)); } return p; };
  const api = {
    group, body: P.body, button: P.button, mat, cable, materials: mats, info: { size: [W, 0.0312, LEN], rest: o.rest, travel: o.travel, yaw: o.yaw, side: 'left' },
    /** The pointer's source: anything with pointerAt(t) -> { u, v } and (optionally) clickTimes() -> [{ t, up }]. */
    follow(source) { src = source; clicks = (source && source.clickTimes ? source.clickTimes() : []).map(c => ({ t: c.t, up: c.up ?? c.t + 0.075 })).sort((a, b) => a.t - b.t); cableKey = '';
      // what the LEFT hand is needed for, and when: the mouse (while the pointer travels or the button is pressed) or the keys (the keys a left hand types)
      const sp = source && source.pointerSpans ? source.pointerSpans(0.3) : [], ks = source && source.keyTimes ? source.keyTimes().filter(k => LEFT_KEYS.has(String(k.char).toLowerCase())) : [];
      const all = [...sp.map(x => ({ a: x.a, b: x.b, k: 1 })), ...ks.map(k => ({ a: k.t - 0.06, b: k.t + 0.10, k: 0 }))].sort((x, y) => x.a - y.a);
      needs = []; for (const n of all) { const L = needs[needs.length - 1]; if (L && L.k === n.k) L.b = Math.max(L.b, n.b); else needs.push({ ...n }); }
      api.needs = needs; return api; },
    /** How far the LEFT hand is on the mouse at t: 1 = on it, 0 = on the keys. It is where it was last needed, and goes over (in at most `handMove` seconds, eased) so
     *  that it arrives 0.04 s before it is next needed: on the mouse while the pointer travels or clicks, on the keys for the keys a left hand types. A pure function of t. */
    useAt(t) { if (!needs.length) return o.handHome; let i = 0; while (i < needs.length && needs[i].a <= t) i++; const P = i > 0 ? needs[i - 1] : null, N = i < needs.length ? needs[i] : null;
      if (!P) return N.k; if (!N || N.k === P.k) return P.k; const end = N.a - 0.04, D = clamp(end - P.b, 0.18, o.handMove); return lerp(P.k, N.k, smooth(end - D, end, t)); },
    /** Where the mouse is at t (desk-top frame), from where the pointer is: a pure function of t. */
    mouseAt(t) { const p = src ? src.pointerAt(t) : { u: 0, v: 0 }, q = src ? src.pointerAt(t - 1 / 48) : p, u = clamp(p.u, -1.05, 1.05), v = clamp(p.v, -1.05, 1.05);
      return { x: o.rest[0] + u * o.travel[0], z: o.rest[1] - v * o.travel[1], yaw: o.yaw - o.swing * u, press: pressAt(t), speed: Math.hypot((p.u - q.u) * o.travel[0], (p.v - q.v) * o.travel[1]) * 48 }; },
    update(t, ctx) { const m = api.mouseAt(t); P.body.position.set(m.x, matY, m.z); P.body.rotation.y = m.yaw; P.hinge.rotation.x = -0.020 * m.press; blob.position.set(m.x + 0.003, matY + 0.0003, m.z + 0.004); blob.rotation.z = m.yaw; if (cable) layCable(m); },
    worldAt(t) { const m = api.mouseAt(t); group.updateWorldMatrix(true, false); return _p.set(m.x, matY + 0.02, m.z).applyMatrix4(group.matrixWorld).toArray(); },
    gripAt(t) { const m = api.mouseAt(t), c = Math.cos(m.yaw), s = Math.sin(m.yaw); group.updateWorldMatrix(true, false);
      const at = (x, y, z) => new THREE.Vector3(m.x + x * c + z * s, matY + y, m.z - x * s + z * c).applyMatrix4(group.matrixWorld).toArray();
      const gq = new THREE.Quaternion(); group.getWorldQuaternion(gq); const gy = new THREE.Euler().setFromQuaternion(gq, 'YXZ').y;
      const dip = 0.0009 * m.press, fy = 0.034;
      return { palm: at(0, top(0, -0.008) + 0.001, 0.008), finger: at(0.012, top(0.012, fy) + 0.0008 - dip, -fy), middle: at(-0.008, top(-0.008, fy) + 0.0008 - dip, -fy), thumb: at(W / 2 + 0.002, 0.014, -0.004), heel: at(-0.004, 0.004, 0.066),
        floor: at(0, 0, 0)[1], yaw: gy + m.yaw, press: m.press }; },
    /** A LEFT hand lying on the mouse at t, for an Actor (src/char/actor.js): the `reach.L` entry of its direction, { w, local, heading, pitch, roll, pole, fingers, lift }.
     *  The tip of the forefinger is on the button (and goes down with it), the fingers point along the mouse, and the hand is tilted until the heel of the palm lies on
     *  the mat behind the mouse: an android's hand is 19 cm long and the mouse 10, so the palm arches over its back and the knuckles ride on the crown.
     *  actor: the candidate's Actor (its rig and toSeat are used). w: 0 = the hand where the film has it (the keys) .. 1 = on the mouse (default useAt(t)).
     *  opts: roll (degrees, thumb side up, 6), pitch (degrees; default solved so that the heel lies on the mat), heading (degrees added to the mouse's own), pressDeg (how far
     *  the forefinger's knuckle bends at a click, 3), fingers (a finger table as pose.js HAND; default MOUSE_HAND), pole, lift (metres the hand rises on its way over, 0.035). */
    handAt(t, actor, w = api.useAt(t), opts = {}) {
      const g = api.gripAt(t), rig = actor.rig, base = opts.fingers || MOUSE_HAND, roll = opts.roll ?? 6, heading = g.yaw * 180 / Math.PI + (opts.heading || 0);
      const tip = actor.toSeat(new THREE.Vector3(...g.finger)); tip.y += FINGER_R;
      // v11 r2 rule:
      // (the heel is laid on the mat in the android's OWN measures, as the fingertip is: g.floor is a world height, and a candidate that is not of scale 1 had the heel
      //  of its hand 46 mm over the mat (GLM 5.4, 1.06) or its wrist in the desk (GLM 5.3, 0.95): found by lab/v11/touch, measured again in lab/v11/fix/rule)
      g.floor = (g.floor + 0.0015) / (actor.s || 1) - 0.0015;
      const q = new THREE.Quaternion(), p = new THREE.Vector3(), v = new THREE.Vector3();
      // the click is in the finger: its knuckle bends a few degrees more. The wrist is placed with the finger AS IT IS BENT, so its tip stays on the button's top
      // (which has gone down under it) and the back of the hand rises a little instead: placed with the unbent finger, the tip went 3.5 mm into the button at every click
      const fingers = { ...base, Index: [base.Index[0] + (opts.pressDeg ?? 3) * g.press, base.Index[1], base.Index[2], base.Index[3]] };
      // the wrist's place for a pitch (the fingertip stays on the button), and how far the heel of the palm is then above the mat
      const place = pitch => { rig.handQuat('L', { heading, pitch, roll }, q); p.copy(tip).sub(rig.handPoint('L', 'indexTip', v, fingers).applyQuaternion(q)); return rig.handPoint('L', 'heel', v, fingers).applyQuaternion(q).add(p).y - (g.floor + 0.0015); };
      let pitch = opts.pitch;
      if (pitch === undefined) { let a = -20, b = 55; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (place(m) > 0) a = m; else b = m; } pitch = (a + b) / 2; }
      place(pitch);
      return { w, local: p.toArray(), heading, pitch, roll, pole: opts.pole || [0.75, -1, -0.25], fingers, lift: opts.lift ?? 0.035 }; },
  };
  api.update(0);
  return api;
}
