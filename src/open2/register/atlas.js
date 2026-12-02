// atlas.js (v11 r3 open2, `register`). THE DISTANCE FIELDS of the Register's writing, made once from the ONE font (glyphs.js: centre lines):
//   glyphAtlas()            one cell per character: the distance (mm) to the nearest centre line of the 22 mm capital and the way it grows (level L1 of bible B.1.4:
//                           the plate's shader makes a trench, its burr, its cavity and its wet from it, filtered by the pixel's footprint: it holds from 0.3 m to 12 m)
//   textData(names, R)      who is written where: one byte a character for every plate of the tower (28 rings x 3 tiers x 157 plates x 168 lines x 16), from names.js
//                           namesOf: THE SAME LIST the hero plate's trenches are cut from. With it: the released cells of every ring (the pins).
//   bandField()             the cast words of a ring's rim band (HALDEN / RELEASE REVIEW / the tally's two words) as a signed distance in metres: for the real
//                           letters of ring 27 (register/band.js) and for the bands that are drawn in the shader
// Nothing here reads a clock; everything is made once while the page is built.
import * as THREE from 'three';
import { GLYPHS, METRICS } from './glyphs.js';

export const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.-';      // a character's code is its place in this string
const CODE = new Uint8Array(128); for (let i = 0; i < CHARS.length; i++) CODE[CHARS.charCodeAt(i)] = i;
export const codeOf = ch => CODE[ch.charCodeAt(0) & 127];
const CAP = 0.022, UY = CAP / METRICS.h, UX = UY * 0.709;
export const ADV = METRICS.adv * UX;                                  // 13.6 mm from letter to letter
/** one character's cell, metres from the glyph's own origin (the middle of its left stem, on the baseline): the atlas holds exactly this rectangle */
export const CELL = { cols: 8, rows: 5, w: 64, h: 128, x0: -(ADV - METRICS.w * UX) / 2, y0: -0.005, wM: ADV, hM: 0.032 };

const half = v => THREE.DataUtils.toHalfFloat(v);
const dSeg = (px, py, ax, ay, bx, by, out) => { const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy, t = l2 > 0 ? Math.min(1, Math.max(0, ((px - ax) * vx + (py - ay) * vy) / l2)) : 0, cx = ax + t * vx, cy = ay + t * vy, dx = px - cx, dy = py - cy, d = Math.hypot(dx, dy); out[0] = d; out[1] = dx; out[2] = dy; return d; };

/** The glyph atlas: RGBA half floats, 512 x 640. R = distance to the nearest centre line (mm, at most 8), G, B = the unit vector away from it. */
export function glyphAtlas() { const { cols, rows, w, h } = CELL, W = cols * w, H = rows * h, data = new Uint16Array(W * H * 4), o = [0, 0, 0], b = [0, 0, 0];
  for (let c = 0; c < CHARS.length; c++) { const g = GLYPHS[CHARS[c]] || [], segs = []; for (const st of g) for (let k = 0; k + 1 < st.length; k++) segs.push([st[k][0] * UX, st[k][1] * UY, st[k + 1][0] * UX, st[k + 1][1] * UY]);
    const cx = c % cols, cy = Math.floor(c / cols);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = CELL.x0 + (i + 0.5) / w * CELL.wM, y = CELL.y0 + (j + 0.5) / h * CELL.hM; let d = 1; b[0] = 1; b[1] = 0; b[2] = 1;
      for (const s of segs) { dSeg(x, y, s[0], s[1], s[2], s[3], o); if (o[0] < d) { d = o[0]; b[0] = o[0]; b[1] = o[1]; b[2] = o[2]; } }
      const k = ((cy * h + j) * W + cx * w + i) * 4, l = b[0] > 1e-7 ? b[0] : 1; data[k] = half(Math.min(d * 1000, 8)); data[k + 1] = half(d < 1 ? b[1] / l : 0); data[k + 2] = half(d < 1 ? b[2] / l : 1); data[k + 3] = half(1); } }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = true; t.name = 'open2-register-glyphs'; return t; }

/** Who is written where. One R8 texel a character: a plate is 64 x 42 texels (4 columns of 16: 15 characters and the line's own byte = verdict x 16 + length;
 *  verdict 0 blank, 1 not judged yet, 2 HELD, 3 RELEASED), 128 plates a row. plateId = ((ring - 1) * 3 + tier) * 157 + plate.
 *  Returns { texture, released: { ring: [[tier, plate, column, line], ...] }, perRow: 128 }. */
