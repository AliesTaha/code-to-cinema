#!/bin/bash
# ab.sh: runs ON the farm node. The same frames three ways at the same time, one GPU each: A the present path (the builder's project copy of tools/render.mjs seq,
# one session), B the fast driver without the per-sub-frame flush, C the fast driver as it is used. Times and hashes side by side. For measuring only.
#   tools/ab.sh <snapshot> <label> <gpu A> <gpu B> <gpu C> [--sample N | --stretch M] [--w 960 --h 540 --spp 10 --q ""]
S=$1; L=$2; GA=$3; GB=$4; GC=$5; shift 5
source /b10/workspace/halden_farm/speed/tools/env_fast.sh; cd $SPEED || exit 1
W=960; H=540; SPP=10; Q=""; SEL="--sample 12"
while [ $# -gt 0 ]; do case "$1" in --w) W=$2;; --h) H=$2;; --spp) SPP=$2;; --q) Q=$2;; --sample) SEL="--sample $2";; --stretch) SEL="--stretch $2";; esac; shift 2; done
V=$SPEED/view; F=$V/out/frames; mkdir -p $V/out/logs bench/$L
( bash tools/node_run.sh $S ${L}B --w $W --h $H --spp $SPP --q "$Q" --wq titles=bare --gpus $GB $SEL --what plates --flush 0 > bench/$L/B.log 2>&1 ) &
( bash tools/node_run.sh $S ${L}C --w $W --h $H --spp $SPP --q "$Q" --wq titles=bare --gpus $GC $SEL --what plates --flush 1 > bench/$L/C.log 2>&1 ) &
[ -n "$GD" ] && ( bash tools/node_run.sh $S ${L}D --w $W --h $H --spp $SPP --q "$Q" --wq titles=bare --gpus $GD $SEL --what plates --flush 0 --chunk 12 > bench/$L/D.log 2>&1 ) &      # D: B with chunks of 12 frames
# A: needs the words to know which frames are PNG: the builder's rule, from the builder's own words of its latest whole run if they are there
sleep 3; python tools/plan.py plan $V $S $SEL --spp $SPP > bench/$L/planA.json
REF=${REF:-farm3}; python - bench/$L/planA.json $PROJ/out/frames/${REF}_words bench/$L <<'PY'
import json, os, sys
p = json.load(open(sys.argv[1])); wd = sys.argv[2]; fr = p['frames']
json.dump([f for f in fr if os.path.exists(f'{wd}/f{f:06d}.png')], open(sys.argv[3] + '/pngA.json', 'w')); open(sys.argv[3] + '/framesA.txt', 'w').write(','.join(map(str, fr)))
PY
PCI=$(nvidia-smi --query-gpu=index,pci.bus_id --format=csv,noheader | awk -F', ' -v g=$GA '$1 == g {print tolower($2)}' | awk -F'[:.]' '{printf "pci-%s_%s_%s_%s", substr($1, length($1) - 3), $2, $3, $4}')
t0=$(date +%s.%N)
( cd $V && DRI_PRIME=$PCI MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE=1 HALDEN_REQUIRE_RENDERER=NVIDIA node tools/render.mjs seq --root versions/$S --frames "$(cat $SPEED/bench/$L/framesA.txt)" --fps 24 --spp $SPP --w $W --h $H \
    --dir $F/${L}A_plates --fmt jpg --timeout 7200 --png-frames $SPEED/bench/$L/pngA.json --q "${Q:+$Q&}k=%7B%22noTitles%22%3A1%7D" > $SPEED/bench/$L/A.log 2>&1 )
tA=$(echo "$(date +%s.%N) - $t0" | bc); wait
python - $L $tA <<'PY'
import json, os, re, sys
L, tA = sys.argv[1], float(sys.argv[2]); V = os.environ['SPEED'] + '/view'; out = {'label': L}
a = open(f"{os.environ['SPEED']}/bench/{L}/A.log").read(); m = re.search(r'seq done: (\d+) frames in (\d+) s', a)
ms = [json.loads(l.split('frame ', 1)[1])['ms'] for l in a.splitlines() if l.startswith('[page:log] frame {')]
out['A_present_path'] = {'frames': int(m.group(1)) if m else None, 'wall_s_with_page_build': round(tA, 1), 'seq_s': int(m.group(2)) if m else None, 's_per_frame_while_rendering': round(int(m.group(2)) / int(m.group(1)), 3) if m else None, 'page_ms': round(sum(ms) / max(1, len(ms)), 1)}
for k, name in (('B', 'B_fast_no_flush'), ('C', 'C_fast_flush'), ('D', 'D_fast_no_flush_chunk12')):
    try:
        r = json.load(open(f'{V}/out/logs/fast_{L}{k}_render.json')); out[name] = {'frames': r['frames_rendered'], 'wall_s_with_page_build': r['seconds'], 'build_s': r['build_s']['max'], 's_per_frame_while_rendering': round((r['seconds'] - r['build_s']['max']) / max(1, r['frames_rendered']), 3), 'per_frame_ms': r['per_frame_ms']}
    except Exception as e:
        if k != 'D': out[name] = repr(e)
print(json.dumps(out, indent=1))
PY
for k in B C ${GD:+D}; do python tools/cmpdir.py $F/${L}A_plates $F/${L}${k}_plates; done
