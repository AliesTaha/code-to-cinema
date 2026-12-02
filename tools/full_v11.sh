#!/bin/bash
# full_v11.sh: the full-quality render of v11 (no captions: the title and the closing card only), made the v10 way (picture and words apart, a cut list).
#   tools/full_v11.sh <snapshot name> [<tag, default = the name>] [<audio folder to use instead of building the sound>]
# Makes the snapshot versions/<name> if it is not there, then for --tag <tag>:
#   words (titles=bare); picture: the set pieces at each shot's full sample count (the opening as far as the walk's last shot, as v09's first 24 s were; THE COMING; the
#   fall and the door to daylight), everything else at three-quarter samples (measured in v09 to look the same); the film's frames in out/frames/final_<tag>;
#   the sound for this cut list into out/audio_<tag> (tools/sound/build_v11.sh if it exists, else build_v10.sh), unless an audio folder is named.
# Frames that exist are kept: run it again after `tools/v10.py aside --only <shots>` to render shots again from another snapshot, or after a crash to go on.
# Nothing is encoded here: look at the frames first (tools/qc.py, tools/film_contact.py), then encode with tools/encode_v11.sh.
# Start it DETACHED (a restart of the app kills background tasks, not this):
#   nohup tools/full_v11.sh v11 > out/logs/full_v11_run.log 2>&1 &!
# Logs: out/logs/full_<tag>_*.log; the last line of out/logs/full_<tag>_run.log is "== done HH:MM:SS" when it has finished.
N=$1; TAG=${2:-$1}; AUDIO=$3
[ -n "$N" ] || { echo "usage: tools/full_v11.sh <snapshot> [tag] [audio folder]"; exit 1; }
cd "$(dirname "$0")/.." || exit 1
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
L=out/logs/full_${TAG}; mkdir -p out/logs; echo $$ > "${L}_run.pid"
R=versions/$N
[ -d "$R" ] || tools/snapshot.sh "$N" > "${L}_snapshot.log" 2>&1 || { echo "snapshot failed"; cat "${L}_snapshot.log"; exit 1; }
FULL=ext_tower,blk_est,cell_wide,cell_face,cell_insert,cell_rise,blk_wide,blk_punch,blk_arm,blk_line,hall_wide,hall_rows,door,walk_low,walk_face,x_come1,x_comeF,x_come2,x_come3,x_comeR,x_come4,end_wide,end_down,end_face,end_tip,end_pov,end_above,out_door,out_back
echo "== words $(date +%H:%M:%S)"
$PY tools/v10.py words --root "$R" --tag "$TAG" --wq titles=bare > "${L}_words.log" 2>&1
echo "== picture, the set pieces at full samples $(date +%H:%M:%S)"
$PY tools/v10.py plates --root "$R" --tag "$TAG" --only "$FULL" --q "" > "${L}_plates_full.log" 2>&1
echo "== picture, the rest $(date +%H:%M:%S)"
$PY tools/v10.py plates --root "$R" --tag "$TAG" > "${L}_plates.log" 2>&1
echo "== assemble $(date +%H:%M:%S)"
$PY tools/v10.py assemble --root "$R" --tag "$TAG" > "${L}_assemble.log" 2>&1; tail -3 "${L}_assemble.log"
echo "== sound $(date +%H:%M:%S)"
if [ -z "$AUDIO" ]; then AUDIO="out/audio_$TAG"; B=tools/sound/build_v10.sh; [ -x tools/sound/build_v11.sh ] && B=tools/sound/build_v11.sh
  OUT="$AUDIO" NOTES="$AUDIO/notes" $B "$R" > "${L}_sound.log" 2>&1; echo "sound exit $?" | tee -a "${L}_sound.log"; fi
echo "== done $(date +%H:%M:%S)"
