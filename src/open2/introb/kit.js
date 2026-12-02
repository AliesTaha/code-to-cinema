// kit.js (v11 introB, the architect): the small tools of a path (pure numbers, no three: node tools load this file). The same ones as donutplan.js keeps (copied, so
// that plan.js does not import the file that imports it).
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, DEG = Math.PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], len = a => Math.hypot(a[0], a[1], a[2]);
export const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, smr = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
/** a cubic through keys in time whose slopes cannot overshoot (Fritsch-Carlson), or a key's own slope where it gives one: X, Y, M (per unit of X; undefined = found) -> x -> [y, dy/dx] */
export function hermite(X, Y, M) { const n = X.length, d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (() => { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); })();
  for (let i = 0; i < n - 1; i++) { if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], q = a * a + b * b; if (q > 9) { const t = 3 / Math.sqrt(q); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  for (let i = 0; i < n; i++) if (M && M[i] !== undefined) m[i] = M[i];
  return x => { if (x <= X[0]) return [Y[0] + m[0] * (x - X[0]), m[0]]; if (x >= X[n - 1]) return [Y[n - 1] + m[n - 1] * (x - X[n - 1]), m[n - 1]];
    let i = 0; while (X[i + 1] < x) i++; const h = X[i + 1] - X[i], u = (x - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return [(2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * m[i + 1],
      ((6 * u2 - 6 * u) * Y[i] + (3 * u2 - 4 * u + 1) * h * m[i] + (-6 * u2 + 6 * u) * Y[i + 1] + (3 * u2 - 2 * u) * h * m[i + 1]) / h]; }; }
/** one number through keys [[u, y]], the slope at the two ends if given */
export const track1 = (keys, m0, m1) => hermite(keys.map(k => k[0]), keys.map(k => k[1]), keys.map((k, i) => (i === 0 ? m0 : i === keys.length - 1 ? m1 : undefined)));
/** a path through points keyed in time: keys [[u, [x, y, z]]], v0 / v1: the velocity (per frame) at the two ends, if given -> u -> { p, v } */
export const track3 = (keys, v0, v1) => { const F = [0, 1, 2].map(c => hermite(keys.map(k => k[0]), keys.map(k => k[1][c]), keys.map((k, i) => (i === 0 && v0 ? v0[c] : i === keys.length - 1 && v1 ? v1[c] : undefined)))); return u => { const r = F.map(f => f(u)); return { p: r.map(q => q[0]), v: r.map(q => q[1]) }; }; };
