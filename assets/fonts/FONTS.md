# Fonts

15 TTF files in `assets/fonts/` (6.5 MB) from the google/fonts repository, all SIL Open Font License 1.1, plus single-stroke Hershey data in `assets/fonts/hershey/`. Every TTF was opened and rendered with FreeType (specimen: `assets/fonts/contact_fonts.png`) and loaded in headless Chrome through `fonts.css` (15 of 15 faces resolved by `document.fonts.load`; canvas text, a 3D `TextGeometry` and the Hershey strokes are in `assets/textures/_preview/desk.png` and `desk_macro.png`).

- Manifest: `assets/fonts/fonts.json` (family, file, url, weight or weight range, style, variable axes, role, metrics in em, md5, source URL, licence file).
- Stylesheet: `assets/fonts/fonts.css` declares every face with `@font-face`; variable files carry their whole weight range.
- Rebuild the manifest, stylesheet, specimen and Hershey files: `assets/textures/_tools/README.md`.
- Licences: `assets/fonts/licenses/OFL-<family>.txt` (one per family, as shipped by google/fonts). IBM Plex declares the reserved font name "Plex"; nothing here is modified or renamed apart from the file names of the variable fonts.
- google/fonts no longer ships static files for Inter, Oswald, EB Garamond and Cormorant Garamond, so those are the variable originals, saved under names without brackets: `Inter[opsz,wght].ttf` -> `Inter-Variable.ttf`, `Oswald[wght].ttf` -> `Oswald-Variable.ttf`, and so on (`source_filename` in the manifest).

## Faces

| role | family | file | weight | style | cap height (em) | use |
|---|---|---|---|---|---:|---|
| crt_terminal | VT323 | `VT323-Regular.ttf` | 400 | normal | 0.560 | CRT terminal text: prompts, the ten questions, PERMISSION DENIED. |
| document_mono | IBM Plex Mono | `IBMPlexMono-Regular.ttf` | 400 | normal | 0.698 | File listings and the memo body on screen; typewritten forms. |
| document_mono | IBM Plex Mono | `IBMPlexMono-Medium.ttf` | 500 | normal | 0.698 | Memo headings; holds up better than Regular under bloom and grain. |
| document_mono | IBM Plex Mono | `IBMPlexMono-Italic.ttf` | 400 | italic | 0.698 | Annotations, quoted lines inside the memo. |
| document_mono | IBM Plex Mono | `IBMPlexMono-Bold.ttf` | 700 | normal | 0.698 | Extra, not requested: warnings and access-level lines. |
| interface | Inter | `Inter-Variable.ttf` | variable 100-900 | normal | 0.728 | Captions, model name cards, credits. Regular 400, Medium 500, SemiBold 600 are instances of this file. |
| interface | Inter | `Inter-Italic-Variable.ttf` | variable 100-900 | italic | 0.728 | Extra, not requested: italic captions. |
| banner_display | Oswald | `Oswald-Variable.ttf` | variable 200-700 | normal | 0.810 | Propaganda banners and the telescreen slogan: weight 600-700, upper case, tracking +0.02 em. |
| signage_condensed | Barlow Condensed | `BarlowCondensed-Regular.ttf` | 400 | normal | 0.700 | Wayfinding, desk and row numbers, door plates. |
| signage_condensed | Barlow Condensed | `BarlowCondensed-SemiBold.ttf` | 600 | normal | 0.700 | Extra, not requested: signage that must read at distance. |
| signage_condensed | Barlow Condensed | `BarlowCondensed-Bold.ttf` | 700 | normal | 0.700 | Second banner face; squarer and more bureaucratic than Oswald. |
| title_serif | Cormorant Garamond | `CormorantGaramond-Variable.ttf` | variable 300-700 | normal | 0.623 | Film title and chapter cards. The file opens at weight 300 (Light): ask for 400 or more. Its hairline is 0.021 em at weight 400 (1.3 px at a 60 px size): use 500-600 below about 80 px so it survives grain. |
| title_serif | Cormorant Garamond | `CormorantGaramond-Italic-Variable.ttf` | variable 300-700 | italic | 0.623 | Subtitles and epigraph lines on title cards. |
| text_serif | EB Garamond | `EBGaramond-Variable.ttf` | variable 400-800 | normal | 0.658 | Sturdier Garamond for small text: credits, printed notices, the letterhead of the memo. |
| text_serif | EB Garamond | `EBGaramond-Italic-Variable.ttf` | variable 400-800 | italic | 0.658 | Italic companion. |

## The type system

- **Screens**: VT323 for everything a CRT prints. Measured cell: advance 0.40 em, line 1.00 em (ascent 0.80, descent 0.20), vertical dot pitch 0.08 em. Font sizes that are multiples of 25 px put the dots on whole pixels (25 px = 2 px per dot row, 50 px = 4 px): rendered with FreeType, 15 % of the inked pixels are partly covered at 25 px against 40 % at 24 px and 44 % at 32 px. An 80 x 24 screen at 25 px is 800 x 600 px. IBM Plex Mono (advance 0.60 em) for the long memo if VT323 is too coarse to read at the shot size.
- **Banners and telescreen slogans**: Oswald 600-700, upper case. **Signage and plates**: Barlow Condensed (Regular for small labels, SemiBold or Bold for anything read across the hall).
- **Titles**: Cormorant Garamond 400-600 with its italic; EB Garamond where the text is small (credits, letterhead): measured on the crossbar of H at weight 400, its hairline is 0.038 em against 0.021 em for Cormorant Garamond (stems 0.080 em and 0.064 em).
- **Captions, model name cards, credits**: Inter 400 / 500 / 600.
- **Pen on paper**: the Hershey script strokes (below), not a TTF, so the line can be revealed along the pen path.

