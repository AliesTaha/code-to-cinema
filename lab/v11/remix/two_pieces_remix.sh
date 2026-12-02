#!/bin/bash
# two_pieces_remix.sh <film's sound mix .wav> <film second at which the picture goes white> <out .wav>
# tools/music/two_pieces.sh with Claude's remix (lab/v11/remix/README.md), ROUND 2 (the owner, 1 Dec: Andante carried a minute longer, November a minute later):
#   Andante: out/remix_andante.wav from the first frame. It is the EXTENDED piece (its seconds 21.2 to 91.0 are heard twice, joined on a struck C minor; 194 s),
#     so the extension lives in that file: its last chord starts at 168.5 s and rings in a hall.
#   November: still placed so that its 6:04 (364.0 s) lands on the white: nothing of it moves in time. It is only FADED IN later: at the E major bar that ends one
#     of its turns (work/chords.json), the one that falls nearest film 176 s (between 170 and 184); the next bar is A minor and the start of a turn.
#     For a white at 329.667 s that is November's 212.9 s at film 178.57 s. HALDEN_NOV_FROM=<film s> sets the entry by hand (no bridge then unless it is an E bar).
#   The bridge: out/remix_bridge.wav, a held B on our strings (third of Andante's last chord, G major; fifth of November's E major), from 9.5 s before the entry to 3 s after.
#     HALDEN_REMIX_BRIDGE=0 leaves it out. HALDEN_DUCK=a:b as in two_pieces.sh.
# Made from the owner's recordings: what this writes stays on this disk and is never uploaded.
M="$1"; W="$2"; O="$3"; R="$(cd "$(dirname "$0")" && pwd)"; A="$R/out/remix_andante.wav"; N="$R/out/remix_november.wav"; B="$R/out/remix_bridge.wav"
[ -f "$M" ] && [ -n "$W" ] && [ -n "$O" ] || { echo "usage: lab/v11/remix/two_pieces_remix.sh <mix.wav> <white second> <out.wav>"; exit 1; }
[ -f "$A" ] && [ -f "$N" ] || { echo "no remix in $R/out: run build.py"; exit 2; }
read -r S H BR <<< "$(/usr/bin/python3 -c "
import json; s=json.load(open('$R/work/chords.json'))['november']['segs']; w=$W; frm='${HALDEN_NOV_FROM:-}'
c=[(abs(w-364+a-176), w-364+a) for a,b,ch in s if ch=='E' and b-a>=3.0 and 170<=w-364+a<=184]
if frm: S=float(frm); h=364-(w-S); br=int(any(ch=='E' and a<=h+0.3 and b>=h+2.5 for a,b,ch in s))
elif c: S=min(c)[1]; br=1
else: S=max(175.0, w-364.0); br=0
print(round(S,3), round(max(0.0,364-(w-S)),3), br if '${HALDEN_REMIX_BRIDGE:-1}'!='0' else 0)")"
MS=$(/usr/bin/python3 -c "print(int($S * 1000))"); BMS=$(/usr/bin/python3 -c "print(int(($S - 13.0) * 1000))"); BV="0"; [ "$BR" = 1 ] && [ -f "$B" ] && BV="1"; [ -f "$B" ] || B="$A"
DK=""; [ -n "$HALDEN_DUCK" ] && DK=",volume=enable='between(t,${HALDEN_DUCK%%:*},${HALDEN_DUCK##*:})':volume=0.22"
ffmpeg -hide_banner -loglevel error -y -i "$M" -i "$A" -i "$N" -i "$B" -filter_complex \
 "[1:a]aresample=48000,afade=t=in:d=0.5,volume=-4dB$DK[a];[2:a]aresample=48000,atrim=start=$H,asetpts=PTS-STARTPTS,afade=t=in:d=4,volume=-3dB,adelay=$MS|$MS[n];[3:a]aresample=48000,atrim=0:18,volume=$BV,adelay=$BMS|$BMS[b];[0:a]aresample=48000[fx];[fx][a][n][b]amix=inputs=4:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=14[out]" \
 -map "[out]" -ar 48000 -c:a pcm_s24le "$O" && echo "wrote $O: Andante remix (extended, 194 s) from 0 s, November remix from film $S s entered at its $H s, its 6:04 at $W s, bridge tone $([ "$BV" = 1 ] && echo "B from film $(/usr/bin/python3 -c "print($S - 9.5)") s" || echo "not laid")"
