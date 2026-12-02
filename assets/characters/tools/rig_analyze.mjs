// rig_analyze.mjs: bind-pose measurements of a skinned GLB straight from the file data (no three.js).
// Usage: node assets/characters/tools/rig_analyze.mjs assets/characters/Xbot.glb assets/characters/data/xbot_rig.json
// Everything is reported in WORLD metres of the bind pose (joint world matrix x inverse bind matrix is checked to be identity,
// so mesh-space vertex positions ARE bind-pose world positions).
import fs from 'node:fs';
const file = process.argv[2], outFile = process.argv[3];
const buf = fs.readFileSync(file); let off = 12, g = null, bin = null;
while (off < buf.readUInt32LE(8)) { const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4); const chunk = buf.subarray(off + 8, off + 8 + len); if (type === 0x4e4f534a) g = JSON.parse(chunk.toString('utf8')); else if (type === 0x004e4942) bin = chunk; off += 8 + len; }
const COMP = { 5120: [Int8Array, 1, 'getInt8'], 5121: [Uint8Array, 1, 'getUint8'], 5122: [Int16Array, 2, 'getInt16'], 5123: [Uint16Array, 2, 'getUint16'], 5125: [Uint32Array, 4, 'getUint32'], 5126: [Float32Array, 4, 'getFloat32'] };
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
function acc(i) { const a = g.accessors[i], bv = g.bufferViews[a.bufferView], [T, sz, fn] = COMP[a.componentType], n = NC[a.type]; const start = (bv.byteOffset || 0) + (a.byteOffset || 0), stride = bv.byteStride || sz * n;
  const out = new T(a.count * n), dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength); for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[fn](start + k * stride + c * sz, true);
  return { data: out, n, count: a.count, normalized: !!a.normalized, type: a.componentType }; }
