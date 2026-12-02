#!/bin/bash
# build_v10.sh: the whole v10 soundtrack in one command. The film is cut from a list (src/film/story.js EDL) and has scenes outside
#   the story clock; this reads the film AS IT IS NOW and makes the cue sheet in film time, the mix, the stems, and a check of them.
#
# Usage: tools/sound/build_v10.sh [root=.]        root = the folder whose index.html is the film to read: . or versions/vNN
#   -> out/audio_v10/cues_v10.json     the cue sheet in FILM time (src/film/cues.js: the page's own sheet cut by the EDL, plus the new scenes' cues)
#      out/audio_v10/halden_mix.wav    stereo, 48 kHz, 24 bit, exactly story.js FILM_DURATION long
#      out/audio_v10/stem_<layer>.wav  one per layer (they sum to the mix), halden_mix.json (levels), _cues_raw.txt (what the page printed), _mix.log
#      lab/v10/sound/check_v10.md      every figure measured: the cue sheet against the cut list, length, loudness, true peak, each new cue
#                                      in the mix, cue against picture; check_v10.json; plots/*.png; and out/audio_v10/inspect/report.txt
#   Nothing is hard-coded: run it again whenever the cut list or a scene changes. It takes about a minute.
#
# Environment:  OUT=out/audio_v10   where the audio goes          NOTES=lab/v10/sound   where the check goes
#               LUFS=-16 TP=-1.5    loudness and true-peak target (v09's delivered mix: -16.0 LUFS, -1.5 dBTP so that the AAC stays under -1)
#               QUERY=""            extra query for the page (e.g. draft=1)      NOCHECK=1 / NOPLOTS=1   skip the check / its pictures
#               KEEP_CACHE=1        keep the rendered layers (OUT/.cache, 1.6 GB) for tools/sound/make_sound.py --mix-only / --layers
# Exit status: 0 = built and every hard check passed; 2 = built, a check failed (read check_v10.md); 1 = not built.
#
# The cue sheet comes from one headless Chrome (node <root>/tools/render.mjs eval, about 10 s). Other jobs render on the same GPU and
# edit the same source: if a source file does not parse at the moment (somebody is saving it) or the page does not come up, this
# waits and tries again, three times, rather than hang; and it never runs twice at once (a lock in OUT).
#
# WHICH cues.js. The sheet is made by THIS tree's src/film/cues.js, whatever <root> is: a snapshot keeps the cues.js of the hour it was
# made (versions/v10, v10s1 and v10b have the one from before the footfalls were read off the rigs), and the sound of an old snapshot
# should not bring an old fault back. When <root>'s own copy is this tree's, the page is read with <root>/tools/render.mjs as before;
# when it differs, or <root> has none, with tools/sound/cue_page.mjs, which serves <root> with this tree's cues.js in its place (it
# says so). OWN_CUES=1 uses <root>'s own copy regardless.
cd "$(dirname "$0")/../.." || exit 1
ROOT=${1:-.}; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
OUT=${OUT:-out/audio_v10}; NOTES=${NOTES:-lab/v10/sound}; LUFS=${LUFS:--16}; TP=${TP:--1.5}
[ -f "$ROOT/index.html" ] || { echo "build_v10: no film at '$ROOT' (index.html)"; exit 1; }
[ -f src/film/cues.js ] || { echo "build_v10: this tree's src/film/cues.js is missing"; exit 1; }
# the page is read with <root>'s own render.mjs when <root> has this tree's cues.js, else with cue_page.mjs (this tree's cues.js served in its place)
if [ -f "$ROOT/tools/render.mjs" ] && [ -f "$ROOT/src/film/cues.js" ] && { [ -n "$OWN_CUES" ] || cmp -s "$ROOT/src/film/cues.js" src/film/cues.js; }; then PAGE=own
else PAGE=served; [ -f "$ROOT/src/film/cues.js" ] && echo "build_v10: $ROOT/src/film/cues.js is not this tree's: its page is read with this tree's cues.js (tools/sound/cue_page.mjs)" || echo "build_v10: $ROOT has no src/film/cues.js: its page is read with this tree's (tools/sound/cue_page.mjs)"; fi
mkdir -p "$OUT" "$NOTES"
if ! mkdir "$OUT/.lock" 2>/dev/null; then echo "build_v10: another build is running in $OUT (remove $OUT/.lock if that is not so)"; exit 1; fi
trap 'rmdir "$OUT/.lock" 2>/dev/null' EXIT
pause() { $PY -c "import time; time.sleep($1)"; }

