#!/bin/bash
# status.sh: see tools/rtx/rtx.py (its header) and lab/v11/rtx/README.md. Run from anywhere; it works in the project root.
cd "$(dirname "$0")/../.." || exit 1
exec /Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python tools/rtx/rtx.py status "$@"
