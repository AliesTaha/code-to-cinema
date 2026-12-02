#!/usr/bin/env python3
"""ghost_scan.py <video> [--json out.json] [--from f --to f]: ONE-FRAME GHOSTS AT CUTS (1 Dec, review25): a frame that is a double exposure of the shot that ends and
the shot that begins. Every frame f of the file is compared with its neighbours: where f-1 and f+1 are different pictures (a cut passes through f), f should BE one of
them or continue it; a ghost is a frame that a mix  a x (f-1) + (1-a) x (f+1)  explains, with a well inside 0..1. A designed dissolve is the same thing over several
frames in a row: runs of 3 and more are listed as dissolves, not as ghosts. Exit 1 if there is a ghost. Used as the last check of tools/make_cut4.sh.
Measured at 320 x 180, grey. Thresholds: the two neighbours differ by more than 14 grey levels on average; the mix leaves less than 35 % of the smaller of the
frame's two differences; a between 0.15 and 0.85. And a SHARE: the last frame before a cut (or the first after) that holds more than 3.5 % of the other
shot beyond what its own motion explains. A strobe or a flash of light can be reported too: look at the frame."""
import json, subprocess, sys
import numpy as np
a = sys.argv[1:]; V = a[0]; opt = lambda k, d: (type(d)(a[a.index(k) + 1]) if k in a else d); F0, F1, JS = opt('--from', 0), opt('--to', 10 ** 9), opt('--json', '')
W, H = 320, 180
p = subprocess.Popen(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', V, '-vf', f'scale={W}:{H}', '-pix_fmt', 'gray', '-f', 'rawvideo', '-'], stdout=subprocess.PIPE)
buf = []; n = 0; hits = []
def test(f, A, B, C):      # B = frame f, A before, C after
    dac = float(np.abs(A - C).mean())
    if dac < 14: return None
    d1, d2 = B - C, A - C; den = float((d2 * d2).sum())
    if den <= 0: return None
    al = float((d1 * d2).sum()) / den; res = float(np.abs(B - (al * A + (1 - al) * C)).mean()); dab, dbc = float(np.abs(A - B).mean()), float(np.abs(B - C).mean())
    row = lambda kind, share: {'frame': f, 's': round(f / 24, 3), 'kind': kind, 'mix_of_previous': round(al, 2), 'share_of_the_other_shot': round(share, 2), 'left_over': round(res, 1), 'to_previous': round(dab, 1), 'to_next': round(dbc, 1)}
    # 1. half and half: the mix explains the frame
    if 0.15 < al < 0.85 and res < 0.35 * min(dab, dbc) and min(dab, dbc) > 5: return row('mix', min(al, 1 - al))
    # 2. the last frame before a cut with a share of the shot that comes (or the first after it with a share of the one that went): what of the step to the
    #    frame's own neighbour points at the other shot, beyond what its own motion gives by chance (|own step|^2 / |cut|^2)
    if dbc > 3 * dab and dbc > 14:
        ex = (1 - al) - float(((B - A) ** 2).sum()) / den
        if ex > 0.035: return row('share of the next shot in the last frame', ex)
    if dab > 3 * dbc and dab > 14:
        ex = al - float(((B - C) ** 2).sum()) / den
        if ex > 0.035: return row('share of the previous shot in the first frame', ex)
    return None
while True:
    b = p.stdout.read(W * H)
    if len(b) < W * H: break
    if F0 - 1 <= n <= F1 + 1:
        buf.append(np.frombuffer(b, np.uint8).astype(np.float32))
        if len(buf) == 3:
            h = test(n - 1, *buf)
            if h and F0 <= n - 1 <= F1: hits.append(h)
            buf.pop(0)
    n += 1
runs = []
for h in hits:
    if runs and h['frame'] == runs[-1][-1]['frame'] + 1: runs[-1].append(h)
    else: runs.append([h])
ghosts = [r for r in runs if len(r) < 3]; diss = [r for r in runs if len(r) >= 3]
for r in ghosts:
    for h in r: print(f"GHOST frame {h['frame']} ({h['s']} s): {h['kind']}, {h['share_of_the_other_shot']:.2f} (mix {h['mix_of_previous']:.2f} of the frame before; left over {h['left_over']}, to the frame before {h['to_previous']}, after {h['to_next']})")
for r in diss: print(f"dissolve, frames {r[0]['frame']}-{r[-1]['frame']} ({r[0]['s']} s): {len(r)} frames (not a ghost)")
print(f'ghost_scan: {n} frames read, {sum(len(r) for r in ghosts)} ghost frame(s) at {len(ghosts)} place(s), {len(diss)} dissolve(s)')
if JS: json.dump({'frames': n, 'ghosts': [h for r in ghosts for h in r], 'dissolves': [[r[0]['frame'], r[-1]['frame']] for r in diss]}, open(JS, 'w'), indent=1)
sys.exit(1 if ghosts else 0)
