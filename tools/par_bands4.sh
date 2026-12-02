#!/bin/bash
# par_bands4.sh <snapshot (sped or not)> <silent video, replaced in place>: the three BANDS of every stretch of the cut list that carries { panels, rows } (the par
# stretches), which the farm's box still tiles as columns. (1 Dec, lab/v11/fix/speed.) Two things in one tool:
#   - THE FRAMES are read from the snapshot's own cut list (tools/v10.py info -> edl.json: each stretch's place in the film, its length, its three page frames), not
#     from shot names and page seconds: a sped snapshot (tools/speed_native.py), whose stretches are shorter and whose page frames are the sped instants, gets the
#     right plates. Samples: PAR_SPP (64) times the snapshot's speed (speed.json sppMul).
#   - THE TILES are builder par2's (tools/par_tile2.py, a copy of lab/v11/fix/par2/par_tile2.py: keep it beside this file): three bands of equal height, dividers of
#     6 black rows at 356 and 718; THE OPENING: over the first PAR_OPEN frames (8) of the FIRST band stretch the middle band opens between the other two: frames of
#     the film as it is shown (of a sped film: 8 sped frames); every tiled frame is CHECKED (dividers black, the three bands cut together): a failed check stops the tool.
#   (v11 par3, review25 B8: THE OPENING IS OFF BY DEFAULT: at 8 sped frames it read as a fault. PAR_OPEN=12 gives it, eased in and out: 12 frames of the film as shown.)
#   env, as lab/v11/fix/par2/par_bands2.sh: PAR_OPEN (0 = a plain cut, the default; 12 or more = the opening)  PAR_LINE (0)  PAR_GAP (0 = 6 rows at 1080)  PAR_SPP (64)  PAR_NOCHECK=1  PAR_KEEP=1 (keep the plates)
N="$1"; V="$2"; cd "$(dirname "$0")/.." || exit 1; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python; T2="tools/par_tile2.py"
[ -f "$T2" ] || { echo "par_bands4: tools/par_tile2.py is not beside this file"; exit 2; }
$PY tools/v10.py info --root "versions/$N" > /dev/null 2>&1 || { echo "par_bands4: no cut list for $N"; exit 2; }
D="out/rtx/${N}_par"; rm -rf "$D"; mkdir -p "$D" out/logs; OPEN="${PAR_OPEN:-0}"; LINE="${PAR_LINE:-0}"; GAP="${PAR_GAP:-0}"
SPP=$($PY -c "import json,os; p='versions/$N/speed.json'; print(round(${PAR_SPP:-64}*(json.load(open(p))['sppMul'] if os.path.exists(p) else 1)))")
L=$($PY -c "
import json
for s in json.load(open('versions/$N/edl.json'))['segments']:
    if s.get('rows'): print(s['film'], s['fb'] - s['fa'], s['fa'], *s['panels'])")
[ -n "$L" ] || { echo "par_bands4: no stretch of bands in $N"; exit 0; }
T=0
while read -r F K P0 P1 P2; do T=$((T+1)); O=0; [ "$T" = 1 ] && O="$OPEN"; mkdir -p "$D/pl$T" "$D/b$T"
  # (director 1 Dec 22:25: REUSE. If out/rtx/PAR_REUSE names a folder of an earlier cut whose b$T holds exactly K tiled frames, they are copied and the plates are not rendered again: the three-band stretch has not changed)
  RU=""; [ -f out/rtx/PAR_REUSE ] && RU=$(/bin/cat out/rtx/PAR_REUSE); REUSED=""
  if [ -n "$RU" ] && [ "$(/bin/ls "$RU/b$T" 2>/dev/null | grep -c '^b[0-9]*\.jpg$')" = "$K" ]; then cp "$RU/b$T"/b*.jpg "$D/b$T/"; REUSED=1; echo "par_bands4: $K tiled frames reused from $RU/b$T"; fi
  [ -n "$REUSED" ] || node tools/render.mjs seq --root "versions/$N" --frames "$P0-$((P0+K-1)),$P1-$((P1+K-1)),$P2-$((P2+K-1))" --dir "$D/pl$T" --fmt jpg --w 1920 --h 1080 --spp "$SPP" > "out/logs/par_plates_${N}_$T.log" 2>&1 < /dev/null
  $PY - "$D" "$K" "$T" "$O" "$GAP" "$LINE" "$P0" "$P1" "$P2" <<'PYEOF' || { echo "par_bands4: BANDS FAILED ($T: plates missing; out/logs/par_plates_${N}_$T.log)"; exit 2; }
import os, sys, importlib.util
spec = importlib.util.spec_from_file_location('par_tile2', 'tools/par_tile2.py'); t2 = importlib.util.module_from_spec(spec); spec.loader.exec_module(t2)
D, K, T, O, G, LN = sys.argv[1], int(sys.argv[2]), sys.argv[3], int(sys.argv[4]), int(sys.argv[5]), int(sys.argv[6]); P = [int(x) for x in sys.argv[7:10]]; n = 0
for k in range(K):      # frame k of the stretch as it is SHOWN: the opening is O frames of the film that is made
    ps = [f'{D}/pl{T}/f{a+k:06d}.jpg' for a in P]
    if os.path.exists(f'{D}/b{T}/b{k:03d}.jpg'): n += 1; continue      # (reused tile)
    if all(os.path.exists(p) for p in ps): t2.tile(ps, f'{D}/b{T}/b{k:03d}.jpg', t2.ease(k, O) if k < O else 1.0, G or None, LN); n += 1
print(n, 'of', K, 'tiled'); sys.exit(0 if n == K else 3)
PYEOF
  $PY "$T2" check "$D/b$T" "$K" --open "$O" --gap "$GAP" > "$D/check_$T.txt" 2>&1 || { tail -4 "$D/check_$T.txt"; [ -n "$PAR_NOCHECK" ] || { echo "par_bands4: BANDS FAILED ($T: the check; $D/check_$T.txt)"; exit 2; }; }
  [ -n "$PAR_KEEP" ] || rm -rf "$D/pl$T"
  ffmpeg -hide_banner -loglevel error -y -framerate 24 -i "$D/b$T/b%03d.jpg" -c:v libx264 -preset fast -crf 12 -pix_fmt yuv420p "$D/bands$T.mp4" < /dev/null
  ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$D/bands$T.mp4" -filter_complex "[0:v]trim=end_frame=$F,setpts=PTS-STARTPTS[a];[0:v]trim=start_frame=$((F+K)),setpts=PTS-STARTPTS[b];[1:v]setpts=PTS-STARTPTS,fps=24,scale=1920:1080[m];[a][m][b]concat=n=3:v=1:a=0[v]" -map "[v]" -c:v libx264 -preset fast -crf 14 -pix_fmt yuv420p "${V%.mp4}_bands.mp4" < /dev/null || { echo "par_bands4: BANDS FAILED ($T: laying in)"; exit 2; }
  mv "${V%.mp4}_bands.mp4" "$V"; echo "par_bands4: $K frames laid in at film frame $F ($T; opening $O; $(tail -1 "$D/check_$T.txt"))"
done <<< "$L"
