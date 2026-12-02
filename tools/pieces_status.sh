#!/bin/bash
# pieces_status.sh: for every module the film takes WHOLE from a builder's folder, is the live copy the builder's file as it stands now?
#   tools/pieces_status.sh        prints one line per module: same | DIFFERS (with both files' times) | no lab file
cd "$(dirname "$0")/.." || exit 1
while read -r lab live; do
  [ -f "$lab" ] || { echo "no lab file   $lab"; continue; }
  if cmp -s "$lab" "$live"; then echo "same          $live"; else echo "DIFFERS       $live  (live $(stat -f '%Sm' -t '%H:%M:%S' "$live"), lab $(stat -f '%Sm' -t '%H:%M:%S' "$lab") $lab)"; fi
done <<'LIST'
lab/v11/gui/src/screen/gui.js src/screen/gui.js
lab/v11/gui/src/props/mouse.js src/props/mouse.js
lab/v11/files/src/screen/files.js src/screen/files.js
lab/v11/end/src/world/shaft.js src/world/shaft.js
lab/v11/end/src/film/endscene.js src/film/endscene.js
lab/v11/end/src/world/out.js src/world/out.js
lab/v11/end/src/film/outscene.js src/film/outscene.js
lab/v11/block/src/world/corridor.js src/world/corridor.js
lab/v11/block/src/film/blockscene.js src/film/blockscene.js
lab/v11/pen/src/char/twirl.js src/char/twirl.js
lab/v11/pen/src/char/twirlkeys.js src/char/twirlkeys.js
lab/v11/hall2/src/film/hall2.js src/film/hall2.js
lab/v11/hall2/src/film/hall2shots.js src/film/hall2shots.js
lab/v11/hall2/src/char/crowd.js src/char/crowd.js
lab/v10/exterior/src/world/exterior.js src/world/exterior.js
lab/v10/exterior/src/fx/cloudfog.js src/fx/cloudfog.js
lab/v10/cell/src/film/cellscene.js src/film/cellscene.js
LIST
