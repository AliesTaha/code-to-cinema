#!/bin/bash
# render.sh: the FAST render of one snapshot on the farm node. One command; run it from the project root on the Mac.
#   tools/farm/fast/render.sh <snapshot> <tag> --rough [--pull film]            a rough cut (960x540, 10 samples, the title and the closing card), encoded on the node
#   tools/farm/fast/render.sh <snapshot> <tag> [--w --h --spp --q --wq --only --seg --gpus --what plates,assemble --encode rough|none ...] [--push] [--pull film|frames|none] [--into <dir>]
# How it differs from tools/farm/render.sh (the builder's): the same pages, the same frames (byte for byte: lab/v11/farm/speed/README.md), but ONE page build per
# browser instead of one per 240 frames, the words made in the picture's own pages instead of in a pass of their own, the frames dealt while the run goes so that
# no GPU waits at the end, and (--encode rough) the film encoded on the node so that one file comes back instead of thousands. It writes on the node under
# /b10/workspace/halden_farm/speed/view/out/ (NOT in the builder's proj/out) and needs the snapshot pushed (tools/farm/push.sh <snapshot>, or --push here).
#   --pull film     brings back <tag>_rough_silent.mp4 (the picture; the sound is made on the Mac)        --pull frames   brings back <tag>_plates, <tag>_words and final_<tag>
#   --into <dir>    where on the Mac (default: out/preview_v11 for the film, out/frames for the frames, the folders the local pipeline uses)
# The work runs DETACHED on the node; this script starts it and follows its log, so it can be interrupted and started again (it then follows the run that is going;
# frames on disk are never rendered twice). The node's log and summary come back as out/logs/<tag>_fast.log and out/logs/<tag>_fast_summary.json.
S=$1; TAG=$2; [ -n "$S" ] && [ -n "$TAG" ] || { echo "usage: tools/farm/fast/render.sh <snapshot> <tag> [--rough] [options] [--push] [--pull film|frames|none] [--into dir]"; exit 1; }; shift 2
. "$(dirname "$0")/../lib.sh"; cd "$FARM_ROOT" || exit 1; H=$(farm_host) || exit 1; mkdir -p out/logs
case "$TAG" in *[!A-Za-z0-9_]*) echo "the tag may hold letters, digits and _ only"; exit 1;; esac
PULL=none; INTO=""; PUSH=0; A=()
while [ $# -gt 0 ]; do case "$1" in
  --rough) A+=(--w 960 --h 540 --spp 10 --q "" --wq titles=bare --encode rough); shift;;
  --pull) PULL=$2; shift 2;; --into) INTO=$2; shift 2;; --push) PUSH=1; shift;;
  *) A+=("$1" "$2"); shift 2;; esac; done
T0=$(date +%s); el() { echo "$(( $(date +%s) - T0 )) s"; }
tools/farm/fast/sync.sh > /dev/null || { echo "cannot reach the node"; exit 1; }
[ $PUSH = 1 ] && { tools/farm/push.sh "$S" || exit 1; echo "== pushed ($(el))"; }
ARGS=$(printf '%q ' "${A[@]}"); SP=$FARM_DIR/speed; LG=$SP/view/out/logs/fast_$TAG.log
farm_ssh "mkdir -p $SP/view/out/logs && cd $SP || exit 1
  if [ -f $LG.pid ] && kill -0 \$(cat $LG.pid) 2>/dev/null; then echo 'a fast render of this tag is already running on the node: following it'
  else echo \"==== tools/farm/fast/render.sh $S $TAG $ARGS  \$(date -u +%FT%TZ)\" >> $LG; nohup setsid bash tools/node_run.sh $S $TAG $ARGS >> $LG 2>&1 < /dev/null & echo \$! > $LG.pid; fi" || { echo "cannot start the render on the node"; exit 1; }
seen=$(farm_ssh "grep -n '^==== tools/farm/fast/render.sh' $LG | tail -1 | cut -d: -f1"); seen=$(( ${seen:-1} - 1 )); run=1
while [ $run = 1 ]; do
  sleep 5
  out=$(farm_ssh "tail -n +$((seen + 1)) $LG; kill -0 \$(cat $LG.pid) 2>/dev/null && echo __RUNNING__ || echo __ENDED__") || { echo "(the node did not answer; trying again)"; continue; }
  body=$(printf '%s\n' "$out" | sed '$d'); if [ -n "$body" ]; then printf '%s\n' "$body" | cut -c1-240; seen=$((seen + $(printf '%s\n' "$body" | wc -l))); fi
  [ "$(printf '%s\n' "$out" | tail -1)" = "__ENDED__" ] && run=0
done
echo "== the node has finished ($(el) on this side)"
rsync -a -e "${FARM_SSH[*]}" "$H:$LG" "out/logs/${TAG}_fast.log" 2>/dev/null; rsync -a -e "${FARM_SSH[*]}" "$H:$SP/view/out/logs/fast_${TAG}_summary.json" "out/logs/${TAG}_fast_summary.json" 2>/dev/null
tail -1 "out/logs/${TAG}_fast.log" | grep -q "== fast done: OK" || { echo "THE RENDER DID NOT FINISH CLEAN: out/logs/${TAG}_fast.log"; exit 1; }
[ "$PULL" = none ] || tools/farm/fast/pull.sh "$TAG" "$PULL" ${INTO:+--into "$INTO"} || exit 1
echo "== done: $(el) from the command to the result on the Mac"
