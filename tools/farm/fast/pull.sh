#!/bin/bash
# pull.sh: bring a fast render back to the Mac.   tools/farm/fast/pull.sh <tag> film|frames|plates [--into <dir>]
#   film     the one file the node encoded (render.sh --rough, or --encode rough): <tag>_rough_silent.mp4 -> out/preview_v11/ (or --into)
#   frames   <tag>_plates, <tag>_words and final_<tag> -> out/frames/ (or --into), as ONE stream (tar through ssh: thousands of small files travel as fast as
#            the line allows, about 18 MB a second from this node whatever the number of streams: measured 29 Nov 2026)
#   plates   <tag>_plates and <tag>_words only (the film's frames can be made here: tools/v10.py assemble --root versions/<snapshot> --tag <tag>)
# A second run of `frames` or `plates` sends everything again (it is a stream, not a comparison): for topping up after a partial render use rsync by hand.
TAG=$1; WHAT=$2; [ -n "$TAG" ] && [ -n "$WHAT" ] || { echo "usage: tools/farm/fast/pull.sh <tag> film|frames|plates [--into dir]"; exit 1; }; shift 2
INTO=""; [ "$1" = "--into" ] && INTO=$2
. "$(dirname "$0")/../lib.sh"; cd "$FARM_ROOT" || exit 1; H=$(farm_host) || exit 1; V=$FARM_DIR/speed/view/out; t0=$(date +%s)
if [ "$WHAT" = film ]; then D=${INTO:-out/preview_v11}; mkdir -p "$D"
  rsync -a -e "${FARM_SSH[*]}" "$H:$V/preview/${TAG}_rough_silent.mp4" "$D/" || { echo "PULL FAILED: no film on the node (was it rendered with --rough or --encode rough?)"; exit 1; }
  echo "pulled $D/${TAG}_rough_silent.mp4 ($(du -h "$D/${TAG}_rough_silent.mp4" | cut -f1)) in $(( $(date +%s) - t0 )) s"
else D=${INTO:-out/frames}; mkdir -p "$D"; DIRS="${TAG}_plates ${TAG}_words"; [ "$WHAT" = frames ] && DIRS="$DIRS final_$TAG"
  farm_ssh "cd $V/frames && tar -cf - --exclude _stale $DIRS" | tar -xf - -C "$D" || { echo "PULL FAILED"; exit 1; }
  for d in $DIRS; do echo "  $D/$d: $(find "$D/$d" -maxdepth 1 -type f -name 'f*' | wc -l | tr -d ' ') files, $(du -sh "$D/$d" | cut -f1)"; done
  echo "pulled in $(( $(date +%s) - t0 )) s"
fi
