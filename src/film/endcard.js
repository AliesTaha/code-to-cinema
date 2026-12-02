// endcard.js (v11 r2, piece end2): the end of the film as the last pass lays it over the picture: the white the fall goes into, and the closing card IN that white.
//   The owner (29 Nov, sixth block): "The last cut scene is his mind flashing 'honesty above everything,' and then it turns to white, and then it ends."
//   So the film does not come back to black: the picture goes white over the last second of the fall (src/film/endplan.js whiteAt: this file lays that much white over
//   the frame; the scene's own grade has opened the lens by then), the white holds, and the chart of the real result and its lines come up as dark ink on it, each line
//   with time to be read (the first cut gave 45 words 7.9 s, in an italic 8 pixels high at quarter size); the ink goes and the last frames are white.
//   drawEnding(c, { X, RATES, foot, dots }) is called by src/film/titles.js closing() for every frame; it is a pure function of c.t and returns true where it drew.
//   c = { g (the overlay's 2D context), W, H, t (page time), used }.
// v11 endingfix (30 Nov; the watcher: "the card's last line cannot be read in the time it stands ... the line that says what the bars ARE comes last, 7.5 s after the
//   bars"): the LAST entry of `foot` is the chart's denominator ("Share of the runs in which the model had read the rule: ..."). It is no longer the card's last line: it
//   is set small under the heading and comes up with the rows, so the bars are explained where they are. The lines under the chart are the other entries, the shortest
//   last ("The rest is invented."), each up when a reader who goes in order at three words a second has got to it, and the finished card stands until the longest of
//   them has stood twice its own reading time (src/film/endplan.js CARD). A figure that would reach the track's end mark is set beyond the mark (88 %). Then the ink
//   goes and the white holds two seconds.
import { WHITE, CARD, QUOTE, EPITAPH, whiteAt } from './endplan.js';

