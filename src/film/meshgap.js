// meshgap.js (v11 jaw jawcell): bodymesh.gap(), to the bit, without measuring every point against every triangle.
//
//   import { gap } from './meshgap.js';        // the same call, the same answer: { d, mm, p, q, n, count } | { none: true, ... }
//
// WHY. bodymesh.gap() takes every point of one part and looks for its nearest point on EVERY triangle of the other part that lies near the cloud. That is right and, on
// the shells of a 1920x1080 frame, quick enough to be used a few hundred times while a scene is bound (the hand fitted on the crown, the hands fitted on the knees:
// src/film/cellscene.js). In a 3840x2160 frame the close-shot shell is split sixteen times over: 95,180 points of a hand against 140,310 triangles of a leg, some 130
// times, and the film's page was no longer built inside the farm's 240 s (found by the builder of `jawhands`, 30 Nov).
//
// HOW. The triangles that lie near the cloud (the same choice of them as bodymesh makes) are put in a tree of boxes; a point goes down the tree to the triangles near
// it, and a box is left out only when it lies FURTHER from the point than the nearest triangle found so far. The nearest point on a triangle is worked out by the same
// arithmetic, in the same order of operations, as bodymesh's own (the function `closest` below is its copy: IF THAT ONE CHANGES, THIS MUST), and of two triangles
// exactly as near the earlier in the soup is taken, as bodymesh's loop takes it. So the triangle chosen for every point, its distance, its sign and the answer are the
// same numbers, bit for bit, not a rounding apart (checked on the rig: lab/v11/fix/jawcell/tools/gap_probe.mjs). Small jobs are done as bodymesh does them.
//
// Nothing here is drawn; nothing is kept from call to call.

/** The nearest point of triangle (a, b, c) to p (Ericson, Real-Time Collision Detection 5.1.5). Writes q, returns the squared distance. (bodymesh.js, verbatim.) */
function closest(px, py, pz, T, o, q) {
  const ax = T[o], ay = T[o + 1], az = T[o + 2], bx = T[o + 3], by = T[o + 4], bz = T[o + 5], cx = T[o + 6], cy = T[o + 7], cz = T[o + 8];
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az, apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz; let u, v, w;
  if (d1 <= 0 && d2 <= 0) { u = 1; v = 0; w = 0; }
  else { const bpx = px - bx, bpy = py - by, bpz = pz - bz, d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    if (d3 >= 0 && d4 <= d3) { u = 0; v = 1; w = 0; }
    else { const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) { v = d1 / (d1 - d3); u = 1 - v; w = 0; }
      else { const cpx = px - cx, cpy = py - cy, cpz = pz - cz, d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
        if (d6 >= 0 && d5 <= d6) { u = 0; v = 0; w = 1; }
        else { const vb = d5 * d2 - d1 * d6;
          if (vb <= 0 && d2 >= 0 && d6 <= 0) { w = d2 / (d2 - d6); u = 1 - w; v = 0; }
          else { const va = d3 * d6 - d5 * d4;
            if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); v = 1 - w; u = 0; }
            else { const den = 1 / (va + vb + vc); v = vb * den; w = vc * den; u = 1 - v - w; } } } } } }
  q[0] = ax * u + bx * v + cx * w; q[1] = ay * u + by * v + cy * w; q[2] = az * u + bz * v + cz * w;
  const dx = px - q[0], dy = py - q[1], dz = pz - q[2]; return dx * dx + dy * dy + dz * dz; }

const LEAF = 4, SMALL = 40000;      // triangles to a leaf; under this many point-triangle pairs the plain loop is as quick as building a tree
/** A tree of boxes over the triangles `near` (offsets into `tris`): { nb: the boxes (6 numbers a node), nl, nr, nc: a leaf has nc triangles from perm[nl]; an inner
 *  node has nc = 0 and the children nl, nr; perm: indices into `near` }. Split at the middle of the longest side of the box round the triangles' middles. */
