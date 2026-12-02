#!/bin/bash
# two_pieces_ours.sh <film's sound mix .wav> <film second at which the picture goes white> <out .wav>
# The same placement logic as tools/music/two_pieces.sh, with OUR two pieces (lab/v11/score2/out/score2_body.wav, score2_end.wav) in the two slots:
# the body piece plays from the first frame to 117 s (fading over its last 6 s); the end piece comes in under that fade at film 113 s and is placed
# BACKWARDS from the white: its own second 232.0 (the D major chord on which the candidate's motif comes home) falls on the white; everything stops
# 3.4 s before it, as the words come up (its head is what is left out: on a cut whose white is at 338.5 s it is entered at its 6.5 s, a bar line).
# A film whose white is later than 345 s: the end piece is entered whole at W - 232 and the body piece's fade is where it was (a gap opens after 349 s:
# re-run compose.py with more cycles for such a cut). HALDEN_DUCK=a:b draws the body piece down under the owner's voice, as before.
# HALDEN_NO_RESOLVE=1: nothing on the white (the end piece is cut off before its last chord; the hall's ring under the words stays).
M="$1"; W="$2"; O="$3"; D="$(cd "$(dirname "$0")" && pwd)/out"; PRE=232.0
[ -f "$M" ] && [ -n "$W" ] && [ -n "$O" ] || { echo "usage: two_pieces_ours.sh <mix.wav> <white second> <out.wav>"; exit 1; }
[ -f "$D/score2_body.wav" ] && [ -f "$D/score2_end.wav" ] || { echo "no pieces in $D: run render.sh"; exit 1; }
S=$(/usr/bin/python3 -c "print(max(113.0, $W - $PRE))"); H=$(/usr/bin/python3 -c "print(max(0.0, $PRE - ($W - max(113.0, $W - $PRE))))"); MS=$(/usr/bin/python3 -c "print(int(max(113.0, $W - $PRE) * 1000))")
E=$(/usr/bin/python3 -c "print(min(117.0, $S + 4.0))"); F=$(/usr/bin/python3 -c "print(min(117.0, $S + 4.0) - 6.0)")
DK=""; [ -n "$HALDEN_DUCK" ] && DK=",volume=enable='between(t,${HALDEN_DUCK%%:*},${HALDEN_DUCK##*:})':volume=0.22"
# HALDEN_SPEED=a:b:k: the mix given is the UN-sped one; seconds a to b of it are played k times faster here (what tools/speed15.sh does to the effects), no file in between.
# The out file's extension picks the format: .flac (24 bit, lossless) or .wav (24 bit; HALDEN_BITS=16 for 16).
FX="[0:a]aresample=48000[fx]"; if [ -n "$HALDEN_SPEED" ]; then IFS=: read SA SB SK <<< "$HALDEN_SPEED"; FX="[0:a]aresample=48000,asplit=3[s0][s1][s2];[s0]atrim=0:$SA,asetpts=PTS-STARTPTS[a0];[s1]atrim=$SA:$SB,asetpts=PTS-STARTPTS,atempo=$SK[a1];[s2]atrim=start=$SB,asetpts=PTS-STARTPTS[a2];[a0][a1][a2]concat=n=3:v=0:a=1[fx]"; fi
CODEC="pcm_s24le"; [ "$HALDEN_BITS" = "16" ] && CODEC="pcm_s16le"; case "$O" in *.flac) CODEC="flac";; esac
NR=""; [ -n "$HALDEN_NO_RESOLVE" ] && NR=",atrim=end=$(/usr/bin/python3 -c "print($PRE - $H - 0.15)")"
ffmpeg -hide_banner -loglevel error -y -i "$M" -i "$D/score2_body.wav" -i "$D/score2_end.wav" -filter_complex \
 "[1:a]aresample=48000,atrim=0:$E,afade=t=in:d=0.5,afade=t=out:st=$F:d=6,volume=-4dB$DK[a];[2:a]aresample=48000,atrim=start=$H,asetpts=PTS-STARTPTS$NR,afade=t=in:d=2.5,volume=-1.5dB,adelay=$MS|$MS[n];$FX;[fx][a][n]amix=inputs=3:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=14[out]" \
 -map "[out]" -ar 48000 -c:a $CODEC "$O" && echo "wrote $O: body piece 0 to $E s (fading from $F), end piece from film $S s entered at its $H s, its stop at $(/usr/bin/python3 -c "print($W - 3.4)") s, its D major at $W s"
