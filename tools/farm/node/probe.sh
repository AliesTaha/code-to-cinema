#!/bin/bash
# probe.sh: runs ON the farm node (tools/farm/status.sh --probe pipes it over ssh). Asks Chrome which device it draws WebGL on, under the given flag sets.
#   probe.sh                     the farm's flags (tools/farm/node/flags.json), once without pinning and once pinned to each GPU
#   probe.sh '<JSON flags>' ...  those flag sets, unpinned
source /b10/workspace/halden_farm/env.sh; cd $HALDEN_FARM/proj || exit 1; export HALDEN_CHROME=$FARM_CHROME
show() { python3 -c '
import json,sys
l=sys.stdin.read().strip().splitlines(); l=l[-1] if l else ""
try: d=json.loads(l)
except Exception: print("RAW", l[:700]); sys.exit()
print("=====", d.get("label"), "|", d.get("flags"))
if "error" in d: print("  ERROR", d["error"])
w=d.get("webgl") or {}; print("  renderer:", w.get("renderer")); print("  bench_ms:", w.get("bench_ms"), " maxTex", w.get("maxTex"), "aniso", w.get("maxAniso"), "floatRT", w.get("floatRT"), "floatBlend", w.get("floatBlend"), "floatLinear", w.get("floatLinear"), "samples", w.get("maxSamples"), "precision", w.get("precision"))
g=d.get("gpu") or {}
for k in ("features","renderer"):
    for s in g.get(k,[]): print("   ", s)
'; }
run() { timeout 150 node tools/farm/node/gpuprobe.mjs "$1" --label "$2" --bench 2>&1 | show; }
if [ $# -gt 0 ]; then i=0; for f in "$@"; do i=$((i+1)); run "$f" "set$i"; done; exit 0; fi
FL=$(cat tools/farm/node/flags.json)
run "$FL" "farm flags, not pinned"
# pinning: one browser per GPU, each held busy for 12 s through Mesa's device-select layer; nvidia-smi must then show every GPU busy
if pgrep -f "render.mjs (seq|words)" > /dev/null; then echo "(a render is running: the pinning test is skipped, it would only measure the render)"; exit 0; fi
mapfile -t BUS < <(nvidia-smi --query-gpu=pci.bus_id --format=csv,noheader)
n=${#BUS[@]}; i=0
for b in "${BUS[@]}"; do tag=$(echo "$b" | tr 'A-Z' 'a-z' | awk -F'[:.]' '{printf "pci-%s_%s_%s_%s", substr($1, length($1) - 3), $2, $3, $4}')
  ( DRI_PRIME=$tag MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE=1 timeout 60 node tools/farm/node/gpuprobe.mjs "$FL" --hold 12 > $HALDEN_FARM/tmp/pin_$i.json 2>&1 & ); i=$((i + 1)); done
sleep 9; U=$(nvidia-smi --query-gpu=utilization.gpu --format=csv,noheader,nounits | tr '\n' ' '); sleep 7
busy=0; for u in $U; do [ "$u" -ge 50 ] && busy=$((busy + 1)); done
names=$(cat $HALDEN_FARM/tmp/pin_*.json 2>/dev/null | grep -o '"renderer":"[^"]*"' | sort | uniq -c | tr '\n' ' '); rm -f $HALDEN_FARM/tmp/pin_*.json
echo "===== pinned: $n browsers, one per GPU; load per GPU while they drew: $U"
echo "  renderer: $names"
[ "$busy" = "$n" ] && echo "  PINNING OK: all $n GPUs busy at once, one browser each" || echo "  PINNING FAILED: only $busy of $n GPUs were busy"
