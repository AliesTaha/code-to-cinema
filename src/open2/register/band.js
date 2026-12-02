// band.js (v11 r3 open2, `register`). THE CAST WORDS of ring 27, as real steel: HALDEN (0.80 m capitals), RELEASE REVIEW (0.40 m) and the tally's two words, raised
// 45 mm from the band with a bevelled flank, on the band's own curve: a sheet displaced by the words' distance field (atlas.js bandField), fine (5 mm) wherever
// a flank is and coarse (20 mm) on the faces and the ground, with the normal of the flank itself. The lens reads them square-on from 3.7 to 5.3 m (frames 36 to 56):
// a pixel of a 3840 frame is 1.2 mm there. The same shader as every other band draws it (rings.js BAND_FRAG with uGeo = 1: the material, the floods and the shadow
// each letter throws up the band, marched in the same field); the cylinder band is cut away under it (uHeroCut).
//   bandLetters({ R, field, RB, unit }) -> THREE.BufferGeometry      (position in the drum's own metres, normal, uv = the band's own: units round the ring, metres up; aRing = 27)
import * as THREE from 'three';

export function bandLetters({ R, field, RB, unit, fine = 0.004, span = 2.6 }) { const B = R.band, y0 = B.y[0], H = R.ringH - R.tiers * R.plateH - R.lip.h, thH = Math.atan2(R.n[0], R.n[2]), th0 = thH + B.s0 / R.R;
  const C = 4, nx = Math.round(2 * span / fine / C) * C, ny = Math.round(H / fine / C) * C, W = nx + 1, o = [0, 0, 0, 0];
  const hgt = new Float32Array(W * (ny + 1)), pos = new Float32Array(W * (ny + 1) * 3), nor = new Float32Array(W * (ny + 1) * 3), uv = new Float32Array(W * (ny + 1) * 2);
  const relOf = line => (line === 2 ? 0.45 : 1) * B.relief;      // (the tally's small words stand lower)
  const BEVEL = [0.0140, 0.0118, 0.0041];                         // a flank's width by line: 0.38 of the stroke's half width, at most 14 mm (rings.js bevelOf has the same three)
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const s = -span + 2 * span * i / nx, yb = H * j / ny, k = j * W + i; field.at(s, y0 + yb, o);
    const d = o[0], bv = BEVEL[o[3]] ?? 0.014, t = Math.min(1, Math.max(0, (d + bv) / (bv + 0.003))), h = 1 - t * t * (3 - 2 * t), dh = -6 * t * (1 - t) / (bv + 0.003), rel = relOf(o[3]), a = th0 + s / RB, sx = Math.sin(a), cz = Math.cos(a), r = RB + rel * h;
    hgt[k] = rel * h; pos[3 * k] = r * sx; pos[3 * k + 1] = y0 + yb; pos[3 * k + 2] = r * cz;
    // the flank's own normal: the band's, tipped by the height's slope along the band (T) and up it (Y)
    const gs = rel * dh * o[1], gy = rel * dh * o[2], nxw = sx - cz * gs, nyw = -gy, nzw = cz + sx * gs, l = Math.hypot(nxw, nyw, nzw); nor[3 * k] = nxw / l; nor[3 * k + 1] = nyw / l; nor[3 * k + 2] = nzw / l;
    uv[2 * k] = 0.5 + s / unit; uv[2 * k + 1] = yb; }
  // cells: a block of C x C fine cells that is flat becomes one quad
  const idx = [], quad = (a, b, c, d) => { idx.push(a, b, c, c, b, d); };
  for (let J = 0; J < ny; J += C) for (let I = 0; I < nx; I += C) { let flat = true; const h0 = hgt[J * W + I]; for (let j = 0; j <= C && flat; j++) for (let i = 0; i <= C; i++) if (Math.abs(hgt[(J + j) * W + I + i] - h0) > 2e-5) { flat = false; break; }
    if (flat) quad(J * W + I, J * W + I + C, (J + C) * W + I, (J + C) * W + I + C); else for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const a = (J + j) * W + I + i; quad(a, a + 1, a + W, a + W + 1); } }
  // only the vertices that are used
  const map = new Int32Array(W * (ny + 1)).fill(-1); let n = 0; for (let q = 0; q < idx.length; q++) { if (map[idx[q]] < 0) map[idx[q]] = n++; idx[q] = map[idx[q]]; }
  const P = new Float32Array(n * 3 + 12 * 0), Nn = new Float32Array(n * 3), Uv = new Float32Array(n * 2), Rg = new Float32Array(n).fill(27);
  for (let k = 0; k < map.length; k++) { const m = map[k]; if (m < 0) continue; P.set(pos.subarray(3 * k, 3 * k + 3), 3 * m); Nn.set(nor.subarray(3 * k, 3 * k + 3), 3 * m); Uv.set(uv.subarray(2 * k, 2 * k + 2), 2 * m); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Uv, 2)); g.setAttribute('aRing', new THREE.BufferAttribute(Rg, 1)); g.setIndex(n > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : idx);
  return g; }
