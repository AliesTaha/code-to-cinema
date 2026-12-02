#!/bin/bash
# preview_reel.sh: a quick low-resolution reel of stretches of page time, for looking at motion before the real render.
#   tools/preview_reel.sh <name> <root> "<a-b a-b ...>" [width=960] [height=540] [spp=10] [query]
# Frames go to out/frames/pv_<name>/ numbered in reel order; the reel to out/preview_v10/<name>.mp4 (silent). Nothing here is a deliverable.
NAME=$1; ROOT=${2:-.}; RANGES=$3; W=${4:-960}; H=${5:-540}; SPP=${6:-10}; QUERY=${7:-k=%7B%22noTitles%22%3A1%7D}
cd "$(dirname "$0")/.." || exit 1
DIR=out/frames/pv_$NAME; TMP=$DIR/_seg; mkdir -p "$DIR" out/preview_v10; n=0
for r in $RANGES; do
  a=${r%%-*}; b=${r##*-}; rm -rf "$TMP"; mkdir -p "$TMP"
  node "$ROOT/tools/render.mjs" seq --from "$a" --to "$b" --fps 24 --spp "$SPP" --w "$W" --h "$H" --dir "$TMP" --fmt jpg --timeout 3600 --q "$QUERY" 2>&1 | grep -E "seq done|ERROR|FAILED"
  for f in $(/bin/ls "$TMP" | sort); do mv "$TMP/$f" "$(printf "%s/f%06d.jpg" "$DIR" "$n")"; n=$((n + 1)); done
done
rmdir "$TMP" 2>/dev/null
ffmpeg -y -loglevel error -framerate 24 -i "$DIR/f%06d.jpg" -c:v libx264 -crf 20 -preset medium -pix_fmt yuv420p -movflags +faststart "out/preview_v10/$NAME.mp4" && /bin/ls -la "out/preview_v10/$NAME.mp4"
echo "reel $NAME: $n frames"
