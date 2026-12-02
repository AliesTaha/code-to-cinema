"""Tiny helpers for the hersheytext JSON: parse glyph paths to polylines and lay out a line of text."""
import re
TOK = re.compile(r'[ML]|-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?')
BASELINE = 22.0
def parse_d(d):
    strokes, cur = [], None
    for tok in TOK.findall(d):
        if tok == 'M':
            cur = []
            strokes.append(cur)
        elif tok == 'L':
            continue
        else:
            x, y = tok.split(',')
            cur.append((float(x), float(y)))
    return [s for s in strokes if s]
def glyph(face, ch):
    idx = ord(ch) - 33
    if idx < 0 or idx >= len(face['chars']):
        return None
    c = face['chars'][idx]
    return dict(adv=2.0 * float(c['o']), strokes=parse_d(c['d']))
def layout(face, text, space=16.0, tracking=0.0):
    """-> (list of polylines [(x, y), ...] with y relative to the baseline (negative up), total advance)"""
    out, x = [], 0.0
    for ch in text:
        if ch == ' ':
            x += space
            continue
        g = glyph(face, ch)
        if not g:
            continue
        for s in g['strokes']:
            out.append([(px + x, py - BASELINE) for px, py in s])
        x += g['adv'] + tracking
    return out, x
