// stray_part.mjs: locate the extra right-hand geometry in Xbot's Beta_Surface (vertices blended between Middle and Ring/Index finger bones).
import fs from 'node:fs';
const buf = fs.readFileSync(process.argv[2]); let off = 12, g = null, bin = null;
while (off < buf.readUInt32LE(8)) { const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4); const chunk = buf.subarray(off + 8, off + 8 + len); if (type === 0x4e4f534a) g = JSON.parse(chunk.toString('utf8')); else if (type === 0x004e4942) bin = chunk; off += 8 + len; }
const COMP = { 5121: [Uint8Array, 1, 'getUint8'], 5123: [Uint16Array, 2, 'getUint16'], 5125: [Uint32Array, 4, 'getUint32'], 5126: [Float32Array, 4, 'getFloat32'] }; const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function acc(i) { const a = g.accessors[i], bv = g.bufferViews[a.bufferView], [T, sz, fn] = COMP[a.componentType], n = NC[a.type]; const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || sz * n; const out = new T(a.count * n), dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[fn](start + k * stride + c * sz, true); return { data: out, count: a.count, type: a.componentType }; }
const jname = g.skins[0].joints.map(j => g.nodes[j].name.replace('mixamorig:', ''));
const node = g.nodes.find(n => n.name === 'Beta_Surface'); const p = g.meshes[node.mesh].primitives[0]; const ji = acc(p.attributes.JOINTS_0), jw = acc(p.attributes.WEIGHTS_0), pos = acc(p.attributes.POSITION), idx = acc(p.indices);
const ws = jw.type === 5126 ? 1 : jw.type === 5121 ? 1 / 255 : 1 / 65535;
// connected components of the index buffer restricted to the right-hand middle finger region
const par = new Int32Array(pos.count).map((_, i) => i); const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
// weld by position first (split vertices share positions)
const key = i => `${pos.data[i * 3].toFixed(5)},${pos.data[i * 3 + 1].toFixed(5)},${pos.data[i * 3 + 2].toFixed(5)}`; const seen = new Map(); for (let i = 0; i < pos.count; i++) { const k = key(i); if (seen.has(k)) par[find(i)] = find(seen.get(k)); else seen.set(k, i); }
for (let t = 0; t < idx.count; t += 3) { const a = find(idx.data[t]), b = find(idx.data[t + 1]), c = find(idx.data[t + 2]); par[b] = a; par[find(c)] = a; }
const comps = new Map(); for (let i = 0; i < pos.count; i++) { const r = find(i); if (!comps.has(r)) comps.set(r, []); comps.get(r).push(i); }
const tcount = new Map(); for (let t = 0; t < idx.count; t += 3) { const r = find(idx.data[t]); tcount.set(r, (tcount.get(r) || 0) + 1); }
console.log('Beta_Surface connected components:', comps.size);
const rows = []; for (const [r, vs] of comps) { const mn = [9, 9, 9], mx = [-9, -9, -9]; const bones = {}; let blended = 0;
  for (const i of vs) { for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], pos.data[i * 3 + c]); mx[c] = Math.max(mx[c], pos.data[i * 3 + c]); } let n = 0; for (let k = 0; k < 4; k++) { const w = jw.data[i * 4 + k] * ws; if (w > 0.001) { n++; const b = jname[ji.data[i * 4 + k]]; bones[b] = (bones[b] || 0) + w; } } if (n > 1) blended++; }
  rows.push({ verts: vs.length, tris: tcount.get(r) || 0, blended, min: mn.map(x => +x.toFixed(3)), max: mx.map(x => +x.toFixed(3)), bones: Object.entries(bones).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k}:${v.toFixed(0)}`).join(' ') }); }
rows.sort((a, b) => a.min[0] - b.min[0]); for (const r of rows) if (process.argv[3] === 'all' || /RightHand/.test(r.bones) && r.min[0] < -0.8) console.log(JSON.stringify(r));
