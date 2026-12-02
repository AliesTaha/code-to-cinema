# menv.sh: sourced ON a farm node by the multi-node film tools (tools/farm/multi/film.py puts tools/farm/multi/node/ at /b10/workspace/halden_farm/multi/tools/).
# The builder's environment as it is (its node, Chrome, the NVIDIA graphics libraries, the font configuration: the picture depends on those), with everything a
# browser WRITES moved into this work's own folder: temporary profiles, caches, a shader cache of its own. Nothing here is a secret.
source /b10/workspace/halden_farm/env.sh
export MT=/b10/workspace/halden_farm/multi PROJ=/b10/workspace/halden_farm/proj
export TMPDIR=$MT/tmp XDG_CACHE_HOME=$MT/cache XDG_CONFIG_HOME=$MT/config
export __GL_SHADER_DISK_CACHE_PATH=$MT/shadercache
export UV_THREADPOOL_SIZE=16
ulimit -n 65536 2>/dev/null || ulimit -n 4096 2>/dev/null
mkdir -p $MT/tmp $MT/cache $MT/config $MT/shadercache $MT/run $MT/local $MT/view/out/frames $MT/view/out/logs $MT/view/versions
[ -e $MT/node_modules ] || ln -s ../proj/node_modules $MT/node_modules      # puppeteer-core, as the pushed project has it (the tools here import it by name)
for d in tools assets data node_modules; do [ -e $MT/view/$d ] || ln -s $PROJ/$d $MT/view/$d; done
# mt_view <snapshot>: the pushed snapshot seen through links, in a folder of this work's own (the cut list tools/v10.py writes, edl.json and shots.json, lands here)
mt_view() { local S=$1 P=$PROJ/versions/$1 R=$MT/view/versions/$1; [ -d "$P/src" ] || { echo "versions/$S is not on this node"; return 1; }; mkdir -p "$R"
  for e in "$P"/*; do b=$(basename "$e"); case $b in edl.json|shots.json) ;; *) [ -e "$R/$b" ] || [ -L "$R/$b" ] || ln -s "$e" "$R/$b";; esac; done; }
