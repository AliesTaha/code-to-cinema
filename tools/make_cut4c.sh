#!/bin/bash
# make_cut4.sh <snapshot WITH the introduction on> [--edit]: the owner's cut as tools/make_cut3.sh makes it, with the body's 1.25x RENDERED and not edited
# (1 Dec, review24 faults 13, 14, 37; lab/v11/fix/speed/README.md):
#   1. tools/speed_native.py makes the sped snapshot versions/<N>x (the body's frames are drawn 1.25/24 s apart, each with the shutter of the frame that is shown);
#      THAT is rendered on the farm (HD, each shot's own samples x 1.25), so no frame is dropped afterwards and every step of a move is the same length;
#   2. the three bands (tools/par_bands4.sh, from the sped cut list), the effects mix of <N> at 1x + the owner's voice, the SOUND sped over the body's seconds
#      (tools/speed_audio.sh, atempo, as before), Andante and November's tail, the captions: all as make_cut3.sh;
#   3. the cut fades UP from black over 7 frames, and its end is finished: the card's own fade (the page stops at nine tenths) is taken to black over the last
#      8 frames, 1 s of black follows, the sound fades out under it. HALDEN_END=hold: no fade and no black, the film ends as rendered.
# --edit: the edit steps again from the picture and the effects mix that exist (what tools/reedit.sh is to make_cut3.sh).
# --resume: after a render that failed (a box went away): the sped snapshot and the effects mix that exist are kept, the film goes on from the pieces that are here.
# The render is asked for up to three times by itself (film.sh goes on from its pieces); the farm is never brought up or down by this tool.
#   4. the picture is scanned for one-frame ghosts at cuts (tools/ghost_scan.py); the places are listed in the log and in the last line.
# HALDEN_SPEED (1.25), HALDEN_SLOW_FROM (out_back), HALDEN_INTRO_TAP (1.417) as before. Nothing is uploaded.
N="$1"; EDIT="$2"; cd "$(dirname "$0")/.." || exit 1; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python; say() { echo "$(date +%H:%M:%S) $*"; }
[ -n "$N" ] && [ -d "versions/$N/src" ] || { echo "usage: tools/make_cut4.sh <snapshot> [--edit | --resume]"; exit 1; }
mkdir -p out/logs out/video out/share "out/audio_$N/notes"
if [ "$EDIT" = "--edit" ] || { [ "$EDIT" = "--resume" ] && [ -f "versions/${N}x/speed.json" ]; }; then NX=$(/usr/bin/python3 -c "import json; print(json.load(open('versions/${N}x/speed.json'))['name'])" 2>/dev/null); [ -n "$NX" ] || { say "no sped snapshot versions/${N}x"; exit 2; }
else NX=$($PY tools/speed_native.py make "$N" 2> "out/logs/speed_$N.log") || { say "SPEED SNAPSHOT FAILED: $(tail -1 "out/logs/speed_$N.log")"; exit 2; }
  $PY tools/speed_native.py check "$NX" >> "out/logs/speed_$N.log" 2>&1 || { say "SPEED MAP CHECK FAILED: $(tail -1 "out/logs/speed_$N.log")"; exit 2; }; fi
