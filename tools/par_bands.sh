#!/bin/bash
# par_bands.sh <snapshot> <silent video, replaced in place>: the three BANDS of the par stretches (par_d_eyes + par_d_sheet: pages 4100/4110/4120; par_d_score_insert:
# pages 4130/4140/4150), which the farm's box still tiles as columns (its server.py drops the segment key `rows`): the three plates of each frame are rendered by seq
# and tiled here with tools/v10.py _tile(rows), and laid in.
N="$1"; V="$2"; cd "$(dirname "$0")/.." || exit 1; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
I=$($PY tools/v10.py info --root "versions/$N" 2>&1); D="out/rtx/${N}_par"; rm -rf "$D"; mkdir -p "$D"
one() {   # <first shot> <last shot> <page second of the top band> <tag>
  local A=$(echo "$I" | awk -v s="$1" '$4 == s {print $1; exit}') B=$(echo "$I" | awk -v s="$2" '$4 == s {print $2; exit}'); [ -n "$A" ] && [ -n "$B" ] || { echo "par_bands: no $1 in $N"; return 0; }
  local K=$(/usr/bin/python3 -c "print(round(($B-$A)*24))") P=$(( $3 * 24 )) T="$4"; mkdir -p "$D/pl$T" "$D/b$T"
  node tools/render.mjs seq --root "versions/$N" --frames "$P-$((P+K-1)),$((P+240))-$((P+240+K-1)),$((P+480))-$((P+480+K-1))" --dir "$D/pl$T" --fmt jpg --w 1920 --h 1080 --spp 64 > "out/logs/par_plates_${N}_$T.log" 2>&1
  $PY - "$D" "$K" "$P" "$T" <<'PYEOF' || return 2
import os, sys, importlib.util
spec = importlib.util.spec_from_file_location('v10', 'tools/v10.py'); v10 = importlib.util.module_from_spec(spec); spec.loader.exec_module(v10)
D, K, P, T = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; n = 0
for k in range(K):
    ps = [f'{D}/pl{T}/f{a+k:06d}.jpg' for a in (P, P + 240, P + 480)]
    if all(os.path.exists(p) for p in ps): v10._tile((ps, f'{D}/b{T}/b{k:03d}.jpg', True)); n += 1
print(n, 'of', K, 'tiled'); sys.exit(0 if n == K else 3)
PYEOF
  ffmpeg -hide_banner -loglevel error -y -framerate 24 -i "$D/b$T/b%03d.jpg" -c:v libx264 -preset fast -crf 12 -pix_fmt yuv420p "$D/bands$T.mp4"
  ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$D/bands$T.mp4" -filter_complex "[0:v]trim=end_frame=$(/usr/bin/python3 -c "print(round($A*24))"),setpts=PTS-STARTPTS[a];[0:v]trim=start_frame=$(/usr/bin/python3 -c "print(round($B*24))"),setpts=PTS-STARTPTS[b];[1:v]setpts=PTS-STARTPTS,fps=24,scale=1920:1080[m];[a][m][b]concat=n=3:v=1:a=0[v]" -map "[v]" -c:v libx264 -preset fast -crf 14 -pix_fmt yuv420p "${V%.mp4}_bands.mp4" || return 2
  mv "${V%.mp4}_bands.mp4" "$V"; rm -rf "$D/pl$T"; echo "par_bands: $K frames laid in at $A s ($T)"; }
one par_d_eyes par_d_sheet 4100 a || { echo "par_bands: BANDS FAILED (a)"; exit 2; }
if echo "$I" | awk '$4 == "par_d_marks_insert" {f=1} END {exit !f}'; then one par_d_marks_insert par_d_score_insert 4130 s || { echo "par_bands: BANDS FAILED (s)"; exit 2; }   # clear3: the marks and the scores are one stretch of pages from 4130
else one par_d_score_insert par_d_score_insert 4130 s || { echo "par_bands: BANDS FAILED (s)"; exit 2; }; fi
