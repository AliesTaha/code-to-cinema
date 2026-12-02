// animal.js (v11 r3 open2, system `fly`). THE ANIMAL put together: one fly for the Register's macro and for the cell (src/char/fly.js takes it too).
//   makeAnimal({ length, detail, copies, wingSize }) -> { root (a THREE.Group: the fly's own frame, scaled to `length`), mesh, wings, pose(S), U (the lights' uniforms),
//                                                           mats, stats, setLights({...}) }
//   setLights: everything in the frame of the root's PARENT (metres):
//     { points: [{ pos: [x, y, z], color: [r, g, b] (x candela), range, fill }], dir: { to: [x, y, z], color: [r, g, b] (x lux) } | null, sky, gnd (colour x level), up: [x, y, z],
//       plane: { n: [x, y, z], p: [x, y, z] } | null (what it stands on or flies by), env: [towards the surface, the horizon, the open] (radiance) }
import * as THREE from 'three';
import { buildBody, buildWing, makePoser, NB } from './model.js';
import { makeFlyMaterials, wingTexture, NPL } from './shade.js';

const SEG = [0.205, 0.445, 0.690, 0.895];
export function makeAnimal({ length = 0.014, detail = 1, copies = 8, wingSize = 2048, wet = true } = {}) {
  const t0 = performance.now(), { geo, stats: bs } = buildBody({ detail, wet }), bones = Array.from({ length: NB }, () => new THREE.Matrix4()), tex = wingTexture(wingSize), M = makeFlyMaterials({ wingTex: tex, bones, seg: SEG });
  const root = new THREE.Group(); root.name = 'open2-fly-root'; root.scale.setScalar(length);
  const mesh = new THREE.Mesh(geo, M.body); mesh.name = 'open2-fly-body'; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = false; mesh.customDepthMaterial = M.depth; mesh.customDistanceMaterial = M.distance; root.add(mesh);
  const wg = buildWing({ detail }); wg.geo.setAttribute('aW', new THREE.InstancedBufferAttribute(new Float32Array(4 * 2 * copies), 4));
  const wings = new THREE.InstancedMesh(wg.geo, M.wing, 2 * copies); wings.name = 'open2-fly-wings'; wings.frustumCulled = false; wings.renderOrder = 6; wings.castShadow = false; root.add(wings);
  const pose = makePoser(bones, wings, copies); M.U.uL.value = length;
  const inv = new THREE.Matrix4(), v = new THREE.Vector3(), n = new THREE.Vector3(), nm = new THREE.Matrix3();
  /** the lights, given in the frame of the root's parent: brought into the fly's own units here */
  function setLights(Lt) { const U = M.U; root.updateMatrix(); inv.copy(root.matrix).invert(); nm.setFromMatrix4(inv);
    for (let i = 0; i < NPL; i++) { const p = Lt.points && Lt.points[i]; if (!p) { U.uPLc.value[i].set(0, 0, 0); continue; } U.uPLp.value[i].set(p.pos[0], p.pos[1], p.pos[2]).applyMatrix4(inv); U.uPLc.value[i].set(p.color[0], p.color[1], p.color[2]); U.uPLk.value[i].set(p.range || 0, p.fill ? 1 : 0, 0, 0); }
    if (Lt.dir) { U.uDLd.value.set(Lt.dir.to[0], Lt.dir.to[1], Lt.dir.to[2]).applyMatrix3(nm).normalize(); U.uDLc.value.set(Lt.dir.color[0], Lt.dir.color[1], Lt.dir.color[2]); } else U.uDLc.value.set(0, 0, 0);
    U.uSky.value.set(Lt.sky[0], Lt.sky[1], Lt.sky[2]); U.uGnd.value.set(Lt.gnd[0], Lt.gnd[1], Lt.gnd[2]); { const u = Lt.up || [0, 1, 0]; U.uUp.value.set(u[0], u[1], u[2]).applyMatrix3(nm).normalize(); }
    if (Lt.plane) { n.set(Lt.plane.n[0], Lt.plane.n[1], Lt.plane.n[2]); v.set(Lt.plane.p[0], Lt.plane.p[1], Lt.plane.p[2]).applyMatrix4(inv); n.applyMatrix3(nm).normalize(); U.uPlane.value.set(n.x, n.y, n.z, -n.dot(v)); } else U.uPlane.value.set(U.uUp.value.x, U.uUp.value.y, U.uUp.value.z, 1e3);
    const E = Lt.env || [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; U.uEnvA.value.set(E[0][0], E[0][1], E[0][2]); U.uEnvB.value.set(E[1][0], E[1][1], E[1][2]); U.uEnvC.value.set(E[2][0], E[2][1], E[2][2]); U.uExp.value = Lt.level ?? 1; }
  // ITS OWN SHADOWS (two lights at most): the body drawn from each light into a small target that holds the distance to the nearest of it. castOwn(renderer, lights):
  // lights = [{ pos: [x, y, z] (the frame of the root's parent, metres), slots: [which of the point lights of setLights this map serves] }, ...]; call it AFTER the pose.
  const SH = [0, 1].map(i => ({ rt: null, cam: new THREE.PerspectiveCamera(60, 1, 0.01, 1), M: M.U['uShM' + i].value, V: M.U['uShV' + i].value, P: M.U['uShP' + i].value }));
  const castScene = new THREE.Scene(), holder = new THREE.Group(), castMesh = new THREE.Mesh(geo, M.cast); holder.matrixAutoUpdate = false; castMesh.frustumCulled = false; holder.add(castMesh); castScene.add(holder);
  const lw = new THREE.Vector3(), cw = new THREE.Vector3(), pm = new THREE.Matrix4(), black = new THREE.Color(1e3, 0, 0), keep = new THREE.Color();
  function castOwn(renderer, lights, { size = 2048, reach = 1.35, bias = 0.00016 } = {}) { const U = M.U; U.uShSlot.value.set(0, 0, 0, 0); for (const S of SH) S.P.z = 0; if (!renderer || !lights || !lights.length) return;
    root.updateWorldMatrix(true, false); holder.matrix.copy(root.matrixWorld); const prev = renderer.getRenderTarget(), ac = renderer.autoClear, ka = renderer.getClearAlpha(); renderer.getClearColor(keep);
    lights.slice(0, 2).forEach((Lg, i) => { const S = SH[i]; if (!S.rt) { S.rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }); /* one channel of 16 bits: 8 MB at 2048 */ U['tSh' + i].value = S.rt.texture; }
      lw.set(Lg.pos[0], Lg.pos[1], Lg.pos[2]).applyMatrix4(root.parent.matrixWorld); cw.set(0, 0, -0.05).applyMatrix4(root.matrixWorld); const d = lw.distanceTo(cw), R = reach * length, c = S.cam;
      c.position.copy(lw); c.up.set(0.13, 0.97, 0.21); c.lookAt(cw); c.fov = Math.min(150, 2 * Math.asin(Math.min(0.999, R / Math.max(d, 1e-6))) * 180 / Math.PI * 1.08 + 2); c.near = Math.max(d - R, 0.0006); c.far = d + R; c.updateProjectionMatrix(); c.updateMatrixWorld(true);
      M.cast.uniforms.uSpan.value.set(c.near, c.far - c.near); renderer.setRenderTarget(S.rt); renderer.setClearColor(black, 1); renderer.autoClear = true; renderer.render(castScene, c);
      pm.multiplyMatrices(c.matrixWorldInverse, root.matrixWorld); S.V.copy(pm); S.M.multiplyMatrices(c.projectionMatrix, pm); S.P.set(c.near, c.far - c.near, 1, bias); for (const k of Lg.slots || []) U.uShSlot.value.setComponent(k, i + 1); });
    renderer.setRenderTarget(prev); renderer.setClearColor(keep, ka); renderer.autoClear = ac; }
  const stats = { triangles: Math.round(bs.triangles + wg.triangles * 2 * copies), bodyTriangles: Math.round(bs.triangles), bristles: bs.bristles, beads: bs.beads || 0, drawCalls: 2, textures: [['fly-wing', wingSize, wingSize >> 1]], buildMs: Math.round(performance.now() - t0) };
  return { root, mesh, wings, pose, U: M.U, mats: M, bones, stats, setLights, castOwn, copies, length };
}
