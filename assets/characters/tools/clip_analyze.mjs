// clip_analyze.mjs: what the animation clips of a Mixamo GLB actually animate (root motion, which bones move, stride).
// Usage: node assets/characters/tools/clip_analyze.mjs assets/characters/Xbot.glb
import fs from 'node:fs';
const buf = fs.readFileSync(process.argv[2]); let off = 12, g = null, bin = null;
while (off < buf.readUInt32LE(8)) { const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4); const chunk = buf.subarray(off + 8, off + 8 + len); if (type === 0x4e4f534a) g = JSON.parse(chunk.toString('utf8')); else if (type === 0x004e4942) bin = chunk; off += 8 + len; }
const COMP = { 5121: [Uint8Array, 1, 'getUint8'], 5123: [Uint16Array, 2, 'getUint16'], 5125: [Uint32Array, 4, 'getUint32'], 5126: [Float32Array, 4, 'getFloat32'] }; const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function acc(i) { const a = g.accessors[i], bv = g.bufferViews[a.bufferView], [T, sz, fn] = COMP[a.componentType], n = NC[a.type]; const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || sz * n; const out = new T(a.count * n), dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[fn](start + k * stride + c * sz, true); return { data: out, count: a.count, n }; }
const r3 = x => +x.toFixed(3);
for (const a of g.animations) { let movingT = [], movingS = [], interp = new Set(); let hips = null; const rotRange = {};
  for (const ch of a.channels) { const s = a.samplers[ch.sampler]; interp.add(s.interpolation || 'LINEAR'); const name = g.nodes[ch.target.node].name.replace('mixamorig:', ''); const out = acc(s.output), inp = acc(s.input); const n = out.n; let mn = new Array(n).fill(1e9), mx = new Array(n).fill(-1e9);
    for (let k = 0; k < out.count; k++) for (let c = 0; c < n; c++) { mn[c] = Math.min(mn[c], out.data[k * n + c]); mx[c] = Math.max(mx[c], out.data[k * n + c]); }
    const span = Math.max(...mx.map((x, c) => x - mn[c]));
    if (ch.target.path === 'translation') { if (span > 1e-3) movingT.push(`${name}(${span.toFixed(2)}cm)`); if (name === 'Hips') hips = { min: mn.map(r3), max: mx.map(r3), first: Array.from(out.data.slice(0, 3)).map(r3), last: Array.from(out.data.slice(-3)).map(r3), keys: out.count, t0: r3(inp.data[0]), t1: r3(inp.data[inp.count - 1]) };
      // does a non-hips translation track differ from the rest offset?
      const rest = g.nodes[ch.target.node].translation || [0, 0, 0]; const dev = Math.max(...[0, 1, 2].map(c => Math.max(Math.abs(mn[c] - rest[c]), Math.abs(mx[c] - rest[c])))); if (name !== 'Hips' && dev > 1e-2) movingT.push(`!${name} differs from rest by ${dev.toFixed(3)}cm`); }
    if (ch.target.path === 'scale' && (span > 1e-4 || Math.abs(mn[0] - 1) > 1e-3)) movingS.push(name);
    if (ch.target.path === 'rotation') rotRange[name] = span; }
  const still = Object.entries(rotRange).filter(([, v]) => v < 1e-4).map(([k]) => k);
  console.log(`== ${a.name}: interpolation ${[...interp]} | hips translation (cm) min ${hips.min} max ${hips.max} first ${hips.first} last ${hips.last} keys ${hips.keys} t ${hips.t0}..${hips.t1}`);
  console.log(`   translation tracks that move: ${movingT.join(', ') || 'none'} | scale tracks that move: ${movingS.join(', ') || 'none'} | bones with constant rotation: ${still.length}`); }
