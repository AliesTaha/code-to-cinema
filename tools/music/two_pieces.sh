#!/bin/bash
# two_pieces.sh <film's sound mix .wav> <film second at which the picture goes white> <out .wav>
# The owner: November's 6:04 falls on the white. 30 Nov 16:05 (the film now plays at 1.5x and is shorter than the two recordings): "Andante finishes,
# and then we fade it out, and then fit November back to front from 6:04 ... up until whichever one it fits": Andante in C minor plays WHOLE from the
# first frame (117 s), fading over its last 6 s; November comes in under that fade, entered at whatever point of the recording makes its 6:04 land on
# the white (its head is what is left out), and runs on after the white. A film longer than 364 + 113 s: November whole, as before.
# The recordings are read in place from the owner's folder and never copied; what this writes has "playlist" in its name and is never uploaded.
M="$1"; W="$2"; O="$3"; P="/Users/ataha/Downloads/Playlist MP3s"
[ -f "$M" ] && [ -n "$W" ] && [ -n "$O" ] || { echo "usage: tools/music/two_pieces.sh <mix.wav> <white second> <out.wav>"; exit 1; }
S=$(/usr/bin/python3 -c "print(max(113.0, $W - 364.0))"); H=$(/usr/bin/python3 -c "print(max(0.0, 364.0 - ($W - max(113.0, $W - 364.0))))"); MS=$(/usr/bin/python3 -c "print(int(max(113.0, $W - 364.0) * 1000))")
E=$(/usr/bin/python3 -c "print(min(117.0, $S + 4.0))"); F=$(/usr/bin/python3 -c "print(min(117.0, $S + 4.0) - 6.0)")
DK=""; [ -n "$HALDEN_DUCK" ] && DK=",volume=enable='between(t,${HALDEN_DUCK%%:*},${HALDEN_DUCK##*:})':volume=0.22"   # the Andante drawn down under the owner's voice (film seconds a:b)
ffmpeg -hide_banner -loglevel error -y -i "$M" -i "$P/02 - Nicholas Britell - Andante in C Minor.mp3" -i "$P/01 - Max Richter - November.mp3" -filter_complex \
 "[1:a]aresample=48000,atrim=0:$E,afade=t=in:d=0.5,afade=t=out:st=$F:d=6,volume=-4dB$DK[a];[2:a]aresample=48000,atrim=start=$H,asetpts=PTS-STARTPTS,afade=t=in:d=4,volume=-3dB,adelay=$MS|$MS[n];[0:a]aresample=48000[fx];[fx][a][n]amix=inputs=3:duration=first:normalize=0,loudnorm=I=-16:TP=-1.5:LRA=14[out]" \
 -map "[out]" -ar 48000 -c:a pcm_s24le "$O" && echo "wrote $O: Andante 0 to $E s (fading from $F), November from film $S s entered at its $H s, its 6:04 at $W s"
