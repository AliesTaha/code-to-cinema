#!/bin/bash
# node_run.sh: runs ON the farm node (tools/farm/fast/render.sh starts it there, detached). One snapshot, one tag, the fast way: plan, render (words and
# picture in one pass, tools/fast.mjs), assemble (tools/v10.py's own), and with --encode the film as one H.264 file. Everything it writes is under
# /b10/workspace/halden_farm/speed/ ; it reads the builder's project copy (/b10/workspace/halden_farm/proj) through a folder of links, speed/view.
#   node_run.sh <snapshot> <tag> [--w 960 --h 540 --spp 10 --q "" --wq titles=bare] [--only shots] [--seg 3,4] [--sample N[:K]] [--stretch M] [--frames a,b,c]
#               [--gpus 0,1,..] [--per-gpu 1] [--what plates,assemble] [--encode rough|none] [--chunk N] [--flush 1] [--words-mode inline|existing|none] [--fmt jpg|png]
# The frames: speed/view/out/frames/<tag>_plates, <tag>_words, final_<tag> ; the log and the summary: speed/view/out/logs/fast_<tag>.log, fast_<tag>_summary.json
S=$1; TAG=$2; [ -n "$S" ] && [ -n "$TAG" ] || { echo "usage: node_run.sh <snapshot> <tag> [options]"; exit 1; }; shift 2
source /b10/workspace/halden_farm/speed/tools/env_fast.sh; cd $SPEED || exit 1
W=1920; H=1080; SPP=0; Q="sppscale=0.75"; WQ=""; ONLY=""; SEG=""; SAMPLE=""; STRETCH=0; FRAMES=""; GPUS=""; PER=1; WHAT="plates,assemble"; ENC=none; CHUNK=0; FLUSH=1; WMODE=""; FMT=jpg
while [ $# -gt 0 ]; do case "$1" in
  --w) W=$2;; --h) H=$2;; --spp) SPP=$2;; --q) Q=$2;; --wq) WQ=$2;; --only) ONLY=$2;; --seg) SEG=$2;; --sample) SAMPLE=$2;; --stretch) STRETCH=$2;; --frames) FRAMES=$2;; --gpus) GPUS=$2;; --per-gpu) PER=$2;;
  --what) WHAT=$2;; --encode) ENC=$2;; --chunk) CHUNK=$2;; --flush) FLUSH=$2;; --words-mode) WMODE=$2;; --fmt) FMT=$2;; *) echo "unknown option $1"; exit 1;; esac; shift 2; done
