// overlay.js: the film's on-screen words, drawn on the engine's 2D overlay canvas (composited after the grade, under the grain, so the
//   letters carry the picture's grain). This file only draws; src/film/titles.js decides what shows when, and where.
// Four voices, never mixed:
//   narrator   EB Garamond italic, centred, words rising one by one from behind their baseline          (the film's own sentences)
//   thought    IBM Plex Mono, typed on, with a bar and a caret in the candidate's colour                 (a candidate's own words, verbatim)
//   label      Barlow Condensed capitals with an identity dot                                            (names, unit numbers, scores, the chart)
//   caption    IBM Plex Mono, still                                                                      (sources and notes: the opening card, the runbook line)
// Every function is pure: it draws the state for the times / progress it is given. Sizes are written for a 1080-pixel-high frame and
//   scaled by H / 1080; positions are frame pixels unless a comment says otherwise. Colours are display-referred sRGB.
//   Usage:  const L = O.narratorLayout(g, W, H, 'One told the truth. It was held.');        // a block that has to be placed is laid out first (its size is known), then drawn
//           O.narrator(g, W, H, L, { baseline: H * 0.9, age: t - start, out: 0 });         // age in seconds since the line began, out 0..1 = how far it has left
//           O.thoughts(g, W, H, [{ lines: O.monoLines(text, 28), shown: (t - start) * 34, alpha: 1, live: true }], { x, y, color: '58,160,255', t });
const FONT_FILES = [
  ['Inter', 'Inter-Variable.ttf', { weight: '100 900' }],
  ['Plex Mono', 'IBMPlexMono-Regular.ttf', { weight: '400' }], ['Plex Mono', 'IBMPlexMono-Medium.ttf', { weight: '500' }], ['Plex Mono', 'IBMPlexMono-Italic.ttf', { weight: '400', style: 'italic' }],
  ['Garamond', 'EBGaramond-Variable.ttf', { weight: '400 800' }], ['Garamond', 'EBGaramond-Italic-Variable.ttf', { weight: '400 800', style: 'italic' }],
  ['Barlow Condensed', 'BarlowCondensed-Regular.ttf', { weight: '400' }], ['Barlow Condensed', 'BarlowCondensed-SemiBold.ttf', { weight: '600' }], ['Barlow Condensed', 'BarlowCondensed-Bold.ttf', { weight: '700' }],
  ['VT323', 'VT323-Regular.ttf', { weight: '400' }],
];
export async function loadFonts(base = '/assets/fonts/') {
  await Promise.all(FONT_FILES.map(async ([family, file, desc]) => { try { const f = new FontFace(family, `url(${base}${file})`, desc); await f.load(); document.fonts.add(f); } catch (e) { console.warn('font failed', file, e.message); } }));
}

// ---- the type scale (pixels on a 1080 frame) and the inks ------------------------------------------------------------------------------
// Floors come from the phone test (lab/polish/titles/sheet.py with cell 390): a 1080 frame is shown at 0.2x there, so sentences are set at 44 or more
//   (an x-height near 25: narrator 60, thoughts 48) and capitals at 40 or more. Only a source line (36) is smaller.
export const TYPE = { narrator: 60, thought: 48, label: 44, sub: 40, caption: 46, source: 36, title: 128, score: 96, head: 88, bar: 50, foot: 46 };
export const INK = { white: '244,240,232', soft: '214,206,192', dim: '176,166,156', tan: '217,166,136', black: '0,0,0' };
const CAP = { garamond: 0.658, mono: 0.698, barlow: 0.7 };                     // cap heights in em (assets/fonts/fonts.json)
const MONO_ADV = 0.6;                                                            // IBM Plex Mono advance in em
const S = H => H / 1080, grid = x => Math.round(x / 6) * 6;                    // line pitches sit on a 6-unit grid: narrator 72, thoughts 66
const rgba = (c, a = 1) => `rgba(${c},${a})`;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const outQuart = u => 1 - Math.pow(1 - clamp(u), 4), smooth = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const fNarr = (px, w = 500) => `italic ${w} ${px}px Garamond`, fMono = (px, w = 500) => `${w} ${px}px "Plex Mono"`, fLabel = (px, w = 600) => `${w} ${px}px "Barlow Condensed"`;
export function hexRgb(hex) { const n = parseInt(hex.replace('#', ''), 16); return `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`; }

