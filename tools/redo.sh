#!/bin/bash
# redo.sh: render named shots (or time ranges) again from a snapshot, into the same frame folder as the final.
#   tools/redo.sh <root, e.g. versions/v04> <tag, e.g. final> <shot name | from-to in seconds> ...
#   tools/redo.sh versions/v04 final verdict_screen exit 94.6-97
# The frames that are replaced are MOVED to out/frames/<tag>_replaced/<time of day>/ first (nothing is deleted), so before and after can be compared.
# Shot times are read from <root>/shots.json (make it with: node <root>/tools/render.mjs eval --q "draft=1" --js "({ d: __film.info.duration, shots: __film.info.shots.map(s => [s.name, s.a, s.b, s.spp]) })").
# Q="sppscale=0.75" passes a page query to the renderer. Does not encode: run  ENCODE_ONLY=1 tools/final.sh <root> 1920 1080 0 0 180 <tag>  when every frame is there.
ROOT=$1; TAG=$2; shift 2
cd "$(dirname "$0")/.." || exit 1
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
DIR=out/frames/$TAG; OLD=out/frames/${TAG}_replaced/$(date +%H%M%S); mkdir -p "$OLD"
RANGES=$($PY - "$ROOT/shots.json" "$@" <<'PYEOF'
import sys, json, math
shots = {n: (a, b) for n, a, b, s in json.load(open(sys.argv[1]))['shots']}; out = []
for x in sys.argv[2:]:
    if x in shots: a, b = shots[x]
    else: a, b = map(float, x.split('-'))
    out.append((math.floor(a * 24 + 1e-6), math.ceil(b * 24 - 1e-6)))
out.sort(); merged = []
for a, b in out:
    if merged and a <= merged[-1][1]: merged[-1][1] = max(merged[-1][1], b)
    else: merged.append([a, b])
print(' '.join(f'{a}:{b}' for a, b in merged))
PYEOF
) || exit 1
echo "frame ranges: $RANGES   (replaced frames go to $OLD)"
for r in $RANGES; do
  a=${r%%:*}; b=${r##*:}; n=0
  for ((f = a; f < b; f++)); do p=$(printf "%s/f%06d.jpg" "$DIR" "$f"); [ -f "$p" ] && mv "$p" "$OLD/" && n=$((n + 1)); done
  echo "== frames $a .. $((b - 1)): moved $n aside, rendering  $(date +%H:%M:%S)"
  NOENC=1 tools/final.sh "$ROOT" 1920 1080 0 "$(echo "scale=6; $a / 24" | bc)" "$(echo "scale=6; $b / 24" | bc)" "$TAG" "${Q:-}" | grep -v "^frames on disk"
done
echo "done $(date +%H:%M:%S); frames on disk: $(ls "$DIR" | wc -l | tr -d ' ')"
