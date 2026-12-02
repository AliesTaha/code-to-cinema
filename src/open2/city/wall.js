// city/wall.js (v11 r3 open2, system `city`). THE WALL: a cliff of ten thousand slits of white light, 432 m long and 161 m high, and its two wings.
//
// ONE SKIN, AND EVERY WINDOW IN IT (bible, section 5 rule 2: a window far away is drawn IN the wall's own surface). The skin is one plane 2 cm before the cell's own
// outer face (z = WALL.z - 0.02), with the slit of HIS window cut out of it; its shader knows the cell it is in (i, k) and draws there, band-limited by the pixel's
// own footprint so that nothing shimmers at any distance:
//   * the pane (0.40 x 1.04 m): obscured glass in fifteen lights, lit from within (the cell scene's own pane picture, src/world/cell.js paneTexture: four panes in an
//     atlas, one to a cell by its hash, mirrored in half of them), radiance lightsAt().windows.radiance at its hottest part; 12 % are dark at random and HIS and the three
//     beside his are dark: a dark pane is frost in the moon with the night's sky on its outer face;
//   * the steel casing round it, the lattice of the fifteen lights, the drip sill and what the rain has drawn down the concrete under it (a dark run, rust at its ends);
//   * the precast panel the cell is cast in (3.0 x 4.2 m: its joints, its own tone, four tie holes, the board marks of a scanned set, the wet).
// Within NEAR metres of the lens the same windows are also REAL (windows.js: casing, lattice, pane, drops): the skin goes on drawing them under the real ones, so there
// is no step between the two as the lens climbs.
// The plinth with THE GATE and a portal for every file, the parapet, the stair core with the aircraft lamp: plinth.js.
import { WALL_CELLS } from '../towers/wallcells.js';      // v11 towers3:
import * as THREE from 'three';
import { WALL, HERO } from '../map.js';
import { LIGHT_GLSL } from './light.js';
import { O2U, HASH_GLSL } from './surface.js';

const VERT = /* glsl */`
attribute vec2 aWall;
varying vec2 vW; varying vec3 vP, vN; uniform vec3 uO2;
void main() { vW = aWall; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz - uO2; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** What a window is, as GLSL that the skin and the real windows share: where the casing, the lattice and the fifteen lights are in a window's own metres
 *  (l: from its centre, x along the wall, y up), each as a coverage of the pixel's footprint f (metres). */
export const WINDOW_GLSL = /* glsl */`
#define WBOX(d, f) clamp((d) / max(f, 1e-5) + 0.5, 0.0, 1.0)
float wLine(float d, float hw, float f) { return clamp((hw - abs(d)) / max(f, 1e-5) + 0.5, 0.0, 1.0) * min(1.0, 2.0 * hw / max(f, 1e-5) + 0.15); }
// x: the glass (the whole pane, lattice and all), y: the casing's steel round it, z: the lattice over the glass, w: the drip sill under the casing
vec4 wParts(vec2 l, vec2 f) {
  float pane = WBOX(0.200 - abs(l.x), f.x) * WBOX(0.520 - abs(l.y), f.y);
  float box = WBOX(0.245 - abs(l.x), f.x) * WBOX(0.565 - abs(l.y), f.y);
  float lat = max(wLine(abs(l.x) - 0.062, 0.0065, f.x), max(max(wLine(l.y + 0.3, 0.008, f.y), wLine(l.y + 0.1, 0.008, f.y)), max(wLine(l.y - 0.1, 0.008, f.y), wLine(l.y - 0.3, 0.008, f.y))));
  float sill = WBOX(0.285 - abs(l.x), f.x) * wLine(l.y + 0.590, 0.025, f.y);
  return vec4(pane, max(box - pane, 0.0), lat * pane, sill * (1.0 - box)); }
