// wire/frame.js (v11 r3 open2, the `wire` system's own). EVERYTHING OF THE FENCES THAT IS NOT FABRIC: posts and their caps, the outriggers that carry the coil and
// their line wires, rails, tension wires, stays, the footing sill, the vehicle gate (two sliding leaves, their track, their posts, the drive's cabinet), the
// perimeter lamps' bodies (column, outreach, head, glass, a camera's dome, a junction box), the cables from lamp to lamp and the sensor cable tied to the fabric.
// All of it is plain geometry in O2 metres, merged into a few meshes; every vertex carries aK = (kind, seed, extra):
//   kind 0 galvanised steel   1 dark painted steel   2 concrete   3 a lamp's glass (it shines: radiance = the table's glow)   4 blade tape   5 rubber, plastic
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WIRE_COMMON, WIRE_WORLD, WIRE_LIGHT } from './glsl.js';
import { SHAKE_GLSL } from './weave.js';

const hsh = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 1, 0);
function tag(g, kind, seed = 0, extra = 0) { g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = kind; a[i * 3 + 1] = seed; a[i * 3 + 2] = extra; } g.setAttribute('aK', new THREE.BufferAttribute(a, 3)); return g; }
/** a collector of parts */
export function parts() { const list = []; const P = {
  list,
  box(w, h, d, x, y, z, kind, seed = 0, rot) { const g = new THREE.BoxGeometry(w, h, d); if (rot) g.applyMatrix4(_m.makeRotationFromEuler(new THREE.Euler(rot[0], rot[1], rot[2]))); g.translate(x, y, z); list.push(tag(g, kind, seed)); return P; },
  /** a rod from a to b */
  rod(a, b, r, sides, kind, seed = 0, r2 = r, capped = false) { _a.set(a[0], a[1], a[2]); _b.set(b[0], b[1], b[2]); const len = _a.distanceTo(_b), g = new THREE.CylinderGeometry(r2, r, len, sides, 1, !capped); _q.setFromUnitVectors(UP, _b.clone().sub(_a).normalize());
    g.applyMatrix4(_m.compose(_a.clone().add(_b).multiplyScalar(0.5), _q, _s)); list.push(tag(g, kind, seed)); return P; },
  ball(r, x, y, z, kind, seed = 0, sy = 1, ws = 10, hs = 6, half = false) { const g = new THREE.SphereGeometry(r, ws, hs, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI); g.scale(1, sy, 1); g.translate(x, y, z); list.push(tag(g, kind, seed)); return P; },
  /** a tube through points (a hanging cable, a bent arm) */
  tube(pts, r, sides, kind, seed = 0) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal'); list.push(tag(new THREE.TubeGeometry(c, Math.max(2, (pts.length - 1) * 2), r, sides, false), kind, seed)); return P; },
  add(g, kind, seed = 0) { list.push(tag(g, kind, seed)); return P; },
  mesh(mat, name) { if (!list.length) return null; const g = mergeGeometries(list, false); for (const x of list) x.dispose(); const m = new THREE.Mesh(g, mat); m.name = name; m.frustumCulled = false; return m; } }; return P; }

