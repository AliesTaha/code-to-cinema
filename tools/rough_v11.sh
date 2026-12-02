#!/bin/bash
# rough_v11.sh: a quarter-size rough cut of v11 as the source stands now (no captions: the title and the closing card only), with whatever sound the sound tools give.
#   tools/rough_v11.sh <name> [<plates to start from, a tag>] [<shots to render again, comma separated>] [<audio folder to use instead of building>]
# Makes the snapshot versions/<name> (must not exist), starts from another rough cut's picture when one is named (copy-on-write clones: frames of shots that did
# not change are not rendered again; the named shots are moved aside and rendered), renders words and picture at 960x540, 10 samples, assembles, builds the sound
# (tools/sound/build_v11.sh if it exists, else build_v10.sh) into out/audio_<name> and writes out/preview_v11/<name>_rough.mp4. Logs: out/logs/<name>_*.log.
# Start it detached:  nohup tools/rough_v11.sh v11r1 > out/logs/v11r1_run.log 2>&1 &!     (a restart of the app kills background tasks, not this)
N=$1; FROM=$2; AGAIN=$3; AUDIO=$4
[ -n "$N" ] || { echo "usage: tools/rough_v11.sh <name> [from-tag] [shots] [audio folder]"; exit 1; }
cd "$(dirname "$0")/.." || exit 1
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
mkdir -p out/logs out/preview_v11; echo $$ > "out/logs/${N}_run.pid"
tools/snapshot.sh "$N" > "out/logs/${N}_snapshot.log" 2>&1 || { echo "snapshot failed"; cat "out/logs/${N}_snapshot.log"; exit 1; }
R=versions/$N
if [ -n "$FROM" ] && [ -d "out/frames/${FROM}_plates" ] && [ ! -e "out/frames/${N}_plates" ]; then
  cp -cR "out/frames/${FROM}_plates" "out/frames/${N}_plates" && rm -f "out/frames/${N}_plates/_png_frames.json"
  [ -n "$AGAIN" ] && $PY tools/v10.py aside --root "$R" --tag "$N" --only "$AGAIN" > "out/logs/${N}_aside.log" 2>&1
fi
echo "== words $(date +%H:%M:%S)"
$PY tools/v10.py words --root "$R" --tag "$N" --wq titles=bare --w 960 --h 540 > "out/logs/${N}_words.log" 2>&1
echo "== picture $(date +%H:%M:%S)"
$PY tools/v10.py plates --root "$R" --tag "$N" --w 960 --h 540 --spp 10 --q "" > "out/logs/${N}_plates.log" 2>&1
echo "== assemble $(date +%H:%M:%S)"
$PY tools/v10.py assemble --root "$R" --tag "$N" > "out/logs/${N}_assemble.log" 2>&1; tail -2 "out/logs/${N}_assemble.log"
echo "== sound $(date +%H:%M:%S)"
if [ -z "$AUDIO" ]; then AUDIO="out/audio_$N"; B=tools/sound/build_v10.sh; [ -x tools/sound/build_v11.sh ] && B=tools/sound/build_v11.sh
  OUT="$AUDIO" NOTES="$AUDIO/notes" NOPLOTS=1 $B "$R" > "out/logs/${N}_sound.log" 2>&1; echo "sound exit $?" | tee -a "out/logs/${N}_sound.log"; fi
A=(); [ -f "$AUDIO/halden_mix.wav" ] && A=(-i "$AUDIO/halden_mix.wav" -c:a aac -b:a 192k -shortest)
F="out/frames/final_${N}"; O="out/preview_v11/${N}_rough.mp4"
ffmpeg -y -loglevel error -framerate 24 -i "$F/f%06d.jpg" "${A[@]}" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -movflags +faststart "$O" && echo "wrote $O $(date +%H:%M:%S)"
echo "== done $(date +%H:%M:%S)"
