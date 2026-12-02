#!/bin/bash
# kscale.sh: runs ON the farm node. The fast driver with 1, 2, 4 ... browsers on ONE GPU each, the same frames, at the same time on different GPUs: frames a
# minute against browsers per GPU, with what the GPU and the cores were doing. For measuring only.
#   tools/kscale.sh <snapshot> <label> "<gpu>:<browsers>[:flush] ..." [--sample 12]        e.g.  tools/kscale.sh v11r1 ks1 "2:1 3:2 4:4 5:8 6:1:1"
S=$1; L=$2; SPEC=$3; SEL=${4:---sample} ; N=${5:-12}
source /b10/workspace/halden_farm/speed/tools/env_fast.sh; cd $SPEED || exit 1; mkdir -p bench/$L; V=$SPEED/view
echo "chrome processes of others before: $(pgrep -c chrome)   $(date -u +%T)"
for x in $SPEC; do g=${x%%:*}; r=${x#*:}; k=${r%%:*}; fl=0; [ "$r" != "$k" ] && fl=${r#*:}; t=${L}_g${g}k${k}f${fl}
  ( bash tools/node_run.sh $S $t --w 960 --h 540 --spp 10 --q "" --wq titles=bare --gpus $g --per-gpu $k $SEL $N --what plates --flush $fl > bench/$L/$t.log 2>&1 & echo $! > bench/$L/$t.pid
    sleep ${WAIT:-90}; python tools/watch.py --secs ${WATCH:-40} --label $t --tree @bench/$L/$t.pid > bench/$L/$t.watch.json 2>/dev/null; wait ) &
done; wait
python - $L $V "$SPEC" <<'PY'
import json, sys, os
L, V, spec = sys.argv[1:4]
print('GPU browsers flush | frames  seconds  frames/min (whole run, with page build)  frames/min while rendering | per frame ms: page, GPU wait | GPU util %  power W  memory MB | cores: page procs, GPU procs, node | cpus busy')
for x in spec.split():
    p = x.split(':'); g, k, fl = p[0], p[1], (p[2] if len(p) > 2 else '0'); t = f'{L}_g{g}k{k}f{fl}'
    try:
        r = json.load(open(f'{V}/out/logs/fast_{t}_render.json')); w = json.load(open(f'{os.environ["SPEED"]}/bench/{L}/{t}.watch.json')); gi = int(g)
        rend = r['frames_rendered'] / max(1e-9, r['seconds'] - r['build_s']['max']) * 60
        print(f"{g:>3} {k:>8} {fl:>5} | {r['frames_rendered']:6d} {r['seconds']:8.1f} {r['frames_per_min']:11d} {rend:28.0f} | {r['per_frame_ms']['page_issues_the_frame']:7.1f} {r['per_frame_ms']['wait_for_gpu_then_readback_and_encode']:8.1f} | {w['gpu_util'][gi]:6.1f} {w['gpu_w'][gi]:8.1f} {w['gpu_mem_mb'][gi]:8.0f} | {w['cores_by_kind'].get('chrome_page', 0):5.2f} {w['cores_by_kind'].get('chrome_gpu', 0):5.2f} {w['cores_by_kind'].get('node', 0):5.2f} | {w['cpus_busy_sum']:5.1f}   build {r['build_s']['min']}-{r['build_s']['max']} s")
    except Exception as e: print(g, k, fl, '| no result:', repr(e))
PY
echo "chrome processes of others after: $(pgrep -c chrome)   $(date -u +%T)"
