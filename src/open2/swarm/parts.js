// parts.js (v11 r3 open2, system `swarm`). THE MACHINES' BODIES: every geometry of this system, made here from plain solids (no file is loaded): the lamp drone (its
// body, its lamp head, what shines on it, a rotor), a carrier, a rack, a stored unit, a train's car and its flat wagon, a sweeper and its brush, a crawler, a beam (for
// the arm and the welding crew), a spark, an emitter. Each is ONE merged geometry with a colour on every vertex (linear), drawn as an InstancedMesh by swarm.js.
// Sizes are metres; a geometry's own frame is said at each.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
// the colours of things (linear): painted steel wet and dark, bare metal, rubber, the units' shell
export const COL = { graphite: [0.026, 0.028, 0.032], steel: [0.050, 0.055, 0.064], iron: [0.085, 0.088, 0.095], bare: [0.30, 0.31, 0.33], rubber: [0.010, 0.010, 0.011], pale: [0.34, 0.35, 0.36], shell: [0.66, 0.66, 0.64], joint: [0.022, 0.023, 0.026],
  glass: [0.006, 0.007, 0.009], car: [0.034, 0.039, 0.050], rust: [0.085, 0.050, 0.032],
  galv: [0.16, 0.17, 0.18], enamel: [0.22, 0.235, 0.24], alu: [0.42, 0.43, 0.45], hazard: [0.46, 0.44, 0.38], concrete: [0.060, 0.062, 0.066], concreteDk: [0.034, 0.035, 0.038] };
// ROUND 2 (the critic's 9: "every machine is the same graphite; nothing of the system looks wet"): WHAT A SURFACE IS MADE OF goes with its colour, vertex by vertex:
// `mat` = [how much of a metal it is, how rough], read by the machines' material (swarm.js `wet`): wet paint, galvanised steel, cast iron, bare bright metal, rubber, a
// pale enamel, the units' shell, glass. A colour that is not one of these is painted steel.
const SURF = new Map([[COL.graphite, [0.0, 0.30]], [COL.steel, [0.62, 0.34]], [COL.iron, [0.85, 0.46]], [COL.bare, [1.0, 0.20]], [COL.rubber, [0.0, 0.78]], [COL.pale, [0.0, 0.36]], [COL.shell, [0.04, 0.26]], [COL.joint, [0.0, 0.5]],
  [COL.glass, [0.0, 0.06]], [COL.car, [0.35, 0.3]], [COL.rust, [0.3, 0.8]], [COL.galv, [0.8, 0.5]], [COL.enamel, [0.0, 0.26]], [COL.alu, [1.0, 0.3]], [COL.hazard, [0.0, 0.4]], [COL.concrete, [0.0, 0.7]], [COL.concreteDk, [0.0, 0.62]]]);
const paint = (g, col) => { const n = g.attributes.position.count, c = new Float32Array(n * 3), m = new Float32Array(n * 2), sf = SURF.get(col) || [0.5, 0.34]; for (let i = 0; i < n; i++) { c[i * 3] = col[0]; c[i * 3 + 1] = col[1]; c[i * 3 + 2] = col[2]; m[i * 2] = sf[0]; m[i * 2 + 1] = sf[1]; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('mat', new THREE.BufferAttribute(m, 2)); return g; };
const clean = g => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'mat'].includes(k)) g.deleteAttribute(k); return g; };
/** a solid, moved (scaled, then turned by the Euler angles x, y, z, then put at pos), with one colour */
export function part(geo, col, pos = [0, 0, 0], rot = [0, 0, 0], scl = [1, 1, 1]) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); geo.dispose();
  g.applyMatrix4(_m.compose(_p.set(pos[0], pos[1], pos[2]), _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])), _s.set(scl[0], scl[1], scl[2]))); return clean(paint(g, col)); }
/** a round bar from a to b */
export function rod(a, b, r, col, seg = 6) { _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); const len = _a.distanceTo(_b), g = new THREE.CylinderGeometry(r, r, len, seg).toNonIndexed();
  g.applyMatrix4(_m.compose(_p.copy(_a).add(_b).multiplyScalar(0.5), _q.setFromUnitVectors(_y, _b.clone().sub(_a).normalize()), _s.set(1, 1, 1))); return clean(paint(g, col)); }
const box = (w, h, d, col, pos, rot, scl) => part(new THREE.BoxGeometry(w, h, d), col, pos, rot, scl);
const cyl = (r0, r1, h, seg, col, pos, rot, scl) => part(new THREE.CylinderGeometry(r0, r1, h, seg), col, pos, rot, scl);
const turnY = (g, a) => g.applyMatrix4(_m.makeRotationY(a));
const tris = g => g.attributes.position.count / 3;
const merge = parts => { const g = mergeGeometries(parts, false); for (const p of parts) p.dispose(); g.computeBoundingSphere(); g.userData.tris = tris(g); return g; };
const H = Math.PI / 2;

const hash01 = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/** a bent run of cable or pipe through points */
const run = (pts, r, col, seg = 5) => pts.slice(1).map((q, i) => rod(pts[i], q, r, col, seg));
// ---- THE LAMP DRONE. Its own frame: +Z the way it flies, +Y up; the rotors' hubs at (+-0.27, 0.052, +-0.27); the lamp head hangs from a ball at (0, -0.115, 0) ----
export const DRONE = { rotors: [[0.27, 0.052, 0.27], [-0.27, 0.052, 0.27], [0.27, 0.052, -0.27], [-0.27, 0.052, -0.27]], ball: [0, -0.115, 0], glass: 0.168, span: 0.86 };
export function droneBody() { const P = [], C = COL;
  P.push(cyl(0.105, 0.105, 0.36, 8, C.graphite, [0, 0, 0], [H, 0, 0], [1, 1, 0.5]), cyl(0.058, 0.105, 0.085, 8, C.graphite, [0, 0, 0.222], [H, 0, 0], [1, 1, 0.5]), cyl(0.105, 0.072, 0.07, 8, C.graphite, [0, 0, -0.215], [H, 0, 0], [1, 1, 0.5]));      // the hull, its nose, its tail
  P.push(box(0.13, 0.03, 0.20, C.steel, [0, 0.066, -0.02])); for (let k = 0; k < 6; k++) P.push(box(0.006, 0.03, 0.18, C.iron, [-0.05 + 0.02 * k, 0.095, -0.02]));      // the cooling block and its fins
  P.push(part(new THREE.SphereGeometry(0.036, 10, 6), C.glass, [0, -0.044, 0.165]), box(0.14, 0.05, 0.10, C.steel, [0, -0.062, -0.135]), cyl(0.032, 0.032, 0.014, 10, C.pale, [-0.03, 0.088, -0.125]));      // the eye under its nose, the cell pack, a puck
  P.push(rod([0.03, 0.08, -0.14], [0.055, 0.25, -0.19], 0.0035, C.rubber, 5), rod([-0.04, 0.08, -0.15], [-0.06, 0.19, -0.18], 0.003, C.rubber, 5));      // aerials
  for (const [x, y, z] of DRONE.rotors) { const sx = Math.sign(x), sz = Math.sign(z);
    P.push(rod([sx * 0.07, 0.012, sz * 0.12], [x, 0.024, z], 0.014, C.steel, 6), cyl(0.030, 0.034, 0.066, 10, C.iron, [x, 0.022, z]));      // an arm, a motor
    P.push(part(new THREE.LatheGeometry([[0.150, -0.046], [0.1600, -0.022], [0.1610, 0.026], [0.1550, 0.046], [0.1470, 0.040], [0.1435, -0.026], [0.1465, -0.046], [0.150, -0.046]].map(([r, y]) => new THREE.Vector2(r, y)), 24), C.graphite, [x, 0.046, z]),
      part(new THREE.TorusGeometry(0.1575, 0.0034, 5, 24), C.bare, [x, 0.092, z], [H, 0, 0]), part(new THREE.TorusGeometry(0.1625, 0.0022, 4, 24), C.pale, [x, 0.030, z], [H, 0, 0]));      // the duct round the rotor (9 cm of it): a thin wall with a lip, a bright ring on the lip, a pale band round its waist
    for (let k = 0; k < 3; k++) { const a = k * 2.094 + 0.5; P.push(rod([x + 0.03 * Math.cos(a), 0.03, z + 0.03 * Math.sin(a)], [x + 0.15 * Math.cos(a), 0.034, z + 0.15 * Math.sin(a)], 0.005, C.steel, 4)); } }
  for (const sx of [-1, 1]) { P.push(rod([sx * 0.21, -0.335, -0.17], [sx * 0.21, -0.335, 0.19], 0.008, C.bare, 6));      // a skid, and the two legs that carry it
    for (const z of [-0.12, 0.13]) P.push(rod([sx * 0.085, -0.03, z], [sx * 0.21, -0.335, z + 0.01], 0.007, C.steel, 5)); }
  P.push(cyl(0.016, 0.016, 0.06, 8, C.bare, [0, -0.075, 0]), part(new THREE.SphereGeometry(0.033, 10, 8), C.bare, DRONE.ball));      // the post and the ball the lamp head hangs from
  return merge(P); }
