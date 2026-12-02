// bodymesh.js: where two bodies meet. Measurements on the androids' own skinned meshes, in world space, for scenes that must put a hand ON a shoulder
//   (not in it, and not a centimetre above it): the surface of one part of a posed android as points or triangles, a ray against it, and the signed gap
//   between a part of one body and a part of another. Nothing here is drawn and nothing is kept from call to call except what never changes (which bone
//   carries each vertex). Used at bind time by src/film/blockscene.js (it finds, once, the place on a shell that a hand will be put on, and stores it in that
//   shell's own bone frame, so the contact rides with the body afterwards), and by the lab page to report contacts in millimetres.
//
//   import { partPoints, partTris, nearTris, gap, rayHit, toBone, fromBone } from '/src/film/bodymesh.js';
//   const arm = partTris(rigB, /^LeftArm$/);                       // Float32Array, 9 numbers a triangle (world metres), the shell that rides on that bone, as posed now
//   const hit = rayHit(arm, origin, dir);                          // -> { t, point: [x,y,z], normal: [x,y,z] } | null     (origin, dir: arrays; dir need not be unit)
//   const g = gap(partPoints(rigA, /^RightHand/), arm);            // -> { mm (negative = that deep inside), d (m), p (the point of A), q (the nearest point of B), n, count }
//   const local = toBone(rigB, 'LeftArm', hit.point);              // a world point in a bone's own frame (it then rides with that shell: fromBone gives it back, posed)
// A "part" is every vertex that rides chiefly on bones whose names (without the mixamorig prefix) match the regular expression, and every triangle whose three
// corners do. The android's shells are rigid (one bone each) except the chest, so a part is a shell or a group of shells.
// The rig must be posed and its root placed before a call; bone matrices are refreshed here (rig.root.updateMatrixWorld(true)).
import * as THREE from 'three';

const cache = new WeakMap(), _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _b = new THREE.Vector3(), _a = new THREE.Vector3();
const nameOf = bone => bone.name.replace(/^mixamorig:?/, '');
/** Which bone carries each vertex of a skinned mesh's geometry most (an index into its skeleton's bones); made once per geometry. */
function dominant(mesh) { const g = mesh.geometry; let c = cache.get(g); if (c) return c;
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, n = g.attributes.position.count, dom = new Uint16Array(n);
  for (let i = 0; i < n; i++) { let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > bw) { bw = w; best = si.getComponent(i, k); } } dom[i] = best; }
  c = { dom, parts: new Map() }; cache.set(g, c); return c; }
/** The vertices and triangles of one mesh that belong to a part (cached per geometry and expression). */
function partOf(mesh, re) { const c = dominant(mesh), key = re.source + '/' + re.flags; let p = c.parts.get(key); if (p) return p;
  const bones = mesh.skeleton.bones, ok = bones.map(b => re.test(nameOf(b))), g = mesh.geometry, n = g.attributes.position.count, verts = [], slot = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (ok[c.dom[i]]) { slot[i] = verts.length; verts.push(i); }
  const tris = [], ix = g.index; const N = ix ? ix.count : n;
  for (let t = 0; t < N; t += 3) { const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, d = ix ? ix.getX(t + 2) : t + 2; if (slot[a] >= 0 && slot[b] >= 0 && slot[d] >= 0) tris.push(slot[a], slot[b], slot[d]); }
  p = { verts: Uint32Array.from(verts), tris: Uint32Array.from(tris) }; c.parts.set(key, p); return p; }
/** World positions of the given vertices of a skinned mesh as it is posed now. */
function skin(mesh, verts, out) { const g = mesh.geometry, P = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, sk = mesh.skeleton, mats = new Map();
  const mat = j => { let m = mats.get(j); if (!m) { m = new THREE.Matrix4().multiplyMatrices(sk.bones[j].matrixWorld, sk.boneInverses[j]).multiply(mesh.bindMatrix); mats.set(j, m); } return m; };
  for (let k = 0; k < verts.length; k++) { const i = verts[k]; _b.fromBufferAttribute(P, i); _a.set(0, 0, 0); let ws = 0;
    for (let c = 0; c < 4; c++) { const w = sw.getComponent(i, c); if (w === 0) continue; _a.addScaledVector(_v.copy(_b).applyMatrix4(mat(si.getComponent(i, c))), w); ws += w; }
    if (ws > 0 && Math.abs(ws - 1) > 1e-4) _a.multiplyScalar(1 / ws); out[k * 3] = _a.x; out[k * 3 + 1] = _a.y; out[k * 3 + 2] = _a.z; }
  return out; }
const meshesOf = rig => { const out = []; rig.root.traverse(o => { if (o.isSkinnedMesh && o.visible !== false && o.geometry.attributes.skinIndex) out.push(o); }); return out; };

