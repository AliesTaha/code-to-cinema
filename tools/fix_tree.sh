#!/bin/bash
# fix_tree.sh: a private copy of the live source for one fixer, and the list of what it changed.
#   tools/fix_tree.sh make <section>     lab/v11/fix/<section>/tree  (src, index.html, tools: copy-on-write clones; assets, data, node_modules: links) and
#                                        lab/v11/fix/<section>/base  (the same src, never to be edited: the director merges three ways from it). Refuses if the tree exists.
#   tools/fix_tree.sh diff <section>     prints the files of tree/src that differ from base/src and writes lab/v11/fix/<section>/patches/<file>.patch for each
# Render from the tree with the live tool:   node tools/render.mjs stills --root lab/v11/fix/<section>/tree --times ... --prefix lab/v11/fix/<section>/work/x_ --w 960 --h 540 --spp 10 --timeout 300
cd "$(dirname "$0")/.." || exit 1
C=$1; S=$2; D=lab/v11/fix/$S
[ -n "$C" ] && [ -n "$S" ] || { echo "usage: tools/fix_tree.sh make|diff <section>"; exit 1; }
if [ "$C" = make ]; then
  [ -e "$D/tree" ] && { echo "$D/tree exists"; exit 1; }
  mkdir -p "$D/tree" "$D/base" "$D/work" "$D/sheets" && cp -cRp src "$D/tree/src" && cp -cRp src "$D/base/src" && cp -cp index.html "$D/tree/index.html" && cp -cRp tools "$D/tree/tools" \
    && ln -s ../../../../../assets "$D/tree/assets" && ln -s ../../../../../data "$D/tree/data" && ln -s ../../../../../node_modules "$D/tree/node_modules" \
    && date '+%H:%M:%S' > "$D/TAKEN_AT.txt" && echo "made $D/tree and $D/base at $(cat "$D/TAKEN_AT.txt")"
elif [ "$C" = diff ]; then
  mkdir -p "$D/patches"; n=0
  while IFS= read -r f; do r=${f#"$D/tree/"}; if [ ! -f "$D/base/$r" ]; then echo "NEW      $r"; n=$((n+1)); elif ! cmp -s "$f" "$D/base/$r"; then diff -u "$D/base/$r" "$f" > "$D/patches/$(echo "$r" | tr '/' '_').patch"; echo "CHANGED  $r  ($(grep -c '^[+-][^+-]' "$D/patches/$(echo "$r" | tr '/' '_').patch") lines)"; n=$((n+1)); fi; done < <(find "$D/tree/src" -type f -name '*.js' | sort)
  echo "$n file(s) differ from the base taken at $(cat "$D/TAKEN_AT.txt" 2>/dev/null)"
fi