T0=$(date +%s.%N); now() { printf '%s (+%.0f s)\n' "$(date -u +%T)" "$(echo "$(date +%s.%N) - $T0" | bc)"; }
V=$SPEED/view; R=$V/versions/$S; P=$PROJ/versions/$S
[ -d "$P/src" ] || { echo "versions/$S is not on the node: tools/farm/push.sh $S"; exit 1; }
# the view: the builder's project copy, seen through links, with an out/ of our own; the snapshot's folder is a real folder of links, so that the cut list
# tools/v10.py writes into it (edl.json, shots.json) is written HERE
mkdir -p $V/out/frames $V/out/logs $R || exit 1
for d in tools assets data node_modules; do [ -e $V/$d ] || ln -s $PROJ/$d $V/$d; done
for e in $P/* ; do b=$(basename $e); case $b in edl.json|shots.json) ;; *) [ -e $R/$b ] || ln -s $e $R/$b;; esac; done
# the words: made in the picture's own pages when the words' page would be the same film (no --wq, or titles=bare, which is what the page does unasked)
if [ -z "$WMODE" ]; then case "$WQ" in ""|"titles=bare") WMODE=inline;; *) WMODE=existing; echo "NOTE --wq $WQ: these words are not what the picture's page draws; render them first with tools/farm/render.sh --what words, copy them to $V/out/frames/${TAG}_words, then run this again";; esac; fi
SCALE=$(echo "$Q" | tr '&' '\n' | sed -n 's/^sppscale=//p' | head -1)
echo "== fast render: $S -> $TAG  ${W}x${H} spp ${SPP} q \"$Q\" words $WMODE  $(now)"
python tools/plan.py plan $V $S ${ONLY:+--only "$ONLY"} ${SEG:+--seg "$SEG"} ${SAMPLE:+--sample "$SAMPLE"} ${FRAMES:+--frames "$FRAMES"} --stretch $STRETCH --spp $SPP --sppscale ${SCALE:-1} > $V/out/logs/fast_${TAG}_plan.json || { echo "PLAN FAILED"; exit 1; }
echo "== plan ready $(now)"
PL=$V/out/frames/${TAG}_plates; WD=$V/out/frames/${TAG}_words; rc=0
case ",$WHAT," in *,plates,*)
  QQ="${Q:+$Q&}k=%7B%22noTitles%22%3A1%7D"
  node tools/fast.mjs --plan $V/out/logs/fast_${TAG}_plan.json --root $R --plates $PL --words $WD --w $W --h $H --spp $SPP --q "$QQ" ${GPUS:+--gpus $GPUS} --per-gpu $PER --chunk $CHUNK --flush $FLUSH --words-mode $WMODE --fmt $FMT ${RENDER_MJS:+--render-mjs $RENDER_MJS} --summary $V/out/logs/fast_${TAG}_render.json || rc=1
  echo "== picture and words done $(now)";; esac
T1=$(date +%s.%N)
case ",$WHAT," in *,assemble,*)
  python tools/plan.py assemble $V $S $TAG > $V/out/logs/fast_${TAG}_assemble.log 2>&1 || rc=1; tail -4 $V/out/logs/fast_${TAG}_assemble.log; echo "== assembled $(now)";; esac
T2=$(date +%s.%N); MP4=""
if [ "$ENC" = rough ] && [ $rc = 0 ]; then      # the picture of tools/rough_v11.sh's file (no sound: the sound is made on the Mac), so that ONE file travels instead of thousands
  mkdir -p $V/out/preview; MP4=$V/out/preview/${TAG}_rough_silent.mp4
  ffmpeg -y -loglevel error -framerate 24 -i $V/out/frames/final_$TAG/f%06d.jpg -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -movflags +faststart $MP4 || rc=1
  echo "== encoded $(ls -la $MP4 | awk '{print $5}') bytes $(now)"
fi
T3=$(date +%s.%N)
python - "$V" "$TAG" "$T0" "$T1" "$T2" "$T3" "$rc" "$MP4" <<'PY'
import json, os, sys
V, tag, t0, t1, t2, t3, rc, mp4 = sys.argv[1:9]; t0, t1, t2, t3 = map(float, (t0, t1, t2, t3))
try: r = json.load(open(f'{V}/out/logs/fast_{tag}_render.json'))
except Exception: r = {}
n = lambda d: len([f for f in os.listdir(d) if f[:1] == 'f']) if os.path.isdir(d) else 0
du = lambda d: sum(os.path.getsize(os.path.join(d, f)) for f in os.listdir(d) if f[:1] == 'f') if os.path.isdir(d) else 0
F = f'{V}/out/frames'
s = {'tag': tag, 'ok': rc == '0', 'seconds_command_to_last_frame': round(t1 - t0, 1), 'seconds_assemble': round(t2 - t1, 1), 'seconds_encode': round(t3 - t2, 1), 'seconds_total': round(t3 - t0, 1),
     'plates': n(f'{F}/{tag}_plates'), 'words': n(f'{F}/{tag}_words'), 'film_frames': n(f'{F}/final_{tag}'), 'plates_mb': round(du(f'{F}/{tag}_plates') / 2 ** 20), 'film_frames_mb': round(du(f'{F}/final_{tag}') / 2 ** 20),
     'mp4': mp4, 'mp4_mb': round(os.path.getsize(mp4) / 2 ** 20, 1) if mp4 and os.path.exists(mp4) else None, 'render': r}
hist = []
try: hist = json.load(open(f'{V}/out/logs/fast_{tag}_summary.json'))
except Exception: pass
json.dump(hist + [s], open(f'{V}/out/logs/fast_{tag}_summary.json', 'w'), indent=1)
print(f"== fast done: {'OK' if rc == '0' else 'WITH ERRORS'}: {s['seconds_command_to_last_frame']} s from the command to the last frame on disk, assemble {s['seconds_assemble']} s, encode {s['seconds_encode']} s, {s['seconds_total']} s in all")
PY
exit $rc
