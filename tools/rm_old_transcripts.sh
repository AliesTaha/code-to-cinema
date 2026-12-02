#!/bin/bash
# rm_old_transcripts.sh: deletes the transcripts of this session's FINISHED agents to give the laptop's disk back its room.
# The owner, 30 Nov 2026, 11:07, asked whether finished agents' transcripts may be deleted: "yes you may delete agents' transcripts".
# What it touches: ONLY agent-*.jsonl and agent-*.jsonl.gz under this session's subagents folder that nothing has written to for 45 minutes
# (a live agent writes at every tool call, and no tool call may last longer than ten minutes: an agent silent for 45 is finished or was cut off).
# What it never touches: journal.jsonl (a workflow's results and its resume cache: every restart depends on them), the small .json beside each
# transcript, the session's own record, any other session's files. A list of what went is written to out/logs/transcripts_deleted_<time>.txt.
S=/Users/ataha/.claude/projects/-Users-ataha-Desktop/586d3fad-2396-4a6d-bd11-3117795ad086/subagents/workflows
cd "$(dirname "$0")/.." || exit 1
[ -d "$S" ] || { echo "no such folder: $S"; exit 1; }
L=out/logs/transcripts_deleted_$(date +%H%M).txt
find "$S" -type f \( -name 'agent-*.jsonl' -o -name 'agent-*.jsonl.gz' \) -mmin +45 -exec stat -f '%z %Sm %N' -t '%d %H:%M' {} + 2>/dev/null | sed "s|$S/||" > "$L"
n=$(wc -l < "$L" | tr -d ' '); mb=$(awk '{s+=$1} END{printf "%.0f", s/1048576}' "$L")
find "$S" -type f \( -name 'agent-*.jsonl' -o -name 'agent-*.jsonl.gz' \) -mmin +45 -delete
[ "$n" = "0" ] && rm -f "$L"
echo "$(date +%H:%M:%S) transcripts of finished agents deleted: $n files, $mb MB; journals kept: $(find "$S" -type f -name 'journal.jsonl' | wc -l | tr -d ' '); free $(df -g / | tail -1 | awk '{print $4}') GiB"
