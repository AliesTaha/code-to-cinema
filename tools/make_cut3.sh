#!/bin/bash
# make_cut3.sh <snapshot WITH the introduction on>: the owner's cut as one file: HD render on the farm, the three bands laid in, the effects mix + the owner's voice
# (clip second 0 at the instant he taps the screen on: cell_intro's start + HALDEN_INTRO_TAP, 1.417 s), 1.5x from the end of the introduction to the step back,
# Andante then November's tail (drawn down under the voice), the owner's captions, one 720p and one 1080p file in out/share. Nothing is uploaded.
N="$1"; cd "$(dirname "$0")/.." || exit 1; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python; say() { echo "$(date +%H:%M:%S) $*"; }
tools/rtx/film.sh "$N" "${N}_hd" --hd --keep > "out/logs/rtx_${N}_hd.log" 2>&1 &
R=$!
mkdir -p "out/audio_$N/notes"; HALDEN_NO_SCORE=1 HALDEN_NO_VOICE=1 OUT="out/audio_$N" NOTES="out/audio_$N/notes" tools/sound/build_v11.sh "versions/$N" > "out/logs/sound_$N.log" 2>&1
find "out/audio_$N" -maxdepth 1 -name 'stem_*.wav' -delete; MIX="out/audio_$N/halden_mix.wav"; [ -f "$MIX" ] || { say "NO MIX"; exit 2; }
wait $R; grep -q "== film done" "out/logs/rtx_${N}_hd.log" || { say "RENDER FAILED: $(tail -1 out/logs/rtx_${N}_hd.log | cut -c1-200)"; exit 2; }
V="out/video/${N}_hd_silent.mp4"; say "picture ready"
tools/par_bands.sh "$N" "$V" || { say "BANDS FAILED"; exit 2; }
I=$($PY tools/v10.py info --root "versions/$N" 2>&1); T0=$(echo "$I" | awk '$4 == "cell_intro" {print $1; exit}'); T1=$(echo "$I" | awk '$4 == "cell_intro" {print $2; exit}')
if [ -n "$T0" ]; then TV=$(/usr/bin/python3 -c "print($T0 + ${HALDEN_INTRO_TAP:-1.417})"); MS=$(/usr/bin/python3 -c "print(int($TV*1000))")
  ffmpeg -hide_banner -loglevel error -y -i "$MIX" -i assets/intro/clip_voice.wav -filter_complex "[0:a]aresample=48000[fx];[1:a]aresample=48000,adelay=$MS|$MS[vo];[fx][vo]amix=inputs=2:duration=first:normalize=0[o]" -map "[o]" -c:a pcm_s24le "out/audio_$N/halden_mix_voice.wav" || { say "VOICE FAILED"; exit 2; }
  MIX="out/audio_$N/halden_mix_voice.wav"; export HALDEN_DUCK="$(/usr/bin/python3 -c "print($TV+1.0)"):$(/usr/bin/python3 -c "print($TV+32.6)")"; say "voice laid from $TV s"; fi
W=$(tools/speed15.sh "$N" "$V" "$MIX" "out/video/${N}_hd15_silent.mp4" "out/audio_$N/halden_mix15.wav") || { say "SPEED FAILED"; exit 2; }
say "sped: white at $W s"; V="out/video/${N}_hd15_silent.mp4"
tools/music/two_pieces.sh "out/audio_$N/halden_mix15.wav" "$W" "lab/v11/music/out/halden_mix_with_playlist_two_$N.wav" || { say "MUSIC FAILED"; exit 2; }
A="lab/v11/music/out/halden_mix_with_playlist_two_$N.wav"
if [ -n "$T0" ] && [ -f lab/v11/intro/captions.json ]; then CD="out/rtx/${N}_caps"; $PY tools/captions.py lab/v11/intro/captions.json "$TV" "$CD" > /dev/null || { say "CAPTIONS FAILED"; exit 2; }
  IN=""; for f in $(/bin/ls "$CD"/c*.png | sort); do IN="$IN -i $f"; done
  ffmpeg -hide_banner -loglevel error -y -i "$V" $IN -filter_complex "$(/bin/cat "$CD/filter.txt")" -map "$(/bin/cat "$CD/last.txt")" -c:v libx264 -preset fast -crf 14 -pix_fmt yuv420p "out/video/${N}_hd15c_silent.mp4" || { say "CAPTION BURN FAILED"; exit 2; }
  V="out/video/${N}_hd15c_silent.mp4"; say "captions burned"; fi
mkdir -p out/share "out/rtx/${N}_hd/sheets"
for i in 1 2 3 4 5; do $PY lab/v11/fix/fightjoin/sheet.py "out/rtx/${N}_hd/every" $(( (i-1)*2400 )) $(( i*2400-24 )) "out/rtx/${N}_hd/sheets/one_a_second_$i.jpg" 10 192 24 > /dev/null 2>&1; done
ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$A" -map 0:v -map 1:a -vf scale=1280:720 -c:v libx265 -preset medium -b:v 520k -maxrate 900k -bufsize 1800k -tag:v hvc1 -pix_fmt yuv420p -c:a aac -b:a 64k -shortest -movflags +faststart "out/share/halden_playlist_${N}_720p_small.mp4" 2>/dev/null
say "small file ready"
ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$A" -map 0:v -map 1:a -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart "out/share/halden_playlist_${N}_1080p.mp4"
say "ALL DONE $N (white at $W s)"
