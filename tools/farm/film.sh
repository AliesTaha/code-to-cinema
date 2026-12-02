#!/bin/bash
# film.sh: ONE FILM, RENDERED ON ALL THE FARM'S NODES AT ONCE. Run it from the project root on the Mac, detached:
#
#   nohup tools/farm/film.sh <snapshot> <tag> --rough > out/logs/film_<tag>.log 2>&1 &!     1920x1080, 16 samples, words bare: the rough cut the owner watches
#   nohup tools/farm/film.sh <snapshot> <tag> --hd    > out/logs/film_<tag>.log 2>&1 &!     1920x1080, each shot's own samples
#   nohup tools/farm/film.sh <snapshot> <tag> --uhd   > out/logs/film_<tag>.log 2>&1 &!     3840x2160, each shot's own samples: THE FINAL
#
# It finds the farm's nodes that are up (lab/v11/farm/node.env, node<N>/node.env) and the GPUs that are free on each, pushes the snapshot to all of them, checks
# that all hold the same source and are alike (browser, driver, fonts), and renders: one browser per free GPU on every node, all drawing their frames in small
# pieces from ONE pool on the head node, all sending their finished frames to ONE store there over the cluster's own network. Then, on the head: every frame is
# accounted for, tools/v10.py assembles the film's frames, black frames are looked for, the film is encoded; the files come back here and --audio adds the sound.
# The last line is  "== film done HH:MM:SS: ..."  or  "== FILM FAILED: ...";  exit status 0 only if every frame is there and nothing is wrong.
# A summary is written to out/logs/film_<tag>_summary.json; the head's and the drivers' logs come back as out/logs/film_<tag>_head.log, film_<tag>_n<N>_drive.log.
#
# It can be started again at any time: a render of the same tag that is still going on the nodes is followed, not started twice; after a stop or a crash the
# frames already in the store are kept and only the others are rendered. The Mac is not in the path of the frames: it may sleep, the render goes on.
#
# What comes back (the picture is encoded once, on the head; with --audio <mix.wav> the sound is laid beside it here, without encoding the picture again):
#   --rough   out/preview_v11/<tag>_rough.mp4            H.264 CRF 20 (tools/rough_v11.sh)                 and <tag>_small.mp4
#   --hd      out/video/<tag>.mp4, <tag>_web.mp4         H.264 High 4.1 CRF 15 / CRF 21 (tools/encode_v11.sh) and <tag>_small.mp4
#   --uhd     out/video/<tag>_uhd.mp4                    3840x2160 H.264 High 5.1 CRF 16
#             out/video/<tag>_uhd1080.mp4                1920x1080 made from the 4K frames (Lanczos), CRF 15  and <tag>_small.mp4
#   <tag>_small.mp4 is the copy for the owner's phone: 1280x720, two passes, sized to stay under 30 MiB with its sound.
#   Without --audio the names end in _silent.mp4. The frames stay on the head node (.../halden_farm/multi/view/out/frames/<tag>_plates, <tag>_words,
#   final_<tag>); --pull frames brings them into out/frames/ here if the disk allows (10 GiB must stay free), --pull none brings nothing.
#
# Options:
#   --audio <wav>          the mix to lay beside the picture
#   --nodes 2,3            only these nodes (default: every node that answers)          --head 2      which node holds the pool and the store (default: the first)
#   --gpus "1=1-7;2=0-7"   which GPUs on which node. DEFAULT: every GPU with NO MEMORY IN USE, so a farm other work is running on gives few GPUs or none;
#   --all-gpus             takes every GPU and shares the busy ones (both renders slow down)      --max-gpus N   at most N GPUs a node
#   --per-gpu 2            browsers on each GPU (default 1; measured at 4K: two give nothing more)
#   --only shot,shot | --seg 3,4 | --from-film a --to-film b | --ranges a-b,c-d | --sample N[:K]     a part of the film (film frames; --sample: every Nth second)
#   --frames 120,455 [--png]   exactly these page frames, no film (control frames)
#   --w --h --spp --q --piece --encode rough|hd|uhd|none      the settings one by one (they replace those of --rough / --hd / --uhd)
#   --mix                  tools/full_v11.sh's mix instead of full samples everywhere: the set pieces at each shot's samples, the rest at three quarters
#   --restart              move this tag's frames on the nodes aside and render everything again        --no-push   the nodes already hold the snapshot
#   --stop | --status      stop / show what is running of this tag on the nodes (give the snapshot and the tag as usual)
# The pool and the store can be tested without a farm:  node tools/farm/multi/test_head.mjs
# Everything else: lab/v11/farm/multi/README.md. The work is tools/farm/multi/film.py (this side) and tools/farm/multi/node/ (on the nodes).
cd "$(dirname "$0")/../.." || exit 1
[ $# -ge 2 ] || { sed -n '2,8p' "$0"; exit 1; }
exec caffeinate -i /Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python tools/farm/multi/film.py "$@"