/** the lamp head. Its own frame: it shines along -Y; the ball it hangs from is at its origin; its glass is 0.168 under it */
export function droneHead() { const P = [], C = COL;
  P.push(cyl(0.022, 0.022, 0.045, 8, C.bare, [0, -0.04, 0]), cyl(0.060, 0.076, 0.030, 16, C.steel, [0, -0.074, 0]));
  P.push(part(new THREE.LatheGeometry([[0.076, -0.089], [0.084, -0.102], [0.106, -0.152], [0.114, -0.160], [0.114, -0.174]].map(([r, y]) => new THREE.Vector2(r, y)), 20), C.graphite));
  for (let k = 0; k < 10; k++) P.push(turnY(box(0.004, 0.052, 0.030, C.iron, [0, -0.108, 0.094], [0.42, 0, 0]), k * 0.6283));      // fins on its back
  P.push(part(new THREE.TorusGeometry(0.114, 0.006, 6, 24), C.bare, [0, -0.174, 0], [H, 0, 0]));      // the rim
  for (let k = 0; k < 4; k++) P.push(turnY(box(0.150, 0.078, 0.004, C.graphite, [0, -0.212, 0.132], [-0.36, 0, 0]), k * H));      // four flaps round the glass
  return merge(P); }
/** what shines on the lamp head (the same frame): the glass (colour 1 = the lamp's radiance), the collar under the rim, the bowl behind the glass, the flaps' inner faces */
export function droneGlow() { const P = [];
  P.push(part(new THREE.CircleGeometry(0.052, 20), [1, 1, 1], [0, -0.1672, 0], [H, 0, 0]), part(new THREE.RingGeometry(0.052, 0.104, 24), [0.72, 0.72, 0.72], [0, -0.1672, 0], [H, 0, 0]));
  P.push(part(new THREE.CylinderGeometry(0.117, 0.119, 0.020, 24, 1, true), [0.07, 0.07, 0.07], [0, -0.186, 0]), part(new THREE.CylinderGeometry(0.03, 0.10, 0.06, 20, 1, true), [0.4, 0.4, 0.4], [0, -0.135, 0]));
  for (let k = 0; k < 4; k++) P.push(turnY(box(0.140, 0.070, 0.0015, [0.012, 0.012, 0.012], [0, -0.211, 0.1285], [-0.36, 0, 0]), k * H));
  return merge(P); }
/** a rotor: two blades in the plane XZ, turning about +Y; pale tips, so that its blur has a ring in it */
export function rotor() { const P = [], C = COL; for (const s of [-1, 1]) P.push(box(0.118, 0.004, 0.026, C.rubber, [s * 0.066, 0, 0], [s * 0.22, 0, 0]), box(0.014, 0.0045, 0.027, C.iron, [s * 0.132, 0, 0], [s * 0.22, 0, 0]));
  P.push(cyl(0.014, 0.014, 0.02, 8, C.bare, [0, 0, 0])); return merge(P); }

// ---- A CARRIER. Its own frame: it drives along +X, +Y up, the ground at y = 0; its deck's top at y = 0.59 ----
export const CARRIER = { deck: 0.59, beacon: [1.05, 1.62, 0.50], lights: [[1.165, 0.44, 0.40], [1.165, 0.44, -0.40]] };
export function carrier() { const P = [], C = COL;
  P.push(part(new RoundedBoxGeometry(2.30, 0.30, 1.20, 2, 0.04), C.steel, [0, 0.40, 0]), box(2.36, 0.04, 1.26, C.iron, [0, 0.57, 0]));      // the hull and its deck
  for (const x of [-0.82, 0, 0.82]) for (const z of [-0.60, 0.60]) P.push(cyl(0.24, 0.24, 0.18, 14, C.rubber, [x, 0.24, z], [H, 0, 0]), cyl(0.10, 0.10, 0.19, 8, C.bare, [x, 0.24, z], [H, 0, 0]));      // six wheels
  for (const x of [-1.19, 1.19]) P.push(box(0.07, 0.16, 1.24, C.rubber, [x, 0.30, 0]));      // bumpers
  for (const z of [-0.607, 0.607]) P.push(box(2.2, 0.03, 0.008, C.pale, [0, 0.50, z]), box(0.5, 0.16, 0.06, C.graphite, [-0.4, 0.36, z * 1.03]));      // a pale line, a locker
  P.push(rod([1.05, 0.59, 0.50], [1.05, 1.56, 0.50], 0.018, C.bare, 6), cyl(0.05, 0.055, 0.07, 10, C.graphite, [1.05, 1.56, 0.50]), box(0.22, 0.14, 0.30, C.graphite, [1.02, 0.67, -0.42]));      // the mast of its beacon, a box of its wits
  return merge(P); }
/** a rack of six stored units. Its own frame: the pallet's foot at y = 0, 2.0 long (x), 0.9 deep (z), 2.43 high: it is held by the eye on its top */
export const RACK = { h: 2.43, units: [-0.66, 0, 0.66].flatMap(x => [[x, 0.09, 0.215, 0], [x, 0.09, -0.215, Math.PI]]) };      // where its six stand: [x, y, z, the way each faces]
export function rack() { const P = [], C = COL;
  P.push(box(2.0, 0.07, 0.9, C.iron, [0, 0.035, 0]), box(1.92, 2.22, 0.02, C.graphite, [0, 1.20, 0]));      // the pallet, the plate between the two rows
  for (const x of [-0.975, 0.975]) for (const z of [-0.425, 0.425]) P.push(box(0.05, 2.43, 0.05, C.steel, [x, 1.215, z]));
  for (const z of [-0.425, 0.425]) P.push(box(2.0, 0.05, 0.05, C.steel, [0, 2.405, z]), box(2.0, 0.035, 0.03, C.bare, [0, 1.22, z * 0.95]), box(2.0, 0.035, 0.03, C.bare, [0, 0.52, z * 0.95]));      // the top's long sides; the two rails that hold the units in
  for (const x of [-0.975, 0.975]) P.push(box(0.05, 0.05, 0.9, C.steel, [x, 2.405, 0]), box(0.02, 0.5, 0.86, C.steel, [x, 1.5, 0]));
  P.push(box(2.0, 0.08, 0.08, C.steel, [0, 2.39, 0]), part(new THREE.TorusGeometry(0.07, 0.016, 6, 14), C.bare, [0, 2.47, 0]), box(0.30, 0.12, 0.012, C.pale, [0.6, 2.1, 0.45]), box(0.30, 0.12, 0.012, C.pale, [-0.6, 2.1, -0.45]));
  return merge(P); }
