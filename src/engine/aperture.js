// aperture.js (v11 jaw jawlens): THE APERTURE AS CELLS.
//
// A frame is the mean of N sub-frames, each seen through ONE point of the lens aperture. A lamp out of focus is then N copies of itself (ghosts), one for each
// point, and the engine closes the gaps between them with a small blur of every sub-frame (engine.js ACC_FRAG). A round blur of a few taps leaves a rosette:
// round blobs on an uneven set of points, a lumpy outline, a mottled inside.
//
// Here the aperture is cut into N cells, one round each point, that TILE it: every place of the aperture belongs to exactly one cell. A sub-frame's ghost is
// spread over the image of ITS cell and nothing else, so the N spread ghosts add up to the whole aperture, exactly once everywhere: a flat disc with the
// aperture's own clean outline, whatever the N points are. The cells are a power diagram of the points (straight-sided, convex) whose weights are found so
// that every cell holds the same share of the aperture's light: the sub-frames keep their equal weights, and a picture in focus is untouched.
//
// The light is not spread evenly over the aperture: PROFILE(r) rises a little towards the rim (a lens a touch over-corrected: the disc has a slightly brighter
// edge). Each cell is then cut into T pieces of light (Lloyd's method on the cell's own light); the middle of each piece is a tap of the engine's fill, with the
// piece's share as its weight and the piece's width as the width of what it reads.
//
// Everything here is arithmetic on fixed tables: the same points give the same cells on every machine and in every frame (no randomness, no clock).
// apertureCells(points, taps, opts) -> { n, taps, table: Float32Array(n * taps * 4) [dx, dy, share, width] per tap (dx, dy from the cell's own point, in aperture
//   radii, y up), reach: Float32Array(n) the farthest a cell goes from its point, spread: the largest share error of a cell (1 = a whole cell) }

/** The light across the aperture, by distance from its middle (0..1): 1 inside, 1 + rim at the edge, risen over the last `width` of the radius. */
export function apertureProfile(r, rim = 0.2, width = 0.12) { const u = Math.min(Math.max((r - (1 - width)) / width, 0), 1); return 1 + rim * u * u * (3 - 2 * u); }

