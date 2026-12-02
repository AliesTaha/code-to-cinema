// face_map.mjs: ray-cast the bind-pose head of Xbot from the front and tabulate the face surface: z(x, y), surface normal,
// plus the crease lines (hard edges) of the face plate. Bind-pose coordinates = the `position` attribute of Beta_Surface (metres).
// Usage: node assets/characters/tools/face_map.mjs assets/characters/Xbot.glb assets/characters/data/xbot_face.json
import fs from 'node:fs';
const buf = fs.readFileSync(process.argv[2]); let off = 12, g = null, bin = null;
while (off < buf.readUInt32LE(8)) { const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4); const chunk = buf.subarray(off + 8, off + 8 + len); if (type === 0x4e4f534a) g = JSON.parse(chunk.toString('utf8')); else if (type === 0x004e4942) bin = chunk; off += 8 + len; }
const COMP = { 5121: [Uint8Array, 1, 'getUint8'], 5123: [Uint16Array, 2, 'getUint16'], 5125: [Uint32Array, 4, 'getUint32'], 5126: [Float32Array, 4, 'getFloat32'] }; const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function acc(i) { const a = g.accessors[i], bv = g.bufferViews[a.bufferView], [T, sz, fn] = COMP[a.componentType], n = NC[a.type]; const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || sz * n; const out = new T(a.count * n), dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[fn](start + k * stride + c * sz, true); return { data: out, count: a.count, type: a.componentType }; }
const jname = g.skins[0].joints.map(j => g.nodes[j].name.replace('mixamorig:', '')); const HEAD = jname.indexOf('Head');
const node = g.nodes.find(n => n.name === 'Beta_Surface'); const p = g.meshes[node.mesh].primitives[0]; const pos = acc(p.attributes.POSITION).data, nor = acc(p.attributes.NORMAL).data, uv = acc(p.attributes.TEXCOORD_0).data, ji = acc(p.attributes.JOINTS_0).data, idx = acc(p.indices).data;
const tris = []; for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2]; if (ji[a * 4] === HEAD && ji[b * 4] === HEAD && ji[c * 4] === HEAD) tris.push([a, b, c]); }
const P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], Nv = i => [nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
// ray from (x, y, +1) along -Z
function cast(x, y) { let best = null; for (const [a, b, c] of tris) { const A = P(a), B = P(b), C = P(c); const d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(d) < 1e-12) continue;
    const u = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / d, v = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    const z = A[2] + u * (B[2] - A[2]) + v * (C[2] - A[2]); if (!best || z > best.z) { const w = 1 - u - v; const n = norm([0, 1, 2].map(k => w * Nv(a)[k] + u * Nv(b)[k] + v * Nv(c)[k])); const gn = norm(cross(sub(B, A), sub(C, A))); best = { z, n, gn: gn[2] < 0 ? gn.map(q => -q) : gn, uv: [w * uv[a * 2] + u * uv[b * 2] + v * uv[c * 2], w * uv[a * 2 + 1] + u * uv[b * 2 + 1] + v * uv[c * 2 + 1]] }; } }
  return best; }
const r4 = x => +x.toFixed(4); const out = { note: 'bind-pose metres; ray cast from the front (-Z). pitchDown = how far the surface normal points below the horizontal (deg), yawOut = how far it turns to the side (deg)', grid: [], triangles: tris.length };
const xs = [0, 0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08], ys = []; for (let y = 1.545; y <= 1.8001; y += 0.01) ys.push(+y.toFixed(3));
console.log('z of the front surface (mm) [rows y, cols x = ' + xs.join(' ') + ']   | normal pitch-down at x=0, 0.03 | yaw-out at x=0.03, 0.06');
for (const y of ys.slice().reverse()) { const row = xs.map(x => cast(x, y)); out.grid.push({ y, cells: row.map((h, i) => h ? { x: xs[i], z: r4(h.z), n: h.n.map(r4), uv: h.uv.map(r4) } : null) });
  const pd = h => h ? (Math.asin(-h.n[1]) * 180 / Math.PI).toFixed(0).padStart(4) : '   .', yo = h => h ? (Math.atan2(h.n[0], h.n[2]) * 180 / Math.PI).toFixed(0).padStart(4) : '   .';
  console.log(y.toFixed(3), row.map(h => h ? (h.z * 1000).toFixed(0).padStart(4) : '   .').join(' '), '  |', pd(row[0]), pd(row[3]), ' |', yo(row[3]), yo(row[6])); }
// hard edges: vertices sharing a position with clearly different normals
const key = i => `${pos[i * 3].toFixed(5)},${pos[i * 3 + 1].toFixed(5)},${pos[i * 3 + 2].toFixed(5)}`; const groups = new Map(); const used = new Set(tris.flat());
for (const i of used) { const k = key(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
const crease = []; for (const [k, l] of groups) { let mx = 0; for (let a = 0; a < l.length; a++) for (let b = a + 1; b < l.length; b++) mx = Math.max(mx, Math.acos(Math.min(1, dot(Nv(l[a]), Nv(l[b])))) * 180 / Math.PI); if (mx > 12) crease.push({ p: P(l[0]).map(r4), angle: +mx.toFixed(0) }); }
crease.sort((a, b) => b.p[1] - a.p[1]); out.creaseVertices = crease; console.log('hard-edge (crease) vertices:', crease.length, 'of', groups.size, 'head positions');
const right = crease.filter(c => c.p[0] >= -1e-4); console.log(right.map(c => `(${c.p.map(v => v.toFixed(3)).join(',')}|${c.angle})`).join(' '));
// overall normal of the face plate: area-weighted normal of front-facing triangles inside the eye band
let an = [0, 0, 0], area = 0; for (const [a, b, c] of tris) { const A = P(a), B = P(b), C = P(c); const cen = [0, 1, 2].map(k => (A[k] + B[k] + C[k]) / 3); const n = cross(sub(B, A), sub(C, A)); const ar = Math.hypot(...n) / 2; const un = norm(n); if (un[2] > 0.75 && Math.abs(cen[0]) < 0.055 && cen[1] > 1.60 && cen[1] < 1.74) { an = an.map((v, k) => v + n[k] / 2); area += ar; } }
out.facePlateNormal = norm(an).map(r4); out.facePlateArea_cm2 = +(area * 1e4).toFixed(1); console.log('mean normal of the front of the face (|x|<5.5cm, y 1.60..1.74):', out.facePlateNormal, 'pitch down', (Math.asin(-norm(an)[1]) * 180 / Math.PI).toFixed(1), 'deg');
// uv range of the head
let u0 = 9, u1 = -9, v0 = 9, v1 = -9; for (const i of used) { u0 = Math.min(u0, uv[i * 2]); u1 = Math.max(u1, uv[i * 2]); v0 = Math.min(v0, uv[i * 2 + 1]); v1 = Math.max(v1, uv[i * 2 + 1]); } out.headUV = { u: [r4(u0), r4(u1)], v: [r4(v0), r4(v1)] }; console.log('head uv range', JSON.stringify(out.headUV));
fs.writeFileSync(process.argv[3], JSON.stringify(out));