/** a stored unit: a candidate asleep on its feet. Its own frame: its feet at y = 0, it faces +Z; 1.70 high */
export function unit() { const P = [], C = COL;
  P.push(part(new THREE.SphereGeometry(0.128, 14, 10), C.shell, [0, 1.572, 0.012], [0.16, 0, 0], [1, 1.08, 1.05]));      // the helmet, bowed
  P.push(part(new THREE.CylinderGeometry(0.1315, 0.1315, 0.074, 12, 1, true, -0.95, 1.9), C.glass, [0, 1.575, 0.014], [0.16, 0, 0]));      // the visor: dark
  P.push(cyl(0.062, 0.07, 0.06, 10, C.joint, [0, 1.435, 0]), cyl(0.19, 0.15, 0.50, 12, C.shell, [0, 1.16, 0], [0, 0, 0], [1, 1, 0.62]), box(0.20, 0.13, 0.012, C.joint, [0, 1.26, 0.118]));      // the collar, the trunk, the chest's plate
  P.push(box(0.27, 0.15, 0.17, C.joint, [0, 0.85, 0]), box(0.30, 0.09, 0.19, C.shell, [0, 0.90, 0]));
  for (const s of [-1, 1]) { P.push(part(new THREE.SphereGeometry(0.062, 8, 6), C.joint, [s * 0.215, 1.355, 0]), cyl(0.046, 0.04, 0.27, 8, C.shell, [s * 0.228, 1.19, 0]), cyl(0.036, 0.036, 0.04, 8, C.joint, [s * 0.230, 1.04, 0]), cyl(0.040, 0.034, 0.25, 8, C.shell, [s * 0.232, 0.90, 0.01]), box(0.055, 0.105, 0.04, C.joint, [s * 0.234, 0.725, 0.015]));      // an arm that hangs
    P.push(cyl(0.070, 0.056, 0.36, 8, C.shell, [s * 0.086, 0.61, 0]), cyl(0.05, 0.05, 0.05, 8, C.joint, [s * 0.086, 0.41, 0]), cyl(0.054, 0.042, 0.33, 8, C.shell, [s * 0.086, 0.225, 0]), box(0.09, 0.062, 0.22, C.joint, [s * 0.086, 0.031, 0.04])); }      // a leg, a foot
  return merge(P); }

/** a unit's two eyes behind its visor (the unit's own frame): two small discs that shine (colour 1 = their radiance) */
export const EYE = [0, 1.581, 0.1475];      // the middle between the two (a rack that is to be read from afar shows them larger: swarm.js scales them about this point)
export function eyes() { const P = []; for (const s of [-1, 1]) P.push(part(new THREE.CircleGeometry(0.0115, 10), [1, 1, 1], [s * 0.037, 1.581, 0.1475], [0.16, 0, 0])); return merge(P); }

// ---- THE TRAIN. A car's own frame: its length along X (it runs towards -X: its front is at -X), its floor at y = 0, 11.6 long, 2.6 wide, 3.0 high ----
export const CAR = { len: 11.6, slitsX: [0, 1, 2, 3, 4, 5, 6].map(k => -4.35 + 1.45 * k) };
export function trainCar() { const P = [], C = COL, sh = new THREE.Shape(); [[-1.3, 0.22], [1.3, 0.22], [1.3, 2.15], [0.95, 2.86], [0.5, 3.0], [-0.5, 3.0], [-0.95, 2.86], [-1.3, 2.15]].forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath();
  P.push(part(new THREE.ExtrudeGeometry(sh, { depth: CAR.len, bevelEnabled: false }), C.car, [-CAR.len / 2, 0, 0], [0, H, 0]));      // (the profile is drawn across the car and pushed along it)
  P.push(box(11.0, 0.24, 2.3, C.graphite, [0, 0.12, 0]));
  for (const x of [-2.6, 2.6]) P.push(part(new RoundedBoxGeometry(1.7, 0.2, 1.1, 2, 0.05), C.iron, [x, 3.09, 0]));      // on the roof
  for (const z of [-1.0, 1.0]) P.push(rod([-5.6, 3.02, z * 0.72], [5.6, 3.02, z * 0.72], 0.03, C.graphite, 5));
  for (const x of [-5.82, 5.82]) P.push(box(0.08, 2.3, 1.3, C.rubber, [x, 1.4, 0]));      // the bellows between two cars
  for (const z of [-1.305, 1.305]) { P.push(box(11.6, 0.07, 0.012, C.pale, [0, 0.95, z])); for (let k = 0; k < 8; k++) P.push(box(0.05, 1.9, 0.03, C.graphite, [-5.075 + 1.45 * k, 1.2, z])); }
  return merge(P); }
/** the lit slits of a car (colour 1 = a slit's radiance) and, far dimmer, the wash each throws on the car's own side */
export function trainSlits() { const P = []; for (const z of [-1, 1]) for (const x of CAR.slitsX) { P.push(part(new THREE.PlaneGeometry(0.17, 0.86), [1, 1, 1], [x, 1.72, z * 1.3075], [0, z > 0 ? 0 : Math.PI, 0]));
    P.push(part(new THREE.PlaneGeometry(0.62, 1.3), [0.022, 0.022, 0.022], [x, 1.66, z * 1.3068], [0, z > 0 ? 0 : Math.PI, 0])); }
  return merge(P); }
/** a flat wagon (the same frame): a deck at y = 0.45 that carries three racks, a bar of light over them on two posts */
export const FLAT = { deck: 0.45, racks: [-3.6, 0, 3.6], bar: [0, 3.42, 0] };
export function trainFlat() { const P = [], C = COL; P.push(part(new RoundedBoxGeometry(11.6, 0.4, 2.6, 2, 0.05), C.car, [0, 0.25, 0]), box(11.0, 0.2, 2.3, C.graphite, [0, 0.0, 0]));
  for (const x of [-5.5, 5.5]) for (const z of [-1.22, 1.22]) P.push(box(0.09, 3.0, 0.09, C.iron, [x, 1.95, z])); for (const x of [-5.5, 5.5]) P.push(box(0.09, 0.09, 2.5, C.iron, [x, 3.45, 0]));
  P.push(box(11.0, 0.07, 0.14, C.iron, [0, 3.46, 0])); for (const x of [-1.8, 1.8]) for (const z of [-1.22, 1.22]) P.push(box(0.07, 1.1, 0.07, C.iron, [x, 1.0, z]));
  return merge(P); }

// ---- THE STRADDLE CARRIER of the apron (Amendment B). Its own frame: it drives along +X, the ground at y = 0; 6 m long, 3.9 m wide, 9.2 m high; two racks hang
//      under its spreader, their feet at y = 4.94 (the eyes of the units in them at 6.6) ----
export const STRADDLE = { lights: [[1.6, 7.86, 1.3], [1.6, 7.86, -1.3], [-1.6, 7.86, 1.3], [-1.6, 7.86, -1.3]], beacon: [0.9, 9.32, 0], head: [[3.02, 1.7, 1.75], [3.02, 1.7, -1.75]], tail: [[-3.02, 1.7, 1.75], [-3.02, 1.7, -1.75]] };
export function straddle() { const P = [], C = COL;
  for (const x of [-2.7, 2.7]) for (const z of [-1.75, 1.75]) { P.push(part(new RoundedBoxGeometry(0.36, 7.4, 0.36, 2, 0.04), C.steel, [x, 4.4, z]), part(new RoundedBoxGeometry(1.7, 0.55, 0.52, 2, 0.06), C.iron, [x, 0.62, z]));      // a leg and its bogie
    for (const dx of [-0.52, 0.52]) P.push(cyl(0.46, 0.46, 0.42, 16, C.rubber, [x + dx, 0.46, z], [H, 0, 0]), cyl(0.2, 0.2, 0.44, 10, C.bare, [x + dx, 0.46, z], [H, 0, 0]));
    P.push(rod([x, 2.3, z], [x * 0.55, 0.95, z], 0.05, C.bare, 6)); }      // a stay
  for (const z of [-1.75, 1.75]) P.push(part(new RoundedBoxGeometry(6.1, 0.44, 0.44, 2, 0.05), C.steel, [0, 8.1, z]), box(5.2, 0.18, 0.16, C.iron, [0, 2.3, z]), box(5.0, 0.06, 0.012, C.pale, [0, 8.1, z * 1.128]));
  for (const x of [-2.7, 0, 2.7]) P.push(part(new RoundedBoxGeometry(0.38, 0.38, 3.5, 2, 0.05), C.steel, [x, 8.1, 0]));
  P.push(part(new RoundedBoxGeometry(1.7, 0.95, 1.5, 2, 0.08), C.graphite, [-1.55, 8.78, 0]), cyl(0.28, 0.28, 1.3, 12, C.iron, [0.5, 8.55, 0.9], [H, 0, 0]), rod([0.9, 8.3, 0], [0.9, 9.26, 0], 0.025, C.bare, 5));      // the machine house, a drum of cable, the beacon's stalk
  P.push(box(4.5, 0.16, 1.25, C.iron, [0, 7.47, 0])); for (const x of [-2.0, 2.0]) for (const z of [-0.55, 0.55]) P.push(rod([x, 7.55, z], [x, 7.92, z * 2.6], 0.018, C.bare, 4));      // the spreader the racks hang from, its four ropes
  for (const z of [-1.75, 1.75]) for (let k = 0; k < 9; k++) P.push(box(0.5, 0.03, 0.05, C.bare, [2.7 + 0.2 * Math.sign(z) * 0, 1.4 + 0.72 * k, z + 0.22 * Math.sign(z)]));      // rungs up one pair of legs
  return merge(P); }

