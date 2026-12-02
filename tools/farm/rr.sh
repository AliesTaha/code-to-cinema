#!/bin/bash
# rr.sh: ONE tools/render.mjs call (still | stills | seq) for a builder's PRIVATE TREE, run on the farm node instead of on the Mac, its pictures brought back to
# where the call wanted them. tools/render.mjs calls this by itself for --root lab/v11/fix/<piece>/tree while lab/v11/farm/REMOTE_TREES exists.
#   tools/farm/rr.sh <the arguments of tools/render.mjs>
# Exit 0: rendered on the node and the pictures are here. Any other exit: nothing usable came back; the caller renders on this machine instead.
# The node keeps each call's pictures under /b10/workspace/halden_farm/trees/<tree>/out/ (small; they go when the node is released).
. "$(dirname "$0")/lib.sh"; H=$(farm_host 2>/dev/null) || exit 90
cd "$FARM_ROOT" || exit 90
ARGS=("$@"); CMD=${ARGS[0]}; ROOT=""; OUT=""; PREFIX=""; DIR=""
for ((i = 1; i < ${#ARGS[@]}; i++)); do case "${ARGS[i]}" in
  --root) ROOT=${ARGS[i+1]};; --out) OUT=${ARGS[i+1]};; --prefix) PREFIX=${ARGS[i+1]};; --dir) DIR=${ARGS[i+1]};;
  --page) [ "${ARGS[i+1]}" = index.html ] || exit 91;;
  --png-frames|--skip-existing) exit 91;; esac; done
[ -n "$ROOT" ] && [ -d "$ROOT/src" ] || exit 91
case "$CMD" in still) [ -n "$OUT" ] || exit 91;; stills) [ -n "$PREFIX" ] || exit 91;; seq) [ -n "$DIR" ] || exit 91;; *) exit 91;; esac
NAME=$(echo "${ROOT%/}" | sed 's|^/||' | tr '/' '_'); R=$FARM_DIR/trees/$NAME; RO=$R/out/$$_$RANDOM
FLAGS=$(cat tools/farm/node/flags.json) || exit 90
# 1. the tree's source and the live tool (assets, data and node_modules are the node's own copies of the project's)
rsync -a --delete -e "${FARM_SSH[*]}" --rsync-path="mkdir -p $R/tools $RO && rsync" "${ROOT%/}/src" "${ROOT%/}/index.html" "$H:$R/" || exit 92
rsync -a -e "${FARM_SSH[*]}" tools/render.mjs "$H:$R/tools/" || exit 92
# 2. the same call with every output path moved to the node, in a browser pinned to one of the eight GPUs
RA=(); for ((i = 0; i < ${#ARGS[@]}; i++)); do a=${ARGS[i]}; case "$a" in
  --root) RA+=(--root .); i=$((i+1));; --out) RA+=(--out "$RO/$(basename "$OUT")"); i=$((i+1));; --prefix) RA+=(--prefix "$RO/$(basename "$PREFIX")"); i=$((i+1));;
  --dir) RA+=(--dir "$RO/seq"); i=$((i+1));; *) RA+=("$a");; esac; done
Q=$(printf ' %q' "${RA[@]}")
"${FARM_SSH[@]}" "$H" "source $FARM_DIR/env.sh; cd $R && for l in assets data node_modules; do [ -e \$l ] || ln -s $FARM_PROJ/\$l \$l; done; G=\$((RANDOM % 8)); BUS=\$(nvidia-smi --query-gpu=pci.bus_id --format=csv,noheader -i \$G | tr 'A-Z' 'a-z'); TAG=\$(echo \$BUS | awk -F'[:.]' '{ printf \"pci-%s_%s_%s_%s\", substr(\$1, length(\$1) - 3), \$2, \$3, \$4 }'); HALDEN_LOCAL=1 HALDEN_CHROME=\$FARM_CHROME HALDEN_CHROME_ARGS='$FLAGS' HALDEN_REQUIRE_RENDERER=NVIDIA DRI_PRIME=\$TAG MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE=1 node tools/render.mjs$Q" || exit 93
# 3. the pictures back
case "$CMD" in
  still) mkdir -p "$(dirname "$OUT")" && rsync -a -e "${FARM_SSH[*]}" "$H:$RO/$(basename "$OUT")" "$OUT" || exit 94;;
  stills) mkdir -p "$(dirname "$PREFIX")" && rsync -a -e "${FARM_SSH[*]}" "$H:$RO/" "$(dirname "$PREFIX")/" || exit 94;;
  seq) mkdir -p "$DIR" && rsync -a -e "${FARM_SSH[*]}" "$H:$RO/seq/" "$DIR/" || exit 94;; esac
exit 0
