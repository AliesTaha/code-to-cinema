// plate/hardware.js (v11 r3 open2, system `plate`). THE STAMPED HALDEN TAG and THE BOLT HEADS of the plate's seam.
//
// THE TAG: a strip of galvanized sheet, 0.5 mm thick and 4.8 mm tall. 4 mm of it lie on the wall, riveted, left of and under the G's foot; the rest is bent out
// along an upright fold and stands 11 mm out of the wall, its face square to the lens of frame 0 and inside that frame's sharp slab: HALDEN, struck into it with
// the Register's own letters, reads from the wall outwards. The star's white light falls on its face (the star is 21 mm to its left); the arc is behind it.
// (map.js PLATE.tag puts the tag at v = -8.5 mm: that is under the bottom edge of frame 0, which ends at v = -4.3 mm at this distance. DECISIONS.md D3.)
// THE BOLTS: hex heads 17 mm across flats on a washer, 8 mm proud, 28 mm inside the plate's boundary (DECISIONS.md D1).
//   makeHardware({ env, envI, hw, extent, glyphs, K }) -> { group, pose(f, T), tag: { fold, tip, v, fixed }, textures, triangles, drawCalls }
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export const TAG = { v: [-0.0023, 0.0013], thick: 0.0005, fixed: [-0.0049, -0.0016], bendR: 0.0007, dir: [0.2, 0.98], flag: 0.0108, cap: 0.0024 };

