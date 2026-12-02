#!/bin/bash
# make_cut_intro.sh <base snapshot, e.g. r2x> <intro snapshot, e.g. r2xi>: the cut WITH the owner's spoken introduction on the cell's screen, made from the base cut
# (already rendered by make_cut.sh: out/video/<base>_hd_silent.mp4, out/audio_<base>/halden_mix.wav) and ONE farm render of the insert (shot cell_intro of the
# intro snapshot). Their voice goes into the effects mix at normal speed; the Andante is drawn down under the voice. Nothing here is uploaded. Written by the director,
# 30 Nov 2026.
# v11 owner21 intro2: THE NEW SCHEME (src/film/introclip.js, src/open2/nofly.js INTRO). NO COPY OF THE CLIP IS LAID OVER THE INSERT ANY MORE: the render itself is the
# clip's own picture, to the bit, while it fills the frame (and there is no fade to hide). The insert is cut in at the film second of the cell's frame INTRO.at (16.25 s);
# the voice (assets/intro/clip_voice.wav, clip second 0) is laid from the frame the screen strikes on: insert frame INTRO.strike (34), film second T0 + 34/24 = 17.667;
# it runs without a break to the end of the clip (32.5 s). The music is drawn down from half a second before the first word to half a second after the last.
# Captions (lab/v11/intro/captions.json, clip seconds): film second = STRIKE + clip second.
B="$1"; N="$2"; cd "$(dirname "$0")/.." || exit 1; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
say() { echo "$(date +%H:%M:%S) $*"; }
I=$($PY tools/v10.py info --root "versions/$N" 2>&1); T0=$(echo "$I" | awk '$4 == "cell_intro" {print $1; exit}'); T1=$(echo "$I" | awk '$4 == "cell_intro" {print $2; exit}')
[ -n "$T0" ] || { say "no cell_intro in $N"; exit 2; }
F0=$(/usr/bin/python3 -c "print(round($T0*24))"); F1=$(/usr/bin/python3 -c "print(round($T1*24))"); L=$(/usr/bin/python3 -c "print($T1-$T0)")
# v11 owner21 intro2: (it was: LEN=${HALDEN_INTRO_HOLD:-31}; PUSH=1.5) STRIKE: film second of clip second 0; SP0, SP1: clip seconds of the first and the last word
STRIKE=$(cd "versions/$N" && HALDEN_INTRO_CLIP=1 HALDEN_INTRO_LEN=31 node -e "import('./src/open2/nofly.js').then(m => console.log(($T0 + m.INTRO.strike / 24).toFixed(6)))"); SP0=1.46; SP1=32.11
[ -n "$STRIKE" ] || { say "no strike time"; exit 2; }; say "insert $T0 .. $T1 s; the screen strikes (clip second 0, the voice) at film second $STRIKE"
VB="out/video/${B}_hd_silent.mp4"; MB="out/audio_$B/halden_mix.wav"; [ -f "$VB" ] && [ -f "$MB" ] || { say "base cut missing"; exit 2; }
if [ ! -f "out/video/${N}_ins_silent.mp4" ]; then tools/rtx/film.sh "$N" "${N}_ins" --hd --keep --from-film "$F0" --to-film "$F1" > "out/logs/rtx_${N}_ins.log" 2>&1
  grep -q "== film done" "out/logs/rtx_${N}_ins.log" || { say "INSERT RENDER FAILED"; exit 2; }; fi
VI="out/video/${N}_ins_silent.mp4"; [ -f "$VI" ] || { say "no insert video $VI"; exit 2; }
# v11 owner21 intro2: (the clean clip is no longer laid over the hold: two lines went from here, and the splice takes the insert as it was rendered)
ffmpeg -hide_banner -loglevel error -y -i "$VB" -i "$VI" -filter_complex "[0:v]trim=0:$T0,setpts=PTS-STARTPTS[a];[0:v]trim=start=$T0,setpts=PTS-STARTPTS[b];[1:v]setpts=PTS-STARTPTS,fps=24[i];[a][i][b]concat=n=3:v=1:a=0[v]" -map "[v]" -c:v libx264 -preset fast -crf 14 -pix_fmt yuv420p "out/video/${N}_hd_silent.mp4" || { say "SPLICE FAILED"; exit 2; }
mkdir -p "out/audio_$N"; MS=$(/usr/bin/python3 -c "print(int(round($STRIKE*1000)))")      # v11 owner21 intro2: (the voice from the strike; it was from T0)
ffmpeg -hide_banner -loglevel error -y -i "$MB" -i assets/intro/clip_voice.wav -filter_complex "[0:a]aresample=48000,asplit[x][y];[x]atrim=0:$T0,asetpts=PTS-STARTPTS[a];[y]atrim=start=$T0,asetpts=PTS-STARTPTS[b];anullsrc=r=48000:cl=stereo,atrim=0:$L[s];[a][s][b]concat=n=3:v=0:a=1[fx];[1:a]aresample=48000,adelay=$MS|$MS[vo];[fx][vo]amix=inputs=2:duration=first:normalize=0[o]" -map "[o]" -c:a pcm_s24le "out/audio_$N/halden_mix.wav" || { say "AUDIO FAILED"; exit 2; }
W=$(tools/speed15.sh "$N" "out/video/${N}_hd_silent.mp4" "out/audio_$N/halden_mix.wav" "out/video/${N}_hd15_silent.mp4" "out/audio_$N/halden_mix15.wav") || { say "SPEED FAILED"; exit 2; }
say "sped: white at $W s"
HALDEN_DUCK="$(/usr/bin/python3 -c "print($STRIKE+$SP0-0.5)"):$(/usr/bin/python3 -c "print($STRIKE+$SP1+0.5)")" tools/music/two_pieces.sh "out/audio_$N/halden_mix15.wav" "$W" "lab/v11/music/out/halden_mix_with_playlist_two_$N.wav" || { say "MUSIC FAILED"; exit 2; }
V="out/video/${N}_hd15_silent.mp4"; A="lab/v11/music/out/halden_mix_with_playlist_two_$N.wav"; mkdir -p out/share
ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$A" -map 0:v -map 1:a -vf scale=1280:720 -c:v libx265 -preset medium -b:v 520k -maxrate 900k -bufsize 1800k -tag:v hvc1 -pix_fmt yuv420p -c:a aac -b:a 64k -shortest -movflags +faststart "out/share/halden_playlist_${N}_720p_small.mp4" 2>/dev/null
ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$A" -map 0:v -map 1:a -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -shortest -movflags +faststart "out/share/halden_playlist_${N}_1080p.mp4"
say "ALL DONE $N (white at $W s)"
