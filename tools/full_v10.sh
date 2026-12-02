#!/bin/bash
# full_v10.sh: the full-quality render of a cut made the v10 way (picture and words apart, a cut list).
#   tools/full_v10.sh <snapshot name> [<tag, default = the name>]
# Makes the snapshot versions/<name> if it is not there, then for --tag <tag>:
#   words (the cut with few captions) and words again with none (titles=bare, tag <tag>bare);
#   picture: the opening (outside, the cell, the hall up to the walk's last shot) at each shot's full sample count, as v09's first 24 s were;
#            everything else at three-quarter samples (measured in v09 to look the same);
#   the film's frames twice: out/frames/final_<tag> (few captions) and out/frames/final_<tag>bare (none);
#   the sound for this cut list into out/audio_<tag> (tools/sound/build_v10.sh).
# Frames that exist are kept (run it again after `tools/v10.py aside --only <shots>` to render shots again from another snapshot).
# Logs: out/logs/full_<tag>_*.log. Nothing is encoded here: look at the frames first (tools/qc.py, tools/film_contact.py), then tools/final.sh ENCODE_ONLY=1.
N=$1; TAG=${2:-$1}
[ -n "$N" ] || { echo "usage: tools/full_v10.sh <snapshot> [tag]"; exit 1; }
cd "$(dirname "$0")/.." || exit 1
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
L=out/logs/full_${TAG}; mkdir -p out/logs
R=versions/$N
[ -d "$R" ] || tools/snapshot.sh "$N" > "${L}_snapshot.log" 2>&1 || { echo "snapshot failed"; cat "${L}_snapshot.log"; exit 1; }
echo "== words $(date +%H:%M:%S)"
$PY tools/v10.py words --root "$R" --tag "$TAG" > "${L}_words.log" 2>&1
$PY tools/v10.py words --root "$R" --tag "$TAG" --words-tag "${TAG}bare" --wq titles=bare > "${L}_words_bare.log" 2>&1
echo "== picture, opening at full samples $(date +%H:%M:%S)"
$PY tools/v10.py plates --root "$R" --tag "$TAG" --only ext_tower,cell_wide,cell_face,cell_insert,cell_rise,hall_wide,hall_rows,door,walk_low,walk_face --q "" > "${L}_plates_opening.log" 2>&1
echo "== picture, the rest $(date +%H:%M:%S)"
$PY tools/v10.py plates --root "$R" --tag "$TAG" > "${L}_plates.log" 2>&1
echo "== assemble $(date +%H:%M:%S)"
$PY tools/v10.py assemble --root "$R" --tag "$TAG" > "${L}_assemble.log" 2>&1; tail -3 "${L}_assemble.log"
$PY tools/v10.py assemble --root "$R" --tag "$TAG" --words-tag "${TAG}bare" > "${L}_assemble_bare.log" 2>&1; tail -3 "${L}_assemble_bare.log"
echo "== sound $(date +%H:%M:%S)"
OUT="out/audio_$TAG" NOTES="out/audio_$TAG/notes" tools/sound/build_v10.sh "$R" > "${L}_sound.log" 2>&1; echo "sound exit $?" | tee -a "${L}_sound.log"
echo "== done $(date +%H:%M:%S)"
