#!/usr/bin/env python3
"""analyze.py: runs ON the farm node. Where the time of a fast render went, from the per-frame records fast.mjs keeps (view/out/logs/fast_<tag>_render_frames.json).
  analyze.py <view> <snapshot> <tag> [<tag B>]
One run: per frame (median and mean) the page's time to issue the frame, the wait for the GPU with read-back and encode, the words; the stalls (a frame whose page
time is over a second: a scene drawn for the first time in that browser, shaders compiling); each browser's frames, busy time and when it stopped.
Two runs: the same per shot, side by side (median seconds per frame of each shot), and overall.
"""
import json, math, os, sys
view, snap, tags = sys.argv[1], sys.argv[2], sys.argv[3:]
I = json.load(open(f'{view}/versions/{snap}/edl.json')); shots = sorted(I['shots'], key=lambda s: s[1]); first = lambda t: int(math.ceil(t * 24 - 1e-6))
def shot_of(f):
    for name, a, b, spp in shots:
        if first(a) <= f < first(b): return name
    return '?'
med = lambda v: sorted(v)[len(v) // 2] if v else 0
def load(tag):
    R = json.load(open(f'{view}/out/logs/fast_{tag}_render_frames.json')); S = json.load(open(f'{view}/out/logs/fast_{tag}_render.json')); return R, S
out = {}
for tag in tags:
    R, S = load(tag); tot = [r[3] + r[4] + r[5] + r[6] for r in R]; o = {}
    o['frames'] = len(R); o['seconds'] = S['seconds']; o['frames_per_min'] = S['frames_per_min']
    o['per_frame_ms_median'] = {'page_issues_frame': med([r[4] for r in R]), 'gpu_wait_readback_encode': med([r[6] for r in R]), 'words': med([r[3] + r[5] for r in R]), 'all': med(tot)}
    o['per_frame_ms_mean'] = {'page_issues_frame': round(sum(r[4] for r in R) / len(R), 1), 'gpu_wait_readback_encode': round(sum(r[6] for r in R) / len(R), 1), 'words': round(sum(r[3] + r[5] for r in R) / len(R), 1), 'all': round(sum(tot) / len(R), 1)}
    st = [r for r in R if r[4] > 1000]; o['stalls_over_1s'] = {'frames': len(st), 'seconds': round(sum(r[4] for r in st) / 1000, 1), 'longest_s': round(max([r[4] for r in st] + [0]) / 1000, 1)}
    B = {}
    for r in R: b = B.setdefault(r[1], {'frames': 0, 'busy_s': 0.0, 'last_s': 0.0, 'shots': set()}); b['frames'] += 1; b['busy_s'] += (r[3] + r[4] + r[5] + r[6]) / 1000; b['last_s'] = max(b['last_s'], r[7] / 1000); b['shots'].add(shot_of(r[0]))
    o['browsers'] = {k: {'frames': v['frames'], 'busy_s': round(v['busy_s']), 'last_frame_at_s': round(v['last_s'], 1), 'shots': len(v['shots'])} for k, v in sorted(B.items())}
    o['last_frames_spread_s'] = round(max(v['last_s'] for v in B.values()) - min(v['last_s'] for v in B.values()), 1)
    o['gpu_seconds_of_frames'] = round(sum(tot) / 1000); o['ideal_seconds_on_these_browsers'] = round(sum(tot) / 1000 / len(B) + S['build_s']['max'])
    ps = {}
    for r, t in zip(R, tot): ps.setdefault(shot_of(r[0]), []).append(t)
    o['_shots'] = {k: (len(v), med(v)) for k, v in ps.items()}; out[tag] = o
for tag in tags: print(tag, json.dumps({k: v for k, v in out[tag].items() if k != '_shots'}))
if len(tags) == 2:
    a, b = out[tags[0]]['_shots'], out[tags[1]]['_shots']; rows = [(k, a[k][0], a[k][1], b[k][1]) for k in a if k in b]
    wa = sum(n * x for _, n, x, _ in rows); wb = sum(n * y for _, n, _, y in rows)
    print(f'per shot, median ms per frame: {tags[0]} against {tags[1]}; weighted by frames: {wa / 1000:.0f} s against {wb / 1000:.0f} s ({tags[1]} is {100 * (wb / wa - 1):+.1f} %)')
    better = sum(1 for _, n, x, y in rows if y < x); print(f'  {tags[1]} is the faster in {better} of {len(rows)} shots')
    for k, n, x, y in sorted(rows, key=lambda r: -r[1])[:14]: print(f'  {k:18s} {n:5d} frames  {x:6.0f}  {y:6.0f}  {100 * (y / x - 1):+.1f} %')
else:
    s = out[tags[0]]['_shots']; print('per shot (frames, median ms per frame), the dearest first:', sorted(((k, v[0], v[1]) for k, v in s.items()), key=lambda r: -r[2])[:12])
