#!/bin/bash
# up.sh: the farm's node: launch it if there is none, bootstrap it, prove that Chrome draws on its GPUs.   tools/farm/up.sh [--image <image>]
# Idempotent: with a node already up it only repeats the bootstrap (every step of which skips what is there) and the probe. Start it DETACHED, it takes minutes:
#   nohup tools/farm/up.sh > out/logs/farm_up.log 2>&1 &!
# The node is ONE 8-GPU B200 box from the owner's launcher (~/gpu-tooling/scripts/gpu.py box --gpu b200 --gpus 8 --pool shared --cluster vul-atl-prod-1:
# the reserved pool has no B200). Rules it keeps:
#   - it counts what we hold first (gpu.py jobs) and says the total;
#   - never a second farm node: if lab/v11/farm/node.env names a job that is still listed, that node is used;
#   - it never touches a job that is not the farm's (lib.sh FARM_NOT_OURS), and never adopts one: only the job this script itself created;
#   - if the launch does not verify, the launcher stops its own job; this script then says why and STOPS. It never tries again by itself: read
#     lab/v11/farm/work/launch_*.log first;
#   - it never runs gpu.py plan / capacity (a stuck one holds the lock that blocks launches);
#   - no secret goes to the node: the render needs none.
# lab/v11/farm/node.env and STATE.md get the job id the moment the launcher prints it.
. "$(dirname "$0")/lib.sh"; cd "$FARM_ROOT" || exit 1; mkdir -p "$FARM_LAB/work" out/logs
IMAGE=nvidia/opengl:1.2-glvnd-runtime-ubuntu22.04      # NVIDIA's own image with the GL vendor-neutral libraries; any Ubuntu 22.04+ image works, the bootstrap brings the rest
[ "$1" = "--image" ] && [ -n "$2" ] && IMAGE=$2
state() { cat > "$FARM_LAB/STATE.md"; }
listed() { echo "$LIST" | grep -E "^ *[0-9]+ +$1 " | awk '{print $3}'; }      # the API status of a job in the launcher's list, empty if it is not there

