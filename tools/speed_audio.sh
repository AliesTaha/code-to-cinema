#!/bin/bash
# speed_audio.sh <sped snapshot> <effects mix .wav of the snapshot it was made from, 1x> <out mix .wav>: the SOUND half of tools/speed15.sh (1 Dec, lab/v11/fix/speed).
# The picture of a sped snapshot (tools/speed_native.py) is rendered at its speed; the sound is still built at 1x and sped here over the same film seconds
# (A..B of versions/<sped>/speed.json, atempo, pitch kept), so that picture and sound are cut from the same numbers. Prints the new white second.
NX="$1"; M="$2"; OM="$3"; cd "$(dirname "$0")/.." || exit 1; J="versions/$NX/speed.json"; [ -f "$J" ] && [ -f "$M" ] || { echo "speed_audio: no $J or no mix" >&2; exit 2; }
read -r A B K W <<< "$(/usr/bin/python3 -c "import json; s=json.load(open('$J')); print(s['A'], s['B'], s['rate'], round(s['white'], 3))")"
ffmpeg -hide_banner -loglevel error -y -i "$M" -filter_complex \
 "[0:a]atrim=0:$A,asetpts=PTS-STARTPTS[a0];[0:a]atrim=$A:$B,asetpts=PTS-STARTPTS,atempo=$K[a1];[0:a]atrim=start=$B,asetpts=PTS-STARTPTS[a2];[a0][a1][a2]concat=n=3:v=0:a=1[a]" \
 -map "[a]" -c:a pcm_s24le "$OM" || exit 2
echo "$W"
