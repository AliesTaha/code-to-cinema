#!/bin/bash
# hf_archive.sh <local folder or file> <path in the repo>: copies it to the PRIVATE Hugging Face dataset baseten/halden-film-archive and checks every file's size
# there against the size here. It deletes NOTHING: the director deletes the local copy after reading "VERIFIED". The owner, 30 Nov 2026: "if my laptop storage is
# too limiting, take assets to hugging face /delete old ones". The token is read from ~/reasoning/.env into the environment of this process only; it is never printed.
cd "$(dirname "$0")/.." || exit 1
SRC=$1; DST=$2; REPO=baseten/halden-film-archive
[ -e "$SRC" ] && [ -n "$DST" ] || { echo "usage: tools/hf_archive.sh <local folder or file> <path in the repo>"; exit 1; }
# THE OWNER'S RECORDINGS NEVER LEAVE THIS MAC (the director, 30 Nov 04:40): nothing that holds them or a mix or a film cut from them is copied anywhere.
case "$SRC" in *playlist*|*Playlist*|lab/v11/music|lab/v11/music/*|*/lab/v11/music|*/lab/v11/music/*) echo "REFUSED: $SRC holds the owner's recordings or a mix or film made from them; it is not archived"; exit 3;; esac
if [ -d "$SRC" ] && find "$SRC" \( -iname '*playlist*.wav' -o -iname '*playlist*.mp4' -o -iname '*playlist*.m4a' -o -iname '*playlist*.mp3' -o -iname '*playlist*.mov' -o -iname '*playlist*.flac' -o -iname '*playlist*.aac' -o -path '*/lab/v11/music/*' \) -print -quit 2>/dev/null | grep -q .; then echo "REFUSED: $SRC contains a mix or a film made from the owner's recordings (a sound or picture file with 'playlist' in its name); it is not archived"; exit 3; fi
export HF_TOKEN="$(grep -m1 '^HF_TOKEN=' /Users/ataha/reasoning/.env | cut -d= -f2- | tr -d '\042\047')"
[ ${#HF_TOKEN} -gt 20 ] || { echo "no token"; exit 1; }
export HF_HUB_DISABLE_TELEMETRY=1
hf repo create "$REPO" --repo-type dataset --private --exist-ok 2>&1 | sed 's/hf_[A-Za-z0-9]*/hf_REDACTED/g' | tail -1
date +"%H:%M:%S uploading $SRC -> $REPO:$DST ($(du -sh "$SRC" | cut -f1))"
hf upload "$REPO" "$SRC" "$DST" --repo-type dataset --commit-message "archive $DST" 2>&1 | sed 's/hf_[A-Za-z0-9]*/hf_REDACTED/g' | tail -2
/usr/bin/python3 - "$REPO" "$SRC" "$DST" <<'PYEOF'
import os, sys
from huggingface_hub import HfApi
repo, src, dst = sys.argv[1:4]; api = HfApi()
remote = {f.path: f.size for f in api.list_repo_tree(repo, path_in_repo=dst if os.path.isdir(src) else os.path.dirname(dst) or None, repo_type='dataset', recursive=True) if hasattr(f, 'size')}
local = {}
if os.path.isdir(src):
    for dp, dn, fn in os.walk(src):
        for f in fn:
            if f == '.DS_Store': continue
            p = os.path.join(dp, f); local[dst.rstrip('/') + '/' + os.path.relpath(p, src)] = os.path.getsize(p)
else: local[dst] = os.path.getsize(src)
bad = [k for k, v in local.items() if remote.get(k) != v]
print(f"{'VERIFIED' if not bad else 'NOT VERIFIED'}: {len(local) - len(bad)} of {len(local)} files are in {repo} with the same size ({sum(local.values()) / 2**30:.2f} GiB)" + (': missing or different: ' + ', '.join(bad[:8]) if bad else ''))
PYEOF