echo "== what we hold  $(date +%H:%M:%S)"; LIST=$($FARM_GPU jobs 2>&1) || { echo "$LIST"; echo "gpu.py jobs failed: not launching"; exit 1; }; echo "$LIST"
N=$(echo "$LIST" | grep -c -E "^ *[0-9]+ +[a-z0-9]+ +(RUNNING|DEPLOYING|CREATED|PENDING|QUEUED) "); G=$(echo "$LIST" | grep -E "^ *[0-9]+ +[a-z0-9]+ +(RUNNING|DEPLOYING|CREATED|PENDING|QUEUED) " | awk '{s += $4} END {print s + 0}')
if [ -n "$JOB" ] && [ -n "$(listed "$JOB")" ]; then echo "the farm's node is job $JOB ($(listed "$JOB")): not launching another. We hold $N job(s), $G GPUs in all."
else
  [ -n "$JOB" ] && { echo "the job on record ($JOB) is no longer listed: forgetting it"; mv -f "$FARM_LAB/node.env" "$FARM_LAB/work/node.env.gone_$JOB"; JOB=""; }
  [ -e "$HOME/gpu-tooling/.gpu/transaction.json" ] && { echo "the launcher has an unfinished launch on record (~/gpu-tooling/.gpu/transaction.json): not launching. The owner runs 'make recover' there."; exit 1; }
  echo "we hold $N job(s), $G GPUs. Launching ONE node for the farm (8 B200): the total will be $((N + 1)) job(s), $((G + 8)) GPUs."
  LOG="$FARM_LAB/work/launch_$(date +%m%d_%H%M%S).log"
  ${FARM_FAKE_LAUNCH:+cat "$FARM_FAKE_LAUNCH"} ${FARM_FAKE_LAUNCH:-$FARM_GPU box --gpu b200 --gpus 8 --pool shared --cluster vul-atl-prod-1 --image "$IMAGE" --timeout 1500} 2>&1 | while IFS= read -r line; do
    echo "$line"; echo "$line" >> "$LOG"
    case "$line" in Created\ *)
      j=${line#Created }; j=${j%%;*}
      printf '# written by tools/farm/up.sh: the farm'"'"'s own node. tools/farm/down.sh removes this file when the node is released.\nJOB=%s\nLAUNCHED="%s"\nIMAGE=%s\n' "$j" "$(farm_now)" "$IMAGE" > "$FARM_LAB/node.env"
      state <<EOT
# farm: state of the node

**THE FARM'S NODE: job \`$j\`** (8 B200, pool shared, cluster vul-atl-prod-1). Created $(farm_now); DEPLOYING, not yet verified ready.

- Release it:  \`tools/farm/down.sh\`   which is   \`python3 ~/gpu-tooling/scripts/gpu.py stop --job $j\`   then  \`python3 ~/gpu-tooling/scripts/gpu.py jobs\`
- Image: \`$IMAGE\`. Launch log: \`$LOG\`. If the launch does not verify, the launcher stops this job itself and this file says "no node".
EOT
      ;; esac
  done
  JOB=""; [ -f "$FARM_LAB/node.env" ] && . "$FARM_LAB/node.env"
  if ! grep -q "^VERIFIED:" "$LOG" 2>/dev/null; then
    WHY=$(grep -E "GPU workspace:|Job ended|Startup deadline|No verified|Capacity changed|not verified|Another workstation|Cleanup requires|Recovery" "$LOG" 2>/dev/null | tail -4)
    [ -f "$FARM_LAB/node.env" ] && mv -f "$FARM_LAB/node.env" "$FARM_LAB/work/node.env.failed_${JOB:-none}"
    state <<EOT
# farm: state of the node

**no node.** A launch at $(farm_now) did not verify${JOB:+ (job \`$JOB\`: the launcher stops the job it created; check with \`python3 ~/gpu-tooling/scripts/gpu.py jobs\`)}.
Why, from \`$LOG\`:

\`\`\`
$WHY
\`\`\`

Read that log before trying again. up.sh does not try again by itself.
EOT
    echo "LAUNCH FAILED: $WHY"; echo "read $LOG before trying again"; $FARM_GPU jobs; exit 1
  fi
  echo "launched and verified: job $JOB  $(date +%H:%M:%S)"
fi
H=$(farm_host) || exit 1
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do farm_ssh true 2>/dev/null && break; echo "waiting for ssh ($i)"; sleep 10; done
echo "== bootstrap  $(date +%H:%M:%S)"
farm_ssh 'bash -s' < tools/farm/node/bootstrap.sh 2>&1 | tee out/logs/farm${FARM_SFX}_bootstrap.log | grep -E "^==|^BOOTSTRAP|installing|NOTE|graphics libraries|not mounted|python 3|Chrome for|^v[0-9]"
grep -q "== bootstrap done" out/logs/farm${FARM_SFX}_bootstrap.log || { echo "BOOTSTRAP FAILED: see out/logs/farm${FARM_SFX}_bootstrap.log. The node is still up (job $JOB): fix and run up.sh again, or tools/farm/down.sh"; exit 1; }
echo "== the tools and node_modules, for the probe  $(date +%H:%M:%S)"
farm_ssh "mkdir -p $FARM_PROJ" && rsync -a --exclude .DS_Store --exclude __pycache__ -e "${FARM_SSH[*]}" tools node_modules "$H:$FARM_PROJ/" || { echo "cannot copy the tools to the node"; exit 1; }
echo "== probe: which device draws WebGL  $(date +%H:%M:%S)"
P=$(farm_ssh "bash $FARM_PROJ/tools/farm/node/probe.sh" 2>&1); echo "$P" | tee out/logs/farm${FARM_SFX}_probe.log | grep -E "=====|renderer:|bench_ms|ERROR|pinned"
OK=0; echo "$P" | grep -q "PINNING OK" && echo "$P" | grep "renderer:" | grep -q "NVIDIA" && OK=1
V=$(farm_ssh "nvidia-smi --query-gpu=driver_version --format=csv,noheader | head -1")
state <<EOT
# farm: state of the node

**THE FARM'S NODE IS UP: job \`$JOB\`** (8 B200, pool shared, cluster vul-atl-prod-1)${LAUNCHED:+, launched $LAUNCHED}. Checked $(farm_now):
$([ $OK = 1 ] && echo "bootstrapped, and Chrome draws WebGL on the NVIDIA GPUs, each browser on the GPU it is pinned to." || echo "bootstrapped, BUT THE PROBE DID NOT PROVE GPU DRAWING OR PINNING: see out/logs/farm${FARM_SFX}_probe.log. Do not render until it does.")

- Release it:  \`tools/farm/down.sh\`   which is   \`python3 ~/gpu-tooling/scripts/gpu.py stop --job $JOB\`   then  \`python3 ~/gpu-tooling/scripts/gpu.py jobs\`
- Reach it:  \`tools/farm/ssh.sh\`   which is   \`ssh $H\`   The farm writes only under \`$FARM_DIR/\` (plus system packages inside its own container).
- Use it:  \`tools/farm/push.sh <snapshot>\`,  \`tools/farm/render.sh <snapshot> <tag> ...\`,  \`tools/farm/pull.sh <tag> <snapshot>\`;  or all three at full quality: \`tools/farm/full.sh <snapshot> <tag>\`.
- Image: \`${IMAGE}\`. Driver ${V}. Machine-readable: \`lab/v11/farm/node.env\`.

What the launcher listed when this was written:

\`\`\`
$($FARM_GPU jobs 2>&1)
\`\`\`
EOT
[ $OK = 1 ] && echo "== the farm is up: job $JOB  $(date +%H:%M:%S)" || { echo "== the node is up (job $JOB) but the probe failed: see out/logs/farm${FARM_SFX}_probe.log"; exit 1; }
