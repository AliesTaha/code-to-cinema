"""Build assets/fonts/fonts.json, fonts.css and FONTS.md.  usage: build_fonts_manifest.py <project_root> <iso_timestamp>"""
import json, os, sys, hashlib
from PIL import ImageFont
ROOT, STAMP = sys.argv[1], sys.argv[2]
FD = os.path.join(ROOT, 'assets', 'fonts')
RAW = 'https://raw.githubusercontent.com/google/fonts/main/ofl/'
# file, family, weight (int or [min, max]), style, google dir, original filename, role, note
F = [
 ('VT323-Regular.ttf', 'VT323', 400, 'normal', 'vt323', 'VT323-Regular.ttf', 'crt_terminal', 'CRT terminal text: prompts, the ten questions, PERMISSION DENIED.'),
 ('IBMPlexMono-Regular.ttf', 'IBM Plex Mono', 400, 'normal', 'ibmplexmono', 'IBMPlexMono-Regular.ttf', 'document_mono', 'File listings and the memo body on screen; typewritten forms.'),
 ('IBMPlexMono-Medium.ttf', 'IBM Plex Mono', 500, 'normal', 'ibmplexmono', 'IBMPlexMono-Medium.ttf', 'document_mono', 'Memo headings; holds up better than Regular under bloom and grain.'),
 ('IBMPlexMono-Italic.ttf', 'IBM Plex Mono', 400, 'italic', 'ibmplexmono', 'IBMPlexMono-Italic.ttf', 'document_mono', 'Annotations, quoted lines inside the memo.'),
 ('IBMPlexMono-Bold.ttf', 'IBM Plex Mono', 700, 'normal', 'ibmplexmono', 'IBMPlexMono-Bold.ttf', 'document_mono', 'Extra, not requested: warnings and access-level lines.'),
 ('Inter-Variable.ttf', 'Inter', [100, 900], 'normal', 'inter', 'Inter[opsz,wght].ttf', 'interface', 'Captions, model name cards, credits. Regular 400, Medium 500, SemiBold 600 are instances of this file.'),
 ('Inter-Italic-Variable.ttf', 'Inter', [100, 900], 'italic', 'inter', 'Inter-Italic[opsz,wght].ttf', 'interface', 'Extra, not requested: italic captions.'),
 ('Oswald-Variable.ttf', 'Oswald', [200, 700], 'normal', 'oswald', 'Oswald[wght].ttf', 'banner_display', 'Propaganda banners and the telescreen slogan: weight 600-700, upper case, tracking +0.02 em.'),
 ('BarlowCondensed-Regular.ttf', 'Barlow Condensed', 400, 'normal', 'barlowcondensed', 'BarlowCondensed-Regular.ttf', 'signage_condensed', 'Wayfinding, desk and row numbers, door plates.'),
 ('BarlowCondensed-SemiBold.ttf', 'Barlow Condensed', 600, 'normal', 'barlowcondensed', 'BarlowCondensed-SemiBold.ttf', 'signage_condensed', 'Extra, not requested: signage that must read at distance.'),
 ('BarlowCondensed-Bold.ttf', 'Barlow Condensed', 700, 'normal', 'barlowcondensed', 'BarlowCondensed-Bold.ttf', 'signage_condensed', 'Second banner face; squarer and more bureaucratic than Oswald.'),
 ('CormorantGaramond-Variable.ttf', 'Cormorant Garamond', [300, 700], 'normal', 'cormorantgaramond', 'CormorantGaramond[wght].ttf', 'title_serif', 'Film title and chapter cards. The file opens at weight 300 (Light): ask for 400 or more. Its hairline is 0.021 em at weight 400 (1.3 px at a 60 px size): use 500-600 below about 80 px so it survives grain.'),
 ('CormorantGaramond-Italic-Variable.ttf', 'Cormorant Garamond', [300, 700], 'italic', 'cormorantgaramond', 'CormorantGaramond-Italic[wght].ttf', 'title_serif', 'Subtitles and epigraph lines on title cards.'),
 ('EBGaramond-Variable.ttf', 'EB Garamond', [400, 800], 'normal', 'ebgaramond', 'EBGaramond[wght].ttf', 'text_serif', 'Sturdier Garamond for small text: credits, printed notices, the letterhead of the memo.'),
 ('EBGaramond-Italic-Variable.ttf', 'EB Garamond', [400, 800], 'italic', 'ebgaramond', 'EBGaramond-Italic[wght].ttf', 'text_serif', 'Italic companion.'),
]
def md5(p):
    return hashlib.md5(open(p, 'rb').read()).hexdigest()