// ---- A SWEEPER. Its own frame: it goes along +Z, the ground at y = 0; its brush turns about X at (0, 0.21, 0.80) ----
export const SWEEPER = { brush: [0, 0.21, 0.80], beacon: [0.35, 1.62, -0.45] };
export function sweeper() { const P = [], C = COL;
  P.push(part(new RoundedBoxGeometry(1.15, 0.62, 1.50, 2, 0.06), C.steel, [0, 0.60, -0.10]), box(1.15, 0.30, 0.46, C.graphite, [0, 0.50, 0.78], [0.5, 0, 0]));
  P.push(cyl(0.34, 0.34, 1.0, 14, C.iron, [0, 1.05, -0.2], [H, 0, 0]));      // its tank
  for (const x of [-0.6, 0.6]) { for (const z of [-0.62, 0.3]) P.push(cyl(0.2, 0.2, 0.14, 12, C.rubber, [x, 0.2, z], [0, 0, H])); P.push(cyl(0.32, 0.32, 0.05, 14, C.rubber, [x * 1.05, 0.045, 1.05]), rod([x * 0.9, 0.4, 0.7], [x * 1.05, 0.08, 1.05], 0.02, C.bare, 5)); }      // wheels; a round brush on an arm at each front corner
  P.push(box(1.32, 0.10, 0.05, C.rubber, [0, 0.06, -0.92]), rod([0.35, 0.9, -0.45], [0.35, 1.56, -0.45], 0.018, C.bare, 5), cyl(0.05, 0.055, 0.07, 10, C.graphite, [0.35, 1.56, -0.45]), box(1.0, 0.03, 0.008, C.pale, [0, 0.72, -0.855]));
  return merge(P); }
/** its brush: a drum along X with ribs, so that its turning is seen (its own frame: the drum's axis is X through the origin) */
export function brush() { const P = [], C = COL; P.push(cyl(0.17, 0.17, 1.22, 12, C.rubber, [0, 0, 0], [0, 0, H])); for (let k = 0; k < 6; k++) { const a = k * 1.0472; P.push(box(1.2, 0.035, 0.02, k % 2 ? C.pale : C.iron, [0, 0.19 * Math.cos(a), 0.19 * Math.sin(a)], [a - H, 0, 0])); } return merge(P); }

// ---- A CRAWLER on a rail of the wall. Its own frame: +Y up the rail, +Z towards the wall (the rail is 0.42 before its middle), its lamp on a boom at (0.55, 0.25, -0.35) ----
export const CRAWLER = { lamp: [0.55, 0.25, -0.35], beacon: [-0.26, 0.52, -0.2], tip: [0.5, 0.0, 0.34] };
export function crawler() { const P = [], C = COL;
  P.push(part(new RoundedBoxGeometry(0.72, 0.92, 0.36, 2, 0.04), C.steel, [0, 0, 0]), box(0.5, 0.5, 0.2, C.graphite, [0, 0.06, -0.27]), cyl(0.14, 0.14, 0.2, 10, C.iron, [-0.2, -0.3, -0.27], [H, 0, 0]));
  for (const x of [-0.2, 0.2]) for (const y of [-0.33, 0.33]) P.push(box(0.11, 0.15, 0.34, C.iron, [x, y, 0.30]), cyl(0.06, 0.06, 0.1, 8, C.rubber, [x * 0.55, y, 0.44], [0, 0, H]));      // the four claws and their rollers on the rail
  P.push(rod([0.3, 0.2, -0.12], [0.55, 0.25, -0.33], 0.02, C.bare, 5), cyl(0.05, 0.06, 0.09, 10, C.graphite, [0.55, 0.25, -0.35], [H, 0, 0]));      // the boom of its lamp
  P.push(rod([0.3, -0.1, 0.1], [0.46, 0.02, 0.2], 0.025, C.bare, 5), rod([0.46, 0.02, 0.2], [0.5, 0.0, 0.34], 0.018, C.bare, 5), rod([-0.26, 0.4, -0.2], [-0.26, 0.5, -0.2], 0.012, C.bare, 4));      // its tool arm; the stalk of its beacon
  return merge(P); }

/** a beam: a box of 1 x 1 x 1 with soft edges, its middle at the origin (the arm and the welding crew are these, stretched) */
export function beam() { return merge([part(new RoundedBoxGeometry(1, 1, 1, 2, 0.06), [1, 1, 1])]); }
/** a spark: 1 across */
export function spark() { return merge([part(new THREE.OctahedronGeometry(0.5, 0), [1, 1, 1])]); }
/** something that shines: a ball of radius 1 */
export function emitter() { return merge([part(new THREE.SphereGeometry(1, 10, 8), [1, 1, 1])]); }

