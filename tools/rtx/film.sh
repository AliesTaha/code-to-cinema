#!/bin/bash
# film.sh: ONE FILM, RENDERED ON THE RTX FARM, ENCODED THERE AND BROUGHT BACK. From the project root on the Mac, detached:
#   nohup tools/rtx/film.sh <snapshot> <tag> --rough > out/logs/rtx_<tag>.log 2>&1 &!      1920x1080, 16 samples, words bare
#   nohup tools/rtx/film.sh <snapshot> <tag> --hd    > out/logs/rtx_<tag>.log 2>&1 &!      1920x1080, each shot's own samples
#   nohup tools/rtx/film.sh <snapshot> <tag> --uhd   > out/logs/rtx_<tag>.log 2>&1 &!      3840x2160, each shot's own samples: THE FINAL
# Options: --audio <wav>   --only shot,shot   --from-film a --to-film b (film frames)   --keep (leave the farm up afterwards)   --cards 8|16 (if it has to bring the farm up)
#          --per-gpu N (browsers on each card)   --piece N (frames per encoded piece, 240)   --restart (throw this tag's pieces away)   --crf-uhd 16
# The last line is "== film done HH:MM:SS: ..." or "== FILM FAILED: ...". Everything else: lab/v11/rtx/README.md.
cd "$(dirname "$0")/../.." || exit 1
[ $# -ge 2 ] || { sed -n '2,8p' "$0"; exit 1; }
exec caffeinate -i /Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python tools/rtx/rtx.py film "$@"