# ---- 1. the cue sheet, from the film page
ok=0
for try in 1 2 3; do
  bad=""; for f in "$ROOT"/src/*/*.js; do node --check "$f" 2>/dev/null || bad="$bad $f"; done
  if [ -n "$bad" ]; then echo "build_v10: does not parse right now:$bad (try $try of 3)"; pause 20; continue; fi
  echo "== cue sheet from $ROOT/index.html  $(date +%H:%M:%S)"
  if [ $PAGE = own ]; then node "$ROOT/tools/render.mjs" eval --w 640 --h 360 --timeout 300 ${QUERY:+--q "$QUERY"} --js "import('/src/film/cues.js').then(m => m.sheet())" > "$OUT/_cues_raw.txt" 2>&1; rc=$?
  else node tools/sound/cue_page.mjs "$ROOT" --w 640 --h 360 --timeout 300 ${QUERY:+--q "$QUERY"} > "$OUT/_cues_raw.txt" 2>&1; rc=$?; fi
  if [ $rc -eq 0 ] && $PY - "$OUT/_cues_raw.txt" "$OUT/cues_v10.json" <<'PYEOF'
import json, sys
raw = open(sys.argv[1]).read(); i = raw.rfind('\n{\n')
if i < 0: sys.exit('no JSON in what the page printed')
d = json.loads(raw[i:])
if not isinstance(d, dict) or not d.get('events') or not d.get('duration'): sys.exit('what the page returned is not a cue sheet')
json.dump(d, open(sys.argv[2], 'w'), indent=1)
by = {}
for e in d['events']: by[e['type']] = by.get(e['type'], 0) + 1
print('cues: %.4f s, %d events, %d spans, %d scenes outside the story clock' % (d['duration'], len(d['events']), len(d['spans']), len(d.get('scenes') or [])))
print('      ' + ', '.join('%d %s' % (v, k) for k, v in sorted(by.items(), key=lambda kv: -kv[1])))
for n in d.get('notes') or []: print('      note: ' + n)
PYEOF
  then ok=1; break; fi
  echo "build_v10: the page gave no cue sheet (exit $rc, try $try of 3):"; grep -E "^\[page:(ERROR|error)|^\[render:ERROR|^\[page:pageerror" "$OUT/_cues_raw.txt" | grep -v "favicon\|404 (Not Found)" | cut -c1-300 | head -8
  pause 20
done
[ $ok -eq 1 ] || { echo "build_v10: no cue sheet after three tries; see $OUT/_cues_raw.txt"; exit 1; }
# the sheet's length is the cut list's (read again, straight from the source, without the page)
node --input-type=module -e "const s = await import(process.argv[1] + '/src/film/story.js'); console.log(s.FILM_DURATION)" "$(cd "$ROOT" && pwd)" > "$OUT/.film_duration" 2>/dev/null
$PY - "$OUT/cues_v10.json" "$OUT/.film_duration" <<'PYEOF' || { rm -f "$OUT/.film_duration"; exit 1; }
import json, sys
d = json.load(open(sys.argv[1])); s = open(sys.argv[2]).read().strip()
if not s: print('      (story.js could not be read outside the page: the length is the page\'s own)')
elif abs(float(s) - d['duration']) > 1e-6: sys.exit('build_v10: the cue sheet is %.4f s long but story.js FILM_DURATION is now %s: the cut list changed while this ran; run it again' % (d['duration'], s))
else: print('      = story.js FILM_DURATION, %d frames at %g fps' % (round(d['duration'] * d.get('fps', 24)), d.get('fps', 24)))
PYEOF
rm -f "$OUT/.film_duration"

# ---- 2. the mix and the stems
echo "== mix  $(date +%H:%M:%S)"
$PY tools/sound/make_sound.py --cues "$OUT/cues_v10.json" --out "$OUT" --lufs "$LUFS" --true-peak "$TP" ${KEEP_CACHE:+--keep-cache} > "$OUT/_mix.log" 2>&1; rc=$?
grep -v "^  [a-z]* .* peak .* rms" "$OUT/_mix.log"
[ $rc -eq 0 ] && [ -f "$OUT/halden_mix.wav" ] || { echo "build_v10: make_sound.py failed (exit $rc): the mix in $OUT, if there is one, is an OLDER one; see $OUT/_mix.log"; exit 1; }
ffprobe -v error -show_entries stream=codec_name,sample_rate,channels,duration -of csv=p=0 "$OUT/halden_mix.wav" 2>/dev/null | sed 's/^/      file: /'

# ---- 3. the check
[ -n "$NOCHECK" ] && exit 0
echo "== check  $(date +%H:%M:%S)"
$PY tools/sound/check_v10.py --dir "$OUT" --cues "$OUT/cues_v10.json" --out "$NOTES" --lufs "$LUFS" --true-peak "$TP" ${NOPLOTS:+--no-plots} > "$NOTES/check_v10.log" 2>&1; rc=$?
$PY tools/sound/inspect.py --dir "$OUT" --cues "$OUT/cues_v10.json" --only tables > /dev/null 2>&1      # the older tool's level tables, by section and by stem: OUT/inspect/report.txt
sed -n '/^## Result/,$p' "$NOTES/check_v10.md" 2>/dev/null | sed '/^$/d' | cut -c1-600
echo "      $NOTES/check_v10.md  (tables), check_v10.json, plots/;  $OUT/inspect/report.txt  (levels by section and by stem)"
[ $rc -eq 0 ] || exit 2