// ---- THE LOW DOOR'S HOUSE (bible, Amendment B, 15 c). Its own frame: the door's face is the plane z = 0 and looks towards -Z; the ground at y = 0; the house goes
//      back to z = d. A low blockhouse of wet concrete: walls 0.22 m thick, a roof slab with a drip lip, an opening 1.9 x 1.96 m with a steel sill plate, the
//      shutter's box over it and its two guide rails, two bollards, a conduit and a junction box, a louvre, a blank pale plate (no word on it: 15 a).
export const HOUSE = { w: 2.7, d: 2.4, h: 2.5, open: [1.9, 1.96], t: 0.22 };
export function house() { const P = [], C = COL, { w, d, h, t } = HOUSE, [ow, oh] = HOUSE.open, con = C.concrete, dk = C.concreteDk, jw = (w - ow) / 2;
  P.push(box(w, h, t, con, [0, h / 2, d - t / 2]), box(ow, h - oh, t, con, [0, oh + (h - oh) / 2, t / 2]));      // the back wall; the lintel
  for (const s of [-1, 1]) P.push(box(t, h, d, con, [s * (w / 2 - t / 2), h / 2, d / 2]), box(jw, h, t, con, [s * (ow / 2 + jw / 2), h / 2, t / 2]));      // the sides; the jambs
  P.push(box(w + 0.40, 0.17, d + 0.40, dk, [0, h + 0.085, d / 2]), box(w + 0.44, 0.05, d + 0.44, C.iron, [0, h + 0.195, d / 2]), box(w + 0.12, 0.09, d + 0.12, dk, [0, 0.045, d / 2]));      // the roof slab, its flashing; the plinth
  P.push(box(ow + 0.34, 0.36, 0.28, C.steel, [0, oh + 0.21, -0.11]), box(ow + 0.38, 0.03, 0.32, C.iron, [0, oh + 0.405, -0.11]));      // the shutter's box
  for (const s of [-1, 1]) P.push(box(0.075, oh + 0.03, 0.10, C.iron, [s * (ow / 2 + 0.035), oh / 2, -0.04]), box(0.02, oh, 0.05, C.bare, [s * (ow / 2 + 0.01), oh / 2, -0.07]));      // its guide rails
  P.push(box(ow + 0.7, 0.028, 1.0, C.iron, [0, 0.014, -0.48]), box(ow + 0.7, 0.012, 0.07, C.pale, [0, 0.034, -0.95]));      // the sill plate, a pale line at its edge
  for (const s of [-1, 1]) P.push(cyl(0.075, 0.085, 0.86, 10, C.graphite, [s * (ow / 2 + 0.42), 0.43, -0.62]), cyl(0.078, 0.078, 0.07, 10, C.pale, [s * (ow / 2 + 0.42), 0.70, -0.62]), cyl(0.05, 0.075, 0.05, 10, C.graphite, [s * (ow / 2 + 0.42), 0.885, -0.62]));      // two bollards
  P.push(rod([w / 2 - 0.12, 0.09, -0.02], [w / 2 - 0.12, h - 0.1, -0.02], 0.02, C.bare, 5), box(0.16, 0.22, 0.08, C.graphite, [w / 2 - 0.12, 1.32, -0.04]), rod([w / 2 - 0.12, h - 0.1, -0.02], [ow / 2 + 0.1, oh + 0.3, -0.02], 0.016, C.bare, 5));      // a conduit, its box
  P.push(box(0.36, 0.14, 0.012, C.pale, [-(ow / 2 + 0.20), 1.52, -0.008]), box(0.40, 0.18, 0.006, C.graphite, [-(ow / 2 + 0.20), 1.52, -0.004]));      // a blank plate beside the door
  for (let i = 0; i < 6; i++) P.push(box(0.012, 0.035, 0.62, C.steel, [-(w / 2 + 0.008), 1.72 + i * 0.062, d * 0.55], [0, 0, 0.5]));      // a louvre in the side wall
  P.push(box(0.5, 0.42, 0.4, C.graphite, [w * 0.22, h + 0.43, d * 0.62]), cyl(0.07, 0.07, 0.5, 8, C.iron, [-w * 0.25, h + 0.47, d * 0.7]), cyl(0.10, 0.10, 0.03, 8, C.iron, [-w * 0.25, h + 0.73, d * 0.7]));      // on the roof: a unit, a vent
  // ROUND 2 (the critic's 5: "a concrete box with a slab on it"): it is dressed: the rain's dark runs down its face and its sides from under the drip lip, blocks of
  // hazard paint on the shutter's box, a kick plate either side of the door, a drain's grating before the sill, a cable from the roof's unit down the corner
  for (let k = 0; k < 16; k++) { const x = -w / 2 + 0.1 + (w - 0.2) * hash01(k * 7 + 1), hh = 0.22 + 0.8 * hash01(k * 13 + 2), ww = 0.025 + 0.07 * hash01(k * 5 + 3); if (Math.abs(x) < ow / 2 + 0.22) continue; P.push(box(ww, hh, 0.004, dk, [x, h - hh / 2, -0.002])); }
  for (const s2 of [-1, 1]) for (let k = 0; k < 9; k++) { const z = 0.15 + (d - 0.3) * hash01(k * 11 + (s2 > 0 ? 5 : 9)), hh = 0.3 + 1.0 * hash01(k * 3 + 7); P.push(box(0.004, hh, 0.03 + 0.09 * hash01(k + 40), dk, [s2 * (w / 2 + 0.002), h - hh / 2, z])); }
  for (let k = 0; k < 9; k++) P.push(box(0.124, 0.10, 0.006, k % 2 ? C.hazard : C.joint, [-0.992 + 0.248 * k, oh + 0.21, -0.253]));
  for (const s2 of [-1, 1]) P.push(box(0.26, 0.42, 0.008, C.galv, [s2 * (ow / 2 + 0.2), 0.3, -0.004]));
  for (let k = 0; k < 9; k++) P.push(box(ow + 0.5, 0.012, 0.012, C.iron, [0, 0.036, -1.06 - 0.03 * k])); P.push(box(ow + 0.56, 0.02, 0.32, C.joint, [0, 0.02, -1.18]));
  P.push(...run([[w * 0.22 + 0.2, h + 0.3, d * 0.62 - 0.22], [w / 2 - 0.05, h + 0.24, 0.12], [w / 2 - 0.03, h + 0.05, -0.03], [w / 2 - 0.04, 1.44, -0.03]], 0.012, C.rubber));
  return merge(P); }
/** the house's inside, as light (colours are radiance): the light is LOW (a strip along the foot of the back wall and of each side): the floor is bright, the walls
 *  fall off with height and are dark from 1.3 m up, so that nothing bright stands behind a head in the doorway. The door's own frame. */
export function houseGlow() { const P = [], { w, d, h, t } = HOUSE, wi = w - 2 * t, di = d - t, k = [0.84, 0.92, 1.0], lv = v => [k[0] * v, k[1] * v, k[2] * v];
  P.push(box(wi, 0.02, di, lv(5.0), [0, 0.055, t + di / 2 - 0.1]));      // the floor
  const bands = [[0.07, 0.30, 3.6], [0.30, 0.62, 1.5], [0.62, 1.0, 0.5], [1.0, 1.35, 0.16], [1.35, h - 0.02, 0.05]];
  for (const [a, b, v] of bands) { P.push(box(wi, b - a, 0.012, lv(v), [0, (a + b) / 2, d - t - 0.008])); for (const s of [-1, 1]) P.push(box(0.012, b - a, di - 0.02, lv(v * 0.8), [s * (wi / 2 - 0.008), (a + b) / 2, t + di / 2])); }
  P.push(box(wi * 0.92, 0.035, 0.05, lv(70), [0, 0.10, d - t - 0.04])); for (const s of [-1, 1]) P.push(box(0.05, 0.035, di * 0.8, lv(60), [s * (wi / 2 - 0.04), 0.10, t + di / 2]));      // the strips
  P.push(box(wi, 0.012, di, lv(0.05), [0, h - 0.03, t + di / 2]));      // the ceiling
  return merge(P); }
/** the shutter: slats, 1 wide and 1 high, hanging down from y = 0 (it is scaled to the opening and to how far it has come down). Its face at z = 0 */
export function shutter() { const P = [], C = COL, n = 16; for (let i = 0; i < n; i++) P.push(box(1, 1 / n - 0.006, 0.022, i % 2 ? C.steel : [0.062, 0.067, 0.076], [0, -(i + 0.5) / n, 0], [0.16, 0, 0]));
  P.push(box(1.0, 0.035, 0.05, C.bare, [0, -1.0, 0])); return merge(P); }


