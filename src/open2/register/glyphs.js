// glyphs.js (v11 r3 open2; `register`'s file, written first by the architect with the blockout). THE ONE FONT of the Register: every letter as CENTRE LINES, so
// that the two systems that write it write the same thing: `plate` sweeps a trench 3 mm wide along these lines (level L0: geometry), `register` rasterises the same
// lines into its distance-field atlas (level L1). Bible B.1.4. The `register` builder may better the letters; whoever changes a glyph changes it HERE and nowhere else.
//
//   GLYPHS[ch]          strokes of one character: [[[x, y], [x, y], ...], ...] on a grid 4 wide and 6 high (the capital's height); a stroke is a polyline
//   METRICS             { w: 4, h: 6, adv: 5.23 }: a character's box and the step to the next one, in grid units; x is squeezed: a capital of 22 mm is 10.4 mm wide
//   strokesOf(text, cap) -> { segs: [[x0, y0, x1, y1, i], ...] (metres; i = the character's index), width (m) }: x = 0 is the middle of the first character's
//                          left stem, y = 0 the baseline; a step of 0.618 x cap from one character to the next (13.6 mm at 22 mm)
// Nothing is imported: tools load this file in node.
const O = [[1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 1], [3, 0], [1, 0]], P = [[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]];
export const GLYPHS = {
  A: [[[0, 0], [0, 4], [2, 6], [4, 4], [4, 0]], [[0, 2.5], [4, 2.5]]], B: [[[0, 0], [0, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]], [[3, 3], [4, 2], [4, 1], [3, 0], [0, 0]]],
  C: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1]]], D: [[[0, 0], [0, 6], [2.5, 6], [4, 4.5], [4, 1.5], [2.5, 0], [0, 0]]],
  E: [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3], [3, 3]]], F: [[[4, 6], [0, 6], [0, 0]], [[0, 3], [3, 3]]],
  G: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 3], [2, 3]]], H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
  I: [[[2, 0], [2, 6]], [[1, 0], [3, 0]], [[1, 6], [3, 6]]], J: [[[4, 6], [4, 1], [3, 0], [1, 0], [0, 1]]], K: [[[0, 0], [0, 6]], [[4, 6], [0, 2.5]], [[1.4, 3.7], [4, 0]]],
  L: [[[0, 6], [0, 0], [4, 0]]], M: [[[0, 0], [0, 6], [2, 3], [4, 6], [4, 0]]], N: [[[0, 0], [0, 6], [4, 0], [4, 6]]], O: [O], P: [P], Q: [O, [[2.5, 1.5], [4, 0]]], R: [P, [[2, 3], [4, 0]]],
  S: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 4], [1, 3], [3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]], T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]], U: [[[0, 6], [0, 1], [1, 0], [3, 0], [4, 1], [4, 6]]],
  V: [[[0, 6], [2, 0], [4, 6]]], W: [[[0, 6], [1, 0], [2, 4], [3, 0], [4, 6]]], X: [[[0, 0], [4, 6]], [[0, 6], [4, 0]]], Y: [[[0, 6], [2, 3], [4, 6]], [[2, 3], [2, 0]]], Z: [[[0, 6], [4, 6], [0, 0], [4, 0]]],
  0: [O, [[1.2, 1.4], [2.8, 4.6]]], 1: [[[1, 5], [2, 6], [2, 0]], [[1, 0], [3, 0]]], 2: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [0, 0], [4, 0]]],
  3: [[[0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1.5, 3]], [[3, 3], [4, 2], [4, 1], [3, 0], [1, 0], [0, 1]]], 4: [[[3, 0], [3, 6], [0, 2], [4, 2]]],
  5: [[[4, 6], [0, 6], [0, 3.4], [3, 3.4], [4, 2.4], [4, 1], [3, 0], [1, 0], [0, 1]]], 6: [[[4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2.4], [3, 3.4], [0, 3.4]]],
  7: [[[0, 6], [4, 6], [1.5, 0]]], 8: [[[1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3]]],
  9: [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 3.6], [1, 2.6], [4, 2.6]]], '.': [[[2, 0], [2, 0.45]]], '-': [[[1, 3], [3, 3]]], ' ': [] };
export const METRICS = { w: 4, h: 6, adv: 5.23 };
/** The centre lines of a text at a capital's height `cap` (metres): { segs: [[x0, y0, x1, y1, character index], ...], width }. */
export function strokesOf(text, cap = 0.022) { const uy = cap / METRICS.h, ux = uy * 0.709, segs = []; let i = 0;
  for (const ch of String(text)) { const g = GLYPHS[ch] || [], x0 = i * METRICS.adv * ux; for (const st of g) for (let k = 0; k + 1 < st.length; k++) segs.push([x0 + st[k][0] * ux, st[k][1] * uy, x0 + st[k + 1][0] * ux, st[k + 1][1] * uy, i]); i++; }
  return { segs, width: Math.max(0, (i - 1) * METRICS.adv + METRICS.w) * ux, step: METRICS.adv * ux }; }
