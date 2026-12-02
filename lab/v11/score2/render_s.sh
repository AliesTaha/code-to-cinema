#!/bin/bash
# render_s.sh <tag> [mix options for A] -- [mix options for B]: the SAMPLED render (VSCO 2 CE strings through sampler.py; same score, seats, hall, mix) -> out/score2_body.wav, out/score2_end.wav
cd "$(dirname "$0")"; PY="/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python -I"; T="$1"; shift
A=(); B=(); cur=A; for a in "$@"; do if [ "$a" = "--" ]; then cur=B; elif [ $cur = A ]; then A+=("$a"); else B+=("$a"); fi; done
[ -f work/samples_index.json ] || $PY sampler.py index > /dev/null
$PY compose.py | head -1 && SAMPLES=1 $PY synth.py A "$T" | tail -1 && $PY mix.py A "$T" out/score2_body_$T.wav "${A[@]}" | head -1; rm -f work/stems_A_$T.npz
SAMPLES=1 $PY synth.py B "$T" | tail -1 && $PY mix.py B "$T" out/score2_end_$T.wav "${B[@]}" | head -1; rm -f work/stems_B_$T.npz
$PY compare.py "$T"; mv out/score2_body_$T.wav out/score2_body.wav; mv out/score2_end_$T.wav out/score2_end.wav
