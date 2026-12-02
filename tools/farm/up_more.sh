#!/bin/bash
# up_more.sh: bring up further nodes of the farm (the director, 29 Nov: the owner said to take two or three nodes). One LAUNCH at a time (the launcher keeps one
# unfinished launch on record), the bootstraps side by side.   nohup tools/farm/up_more.sh 2 3 > out/logs/farm_up_more.log 2>&1 &!
# Each node is tools/farm/up.sh with FARM_NODE=<n> (its record: lab/v11/farm/node<n>/). A node that is already up is only bootstrapped and probed again.
# If a launch fails, the next one is NOT tried (read lab/v11/farm/node<n>/work/launch_*.log first). Release: FARM_NODE=<n> tools/farm/down.sh
cd "$(dirname "$0")/../.." || exit 1; mkdir -p out/logs
for n in "$@"; do
  case "$n" in 1|*[!0-9]*) echo "node numbers from 2 up"; exit 1;; esac
  echo "== node $n: tools/farm/up.sh  $(date +%H:%M:%S)"
  FARM_NODE=$n nohup bash tools/farm/up.sh > out/logs/farm_up_n$n.log 2>&1 &
  for i in $(seq 1 240); do
    grep -q -E "launched and verified|LAUNCH FAILED|not launching|gpu.py jobs failed|Permission denied|No such file" out/logs/farm_up_n$n.log 2>/dev/null && break; /bin/sleep 10; done
  grep -E "we hold|launched and verified|LAUNCH FAILED|not launching|gpu.py jobs failed" out/logs/farm_up_n$n.log
  grep -q -E "LAUNCH FAILED|gpu.py jobs failed|unfinished launch" out/logs/farm_up_n$n.log && { echo "node $n did not launch: the next one is not tried"; break; }
done
wait
for n in "$@"; do echo "== node $n: $(tail -1 out/logs/farm_up_n$n.log 2>/dev/null)"; done
echo "== what we hold  $(date +%H:%M:%S)"; python3 "$HOME/gpu-tooling/scripts/gpu.py" jobs
