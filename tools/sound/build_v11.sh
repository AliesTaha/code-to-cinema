#!/bin/bash
# build_v11.sh: the whole v11 soundtrack in one command. It reads the film AS IT IS NOW (one headless Chrome, once) and writes the
# cue sheet in film time, the mix, the stems, and a check of them by measurement.
#
# Usage: tools/sound/build_v11.sh [root=.]        root = the folder whose index.html is the film to read: . or versions/vNN
#   (OUT is out/audio_v11c since round three, 30 Nov, and the check goes to lab/v11/sound3: read `out/audio_v11c` and `lab/v11/sound3` for `out/audio_v11` and
#    `lab/v11/sound` in what follows. The hand-overs: lab/v11/sound/README.md, lab/v11/sound2/README.md, lab/v11/sound3/README.md (the last says what changed last).
#    A BUILD WRITES 4.6 GB (29 stems of 140 MB and, while it mixes, as much again): look at the disk first, and delete the stems you do not need afterwards
#    (the composer's and the music editor's tools need stem_score.wav, stem_pulse.wav and stem_voice.wav; the check needs them all while it runs).)
#   -> out/audio_v11/cues_v11.json     the cue sheet in FILM time (src/film/cues.js: the page's own sheet cut by the EDL, the scenes outside
#                                      the story clock, and everything of v11: screen, files, hall, pen, the coming, the places, the memories,
#                                      the loudspeaker)
#      out/audio_v11/probe_v11.json    what the PICTURE does and when, read off the film by another way (tools/sound/probe_v11.js), in a second
#                                      page load after the mix is written: the check holds every cue against it
#      out/audio_v11/halden_mix.wav    stereo, 48 kHz, 24 bit, exactly story.js FILM_DURATION long
#      out/audio_v11/stem_<layer>.wav  one per layer (they sum to the mix), halden_mix.json (levels), _page_raw.txt (what the page printed), _mix.log
#      lab/v11/sound/CHECK.md          the check: the sheet against the picture, each kind of sound against its cue, levels, length, the
#                                      loudspeaker's lines against the rest of the mix; CHECK.json; and out/audio_v11/inspect/report.txt
#   Nothing is hard-coded: run it again whenever the cut list or a scene changes. Two to four minutes.
#
# Environment:  OUT=out/audio_v11c  where the audio goes          NOTES=lab/v11/sound3  where the check goes
#               LUFS=-16 TP=-1.5    loudness and true-peak target (as v09 and v10 were delivered: the AAC then stays under -1 dBTP)
#               QUERY=""            extra query for the page (e.g. draft=1)      NOCHECK=1   skip the check
#               KEEP_CACHE=1        keep the rendered layers (OUT/.cache, 2.7 GB) for tools/sound/make_sound.py --mix-only / --layers
#               ASR=1               the check also asks lab/v11/voice's three speech recognisers what they hear of each loudspeaker line in the
#                                   finished mix (lab/v11/voice/check_mix.py; some minutes on the CPU)
# Exit status: 0 = built and every hard check passed; 2 = built, a check failed (read CHECK.md); 1 = not built.
#
# Other jobs render on the same GPU and edit the same source: if a source file does not parse at the moment (somebody is saving it) or the
# page does not come up, this waits and tries again, three times, rather than hang; and it never runs twice at once (a lock in OUT).
# The page is always served by tools/sound/cue_page.mjs with THIS tree's src/film/cues.js and tools/sound/probe_v11.js, whatever <root> is
# (a snapshot keeps the cues.js of the hour it was made).
#
# THE LOUDSPEAKER. Its lines are lab/v11/voice's files (lab/v11/voice/out/*.wav); tools/sound/hs_voice.py and hs_new.py are that piece's
# two modules, taken in as its README says. If the piece's own copies have changed since, this says so and goes on with the copies it has
# (taking a new copy is a decision: cp lab/v11/voice/hs_voice.py lab/v11/voice/hs_new.py tools/sound/, then build and read CHECK.md).
cd "$(dirname "$0")/../.." || exit 1
ROOT=${1:-.}; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
# (round two, 29 Nov: the sound goes to out/audio_v11b and its check to lab/v11/sound2. out/audio_v11 and lab/v11/sound/CHECK.md are the FIRST round's, of the film
#  as it was before the owner's sixth block re-made it: they are kept as they are, and this no longer writes there unless told to)
# (round three, 30 Nov: out/audio_v11c and lab/v11/sound3 by default: lab/v11/sound2/CHECK.md is the second round's record, of the film before the eighth block)
OUT=${OUT:-out/audio_v11c}; NOTES=${NOTES:-lab/v11/sound3}; LUFS=${LUFS:--16}; TP=${TP:--1.5}
[ -f "$ROOT/index.html" ] || { echo "build_v11: no film at '$ROOT' (index.html)"; exit 1; }
[ -f src/film/cues.js ] || { echo "build_v11: this tree's src/film/cues.js is missing"; exit 1; }
case "$OUT" in out/audio|out/audio/|out/audio_v07*|out/audio_v10*) echo "build_v11: '$OUT' holds an older version's sound and is not written here"; exit 1;; esac
mkdir -p "$OUT" "$NOTES"
if ! mkdir "$OUT/.lock" 2>/dev/null; then echo "build_v11: another build is running in $OUT (remove $OUT/.lock if that is not so)"; exit 1; fi
trap 'rmdir "$OUT/.lock" 2>/dev/null' EXIT
pause() { $PY -c "import time; time.sleep($1)"; }
for f in hs_voice.py hs_new.py; do
  if [ ! -f "tools/sound/$f" ]; then echo "build_v11: tools/sound/$f is missing (lab/v11/voice's module)$([ $f = hs_voice.py ] && echo ': the loudspeaker will not be in the mix')"
  elif [ -f "lab/v11/voice/$f" ] && ! cmp -s "lab/v11/voice/$f" "tools/sound/$f"; then echo "build_v11: lab/v11/voice/$f has changed since it was taken into tools/sound (this build uses the copy in tools/sound)"; fi
