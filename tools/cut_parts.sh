#!/bin/bash
# cut_parts.sh <silent video.mp4> <sound.wav> <prefix> [seconds a part = 114]: HEVC parts under 30 MiB with sound, for sending to the owner, cut straight
# from the picture file and the mix (no muxed master in between: that would be another 1.6 GB on a disk that has none to spare).
# Two parts are encoded at a time. The same settings as out/preview_v11/send_r2e/cut.sh (HEVC 1650k, AAC 128k).
V=$1; A=$2; P=$3; D=${4:-114}
[ -f "$V" ] && [ -f "$A" ] && [ -n "$P" ] || { echo "usage: tools/cut_parts.sh <silent video> <sound.wav> <prefix> [seconds a part]"; exit 1; }
T=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$V"); N=$(/usr/bin/python3 -c "import math,sys; print(math.ceil(float(sys.argv[1])/float(sys.argv[2])))" "$T" "$D")
mkdir -p "$(dirname "$P")"
for i in $(seq 0 $((N - 1))); do
  ffmpeg -hide_banner -loglevel error -y -ss $((i * D)) -t "$D" -i "$V" -ss $((i * D)) -t "$D" -i "$A" -map 0:v -map 1:a -c:v libx265 -preset medium -b:v 1650k -maxrate 2400k -bufsize 4800k \
    -pix_fmt yuv420p -tag:v hvc1 -c:a aac -b:a 128k -shortest -movflags +faststart "${P}_part$((i + 1))of${N}.mp4" &
  if [ $((i % 2)) -eq 1 ]; then wait; fi
done; wait
/bin/ls -la "${P}"_part*.mp4 | awk '{printf "%s %.1f MiB\n", $9, $5/1048576}'