`;

/** Rain beads that hang on an upright face, as GLSL: a jittered grid of half-balls of water (2 to 6 mm). wallDrops(w (metres on the face), mask) -> the bead's own
 *  normal in the face's frame (x along it, y up, z out of it); mask 0..1 where a bead is. */
export const DROPS_GLSL = /* glsl */`
vec3 wallDrops(vec2 w, float dens, out float mask) { vec2 g = w * vec2(52.0, 44.0), id = floor(g), q = fract(g) - 0.5; float h = h21(id + 3.7), r = 0.07 + 0.17 * h21(id + 9.1) * h21(id + 2.9);
  vec2 dq = q - (vec2(h21(id + 1.3), h21(id + 5.9)) - 0.5) * 0.45; dq.y *= 0.86; float d = length(dq); mask = step(h, dens) * (1.0 - smoothstep(r - 0.035, r, d));
  return vec3(dq, sqrt(max(r * r - d * d, 0.0))) / max(r, 1e-4); }
`;

const FRAG = /* glsl */`
varying vec2 vW; varying vec3 vP, vN;
uniform vec3 uO2, uWin; uniform vec4 uHero;      // the hero's cell (i, k), and the first and last column of the row's dark panes
uniform vec4 uGrid;                               // floor0, top, pitchX, pitchY
uniform vec2 uCols;                               // the last column either way, and the x of the wall's two corners
uniform vec4 uNear; uniform float uNearW;         // the cells whose windows are also REAL (i0, i1, k0, k1), and 1 in a sub-frame in which they are drawn: their steel is then not drawn here
uniform float uTime;
uniform sampler2D tA, tAn, tAarm, tB, tPane, tNoise;
${WALL_CELLS.decl /* v11 towers3: */}
uniform highp sampler2D tCells; uniform ivec3 uCells;      // city/plan.js cellsTexture(): one texel a cell (R: its pane's level, 0 = its light is out; G, B, A: three numbers of its own); (first column, columns, floors)
${LIGHT_GLSL}
${HASH_GLSL}
${WINDOW_GLSL}
${DROPS_GLSL}
void main() {
  vec2 w = vW; vec3 Ng = normalize(vN), V = normalize(cameraPosition - uO2 - vP), T = normalize(cross(Ng, vec3(0.0, 1.0, 0.0))), B = vec3(0.0, 1.0, 0.0);
  vec2 f = max(vec2(length(vec2(dFdx(w.x), dFdy(w.x))), length(vec2(dFdx(w.y), dFdy(w.y)))), vec2(1e-5)); float fm = max(f.x, f.y);
  // ---- the cell this point is in ----
  float ci = floor(w.x / uGrid.z + 0.5), ck = floor((w.y - uGrid.x) / uGrid.w), y0 = w.y - (uGrid.x + ck * uGrid.w);
  vec2 l = vec2(w.x - ci * uGrid.z, y0 - 2.88);
  float band = step(uGrid.x, w.y) * step(w.y, uGrid.y), inCells = band * step(abs(ci), uCols.x + 0.5) * step(1.3, abs(abs(ci * uGrid.z) - uCols.y));
  vec4 cd = texelFetch(tCells, ivec2(clamp(int(ci) - uCells.x, 0, uCells.y - 1), clamp(int(ck), 0, uCells.z - 1)), 0); float hq = cd.g, hr = cd.b, hp = cd.a;
  float real = step(uNear.x - 0.5, ci) * step(ci, uNear.y + 0.5) * step(uNear.z - 0.5, ck) * step(ck, uNear.w + 0.5) * uNearW;
  vec4 wp = wParts(l, f) * inCells; wp.yzw *= 1.0 - real;
  // ---- the concrete: a scanned board-marked set, a second set of stains at another scale, each panel's own tone, the rain ----
  vec2 ua = w / 2.0; vec3 ta = texture2D(tA, ua).rgb, na = texture2D(tAn, ua).xyz * 2.0 - 1.0, arm = texture2D(tAarm, ua).rgb; float tb = dot(texture2D(tB, w / 6.7 + 0.31).rgb, vec3(0.3333)) / 0.27, tal = dot(ta, vec3(0.3333)) / 0.36;
  float n1 = texture2D(tNoise, vec2(w.x * 0.31, w.y * 0.011)).g, n2 = texture2D(tNoise, vec2(w.x * 1.7 + 0.5, w.y * 0.045)).b, n3 = texture2D(tNoise, w * 0.012).r, n4 = texture2D(tNoise, w * 0.11).a;
  float tone = 0.80 + 0.38 * hr * band + 0.26 * (n3 - 0.5);
  vec3 alb = vec3(0.172, 0.177, 0.188) * mix(vec3(tal), ta / 0.36, 0.3) * mix(1.0, tb, 0.5) * tone;
  // the rain: a few long runs down the face, a wet band under every floor joint, and under every window the run its sill has made, rusty at the casing's two corners
  float runs = smoothstep(0.52, 0.72, n1) * 0.6 + smoothstep(0.64, 0.86, n2) * 0.4;
  // (the band under a joint is broken along the wall: water finds its places; a straight wet line on every floor read as a ruled grid in the moon's glint)
  float weep = exp(-(uGrid.w - y0) / (0.16 + 0.75 * n4)) * band * 0.7 * smoothstep(0.42, 0.68, texture2D(tNoise, vec2(w.x * 0.37 + 0.11, ck * 0.173)).a);
  float under = step(l.y, -0.59) * exp(-max(-0.59 - l.y, 0.0) / (0.9 + 1.6 * hq)) * WBOX(0.30 + 0.05 * n4 - abs(l.x), f.x + 0.03) * inCells;
  float rustRun = step(l.y, -0.56) * exp(-max(-0.56 - l.y, 0.0) / (0.35 + 0.9 * hp)) * wLine(abs(l.x) - 0.235, 0.022 + 0.02 * n4, f.x) * inCells;
  float wet = clamp(0.22 + 0.55 * runs + 0.75 * under + weep, 0.0, 1.0);
  alb *= mix(1.0, 0.62, wet); alb = mix(alb, vec3(0.115, 0.050, 0.022), rustRun * 0.7);
  // lime that the rain has drawn out of the floor joints: pale threads down the face, each from the joint over it; soot in broad dark veils
  float n5 = texture2D(tNoise, vec2(w.x * 4.3 + 0.7, w.y * 0.05)).g, n6 = texture2D(tNoise, vec2(w.x * 0.83 + 0.2, w.y * 0.021 + 0.4)).r;
  float lime = smoothstep(0.62, 0.80, n5) * exp(-(uGrid.w - y0) / (0.7 + 2.2 * hq)) * band * (1.0 - under);
  alb = mix(alb, alb * 1.7 + 0.035, lime * 0.65); alb *= 1.0 - 0.38 * smoothstep(0.45, 0.8, n6);
  // panel joints (an open joint, dark and wet), tie holes
  float jx = wLine(abs(l.x) - 0.5 * uGrid.z, 0.011, f.x), jy = wLine(min(y0, uGrid.w - y0), 0.011, f.y), joint = max(jx, jy) * band;
  vec2 th = vec2(abs(l.x) - 0.95, abs(y0 - 2.1) - 1.45); float hole = (1.0 - smoothstep(0.016, 0.024 + fm, length(th))) * inCells * (1.0 - smoothstep(0.004, 0.03, fm));
  alb *= 1.0 - 0.78 * joint - 0.85 * hole;
  // relief: the set's own normal (far away it is noise: it would only sparkle)
  float nk = 1.0 - smoothstep(0.004, 0.05, fm); vec3 N = normalize(Ng + (T * na.x + B * na.y) * (0.9 * nk));
  float rough = clamp(mix(0.60, 0.30, wet) * (0.7 + 0.6 * arm.g), 0.08, 1.0);
  // close to the lens: the cement's own grain and blow-holes, and the rain's beads hanging on it
  float nearK = 1.0 - smoothstep(0.0012, 0.006, fm);
  if (nearK > 0.0) { float g1 = texture2D(tNoise, w * 3.7).b - 0.5, g2 = texture2D(tNoise, w * 13.0 + 0.3).g, pore = smoothstep(0.80, 0.92, texture2D(tNoise, w * 7.3 + 0.61).g) * smoothstep(0.45, 0.6, texture2D(tNoise, w * 1.9).a);
    float gx = texture2D(tNoise, w * 13.0 + 0.3 + vec2(0.004, 0.0)).g - g2, gy = texture2D(tNoise, w * 13.0 + 0.3 + vec2(0.0, 0.004)).g - g2;
    alb *= 1.0 + nearK * (0.24 * g1 + 0.18 * (g2 - 0.5)); alb *= 1.0 - 0.7 * pore * nearK; N = normalize(N - (T * gx + B * gy) * (2.2 * nearK)); rough = mix(rough, 0.75, pore * nearK);
    float dm; vec3 dn = wallDrops(w, 0.16 + 0.22 * wet, dm); dm *= nearK * (1.0 - clamp(wp.x + wp.y + wp.w, 0.0, 1.0)) * (1.0 - joint);
    N = normalize(mix(N, T * dn.x + B * dn.y + Ng * dn.z, dm)); rough = mix(rough, 0.05, dm); alb *= 1.0 - 0.12 * dm; }
  // ---- the window's steel (casing, lattice, sill): dark paint going to rust, wet ----
  float steel = clamp(wp.y + wp.z + wp.w, 0.0, 1.0); vec3 steelAlb = mix(vec3(0.030, 0.032, 0.036), vec3(0.16, 0.070, 0.030), smoothstep(0.35, 0.8, n4 + 0.3 * hp - 0.15));
  alb = mix(alb, steelAlb, steel); rough = mix(rough, 0.32, steel);
  // ---- the pane ----
  float mirror = step(0.5, hq); vec2 pu = vec2(l.x / 0.40 + 0.5, l.y / 1.04 + 0.5); pu.x = mix(pu.x, 1.0 - pu.x, mirror);
  float var = floor(hr * 4.0); vec2 pa = vec2((var + clamp(pu.x, 0.012, 0.988)) * 0.25, clamp(pu.y, 0.004, 0.996));
  vec3 pim = textureGrad(tPane, pa, vec2(dFdx(w.x) / 1.6, dFdx(w.y) / 1.04), vec2(dFdy(w.x) / 1.6, dFdy(w.y) / 1.04)).rgb;
  float dark = step(cd.r, 0.002);
  // (one tube in two hundred and fifty is failing: it dips, a pure function of the time)
  float fail = step(0.9965, hq) * (0.35 + 0.65 * step(0.42, fract(sin(floor(uTime * 13.0 + hp * 40.0) * 12.9898 + hp * 78.233) * 43758.5453)));
  float level = cd.r * (1.0 - fail * 0.8);
  float glass = wp.x * (1.0 - wp.z);
  vec3 emit = uWin * (level * 2.0) * pim * mix(vec3(1.0), vec3(1.04, 0.99, 0.93), hr * hr);
  ${WALL_CELLS.emit /* v11 towers3: (some cells warm, some floors warm, a few stutter: src/open2/towers/wallcells.js; not round his window, not the real windows) */}
  // a dark pane: frost in the moon (a pale diffuse body) under a smooth outer face
  alb = mix(alb, vec3(0.085, 0.092, 0.104) * (0.45 + 0.9 * pim.g), glass); rough = mix(rough, 0.10, glass);
  float occ = mix(0.55 + 0.45 * arm.r, 1.0, 1.0 - nk) * (1.0 - 0.5 * joint);
  vec3 spec; vec3 dif = cityLit(vP, N, V, alb, rough, 0.04, occ, 1.0, spec);
  vec3 R = reflect(-V, N); float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  vec3 env = citySky(R) * fr * (1.0 - rough) * (1.0 - rough) * uCityLevel;
  float eshare = glass * (1.0 - dark);
  vec3 col = (dif + spec + env) * (1.0 - 0.92 * eshare) + emit * glass;
  ${WALL_CELLS.wash /* v11 towers4: (the wall under a gallery's or a catwalk's soffit of light: src/open2/towers/wallface.js) */}
  gl_FragColor = vec4(col, 1.0 - eshare);
}`;

/** The skin's material (one for the face and the wings). `tex`: { A (board-marked set), B (stains), pane (atlas), noise }. */
export function wallMaterial(L, tex) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, fog: false, side: THREE.DoubleSide,
    uniforms: { ...L.uniforms, ...WALL_CELLS.uniforms /* v11 towers3: */, uO2: O2U, uWin: { value: new THREE.Vector3(0.84 * 30, 0.92 * 30, 30) }, uHero: { value: new THREE.Vector4(HERO.i, HERO.k, -3, 0) },
      uGrid: { value: new THREE.Vector4(WALL.floor0, WALL.top, WALL.pitchX, WALL.pitchY) }, uCols: { value: new THREE.Vector2(152, WALL.x1) }, uTime: { value: 0 }, uNear: { value: new THREE.Vector4(0, -1, 0, -1) }, uNearW: { value: 0 }, tCells: { value: tex.cells }, uCells: { value: new THREE.Vector3(tex.cellsInfo.i0, tex.cellsInfo.width, tex.cellsInfo.height) },
      tA: { value: tex.A.map }, tAn: { value: tex.A.normalMap }, tAarm: { value: tex.A.arm }, tB: { value: tex.B.map }, tPane: { value: tex.pane }, tNoise: { value: tex.noise } } });
}

/** A plane of the wall as a geometry: from (x0, y0) to (x1, y1) of the wall's own metres, standing at `at(u)` -> [x, z] with the outward normal n; aWall = (u, y). `hole`: [u0, y0, u1, y1]. */
function sheet(u0, u1, y0, y1, at, n, hole) {
  const sh = new THREE.Shape(); sh.moveTo(u0, y0); sh.lineTo(u1, y0); sh.lineTo(u1, y1); sh.lineTo(u0, y1); sh.closePath();
  if (hole) { const h = new THREE.Path(); h.moveTo(hole[0], hole[1]); h.lineTo(hole[0], hole[3]); h.lineTo(hole[2], hole[3]); h.lineTo(hole[2], hole[1]); h.closePath(); sh.holes.push(h); }
  const g = new THREE.ShapeGeometry(sh), p = g.attributes.position, aw = new Float32Array(p.count * 2), nn = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const u = p.getX(i), y = p.getY(i), q = at(u); aw[i * 2] = u; aw[i * 2 + 1] = y; p.setXYZ(i, q[0], y, q[1]); nn[i * 3] = n[0]; nn[i * 3 + 1] = 0; nn[i * 3 + 2] = n[1]; }
  g.setAttribute('aWall', new THREE.BufferAttribute(aw, 2)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.deleteAttribute('uv'); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}

/** The skin: the face (with his slit cut out of it) and the two wings. Returns { meshes, material, triangles }. */
export function createWallSkin(L, tex) {
  const mat = wallMaterial(L, tex), meshes = [], zs = WALL.z - 0.02, c = HERO.centre, hw = WALL.slit.w / 2, hh = WALL.slit.h / 2;
  // (the face begins at the plinth's top: behind the plinth there is no skin: the throats go in there)
  const face = new THREE.Mesh(sheet(WALL.x0, WALL.x1, WALL.plinth, WALL.parapet, u => [u, zs], [0, -1], [c[0] - hw, c[1] - hh, c[0] + hw, c[1] + hh]), mat);
  face.name = 'open2-city-skin'; face.castShadow = true; face.receiveShadow = false; meshes.push(face);
  // the wings: the wall goes on round its two ends and away from the yard (the cells go on with it: the same columns, counted on)
  const A = 0.87, len = 240; for (const sx of [-1, 1]) { const x0 = sx * WALL.x1, dx = sx * Math.cos(A), dz = -Math.sin(A);
    const g = sheet(sx > 0 ? WALL.x1 : -WALL.x1 - len, sx > 0 ? WALL.x1 + len : -WALL.x1, 0, WALL.parapet, u => { const d = Math.abs(u) - WALL.x1; return [x0 + dx * d, zs + dz * d]; }, [-sx * Math.sin(A) * 1, -Math.cos(A)]);
    const m = new THREE.Mesh(g, mat); m.name = 'open2-city-wing' + (sx > 0 ? 'L' : 'R'); m.castShadow = false; meshes.push(m); }
  let tris = 0; for (const m of meshes) tris += m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3;
  return { meshes, material: mat, triangles: tris };
}