// ==== ROUND 2 ======================================================================================================================================================
// ---- THE LAMP DRONE AT THE LENS (the critic's 3: "at macro distance the lamp is a clean model, not a thing"): the five that pass the lens are made of these. The
//      same frame and the same sizes as the plain one (DRONE): hull seams, a hatch and its screws, strakes, a finned cooling block, ducts with a rolled lip, a pale
//      band, five stators and six screws each, motors with ribs, spars with a cable clipped along them, bowed skid legs with rubber feet, a yoke, a loom of cables to
//      the head; the head a finned barrel with a screwed bezel and four hinged flaps; behind its wet glass a reflector that holds the light of seven emitters ----
export function droneBodyHero() { const P = [], C = COL;
  P.push(part(new RoundedBoxGeometry(0.20, 0.105, 0.40, 4, 0.036), C.graphite, [0, 0, 0]));
  P.push(cyl(0.050, 0.088, 0.10, 12, C.graphite, [0, 0.002, 0.245], [H, 0, 0], [1.05, 1, 0.52]), cyl(0.088, 0.062, 0.075, 12, C.graphite, [0, 0.002, -0.235], [H, 0, 0], [1.05, 1, 0.52]));
  for (const z of [-0.105, 0.02, 0.135]) P.push(box(0.204, 0.0025, 0.004, C.joint, [0, 0.0535, z]), box(0.004, 0.09, 0.004, C.joint, [0.1012, 0, z]), box(0.004, 0.09, 0.004, C.joint, [-0.1012, 0, z]));      // seams round the hull
  P.push(box(0.09, 0.003, 0.11, C.enamel, [0, 0.0545, 0.078])); for (const [x, z] of [[-0.038, 0.03], [0.038, 0.03], [-0.038, 0.126], [0.038, 0.126]]) P.push(cyl(0.0045, 0.0045, 0.004, 6, C.bare, [x, 0.057, z]));      // the hatch, its screws
  for (const sx of [-1, 1]) P.push(box(0.006, 0.014, 0.30, C.iron, [sx * 0.104, -0.018, 0.0]));      // a strake
  P.push(box(0.13, 0.026, 0.17, C.steel, [0, 0.064, -0.055])); for (let k = 0; k < 9; k++) P.push(box(0.0035, 0.028, 0.16, C.alu, [-0.052 + 0.013 * k, 0.089, -0.055]));      // the cooling block, its fins
  P.push(cyl(0.030, 0.032, 0.016, 14, C.pale, [-0.03, 0.085, -0.165]), cyl(0.012, 0.012, 0.004, 10, C.glass, [-0.03, 0.094, -0.165]));      // a puck
  P.push(rod([0.04, 0.07, -0.17], [0.062, 0.27, -0.215], 0.003, C.rubber, 5), cyl(0.007, 0.007, 0.02, 8, C.bare, [0.041, 0.078, -0.172]), rod([-0.05, 0.07, -0.19], [-0.068, 0.20, -0.215], 0.0026, C.rubber, 5));      // aerials
  P.push(part(new THREE.SphereGeometry(0.040, 16, 10), C.steel, [0, -0.046, 0.175], [0, 0, 0], [1, 0.8, 1]), part(new THREE.SphereGeometry(0.027, 14, 10), C.glass, [0, -0.062, 0.192]));      // the eye under its nose
  for (const sx of [-1, 1]) P.push(cyl(0.008, 0.008, 0.012, 8, C.glass, [sx * 0.05, -0.02, 0.262], [H, 0, 0]), cyl(0.011, 0.011, 0.008, 8, C.bare, [sx * 0.05, -0.02, 0.256], [H, 0, 0]));
  P.push(part(new RoundedBoxGeometry(0.15, 0.055, 0.13, 2, 0.01), C.steel, [0, -0.078, -0.13])); for (const z of [-0.165, -0.095]) P.push(box(0.156, 0.059, 0.012, C.rubber, [0, -0.078, z])); P.push(cyl(0.012, 0.012, 0.03, 8, C.bare, [0.05, -0.078, -0.20], [H, 0, 0]));      // the cell pack, its straps, its plug
  for (const [x, y, z] of DRONE.rotors) { const sx = Math.sign(x), sz = Math.sign(z), r0 = [sx * 0.085, 0.012, sz * 0.13], dx = x - r0[0], dz = z - r0[2], l = Math.hypot(dx, dz);
    P.push(part(new THREE.BoxGeometry(0.03, 0.022, l), C.steel, [(r0[0] + x) / 2, 0.016, (r0[2] + z) / 2], [0, Math.atan2(dx, dz), 0]));      // a spar
    P.push(...run([[r0[0], 0.03, r0[2]], [(r0[0] + x) / 2, 0.034, (r0[2] + z) / 2 + sz * 0.004], [x - sx * 0.04, 0.03, z - sz * 0.04]], 0.0032, C.rubber));
    for (const u of [0.3, 0.7]) P.push(box(0.012, 0.008, 0.012, C.bare, [r0[0] + dx * u, 0.031, r0[2] + dz * u]));      // clips
    P.push(cyl(0.029, 0.033, 0.062, 14, C.iron, [x, 0.020, z])); for (let k = 0; k < 8; k++) { const a = k * 0.7854; P.push(part(new THREE.BoxGeometry(0.012, 0.04, 0.004), C.alu, [x + 0.034 * Math.cos(a), 0.018, z + 0.034 * Math.sin(a)], [0, -a, 0])); }
    P.push(cyl(0.012, 0.016, 0.014, 10, C.bare, [x, 0.058, z]));
    P.push(part(new THREE.LatheGeometry([[0.1500, -0.050], [0.1585, -0.040], [0.1612, -0.010], [0.1612, 0.030], [0.1570, 0.046], [0.1535, 0.050], [0.1478, 0.046], [0.1440, 0.020], [0.1435, -0.030], [0.1465, -0.048], [0.1500, -0.050]].map(([r, yy]) => new THREE.Vector2(r, yy)), 48), C.graphite, [x, 0.046, z]),
      part(new THREE.TorusGeometry(0.1555, 0.0036, 6, 48), C.bare, [x, 0.0955, z], [H, 0, 0]), part(new THREE.TorusGeometry(0.1622, 0.0020, 4, 48), C.hazard, [x, 0.030, z], [H, 0, 0]), part(new THREE.TorusGeometry(0.1618, 0.0016, 4, 48), C.joint, [x, 0.062, z], [H, 0, 0]));
    for (let k = 0; k < 5; k++) { const a = k * 1.2566 + 0.4, g = new THREE.BoxGeometry(0.112, 0.016, 0.0035); g.rotateX(0.35); P.push(part(g, C.steel, [x + 0.089 * Math.cos(a), 0.012, z + 0.089 * Math.sin(a)], [0, -a, 0])); }      // stators
    for (let k = 0; k < 6; k++) { const a = k * 1.0472; P.push(cyl(0.004, 0.004, 0.006, 6, C.bare, [x + 0.1615 * Math.cos(a), 0.046, z + 0.1615 * Math.sin(a)], [0, -a, H])); }
    P.push(rod([sx * 0.10, -0.02, sz * 0.10], [x - sx * 0.10, 0.0, z - sz * 0.10], 0.005, C.bare, 5)); }
  for (const sx of [-1, 1]) { P.push(rod([sx * 0.215, -0.335, -0.19], [sx * 0.215, -0.335, 0.21], 0.008, C.alu, 8)); for (const z of [-0.19, 0.21]) P.push(part(new THREE.SphereGeometry(0.012, 8, 6), C.rubber, [sx * 0.215, -0.335, z]));
    for (const z of [-0.12, 0.13]) { P.push(...run([[sx * 0.09, -0.04, z], [sx * 0.165, -0.16, z + 0.006], [sx * 0.215, -0.33, z + 0.01]], 0.0065, C.steel, 6)); P.push(cyl(0.011, 0.011, 0.018, 8, C.rubber, [sx * 0.215, -0.335, z + 0.01], [H, 0, 0])); } }
  P.push(rod([-0.165, -0.16, 0.136], [0.165, -0.16, 0.136], 0.004, C.bare, 5), rod([-0.165, -0.16, -0.114], [0.165, -0.16, -0.114], 0.004, C.bare, 5));
  P.push(cyl(0.016, 0.019, 0.062, 10, C.bare, [0, -0.079, 0]), part(new THREE.SphereGeometry(0.033, 14, 10), C.bare, DRONE.ball), cyl(0.026, 0.026, 0.008, 12, C.iron, [0, -0.05, 0]));
  for (const [dx, dz] of [[0.03, -0.035], [-0.012, -0.045], [-0.035, -0.02]]) P.push(...run([[dx, -0.05, dz], [dx * 1.9, -0.10, dz * 2.0], [dx * 1.6, -0.165, dz * 1.7]], 0.0034, C.rubber));
  return merge(P); }
