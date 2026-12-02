// blend_pairs.mjs: which bone pairs share blended (non-rigid) vertices, and how many triangles each bone region has.
// Usage: node assets/characters/tools/blend_pairs.mjs assets/characters/Xbot.glb
import fs from 'node:fs';
const buf = fs.readFileSync(process.argv[2]); let off = 12, g = null, bin = null;
while (off < buf.readUInt32LE(8)) { const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4); const chunk = buf.subarray(off + 8, off + 8 + len); if (type === 0x4e4f534a) g = JSON.parse(chunk.toString('utf8')); else if (type === 0x004e4942) bin = chunk; off += 8 + len; }
const COMP = { 5121: [Uint8Array, 1, 'getUint8'], 5123: [Uint16Array, 2, 'getUint16'], 5125: [Uint32Array, 4, 'getUint32'], 5126: [Float32Array, 4, 'getFloat32'] }; const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function acc(i) { const a = g.accessors[i], bv = g.bufferViews[a.bufferView], [T, sz, fn] = COMP[a.componentType], n = NC[a.type]; const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || sz * n; const out = new T(a.count * n), dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[fn](start + k * stride + c * sz, true); return { data: out, count: a.count, type: a.componentType }; }
const jname = g.skins[0].joints.map(j => g.nodes[j].name.replace('mixamorig:', ''));
for (const n of g.nodes) { if (n.mesh == null) continue; const p = g.meshes[n.mesh].primitives[0]; const ji = acc(p.attributes.JOINTS_0), jw = acc(p.attributes.WEIGHTS_0), idx = acc(p.indices), pos = acc(p.attributes.POSITION), uv = p.attributes.TEXCOORD_0 != null ? acc(p.attributes.TEXCOORD_0) : null;
  const ws = jw.type === 5126 ? 1 : jw.type === 5121 ? 1 / 255 : 1 / 65535; const pairs = {}, dom = new Array(ji.count), yr = {};
  for (let i = 0; i < ji.count; i++) { const l = []; for (let k = 0; k < 4; k++) { const w = jw.data[i * 4 + k] * ws; if (w > 0.001) l.push([jname[ji.data[i * 4 + k]], w]); } l.sort((a, b) => b[1] - a[1]); dom[i] = l[0][0];
    if (l.length > 1) { const key = l.map(x => x[0]).sort().join('+'); pairs[key] = (pairs[key] || 0) + 1; const y = pos.data[i * 3 + 1]; yr[key] = yr[key] ? [Math.min(yr[key][0], y), Math.max(yr[key][1], y)] : [y, y]; } }
  const tris = {}; for (let t = 0; t < idx.count; t += 3) { const b = dom[idx.data[t]]; tris[b] = (tris[b] || 0) + 1; }
  let uvmin = [9, 9], uvmax = [-9, -9]; if (uv) for (let i = 0; i < uv.count; i++) for (let c = 0; c < 2; c++) { uvmin[c] = Math.min(uvmin[c], uv.data[i * 2 + c]); uvmax[c] = Math.max(uvmax[c], uv.data[i * 2 + c]); }
  console.log('==', n.name, g.materials[p.material].name, '| uv range', uvmin.map(x => +x.toFixed(3)), uvmax.map(x => +x.toFixed(3)));
  console.log('  blended vertex groups (count, y range):', Object.entries(pairs).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v} [${yr[k].map(x => x.toFixed(3))}]`).join('  '));
  console.log('  triangles by dominant bone:', Object.entries(tris).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(' ')); }
