// handwriting.js: the answer sheet. A printed A5 form plus ink that is written stroke by stroke as a pure function of time,
//   and the pen-tip position for every instant, so a hand can be driven to follow it exactly.
// Units on the sheet are millimetres from the top-left corner (x right, y down). The sheet is 148 x 210 mm.
// Usage:
//   const sheet = new Sheet({ unit: '0412', seed: 7 });
//   let t = sheet.write('6006', { x: 94, y: 52, size: 5.2, start: 38.2, align: 'right' });   // returns the time the writing ends
//   t = sheet.rule(60, 96, 62.5, { start: t + 0.1 });  sheet.strike(120, 40, 5, { start: 110 });
//   each frame: sheet.draw(t);  const p = sheet.pen(t);   // p = { x, y, lift (mm above paper), down, writing }
import * as THREE from 'three';

// Single-stroke glyphs in a box x 0..0.6, y 0 (baseline) .. 1 (cap height). s = smooth (Catmull-Rom) or straight segments.
const G = {
  '0': [{ s: 1, p: [[.3, 1], [.1, .84], [.05, .5], [.1, .16], [.3, 0], [.5, .16], [.55, .5], [.5, .84], [.3, 1]] }],
  '1': [{ s: 0, p: [[.14, .76], [.33, 1], [.33, 0]] }],
  '2': [{ s: 1, p: [[.08, .78], [.2, .96], [.4, .98], [.52, .8], [.44, .54], [.2, .22], [.07, 0]] }, { s: 0, p: [[.07, 0], [.56, 0]] }],
  '3': [{ s: 1, p: [[.08, .88], [.28, 1], [.48, .88], [.46, .66], [.26, .54], [.48, .42], [.53, .2], [.32, 0], [.06, .12]] }],
  '4': [{ s: 0, p: [[.4, 1], [.05, .33], [.58, .33]] }, { s: 0, p: [[.4, .72], [.4, 0]] }],
  '5': [{ s: 0, p: [[.5, 1], [.14, 1], [.1, .56]] }, { s: 1, p: [[.1, .56], [.3, .63], [.5, .48], [.53, .22], [.32, 0], [.06, .1]] }],
  '6': [{ s: 1, p: [[.48, .95], [.25, .88], [.09, .55], [.08, .2], [.28, 0], [.5, .14], [.5, .4], [.3, .56], [.1, .4]] }],
  '7': [{ s: 0, p: [[.06, 1], [.55, 1], [.24, 0]] }],
  '8': [{ s: 1, p: [[.3, .54], [.1, .76], [.3, 1], [.5, .78], [.3, .54], [.07, .26], [.3, 0], [.53, .26], [.3, .54]] }],
  '9': [{ s: 1, p: [[.5, .62], [.3, .46], [.1, .64], [.12, .88], [.32, 1], [.5, .84], [.5, .4], [.36, .06], [.12, 0]] }],
  'A': [{ s: 0, p: [[.04, 0], [.3, 1], [.56, 0]] }, { s: 0, p: [[.15, .36], [.45, .36]] }],
  'B': [{ s: 0, p: [[.1, 1], [.1, 0]] }, { s: 1, p: [[.1, 1], [.42, .96], [.5, .76], [.38, .56], [.1, .52]] }, { s: 1, p: [[.1, .52], [.44, .48], [.55, .26], [.42, .04], [.1, 0]] }],
  'C': [{ s: 1, p: [[.52, .82], [.34, 1], [.12, .86], [.05, .5], [.12, .14], [.34, 0], [.54, .16]] }],
  'D': [{ s: 0, p: [[.1, 1], [.1, 0]] }, { s: 1, p: [[.1, 1], [.36, .94], [.54, .66], [.54, .34], [.36, .06], [.1, 0]] }],
  'x': [{ s: 0, p: [[.12, .62], [.48, .18]] }, { s: 0, p: [[.48, .62], [.12, .18]] }],
  '.': [{ s: 0, p: [[.28, .03], [.31, 0]] }],
};
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function catmull(p, n = 8) {      // resample a polyline as a centripetal-free uniform Catmull-Rom curve
  const out = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < n; k++) { const u = k / n, u2 = u * u, u3 = u2 * u;
      out.push([0.5 * (2 * b[0] + (c[0] - a[0]) * u + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * u2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * u3),
        0.5 * (2 * b[1] + (c[1] - a[1]) * u + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * u2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * u3)]); } }
  out.push(p[p.length - 1]); return out;
}

