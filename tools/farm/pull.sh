#!/bin/bash
# pull.sh: bring a farm render back to the Mac.   tools/farm/pull.sh <tag> [<snapshot>] [--final]
# Fetches out/frames/<tag>_plates and out/frames/<tag>_words from the node into the same folders here (ten rsync streams side by side; only what is missing or
# changed travels, so it can be run while a render is still going and again when it has finished), then makes out/frames/final_<tag>:
#   with a snapshot named: by running tools/v10.py assemble HERE (the frames without words are copy-on-write clones of the plates, the others are composed
#     with the same Pillow as on the node). The film's frames then never travel at all: half the transfer.
#     What was checked, 29 Nov 2026: for the rough cut farm2 of v11r1, all 6,860 frames assembled here were byte-identical to the 6,860 assembled on the node.
#     That cut has no three-panel stretches (tools/v10.py learned those at 20:24 the same evening): for a cut that has them this has NOT been checked, and the
#     node only has the new v10.py after a push. If in doubt, use --final.
#   with --final: by fetching the node's own out/frames/final_<tag> instead.
# After that tools/encode_v11.sh <tag>, tools/qc.py and the rest run on the folders unchanged.
TAG=$1; [ -n "$TAG" ] || { echo "usage: tools/farm/pull.sh <tag> [<snapshot>] [--final]"; exit 1; }; shift
S=""; FINAL=0; for a in "$@"; do [ "$a" = "--final" ] && FINAL=1 || S=$a; done
. "$(dirname "$0")/lib.sh"; cd "$FARM_ROOT" || exit 1; H=$(farm_host) || exit 1; t0=$(date +%s)
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
fetch() {      # one folder, ten streams (by the last digit of the frame number), then one pass for whatever else is in it
  local d=$1; mkdir -p "out/frames/$d"; local pids=()
  for k in 0 1 2 3 4 5 6 7 8 9; do rsync -a --include "f*$k.jpg" --include "f*$k.png" --exclude '*' -e "${FARM_SSH[*]}" "$H:$FARM_PROJ/out/frames/$d/" "out/frames/$d/" & pids+=($!); done
  local bad=0; for p in "${pids[@]}"; do wait "$p" || bad=1; done
  rsync -a --exclude '_stale' -e "${FARM_SSH[*]}" "$H:$FARM_PROJ/out/frames/$d/" "out/frames/$d/" || bad=1
  [ $bad = 0 ] || { echo "PULL FAILED in $d: run it again, it goes on where it stopped"; exit 1; }
  echo "  $d: $(find "out/frames/$d" -maxdepth 1 -name 'f*' | wc -l | tr -d ' ') files, $(du -sh "out/frames/$d" | cut -f1)  $(( $(date +%s) - t0 )) s"
}
fetch "${TAG}_words"; fetch "${TAG}_plates"
if [ $FINAL = 1 ]; then fetch "final_$TAG"
elif [ -n "$S" ]; then [ -d "versions/$S" ] || { echo "versions/$S is not here"; exit 1; }
  $PY tools/v10.py assemble --root "versions/$S" --tag "$TAG" 2>&1 | tail -3
else echo "  (no snapshot named: out/frames/final_$TAG not made. tools/farm/pull.sh $TAG <snapshot> makes it here, --final fetches the node's)"; fi
rsync -a -e "${FARM_SSH[*]}" "$H:$FARM_PROJ/out/logs/farm_$TAG.log" "$H:$FARM_PROJ/out/logs/farm_${TAG}_summary.json" out/logs/ 2>/dev/null
echo "pulled $TAG in $(( $(date +%s) - t0 )) s  $(date +%H:%M:%S)"
