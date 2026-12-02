#!/bin/bash
# speed15.sh <snapshot> <silent video> <effects mix .wav> <out video> <out mix .wav>: the owner, 30 Nov 15:5x (18th block): most of the film plays at
# 1.5x; the intro (everything before the cell) and the master scene of his fall (from the shot HALDEN_SLOW_FROM, default out_back, to the end) keep
# their speed. Effects are sped with the picture (atempo, pitch kept); the music is laid afterwards on the new timing. Prints the new white second.
N="$1"; V="$2"; M="$3"; OV="$4"; OM="$5"; cd "$(dirname "$0")/.." || exit 1; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
I=$($PY tools/v10.py info --root "versions/$N" 2>&1)
A=$(echo "$I" | awk '$4 !~ /^o2_/ && $4 ~ /^[a-z]/ && $1+0 > 0 {print $1; exit}')
B=$(echo "$I" | awk -v s="${HALDEN_SLOW_FROM:-out_back}" '$4 == s {print $1; exit}')
AI=$(echo "$I" | awk '$4 == "cell_intro" {print $2; exit}'); [ -n "$AI" ] && A="$AI"   # the owner's spoken introduction on the cell's screen (HALDEN_INTRO_CLIP in the environment): normal speed up to its end
W=$(echo "$I" | grep end_card | awk '{print $1}')
[ -n "$A" ] && [ -n "$B" ] && [ -n "$W" ] || { echo "speed15: could not find the segments (A=$A B=$B W=$W)" >&2; exit 2; }
K=${HALDEN_SPEED:-1.25}   # the owner, 30 Nov 21:10: "1.5x seems a bit fast ... find that middle spot": 1.25
ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$M" -filter_complex \
 "[0:v]trim=0:$A,setpts=PTS-STARTPTS[v0];[0:v]trim=$A:$B,setpts=(PTS-STARTPTS)/$K,fps=24[v1];[0:v]trim=start=$B,setpts=PTS-STARTPTS[v2];[v0][v1][v2]concat=n=3:v=1:a=0[v];
  [1:a]atrim=0:$A,asetpts=PTS-STARTPTS[a0];[1:a]atrim=$A:$B,asetpts=PTS-STARTPTS,atempo=$K[a1];[1:a]atrim=start=$B,asetpts=PTS-STARTPTS[a2];[a0][a1][a2]concat=n=3:v=0:a=1[a]" \
 -map "[v]" -c:v libx264 -preset fast -crf 14 -pix_fmt yuv420p "$OV" -map "[a]" -c:a pcm_s24le "$OM" || exit 2
/usr/bin/python3 -c "print(round($A + ($B - $A) / $K + ($W - $B), 3))"