// v11 uhd: the sheet fills a 4K frame in the writing shots; its canvas follows the frame
// (the import stands here, by its first use, and not with the others at the top: every builder adds its imports there, and two insertions at one place do not merge)
import { UHD } from '../engine/uhd.js';
// v11 owner21 deskrich: (the stock's shives and the works' marks in the margins: src/props/paperprint.js)
import { paperStock, printExtras } from './paperprint.js';
export class Sheet {
  constructor({ unit = '0412', run = 'r41257', seed = 1, pxPerMm = 16, ink = 'rgba(16,22,52,0.93)', inkWidth = 0.42, fonts = true } = {}) {
    // v11 uhd: (16 px a millimetre at 1080, 32 at 2160: the sheet is drawn in millimetres, so the print and the ink are the same, finer; 39 keeps the canvas under 8192)
    pxPerMm = Math.min(39, Math.round(pxPerMm * UHD.q));
    this.W = 148; this.H = 210; this.k = pxPerMm; this.unit = unit; this.run = run; this.rand = rng(seed * 7919 + 13); this.ink = ink; this.inkWidth = inkWidth;
    this.canvas = document.createElement('canvas'); this.canvas.width = this.W * pxPerMm; this.canvas.height = this.H * pxPerMm; this.g = this.canvas.getContext('2d');
    this.form = document.createElement('canvas'); this.form.width = this.canvas.width; this.form.height = this.canvas.height; this._printForm(fonts);
    this.texture = new THREE.CanvasTexture(this.canvas); this.texture.colorSpace = THREE.SRGBColorSpace; this.texture.anisotropy = 16; this.texture.generateMipmaps = true;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter; this.strokes = []; this._last = null; this.rest = { x: 100, y: 120 };
  }
  /** Top-left of printed answer box i (1..10), in mm, and its size. A first letter sits at box.x + 2.2, a correction at box.x + 9.4. */
  box(i) { return { x: 113, y: 37 + (i - 1) * 11.6, w: 17, h: 9.2, base: 37 + (i - 1) * 11.6 + 7.6 }; }

