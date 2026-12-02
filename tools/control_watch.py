#!/usr/bin/env python3
"""control_watch.py: keep a control render from using disk it does not need, and stop it if the disk runs short.
  python tools/control_watch.py <control frames dir> <reference frames dir> <render log> [stop below GiB = 7]
Every 20 s: each new control frame that is byte-identical to the reference frame of the same number is replaced by an APFS clone of the
reference (same bytes, no space of its own); frames that differ are kept as they are. If the data volume has less free space than the
limit, the render is stopped (redo.sh, final.sh and the renderer, in that order) and this ends. Ends too when the log says "done".
Writes one line per round to <control dir>.watch.log."""
import sys, os, time, subprocess
ctl, ref, log = sys.argv[1:4]; limit = float(sys.argv[4]) if len(sys.argv) > 4 else 7.0
out = ctl.rstrip('/') + '.watch.log'; seen = {}; tag = os.path.basename(ctl.rstrip('/'))
def free_gib():
    s = os.statvfs('/System/Volumes/Data'); return s.f_bavail * s.f_frsize / 2**30
def note(msg):
    with open(out, 'a') as f: f.write(time.strftime('%H:%M:%S ') + msg + '\n')
while True:
    now = time.time(); same = diff = 0
    for n in sorted(os.listdir(ctl)):
        if not (n.startswith('f') and n.endswith('.jpg')) or n in seen: continue
        p = os.path.join(ctl, n)
        try:
            if now - os.path.getmtime(p) < 15: continue
            q = os.path.join(ref, n)
            if os.path.exists(q) and open(p, 'rb').read() == open(q, 'rb').read():
                tmp = p + '.clone'; subprocess.run(['cp', '-cp', q, tmp], check=True); os.replace(tmp, p); seen[n] = 1; same += 1
            else: seen[n] = 0; diff += 1
        except Exception as e: note(f'{n}: {e}')
    fr = free_gib(); tot = len(seen); nd = sum(1 for v in seen.values() if v == 0)
    if same or diff: note(f'frames checked {tot}: identical to the reference {tot - nd}, different {nd}; free {fr:.1f} GiB')
    if fr < limit:
        note(f'free space {fr:.1f} GiB is under {limit} GiB: stopping the control render')
        for pat in (f'tools/redo.sh versions/.* {tag}', f'tools/final.sh versions/.* {tag}', f'render.mjs seq .*out/frames/{tag}'):
            subprocess.run(['pkill', '-f', pat]); time.sleep(1)
        break
    try:
        if any(l.startswith('done ') for l in open(log)): time.sleep(25); note('render finished'); 
        if any(l.startswith('done ') for l in open(log)) and all(n in seen for n in os.listdir(ctl) if n.startswith('f') and n.endswith('.jpg')): break
    except FileNotFoundError: pass
    time.sleep(20)
