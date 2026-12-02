#!/bin/bash
# pulse.sh: is every agent WORKING? The owner, 30 Nov 2026 02:55: "Ensure that these agents are actually getting whipped, and monitor them continuously to
# ensure that they're working and actually creating and rendering and doing all the stuff they're supposed to do."
# Every 5 minutes, for every piece listed in out/logs/pulse_pieces.txt (one a line: <label> <folder> [<folder> ...]; a line that begins with # is skipped):
#   files written in its folders in the last 5 and the last 15 minutes, the age of its newest file, farm jobs for its trees in the last 15 minutes
#   (out/logs/route_jobs.log, written by tools/render.mjs for every job it sends to the farm), and whether it has handed over (README.md).
# And for every workflow run: the age of the newest line any of its agents wrote to its transcript (an agent that thinks or calls a tool writes there).
# A piece with NO file written and NO farm job for 20 minutes that has not handed over is STALLED: it is written to out/logs/PULSE_ALERT (the director's
# waiter wakes on that file). The table of the moment is out/logs/PULSE.md; one line a pass in out/logs/pulse.log. One pulse at a time (out/logs/pulse.pid).
cd "$(dirname "$0")/.." || exit 1
PIDF=out/logs/pulse.pid; if [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; then echo "a pulse is running already (pid $(cat "$PIDF"))"; exit 0; fi
echo $$ > "$PIDF"; TR="/Users/ataha/.claude/projects/-Users-ataha-Desktop/586d3fad-2396-4a6d-bd11-3117795ad086/subagents/workflows"
while :; do
  now=$(date +%s); out=out/logs/PULSE.md.tmp; stalled=""
  { echo "# Pulse, $(date +'%d %b %H:%M:%S') (every 5 minutes; tools/pulse.sh)"; echo
    echo "| piece | files 5 min | files 15 min | newest file | farm jobs 15 min (frames) | handed over |"; echo "|---|---:|---:|---|---|---|"; } > $out
  cut15=$(date -u -v-15M +%Y-%m-%dT%H:%M:%S)
  while read -r label dirs; do
    case "$label" in ''|\#*) continue;; esac
    f5=0; f15=0; newest=0; hand="no"; jobs=0; frames=0
    for d in $dirs; do
      [ -e "$d" ] || continue
      a=$(find "$d" -type f -mmin -5 -not -path "*/node_modules/*" 2>/dev/null | wc -l | tr -d ' '); f5=$((f5 + a))
      b=$(find "$d" -type f -mmin -15 -not -path "*/node_modules/*" 2>/dev/null | wc -l | tr -d ' '); f15=$((f15 + b))
      m=$(find "$d" -type f -mmin -240 -not -path "*/node_modules/*" -exec stat -f %m {} \; 2>/dev/null | sort -n | tail -1); [ -n "$m" ] && [ "$m" -gt "$newest" ] && newest=$m
      [ -f "$d/README.md" ] && hand="$(stat -f %Sm -t %H:%M "$d/README.md")"
      if [ -f out/logs/route_jobs.log ]; then
        j=$(awk -v c="$cut15" -v d="$d" '$1 >= c && index($NF, d) == 1 {n++; f += $4} END {printf "%d %d", n, f}' out/logs/route_jobs.log); jobs=$((jobs + ${j% *})); frames=$((frames + ${j#* }))
      fi
    done
    age=$([ "$newest" -gt 0 ] && echo "$(( (now - newest) / 60 )) min ago" || echo "over 4 h ago")
    echo "| $label | $f5 | $f15 | $age | $jobs ($frames) | $hand |" >> $out
    if [ "$hand" = "no" ] && [ "$newest" -gt 0 ] && [ $(( (now - newest) / 60 )) -ge 20 ] && [ "$jobs" -eq 0 ]; then stalled="$stalled $label"; fi
    if [ "$hand" = "no" ] && [ "$newest" -eq 0 ]; then stalled="$stalled $label"; fi
  done < out/logs/pulse_pieces.txt
  { echo; echo "## Agents by workflow run (newest transcript line)"; echo; echo "| run | agents | wrote in last 10 min | newest |"; echo "|---|---:|---:|---|"
    for d in "$TR"/*/; do n=$(find "$d" -maxdepth 1 -name "agent-*.jsonl" | wc -l | tr -d ' '); [ "$n" -gt 0 ] || continue
      m=$(find "$d" -maxdepth 1 -name "agent-*.jsonl" -exec stat -f %m {} \; | sort -n | tail -1); a=$(( (now - m) / 60 )); [ $a -lt 120 ] || continue
      l=$(find "$d" -maxdepth 1 -name "agent-*.jsonl" -mmin -10 | wc -l | tr -d ' '); name=$(grep -m1 "^$(basename "$d") " out/logs/pulse_runs.txt 2>/dev/null | cut -d' ' -f2-)
      echo "| ${name:-$(basename "$d")} | $n | $l | $a min ago |"; done
    echo; echo "Farm: $(tail -1 lab/v11/rtx/HEALTH.log | cut -c1-150)"; echo "Mac: load $(sysctl -n vm.loadavg | tr -d '{}'), $(df -g / | tail -1 | awk '{print $4}') GiB free"; } >> $out
  mv $out out/logs/PULSE.md
  echo "$(date +'%d %b %H:%M:%S') stalled:${stalled:- none}" >> out/logs/pulse.log
  if [ -n "$stalled" ]; then echo "$(date +'%d %b %H:%M:%S') STALLED (no file and no farm job for 20 minutes, not handed over):$stalled" > out/logs/PULSE_ALERT; else rm -f out/logs/PULSE_ALERT; fi
  /bin/sleep 300
done
