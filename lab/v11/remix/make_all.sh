#!/bin/bash
# make_all.sh [cut, default r3o]: everything in out/ and MEASURES.md again from the two recordings (read in place, decoded in memory). About two minutes.
# The film's sound as tools/make_cut4c.sh makes it: effects + voice (out/audio_<cut>/halden_mix_voice.wav), sped over the body (tools/speed_audio.sh <cut>x, into work/: the
# cut's own files are not touched), the voice's duck (DUCK=a:b, default the cut script's T0 + 1.0 : T0 + 29.7), then the music by two_pieces_remix.sh.
N="${1:-r3o}"; cd "$(dirname "$0")" || exit 1; P=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python; R="$(cd ../../.. && pwd)"
T0=$(sed -n 's/.*; T0=\([0-9.]*\) .*/\1/p' "$R/tools/make_cut4c.sh" | head -1); DUCK="${DUCK:-$(/usr/bin/python3 -c "print('%.3f:%.3f' % ($T0 + 1.0, $T0 + 29.7))")}"
if [ -z "$SKIP_BUILD" ]; then $P analyse.py > work/analyse.log && $P build.py > work/build.log 2>&1 || { tail -5 work/build.log; exit 2; }; fi
V="$R/out/audio_$N/halden_mix_voice.wav"; OWNV=""
if [ ! -f "$V" ]; then   # the cut lays the voice only after its picture is rendered: until then, the same line make_cut4c.sh runs (effects mix + out/audio_ib/clip_voice_1p1.wav at T0), into work/
  [ -f "$R/out/audio_$N/halden_mix.wav" ] || { echo "no effects mix for $N yet"; exit 3; }; V="$(pwd)/work/halden_mix_voice_$N.wav"; OWNV=1; MSV=$(/usr/bin/python3 -c "print(int($T0*1000))")
  ffmpeg -hide_banner -loglevel error -y -i "$R/out/audio_$N/halden_mix.wav" -i "$R/out/audio_ib/clip_voice_1p1.wav" -filter_complex "[0:a]aresample=48000[fx];[1:a]aresample=48000,adelay=$MSV|$MSV[vo];[fx][vo]amix=inputs=2:duration=first:normalize=0[o]" -map "[o]" -c:a pcm_s24le "$V" || exit 2; echo "voice laid here from $T0 s (the cut has not laid it yet)"; fi
W=$("$R/tools/speed_audio.sh" "${N}x" "$V" "$(pwd)/work/halden_mix_sped_${N}x.wav") || exit 2
HALDEN_DUCK="$DUCK" ./two_pieces_remix.sh "work/halden_mix_sped_${N}x.wav" "$W" "out/halden_mix_with_remix_${N}x.wav" || exit 2; rm -f "work/halden_mix_sped_${N}x.wav"; [ -n "$OWNV" ] && rm -f "$V"; echo "white $W, duck $DUCK"
cd out && ffmpeg -hide_banner -loglevel error -y -ss 32 -t 60 -i remix_andante.wav -af "afade=t=in:d=0.3,afade=t=out:st=59:d=1" -c:a aac -b:a 192k excerpt_andante_32_92.m4a \
 && ffmpeg -hide_banner -loglevel error -y -ss 306 -t 60 -i remix_november.wav -af "afade=t=in:d=0.3" -c:a aac -b:a 192k excerpt_november_306_366.m4a \
 && ffmpeg -hide_banner -loglevel error -y -ss 61 -t 60 -i "halden_mix_with_remix_${N}x.wav" -af "afade=t=in:d=0.3,afade=t=out:st=59:d=1" -c:a aac -b:a 192k "excerpt_join_film_61_121_${N}x.m4a" \
 && ffmpeg -hide_banner -loglevel error -y -ss 140 -t 60 -i "halden_mix_with_remix_${N}x.wav" -af "afade=t=in:d=0.3,afade=t=out:st=59:d=1" -c:a aac -b:a 192k "excerpt_entry_film_140_200_${N}x.m4a"
rm -f excerpt_bridge_film_96_126.m4a; cd .. && CUT="${N}x" WHITE="$W" $P measure.py > work/measure.log 2>&1 && echo "done: out/, MEASURES.md"