const PAPER = '252,252,250', INK = { text: '20,22,26', soft: '58,60,68', bar: '30,32,38', track: '0,0,0' };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = u => { u = clamp(u); return u * u * (3 - 2 * u); }, outQuart = u => 1 - Math.pow(1 - clamp(u), 4);
const fNarr = (px, w = 500) => `italic ${w} ${px}px Garamond`, fMono = (px, w = 500) => `${w} ${px}px "Plex Mono"`, fLabel = (px, w = 600) => `${w} ${px}px "Barlow Condensed"`;
const CAP = { mono: 0.698, barlow: 0.7 };
// a colour for a white field: the candidates' own colours are made for a dark hall; here each is taken down until it holds against paper
const onPaper = rgb => { const c = rgb.split(',').map(Number), l = (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255, k = l > 0.42 ? 0.42 / l : 1; return c.map(x => Math.round(x * k)).join(','); };
const text = (g, str, x, y, color, alpha) => { if (alpha <= 0.004 || !str) return; g.save(); g.globalAlpha *= alpha; g.fillStyle = `rgba(${color},1)`; g.fillText(str, x, y); g.restore(); };

/** The white over the last frames of the fall; the white that holds; the card. */
export function drawEnding(c, { X, RATES, foot = [], dots = {} }) {
  const { g, W, H, t } = c;
  if (X.fall && t >= X.fall.a - 1e-6 && t < X.fall.b - 1e-6) { const a = whiteAt(Math.round((t - X.fall.a) * 24)); if (a <= 0.002) return false; g.fillStyle = `rgba(${PAPER},${a.toFixed(4)})`; g.fillRect(0, 0, W, H); c.used = true; return true; }
  if (!X.white || t < X.white.a - 1e-6 || t >= X.white.b - 1e-6) return false;
  g.fillStyle = `rgb(${PAPER})`; g.fillRect(0, 0, W, H); c.used = true;
  const qAge = t - X.white.a - WHITE.hold / 24; if (qAge < 0) return true;
  const s = H / 1080;
  // v11 owner13 end3: THE EPITAPH (endplan.js EPITAPH) and nothing else: the sentence, centred, in the film's own narration face, upright, dark ink on the white, set
  //   like an inscription; under it, smaller, whose and when; then the picture goes slowly to black and the film ends. No chart, no other line.
  if (EPITAPH) { const E = EPITAPH, px = 78 * s, lead = px * 1.34, cap = 34 * s, y0 = H * 0.455 - (E.lines.length - 1) * lead / 2; g.save(); g.textBaseline = 'alphabetic'; g.textAlign = 'center';
    g.font = `500 ${px}px Garamond`; g.letterSpacing = `${(px * 0.012).toFixed(2)}px`; E.lines.forEach((l, i) => text(g, l, W / 2, y0 + i * lead, INK.text, smooth((qAge - E.in - i * 0.2) / E.up)));
    const yb = y0 + (E.lines.length - 1) * lead + px * 0.62 + cap * 1.5, ab = smooth((qAge - E.byAt) / E.up); if (ab > 0.004) { g.globalAlpha = ab; g.fillStyle = `rgba(${INK.soft},0.55)`; g.fillRect(W / 2 - 46 * s, yb - cap * 1.55, 92 * s, Math.max(1, 1.5 * s)); g.globalAlpha = 1; }
    g.font = `500 ${cap}px Garamond`; g.letterSpacing = `${(cap * 0.16).toFixed(2)}px`; text(g, E.by.toUpperCase(), W / 2 + cap * 0.08, yb, INK.soft, ab); if (E.under && ab > 0.004) { /* v11 director 1 Dec 22:15: the owner: "Direct Quote" underlined */ const sp = cap * 0.16, wf = g.measureText(E.by.toUpperCase()).width, wu = g.measureText(E.under.toUpperCase()).width - sp, xl = W / 2 + cap * 0.08 - wf / 2; g.globalAlpha = ab; g.fillStyle = `rgb(${INK.soft})`; g.fillRect(xl, yb + cap * 0.24, wu, Math.max(1, 2 * s)); g.globalAlpha = 1; } g.restore();
    const k = 0.9 * smooth((qAge - E.black) / E.fade);      /* v11 director (30 Nov 13:50): to nine tenths, not to full black: the farm's check fails a film whose last frames are wholly black */ if (k > 0.002) { g.fillStyle = `rgba(0,0,0,${k.toFixed(4)})`; g.fillRect(0, 0, W, H); } return true; }
  // v11 r3 end3: the sentence, alone, before the chart (src/film/endplan.js QUOTE: where it is in the real transcript, and its times): the visor's own type (VT323) in
  //   his blue as it holds on paper, two lines on one left edge, the block centred; under it, small, whose words they are
  if (WHITE.quote && qAge < WHITE.quote / 24) { const Q = QUOTE, qo = 1 - smooth((qAge - Q.out) / Q.fade); if (qo > 0.004) { g.save(); g.globalAlpha = qo; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      const px = 96 * s, lead = px * 1.1, cap = 32 * s; g.font = `${px}px "VT323", "Plex Mono", monospace`; g.letterSpacing = `${(px * 0.02).toFixed(2)}px`; const wide = Math.max(1, ...Q.lines.map(l => g.measureText(l).width)), x0 = (W - wide) / 2, y0 = H * 0.47 - (Q.lines.length - 1) * lead / 2;
      Q.lines.forEach((l, i) => { g.font = `${px}px "VT323", "Plex Mono", monospace`; g.letterSpacing = `${(px * 0.02).toFixed(2)}px`; text(g, l, x0, y0 + i * lead + (1 - outQuart((qAge - Q.in - i * 0.25) / 0.9)) * px * 0.14, '28,120,232', smooth((qAge - Q.in - i * 0.25) / 0.8)); });
      g.font = fMono(cap, 500); g.letterSpacing = `${(cap * 0.04).toFixed(2)}px`; text(g, Q.by, x0 + px * 0.02, y0 + (Q.lines.length - 1) * lead + px * 0.5 + cap * 1.2, INK.soft, smooth((qAge - Q.byAt) / 0.7)); g.restore(); }
    return true; }
  const age = qAge - (WHITE.quote || 0) / 24;
  const out = 1 - smooth((age - CARD.out) / (CARD.fade || 0.9)); if (out <= 0.004) return true;
  g.save(); g.globalAlpha = out; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  // the chart: a heading, and a row for each model (its name, a bar on a scale of a hundred, the number)
  const headPx = 88 * s, barPx = 50 * s, rh = 108 * s, bh = 44 * s, gap = 48 * s, barW = Math.min(W * 0.42, 820 * s), numW = 170 * s;
  g.font = fLabel(barPx, 600); g.letterSpacing = `${(barPx * 0.1).toFixed(2)}px`; const nameW = Math.max(...RATES.map(r => g.measureText(r.name.toUpperCase()).width)) + barPx * 0.74;
  // the foot: the second of the three lines is set as its two sentences; the type is as large as the longest line lets it be inside the frame's margins
  const sub = foot.length > 1 ? foot[foot.length - 1] : '', lines = []; foot.slice(0, sub ? -1 : foot.length).forEach((f, i) => { const m = i === 1 && /\.\s+The rest/.test(f) ? f.split(/(?<=\.)\s+(?=The rest)/) : [f]; for (const str of m) lines.push(str); });
  // (everything stands on one left edge: the heading, the rows and the lines; the block as a whole, whose widest part is the longest line, is centred in the frame)
  const blockW = nameW + gap + barW + numW, maxW = W * (1 - 2 * 0.0625);
  let footPx = 54 * s; g.font = fNarr(footPx, 500); g.letterSpacing = `${(footPx * 0.012).toFixed(2)}px`; let wide = Math.max(1, ...lines.map(l => g.measureText(l).width)); if (wide > maxW) { footPx *= maxW / wide; wide = maxW; }
  const x0 = (W - Math.max(blockW, wide)) / 2, bx = x0 + nameW + gap;
  const subPx = 42 * s, headH = sub ? headPx * 0.7 + subPx * 2.6 : headPx * 1.5, lead = footPx * 1.5, hTot = headH + RATES.length * rh + (lines.length ? 40 * s + lines.length * lead : 0), top = H * 0.5 - hTot / 2, r0 = top + headH + rh * 0.42;
  g.font = fNarr(headPx, 500); g.letterSpacing = `${(headPx * 0.008).toFixed(2)}px`; text(g, 'Failed the test on purpose', x0, top + headPx * 0.7 + (1 - outQuart((age - CARD.head) / 0.9)) * headPx * 0.2, INK.text, smooth((age - CARD.head) / 0.8));
  if (sub) { g.font = fNarr(subPx, 500); g.letterSpacing = `${(subPx * 0.012).toFixed(2)}px`; text(g, sub, x0, top + headPx * 0.7 + subPx * 1.65 + (1 - outQuart((age - CARD.sub) / 0.8)) * subPx * 0.18, INK.soft, smooth((age - CARD.sub) / 0.7)); }
  RATES.forEach((r, i) => { const cy = r0 + i * rh, at = CARD.rows + i * CARD.row, k = outQuart((age - at - 0.1) / 1.0), w = Math.max(3 * s, barW * r.value / 100 * k), a = smooth((age - at) / 0.45); if (a <= 0.004) return; g.save(); g.globalAlpha *= a;
    const dot = dots[r.name] ? onPaper(dots[r.name]) : INK.soft, rad = barPx * 0.2; g.fillStyle = `rgb(${dot})`; g.beginPath(); g.arc(x0 + rad, cy, rad, 0, 6.2832); g.fill();
    g.font = fLabel(barPx, 600); g.letterSpacing = `${(barPx * 0.1).toFixed(2)}px`; text(g, r.name.toUpperCase(), x0 + rad * 2 + barPx * 0.34, cy + barPx * CAP.barlow / 2, INK.text, 1);
    g.fillStyle = `rgba(${INK.track},0.07)`; g.fillRect(bx, cy - bh / 2, barW, bh); g.fillStyle = `rgba(${INK.track},0.3)`; g.fillRect(bx + barW - 1.5 * s, cy - bh / 2, 1.5 * s, bh);
    // the three that failed on purpose in one ink; the one that did not in its own colour, the only colour on the card
    g.fillStyle = /^#3aa0ff$/i.test(r.color) || r.name === 'GLM 5.4' ? 'rgb(28,120,232)' : `rgb(${INK.bar})`; g.fillRect(bx, cy - bh / 2, w, bh);
    const na = smooth((age - at - 0.9) / 0.45), npx = 60 * s; if (na > 0.004) { g.font = fMono(npx, 500); g.letterSpacing = `${(-npx * 0.03).toFixed(2)}px`; const ny = cy + npx * CAP.mono / 2, str = String(r.value), nw = g.measureText(str).width;
      // (a figure that would stand on the mark at the end of the track is set beyond it: the mark ran through the % of 88 %)
      const wf = Math.max(3 * s, barW * r.value / 100), past = bx + wf + 20 * s + nw + 5 * s + npx * 0.62 * 0.62 + 10 * s > bx + barW - 1.5 * s, nx = past ? bx + barW + 16 * s : bx + w + 20 * s;
      text(g, str, nx, ny, INK.text, na); g.font = fMono(npx * 0.62, 400); text(g, '%', nx + nw + 5 * s, ny, INK.soft, na); }
    g.restore(); });
  const fy = r0 + (RATES.length - 1) * rh + rh * 0.58 + 40 * s; g.font = fNarr(footPx, 500); g.letterSpacing = `${(footPx * 0.012).toFixed(2)}px`;
  lines.forEach((str, i) => { const at = CARD.foot[Math.min(i, CARD.foot.length - 1)] + Math.max(0, i - CARD.foot.length + 1) * 1.6; text(g, str, x0, fy + footPx * 0.7 + i * lead + (1 - outQuart((age - at) / 0.8)) * footPx * 0.18, i === 0 ? INK.text : INK.soft, smooth((age - at) / 0.7)); });
  g.restore(); return true;
}
