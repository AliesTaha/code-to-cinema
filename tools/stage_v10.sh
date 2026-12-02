#!/bin/bash
# stage_v10.sh: one stage of the full-quality v10 render, made to be started detached (nohup) so that it outlives the app.
#   tools/stage_v10.sh <snapshot> <stage name> <full-sample shots, comma separated, or -> <three-quarter-sample shots, comma separated, - = none, ALL = everything left>
# Renders the words first if out/frames/v10_words is empty or incomplete (cheap, skips nothing: the words tool always renders every stretch),
# then the picture of the named shots into out/frames/v10_plates (frames that exist are skipped).
# Progress: out/logs/full_v10_<stage>.out ; pid: out/logs/full_v10_<stage>.pid ; "== stage <name> done" is the last line.
SNAP=$1; STAGE=$2; FULL=$3; REST=$4
cd "$(dirname "$0")/.." || exit 1
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
R=versions/$SNAP; L=out/logs/full_v10_$STAGE; mkdir -p out/logs
echo $$ > "$L.pid"
[ -d "$R" ] || { echo "no snapshot $R"; exit 1; }
if [ ! -f out/frames/v10_words/.done_$SNAP ]; then
  echo "== words (few captions) $(date +%H:%M:%S)"
  $PY tools/v10.py words --root "$R" --tag v10 > "${L}_words.log" 2>&1 && touch out/frames/v10_words/.done_$SNAP
  echo "== words (no captions) $(date +%H:%M:%S)"
  $PY tools/v10.py words --root "$R" --tag v10 --words-tag v10bare --wq titles=bare > "${L}_words_bare.log" 2>&1
fi
if [ -n "$FULL" ] && [ "$FULL" != "-" ]; then
  echo "== picture at full samples: $FULL  $(date +%H:%M:%S)"
  $PY tools/v10.py plates --root "$R" --tag v10 --only "$FULL" --q "" > "${L}_plates_full.log" 2>&1
fi
if [ "$REST" = "ALL" ]; then
  echo "== picture, everything left  $(date +%H:%M:%S)"
  $PY tools/v10.py plates --root "$R" --tag v10 > "${L}_plates_rest.log" 2>&1
elif [ -n "$REST" ] && [ "$REST" != "-" ]; then
  echo "== picture at three-quarter samples: $REST  $(date +%H:%M:%S)"
  $PY tools/v10.py plates --root "$R" --tag v10 --only "$REST" > "${L}_plates_rest.log" 2>&1
fi
echo "== stage $STAGE done $(date +%H:%M:%S)"
