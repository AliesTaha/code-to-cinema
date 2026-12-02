#!/bin/bash
# order_proof.sh: runs ON the farm node. The PRESENT tool (the builder's project copy of tools/render.mjs seq, one session) renders the frames one browser of a fast
# run rendered, in the same order, and the result is hashed against that fast run's frames. Shows that where a fast run differs from another render of the film,
# it is the ORDER the frames were rendered in (some shots are not a pure function of time), not the fast path.
#   tools/order_proof.sh <snapshot> <fast tag> <browser id, e.g. g5_0> <how many of its first frames> <gpu> [<tag of another render in proj/out/frames to compare with, e.g. farm3>]
S=$1; TAG=$2; B=$3; N=$4; G=$5; REF=${6:-farm3}
source /b10/workspace/halden_farm/speed/tools/env_fast.sh; cd $SPEED || exit 1; V=$SPEED/view; F=$V/out/frames; L=order_${TAG}_$B; mkdir -p bench/$L
python - $V $TAG $B $N bench/$L $F <<'PY'
import json, os, sys
V, tag, b, n, out, F = sys.argv[1:7]; R = json.load(open(f'{V}/out/logs/fast_{tag}_render_frames.json')); seq = [r[0] for r in R if r[1] == b][:int(n)]
open(out + '/frames.txt', 'w').write(','.join(map(str, seq))); json.dump([f for f in seq if os.path.exists(f'{F}/{tag}_words/f{f:06d}.png')], open(out + '/png.json', 'w'))
PY
PCI=$(nvidia-smi --query-gpu=index,pci.bus_id --format=csv,noheader | awk -F', ' -v g=$G '$1 == g {print tolower($2)}' | awk -F'[:.]' '{printf "pci-%s_%s_%s_%s", substr($1, length($1) - 3), $2, $3, $4}')
rm -rf $F/${L}_plates
( cd $V && DRI_PRIME=$PCI MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE=1 HALDEN_REQUIRE_RENDERER=NVIDIA node tools/render.mjs seq --root versions/$S --frames "$(cat $SPEED/bench/$L/frames.txt)" --fps 24 --spp ${SPP:-10} --w ${W:-960} --h ${H:-540} \
    --dir $F/${L}_plates --fmt jpg --timeout 7200 --png-frames $SPEED/bench/$L/png.json --q "${Q:+$Q&}k=%7B%22noTitles%22%3A1%7D" > $SPEED/bench/$L/render.log 2>&1 )
grep "seq done" bench/$L/render.log
echo "present tool, the order of $B, against the fast run $TAG:"; python tools/cmpdir.py $F/${L}_plates $F/${TAG}_plates --list
echo "the same frames of the fast run against $REF:";            python tools/cmpdir.py $F/${L}_plates $PROJ/out/frames/${REF}_plates