// --- tiny matrix helpers (column-major 4x4 like glTF) ---
const I = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mul(a, b) { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; }
function trs(t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) { const [x, y, z, w] = q; const x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  return [(1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0, (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0, (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1]; }
const parent = new Array(g.nodes.length).fill(-1); g.nodes.forEach((n, i) => (n.children || []).forEach(c => parent[c] = i));
const local = g.nodes.map(n => n.matrix ? n.matrix.slice() : trs(n.translation, n.rotation, n.scale)); const world = new Array(g.nodes.length);
const W = i => world[i] || (world[i] = parent[i] < 0 ? local[i] : mul(W(parent[i]), local[i])); g.nodes.forEach((_, i) => W(i));
const r5 = x => +x.toFixed(5), r4 = x => +x.toFixed(4), v4 = a => Array.from(a, r4);
const skin = g.skins[0], joints = skin.joints, ibm = acc(skin.inverseBindMatrices).data; const jname = joints.map(j => g.nodes[j].name.replace('mixamorig:', ''));
// 1. bind == rest ?
let maxDev = 0; joints.forEach((j, k) => { const m = mul(W(j), Array.from(ibm.subarray(k * 16, k * 16 + 16))); const id = I(); for (let e = 0; e < 16; e++) maxDev = Math.max(maxDev, Math.abs(m[e] - id[e])); });
// 2. hierarchy
const depth = i => parent[i] < 0 ? 0 : 1 + depth(parent[i]);
const bones = {}; const order = [];
(function walk(i) { const n = g.nodes[i]; if (joints.includes(i)) { const nm = n.name.replace('mixamorig:', ''); const w = W(i); const t = n.translation || [0, 0, 0];
    bones[nm] = { parent: joints.includes(parent[i]) ? g.nodes[parent[i]].name.replace('mixamorig:', '') : '(' + g.nodes[parent[i]].name + ')', depth: depth(i) - 1, localPos_cm: t.map(r5), localQuat: (n.rotation || [0, 0, 0, 1]).map(r5), localScale: (n.scale || [1, 1, 1]).map(r5), worldPos_m: [w[12], w[13], w[14]].map(r5), boneLen_m: r5(Math.hypot(...t) * 0.01) }; order.push(nm); }
  (n.children || []).forEach(walk); })(g.scenes[0].nodes[0]);
// 3. vertices
const meshes = []; g.nodes.forEach(n => { if (n.mesh != null) { const m = g.meshes[n.mesh]; m.primitives.forEach(p => meshes.push({ node: n.name, material: g.materials[p.material].name, pos: acc(p.attributes.POSITION), ji: acc(p.attributes.JOINTS_0), jw: acc(p.attributes.WEIGHTS_0), idx: acc(p.indices) })); } });
const mkStat = () => ({ n: 0, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], sum: [0, 0, 0] });
const add = (s, p) => { s.n++; for (let c = 0; c < 3; c++) { s.min[c] = Math.min(s.min[c], p[c]); s.max[c] = Math.max(s.max[c], p[c]); s.sum[c] += p[c]; } };
const fin = s => s.n ? { n: s.n, min: v4(s.min), max: v4(s.max), size: v4(s.max.map((x, c) => x - s.min[c])), boxCentre: v4(s.max.map((x, c) => (x + s.min[c]) / 2)), centroid: v4(s.sum.map(x => x / s.n)) } : { n: 0 };
const perBone = {}; jname.forEach(n => perBone[n] = { dominant: {}, any: {}, rigid: {} });
const allStat = {}; const verts = [];   // keep per-vertex records for later slicing
for (const m of meshes) { allStat[m.material] = mkStat(); const wscale = m.jw.type === 5126 ? 1 : (m.jw.type === 5121 ? 1 / 255 : 1 / 65535); let blended = 0, maxInfl = 0;
  for (let i = 0; i < m.pos.count; i++) { const p = [m.pos.data[i * 3], m.pos.data[i * 3 + 1], m.pos.data[i * 3 + 2]]; add(allStat[m.material], p);
    let best = -1, bw = -1, infl = 0, tot = 0; const ws = []; for (let k = 0; k < 4; k++) { const w = m.jw.data[i * 4 + k] * wscale; tot += w; if (w > 0) { infl++; ws.push([jname[m.ji.data[i * 4 + k]], w]); } if (w > bw) { bw = w; best = m.ji.data[i * 4 + k]; } }
    ws.forEach(x => x[1] /= tot); bw /= tot; maxInfl = Math.max(maxInfl, infl); if (bw < 0.999) blended++;
    const bn = jname[best]; const pb = perBone[bn]; (pb.dominant[m.material] ||= mkStat()); add(pb.dominant[m.material], p); if (bw >= 0.999) { (pb.rigid[m.material] ||= mkStat()); add(pb.rigid[m.material], p); }
    for (const [n2] of ws) { (perBone[n2].any[m.material] ||= mkStat()); add(perBone[n2].any[m.material], p); }
    verts.push({ p, mat: m.material, dom: bn, bw, ws }); }
  m.blended = blended; m.maxInfl = maxInfl; }
const out = { file, bindEqualsRest_maxAbsDeviation: maxDev, armatureScale: g.nodes.find(n => n.name === 'Armature')?.scale, boneOrder: order, skinJointOrder: jname, bones,
  meshes: meshes.map(m => ({ node: m.node, material: m.material, vertices: m.pos.count, triangles: m.idx.count / 3, blendedVertices: m.blended, maxInfluences: m.maxInfl, bbox: fin(allStat[m.material]) })), perBone: {} };
for (const n of jname) { const pb = perBone[n]; const o = {}; for (const k of ['dominant', 'rigid', 'any']) { o[k] = {}; for (const mat in pb[k]) o[k][mat] = fin(pb[k][mat]); } out.perBone[n] = o; }
// 4. derived measurements
const B = n => bones[n].worldPos_m; const dist = (a, b) => r4(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
const allMin = [0, 1, 2].map(c => Math.min(...meshes.map(m => allStat[m.material].min[c]))), allMax = [0, 1, 2].map(c => Math.max(...meshes.map(m => allStat[m.material].max[c])));
const sel = f => { const s = mkStat(); verts.forEach(v => { if (f(v)) add(s, v.p); }); return fin(s); };
const handL = sel(v => /^LeftHand/.test(v.dom)), footL = sel(v => /^Left(Foot|Toe)/.test(v.dom)), headAll = sel(v => v.dom === 'Head'), headAny = sel(v => v.ws.some(w => w[0] === 'Head'));
out.measure = { bbox: { min: v4(allMin), max: v4(allMax), size: v4(allMax.map((x, c) => x - allMin[c])) }, height_m: r4(allMax[1] - allMin[1]), floorY: r4(allMin[1]),
  hipsJointY: B('Hips')[1], hipJointY_UpLeg: B('LeftUpLeg')[1], hipJointHalfWidth: B('LeftUpLeg')[0], kneeY: B('LeftLeg')[1], ankleY: B('LeftFoot')[1], toeBaseY: B('LeftToeBase')[1],
  spineY: [B('Spine')[1], B('Spine1')[1], B('Spine2')[1]], neckY: B('Neck')[1], headJointY: B('Head')[1], headTopEndY: B('HeadTop_End')[1], eyeY: B('LeftEye')[1], eyeZ: B('LeftEye')[2], eyeHalfSpacing: B('LeftEye')[0],
  shoulderJointY: B('LeftArm')[1], shoulderJointHalfWidth: B('LeftArm')[0], shoulderJointZ: B('LeftArm')[2], clavicleRootY: B('LeftShoulder')[1],
  len: { clavicle: dist(B('LeftShoulder'), B('LeftArm')), upperArm: dist(B('LeftArm'), B('LeftForeArm')), foreArm: dist(B('LeftForeArm'), B('LeftHand')), wristToMiddleKnuckle: dist(B('LeftHand'), B('LeftHandMiddle1')), wristToMiddleTipJoint: dist(B('LeftHand'), B('LeftHandMiddle4')),
    thigh: dist(B('LeftUpLeg'), B('LeftLeg')), shin: dist(B('LeftLeg'), B('LeftFoot')), ankleToToeBase: dist(B('LeftFoot'), B('LeftToeBase')), toeBaseToEnd: dist(B('LeftToeBase'), B('LeftToe_End')),
    hipsToSpine: dist(B('Hips'), B('Spine')), spineToSpine1: dist(B('Spine'), B('Spine1')), spine1ToSpine2: dist(B('Spine1'), B('Spine2')), spine2ToNeck: dist(B('Spine2'), B('Neck')), neckToHead: dist(B('Neck'), B('Head')), headToTopEnd: dist(B('Head'), B('HeadTop_End')) },
  fingers: Object.fromEntries(['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].map(f => [f, { base: bones['LeftHand' + f + '1'].localPos_cm, seg_m: [1, 2, 3].map(k => dist(B('LeftHand' + f + k), B('LeftHand' + f + (k + 1)))), total_m: r4([1, 2, 3].reduce((s, k) => s + Math.hypot(...bones['LeftHand' + f + (k + 1)].localPos_cm) * 0.01, 0)) }])),
  leftHandMesh: handL, leftFootMesh: footL, headMesh_dominant: headAll, headMesh_anyWeight: headAny };
// 5. head shape: slices of the head (vertices with dominant bone Head) at heights; for each slice: x half-width, z front, z back
const hv = verts.filter(v => v.dom === 'Head'); const y0 = headAll.min[1], y1 = headAll.max[1]; out.headSlices = [];
for (let k = 0; k <= 12; k++) { const y = y0 + (y1 - y0) * k / 12, h = (y1 - y0) / 24; const s = hv.filter(v => Math.abs(v.p[1] - y) <= h); if (!s.length) continue;
  const front = s.filter(v => Math.abs(v.p[0]) < 0.012); out.headSlices.push({ y: r4(y), n: s.length, halfWidthX: r4(Math.max(...s.map(v => Math.abs(v.p[0])))), zFront: r4(Math.max(...s.map(v => v.p[2]))), zBack: r4(Math.min(...s.map(v => v.p[2]))), zFrontAtMidline: front.length ? r4(Math.max(...front.map(v => v.p[2]))) : null, mats: [...new Set(s.map(v => v.mat))] }); }
// face profile on the midline (|x| < 8 mm): z as a function of y for the front of the head
out.faceProfileMidline = []; for (let k = 0; k <= 24; k++) { const y = y0 + (y1 - y0) * k / 24, h = (y1 - y0) / 48; const s = hv.filter(v => Math.abs(v.p[1] - y) <= h && Math.abs(v.p[0]) < 0.008); if (s.length) out.faceProfileMidline.push([r4(y), r4(Math.max(...s.map(v => v.p[2]))), r4(Math.min(...s.map(v => v.p[2])))]); }
// 6. limb cross-sections (radius of the mesh around the bone line), for seat / desk contact
function section(bone, child, tFrac, mats) { const a = B(bone), b = B(child); const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d); const u = d.map(x => x / L); const c = a.map((x, i) => x + d[i] * tFrac);
  const s = verts.filter(v => { const r = [v.p[0] - c[0], v.p[1] - c[1], v.p[2] - c[2]]; const al = r[0] * u[0] + r[1] * u[1] + r[2] * u[2]; return Math.abs(al) < 0.012 && (v.dom === bone || v.dom === child) && Math.hypot(...r) < 0.2; });
  if (!s.length) return null; const rel = s.map(v => [v.p[0] - c[0], v.p[1] - c[1], v.p[2] - c[2]]);
  return { at: tFrac, centre: v4(c), n: s.length, dxMin: r4(Math.min(...rel.map(r => r[0]))), dxMax: r4(Math.max(...rel.map(r => r[0]))), dyMin: r4(Math.min(...rel.map(r => r[1]))), dyMax: r4(Math.max(...rel.map(r => r[1]))), dzMin: r4(Math.min(...rel.map(r => r[2]))), dzMax: r4(Math.max(...rel.map(r => r[2]))) }; }
out.sections = {}; for (const [bone, child] of [['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot'], ['LeftArm', 'LeftForeArm'], ['LeftForeArm', 'LeftHand']]) out.sections[bone] = [0.1, 0.25, 0.5, 0.75, 0.9].map(t => section(bone, child, t)).filter(Boolean);
// pelvis underside + torso extents (dominant Hips / Spine*)
out.torso = { hips: sel(v => v.dom === 'Hips'), spine: sel(v => v.dom === 'Spine'), spine1: sel(v => v.dom === 'Spine1'), spine2: sel(v => v.dom === 'Spine2'), neck: sel(v => v.dom === 'Neck'), leftShoulder: sel(v => v.dom === 'LeftShoulder'), leftUpLeg: sel(v => v.dom === 'LeftUpLeg') };
// chest front z on the midline at several heights
out.chestProfileMidline = []; for (let y = 0.9; y <= 1.56; y += 0.03) { const s = verts.filter(v => Math.abs(v.p[1] - y) < 0.012 && Math.abs(v.p[0]) < 0.03 && /Hips|Spine|Neck/.test(v.dom)); if (s.length) out.chestProfileMidline.push([r4(y), r4(Math.max(...s.map(v => v.p[2]))), r4(Math.min(...s.map(v => v.p[2])))]); }
// fingertip pad: lowest / furthest vertices of the distal phalanges (left hand, T-pose: fingers along +X, palm down -Y)
out.fingerTips = {}; for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) { const s = verts.filter(v => v.dom === 'LeftHand' + f + '3' || v.dom === 'LeftHand' + f + '4'); if (!s.length) continue; const j3 = B('LeftHand' + f + '3'), j4 = B('LeftHand' + f + '4');
  out.fingerTips[f] = { n: s.length, joint3: v4(j3), joint4_end: v4(j4), meshMaxX: r4(Math.max(...s.map(v => v.p[0]))), meshMinY: r4(Math.min(...s.map(v => v.p[1]))), meshMaxY: r4(Math.max(...s.map(v => v.p[1]))), meshMinZ: r4(Math.min(...s.map(v => v.p[2]))), meshMaxZ: r4(Math.max(...s.map(v => v.p[2]))) }; }
// palm thickness / hand: vertices dominated by LeftHand
out.palm = sel(v => v.dom === 'LeftHand');
// which material covers which bones (vertex counts by dominant bone)
out.materialCoverage = {}; for (const m of meshes) { const c = {}; verts.filter(v => v.mat === m.material).forEach(v => c[v.dom] = (c[v.dom] || 0) + 1); out.materialCoverage[m.material] = c; }
fs.writeFileSync(outFile, JSON.stringify(out, null, 1)); console.log('bind==rest max deviation', maxDev, '| wrote', outFile, '| bones', order.length, '| verts', verts.length);
console.log(JSON.stringify(out.measure, null, 0));
