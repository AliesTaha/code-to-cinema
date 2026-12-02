// terminal.js: what is on a terminal's screen at time t, drawn white-on-black into a canvas that src/props/crt.js shows as phosphor.
// The screen is a PURE function of (script, t): render(t) replays the compiled script, so frames can be rendered in any order.
//
//   import { Terminal } from '/src/screen/terminal.js';
//   const term = new Terminal({ cols: 80, rows: 24 });        // { large: true } = 40 x 12 double-size type for readable close-ups
//   await term.ready;                                         // VT323 loaded from /assets/fonts/ and the glyph atlas built
//   term.setScript([
//     { at: 1.0, type: 'print', text: '$ ' },
//     { type: 'type', text: 'cat history/TS-311.md\n', cps: 7, jitter: 0.4 },      // no `at`: starts when the previous event ends (+ `gap` s)
//     { type: 'print', text: memo, lps: 30 },
//     { gap: 1.5, type: 'highlight', match: 'Declined.' },
//   ]);
//   crt.setTexture(term.texture);  engine.onFrame = t => term.render(t);
//   term.keyTimes(0, 10) -> [{ t, char }]   one entry per key the typist presses ('\n' Enter, '\b' delete, 'ArrowDown' ...)
//   term.textAt(4.2)     -> the visible screen as text (rows joined by '\n');  term.stateAt(t) -> { view, top, cursor: { row, col, on }, selected, lines }
//   term.emphasisAt(t)   -> [{ match, level 0..1, cells: [[row, col, len]], rect }] the emphases up at t;  term.rectOf(t, 'phrase') -> { row, col, len, u0, v0, u1, v1, u, v }
//     where a phrase is on the raster at t (u to the right, v up, both -1..1, as src/film/shots.js insert() takes them), or null
//   Terminal.wrap(text, cols) word-wraps;  term.duration = end of the script;  term.luma = lit share of the screen (drives the CRT's glow light)
//
// Constructor: { cols = 80, rows = 24, width = 1280, height = 960 (canvas pixels), font = 'VT323', fontUrls, large = false,
//   status = true (last row is a status line), smoothScroll = 14 (lines per second; 0 = jump), seed = 1, scanPx (canvas pixels per raster
//   line; chosen automatically so the rows fill the canvas: 80 x 24 -> 320 lines, 48 x 18 -> 240 lines, 40 x 12 -> 320 lines, double height) }.
// Any grid works (the film's 48 x 18 included). height must be a multiple of scanPx. Times are seconds, cells count from 0 at the top left.
//
// Script events (all take `at` seconds, or `gap` seconds after the previous event's end):
//   { type: 'type', text, cps = 7 (average keys per second), jitter = 0.35, hesitate = 0.04 (chance of a pause), typo = 0 (chance of a wrong key,
//     noticed, deleted and retyped), enterPause = 0.22, attr, seed }   typed one key at a time at an uneven human cadence from a seeded generator
//     (seed: the cadence is drawn from the event's place in the script unless a seed is given; give one and the key times no longer move when events are added before it)
//   { type: 'print', text, lps | cps, attr }      output: instant, or `lps` lines per second, or `cps` characters per second
//   { type: 'reveal', text, wps = 5, jitter = 0.3, attr }   output appearing word by word
//   { type: 'clear' }                              clear the screen, cursor home
//   { type: 'pause', dur }                         wait
//   { type: 'highlight', match | { row, col, len } | rows: [r0, r1], nth = 'all'|'first'|'last'|n, attr = 'inverse'|'bold'|'dim'|'underline', on = true, dur,
//     dimRest (0..1: while this highlight is on, everything else is shown at this fraction of its level, e.g. 0.45), scope = 'visible'|'all' }
//     inverse video on a region or on matching text; a phrase may run over a line break; `dur` switches it off again
//     EMPHASIS (v10): a highlight with `blurRest` and / or `ramp` holds its phrase crisp while everything else on the screen goes soft and dim:
//       blurRest (0..1.5: how far the rest is defocused; 1 = Terminal.blurUnit, about a third of a cell wide, where words keep their shape and no letter can be read),
//       dimRest (as above), ramp (seconds, or [in, out]: the phrase's attribute, the blur and the dim come up eased over `in` from `at` and are gone, eased over
//       `out`, exactly at `at + dur`; no pop), attr ('bold' = the phrase at full drive, 'inverse', or 'none' = the phrase stays as it is), heavy (0..1: the phrase is
//       struck twice, up to half a dot apart, so its strokes are fuller), status ('rest' = the status line goes soft with the rest | 'keep'), cursor ('hide' = an idle
//       cursor fades out with the ramp | 'rest' | 'keep'), input ('keep' = the line being typed, prompt and cursor included, stays sharp | 'rest').
//       Several may be on at once. A cell no emphasis holds is as soft as the emphasis that is most up. A cell an emphasis holds is sharp while its emphasis is the one
//       most up (or level with it) and soft by the others' level as its own falls behind: phrases that come up or go together stay sharp throughout; a phrase let go
//       while another is still held sinks into the soft rest; one that joins later rises out of it. To move the emphasis from one phrase to the next without the rest
//       breathing, let the old one end a ramp later than the new one has come up. A 'clear' ends every emphasis with the page. Still a pure function of (script, t).
//       What the emphasis does not touch: glyph shapes and positions (the phrase is the same cells, at full drive), the scroll, the key times, textAt / stateAt.
//   { type: 'dim', level = 1 }                     dim every cell that is not highlighted (1 = back to normal)
//   { type: 'cursor', visible, blink, row, col }   show / hide / move the block cursor
//   { type: 'scrollTo', line: n | 'top' | 'bottom' | { match }, dur }   scroll the shell view over the scrollback ('bottom' follows output again)
//   { type: 'view', view: 'browser', path, entries: [{ name, dir, size, date, mode }], selected = 0, title, keys } | { type: 'view', view: 'shell' }
//   { type: 'select', index | delta | name, rate = 5 }   move the browser's highlighted row one row per key press
//   { type: 'status', left, center, right }        status-line fields; '{row}', '{col}' and '{time}' are filled in
// attr is 'normal' | 'bold' | 'dim' | 'inverse' | 'underline' | 'alarm' | 'input' (or several joined with '+'). 'alarm' cells are drawn in the red channel only;
// the CRT shows them in its second phosphor colour (createCRT's alarmColor), e.g. { type: 'highlight', match: 'rejected', attr: 'alarm' }.
// 'input' draws nothing: it marks a cell as part of the line being typed (every typed key has it; give it to the prompt you print before a 'type'), which an emphasis leaves sharp.
//
// The canvas holds the video SIGNAL, not a picture: one text dot row is one raster line (scanPx identical pixel rows), dim / normal / bold
// are three signal levels (red channel = level; green = level for normal text, 0 for alarm text).
// texture.userData = { scanlines, cols, rows, dots, luma } tells the CRT shader where the raster lines are.
// How the soft rest is drawn: the cells are sorted into groups by how soft and how dim they are at t; each soft group is drawn sharp into a second canvas and added to
// the signal through a gaussian blur (canvas filter) of blurRest x blurUnit pixels, scaled by its dim level; then the sharp cells are drawn over it. Energy is kept: a
// blurred word gives the tube as much light as the sharp one did, times dimRest. Constructor option blurUnit (canvas pixels, default 0.36 x the cell width).
// term.softTexture (also texture.userData.soft): a quarter-size map of where the picture is soft, for the CRT: there its beam is out of focus too, and the raster
// lines run together (src/props/crt.js uSoft). Black whenever no emphasis is up.
import * as THREE from 'three';

