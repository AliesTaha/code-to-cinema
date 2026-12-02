// lod.js: lighter copies of a skinned mesh for the far rows of the crowd. meshoptimizer only rewrites the index buffer
//   (it never moves a vertex), so skin weights, normals and bind-pose positions stay valid and the same skeleton drives every level.
// Usage:  const lod = await simplifyGeometry(skinnedMesh.geometry, 0.12);   // keep about 12% of the triangles
import * as THREE from 'three';
import { MeshoptSimplifier } from '/node_modules/meshoptimizer/meshopt_simplifier.js';

/** Returns a new BufferGeometry sharing the source's attributes, with about `ratio` of its triangles. error is relative to the mesh size. */
export async function simplifyGeometry(geometry, ratio, error = 0.05) {
  await MeshoptSimplifier.ready;
  const pos = geometry.attributes.position; const src = geometry.index ? geometry.index.array : Uint32Array.from({ length: pos.count }, (_, i) => i);
  const idx = src instanceof Uint32Array ? src : Uint32Array.from(src);
  const P = pos.isInterleavedBufferAttribute ? Float32Array.from({ length: pos.count * 3 }, (_, i) => pos.array[Math.floor(i / 3) * pos.data.stride + pos.offset + (i % 3)]) : (pos.array instanceof Float32Array ? pos.array : Float32Array.from(pos.array));
  const target = Math.max(3, Math.floor(idx.length * ratio / 3) * 3);
  const [out] = MeshoptSimplifier.simplify(idx, P, 3, target, error, []);
  const g = new THREE.BufferGeometry(); for (const k in geometry.attributes) g.setAttribute(k, geometry.attributes[k]);
  g.setIndex(new THREE.BufferAttribute(out, 1)); g.boundingBox = geometry.boundingBox; g.boundingSphere = geometry.boundingSphere;
  return g;
}
/** Clone of a loaded character whose skinned meshes use simplified geometry (same skeleton and bone names). */
export async function makeLOD(root, ratio, error = 0.05) {
  const SkeletonUtils = await import('three/addons/utils/SkeletonUtils.js'); const copy = SkeletonUtils.clone(root); const jobs = [];
  copy.traverse(o => { if (o.isSkinnedMesh) jobs.push(simplifyGeometry(o.geometry, ratio, error).then(g => { o.geometry = g; })); });
  await Promise.all(jobs); return copy;
}
