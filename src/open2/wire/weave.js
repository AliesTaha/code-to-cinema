// wire/weave.js (v11 r3 open2, the `wire` system's own). THE CHAIN LINK.
//
// A chain-link fabric is not a net: it is a row of PICKETS, each one wire wound as a flattened spiral (a zig-zag with a front run and a back run), each hooked
// through its two neighbours at every turn. So that is what is built where the lens comes close:
//
//   the lattice    nodes (the hooks) at D + h (m, n), m + n odd, h = mesh x sqrt(2) / 2 (35.36 mm for 50 mm mesh): the opening round D is THE DIAMOND, its corners
//                  70.7 mm apart, and the lens goes through its middle (map.js WIRE.diamond);
//   a picket       strip m, between the node columns m and m + 1: at every row a turn, left, right, left ...; the run that goes down to the right lies towards the
//                  lens (z - g), the run that comes back lies behind (z + g); a turn is an arc of radius RHO that goes round the neighbour's turn and 2 E past it:
//                  the two wires cross twice at every node and never touch (checked: the centre lines are never nearer than 3.2 mm, the wire is 3.0);
//   three finenesses  round D: 10-sided tubes with 9 rings in every turn (the lens hangs 0.40 to 0.30 m off for five frames and a wire is 8 to 21 pixels
//                  across), then 6-sided, then 4-sided with 3 rings a turn (a wire of 1 to 2 pixels); the same centre line in all three.
//   THE VEIL       everywhere else (and on the whole inner fence): a card, and the same two families of wires drawn IN its shader: the exact share of each pixel
//                  that the wires cover (the integral of the wires over the pixel's footprint, so it cannot shimmer: 19 m off, where a wire is a sixth of a pixel and an
//                  opening three pixels, it is a grey veil that still has its grain; when the openings fall under a pixel it is an even veil), lit as a wire is lit
//                  (a cylinder's sheen, the glint band under each lamp), with the drops' sparkle. Where the woven wire ends the tubes thin to nothing over 0.4 m
//                  while the veil's wires grow to full width: no edge.
import * as THREE from 'three';
import { WIRE_COMMON, WIRE_WORLD, WIRE_LIGHT } from './glsl.js';

export const WEAVE = { r: 0.0015, rho: 0.0034, e: 0.0016, g: 0.0017 };
const hsh = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export const hash2i = (a, b, s = 0) => hsh(Math.imul(a | 0, 73856093) ^ Math.imul(b | 0, 19349663) ^ Math.imul(s | 0, 83492791));

/** The lattice of a fence whose diamond is centred at D (x, y), in the plane z = D[2]. */
export function makeLattice(D, mesh, r = WEAVE.r) {
  const h = mesh * Math.SQRT2 / 2; let c = 0.0035, al = 0;
  for (let i = 0; i < 8; i++) { al = Math.atan2(h, h + 2 * c); c = WEAVE.e + WEAVE.rho * (1 / Math.sin(al) - 1); }      // the corner of the two straight runs lies c beyond the node: the turn's tip is E beyond it
  const L = { D, h, c, alpha: al, r, turn: Math.PI - 2 * al, tan: WEAVE.rho * Math.tan((Math.PI - 2 * al) / 2), seg: Math.hypot(h + 2 * c, h) };
  // the fabric is not a drawing: it bellies between its ties and no two hooks sit alike. A slow field (the same for a wire and for the drop that hangs from it),
  // nothing within 6 cm of the diamond (the lens goes through its middle), nothing where the woven wire hands over to the veil.
  L.warp = (x, y, win = 1) => { const dx = x - D[0], dy = y - D[1], rr = Math.hypot(dx, dy), w = win * Math.min(1, Math.max(0, (rr - 0.06) / 0.25));
    return [w * 0.0011 * Math.sin(x * 9.1 + y * 4.3 + 1.7), w * 0.0012 * Math.sin(x * 5.7 - y * 8.2 + 0.4), w * (0.0035 * Math.sin(x * 2.3 + 0.9) * Math.sin(y * 1.9 + 0.3) + 0.0012 * Math.sin(x * 11.0 + y * 7.0))]; };
  /** the hook (m, n) (m + n odd): where it really is: the lattice's node, a hair off (the same hair for both wires that meet there) */
  L.node = (m, n, win = 1) => { const x = D[0] + m * h, y = D[1] + n * h, w = L.warp(x, y, win), k = Math.hypot(m, n) < 2.5 ? 0 : 0.00045 * win; return [x + w[0] + k * (hash2i(m, n, 1) - 0.5) * 2, y + w[1] + k * (hash2i(m, n, 2) - 0.5) * 2, D[2] + w[2]]; };
  return L;
}

