# env_fast.sh: sourced ON the farm node by the fast tools (tools/farm/fast/sync.sh puts it at /b10/workspace/halden_farm/speed/tools/env_fast.sh).
# The builder's environment (its node, Chrome, the NVIDIA graphics libraries, the font configuration: the picture depends on those and they are used as they
# are), with everything a browser WRITES moved into the speed work's own folder: temporary profiles, caches, and a shader cache of its own.
source /b10/workspace/halden_farm/env.sh
export SPEED=/b10/workspace/halden_farm/speed PROJ=/b10/workspace/halden_farm/proj
export TMPDIR=$SPEED/tmp XDG_CACHE_HOME=$SPEED/cache XDG_CONFIG_HOME=$SPEED/config
export __GL_SHADER_DISK_CACHE_PATH=$SPEED/shadercache
export HALDEN_CHROME=$FARM_CHROME
export HALDEN_CHROME_ARGS="$(cat $PROJ/tools/farm/node/flags.json)"
export UV_THREADPOOL_SIZE=16
mkdir -p $SPEED/tmp $SPEED/cache $SPEED/config $SPEED/shadercache $SPEED/out/frames $SPEED/out/logs $SPEED/bench
[ -e $SPEED/node_modules ] || ln -s ../proj/node_modules $SPEED/node_modules      # puppeteer-core, as the builder's project copy has it
