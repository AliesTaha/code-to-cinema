// billboard.js (v11 introB; THE BILLBOARD BUILDER'S FILE, round 1). The third screen: a billboard on the wall, under his window.
// Contract: lab/v11/introB/ARCH.md. index.js builds it: createBillboard(rig, { K }) -> { group (O2 metres: index.js adds it to the place's group), update(ts, ctx, cam, s),
// frame(t, cam, s) }, s = { u (the insert's frame, or null outside it), f (the flight's frame the place stands at), vf (the voice's frame) }.
// Hand-over: lab/v11/introB/billboard/README.md; the trail: lab/v11/introB/billboard/NOTES.md.
//
// WHAT IS BUILT (the group's own axes: x along the face, +x = the viewer's right (O2 -X); y up; +z out from the wall (O2 -Z); the wall's face is z = -1.4):
//   THE FACE     clipscreen.js clipScreen('led'): 512 x 288 lamps (3.5 cm apart), the clip CROPPED to the speaker (zoom 1.5 round FOCUS: his head is 3.7 m tall, his
//                mouth 25 lamps wide: lips can be read from 17 m at 1280). Dark until IB.BB.strike (u 200 .. 216), then it strikes with a stutter.
//   THE STEEL    a casing 0.42 m deep, a hood over the top edge, side cheeks, a sill; ribs, walers and power cabinets on its back; 18 stand-offs with foot plates
//                and braces to the wall, at x between the cells' slits and at the floor lines; a service catwalk under the face (deck, kick plate, posts, two
//                rails, brackets), a ladder down from it, three conduits and a junction box down the wall; two red corner beacons; four dim tubes under the deck.
//                NOTHING stands higher than 0.45 m over the face's top edge (the flight's frame 200 begins level with that edge and looks up).
//   THE WATER    one additive sheet 1.2 cm before the lamps: rivulets (each a lens: the picture's own colour, brighter, with beads sliding down by the WORLD's
//                clock) and standing drops (seen under 6 m); and what an unlit wet face gives back to the night (so that it is not a black hole before u 200).
//   THE LIGHT    (things of light in rig.late, src/open2/late.js: added after the haze; all of them SHARED.mean x gain x how far it is on, so they change with
//                the picture) seven shells of glow before the face (the haze it lights: a halo round it and a thin veil over it), a wash on the wall round
//                it (none behind it), 520 hanging drops before it and 80 falling from the deck's edge (they fall by the world's clock: in the window they hang),
//                and the same light as an emissive on the catwalk and the hood. No THREE light is made (the three lights of the place are `air`'s).
// Numbers of ?k={"introB":{...}}: bbGain (5.2), bbGrid ([512, 288]), bbZoom (1.5), bbFocus ([0.56, 0.52]), bbHaze (0.09), bbWall (1.1), bbRain (1), bbWet (1),
//   bbSelf (0.10), bbNo: "steel,water,haze,wall,drops" (leave parts out).
import * as THREE from 'three';
import { IB } from './cut.js';
import { clipScreen, SHARED } from './clipscreen.js';
import { lateMaterial } from '../late.js';
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const h1 = n => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };

