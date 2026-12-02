#!/bin/bash
# watchdog.sh: keeps the RTX farm alive while lab/v11/rtx/HOLD exists. The owner, 30 Nov 2026: "remember to monitor the health of the RTXs because they're so
# pivotal to us. If the RTXs go down, you try to fix the problem yourself."
#   every 4 minutes: tools/rtx/health.py (reads only). Every half hour, and whenever tools/render.mjs has logged 3 or more failed hand-offs to the farm in the
#   last 10 minutes (lab/v11/rtx/route_fail.log): the same with --selftest (a browser on every card draws a frame).
#   unhealthy twice running, a minute apart: tools/rtx/up.sh 8 (it deploys or scales as needed and waits until every card has drawn a frame), then checks again.
#   still unhealthy after that: lab/v11/rtx/ALERT is written (the director's sessions watch for it) and the repair is tried again every 10 minutes.
#   healthy again: ALERT is moved to ALERT.resolved.
# One line a check in lab/v11/rtx/HEALTH.log. One watchdog at a time (lab/v11/rtx/farm/watchdog.pid). Stop it: kill "$(cat lab/v11/rtx/farm/watchdog.pid)".
cd "$(dirname "$0")/../.." || exit 1
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
PIDF=lab/v11/rtx/farm/watchdog.pid; LOG=lab/v11/rtx/HEALTH.log
if [ -f "$PIDF" ] && kill -0 "$(cat "$PIDF")" 2>/dev/null; then echo "a watchdog is running already (pid $(cat "$PIDF"))"; exit 0; fi
echo $$ > "$PIDF"
say() { echo "$(date +'%d %b %H:%M:%S') $*" >> "$LOG"; }
say "watchdog started (pid $$)"
n=0; lastfix=0
while [ -f lab/v11/rtx/HOLD ]; do
  n=$((n + 1)); extra=""
  recent=0
  if [ -f lab/v11/rtx/route_fail.log ]; then
    cut10=$(date -u -v-10M +%Y-%m-%dT%H:%M:%S); recent=$(awk -v c="$cut10" '$1 >= c' lab/v11/rtx/route_fail.log | wc -l | tr -d ' ')
  fi
  if [ $((n % 8)) -eq 1 ] || [ "$recent" -ge 3 ]; then extra="--selftest"; fi
  out=$($PY tools/rtx/health.py $extra 2>&1 | tail -1); rc=$?
  case "$out" in OK*) rc=0;; *) rc=1;; esac
  if [ $rc -eq 0 ]; then
    say "$out${extra:+ [selftest]}${recent:+ route_fails_10min=$recent}"
    if [ -f lab/v11/rtx/ALERT ]; then mv lab/v11/rtx/ALERT lab/v11/rtx/ALERT.resolved; say "RECOVERED: the alert is resolved"; fi
  else
    say "FIRST BAD CHECK: $out"
    /bin/sleep 60
    out2=$($PY tools/rtx/health.py 2>&1 | tail -1)
    case "$out2" in
      OK*) say "ok again after a minute: $out2";;
      *)
        now=$(date +%s)
        if [ $((now - lastfix)) -ge 600 ]; then
          lastfix=$now; say "SECOND BAD CHECK: $out2 -> REPAIR: tools/rtx/up.sh 8 (log lab/v11/rtx/farm/logs/watchdog_up.log)"
          tools/rtx/up.sh "$(cat lab/v11/rtx/CARDS 2>/dev/null || echo 8)" > lab/v11/rtx/farm/logs/watchdog_up.log 2>&1; urc=$?
          out3=$($PY tools/rtx/health.py 2>&1 | tail -1)
          case "$out3" in
            OK*) say "REPAIRED (up.sh exit $urc): $out3"; [ -f lab/v11/rtx/ALERT ] && mv lab/v11/rtx/ALERT lab/v11/rtx/ALERT.resolved;;
            *) say "REPAIR FAILED (up.sh exit $urc): $out3"; { echo "$(date +'%d %b %H:%M:%S') THE RTX FARM IS DOWN AND tools/rtx/up.sh DID NOT BRING IT BACK (exit $urc)"; echo "$out3"; echo "--- last lines of lab/v11/rtx/farm/logs/watchdog_up.log"; tail -15 lab/v11/rtx/farm/logs/watchdog_up.log; } > lab/v11/rtx/ALERT;;
          esac
        else say "still bad, the last repair was $(( (now - lastfix) / 60 )) min ago: $out2"; fi;;
    esac
  fi
  /bin/sleep 240
done
say "watchdog stopped: lab/v11/rtx/HOLD is gone"; rm -f "$PIDF"