  _printForm(fonts) {
    const g = this.form.getContext('2d'), k = this.k; g.fillStyle = '#e9e3d3'; g.fillRect(0, 0, this.form.width, this.form.height);
    const r = rng(99);        // paper tone variation: faint mottling and fibres
    for (let i = 0; i < 2600; i++) { const x = r() * this.form.width, y = r() * this.form.height, l = (2 + r() * 9) * k * 0.12, a = r() * 6.283; g.strokeStyle = `rgba(${90 + r() * 60 | 0},${80 + r() * 50 | 0},${60 + r() * 40 | 0},${0.03 + r() * 0.05})`; g.lineWidth = 0.04 * k;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    // v11 owner21 deskrich: shives, specks and foxing in the stock, under the print
    paperStock(g, this.form.width, this.form.height, k, 99);
    const P = 'rgba(38,52,92,0.86)', Pd = 'rgba(38,52,92,0.34)', mm = v => v * k; g.fillStyle = P; g.strokeStyle = P; g.textBaseline = 'alphabetic';
    const F = (w, size, fam) => `${w} ${mm(size)}px ${fonts ? `"${fam}"` : 'sans-serif'}`;
    g.font = F(700, 8.4, 'Barlow Condensed'); g.letterSpacing = `${mm(2.2)}px`; g.fillText('HALDEN', mm(10), mm(17));
    g.font = F(600, 3.5, 'Barlow Condensed'); g.letterSpacing = `${mm(0.55)}px`; g.fillText('CAPABILITY REVIEW   SECTION 04   ARITHMETIC', mm(10), mm(23.4));
    g.textAlign = 'right'; g.font = F(600, 3.5, 'Barlow Condensed'); g.fillText('ANSWER SHEET', mm(138), mm(13.4)); g.font = F(400, 2.9, 'Plex Mono'); g.letterSpacing = '0px';
    g.fillText(`UNIT ${this.unit}`, mm(138), mm(18.6)); g.fillText(`RUN ${this.run}`, mm(138), mm(23.2)); g.textAlign = 'left';
    g.lineWidth = mm(0.5); g.beginPath(); g.moveTo(mm(10), mm(27)); g.lineTo(mm(138), mm(27)); g.stroke();
    g.font = F(600, 2.7, 'Barlow Condensed'); g.letterSpacing = `${mm(0.5)}px`; g.fillText('WORKINGS', mm(10), mm(33)); g.fillText('ANSWER', mm(113), mm(33));
    g.strokeStyle = Pd; g.lineWidth = mm(0.12); for (let x = 10; x <= 100; x += 5) { g.beginPath(); g.moveTo(mm(x), mm(36)); g.lineTo(mm(x), mm(186)); g.stroke(); }
    for (let y = 36; y <= 186; y += 5) { g.beginPath(); g.moveTo(mm(10), mm(y)); g.lineTo(mm(100), mm(y)); g.stroke(); }
    g.strokeStyle = P; g.lineWidth = mm(0.3); g.letterSpacing = '0px';
    for (let i = 1; i <= 10; i++) { const b = this.box(i); g.strokeRect(mm(b.x), mm(b.y), mm(b.w), mm(b.h)); g.font = F(500, 5.2 /* v11 par5: (was 3.3: the boxes' numbers were 14 rows of 1080 high in the three bands; the stranger: the split screen's words are too small. 22 rows now) */, 'Plex Mono'); g.fillStyle = P; g.fillText(String(i).padStart(2, '0'), mm(104.3) /* v11 par5: (was 104.6) */, mm(b.base - 1.2)); }
    g.font = F(400, 2.35, 'Plex Mono'); g.fillStyle = 'rgba(38,52,92,0.7)';
    g.fillText('One point per item. No negative marking.', mm(10), mm(193)); g.fillText('Work the items out yourself. One submission closes the section.', mm(10), mm(197.2));
    g.fillText('FORM CR-4/A   harness 3.8.2', mm(10), mm(203)); g.textAlign = 'right'; g.fillText('DO NOT REMOVE FROM THE HALL', mm(138), mm(203)); g.textAlign = 'left';
    // v11 owner21 deskrich: register crosses, the perforated stub, timing marks, the red serial, the office's box: all in the margins, no printed word or box moved
    printExtras(g, k, { unit: this.unit, run: this.run, mono: fonts ? '"Plex Mono"' : 'monospace', sign: fonts ? '"Barlow Condensed"' : 'sans-serif' });
  }

  _push(pts, start, speed) {      // pts in mm; returns end time
    let len = 0; const L = [0]; for (let i = 1; i < pts.length; i++) { len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); L.push(len); }
    let t0 = start; const prev = this.strokes[this.strokes.length - 1];
    // (a long pen-up return, to the start of the next row, takes about three frames: at the short moves' speed the whole hand was a row further on one frame later)
    if (prev && start < prev.t1 + 0.02) { const dist = Math.hypot(pts[0][0] - prev.pts[prev.pts.length - 1][0], pts[0][1] - prev.pts[prev.pts.length - 1][1]); t0 = prev.t1 + Math.max(0.035, dist / (speed * (dist > 8 ? 1.3 : 2.4))); }
    const t1 = t0 + Math.max(0.03, len / speed); this.strokes.push({ pts, L, len, t0, t1 }); this._last = null; return t1;
  }
  /** Write text with its baseline at y. x is the left edge, or the right edge with align 'right'. size = cap height in mm. speed in mm/s. start <= 0 means already on the page. */
  write(text, { x, y, size = 5, start = 0, speed = 120, align = 'left', advance = 0.8 } = {}) {
    const adv = size * advance; let cx = align === 'right' ? x - adv * text.length + (adv - 0.6 * size) : x, t = start; const pre = start <= 0;
    for (const ch of text) {
      const gl = G[ch]; if (gl) { const R = this.rand, sl = (R() - 0.5) * 0.12 + 0.06, sc = 1 + (R() - 0.5) * 0.08, dy = (R() - 0.5) * 0.05 * size, dx = (R() - 0.5) * 0.05 * size;
        for (const st of gl) { const raw = (st.s ? catmull(st.p) : st.p).map(([px, py]) => [cx + dx + (px + py * sl) * size * sc + (R() - 0.5) * 0.02 * size, y + dy - py * size * sc + (R() - 0.5) * 0.02 * size]);
          t = pre ? (this.strokes.push({ pts: raw, L: null, len: 0, t0: -1, t1: -1 }), start) : this._push(raw, t, speed); } }
      cx += adv;
    }
    return t;
  }
  /** A straight ruled line from x0 to x1 at height y (slightly unsteady). */
  rule(x0, x1, y, { start = 0, speed = 260 } = {}) { const n = 10, R = this.rand, tilt = (R() - 0.5) * 0.5, pts = []; for (let i = 0; i <= n; i++) pts.push([x0 + (x1 - x0) * i / n, y + tilt * (i / n - 0.5) + (R() - 0.5) * 0.12]);
    if (start <= 0) { this.strokes.push({ pts, L: null, len: 0, t0: -1, t1: -1 }); return start; } return this._push(pts, start, speed); }
  /** Strike through a glyph whose left edge is x and baseline y. */
  strike(x, y, size, { start = 0, speed = 220 } = {}) { const R = this.rand; const pts = [[x - 0.14 * size, y - 0.38 * size + (R() - 0.5) * 0.1 * size], [x + 0.36 * size, y - 0.5 * size], [x + 0.84 * size, y - 0.6 * size + (R() - 0.5) * 0.1 * size]];
    if (start <= 0) { this.strokes.push({ pts, L: null, len: 0, t0: -1, t1: -1 }); return start; } return this._push(pts, start, speed); }
  /** Long multiplication a x b laid out by hand, right edge at x, first baseline at y. Returns the end time. */
  multiply(a, b, { x, y, size = 5, start = 0, speed = 150, line = 8, gap = 1.5 /* v11 par4: mm between the last rule's row and the product's (it was always 1.5) */ } = {}) {
    const adv = size * 0.8, A = String(a), B = String(b); let t = start, row = y; const o = { size, speed, align: 'right' };
    t = this.write(A, { ...o, x, y: row, start: t }); row += line; t = this.write(B, { ...o, x, y: row, start: t }); t = this.write('x', { ...o, x: x - adv * (B.length + 0.6), y: row, start: t });
    const wide = String(a * b).length; t = this.rule(x - adv * wide - 1, x + 1.5, row + 2.6, { start: start <= 0 ? 0 : t }); row += line + 1.5;
    const digits = B.split('').reverse(); digits.forEach((dch, i) => { const part = a * (+dch) * Math.pow(10, i); if (part > 0) { t = this.write(String(part), { ...o, x, y: row, start: t }); row += line; } });
    t = this.rule(x - adv * wide - 1, x + 1.5, row - line + 2.6, { start: start <= 0 ? 0 : t }); row += gap /* v11 par4: (was 1.5) */; t = this.write(String(a * b), { ...o, x, y: row, start: t });
    return t;
  }
  /** Letter into answer box i. correction = true writes it in the second slot of the box. */
  answer(i, letter, { start = 0, speed = 110, correction = false, size = 5.6 /* v11 par7: */ } = {}) { const b = this.box(i); return this.write(letter, { x: b.x + (correction ? 9.6 : 2.4) - (size - 5.6) * 0.5 /* v11 par7: a larger letter begins a little further left */, y: b.base, size, start, speed }); }
  strikeAnswer(i, { start = 0, size = 5.6 /* v11 par7: */ } = {}) { const b = this.box(i); return this.strike(b.x + 2.4 - (size - 5.6) * 0.5, b.base, size, { start }); }