const EM_ROWS = 12.5, ADVANCE = 0.4;
const INV = 1, BOLD = 2, DIM = 4, UL = 8, ALARM = 16, INPUT = 32;
const ATTR = { normal: 0, inverse: INV, bold: BOLD, dim: DIM, underline: UL, alarm: ALARM, input: INPUT };
const LEVEL = a => (a & BOLD ? 1.0 : a & DIM ? 0.42 : 0.78), INV_FILL = 0.62;      // signal levels; an inverse block is driven less hard than a stroke
const attrOf = a => (typeof a === 'number' ? a : (a || 'normal').split('+').reduce((s, k) => s | (ATTR[k.trim()] || 0), 0));
const NEAR = { q: 'wa', w: 'qe', e: 'wr', r: 'et', t: 'ry', y: 'tu', u: 'yi', i: 'uo', o: 'ip', p: 'o', a: 'qs', s: 'ad', d: 'sf', f: 'dg', g: 'fh', h: 'gj', j: 'hk', k: 'jl', l: 'k', z: 'x', x: 'zc', c: 'xv', v: 'cb', b: 'vn', n: 'bm', m: 'n' };

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const pad = (s, n) => (s.length >= n ? s.slice(0, n) : s + ' '.repeat(n - s.length));
const padL = (s, n) => (s.length >= n ? s.slice(-n) : ' '.repeat(n - s.length) + s);
const smoother = u => { u = Math.min(1, Math.max(0, u)); return u * u * u * (u * (u * 6 - 15) + 10); };      // zero velocity and acceleration at both ends

const fonts = new Map();
/** Load a font for canvas drawing; resolves true when it is usable. Tries each URL in turn. */
export function loadFont(family = 'VT323', urls = ['/assets/fonts/VT323-Regular.ttf', '/lab/crt/VT323-Regular.ttf']) {
  if (!fonts.has(family)) fonts.set(family, (async () => {
    for (const url of urls) {
      try { const r = await fetch(url); if (!r.ok) continue; const f = new FontFace(family, await r.arrayBuffer()); await f.load(); document.fonts.add(f); return true; } catch (e) { /* try the next one */ }
    }
    console.warn(`terminal: font ${family} not found (${urls.join(', ')}); using the system monospace`); return false;
  })());
  return fonts.get(family);
}

export class Terminal {
  constructor({ cols, rows, width = 1280, height = 960, font = 'VT323', fontUrls, large = false, status = true, smoothScroll = 14, seed = 1, scanPx, clock = 23 * 3600 + 41 * 60 + 7, blurUnit } = {}) {
    this.cols = cols ?? (large ? 40 : 80); this.rows = rows ?? (large ? 12 : 24);
    // Fit the raster: a glyph cell is 13 dot rows (12 if that fits better), each dot row is vScale raster lines, each raster line scanPx pixels.
    let best = null;
    for (const cr of [13, 12]) for (const v of [1, 2, 3]) for (const s of scanPx ? [scanPx] : [4, 3, 2]) { const used = this.rows * cr * v * s; if (used <= height && (!best || used > best.used)) best = { cr, v, s, used }; }
    best = best || { cr: 12, v: 1, s: Math.max(1, Math.floor(height / (this.rows * 12))) };
    scanPx = best.s; this.cellRows = best.cr; this.vScale = best.v;
    Object.assign(this, { width, height, font, status, smoothScroll, seed, scanPx, clock });
    this.scanlines = Math.floor(height / scanPx);
    this.rowScan = Math.floor(this.scanlines / this.rows);                       // raster lines per text row
    this.cellW = Math.floor(width / this.cols); this.cellH = this.rowScan * scanPx;
    this.x0 = Math.floor((width - this.cols * this.cellW) / 2); this.y0 = Math.floor((this.scanlines - this.rows * this.rowScan) / 2) * scanPx;
    this.glyphY = Math.floor((this.rowScan - this.cellRows * this.vScale) / 2) * scanPx; this.glyphH = this.cellRows * this.vScale * scanPx;
    this.contentRows = this.rows - (status ? 1 : 0); this.bold = Math.max(1, Math.round(this.cellW / 15));
    this.blurUnit = blurUnit ?? 0.36 * this.cellW;                                 // gaussian sigma in canvas pixels of an emphasis with blurRest 1
    this.canvas = mkCanvas(width, height); this.ctx = this.canvas.getContext('2d'); this.ctx.imageSmoothingEnabled = false;
    this.ctx.fillStyle = '#000'; this.ctx.fillRect(0, 0, width, height);
    const tex = this.texture = new THREE.CanvasTexture(this.canvas);
    tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 8;
    tex.userData = { scanlines: this.scanlines, cols: this.cols, rows: this.rows, dots: this.cols * 15, luma: 0 };
    // where the tube's beam is out of focus (0 = sharp, 1 = soft): a quarter-size map the CRT reads as texture.userData.soft, black unless an emphasis is up
    this.softCanvas = mkCanvas(Math.ceil(width / 4), Math.ceil(height / 4)); this._softCtx = this.softCanvas.getContext('2d'); this._softCtx.fillStyle = '#000'; this._softCtx.fillRect(0, 0, this.softCanvas.width, this.softCanvas.height);
    const st = this.softTexture = new THREE.CanvasTexture(this.softCanvas); st.colorSpace = THREE.NoColorSpace; st.generateMipmaps = false; st.minFilter = st.magFilter = THREE.LinearFilter; st.wrapS = st.wrapT = THREE.ClampToEdgeWrapping;
    tex.userData.soft = st; this._softUp = false;
    this.statusDefault = { left: ' HALDEN CR-TERM 3.8', center: '', right: 'L{row} C{col}  {time} ' };
    this.luma = 0; this.ops = []; this.keys = []; this.duration = 0; this._key = ''; this._reset();
    this.ready = loadFont(font, fontUrls).then(ok => { this.fontOK = ok; this._buildAtlas(); this._key = ''; return this; });
  }

