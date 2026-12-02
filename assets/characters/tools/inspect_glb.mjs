// inspect_glb.mjs: read a .glb as DATA (no three.js, nothing executed from the file) and print its structure.
// Usage: node assets/characters/tools/inspect_glb.mjs <file.glb> [--json out.json] [--bones]
import fs from 'node:fs';
const file = process.argv[2]; const jsonOut = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null;
const buf = fs.readFileSync(file);
if (buf.readUInt32LE(0) !== 0x46546c67) throw new Error('not a GLB');
const total = buf.readUInt32LE(8); let off = 12, json = null, bin = null;
while (off < total) { const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4); const chunk = buf.subarray(off + 8, off + 8 + len);
  if (type === 0x4e4f534a) json = JSON.parse(chunk.toString('utf8')); else if (type === 0x004e4942) bin = chunk; off += 8 + len; }
const g = json;
const COMP = { 5120: [Int8Array, 1], 5121: [Uint8Array, 1], 5122: [Int16Array, 2], 5123: [Uint16Array, 2], 5125: [Uint32Array, 4], 5126: [Float32Array, 4] };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };
function accessor(i) { const a = g.accessors[i]; const bv = g.bufferViews[a.bufferView]; const [T, sz] = COMP[a.componentType]; const n = NC[a.type];
  const start = (bv.byteOffset || 0) + (a.byteOffset || 0); const stride = bv.byteStride || sz * n; const out = new T(a.count * n);
  const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
  for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) { const o = start + k * stride + c * sz;
    out[k * n + c] = T === Float32Array ? dv.getFloat32(o, true) : T === Uint16Array ? dv.getUint16(o, true) : T === Uint32Array ? dv.getUint32(o, true) : T === Int16Array ? dv.getInt16(o, true) : T === Uint8Array ? dv.getUint8(o) : dv.getInt8(o); }
  return out; }
const rep = { file, bytes: buf.length, generator: g.asset?.generator, version: g.asset?.version, extensionsUsed: g.extensionsUsed || [], extensionsRequired: g.extensionsRequired || [],
  scenes: (g.scenes || []).length, nodes: (g.nodes || []).length, meshes: [], materials: [], textures: (g.textures || []).length, images: (g.images || []).map(im => ({ name: im.name, mime: im.mimeType, bytes: im.bufferView != null ? g.bufferViews[im.bufferView].byteLength : null, uri: im.uri ? im.uri.slice(0, 40) : undefined })),
  skins: [], animations: [] };
let triTotal = 0, vertTotal = 0;
for (const [mi, m] of (g.meshes || []).entries()) { const prims = [];
  for (const p of m.primitives) { const pos = g.accessors[p.attributes.POSITION]; const idx = p.indices != null ? g.accessors[p.indices] : null; const mode = p.mode ?? 4;
    const tris = mode === 4 ? (idx ? idx.count : pos.count) / 3 : 0; triTotal += tris; vertTotal += pos.count;
    prims.push({ material: p.material != null ? g.materials[p.material].name : null, mode, verts: pos.count, tris, attrs: Object.keys(p.attributes), posMin: pos.min, posMax: pos.max, draco: !!p.extensions?.KHR_draco_mesh_compression, targets: (p.targets || []).length }); }
  const users = (g.nodes || []).map((n, ni) => n.mesh === mi ? { node: n.name, skin: n.skin } : null).filter(Boolean);
  rep.meshes.push({ name: m.name, primitives: prims, usedBy: users, morphTargetNames: m.extras?.targetNames }); }
rep.triangles = triTotal; rep.vertices = vertTotal;
for (const m of (g.materials || [])) { const pbr = m.pbrMetallicRoughness || {};
  rep.materials.push({ name: m.name, baseColorFactor: pbr.baseColorFactor, metallic: pbr.metallicFactor, roughness: pbr.roughnessFactor, baseColorTexture: pbr.baseColorTexture?.index, mrTexture: pbr.metallicRoughnessTexture?.index, normalTexture: m.normalTexture?.index, emissive: m.emissiveFactor, emissiveTexture: m.emissiveTexture?.index, alphaMode: m.alphaMode, doubleSided: m.doubleSided, extensions: m.extensions ? Object.keys(m.extensions) : undefined }); }
for (const s of (g.skins || [])) rep.skins.push({ name: s.name, joints: s.joints.length, skeletonRoot: s.skeleton != null ? g.nodes[s.skeleton].name : null, jointNames: s.joints.map(j => g.nodes[j].name) });
for (const a of (g.animations || [])) { let dur = 0; const paths = {}; const targets = new Set();
  for (const ch of a.channels) { const s = a.samplers[ch.sampler]; const inp = g.accessors[s.input]; dur = Math.max(dur, inp.max ? inp.max[0] : 0); paths[ch.target.path] = (paths[ch.target.path] || 0) + 1; targets.add(g.nodes[ch.target.node]?.name); }
  const keyCounts = a.samplers.map(s => g.accessors[s.input].count);
  rep.animations.push({ name: a.name, duration: +dur.toFixed(4), channels: a.channels.length, paths, keyframesMax: Math.max(...keyCounts), targetNodes: targets.size }); }
// node tree (names, parents, TRS)
const parent = new Array((g.nodes || []).length).fill(-1); (g.nodes || []).forEach((n, i) => (n.children || []).forEach(c => parent[c] = i));
rep.sceneRoots = (g.scenes?.[g.scene || 0]?.nodes || []).map(i => g.nodes[i].name);
rep.nodeTree = (g.nodes || []).map((n, i) => ({ i, name: n.name, parent: parent[i] >= 0 ? g.nodes[parent[i]].name : null, t: n.translation, r: n.rotation, s: n.scale, matrix: n.matrix, mesh: n.mesh != null ? g.meshes[n.mesh].name : undefined, skin: n.skin }));
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(rep, null, 1));
const brief = { ...rep }; delete brief.nodeTree; if (!process.argv.includes('--bones')) brief.skins = rep.skins.map(s => ({ ...s, jointNames: undefined }));
console.log(JSON.stringify(brief, null, 1));