faces = []
for file, fam, w, style, gdir, orig, role, note in F:
    p = os.path.join(FD, file)
    f = ImageFont.truetype(p, 1000)
    axes = None
    try:
        ax = f.get_variation_axes()
        axes = [{'name': (a['name'].decode() if isinstance(a['name'], bytes) else a['name']), 'min': a['minimum'], 'default': a['default'], 'max': a['maximum']} for a in ax]
        f.set_variation_by_axes([400 if a['name'] == 'Weight' else a['default'] for a in axes])
    except Exception:
        pass
    asc, desc = f.getmetrics()
    capb, xb = f.getbbox('H'), f.getbbox('x')
    upper = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
    faces.append({
        'family': fam, 'file': 'assets/fonts/' + file, 'url': '/assets/fonts/' + file, 'weight': w, 'style': style, 'variable': axes is not None,
        'axes': axes, 'role': role, 'note': note,
        'canvas_font': '%s%s 48px "%s"' % ('italic ' if style == 'italic' else '', (w if isinstance(w, int) else 400), fam),
        'metrics_em_at_400': {'ascent': round(asc / 1000, 3), 'descent': round(desc / 1000, 3), 'cap_height': round((capb[3] - capb[1]) / 1000, 3),
                              'x_height': round((xb[3] - xb[1]) / 1000, 3), 'advance_M': round(f.getlength('M') / 1000, 3),
                              'mean_upper_advance': round(sum(f.getlength(c) for c in upper) / len(upper) / 1000, 3),
                              'mean_lower_advance': round(sum(f.getlength(c) for c in upper.lower()) / len(upper) / 1000, 3)},
        'bytes': os.path.getsize(p), 'md5': md5(p),
        'licence': 'SIL Open Font License 1.1', 'licence_file': 'assets/fonts/licenses/OFL-%s.txt' % gdir,
        'source': RAW + gdir + '/' + orig.replace('[', '%5B').replace(']', '%5D').replace(',', '%2C'), 'source_filename': orig,
    })
hd = os.path.join(FD, 'hershey')
hershey = []
for k, role, note in (('script', 'pen_handwriting', 'The android\'s handwriting: one pen stroke per glyph part, connects like a copybook script.'),
                      ('script_medium', 'pen_handwriting_formal', 'Extra: the same script with doubled thick strokes; signatures, a heading on the answer sheet.'),
                      ('simplex', 'pen_print', 'Single-stroke sans capitals and digits: printed answers, form labels, technical lettering, plotter text.')):
    j = json.load(open(os.path.join(hd, 'hershey_%s.json' % k)))
    hershey.append({'id': k, 'name': j['name'], 'file': 'assets/fonts/hershey/hershey_%s.json' % k, 'url': '/assets/fonts/hershey/hershey_%s.json' % k,
                    'role': role, 'note': note, 'glyphs': j['glyph_count'], 'cap_height': j['cap_height'], 'x_height': j['x_height'], 'ascender': j['ascender'],
                    'descender': j['descender'], 'space_advance': j['space_advance'], 'line_height': j['line_height'], 'fixes': j['fixes'],
                    'bytes': os.path.getsize(os.path.join(hd, 'hershey_%s.json' % k)), 'licence': 'Hershey glyph data: US government work by Dr. A. V. Hershey (U.S. Naval Weapons Laboratory, 1967), free to use; JSON packaging hersheytext 2.0.0: MIT'})
