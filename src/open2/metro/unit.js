// unit.js (v11 r3 open2, system `metro`, round 2). THE STORED UNIT IS THE FILM'S OWN ANDROID (the critic's finding 6, the builder's own first wish).
// The Halden android (the Mixamo X Bot of assets/characters/Xbot.glb, through assets/characters/pose.js: the film's own rig) is posed ONCE in the page: dormant, standing,
// arms hanging, the head a little bowed (and once more HANGING from a hook by its yoke, toes down, for the store line and the crane's rack); its 49,000 triangles are
// skinned on this CPU into plain positions, thinned by meshoptimizer to four weights (about 3,000, 1,100, 750 and 300 triangles), and kept as arrays that kit.js pushMesh
// lays into the city's own vertex arrays, as often as there are units: a shell of white enamel, graphite bellows at the joints, a black glass visor, a steel collar
// with its amber status light (standing by). No skeleton, no texture, no draw call of its own; lit by the city's material like everything else of `metro`.
// In node (the tools: no page, no loader) the kit figure of round 1 stands in: the same size, the same place.
import * as THREE from 'three';
import { KIND, M, hash } from './kit.js';
import { thinAuto, COL } from './lamps.js';

const MATS = [M.enamel, [0.17, 0.175, 0.19, KIND.rubber, 0.7, 0, 0.1], M.glass];      // the shell, the joints' bellows (graphite), the visor
let TPL = null;
export const unitsLoaded = () => !!TPL;
/** how many units have been laid, by weight (0 .. 3), and how many of them hang (for stats()) */
export const UNITS = { lod: [0, 0, 0, 0], hang: 0 };

/** Bake the android (once; the page only). -> { stand: [hi, mid, lo], hang: [hi, mid, lo] } or false. Each: { pos, nor, mat, idx, mats, neck [x, y, z], yoke [y, z] } in the android's own
 *  metres (+X its left, +Y up, +Z the way it faces; its feet on y = 0). */