say "sped snapshot versions/$NX ($(tail -2 "out/logs/speed_$N.log" | head -1 | cut -c1-220))"
V="out/video/${NX}_hd_silent.mp4"; MIX="out/audio_$N/halden_mix.wav"
if [ "$EDIT" = "--edit" ]; then [ -f "$V" ] && [ -f "$MIX" ] || { say "picture or mix missing"; exit 2; }
else
  # film.sh brings the farm up by itself when no box of the present image is running: this tool never starts machines (that is the owner's word): it stops instead
  ST=$(tools/rtx/status.sh 2>&1); IMG=$(echo "$ST" | sed -n 's/.*the image as the sources stand now: \([0-9a-f]*\).*/\1/p' | head -1)
  [ -n "$IMG" ] && echo "$ST" | grep "ACTIVE" | grep -v STALE | grep -q "image $IMG" || { say "THE FARM IS NOT UP WITH THE PRESENT IMAGE ($IMG): nothing rendered; this tool does not bring it up"; exit 2; }
  ( for try in 1 2 3; do tools/rtx/film.sh "$NX" "${NX}_hd" --hd --keep >> "out/logs/rtx_${NX}_hd.log" 2>&1 && break
      # (a box that goes away mid-film fails the film; the same command goes on from the pieces that are here. Never while no box of the present image is up: film.sh would start machines)
      [ "$try" = 3 ] && break; /bin/sleep 60; tools/rtx/status.sh 2>&1 | grep "ACTIVE" | grep -v STALE | grep -q "image $IMG" || { echo "$(date +%H:%M:%S) == FILM FAILED: no box of the present image is up; not asked again" >> "out/logs/rtx_${NX}_hd.log"; break; }
    done ) &
  R=$!
  # the sound is built from the snapshot itself, at 1x (the sped snapshot's cut list outside a browser is not the film the sound knows)
  if [ "$EDIT" = "--resume" ] && [ -f "$MIX" ]; then say "the effects mix that exists is kept"
  else HALDEN_NO_SCORE=1 HALDEN_NO_VOICE=1 OUT="out/audio_$N" NOTES="out/audio_$N/notes" tools/sound/build_v11.sh "versions/$N" > "out/logs/sound_$N.log" 2>&1; fi
  find "out/audio_$N" -maxdepth 1 -name 'stem_*.wav' -delete; [ -f "$MIX" ] || { say "NO MIX"; exit 2; }
  wait $R; tail -3 "out/logs/rtx_${NX}_hd.log" | grep -q "== film done" || { say "RENDER FAILED: $(tail -1 "out/logs/rtx_${NX}_hd.log" | cut -c1-200)"; exit 2; }
  say "picture ready"
  tools/par_bands4.sh "$NX" "$V" || { say "BANDS FAILED"; exit 2; }
fi
read -r NF WANT <<< "$(ffprobe -v error -select_streams v:0 -count_packets -show_entries stream=nb_read_packets -of csv=p=0 "$V") $(/usr/bin/python3 -c "import json; print(json.load(open('versions/$NX/speed.json'))['frames'])")"
[ "$NF" = "$WANT" ] || { say "THE PICTURE HAS $NF FRAMES, THE SPED FILM $WANT"; exit 2; }
# the owner's voice: before the body, so its second is the same in both films
I=$($PY tools/v10.py info --root "versions/$N" 2>&1); T0=9.833   # (director, 1 Dec) INTRO B: no cell_intro; the voice at 1.1x (pitch kept) from film 8.333 s, captions at clip s / 1.1
if [ -n "$T0" ]; then TV=$T0; MS=$(/usr/bin/python3 -c "print(int($TV*1000))")
  ffmpeg -hide_banner -loglevel error -y -i "$MIX" -i out/audio_ib/clip_voice_1p1.wav -filter_complex "[0:a]aresample=48000[fx];[1:a]aresample=48000,adelay=$MS|$MS[vo];[fx][vo]amix=inputs=2:duration=first:normalize=0[o]" -map "[o]" -c:a pcm_s24le "out/audio_$N/halden_mix_voice.wav" || { say "VOICE FAILED"; exit 2; }
  MIX="out/audio_$N/halden_mix_voice.wav"; export HALDEN_DUCK="$(/usr/bin/python3 -c "print($TV+1.0)"):$(/usr/bin/python3 -c "print($TV+29.7)")"; say "voice laid from $TV s"; fi
W=$(tools/speed_audio.sh "$NX" "$MIX" "out/audio_$N/halden_mix_sped.wav") || { say "SOUND SPEED FAILED"; exit 2; }
say "sound sped: white at $W s"
A="lab/v11/music/out/halden_mix_with_playlist_two_$NX.wav"
"${HALDEN_MUSIC:-lab/v11/remix/two_pieces_remix.sh}" "out/audio_$N/halden_mix_sped.wav" "$W" "$A" || { say "MUSIC FAILED"; exit 2; }
if [ -n "$T0" ] && [ -f lab/v11/introB/captions_1p1.json ]; then CD="out/rtx/${NX}_caps"; $PY tools/captions.py lab/v11/introB/captions_1p1.json "$TV" "$CD" > /dev/null || { say "CAPTIONS FAILED"; exit 2; }
  IN=""; for f in $(/bin/ls "$CD"/c*.png | sort); do IN="$IN -i $f"; done
  ffmpeg -hide_banner -loglevel error -y -i "$V" $IN -filter_complex "$(/bin/cat "$CD/filter.txt")" -map "$(/bin/cat "$CD/last.txt")" -c:v libx264 -preset fast -crf 14 -pix_fmt yuv420p "out/video/${NX}_hdc_silent.mp4" || { say "CAPTION BURN FAILED"; exit 2; }
  V="out/video/${NX}_hdc_silent.mp4"; say "captions burned"; fi
