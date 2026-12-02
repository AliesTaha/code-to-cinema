#!/bin/bash
# gz_old_transcripts.sh: gzip (lossless, in place: gunzip gives the file back) the agent transcripts of this session's FINISHED workflows, to give the laptop's
# disk back some room (30 Nov 08:20: 4 GiB free; 7.9 GB of transcripts in 39 workflow folders nobody had written to for two hours). A folder is touched only if
# NOTHING in it was written in the last 120 minutes; only agent-*.jsonl are compressed; journal.jsonl (what a workflow's results are recovered from) is left alone.
W=/Users/ataha/.claude/projects/-Users-ataha-Desktop/586d3fad-2396-4a6d-bd11-3117795ad086/subagents/workflows
cd "$W" || exit 1; n=0; before=0; after=0
for d in wf_*; do
  [ -d "$d" ] || continue
  [ -n "$(find "$d" -type f -mmin -120 -print -quit)" ] && continue
  for f in "$d"/agent-*.jsonl; do
    [ -f "$f" ] || continue
    [ "$(df -g / | tail -1 | awk '{print $4}')" -lt 2 ] && { echo "$(date +%H:%M:%S) stopped: under 2 GiB free"; exit 2; }
    a=$(stat -f %z "$f"); nice -n 19 gzip -1 "$f" || { echo "gzip failed on $f"; continue; }; b=$(stat -f %z "$f.gz"); n=$((n+1)); before=$((before+a)); after=$((after+b))
  done
done
echo "$(date +%H:%M:%S) done: $n transcripts, $((before/1048576)) MiB -> $((after/1048576)) MiB; free $(df -g / | tail -1 | awk '{print $4}') GiB"
