// crowd.js: hundreds of skinned characters in a handful of draw calls. Every pose of every animation loop is baked once into one
//   float texture (rows = frames of all loops, columns = bones x 4 texels: one column-major mat4 per bone, exactly what a
//   THREE.Skeleton keeps in skeleton.boneMatrices, taken relative to the source root). Each instance then skins its own vertices and
//   normals in the vertex shader at its own loop time, blending the two nearest baked poses, and three.js applies instanceMatrix as
//   usual. Materials stay ordinary three.js materials (lights, shadows, environment and fog all work): only the four skinning chunks
//   are replaced through onBeforeCompile, in the colour material and in the depth / distance materials used for shadow maps.
//
// Usage
//   import { createCrowd, clipLoop } from '/src/char/crowd.js';
//   const gltf = await new GLTFLoader().loadAsync('/assets/characters/Xbot.glb'), clip = n => gltf.animations.find(c => c.name === n);
//   const crowd = await createCrowd({
//     source: gltf.scene,                                          // the loaded character (SkinnedMeshes sharing one skeleton); left as it was found
//     bake: [ clipLoop(gltf.scene, clip('walk')),                  // an AnimationClip sampled through an AnimationMixer, 60 poses per second
//             { name: 'type', duration: 4, frames: 240, pose: (tLoop, source) => { /* set bone rotations for loop time tLoop */ } } ],
//     instances: [ { position: [x, 0, z], rotationY: Math.PI, scale: 1, loop: 'walk', offset: 0.4, speed: 1.1, seed: 17 }, ... ],
//     lods: [ { source: await makeLOD(gltf.scene, 0.3), below: 0.36 }, { source: await makeLOD(gltf.scene, 0.07), below: 0.1 } ],   // optional (src/char/lod.js)
//     material: srcMesh => myMaterial,                             // optional; default: a clone of each source material
//     materialPatch: (material, shader, kind) => { ... },          // optional look hook, called inside onBeforeCompile; kind = 'color' | 'depth' | 'distance'
//   });
//   scene.add(crowd.object);
//   engine.onSubframe = (ts, ctx) => { ...pose the camera...; crowd.update(ts, { camera, fov: engine.fovFor(engine.lens.focal), rand: ctx.rand(19) }); };
//
// Parameters (metres, seconds, radians)
//   bake[k]      { name, duration, frames, pose(tLoop, source), once? }. duration = length of the loop; frames = number of poses stored
//                (default 60 per second; between two stored poses the matrices are blended linearly, so fast limbs want 60-120);
//                pose() must put the SOURCE skeleton into its pose for loop time tLoop in [0, duration) by any means; it may be async.
//                The loop must close, pose(duration) == pose(0), because the last stored pose blends into the first.
//                once: true = a clip that is played once and held on its last pose (the frames then span [0, duration] inclusive).
//   instances[i] position [x,y,z] or Vector3 (where the source root's origin goes); rotationY; scale (number); loop (index or name);
//                offset (seconds of loop time); speed (multiplier); seed (any number, or [a,b,c,d] used as aSeed directly); or matrix
//                (a Matrix4 instead of position / rotationY / scale). The instance shows loop time (offset + speed * t).
//                Second layer for transitions: loop2, offset2, speed2 and mix in [0,1] (0 = first layer, 1 = second). The two poses'
//                matrices are blended linearly, so cross-fade between poses that are near each other (a limb turning 60 degrees across
//                the fade is 13 % thin half way).
//   lods[k]      source = a copy of the character with lighter geometry and the same bones in the same order (makeLOD);
//                below = used when the body's height on screen is under this fraction of the frame height.
//   options      castShadow, receiveShadow (true); shadowLodBias = levels by which shadow casters are lighter than what is seen
//                (default 0: a lighter caster under a finer receiver leaves self-shadow blotches on bodies near the camera);
//                shadowCell = size in metres of the ground grid that bins the shadow casters into separately culled clusters (12):
//                every shadow-casting light then draws only the clusters its own frustum touches (a desk lamp: a few instances);
//                0 = one cluster; mergeShadowMeshes (true) = the source meshes are drawn as one in shadow passes (one depth material,
//                materialPatch kind 'depth' is then called once); lodBand = width of the stochastic transition between levels as a
//                fraction of the threshold (0.35).
//
// Result
//   crowd.object                 THREE.Group to add to the scene: per source mesh and level one InstancedMesh that is seen, plus twins that
//                                only cast shadows (drawn in shadow passes only, one per cluster), so shadows keep the instances that are
//                                out of frame. An instance stays in the cluster it started in: move it far and its cluster's bound grows.
//   crowd.update(t, view?)       sets the one time uniform; a pure function of its arguments. Call it once per sub-frame after posing the camera.
//                                With view = { camera, fov?, aspect?, rand?, cull?, margin?, mirrorY? } it also sorts the instances into
//                                detail levels by size on screen and leaves out those outside the frame (their shadows stay).
//                                fov = vertical degrees (default camera.fov, which the engine sets one sub-frame late: pass
//                                engine.fovFor(lens.focal)); rand = ctx.rand(19) (a dim of the android block): an instance near a threshold is then drawn at both
//                                levels across the sub-frames and never pops; cull: false keeps everything; margin = extra frame kept
//                                round the edges (0.08); mirrorY = height of a mirror floor: instances whose reflection is in frame stay.
//                                Without view every instance is drawn at full detail.
//   crowd.setInstance(i, fields) change any instance fields (also visible: false); takes effect at the next update. To stay a pure
//                                function of time, derive the fields from t (e.g. mix = ramp(t, 12.0, 12.4)) and set them every sub-frame.
//                                The number of instances is fixed at creation: start spare ones with visible: false.
// v11 hall2: cues ("this instance plays loop A until t0, then a once-clip from t0, then its own loop"), as a pure function of time
//   crowd.setCue(i, cue | null)   cue = { before: { loop, offset, speed },   what the instance plays until the clip starts (a looped bake entry)
//                                         clip,                              a bake entry with once: true (index or name)
//                                         at,                                seconds on the CUE CLOCK at which the clip starts for this instance
//                                         rate (1),                          playback speed of the clip
//                                         fadeIn (0.25), fadeOut (0.4) }     seconds of cross-fade from `before` into the clip, and out of the clip into the
//                                                                            instance's own loop / offset / speed (what it does afterwards, "as now")
//                                The cue clock is the third argument of crowd.update(t, view, cueTime): t still drives every loop (so the loops are where they
//                                always were), cueTime says where the cued event stands. cueTime = +Infinity (the default when cues exist and no cueTime is given:
//                                the event is long over) leaves every instance in its own loop; -Infinity = nobody has started. Every update writes the two
//                                animation layers and their mix of each cued instance from (t, cueTime) alone: nothing is carried from one call to the next,
//                                so frames can be rendered in any order. A cued instance's loop2 / offset2 / speed2 / mix fields are taken over by its cue.
//   crowd.cueState(i, cueTime)    -> null (no cue) | { s: seconds into the clip (negative before it), u: 0..1 through it, phase: 'before' | 'clip' | 'after', duration }
//                                for whatever must move with the clip (a chair being drawn in). crowd.cues = Map(i -> cue).
//   crowd.setShadows(on)         shadow casting on / off
//   crowd.boneMatrix(i, bone, t, target)  world matrix of a bone of instance i at time t (position, orientation, the instance's scale):
//                                to hang a prop on a hand or find a head to focus on. bone = index or name ('Head' finds 'mixamorigHead').
//   crowd.loops                  [{ name, duration, frames, row, fps, once, seam }]. seam = { wrap, typical, ratio }: the bones' largest
//                                acceleration across the wrap against the largest anywhere else (metres per frame squared); ratio > 1.5 = it pops.
//   crowd.bakeTexture (FloatType DataTexture), crowd.uniforms { uCrowdBake, uCrowdTime }, crowd.materials { meshName: [material per level] },
//   crowd.meshes, crowd.skeleton, crowd.boneNames, crowd.bounds (Box3 of all poses, instance space), crowd.bodyHeight,
//   crowd.stats { triangles per level, view / shadow = instances per level, culled, shadowClusters } (as of the last update), crowd.dispose()
//
// For look modules. Every patched shader (colour and depth) has, in the vertex stage: attribute vec4 aSeed (four independent random numbers
//   in [0,1) per instance), attribute vec4 skinIndex / skinWeight, mat4 crowdSkin (bind space -> posed instance space, available after
//   <skinbase_vertex>), and `position` / `normal` still in the bind pose; in both stages: varying vec4 vSeed and varying vec3 vBindPosition
//   (the vertex in the bind pose, source-root space, metres) for detail that must stick to the body. The geometry keeps every attribute
//   of the source (a baked occlusion attribute survives), on every level. A material belongs to one crowd (the bake texture is its uniform).
//   The crowd uses 13 of the 16 vertex attribute slots when the material reads uv (position, normal, uv, skinIndex, skinWeight,
//   instanceMatrix x4, aAnim, aAnimB, aMix, aSeed).
//
// Baking a PROCEDURAL loop (no AnimationClip), e.g. sitting and typing. A bake entry is only { name, duration, frames, pose }: createCrowd
//   calls pose(f / frames * duration, source) for f = 0 .. frames-1, calls source.updateMatrixWorld(true) itself and stores every bone's
//   matrixWorld * boneInverse. So pose(tLoop, source) has to
//   1. set bone.position / bone.quaternion (/ scale) on the bones of the SOURCE skeleton (find them once by name, 'mixamorigLeftForeArm');
//   2. be absolute: set every bone it animates on every call and put all others back to the bind pose, because a loop baked earlier
//      has left the skeleton in its last pose (createCrowd restores the source's own pose only when the whole bake is over);
//   3. be periodic, pose(t + duration) == pose(t): build motion from sin(2 pi k t / duration) with whole k, or from events whose time
//      distance is wrapped into [-duration/2, duration/2]. Check crowd.loops[i].seam.ratio afterwards;
//   4. be a pure function of tLoop (a seeded generator created outside pose, no Math.random, no state between calls).
//   A seated loop lowers the hips inside the loop: the instance's position stays the point on the floor under the hips. Variation comes
//   from per-instance offset and speed; bake two or three loops with different seeds if the crowd must not look synchronised.
//   Worked example with two-bone arm IK: lab/crowd/poses.js (seatedTyping), seen in lab/crowd/typing.html; it is compared against a real
//   SkinnedMesh driven by the same pose() in lab/crowd/verify.sh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _Y = new THREE.Vector3(0, 1, 0), _I = new THREE.Matrix4(), _frustum = new THREE.Frustum(), _mirror = new THREE.Frustum(), _proj = new THREE.Matrix4();

