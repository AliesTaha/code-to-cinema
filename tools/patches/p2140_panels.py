#!/usr/bin/env python3
"""p2140_panels.py: THREE PANELS (the owner, sixth block: "it cuts out to all three of them in three parallel vertical panels").
A stretch of story.js EDL may carry a third element: [a, b, { panels: [a2, a3] }]. The film then shows, for that stretch, three pictures side by side: the middle
third of the frame at page time t (left), at a2 + (t - a) (middle) and at a3 + (t - a) (right). story.js filmTime gives the two other ranges the same film time (so
screens, counts and sound cues in them fall where they are seen); tools/v10.py renders plates for all three ranges and tiles them when it assembles.
Before-copies: versions/v11_before/v10_2140_before_panels.py, story_2140_before_panels.js."""
def sub(path, old, new, count=1):
    s = open(path).read(); n = s.count(old); assert n == count, f'{path}: expected {count} of {old[:70]!r}, found {n}'
    open(path, 'w').write(s.replace(old, new)); print('ok', path, old[:60].replace('\n', ' '))
S, V = 'src/film/story.js', 'tools/v10.py'
sub(S, "export function filmTime(t, end = false) { let f = 0; for (const [a, b] of EDL) { if (end ? t > a - 1e-9 && t <= b + 1e-9 : t >= a - 1e-9 && t < b - 1e-9) return f + (t - a); f += b - a; } return null; }",
       "// (v11: a stretch may carry { panels: [a2, a3] }: two more page ranges of the same length, shown beside it as the middle and the right of three panels. They are\n"
       "//  at the same film time as the stretch itself.)\n"
       "export function filmTime(t, end = false) { let f = 0; for (const [a, b, o] of EDL) { if (end ? t > a - 1e-9 && t <= b + 1e-9 : t >= a - 1e-9 && t < b - 1e-9) return f + (t - a);\n"
       "    if (o && o.panels) for (const p of o.panels) if (end ? t > p - 1e-9 && t <= p + (b - a) + 1e-9 : t >= p - 1e-9 && t < p + (b - a) - 1e-9) return f + (t - p);\n"
       "    f += b - a; } return null; }")
sub(V, "    for i, (a, b) in enumerate(d['edl']):\n        fa, fb = fr(a), fr(b)",
       "    for i, e in enumerate(d['edl']):\n        a, b = e[0], e[1]; opt = e[2] if len(e) > 2 and isinstance(e[2], dict) else {}      # [a, b] or [a, b, { panels: [a2, a3] }] (three panels: see _tile)\n        fa, fb = fr(a), fr(b)")
sub(V, "        segs.append({'i': i, 'a': a, 'b': b, 'fa': fa, 'fb': fb, 'film': n})",
       "        segs.append({'i': i, 'a': a, 'b': b, 'fa': fa, 'fb': fb, 'film': n})\n"
       "        if opt.get('panels'):\n"
       "            assert len(opt['panels']) == 2 and all(abs(p * FPS - fr(p)) < 1e-6 for p in opt['panels']), f'cut {i}: panels must be two page times on frames'\n"
       "            segs[-1]['panels'] = [fr(p) for p in opt['panels']]      # the page frames at which the middle and the right panel begin")
sub(V, "    else:\n        for s in I['segments']:\n            if seg is None or s['i'] in seg:\n                R.append((s['fa'], s['fb']))",
       "        for s in I['segments']:      # the two other panels of a three-panel stretch: the parts of them the named shots cover\n"
       "            for p in s.get('panels', []):\n"
       "                for name, sa, sb, spp in I['shots']:\n"
       "                    if name in only:\n"
       "                        lo, hi = max(p, int(math.ceil(sa * FPS - 1e-6))), min(p + s['fb'] - s['fa'], int(math.ceil(sb * FPS - 1e-6)))\n"
       "                        if hi > lo: R.append((lo, hi))\n"
       "    else:\n        for s in I['segments']:\n            if seg is None or s['i'] in seg:\n                R.append((s['fa'], s['fb']))\n"
       "                for p in s.get('panels', []): R.append((p, p + s['fb'] - s['fa']))")
sub(V, "def assemble(tag, I, args):",
       "def _tile(job):\n"
       "    \"\"\"Three plates as three panels: the middle third of each, side by side, thin black gutters between (tools/tri.py is the same picture for a builder's stills).\"\"\"\n"
       "    srcs, out = job; from PIL import Image\n"
       "    ims = [Image.open(p).convert('RGB') for p in srcs]; W, H = ims[0].size; w = W // 3; g = max(2, round(W / 480)); im = Image.new('RGB', (W, H), (0, 0, 0)); x0 = (W - w) // 2\n"
       "    for i, src in enumerate(ims):\n"
       "        a = i * w + (g // 2 if i else 0); b = (i + 1) * w - (g - g // 2 if i < 2 else 0) + (W - 3 * w if i == 2 else 0); im.paste(src.crop((x0, 0, x0 + (b - a), H)), (a, 0))\n"
       "    im.save(out + '.part', 'JPEG', quality=97, subsampling=2); os.replace(out + '.part', out); return 1\n\n\n"
       "def assemble(tag, I, args):")
sub(V, "    jobs, conv, missing, second, n_clone = [], [], [], [], 0\n    for n in range(lo, hi):\n        p = pf[n];",
       "    jobs, conv, missing, second, n_clone = [], [], [], [], 0\n"
       "    tiles, three = [], {}      # film frame -> the page frames of its three panels\n"
       "    for s in I['segments']:\n"
       "        if s.get('panels'):\n"
       "            for k in range(s['fb'] - s['fa']): three[s['film'] + k] = [s['fa'] + k] + [p + k for p in s['panels']]\n"
       "    plate_of = lambda q: next((x for x in (os.path.join(plates, f'f{q:06d}.jpg'), os.path.join(plates, f'f{q:06d}.png')) if os.path.exists(x)), None)\n"
       "    for n in range(lo, hi):\n"
       "        if n in three:\n"
       "            srcs = [plate_of(q) for q in three[n]]\n"
       "            if all(srcs): tiles.append((srcs, os.path.join(out, f'f{n:06d}.jpg')))\n"
       "            else: missing.extend(q for q, x in zip(three[n], srcs) if not x)\n"
       "            continue\n"
       "        p = pf[n];")
sub(V, "        for r in ex.map(_to_jpeg, conv, chunksize=8): pass\n", "        for r in ex.map(_to_jpeg, conv, chunksize=8): pass\n        for r in ex.map(_tile, tiles, chunksize=8): pass\n")
sub(V, "{done} with words (composed in {time.time() - t0:.0f} s), {len(missing)} plates missing', flush=True)", "{done} with words (composed in {time.time() - t0:.0f} s), {len(tiles)} of three panels, {len(missing)} plates missing', flush=True)")
print('done')
