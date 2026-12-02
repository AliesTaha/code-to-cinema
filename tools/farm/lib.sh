# lib.sh: shared by the farm scripts (source it). The farm is ONE 8-GPU B200 node of our own, launched with ~/gpu-tooling/scripts/gpu.py.
# Its job id lives in lab/v11/farm/node.env (written by up.sh, removed by down.sh); lab/v11/farm/STATE.md says the same thing in words.
FARM_ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
FARM_LAB=$FARM_ROOT/lab/v11/farm
# (the director, 29 Nov 21:58: the owner said to take two or three nodes.) MORE THAN ONE NODE: FARM_NODE=2 (3, ..) in the environment selects a further node of
# the farm's own, with its own record in lab/v11/farm/node<N>/ (node.env, STATE.md, work/). Unset or 1 = the first node, exactly as before. Every script here
# works on the one node FARM_NODE names:   FARM_NODE=2 tools/farm/up.sh   FARM_NODE=2 tools/farm/push.sh v11   FARM_NODE=2 tools/farm/down.sh
FARM_NODE=${FARM_NODE:-1}; FARM_SFX=""; [ "$FARM_NODE" != 1 ] && { FARM_LAB=$FARM_LAB/node$FARM_NODE; FARM_SFX=_n$FARM_NODE; }      # FARM_SFX: for the names of this side's logs
FARM_GPU="python3 $HOME/gpu-tooling/scripts/gpu.py"
FARM_DIR=/b10/workspace/halden_farm            # the only folder the farm writes on the node
FARM_PROJ=$FARM_DIR/proj                       # the project there, laid out as on the Mac
FARM_NOT_OURS="wlo1r2w wo9mkzw w6r7m5w"                        # jobs that are never the farm's (the owner's own box): no script here stops or uses them
JOB=""; [ -f "$FARM_LAB/node.env" ] && . "$FARM_LAB/node.env"
FARM_SSH=(ssh -o BatchMode=yes -o ConnectTimeout=40 -o ServerAliveInterval=30 -o ServerAliveCountMax=6 -o StrictHostKeyChecking=accept-new -o LogLevel=ERROR)
farm_host() { [ -n "$JOB" ] || { echo "no farm node $FARM_NODE: $FARM_LAB/node.env has no JOB (run tools/farm/up.sh)" >&2; return 1; }
  for x in $FARM_NOT_OURS; do [ "$JOB" = "$x" ] && { echo "refusing: $JOB is not the farm's job" >&2; return 1; }; done
  echo "training-job-$JOB-0.parsed.ssh.baseten.co"; }
farm_ssh() { local h; h=$(farm_host) || return 1; "${FARM_SSH[@]}" "$h" "$@"; }
farm_now() { date '+%d %b %Y %H:%M:%S %Z'; }
