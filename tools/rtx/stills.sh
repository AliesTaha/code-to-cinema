#!/bin/bash
# stills.sh: see tools/rtx/rtx.py (its header) and lab/v11/rtx/README.md. Paths are taken as given, relative to where it is called (as tools/render.mjs takes them).
exec /Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python "$(cd "$(dirname "$0")" && pwd)/rtx.py" stills "$@"