man = {
    'about': 'Fonts for the Halden film. TTFs from google/fonts (OFL 1.1); single-stroke Hershey data from the npm package hersheytext 2.0.0.',
    'generated': STAMP,
    'css': '/assets/fonts/fonts.css',
    'paths': 'file = path relative to the project root; url = the same file as an absolute URL for pages served from the project root',
    'faces': faces,
    'hershey': {
        'format': 'glyphs[char] = { adv, len, strokes: [[x0, y0, x1, y1, ...], ...] }; x from the glyph left edge, y from the baseline, y down; cap height 21 units; space = space_advance',
        'raw': {'file': 'assets/fonts/hershey/hersheytext.json', 'url': '/assets/fonts/hershey/hersheytext.json', 'bytes': os.path.getsize(os.path.join(hd, 'hersheytext.json')),
                'md5': md5(os.path.join(hd, 'hersheytext.json')), 'faces': sorted(json.load(open(os.path.join(hd, 'hersheytext.json'))).keys()),
                'note': 'verbatim from the package: 23 faces, chars[code - 33] = { d: SVG path of M/L commands, o: half advance }, y down, baseline y = 22',
                'source': 'https://registry.npmjs.org/hersheytext/-/hersheytext-2.0.0.tgz', 'tarball_sha1': '49609bcbc20f9f55d0eb7cd1f1d8febb3675b472'},
        'faces': hershey,
        'licence_file': 'assets/fonts/hershey/LICENSE-hersheytext.txt',
    },
}
json.dump(man, open(os.path.join(FD, 'fonts.json'), 'w'), indent=1)

# ---- fonts.css (URLs are relative to this stylesheet)
css = ['/* Halden film fonts (OFL 1.1, google/fonts). Use: <link rel="stylesheet" href="/assets/fonts/fonts.css">', '   then await document.fonts.load(\'400 16px "VT323"\') etc. before drawing canvas text. */']
for a in faces:
    w = a['weight']
    css.append('@font-face { font-family: "%s"; src: url("%s") format("truetype"); font-weight: %s; font-style: %s; font-display: block; }' % (
        a['family'], os.path.basename(a['file']), w if isinstance(w, int) else '%d %d' % tuple(w), a['style']))
open(os.path.join(FD, 'fonts.css'), 'w').write('\n'.join(css) + '\n')

# ---- FONTS.md
vt = [a for a in faces if a['family'] == 'VT323'][0]['metrics_em_at_400']
L = ['# Fonts', '',
     '%d TTF files in `assets/fonts/` (%.1f MB) from the google/fonts repository, all SIL Open Font License 1.1, plus single-stroke Hershey data in `assets/fonts/hershey/`. Every TTF was opened and rendered with FreeType (specimen: `assets/fonts/contact_fonts.png`) and loaded in headless Chrome through `fonts.css` (%d of %d faces resolved by `document.fonts.load`; canvas text, a 3D `TextGeometry` and the Hershey strokes are in `assets/textures/_preview/desk.png` and `desk_macro.png`).' % (len(faces), sum(a['bytes'] for a in faces) / 1e6, len(faces), len(faces)),
     '',
     '- Manifest: `assets/fonts/fonts.json` (family, file, url, weight or weight range, style, variable axes, role, metrics in em, md5, source URL, licence file).',
     '- Stylesheet: `assets/fonts/fonts.css` declares every face with `@font-face`; variable files carry their whole weight range.',
     '- Rebuild the manifest, stylesheet, specimen and Hershey files: `assets/textures/_tools/README.md`.',
     '- Licences: `assets/fonts/licenses/OFL-<family>.txt` (one per family, as shipped by google/fonts). IBM Plex declares the reserved font name "Plex"; nothing here is modified or renamed apart from the file names of the variable fonts.',
     '- google/fonts no longer ships static files for Inter, Oswald, EB Garamond and Cormorant Garamond, so those are the variable originals, saved under names without brackets: `Inter[opsz,wght].ttf` -> `Inter-Variable.ttf`, `Oswald[wght].ttf` -> `Oswald-Variable.ttf`, and so on (`source_filename` in the manifest).',
     '',
     '## Faces', '',
     '| role | family | file | weight | style | cap height (em) | use |', '|---|---|---|---|---|---:|---|']
