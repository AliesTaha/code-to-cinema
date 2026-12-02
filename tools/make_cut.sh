#!/bin/bash
# make_cut.sh <snapshot name> [existing effects mix .wav]: the owner's cut as ONE file. Sound build (unless a mix is given), HD render on the farm,
# two-piece music (Andante, then November with its 6:04 on the white), one 1080p H.264 file and one small 720p HEVC file in out/share/.
# Nothing here is uploaded: the files carry the owner's recordings.
N="$1"; MIX="$2"; cd "$(dirname "$0")/.." || exit 1; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
say() { echo "$(date +%H:%M:%S) $*"; }
tools/rtx/film.sh "$N" "${N}_hd" --hd --keep > "out/logs/rtx_${N}_hd.log" 2>&1 &
R=$!
if [ -z "$MIX" ]; then mkdir -p "out/audio_$N/notes"; HALDEN_NO_SCORE=1 HALDEN_NO_VOICE=1 OUT="out/audio_$N" NOTES="out/audio_$N/notes" tools/sound/build_v11.sh "versions/$N" > "out/logs/sound_$N.log" 2>&1
  find "out/audio_$N" -maxdepth 1 -name 'stem_*.wav' -delete; MIX="out/audio_$N/halden_mix.wav"; fi
[ -f "$MIX" ] || { say "NO MIX"; exit 2; }
W=$($PY tools/v10.py info --root "versions/$N" 2>&1 | grep end_card | awk '{print $1}')
wait $R; grep -q "== film done" "out/logs/rtx_${N}_hd.log" || { say "RENDER FAILED"; exit 2; }
V="out/video/${N}_hd_silent.mp4"
if [ -z "$HALDEN_NO_SPEED" ]; then W=$(tools/speed15.sh "$N" "$V" "$MIX" "out/video/${N}_hd15_silent.mp4" "out/audio_$N/halden_mix15.wav") || { say "SPEED FAILED"; exit 2; }
  V="out/video/${N}_hd15_silent.mp4"; MIX="out/audio_$N/halden_mix15.wav"; say "sped: white now at $W s"; fi
tools/music/two_pieces.sh "$MIX" "$W" "lab/v11/music/out/halden_mix_with_playlist_two_$N.wav" || { say "MUSIC FAILED"; exit 2; }
mkdir -p out/share "out/rtx/${N}_hd/sheets"
for i in 1 2 3 4 5; do $PY lab/v11/fix/fightjoin/sheet.py "out/rtx/${N}_hd/every" $(( (i-1)*2400 )) $(( i*2400-24 )) "out/rtx/${N}_hd/sheets/one_a_second_$i.jpg" 10 192 24 > /dev/null 2>&1; done
A="lab/v11/music/out/halden_mix_with_playlist_two_$N.wav"
ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$A" -map 0:v -map 1:a -vf scale=1280:720 -c:v libx265 -preset medium -b:v 520k -maxrate 900k -bufsize 1800k -tag:v hvc1 -pix_fmt yuv420p -c:a aac -b:a 64k -shortest -movflags +faststart "out/share/halden_playlist_${N}_720p_small.mp4"
say "small file ready"
ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$A" -map 0:v -map 1:a -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart "out/share/halden_playlist_${N}_1080p.mp4"
say "ALL DONE $N (white at $W s)"