export async function loadUnits(K = {}) {
  if (TPL !== null) return TPL; TPL = false; if (typeof document === 'undefined' || K.kitUnits) return TPL;
  try { const t0 = performance.now(), pose = await import('/assets/characters/pose.js'), { MeshoptSimplifier } = await import('/node_modules/meshoptimizer/meshopt_simplifier.js'); await MeshoptSimplifier.ready;
    const rig = await pose.loadAndroid('/assets/characters/Xbot.glb'), meshes = [rig.surface, rig.joints].filter(Boolean), v = new THREE.Vector3();
    const skinned = () => { rig.root.updateMatrixWorld(true); return meshes.map(m => { m.skeleton.update(); const n = m.geometry.attributes.position.count, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { m.getVertexPosition(i, v); v.applyMatrix4(m.matrixWorld); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; } return P; }); };
    rig.reset(); const bind = skinned();
    // which triangle is what, from where it is in the bind pose: the visor is the pane of the face (androidlook.js uVisor: brow 1.729 - 0.9 x x, chin 1.6125)
    const kindOf = (mi, P, a, b, c) => { if (meshes[mi] === rig.joints) return 1; let ok = true; for (const i of [a, b, c]) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; if (!(z > 0.055 && y > 1.6125 && y < 1.729 - 0.9 * x * x && Math.abs(x) < 0.082)) ok = false; } return ok ? 2 : 0; };
    const make = (P, ratio) => { const pos = [], nor = [], mat = [], idx = [];
      meshes.forEach((m, mi) => { const src = m.geometry.index.array, I = src instanceof Uint32Array ? src : Uint32Array.from(src), target = Math.max(3, Math.floor(I.length * Math.abs(ratio) / 3) * 3), [S] = ratio < 0 ? MeshoptSimplifier.simplifySloppy(I, P[mi], 3, null, target, 0.6) : MeshoptSimplifier.simplify(I, P[mi], 3, target, 0.35, []);      // (a negative ratio: the sloppy thinner, for the weight that is only ever a figure of thirty pixels)
        const nv = P[mi].length / 3, acc = new Float32Array(nv * 3), map = new Map(), p = P[mi], e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), nn = new THREE.Vector3();
        for (let t = 0; t < S.length; t += 3) { const a = S[t], b = S[t + 1], c = S[t + 2]; e1.set(p[b * 3] - p[a * 3], p[b * 3 + 1] - p[a * 3 + 1], p[b * 3 + 2] - p[a * 3 + 2]); e2.set(p[c * 3] - p[a * 3], p[c * 3 + 1] - p[a * 3 + 1], p[c * 3 + 2] - p[a * 3 + 2]); nn.crossVectors(e1, e2);
          for (const i of [a, b, c]) { acc[i * 3] += nn.x; acc[i * 3 + 1] += nn.y; acc[i * 3 + 2] += nn.z; } }
        for (let t = 0; t < S.length; t += 3) { const k = kindOf(mi, bind[mi], S[t], S[t + 1], S[t + 2]); for (let j = 0; j < 3; j++) { const i = S[t + j], key = i * 4 + k; let q = map.get(key);
            if (q === undefined) { q = pos.length / 3; map.set(key, q); pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); const l = Math.hypot(acc[i * 3], acc[i * 3 + 1], acc[i * 3 + 2]) || 1; nor.push(acc[i * 3] / l, acc[i * 3 + 1] / l, acc[i * 3 + 2] / l); mat.push(k); } idx.push(q); } } });
      return { pos: new Float32Array(pos), nor: new Float32Array(nor), mat: new Uint8Array(mat), idx: new Uint32Array(idx), mats: MATS }; };
    const out = {}, RAT = K.unitRatio ? String(K.unitRatio).split(',').map(Number) : [0.062, 0.023, 0.0088, -0.0062];
    for (const [name, Pd] of [['stand', pose.standingPose({ look: [0.10, 1.25, 1.6], hunch: 0.42, lean: 2.5, footSpread: 0.085, toeOut: 5 })],
      ['hang', (() => { const d = pose.standingPose({ look: [-0.06, 0.95, 1.2], hunch: 0.55, lean: 0, footSpread: 0.07, toeOut: 3, hipsY: 1.075 }); d.legL.pitch = 38; d.legR.pitch = 34; d.legL.foot = [0.07, 0.065, -0.05]; d.legR.foot = [-0.07, 0.085, -0.03]; return d; })()]]) {
      rig.reset(); rig.apply(Pd); const P = skinned(), neck = rig.worldPos ? rig.worldPos('Neck') : null, head = rig.worldPos ? rig.worldPos('Head') : null;
      out[name] = RAT.map(r => { const t = make(P, r); t.neck = neck ? [neck.x, neck.y, neck.z] : [0, 1.5, -0.02]; t.head = head ? [head.x, head.y, head.z] : [0, 1.6, 0]; return t; }); }
    TPL = out; console.log(`[open2] metro: the android baked for the racks in ${Math.round(performance.now() - t0)} ms: ${out.stand.map(t => t.idx.length / 3).join(', ')} triangles (stand), ${out.hang.map(t => t.idx.length / 3).join(', ')} (hang)`);
  } catch (e) { console.warn('[open2] metro: the android could not be baked (' + (e && e.message) + '): the kit figure stands in'); TPL = false; }
  return TPL;
}