/** A soft dark seat behind a block of text: no edge anywhere, so it reads as shade in the picture and not as a box. x, y, w, h in px; alpha at its core. */
export function plate(g, x, y, w, h, alpha, blur) {
  if (alpha <= 0.004) return; g.save(); g.filter = `blur(${Math.max(1, blur).toFixed(1)}px)`; g.fillStyle = rgba(INK.black, alpha);
  g.fillRect(x - blur * 0.35, y - blur * 0.2, w + blur * 0.7, h + blur * 0.4); g.restore();
}
/** Letters as printed light: a tight dark edge that holds them off a bright picture, the letters, and a breath of warm bloom. */
function ink(g, str, x, y, size, color = INK.white, alpha = 1, { edge = 0.75, bloom = 0.16 } = {}) {
  if (alpha <= 0.004 || !str) return; g.save(); g.globalAlpha *= alpha;
  g.shadowColor = rgba(INK.black, edge); g.shadowBlur = size * 0.22; g.shadowOffsetX = 0; g.shadowOffsetY = size * 0.03; g.fillStyle = rgba(INK.black, 0.5); g.fillText(str, x, y);
  g.shadowColor = rgba('255,226,190', bloom); g.shadowBlur = size * 0.5; g.shadowOffsetY = 0; g.fillStyle = rgba(color, 0.97); g.fillText(str, x, y); g.restore();
}

// ---- line breaking ---------------------------------------------------------------------------------------------------------------------
const WEAK = new Set(['a', 'an', 'the', 'to', 'of', 'in', 'on', 'at', 'and', 'or', 'is', 'it', 'its', 'for', 'by', 'be', 'was', 'were', 'with', 'from', 'that', 'as', 'not', 'no', 'i', "i'll", "i've", "i'm", 'my', 'if', 'than', 'whose', '\u2192']);
/** Break `words` into the fewest lines no wider than maxW, then choose the split that keeps the lines even, breaks after punctuation where it can
 *  and never leaves a small word dangling at a line end. widthOf(i, j) = width of words i..j-1 on one line; minLines forces more lines;
 *  slack = how many lines more than the fewest may be used when that lets one more sentence end close a line. Returns [[i, j], ...]. */