/** The centre line of one TURN of picket strip m at row n: from the middle of the run above it to the middle of the run below it.
 *  Returns points [{ p: [x, y, z], t: [tx, ty, tz], bend: 0 (straight) .. 1 (the tip), s: metres from the turn's tip (negative above) }], `na` segments in the arc. */
export function turnLine(L, m, n, na, win = 1) {
  const left = ((m + n) & 1) !== 0, sx = left ? -1 : 1, { h, c, alpha, tan, seg } = L, rho = WEAVE.rho, g = WEAVE.g;
  // the corner of this turn and of the turns above and below (the strip's own: they alternate left and right)
  const cor = (nn, isLeft) => { const N = L.node(isLeft ? m : m + 1, nn, win); return [N[0] + (isLeft ? -c : c), N[1], N[2]]; };
  const C = cor(n, left), A = cor(n + 1, !left), B = cor(n - 1, !left);
  // the run that goes down to the RIGHT lies towards the lens (z - g): above a left turn the wire comes down to the left (behind), below it it goes down to the right (in front)
  const zIn = left ? g : -g, zOut = -zIn, pts = [];
  const mid = (P, Q, z) => [(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2, (P[2] + Q[2]) / 2 + z];
  const din = [C[0] - A[0], C[1] - A[1]], lin = Math.hypot(din[0], din[1]), dout = [B[0] - C[0], B[1] - C[1]], lout = Math.hypot(dout[0], dout[1]); din[0] /= lin; din[1] /= lin; dout[0] /= lout; dout[1] /= lout;
  const half = Math.acos(Math.min(1, Math.max(-1, din[0] * dout[0] + din[1] * dout[1]))) / 2, tl = rho * Math.tan(half);      // the turn's real angle here (the hooks are a hair off the lattice)
  const P0 = mid(A, C, zIn), P4 = mid(C, B, zOut), S = [C[0] - din[0] * tl, C[1] - din[1] * tl], E = [C[0] + dout[0] * tl, C[1] + dout[1] * tl];
  // the arc's centre: on the bisector, inside the turn
  const bx = dout[0] - din[0], by = dout[1] - din[1], bl = Math.hypot(bx, by) || 1, cen = [C[0] + bx / bl * rho / Math.cos(half), C[1] + by / bl * rho / Math.cos(half)];
  const a0 = Math.atan2(S[1] - cen[1], S[0] - cen[0]); let a1 = Math.atan2(E[1] - cen[1], E[0] - cen[0]); let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
  const arcLen = Math.abs(da) * rho, sIn = Math.hypot(S[0] - P0[0], S[1] - P0[1]), sOut = Math.hypot(P4[0] - E[0], P4[1] - E[1]);
  const push = (x, y, z, tx, ty, tz, bend, s) => { const l = Math.hypot(tx, ty, tz) || 1; pts.push({ p: [x, y, z], t: [tx / l, ty / l, tz / l], bend, s }); };
  push(P0[0], P0[1], P0[2], din[0], din[1], 0, 0, -(arcLen / 2 + sIn));
  if (na >= 6) push(P0[0] + (S[0] - P0[0]) * 0.55, P0[1] + (S[1] - P0[1]) * 0.55, P0[2], din[0], din[1], 0, 0, -(arcLen / 2 + sIn * 0.45));
  for (let i = 0; i <= na; i++) { const u = i / na, a = a0 + da * u, zz = C[2] + zIn * Math.cos(Math.PI * u) * 1.0, dz = -zIn * Math.PI * Math.sin(Math.PI * u) / arcLen, sgn = Math.sign(da);
    // (z: + zIn at the arc's start, 0 at the tip, - zIn at its end; its slope is zero at both ends, so the straight runs are flat)
    push(cen[0] + rho * Math.cos(a), cen[1] + rho * Math.sin(a), zz, -Math.sin(a) * sgn, Math.cos(a) * sgn, dz, Math.sin(Math.PI * u), (u - 0.5) * arcLen); }
  if (na >= 6) push(E[0] + (P4[0] - E[0]) * 0.45, E[1] + (P4[1] - E[1]) * 0.45, P4[2], dout[0], dout[1], 0, 0, arcLen / 2 + sOut * 0.45);
  push(P4[0], P4[1], P4[2], dout[0], dout[1], 0, 0, arcLen / 2 + sOut);
  return { pts, left, tip: [cen[0] + rho * Math.cos(a0 + da / 2), cen[1] + rho * Math.sin(a0 + da / 2), C[2]], corner: C, len: arcLen + sIn + sOut, din, dout };
}

/** Woven wire for a set of turns. `units`: [[m, n], ...]; sides, na: the tube's sides and the arc's segments; scaleAt(x, y) -> the wire's radius as a share (the hand-over to the veil). */
export function buildWoven(L, units, sides, na, scaleAt, winAt) {
  const ringsPer = (na >= 6 ? 4 : 2) + na + 1, nv = units.length * ringsPer * (sides + 1), ni = units.length * (ringsPer - 1) * sides * 6;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), tan = new Float32Array(nv * 3), aw = new Float32Array(nv * 4), as = new Float32Array(nv), idx = new Uint32Array(ni); let v = 0, q = 0;
  for (const [m, n] of units) { const win = winAt ? winAt(m, n) : 1, T = turnLine(L, m, n, na, win), seed = hash2i(m, 7, 3), base = v, u0 = 4.0 - n * L.seg;      // (metres along the picket, growing downwards: one turn's skin runs on into the next)
    for (const P of T.pts) { const t = P.t, bl = Math.hypot(t[0] * t[2], t[1] * t[2], 1 - t[2] * t[2]) || 1, B = [-t[0] * t[2] / bl, -t[1] * t[2] / bl, (1 - t[2] * t[2]) / bl],      // B: the +z axis made square to the wire; N = B x t
        N = [B[1] * t[2] - B[2] * t[1], B[2] * t[0] - B[0] * t[2], B[0] * t[1] - B[1] * t[0]], r = L.r * (scaleAt ? scaleAt(P.p[0], P.p[1]) : 1);
      for (let k = 0; k <= sides; k++) { const a = 2 * Math.PI * k / sides, ca = Math.cos(a), sa = Math.sin(a), nx = ca * N[0] + sa * B[0], ny = ca * N[1] + sa * B[1], nz = ca * N[2] + sa * B[2];
        pos[v * 3] = P.p[0] + r * nx; pos[v * 3 + 1] = P.p[1] + r * ny; pos[v * 3 + 2] = P.p[2] + r * nz; nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz; tan[v * 3] = t[0]; tan[v * 3 + 1] = t[1]; tan[v * 3 + 2] = t[2];
        aw[v * 4] = u0 + P.s; aw[v * 4 + 1] = a; aw[v * 4 + 2] = P.bend; aw[v * 4 + 3] = seed; as[v] = r; v++; } }
    for (let i = 0; i < T.pts.length - 1; i++) for (let k = 0; k < sides; k++) { const a = base + i * (sides + 1) + k, b = a + sides + 1; idx[q++] = a; idx[q++] = a + 1; idx[q++] = b; idx[q++] = a + 1; idx[q++] = b + 1; idx[q++] = b; } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('aT', new THREE.BufferAttribute(tan, 3)); geo.setAttribute('aW', new THREE.BufferAttribute(aw, 4)); geo.setAttribute('aS', new THREE.BufferAttribute(as, 1));
  geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); return geo;
}