/** the tag's face: colour (zinc, its spangle, white rust, dirt in the struck letters) and normal (the letters struck in, a rolled rim, each crystal tilted its own way) */
function tagMaps(glyphs, W = 2048, H = 682) {
  const Lm = TAG.flag, Hm = TAG.v[1] - TAG.v[0], px = W / Lm, hgt = new Float32Array(W * H), cid = new Float32Array(W * H), cap = TAG.cap, st = glyphs.strokesOf('HALDEN', cap), x0 = (Lm - st.width) / 2 + 0.0002, y0 = (Hm - cap) / 2;
  // the letters: struck 0.16 mm deep with a flat-nosed punch 0.42 mm wide; the metal they pushed aside stands up beside them
  const segs = st.segs.map(q => [(x0 + q[0]) * px, (y0 + q[1]) * px, (x0 + q[2]) * px, (y0 + q[3]) * px]), hwid = 0.00018 * px;
  const dist = new Float32Array(W * H).fill(1e9);
  for (const q of segs) { const xa = Math.max(0, Math.floor(Math.min(q[0], q[2]) - 3 * hwid)), xb = Math.min(W - 1, Math.ceil(Math.max(q[0], q[2]) + 3 * hwid)), ya = Math.max(0, Math.floor(Math.min(q[1], q[3]) - 3 * hwid)), yb = Math.min(H - 1, Math.ceil(Math.max(q[1], q[3]) + 3 * hwid)), vx = q[2] - q[0], vy = q[3] - q[1], l2 = vx * vx + vy * vy || 1e-9;
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const t = Math.min(1, Math.max(0, ((x - q[0]) * vx + (y - q[1]) * vy) / l2)), d = Math.hypot(x - q[0] - t * vx, y - q[1] - t * vy), k = y * W + x; if (d < dist[k]) dist[k] = d; } }
  // the spangle: zinc crystals, a jittered lattice of seeds
  const CS = 58, gx = Math.ceil(W / CS) + 2, gy = Math.ceil(H / CS) + 2, seeds = []; for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) seeds.push([(i - 0.5 + hash(i * 71 + j * 131 + 5)) * CS, (j - 0.5 + hash(i * 37 + j * 59 + 9)) * CS, hash(i * 13 + j * 17 + 3)]);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x, ci = Math.floor(x / CS) + 1, cj = Math.floor(y / CS) + 1; let best = 1e9, id = 0, second = 1e9;
      for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { if (i < 0 || j < 0 || i >= gx || j >= gy) continue; const s = seeds[j * gx + i], d = (x - s[0]) ** 2 + (y - s[1]) ** 2; if (d < best) { second = best; best = d; id = s[2]; } else if (d < second) second = d; }
      cid[k] = id + (Math.sqrt(second) - Math.sqrt(best) < 1.6 ? 2 : 0);      // (+2: on a crystal's border)
      const d = dist[k] / hwid, groove = d < 1 ? -1 : d < 1.35 ? -1 + (d - 1) / 0.35 * 1.25 : d < 2.3 ? 0.25 * (1 - (d - 1.35) / 0.95) : 0;      // in, a wall, the lifted rim
      const ex = Math.min(x, W - 1 - x) / px, ey = Math.min(y, H - 1 - y) / px, e = Math.min(ex, ey), rim = e < 0.00042 ? 0.5 * Math.sin(Math.PI * e / 0.00042) : 0;      // a rolled bead round the edge
      hgt[k] = groove * 0.00016 + rim * 0.00012; }
  const dc = new Uint8Array(W * H * 4), dn = new Uint8Array(W * H * 4), mpp = 1 / px;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x, o = k * 4, border = cid[k] >= 2, id = cid[k] - (border ? 2 : 0), d = dist[k] / hwid;
      const xl = hgt[y * W + Math.max(0, x - 1)], xr = hgt[y * W + Math.min(W - 1, x + 1)], yd = hgt[Math.max(0, y - 1) * W + x], yu = hgt[Math.min(H - 1, y + 1) * W + x];
      let nx = -(xr - xl) / (2 * mpp), ny = -(yu - yd) / (2 * mpp); const a = id * 6.2832 * 3, tilt = 0.075; nx += tilt * Math.cos(a) * (d > 2.3 ? 1 : 0.3); ny += tilt * Math.sin(a) * (d > 2.3 ? 1 : 0.3);
      nx += 0.04 * (hash(k * 3 + 1) - 0.5); ny += 0.04 * (hash(k * 3 + 2) - 0.5); const il = 1 / Math.hypot(nx, ny, 1);
      dn[o] = Math.round(255 * (0.5 + 0.5 * nx * il)); dn[o + 1] = Math.round(255 * (0.5 + 0.5 * ny * il)); dn[o + 2] = Math.round(255 * (0.5 + 0.5 * il)); dn[o + 3] = 255;
      let g = 0.70 + 0.18 * (id - 0.5) - (border ? 0.07 : 0); const speck = hash(k * 7 + 11); if (speck > 0.9975) g += 0.25;      // white rust
      if (d < 1.15) g *= 0.20 + 0.08 * hash(k + 5);      // dirt in the struck letters
      const grime = Math.max(0, 1 - Math.min(x, W - 1 - x, y, H - 1 - y) / (0.0007 * px)); g *= 1 - 0.35 * grime;
      dc[o] = Math.round(255 * Math.min(1, g * 0.97)); dc[o + 1] = Math.round(255 * Math.min(1, g)); dc[o + 2] = Math.round(255 * Math.min(1, g * 1.05)); dc[o + 3] = Math.round(255 * (d < 1.15 ? 0.55 : border ? 0.42 : 0.30 + 0.12 * id)); }      // (alpha: roughness)
  const mk = (d, srgb, name) => { const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.name = name; t.needsUpdate = true; return t; };
  const tc = mk(dc, true, 'open2-plate-tag'), tn = mk(dn, false, 'open2-plate-tag-normal');
  return { color: tc, normal: tn, W, H };
}
/** the strip: a ribbon swept along its profile in the (s, w) plane, from v0 to v1. uv: x along the profile (0 at the fold, 1 at the tip; negative on the riveted part), y up. */
function tagGeometry() { const T = TAG, prof = [], N = 10, a1 = Math.atan2(T.dir[1], T.dir[0]);
  prof.push([T.fixed[0], T.thick / 2, -1]); prof.push([T.fixed[1], T.thick / 2, -0.05]);
  for (let k = 1; k <= N; k++) { const a = a1 * k / N; prof.push([T.fixed[1] + T.bendR * Math.sin(a), T.thick / 2 + T.bendR * (1 - Math.cos(a)), k === N ? 0 : -0.04]); }
  const C = prof[prof.length - 1]; for (let k = 1; k <= 8; k++) prof.push([C[0] + T.dir[0] * T.flag * k / 8, C[1] + T.dir[1] * T.flag * k / 8, k / 8]);
  const pos = [], uv = [], nrm = [], idx = [], n = prof.length, nml = prof.map((p, i) => { const a = prof[Math.max(0, i - 1)], b = prof[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [-dy / l, dx / l]; });
  const strip = (side) => { const base = pos.length / 3; for (let i = 0; i < n; i++) for (const v of T.v) { const o = side * T.thick / 2; pos.push(prof[i][0] + nml[i][0] * o, v, prof[i][1] + nml[i][1] * o); nrm.push(nml[i][0] * side, 0, nml[i][1] * side); uv.push(side > 0 ? prof[i][2] : -2, (v - T.v[0]) / (T.v[1] - T.v[0])); }
    for (let i = 0; i < n - 1; i++) { const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3; if (side > 0) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); } };
  strip(1); strip(-1);
  // the cut edges (top, bottom, the two ends)
  for (const [vi, sgn] of [[0, -1], [1, 1]]) { const base = pos.length / 3; for (let i = 0; i < n; i++) for (const side of [1, -1]) { const o = side * T.thick / 2; pos.push(prof[i][0] + nml[i][0] * o, T.v[vi], prof[i][1] + nml[i][1] * o); nrm.push(0, sgn, 0); uv.push(-2, 0); }
    for (let i = 0; i < n - 1; i++) { const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3; if (sgn > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); } }
  for (const i of [0, n - 1]) { const base = pos.length / 3, s = i ? 1 : -1, tx = (prof[Math.min(n - 1, i + 1)][0] - prof[Math.max(0, i - 1)][0]), ty = (prof[Math.min(n - 1, i + 1)][1] - prof[Math.max(0, i - 1)][1]), l = Math.hypot(tx, ty);
    for (const v of T.v) for (const side of [1, -1]) { const o = side * T.thick / 2; pos.push(prof[i][0] + nml[i][0] * o, v, prof[i][1] + nml[i][1] * o); nrm.push(s * tx / l, 0, s * ty / l); uv.push(-2, 0); } idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return { g, fold: [C[0], C[1]], tip: [prof[n - 1][0], prof[n - 1][1]] }; }

export function makeHardware({ env, envI, hw, extent, glyphs, K }) {
  const group = new THREE.Group(); group.name = 'open2-plate-hardware'; let tris = 0, calls = 0; const textures = [];
  // ---- the tag ----
  const maps = tagMaps(glyphs), TG = tagGeometry(); textures.push(['plate-tag', maps.W, maps.H], ['plate-tag-normal', maps.W, maps.H]);
  const zinc = new THREE.MeshPhysicalMaterial({ color: 0xffffff, map: maps.color, normalMap: maps.normal, normalScale: new THREE.Vector2(1, 1), metalness: 0.66, roughness: 0.34, clearcoat: 0.9, clearcoatRoughness: 0.06, envMap: env || null, envMapIntensity: envI, side: THREE.DoubleSide });
  // (off the face (uv.x outside 0 .. 1) the map is not read: plain zinc; the map's alpha is its roughness)
  zinc.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `float onFace = step(0.0, vMapUv.x) * step(vMapUv.x, 1.0); vec4 tagC = texture2D(map, vMapUv); diffuseColor.rgb *= mix(vec3(0.60, 0.62, 0.65), tagC.rgb, onFace);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, tagC.a, onFace);')
      .replace('#include <normal_fragment_maps>', `if (onFace > 0.5) { vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2.0 - 1.0; mapN.xy *= normalScale; normal = normalize(tbn * mapN); }`); };
  zinc.customProgramCacheKey = () => 'open2-plate-tag-1';
  const tag = new THREE.Mesh(TG.g, zinc); tag.name = 'open2-plate-tag'; tag.castShadow = true; tag.receiveShadow = true; group.add(tag); tris += TG.g.index.count / 3; calls++;
  // its rivet: a domed head
  { const g = new THREE.SphereGeometry(0.00105, 24, 10, 0, 2 * Math.PI, 0, Math.PI / 2); g.rotateX(Math.PI / 2); g.scale(1, 1, 0.55); const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: 0x8d9198, metalness: 1, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env || null, envMapIntensity: envI }));
    m.position.set((TAG.fixed[0] + TAG.fixed[1]) / 2 - 0.0002, (TAG.v[0] + TAG.v[1]) / 2, TAG.thick); m.castShadow = true; m.name = 'open2-plate-tag-rivet'; group.add(m); tris += g.index.count / 3; calls++; }
  // ---- the bolts of the seam ----
  { const hex = new THREE.CylinderGeometry(0.0098, 0.0098, 0.0050, 6, 1), top = new THREE.CylinderGeometry(0.0088, 0.0098, 0.0012, 6, 1), wash = new THREE.CylinderGeometry(0.0112, 0.0112, 0.0018, 28, 1);
    hex.translate(0, 0.0018 + 0.0025, 0); top.translate(0, 0.0018 + 0.0050 + 0.0006, 0); wash.translate(0, 0.0009, 0); const g = mergeGeometries([wash, hex, top]); g.rotateX(Math.PI / 2);
    const at = []; for (let i = 0; i < 8; i++) for (const sx of [-1, 1]) at.push([sx * (hw - 0.028), extent.v[0] + 0.03 + 0.1914 * i]); for (let j = 1; j < 6; j++) for (const v of [extent.v[0] + 0.03, extent.v[1] - 0.03]) at.push([-(hw - 0.028) + 2 * (hw - 0.028) * j / 6, v]);
    const m = new THREE.MeshPhysicalMaterial({ color: 0x3f4247, metalness: 0.9, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.06, envMap: env || null, envMapIntensity: envI }), im = new THREE.InstancedMesh(g, m, at.length), M = new THREE.Matrix4();
    at.forEach((p, i) => { M.makeRotationZ(hash(i * 7 + 3) * 1.05); M.setPosition(p[0], p[1], 0); im.setMatrixAt(i, M); }); im.frustumCulled = false; im.castShadow = true; im.name = 'open2-plate-bolts'; group.add(im); tris += at.length * g.index.count / 3; calls++; }
  return { group, pose(f, T) {}, tag: { fold: TG.fold, tip: TG.tip, v: TAG.v, fixed: TAG.fixed }, textures, triangles: Math.round(tris), drawCalls: calls };
}