function build(tris, near, nn) {
  const tb = new Float32Array(nn * 6), cen = new Float32Array(nn * 3), perm = new Int32Array(nn);
  for (let i = 0; i < nn; i++) { const t = near[i]; perm[i] = i;
    for (let k = 0; k < 3; k++) { const a = tris[t + k], b = tris[t + 3 + k], c = tris[t + 6 + k], mn = Math.min(a, b, c), mx = Math.max(a, b, c); tb[i * 6 + k] = mn; tb[i * 6 + 3 + k] = mx; cen[i * 3 + k] = (mn + mx) / 2; } }
  const cap = 2 * nn + 2, nb = new Float32Array(cap * 6), nl = new Int32Array(cap), nr = new Int32Array(cap), nc = new Int32Array(cap), st = [0, 0, nn]; let count = 1;
  while (st.length) { const end = st.pop(), start = st.pop(), node = st.pop(), o = node * 6;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, c0x = Infinity, c0y = Infinity, c0z = Infinity, c1x = -Infinity, c1y = -Infinity, c1z = -Infinity;
    for (let j = start; j < end; j++) { const i = perm[j], b = i * 6, c = i * 3;
      if (tb[b] < x0) x0 = tb[b]; if (tb[b + 1] < y0) y0 = tb[b + 1]; if (tb[b + 2] < z0) z0 = tb[b + 2]; if (tb[b + 3] > x1) x1 = tb[b + 3]; if (tb[b + 4] > y1) y1 = tb[b + 4]; if (tb[b + 5] > z1) z1 = tb[b + 5];
      if (cen[c] < c0x) c0x = cen[c]; if (cen[c] > c1x) c1x = cen[c]; if (cen[c + 1] < c0y) c0y = cen[c + 1]; if (cen[c + 1] > c1y) c1y = cen[c + 1]; if (cen[c + 2] < c0z) c0z = cen[c + 2]; if (cen[c + 2] > c1z) c1z = cen[c + 2]; }
    nb[o] = x0; nb[o + 1] = y0; nb[o + 2] = z0; nb[o + 3] = x1; nb[o + 4] = y1; nb[o + 5] = z1;
    const n = end - start, ex = c1x - c0x, ey = c1y - c0y, ez = c1z - c0z, axis = ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2, ext = axis === 0 ? ex : axis === 1 ? ey : ez;
    if (n <= LEAF || !(ext > 0)) { nl[node] = start; nc[node] = n; continue; }
    const mid = (axis === 0 ? c0x + c1x : axis === 1 ? c0y + c1y : c0z + c1z) / 2; let i = start, j = end - 1;
    while (i <= j) { if (cen[perm[i] * 3 + axis] < mid) i++; else { const s = perm[i]; perm[i] = perm[j]; perm[j] = s; j--; } }
    let m = i; if (m === start || m === end) m = (start + end) >> 1;
    const L = count++, R = count++; nl[node] = L; nr[node] = R; nc[node] = 0; st.push(L, start, m, R, m, end); }
  return { nb, nl, nr, nc, perm, tb };
}