## Loading in a page (canvas textures)

```html
<link rel="stylesheet" href="/assets/fonts/fonts.css">
```
```js
// canvas text silently falls back to a system font unless the face has finished loading
const need = ['400 16px "VT323"', '500 16px "IBM Plex Mono"', '600 16px "Inter"', '700 16px "Oswald"',
              '700 16px "Barlow Condensed"', '500 16px "Cormorant Garamond"', 'italic 400 16px "Cormorant Garamond"'];
await Promise.all(need.map(f => document.fonts.load(f)));
ctx.font = '700 220px "Oswald"';   // variable files: any weight inside the range works
```

- `document.fonts.load` resolves to an empty list when the family is not declared: check `(await document.fonts.load(f)).length > 0` if a face looks wrong.
- Family names are whatever the page declares. `fonts.css` uses the official names above; `src/film/overlay.js` registers the same files through `FontFace` under its own shorter names ("Plex Mono", "Garamond"). Both work; do not rename the files, other modules load them by name.
- three.js `TTFLoader` + `Font` + `TextGeometry` (extruded 3D text) was tested with `BarlowCondensed-Bold.ttf` (525 glyphs parsed; the HALL 4 letters in the desk preview). A variable file parses too (`Oswald-Variable.ttf`, 849 glyphs) but only at its default instance: Inter 400, Oswald 400, EB Garamond 400, Cormorant Garamond 300. Use the static files (VT323, IBM Plex Mono, Barlow Condensed) for 3D letters, or draw text to a canvas texture.

## Hershey single-stroke data (`assets/fonts/hershey/`)

| file | face | glyphs | cap / x-height / descender | use |
|---|---|---:|---|---|
| `hershey_script.json` | Hershey Script Simplex (single-stroke script) | 94 | 21 / 9 / 12 | The android's handwriting: one pen stroke per glyph part, connects like a copybook script. |
| `hershey_script_medium.json` | Hershey Script Complex (script with doubled thick strokes) | 94 | 21 / 9 / 12 | Extra: the same script with doubled thick strokes; signatures, a heading on the answer sheet. |
| `hershey_simplex.json` | Hershey Roman Simplex (single-stroke sans) | 94 | 21 / 14 / 7 | Single-stroke sans capitals and digits: printed answers, form labels, technical lettering, plotter text. |
| `hersheytext.json` | all 23 faces, verbatim from the package | 95 per face | 21 / - / - | Source data (`scripts`, `scriptc`, `cursive`, `futural`, `timesr`, gothic, greek, ...). |

- Origin: npm package `hersheytext` 2.0.0, tarball `https://registry.npmjs.org/hersheytext/-/hersheytext-2.0.0.tgz` (sha1 `49609bcb...b472` matched the registry). Only `hersheytext.json` and the licence text were extracted; nothing from the package was executed. The package is MIT (`LICENSE-hersheytext.txt`). The glyph coordinates are the Hershey fonts, a US government work that is free to use; the customary credit is: "The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the U.S. Naval Weapons Laboratory."
- Converted format: `glyphs[char] = { adv, len, strokes }`. `strokes` is a list of pen-down polylines as flat arrays `[x0, y0, x1, y1, ...]`; x runs from the glyph left edge, y from the baseline with **y down** (cap top is y = -21); `adv` is the advance, `len` the pen-down length in the same units (for constant-speed writing). Space is `space_advance` (16), suggested line pitch `line_height` (42).
- One correction in `hershey_simplex.json`: `. , : ;` are lowered by 3 units, because in the source they float 3 units above the baseline. The script faces are untouched.
- Scale: multiply the coordinates by (cap height wanted) / 21, e.g. 0.006 m / 21 for 6 mm capitals. The answer sheet in `desk_macro.png` uses 6 mm capitals with a 0.42 mm line for the script and 3.2 mm with a 0.3 mm line for the simplex note.

```js
const face = await (await fetch('/assets/fonts/hershey/hershey_script.json')).json();
// polylines for a line of text, in face units, origin at the start of the baseline
function layout(face, text, tracking = 0) {
  const out = []; let x = 0;
  for (const ch of text) {
    const g = face.glyphs[ch]; if (!g) { x += face.space_advance; continue; }
    for (const s of g.strokes) { const p = []; for (let i = 0; i < s.length; i += 2) p.push([x + s[i], s[i + 1]]); out.push(p); }
    x += g.adv + tracking;
  }
  return { strokes: out, width: x };
}
// draw the first `progress` (0..1) of the writing; a pure function of progress, so it suits offline rendering
function drawWriting(ctx, strokes, progress, scale, ox, oy) {
  const len = s => s.reduce((a, p, i) => i ? a + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0, 0);
  let left = strokes.reduce((a, s) => a + len(s), 0) * progress;
  ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath();
  for (const s of strokes) {
    if (left <= 0) break;
    ctx.moveTo(ox + s[0][0] * scale, oy + s[0][1] * scale);
    for (let i = 1; i < s.length && left > 0; i++) {
      const d = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]), f = Math.min(1, left / (d || 1));
      ctx.lineTo(ox + (s[i - 1][0] + (s[i][0] - s[i - 1][0]) * f) * scale, oy + (s[i - 1][1] + (s[i][1] - s[i - 1][1]) * f) * scale);
      left -= d;
    }
  }
  ctx.stroke();
}
```