export async function createBillboard(rig, { K = {} } = {}) {
  const B = IB.BB, W = B.w, H = B.h, HW = W / 2, HH = H / 2, WALLZ = -1.4, no = String(K.bbNo || '').split(',');
  const group = new THREE.Group(); group.name = 'introb-billboard'; group.position.set(B.c[0], B.c[1], B.c[2]); group.rotation.y = B.yaw !== undefined ? B.yaw * Math.PI / 180 : B.face === 1 ? 0 : Math.PI;      /* v11 introB metro: (B.face 1: it looks north) */      // (its own +z looks at -Z: out from the wall)
  const GAIN = K.bbGain ?? 5.2, GRID = K.bbGrid || [512, 288], ZOOM = K.bbZoom ?? 1.5, FOCUS = K.bbFocus || [0.56, 0.52];
  // ---------------------------------------------------------------------------------------------------------------- THE FACE
  const screen = clipScreen('led', W, H, { grid: GRID, gain: GAIN, zoom: ZOOM, focus: FOCUS }); group.add(screen);
  // v11 introB metro, round three: THE FIELD IS A SHALLOW BOWL (radius B.R: its edges stand forward of its middle); the steel behind it stays flat: it is seen as depth from the side
  if (B.R) { const g = new THREE.PlaneGeometry(W, H, 96, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, B.R - Math.sqrt(B.R * B.R - x * x)); } p.needsUpdate = true; screen.geometry = g; }
  const U = screen.material.uniforms; U.uOn.value = 0;
  // ---------------------------------------------------------------------------------------------------------------- THE STEEL
  const steel = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.52, metalness: 0.75, envMap: rig.env || null, envMapIntensity: 1.0 });
  const lit = new THREE.MeshStandardMaterial({ color: 0x1b1d21, roughness: 0.6, metalness: 0.6, envMap: rig.env || null, envMapIntensity: 0.9, emissive: new THREE.Color(0, 0, 0) });      // (the catwalk, the hood: they stand in the face's light)
  const boxes = { steel: [], lit: [] }, box = (to, w, h, d, x, y, z, rx = 0) => boxes[to].push([w, h, d, x, y, z, rx]);
  const DECK = -HH - 0.62, FEET_X = [-8.5, -5.5, -2.5, 0.5, 3.5, 6.5], FEET_Y = [-3.4, 0.8, 4.6];      // (O2 x = 2 - x: 10.5, 7.5, .. -4.5: between the slits at 3 i; O2 y 24.6, 28.8, 32.6: the floor lines)
  box('steel', W + 0.7, H + 0.7, 0.42, 0, 0, -0.25);                                                       // the casing
  box('lit', W + 0.9, 0.10, 0.70, 0, HH + 0.40, 0.27); box('steel', W + 0.9, 0.30, 0.06, 0, HH + 0.24, 0.60);      // the hood and its lip
  for (const sx of [-1, 1]) box('steel', 0.35, H + 0.7, 0.30, sx * (HW + 0.175), 0, 0.11);                 // the cheeks
  box('steel', W + 0.7, 0.35, 0.22, 0, -HH - 0.175, 0.07);                                                 // the sill
  for (let x = -8; x <= 8.01; x += 2) box('steel', 0.10, H + 0.3, 0.14, x, 0, -0.53);                      // ribs
  for (const y of FEET_Y) box('steel', W + 0.4, 0.16, 0.16, 0, y, -0.62);                                  // walers
  for (const sx of [-1, 1]) for (let y = -4; y <= 4.01; y += 2) box('steel', 0.5, 1.4, 0.30, sx * (HW + 0.12), y, -0.62);      // the power cabinets, seen at the edges
  for (const x of FEET_X) for (const y of FEET_Y) { box('steel', 0.14, 0.14, 0.80, x, y, -1.0); box('steel', 0.46, 0.46, 0.05, x, y, -1.375); box('steel', 0.07, 0.07, 1.18, x, y - 0.45, -1.0, -0.87); }
  // the catwalk: deck from the wall to 0.6 m before the face, a kick plate, posts, two rails, a bracket and a brace at every foot
  box('lit', W + 1.6, 0.05, 2.0, 0, DECK, -0.4); box('lit', W + 1.6, 0.12, 0.03, 0, DECK + 0.08, 0.6);
  for (let i = 0; i <= 13; i++) box('lit', 0.045, 1.05, 0.045, -(HW + 0.78) + i * (W + 1.56) / 13, DECK + 0.55, 0.58);
  box('lit', W + 1.6, 0.045, 0.045, 0, DECK + 1.07, 0.58); box('lit', W + 1.6, 0.035, 0.035, 0, DECK + 0.55, 0.58);
  for (const sx of [-1, 1]) { box('lit', 0.045, 0.045, 2.0, sx * (HW + 0.78), DECK + 1.07, -0.4); box('lit', 0.035, 0.035, 2.0, sx * (HW + 0.78), DECK + 0.55, -0.4); }
  for (const x of FEET_X) { box('steel', 0.10, 0.10, 2.0, x, DECK - 0.08, -0.4); box('steel', 0.07, 0.07, 2.0, x, DECK - 0.65, -0.54, -0.58); box('steel', 0.4, 0.4, 0.05, x, DECK - 1.2, -1.375); }
  // the ladder down from the deck, the conduits and their box
  for (const x of [6.25, 6.75]) box('steel', 0.05, 9.0, 0.05, x, DECK - 4.5, -1.22); for (let i = 1; i < 30; i++) box('steel', 0.5, 0.03, 0.03, 6.5, DECK - i * 0.3, -1.22);
  for (const x of [-7.6, -7.45, -7.3]) { box('steel', 0.07, 13.4, 0.07, x, -HH - 7.0, -1.34); box('steel', 0.07, 0.07, 0.9, x, -HH - 0.33, -0.92); }
  box('steel', 0.62, 0.9, 0.25, -7.45, -HH - 2.6, -1.26);
  if (!no.includes('steel')) {
    const unit = new THREE.BoxGeometry(1, 1, 1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
    for (const [n, mat] of [['steel', steel], ['lit', lit]]) { const L = boxes[n], im = new THREE.InstancedMesh(unit, mat, L.length); im.name = 'introb-billboard-' + n; im.frustumCulled = false;
      L.forEach((b, i) => { E.set(b[6], 0, 0); Q.setFromEuler(E); P.set(b[3], b[4], b[5]); S.set(b[0], b[1], b[2]); M.compose(P, Q, S); im.setMatrixAt(i, M); }); im.instanceMatrix.needsUpdate = true; group.add(im); }
    // (its own small lamps: two red beacons at the upper corners, four dim tubes under the deck; they shine, they light nothing)
    const red = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.05, 0.03), fog: false }), tube = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.30, 0.36, 0.46), fog: false });
    for (const sx of [-1, 1]) { const m = new THREE.Mesh(unit, red); m.scale.set(0.10, 0.10, 0.10); m.position.set(sx * (HW + 0.42), HH + 0.22, 0.30); group.add(m); }
    for (const x of [-6.6, -2.2, 2.2, 6.6]) { const m = new THREE.Mesh(unit, tube); m.scale.set(1.1, 0.04, 0.07); m.position.set(x, DECK - 0.06, -0.95); group.add(m); }
  }
  // ---------------------------------------------------------------------------------------------------------------- THE WATER ON THE FACE
  const wetU = { uMap: { value: SHARED.tex }, uFit: U.uFit, uSize: { value: new THREE.Vector2(W, H) }, uGain: { value: GAIN }, uOn: { value: 0 }, uT: { value: 0 }, uWet: { value: K.bbWet ?? 1 },
    uSheen: { value: new THREE.Vector3(0.008, 0.0105, 0.015) } };
  const wet = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.ShaderMaterial({ uniforms: wetU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
uniform sampler2D uMap; uniform vec4 uFit; uniform vec2 uSize; uniform vec3 uSheen; uniform float uGain, uOn, uT, uWet; varying vec2 vUv;
float h11(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec2 m = vUv * uSize; float px = max(fwidth(m.x), 1e-4);
  // rivulets: one to a 14 cm column, in two columns of nine, a few metres long; each wanders a little, is a few millimetres wide, and carries beads that slide down by the world's clock
  float cw = 0.14, ci = floor(m.x / cw), h = h11(ci + 3.0), present = step(0.78, h);
  float xc = (ci + 0.5 + 0.10 * sin(m.y * 1.3 + h * 40.0) + 0.035 * sin(m.y * 5.0 + h * 17.0)) * cw, dx = m.x - xc, wl = 0.007 + 0.006 * h;
  float cov = clamp((min(dx + px * 0.5, wl * 0.5) - max(dx - px * 0.5, -wl * 0.5)) / px, 0.0, 1.0);
  float ph = fract(m.y * 0.35 + uT * (0.25 + 0.5 * h) + h * 7.0), bead = 0.30 + 1.7 * pow(ph, 6.0), seg = smoothstep(0.45, 0.75, fract(h * 5.3 + m.y * 0.11));
  float riv = present * cov * bead * seg;
  // standing drops: seen only where a pixel is under a centimetre of the face
  vec2 g = m / 0.045, gi = floor(g), gf = fract(g) - 0.5, off = (vec2(h21(gi + 7.0), h21(gi + 13.0)) - 0.5) * 0.5; float r = 0.10 + 0.16 * h21(gi + 3.0), d = length(gf - off);
  float drop = step(0.72, h21(gi)) * (1.0 - smoothstep(r * 0.6, r, d)) * (1.0 - smoothstep(0.004, 0.012, px));
  vec2 c = (vUv - 0.5) * uFit.xy + uFit.zw; vec3 pic = texture2D(uMap, clamp(c, 0.0, 1.0)).rgb;
  vec3 col = pic * uGain * uOn * (riv * 0.4 + drop * 1.2) * uWet + uSheen * (0.65 + 0.7 * h21(floor(m / 0.56) + 5.0)) * (1.0 + 2.0 * present * cov);
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}` }));
  wet.name = 'introb-billboard-water'; wet.position.z = 0.012; wet.renderOrder = 2; wet.frustumCulled = false; if (!no.includes('water')) group.add(wet);
  // ---------------------------------------------------------------------------------------------------------------- THE LIGHT (things of light in the air: rig.late)
  const late = new THREE.Group(); late.name = 'introb-billboard-late'; late.position.copy(group.position); late.rotation.copy(group.rotation); const lights = [];      // [material, its share of mean x gain]
  if (rig.late) { rig.late.add(late);
    // the haze before the face: shells parallel to it; each a soft rectangle wider with its distance; a shell the lens is about to pass through fades (no pop)
    const SHELL = /* glsl */`uniform vec2 uHalf; uniform float uSpread; float lateShape() { vec2 q = abs(vLocal.xy) - uHalf; float d = length(max(q, 0.0)), inside = smoothstep(0.0, 1.2, -max(q.x, q.y)); return exp(-d * d / (uSpread * uSpread)) * (1.0 - 0.88 * inside) * smoothstep(0.5, 3.5, length(vWorld - cameraPosition)); }`;
    const D = [0.3, 0.9, 1.8, 3.0, 4.6, 6.6, 9.0], DD = [0.6, 0.75, 1.05, 1.4, 1.8, 2.2, 2.6];
    if (!no.includes('haze')) D.forEach((d, i) => { const sp = 0.5 + 0.55 * d, mat = lateMaterial({ color: [0, 0, 0], body: SHELL, soft: 0.6, haze: true, uniforms: { uHalf: { value: new THREE.Vector2(HW, HH) }, uSpread: { value: sp } } });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W + 6 * sp, H + 6 * sp), mat); m.position.z = d; m.frustumCulled = false; m.name = 'introb-billboard-shell' + i; late.add(m); lights.push([mat, (K.bbHaze ?? 0.09) * DD[i] * Math.exp(-d / 6)]); });
    // its light on the wall round it (the board itself shades the wall behind it)
    if (!no.includes('wall')) { const mat = lateMaterial({ color: [0, 0, 0], soft: 0.2, haze: true, uniforms: { uHalf: { value: new THREE.Vector2(HW + 0.35, HH + 0.35) } },
        body: /* glsl */`uniform vec2 uHalf; float lateShape() { vec2 q = abs(vLocal.xy) - uHalf; float d = length(max(q, 0.0)), below = vLocal.y < -uHalf.y ? 1.25 : 1.0; return smoothstep(0.0, 0.9, d) * (0.85 * exp(-d / 2.6) + 0.22 * exp(-d / 9.0)) * below; }` });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W + 60, H + 60), mat); m.position.z = WALLZ + 0.25;      /* (a quarter of a metre before the wall: at 6 cm it was not drawn: the haze's depth is too coarse at 17 m) */ m.frustumCulled = false; m.name = 'introb-billboard-wallwash'; late.add(m); lights.push([mat, K.bbWall ?? 1.1]); }
  }
  // the drops that hang before it and the ones that fall from the deck's edge: small discs of its light; they fall by the WORLD's clock
  const NH = 520, ND = 80, NDROP = NH + ND, drops = []; let dropMesh = null, dropMat = null;
  if (rig.late && !no.includes('drops')) {
    dropMat = lateMaterial({ color: [0, 0, 0], soft: 0.05, haze: true, body: 'float lateShape() { vec2 p = vUv * 2.0 - 1.0; float r2 = dot(p, p); return exp(-4.5 * r2) * (1.0 - smoothstep(0.85, 1.0, r2)); }' });
    dropMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), dropMat, NDROP); dropMesh.frustumCulled = false; dropMesh.name = 'introb-billboard-drops'; late.add(dropMesh);
    for (let i = 0; i < NH; i++) { const z = 0.4 + 6.6 * h1(i * 3 + 1) ** 1.4; drops.push({ x: (h1(i * 3 + 2) - 0.5) * (W + 5), y0: h1(i * 3 + 3), z, v: 5 + 3 * h1(i + 0.5), top: HH + 2, range: H + 9, s: (0.022 + 0.008 * z) * (0.6 + 0.8 * h1(i * 7 + 4)) / (1 + 0.25 * z) * 2.0 }); }
    for (let i = 0; i < ND; i++) { const col = Math.floor(h1(i * 5 + 9) * 22); drops.push({ x: -HW - 0.6 + (col + 0.5 * h1(col + 0.3)) * (W + 1.2) / 22, y0: h1(i * 11 + 6), z: 0.62 - 0.9 * (col % 3 === 0 ? 1 : 0), v: 4.2 + 2 * h1(i + 0.25), top: DECK - 0.05, range: 9, s: 0.034 * (0.7 + 0.6 * h1(i * 13 + 2)) }); }
  }
  const M4 = new THREE.Matrix4(), QI = new THREE.Quaternion(), PV = new THREE.Vector3(), SV = new THREE.Vector3();
  const placeDrops = tw => { if (!dropMesh) return; for (let i = 0; i < NDROP; i++) { const d = drops[i], fall = (d.y0 * d.range + d.v * tw) % d.range, k = sm(fall / 0.5) * (1 - sm((fall - d.range + 1.5) / 1.5));
      PV.set(d.x, d.top - fall, d.z); SV.set(d.s * k, d.s * k * 2.2, 1); M4.compose(PV, QI, SV); dropMesh.setMatrixAt(i, M4); } dropMesh.instanceMatrix.needsUpdate = true; };
  // ---------------------------------------------------------------------------------------------------------------- THE STRIKE, AND EVERY SUB-FRAME
  /** how far it is on: 0 before the strike; over the strike it comes up with a stutter (cabinets finding their supply); 1 after, and for the flight's frames after the insert */
  // v11 introB metro, round two: (it goes BLANK when the speech is over, IB.BEAT.blank, in a quarter of a second, and stays dark for the flight's frames after)
  const onAt = s => { if (s.u === null) return 0; if (s.u >= IB.BEAT.blank) return Math.max(0, 1 - (s.u - IB.BEAT.blank) / 6); const a = (s.u - B.strike[0]) / (B.strike[1] - B.strike[0]); if (a <= 0) return 0; if (a >= 1) return 1;
    const k = Math.floor(s.u / 1.5), st = h1(k * 1.7 + 0.3); return sm(a) * (a > 0.8 ? 1 : 0.25 + 0.75 * st * st); };
  /** how much of its light in the air is left: all of it in the insert; it goes in a third of a second once the flight has it under the lens (frames 200 on) */
  const airAt = (s, cam) => (s.u === null ? 1 - sm((s.f - IB.J2) / 4) : 1) * (cam && cam.pos ? 1 - sm((cam.pos[1] - (B.c[1] + HH - 2.5)) / 3) : 1);      // (and it goes as the lens climbs past the top edge: nothing of it is left over the flight's frames 200 on)
  const col = new THREE.Color();
  return { group, screen, late,
    update(ts, ctx, cam, s) { const on = onAt(s), air = on * airAt(s, cam), g = GAIN; U.uOn.value = on; wetU.uOn.value = on; wetU.uMap.value = SHARED.tex; wetU.uT.value = s.f / 24;
      const m = SHARED.mean; for (const [mat, share] of lights) mat.uniforms.uLateColor.value.setRGB(m.r * g * share * air, m.g * g * share * air, m.b * g * share * air);
      const dr = (K.bbRain ?? 1) * 0.7 * g * air; if (dropMat) { dropMat.uniforms.uLateColor.value.setRGB((0.10 + m.r) * dr, (0.10 + m.g) * dr, (0.10 + m.b) * dr); dropMesh.visible = air > 0.001; placeDrops(s.f / 24); }
      late.visible = air > 0.001; const e = (K.bbSelf ?? 0.10) * g * on; lit.emissive.setRGB(m.r * e, m.g * e, m.b * e); },
    frame(t, cam, s) {}, stats: () => ({ w: W, h: H, grid: GRID, zoom: ZOOM, boxes: boxes.steel.length + boxes.lit.length, drops: NDROP, shells: lights.length }) }; }