if [ "$EDIT" != "--edit" ] && [ -d "out/rtx/${NX}_hd/every" ]; then mkdir -p "out/rtx/${NX}_hd/sheets"
  for i in 1 2 3 4; do $PY lab/v11/fix/fightjoin/sheet.py "out/rtx/${NX}_hd/every" $(( (i-1)*2400 )) $(( i*2400-24 )) "out/rtx/${NX}_hd/sheets/one_a_second_$i.jpg" 10 192 24 > /dev/null 2>&1; done; fi
# the head and the end (faults 37 and 14): in the last encode, so the picture is not encoded once more for them
D=$(/usr/bin/python3 -c "print($NF/24)")
if [ "${HALDEN_END:-black}" = "hold" ]; then VF="fade=t=in:st=0:d=$(/usr/bin/python3 -c "print(7/24)")"; AF="atrim=0:$D,apad=whole_dur=$D"; TT="$D"
else VF="fade=t=in:st=0:d=$(/usr/bin/python3 -c "print(7/24)"),fade=t=out:st=$(/usr/bin/python3 -c "print(($NF-8)/24)"):d=$(/usr/bin/python3 -c "print(8/24)"),tpad=stop_mode=add:stop_duration=1:color=black"
  AF="atrim=0:$D,afade=t=out:st=$(/usr/bin/python3 -c "print($D-0.75)"):d=0.75,apad=whole_dur=$(/usr/bin/python3 -c "print($D+1)")"; TT=$(/usr/bin/python3 -c "print($D+1)"); fi
ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$A" -map 0:v -map 1:a -vf "$VF,scale=1280:720" -af "$AF" -t "$TT" -c:v libx265 -preset medium -b:v 520k -maxrate 900k -bufsize 1800k -tag:v hvc1 -pix_fmt yuv420p -c:a aac -b:a 64k -movflags +faststart "out/share/halden_playlist_${NX}_720p_small.mp4" 2>/dev/null
say "small file ready"
ffmpeg -hide_banner -loglevel error -y -i "$V" -i "$A" -map 0:v -map 1:a -vf "$VF" -af "$AF" -t "$TT" -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p -c:a aac -b:a 192k -movflags +faststart "out/share/halden_playlist_${NX}_1080p.mp4" || { say "LAST ENCODE FAILED"; exit 2; }
# the last check (1 Dec, review25): one-frame ghosts at cuts (a frame that is a double exposure of two shots). The page of a sped snapshot keeps every frame's
# shutter inside its set-up (speedmap.js speedGuard); this looks at the PICTURE that came back, every frame against its neighbours (tools/ghost_scan.py). It cannot
# tell a designed flash or strobe from a fault: the places are listed for eyes (out/logs/ghost_<N>x.log), the cut is not thrown away.
$PY tools/ghost_scan.py "out/video/${NX}_hd_silent.mp4" --json "out/logs/ghost_${NX}.json" > "out/logs/ghost_${NX}.log" 2>&1; GH=$?
say "$(tail -1 "out/logs/ghost_${NX}.log")"; [ "$GH" = 0 ] || { say "GHOST SCAN: PLACES TO LOOK AT BEFORE THIS GOES OUT:"; grep "^GHOST" "out/logs/ghost_${NX}.log" | cut -c1-150; }
say "ALL DONE $NX (white at $W s; out/share/halden_playlist_${NX}_1080p.mp4; ghost scan: $([ "$GH" = 0 ] && echo clean || echo "$(grep -c '^GHOST' "out/logs/ghost_${NX}.log") frame(s) to look at, out/logs/ghost_${NX}.log"))"