/** seed (any number), k (integer) -> [0,1), stable across runs */
export function crowdHash(seed, k = 0) {
  let h = (Math.imul(Math.floor(seed * 8191) | 0, 0x9E3779B1) ^ Math.imul((k | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0;
  h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}

const PARS = /* glsl */`
attribute vec4 skinIndex;
attribute vec4 skinWeight;
attribute vec4 aAnim;                 // x first bake row of the loop, y frames (negative: play once and hold), z frames per second (speed folded in), w offset in frames
attribute vec4 aAnimB;                // the same for the second layer
attribute float aMix;                 // weight of the second layer
attribute vec4 aSeed;                 // four independent random numbers in [0,1) per instance
uniform highp sampler2D uCrowdBake;   // rows = frames of all loops, columns = bones x 4 texels (one column-major mat4 per bone)
uniform float uCrowdTime;
varying vec4 vSeed;
varying vec3 vBindPosition;
mat4 crowdBoneRow(int c, int r) {
  return mat4(texelFetch(uCrowdBake, ivec2(c, r), 0), texelFetch(uCrowdBake, ivec2(c + 1, r), 0), texelFetch(uCrowdBake, ivec2(c + 2, r), 0), texelFetch(uCrowdBake, ivec2(c + 3, r), 0));
}
mat4 crowdBone(float i, ivec2 rows, float a) { int c = int(i + 0.5) * 4; return crowdBoneRow(c, rows.x) * (1.0 - a) + crowdBoneRow(c, rows.y) * a; }
mat4 crowdPose(vec4 anim) {           // the skin matrix of this vertex at this instance's loop time
  float n = abs(anim.y), f = uCrowdTime * anim.z + anim.w;
  f = anim.y > 0.0 ? mod(f, n) : clamp(f, 0.0, n - 1.0);
  float f0 = min(floor(f), n - 1.0), f1 = f0 + 1.0;
  if (f1 > n - 0.5) f1 = anim.y > 0.0 ? 0.0 : f0;
  float a = clamp(f - f0, 0.0, 1.0);
  ivec2 rows = ivec2(int(anim.x + f0 + 0.5), int(anim.x + f1 + 0.5));
  mat4 m = skinWeight.x * crowdBone(skinIndex.x, rows, a);
  if (skinWeight.y > 0.0) m += skinWeight.y * crowdBone(skinIndex.y, rows, a);
  if (skinWeight.z > 0.0) m += skinWeight.z * crowdBone(skinIndex.z, rows, a);
  if (skinWeight.w > 0.0) m += skinWeight.w * crowdBone(skinIndex.w, rows, a);
  return m;
}
`;
const BASE = /* glsl */`
mat4 crowdSkin = crowdPose(aAnim);
if (aMix > 0.0) crowdSkin = crowdSkin * (1.0 - aMix) + crowdPose(aAnimB) * aMix;
vSeed = aSeed;
vBindPosition = position;
`;
const NORMAL = /* glsl */`
objectNormal = mat3(crowdSkin) * objectNormal;
#ifdef USE_TANGENT
  objectTangent = mat3(crowdSkin) * objectTangent;
#endif
`;
const SKIN = /* glsl */`
transformed = (crowdSkin * vec4(transformed, 1.0)).xyz;
`;
const FRAG_PARS = /* glsl */`
varying vec4 vSeed;
varying vec3 vBindPosition;
`;

let _crowdId = 0;
const skinnedMeshes = root => { const out = []; root.traverse(o => { if (o.isSkinnedMesh) out.push(o); }); return out; };

/** A bake entry that samples an AnimationClip of `source` (its own AnimationMixer). fps = poses stored per second of clip. */
export function clipLoop(source, clip, { name = clip.name, fps = 60, once = false } = {}) {
  const mixer = new THREE.AnimationMixer(source), action = mixer.clipAction(clip);
  if (once) { action.setLoop(THREE.LoopOnce, 1); action.clampWhenFinished = true; }
  action.play();
  return { name, duration: clip.duration, frames: Math.max(2, Math.round(clip.duration * fps)) + (once ? 1 : 0), once, pose: t => { mixer.setTime(t); } };
}

export async function createCrowd({ source, bake, instances, lods = [], material = null, materialPatch = null, castShadow = true, receiveShadow = true,
  shadowLodBias = 0, shadowCell = 12, mergeShadowMeshes = true, lodBand = 0.35, boundsMargin = 0.3 }) {
  const srcMeshes = skinnedMeshes(source);
  if (!srcMeshes.length) throw new Error('createCrowd: source has no SkinnedMesh');
  const skeleton = srcMeshes[0].skeleton, bones = skeleton.bones, nb = bones.length, id = ++_crowdId;
  for (const m of srcMeshes) if (m.skeleton !== skeleton && m.skeleton.bones.some((b, i) => b !== bones[i])) throw new Error('createCrowd: all SkinnedMeshes must share one skeleton');

  // ---- bake: one row per frame, one mat4 (4 texels) per bone = bone.matrixWorld * boneInverse, relative to the source root
  const saved = bones.map(b => [b.position.clone(), b.quaternion.clone(), b.scale.clone()]);
  bake = bake.map(L => ({ ...L, frames: L.frames ?? Math.max(2, Math.round(L.duration * 60)) }));
  const width = nb * 4, rows = bake.reduce((n, L) => n + L.frames, 0);
  if (rows > 16384) throw new Error(`createCrowd: ${rows} baked frames do not fit one texture (16384 rows): store fewer frames per loop`);
  const data = new Float32Array(width * rows * 4), loops = [], bounds = new THREE.Box3(), bindPos = skeleton.boneInverses.map(m => new THREE.Vector3().setFromMatrixPosition(_m.copy(m).invert()));
  let row = 0;
  for (const L of bake) {
    const once = !!L.once, fps = (once ? L.frames - 1 : L.frames) / L.duration, P = [];
    for (let f = 0; f < L.frames; f++) {
      const r = L.pose(f / fps, source); if (r && r.then) await r;
      source.updateMatrixWorld(true); _inv.copy(source.matrixWorld).invert(); const pts = new Float32Array(nb * 3);
      for (let b = 0; b < nb; b++) {
        _m.multiplyMatrices(bones[b].matrixWorld, skeleton.boneInverses[b]).premultiply(_inv).toArray(data, ((row + f) * width + b * 4) * 4);
        _p.copy(bindPos[b]).applyMatrix4(_m); bounds.expandByPoint(_p); _p.toArray(pts, b * 3);
      }
      P.push(pts);
    }
    // seam check: the bones' acceleration across the wrap against the largest acceleration anywhere else in the loop
    const acc = f => { const a = P[(f + L.frames - 1) % L.frames], b = P[f], c = P[(f + 1) % L.frames]; let mx = 0; for (let k = 0; k < nb * 3; k += 3) mx = Math.max(mx, Math.hypot(a[k] - 2 * b[k] + c[k], a[k + 1] - 2 * b[k + 1] + c[k + 1], a[k + 2] - 2 * b[k + 2] + c[k + 2])); return mx; };
    let seam = null; if (!once && L.frames > 4) { let typical = 0; for (let f = 1; f < L.frames - 1; f++) typical = Math.max(typical, acc(f)); const wrap = Math.max(acc(0), acc(L.frames - 1)); seam = { wrap, typical, ratio: wrap / Math.max(typical, 1e-6) }; }
    loops.push({ name: L.name, duration: L.duration, frames: L.frames, row, fps, once, seam }); row += L.frames;
  }
  bones.forEach((b, i) => { b.position.copy(saved[i][0]); b.quaternion.copy(saved[i][1]); b.scale.copy(saved[i][2]); }); source.updateMatrixWorld(true);
  bounds.expandByScalar(boundsMargin);
  const bakeTexture = new THREE.DataTexture(data, width, rows, THREE.RGBAFormat, THREE.FloatType);
  bakeTexture.minFilter = bakeTexture.magFilter = THREE.NearestFilter; bakeTexture.generateMipmaps = false; bakeTexture.flipY = false; bakeTexture.colorSpace = THREE.NoColorSpace; bakeTexture.needsUpdate = true;
  const uniforms = { uCrowdBake: { value: bakeTexture }, uCrowdTime: { value: 0 } };
  const sphere = bounds.getBoundingSphere(new THREE.Sphere());
  let bodyHeight = 0; for (const m of srcMeshes) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); bodyHeight = Math.max(bodyHeight, m.geometry.boundingBox.max.y - m.geometry.boundingBox.min.y); }

  // ---- instances: master arrays (all N), from which each level's buckets are filled
  const N = instances.length, inst = instances.map((o, i) => ({ position: [0, 0, 0], rotationY: 0, scale: 1, loop: 0, offset: 0, speed: 1, loop2: 0, offset2: 0, speed2: 1, mix: 0, seed: i + 1, visible: true, ...o }));
  const M = { matrix: new Float32Array(N * 16), anim: new Float32Array(N * 4), animB: new Float32Array(N * 4), mix: new Float32Array(N), seed: new Float32Array(N * 4), ball: new Float32Array(N * 4), jit: new Float32Array(N), hidden: new Uint8Array(N) };
  const loopIndex = l => { const k = typeof l === 'string' ? loops.findIndex(x => x.name === l) : l; if (!loops[k]) throw new Error('createCrowd: unknown loop ' + l); return k; };
  const animOf = (l, offset, speed, out, at) => { const L = loops[loopIndex(l)]; out[at] = L.row; out[at + 1] = L.once ? -L.frames : L.frames; out[at + 2] = L.fps * speed; out[at + 3] = L.fps * offset; };
  function write(i) {
    const o = inst[i], pos = o.position;
    if (o.matrix) _m.copy(o.matrix);
    else { pos.isVector3 ? _p.copy(pos) : _p.fromArray(pos); _q.setFromAxisAngle(_Y, o.rotationY); _m.compose(_p, _q, _s.setScalar(o.scale)); }
    _p.copy(sphere.center).applyMatrix4(_m); _p.toArray(M.ball, i * 4); M.ball[i * 4 + 3] = sphere.radius * _m.getMaxScaleOnAxis(); M.hidden[i] = o.visible === false || o.gone ? 1 : 0 /* v11 crowd8: (`gone`: an instance that is never drawn: an empty desk) */; M.jit[i] = crowdHash(i + 1, 91);
    _m.toArray(M.matrix, i * 16);      // (a hidden instance is simply never put in a bucket)
    animOf(o.loop, o.offset, o.speed, M.anim, i * 4); animOf(o.loop2, o.offset2, o.speed2, M.animB, i * 4); M.mix[i] = o.mix;
    if (Array.isArray(o.seed)) M.seed.set(o.seed, i * 4); else for (let k = 0; k < 4; k++) M.seed[i * 4 + k] = crowdHash(o.seed, k);
  }
  for (let i = 0; i < N; i++) write(i);

  // ---- levels: level 0 is the source, then the caller's lighter copies in order of decreasing `below`
  const levelDefs = [{ source, below: Infinity }, ...[...lods].sort((a, b) => b.below - a.below)], nl = levelDefs.length;
  const attr = (size, cap) => new THREE.InstancedBufferAttribute(new Float32Array(Math.max(cap, 1) * size), size).setUsage(THREE.DynamicDrawUsage);
  const bucket = cap => ({ count: 0, matrix: attr(16, cap), anim: attr(4, cap), animB: attr(4, cap), mix: attr(1, cap), seed: attr(4, cap) });
  // shadow casters are binned on a ground grid of shadowCell metres: each cluster is its own shadow-only mesh with a bounding sphere, so a
  // lamp whose shadow frustum covers three desks draws three desks' worth of crowd, not all of it (three culls the clusters per light)
  const clusters = [], clusterOf = new Int32Array(N); { const cells = new Map();
    for (let i = 0; i < N; i++) { const key = castShadow && shadowCell > 0 && isFinite(shadowCell) ? Math.floor(M.ball[i * 4] / shadowCell) + ',' + Math.floor(M.ball[i * 4 + 2] / shadowCell) : '';
      if (!cells.has(key)) { cells.set(key, clusters.length); clusters.push({ members: [], sphere: new THREE.Sphere() }); } clusterOf[i] = cells.get(key); clusters[clusterOf[i]].members.push(i); } }
  function fitClusters() { for (const c of clusters) { let n = 0, x = 0, y = 0, z = 0, r = 0; const B = M.ball;
      for (const i of c.members) if (!M.hidden[i]) { x += B[i * 4]; y += B[i * 4 + 1]; z += B[i * 4 + 2]; n++; }
      if (n) { x /= n; y /= n; z /= n; for (const i of c.members) if (!M.hidden[i]) r = Math.max(r, Math.hypot(B[i * 4] - x, B[i * 4 + 1] - y, B[i * 4 + 2] - z) + B[i * 4 + 3]); }
      c.sphere.center.set(x, y, z); c.sphere.radius = r; } }
  fitClusters();
  const viewB = levelDefs.map(() => bucket(N)), shadowB = castShadow ? levelDefs.map(() => clusters.map(c => bucket(c.members.length))) : [];
  const push = (b, i) => { const k = b.count++, mt = b.matrix.array, an = b.anim.array, an2 = b.animB.array, sd = b.seed.array, i16 = i * 16, k16 = k * 16, i4 = i * 4, k4 = k * 4;
    for (let j = 0; j < 16; j++) mt[k16 + j] = M.matrix[i16 + j];
    for (let j = 0; j < 4; j++) { an[k4 + j] = M.anim[i4 + j]; an2[k4 + j] = M.animB[i4 + j]; sd[k4 + j] = M.seed[i4 + j]; }
    b.mix.array[k] = M.mix[i]; };
  const upload = b => { for (const a of [b.matrix, b.anim, b.animB, b.mix, b.seed]) { a.clearUpdateRanges(); if (b.count) { a.addUpdateRange(0, b.count * a.itemSize); a.needsUpdate = true; } } };

  // ---- materials: patched once each; the same colour material serves every level unless material() returns different ones
  const patch = (mat, kind) => {
    const prev = mat.onBeforeCompile, key = `crowd${id}:${kind}:${mat.uuid}`;
    mat.onBeforeCompile = (shader, renderer) => {
      if (prev) prev.call(mat, shader, renderer);
      Object.assign(shader.uniforms, uniforms);
      const vs = shader.vertexShader;
      shader.vertexShader = vs.replace('#include <skinning_pars_vertex>', PARS).replace('#include <skinbase_vertex>', BASE).replace('#include <skinnormal_vertex>', NORMAL).replace('#include <skinning_vertex>', SKIN);
      if (shader.vertexShader === vs) console.warn('createCrowd: material has no skinning chunks to replace', mat.type);
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_PARS);
      if (materialPatch) materialPatch(mat, shader, kind);
    };
    mat.customProgramCacheKey = () => key; mat.needsUpdate = true;
    return mat;
  };
  const clones = new Map();
  const colourOf = (src, k, level) => {
    if (!material && !clones.has(src)) clones.set(src, Array.isArray(src.material) ? src.material.map(x => x.clone()) : src.material.clone());
    const mat = typeof material === 'function' ? material(src, k, level) : material || clones.get(src);
    for (const x of Array.isArray(mat) ? mat : [mat]) {
      if (x.userData.crowdPatched === id) continue;
      if (x.userData.crowdPatched) throw new Error('createCrowd: this material already belongs to another crowd (its bake texture is bound to the material): pass a clone');
      patch(x, 'color'); x.userData.crowdPatched = id;
    }
    return mat;
  };
  const object = new THREE.Group(); object.name = 'crowd'; const meshes = [], materials = {}, disposables = [bakeTexture];
  const tris = levelDefs.map(() => 0);
  const geo = (base, b) => { const g = new THREE.BufferGeometry(); for (const a in base.attributes) g.setAttribute(a, base.attributes[a]); g.setIndex(base.index); for (const gr of base.groups) g.addGroup(gr.start, gr.count, gr.materialIndex);
    g.setAttribute('aAnim', b.anim); g.setAttribute('aAnimB', b.animB); g.setAttribute('aMix', b.mix); g.setAttribute('aSeed', b.seed); g.boundingBox = bounds.clone(); g.boundingSphere = sphere.clone(); disposables.push(g); return g; };
  const make = (base, b, mat, name, level, shadow) => { const mesh = new THREE.InstancedMesh(geo(base, b), mat, 0); mesh.instanceMatrix = b.matrix; mesh.count = 0; mesh.frustumCulled = false;
    mesh.name = `crowd:${name}:L${level}${shadow ? ':shadow' : ''}`; mesh.userData.crowd = { level, shadow, bucket: b }; object.add(mesh); meshes.push(mesh); return mesh; };
  const shadowSets = {}, firstMats = [];      // per shadow part: the patched depth and distance materials, and a stub that stands in for the colour material on the shadow-only twins
  const shadowMats = (name, m0) => (shadowSets[name] ||= (() => { const depth = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'depth'), distance = patch(new THREE.MeshDistanceMaterial(), 'distance');
    const stub = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: m0.side, shadowSide: m0.shadowSide }); disposables.push(depth, distance, stub); return { name, depth, distance, stub }; })());
  levelDefs.forEach((def, level) => {
    const bases = srcMeshes.map((src, k) => {
      const lm = level === 0 ? src : skinnedMeshes(def.source).find(o => o.name === src.name) || skinnedMeshes(def.source)[k];
      if (!lm) throw new Error(`createCrowd: lod ${level} has no mesh for ${src.name}`);
      if (lm.skeleton.bones.length !== nb || lm.skeleton.bones.some((b, i) => b.name !== bones[i].name)) throw new Error(`createCrowd: lod ${level} of ${src.name} has different bones`);
      const identity = lm.bindMatrix.equals(_I), base = identity ? lm.geometry : lm.geometry.clone().applyMatrix4(lm.bindMatrix);      // levels made by re-indexing share the source's vertex buffers
      if (!identity) disposables.push(base);
      tris[level] += (base.index ? base.index.count : base.attributes.position.count) / 3;
      const mat = colourOf(src, k, level), m0 = Array.isArray(mat) ? mat[0] : mat; (materials[src.name] ||= []).push(mat);
      if (level === 0) firstMats[k] = m0;
      const vm = make(base, viewB[level], mat, src.name, level, false); vm.castShadow = false; vm.receiveShadow = receiveShadow;
      return base;
    });
    if (!castShadow) return;
    // shadow-only twins, one per cluster: drawn in shadow passes only (their count is raised just for them), so shadows keep casters that are out of frame.
    // The source meshes are merged for them (depth has no use for separate materials), which halves the draw calls of every shadow pass.
    const merged = mergeShadowMeshes && bases.length > 1 ? mergeGeometries(bases.map(g => { const c = new THREE.BufferGeometry(); for (const a in g.attributes) c.setAttribute(a, g.attributes[a]); c.setIndex(g.index); return c; }), false) : null;
    if (merged) disposables.push(merged);
    const parts = merged ? [[merged, shadowMats('all', firstMats[0])]] : bases.map((base, k) => [base, shadowMats(srcMeshes[k].name, firstMats[k])]);
    for (const [base, sm] of parts) clusters.forEach((cl, c) => {
      const b = shadowB[level][c], tw = make(base, b, sm.stub, sm.name, level, true); tw.castShadow = true; tw.receiveShadow = false; tw.customDepthMaterial = sm.depth; tw.customDistanceMaterial = sm.distance;
      tw.frustumCulled = true; tw.boundingSphere = cl.sphere; tw.onBeforeShadow = () => { tw.count = b.count; }; tw.onAfterShadow = () => { tw.count = 0; };
    });
  });

  // ---- sorting the instances into levels
  const stats = { levels: nl, triangles: tris, view: tris.map(() => 0), shadow: tris.map(() => 0), culled: 0, shadowClusters: castShadow ? clusters.length : 0 };
  let dirty = true, lastKey = '';
  function assign(view) {
    for (const b of viewB) b.count = 0; for (const L of shadowB) for (const b of L) b.count = 0;
    const last = nl - 1; let culled = 0;
    if (!view) { for (let i = 0; i < N; i++) { if (M.hidden[i]) continue; push(viewB[0], i); if (castShadow) push(shadowB[0][clusterOf[i]], i); } }
    else {
      const cam = view.camera; cam.updateMatrixWorld(); object.updateMatrixWorld();
      const fov = view.fov ?? cam.fov, aspect = view.aspect ?? cam.aspect, tan = Math.tan(fov * Math.PI / 360), top = cam.near * tan * (1 + (view.margin ?? 0.08)), right = top * aspect;
      _proj.makePerspective(-right, right, top, -top, cam.near, cam.far); _m2.multiplyMatrices(cam.matrixWorldInverse, object.matrixWorld);      // crowd space -> view space
      _frustum.setFromProjectionMatrix(_m.multiplyMatrices(_proj, _m2)); const planes = _frustum.planes;
      let mplanes = null;      // a mirror floor shows instances that are themselves out of frame: keep those whose image in the plane y = mirrorY is in a (wider) frame
      if (view.mirrorY != null) { const t2 = cam.near * tan * (1 + (view.mirrorMargin ?? 0.35)), r2 = t2 * aspect; _proj.makePerspective(-r2, r2, t2, -t2, cam.near, cam.far);
        _m.makeScale(1, -1, 1).setPosition(0, 2 * view.mirrorY, 0); _m2.multiplyMatrices(cam.matrixWorldInverse, _m).multiply(object.matrixWorld);
        _mirror.setFromProjectionMatrix(_m.multiplyMatrices(_proj, _m2)); mplanes = _mirror.planes; }
      const inFrustum = (P, x, y, z, r) => { for (let p = 0; p < 6; p++) { const pl = P[p]; if (pl.normal.x * x + pl.normal.y * y + pl.normal.z * z + pl.constant < -r) return false; } return true; };
      _p.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(_inv.copy(object.matrixWorld).invert()); const cx = _p.x, cy = _p.y, cz = _p.z;
      const sc = object.matrixWorld.getMaxScaleOnAxis(), rand = view.rand ?? 0.5, cull = view.cull !== false, B = M.ball;
      for (let i = 0; i < N; i++) {
        if (M.hidden[i]) continue; const x = B[i * 4], y = B[i * 4 + 1], z = B[i * 4 + 2], r = B[i * 4 + 3];
        const inside = !cull || inFrustum(planes, x, y, z, r) || (mplanes !== null && inFrustum(mplanes, x, y, z, r));
        const d = Math.max(Math.hypot(x - cx, y - cy, z - cz) * sc, 0.05), frac = bodyHeight * (r / sphere.radius) * sc / (2 * tan * d) * Math.exp((((M.jit[i] + rand) % 1) - 0.5) * lodBand);
        let level = 0; while (level < last && frac < levelDefs[level + 1].below) level++;
        if (inside) push(viewB[level], i); else culled++;
        if (castShadow) push(shadowB[inside ? Math.min(level + shadowLodBias, last) : last][clusterOf[i]], i);
      }
    }
    viewB.forEach((b, k) => { upload(b); stats.view[k] = b.count; }); shadowB.forEach((L, k) => { let n = 0; for (const b of L) { upload(b); n += b.count; } stats.shadow[k] = n; }); stats.culled = culled;
    for (const m of meshes) { const u = m.userData.crowd; if (u.shadow) m.visible = u.bucket.count > 0; else m.count = u.bucket.count; }
  }

  // v11 hall2: cues. A cued instance's two layers are written from (t, cueTime) on every update: before the clip layer A = `before`; through the clip layer B = the clip
  //   (its frame = seconds into it x its frame rate), faded in over layer A = `before` and out over layer A = the instance's own loop; afterwards layer A alone.
  //   Layer A changes from `before` to the instance's own loop while layer B covers it completely (mix = 1), so the change is never seen.
  const cues = new Map(), smooth01 = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  // v11 r2 hall: a cue may HOLD its clip's last pose for `hold` seconds before it fades into the instance's own loop (the hall waits, seated, for BEGIN)
  const cueDur = c => loops[loopIndex(c.clip)].duration / (c.rate || 1) + (c.hold || 0);
  function cueState(i, ct) { const c = cues.get(i); if (!c) return null; const D = cueDur(c), s = ct - c.at; return { s, u: Math.min(1, Math.max(0, s / D)), phase: s <= 0 ? 'before' : s < D ? 'clip' : 'after', duration: D }; }
  function applyCues(t, ct) { let wrote = false;
    for (const [i, c] of cues) { const o = inst[i], D = cueDur(c), s = ct - c.at, fi = Math.min(c.fadeIn ?? 0.25, D * 0.4), fo = Math.min(c.fadeOut ?? 0.4, D * 0.4), key = s <= 0 ? 'b' : s >= D ? 'a' : null;
      if (key && c._key === key) continue; c._key = key; wrote = true;      // (before and after the clip nothing changes with time: written once)
      // v11 owner21 jawcrowd2: (v11 jaw jawcrowd, brought onto live unchanged) a cue whose clip is over writes layer A (the instance's own loop, as it did) and LEAVES THE SECOND LAYER to the instance's own loop2 /
      //   offset2 / speed2 / mix fields, as setInstance has them (they are 0 until somebody sets them: the picture is then what it was). src/film/halllife.js plays the hall through them.
      if (key === 'a') { animOf(o.loop, o.offset, o.speed, M.anim, i * 4); animOf(o.loop2, o.offset2, o.speed2, M.animB, i * 4); M.mix[i] = o.mix; continue; }
      const rate = c.rate || 1, bf = c.before || o;
      if (s <= 0 || (s < D && s < fi)) animOf(bf.loop, bf.offset ?? 0, bf.speed ?? 1, M.anim, i * 4); else animOf(o.loop, o.offset, o.speed, M.anim, i * 4);
      if (s > -1e9 && s < 1e9) animOf(c.clip, (s - t) * rate, rate, M.animB, i * 4); else animOf(c.clip, 0, 0, M.animB, i * 4);      // the shader's frame is t x fps x rate + offset: this puts it s x rate seconds into the clip
      M.mix[i] = s <= 0 || s >= D ? 0 : s < D - fo ? smooth01(s / fi) : 1 - smooth01((s - (D - fo)) / fo);
      // v11 crowd3: (as jawcrowd2's line above for a cue that is over) a cue that has NOT BEGUN and says `own2` leaves the second layer to the instance's own loop2 / offset2 / speed2 / mix
      //   (src/film/takencrowd.js plays the standing looks of the hall on its feet through them; nobody else sets own2: every other picture is what it was)
      if (c.own2 && s <= 0) { animOf(o.loop2, o.offset2, o.speed2, M.animB, i * 4); M.mix[i] = o.mix; } }
    return wrote; }
  const crowd = {
    object, meshes, materials, uniforms, bakeTexture, loops, bounds, bodyHeight, stats, skeleton, count: N, instances: inst, boneNames: bones.map(b => b.name),
    // v11 hall2: cues (see the header)
    cues, cueState,
    setCue(i, cue) { if (cue) { loopIndex(cue.clip); if (!loops[loopIndex(cue.clip)].once) throw new Error('crowd.setCue: the clip must be a bake entry with once: true'); cues.set(i, { ...cue, _key: undefined }); } else if (cues.delete(i)) write(i); dirty = true; },
    update(t, view = null, cueTime = Infinity) {
      // v11 hall2: the cued instances' layers for this instant
      if (cues.size && applyCues(t, cueTime)) dirty = true;
      uniforms.uCrowdTime.value = t; if (dirty) fitClusters();
      if (view) { assign(view); dirty = false; lastKey = 'view'; }
      else if (dirty || lastKey !== 'all') { assign(null); dirty = false; lastKey = 'all'; }
    },
    // v11 hall2: (a cued instance's layers are written again at the next update: write() has just put its plain fields back)
    setInstance(i, fields) { Object.assign(inst[i], fields); write(i); dirty = true; if (cues.has(i)) cues.get(i)._key = undefined; },
    /** Switch the crowd's shadow casting on or off (the shadow-only twins). */
    setShadows(on) { for (const m of meshes) if (m.userData.crowd.shadow) m.castShadow = !!on; },
    /** World matrix of bone (name or index) of instance i at time t, into target (a Matrix4). Follows the same blending as the shader. */
    boneMatrix(i, bone, t, target = new THREE.Matrix4()) {
      const b = typeof bone === 'string' ? Math.max(crowd.boneNames.indexOf(bone), crowd.boneNames.indexOf('mixamorig' + bone)) : bone; if (b < 0 || b >= nb) throw new Error('crowd.boneMatrix: unknown bone ' + bone);
      const e = target.elements, tmp = new Float64Array(16);
      const layer = (A, w, first) => { const row0 = A[i * 4], ny = A[i * 4 + 1], n = Math.abs(ny); let f = t * A[i * 4 + 2] + A[i * 4 + 3]; f = ny > 0 ? ((f % n) + n) % n : Math.min(Math.max(f, 0), n - 1);
        const f0 = Math.min(Math.floor(f), n - 1); let f1 = f0 + 1; if (f1 > n - 0.5) f1 = ny > 0 ? 0 : f0; const a = f - f0, o0 = ((row0 + f0) * width + b * 4) * 4, o1 = ((row0 + f1) * width + b * 4) * 4;
        for (let k = 0; k < 16; k++) tmp[k] = (first ? 0 : tmp[k]) + w * (data[o0 + k] * (1 - a) + data[o1 + k] * a); };
      const mix = M.mix[i]; layer(M.anim, 1 - mix, true); if (mix > 0) layer(M.animB, mix, false);
      for (let k = 0; k < 16; k++) e[k] = tmp[k];
      _m.copy(skeleton.boneInverses[b]).invert(); target.multiply(_m);                                  // skin matrix * bind pose = the bone's own frame, in instance space
      target.premultiply(_m.fromArray(M.matrix, i * 16)).premultiply(object.matrixWorld).decompose(_p, _q, _s);
      return target.compose(_p, _q, _s.setScalar(_m.getMaxScaleOnAxis() * object.matrixWorld.getMaxScaleOnAxis()));      // rigid: position, orientation, the instance's own scale
    },
    dispose() { for (const d of disposables) d.dispose(); },
  };
  crowd.update(0);
  return crowd;
}