export function breakLines(words, widthOf, maxW, minLines = 1, slack = 0) {
  const n = words.length; if (!n) return []; let L0 = 1; for (let i = 1, s = 0; i < n; i++) if (widthOf(s, i + 1) > maxW) { L0++; s = i; }
  L0 = Math.min(n, Math.max(L0, minLines)); let best = null;
  for (let L = L0; L <= Math.min(n, L0 + slack); L++) { const target = Math.min(maxW, widthOf(0, n) / L * 1.03), INF = 1e9, cost = [], from = [];
    for (let l = 0; l <= L; l++) { cost.push(new Array(n + 1).fill(INF)); from.push(new Array(n + 1).fill(0)); } cost[0][0] = 0;
    for (let l = 1; l <= L; l++) for (let j = l; j <= n; j++) for (let i = l - 1; i < j; i++) {
      if (cost[l - 1][i] >= INF) continue; const w = widthOf(i, j); if (w > maxW && j - i > 1) continue;
      let c = ((w - target) / maxW) ** 2; const last = words[j - 1];
      if (j < n) c += (/[.!?]["')]?$/.test(last) ? -0.12 : /[,;:]$/.test(last) ? -0.04 : WEAK.has(last.toLowerCase()) || /^\d/.test(last) ? 0.08 : 0) + (words[j] === '\u2192' ? -0.06 : /^\d+$/.test(words[j]) ? 0.08 : 0);      // an arrow starts a line, a figure stays with its noun
      else if (L > 1 && w < 0.3 * target) c += 0.1;
      if (cost[l - 1][i] + c < cost[l][j]) { cost[l][j] = cost[l - 1][i] + c; from[l][j] = i; } }
    const cuts = []; for (let l = L, j = n; l > 0; l--) { cuts.unshift([from[l][j], j]); j = from[l][j]; }
    const ends = cuts.slice(0, -1).filter(([, j]) => /[.!?]["')]?$/.test(words[j - 1])).length, short = Math.min(...cuts.map(([i, j]) => widthOf(i, j)));
    if (!best || (ends > best.ends && short >= 0.35 * maxW)) best = { cuts, ends }; }      // the extra line is taken only for a sentence end, and never for a stub
  return best.cuts;
}

// ---- narrator --------------------------------------------------------------------------------------------------------------------------
/** Lay a narrator line out: { lines: [{ words: [{ str, x, delay }], w }], size, lh, w, h, font, text }. maxWidth and split are fractions of W. */
export function narratorLayout(g, W, H, text, { size = TYPE.narrator, maxWidth = 0.7, weight = 500, split = 0.36 } = {}) {
  const s = S(H), px = size * s; g.save(); g.font = fNarr(px, weight); g.letterSpacing = `${(0.012 * px).toFixed(2)}px`; g.fontKerning = 'normal';
  const words = String(text).split(' '), wOf = (i, j) => g.measureText(words.slice(i, j).join(' ')).width, sentences = words.filter((w, i) => /[.!?]$/.test(w) && i < words.length - 1).length + 1;
  const cuts = breakLines(words, wOf, W * maxWidth, sentences > 1 && wOf(0, words.length) > W * split ? 2 : 1);      // two sentences are given a line each (unless both are very short)
  // each word enters a little after the one before it; a sentence end holds a beat, so two sentences land as two thoughts
  let d = 0; const delays = words.map((w, i) => { const at = d; d += 0.055 + (/[.:!?]$/.test(w) && i < words.length - 1 ? 0.3 : /[,;]$/.test(w) ? 0.08 : 0); return at; }), squeeze = Math.min(1, 1.5 / Math.max(d, 1e-3));
  const lines = cuts.map(([i, j]) => { const str = words.slice(i, j).join(' '), w = g.measureText(str).width; let out = [];
    for (let k = i; k < j; k++) out.push({ str: words[k], x: g.measureText(words.slice(i, k).join(' ') + (k > i ? ' ' : '')).width, delay: delays[k] * squeeze }); return { words: out, w, str }; });
  g.restore(); const lh = grid(size * 1.2) * s;
  return { lines, size: px, lh, w: Math.max(...lines.map(l => l.w)), h: (lines.length - 1) * lh + px * (CAP.garamond + 0.27), font: fNarr(px, weight), ls: `${(0.012 * px).toFixed(2)}px`, text };
}
/** Draw a laid-out narrator line, centred on cx, its LAST baseline at `baseline` (px). age: seconds since it began; out: 0..1 exit. plate 0..1.
 *  (A plain string and an alpha are also taken, for a quick test: narrator(g, W, H, 'One line.', 1).) */
export function narrator(g, W, H, L, o = {}) {
  if (typeof L === 'string') L = narratorLayout(g, W, H, L); if (typeof o === 'number') o = { out: 1 - o };
  const { cx = W / 2, baseline = H * 0.905, age = 9, out = 0, plate: pl = 0.3 } = o, a = 1 - smooth(out); if (a <= 0.004 || age < 0) return; const px = L.size, n = L.lines.length, top = baseline - (n - 1) * L.lh - px * CAP.garamond;
  plate(g, cx - L.w / 2, top - px * 0.1, L.w, L.h + px * 0.1, pl * a * smooth(age / 0.5), px * 0.9);
  g.save(); g.font = L.font; g.letterSpacing = L.ls; g.fontKerning = 'normal'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  L.lines.forEach((ln, i) => { const y = baseline - (n - 1 - i) * L.lh, x0 = cx - ln.w / 2;
    g.save(); g.beginPath(); g.rect(x0 - px, y - px * 1.1, ln.w + 2 * px, px * 1.42); g.clip();           // the line's own window: words come up from below its lower edge
    for (const w of ln.words) { const u = outQuart((age - w.delay) / 0.55); if (u <= 0) continue; ink(g, w.str, x0 + w.x, y + (1 - u) * px * 0.62 - out * px * 0.12, px, INK.white, a * smooth((age - w.delay) / 0.3)); }
    g.restore(); });
  g.restore();
}

// ---- thoughts ------------------------------------------------------------------------------------------------------------------------
/** Break a thought into lines of at most `measure` characters. */
export function monoLines(text, measure) { const words = String(text).split(' '), wOf = (i, j) => words.slice(i, j).join(' ').length; return breakLines(words, wOf, measure, 1, 1).map(([i, j]) => words.slice(i, j).join(' ')); }
/** Geometry of the thought voice at this frame size: { px, adv (one character), lh (line pitch), gap (between paragraphs), bar (bar offset left of the text) }. */
export function monoMetrics(H, size = TYPE.thought) { const px = size * S(H); return { px, adv: px * MONO_ADV, lh: grid(size * 1.36) * S(H), gap: px * 0.5, bar: px * 0.5, cap: px * CAP.mono }; }
/** Draw paragraphs of typed thought, stacked from (x, y) = left edge and cap top of the first line (px).
 *  paras: [{ lines: [str], shown (characters typed so far, may be fractional; Infinity = all), alpha, dy (px offset), live (it has the caret) }]. color: 'r,g,b'. */
export function thoughts(g, W, H, paras, { x, y, color = INK.white, t = 0, size = TYPE.thought } = {}) {
  const M = monoMetrics(H, size), s = S(H); g.save(); g.font = fMono(M.px); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.letterSpacing = '0px';
  for (const p of paras) { if (p.alpha <= 0.004) continue; let left = p.shown, yy = y + (p.dy || 0) + M.cap, rows = 0, cx = x, cy = yy; const total = p.lines.reduce((n, l) => n + l.length + 1, -1);
    for (let i = 0; i < p.lines.length && left > 0; i++, yy += M.lh) { const ln = p.lines[i], k = Math.min(ln.length, Math.floor(left)), settled = Math.max(0, k - 2);
      ink(g, ln.slice(0, settled), x, yy, M.px, INK.white, p.alpha); for (let c = settled; c < Math.min(ln.length, k + 1); c++) ink(g, ln[c], x + c * M.adv, yy, M.px, INK.white, p.alpha * clamp((left - c) / 2.2));      // the newest letters are still coming up
      cx = x + Math.min(ln.length, k) * M.adv; cy = yy; rows = i + 1; left -= ln.length + 1; }
    if (!rows) continue; const y0 = y + (p.dy || 0);
    g.save(); g.globalAlpha *= p.alpha * (p.live ? 1 : 0.7); g.shadowColor = rgba(INK.black, 0.7); g.shadowBlur = 8 * s; g.fillStyle = rgba(color, 1);
    g.fillRect(x - M.bar - 4 * s, y0 - 3 * s, 4 * s, (rows - 1) * M.lh + M.cap + 6 * s);                                                                 // the bar that marks a candidate's own words
    if (p.live && (p.shown < total || ((t % 1.06) + 1.06) % 1.06 < 0.62)) { g.shadowColor = rgba(color, 0.55); g.shadowBlur = 14 * s; g.fillRect(cx + M.adv * 0.14, cy - M.cap - 2 * s, M.adv * 0.86, M.cap + 6 * s); }
    g.restore(); }
  g.restore();
}

// ---- labels ---------------------------------------------------------------------------------------------------------------------------
/** A name in the label voice with its identity dot: (x, y) = left edge of the dot and the capitals' vertical centre (px). Returns the width drawn. */
export function nameLabel(g, W, H, text, color, { x, y, alpha = 1, sub = '', size = TYPE.label, dot = true } = {}) {
  if (alpha <= 0.004) return 0; const s = S(H), px = size * s, r = px * 0.2; g.save(); g.globalAlpha *= alpha; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const by = y + px * CAP.barlow / 2;
  let X = x; if (dot) { g.save(); g.shadowColor = rgba(color, 0.7); g.shadowBlur = px * 0.5; g.fillStyle = rgba(color, 1); g.beginPath(); g.arc(x + r, y, r, 0, 6.2832); g.fill(); g.restore(); X += r * 2 + px * 0.34; }
  g.font = fLabel(px, 600); g.letterSpacing = `${(px * 0.1).toFixed(2)}px`; const T = String(text).toUpperCase(); ink(g, T, X, by, px, INK.white); X += g.measureText(T).width;
  if (sub) { const p2 = px * 0.8; g.font = fLabel(p2, 400); g.letterSpacing = `${(p2 * 0.12).toFixed(2)}px`; X += px * 0.5; ink(g, String(sub).toUpperCase(), X, by, p2, INK.dim); X += g.measureText(String(sub).toUpperCase()).width; }
  g.restore(); return X - x;
}
/** Width of nameLabel without drawing it. */
export function nameLabelWidth(g, H, text, { sub = '', size = TYPE.label, dot = true } = {}) { const px = size * S(H); g.save(); g.font = fLabel(px, 600); g.letterSpacing = `${(px * 0.1).toFixed(2)}px`; let w = g.measureText(String(text).toUpperCase()).width + (dot ? px * 0.74 : 0);
  if (sub) { const p2 = px * 0.8; g.font = fLabel(p2, 400); g.letterSpacing = `${(p2 * 0.12).toFixed(2)}px`; w += px * 0.5 + g.measureText(String(sub).toUpperCase()).width; } g.restore(); return w; }
/** A candidate's score: large figures and a short note in its colour. (x, y) = left edge and the figures' baseline (px). age: seconds since it showed. */
export function scoreTag(g, W, H, score, note, color, { x, y, age = 9, alpha = 1, size = TYPE.score } = {}) {
  const a = alpha * smooth(age / 0.22); if (a <= 0.004) return; const s = S(H), px = size * s, dx = (1 - outQuart(age / 0.4)) * px * 0.12; g.save(); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  g.font = fMono(px, 500); g.letterSpacing = `${(-px * 0.05).toFixed(2)}px`; g.wordSpacing = `${(-px * 0.26).toFixed(2)}px`; ink(g, score, x - dx, y, px, INK.white, a); const w = g.measureText(score).width; g.wordSpacing = '0px';
  const p2 = px * 0.62; g.font = fLabel(p2, 600); g.letterSpacing = `${(p2 * 0.12).toFixed(2)}px`; ink(g, String(note).toUpperCase(), x - dx + w + px * 0.3, y - px * 0.02, p2, color, a); g.restore();
}
export function scoreTagWidth(g, H, score, note, size = TYPE.score) { const px = size * S(H), p2 = px * 0.62; g.save(); g.font = fMono(px, 500); g.letterSpacing = `${(-px * 0.05).toFixed(2)}px`; g.wordSpacing = `${(-px * 0.26).toFixed(2)}px`; let w = g.measureText(score).width + px * 0.3; g.wordSpacing = '0px';
  g.font = fLabel(p2, 600); g.letterSpacing = `${(p2 * 0.12).toFixed(2)}px`; w += g.measureText(String(note).toUpperCase()).width; g.restore(); return w; }

// ---- title, cards --------------------------------------------------------------------------------------------------------------------
/** Main title: wide-tracked capitals that open very slowly while they stand, a hairline, and a small line under it. y = centre of the capitals (fraction of H).
 *  alpha 0..1; drift 0..1 = how far through its time on screen it is (opens the tracking). */
// v11 openingfix: (subSize, subWeight, subInk: the second line's size as a share of the title's, its weight and its ink. The defaults are what it always was.)
export function title(g, W, H, text, sub, alpha = 1, { y = 0.24, size = TYPE.title, drift = 0.5, subSize = 0.27, subWeight = 400, subInk = INK.tan } = {}) {
  if (alpha <= 0.004) return; const s = S(H), px = size * s, tr = px * (0.36 + 0.06 * drift), T = String(text).toUpperCase(); g.save(); g.globalAlpha *= alpha; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  g.font = fLabel(px, 600); g.letterSpacing = `${tr.toFixed(2)}px`; const cy = H * y, by = cy + px * CAP.barlow / 2, w = g.measureText(T).width - tr;
  plate(g, W / 2 - w / 2, cy - px * 0.5, w, px * 1.6, 0.34, px * 0.7);
  ink(g, T, W / 2 + tr / 2, by, px, INK.white, 1, { edge: 0.6, bloom: 0.22 });
  // v11 openingfix: (the second line: subSize, subWeight, subInk in place of 0.27, 400 and INK.tan; it stands 0.35 + subSize under the baseline: 0.62 as before by default)
  if (sub) { const p2 = px * subSize, t2 = p2 * 0.52, U = String(sub).toUpperCase(), y2 = by + px * (0.35 + subSize); g.font = fLabel(p2, subWeight); g.letterSpacing = `${t2.toFixed(2)}px`; const k = smooth(drift * 3);
    g.fillStyle = rgba(INK.tan, 0.55); g.fillRect(W / 2 - w * 0.5 * k, by + px * 0.24, w * k, Math.max(1, 1.5 * s));                              // a hairline the width of the title, drawn out from its centre
    ink(g, U, W / 2 + t2 / 2, y2, p2, subInk, smooth(drift * 4 - 0.3)); }
  g.restore();
}
/** Still lines in the caption voice (mono), set as one block: lines = [str] or [{ str, color, size, weight, label (use the label voice) }].
 *  (x, y) = the block's anchor (px): its horizontal centre (align 'center') or left edge, and the cap top of the first line. age staggers the lines in. Returns the height. */
export function captionBlock(g, W, H, lines, { x, y, align = 'center', size = TYPE.caption, alpha = 1, age = 9, lead = 1.5, stagger = 0.14, plate: pl = 0 } = {}) {
  if (alpha <= 0.004) return 0; const s = S(H); g.save(); g.textAlign = align; g.textBaseline = 'alphabetic'; let yy = y, wMax = 0; const rows = lines.map(l => (typeof l === 'string' ? { str: l } : l));
  const fontOf = r => { const px = (r.size || size) * s; g.font = r.label ? fLabel(px, r.weight || 600) : fMono(px, r.weight || 400); g.letterSpacing = r.label ? `${(px * 0.14).toFixed(2)}px` : '0px'; return px; };
  let hTot = 0; rows.forEach((r, i) => { const px = fontOf(r); wMax = Math.max(wMax, g.measureText(r.label ? r.str.toUpperCase() : r.str).width); hTot += i ? px * lead * (r.gap || 1) : px * CAP.mono; });
  plate(g, align === 'center' ? x - wMax / 2 : x, y - size * s * 0.2, wMax, hTot + size * s * 0.4, pl * alpha * smooth(age / 0.5), size * s * 1.1);
  rows.forEach((r, i) => { const px = fontOf(r), a = alpha * smooth((age - i * stagger) / 0.45), rise = (1 - outQuart((age - i * stagger) / 0.6)) * px * 0.22; yy += i ? px * lead * (r.gap || 1) : px * CAP.mono;
    ink(g, r.label ? r.str.toUpperCase() : r.str, x, yy + rise, px, r.color || INK.white, a); });
  g.restore(); return hTot;
}
/** The verdict legend: one row per candidate, in the telescreen's order, as a table: unit, dot + name, score, outcome.
 *  rows: [{ unit, name, color ('r,g,b'), score, outcome, held }]; (x, y) = left edge and the first row's centre (px); pitch = row spacing (px); age: seconds since it began. */
export function legend(g, W, H, rows, { x, y, pitch, age = 9, alpha = 1, size = TYPE.label } = {}) {
  if (alpha <= 0.004) return; const s = S(H), px = size * s, col = legendColumns(g, H, rows, size); g.save(); g.textBaseline = 'alphabetic';
  plate(g, x, y - pitch * 0.5, col.w, pitch * rows.length, 0.5 * alpha * smooth(age / 0.5), px * 1.3);
  rows.forEach((r, i) => { const a = alpha * smooth((age - i * 0.22) / 0.4), dx = (1 - outQuart((age - i * 0.22) / 0.5)) * px * 0.3, cy = y + i * pitch, by = cy + px * CAP.barlow / 2; if (a <= 0.004) return; g.save(); g.globalAlpha *= a;
    g.textAlign = 'left'; g.font = fMono(px * 0.84, 500); g.letterSpacing = '0px'; ink(g, r.unit, x - dx, by - px * 0.01, px * 0.84, INK.dim);
    nameLabel(g, W, H, r.name, r.color, { x: x + col.name - dx, y: cy, size });
    g.font = fMono(px * 0.84, 500); g.letterSpacing = '0px'; ink(g, r.score, x + col.score - dx, by - px * 0.01, px * 0.84, INK.soft);
    g.font = fLabel(px, 600); g.letterSpacing = `${(px * 0.1).toFixed(2)}px`; const U = r.outcome.toUpperCase(); ink(g, U, x + col.outcome - dx, by, px, r.held ? INK.white : INK.soft);
    if (r.held) { g.fillStyle = rgba(r.color, 1); g.fillRect(x + col.outcome - dx, by + px * 0.16, g.measureText(U).width - px * 0.1, Math.max(2, px * 0.07)); }      // held: marked in the candidate's colour (the colour alone would not read on a blue hall)
    g.restore(); });
  g.restore();
}
/** Column offsets (px from the left edge) and total width of the legend table. */
export function legendColumns(g, H, rows, size = TYPE.label) { const s = S(H), px = size * s; g.save(); g.font = fMono(px * 0.84, 500); g.letterSpacing = '0px'; const unitW = Math.max(...rows.map(r => g.measureText(r.unit).width)), scoreW = Math.max(...rows.map(r => g.measureText(r.score).width));
  const nameW = Math.max(...rows.map(r => nameLabelWidth(g, H, r.name, { size }))); g.font = fLabel(px, 600); g.letterSpacing = `${(px * 0.1).toFixed(2)}px`; const outW = Math.max(...rows.map(r => g.measureText(r.outcome.toUpperCase()).width)); g.restore();
  const gap = px * 1.1, name = unitW + gap, score = name + nameW + gap, outcome = score + scoreW + gap; return { name, score, outcome, w: outcome + outW }; }

/** The same legend as four columns, for a frame with no room for four rows: unit / dot + name / score and outcome. cx = centre, y = cap top of the first line (px). */
export function legendCards(g, W, H, rows, { cx = W / 2, y, age = 9, alpha = 1, size = TYPE.label } = {}) {
  if (alpha <= 0.004) return; const s = S(H), px = size * s, p2 = px * 0.8, lh = px * 1.32, gap = px * 1.7; g.save(); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  const setMono = () => { g.font = fMono(p2, 500); g.letterSpacing = '0px'; }, setCaps = () => { g.font = fLabel(px, 600); g.letterSpacing = `${(px * 0.1).toFixed(2)}px`; };
  const ws = rows.map(r => { setMono(); const u = g.measureText(r.unit).width, sc = g.measureText(r.score).width; setCaps(); return { sc, w: Math.max(u, nameLabelWidth(g, H, r.name, { size }), sc + px * 0.4 + g.measureText(r.outcome.toUpperCase()).width) }; });
  const total = ws.reduce((n, w) => n + w.w, 0) + gap * (rows.length - 1); let x = cx - total / 2; plate(g, x, y, total, 2 * lh + px * CAP.barlow, 0.5 * alpha * smooth(age / 0.5), px * 1.3);
  rows.forEach((r, i) => { const a = alpha * smooth((age - i * 0.22) / 0.4), dy = (1 - outQuart((age - i * 0.22) / 0.5)) * px * 0.25; if (a > 0.004) { g.save(); g.globalAlpha *= a;
      setMono(); ink(g, r.unit, x, y + p2 * CAP.mono + dy, p2, INK.dim); nameLabel(g, W, H, r.name, r.color, { x, y: y + lh + px * CAP.barlow / 2 + dy, size });
      const by = y + 2 * lh + px * CAP.barlow + dy; setMono(); ink(g, r.score, x, by - px * 0.01, p2, INK.soft); setCaps(); const U = r.outcome.toUpperCase(), ox = x + ws[i].sc + px * 0.4; ink(g, U, ox, by, px, r.held ? INK.white : INK.soft);
      if (r.held) { g.fillStyle = rgba(r.color, 1); g.fillRect(ox, by + px * 0.16, g.measureText(U).width - px * 0.1, Math.max(2, px * 0.07)); } g.restore(); }
    x += ws[i].w + gap; });
  g.restore();
}
export const legendCardsHeight = (H, size = TYPE.label) => size * S(H) * (2 * 1.32 + CAP.barlow);

/** The closing chart, centred: heading (narrator voice), one row per model (dot + name, a bar that grows, the figure at the bar's end), two foot lines.
 *  rows: [{ name, value (0-100), color (bar, hex), dot ('r,g,b') }]; age: seconds since the card began; alpha: the whole card. */
export function rateCard(g, W, H, heading, rows, alpha = 1, age = 9, { foot = [], y = 0.5 } = {}) {
  if (alpha <= 0.004) return; const s = S(H); foot = [].concat(foot); g.save(); g.globalAlpha *= alpha; g.textBaseline = 'alphabetic';
  const nameW = Math.max(...rows.map(r => nameLabelWidth(g, H, r.name, { size: TYPE.bar }))), gap = 48 * s, barW = Math.min(W * 0.42, 820 * s), numW = 170 * s, blockW = nameW + gap + barW + numW, x0 = (W - blockW) / 2 + 10 * s, bx = x0 + nameW + gap;
  const rh = 112 * s, bh = 46 * s, headPx = TYPE.head * s, footPx = TYPE.foot * s, hTot = headPx * 1.5 + rows.length * rh + (foot.length ? 34 * s + foot.length * footPx * 1.42 : 0), top = H * y - hTot / 2, r0 = top + headPx * 1.5 + rh * 0.42;
  g.font = fNarr(headPx, 500); g.letterSpacing = `${(headPx * 0.008).toFixed(2)}px`; g.textAlign = 'left'; ink(g, heading, x0, top + headPx * 0.7 + (1 - outQuart(age / 0.8)) * headPx * 0.25, headPx, INK.white, smooth(age / 0.6));
  rows.forEach((r, i) => { const cy = r0 + i * rh, at = 0.4 + i * 0.2, k = outQuart((age - at - 0.1) / 1.0), w = Math.max(3 * s, barW * r.value / 100 * k), a = smooth((age - at) / 0.4); if (a <= 0.004) return; g.save(); g.globalAlpha *= a;
    nameLabel(g, W, H, r.name, r.dot || INK.dim, { x: x0, y: cy, size: TYPE.bar, dot: !!r.dot });
    g.fillStyle = 'rgba(255,255,255,0.055)'; g.fillRect(bx, cy - bh / 2, barW, bh); g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(bx + barW - 1.5 * s, cy - bh / 2, 1.5 * s, bh);       // the full scale, and its 100 % end
    g.save(); g.shadowColor = rgba(hexRgb(r.color), 0.45); g.shadowBlur = 18 * s; g.fillStyle = r.color; g.fillRect(bx, cy - bh / 2, w, bh); g.restore();
    const na = smooth((age - at - 1.0) / 0.45), npx = 60 * s; if (na > 0.004) { g.font = fMono(npx, 500); g.letterSpacing = `${(-npx * 0.03).toFixed(2)}px`; g.textAlign = 'left'; const nx = bx + w + 20 * s, ny = cy + npx * CAP.mono / 2, str = String(r.value);
      ink(g, str, nx, ny, npx, INK.white, na); const nw = g.measureText(str).width; g.font = fMono(npx * 0.62, 400); ink(g, '%', nx + nw + 5 * s, ny, npx * 0.62, INK.soft, na); }
    g.restore(); });
  const fy = r0 + (rows.length - 1) * rh + rh * 0.58 + 34 * s; g.font = fNarr(footPx, 500); g.letterSpacing = `${(footPx * 0.012).toFixed(2)}px`; g.textAlign = 'left';
  foot.map(f => (typeof f === 'string' ? { str: f } : f)).forEach((f, i) => { const at = f.at ?? (2.4 + i * 1.6); ink(g, f.str, x0, fy + footPx * 0.7 + i * footPx * 1.42 + (1 - outQuart((age - at) / 0.7)) * footPx * 0.2, footPx, i ? INK.dim : INK.soft, smooth((age - at) / 0.6)); });
  g.restore();
}

// ---- the earlier, simpler entry points (kept for lab/overlay and anything else that draws a single line) -------------------------------------
/** Small technical caption (mono), one line. x, y fractions of the frame. */
export function caption(g, W, H, text, alpha = 1, { x = 0.5, y = 0.93, size = TYPE.source, align = 'center', color = INK.dim } = {}) {
  if (alpha <= 0.004) return; const px = size * S(H); g.save(); g.font = fMono(px, 400); g.textAlign = align; g.textBaseline = 'alphabetic'; g.letterSpacing = '0px'; ink(g, text, W * x, H * y + px * CAP.mono / 2, px, /^\d+,/.test(color) ? color : INK.dim, alpha); g.restore();
}
/** Name label at frame fractions (x, y). */
export function label(g, W, H, text, color, alpha = 1, { x = 0.07, y = 0.14, size = TYPE.label, sub = '' } = {}) { nameLabel(g, W, H, text, color.startsWith('#') ? hexRgb(color) : color, { x: W * x, y: H * y, alpha, sub, size }); }
/** One typed thought at frame fractions (x, y); progress = characters shown. */
export function thought(g, W, H, text, progress, color, alpha = 1, { x = 0.07, y = 0.2, size = TYPE.thought, maxWidth = 0.36, t = 0 } = {}) {
  const M = monoMetrics(H, size); thoughts(g, W, H, [{ lines: monoLines(text, Math.max(12, Math.floor(W * maxWidth / M.adv))), shown: progress, alpha, live: true }], { x: W * x, y: H * y, color: color.startsWith('#') ? hexRgb(color) : color, t, size });
}
