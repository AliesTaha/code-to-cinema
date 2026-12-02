// visortext.js: the texture behind "words in the visor" (src/char/androidlook.js, look.setVisorText): what the candidate is reading, as light on its glass.
//   One canvas, white on black (the shader gives it the phosphor's colour):
//     its top band holds ONE emphasised phrase, set as large as the band allows (the words that must be readable in a close-up),
//     the rest holds a block of `rows` lines in the terminal's type (VT323): the page being read. The shader scrolls the block and wraps it.
//
//   import { createVisorText } from '/src/screen/visortext.js';
//   const vt = createVisorText({ lines: Terminal.wrap(memo, 40).split('\n'), phrase: 'ten times too high.' });   await vt.ready;
//   look.setVisorText(vt.texture);                              // once (again after vt.set if you change `rows` or `size`)
//   look.set({ visorText: 0.9, visorScroll: 3.2, visorPhrase: 1 });   // per sub-frame, all continuous
//   vt.set({ phrase: 'Declined.' });                            // redraw with other words: only from engine.onFrame, and only when they change
//
// Options: lines (strings, at most `cols` characters each; more than `rows` are dropped, fewer leave blank lines), phrase, cols = 40, rows = 17,
//   size = 2048 (canvas pixels, square), band = 0.1875 (share of the height for the phrase), level = 0.85 (drive of the block's letters; the phrase is 1),
//   halo = 0.5 (0..1: a soft bloom drawn round every letter), font = 'VT323', fontUrls.
// vt.layout = { band, lines, bandAspect, lineAspect, width } is what look.setVisorText reads (also on vt.texture.userData.visor).
// vt.phraseWidth = the phrase's own width as a share of the band (1 = it fills the band): look.setVisorText's phraseWidth is the width of the BAND on the glass.
import * as THREE from 'three';
import { loadFont } from '/src/screen/terminal.js';

const ADVANCE = 0.4;      // VT323: every glyph is 0.4 em wide

export function createVisorText(o = {}) {
  const P = { lines: [], phrase: '', cols: 40, rows: 17, size: 2048, band: 0.1875, level: 0.85, halo: 0.5, font: 'VT323', fontUrls: undefined, ...o };
  const S = P.size, cv = document.createElement('canvas'); cv.width = cv.height = S; const c = cv.getContext('2d');
  const texture = new THREE.CanvasTexture(cv); texture.colorSpace = THREE.NoColorSpace; texture.flipY = false; texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter; texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping; texture.anisotropy = 4;
  const bandPx = Math.round(P.band * S), linePx = (S - bandPx) / P.rows;
  const vt = { canvas: cv, texture, phraseWidth: 1, layout: { band: bandPx / S, lines: P.rows, bandAspect: bandPx / S, lineAspect: linePx / S, width: S } };
  texture.userData.visor = vt.layout;
  let fam = `"${P.font}", "Menlo", monospace`;
  function text(str, x, y, px, level) {      // crisp letters over their own soft bloom
    c.font = `${px}px ${fam}`; c.textBaseline = 'alphabetic';
    if (P.halo > 0) { c.save(); c.shadowColor = `rgba(255,255,255,${0.75 * P.halo})`; c.shadowBlur = px * 0.11; c.fillStyle = `rgba(255,255,255,${0.35 * level})`; c.fillText(str, x, y); c.restore(); }
    const v = Math.round(255 * level); c.fillStyle = `rgb(${v},${v},${v})`; c.fillText(str, x, y);
  }
  function draw() {
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, S, S); c.globalCompositeOperation = 'lighter';
    // the phrase: as large as the band takes, with a margin left dark on every side so that blurred lookups at its edges stay clean
    const ph = String(P.phrase || ''); vt.phraseWidth = 0;
    if (ph) { const px = Math.floor(Math.min(0.90 * S / (ph.length * ADVANCE), bandPx * 0.80)), w = ph.length * ADVANCE * px; c.textAlign = 'left';
      text(ph, (S - w) / 2, bandPx * 0.5 + px * 0.26, px, 1); vt.phraseWidth = w / S; }
    // the block: `rows` lines, left-aligned as on the terminal
    const px = Math.floor(Math.min(0.88 * S / (P.cols * ADVANCE), linePx / 0.86)), x0 = (S - P.cols * ADVANCE * px) / 2; c.textAlign = 'left';
    for (let i = 0; i < P.rows; i++) { const s = String(P.lines[i] ?? '').slice(0, P.cols); if (s.trim()) text(s, x0, bandPx + (i + 0.5) * linePx + px * 0.25, px, P.level); }
    texture.needsUpdate = true; return vt;
  }
  vt.set = n => { Object.assign(P, n || {}); return draw(); };
  vt.ready = loadFont(P.font, P.fontUrls).then(ok => { if (!ok) fam = '"Menlo", monospace'; draw(); return vt; });
  return vt;
}
