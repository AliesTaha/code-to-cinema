#!/bin/bash
# ssh.sh: a shell (or one command, or a script on stdin) on the farm node, with the farm's environment loaded and the project as the working folder.
#   tools/farm/ssh.sh                      an interactive shell
#   tools/farm/ssh.sh 'nvidia-smi'         one command
#   tools/farm/ssh.sh < script.sh          a script
. "$(dirname "$0")/lib.sh"; H=$(farm_host) || exit 1
PRE="source $FARM_DIR/env.sh 2>/dev/null; cd $FARM_PROJ 2>/dev/null || cd $FARM_DIR 2>/dev/null;"
if [ $# -gt 0 ]; then exec "${FARM_SSH[@]}" "$H" "$PRE $*"
elif [ -t 0 ]; then exec "${FARM_SSH[@]}" -t "$H" "$PRE exec bash -l"
else exec "${FARM_SSH[@]}" "$H" "$PRE bash -s"; fi