done

# (the loudspeaker's table of files and its README are served from THIS tree whatever <root> is: a snapshot has no lab/ of its own)
VOICE=(); [ -f lab/v11/voice/README.md ] && [ -f lab/v11/voice/out/voices.json ] && VOICE=(--serve /lab/v11/voice/README.md=lab/v11/voice/README.md --serve /lab/v11/voice/out/voices.json=lab/v11/voice/out/voices.json)

# ---- 1. the cue sheet, from the film page
ok=0
for try in 1 2 3; do
  bad=""; for f in "$ROOT"/src/*/*.js src/film/cues.js; do node --check "$f" 2>/dev/null || bad="$bad $f"; done
  if [ -n "$bad" ]; then echo "build_v11: does not parse right now:$bad (try $try of 3)"; pause 20; continue; fi
  echo "== cue sheet from $ROOT/index.html  $(date +%H:%M:%S)"
  node tools/sound/cue_page.mjs "$ROOT" --w 320 --h 180 --timeout 300 ${QUERY:+--q "$QUERY"} "${VOICE[@]}" > "$OUT/_page_raw.txt" 2>&1; rc=$?
  if [ $rc -eq 0 ] && $PY - "$OUT/_page_raw.txt" "$OUT/cues_v11.json" <<'PYEOF'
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
  echo "build_v11: the page gave no cue sheet (exit $rc, try $try of 3):"; grep -E "^\[page:(ERROR|error)|^\[render:ERROR|^\[page:pageerror" "$OUT/_page_raw.txt" | grep -v "favicon\|404 (Not Found)" | cut -c1-300 | head -8
  pause 20
done
[ $ok -eq 1 ] || { echo "build_v11: no cue sheet after three tries; see $OUT/_page_raw.txt"; exit 1; }
# the sheet's length is the cut list's (read again, straight from the source, without the page)
node --input-type=module -e "const s = await import(process.argv[1] + '/src/film/story.js'); console.log(s.FILM_DURATION)" "$(cd "$ROOT" && pwd)" > "$OUT/.film_duration" 2>/dev/null
$PY - "$OUT/cues_v11.json" "$OUT/.film_duration" <<'PYEOF' || { rm -f "$OUT/.film_duration"; exit 1; }
import json, sys
d = json.load(open(sys.argv[1])); s = open(sys.argv[2]).read().strip()
if not s: print('      (story.js could not be read outside the page: the length is the page\'s own)')
elif abs(float(s) - d['duration']) > 1e-6: sys.exit('build_v11: the cue sheet is %.4f s long but story.js FILM_DURATION is now %s: the cut list changed while this ran; run it again' % (d['duration'], s))
else: print('      = story.js FILM_DURATION, %d frames at %g fps' % (round(d['duration'] * d.get('fps', 24)), d.get('fps', 24)))
PYEOF
rm -f "$OUT/.film_duration"

# ---- 1b. sound3 (1 Dec): intro B (the flight, the train, the board, the hologram, the burst, the arm, the window) and the ending's new instants: cues that
#          src/film/cues.js does not know, keyed to the cut list's shots, the insert's frame, the hologram's clock and the fall's scene frames (tools/sound/sound3_cues.py;
#          the sounds: tools/sound/hs_sound3.py; lab/v11/sound3/README.md). HALDEN_NO_SOUND3=1 leaves them out: the sheet and the mix are then as before.
if [ -z "$HALDEN_NO_SOUND3" ]; then $PY tools/sound/sound3_cues.py "$OUT/cues_v11.json" || echo "build_v11: sound3_cues.py failed: the intro and the ending's new instants are NOT in this mix"; fi

# ---- 2. the mix and the stems
echo "== mix  $(date +%H:%M:%S)"
# (a stem of an earlier build whose layer this film no longer has would lie beside the new ones, as long as the OLD film: every stem this run does not write is
#  removed once the mix is made. On 29 Nov 22:45 the daylight scene left the cut, its stem stayed, and the check stopped on it)
touch "$OUT/.mix_started"
$PY tools/sound/make_sound.py --cues "$OUT/cues_v11.json" --out "$OUT" --lufs "$LUFS" --true-peak "$TP" ${KEEP_CACHE:+--keep-cache} > "$OUT/_mix.log" 2>&1; rc=$?
grep -v "^  [a-z0-9]* .* peak .* rms" "$OUT/_mix.log"
[ $rc -eq 0 ] && [ -f "$OUT/halden_mix.wav" ] || { rm -f "$OUT/.mix_started"; echo "build_v11: make_sound.py failed (exit $rc): the mix in $OUT, if there is one, is an OLDER one; see $OUT/_mix.log"; exit 1; }
find "$OUT" -maxdepth 1 -name 'stem_*.wav' ! -newer "$OUT/.mix_started" -print -delete | sed 's/^/      removed a stem of an earlier build: /'; rm -f "$OUT/.mix_started"
ffprobe -v error -show_entries stream=codec_name,sample_rate,channels,duration -of csv=p=0 "$OUT/halden_mix.wav" 2>/dev/null | sed 's/^/      file: /'

# ---- 3. the picture's own events, read by another way (a page load of its own: if it fails the sound is built all the same, and the check says what it could not hold against the picture)
[ -n "$NOCHECK" ] && exit 0
rm -f "$OUT/probe_v11.json"
if node --check tools/sound/probe_v11.js 2>/dev/null; then
  echo "== probe of the picture  $(date +%H:%M:%S)"
  node tools/sound/cue_page.mjs "$ROOT" --w 320 --h 180 --timeout 420 ${QUERY:+--q "$QUERY"} --serve /tools/sound/probe_v11.js=tools/sound/probe_v11.js --js "import('/tools/sound/probe_v11.js').then(m => m.probe())" > "$OUT/_probe_raw.txt" 2>&1
  $PY - "$OUT/_probe_raw.txt" "$OUT/probe_v11.json" "$OUT/cues_v11.json" <<'PYEOF' || echo "      the probe gave nothing (see $OUT/_probe_raw.txt): the check goes on without it"
import json, sys
raw = open(sys.argv[1]).read(); i = raw.rfind('\n{\n')
if i < 0: sys.exit(1)
pr = json.loads(raw[i:]); d = json.load(open(sys.argv[3]))
if not isinstance(pr, dict) or not pr.get('rows'): sys.exit(1)
pk = {}
for r in pr['rows']: pk[r['kind']] = pk.get(r['kind'], 0) + 1
same = abs(pr.get('duration', -1) - d['duration']) < 1e-6 and json.dumps(pr.get('edl')) == json.dumps(d.get('edl'))
pr['same_film'] = same; json.dump(pr, open(sys.argv[2], 'w'), indent=1)
print('probe: ' + ', '.join('%d %s' % (v, k) for k, v in sorted(pk.items(), key=lambda kv: -kv[1])) + ('' if same else '   (THE CUT LIST CHANGED between the cue sheet and the probe: run the build again)'))
for n in pr.get('notes') or []: print('      probe note: ' + n)
PYEOF
fi

# ---- 4. the check
echo "== check  $(date +%H:%M:%S)"
# (the last build's verdict is taken away first: if the check stops half way, nothing here may read as a result)
rm -f "$NOTES/CHECK.md" "$NOTES/CHECK.json"
$PY tools/sound/check_v11.py --dir "$OUT" --cues "$OUT/cues_v11.json" $([ -f "$OUT/probe_v11.json" ] && echo --probe "$OUT/probe_v11.json") --out "$NOTES" --lufs "$LUFS" --true-peak "$TP" ${ASR:+--asr} > "$NOTES/CHECK.log" 2>&1; rc=$?
$PY tools/sound/inspect.py --dir "$OUT" --cues "$OUT/cues_v11.json" --only tables > /dev/null 2>&1      # level tables by section and by stem: OUT/inspect/report.txt
[ -f "$NOTES/CHECK.md" ] || { echo "build_v11: THE CHECK DID NOT FINISH (exit $rc): the mix is written, but nothing about it is verified. See $NOTES/CHECK.log:"; tail -4 "$NOTES/CHECK.log" | cut -c1-300; exit 2; }
sed -n '/^## Result/,$p' "$NOTES/CHECK.md" 2>/dev/null | sed '/^$/d' | cut -c1-900
echo "      $NOTES/CHECK.md  (tables), CHECK.json;  $OUT/inspect/report.txt  (levels by section and by stem)"
[ $rc -eq 0 ] || exit 2
