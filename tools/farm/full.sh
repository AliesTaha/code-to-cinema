#!/bin/bash
# full.sh: the full-quality picture of a snapshot from the farm: push, render, pull.   tools/farm/full.sh <snapshot> [<tag, default = the snapshot's name>] [--all-full]
# The render is tools/full_v11.sh's, on eight GPUs: words (titles=bare); the set pieces at each shot's full sample count (the list is read from
# tools/full_v11.sh itself, so the two cannot drift apart); everything else at three-quarter samples; the film's frames. --all-full renders EVERY shot at its
# full sample count instead (one pass; measured 29 Nov 2026: see lab/v11/farm/README.md for what it costs).
# What it leaves here, in the folders the local pipeline uses: out/frames/<tag>_words, <tag>_plates, final_<tag>. The sound is not the farm's business:
# build it as tools/full_v11.sh does (tools/sound/build_v11.sh), look at the frames (tools/qc.py, tools/film_contact.py), then tools/encode_v11.sh <tag>.
# Makes the snapshot versions/<snapshot> if it is not there (tools/snapshot.sh). Frames that exist on the node are kept: run it again after a crash to go on.
# Start it DETACHED:   nohup tools/farm/full.sh v11 > out/logs/farm_full_v11_run.log 2>&1 &!      The last line is "== farm full done HH:MM:SS" when it has finished.
N=$1; [ -n "$N" ] || { echo "usage: tools/farm/full.sh <snapshot> [tag] [--all-full]"; exit 1; }; shift
TAG=$N; ALL=0; for a in "$@"; do [ "$a" = "--all-full" ] && ALL=1 || TAG=$a; done
. "$(dirname "$0")/lib.sh"; cd "$FARM_ROOT" || exit 1; mkdir -p out/logs; T0=$(date +%s)
[ -d "versions/$N" ] || tools/snapshot.sh "$N" > "out/logs/farm_full_${TAG}_snapshot.log" 2>&1 || { echo "snapshot failed"; cat "out/logs/farm_full_${TAG}_snapshot.log"; exit 1; }
FULL=$(grep '^FULL=' tools/full_v11.sh | head -1 | cut -d= -f2); [ -n "$FULL" ] || { echo "cannot read the list of set pieces from tools/full_v11.sh"; exit 1; }
step() { echo "== $1 $(date +%H:%M:%S)  (+$(( $(date +%s) - T0 )) s)"; }
step "push"; tools/farm/push.sh "$N" || exit 1
step "words"; tools/farm/render.sh "$N" "$TAG" --what words --wq titles=bare | grep -E "words:|farm done|FAILED" ; [ "${PIPESTATUS[0]}" = 0 ] || { echo "words failed: out/logs/farm_$TAG.log"; exit 1; }
if [ $ALL = 1 ]; then
  step "picture, every shot at full samples"; tools/farm/render.sh "$N" "$TAG" --what plates,assemble --q "" | grep -E "plates:|per browser|assemble|film frames|MISSING|FAILED|farm done"; [ "${PIPESTATUS[0]}" = 0 ] || { echo "the render did not finish clean: out/logs/farm_$TAG.log"; exit 1; }
else
  step "picture, the set pieces at full samples"; tools/farm/render.sh "$N" "$TAG" --what plates --only "$FULL" --q "" | grep -E "plates:|per browser|MISSING|FAILED|farm done"; [ "${PIPESTATUS[0]}" = 0 ] || { echo "the render did not finish clean: out/logs/farm_$TAG.log"; exit 1; }
  step "picture, the rest"; tools/farm/render.sh "$N" "$TAG" --what plates,assemble | grep -E "plates:|per browser|assemble|film frames|MISSING|FAILED|farm done"; [ "${PIPESTATUS[0]}" = 0 ] || { echo "the render did not finish clean: out/logs/farm_$TAG.log"; exit 1; }
fi
step "pull"; tools/farm/pull.sh "$TAG" "$N" || exit 1
echo "== farm full done $(date +%H:%M:%S): $(( $(date +%s) - T0 )) s in all; frames in out/frames/final_$TAG"
