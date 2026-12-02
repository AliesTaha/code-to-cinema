#!/bin/zsh
# build_music.sh: cut the music on a build's cue sheet, remix the build with it, check both. One command for a new cut of the film.
#   tools/music/build_music.sh out/audio_score_r2e [name=r2e] [recordings="/Users/ataha/Downloads/Playlist MP3s"] [out=lab/v11/music/out] [notes=lab/v11/music]
# <build>: a folder written by tools/sound/build_v11.sh with its stems stem_score.wav and stem_pulse.wav kept (stem_voice.wav too, for the check).
# EVERY CUT HAS ITS OWN FILES (round 2: round 1 wrote one music.wav and one CHECK.md for all cuts, and a build on r2j replaced r2e's):
#   <out>/<name>/music.wav, music_cues.json, cut.log      the music alone and what was laid where
#   <out>/halden_mix_with_playlist_<name>.wav (+ .json, _gain.npy)   the film's mix with it in
#   <notes>/CHECK_<name>.md, <notes>/check/<name>/        the proof; <notes>/CHECK.md is a copy of the check run last and says which cut it is
# Anything after the fifth argument goes to playlist_cut.py (e.g. --only B,C,D,E,G,F  --hush empty  --fall-on step); give then a name of its own
# (r2e_noA) so that the variant does not replace the cut's own files.
# (round 4, the owner's ninth and tenth blocks) THE DEFAULT PLAN: no join in any recording, a second or more of nothing between any two, and the ending is November
# played through to the end of the film (no G, no F). `--ending cut` after the fifth argument lays round 3's ending again, for comparison.
# Without the stems (they are deleted to save disk): MUSIC_ONLY=1 tools/music/build_music.sh <a folder with cues_v11.json> <name>   cuts and checks the music alone.
# NO_MAIN=1: <notes>/CHECK.md (the copy of the check run last) is left alone: for a version of a cut, so that it does not take the place of the newest cut's check.
# Exit status: 0 = written and every hard check passed; 2 = written, a check failed (read <notes>/CHECK_<name>.md); 1 = not written.
# A MIX WHOSE CHECK FAILED DOES NOT KEEP THE NAME OF A GOOD ONE (round 3; the picture checker's finding 10 of round 2): it is written as
#   <out>/halden_mix_with_playlist_<name>_CHECK_FAILED.wav (+ .json, _gain.npy), and a mix of that cut that passed earlier is left where it was.
#   The music alone is marked the same way: <out>/<name>/CHECK_FAILED.txt holds the failures (and is removed by the next build that passes).
ROOT=/Users/ataha/Desktop/projects/at/deep-learning/looping/video/halden_world
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
cd "$ROOT" || exit 1
BUILD=${1:?a build folder}; NAME=${2:-$(basename "$BUILD" | sed 's/^audio_//; s/^score_//; s/^music_//')}; REC=${3:-/Users/ataha/Downloads/Playlist MP3s}; OUT=${4:-lab/v11/music/out}; NOTES=${5:-lab/v11/music}
shift 5 2>/dev/null || shift $#
mkdir -p "$OUT/$NAME" "$NOTES" || exit 1
FREE=$(df -g "$OUT" | tail -1 | awk '{print $4}'); [ "$FREE" -lt 2 ] && { echo "build_music: only $FREE GiB free on the disk: a cut and its mix need 0.3. Not started."; exit 1; }
"$PY" -I tools/music/playlist_cut.py "$BUILD/cues_v11.json" "$REC" "$OUT/$NAME" --name "$NAME" "$@" 2>&1 | tee "$OUT/$NAME/cut.log"; [ ${pipestatus[1]} -eq 0 ] || exit 1
MIX="$OUT/halden_mix_with_playlist_$NAME"; TRY="${MIX}_UNCHECKED"
if [ -n "$MUSIC_ONLY" ] || [ ! -f "$BUILD/stem_score.wav" ]; then
  [ -n "$MUSIC_ONLY" ] || echo "build_music: $BUILD has no stem_score.wav: the music alone is cut and checked (build the cut's sound with its stems kept for the remix)"
  "$PY" -I tools/music/music_check.py "$BUILD" "$REC" "$OUT/$NAME" "$NOTES" --name "$NAME" --music-only ${NO_MAIN:+--no-main}; RC=$?
else
  # the mix is written under a name that says it is not checked yet, checked there, and only then given its name
  "$PY" tools/music/remix_music.py "$BUILD" "$OUT/$NAME/music.wav" "$TRY.wav" || { rm -f "$TRY.wav" "$TRY.json" "${TRY}_gain.npy"; exit 1; }
  "$PY" -I tools/music/music_check.py "$BUILD" "$REC" "$OUT/$NAME" "$NOTES" --name "$NAME" --remix "$TRY.wav" --remix-as "$MIX.wav" ${NO_MAIN:+--no-main}; RC=$?
  if [ $RC -eq 0 ]; then
    mv -f "$TRY.wav" "$MIX.wav"; sed 's/_UNCHECKED//g' "$TRY.json" > "$MIX.json" && rm -f "$TRY.json"; mv -f "${TRY}_gain.npy" "${MIX}_gain.npy"; rm -f "${MIX}_CHECK_FAILED.wav" "${MIX}_CHECK_FAILED.json" "${MIX}_CHECK_FAILED_gain.npy"
  else
    mv -f "$TRY.wav" "${MIX}_CHECK_FAILED.wav"; sed 's/_UNCHECKED/_CHECK_FAILED/g' "$TRY.json" > "${MIX}_CHECK_FAILED.json" && rm -f "$TRY.json"; mv -f "${TRY}_gain.npy" "${MIX}_CHECK_FAILED_gain.npy"
    echo "build_music: THE CHECK FAILED: the mix is ${MIX}_CHECK_FAILED.wav, not $MIX.wav$([ -f "$MIX.wav" ] && echo ' (which is an EARLIER mix of this cut, left as it was)'). Read $NOTES/CHECK_$NAME.md"
  fi
fi
if [ $RC -eq 0 ]; then rm -f "$OUT/$NAME/CHECK_FAILED.txt"; else grep -m1 '^\*\*FAILED' "$NOTES/CHECK_$NAME.md" > "$OUT/$NAME/CHECK_FAILED.txt" 2>/dev/null; fi
SZ=$(du -sm lab/v11/music | cut -f1); [ "$SZ" -gt 560 ] && echo "build_music: lab/v11/music is $SZ MB (the brief's limit is 600). What can go: another cut's $OUT/<name>/music.wav (playlist_cut.py writes it again to the same bytes; its md5 is in that folder's music_cues.json)."
exit $RC
