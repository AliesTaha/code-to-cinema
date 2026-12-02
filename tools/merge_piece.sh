#!/bin/bash
# merge_piece.sh: bring one builder's private copy (lab/v11/fix/<piece>/tree, made by tools/fix_tree.sh) into the live source, three ways against its base.
#   tools/merge_piece.sh <piece>            a dry run: what is new, what changed, which files merge clean and which conflict (nothing in src/ is written)
#   tools/merge_piece.sh <piece> --apply    new modules are copied, changed files merged in place when they merge clean (tools/merge3.py keeps a before-copy of
#                                           each in versions/v11_before/); a file that conflicts is left alone and its merged text with conflict marks is written
#                                           to lab/v11/fix/<piece>/merge/<file>.merged for the director
# After --apply: every touched file is syntax-checked. Then look: python tools/film_sheet.py <folder>.
P=$1; APPLY=$2
[ -n "$P" ] || { echo "usage: tools/merge_piece.sh <piece> [--apply]"; exit 1; }
cd "$(dirname "$0")/.." || exit 1
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
D=lab/v11/fix/$P; [ -d "$D/tree/src" ] && [ -d "$D/base/src" ] || { echo "no tree or base in $D"; exit 1; }
mkdir -p "$D/merge"; new=0; clean=0; conf=0; same=0; touched=()
while IFS= read -r f; do
  r=${f#"$D/tree/"}                                   # src/film/shots.js
  if [ ! -f "$D/base/$r" ]; then                      # a new module of the piece
    if [ -f "$r" ] && ! cmp -s "$f" "$r"; then echo "NEW-BUT-THERE  $r  (the live source has a different file of that name: look)"; conf=$((conf+1))
    elif [ -f "$r" ]; then same=$((same+1))
    else new=$((new+1)); echo "new            $r"; if [ "$APPLY" = --apply ]; then mkdir -p "$(dirname "$r")" && cp "$f" "$r" && touched+=("$r"); fi; fi
  elif cmp -s "$f" "$D/base/$r"; then :               # not changed by the piece
  elif cmp -s "$f" "$r"; then same=$((same+1))        # already in live
  elif ! echo "$r" | grep -q -E '\.(js|json|glsl|mjs|html|css|txt|md)$'; then      # a picture or other binary the piece CHANGED: cannot be merged three ways
    if cmp -s "$r" "$D/base/$r"; then clean=$((clean+1)); echo "replaces       $r  (a binary; live still had the base's)"; if [ "$APPLY" = --apply ]; then cp "$f" "$r" && touched+=("$r"); fi
    else conf=$((conf+1)); echo "CONFLICT       $r  (a binary changed here AND in live: choose by hand)"; fi
  else
    out="$D/merge/$(echo "$r" | tr '/' '_').merged"
    if [ "$APPLY" = --apply ]; then res=$($PY tools/merge3.py "$f" "$r" --base "$D/base/$r" --out "$out" --apply 2>&1); else res=$($PY tools/merge3.py "$f" "$r" --base "$D/base/$r" --out "$out" 2>&1); fi
    n=$(echo "$res" | sed -n 's/^conflicts: \([0-9]*\).*/\1/p')
    if [ "$n" = 0 ]; then clean=$((clean+1)); echo "merges clean   $r  ($(diff "$D/base/$r" "$f" | grep -c '^[<>]') lines differ from base)"; [ "$APPLY" = --apply ] && touched+=("$r")
    else conf=$((conf+1)); echo "CONFLICT       $r  ($n place(s): $out)"; echo "$res" | grep 'conflict at' | head -5; fi
  fi
done < <(find "$D/tree/src" -type f ! -name '.DS_Store' | sort)      # (30 Nov 08:38: EVERY file, not only js / json / glsl: files3's 79 pictures in src/screen/files3pics were left behind by the first form of this line, and the film showed empty exhibits)
echo "$P: $new new, $clean merge clean, $conf need the director, $same already in live"
for r in "${touched[@]}"; do case "$r" in *.js) node --check "$r" 2>&1 | head -3 | sed "s|^|DOES NOT PARSE $r: |";; esac; done
[ "$APPLY" = --apply ] && echo "applied: ${#touched[@]} file(s) written"
exit $conf