export function textData(names, R) { const N = R.perRing, plates = R.rings * R.tiers * N, perRow = 128, W = perRow * 64, H = Math.ceil(plates / perRow) * 42, data = new Uint8Array(W * H), released = {}, V = { blank: 0, none: 1, held: 2, released: 3 };
  for (let ring = 1; ring <= R.rings; ring++) { released[ring] = []; for (let tier = 0; tier < R.tiers; tier++) for (let p = 0; p < N; p++) { const id = ((ring - 1) * R.tiers + tier) * N + p, bx = (id % perRow) * 64, by = Math.floor(id / perRow) * 42;
        if (ring === R.rings) continue;      // (the lowest ring is blank steel: the texture is zeros there)
        const list = names.namesOf(ring, tier, p);
        for (let c = 0; c < 4; c++) for (let l = 0; l < 42; l++) { const e = list[c * 42 + l], v = V[e[1]] || 0; if (!v) continue; const s = e[0], n = Math.min(15, s.length), k = (by + l) * W + bx + c * 16;
          for (let i = 0; i < n; i++) data[k + i] = CODE[s.charCodeAt(i) & 127]; data[k + 15] = v * 16 + n; if (v === 3) released[ring].push([tier, p, c, l]); } } }
  const t = new THREE.DataTexture(data, W, H, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; t.name = 'open2-register-text';
  return { texture: t, released, perRow, W, H }; }

// ---- THE CAST WORDS ------------------------------------------------------------------------------------------------------------------------------------------
// The rim band's letters are the same font, cast heavy: a stroke of cap / 6.45, square at its free ends, sharp at its right angles, wide capitals widely set (the two
// lines are 4.3 m long: both whole in the frame from 36 to 56: regcheck.mjs `words` allows +-2.35 m about band.s0).
const sdBox = (px, py, ax, ay, bx, by, hw, o) => { const vx = bx - ax, vy = by - ay, l = Math.hypot(vx, vy) || 1e-9, ux = vx / l, uy = vy / l, mx = (ax + bx) / 2, my = (ay + by) / 2, qx = (px - mx) * ux + (py - my) * uy, qy = -(px - mx) * uy + (py - my) * ux,
  ex = Math.abs(qx) - l / 2, ey = Math.abs(qy) - hw, ox = Math.max(ex, 0), oy = Math.max(ey, 0), d = Math.hypot(ox, oy) + Math.min(Math.max(ex, ey), 0);
  // the gradient, in the box's own frame, turned back
  let gx, gy; if (ex > 0 && ey > 0) { const n = Math.hypot(ex, ey); gx = Math.sign(qx) * ex / n; gy = Math.sign(qy) * ey / n; } else if (ex > ey) { gx = Math.sign(qx); gy = 0; } else { gx = 0; gy = Math.sign(qy) || 1; }
  o[0] = d; o[1] = gx * ux - gy * uy; o[2] = gx * uy + gy * ux; return d; };
/** the pieces of a line of cast text: [{ x0, y0, x1, y1 (its box), parts: [[ax, ay, bx, by] | [cx, cy, 'c']] }], metres; x from the line's left end, y from its baseline.
 *  A stroke is a chain of boxes. Where two meet, each runs on past the corner by hw x tan(half the turn): their outer edges then meet in a sharp mitre and neither
 *  has an end inside the letter (an end inside it would be a false flank: a groove round every corner). A turn sharper than 100 degrees is rounded (a disc), not spiked. */
function castLine(text, cap, adv, hw) { const u = cap / METRICS.h, letters = []; let i = 0;
  for (const ch of String(text)) { const g = GLYPHS[ch] || [], ox = i * adv, parts = []; i++; if (!g.length) continue;
    for (const st of g) { const n = st.length, closed = n > 2 && st[0][0] === st[n - 1][0] && st[0][1] === st[n - 1][1], dir = k => { const dx = st[k + 1][0] - st[k][0], dy = st[k + 1][1] - st[k][1], l = Math.hypot(dx, dy) || 1; return [dx / l, dy / l]; };
      const ext = (d1, d2) => { const c = Math.min(1, Math.max(-1, d1[0] * d2[0] + d1[1] * d2[1])), t = Math.tan(Math.acos(c) / 2); return t <= 1.001 ? [t * hw, false] : [0.41 * hw, true]; };      // (a turn sharper than a right angle: a short run-on and a disc: a rounded point, not a spike)
      for (let k = 0; k + 1 < n; k++) { const d = dir(k); let ea = 0, eb = 0;
        if (k > 0 || closed) { const [e, round] = ext(dir(k > 0 ? k - 1 : n - 2), d); ea = e; if (round) parts.push([ox + st[k][0] * u, st[k][1] * u, 'c']); }
        if (k + 2 < n || closed) eb = ext(d, dir(k + 2 < n ? k + 1 : 0))[0];
        parts.push([ox + st[k][0] * u - d[0] * ea, st[k][1] * u - d[1] * ea, ox + st[k + 1][0] * u + d[0] * eb, st[k + 1][1] * u + d[1] * eb]); } }
    letters.push({ x0: ox - hw * 1.3, y0: -hw * 1.3, x1: ox + METRICS.w * u + hw * 1.3, y1: cap + hw * 1.3, parts }); }
  return { letters, width: (i - 1) * adv + METRICS.w * u, hw }; }
/** The band's cast words as one field. bandField(B) -> { at(s, y, out) -> signed distance (m; negative inside a letter) with out = [d, gx, gy, line (0 HALDEN, 1 RELEASE REVIEW, 2 the tally's words)],
 *  lines: [{ x0 (s of its left end), base (y), cap, width, hw }], reach } with s = metres along the band from its words' middle, y = height in O2 metres. */
export function bandField(B) { const defs = [[B.lines[0].text, B.lines[0].cap, B.lines[0].base, 4.3, B.lines[0].cap / 6.45], [B.lines[1].text, B.lines[1].cap, B.lines[1].base, 4.3, B.lines[1].cap / 6.45]], lines = [], all = [];
  for (const [text, cap, base, len, sw] of defs) { const n = String(text).length, w = METRICS.w * cap / METRICS.h, adv = (len - w) / (n - 1), L = castLine(text, cap, adv, sw / 2), x0 = -L.width / 2; lines.push({ x0, base, cap, width: L.width, hw: sw / 2, adv });
    for (const le of L.letters) all.push({ ...le, x0: le.x0 + x0, x1: le.x1 + x0, y0: le.y0 + base, y1: le.y1 + base, ox: x0, oy: base, hw: sw / 2, line: lines.length - 1 }); }
  // the tally's two cast words stand left of each counter (the counters' digits are wheels: register/band.js)
  const T = B.tally, tw = METRICS.w * T.cap / METRICS.h, tadv = tw * 1.24, thw = T.cap / 13, wHeld = 3 * tadv + tw, wRel = 7 * tadv + tw, wheel = T.cap * 0.75, gapW = 0.06, grp = 0.05, nH = 7, nR = 5,
    wheelsH = nH * wheel + 2 * grp, wheelsR = nR * wheel + grp, between = 0.46, total = wHeld + gapW + wheelsH + between + wRel + gapW + wheelsR, xa = -total / 2, xb = xa + wHeld + gapW + wheelsH + between;
  for (const [text, x0] of [['HELD', xa], ['DEPLOYED' /* v11 owner27 clear5: (was 'RELEASED': the same eight letters' room) */, xb]]) { const L = castLine(text, T.cap, tadv, thw); for (const le of L.letters) all.push({ ...le, x0: le.x0 + x0, x1: le.x1 + x0, y0: le.y0 + T.base, y1: le.y1 + T.base, ox: x0, oy: T.base, hw: thw, line: 2 }); }
  const tally = { cap: T.cap, base: T.base, wheel, grp, held: { x: xa + wHeld + gapW, n: nH, groups: [1, 3, 3], text: T.held.replace(/[^0-9]/g, '') }, released: { x: xb + wRel + gapW, n: nR, groups: [2, 3], text: T.released.replace(/[^0-9]/g, '') } };
  const o = [0, 0, 0], REACH = 0.09;
  const at = (s, y, out) => { let d = REACH, gx = 0, gy = 1, line = -1;
    for (const le of all) { if (s < le.x0 - REACH || s > le.x1 + REACH || y < le.y0 - REACH || y > le.y1 + REACH) continue;
      for (const p of le.parts) { let e; if (typeof p[2] === 'string') { const dx = s - le.ox - p[0], dy = y - le.oy - p[1], l = Math.hypot(dx, dy); e = l - le.hw; o[1] = l > 1e-9 ? dx / l : 0; o[2] = l > 1e-9 ? dy / l : 1; }
        else e = sdBox(s - le.ox, y - le.oy, p[0], p[1], p[2], p[3], le.hw, o);
        if (e < d) { d = e; gx = o[1]; gy = o[2]; line = le.line; } } }
    if (out) { out[0] = d; out[1] = gx; out[2] = gy; out[3] = line; } return d; };
  return { at, lines, tally, reach: REACH, extent: [-2.35, 2.35] }; }
/** The band's words as a texture for the bands that are drawn in the shader: RGBA half floats, R = signed distance (m), G, B = its gradient; it covers s -2.5 .. 2.5 m
 *  about the words' middle and the band's whole height. */
export function bandTexture(F, B, W = 2048) { const sx = 5.0, y0 = B.y[0], hy = B.y[1] - B.y[0], H = Math.round(W * hy / sx), data = new Uint16Array(W * H * 4), o = [0, 0, 0, 0];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { F.at(-sx / 2 + (i + 0.5) / W * sx, y0 + (j + 0.5) / H * hy, o); const k = (j * W + i) * 4; data[k] = half(o[0]); data[k + 1] = half(o[1]); data[k + 2] = half(o[2]); data[k + 3] = half(o[3] < 0 ? 0 : o[3] + 1); }
  const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; t.name = 'open2-register-band';
  return { texture: t, W, H, sx }; }