export function droneHeadHero() { const P = [], C = COL;
  P.push(cyl(0.020, 0.022, 0.040, 10, C.bare, [0, -0.038, 0]), box(0.21, 0.016, 0.03, C.steel, [0, -0.058, 0])); for (const sx of [-1, 1]) P.push(box(0.014, 0.085, 0.03, C.steel, [sx * 0.105, -0.098, 0]), cyl(0.014, 0.014, 0.022, 10, C.bare, [sx * 0.105, -0.128, 0], [0, 0, H]));      // the yoke
  P.push(cyl(0.050, 0.066, 0.026, 20, C.steel, [0, -0.078, 0]), cyl(0.012, 0.012, 0.03, 8, C.rubber, [0.03, -0.068, -0.03], [0.5, 0, 0.3]));
  P.push(part(new THREE.LatheGeometry([[0.066, -0.090], [0.074, -0.098], [0.080, -0.118], [0.098, -0.150], [0.112, -0.160], [0.116, -0.164], [0.116, -0.176], [0.110, -0.178]].map(([r, y]) => new THREE.Vector2(r, y)), 40), C.graphite));
  for (let k = 0; k < 16; k++) { const g = new THREE.BoxGeometry(0.003, 0.050, 0.026); g.rotateX(0.40); P.push(turnY(part(g, C.alu, [0, -0.118, 0.092]), k * 0.3927)); }      // fins on its barrel
  P.push(part(new THREE.TorusGeometry(0.1135, 0.0058, 8, 40), C.bare, [0, -0.176, 0], [H, 0, 0])); for (let k = 0; k < 8; k++) { const a = k * 0.7854 + 0.39; P.push(cyl(0.0042, 0.0042, 0.005, 6, C.iron, [0.1135 * Math.cos(a), -0.1815, 0.1135 * Math.sin(a)])); }      // the bezel, its screws
  for (let k = 0; k < 4; k++) { const fl = []; { const g = new THREE.BoxGeometry(0.150, 0.078, 0.003); g.translate(0, -0.039, 0); g.rotateX(-0.36); g.translate(0, -0.176, 0.118); fl.push(part(g, C.graphite)); }
    { const g = new THREE.BoxGeometry(0.150, 0.006, 0.008); g.translate(0, -0.078, 0.003); g.rotateX(-0.36); g.translate(0, -0.176, 0.118); fl.push(part(g, C.steel)); }
    for (const sx of [-1, 1]) fl.push(cyl(0.005, 0.005, 0.03, 8, C.bare, [sx * 0.045, -0.176, 0.119], [0, 0, H]));
    for (const g of fl) P.push(turnY(g, k * H)); }      // a flap, its folded edge, its two hinges
  return merge(P); }
/** what shines in the hero head (colour 1 = the lamp's radiance): seven emitters at the reflector's throat, the reflector itself (brightest at its throat, a
 *  twentieth of that at its rim: a lamp's face, not a white disc), the flaps' inner faces */
export function droneGlowHero() { const P = [], prof = [[0.016, -0.106], [0.034, -0.110], [0.056, -0.122], [0.078, -0.140], [0.096, -0.158], [0.106, -0.170]], lv = [0.16, 0.12, 0.085, 0.055, 0.038, 0.03];
  for (let i = 0; i < prof.length - 1; i++) { const v = (lv[i] + lv[i + 1]) / 2; P.push(part(new THREE.LatheGeometry([new THREE.Vector2(prof[i][0], prof[i][1]), new THREE.Vector2(prof[i + 1][0], prof[i + 1][1])], 24), [v, v, v])); }
  P.push(part(new THREE.CircleGeometry(0.0125, 14), [1, 1, 1], [0, -0.107, 0], [H, 0, 0])); for (let k = 0; k < 6; k++) { const a = k * 1.0472; P.push(part(new THREE.CircleGeometry(0.0105, 12), [1, 1, 1], [0.030 * Math.cos(a), -0.1095, 0.030 * Math.sin(a)], [H, 0, 0])); }
  for (let k = 0; k < 4; k++) { const g = new THREE.PlaneGeometry(0.140, 0.070); g.translate(0, -0.039, -0.0022); g.rotateX(-0.36); g.translate(0, -0.176, 0.118); P.push(turnY(part(g, [0.012, 0.012, 0.012]), k * H)); }
  return merge(P); }
/** the hero head's glass: a shallow dome before the reflector (the head's frame); swarm.js gives it a wet, clear material */
export function droneLens() { return merge([part(new THREE.LatheGeometry([[0.0005, -0.1752], [0.035, -0.1749], [0.07, -0.1738], [0.095, -0.1722], [0.109, -0.1702]].map(([r, y]) => new THREE.Vector2(r, y)), 36), [1, 1, 1])]); }
/** the blur of a turning rotor (a rotor's frame): a thin dark disc with a pale ring where the tips run; swarm.js draws it a quarter opaque */
export function rotorDisc() { const P = []; for (const [r0, r1, v] of [[0.016, 0.127, 0.03], [0.127, 0.134, 0.20], [0.134, 0.1425, 0.05]]) P.push(part(new THREE.RingGeometry(r0, r1, 40), [v, v, v * 1.05], [0, 0.002, 0], [-H, 0, 0])); return merge(P); }

// ---- A STACKER (round 2). Its own frame: it drives along +Z, the ground at y = 0; its mast stands at z = 0.98; the rack it carries stands CROSSWISE on its forks,
//      its middle at z = STACKER.rackZ ----
export const STACKER = { rackZ: 1.72, forkZ: 1.055, beacon: [0.34, 2.64, -0.62], lights: [[0.50, 5.42, 1.09], [-0.50, 5.42, 1.09]], tail: [[0.56, 0.98, -1.44], [-0.56, 0.98, -1.44]] };
export function stacker() { const P = [], C = COL;
  P.push(part(new RoundedBoxGeometry(1.36, 0.66, 2.05, 3, 0.07), C.enamel, [0, 0.74, -0.30]), part(new RoundedBoxGeometry(1.40, 0.78, 0.62, 3, 0.09), C.iron, [0, 0.80, -1.12]), box(1.2, 0.36, 0.9, C.graphite, [0, 1.22, -0.55]));      // the hull, the counterweight, the hood
  for (let k = 0; k < 7; k++) P.push(box(0.9, 0.022, 0.012, C.joint, [0, 1.10 + 0.04 * k, -1.438]));
  for (const x of [-0.66, 0.66]) { for (const z of [-0.95, 0.50]) P.push(cyl(0.33, 0.33, 0.26, 20, C.rubber, [x, 0.33, z], [0, 0, H]), cyl(0.15, 0.15, 0.27, 12, C.bare, [x, 0.33, z], [0, 0, H]), cyl(0.05, 0.05, 0.29, 8, C.iron, [x, 0.33, z], [0, 0, H])); P.push(box(0.02, 0.05, 2.0, C.hazard, [x * 1.035, 0.98, -0.3])); }
  for (const x of [-0.55, 0.55]) P.push(box(0.11, 5.55, 0.15, C.steel, [x, 2.95, 0.98]), box(0.05, 5.4, 0.05, C.iron, [x * 0.84, 2.95, 1.02]));      // the mast's two uprights
  for (const y of [0.55, 2.2, 3.9, 5.66]) P.push(box(1.22, 0.10, 0.10, C.steel, [0, y, 0.95])); P.push(cyl(0.055, 0.055, 3.2, 10, C.bare, [0, 1.95, 0.93]), cyl(0.075, 0.075, 2.0, 10, C.iron, [0, 1.2, 0.93]));      // its ties, the lift cylinder
  for (const x of [-0.2, 0.2]) P.push(box(0.025, 5.0, 0.012, C.iron, [x, 3.0, 0.905]));      // two chains
  for (const x of [-0.5, 0.5]) P.push(part(new RoundedBoxGeometry(0.16, 0.10, 0.12, 2, 0.02), C.graphite, [x, 5.44, 1.02]), rod([x, 4.2, 0.93], [x, 1.42, -0.9], 0.03, C.steel, 6));      // the work lights' housings; two stays
  P.push(part(new RoundedBoxGeometry(0.5, 0.42, 0.42, 2, 0.03), C.graphite, [-0.3, 1.6, -0.62]), rod([0.34, 1.4, -0.62], [0.34, 2.56, -0.62], 0.018, C.bare, 6), cyl(0.05, 0.055, 0.07, 10, C.graphite, [0.34, 2.57, -0.62]), rod([-0.5, 1.8, -0.75], [-0.56, 2.9, -0.8], 0.006, C.rubber, 5));
  for (const x of [-0.56, 0.56]) P.push(box(0.14, 0.09, 0.03, C.joint, [x, 0.98, -1.435]));
  return merge(P); }
