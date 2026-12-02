// util.js: small time and motion helpers for the film. Everything here is a pure function (same input, same output).
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const remap = (t, a, b) => clamp((t - a) / (b - a));                    // 0 at a, 1 at b
export const ease = {
  linear: u => u,
  in: u => u * u * u, out: u => 1 - Math.pow(1 - u, 3),
  inOut: u => u * u * u * (u * (u * 6 - 15) + 10),                               // smootherstep: zero velocity and acceleration at both ends
  smooth: u => u * u * (3 - 2 * u),
  sine: u => 0.5 - 0.5 * Math.cos(Math.PI * u),
  outExpo: u => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u)),
  outBack: u => 1 + 2.2 * Math.pow(u - 1, 3) + 1.2 * Math.pow(u - 1, 2),       // slight overshoot
};
/** 0 before a, eased up to 1 at b. */
export const ramp = (t, a, b, e = ease.inOut) => e(remap(t, a, b));
/** 1 inside [a, b], with eased fades of length fi and fo. */
export const window_ = (t, a, b, fi = 0.5, fo = fi) => ramp(t, a, a + fi) * (1 - ramp(t, b - fo, b));

export function hash1(n) { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; }
/** Smooth 1D value noise in [-1, 1]; seed picks an independent stream. */
export function noise1(x, seed = 0) { const i = Math.floor(x), f = x - i, u = f * f * f * (f * (f * 6 - 15) + 10); return lerp(hash1(i * 7919 + seed * 104729), hash1((i + 1) * 7919 + seed * 104729), u) * 2 - 1; }
export function fbm1(x, seed = 0, oct = 3) { let a = 0.5, s = 0, n = 0; for (let o = 0; o < oct; o++) { s += a * noise1(x * (1 << o), seed + o * 31); n += a; a *= 0.5; } return s / n; }
/** Seeded generator for build-time variation (mulberry32). */
export function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Keyframe track. keys: [[time, value, easeName?], ...], value a number or an array. The ease named on a key shapes the move INTO that key. */
export function track(keys) {
  const K = keys.map(k => ({ t: k[0], v: k[1], e: ease[k[2] || 'inOut'] }));
  return t => {
    if (t <= K[0].t) return K[0].v; const last = K[K.length - 1]; if (t >= last.t) return last.v;
    let i = 1; while (K[i].t < t) i++;
    const a = K[i - 1], b = K[i], u = b.e((t - a.t) / (b.t - a.t));
    return Array.isArray(a.v) ? a.v.map((x, j) => lerp(x, b.v[j], u)) : lerp(a.v, b.v, u);
  };
}
/** Catmull-Rom path through points [[x,y,z], ...]; returns u in [0,1] -> [x,y,z], arc-length parameterised so speed is even. */
export function path(points, tension = 0.5) {
  const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), false, 'centripetal', tension); c.arcLengthDivisions = 400;
  const v = new THREE.Vector3(); return u => { c.getPointAt(clamp(u), v); return [v.x, v.y, v.z]; };
}
export const v3 = a => new THREE.Vector3(a[0], a[1], a[2]);
export const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _l = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _u2 = new THREE.Vector3(), _f = new THREE.Vector3(), _q = new THREE.Quaternion();
/** Pose a camera: position, look-at point, roll in radians, optional up vector (needed when looking straight down). Returns the distance from the camera to `focusOn` along the view axis (for lens.focus). */
export function aim(camera, pos, look, roll = 0, focusOn = look, up = null) {
  _p.set(pos[0], pos[1], pos[2]); _l.set(look[0], look[1], look[2]); if (up) _u2.set(up[0], up[1], up[2]).normalize(); _m.lookAt(_p, _l, up ? _u2 : _up); camera.position.copy(_p); camera.quaternion.setFromRotationMatrix(_m);
  if (roll) { _f.set(0, 0, 1); _q.setFromAxisAngle(_f, roll); camera.quaternion.multiply(_q); }
  _f.set(0, 0, -1).applyQuaternion(camera.quaternion); return Math.max(0.05, _l.set(focusOn[0], focusOn[1], focusOn[2]).sub(_p).dot(_f));
}
/** A very slight operator breathing for a camera on a fluid head: returns [dx, dy] look offsets in metres at 1 m, amount ~0.002-0.01. */
export function sway(t, amount = 0.004, seed = 0) { return [fbm1(t * 0.35, 11 + seed, 3) * amount, fbm1(t * 0.31, 23 + seed, 3) * amount]; }