  // ---------------------------------------------------------------- glyphs
  _buildAtlas() {
    const s = this.scanPx, w = this.cellW, h1 = this.cellRows * s;
    this.slot = new Map(); this.atlasCols = 32;
    this.atlasW = mkCanvas(this.atlasCols * w, 8 * this.glyphH); this.atlasB = mkCanvas(this.atlasCols * w, 8 * this.glyphH);
    this._tmp = mkCanvas(w, h1); this._tctx = this._tmp.getContext('2d', { willReadFrequently: true });
    this._tmpB = mkCanvas(w, h1);
    for (let c = 32; c < 127; c++) this._glyph(String.fromCharCode(c));
  }
  /** Rasterise one character into both atlases (white and black ink); returns its slot index. */
  _glyph(ch) {
    let i = this.slot.get(ch); if (i !== undefined) return i;
    i = this.slot.size; if (i >= this.atlasCols * 8) return this.slot.get('?');
    this.slot.set(ch, i);
    const s = this.scanPx, w = this.cellW, h1 = this.cellRows * s, c = this._tctx;
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h1); c.fillStyle = '#fff';
    const row = (r, x0 = 0, x1 = w) => c.fillRect(x0, r * s, x1 - x0, s), bw = Math.max(2, Math.round(w / 8)), bx = Math.round((w - bw) / 2), col = (y0 = 0, y1 = h1) => c.fillRect(bx, y0, bw, y1 - y0);
    const box = { '─': [1, 1, 0, 0], '│': [0, 0, 1, 1], '┌': [0, 1, 0, 1], '┐': [1, 0, 0, 1], '└': [0, 1, 1, 0], '┘': [1, 0, 1, 0], '├': [0, 1, 1, 1], '┤': [1, 0, 1, 1], '┬': [1, 1, 0, 1], '┴': [1, 1, 1, 0], '┼': [1, 1, 1, 1] }[ch];
    if (box) { const r = 6; if (box[0]) row(r, 0, bx + bw); if (box[1]) row(r, bx, w); if (box[2]) col(0, r * s + s); if (box[3]) col(r * s, h1); }
    else if (ch === '═') { row(5); row(7); }
    else if (ch === '█') c.fillRect(0, 0, w, h1);
    else if (ch === '▌') c.fillRect(0, 0, w / 2, h1);
    else if (ch === '▐') c.fillRect(w / 2, 0, w / 2, h1);
    else if (ch === '▀') c.fillRect(0, 0, w, 6 * s);
    else if (ch === '▄') c.fillRect(0, 7 * s, w, h1 - 7 * s);
    else if (ch === '░' || ch === '▒' || ch === '▓') { const d = w / 8, k = ch === '░' ? 4 : 2; for (let r = 0; r < this.cellRows; r++) for (let x = 0; x < 8; x++) if (ch === '▓' ? (x + r) % 4 !== 0 : (x + r * 2) % k === 0) c.fillRect(x * d, r * s, d, s); }
    else if (ch === '►' || ch === '▶' || ch === '◄' || ch === '◀') { const left = ch === '◄' || ch === '◀'; for (let r = 2; r <= 10; r++) { const k = 1 - Math.abs(r - 6) / 5, x = w * 0.15, l = w * 0.75 * k; c.fillRect(left ? w - x - l : x, r * s, l, s); } }
    else if (ch === '▲' || ch === '▼' || ch === '↑' || ch === '↓') { const up = ch === '▲' || ch === '↑', arrow = ch === '↑' || ch === '↓';
      for (let r = 0; r < 5; r++) { const l = w * (0.18 + 0.19 * r), rr = up ? 2 + r : 10 - r; c.fillRect((w - l) / 2, rr * s, l, s); } if (arrow) col(up ? 6 * s : 2 * s, up ? 11 * s : 7 * s); }
    else if (ch === '•') c.fillRect(w * 0.3, 5 * s, w * 0.4, 3 * s);
    else {
      const px = EM_ROWS * s;
      if (this.fontOK) { c.font = `${px}px "${this.font}"`; c.setTransform(w / (ADVANCE * px), 0, 0, 1, 0, 0); c.textBaseline = 'alphabetic'; c.fillText(ch, 0, 10 * s); }      // 10 dot rows above the baseline
      else { c.font = `${px * 0.8}px Menlo, Monaco, "Courier New", monospace`; const m = c.measureText('M').width; c.setTransform(w / m, 0, 0, 1, 0, 0); c.textBaseline = 'alphabetic'; c.fillText(ch, 0, 9.4 * s); }
      c.setTransform(1, 0, 0, 1, 0, 0);
    }
    // one dot row = one raster line: every pixel row of a raster line takes the coverage found at the line's centre
    const img = c.getImageData(0, 0, w, h1), d = img.data, blk = new ImageData(w, h1), b = blk.data;
    for (let r = 0; r < this.cellRows; r++) for (let x = 0; x < w; x++) {
      const a = d[((r * s + (s >> 1)) * w + x) * 4 + 3];
      for (let k = 0; k < s; k++) { const o = ((r * s + k) * w + x) * 4; d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = a; b[o] = b[o + 1] = b[o + 2] = 0; b[o + 3] = a; }
    }
    const ax = (i % this.atlasCols) * w, ay = Math.floor(i / this.atlasCols) * this.glyphH;
    for (const [atlas, data, tmp] of [[this.atlasW, img, this._tmp], [this.atlasB, blk, this._tmpB]]) {
      tmp.getContext('2d').putImageData(data, 0, 0);
      const a = atlas.getContext('2d'); a.imageSmoothingEnabled = false; a.clearRect(ax, ay, w, this.glyphH); a.drawImage(tmp, 0, 0, w, h1, ax, ay, w, this.glyphH);
    }
    return i;
  }

  // ---------------------------------------------------------------- script -> timed operations
  setScript(events) {
    const ops = []; let clock = 0, n = 0, hid = 0;
    const push = (t, o) => { o.t = t; o.n = n++; ops.push(o); };
    events.forEach((e, ei) => {
      const rnd = mulberry32((this.seed * 7919 + (e.seed ?? ei) * 104729 + 13) | 0), attr = attrOf(e.attr);
      let t = e.at !== undefined ? e.at : clock + (e.gap || 0);
      switch (e.type) {
        case 'type': {
          const cps = e.cps || 7, jit = e.jitter ?? 0.35, chars = [...e.text]; let prev = '', sum = 0;
          const steps = chars.map((ch, k) => {                                                           // uneven gaps first, then scaled so the average rate is cps
            let dt = Math.max(0.3, 1 + jit * 1.6 * (rnd() + rnd() + rnd() - 1.5));                        // bell-shaped spread
            if (prev === ' ' || /[.,;:/]/.test(prev)) dt *= 1 + 0.9 * jit;                                 // a beat between words
            if (ch === prev) dt *= 0.75;                                                                    // double letters come fast
            if (k === 0) dt *= 0.4; sum += dt; prev = ch;
            const pause = (k > 0 && rnd() < (e.hesitate ?? 0.04) ? 0.25 + 0.5 * rnd() : 0) + (ch === '\n' ? e.enterPause ?? 0.22 : 0);      // the odd hesitation; a breath before Enter
            return { ch, dt, pause, r: rnd(), r2: rnd(), r3: rnd() };
          });
          const scale = chars.length / (cps * sum);
          for (const st of steps) {
            t += st.dt * scale + st.pause; const ch = st.ch, low = ch.toLowerCase();
            if (e.typo && NEAR[low] && st.r < e.typo) {                                                    // wrong neighbour key, notice, delete, retype
              const w = NEAR[low][Math.floor(st.r2 * NEAR[low].length)]; push(t, { k: 'put', ch: ch === low ? w : w.toUpperCase(), attr, key: w });
              t += 0.22 + 0.25 * st.r3; push(t, { k: 'put', ch: '\b', attr, key: '\b' }); t += 0.12 + 0.1 * st.r2;
            }
            push(t, { k: 'put', ch, attr, key: ch });
          }
          clock = t; break;
        }
        case 'print': {
          if (e.cps) { for (const ch of e.text) { push(t, { k: 'puts', s: ch, attr }); t += 1 / e.cps; } }
          else if (e.lps) { for (const line of e.text.split(/(?<=\n)/)) { push(t, { k: 'puts', s: line, attr }); t += 1 / e.lps; } }
          else push(t, { k: 'puts', s: e.text, attr });
          clock = t; break;
        }
        case 'reveal': {
          const wps = e.wps || 5, jit = e.jitter ?? 0.3;
          for (const word of e.text.split(/(?<=\s)/)) { push(t, { k: 'puts', s: word, attr }); t += (1 / wps) * Math.max(0.3, 1 + jit * 2 * (rnd() - 0.5)) * (/[.:;]\s*$/.test(word) ? 1.8 : 1); }
          clock = t; break;
        }
        case 'clear': push(t, { k: 'clear' }); clock = t; break;
        case 'pause': clock = t + (e.dur || 0); break;
        case 'highlight': {
          const id = ++hid, soft = e.blurRest !== undefined || e.ramp !== undefined;      // soft: an emphasis (kept in s.emph, drawn by _renderSoft); otherwise the plain highlight as before
          push(t, { k: 'hl', id, e, soft, bit: soft && (e.attr === 'none' || e.attr === 'normal') ? 0 : attrOf(e.attr || 'inverse') || INV, on: e.on !== false });
          if (e.dur) push(t + e.dur, { k: 'hloff', id }); clock = t; break;
        }
        case 'cursor': push(t, { k: 'cursor', e }); clock = t; break;
        case 'scrollTo': push(t, { k: 'scroll', line: e.line, dur: e.dur || 0 }); clock = t + (e.dur || 0); break;
        case 'view': push(t, { k: 'view', e }); clock = t; break;
        case 'select': push(t, { k: 'select', e, t0: t }); clock = t; break;      // expanded into key presses below
        case 'status': push(t, { k: 'status', e }); clock = t; break;
        case 'dim': push(t, { k: 'dim', level: e.level ?? 1 }); clock = t; break;
        default: console.warn('terminal: unknown event type', e.type);
      }
      if (e.type === 'select') {                                                   // needs the browser state at that time: resolve by a dry run
        const o = ops.pop(); n--; const s = this._replay(ops.slice().sort((a, b) => a.t - b.t || a.n - b.n), t), b = s.browser;
        if (b) {
          let target = e.index ?? (e.name !== undefined ? b.entries.findIndex(x => x.name === e.name) : b.selected + (e.delta || 0));
          target = Math.max(0, Math.min(b.entries.length - 1, target)); const step = Math.sign(target - b.selected), rate = e.rate || 5; let tt = o.t0;
          for (let i = b.selected; i !== target; i += step) { push(tt, { k: 'sel', d: step, key: step > 0 ? 'ArrowDown' : 'ArrowUp' }); tt += (1 / rate) * (0.8 + 0.4 * rnd()); }
          clock = tt;
        }
      }
    });
    ops.sort((a, b) => a.t - b.t || a.n - b.n);
    this.ops = ops; this.keys = ops.filter(o => o.key !== undefined).map(o => ({ t: o.t, char: o.key }));
    this.duration = Math.max(clock, ops.length ? ops[ops.length - 1].t : 0);
    this._reset(); this._key = ''; return this;
  }

  /** Word-wrap text to `cols` columns (keeps existing line breaks). */
  static wrap(text, cols = 80) {
    return text.split('\n').map(line => { const out = []; let cur = '';
      for (const w of line.split(/(?<= )/)) { if (cur.length + w.trimEnd().length > cols && cur) { out.push(cur.trimEnd()); cur = ''; } cur += w; }
      out.push(cur.trimEnd()); return out.join('\n'); }).join('\n');
  }
  /** Key presses with t0 <= t < t1, in time order: [{ t, char }]. */
  keyTimes(t0 = -Infinity, t1 = Infinity) { return this.keys.filter(k => k.t >= t0 && k.t < t1); }

  // ---------------------------------------------------------------- state machine (deterministic replay)
  _blank() {
    return { view: 'shell', lines: [{ ch: [], at: [] }], cx: 0, cy: 0, pin: -1, topF: 0, tScroll: 0, speed: 0, cur: { visible: true, blink: true }, lastKey: -1e9,
      status: { ...this.statusDefault }, browser: null, sets: new Map(), emph: new Map(), nOps: 0, dim: 1, dimId: 0 };
  }
  _reset() { this._s = this._blank(); this._i = 0; }
  _replay(ops, t) { const s = this._blank(); for (const o of ops) { if (o.t > t) break; this._apply(s, o); } return s; }
  _target(s) { return s.pin >= 0 ? Math.min(s.pin, Math.max(0, s.lines.length - 1)) : Math.max(0, s.cy - this.contentRows + 1); }
  /** Where the top of the shell viewport is at time t (fractional lines): it chases its target at a limited speed. */
  _topAt(s, t) {
    const target = this._target(s), d = target - s.topF; if (d === 0) return target;
    if (!(s.speed > 0) && !(this.smoothScroll > 0)) return target;
    const v = s.speed > 0 ? s.speed : Math.max(this.smoothScroll, Math.abs(d) * 6), step = v * Math.max(0, t - s.tScroll);
    return Math.abs(d) <= step ? target : s.topF + Math.sign(d) * step;
  }
  _put(s, ch, attr) {
    const L = () => { while (s.lines.length <= s.cy) s.lines.push({ ch: [], at: [] }); return s.lines[s.cy]; };
    if (ch === '\n') { s.cy++; s.cx = 0; L(); return; }
    if (ch === '\r') { s.cx = 0; return; }
    if (ch === '\b') { if (s.cx > 0) { s.cx--; const l = L(); l.ch[s.cx] = ' '; l.at[s.cx] = 0; } return; }
    if (ch === '\t') { do this._put(s, ' ', attr); while (s.cx % 8); return; }
    if (s.cx >= this.cols) { s.cy++; s.cx = 0; }
    const l = L(); while (l.ch.length < s.cx) { l.ch.push(' '); l.at.push(0); }
    l.ch[s.cx] = ch; l.at[s.cx] = attr; s.cx++;
  }
  /** The cells a highlight event names in state s: [[line, col, len], ...] (lines count from the top of the scrollback). */
  _find(s, e) {
    const top = Math.round(s.topF), hits = [];
    if (e.match !== undefined) {                                                                      // a phrase may run over a line break (the break stands for a space, or for nothing in a hard-wrapped word)
      const first = e.scope === 'all' ? 0 : top, last = e.scope === 'all' ? s.lines.length : Math.min(s.lines.length, top + this.contentRows); let found = [];
      for (const always of [true, false]) { if (found.length) break; const map = []; let str = '';
        for (let li = first; li < last; li++) { const tx = s.lines[li].ch.join('').replace(/\s+$/, ''); for (let c = 0; c < tx.length; c++) { str += tx[c]; map.push([li, c]); } if (always || tx.length < this.cols) { str += ' '; map.push(null); } }
        for (let k = str.indexOf(e.match); k >= 0; k = str.indexOf(e.match, k + 1)) { const segs = [];
          for (let j = k; j < k + e.match.length; j++) { const m = map[j], sg = segs[segs.length - 1]; if (!m) continue; if (sg && sg[0] === m[0] && sg[1] + sg[2] === m[1]) sg[2]++; else segs.push([m[0], m[1], 1]); }
          found.push(segs); } }
      const nth = e.nth ?? 'all', pick = nth === 'all' ? found : nth === 'first' ? found.slice(0, 1) : nth === 'last' ? found.slice(-1) : found.slice(nth, nth + 1); for (const segs of pick) hits.push(...segs);
    } else if (e.rows) { for (let r = e.rows[0]; r <= e.rows[1]; r++) hits.push([top + r, 0, this.cols]); }
    else if (e.row !== undefined) hits.push([top + e.row, e.col || 0, e.len ?? this.cols]);
    return hits;
  }
  _apply(s, o) {
    s.topF = this._topAt(s, o.t); s.tScroll = o.t; s.nOps++;
    switch (o.k) {
      case 'put': this._put(s, o.ch, o.attr | INPUT); s.lastKey = o.t; s.pin = -1; s.speed = 0; break;
      case 'puts': for (const ch of o.s) this._put(s, ch, o.attr); break;
      case 'clear': s.lines = [{ ch: [], at: [] }]; s.cx = s.cy = 0; s.pin = -1; s.topF = 0; s.sets.clear(); s.emph.clear(); s.dim = 1; break;
      case 'cursor': { const e = o.e; if (e.visible !== undefined) s.cur.visible = e.visible; if (e.blink !== undefined) s.cur.blink = e.blink;
        if (e.row !== undefined) { s.cy = Math.round(s.topF) + e.row; while (s.lines.length <= s.cy) s.lines.push({ ch: [], at: [] }); } if (e.col !== undefined) s.cx = e.col; break; }
      case 'scroll': {
        let line = o.line; const max = Math.max(0, s.lines.length - this.contentRows);
        if (line === 'bottom' || line === undefined) { s.pin = -1; } else {
          if (line === 'top') line = 0; else if (typeof line === 'object') { const k = s.lines.findIndex(l => l.ch.join('').includes(line.match)); line = k < 0 ? s.topF : Math.max(0, k - (line.margin ?? 2)); }
          s.pin = Math.max(0, Math.min(max, Math.round(line)));
        }
        s.speed = o.dur > 0 ? Math.abs(this._target(s) - s.topF) / o.dur : 0; break;
      }
      case 'hl': {
        const e = o.e, hits = this._find(s, e);
        if (o.soft) {                                                                                     // an emphasis: nothing is written into the cells; _renderSoft draws it from this record
          const rp = Array.isArray(e.ramp) ? e.ramp : [e.ramp ?? 0, e.ramp ?? 0];
          s.emph.set(o.id, { id: o.id, t0: o.t, t1: e.dur ? o.t + e.dur : Infinity, tin: rp[0] || 0, tout: rp[1] ?? rp[0] ?? 0, blur: e.blurRest ?? 0, dim: e.dimRest ?? 1, bit: o.bit, heavy: e.heavy ?? 0,
            status: e.status || 'rest', cursor: e.cursor || 'hide', input: e.input || 'keep', match: e.match, hits }); break; }
        for (const [li, c0, len] of hits) { const l = s.lines[li]; if (!l) continue; while (l.ch.length < Math.min(this.cols, c0 + len)) { l.ch.push(' '); l.at.push(0); }
          for (let c = c0; c < Math.min(this.cols, c0 + len); c++) l.at[c] = o.on ? (l.at[c] | o.bit) : (l.at[c] & ~o.bit); }
        s.sets.set(o.id, { hits, bit: o.bit }); if (!o.on) s.dim = 1; else if (e.dimRest !== undefined) { s.dim = e.dimRest; s.dimId = o.id; } break;
      }
      case 'hloff': { if (s.emph.delete(o.id)) break; const h = s.sets.get(o.id); if (h) for (const [li, c0, len] of h.hits) { const l = s.lines[li]; if (l) for (let c = c0; c < Math.min(l.at.length, c0 + len); c++) l.at[c] &= ~h.bit; } if (s.dimId === o.id) s.dim = 1; break; }
      case 'dim': s.dim = o.level; break;
      case 'view': { const e = o.e; s.view = e.view || 'shell';
        if (s.view === 'browser') s.browser = { path: e.path || '/', entries: e.entries || [], selected: e.selected || 0, title: e.title || 'FILE LIST', keys: e.keys, top: 0 }; break; }
      case 'sel': { const b = s.browser; if (b) { b.selected = Math.max(0, Math.min(b.entries.length - 1, b.selected + o.d)); s.lastKey = o.t; } break; }
      case 'status': Object.assign(s.status, { ...(o.e.left !== undefined && { left: o.e.left }), ...(o.e.center !== undefined && { center: o.e.center }), ...(o.e.right !== undefined && { right: o.e.right }) }); break;
    }
  }
  /** Bring the cached state to time t (replays from the start if t went backwards). */
  _seek(t) {
    if (this._i > 0 && this.ops[this._i - 1].t > t) this._reset();
    while (this._i < this.ops.length && this.ops[this._i].t <= t) this._apply(this._s, this.ops[this._i++]);
    return this._s;
  }

  // ---------------------------------------------------------------- compose: state -> grid of cells
  _statusRow(s, t, row, col) {
    const sec = Math.floor(this.clock + t), time = [Math.floor(sec / 3600) % 24, Math.floor(sec / 60) % 60, sec % 60].map(v => String(v).padStart(2, '0')).join(':');
    const fill = str => str.replace('{row}', String(row + 1).padStart(2, '0')).replace('{col}', String(col + 1).padStart(2, '0')).replace('{time}', time);
    const L = fill(s.status.left || ''), C = fill(s.status.center || ''), R = fill(s.status.right || ''), a = new Array(this.cols).fill(' ');
    [...L].forEach((ch, i) => { if (i < this.cols) a[i] = ch; }); [...R].forEach((ch, i) => { const x = this.cols - R.length + i; if (x >= 0) a[x] = ch; });
    [...C].forEach((ch, i) => { const x = Math.floor((this.cols - C.length) / 2) + i; if (x >= 0 && x < this.cols) a[x] = ch; });
    return a;
  }
  /** The screen at time t: { rows: [{ ch: [...], at: [...] }], shift (raster lines the content is scrolled up by), rules, cursor, key }. */
  _compose(t) {
    const s = this._seek(t), C = this.cols, R = this.contentRows, rows = [], rules = [];
    const line = (str, attr = 0) => ({ ch: [...pad(str, C)], at: new Array(C).fill(attr) });
    let shift = 0, cursor = null, key, topLine = 0, typing = false; const E = [];      // E: the emphases up at t, each with its level
    const blinkOn = !s.cur.blink || ((((t - s.lastKey) % 1.06) + 1.06) % 1.06) < 0.62;
    if (s.view === 'browser' && s.browser) {
      const b = s.browser, big = C < 60, head = big ? 2 : 4, foot = big ? 2 : 2, n = R - head - foot;
      if (b.selected < b.top) b.top = b.selected; if (b.selected >= b.top + n) b.top = b.selected - n + 1;       // derived from `selected` only, so still pure
      const files = b.entries.filter(e => !e.dir).length, bytes = b.entries.reduce((a, e) => a + (e.dir ? 0 : e.size || 0), 0);
      if (big) { rows.push(line(' ' + b.path, BOLD)); rules.push({ row: 1, scan: 0.5 }); rows.push(line('')); }
      else { rows.push(line(' ' + pad(b.title, 36) + padL('rc-1122-b', C - 38), BOLD)); rows.push(line(' PATH  ' + b.path)); rules.push({ row: 2, scan: 0.5 }); rows.push(line(''));
        rows.push(line('   ' + pad('NAME', 36) + padL('SIZE', 8) + '   ' + pad('MODIFIED', 14) + 'MODE', DIM)); }
      for (let i = 0; i < n; i++) {
        const e = b.entries[b.top + i]; if (!e) { rows.push(line('')); continue; }
        const sel = b.top + i === b.selected, name = e.name + (e.dir && !e.name.endsWith('/') ? '/' : ''), size = e.dir ? '<DIR>' : String(e.size ?? '');
        const str = big ? ' ' + (sel ? '►' : ' ') + ' ' + pad(name, C - 12) + padL(size, 7) + ' ' : ' ' + (sel ? '►' : ' ') + ' ' + pad(name, 36) + padL(size, 8) + '   ' + pad(e.date || '', 14) + pad(e.mode || '', 12);
        const l = line(str, sel ? INV : e.dir ? BOLD : 0); if (sel) { l.at[0] = 0; l.at[C - 1] = 0; l.ch[C - 1] = ' '; } rows.push(l);
      }
      rules.push({ row: head + n, scan: 0.5 }); rows.push(line(''));
      rows.push(line(big ? ` ${files} FILES ${bytes} BYTES` : ` ${files} FILES   ${bytes} BYTES   ${b.entries.length - files} DIRECTORIES`, DIM));
      if (this.status) rows.push(line(b.keys ?? (big ? ' ↑↓ SELECT  ENTER OPEN  F10 EXIT' : ' ↑↓ SELECT   ENTER OPEN   BKSP UP   F3 VIEW   F10 SHELL')));
      key = `b|${s.nOps}|${b.selected}|${b.top}|${s.dim}`;
    } else {
      const topF = this._topAt(s, t), top = Math.floor(topF + 1e-6); shift = Math.round((topF - top) * this.rowScan);
      for (let r = 0; r <= R; r++) { const l = s.lines[top + r]; rows.push(l ? { ch: l.ch, at: l.at } : { ch: [], at: [] }); }
      if (s.cur.visible && blinkOn) { const r = s.cy - top, c = Math.min(s.cx, C - 1); if (r >= 0 && r <= R) cursor = { row: r, col: c }; }
      if (this.status) { const a = this._statusRow(s, t, s.cy - top, Math.min(s.cx, C - 1)); rows.push({ ch: a, at: new Array(C).fill(0), fixed: true }); rules.push({ row: R, scan: 0, fixed: true }); }
      key = `s|${s.nOps}|${top}|${shift}|${cursor ? 1 : 0}|${this.status ? Math.floor(this.clock + t) : 0}|${s.dim}`;
      for (const r of s.emph.values()) { const e = Terminal.envelope(r, t); if (e > 0) E.push({ r, e }); }
      if (E.length) { key += '|' + E.map(x => x.r.id + ':' + Math.round(x.e * 16384)).join(','); topLine = top; const l = s.lines[s.cy]; typing = !!(l && l.at.some(a => a & INPUT)); }
    }
    return { s, rows, rules, shift, cursor, key, E, top: topLine, typing };
  }

  /** The visible screen at time t as text. */
  textAt(t) { const c = this._compose(t), n = c.s.view === 'shell' ? this.contentRows : this.rows; const out = c.rows.filter(r => !r.fixed).slice(0, n).map(r => r.ch.join('').replace(/\s+$/, '')); if (c.s.view === 'shell' && this.status) out.push(c.rows[c.rows.length - 1].ch.join('').replace(/\s+$/, '')); return out.join('\n'); }
  /** { view, top, cursor: { row, col, on }, selected, lines } at time t. */
  stateAt(t) { const c = this._compose(t), s = c.s; return { view: s.view, top: this._topAt(s, t), cursor: { row: s.cy - Math.floor(this._topAt(s, t)), col: s.cx, on: !!c.cursor }, selected: s.browser ? s.browser.selected : -1, lines: s.lines.length }; }

  /** How far an emphasis record is up at time t (0..1): eased in over tin from t0, eased out over tout and gone exactly at t1. */
  static envelope(r, t) { let e = r.tin > 0 ? smoother((t - r.t0) / r.tin) : (t >= r.t0 ? 1 : 0); if (r.t1 < Infinity) e *= r.tout > 0 ? 1 - smoother((t - (r.t1 - r.tout)) / r.tout) : (t < r.t1 ? 1 : 0); return e; }
  /** Cells [[line, col, len]] -> their box on the raster: { row, col, len (of the first run), u0, v0, u1, v1, u, v } with u to the right and v up, both -1..1 (rows on screen; null if none is). */
  _box(hits, top, shift = 0) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, first = null;
    for (const [li, c0, len] of hits) { const r = li - top; if (r < 0 || r >= this.contentRows) continue; if (!first) first = [r, c0, len];
      x0 = Math.min(x0, this.x0 + c0 * this.cellW); x1 = Math.max(x1, this.x0 + (c0 + len) * this.cellW); y0 = Math.min(y0, this.y0 + r * this.cellH - shift * this.scanPx); y1 = Math.max(y1, this.y0 + (r + 1) * this.cellH - shift * this.scanPx); }
    if (!first) return null; const u0 = 2 * x0 / this.width - 1, u1 = 2 * x1 / this.width - 1, v0 = 1 - 2 * y1 / this.height, v1 = 1 - 2 * y0 / this.height;
    return { row: first[0], col: first[1], len: first[2], u0, v0, u1, v1, u: (u0 + u1) / 2, v: (v0 + v1) / 2 };
  }
  /** The emphases up at time t: [{ match, level (0..1), cells: [[row, col, len]], rect }] (rect as rectOf). */
  emphasisAt(t) { const c = this._compose(t); return c.E.map(x => ({ match: x.r.match, level: x.e, cells: x.r.hits.map(([li, c0, len]) => [li - c.top, c0, len]), rect: this._box(x.r.hits, c.top, c.shift) })); }
  /** Where a phrase is on the raster at time t (the first match on screen, or the nth): see _box. null when it is not on screen. */
  rectOf(t, match, nth = 'first') { const c = this._compose(t); if (c.s.view !== 'shell') return null; const hits = this._find(c.s, { match, nth }); return hits.length ? this._box(hits, Math.floor(this._topAt(c.s, t) + 1e-6), c.shift) : null; }

  // ---------------------------------------------------------------- draw
  /** Draw the screen for time t into the canvas (only when it changed); returns true when the texture was updated. */
  render(t) {
    if (!this.atlasW) return false;
    const c = this._compose(t); if (c.key === this._key) return false; this._key = c.key;
    if (c.E.length) return this._renderSoft(c);                                   // an emphasis is up: the rest is drawn soft
    if (this._softUp) { const m = this._softCtx; m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.filter = 'none'; m.fillStyle = '#000'; m.fillRect(0, 0, this.softCanvas.width, this.softCanvas.height); this.softTexture.needsUpdate = true; this._softUp = false; }
    const g = this.ctx, s = this.scanPx, W = this.cellW, H = this.cellH, C = this.cols; let lit = 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, this.width, this.height);
    const dim = c.s.dim ?? 1, grey = v => { const k = Math.round(255 * v); return `rgb(${k},${k},${k})`; };
    const cell = (ch, a, x, y) => {
      const lv = LEVEL(a) * (a & INV ? 1 : dim);
      if (a & INV) { g.globalAlpha = 1; g.fillStyle = grey(lv * INV_FILL); g.fillRect(x, y, W, H); lit += 0.9 * lv * INV_FILL; }
      if (ch !== ' ' && ch !== undefined) {
        const i = this._glyph(ch), ax = (i % this.atlasCols) * W, ay = Math.floor(i / this.atlasCols) * this.glyphH;
        g.globalAlpha = a & INV ? 1 : lv; g.drawImage(a & INV ? this.atlasB : this.atlasW, ax, ay, W, this.glyphH, x, y + this.glyphY, W, this.glyphH); if (!(a & INV)) lit += 0.16 * lv;
        if (a & INV) g.drawImage(this.atlasB, ax, ay, W - this.bold, this.glyphH, x + this.bold, y + this.glyphY, W - this.bold, this.glyphH);      // dark strokes on a lit field bloom shut: draw them a dot wider
      }
      if (a & UL) { g.globalAlpha = 1; g.fillStyle = a & INV ? '#000' : grey(lv); g.fillRect(x, y + this.glyphY + 11 * this.vScale * s, W, this.vScale * s); }
      if (a & ALARM) { g.globalAlpha = 1; g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f00'; g.fillRect(x, y, W, H); g.globalCompositeOperation = 'source-over'; }
    };
    const contentH = this.contentRows * H, scrolling = c.s.view === 'shell';
    if (scrolling) { g.save(); g.beginPath(); g.rect(0, this.y0, this.width, contentH); g.clip(); }
    c.rows.forEach((row, r) => {
      if (row.fixed) return; const y = this.y0 + r * H - (scrolling ? c.shift * s : 0);
      for (let x = 0; x < Math.min(C, row.ch.length); x++) if (row.ch[x] !== ' ' || row.at[x]) cell(row.ch[x], row.at[x] || 0, this.x0 + x * W, y);
    });
    if (c.cursor) { const y = this.y0 + c.cursor.row * H - c.shift * s, x = this.x0 + c.cursor.col * W, row = c.rows[c.cursor.row]; cell(row.ch[c.cursor.col] ?? ' ', (row.at[c.cursor.col] || 0) ^ INV, x, y); }
    if (scrolling) g.restore();
    const fixed = c.rows.find(r => r.fixed); if (fixed) { const y = this.y0 + this.contentRows * H; for (let x = 0; x < C; x++) if (fixed.ch[x] !== ' ') cell(fixed.ch[x], 0, this.x0 + x * W, y); }
    g.globalAlpha = 1;
    for (const r of c.rules) { g.fillStyle = grey(0.5 * dim); g.fillRect(this.x0, this.y0 + r.row * H + Math.floor(r.scan * this.rowScan) * s, C * W, s); lit += 0.04 * C * dim; }
    this.luma = this.texture.userData.luma = lit / (C * this.rows); this.texture.needsUpdate = true; return true;
  }

  /** Paint one cell into g. it = { ch, a, x, y, w, bit, heavy }: its own attributes a, plus the attribute `bit` of an emphasis that is up by w (0..1).
   *  k scales its level. Returns the share of light it adds (for luma). At w = 0 or 1 this draws exactly what render() draws for a plain or a highlighted cell. */
  _paint(g, it, k) {
    const s = this.scanPx, W = this.cellW, H = this.cellH, { ch, a, x, y } = it, w = it.bit ? it.w || 0 : 0, bit = w > 0 ? it.bit : 0;
    const grey = v => { const q = Math.round(255 * Math.min(1, Math.max(0, v))); return `rgb(${q},${q},${q})`; };
    const inv = a & INV ? 1 : bit & INV ? w : 0;                                                          // how far towards inverse video
    let lv = LEVEL(a); if (bit & (BOLD | DIM)) lv += (LEVEL((a & ~(BOLD | DIM)) | (bit & (BOLD | DIM))) - lv) * w; lv *= k; let lit = 0;
    if (inv > 0) { g.globalAlpha = inv; g.fillStyle = grey(lv * INV_FILL); g.fillRect(x, y, W, H); lit += 0.9 * lv * INV_FILL * inv; }
    if (ch !== ' ' && ch !== undefined) {
      const i = this._glyph(ch), ax = (i % this.atlasCols) * W, ay = Math.floor(i / this.atlasCols) * this.glyphH;
      if (inv < 1) { g.globalAlpha = Math.min(1, lv * (1 - inv)); g.drawImage(this.atlasW, ax, ay, W, this.glyphH, x, y + this.glyphY, W, this.glyphH); lit += 0.16 * lv * (1 - inv);
        const hp = Math.round((it.heavy || 0) * this.bold);                                               // struck twice: the second strike comes up with the emphasis
        if (hp > 0 && w > 0) { g.globalAlpha = Math.min(1, lv * (1 - inv) * w); g.drawImage(this.atlasW, ax, ay, W - hp, this.glyphH, x + hp, y + this.glyphY, W - hp, this.glyphH); lit += 0.05 * lv * w; } }
      if (inv > 0) { g.globalAlpha = inv; g.drawImage(this.atlasB, ax, ay, W, this.glyphH, x, y + this.glyphY, W, this.glyphH); g.drawImage(this.atlasB, ax, ay, W - this.bold, this.glyphH, x + this.bold, y + this.glyphY, W - this.bold, this.glyphH); }
    }
    const ul = a & UL ? 1 : bit & UL ? w : 0; if (ul > 0) { g.globalAlpha = ul; g.fillStyle = inv >= 0.5 ? '#000' : grey(lv); g.fillRect(x, y + this.glyphY + 11 * this.vScale * s, W, this.vScale * s); }
    const al = a & ALARM ? 1 : bit & ALARM ? w : 0; if (al > 0) { g.globalAlpha = al; g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f00'; g.fillRect(x, y, W, H); g.globalCompositeOperation = 'source-over'; }
    return lit;
  }
  /** Draw the screen while an emphasis is up (c from _compose, c.E not empty). Every cell is sharp by the level of the emphases that hold it and soft by the level of
   *  the others; cells that are equally soft and dim are drawn together, sharp, into a second canvas, and added to the signal through a gaussian blur. */
  _renderSoft(c) {
    const g = this.ctx, s = this.scanPx, W = this.cellW, H = this.cellH, C = this.cols, E = c.E, top = c.top, scrolling = true;
    if (!this._layer) { this._layer = mkCanvas(this.width, this.height); this._layerCtx = this._layer.getContext('2d'); this._layerCtx.imageSmoothingEnabled = false;
      if (!('filter' in g)) console.warn('terminal: this browser has no canvas filter: the rest of an emphasis will be dim but not soft (the film is rendered in Chrome, which has it)'); }
    const sc = this._layer, sg = this._layerCtx, contentH = this.contentRows * H;
    const mem = new Map(); E.forEach((x, j) => { for (const [li, c0, len] of x.r.hits) for (let q = c0; q < Math.min(C, c0 + len); q++) mem.set(li * 4096 + q, (mem.get(li * 4096 + q) || 0) | (1 << j)); });
    // What the emphases do to a cell. mask = those that hold it; kind 0 text, 1 the line being typed, 2 the status line, 3 an idle cursor.
    // A cell no emphasis holds is as soft as the strongest emphasis is up. A cell an emphasis holds is sharp while that emphasis is the one most up (or level with it),
    // and soft by the others' level as its own falls behind theirs: so phrases that come up or go together stay sharp throughout, a phrase let go while another
    // is held sinks into the rest, and one that joins rises out of it.
    const top1 = Math.max(...E.map(x => x.e));
    const treat = (mask, kind) => { let blur = 0, dim = 1, p = 0, bit = 0, heavy = 0, hide = 1;
      E.forEach((x, j) => { const r = x.r, e = x.e; if (mask & (1 << j)) { if (e >= p) { p = e; bit = r.bit; heavy = r.heavy; } return; }
        if ((kind === 1 && r.input !== 'rest') || (kind === 2 && r.status === 'keep')) return;
        if (kind === 3) { if (r.cursor === 'keep') return; if (r.cursor !== 'rest') { hide *= 1 - e; return; } }
        blur = Math.max(blur, e * r.blur); dim = Math.min(dim, 1 - e * (1 - r.dim)); });
      const open = 1 - p / top1;                                                                          // 0 while its own emphasis leads, 1 when it has none
      return { blur: blur * open * this.blurUnit, dim: (1 - (1 - dim) * open) * hide, w: p, bit, heavy }; };
    const groups = new Map(), group = tr => { const b = tr.blur < 0.3 ? 0 : Math.round(tr.blur * 4) / 4, d = Math.round(tr.dim * 512) / 512, key = b + '|' + d; let G = groups.get(key);
      if (!G) groups.set(key, (G = { blur: b, dim: d, text: [], fixed: [], rules: [] })); return G; };
    const rest = [treat(0, 0), treat(0, 1), treat(0, 2)];                                                 // cells no emphasis holds: text, typed line, status line
    c.rows.forEach((row, r) => {
      if (row.fixed) return; const y = this.y0 + r * H - c.shift * s, li = top + r;
      for (let x = 0; x < Math.min(C, row.ch.length); x++) { const a = row.at[x] || 0, mask = mem.get(li * 4096 + x); if (row.ch[x] === ' ' && !a && !mask) continue; const tr = mask ? treat(mask, a & INPUT ? 1 : 0) : rest[a & INPUT ? 1 : 0];      // (a blank inside a held phrase is drawn: an inverse block covers it)
        group(tr).text.push({ ch: row.ch[x], a, x: this.x0 + x * W, y, w: tr.w, bit: tr.bit, heavy: tr.heavy }); }
      // an emphasis may hold cells past the end of a line (a region given by row / rows): they are blank, and only an inverse block shows
      for (let x = row.ch.length; x < C; x++) { const mask = mem.get(li * 4096 + x); if (mask) { const tr = treat(mask, 0); if (tr.bit & INV) group(tr).text.push({ ch: ' ', a: 0, x: this.x0 + x * W, y, w: tr.w, bit: tr.bit, heavy: 0 }); } }
    });
    if (c.cursor) { const y = this.y0 + c.cursor.row * H - c.shift * s, x = this.x0 + c.cursor.col * W, row = c.rows[c.cursor.row], tr = treat(0, c.typing ? 1 : 3);
      if (tr.dim > 0.004) group(tr).text.push({ ch: row.ch[c.cursor.col] ?? ' ', a: (row.at[c.cursor.col] || 0) ^ INV, x, y, w: 0, bit: 0, heavy: 0 }); }
    const fixed = c.rows.find(r => r.fixed); if (fixed) { const y = this.y0 + this.contentRows * H, G = group(rest[2]); for (let x = 0; x < C; x++) if (fixed.ch[x] !== ' ') G.fixed.push({ ch: fixed.ch[x], a: 0, x: this.x0 + x * W, y, w: 0, bit: 0, heavy: 0 }); }
    for (const r of c.rules) group(rest[2]).rules.push(r);
    let lit = 0; const grey = v => { const q = Math.round(255 * v); return `rgb(${q},${q},${q})`; };
    const draw = (ctx, G, k) => { let sum = 0;
      if (G.text.length) { ctx.save(); ctx.beginPath(); ctx.rect(0, this.y0, this.width, contentH); ctx.clip(); for (const it of G.text) sum += this._paint(ctx, it, k); ctx.restore(); }
      for (const it of G.fixed) sum += this._paint(ctx, it, k); ctx.globalAlpha = 1;
      for (const r of G.rules) { ctx.fillStyle = grey(0.5 * k); ctx.fillRect(this.x0, this.y0 + r.row * H + Math.floor(r.scan * this.rowScan) * s, C * W, s); sum += 0.04 * C * k; }
      return sum; };
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, this.width, this.height);
    for (const G of groups.values()) if (G.blur > 0) {                                                    // the soft cells: sharp into the second canvas, then added through the blur
      sg.setTransform(1, 0, 0, 1, 0, 0); sg.globalAlpha = 1; sg.globalCompositeOperation = 'source-over'; sg.fillStyle = '#000'; sg.fillRect(0, 0, this.width, this.height);
      lit += draw(sg, G, 1) * G.dim; g.save(); g.filter = `blur(${G.blur}px)`; g.globalAlpha = G.dim; g.globalCompositeOperation = 'lighter'; g.drawImage(sc, 0, 0); g.restore(); }
    for (const G of groups.values()) if (!(G.blur > 0)) lit += draw(g, G, G.dim);                         // the sharp cells over it
    g.globalAlpha = 1; g.filter = 'none';
    // The map of where the beam is out of focus: the level of the soft rest everywhere, and the beam sharper on every character that is less soft than the rest: its
    // own cell, feathered (no more than that: a whole sharp window round a phrase would show, in the blurred light that falls into it, as a box of raster lines).
    { const m = this._softCtx, k = this.softCanvas.width / this.width, soft = b => smoother(b / (0.45 * this.blurUnit)), R0 = rest[0].blur < 0.3 ? 0 : Math.round(rest[0].blur * 4) / 4, sig = 0.06 * H;
      m.setTransform(k, 0, 0, k, 0, 0); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over'; m.filter = 'none'; m.fillStyle = grey(soft(R0)); m.fillRect(0, 0, this.width, this.height);
      for (const G of groups.values()) if (G.blur !== R0) { m.fillStyle = grey(soft(G.blur)); for (const list of [G.text, G.fixed]) for (const it of list) if (it.ch !== ' ' || (it.a | (it.w > 0 ? it.bit : 0)) & INV) m.fillRect(it.x, it.y - sig, W, H + 2 * sig); }
      m.setTransform(1, 0, 0, 1, 0, 0); m.filter = `blur(${(sig * k).toFixed(2)}px)`; m.drawImage(this.softCanvas, 0, 0); m.filter = 'none'; this.softTexture.needsUpdate = true; this._softUp = true; }
    this.luma = this.texture.userData.luma = lit / (C * this.rows); this.texture.needsUpdate = true; return true;
  }
}