/** the stacker's carriage and forks (its own frame: the forks' upper face at y = 0, the mast's face at z = 0, the forks reach to z = 1.2): it rides up and down the mast */
export function fork() { const P = [], C = COL;
  P.push(box(1.30, 0.95, 0.06, C.iron, [0, 0.52, 0.09]), box(1.36, 0.10, 0.10, C.steel, [0, 0.96, 0.09]), box(1.36, 0.10, 0.10, C.steel, [0, 0.10, 0.09]));
  for (const x of [-0.42, 0.42]) P.push(box(0.14, 0.05, 1.15, C.bare, [x, -0.025, 0.66]), box(0.14, 0.62, 0.05, C.bare, [x, 0.28, 0.115]));
  for (const x of [-0.6, 0.6]) for (const y of [0.2, 0.85]) P.push(cyl(0.05, 0.05, 0.05, 10, C.rubber, [x, y, 0.0], [0, 0, H]));
  for (let k = 0; k < 5; k++) P.push(box(0.03, 0.9, 0.02, C.steel, [-0.5 + 0.25 * k, 0.55, 0.13]));
  return merge(P); }

// ---- THE CRADLE that hangs under the bridge (round 2). Its own frame: the work point at the origin, +Z towards the bridge's middle; the soffit is `up` over it ----
export const CRADLE = { beacon: [0.82, -0.14, 0.86] };
export function cradle(up = 3.1) { const P = [], C = COL;
  P.push(box(1.9, 0.05, 0.86, C.galv, [0, -0.645, 0.50]), box(1.9, 0.12, 0.03, C.hazard, [0, -0.57, 0.075]), box(1.9, 0.12, 0.03, C.hazard, [0, -0.57, 0.925]));
  for (const x of [-0.93, 0.93]) { P.push(box(0.03, 0.12, 0.86, C.hazard, [x, -0.57, 0.5])); for (const z of [0.09, 0.91]) P.push(rod([x, -0.62, z], [x, 0.42, z], 0.018, C.steel, 6)); P.push(rod([x, 0.42, 0.09], [x, 0.42, 0.91], 0.016, C.steel, 6), rod([x, -0.1, 0.09], [x, -0.1, 0.91], 0.012, C.steel, 5)); }
  P.push(rod([-0.93, 0.42, 0.91], [0.93, 0.42, 0.91], 0.016, C.steel, 6), rod([-0.93, -0.1, 0.91], [0.93, -0.1, 0.91], 0.012, C.steel, 5));
  for (const x of [-0.8, 0.8]) P.push(rod([x, 0.42, 0.5], [x, up, 0.5], 0.011, C.bare, 5), part(new RoundedBoxGeometry(0.22, 0.26, 0.2, 2, 0.02), C.graphite, [x, 0.30, 0.5]), cyl(0.07, 0.07, 0.16, 10, C.iron, [x, 0.32, 0.38], [0, 0, H]), box(0.16, 0.05, 0.16, C.iron, [x, up - 0.025, 0.5]));
  P.push(part(new RoundedBoxGeometry(0.5, 0.34, 0.3, 2, 0.02), C.enamel, [0.55, -0.45, 0.72]), cyl(0.16, 0.16, 0.12, 14, C.rubber, [-0.5, -0.46, 0.74], [H, 0, 0]), cyl(0.05, 0.05, 0.14, 8, C.bare, [-0.5, -0.46, 0.74], [H, 0, 0]));
  P.push(cyl(0.07, 0.07, up + 0.25, 12, C.galv, [0, (up - 0.25) / 2, -0.02]), cyl(0.105, 0.105, 0.03, 14, C.iron, [0, 0.0, -0.02]), cyl(0.105, 0.105, 0.03, 14, C.iron, [0, 0.9, -0.02]), box(0.05, 0.05, 0.5, C.steel, [0, 0.0, 0.23]), part(new RoundedBoxGeometry(0.2, 0.26, 0.12, 2, 0.02), C.enamel, [0, -0.3, -0.02]));
  P.push(rod([0.82, -0.62, 0.86], [0.82, -0.2, 0.86], 0.012, C.bare, 5), cyl(0.04, 0.045, 0.06, 10, C.graphite, [0.82, -0.18, 0.86]));
  return merge(P); }

// ---- THE GONDOLA on the wall's rail pair (round 2). Its own frame: its middle at the origin, +Y up the rails, +Z towards the wall: the rails' face is at z = 0.55 ----
export const GONDOLA = { bar: [0, 0.99, -0.36], beacon: [-0.85, 1.52, -0.2], tool: [1.60, 0.30, 0.60] };
export function gondola() { const P = [], C = COL;
  for (const x of [-0.45, 0.45]) { P.push(box(0.16, 1.9, 0.14, C.iron, [x, 0, 0.42])); for (const y of [-0.8, -0.3, 0.3, 0.8]) P.push(cyl(0.065, 0.065, 0.12, 10, C.rubber, [x, y, 0.52], [0, 0, H]), box(0.2, 0.1, 0.1, C.steel, [x, y, 0.44])); }
  P.push(box(1.1, 1.5, 0.05, C.steel, [0, 0, 0.33]));
  P.push(box(2.2, 0.05, 0.72, C.galv, [0, -0.85, -0.05]), box(2.2, 0.14, 0.03, C.hazard, [0, -0.76, -0.40]));
  for (const x of [-1.08, 1.08]) { P.push(box(0.03, 0.14, 0.72, C.hazard, [x, -0.76, -0.05])); for (const z of [-0.39, 0.29]) P.push(rod([x, -0.83, z], [x, 0.28, z], 0.018, C.steel, 6)); P.push(rod([x, 0.28, -0.39], [x, 0.28, 0.29], 0.016, C.steel, 6)); }
  P.push(rod([-1.08, 0.28, -0.39], [1.08, 0.28, -0.39], 0.016, C.steel, 6), rod([-1.08, -0.28, -0.39], [1.08, -0.28, -0.39], 0.012, C.steel, 5));
  P.push(box(2.3, 0.05, 0.86, C.enamel, [0, 1.06, -0.03])); for (const x of [-1.08, 1.08]) for (const z of [-0.39, 0.29]) P.push(rod([x, 0.28, z], [x, 1.04, z], 0.014, C.steel, 5));
  P.push(part(new RoundedBoxGeometry(0.62, 1.25, 0.42, 2, 0.03), C.graphite, [-0.72, -0.2, 0.05]), box(0.5, 1.0, 0.012, C.enamel, [-0.72, -0.2, -0.165]), cyl(0.2, 0.2, 0.16, 14, C.rubber, [0.2, -0.6, 0.1], [H, 0, 0]), cyl(0.13, 0.13, 0.6, 12, C.alu, [0.75, -0.5, 0.12]));
  P.push(part(new RoundedBoxGeometry(0.26, 0.26, 0.26, 2, 0.03), C.iron, [0.98, 0.1, 0.2]), rod([0.98, 0.1, 0.2], [1.25, 0.62, 0.30], 0.05, C.steel, 8), part(new THREE.SphereGeometry(0.07, 10, 8), C.iron, [1.25, 0.62, 0.30]), rod([1.25, 0.62, 0.30], [1.56, 0.32, 0.50], 0.04, C.steel, 8),
    cyl(0.085, 0.085, 0.02, 16, C.bare, [1.60, 0.30, 0.59], [H, 0, 0]), box(0.1, 0.1, 0.14, C.graphite, [1.57, 0.32, 0.50]));
  P.push(...run([[0.75, -0.2, 0.12], [1.0, 0.45, 0.22], [1.24, 0.74, 0.30], [1.5, 0.44, 0.46]], 0.012, C.rubber));
  P.push(rod([-0.85, 1.06, -0.2], [-0.85, 1.48, -0.2], 0.012, C.bare, 5), cyl(0.04, 0.045, 0.06, 10, C.graphite, [-0.85, 1.5, -0.2]));
  P.push(...run([[-0.3, -0.87, 0.2], [-0.34, -2.2, 0.24], [-0.26, -3.6, 0.22], [-0.3, -5.0, 0.26]], 0.02, C.rubber));
  return merge(P); }
