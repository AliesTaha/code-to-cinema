#!/bin/bash
# hero_stills.sh: clean stills of the film without captions, one browser session each (several 4K stills in one session lost the WebGL context).
#   tools/hero_stills.sh [root=.] [out=out/stills/hero] time ...        e.g.  tools/hero_stills.sh . out/stills/hero 58.6 89.9 164
# Tries 3840x2160 at 1.25x samples, then 3840x2160 at 0.8x, then 2880x1620; a still under 1.5 MB counts as blank and is tried again.
ROOT=${1:-.}; OUT=${2:-out/stills/hero}; shift 2
cd "$(dirname "$0")/.." || exit 1
mkdir -p "$OUT"
K='%7B%22noTitles%22%3A%201%7D'
for t in "$@"; do
  f=$(printf "%s/halden_4k_t%07.2f.png" "$OUT" "$t"); ok=0
  for try in "3840 2160 1.25" "3840 2160 0.8" "2880 1620 1.0"; do
    read -r w h s <<< "$try"
    node "$ROOT/tools/render.mjs" still --t "$t" --w "$w" --h "$h" --spp 0 --q "sppscale=$s&k=$K" --out "$f" --timeout 900 > /dev/null 2>&1
    sz=$(stat -f %z "$f" 2>/dev/null || echo 0)
    if [ "$sz" -gt 1500000 ]; then ok=1; echo "t=$t ok at ${w}x${h}, samples x$s ($((sz / 1000000)) MB)"; break; fi
  done
  [ $ok = 1 ] || echo "t=$t FAILED"
done
date +%H:%M:%S
