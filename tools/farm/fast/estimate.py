#!/usr/bin/env python3
"""estimate.py: runs ON the farm node. From a fast render of PART of the film (node_run.sh --stretch M), an honest figure for all of it at the same settings.
  estimate.py <view> <snapshot> <tag> [--gpus 8] [--sppscale 1] [--only-scale shot,shot (the shots that keep full samples; the others get --sppscale)]
Every frame of the cut list is given the median seconds per frame measured for ITS shot in the part that was rendered; a shot the part did not touch is given
its own sample count times the mean seconds per sample of all measured frames (and is counted, so the share that is extrapolated is stated).
"""
import json, math, os, sys
view, snap, tag = sys.argv[1:4]; arg = lambda k, d: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
G = int(arg('--gpus', 8)); scale = float(arg('--sppscale', 1)); full = set(arg('--full', '').split(',')) - {''}
I = json.load(open(f'{view}/versions/{snap}/edl.json')); shots = sorted(I['shots'], key=lambda s: s[1]); first = lambda t: int(math.ceil(t * 24 - 1e-6))
def shot_of(f):
    for name, a, b, spp in shots:
        if first(a) <= f < first(b): return name, spp
    return '?', 48
R = json.load(open(f'{view}/out/logs/fast_{tag}_render_frames.json')); S = json.load(open(f'{view}/out/logs/fast_{tag}_render.json'))
per = {}; tot_ms = 0; tot_spp = 0
for r in R:
    name, spp = shot_of(r[0]); t = r[3] + r[4] + r[5] + r[6]; per.setdefault(name, []).append(t); tot_ms += t; tot_spp += spp
med = {k: sorted(v)[len(v) // 2] for k, v in per.items()}; ms_per_sample = tot_ms / max(1, tot_spp)
frames = [f for s in I['segments'] for f in range(s['fa'], s['fb'])] + [p + k for s in I['segments'] for p in s.get('panels', []) for k in range(s['fb'] - s['fa'])]
frames = sorted(set(frames)); est = 0.0; ext = 0; wsum = 0
for f in frames:
    name, spp = shot_of(f); k = 1.0 if (not full or name in full) else scale      # a scaled shot costs in proportion to its samples
    if scale != 1 and not full: k = scale
    if name in med: est += med[name] * k
    else: est += ms_per_sample * spp * k; ext += 1
    wsum += spp * k
gpu_s = est / 1000; build = S['build_s']['max']
print(json.dumps({'tag': tag, 'measured_frames': len(R), 'measured_shots': len(med), 'film_frames': len(frames), 'frames_in_shots_not_measured': ext, 'mean_samples_per_frame_film': round(wsum / len(frames), 1),
                  'measured_ms_per_frame_mean': round(tot_ms / len(R)), 'measured_ms_per_sample': round(ms_per_sample, 1), 'gpu_seconds_for_the_film': round(gpu_s),
                  'gpus': G, 'estimate_seconds': round(gpu_s / G + build), 'estimate_minutes': round((gpu_s / G + build) / 60, 1)}))
