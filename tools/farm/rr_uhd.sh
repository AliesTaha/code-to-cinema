#!/bin/bash
# rr_uhd.sh: the uhd piece's own way onto a farm node (a copy of the idea of rr.sh, made for many frames at 3840x2160). The full frames STAY ON THE NODE
# (a 4K PNG is 12 to 17 MB); eight browsers render side by side, one per GPU; the looking and the measuring are done there and only crops, sheets and
# tables come back.   Always with the node named:   FARM_NODE=2 tools/farm/rr_uhd.sh <command> ...
#   sync  <source folder holding src/> <name>      its src, the uhd tree's index.html and the live tools/render.mjs -> $FARM_DIR/trees/<name>/
#   start <jobs.json> <run>                        the node tools (lab/v11/fix/uhd/tools/*.py) and the job list -> $FARM_DIR/uhd/; starts
#                                                  node_driver.py detached; returns at once. Log: $FARM_DIR/uhd/runs/<run>/driver.log
#   tail  <run> [lines]                            the last lines of that log
#   isdone <run>                                   exit 0 when the log ends with DONE
#   sh    '<command>'                              a command on the node, in $FARM_DIR/uhd, with the farm's environment (python3 = the node's venv)
#   pull  <folder under $FARM_DIR/uhd> <local folder> [rsync options, e.g. --include='*.jpg' --exclude='*.png']
#   tools                                          only refresh the node tools
# Nothing here launches or releases a node, and nothing secret goes over: the source, the page, the render tool, the job list.
. "$(dirname "$0")/lib.sh"; H=$(farm_host) || exit 90
cd "$FARM_ROOT" || exit 90
U=$FARM_DIR/uhd; C=$1; shift
# (every connection has its certificate signed for ONE host into one shared file, ~/.ssh/baseten/id_ed25519-cert.pub: when two agents connect to two nodes in the
#  same second, one of them is refused, "Permission denied (publickey)". So every call to the node is tried up to six times.)
try() { local i; for i in 1 2 3 4 5 6; do "$@" && return 0; sleep $((i * 2)); done; return 1; }
rsync() { try command rsync "$@"; }
SSH() { try "${FARM_SSH[@]}" "$@"; }
push_tools() { rsync -a -e "${FARM_SSH[*]}" --rsync-path="mkdir -p $U/tools $U/runs && rsync" lab/v11/fix/uhd/tools/ "$H:$U/tools/" || exit 92; }
case "$C" in
  sync) S=${1%/}; N=$2; [ -d "$S/src" ] && [ -n "$N" ] || { echo "usage: rr_uhd.sh sync <folder with src/> <name>"; exit 91; }
    rsync -a --delete -e "${FARM_SSH[*]}" --rsync-path="mkdir -p $FARM_DIR/trees/$N/tools && rsync" "$S/src" "$H:$FARM_DIR/trees/$N/" || exit 92
    rsync -a -e "${FARM_SSH[*]}" lab/v11/fix/uhd/tree/index.html "$H:$FARM_DIR/trees/$N/" || exit 92
    rsync -a -e "${FARM_SSH[*]}" tools/render.mjs "$H:$FARM_DIR/trees/$N/tools/" || exit 92
    echo "synced $S -> node $FARM_NODE trees/$N";;
  tools) push_tools; echo "tools on node $FARM_NODE";;
  start) J=$1; R=$2; [ -f "$J" ] && [ -n "$R" ] || { echo "usage: rr_uhd.sh start <jobs.json> <run>"; exit 91; }
    push_tools; SSH "$H" "mkdir -p $U/runs/$R" || exit 92; rsync -a -e "${FARM_SSH[*]}" "$J" "$H:$U/runs/$R/jobs.json" || exit 92
    SSH "$H" "source $FARM_DIR/env.sh; cd $U && pgrep -f '^python3 tools/node_driver.py runs/$R/' > /dev/null && { echo run $R is already going on node $FARM_NODE; exit 0; }; nohup python3 tools/node_driver.py runs/$R/jobs.json runs/$R/logs ${3:+--gpus $3} > runs/$R/driver.log 2>&1 < /dev/null & echo started run $R on node $FARM_NODE" || exit 93;;
  tail) SSH "$H" "tail -n ${2:-6} $U/runs/$1/driver.log 2>&1";;
  isdone) for i in 1 2 3 4; do r=$("${FARM_SSH[@]}" "$H" "tail -n 1 $U/runs/$1/driver.log 2>/dev/null | grep -c '^DONE'; true") && { [ "$r" = 1 ]; exit $?; }; sleep 3; done; exit 2;;
  sh) for i in 1 2 3 4 5 6; do "${FARM_SSH[@]}" "$H" "source $FARM_DIR/env.sh; mkdir -p $U && cd $U && $*"; rc=$?; [ $rc = 255 ] || exit $rc; sleep $((i * 2)); done; exit 255;;      # 255 = ssh itself was refused: again
  pull) D=$1; L=$2; shift 2; mkdir -p "$L" && rsync -a -e "${FARM_SSH[*]}" "$@" "$H:$U/${D%/}/" "$L/" || exit 94;;
  *) echo "usage: FARM_NODE=<n> tools/farm/rr_uhd.sh sync|start|tail|isdone|sh|pull|tools ..."; exit 91;;
esac
