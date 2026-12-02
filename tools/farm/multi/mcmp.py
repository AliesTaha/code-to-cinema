#!/usr/bin/env python3
"""mcmp.py: are the same frames from several farm nodes the same picture? Runs on the Mac. 29 Nov 2026 (lab/v11/farm/multi/README.md).

  mcmp.py hashes <tagA> <tagB> [<tagC> ..]        the sha256 of every plate as the store recorded it (out/logs/film_<tag>_manifest.jsonl): which are the same bytes
  mcmp.py pixels <dirA> <dirB> [--sheet out.jpg]  the same file names in two folders, decoded: for each pair the largest difference in levels, how many pixels
                                                  differ at all, by more than one level, by more than eight; --sheet: A | B | difference x 32 of the worst
A lossless file (PNG) with the same sha256 is the same picture to the last bit; a JPEG with the same sha256 too.
"""
import json, os, sys


def man(tag):
    d = {}
    for l in open(f'out/logs/film_{tag}_manifest.jsonl'):
        try: o = json.loads(l)
        except Exception: continue
        if o.get('k') == 'p': d[o['name']] = o['sha']
    return d


def main():
    cmd = sys.argv[1]
    if cmd == 'hashes':
        tags = sys.argv[2:]; M = {t: man(t) for t in tags}; names = sorted(set.intersection(*(set(m) for m in M.values())))
        print(f'{len(names)} frames are in all of {tags}')
        for i, a in enumerate(tags):
            for b in tags[i + 1:]:
                diff = [n for n in names if M[a][n] != M[b][n]]; print(f'  {a} = {b}: {len(names) - len(diff)} of {len(names)} the same bytes' + (f'; different: {" ".join(n[1:7] for n in diff)}' if diff else ''))
        return
    import numpy as np
    from PIL import Image
    A, B = sys.argv[2], sys.argv[3]; sheet = sys.argv[sys.argv.index('--sheet') + 1] if '--sheet' in sys.argv else ''
    names = sorted(n for n in os.listdir(A) if n[:1] == 'f' and os.path.exists(os.path.join(B, n))); worst = None; rows = []
    for n in names:
        a = np.asarray(Image.open(os.path.join(A, n)).convert('RGB'), np.int16); b = np.asarray(Image.open(os.path.join(B, n)).convert('RGB'), np.int16)
        if a.shape != b.shape: print(f'{n}: sizes differ {a.shape} {b.shape}'); continue
        d = np.abs(a - b).max(axis=2); r = {'name': n, 'max': int(d.max()), 'differ': int((d > 0).sum()), 'over1': int((d > 1).sum()), 'over8': int((d > 8).sum()), 'pixels': int(d.size), 'mean': float(np.abs(a - b).mean())}
        rows.append(r)
        if r['max'] and (worst is None or (r['over1'], r['max'], r['differ']) > (worst[0]['over1'], worst[0]['max'], worst[0]['differ'])): worst = (r, a, b)
        print(f"{n}: " + ('the same picture, every pixel' if not r['max'] else f"largest difference {r['max']} level(s); {r['differ']} of {r['pixels']} pixels differ, {r['over1']} by more than one level, {r['over8']} by more than eight; mean {r['mean']:.4f}"))
    same = sum(1 for r in rows if not r['max']); one = sum(1 for r in rows if r['max'] == 1)
    print(f"== {len(rows)} pairs: {same} the same in every pixel, {one} differ by one level at most, {len(rows) - same - one} by more (largest {max([r['max'] for r in rows] or [0])} levels)")
    if sheet and worst:
        r, a, b = worst; d = np.clip(np.abs(a - b) * 32, 0, 255); s = np.hstack([a, b, d]).astype(np.uint8); im = Image.fromarray(s); im.thumbnail((3840, 3840)); im.save(sheet, quality=90); print('sheet of the worst pair:', sheet)
    json.dump(rows, open(os.path.join(os.path.dirname(sheet) or '.', 'mcmp_last.json'), 'w')) if sheet else None


if __name__ == '__main__':
    main()
