#!/bin/bash
# reimage.sh: put the project's assets AS THEY ARE NOW into the RTX farm's image, so that new models and textures stop travelling with every render job.
# (tools/rtx/rtx.py pack() sends every file of assets/ data/ node_modules/ that the image lacks along with each new tree: fine for a few MB, minutes for a GB.)
# What it does: rebuilds lab/v11/rtx/farm/truss/data/proj.tar (the old tar's node_modules, versions, data and tools kept; proj/assets replaced by the live
# assets/ folder), then runs tools/rtx/up.sh 8, which pushes the new image as a new box, brings it up BESIDE the old one, and retires the old one when its jobs
# have drained. The farm is never down (lab/v11/rtx/HOLD). About 15 to 20 minutes for a 2 to 3 GB tar; renders go on meanwhile on the old box.
# One at a time (a lock); a second call while one runs says so and exits 0. Written by the director, 30 Nov 2026.
cd "$(dirname "$0")/../.." || exit 1
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
LOCK=lab/v11/rtx/farm/reimage.lock
if ! mkdir "$LOCK" 2>/dev/null; then
  if [ -f "$LOCK/pid" ] && kill -0 "$(cat "$LOCK/pid")" 2>/dev/null; then echo "reimage: one is running already (pid $(cat "$LOCK/pid")): nothing to do, it will take your assets too if they were in assets/ when it began"; exit 0; fi
  rm -r "$LOCK"; mkdir "$LOCK" || exit 1
fi
echo $$ > "$LOCK/pid"; trap 'rm -r "$LOCK" 2>/dev/null' EXIT
FREE=$(df -g . | tail -1 | awk '{print $4}'); NEED=$(( $(du -sg assets | cut -f1) + 4 ))
if [ "$FREE" -lt $(( NEED + 8 )) ]; then echo "reimage: NOT DONE: $FREE GiB free, the new tar needs about $NEED and the floor is 8 more. Tell the director."; exit 3; fi
T=lab/v11/rtx/farm/truss/data
date +"%H:%M:%S reimage: building the new project tar from the live assets/ ($(du -sh assets | cut -f1))"
$PY - "$T/proj.tar" "$T/proj.tar.new" <<'PYEOF' || { echo "reimage: the tar could not be built"; rm -f "$T/proj.tar.new"; exit 2; }
import os, sys, tarfile
old, new = sys.argv[1], sys.argv[2]
n_keep = n_add = 0
with tarfile.open(old) as a, tarfile.open(new, 'w', format=tarfile.PAX_FORMAT) as b:
    for m in a:
        if m.name == 'proj/assets' or m.name.startswith('proj/assets/'): continue
        b.addfile(m, a.extractfile(m) if m.isfile() else None); n_keep += 1
    # assets/ as it is, and hold_assets/ (asset folders parked outside assets/ until the image holds them: they are moved into assets/ when the new box is up)
    for real in (os.path.realpath('assets'), os.path.realpath('hold_assets')):
        if not os.path.isdir(real): continue
        for dp, dn, fn in os.walk(real):
            dn.sort()
            for f in sorted(fn):
                if f == '.DS_Store': continue
                p = os.path.join(dp, f)
                if os.path.islink(p) or not os.path.isfile(p): continue
                ti = b.gettarinfo(p, 'proj/assets/' + os.path.relpath(p, real)); ti.uid = ti.gid = 0; ti.uname = ti.gname = ''; ti.mode = 0o644
                with open(p, 'rb') as fh: b.addfile(ti, fh)
                n_add += 1
print(f'  kept {n_keep} entries of the old tar, added {n_add} files of assets/; {os.path.getsize(new) / 2**20:.0f} MB')
PYEOF
mv "$T/proj.tar" "$T/proj.tar.old" && mv "$T/proj.tar.new" "$T/proj.tar" || exit 2
date +"%H:%M:%S reimage: pushing (tools/rtx/up.sh 8); log lab/v11/rtx/farm/logs/reimage_up.log"
if tools/rtx/up.sh "$(cat lab/v11/rtx/CARDS 2>/dev/null || echo 8)" > lab/v11/rtx/farm/logs/reimage_up.log 2>&1; then
  rm -f "$T/proj.tar.old"
  if [ -d hold_assets ]; then find hold_assets -mindepth 1 -maxdepth 1 -type d | while read -r d; do [ -e "assets/$(basename "$d")" ] || mv "$d" assets/; done; fi
  date +"%H:%M:%S reimage: DONE: the farm's image holds the assets as they were when this began"; tail -3 lab/v11/rtx/farm/logs/reimage_up.log | cut -c1-240
else
  echo "reimage: up.sh FAILED (see lab/v11/rtx/farm/logs/reimage_up.log): the old tar is put back; the farm is as it was"; mv "$T/proj.tar" "$T/proj.tar.failed"; mv "$T/proj.tar.old" "$T/proj.tar"; rm -f "$T/proj.tar.failed"; tail -5 lab/v11/rtx/farm/logs/reimage_up.log | cut -c1-240; exit 2
fi
