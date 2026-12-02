// signs.js (v11 r3 open2, system `metro`). SIGNS AND STENCILS IN THE FILM'S TYPE (Oswald, as the hall's bay numbers and the telescreen's board): pier numbers, the
// yard's and the line's names, clearances, dock and storage marks. One atlas for all of them: a builder asks for a cell (add: pure, no DOM: tools load it in node),
// the page draws the words into the cells once the film's font is there (draw). They are painted quads a few millimetres off their surface, in a mesh of their own
// whose material has a polygon offset (the bible, section 5, rule 3), lit and wetted by the city's material (mat.js: KIND.paint).
import * as THREE from 'three';

export class Signs {
  // (ROUND 2: the atlas is half as high again as it is wide, and it is filled from both ends: cells one row high from the top down, cells two rows high from the bottom
  //  up: a row never holds cells of two heights, and the hundred new signs of round 2 fit)
  constructor(size = 2048, row = 96) { this.size = size; this.height = Math.round(size * 1.5); this.row = row; this.c = [{ x: 0, y: 0 }, { x: 0, y: this.height - 2 * row }]; this.list = []; }
  /** a cell for `text`, w x h metres on the wall -> [u0, v0, u1, v1] (v up). rows: how many rows of the atlas it takes (1 or 2: sharper) */
  add(text, w, h, rows = 1) { rows = rows >= 2 ? 2 : 1; const ch = this.row * rows, cw = Math.min(this.size, Math.ceil(ch * w / h)), H = this.height, uvOf = r => [r.x / this.size, 1 - (r.y + r.h) / H, (r.x + r.w) / this.size, 1 - r.y / H];
    const same = this.list.find(r => r.text === text && r.w === cw && r.h === ch); if (same) return uvOf(same);
    const c = this.c[rows - 1]; if (c.x + cw > this.size) { c.x = 0; c.y += rows === 1 ? ch : -ch; }
    if (this.c[0].y + this.row > this.c[1].y) { if (!this.full) console.warn('[open2] metro: the sign atlas is full:', text); this.full = 1; return [0, 0, 0.001, 0.001]; }
    const r = { text, x: c.x, y: c.y, w: cw, h: ch }; this.list.push(r); c.x += cw + 2; return uvOf(r); }
  /** the atlas, drawn (in the page) */
  draw(font = 'HaldenOswald') { const c = document.createElement('canvas'); c.width = this.size; c.height = this.height; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, this.size, this.height); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    for (const r of this.list) { let px = Math.floor(r.h * 0.9); g.letterSpacing = Math.round(px * 0.06) + 'px'; g.font = `600 ${px}px ${font}, "Arial Narrow", sans-serif`; let tw = g.measureText(r.text).width; if (tw > r.w * 0.94) { px = Math.floor(px * r.w * 0.94 / tw); g.letterSpacing = Math.round(px * 0.06) + 'px'; g.font = `600 ${px}px ${font}, "Arial Narrow", sans-serif`; tw = g.measureText(r.text).width; }
      const x0 = r.x + (r.w - tw) / 2, yb = r.y + r.h / 2 + px * 0.37; g.fillText(r.text, x0, yb);
      // stencil bridges: a cut through the middle of every glyph
      // (ROUND 2: a glyph that is one upright stroke (I, 1) lost that stroke to an upright cut: INTAKE 01 read NTAKE 01, the critic's finding 7. Its bridge lies ACROSS it, at mid height)
      g.fillStyle = '#000'; let x = x0; const ls = Math.round(px * 0.06); for (const chr of r.text) { const w = g.measureText(chr).width, gw = w - ls; if (chr !== ' ' && chr !== '.' && chr !== '-' && chr !== ':') { if (chr === 'I' || chr === '1' || gw < px * 0.30) g.fillRect(Math.round(x - 1), Math.round(yb - px * 0.40), Math.ceil(gw + 2), Math.max(2, Math.round(px * 0.05))); else g.fillRect(Math.round(x + (gw - px * 0.045) / 2), r.y, Math.max(2, Math.round(px * 0.045)), r.h); } x += w; } g.fillStyle = '#fff'; }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
}

/** Paint `text` on an upright face: SG = { atlas (Signs), g (the signs' Geo) }, c = the middle [x, y, z] ON the surface, w x h metres, facing '-z' | '+z' | '-x' | '+x'. */
export function label(SG, text, c, w, h, facing = '-z', mat = 'paint', rows = 1) { if (!SG) return; const r = SG.atlas.add(text, w, h, rows), [x, y, z] = c, e = 0.006, hw = w / 2, hh = h / 2; SG.g.mat(mat).seen(1);
  if (facing === '-z') SG.g.decal([x + hw, y - hh, z - e], [x - hw, y - hh, z - e], [x - hw, y + hh, z - e], [x + hw, y + hh, z - e], r);
  else if (facing === '+z') SG.g.decal([x - hw, y - hh, z + e], [x + hw, y - hh, z + e], [x + hw, y + hh, z + e], [x - hw, y + hh, z + e], r);
  else if (facing === '+x') SG.g.decal([x + e, y - hh, z + hw], [x + e, y - hh, z - hw], [x + e, y + hh, z - hw], [x + e, y + hh, z + hw], r);
  else SG.g.decal([x - e, y - hh, z - hw], [x - e, y - hh, z + hw], [x - e, y + hh, z + hw], [x - e, y + hh, z - hw], r); }
