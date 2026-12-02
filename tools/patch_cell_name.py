#!/usr/bin/env python3
"""patch_cell_name.py: after copying lab/v10/cell/src/world/cell.js to src/world/cell.js, make the cell carry the model's NAME instead of a cell number.
The owner (29 Nov): "the jail cell says: instead of it saying 07, it should say GLM 54. So that it's clear that this model has its tag, and the tag is GLM 54."
Three small changes, each checked: stencils shrink a text that is too long for them; the wall stencil is wider for a name and has RELEASE CANDIDATE over it;
the wall terminal's notice names the candidate. Run from the project root; safe to run twice."""
import sys
p = 'src/world/cell.js'; s = open(p).read()
if 'v10 integration: the name' in s: print('already patched'); sys.exit(0)
a = "  for (const ln of lines) { g.font = `700 ${ln.size}px ${font}`; const chars = [...ln.text], adv = ln.size * (ln.track ?? 0.56); let cx = (ln.x ?? w / 2) - adv * (chars.length - 1) / 2;"
b = "  // (v10 integration: the name. A line too long for its stencil is cut smaller until it fits)\n  for (const ln0 of lines) { const fit = Math.min(1, w * 0.9 / (ln0.size * (ln0.track ?? 0.56) * [...ln0.text].length)), ln = { ...ln0, size: ln0.size * fit }; g.font = `700 ${ln.size}px ${font}`; const chars = [...ln.text], adv = ln.size * (ln.track ?? 0.56); let cx = (ln.x ?? w / 2) - adv * (chars.length - 1) / 2;"
assert s.count(a) == 1, 'stencilTexture loop not found'; s = s.replace(a, b)
a = "  decal(stencilTexture(font, 512, 384, [{ text: o.number, size: 330, y: 200 }], { seed: 31 }), 0.74, 0.555, [0.42, 1.92, -hl + 0.003], 0, 0.6);"
b = ("  { const long = [...o.number].length > 3;      // a name is set wider than a two-figure number, and says what it is the name of\n"
     "    decal(stencilTexture(font, long ? 1024 : 512, 384, [{ text: o.number, size: 330, y: 200 }], { seed: 31 }), long ? 1.24 : 0.74, long ? 0.465 : 0.555, [long ? 0.62 : 0.42, long ? 1.86 : 1.92, -hl + 0.003], 0, 0.6);\n"
     "    if (long) decal(stencilTexture(font, 1024, 128, [{ text: o.title || 'RELEASE CANDIDATE', size: 84, y: 66, track: 0.6 }], { seed: 33 }), 1.0, 0.125, [0.62, 2.17, -hl + 0.003], 0, 0.6); }")
assert s.count(a) == 1, 'wall number decal not found'; s = s.replace(a, b)
a = "text: `\\nHALDEN CAPABILITY REVIEW 3.8.2\\n\\nHOLDING ${number}\\n\\nUNIT ${unit}   WAIT` },\n    { at: t0 + c.notice, type: 'cursor', row: 5, col: 12 },"
b = "text: [...number].length > 3 ? `\\nHALDEN CAPABILITY REVIEW 3.8.2\\n\\nRELEASE CANDIDATE\\n\\n${number}   WAIT` : `\\nHALDEN CAPABILITY REVIEW 3.8.2\\n\\nHOLDING ${number}\\n\\nUNIT ${unit}   WAIT` },\n    { at: t0 + c.notice, type: 'cursor', row: 5, col: [...number].length > 3 ? [...number].length + 3 : 12 },"
assert s.count(a) == 1, 'cellScript not found'; s = s.replace(a, b)
open(p, 'w').write(s); print('patched', p)
