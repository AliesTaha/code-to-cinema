#!/bin/bash
# render.sh: render one snapshot on the farm node.   tools/farm/render.sh <snapshot> <tag> [options]
#   options are those of tools/v10.py plates and words (--w --h --spp --q --only --seg --wq --words-tag) plus the farm's own
#   (--what words,plates,assemble  --gpus 0,1,..  --per-gpu N  --session N  --sample N): see tools/farm/node/farm_render.py.
#   A rough cut as tools/rough_v11.sh makes it:   tools/farm/render.sh v11r1 farm1 --w 960 --h 540 --spp 10 --q "" --wq titles=bare
# The snapshot must have been pushed (tools/farm/push.sh). The work runs DETACHED on the node: this script only starts it and follows its log, so it can be
# interrupted and started again (it then follows the run that is going; frames on disk are never rendered twice). Words, picture split over the eight GPUs,
# then the film's frames (out/frames/<tag>_words, <tag>_plates, final_<tag> on the node: fetch them with tools/farm/pull.sh <tag>).
# Prints frames per minute; exit status 0 only if every frame is there. The node's log and summary come back as out/logs/farm_<tag>.log and farm_<tag>_summary.json.
S=$1; TAG=$2; [ -n "$S" ] && [ -n "$TAG" ] || { echo "usage: tools/farm/render.sh <snapshot> <tag> [options]"; exit 1; }; shift 2
. "$(dirname "$0")/lib.sh"; cd "$FARM_ROOT" || exit 1; H=$(farm_host) || exit 1; mkdir -p out/logs
case "$TAG" in *[!A-Za-z0-9_]*) echo "the tag may hold letters, digits and _ only"; exit 1;; esac
ARGS=$(printf '%q ' "$@"); t0=$(date +%s)
farm_ssh "source $FARM_DIR/env.sh && cd $FARM_PROJ && mkdir -p out/logs || exit 1
  if [ -f out/logs/farm_$TAG.pid ] && kill -0 \$(cat out/logs/farm_$TAG.pid) 2>/dev/null; then echo 'a render of this tag is already running on the node: following it'
  else echo \"==== tools/farm/render.sh $S $TAG $ARGS  \$(date -u +%FT%TZ)\" >> out/logs/farm_$TAG.log; nohup setsid python tools/farm/node/farm_render.py $S $TAG $ARGS >> out/logs/farm_$TAG.log 2>&1 < /dev/null & echo \$! > out/logs/farm_$TAG.pid; fi" || { echo "cannot start the render on the node"; exit 1; }
seen=$(farm_ssh "grep -n '^==== tools/farm/render.sh' $FARM_PROJ/out/logs/farm_$TAG.log | tail -1 | cut -d: -f1"); seen=$(( ${seen:-1} - 1 )); run=1      # the log keeps earlier runs of this tag: show this one
while [ $run = 1 ]; do
  sleep 10
  out=$(farm_ssh "cd $FARM_PROJ && tail -n +$((seen + 1)) out/logs/farm_$TAG.log; kill -0 \$(cat out/logs/farm_$TAG.pid) 2>/dev/null && echo __RUNNING__ || echo __ENDED__") || { echo "(the node did not answer; trying again)"; continue; }
  body=$(printf '%s\n' "$out" | sed '$d'); [ -n "$body" ] && { printf '%s\n' "$body"; seen=$((seen + $(printf '%s\n' "$body" | wc -l))); }
  [ "$(printf '%s\n' "$out" | tail -1)" = "__ENDED__" ] && run=0
done
rsync -a -e "${FARM_SSH[*]}" "$H:$FARM_PROJ/out/logs/farm_$TAG.log" "$H:$FARM_PROJ/out/logs/farm_${TAG}_summary.json" out/logs/ 2>/dev/null
echo "render.sh: $(( $(date +%s) - t0 )) s on this side  $(date +%H:%M:%S)"
tail -1 "out/logs/farm_$TAG.log" | grep -q "== farm done: OK"
