#!/bin/bash
# regress_v11.sh: do the sound tools still give v09 and v10 what they gave?
#
#   tools/sound/regress_v11.sh <tag> [sheet]
#
#   1. make_sound.py on out/audio/cues_v09.json      -> the mix and 14 stems must be byte for byte out/audio_v07's
#   2. make_sound.py on out/audio_v10/cues_v10.json  -> the mix and 19 stems must be byte for byte out/audio_v10's
#   3. (with the word "sheet") the cue sheet of versions/v10 read again with THIS tree's src/film/cues.js (one headless Chrome,
#      tools/sound/cue_page.mjs) -> its events, spans, scenes, dropped and walks must be those of out/audio_v10/cues_v10.json
#      (the file the v10 film's sound was built from). `notes` and `picture` are words: compared and reported, not required.
#
# Nothing under out/audio, out/audio_v07 or out/audio_v10 is written: everything goes to lab/v11/sound/regress/<tag>_*/ and the
# WAV files made there are deleted again once they have been compared (they are 2 GB). The log is lab/v11/sound/regress/<tag>.log;
# its last line is "REGRESSION <tag>: PASS" or "... FAIL". Exit status 0 = pass.
cd "$(dirname "$0")/../.." || exit 1
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
TAG=${1:?usage: regress_v11.sh <tag> [sheet]}; SHEET=$2; R=lab/v11/sound/regress; mkdir -p "$R"; LOG="$R/$TAG.log"; : > "$LOG"
say() { echo "$@" | tee -a "$LOG"; }
fail=0
one() {      # name, cue file, reference folder
  local name=$1 cues=$2 ref=$3 out="$R/${TAG}_$1" n=0 bad=0
  rm -rf "$out"; mkdir -p "$out"
  say "== $name: make_sound.py --cues $cues  $(date +%H:%M:%S)"
  $PY tools/sound/make_sound.py --cues "$cues" --out "$out" --true-peak -1.5 > "$out/_mix.log" 2>&1 || { say "   make_sound.py FAILED (see $out/_mix.log)"; fail=1; return; }
  tail -2 "$out/_mix.log" | sed 's/^/   /' | tee -a "$LOG"
  for f in "$ref"/halden_mix.wav "$ref"/stem_*.wav; do
    b=$(basename "$f"); n=$((n + 1))
    if [ ! -f "$out/$b" ]; then say "   MISSING $b"; bad=$((bad + 1)); elif ! cmp -s "$f" "$out/$b"; then say "   DIFFERS $b"; bad=$((bad + 1)); fi
  done
  for f in "$out"/stem_*.wav; do b=$(basename "$f"); [ -f "$ref/$b" ] || { say "   EXTRA   $b (not in $ref)"; bad=$((bad + 1)); }; done
  say "   $name: $((n - bad)) of $n files identical to $ref"
  [ $bad -eq 0 ] || fail=1
  rm -f "$out"/*.wav; rm -rf "$out/.cache"
}
one v09 out/audio/cues_v09.json out/audio_v07
one v10 out/audio_v10/cues_v10.json out/audio_v10
if [ "$SHEET" = sheet ]; then
  out="$R/${TAG}_sheet"; rm -rf "$out"; mkdir -p "$out"
  say "== cue sheet of versions/v10 with this tree's cues.js  $(date +%H:%M:%S)"
  ok=0
  for try in 1 2 3; do
    node tools/sound/cue_page.mjs versions/v10 --w 640 --h 360 --timeout 420 > "$out/_cues_raw.txt" 2>&1 && { ok=1; break; }
    say "   the page gave no sheet (try $try of 3)"; $PY -c "import time; time.sleep(20)"
  done
  if [ $ok -eq 1 ]; then
    $PY - "$out/_cues_raw.txt" out/audio_v10/cues_v10.json "$out/cues_v10.json" <<'PYEOF' | tee -a "$LOG"
import json, sys
raw = open(sys.argv[1]).read(); i = raw.rfind('\n{\n'); new = json.loads(raw[i:]); old = json.load(open(sys.argv[2])); json.dump(new, open(sys.argv[3], 'w'), indent=1)
bad = 0
for k in ('duration', 'fps', 'edl', 'events', 'spans', 'scenes', 'shots', 'dropped', 'walks', 'contacts'):
    same = json.dumps(new.get(k), sort_keys=True) == json.dumps(old.get(k), sort_keys=True)
    n = lambda v: len(v) if isinstance(v, (list, dict)) else v
    print('   %-9s %s  (%s now, %s then)' % (k, 'identical' if same else 'DIFFERS', n(new.get(k)), n(old.get(k))))
    if not same:
        bad += 1
        if isinstance(new.get(k), list) and isinstance(old.get(k), list):
            a = [json.dumps(x, sort_keys=True) for x in new[k]]; b = [json.dumps(x, sort_keys=True) for x in old[k]]
            for x in [x for x in a if x not in b][:6]: print('      only now : ' + x[:260])
            for x in [x for x in b if x not in a][:6]: print('      only then: ' + x[:260])
for k in ('notes', 'picture'):
    same = json.dumps(new.get(k), sort_keys=True) == json.dumps(old.get(k), sort_keys=True)
    print('   %-9s %s  (words: reported, not required)' % (k, 'identical' if same else 'differs'))
print('   SHEET ' + ('PASS' if not bad else 'FAIL'))
sys.exit(1 if bad else 0)
PYEOF
    [ ${PIPESTATUS[0]} -eq 0 ] || fail=1
  else say "   no cue sheet after three tries (see $out/_cues_raw.txt)"; fail=1; fi
fi
[ $fail -eq 0 ] && say "REGRESSION $TAG: PASS" || say "REGRESSION $TAG: FAIL"
exit $fail