/** World positions (Float32Array, 3 a point) of the vertices of a part. step > 1 takes every step-th vertex. */
export function partPoints(rig, re, step = 1) { rig.root.updateMatrixWorld(true); const chunks = []; let n = 0;
  for (const mesh of meshesOf(rig)) { const p = partOf(mesh, re); if (!p.verts.length) continue; const v = step > 1 ? p.verts.filter((_, i) => i % step === 0) : p.verts, a = skin(mesh, v, new Float32Array(v.length * 3)); chunks.push(a); n += a.length; }
  const out = new Float32Array(n); let o = 0; for (const a of chunks) { out.set(a, o); o += a.length; } return out; }
/** World triangles (Float32Array, 9 a triangle, counter-clockwise seen from outside) of a part. */
export function partTris(rig, re) { rig.root.updateMatrixWorld(true); const chunks = []; let n = 0;
  for (const mesh of meshesOf(rig)) { const p = partOf(mesh, re); if (!p.tris.length) continue; const pos = skin(mesh, p.verts, new Float32Array(p.verts.length * 3)), a = new Float32Array(p.tris.length * 3);
    for (let t = 0; t < p.tris.length; t++) { const s = p.tris[t] * 3; a[t * 3] = pos[s]; a[t * 3 + 1] = pos[s + 1]; a[t * 3 + 2] = pos[s + 2]; } chunks.push(a); n += a.length; }
  const out = new Float32Array(n); let o = 0; for (const a of chunks) { out.set(a, o); o += a.length; } return out; }

/** The triangles of a soup that come within `margin` of the box round a cloud of points (a smaller soup to measure against, when the same part is measured many times). */
export function nearTris(tris, points, margin = 0.04) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < points.length; i += 3) for (let k = 0; k < 3; k++) { const x = points[i + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
  const keep = []; for (let t = 0; t < tris.length; t += 9) { let ok = true; for (let k = 0; k < 3 && ok; k++) { const a = tris[t + k], b = tris[t + 3 + k], c = tris[t + 6 + k]; if (Math.max(a, b, c) < lo[k] - margin || Math.min(a, b, c) > hi[k] + margin) ok = false; } if (ok) keep.push(t); }
  const out = new Float32Array(keep.length * 9); keep.forEach((t, i) => out.set(tris.subarray(t, t + 9), i * 9)); return out; }

/** The nearest point of triangle (a, b, c) to p (Ericson, Real-Time Collision Detection 5.1.5). Writes q, returns the squared distance. */
function closest(px, py, pz, T, o, q) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2], bx = T[o + 3], by = T[o + 4], bz = T[o + 5], cx = T[o + 6], cy = T[o + 7], cz = T[o + 8];
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; let u, v, w;
  if (d1 <= 0 && d2 <= 0) { u = 1; v = 0; w = 0; }
  else { const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { u = 0; v = 1; w = 0; }
    else { const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); u = 1 - v; w = 0; }
      else { const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { u = 0; v = 0; w = 1; }
        else { const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { w = d2 / (d2 - d6); u = 1 - w; v = 0; }
          else { const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); v = 1 - w; u = 0; }
            else { const den = 1 / (va + vb + vc); v = vb * den; w = vc * den; u = 1 - v - w; } } } } } }
  q[0] = ax * u + bx * v + cx * w; q[1] = ay * u + by * v + cy * w; q[2] = az * u + bz * v + cz * w;
  const dx = px - q[0], dy = py - q[1], dz = pz - q[2]; return dx * dx + dy * dy + dz * dz; }

/** The signed gap between a cloud of points (the surface of one part) and a triangle soup (another part): the least distance, negative when the nearest point of the cloud
 *  is on the inner side of the surface it is nearest to (then |mm| is how deep it is in). margin: triangles and points further apart than this are not looked at (m).
 *  Returns { d (m), mm, p, q, n (the surface's outward normal at q), count (points within 5 mm of the surface or inside it), none (true when the two are further apart than margin) }. */
