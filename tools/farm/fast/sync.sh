#!/bin/bash
# sync.sh: put the fast tools on the farm node (tools/farm/fast/ -> /b10/workspace/halden_farm/speed/tools/). A second of rsync; run it after editing them.
. "$(dirname "$0")/../lib.sh"; cd "$FARM_ROOT" || exit 1; H=$(farm_host) || exit 1
farm_ssh "mkdir -p $FARM_DIR/speed/tools" && rsync -a --delete --exclude .DS_Store -e "${FARM_SSH[*]}" tools/farm/fast/ "$H:$FARM_DIR/speed/tools/" && echo "fast tools synced $(date +%H:%M:%S)"
