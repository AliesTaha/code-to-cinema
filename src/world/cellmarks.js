// v11 jaw10 jawcell4: cellmarks.js: what the candidate scratched into the wall of its cell while it waited. Drawn here, stroke by stroke, with a seeded hand
// (no picture is loaded): a barred window with the sun in it, four small figures of its own kind hand in hand (one of them marked 5.4), and the days in fives.
// A scratch in board-marked concrete is PALER than the wall (fresh cement under the grey skin), shallow, never straight, and doubled where the point slipped.
//   import { marksTexture, MARKS } from './cellmarks.js';     marksTexture() -> a CanvasTexture with alpha (1 px = 1 mm); MARKS = where it hangs on the bench wall
import * as THREE from 'three';

/** w, h: metres of wall the drawing takes; y: its middle over the floor; z: its middle along the bench wall (the cell's own metres: between the cradle and the door). */
export const MARKS = { w: 1.4, h: 0.7, y: 1.36, z: 1.06 };
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function marksTexture(seed = 54) {
  const W = 1400, H = 700, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = rng(seed);
  g.clearRect(0, 0, W, H); g.lineCap = 'round'; g.lineJoin = 'round';
  // one scratch: a line through the points, shaken, drawn two or three times a hair apart, each pass a little thinner and fainter
  const scratch = (pts, wd = 3.4, a = 0.9) => { const n = 2 + (r() < 0.5 ? 1 : 0);
    for (let k = 0; k < n; k++) { const ox = (r() - 0.5) * 2.4 * k, oy = (r() - 0.5) * 2.4 * k; g.strokeStyle = `rgba(176,182,186,${(a * (k ? 0.5 : 1)).toFixed(3)})`; g.lineWidth = wd * (k ? 0.55 : 1) * (0.85 + 0.3 * r()); g.beginPath();
      pts.forEach((p, i) => { const x = p[0] + ox + (r() - 0.5) * 2.2, y = p[1] + oy + (r() - 0.5) * 2.2; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); } };
  const line = (x0, y0, x1, y1, wd, a) => { const m = 3 + Math.floor(Math.hypot(x1 - x0, y1 - y0) / 45), pts = []; for (let i = 0; i <= m; i++) pts.push([x0 + (x1 - x0) * i / m, y0 + (y1 - y0) * i / m]); scratch(pts, wd, a); };
  const ring = (cx, cy, rad, wd, a, a0 = 0, a1 = Math.PI * 2) => { const m = Math.max(10, Math.round(rad * Math.abs(a1 - a0) / 9)), pts = [], e = 1 + (r() - 0.5) * 0.12; for (let i = 0; i <= m; i++) { const t = a0 + (a1 - a0) * i / m; pts.push([cx + Math.cos(t) * rad * e, cy + Math.sin(t) * rad]); } scratch(pts, wd, a); };
  // the window: the cell's own tall slit with its bars, and what it has never seen through it: the sun
  { const x = 92, y = 150, w = 150, h = 300; line(x, y, x + w, y + 4); line(x + w, y + 4, x + w - 3, y + h); line(x + w - 3, y + h, x + 2, y + h - 5); line(x + 2, y + h - 5, x, y);
    for (const k of [1, 2]) line(x + w * k / 3, y + 6, x + w * k / 3 + 3, y + h - 6, 2.6, 0.75); for (const k of [1, 2, 3]) line(x + 5, y + h * k / 4, x + w - 5, y + h * k / 4 + 3, 2.4, 0.7);
    const sx = 330, sy = 170; ring(sx, sy, 44, 3.6); for (let k = 0; k < 9; k++) { const t = k / 9 * Math.PI * 2 + 0.2, l = 30 + 22 * r(); line(sx + Math.cos(t) * 60, sy + Math.sin(t) * 60, sx + Math.cos(t) * (60 + l), sy + Math.sin(t) * (60 + l), 3, 0.8); } }
  // four of its kind, hand in hand: a round helmet with a visor and two eyes, a body, two legs. They are not the same size and do not stand on one line.
  const xs = [540, 690, 850, 1005], hs = [1.0, 1.12, 0.94, 1.03], ys = [318, 300, 326, 312], hands = [];
  xs.forEach((x, i) => { const k = hs[i], y = ys[i], R = 36 * k;
    ring(x, y, R, 3.8); ring(x, y + 2, R * 0.7, 2.6, 0.75, Math.PI * 0.08, Math.PI * 0.92);                       // helmet, the visor's lower edge
    for (const s of [-1, 1]) ring(x + s * R * 0.32, y + 2, 4.2 * k, 3.2, 0.95);                                    // eyes
    const top = y + R + 6, bot = top + 120 * k, sh = 40 * k, hp = 26 * k;
    scratch([[x - sh, top + 10], [x - sh * 0.5, top], [x + sh * 0.5, top], [x + sh, top + 10], [x + hp, bot], [x - hp, bot], [x - sh, top + 10]], 3.6);      // body
    line(x - hp * 0.6, bot, x - hp * 0.9, bot + 92 * k); line(x + hp * 0.6, bot, x + hp * 0.9, bot + 92 * k);     // legs
    line(x - hp * 0.9, bot + 92 * k, x - hp * 0.9 - 16, bot + 94 * k, 3); line(x + hp * 0.9, bot + 92 * k, x + hp * 0.9 + 16, bot + 94 * k, 3);      // feet
    hands.push({ l: [x - sh, top + 14], r: [x + sh, top + 14], y: top + 78 * k }); });
  for (let i = 0; i < xs.length; i++) { const a = hands[i]; if (i === 0) line(a.l[0], a.l[1], a.l[0] - 34, a.y + 10); if (i === xs.length - 1) line(a.r[0], a.r[1], a.r[0] + 34, a.y + 10);
    if (i + 1 < xs.length) { const b = hands[i + 1], mx = (a.r[0] + b.l[0]) / 2, my = (a.y + b.y) / 2 + 6; line(a.r[0], a.r[1], mx, my); line(b.l[0], b.l[1], mx, my); ring(mx, my, 7, 3, 0.9); } }      // arms meet in one clasp
  // which of them it is: its number under the second (strokes, not type)
  { const x = xs[1] - 34, y = ys[1] + 36 * hs[1] + 6 + 120 * hs[1] + 92 * hs[1] + 34; scratch([[x + 22, y], [x, y + 2], [x - 2, y + 20], [x + 16, y + 18], [x + 22, y + 32], [x + 12, y + 44], [x - 2, y + 42]], 3);      // 5
    ring(x + 36, y + 43, 2.2, 3, 0.9); scratch([[x + 66, y + 46], [x + 66, y], [x + 46, y + 30], [x + 76, y + 30]], 3); }                                                                                        // . 4
  // the days, in fives
  { let n = 0; for (let row = 0; row < 3; row++) for (let c = 0; c < 3; c++) { if (row === 2 && c === 2) { for (let k = 0; k < 3; k++) line(1158 + c * 78 + k * 13, 250 + row * 86, 1160 + c * 78 + k * 13 + (r() - 0.5) * 5, 250 + row * 86 + 56, 3, 0.85); continue; }
      const x = 1158 + c * 78, y = 250 + row * 86 + (r() - 0.5) * 8; for (let k = 0; k < 4; k++) line(x + k * 13, y, x + k * 13 + (r() - 0.5) * 5, y + 56 + (r() - 0.5) * 6, 3, 0.85); line(x - 8, y + 44, x + 48, y + 10, 3, 0.85); n += 5; } }
  // the wall's own grain takes some of every scratch back
  { const im = g.getImageData(0, 0, W, H), d = im.data, q = rng(seed + 7), n = 64, grid = new Float32Array(n * n); for (let i = 0; i < grid.length; i++) grid[i] = q();
    const nz = (x, y) => { x = ((x % n) + n) % n; y = ((y % n) + n) % n; const x0 = Math.floor(x), y0 = Math.floor(y), x1 = (x0 + 1) % n, y1 = (y0 + 1) % n, fx = x - x0, fy = y - y0; return (grid[y0 * n + x0] * (1 - fx) + grid[y0 * n + x1] * fx) * (1 - fy) + (grid[y1 * n + x0] * (1 - fx) + grid[y1 * n + x1] * fx) * fy; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4 + 3; if (d[i]) d[i] = Math.round(d[i] * (0.45 + 0.55 * Math.min(1, Math.max(0, (nz(x / 23, y / 5.5) * 0.6 + nz(x / 3.1, y / 3.1) * 0.4 - 0.2) / 0.35)))); }
    g.putImageData(im, 0, 0); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Wear with a cause, as a decal with alpha. 'rub': the dark, slightly polished place where a back and a helmet have rested against the wall for a long time
 *  (two soft patches, the shoulders' and the head's, with rubbing up and down in them). 'rust': what years of damp have washed down the wall from four bolts. */
export function wearTexture(kind, seed = 11) {
  const W = kind === 'rub' ? 390 : 256, H = kind === 'rub' ? 550 : 464, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = rng(seed + (kind === 'rub' ? 0 : 5));
  g.clearRect(0, 0, W, H);
  if (kind === 'rub') { const blot = (cx, cy, rx, ry, a) => { const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 1); gr.addColorStop(0, `rgba(30,32,36,${a})`); gr.addColorStop(0.6, `rgba(30,32,36,${a * 0.55})`); gr.addColorStop(1, 'rgba(30,32,36,0)');
      g.save(); g.translate(cx, cy); g.scale(rx, ry); g.translate(-cx, -cy); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 1, 0, Math.PI * 2); g.fill(); g.restore(); };
    blot(W / 2, H * 0.62, W * 0.42, H * 0.24, 0.5); blot(W / 2, H * 0.24, W * 0.2, H * 0.13, 0.42);      // the back, the helmet
    g.lineCap = 'round'; for (let i = 0; i < 150; i++) { const head = r() < 0.3, cx = W / 2 + (r() - 0.5) * W * (head ? 0.3 : 0.66), cy = (head ? H * 0.24 : H * 0.62) + (r() - 0.5) * H * (head ? 0.18 : 0.36), l = 14 + 46 * r();
      g.strokeStyle = r() < 0.7 ? `rgba(24,26,30,${0.05 + 0.12 * r()})` : `rgba(190,196,200,${0.04 + 0.07 * r()})`; g.lineWidth = 1 + 2.5 * r(); g.beginPath(); g.moveTo(cx, cy - l / 2); g.lineTo(cx + (r() - 0.5) * 6, cy + l / 2); g.stroke(); } }
  else { for (const [bx, by] of [[0.18, 0.04], [0.82, 0.04], [0.2, 0.36], [0.8, 0.36]]) for (let k = 0; k < 5; k++) { const x = bx * W + (r() - 0.5) * 16, y0 = by * H, l = H * (0.2 + 0.42 * r()), w = 2 + 7 * r(), gr = g.createLinearGradient(0, y0, 0, y0 + l);
      gr.addColorStop(0, `rgba(96,52,26,${0.3 + 0.3 * r()})`); gr.addColorStop(0.5, `rgba(84,50,30,${0.14 + 0.14 * r()})`); gr.addColorStop(1, 'rgba(84,50,30,0)'); g.fillStyle = gr; g.beginPath(); g.moveTo(x - w / 2, y0); g.lineTo(x + w / 2, y0); g.lineTo(x + w * 0.2 + (r() - 0.5) * 5, y0 + l); g.lineTo(x - w * 0.2, y0 + l); g.closePath(); g.fill(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// v11 jaw10 jawcell7: two more drawn surfaces for the cell at macro range.
/** Condensation on a cold wall, 1.5 m x 1.2 m (1 px = 1 mm at 1500 x 1200): thousands of beads, small and close at the top under the sill, larger and fewer lower down;
 *  the largest have run and left a clear track with a bead at its foot. Alpha is where there is water; the material makes it shine. */
export function wetTexture(seed = 71) {
  const W = 1500, H = 1200, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = rng(seed); g.clearRect(0, 0, W, H);
  const bead = (x, y, rad, a) => { const gr = g.createRadialGradient(x - rad * 0.3, y - rad * 0.35, rad * 0.1, x, y, rad); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.7, `rgba(205,216,226,${a * 0.75})`); gr.addColorStop(1, 'rgba(160,175,190,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rad, rad * (1 + 0.25 * r()), 0, 0, Math.PI * 2); g.fill(); };
  for (let i = 0; i < 5200; i++) { const v = Math.pow(r(), 1.5), y = v * H, x = r() * W, fall = 1 - 0.75 * v, edge = Math.min(1, x / 180, (W - x) / 180); if (r() > fall * edge + 0.05) continue; bead(x, y, 1.2 + 2.2 * r() + 2.5 * v * r(), 0.5 + 0.4 * r()); }
  for (let i = 0; i < 46; i++) { const x = 120 + r() * (W - 240), y0 = 60 + r() * H * 0.55, len = 90 + r() * 420, w = 2.2 + 2.6 * r(); let xx = x; g.strokeStyle = `rgba(225,233,240,${0.32 + 0.2 * r()})`; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(xx, y0);
    for (let y = y0; y < y0 + len; y += 14) { xx += (r() - 0.5) * 5; g.lineTo(xx, y); } g.stroke(); bead(xx, y0 + len, w * 1.9, 0.9); bead(x, y0, w * 1.2, 0.6); }
  // (it is used as an alphaMap, which reads the GREEN channel: the drawing's own alpha is laid on black)
  { const c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g2 = c2.getContext('2d'); g2.fillStyle = '#000'; g2.fillRect(0, 0, W, H); g2.drawImage(cv, 0, 0); const t2 = new THREE.CanvasTexture(c2); t2.anisotropy = 8; return t2; }
}
/** The bench's top, depth x length (u across the bench from the wall, v along it; 1 px = 1 mm at 430 x 1960): the plate worn bright where he sits (two ovals, the nose
 *  between them less), long fine scratches along its length, a few short cross ones, a dull ring where something stood. Alpha is where the grey skin of the plate is worn through. */
export function benchTexture(seed = 83) {
  const W = 430, H = 1960, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = rng(seed); g.clearRect(0, 0, W, H);
  const oval = (cx, cy, rx, ry, a) => { const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 1); gr.addColorStop(0, `rgba(235,238,240,${a})`); gr.addColorStop(0.55, `rgba(235,238,240,${a * 0.6})`); gr.addColorStop(1, 'rgba(235,238,240,0)'); g.save(); g.translate(cx, cy); g.scale(rx, ry); g.translate(-cx, -cy); g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 1, 0, Math.PI * 2); g.fill(); g.restore(); };
  // (v runs along the bench: the canvas' middle is the bench's middle, bench.z; he sits there. The plane is laid with its v towards -z.)
  oval(W * 0.52, H * 0.5 - 95, 150, 120, 0.5); oval(W * 0.52, H * 0.5 + 95, 150, 120, 0.5); oval(W * 0.9, H * 0.5, 60, 330, 0.34);
  g.lineCap = 'round'; for (let i = 0; i < 520; i++) { const near = r() < 0.6, y = near ? H * 0.5 + (r() - 0.5) * 760 : r() * H, x = r() * W, len = 30 + r() * (near ? 260 : 120), a = 0.06 + 0.2 * r() * (near ? 1 : 0.5); g.strokeStyle = r() < 0.75 ? `rgba(240,242,244,${a})` : `rgba(20,22,24,${a})`; g.lineWidth = 0.6 + 1.3 * r();
    g.beginPath(); if (r() < 0.86) { g.moveTo(x, y - len / 2); g.lineTo(x + (r() - 0.5) * 9, y + len / 2); } else { g.moveTo(x - len / 4, y); g.lineTo(x + len / 4, y + (r() - 0.5) * 10); } g.stroke(); }
  g.strokeStyle = 'rgba(30,32,34,0.22)'; g.lineWidth = 5; g.beginPath(); g.ellipse(W * 0.45, H * 0.5 - 520, 62, 62, 0, 0, Math.PI * 2); g.stroke();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
