#!/bin/bash
# push.sh: put what a render of one snapshot needs on the farm node.   tools/farm/push.sh <snapshot, e.g. v11r1>
# Sends versions/<snapshot> (its source, its page, its cut list; the three links it holds, assets / data / node_modules, stay links and are sent as the
# real folders beside it), assets, data, node_modules and tools, into /b10/workspace/halden_farm/proj laid out exactly as here. Only what changed travels
# (rsync), so a second push of a new snapshot is a few seconds. Nothing is deleted on the node except files that no longer exist in those folders here.
S=$1; [ -n "$S" ] || { echo "usage: tools/farm/push.sh <snapshot>"; exit 1; }
. "$(dirname "$0")/lib.sh"; cd "$FARM_ROOT" || exit 1
[ -d "versions/$S/src" ] || { echo "versions/$S is not a snapshot (tools/snapshot.sh $S makes one)"; exit 1; }
H=$(farm_host) || exit 1; t0=$(date +%s)
farm_ssh "mkdir -p $FARM_PROJ/versions $FARM_PROJ/out/frames $FARM_PROJ/out/logs $FARM_DIR/fonts" || { echo "cannot reach the node"; exit 1; }
# the big folders: one rsync each, side by side (the link is fast; the files are many and small)
pids=()
for d in assets node_modules; do rsync -a --delete --exclude .DS_Store -e "${FARM_SSH[*]}" "$d/" "$H:$FARM_PROJ/$d/" & pids+=($!); done
rsync -a --delete --exclude .DS_Store --exclude __pycache__ -e "${FARM_SSH[*]}" data tools "$H:$FARM_PROJ/" & pids+=($!)
rsync -a --delete --exclude .DS_Store -e "${FARM_SSH[*]}" "versions/$S" "$H:$FARM_PROJ/versions/" & pids+=($!)
bad=0; for p in "${pids[@]}"; do wait "$p" || bad=1; done
[ $bad = 0 ] || { echo "PUSH FAILED (an rsync did not finish): run it again, it goes on where it stopped"; exit 1; }
# the one face the node's own font configuration offers (see tools/farm/node/bootstrap.sh): the film's Barlow Condensed Bold, standing in for macOS's DIN Condensed
farm_ssh "cp -f $FARM_PROJ/assets/fonts/BarlowCondensed-Bold.ttf $FARM_DIR/fonts/ && cd $FARM_PROJ && du -sh assets node_modules tools versions/$S | tr '\n' ' '" || exit 1
echo; echo "pushed $S in $(( $(date +%s) - t0 )) s  $(date +%H:%M:%S)"
