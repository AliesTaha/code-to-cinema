#!/bin/bash
# status.sh: what the farm is doing.   tools/farm/status.sh [--probe]
# The job on record, what the launcher lists (gpu.py jobs), and from the node: the GPUs, the renders running, the last lines of the newest render log, the
# frames on disk per tag, the space used. --probe also asks Chrome on the node which device it draws WebGL on (tools/farm/node/probe.sh).
. "$(dirname "$0")/lib.sh"; cd "$FARM_ROOT" || exit 1
echo "== on record: ${JOB:-no farm node}  ${LAUNCHED:+(launched $LAUNCHED)}"
echo "== what we hold (gpu.py jobs):"; $FARM_GPU jobs 2>&1 | sed 's/^/   /'
[ -n "$JOB" ] || exit 0
farm_ssh "source $FARM_DIR/env.sh 2>/dev/null; cd $FARM_PROJ 2>/dev/null || { echo '== the node answers, but it has not been bootstrapped / pushed to'; exit 0; }
  echo '== GPUs (index, load, memory used):'; nvidia-smi --query-gpu=index,utilization.gpu,memory.used --format=csv,noheader | tr '\n' ';'; echo
  echo \"== running on the node: \$(pgrep -c -f '[f]arm_render.py') whole-render driver(s) of tools/farm/render.sh, \$(pgrep -c -f '[t]ools/render.mjs (seq|words|still|stills|eval)') session(s) of tools/render.mjs in all (whoever started them: this cannot tell the farm's from another agent's)\"
  l=\$(ls -t out/logs/farm_*.log 2>/dev/null | grep -v _g | head -1); [ -n \"\$l\" ] && { echo \"== \$l:\"; tail -4 \"\$l\" | cut -c1-260 | sed 's/^/   /'; }
  echo '== frames on the node:'; for d in out/frames/*/; do [ -d \"\$d\" ] && printf '   %-28s %6s files\n' \"\$(basename \$d)\" \"\$(ls \$d | wc -l)\"; done
  echo \"== space: \$(du -sh $FARM_DIR 2>/dev/null | cut -f1) in $FARM_DIR, \$(df -h /b10/workspace | tail -1 | awk '{print \$4}') free\"" || { echo "== the node does not answer (ssh)"; exit 1; }
[ "$1" = "--probe" ] && farm_ssh "bash $FARM_PROJ/tools/farm/node/probe.sh"
exit 0
