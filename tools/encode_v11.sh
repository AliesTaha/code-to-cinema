#!/bin/bash
# encode_v11.sh: the film's files from its frames and its mix, as v07 to v09 were delivered.
#   tools/encode_v11.sh <tag> [<audio folder, default out/audio_<tag>>] [<name, default halden_final_<tag>>]
# From out/frames/final_<tag>/f%06d.jpg (film frames, numbered from 0) and <audio>/halden_mix.wav it writes into out/video/:
#   <name>.mp4         H.264 High, CRF 15, level 4.1, BT.709 limited range, AAC 256k
#   <name>_web.mp4     the same picture at CRF 21, level 4.0
#   <name>_silent.mp4  the main picture without sound
#   <name>_phone.mp4   1280x720, two passes, sized to stay under 30 MiB (a file over 30 MiB is not delivered to the owner's phone)
# Each file is written as .part and renamed when ffmpeg has finished without an error. Nothing that exists under another name is touched.
TAG=$1; AUD=${2:-out/audio_$1}; NAME=${3:-halden_final_$1}
[ -n "$TAG" ] || { echo "usage: tools/encode_v11.sh <tag> [audio folder] [name]"; exit 1; }
cd "$(dirname "$0")/.." || exit 1
DIR=out/frames/final_$TAG; A="$AUD/halden_mix.wav"; mkdir -p out/video out/logs
n=$(find "$DIR" -name 'f*.jpg' | wc -l | tr -d ' '); [ "$n" -gt 0 ] || { echo "no frames in $DIR"; exit 1; }
[ -f "$A" ] || { echo "no mix at $A"; exit 1; }
DUR=$(echo "scale=4; $n / 24" | bc); echo "frames: $n ($DUR s)  mix: $A  $(date +%H:%M:%S)"
# the frames are full-range JPEG (BT.601 matrix); the video is standard limited-range BT.709, which every player shows the same way
VF="scale=in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+bicubic,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"
COL="-pix_fmt yuv420p -color_range tv -color_primaries bt709 -color_trc bt709 -colorspace bt709"
enc() { local out=$1; shift; ffmpeg -y -loglevel error -framerate 24 -i "$DIR/f%06d.jpg" "$@" -movflags +faststart -f mp4 "out/video/$out.part" && mv -f "out/video/$out.part" "out/video/$out" && /bin/ls -la "out/video/$out" | awk '{print $5, $9}'; }
enc "$NAME.mp4" -i "$A" -vf "$VF" -c:v libx264 -crf 15 -preset slow -refs 4 -level 4.1 $COL -c:a aac -b:a 256k -shortest
enc "${NAME}_web.mp4" -i "$A" -vf "$VF" -c:v libx264 -crf 21 -preset slow -refs 4 -level 4.0 $COL -c:a aac -b:a 192k -shortest
enc "${NAME}_silent.mp4" -vf "$VF" -c:v libx264 -crf 15 -preset slow -refs 4 -level 4.1 $COL
# the phone copy: 29 MiB in all, 96k of it sound
VB=$(echo "(29 * 8 * 1024 * 1024 / $DUR - 96000) / 1000" | bc); PVF="scale=1280:720:in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+lanczos,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv"
ffmpeg -y -loglevel error -framerate 24 -i "$DIR/f%06d.jpg" -vf "$PVF" -c:v libx264 -b:v ${VB}k -preset slow -pass 1 -passlogfile "out/logs/enc_${TAG}_phone" $COL -an -f mp4 /dev/null && \
enc "${NAME}_phone.mp4" -i "$A" -vf "$PVF" -c:v libx264 -b:v ${VB}k -preset slow -pass 2 -passlogfile "out/logs/enc_${TAG}_phone" -level 4.0 $COL -c:a aac -b:a 96k -shortest
echo "== encoded $(date +%H:%M:%S)"
