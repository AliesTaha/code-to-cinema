#!/bin/bash
# render.sh <tag> [mix options for A] -- [mix options for B]: compose -> synth both pieces -> mix -> compare -> out/score2_body.wav, out/score2_end.wav (stems deleted)
cd "$(dirname "$0")"; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python; T="$1"; shift
A=(); B=(); cur=A; for a in "$@"; do if [ "$a" = "--" ]; then cur=B; elif [ $cur = A ]; then A+=("$a"); else B+=("$a"); fi; done
$PY compose.py | head -1 && $PY synth.py A "$T" | tail -1 && $PY synth.py B "$T" | tail -1 && $PY mix.py A "$T" out/score2_body_$T.wav "${A[@]}" | head -1 && $PY mix.py B "$T" out/score2_end_$T.wav "${B[@]}" | head -1 && $PY compare.py "$T"
rm -f work/stems_A_$T.npz work/stems_B_$T.npz; mv out/score2_body_$T.wav out/score2_body.wav; mv out/score2_end_$T.wav out/score2_end.wav
# the delivered render: ./render.sh v6 clip_db=9 -- width=0.8 clip_db=9
