#!/bin/bash
# rough_v10.sh: a quarter-size rough cut of the film as the source stands now, with sound, in two variants (few captions / none).
#   tools/rough_v10.sh <name> [<plates to start from, a tag>] [<shots to render again, comma separated>]
# Makes the snapshot versions/<name> (must not exist), starts from another rough cut's picture when one is named (copy-on-write clones: frames of shots
# that did not change are not rendered again; the named shots are moved aside and rendered), renders words and picture at 960x540, assembles both variants,
# builds the sound for this cut list (tools/sound/build_v10.sh into out/audio_<name>) and writes
#   out/preview_v10/<name>_rough_few_captions.mp4   and   out/preview_v10/<name>_rough_no_captions.mp4
# Logs: out/logs/<name>_*.log
N=$1; FROM=$2; AGAIN=$3
[ -n "$N" ] || { echo "usage: tools/rough_v10.sh <name> [from-tag] [shots]"; exit 1; }
cd "$(dirname "$0")/.." || exit 1
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
mkdir -p out/logs out/preview_v10
tools/snapshot.sh "$N" > "out/logs/${N}_snapshot.log" 2>&1 || { echo "snapshot failed"; cat "out/logs/${N}_snapshot.log"; exit 1; }
R=versions/$N
if [ -n "$FROM" ] && [ -d "out/frames/${FROM}_plates" ] && [ ! -e "out/frames/${N}_plates" ]; then
  cp -cR "out/frames/${FROM}_plates" "out/frames/${N}_plates" && rm -f "out/frames/${N}_plates/_png_frames.json"
  [ -n "$AGAIN" ] && $PY tools/v10.py aside --root "$R" --tag "$N" --only "$AGAIN" > "out/logs/${N}_aside.log" 2>&1
fi
$PY tools/v10.py words --root "$R" --tag "$N" --w 960 --h 540 > "out/logs/${N}_words.log" 2>&1
$PY tools/v10.py words --root "$R" --tag "$N" --words-tag "${N}bare" --wq titles=bare --w 960 --h 540 > "out/logs/${N}_words_bare.log" 2>&1
$PY tools/v10.py plates --root "$R" --tag "$N" --w 960 --h 540 --spp 10 --q "" > "out/logs/${N}_plates.log" 2>&1
$PY tools/v10.py assemble --root "$R" --tag "$N" > "out/logs/${N}_assemble.log" 2>&1
$PY tools/v10.py assemble --root "$R" --tag "$N" --words-tag "${N}bare" > "out/logs/${N}_assemble_bare.log" 2>&1
OUT="out/audio_$N" NOTES="out/audio_$N/notes" NOPLOTS=1 tools/sound/build_v10.sh "$R" > "out/logs/${N}_sound.log" 2>&1; echo "sound exit $?" >> "out/logs/${N}_sound.log"
A=(); [ -f "out/audio_$N/halden_mix.wav" ] && A=(-i "out/audio_$N/halden_mix.wav" -c:a aac -b:a 192k -shortest)
for v in "" bare; do
  F="out/frames/final_${N}${v}"; [ -d "$F" ] || continue
  O="out/preview_v10/${N}_rough_$([ -z "$v" ] && echo few_captions || echo no_captions).mp4"
  ffmpeg -y -loglevel error -framerate 24 -i "$F/f%06d.jpg" "${A[@]}" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -movflags +faststart "$O" && echo "wrote $O $(date +%H:%M:%S)"
done
