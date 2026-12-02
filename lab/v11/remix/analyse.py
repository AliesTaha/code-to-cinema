import sys, json; sys.path.insert(0, __import__('os').path.dirname(__file__)); from common import *
out = {}
for nm, path, allowed in (('andante', AND, [(0, 1), (8, 0), (5, 1), (7, 0), (3, 0), (10, 0), (7, 1)]), ('november', NOV, [(9, 1), (4, 0), (5, 0), (5, 1), (2, 1), (0, 0), (7, 0), (4, 1)])):
    x = decode(path); t, C, B, pw = chroma(x); pth, E = chords(C, B, allowed); sg = segs(pth, t)
    out[nm] = dict(len=len(x) / SR, key=key_of(C), segs=[(round(a, 1), round(b, 1), cname(c)) for a, b, c in sg])
    print(nm, len(x) / SR, key_of(C)); print(' '.join('%.1f:%s' % (a, cname(c)) for a, b, c in sg))
    np.savez(os.path.join(H, 'work', 'chroma_' + nm + '.npz'), t=t, C=C, B=B, pw=pw)
json.dump(out, open(os.path.join(H, 'work', 'chords.json'), 'w'), indent=1)
