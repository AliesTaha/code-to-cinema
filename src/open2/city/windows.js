// city/windows.js (v11 r3 open2, system `city`). THE WINDOWS THE LENS COMES NEAR, REAL; and HIS WINDOW FROM OUTSIDE.
//   Every window of the wall is drawn in the skin (wall.js). The 154 of them round the lens's climb (columns -5 .. 5, floors 0 .. 13) are ALSO made of steel: the casing
//   that stands 5.5 cm proud of the concrete, the lattice of the fifteen lights before the glass, the drip sill, four lugs with their bolts: exactly where the skin
//   draws them, so that there is nothing to see when the real ones come in. They come in by the lens's distance from the wall (40 to 30 m), spread over the
//   sub-frames (dim 141); in a sub-frame in which they are drawn the skin leaves its own drawn steel out (wall.js uNear, uNearW). The glass stays the skin's.
//   HIS WINDOW (map.js HERO: cell (0, 9)): the skin has his slit cut out of it; the bars, the flats and the frame behind are the cell's own (src/world/cell.js). Here:
//   the pane's OUTER face, in the cell's own pane plane (z = HERO.paneZ): fourteen lights of obscured glass, frost in the moon, wet, beaded, dirty at the bars, and
//   ONE LIGHT GONE (HERO.light: the middle column, the fourth row): a hole with three shards left in its lower corners; the lens goes through it 32 mm under its upper
//   bar. It is there from the first frame the wall is seen. Its casing casts no shadow (nothing but the skin may shape the moon that goes into his room: bible, section 7).
//   Rain beads hang under the sills, the casings and the lattice bars of the windows round his (they are seen from 0.5 m).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WALL, HERO, windowCentre } from '../map.js';
import { LIGHT_GLSL } from './light.js';
import { O2U, HASH_GLSL } from './surface.js';
import { WINDOW_GLSL, DROPS_GLSL } from './wall.js';

export const NEAR = { i0: -5, i1: 5, k0: 0, k1: 13, far: 40, near: 30 };
const ZS = WALL.z - 0.02, box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const flat = gs => mergeGeometries(gs.map(g => { const c = g.index ? g.toNonIndexed() : g; c.deleteAttribute('uv'); return c; }));
/** One window's steel in its own metres (x along the wall, y up, z out of the skin: negative is towards the yard). */
function steelUnit() {
  const g = [];
  for (const sx of [-1, 1]) g.push(box(0.045, 1.13, 0.055, sx * 0.2225, 0, -0.0275));
  g.push(box(0.40, 0.045, 0.055, 0, 0.5425, -0.0275), box(0.40, 0.045, 0.055, 0, -0.5425, -0.0275));
  for (const sx of [-1, 1]) g.push(box(0.013, 1.04, 0.012, sx * 0.062, 0, -0.021));
  for (const y of [-0.3, -0.1, 0.1, 0.3]) g.push(box(0.40, 0.016, 0.012, 0, y, -0.021));
  { const s = box(0.57, 0.022, 0.085, 0, -0.59, -0.0425), p = s.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < -0.05) p.setY(i, p.getY(i) - 0.018); s.computeVertexNormals(); g.push(s); }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.push(box(0.05, 0.06, 0.012, sx * 0.272, sy * 0.40, -0.006)); const b = new THREE.CylinderGeometry(0.009, 0.009, 0.010, 8); b.rotateX(Math.PI / 2); b.translate(sx * 0.274, sy * 0.40, -0.016); g.push(b); }
  return flat(g);
}