const CACHE = new Map();
export function apertureCells(points, taps = 32, opts = {}) {
  const n = points.length, rim = opts.rim ?? 0.2, width = opts.rimWidth ?? 0.12, G = opts.grid ?? 224;
  const key = n + '|' + taps + '|' + rim + '|' + width + '|' + G + '|' + points.map(p => p[0].toFixed(6) + ',' + p[1].toFixed(6)).join(';');
  if (CACHE.has(key)) return CACHE.get(key);
  // ---- the aperture as a fine grid of small squares: where each lies (the middle of the part of it inside the circle), its light, its area
  const grid = g => { const h = 2 / g, S = 4, X = [], Y = [], M = [], A = [];
    for (let j = 0; j < g; j++) for (let i = 0; i < g; i++) { const x = -1 + (i + 0.5) * h, y = -1 + (j + 0.5) * h, r = Math.hypot(x, y); if (r > 1 + h) continue;
      let cov = 1, cx = x, cy = y;
      if (r > 1 - h) { let c = 0, sx = 0, sy = 0; for (let b = 0; b < S; b++) for (let a = 0; a < S; a++) { const xx = x + ((a + 0.5) / S - 0.5) * h, yy = y + ((b + 0.5) / S - 0.5) * h; if (xx * xx + yy * yy <= 1) { c++; sx += xx; sy += yy; } }
        if (!c) continue; cov = c / (S * S); cx = sx / c; cy = sy / c; }
      X.push(cx); Y.push(cy); A.push(cov * h * h); M.push(cov * h * h * apertureProfile(Math.min(1, Math.hypot(cx, cy)), rim, width)); }
    return { X: Float64Array.from(X), Y: Float64Array.from(Y), M: Float64Array.from(M), A: Float64Array.from(A), n: X.length }; };
  const px = Float64Array.from(points, p => p[0]), py = Float64Array.from(points, p => p[1]), phi = new Float64Array(n);
  const assign = (g, own) => { const mass = new Float64Array(n);
    for (let q = 0; q < g.n; q++) { const x = g.X[q], y = g.Y[q]; let best = 0, bd = Infinity; for (let k = 0; k < n; k++) { const dx = x - px[k], dy = y - py[k], d = dx * dx + dy * dy - phi[k]; if (d < bd) { bd = d; best = k; } } own[q] = best; mass[best] += g.M[q]; }
    return mass; };
  // ---- the weights: every cell the same share of the light. A cell with too little grows (its weight rises), by a step sized to the cells' own width; the
  //      steps carry their momentum (a wide, shallow error, like the rim's extra light, would otherwise take hundreds of rounds); the best weights seen are kept.
  let spread = 1;
  const settle = (g, rounds, tol) => { const own = new Int32Array(g.n), vel = new Float64Array(n), best = Float64Array.from(phi); let total = 0, bs = Infinity; for (let q = 0; q < g.n; q++) total += g.M[q]; const want = total / n;
    for (let it = 0; it < rounds; it++) { const mass = assign(g, own); let s = 0; for (let k = 0; k < n; k++) s = Math.max(s, Math.abs(mass[k] - want) / want);
      if (s < bs) { bs = s; best.set(phi); } if (s < tol) break;
      for (let k = 0; k < n; k++) { vel[k] = 0.82 * vel[k] + 0.22 * (want - mass[k]); phi[k] += vel[k]; } }
    phi.set(best); spread = bs; return own; };
  if (n > 1) settle(grid(Math.max(48, Math.round(G / 2.5))), 300, 0.012);
  const g = grid(G), own = n > 1 ? settle(g, 90, 0.003) : new Int32Array(g.n); assign(g, own);
  // ---- each cell cut into `taps` pieces of light
  const table = new Float32Array(n * taps * 4), reach = new Float32Array(n), members = Array.from({ length: n }, () => []);
  for (let q = 0; q < g.n; q++) members[own[q]].push(q);
  for (let k = 0; k < n; k++) { const mem = members[k], m = mem.length, T = Math.min(taps, Math.max(1, m)), cx = new Float64Array(T), cy = new Float64Array(T);
    // first middles: the square nearest the cell's own middle, then each time the square farthest from all chosen so far
    { let sx = 0, sy = 0, sm = 0; for (const q of mem) { sx += g.X[q] * g.M[q]; sy += g.Y[q] * g.M[q]; sm += g.M[q]; } sx /= sm || 1; sy /= sm || 1;
      const far = new Float64Array(m).fill(Infinity); let pick = 0, bd = Infinity; for (let i = 0; i < m; i++) { const q = mem[i], d = (g.X[q] - sx) ** 2 + (g.Y[q] - sy) ** 2; if (d < bd) { bd = d; pick = i; } }
      for (let t = 0; t < T; t++) { const q = mem[pick]; cx[t] = g.X[q]; cy[t] = g.Y[q]; let nd = -1, np = 0; for (let i = 0; i < m; i++) { const q2 = mem[i], d = (g.X[q2] - cx[t]) ** 2 + (g.Y[q2] - cy[t]) ** 2; if (d < far[i]) far[i] = d; if (far[i] > nd) { nd = far[i]; np = i; } } pick = np; } }
    const sm = new Float64Array(T), sa = new Float64Array(T), lab = new Int32Array(m);
    for (let it = 0; it < 16; it++) { const ax = new Float64Array(T), ay = new Float64Array(T); sm.fill(0); sa.fill(0);
      for (let i = 0; i < m; i++) { const q = mem[i], x = g.X[q], y = g.Y[q]; let best = 0, bd = Infinity; for (let t = 0; t < T; t++) { const d = (x - cx[t]) ** 2 + (y - cy[t]) ** 2; if (d < bd) { bd = d; best = t; } } lab[i] = best; ax[best] += x * g.M[q]; ay[best] += y * g.M[q]; sm[best] += g.M[q]; sa[best] += g.A[q]; }
      for (let t = 0; t < T; t++) if (sm[t] > 0) { cx[t] = ax[t] / sm[t]; cy[t] = ay[t] / sm[t]; } }
    let tot = 0; for (let t = 0; t < T; t++) tot += sm[t]; let far2 = 0; for (const q of mem) far2 = Math.max(far2, (g.X[q] - px[k]) ** 2 + (g.Y[q] - py[k]) ** 2); reach[k] = Math.sqrt(far2) + 1 / G;
    for (let t = 0; t < taps; t++) { const o = (k * taps + t) * 4; if (t < T && sm[t] > 0) { table[o] = cx[t] - px[k]; table[o + 1] = cy[t] - py[k]; table[o + 2] = sm[t] / tot; table[o + 3] = Math.sqrt(sa[t]); } } }
  const out = { n, taps, table, reach, spread, own, grid: g, phi };
  CACHE.set(key, out); return out;
}
