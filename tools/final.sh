#!/bin/bash
# final.sh: render the whole film to numbered frames in chunks (each chunk is its own Chrome session, so a crash loses little),
#   skipping frames that already exist, then encode with the soundtrack if one is there.
# Usage: tools/final.sh [root=. ] [width=1920] [height=1080] [spp=0 (0 = each shot's own)] [from=0] [to=180] [tag=final] [query="" e.g. sppscale=0.75]
#   Re-do a shot: delete its frames (out/frames/<tag>/fNNNNNN.jpg) and run again.
#   LEVEL=4.0 sets the H.264 level written into the file (default 4.1: the CRF 15 encodes run at 25-34 Mbit/s, above the 25 Mbit/s that level 4.0 allows; the CRF 21 web copy fits 4.0).
#   NOENC=1 renders only (for two halves side by side); ENCODE_ONLY=1 encodes what is on disk; OUT=name sets the video's file name (default halden_<tag>.mp4).
#   PNGF=<json list of frame numbers>: those frames are written as PNG (see tools/v10.py).
ROOT=${1:-.}; W=${2:-1920}; H=${3:-1080}; SPP=${4:-0}; FROM=${5:-0}; TO=${6:-180}; TAG=${7:-final}; QUERY=${8:-}
cd "$(dirname "$0")/.." || exit 1
DIR=out/frames/$TAG; mkdir -p "$DIR" out/video
OUT=${OUT:-halden_$TAG.mp4}
t=$FROM; [ -n "$ENCODE_ONLY" ] && t=$TO
while [ "$(echo "$t < $TO" | bc)" = 1 ]; do
  e=$(echo "$t + 16" | bc); [ "$(echo "$e > $TO" | bc)" = 1 ] && e=$TO
  echo "== chunk $t .. $e  $(date +%H:%M:%S)"
  node "$ROOT/tools/render.mjs" seq --from "$t" --to "$e" --fps 24 --spp "$SPP" --w "$W" --h "$H" --dir "$DIR" --fmt jpg --skip-existing --timeout 7200 ${PNGF:+--png-frames "$PNGF"} ${QUERY:+--q "$QUERY"} 2>&1 | grep -E "frame [0-9]+ |seq done|ERROR|FAILED" | awk 'NR%8==1 || /done|ERROR|FAILED/'
  t=$e
done
n=$(ls "$DIR" | wc -l | tr -d ' '); echo "frames on disk: $n  $(date +%H:%M:%S)"
[ -n "$NOENC" ] && exit 0
# the frames are full-range JPEG (BT.601 matrix); the video is standard limited-range BT.709, which every player shows the same way
VF="scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+bicubic,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"
[ -n "$SILENT" ] && AUDIO=/nonexistent || AUDIO=${AUDIO:-out/audio/halden_mix.wav}
if [ -f "$AUDIO" ]; then
  ffmpeg -y -loglevel error -framerate 24 -start_number "$(echo "$FROM * 24 / 1" | bc)" -i "$DIR/f%06d.jpg" -i "$AUDIO" -vf "$VF" -c:v libx264 -crf ${CRF:-15} -preset slow -refs 4 -level ${LEVEL:-4.1} -pix_fmt yuv420p -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a aac -b:a 256k -shortest -movflags +faststart -f mp4 "out/video/$OUT.part" && mv -f "out/video/$OUT.part" "out/video/$OUT"
else
  ffmpeg -y -loglevel error -framerate 24 -start_number "$(echo "$FROM * 24 / 1" | bc)" -i "$DIR/f%06d.jpg" -vf "$VF" -c:v libx264 -crf ${CRF:-15} -preset slow -refs 4 -level ${LEVEL:-4.1} -pix_fmt yuv420p -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart -f mp4 "out/video/$OUT.part" && mv -f "out/video/$OUT.part" "out/video/$OUT"
fi
ls -la "out/video/$OUT"