export function gap(points, tris, margin = 0.08) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < points.length; i += 3) for (let k = 0; k < 3; k++) { const x = points[i + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
  const near = []; for (let t = 0; t < tris.length; t += 9) { let ok = true; for (let k = 0; k < 3 && ok; k++) { const a = tris[t + k], b = tris[t + 3 + k], c = tris[t + 6 + k]; if (Math.max(a, b, c) < lo[k] - margin || Math.min(a, b, c) > hi[k] + margin) ok = false; } if (ok) near.push(t); }
  if (!near.length) return { d: Infinity, mm: Infinity, none: true, count: 0 };
  const tl = [1e9, 1e9, 1e9], th = [-1e9, -1e9, -1e9]; for (const t of near) for (let j = 0; j < 9; j++) { const k = j % 3, x = tris[t + j]; if (x < tl[k]) tl[k] = x; if (x > th[k]) th[k] = x; }
  const q = [0, 0, 0], best = { d: Infinity, p: null, q: null, n: null }; let count = 0;
  for (let i = 0; i < points.length; i += 3) { const px = points[i], py = points[i + 1], pz = points[i + 2];
    if (px < tl[0] - margin || px > th[0] + margin || py < tl[1] - margin || py > th[1] + margin || pz < tl[2] - margin || pz > th[2] + margin) continue;
    let d2 = Infinity, bt = -1, bq = null; for (const t of near) { const e = closest(px, py, pz, tris, t, q); if (e < d2) { d2 = e; bt = t; bq = [q[0], q[1], q[2]]; } }
    if (bt < 0) continue;
    const ax = tris[bt], ay = tris[bt + 1], az = tris[bt + 2], ux = tris[bt + 3] - ax, uy = tris[bt + 4] - ay, uz = tris[bt + 5] - az, vx = tris[bt + 6] - ax, vy = tris[bt + 7] - ay, vz = tris[bt + 8] - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const side = (px - bq[0]) * nx + (py - bq[1]) * ny + (pz - bq[2]) * nz, d = Math.sqrt(d2) * (side < 0 ? -1 : 1);
    if (d < 0.005) count++; if (d < best.d) { best.d = d; best.p = [px, py, pz]; best.q = bq; best.n = [nx, ny, nz]; } }
  if (!best.p) return { d: Infinity, mm: Infinity, none: true, count: 0 };
  return { d: best.d, mm: +(best.d * 1000).toFixed(2), p: best.p, q: best.q, n: best.n, count }; }

/** A ray against a triangle soup: the first hit seen from outside (front faces), else the first hit of any face. origin, dir: [x, y, z]. -> { t (m along the unit ray), point, normal } | null */
export function rayHit(tris, origin, dir) { const dl = Math.hypot(dir[0], dir[1], dir[2]) || 1, dx = dir[0] / dl, dy = dir[1] / dl, dz = dir[2] / dl; let best = null, any = null;
  for (let t = 0; t < tris.length; t += 9) { const ax = tris[t], ay = tris[t + 1], az = tris[t + 2], e1x = tris[t + 3] - ax, e1y = tris[t + 4] - ay, e1z = tris[t + 5] - az, e2x = tris[t + 6] - ax, e2y = tris[t + 7] - ay, e2z = tris[t + 8] - az;
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) continue;
    const inv = 1 / det, tx = origin[0] - ax, ty = origin[1] - ay, tz = origin[2] - az, u = (tx * px + ty * py + tz * pz) * inv; if (u < 0 || u > 1) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) continue;
    const s = (e2x * qx + e2y * qy + e2z * qz) * inv; if (s <= 1e-6) continue;
    let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x; const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const front = nx * dx + ny * dy + nz * dz < 0, h = { t: s, point: [origin[0] + dx * s, origin[1] + dy * s, origin[2] + dz * s], normal: [nx, ny, nz] };
    if (front && (!best || s < best.t)) best = h; if (!any || s < any.t) any = h; }
  return best || any; }

const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _mi = new THREE.Matrix4();
/** A world point (or, with dir = true, a world direction) in the frame of one of the rig's bones as it is posed now: it then rides with that bone's shell.
 *  Points are in metres of the android at scale 1 (the units of rig.handPoint), whatever the scale of its root. */
export function toBone(rig, bone, v, dir = false) { rig.root.updateMatrixWorld(true); _mi.copy(rig.bones[bone].matrixWorld).invert(); _v.set(v[0], v[1], v[2]);
  if (dir) { _v.transformDirection(_mi); return [_v.x, _v.y, _v.z]; } _v.applyMatrix4(_mi).multiplyScalar(rig.unit); return [_v.x, _v.y, _v.z]; }
/** ... and back: where that point (or direction) of the shell is now, in world space. The bone's world matrix is worked out here from the rig's own forward kinematics
 *  (rig.worldPos / rig.worldQuat), so the answer is right whether or not three.js has refreshed the bones' matrices since the pose was set. */
export function fromBone(rig, bone, v, dir = false) { const q = rig.worldQuat(bone, _q); _v.set(v[0], v[1], v[2]);
  if (dir) { _v.applyQuaternion(q); return [_v.x, _v.y, _v.z]; }
  _v.multiplyScalar(rig.root.scale.x).applyQuaternion(q).add(rig.worldPos(bone, _p)); return [_v.x, _v.y, _v.z]; }