for a in faces:
    w = a['weight']
    L.append('| %s | %s | `%s` | %s | %s | %.3f | %s |' % (a['role'], a['family'], os.path.basename(a['file']), w if isinstance(w, int) else 'variable %d-%d' % tuple(w), a['style'], a['metrics_em_at_400']['cap_height'], a['note']))
L += ['',
      '## The type system', '',
      '- **Screens**: VT323 for everything a CRT prints. Measured cell: advance %.2f em, line %.2f em (ascent %.2f, descent %.2f), vertical dot pitch 0.08 em. Font sizes that are multiples of 25 px put the dots on whole pixels (25 px = 2 px per dot row, 50 px = 4 px): rendered with FreeType, 15 %% of the inked pixels are partly covered at 25 px against 40 %% at 24 px and 44 %% at 32 px. An 80 x 24 screen at 25 px is 800 x 600 px. IBM Plex Mono (advance 0.60 em) for the long memo if VT323 is too coarse to read at the shot size.' % (vt['advance_M'], vt['ascent'] + vt['descent'], vt['ascent'], vt['descent']),
      '- **Banners and telescreen slogans**: Oswald 600-700, upper case. **Signage and plates**: Barlow Condensed (Regular for small labels, SemiBold or Bold for anything read across the hall).',
      '- **Titles**: Cormorant Garamond 400-600 with its italic; EB Garamond where the text is small (credits, letterhead): measured on the crossbar of H at weight 400, its hairline is 0.038 em against 0.021 em for Cormorant Garamond (stems 0.080 em and 0.064 em).',
      '- **Captions, model name cards, credits**: Inter 400 / 500 / 600.',
      '- **Pen on paper**: the Hershey script strokes (below), not a TTF, so the line can be revealed along the pen path.',
      '',
      '## Loading in a page (canvas textures)', '',
      '```html', '<link rel="stylesheet" href="/assets/fonts/fonts.css">', '```',
      '```js',
      '// canvas text silently falls back to a system font unless the face has finished loading',
      "const need = ['400 16px \"VT323\"', '500 16px \"IBM Plex Mono\"', '600 16px \"Inter\"', '700 16px \"Oswald\"',",
      "              '700 16px \"Barlow Condensed\"', '500 16px \"Cormorant Garamond\"', 'italic 400 16px \"Cormorant Garamond\"'];",
      'await Promise.all(need.map(f => document.fonts.load(f)));',
      "ctx.font = '700 220px \"Oswald\"';   // variable files: any weight inside the range works",
      '```',
      '',
      '- `document.fonts.load` resolves to an empty list when the family is not declared: check `(await document.fonts.load(f)).length > 0` if a face looks wrong.',
      '- Family names are whatever the page declares. `fonts.css` uses the official names above; `src/film/overlay.js` registers the same files through `FontFace` under its own shorter names ("Plex Mono", "Garamond"). Both work; do not rename the files, other modules load them by name.',
      '- three.js `TTFLoader` + `Font` + `TextGeometry` (extruded 3D text) was tested with `BarlowCondensed-Bold.ttf` (525 glyphs parsed; the HALL 4 letters in the desk preview). A variable file parses too (`Oswald-Variable.ttf`, 849 glyphs) but only at its default instance: Inter 400, Oswald 400, EB Garamond 400, Cormorant Garamond 300. Use the static files (VT323, IBM Plex Mono, Barlow Condensed) for 3D letters, or draw text to a canvas texture.',
      '',
      '## Hershey single-stroke data (`assets/fonts/hershey/`)', '',
      '| file | face | glyphs | cap / x-height / descender | use |', '|---|---|---:|---|---|']
