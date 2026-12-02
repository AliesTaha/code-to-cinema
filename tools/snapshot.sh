#!/bin/bash
# snapshot.sh: freeze the source for a render.   tools/snapshot.sh <name, e.g. v10>
# versions/<name>/ gets copies of src/, index.html and tools/ (copy-on-write clones), links to assets, data and node_modules, a copy of the one source file that
# lives under assets (assets/characters/pose.js -> pose_snapshot.js, for the record: the link still reads the live one), and the cut list (edl.json, shots.json).
# Refuses to overwrite: a snapshot that exists is a record of what was rendered.
N=$1; [ -n "$N" ] || { echo "usage: tools/snapshot.sh <name>"; exit 1; }
cd "$(dirname "$0")/.." || exit 1
D=versions/$N; [ -e "$D" ] && { echo "$D exists: choose another name"; exit 1; }
mkdir -p "$D" && cp -cRp src "$D/src" && cp -cp index.html "$D/index.html" && cp -cRp tools "$D/tools" && ln -s ../../assets "$D/assets" && ln -s ../../data "$D/data" && ln -s ../../node_modules "$D/node_modules" && cp -cp assets/characters/pose.js "$D/pose_snapshot.js" || exit 1
/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python tools/v10.py info --root "$D" | head -1
echo "snapshot $D made $(date +%H:%M:%S)"
