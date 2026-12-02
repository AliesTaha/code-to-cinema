#!/usr/bin/env python3
"""png_to_jpg_evidence.py: re-save a folder's working PNG stills as JPEG (quality 92) to free disk space, keeping every picture.
  python tools/png_to_jpg_evidence.py <folder> [min size in kB = 200]
A PNG is converted to <name>.png.jpg (so the old name is still in the new one) and removed only after the JPEG has been read back at the same size.
Skipped: PNGs with transparency, PNGs smaller than the minimum, and PNGs whose file name appears in any code file under the folder
(.js .mjs .html .py .sh .json under 2 MB), because a page or script may load them. Prints what it did; safe to run again."""
import sys, os, re
from multiprocessing import Pool
from PIL import Image
root = sys.argv[1]; kmin = int(sys.argv[2]) if len(sys.argv) > 2 else 200
code = ''
for r, d, fs in os.walk(root):
    for f in fs:
        if os.path.splitext(f)[1].lower() in ('.js', '.mjs', '.html', '.py', '.sh', '.json'):
            p = os.path.join(r, f)
            if os.path.getsize(p) < 2_000_000:
                try: code += open(p, errors='ignore').read() + '\n'
                except OSError: pass
def work(p):
    try:
        s0 = os.path.getsize(p)
        im = Image.open(p); im.load()
        if im.mode in ('RGBA', 'LA', 'P') and ('transparency' in im.info or im.mode in ('RGBA', 'LA')):
            a = im.convert('RGBA').getchannel('A')
            if a.getextrema()[0] < 255: return ('alpha', 0, 0)
        if im.mode not in ('RGB', 'L'): im = im.convert('RGB')
        q = p + '.jpg'; im.save(q, quality=92, subsampling=0)
        chk = Image.open(q); chk.load()
        if chk.size != im.size: os.remove(q); return ('badsize', 0, 0)
        st = os.stat(p); os.utime(q, (st.st_atime, st.st_mtime)); os.remove(p)
        return ('ok', s0, os.path.getsize(q))
    except Exception as e:
        return ('error ' + type(e).__name__, 0, 0)
if __name__ == '__main__':
    todo = []; skipped = {'small': 0, 'named in code': 0}
    for r, d, fs in os.walk(root):
        for f in fs:
            if not f.lower().endswith('.png'): continue
            p = os.path.join(r, f)
            if os.path.getsize(p) < kmin * 1000: skipped['small'] += 1; continue
            if f in code: skipped['named in code'] += 1; continue
            todo.append(p)
    res = {}
    with Pool(6) as pool:
        for k, a, b in pool.imap_unordered(work, todo, chunksize=16):
            c = res.setdefault(k, [0, 0, 0]); c[0] += 1; c[1] += a; c[2] += b
    print(root, '| skipped:', skipped, '| results:', {k: (v[0], f'{v[1]/1e6:.0f} MB -> {v[2]/1e6:.0f} MB') for k, v in res.items()})
