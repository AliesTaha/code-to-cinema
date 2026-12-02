#!/bin/bash
# wait_handbacks.sh: waits until a builder hands back (a README.md / CHECK.md / COMPARE.md that is new or changed since it was last reported), prints which, exits.
#   tools/wait_handbacks.sh [max minutes, default 25]      The list of what has been reported lives in out/logs/handbacks_seen.txt (path, mtime).
cd "$(dirname "$0")/.." || exit 1; MAX=${1:-25}; SEEN=out/logs/handbacks_seen.txt; touch $SEEN; t0=$(date +%s)
FILES="lab/v11/farm/README.md lab/v11/farm/COMPARE.md lab/v11/farm/check/CHECK.md lab/v11/farm/speed/README.md lab/v11/fix/perf/check/CHECK.md lab/v11/farm/multi/README.md lab/v11/farm/multi/check/CHECK.md lab/v11/fix/uhd/README.md lab/v11/fix/uhd/check/CHECK.md lab/v11/rtx/BENCH.md  lab/v11/rtx/check/CHECK.md lab/v11/sound2/README.md lab/v11/sound2/check/CHECK.md lab/v11/fix/march/README.md lab/v11/fix/corridorfix/README.md lab/v11/fix/rulefix/README.md lab/v11/fix/endingfix/README.md lab/v11/watch/corridor/WATCH_1.md lab/v11/watch/rule/WATCH_1.md lab/v11/watch/ending/WATCH_1.md"
for p in oner tags hall easy coming rule files2 choice end2 perf march corridorfix rulefix endingfix openingfix filesfix choicefix hallfix easyfix end3 files3 open2 hug fight walk2 reach cutnow jawhall jawpair jawhands jawcrowd jawlife jawshell jawcell jawlens jawverdict jawwell jawtouch jawdoor filefix; do FILES="$FILES lab/v11/fix/$p/README.md"; done
FILES="$FILES lab/v11/rtx/ALERT out/logs/PULSE_ALERT lab/v11/score/README.md lab/v11/music/README.md lab/v11/fix/walk2/README.md lab/v11/jaw/PLAN.md lab/v11/fix/reach/README.md lab/v11/fix/fight/README.md"
while :; do new=""
  for f in $FILES; do [ -f "$f" ] || continue; m=$(stat -f %m "$f"); [ "$m" -gt 1796001600 ] || continue   # after 29 Nov 2026 20:20 EST
    [ $(( $(date +%s) - m )) -ge 60 ] || continue   # still being written: wait until it has been quiet for a minute
    grep -q "^$f $m\$" $SEEN || { new="$new $f"; echo "$f $m" >> $SEEN; }; done
  [ -n "$new" ] && { echo "$(date +%H:%M:%S) handed back:$new"; exit 0; }
  [ $(( $(date +%s) - t0 )) -ge $((MAX * 60)) ] && { echo "$(date +%H:%M:%S) nothing new in $MAX min"; exit 0; }
  /bin/sleep 20; done
