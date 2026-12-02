#!/bin/bash
# multi.sh: runs ON the farm node (in /b10/workspace/halden_farm/speed, env_fast.sh sourced). K probe browsers on each of the named GPUs, all rendering the same
# frames at once: what one GPU (or all eight) gives when several browsers share it. For measuring only.
#   tools/multi.sh <K per GPU> <GPUs, e.g. 0 or 0,1,2,3,4,5,6,7> <frames, comma separated> [W H SPP] [label]
K=$1; GPUS=$2; FR=$3; W=${4:-960}; H=${5:-540}; SPP=${6:-10}; LAB=${7:-multi}
D=bench/$LAB; rm -rf "$D"; mkdir -p "$D"; : > "$D/pids"
echo "builder's chrome processes before: $(pgrep -c chrome)"
for g in ${GPUS//,/ }; do for k in $(seq 1 $K); do
  node tools/probe.mjs --root $PROJ/versions/v11r1 --frames "$FR" --mode cur --gpu $g --w $W --h $H --spp $SPP --out "$D/frames" --label "g${g}_$k" --q 'k=%7B%22noTitles%22%3A1%7D' > "$D/g${g}_$k.json" 2> "$D/g${g}_$k.err" &
  echo $! >> "$D/pids"
done; done
N=$(wc -l < "$D/pids"); nf=$(echo "$FR" | tr ',' '\n' | wc -l)
# watch the hardware while every browser is rendering: after the builds (which take longer when many start at once), for a third of the expected run
( while [ "$(find $D/frames -name 'f*.jpg' 2>/dev/null | sed 's|/f[0-9]*.jpg$||' | sort | uniq -c | awk '$1 >= 3' | wc -l)" -lt "$N" ]; do sleep 1; [ -e "$D/done" ] && exit; done
  nvidia-smi pmon -c 1 -s um 2>/dev/null | grep -v '^#' | awk '{print $1, $3, $4, $5, $6}' | tr '\n' ';' > "$D/pmon.txt"
  python tools/watch.py --secs ${WATCH:-10} --label "$LAB" --tree @"$D/pids" > "$D/watch.json" 2>/dev/null ) &
WP=$!
for p in $(cat "$D/pids"); do wait $p; done; touch "$D/done"; wait $WP
wait
python - "$D" "$N" "$nf" <<'PY'
import json, sys, glob, os
D, N, nf = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); rows = []
for f in sorted(glob.glob(D + '/g*.json')):
    try: rows.append(json.loads(open(f).read().strip().splitlines()[-1]))
    except Exception as e: print('  no result from', os.path.basename(f), open(f.replace('.json', '.err')).read()[-300:])
ok = [r for r in rows if 'median_wall_ms' in r and r['median_wall_ms']]
fps = sum(1000 / r['median_wall_ms'] for r in ok); b = sorted(r['build_ms'] for r in ok)
out = {'label': os.path.basename(D), 'browsers': N, 'ok': len(ok), 'frames_each': nf, 'median_s_per_frame': round(sum(r['median_wall_ms'] for r in ok) / max(1, len(ok)) / 1000, 3), 'frames_per_min_steady': round(fps * 60),
       'build_s_median': round(b[len(b) // 2] / 1000, 1) if b else None, 'build_s_max': round(b[-1] / 1000, 1) if b else None,
       'mean_ms': {k: round(sum(r['mean_ms'].get(k, 0) for r in ok) / max(1, len(ok)), 1) for k in ('render', 'toDataURL', 'wall')}, 'per_frame': ok[0].get('per_frame') if ok else None}
try: w = json.load(open(D + '/watch.json')); out['watch'] = {k: w[k] for k in ('cpus_busy_sum', 'cpus_over_50', 'cores_by_kind', 'threads_cores', 'gpu_util', 'gpu_mem_mb', 'gpu_w', 'rss_gb')}; out['pmon_gpu_type_sm_mem_fb'] = open(D + '/pmon.txt').read()[:600]
except Exception as e: out['watch'] = 'none: ' + repr(e)
print(json.dumps(out))
PY
echo "builder's chrome processes after: $(pgrep -c chrome)"
