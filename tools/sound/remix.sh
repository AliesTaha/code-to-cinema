#!/bin/bash
# remix.sh: export the film's real cue sheet from the page (every key, pen stroke, footstep and event at its true time) and rebuild the soundtrack from it.
# Usage: tools/sound/remix.sh [root=.]     (root = the folder whose index.html is the film to read: . or versions/vNN)
cd "$(dirname "$0")/../.." || exit 1
ROOT=${1:-.}; PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
node "$ROOT/tools/render.mjs" eval --q "draft=1&no=hall,floor,tele,crowd,fog,dust,field,env,vault" --timeout 600 --js "window.__film.cues()" > out/audio/_cues_raw.txt 2>&1
$PY - <<'PYEOF' || exit 1
import json
raw = open('out/audio/_cues_raw.txt').read(); i = raw.index('\n{\n')
d = json.loads(raw[i:]); json.dump(d, open('data/cues.json', 'w'), indent=1); print('cues:', d['duration'], 's,', len(d['events']), 'events,', len(d['spans']), 'spans')
PYEOF
$PY tools/sound/make_sound.py --cues data/cues.json 2>&1 | tail -4
ffprobe -v error -show_entries format=duration -of default=nw=1 out/audio/halden_mix.wav
