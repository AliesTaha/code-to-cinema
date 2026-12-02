#!/bin/bash
# sh.sh: one command (or a script on stdin) on the farm node with the fast tools' environment loaded, in /b10/workspace/halden_farm/speed.
#   tools/farm/fast/sh.sh 'node tools/probe.mjs ...'
. "$(dirname "$0")/../lib.sh"; H=$(farm_host) || exit 1
PRE="source $FARM_DIR/speed/tools/env_fast.sh; cd $FARM_DIR/speed || exit 1;"
if [ $# -gt 0 ]; then exec "${FARM_SSH[@]}" "$H" "$PRE $*"; else exec "${FARM_SSH[@]}" "$H" "$PRE bash -s"; fi
