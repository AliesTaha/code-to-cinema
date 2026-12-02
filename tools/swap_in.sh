#!/bin/bash
# swap_in.sh: put frames that were rendered into a separate folder (out/frames/<try>) into the final frame folder.
#   tools/swap_in.sh <try tag, e.g. v07try> [final tag = final]
# Use it when the final frames must not change while something is still reading them (a review, an encode): render the changed shots with
#   Q="sppscale=0.75" tools/redo.sh versions/vNN <try tag> <shot | from-to> ...
# look at them there, and swap them in when the readers are done.
# Each final frame that is replaced is MOVED to out/frames/<final>_replaced/<try>_<time of day>/ first (nothing is deleted); the new frame is cloned in.
TRY=$1; TAG=${2:-final}
[ -n "$TRY" ] || { echo "usage: tools/swap_in.sh <try tag> [final tag]"; exit 1; }
cd "$(dirname "$0")/.." || exit 1
SRC=out/frames/$TRY; DST=out/frames/$TAG; OLD=out/frames/${TAG}_replaced/${TRY}_$(date +%H%M%S)
[ -d "$SRC" ] && [ -d "$DST" ] || { echo "missing $SRC or $DST"; exit 1; }
mkdir -p "$OLD"; n=0
for p in "$SRC"/f*.jpg; do
  b=$(basename "$p")
  [ -f "$DST/$b" ] && mv "$DST/$b" "$OLD/"
  cp -cp "$p" "$DST/$b" && n=$((n + 1))   # -p keeps the frame's own render time (the splice check reads it)
done
echo "swapped $n frames from $SRC into $DST (the frames they replaced are in $OLD); frames on disk: $(ls "$DST" | wc -l | tr -d ' ')"
