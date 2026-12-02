// smooth.js: round off the polygon silhouette of the Xbot shells for close-ups (three.js r170 has no subdivision modifier).
//
//   import { smoothSubdivide } from '/assets/characters/smooth.js';
//   smoothSubdivide(rig.surface, { levels: 2, bones: ['Head'] });      // head only: 1,042 -> 16,672 triangles
//   smoothSubdivide(rig.surface, { levels: 1 }); smoothSubdivide(rig.joints, { levels: 1 });   // whole hero android: 48,848 -> 195,392
//
// Each level splits every selected triangle in four and pushes the new edge midpoints out onto the curved surface implied by
// the vertex normals (Phong tessellation, Boubekeur & Alexa 2008). Original vertices do not move, so bind-pose coordinates
// (face shader!) stay valid. Hard edges survive: positions use normals averaged over coincident vertices (no cracks), shading
// keeps the split normals. Skin indices / weights are carried over (blended where the two ends differ), so the result is
// still a normal skinned geometry bound to the same skeleton. Geometry is REPLACED on the mesh; clones made earlier with
// SkeletonUtils.clone keep the old geometry, so subdivide before cloning if the copies should be smooth too.
// `bones`: names without the mixamorig prefix; a triangle is selected when all three of its vertices are led by one of them.
// Select whole shells (a rigid shell = one bone; the chest shell = Spine1 + Spine2 + LeftShoulder + RightShoulder together),
// otherwise the border between split and unsplit triangles opens hairline cracks.
import * as THREE from 'three';

export function smoothSubdivide(mesh, { levels = 1, bones = null, strength = 0.75 } = {}) {
  let g = mesh.geometry; const names = mesh.skeleton.bones.map(b => b.name.replace(/^mixamorig:?/, '')); const want = bones ? new Set(bones) : null;
  for (let l = 0; l < levels; l++) g = once(g, names, want, strength);
  g.computeBoundingBox(); g.computeBoundingSphere(); mesh.geometry = g; return g.index.count / 3;
}

function once(g, names, want, strength) {
  const P = Array.from(g.attributes.position.array), N = Array.from(g.attributes.normal.array), U = g.attributes.uv ? Array.from(g.attributes.uv.array) : null;
  const SI = Array.from(g.attributes.skinIndex.array), SW = Array.from(g.attributes.skinWeight.array), idx = g.index.array, n0 = P.length / 3;
  const lead = new Array(n0); for (let i = 0; i < n0; i++) { let b = 0; for (let k = 1; k < 4; k++) if (SW[i * 4 + k] > SW[i * 4 + b]) b = k; lead[i] = names[SI[i * 4 + b]]; }
  // normals averaged over coincident vertices: used only to place the new points, so both sides of a hard edge agree
  const sum = new Map(), key = i => `${P[i * 3].toFixed(5)},${P[i * 3 + 1].toFixed(5)},${P[i * 3 + 2].toFixed(5)}`;
  for (let i = 0; i < n0; i++) { const k = key(i), s = sum.get(k) || [0, 0, 0]; s[0] += N[i * 3]; s[1] += N[i * 3 + 1]; s[2] += N[i * 3 + 2]; sum.set(k, s); }
  const S = new Float32Array(n0 * 3); for (let i = 0; i < n0; i++) { const s = sum.get(key(i)), len = Math.hypot(s[0], s[1], s[2]) || 1; S[i * 3] = s[0] / len; S[i * 3 + 1] = s[1] / len; S[i * 3 + 2] = s[2] / len; }
  const cache = new Map(), out = [];
  const mid = (a, b) => { const k = a < b ? a * n0 + b : b * n0 + a; let m = cache.get(k); if (m !== undefined) return m; m = P.length / 3; cache.set(k, m);
    const p = [0, 1, 2].map(c => (P[a * 3 + c] + P[b * 3 + c]) / 2); let da = 0, db = 0; for (let c = 0; c < 3; c++) { da += (p[c] - P[a * 3 + c]) * S[a * 3 + c]; db += (p[c] - P[b * 3 + c]) * S[b * 3 + c]; }
    for (let c = 0; c < 3; c++) P.push(p[c] - strength * 0.5 * (da * S[a * 3 + c] + db * S[b * 3 + c]));
    const nn = [0, 1, 2].map(c => N[a * 3 + c] + N[b * 3 + c]), nl = Math.hypot(...nn) || 1; N.push(nn[0] / nl, nn[1] / nl, nn[2] / nl);
    if (U) U.push((U[a * 2] + U[b * 2]) / 2, (U[a * 2 + 1] + U[b * 2 + 1]) / 2);
    const w = new Map(); for (const v of [a, b]) for (let q = 0; q < 4; q++) if (SW[v * 4 + q] > 0) w.set(SI[v * 4 + q], (w.get(SI[v * 4 + q]) || 0) + SW[v * 4 + q] / 2);
    const top = [...w].sort((x, y) => y[1] - x[1]).slice(0, 4), tot = top.reduce((s, x) => s + x[1], 0) || 1; for (let q = 0; q < 4; q++) { SI.push(top[q] ? top[q][0] : 0); SW.push(top[q] ? top[q][1] / tot : 0); }
    return m; };
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], c = idx[t + 2];
    if (want && !(want.has(lead[a]) && want.has(lead[b]) && want.has(lead[c]))) { out.push(a, b, c); continue; }
    const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a); out.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca); }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (U) r.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  r.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); r.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); r.setIndex(out); r.userData = { ...g.userData }; return r;
}
