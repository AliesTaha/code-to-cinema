#!/usr/bin/env python3
"""cmpdir.py: runs ON the farm node (or the Mac). Two folders of frames: which files are the same bytes, and for those that are not, how far apart the PIXELS are.
  cmpdir.py <dir A> <dir B> [--limit N] [--list]
Prints one JSON line: files compared, byte-identical, and over the different ones: the largest difference of any channel of any pixel (levels of 255), the mean
absolute difference, the share of pixels more than 1 and more than 8 levels apart; --list names the worst ten."""
import hashlib, json, os, sys
import numpy as np
from PIL import Image
a, b = sys.argv[1], sys.argv[2]; lim = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else 10 ** 9
names = sorted(f for f in os.listdir(a) if f[:1] == 'f' and f.endswith(('.jpg', '.png')) and os.path.exists(os.path.join(b, f)))[:lim]
onlya = len([f for f in os.listdir(a) if f[:1] == 'f' and f.endswith(('.jpg', '.png'))]) - len(names) if lim >= 10 ** 9 else None
same = 0; rows = []
for f in names:
    da, db = open(os.path.join(a, f), 'rb').read(), open(os.path.join(b, f), 'rb').read()
    if da == db: same += 1; continue
    x = np.asarray(Image.open(os.path.join(a, f)).convert('RGB'), dtype=np.int16); y = np.asarray(Image.open(os.path.join(b, f)).convert('RGB'), dtype=np.int16)
    if x.shape != y.shape: rows.append((f, 255, 255.0, 1.0, 1.0)); continue
    d = np.abs(x - y); m = d.max(axis=2); rows.append((f, int(d.max()), float(d.mean()), float((m > 1).mean()), float((m > 8).mean())))
out = {'a': a, 'b': b, 'compared': len(names), 'in_a_not_in_b': onlya, 'byte_identical': same, 'different': len(rows)}
if rows:
    out.update({'max_level_diff': max(r[1] for r in rows), 'mean_abs_diff': round(sum(r[2] for r in rows) / len(rows), 4), 'share_pixels_over_1': round(sum(r[3] for r in rows) / len(rows), 5), 'share_pixels_over_8': round(sum(r[4] for r in rows) / len(rows), 6),
                'pixel_identical_though_bytes_differ': sum(1 for r in rows if r[1] == 0)})
    if '--list' in sys.argv: out['worst'] = [(r[0], r[1], round(r[2], 3), round(r[3], 4)) for r in sorted(rows, key=lambda r: -r[2])[:10]]
print(json.dumps(out))