/** bodymesh.gap(points, tris, margin): the signed gap between a cloud of points and a triangle soup. The same answer; see the head of this file. */
export function gap(points, tris, margin = 0.08) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < points.length; i += 3) for (let k = 0; k < 3; k++) { const x = points[i + k]; if (x < lo[k]) lo[k] = x; if (x > hi[k]) hi[k] = x; }
  const near = new Int32Array(tris.length / 9 | 0); let nn = 0;
  for (let t = 0; t + 8 < tris.length; t += 9) { let ok = true; for (let k = 0; k < 3 && ok; k++) { const a = tris[t + k], b = tris[t + 3 + k], c = tris[t + 6 + k]; if (Math.max(a, b, c) < lo[k] - margin || Math.min(a, b, c) > hi[k] + margin) ok = false; } if (ok) near[nn++] = t; }
  if (!nn) return { d: Infinity, mm: Infinity, none: true, count: 0 };
  const tl = [1e9, 1e9, 1e9], th = [-1e9, -1e9, -1e9]; for (let i = 0; i < nn; i++) { const t = near[i]; for (let j = 0; j < 9; j++) { const k = j % 3, x = tris[t + j]; if (x < tl[k]) tl[k] = x; if (x > th[k]) th[k] = x; } }
  const q = [0, 0, 0], best = { d: Infinity, p: null, q: null, n: null }; let count = 0;
  const tree = nn * (points.length / 3) > SMALL ? build(tris, near, nn) : null, stack = new Int32Array(256); let last = -1;      // last: the triangle found for the point before (the points of a shell come in order: it is near this one too)
  for (let i = 0; i < points.length; i += 3) { const px = points[i], py = points[i + 1], pz = points[i + 2];
    if (px < tl[0] - margin || px > th[0] + margin || py < tl[1] - margin || py > th[1] + margin || pz < tl[2] - margin || pz > th[2] + margin) continue;
    let d2 = Infinity, bt = -1, q0 = 0, q1 = 0, q2 = 0;
    if (!tree) { for (let j = 0; j < nn; j++) { const t = near[j], e = closest(px, py, pz, tris, t, q); if (e < d2) { d2 = e; bt = t; q0 = q[0]; q1 = q[1]; q2 = q[2]; } } }
    else { const { nb, nl, nr, nc, perm, tb } = tree; let sp = 0; stack[sp++] = 0;
      if (last >= 0) { d2 = closest(px, py, pz, tris, last, q); if (d2 === d2) { bt = last; q0 = q[0]; q1 = q[1]; q2 = q[2]; } else d2 = Infinity; }      // (a first bound: any triangle nearer, or as near and earlier in the soup, still takes its place)
      while (sp) { const node = stack[--sp], o = node * 6;
        // (the box's own distance, a hair's breadth allowed for rounding: a box as near as the nearest found is still opened, so that of two equally near triangles the
        //  earlier is found whichever box it is in)
        { const dx = px < nb[o] ? nb[o] - px : px > nb[o + 3] ? px - nb[o + 3] : 0, dy = py < nb[o + 1] ? nb[o + 1] - py : py > nb[o + 4] ? py - nb[o + 4] : 0, dz = pz < nb[o + 2] ? nb[o + 2] - pz : pz > nb[o + 5] ? pz - nb[o + 5] : 0;
          if (dx * dx + dy * dy + dz * dz > d2 * (1 + 1e-9) + 1e-18) continue; }
        const c = nc[node];
        if (c > 0) { for (let j = nl[node], e1 = j + c; j < e1; j++) { const ti = perm[j], t = near[ti], g = ti * 6;      // (a triangle whose own box is further off than the nearest found cannot be nearer or as near)
            const gx = px < tb[g] ? tb[g] - px : px > tb[g + 3] ? px - tb[g + 3] : 0, gy = py < tb[g + 1] ? tb[g + 1] - py : py > tb[g + 4] ? py - tb[g + 4] : 0, gz = pz < tb[g + 2] ? tb[g + 2] - pz : pz > tb[g + 5] ? pz - tb[g + 5] : 0; if (gx * gx + gy * gy + gz * gz > d2 * (1 + 1e-9) + 1e-18) continue;
            const e = closest(px, py, pz, tris, t, q); if (e < d2 || (e === d2 && t < bt)) { d2 = e; bt = t; q0 = q[0]; q1 = q[1]; q2 = q[2]; } } }
        else { const L = nl[node], R = nr[node], a = L * 6, b = R * 6;
          const ax = px < nb[a] ? nb[a] - px : px > nb[a + 3] ? px - nb[a + 3] : 0, ay = py < nb[a + 1] ? nb[a + 1] - py : py > nb[a + 4] ? py - nb[a + 4] : 0, az = pz < nb[a + 2] ? nb[a + 2] - pz : pz > nb[a + 5] ? pz - nb[a + 5] : 0;
          const bx = px < nb[b] ? nb[b] - px : px > nb[b + 3] ? px - nb[b + 3] : 0, by = py < nb[b + 1] ? nb[b + 1] - py : py > nb[b + 4] ? py - nb[b + 4] : 0, bz = pz < nb[b + 2] ? nb[b + 2] - pz : pz > nb[b + 5] ? pz - nb[b + 5] : 0;
          if (ax * ax + ay * ay + az * az <= bx * bx + by * by + bz * bz) { stack[sp++] = R; stack[sp++] = L; } else { stack[sp++] = L; stack[sp++] = R; } } } }      // (the nearer box is opened first)
    if (bt < 0) continue;
    last = bt;
    const ax = tris[bt], ay = tris[bt + 1], az = tris[bt + 2], ux = tris[bt + 3] - ax, uy = tris[bt + 4] - ay, uz = tris[bt + 5] - az, vx = tris[bt + 6] - ax, vy = tris[bt + 7] - ay, vz = tris[bt + 8] - az;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const nl2 = Math.hypot(nx, ny, nz) || 1; nx /= nl2; ny /= nl2; nz /= nl2;
    const side = (px - q0) * nx + (py - q1) * ny + (pz - q2) * nz, d = Math.sqrt(d2) * (side < 0 ? -1 : 1);
    if (d < 0.005) count++; if (d < best.d) { best.d = d; best.p = [px, py, pz]; best.q = [q0, q1, q2]; best.n = [nx, ny, nz]; } }
  if (!best.p) return { d: Infinity, mm: Infinity, none: true, count: 0 };
  return { d: best.d, mm: +(best.d * 1000).toFixed(2), p: best.p, q: best.q, n: best.n, count };
}