const _T = new THREE.Matrix4(), _S = new THREE.Matrix4(), _R = new THREE.Matrix4();
/** A stored unit, dormant: (x, y, z) = between its feet; it faces -Z turned by `yaw`. lod: 0 near (seen under 25 m), 1 middle, 2 far, 3 farthest (the rack halls: thirty pixels of a figure behind mesh). o: { pose: 'stand' | 'hang', collar: false (no light), lean } */
export function unit(g, x, y, z, seed = 0, lod = 0, yaw = 0, o = {}) {
  UNITS.lod[Math.min(3, lod)]++; if (o.pose === 'hang') UNITS.hang++;
  const s = 0.975 + 0.05 * hash(seed, 2), keep = g.T, lit = o.collar !== false && hash(seed, 5) < 0.82, lean = (o.lean ?? 1) * (0.012 + 0.03 * hash(seed, 1)) * (hash(seed, 9) < 0.5 ? 1 : -0.4);
  if (TPL) { const tp = TPL[o.pose === 'hang' ? 'hang' : 'stand'][Math.min(3, lod)], sway = o.pose === 'hang' ? (hash(seed, 11) - 0.5) * 0.14 : (hash(seed, 12) - 0.5) * 0.02;
    _T.makeRotationY(yaw + Math.PI + (hash(seed, 13) - 0.5) * (o.pose === 'hang' ? 0.5 : 0.12)); _R.makeRotationX(lean).premultiply(_S.makeRotationZ(sway)); _T.multiply(_R); _S.makeScale(s, s, s); _T.multiply(_S); _T.setPosition(x, y, z);
    const w = 0.94 + 0.06 * hash(seed, 21); g.pushMesh(tp, _T, [w, w * (0.985 + 0.015 * hash(seed, 22)), w * (0.95 + 0.04 * hash(seed, 23))]);      // (enamel that has yellowed, each its own way)
    // the collar ring and its status light (standing by); a far unit keeps the light alone
    const nk = tp.neck; g.at(_T); if (lod < 2) g.mat('galvDark').drum([nk[0], nk[1] + 0.012, nk[2] + 0.004], 0.062, 0.022, lod ? 6 : 10, 0.062, false);
    // (its status light is a point: it is kept two pixels across, not four and a half: spread wider it would be lost against the enamel beside it)
    if (lit) { g.mat('lamp').glow(COL.amber, lod ? 60 : 70); const n0 = g.n; g.box(nk[0] - 0.016, nk[1] + 0.012, nk[2] + 0.058, nk[0] + 0.016, nk[1] + 0.036, nk[2] + 0.07, 32 | 4 | 8 | 1 | 2); const P = g.pos; let cx = 0, cy = 0, cz = 0; for (let i = n0; i < g.n; i++) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; } const nn = g.n - n0; g.thin(n0, [cx / nn, cy / nn, cz / nn], null, 0.03); }
    g.e = [0, 0, 0, 0]; g.at(keep); return g; }
  // ---- the kit figure (round 1): a candidate's size and proportions, arms down, head a little bowed ----
  const n = lod ? 5 : 8, ln = 0.02 + 0.03 * hash(seed, 1), yy = o.pose === 'hang' ? y + 0.06 : y;
  _T.makeRotationY(yaw).setPosition(x, yy, z); _S.makeScale(1, 1, 0.74).premultiply(_T);
  g.at(_T).mat('rubber'); for (const k of [-1, 1]) g.drum([k * 0.085, 0, 0], 0.062 * s, 0.10, n, 0.058 * s, false);
  g.mat('enamel'); for (const k of [-1, 1]) { g.drum([k * 0.085, 0.10, 0], 0.058 * s, 0.38, n, 0.07 * s, false); g.drum([k * 0.088, 0.48, -0.005], 0.07 * s, 0.38, n, 0.088 * s, false); }
  g.at(_S).drum([0, 0.84, -ln * 0.2], 0.165 * s, 0.16, n + 2, 0.15 * s, false).drum([0, 1.0, -ln * 0.4], 0.15 * s, 0.22, n + 2, 0.19 * s, false).drum([0, 1.22, -ln * 0.7], 0.19 * s, 0.17, n + 2, 0.13 * s, true);
  g.at(_T); for (const k of [-1, 1]) { g.ball([k * 0.215 * s, 1.36, -ln * 0.8], 0.068 * s, n); g.tube([k * 0.225 * s, 1.34, -ln * 0.8], [k * 0.24 * s, 1.07, -ln * 0.5], 0.05 * s, n, 0, 0.044 * s); g.tube([k * 0.24 * s, 1.07, -ln * 0.5], [k * 0.235 * s, 0.80, -0.03], 0.042 * s, n, 2, 0.036 * s); }
  g.mat('rubber').drum([0, 1.39, -ln], 0.05, 0.07, n, 0.05, false);
  if (lit) { g.mat('lamp').glow(COL.amber, lod ? 60 : 70); const n0 = g.n; g.box(-0.018, 1.405, -ln - 0.062, 0.018, 1.432, -ln - 0.05, 16 | 4 | 8 | 1 | 2); thinAuto(g, n0); }
  g.mat('enamel').ball([0, 1.585, -ln * 1.4 - 0.01], 0.118 * s, lod ? 8 : 12, false, 1.12); g.mat('glass').box(-0.078 * s, 1.555, -ln * 1.4 - 0.135 * s, 0.078 * s, 1.63, -ln * 1.4 - 0.06, 63 & ~32);
  g.e = [0, 0, 0, 0]; g.at(keep); return g;
}
/** where a hanging unit's yoke is (over its feet's place y): the height of its shoulders */
export const YOKE = 1.44;