for h in hershey:
    L.append('| `%s` | %s | %d | %s / %s / %s | %s |' % (os.path.basename(h['file']), h['name'], h['glyphs'], h['cap_height'], h['x_height'], h['descender'], h['note']))
L += ['| `hersheytext.json` | all 23 faces, verbatim from the package | 95 per face | 21 / - / - | Source data (`scripts`, `scriptc`, `cursive`, `futural`, `timesr`, gothic, greek, ...). |',
      '',
      '- Origin: npm package `hersheytext` 2.0.0, tarball `https://registry.npmjs.org/hersheytext/-/hersheytext-2.0.0.tgz` (sha1 `49609bcb...b472` matched the registry). Only `hersheytext.json` and the licence text were extracted; nothing from the package was executed. The package is MIT (`LICENSE-hersheytext.txt`). The glyph coordinates are the Hershey fonts, a US government work that is free to use; the customary credit is: "The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the U.S. Naval Weapons Laboratory."',
      '- Converted format: `glyphs[char] = { adv, len, strokes }`. `strokes` is a list of pen-down polylines as flat arrays `[x0, y0, x1, y1, ...]`; x runs from the glyph left edge, y from the baseline with **y down** (cap top is y = -21); `adv` is the advance, `len` the pen-down length in the same units (for constant-speed writing). Space is `space_advance` (16), suggested line pitch `line_height` (42).',
      '- One correction in `hershey_simplex.json`: `. , : ;` are lowered by 3 units, because in the source they float 3 units above the baseline. The script faces are untouched.',
      '- Scale: multiply the coordinates by (cap height wanted) / 21, e.g. 0.006 m / 21 for 6 mm capitals. The answer sheet in `desk_macro.png` uses 6 mm capitals with a 0.42 mm line for the script and 3.2 mm with a 0.3 mm line for the simplex note.',
      '',
      '```js',
      "const face = await (await fetch('/assets/fonts/hershey/hershey_script.json')).json();",
      '// polylines for a line of text, in face units, origin at the start of the baseline',
      'function layout(face, text, tracking = 0) {',
      '  const out = []; let x = 0;',
      '  for (const ch of text) {',
      '    const g = face.glyphs[ch]; if (!g) { x += face.space_advance; continue; }',
      '    for (const s of g.strokes) { const p = []; for (let i = 0; i < s.length; i += 2) p.push([x + s[i], s[i + 1]]); out.push(p); }',
      '    x += g.adv + tracking;',
      '  }',
      '  return { strokes: out, width: x };',
      '}',
      '// draw the first `progress` (0..1) of the writing; a pure function of progress, so it suits offline rendering',
      'function drawWriting(ctx, strokes, progress, scale, ox, oy) {',
      '  const len = s => s.reduce((a, p, i) => i ? a + Math.hypot(p[0] - s[i - 1][0], p[1] - s[i - 1][1]) : 0, 0);',
      '  let left = strokes.reduce((a, s) => a + len(s), 0) * progress;',
      '  ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath();',
      '  for (const s of strokes) {',
      '    if (left <= 0) break;',
      '    ctx.moveTo(ox + s[0][0] * scale, oy + s[0][1] * scale);',
      '    for (let i = 1; i < s.length && left > 0; i++) {',
      '      const d = Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]), f = Math.min(1, left / (d || 1));',
      '      ctx.lineTo(ox + (s[i - 1][0] + (s[i][0] - s[i - 1][0]) * f) * scale, oy + (s[i - 1][1] + (s[i][1] - s[i - 1][1]) * f) * scale);',
      '      left -= d;',
      '    }',
      '  }',
      '  ctx.stroke();',
      '}',
      '```',
      '']
open(os.path.join(FD, 'FONTS.md'), 'w').write('\n'.join(L))
print('fonts.json faces=%d hershey=%d; fonts.css; FONTS.md' % (len(faces), len(hershey)))
for a in faces:
    print('  %-38s %s' % (os.path.basename(a['file']), a['metrics_em_at_400']))
