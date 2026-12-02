#!/bin/bash
# down.sh: release the farm's node, and confirm.   tools/farm/down.sh
# Stops ONLY the job named in lab/v11/farm/node.env (the one up.sh launched), with the launcher (gpu.py stop), then lists what we still hold (gpu.py jobs):
# the farm's job must be gone and nothing else touched. Everything on the node is lost with it: pull first (tools/farm/pull.sh <tag>).
. "$(dirname "$0")/lib.sh"; cd "$FARM_ROOT" || exit 1
[ -n "$JOB" ] || { echo "no farm node on record (lab/v11/farm/node.env): nothing to release"; $FARM_GPU jobs; exit 0; }
for x in $FARM_NOT_OURS; do [ "$JOB" = "$x" ] && { echo "refusing: $JOB is not the farm's job"; exit 1; }; done
echo "releasing the farm's node, job $JOB  $(date +%H:%M:%S)"
$FARM_GPU stop --job "$JOB" 2>&1 | tee "$FARM_LAB/work/stop_$JOB.log"
sleep 5; LIST=$($FARM_GPU jobs 2>&1); echo "$LIST"
if echo "$LIST" | grep -q -E "^ *[0-9]+ +$JOB "; then
  echo "NOT CONFIRMED: $JOB is still listed. Run:  $FARM_GPU stop --job $JOB   and then   $FARM_GPU jobs"; exit 1; fi
mv -f "$FARM_LAB/node.env" "$FARM_LAB/work/node.env.released_$JOB" 2>/dev/null
cat > "$FARM_LAB/STATE.md" <<EOT
# farm: state of the node

**no node.** The farm's job \`$JOB\` was released $(farm_now) with \`gpu.py stop --job $JOB\`, and \`gpu.py jobs\` no longer lists it.
What we still hold, as listed then:

\`\`\`
$LIST
\`\`\`

A new node: \`tools/farm/up.sh\` (about 10 minutes: launch, bootstrap, probe), then \`tools/farm/push.sh <snapshot>\`.
EOT
echo "released and confirmed: $JOB is gone  $(date +%H:%M:%S)"