const PANE_VERT = /* glsl */`attribute float aClear; varying vec2 vL; varying vec3 vP; varying float vClear; uniform vec3 uO2, uAt;
void main() { vClear = aClear; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz - uO2; vL = vP.xy - uAt.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const PANE_FRAG = /* glsl */`
varying vec2 vL; varying vec3 vP; varying float vClear; uniform vec3 uO2; uniform vec4 uHole; uniform float uNearW; uniform sampler2D tPane, tNoise;
${LIGHT_GLSL}
${HASH_GLSL}
${WINDOW_GLSL}
${DROPS_GLSL}
void main() {
  vec2 l = vL; if (vClear < 0.5 && l.x > uHole.x && l.x < uHole.z && l.y > uHole.y && l.y < uHole.w) discard;
  vec2 f = max(vec2(length(vec2(dFdx(l.x), dFdy(l.x))), length(vec2(dFdx(l.y), dFdy(l.y)))), vec2(1e-5)); float fm = max(f.x, f.y);
  vec3 Ng = vec3(0.0, 0.0, -1.0), T = vec3(1.0, 0.0, 0.0), B = vec3(0.0, 1.0, 0.0), V = normalize(cameraPosition - uO2 - vP);
  vec3 pim = texture2D(tPane, vec2(clamp(l.x / 0.40 + 0.5, 0.012, 0.988) * 0.25, clamp(l.y / 1.04 + 0.5, 0.004, 0.996))).rgb;
  vec4 wp = wParts(l, f); float lat = wp.z * (1.0 - uNearW) * (1.0 - vClear);
  // frost in the moon: a pale body, dirty where the pane's own picture has its dirt; the glass's own unevenness; the rain on it
  float n = texture2D(tNoise, l * 2.3 + 0.2).g, n2 = texture2D(tNoise, l * 9.0).b;
  vec3 alb = vec3(0.085, 0.092, 0.104) * (0.45 + 0.9 * pim.g) * (0.9 + 0.2 * n2); float rough = 0.10 + 0.10 * n;      // (his light is out: the frost is dark, a little of the moon in it; the same numbers as the skin's dark panes)
  // the hole's edge: a hand's width of the pane round it is cracked clear of its frost (darker, glassier)
  vec2 hc = vec2(0.5 * (uHole.x + uHole.z), 0.5 * (uHole.y + uHole.w)), hh = vec2(0.5 * (uHole.z - uHole.x), 0.5 * (uHole.w - uHole.y)); float de = max(abs(l.x - hc.x) - hh.x, abs(l.y - hc.y) - hh.y);
  float clear = vClear;                                             // (the shards: clear glass, dark, a mirror at a glance)
  alb *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.006, de)) * step(0.0, de);      // the putty line round the empty light
  alb = mix(alb, vec3(0.012, 0.014, 0.018), clear); rough = mix(rough, 0.03, clear);
  vec3 N = normalize(Ng + (T * (n - 0.5) + B * (n2 - 0.5)) * 0.05);
  float nearK = 1.0 - smoothstep(0.0012, 0.006, fm);
  if (nearK > 0.0) { float dm; vec3 dn = wallDrops(l * 1.15 + 3.1, 0.42, dm); dm *= nearK * (1.0 - lat); N = normalize(mix(N, T * dn.x + B * dn.y + Ng * dn.z, dm)); rough = mix(rough, 0.035, dm); alb *= 1.0 - 0.4 * dm;
    // runs: where a bead has gone down the pane it has washed a track through the dirt
    float tr = smoothstep(0.75, 0.9, texture2D(tNoise, vec2(l.x * 5.0, l.y * 0.35 + 0.1)).g) * nearK; alb *= 1.0 + 0.25 * tr; rough = mix(rough, 0.05, tr * 0.6); }
  vec3 steelAlb = vec3(0.032, 0.034, 0.038); alb = mix(alb, steelAlb, lat); rough = mix(rough, 0.32, lat);
  vec3 spec; vec3 dif = cityLit(vP, N, V, alb, rough, 0.045, 1.0, 1.0, spec);
  vec3 R = reflect(-V, N); float fr = 0.045 + 0.955 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  gl_FragColor = vec4(dif + spec + citySky(R) * fr * (1.0 - rough) * (1.0 - rough) * uCityLevel, 1.0);
}`;
const BEAD_FRAG = /* glsl */`
varying vec3 vP, vN; uniform vec3 uO2;
${LIGHT_GLSL}
void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - uO2 - vP), spec; cityLit(vP, N, V, vec3(0.0), 0.035, 0.03, 1.0, 1.0, spec);
  float fr = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 4.0); vec3 R = reflect(-V, N), Rr = refract(-V, N, 0.75);
  // a bead of water: what is behind it upside down in its body (the night's own radiance along the bent ray), the sky and the lamps on its skin
  vec3 col = citySky(vec3(Rr.x, -Rr.y, Rr.z)) * 0.55 * uCityLevel + citySky(R) * fr * uCityLevel + spec;
  gl_FragColor = vec4(col, 1.0); }`;

/** @returns { group, hero (his pane: always there), update(camZ, rand) -> 1 if the real windows are drawn in this sub-frame, triangles, drawCalls, near: NEAR } */
export function createWindows(L, tex, steelMat) {
  const group = new THREE.Group(); group.name = 'open2-city-windows'; const near = new THREE.Group(); near.name = 'open2-city-windows-near'; group.add(near); let tris = 0;
  // ---- the steel of the near windows (his own among them) ----
  const unit = steelUnit(), cells = []; for (let k = NEAR.k0; k <= NEAR.k1; k++) for (let i = NEAR.i0; i <= NEAR.i1; i++) cells.push([i, k]);
  const M = new THREE.Matrix4(), mk = (list, cast) => { const im = new THREE.InstancedMesh(unit, steelMat, list.length); list.forEach(([i, k], n) => { const c = windowCentre(i, k); im.setMatrixAt(n, M.makeTranslation(c[0], c[1], ZS)); }); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.castShadow = cast; near.add(im); tris += list.length * unit.attributes.position.count / 3; return im; };
  mk(cells.filter(([i, k]) => !(i === HERO.i && k === HERO.k)), true).name = 'open2-city-window-steel'; mk([[HERO.i, HERO.k]], false).name = 'open2-city-hero-steel';
  // ---- his pane's outer face ----
  const c = HERO.centre, Lh = HERO.light, hole = [-0.0555, 0.108, 0.0555, 0.292];
  const pg = new THREE.PlaneGeometry(0.40, 1.04); pg.rotateY(Math.PI); pg.translate(c[0], c[1], HERO.paneZ); { const a = new Float32Array(pg.attributes.position.count); pg.setAttribute('aClear', new THREE.BufferAttribute(a, 1)); }
  // three shards left in the hole's lower corners and up its right edge (2 to 4 cm; the lens passes 12 cm over them)
  const tri = pts => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(p => [c[0] + p[0], c[1] + p[1], HERO.paneZ - 0.0005]), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, -1, 0, 0, -1, 0, 0, -1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); g.setAttribute('aClear', new THREE.Float32BufferAttribute([1, 1, 1], 1)); return g; };
  const shards = [tri([[hole[0], hole[1]], [hole[0], hole[1] + 0.041], [hole[0] + 0.027, hole[1]]]), tri([[hole[2], hole[1]], [hole[2] - 0.034, hole[1]], [hole[2], hole[1] + 0.022]]), tri([[hole[0], hole[1] + 0.062], [hole[0], hole[1] + 0.105], [hole[0] + 0.011, hole[1] + 0.078]])];
  const pgeo = mergeGeometries([pg.toNonIndexed(), ...shards]);
  // (it is seen from OUTSIDE only: the cell's own pane lies in this very plane and looks into the room: two faces in one plane seen from one side would fight)
  const paneMat = new THREE.ShaderMaterial({ vertexShader: PANE_VERT, fragmentShader: PANE_FRAG, fog: false, side: THREE.FrontSide,
    uniforms: { ...L.uniforms, uO2: O2U, uAt: { value: new THREE.Vector3(c[0], c[1], c[2]) }, uHole: { value: new THREE.Vector4(hole[0], hole[1], hole[2], hole[3]) }, uNearW: { value: 0 }, tPane: { value: tex.pane }, tNoise: { value: tex.noise } } });
  const hero = new THREE.Mesh(pgeo, paneMat); hero.name = 'open2-city-hero-pane'; hero.castShadow = false; hero.frustumCulled = false; group.add(hero); tris += 5;
  // ---- rain beads under the sills, the casings and the lattice bars of the windows round his ----
  { const rnd = (() => { let s = 90210; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; })(), P = [];
    for (let k = HERO.k - 2; k <= HERO.k + 2; k++) for (let i = -2; i <= 2; i++) { const w = windowCentre(i, k), put = (x, y, z, r) => P.push([w[0] + x, w[1] + y - r * 0.8, ZS + z, r]);
      for (let n = 0; n < 9; n++) put((rnd() - 0.5) * 0.54, -0.619, -0.082 + rnd() * 0.006, 0.0022 + 0.0022 * rnd());            // the sill's outer lip
      for (let n = 0; n < 5; n++) put((rnd() - 0.5) * 0.44, -0.565, -0.05 + rnd() * 0.04, 0.0018 + 0.0018 * rnd());             // under the casing
      for (const y of [-0.3, -0.1, 0.1, 0.3]) for (let n = 0; n < 3; n++) put((rnd() - 0.5) * 0.36, y - 0.008, -0.024 + rnd() * 0.005, 0.0015 + 0.0015 * rnd());      // under each lattice bar
    }
    const bg = new THREE.SphereGeometry(1, 10, 8); bg.scale(1, 1.25, 1); const bm = new THREE.ShaderMaterial({ fog: false, uniforms: { ...L.uniforms, uO2: O2U },
      vertexShader: /* glsl */`varying vec3 vP, vN; uniform vec3 uO2; void main() { vec4 p = instanceMatrix * vec4(position, 1.0); vec4 w = modelMatrix * p; vP = w.xyz - uO2; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * p; }`, fragmentShader: BEAD_FRAG });
    const im = new THREE.InstancedMesh(bg, bm, P.length), S = new THREE.Vector3(), Q = new THREE.Quaternion(), T = new THREE.Vector3(); P.forEach((p, n) => im.setMatrixAt(n, M.compose(T.set(p[0], p[1], p[2]), Q, S.setScalar(p[3])))); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.name = 'open2-city-beads'; near.add(im); tris += P.length * 144; }
  near.visible = false;
  const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  return { group, near, hero, paneMat, triangles: Math.round(tris), drawCalls: 4, cells: [NEAR.i0, NEAR.i1, NEAR.k0, NEAR.k1],
    update(camZ, rand) { const w = 1 - sm((WALL.z - camZ - NEAR.near) / (NEAR.far - NEAR.near)), on = rand < w; near.visible = on; paneMat.uniforms.uNearW.value = on ? 1 : 0; return on ? 1 : 0; } };
}
