"""Convert faces of hersheytext.json (SVG path strings) to plain stroke polylines.
usage: hershey_convert.py <hersheytext.json> <out_dir>
Output per face: { id, name, hershey_key, source, coords, cap_height, x_height, ascender, descender, space_advance, line_height, fixes, glyphs }
  glyphs[char] = { adv: advance width, len: pen-down length, strokes: [[x0, y0, x1, y1, ...], ...] }
  x is measured from the glyph's left edge, y from the baseline, y down (negative = above the baseline). Units: cap height = 21.
"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hershey_lib import parse_d, BASELINE
src, out = sys.argv[1], sys.argv[2]
d = json.load(open(src))
FACES = [
    ('script', 'scripts', 'Hershey Script Simplex (single-stroke script)', False),
    ('script_medium', 'scriptc', 'Hershey Script Complex (script with doubled thick strokes)', False),
    ('simplex', 'futural', 'Hershey Roman Simplex (single-stroke sans)', True),
]
num = lambda v: int(v) if float(v).is_integer() else round(v, 3)
for fid, key, name, fix_punct in FACES:
    face = d[key]
    glyphs = {}
    for idx, c in enumerate(face['chars']):
        ch = chr(idx + 33)
        if idx + 33 > 126:
            continue
        strokes = parse_d(c['d'])
        dy = 3.0 if (fix_punct and ch in '.,:;') else 0.0
        out_s, total = [], 0.0
        for s in strokes:
            flat = []
            for (x, y) in s:
                flat += [num(x), num(y - BASELINE + dy)]
            out_s.append(flat)
            total += sum(math.hypot(s[k + 1][0] - s[k][0], s[k + 1][1] - s[k][1]) for k in range(len(s) - 1))
        glyphs[ch] = {'adv': num(2.0 * float(c['o'])), 'len': round(total, 2), 'strokes': out_s}
    ys = lambda chars: [v for ch in chars for s in glyphs[ch]['strokes'] for v in s[1::2]]
    meta = {
        'id': fid, 'name': name, 'hershey_key': key, 'hershey_name': face['name'].strip(),
        'source': 'hersheytext 2.0.0 (npm, MIT), file hersheytext.json. The Hershey Fonts were originally created by Dr. A. V. Hershey while working at the U.S. Naval Weapons Laboratory (1967).',
        'coords': 'x from the glyph left edge, y from the baseline, y DOWN (negative = above the baseline); flat arrays [x0, y0, x1, y1, ...], one per pen-down stroke',
        'cap_height': -min(ys('HEX')), 'x_height': -min(ys('xz')), 'ascender': -min(ys('bdhkl')), 'descender': max(ys('gjpqy')),
        'space_advance': 16, 'line_height': 42,
        'advance': 'adv = 2 * o of the source data (full Hershey cell width). The hersheytext renderer uses 1.68 * o for tighter setting: multiply adv by 0.84 for that.',
        'fixes': ("'.' ',' ':' ';' lowered by 3 units: in the source data these four sit 3 units above the baseline (the dots of '!' and '?' do not)" if fix_punct else 'none'),
        'glyph_count': len(glyphs),
        'glyphs': glyphs,
    }
    p = os.path.join(out, 'hershey_%s.json' % fid)
    json.dump(meta, open(p, 'w'), separators=(',', ':'))
    print('%-14s %-8s glyphs=%d cap=%s x=%s asc=%s desc=%s bytes=%d strokes=%d points=%d' % (fid, key, len(glyphs), meta['cap_height'], meta['x_height'], meta['ascender'], meta['descender'], os.path.getsize(p),
          sum(len(g['strokes']) for g in glyphs.values()), sum(len(s) // 2 for g in glyphs.values() for s in g['strokes'])))