/** what every wire of the system shares on the vertex side: the tremor of the mesh as the fly goes through it (uShake: x, y of the diamond, the amplitude now (m), the phase now) */
export const SHAKE_GLSL = /* glsl */`
vec3 wShake(vec3 p) { if (uShake.z <= 0.0) return p; vec2 q = p.xy - uShake.xy; float d = length(q), w = exp(-d / 0.20) * uShake.z * sin(uShake.w - d * 30.0); return p + vec3(q / max(d, 1e-4) * 0.45, 0.9) * w; }
`;

/** The woven wire's own material: hot-dip galvanised steel, wet: spangle, white bloom, rust in the hooks, a film of water with fine drops in it. */
export function wovenMaterial(U) {
  return new THREE.ShaderMaterial({ uniforms: U, vertexShader: /* glsl */`${WIRE_COMMON}${SHAKE_GLSL}
    uniform float uLod; attribute vec4 aW; attribute vec3 aT; attribute float aS; varying vec3 vWorld, vN, vT; varying vec4 vW;
    // (uLod: 1 with the lens near the diamond, 0 from 5 m off: the tubes thin to nothing as the veil's wires grow: a wire a quarter of a pixel wide is the veil's work)
    void main() { vec3 p = wShake(position - normal * aS * (1.0 - uLod)); vec4 wp = modelMatrix * vec4(p, 1.0); vWorld = wp.xyz; vN = mat3(modelMatrix) * normal; vT = mat3(modelMatrix) * aT; vW = aW; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`${WIRE_COMMON}${WIRE_WORLD}${WIRE_LIGHT}
    varying vec3 vWorld, vN, vT; varying vec4 vW;
    void main() { vec3 P = vWorld - uO2, V = normalize(cameraPosition - vWorld), N = normalize(vN), T = normalize(vT), Bt = cross(N, T); float u = vW.x, phi = vW.y, bend = vW.z, seed = vW.w;
      // (the lens more than 1.7 m off: a wire is under two pixels and has no skin to show: plain wet zinc with rust in its hooks, and none of the noises)
      if (uThin > 0.5) { float rs = smoothstep(0.5, 1.0, bend) * 0.7; vec3 dxn = dFdx(N), dyn = dFdy(N); gl_FragColor = vec4(wireLight(P, N, V, mix(vec3(0.03), vec3(0.12, 0.05, 0.02), rs), mix(vec3(0.45, 0.47, 0.49), vec3(0.045), rs), mix(0.38, 0.8, rs), 0.85, 1.0 - 0.4 * rs, min(0.25 * (dot(dxn, dxn) + dot(dyn, dyn)), 0.30)), 1.0); return; }
      // the skin: millimetres along the wire and round it
      vec2 uv = vec2(u * 1000.0 + seed * 91.0, phi * 1.5 / 6.2832 * 9.42); vec3 q3 = vec3(uv.x * 0.22, cos(phi) * 1.5 * 0.9, sin(phi) * 1.5 * 0.9) + seed * 17.0;
      vec2 cell = floor(vec2(uv.x * 0.16 + 0.35 * wn2(uv * 0.5), phi * 0.95 + 0.4 * wn2(uv * 0.31 + 5.0))); float spangle = wh12(cell), fine = wfbm3(q3 * 2.3), bloom = smoothstep(0.56, 0.78, wfbm3(q3 * 0.42 + 3.1)), drawn = wn2(vec2(uv.x * 0.012, phi * 13.0 + seed * 40.0));
      // rust: in the hooks, where the zinc is rubbed through and the water sits, and in a few sores along the wire
      float rust = smoothstep(0.42, 0.95, bend + 0.9 * (wfbm3(q3 * 0.9 + 11.0) - 0.5) + 0.5 * (wh11(seed * 31.0 + floor(u * 18.04)) - 0.5)) * 0.95 + smoothstep(0.70, 0.80, wfbm3(q3 * 0.33 + 23.0)) * 0.8; rust = clamp(rust, 0.0, 1.0);
      // the water: a film over all of it, thick on the under side, and fine drops standing in it
      float under = smoothstep(0.2, -0.8, N.y), dn = wn3(q3 * 3.1 + 40.0), drops = smoothstep(0.66, 0.80, dn);
      vec3 gq = vec3(wn3(q3 * 3.1 + 40.0 + vec3(0.12, 0.0, 0.0)) - dn, wn3(q3 * 3.1 + 40.0 + vec3(0.0, 0.12, 0.0)) - dn, wn3(q3 * 3.1 + 40.0 + vec3(0.0, 0.0, 0.12)) - dn);
      N = normalize(N - (T * gq.x * 1.6 + Bt * (gq.z - gq.y) * 0.9) * drops * 2.2 + (T * (fine - 0.5) + Bt * (wfbm3(q3 * 2.3 + 9.0) - 0.5)) * 0.10 * (1.0 - drops) + (T * (wh12(cell + 7.3) - 0.5) + Bt * (wh12(cell + 3.9) - 0.5)) * 0.17 * (1.0 - bloom));
      vec3 zinc = vec3(0.60, 0.62, 0.65) * (0.50 + 0.50 * spangle), f0 = mix(zinc, vec3(0.045), max(rust, bloom * 0.7));
      vec3 diff = mix(mix(vec3(0.035, 0.037, 0.040), vec3(0.24, 0.25, 0.26), bloom), vec3(0.20, 0.085, 0.032) * (0.7 + 0.6 * fine), rust) * 0.62;
      float rough = mix(mix(0.21 + 0.30 * spangle + 0.10 * (drawn - 0.5), 0.62, bloom), 0.80, rust) * (1.0 - 0.35 * drops), coat = 0.75 + 0.25 * max(under, drops), ao = mix(1.0, 0.5, smoothstep(0.55, 1.0, bend) * (0.5 + 0.5 * cos(phi)) );
      vec3 dx = dFdx(N), dy = dFdy(N); float nv = min(0.25 * (dot(dx, dx) + dot(dy, dy)), 0.30);
      gl_FragColor = vec4(wireLight(P, N, V, diff, f0, rough, coat, ao, nv), 1.0); }` });
}

/** THE VEIL: a fence's whole fabric on one card, its wires drawn in the shader. U2: { uLat (Dx, Dy, h, r), uZone (x0, x1, yTop, band): where the woven wire is (x1 <= x0: nowhere) } */
export function veilMaterial(U, lat, zone) {
  return new THREE.ShaderMaterial({ uniforms: { ...U, uLat: { value: new THREE.Vector4(lat.D[0], lat.D[1], lat.h, lat.r) }, uZone: { value: new THREE.Vector4(zone ? zone.x0 : 1, zone ? zone.x1 : 0, zone ? zone.y1 : 0, zone ? zone.band : 1) } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: /* glsl */`${WIRE_COMMON}${SHAKE_GLSL} varying vec3 vWorld; varying vec2 vXY;
    void main() { vec3 p = wShake(position); vXY = position.xy; vec4 wp = modelMatrix * vec4(p, 1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`${WIRE_COMMON}${WIRE_WORLD}${WIRE_LIGHT}
    uniform vec4 uLat, uZone; uniform float uLod; varying vec3 vWorld; varying vec2 vXY;
    // the share of [x - w/2, x + w/2] that wires of half-width r, one every p, cover: the integral of the wires over the pixel's footprint
    float wInt(float x, float p, float r) { return floor(x / p) * 2.0 * r + clamp(fract(x / p) * p - (0.5 * p - r), 0.0, 2.0 * r); }
    float wCov(float x, float w, float p, float r) { return (wInt(x + 0.5 * w, p, r) - wInt(x - 0.5 * w, p, r)) / w; }
    // a wire's sheen, seen from too far to see its roundness: what a wet zinc cylinder along ax sends to the eye from a light at L, averaged over its width
    vec3 wCyl(vec3 ax, vec3 L, vec3 V, vec3 E) { float aL = dot(ax, L), sTL = sqrt(max(1.0 - aL * aL, 0.0)); vec3 H = normalize(L + V); float aH = dot(ax, H);
      return E * sTL * (vec3(0.05) * 0.5 * 0.318 + vec3(0.55, 0.57, 0.60) * 0.42 * exp(-aH * aH / 0.035) + vec3(0.9) * 0.05 * exp(-aH * aH / 0.004)); }
    void main() { vec3 P = vWorld - uO2, V = normalize(cameraPosition - vWorld); vec2 g = vXY - uLat.xy; float p = uLat.z * 1.41421356, r = uLat.w;
      // where the woven wire is, the veil's wires are thinned away (the tubes grow as these go)
      float inside = uZone.y > uZone.x ? clamp(min(min(vXY.x - uZone.x, uZone.y - vXY.x), uZone.z - vXY.y) / uZone.w, 0.0, 1.0) : 0.0; r *= 1.0 - inside * inside * (3.0 - 2.0 * inside) * uLod; if (r < 1e-5) discard;
      float a = (g.x + g.y) * 0.70710678, b = (g.x - g.y) * 0.70710678;      // across the two families: a wire wherever a / p (or b / p) is a whole number and a half
      float wa = 1.5 * max(length(vec2(dFdx(a), dFdy(a))), 1e-6), wb = 1.5 * max(length(vec2(dFdx(b), dFdy(b))), 1e-6);      // (a pixel and a half: an opening of three pixels keeps its grain and does not crawl)
      float ca = wCov(a, wa, p, r), cb = wCov(b, wb, p, r);
      float cov = ca + cb - ca * cb;
      // THE DROPS: one under every hook. Too small to see, each is a lens: it shows every lamp beyond the fabric as a point (and, weaker, mirrors the lamps on this side)
      vec2 nc = vec2(a, b) / p, id = floor(nc), nf = (fract(nc) - 0.5) * p; float hn = wh12(id + 3.1), rho2 = step(hn, 0.82) * (0.25 + 2.0 * hn * hn) * 5.3e-6, wpx = 0.5 * (wa + wb) / 1.5, sg = max(0.62 * wpx, 0.0022);
      float kern = mix(exp(-dot(nf, nf) / (2.0 * sg * sg)) / (6.2832 * sg * sg), 0.82 / (p * p), smoothstep(0.45 * p, 1.4 * p, wpx)) * (1.0 - inside * uLod); vec3 spark = vec3(0.0);
      vec3 a1 = vec3(0.70710678, -0.70710678, 0.0), a2 = vec3(0.70710678, 0.70710678, 0.0), c1 = vec3(0.0), c2 = vec3(0.0);
      vec3 amb = mix(uGroundE, uSkyE, 0.6) * 0.27; c1 += amb; c2 += amb;
      { vec3 E = uMoonE * wMoonShadow(P); c1 += 1.35 * wCyl(a1, uMoonTo, V, E); c2 += 1.35 * wCyl(a2, uMoonTo, V, E); spark += E * 0.0075 * rho2; }
      for (int i = 0; i < NS; i++) { if (i >= uNSpot) break; vec3 Lv = uSpotPos[i].xyz - P; float d2 = dot(Lv, Lv); if (d2 > uSpotPos[i].w * uSpotPos[i].w) continue; float dl = sqrt(d2); vec3 L = Lv / dl; float sp = smoothstep(uSpotDir[i].w, uSpotCol[i].w, dot(-L, uSpotDir[i].xyz)); if (sp <= 0.0) continue;
        float q4 = dl / uSpotPos[i].w, rw = clamp(1.0 - q4 * q4 * q4 * q4, 0.0, 1.0); vec3 E = uSpotCol[i].rgb * (sp * rw * rw / max(d2, 0.01)); c1 += 0.88 * wCyl(a1, L, V, E); c2 += 0.88 * wCyl(a2, L, V, E);
        spark += E * rho2 * (0.0075 + (L.z * V.z < 0.0 ? 3.8 * smoothstep(0.12, 0.45, dot(-V, L)) : 0.0)); }
      vec3 col = (c1 * ca + c2 * cb * (1.0 - ca)) + 0.5 * spark * kern; if (cov < 0.002 && dot(col, vec3(1.0)) < 0.002) discard;
      gl_FragColor = vec4(col, cov); }` });
}