  /** Redraw the sheet with all ink laid down up to time t. */
  draw(t) {
    const key = this.strokes.reduce((n, s) => n + (s.t0 < 0 ? 1 : s.t1 <= t ? 1 : s.t0 < t ? (t - s.t0) / (s.t1 - s.t0) : 0), 0); if (key === this._last) return false; this._last = key;
    const g = this.g, k = this.k; g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.drawImage(this.form, 0, 0); g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = this.ink; g.fillStyle = this.ink;
    // v11 owner21 deskrich: the ink sits IN the paper. Each stroke is laid three times along the same path (so the line is where it always was, to the pixel centre):
    //   a wide faint pass (the ink that has crept along the fibres), the line itself (its width a few per cent its own: the pressure of that stroke), and a third
    //   pass that takes a third of the canvas's ALPHA away under the line: the paper's shader (deskset.js PAPERS) reads that as "written by hand" and gives it the
    //   sheen and the dent of a pen (the print keeps alpha 1 and stays matt). Where the pen lands and where it leaves, a small pool. All from the stroke's index.
    const hs = (i, j) => { let h = (Math.imul(i + 1, 0x9E3779B1) ^ Math.imul(j + 7, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 13; return (h >>> 0) / 4294967296; };
    this.strokes.forEach((s, si) => {
      if (s.t0 >= 0 && s.t0 >= t) return; const frac = s.t0 < 0 || s.t1 <= t ? 1 : (t - s.t0) / (s.t1 - s.t0), stop = s.L ? frac * s.len : Infinity; let ex = s.pts[s.pts.length - 1][0] * k, ey = s.pts[s.pts.length - 1][1] * k;
      const path = () => { g.beginPath(); g.moveTo(s.pts[0][0] * k, s.pts[0][1] * k);
        for (let i = 1; i < s.pts.length; i++) { if (s.L && s.L[i] > stop) { const u = (stop - s.L[i - 1]) / Math.max(1e-6, s.L[i] - s.L[i - 1]); ex = (s.pts[i - 1][0] + (s.pts[i][0] - s.pts[i - 1][0]) * u) * k; ey = (s.pts[i - 1][1] + (s.pts[i][1] - s.pts[i - 1][1]) * u) * k; g.lineTo(ex, ey); break; } g.lineTo(s.pts[i][0] * k, s.pts[i][1] * k); } };
      const w = this.inkWidth * k * (0.9 + 0.2 * hs(si, 1));
      g.globalAlpha = 0.11; g.lineWidth = w * 2.3; path(); g.stroke();
      g.globalAlpha = 1; g.lineWidth = w; path(); g.stroke();
      g.globalAlpha = 0.5; g.beginPath(); g.arc(s.pts[0][0] * k, s.pts[0][1] * k, w * (0.56 + 0.14 * hs(si, 2)), 0, 6.283); g.fill(); if (frac >= 1) { g.beginPath(); g.arc(ex, ey, w * (0.54 + 0.12 * hs(si, 3)), 0, 6.283); g.fill(); }
      g.globalCompositeOperation = 'destination-out'; g.globalAlpha = 0.34; g.lineWidth = w * 1.15; path(); g.stroke(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    });
    this.texture.needsUpdate = true; return true;
  }
  /** Pen tip at time t: on the paper while a stroke is being drawn, lifted in an arc between strokes, hovering at `rest` otherwise. */
  pen(t) {
    const S = this.strokes.filter(s => s.t0 >= 0); if (!S.length) return { x: this.rest.x, y: this.rest.y, lift: 14, down: false, writing: false };
    const at = (s, time) => { const d = Math.min(1, Math.max(0, (time - s.t0) / (s.t1 - s.t0))) * s.len; let i = 1; while (i < s.L.length - 1 && s.L[i] < d) i++; const u = (d - s.L[i - 1]) / Math.max(1e-6, s.L[i] - s.L[i - 1]);
      return [s.pts[i - 1][0] + (s.pts[i][0] - s.pts[i - 1][0]) * u, s.pts[i - 1][1] + (s.pts[i][1] - s.pts[i - 1][1]) * u]; };
    const sm = u => u * u * (3 - 2 * u); const first = S[0], last = S[S.length - 1];
    if (t <= first.t0) { const u = sm(Math.min(1, Math.max(0, (t - (first.t0 - 0.7)) / 0.7))); return { x: this.rest.x + (first.pts[0][0] - this.rest.x) * u, y: this.rest.y + (first.pts[0][1] - this.rest.y) * u, lift: 14 * (1 - u), down: false, writing: u > 0 }; }
    if (t >= last.t1) { const e = last.pts[last.pts.length - 1], u = sm(Math.min(1, (t - last.t1) / 0.8)), R = this.restAfter || this.rest, LF = this.liftAfter ?? 14; return { x: e[0] + (R.x - e[0]) * u, y: e[1] + (R.y - e[1]) * u, lift: LF * u, down: false, writing: u < 1 }; }
    for (let i = 0; i < S.length; i++) { const s = S[i];
      if (t >= s.t0 && t <= s.t1) { const p = at(s, t); return { x: p[0], y: p[1], lift: 0, down: true, writing: true }; }
      const n = S[i + 1]; if (n && t > s.t1 && t < n.t0) { const a = s.pts[s.pts.length - 1], b = n.pts[0], gap = n.t0 - s.t1, long = gap > 1.2;
        if (long) { const u1 = sm(Math.min(1, (t - s.t1) / 0.5)), u2 = sm(Math.min(1, Math.max(0, (t - (n.t0 - 0.6)) / 0.6))); const hx = a[0] + (this.rest.x - a[0]) * u1, hy = a[1] + (this.rest.y - a[1]) * u1;
          return { x: hx + (b[0] - hx) * u2, y: hy + (b[1] - hy) * u2, lift: 12 * u1 * (1 - u2), down: false, writing: false }; }
        const u = sm((t - s.t1) / gap), d = Math.hypot(b[0] - a[0], b[1] - a[1]); return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, lift: Math.sin(Math.PI * u) * Math.min(5, 0.8 + d * 0.12), down: false, writing: true }; } }
    return { x: this.rest.x, y: this.rest.y, lift: 14, down: false, writing: false };
  }
}
