// intake.js (v11 r2, piece "oner"): the air intake under the eye. A weather louvre in a welded steel housing, bolted to the face of the sill the eye's panel
// stands on: seven heavy blades that fall towards the outside (rain runs off them), two mullions, a drip hood, a flange with bolts, rust runs on the concrete
// under it, and a caged red lamp at each end. The opening flight of the film (src/film/oner.js flyTower) goes in between two of its blades, climbing as the
// blades climb; behind them the housing is a black box (the join to the next place is made in that dark).
//   import { createIntake } from './intake.js';
//   group.add(createIntake({ steel, dark, env, envGain }).group);      // exterior.js: local metres of the exterior (the sill's face is z = 0.9)
// Nothing moves and nothing is lit from inside: the parapet's floods light the blades from below, the eye's own light from above.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { INTAKE, DUCT } from '../film/oner.js';

const RAD = Math.PI / 180;
// v11 openingfix: the throat behind the blades (see where it is built). LENS_END: where the exterior's leg leaves the lens (src/film/oner.js EXT_KEYS at 12.0 s); the duct's
// leg begins at x = 12.6, y = 3.5, z = 3.46 of the cell block's metres (BLK_KEYS at 0). gain, bulb: the red light on its walls and pipes, the bulb's own radiance (x the duct's);
// wall, pipe: the cold light on them (radiance).
const LENS_END = [0, 69.96, 1.27], D0 = [12.6, 3.5, 3.46], fromDuct = (x, y, z) => [LENS_END[0] - (z - D0[2]), LENS_END[1] + (y - D0[1]), LENS_END[2] - (D0[0] - x)];
const THROAT = (() => { const a = fromDuct(DUCT.x0, DUCT.y0, DUCT.z1), b = fromDuct(DUCT.x0, DUCT.y1, DUCT.z0), zm = (DUCT.z0 + DUCT.z1) / 2;
  return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), y0: a[1], y1: b[1], z0: INTAKE.z0 + 0.03, z1: a[2], lamp: fromDuct(DUCT.lamp ?? 10.6, DUCT.y1 - 0.105, zm + 0.16),
    pipes: [fromDuct(0, 3.66, DUCT.z0 + 0.115), fromDuct(0, 3.36, DUCT.z0 + 0.105), fromDuct(0, 3.58, DUCT.z1 - 0.115)].map(p => [p[0], p[1]]), gain: 3.0, bulb: 1.0, wall: 0.012, pipe: 0.14 }; })();
const box = (w, h, d, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };

export function createIntake({ env = null, envGain = 1, seed = 5 } = {}) {
  const I = INTAKE, group = new THREE.Group(); group.name = 'intake';
  const own = m => { if (env) { m.envMap = env; m.envMapIntensity = envGain * 1.6; } return m; };
  // galvanised steel that thirty years of rain have dulled: a canvas of streaks for its colour and its roughness
  const tex = (() => { const w = 512, h = 512, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); let s = seed * 7919 + 11; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    g.fillStyle = '#6d7479'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const x = R() * w, y = R() * h, l = 20 + R() * 160, a = 0.03 + 0.09 * R(), dark = R() < 0.62; g.fillStyle = dark ? `rgba(22,24,26,${a})` : `rgba(190,196,200,${a * 0.7})`; g.fillRect(x, y, 1 + R() * 2.2, l); }
    for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h * 0.5, l = 60 + R() * 300, gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, `rgba(96,52,24,${0.25 + 0.3 * R()})`); gr.addColorStop(1, 'rgba(96,52,24,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + R() * 7, l); }      // rust runs
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; })();
  const steel = own(new THREE.MeshStandardMaterial({ map: tex, color: 0xb8bec4, roughness: 0.42, metalness: 0.82 }));
  const blade = own(new THREE.MeshStandardMaterial({ map: tex, color: 0x9aa1a8, roughness: 0.36, metalness: 0.88 }));
  const inside = new THREE.MeshBasicMaterial({ color: 0x000000 }), dark = own(new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.7, metalness: 0.4 }));
  const x0 = I.x - I.w / 2, x1 = I.x + I.w / 2, y0 = I.y - I.h / 2, y1 = I.y + I.h / 2, zb = I.z0, zf = I.z1, th = 0.12, g = [], gb = [], gd = [];
  // the housing: four walls of plate, a flange against the concrete, a hood over the top that throws the water clear, a sill plate
  g.push(box(th, I.h + 2 * th, zf - zb, x0 - th / 2, I.y, (zb + zf) / 2), box(th, I.h + 2 * th, zf - zb, x1 + th / 2, I.y, (zb + zf) / 2), box(I.w + 2 * th, th, zf - zb, I.x, y1 + th / 2, (zb + zf) / 2), box(I.w + 2 * th, th, zf - zb, I.x, y0 - th / 2, (zb + zf) / 2));
  g.push(box(I.w + 2 * th + 0.5, 0.05, 0.42, I.x, y1 + th + 0.1, zf + 0.12, 0.3), box(I.w + 2 * th + 0.1, 0.04, 0.2, I.x, y0 - th - 0.02, zf + 0.05, -0.25));
  for (const [w, h, x, y] of [[0.3, I.h + 2 * th + 0.6, x0 - th - 0.15, I.y], [0.3, I.h + 2 * th + 0.6, x1 + th + 0.15, I.y], [I.w + 2 * th + 0.6, 0.3, I.x, y1 + th + 0.15], [I.w + 2 * th + 0.6, 0.3, I.x, y0 - th - 0.15]]) g.push(box(w, h, 0.035, x, y, zb + 0.018));
  for (const mx of [I.x - I.w / 6, I.x + I.w / 6]) g.push(box(0.09, I.h, 0.1, mx, I.y, zf - 0.06));                                                    // mullions, at the blades' outer edges
  // bolts of the flange
  { const hx = new THREE.CylinderGeometry(0.034, 0.034, 0.03, 6); hx.rotateX(Math.PI / 2); const put = (x, y) => { const b = hx.clone(); b.translate(x, y, zb + 0.05); gb.push(b); };
    for (let i = 0; i <= 12; i++) { const x = lerp(x0 - th - 0.15, x1 + th + 0.15, i / 12); put(x, y1 + th + 0.15); put(x, y0 - th - 0.15); } for (let i = 1; i < 5; i++) { const y = lerp(y0 - th - 0.15, y1 + th + 0.15, i / 5); put(x0 - th - 0.15, y); put(x1 + th + 0.15, y); } }
  // the blades: plates with a rolled outer edge, falling outwards
  const tl = I.tilt * RAD, bl = []; for (let i = 0; i < I.blades; i++) { const yc = y0 + 0.12 + i * I.pitch, zc = zf - 0.03 - Math.cos(tl) * I.chord / 2, yb = yc + Math.sin(tl) * I.chord / 2;
    bl.push(box(I.w, 0.022, I.chord, I.x, yb, zc, tl)); const lip = new THREE.CylinderGeometry(0.017, 0.017, I.w, 10); lip.rotateZ(Math.PI / 2); lip.translate(I.x, yc, zf - 0.03); bl.push(lip); }
  // the dark behind them: the back of the box and a baffle, so that no gap shows concrete
  // v11 openingfix: (the back of the box has a hole now: the mouth of the duct, THROAT below. It was one plate: gd.push(box(I.w, I.h, 0.02, I.x, I.y, zb + 0.03)).)
  { const T = THROAT, zp = zb + 0.03; gd.push(box(T.x0 - x0, I.h, 0.02, (x0 + T.x0) / 2, I.y, zp), box(x1 - T.x1, I.h, 0.02, (x1 + T.x1) / 2, I.y, zp), box(T.x1 - T.x0, y1 - T.y1, 0.02, (T.x0 + T.x1) / 2, (y1 + T.y1) / 2, zp), box(T.x1 - T.x0, T.y0 - y0, 0.02, (T.x0 + T.x1) / 2, (y0 + T.y0) / 2, zp)); }
  const add = (list, mat, name) => { const m = new THREE.Mesh(mergeGeometries(list), mat); m.name = name; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; group.add(m); return m; };
  add(g, steel, 'intake-housing'); add(gb, dark, 'intake-bolts'); add(bl, blade, 'intake-blades'); add(gd, inside, 'intake-dark');
  // v11 openingfix: THE THROAT. Behind the blades the housing opens into the service duct the flight's next leg goes down (src/world/duct.js, in another place of the world:
  // the cell block). What the lens sees of it in the exterior's last frames is built here, as the duct's leg will see it in its first: the same cross-section, the three
  // mains on their walls, and the red bulb where the duct has it, placed so that with the lens where this leg leaves it (LENS_END) the bulb stands in the frame where the
  // duct's own bulb stands in that leg's first frame (duct x -> throat z, duct z -> throat -x: the duct is entered along -x, the throat along -z). Nothing of the exterior
  // lights it (no light of this world casts a shadow on the intake: its floods would shine straight through the housing): its walls and pipes are lit by the bulb alone, in
  // their own material, so the throat is black but for the red.
  { const T = THROAT, bulb = [T.lamp[0], T.lamp[1], T.lamp[2]];
    // (THE DEPTH. The throat goes five metres into the tower, and the sill's concrete face stands 3 cm behind the housing's back plate: drawn where it is, the throat is
    //  behind that concrete. So each vertex is drawn ON ITS OWN RAY from the lens, brought forward to just behind the plane of the mouth: where it is in the picture is
    //  exactly where it would be (also for every sample of the lens' aperture and of the shutter), and what is in front of what inside the throat is kept.)
    const VS = 'uniform float uZm; uniform float uK; varying vec3 vP; varying vec3 vN; varying vec3 vV;\nvoid main() { vP = position; vN = normal; vec3 c = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; vV = c - position; vec3 p = position;\n  if (p.z < uZm && c.z > uZm) { vec3 m = c + (p - c) * ((uZm - c.z) / (p.z - c.z)); p = m + (p - m) * uK; }\n  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }';
    // (lit by the bulb, red, and by a cold light from above and ahead that stands for what the duct's pipes have of the hatch's light: uAmb)
    const lit = (base, spec, shine, amb, side = THREE.FrontSide) => new THREE.ShaderMaterial({ side, uniforms: { uLamp: { value: new THREE.Vector3(...bulb) }, uCol: { value: new THREE.Color(1.0, 0.06, 0.025).multiplyScalar(T.gain) }, uAmb: { value: new THREE.Color(0.62, 0.78, 1.0).multiplyScalar(amb) }, uBase: { value: base }, uSpec: { value: spec }, uShine: { value: shine }, uZm: { value: T.z0 }, uK: { value: 0.002 } },
      vertexShader: VS, fragmentShader: 'uniform vec3 uLamp; uniform vec3 uCol; uniform vec3 uAmb; uniform float uBase; uniform float uSpec; uniform float uShine; varying vec3 vP; varying vec3 vN; varying vec3 vV;\nvoid main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 l = uLamp - vP; float d2 = dot(l, l); l *= inversesqrt(d2); vec3 h = normalize(l + normalize(vV));\n  float nl = max(dot(n, l), 0.0), sp = pow(max(dot(n, h), 0.0), uShine) * uSpec * step(0.0, dot(n, l)), cut = clamp(1.0 - d2 / 42.0, 0.0, 1.0);\n  gl_FragColor = vec4(uCol * (cut * cut / (d2 + 0.03)) * (uBase * nl + sp) + uAmb * (0.4 + 0.6 * max(dot(n, normalize(vec3(0.0, 0.6, -0.8))), 0.0)), 0.0); }' });
    const solid = color => new THREE.ShaderMaterial({ uniforms: { uCol: { value: color }, uZm: { value: T.z0 }, uK: { value: 0.002 } }, vertexShader: VS, fragmentShader: 'uniform vec3 uCol; varying vec3 vP; varying vec3 vN; varying vec3 vV;\nvoid main() { gl_FragColor = vec4(uCol, 0.0); }' });
    const len = T.z0 - T.z1, zc = (T.z0 + T.z1) / 2, shell = new THREE.BoxGeometry(T.x1 - T.x0, T.y1 - T.y0, len, 4, 4, 90); shell.translate((T.x0 + T.x1) / 2, (T.y0 + T.y1) / 2, zc);
    const put = (geo, mat, name) => { const m = new THREE.Mesh(geo, mat); m.name = name; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; group.add(m); return m; };
    put(shell, lit(0.30, 0.0, 1, T.wall, THREE.BackSide), 'intake-throat');
    // (the mains come on out of the mouth into the housing, as far as the backs of the blades: the lens is between them when it sees them, as it is in the duct)
    { const z0p = INTAKE.z1 - 0.36, lp = z0p - T.z1; put(mergeGeometries(T.pipes.map(([x, y]) => { const c = new THREE.CylinderGeometry(0.052, 0.052, lp, 16, 100); c.rotateX(Math.PI / 2); c.translate(x, y, (z0p + T.z1) / 2); return c; })), lit(0.22, 0.9, 26, T.pipe), 'intake-throat-pipes'); }
    { const g = new THREE.SphereGeometry(0.032, 14, 10); g.scale(1, 1.35, 1); g.translate(...bulb); put(g, solid(new THREE.Color(7, 0.3, 0.12).multiplyScalar(T.bulb)), 'intake-throat-bulb'); } }
  // what the rain has drawn down the concrete under it: a decal on the sill's face and on the ribs below
  { const w = 256, h = 512, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); let s = seed * 104729 + 7; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 70; i++) { const x = R() * w, l = h * (0.25 + 0.75 * R() * R()), gr = c.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, `rgba(58,34,18,${0.35 + 0.4 * R()})`); gr.addColorStop(1, 'rgba(40,26,16,0)'); c.fillStyle = gr; c.fillRect(x, 0, 1.5 + R() * 6, l); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(I.w + 0.6, 0.72), new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.position.set(I.x, y0 - th - 0.3 - 0.36, zb + 0.004); m.name = 'intake-runs'; group.add(m); }
  // a caged red lamp at each end of the hood: what the lens steers by (the lamps over the cell doors are the same red)
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 0.42, 0.16) }), lamps = [];
  for (const sx of [-1, 1]) { const lx = I.x + sx * (I.w / 2 + th + 0.62), ly = y1 - 0.05, lz = zb + 0.16, b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 10), lampMat); b.scale.set(1, 1.5, 1); b.position.set(lx, ly, lz); group.add(b);
    const cage = []; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, r = new THREE.TorusGeometry(0.115, 0.007, 4, 14, Math.PI); r.rotateY(a); r.translate(lx, ly - 0.02, lz); cage.push(r); } cage.push(box(0.2, 0.05, 0.2, lx, ly - 0.16, lz - 0.02));
    add(cage, dark, 'intake-lamp-cage'); const p = new THREE.PointLight(new THREE.Color(1.0, 0.05, 0.02), 26, 9, 2); p.position.set(lx, ly, lz + 0.35); p.castShadow = false; p.name = 'intake-lamp'; group.add(p); lamps.push(p); }
  return { group, lamps, materials: { steel, blade, dark } };
}
function lerp(a, b, u) { return a + (b - a) * u; }