/** The material of everything here (and of the coil): one shader, the kind picks the skin. */
export function steelMaterial(U, o = {}) {
  return new THREE.ShaderMaterial({ uniforms: U, side: o.side ?? THREE.FrontSide, vertexShader: /* glsl */`${WIRE_COMMON}${SHAKE_GLSL}
    attribute vec3 aK; varying vec3 vWorld, vN, vK, vL;
    void main() { vec3 p = ${o.shake ? 'wShake(position)' : 'position'}; vL = position; vec4 wp = modelMatrix * vec4(p, 1.0); vWorld = wp.xyz; vN = mat3(modelMatrix) * normal; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`${WIRE_COMMON}${WIRE_WORLD}${WIRE_LIGHT}
    varying vec3 vWorld, vN, vK, vL;
    // the lens's blur disc at this fragment, in pixels (uLens: the aperture's radius x the frame's scale; 1 / the focus distance; gl_FragCoord.w is 1 / depth)
    float wCoc() { return uLens.x * abs(gl_FragCoord.w - uLens.y); }
    void main() { vec3 P = vWorld - uO2, V = normalize(cameraPosition - vWorld), N = normalize(vN); if (!gl_FrontFacing) N = -N; float kind = vK.x, seed = vK.y;
      vec3 q = vL + seed * 3.7; float run = wfbm3(vec3(q.x * 26.0, q.y * 1.6, q.z * 26.0)), fine = wfbm3(q * 140.0), mid = wfbm3(q * 17.0), big = wfbm3(q * 2.1);
      vec3 diff, f0; float rough, coat = 0.85, ao = 1.0; vec3 emit = vec3(0.0); float alpha = 1.0;
      if (kind < 0.5) {            // galvanised steel: spangle, grey bloom, rain runs, rust creeping up from the foot and out of every joint
        float rust = smoothstep(0.52, 0.80, mid * 0.6 + run * 0.5 + 0.35 * smoothstep(0.5, 0.0, P.y)) * 0.9, bloom = smoothstep(0.45, 0.70, big * 0.6 + fine * 0.4);
        vec3 zinc = vec3(0.56, 0.58, 0.61) * (0.70 + 0.30 * wh12(floor(q.xy * 55.0 + q.z * 31.0)));
        f0 = mix(zinc, vec3(0.045), max(rust, bloom * 0.75)); diff = mix(mix(vec3(0.05), vec3(0.30, 0.31, 0.32), bloom), vec3(0.19, 0.08, 0.03) * (0.6 + 0.8 * fine), rust) * 0.62;
        rough = mix(mix(0.34, 0.6, bloom), 0.8, rust) * (0.8 + 0.4 * run); N = normalize(N + (vec3(fine, mid, run) - 0.5) * 0.10);
      } else if (kind < 1.5) {     // dark paint over steel, chipped, wet
        float chip = smoothstep(0.66, 0.74, mid * 0.5 + fine * 0.5 + 0.25 * smoothstep(0.6, 0.0, P.y)); f0 = vec3(0.04); diff = mix(vec3(0.018, 0.019, 0.021), vec3(0.17, 0.075, 0.03), chip) * 0.65; rough = mix(0.28 + 0.2 * run, 0.8, chip); N = normalize(N + (vec3(mid, fine, run) - 0.5) * 0.05);
      } else if (kind < 2.5) {     // concrete, wet: dark, a film of water standing on what is level
        float lvl = smoothstep(0.75, 0.98, N.y) * smoothstep(0.35, 0.6, big); f0 = vec3(0.04); diff = vec3(0.20, 0.19, 0.175) * (0.5 + 0.6 * mid) * (0.6 + 0.4 * fine) * mix(0.62, 0.40, lvl); rough = mix(0.55, 0.06, lvl); coat = mix(0.5, 1.0, lvl); N = normalize(N + (vec3(fine, 0.5, mid) - 0.5) * 0.25 * (1.0 - lvl));
      } else if (kind < 3.5) {     // a lamp's glass: prismatic, shining (its radiance is the table's glow)
        float prism = 0.75 + 0.25 * sin(vL.x * 520.0) * sin(vL.z * 520.0); emit = uSpotGlow[0].rgb * prism * (0.55 + 0.45 * max(-N.y, 0.0)); f0 = vec3(0.04); diff = vec3(0.02); rough = 0.2; alpha = 0.0;
      } else if (kind < 4.5) {     // blade tape: bright zinc, a burr of light on its cut edges, wet. Far out of focus the blades hand over to the soft band (coil.js): they thin out here, sub-frame by sub-frame
        if (kind < 4.2) { float wg = smoothstep(4.0, 9.0, wCoc()); if (wg > 0.0 && fract(wh12(gl_FragCoord.xy) + uSubA) < wg) discard; }
        float edge = smoothstep(0.55, 1.0, abs(vK.y)); f0 = vec3(0.62, 0.64, 0.67) * (0.75 + 0.25 * wh11(floor(vK.z * 60.0))); diff = vec3(0.04); rough = mix(0.30, 0.16, edge); coat = 0.9; N = normalize(N + (vec3(fine, mid, run) - 0.5) * 0.22);
      } else {                     // rubber, plastic: black, wet
        f0 = vec3(0.04); diff = vec3(0.012); rough = 0.42 + 0.2 * mid; coat = 0.95; }
      vec3 dx = dFdx(N), dy = dFdy(N); float coc = wCoc(), nv = min(0.25 * (dot(dx, dx) + dot(dy, dy)) + 0.22 * smoothstep(3.0, 14.0, coc), 0.45); coat *= 1.0 - 0.8 * smoothstep(3.0, 14.0, coc);
      gl_FragColor = vec4(wireLight(P, N, V, diff, f0, rough, coat, ao, nv) + emit, alpha); }` });
}

/** One fence's steel. F: map.js WIRE.outer / inner; o: { zPost (the posts' axis: behind the fabric), x0, x1 (its whole run), near: [xa, xb] (where the lens sees it close), gate: [x0, x1], stays: [x, ...] } */
export function buildFence(F, o) {
  const A = parts(), z0 = o.zPost, H = F.h, cy = F.coil.y, cz = F.z, R = F.coil.d / 2, near = x => x > o.near[0] && x < o.near[1];
  const xs = []; for (let x = F.post0 + Math.ceil((o.x0 - F.post0) / F.postPitch) * F.postPitch; x <= o.x1; x += F.postPitch) if (!(x > o.gate[0] - 0.2 && x < o.gate[1] + 0.2)) xs.push(x);
  // the V the coil lies in: two flat bars from the post's head, tangent to the coil
  const vy = cy - R * Math.SQRT2, armL = R + 0.26, tipY = vy + armL * Math.SQRT1_2, tipZ = armL * Math.SQRT1_2;
  for (const x of xs) { const n = near(x), sd = hsh(Math.round(x * 10) + (F.z > 1 ? 977 : 0)), sides = n ? 14 : 6;
    A.rod([x, 0, z0], [x, H + 0.05, z0], 0.0445, sides, 0, sd);                                                      // the post
    if (n) { A.ball(0.050, x, H + 0.05, z0, 0, sd, 0.55, 12, 5, true);                                                // its cap
      A.rod([x, 0, z0], [x, 0.075, z0], 0.21, 16, 2, sd, 0.19, true);                                                 // its footing
      for (const yb of [0.32, H * 0.5, H - 0.22]) { A.rod([x, yb - 0.014, z0], [x, yb + 0.014, z0], 0.0485, 12, 0, sd + 0.3); A.box(0.03, 0.03, 0.022, x + 0.056, yb, z0, 0, sd + 0.6); A.rod([x + 0.045, yb, z0 - 0.02], [x + 0.045, yb, z0 + 0.02], 0.006, 6, 0, sd + 0.1, 0.006, true); }      // tension bands and their bolts
      A.box(0.10, 0.07, 0.10, x, H - 0.045, z0, 0, sd + 0.2); }                                                       // the rail's clamp
    else A.rod([x, 0, z0], [x, 0.07, z0], 0.20, 6, 2, sd, 0.19, true);
    for (const s of [-1, 1]) { A.box(0.042, armL, 0.007, x, vy + armL * Math.SQRT1_2 / 2 + 0.0, cz + s * tipZ / 2, 0, sd + 0.4 + s * 0.1, [s * Math.PI / 4, 0, 0]);      // the outrigger's two arms
      if (n) A.box(0.05, 0.012, 0.05, x, tipY, cz + s * tipZ, 0, sd); }
    if (n) A.box(0.06, 0.10, 0.012, x, vy + 0.02, cz, 0, sd + 0.7); A.rod([x, H + 0.03, z0], [x, vy + 0.03, cz], 0.02, 5, 0, sd); }
  // rails and wires: the top rail, the line wires on the outriggers (three to an arm), the tension wires through the fabric
  const xa = xs[0], xb = xs[xs.length - 1], spans = (r, y, z, kind, sides) => { for (let i = 0; i < xs.length - 1; i++) { const a = xs[i], b = xs[i + 1]; if (b - a > F.postPitch * 1.5) continue; A.rod([a, y, z], [b, y, z], r, near((a + b) / 2) ? sides : 3, kind, hsh(i * 31 + Math.round(y * 100))); } };
  spans(0.024, H - 0.045, z0, 0, 12);
  for (const s of [-1, 1]) for (const u of [0.42, 0.71, 1.0]) spans(0.0016, vy + armL * u * Math.SQRT1_2 + 0.004, cz + s * armL * u * Math.SQRT1_2, 0, 5);
  for (const y of o.tension) A.rod([o.x0, y, F.z + 0.004], [o.x1, y, F.z + 0.004], 0.002, 4, 0, y);
  // the footing sill under the fabric
  A.box(o.x1 - o.x0, 0.05, 0.26, (o.x0 + o.x1) / 2, 0.025, F.z + 0.04, 2, 0.5 + F.z);
  // stays: a strut from a strainer post's shoulder down to the sill, away from the hero panel
  for (const [x, dir] of o.stays) { A.rod([x, H * 0.62, z0 + 0.06], [x + dir * 2.5, 0.10, z0 + 0.06], 0.021, 10, 0, x); A.box(0.07, 0.07, 0.03, x, H * 0.62, z0 + 0.05, 0, x + 1); A.box(0.16, 0.05, 0.16, x + dir * 2.5, 0.06, z0 + 0.06, 2, x + 2); }
  // THE VEHICLE GATE: two sliding leaves, their posts, their track, the drive
  { const [g0, g1] = o.gate, gm = (g0 + g1) / 2, zl = F.z - 0.07, t = 0.03, lh = H - 0.12;
    for (const x of [g0 - 0.08, g1 + 0.08]) { A.box(0.16, H + 0.5, 0.16, x, (H + 0.5) / 2, z0 + 0.04, 1, x); A.box(0.22, 0.02, 0.22, x, H + 0.51, z0 + 0.04, 1, x + 1); A.box(0.34, 0.10, 0.34, x, 0.05, z0 + 0.04, 2, x + 2);
      A.box(0.10, 0.10, 0.24, x, H - 0.3, z0 - 0.08, 1, x + 3); A.rod([x - 0.03, H - 0.42, zl - 0.03], [x - 0.03, H - 0.3, zl - 0.03], 0.035, 10, 5, x, 0.035, true); A.rod([x + 0.03, H - 0.42, zl + 0.05], [x + 0.03, H - 0.3, zl + 0.05], 0.035, 10, 5, x + 1, 0.035, true); }      // guide rollers
    for (const [a, b] of [[g0 + 0.02, gm - 0.01], [gm + 0.01, g1 - 0.02]]) { const w = b - a, mx = (a + b) / 2;
      for (const y of [0.16, lh * 0.5, lh]) A.rod([a, y, zl], [b, y, zl], t, 8, 1, a + y); for (const x of [a, mx, b]) A.rod([x, 0.16, zl], [x, lh, zl], t, 8, 1, x); A.rod([a, 0.16, zl], [mx, lh * 0.5, zl], 0.018, 6, 1, a + 5); A.rod([b, 0.16, zl], [mx, lh * 0.5, zl], 0.018, 6, 1, a + 6);
      A.rod([a, lh * 0.5, zl], [mx, lh, zl], 0.018, 6, 1, a + 7); A.rod([b, lh * 0.5, zl], [mx, lh, zl], 0.018, 6, 1, a + 8);
      for (const x of [a + 0.35, b - 0.35]) { A.rod([x, 0.075, zl - 0.03], [x, 0.075, zl + 0.03], 0.062, 14, 0, x, 0.062, true); A.box(0.12, 0.10, 0.05, x, 0.12, zl, 1, x); } }      // the leaves' wheels
    A.box(g1 - g0 + 7.0, 0.012, 0.05, gm, 0.006, zl, 0, 3.3); A.box(g1 - g0 + 7.0, 0.004, 0.16, gm, 0.002, zl, 2, 3.9);                                                          // the track, let into the ground
    A.box(0.55, 1.05, 0.38, g1 + 0.75, 0.525, z0 + 0.45, 1, 7.7); A.box(0.6, 0.03, 0.44, g1 + 0.75, 1.065, z0 + 0.45, 1, 7.9); A.box(0.7, 0.12, 0.5, g1 + 0.75, 0.06, z0 + 0.45, 2, 8.1); }      // the drive's cabinet
  return { parts: A, posts: xs, vy, armL, tipY, tipZ };
}

/** The perimeter lamps' bodies (their light and their mist are `air`'s): map.js WIRE.lamps: the glass at `at`, the column's foot at `post`. */
export function buildLamps(lamps, A = parts()) {
  lamps.forEach((l, i) => { const [x, y, zg] = l.at, zp = l.post[2], sd = 0.37 + i;
    A.box(0.46, 0.22, 0.46, x, 0.11, zp, 2, sd); A.box(0.30, 0.022, 0.30, x, 0.231, zp, 1, sd); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A.rod([x + a * 0.115, 0.24, zp + b * 0.115], [x + a * 0.115, 0.285, zp + b * 0.115], 0.012, 6, 0, sd, 0.012, true);
    A.rod([x, 0.24, zp], [x, y + 0.22, zp], 0.085, 16, 1, sd, 0.052);                                              // the column, tapered
    A.box(0.11, 0.30, 0.012, x, 0.95, zp - 0.082, 1, sd + 0.2);                                                    // its door
    A.tube([[x, y + 0.20, zp], [x, y + 0.42, zp - 0.10], [x, y + 0.40, zp - 0.45], [x, y + 0.16, zg + 0.20]], 0.030, 10, 1, sd);      // the outreach
    A.box(0.25, 0.085, 0.56, x, y + 0.075, zg, 1, sd + 0.4); A.box(0.29, 0.03, 0.60, x, y + 0.035, zg, 1, sd + 0.5); A.box(0.19, 0.05, 0.16, x, y + 0.13, zg + 0.24, 1, sd + 0.6);      // the head, its skirt, its gear
    A.box(0.20, 0.028, 0.40, x, y + 0.006, zg - 0.02, 3, sd);                                                      // THE GLASS (it looks down)
    A.box(0.14, 0.20, 0.09, x, 1.55, zp + 0.10, 1, sd + 0.7); A.rod([x + 0.03, 0.24, zp + 0.10], [x + 0.03, 1.45, zp + 0.10], 0.011, 6, 5, sd);      // a junction box and its conduit
    A.rod([x, y - 0.75, zp - 0.07], [x, y - 0.75, zp - 0.30], 0.014, 6, 1, sd); A.ball(0.085, x, y - 0.80, zp - 0.30, 5, sd, 1.0, 14, 8); A.rod([x, y - 0.80, zp - 0.30], [x, y - 0.74, zp - 0.30], 0.095, 14, 1, sd, 0.06, true); });      // a camera's dome on a bracket
  // the cable from lamp to lamp: it hangs
  for (let i = 0; i < lamps.length - 1; i++) { const a = lamps[i], b = lamps[i + 1], pts = [], n = 16, zp = a.post[2] + 0.02; for (let k = 0; k <= n; k++) { const u = k / n, sag = 1.35 * 4 * u * (1 - u); pts.push([a.post[0] + (b.post[0] - a.post[0]) * u, a.at[1] - 0.25 - sag, zp + 0.05 * Math.sin(u * 3.0)]); } A.tube(pts, 0.011, 6, 5, i * 1.7); }
  return A;
}
