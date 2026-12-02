#!/bin/bash
# msh.sh: one command (or a script on stdin) on a farm node with the multi-node film tools' environment loaded (node/menv.sh), after putting this work's node
# tools there (tools/farm/multi/node/ -> /b10/workspace/halden_farm/multi/tools/).   tools/farm/multi/msh.sh <node number> ['command']
N=$1; shift; export FARM_NODE=$N; . "$(dirname "$0")/../lib.sh"; cd "$FARM_ROOT" || exit 1; H=$(farm_host) || exit 1; MT=$FARM_DIR/multi
for i in 1 2 3 4; do "${FARM_SSH[@]}" "$H" "mkdir -p $MT/tools" < /dev/null && rsync -a --delete --exclude .DS_Store --exclude __pycache__ -e "${FARM_SSH[*]}" tools/farm/multi/node/ "$H:$MT/tools/" < /dev/null && break; sleep 3; done
PRE="source $MT/tools/menv.sh; cd $MT || exit 1;"
for i in 1 2 3 4; do
  if [ $# -gt 0 ]; then "${FARM_SSH[@]}" "$H" "$PRE $*"; else "${FARM_SSH[@]}" "$H" "$PRE bash -s"; fi; rc=$?
  [ $rc -ne 255 ] && exit $rc; [ $# -gt 0 ] || exit $rc; sleep 4      # 255: the ssh proxy refused the connection (it does now and then): once more
done; exit 255
