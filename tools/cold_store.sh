#!/bin/bash
# cold_store.sh <folder> [<folder> ...]: moves the MEDIA of finished working folders to the private Hugging Face dataset baseten/halden-film-archive and frees
# the disk. For each folder, one after another: (1) the whole folder is packed into ONE tar (out/cold/<name>.tar; uncompressed) and copied to the dataset under
# lab_cold/<name>.tar by tools/hf_archive.sh; (2) ONLY IF that copy is VERIFIED (same size there as here), the folder's pictures, videos, sounds and archives are
# deleted here (jpg jpeg png gif webp mp4 mov m4a wav exr hdr tar zip) and a COLD.md is left in it saying where they are; every text file, script and tool stays;
# (3) the local tar is removed. A folder whose copy is not verified is left exactly as it was. The owner, 30 Nov 2026: "if my laptop storage is too limiting, take
# assets to hugging face /delete old ones". Never give it a folder an agent is still working in.
cd "$(dirname "$0")/.." || exit 1
mkdir -p out/cold; LOG=out/logs/cold_store.log
say() { echo "$(date +'%H:%M:%S') $*" | tee -a "$LOG"; }
for D in "$@"; do
  [ -d "$D" ] || { say "skip $D: not a folder"; continue; }
  # THE OWNER'S RECORDINGS NEVER LEAVE THIS MAC (the director, 30 Nov 04:40)
  case "$D" in *playlist*|lab/v11/music|lab/v11/music/*) say "skip $D: holds the owner's recordings or work cut from them; never archived"; continue;; esac
  # (sound and picture files only: every private tree holds a copy of tools/music/playlist_cut.py, which is source and may be archived)
  if find "$D" \( -iname '*playlist*.wav' -o -iname '*playlist*.mp4' -o -iname '*playlist*.m4a' -o -iname '*playlist*.mp3' -o -iname '*playlist*.mov' -o -iname '*playlist*.flac' -o -iname '*playlist*.aac' \) -print -quit 2>/dev/null | grep -q .; then say "skip $D: contains a mix or a film made from the owner's recordings (a sound or picture file with 'playlist' in its name); never archived"; continue; fi
  [ -f "$D/COLD.md" ] && { say "skip $D: already cold"; continue; }
  name=$(echo "$D" | tr '/' '_'); tarf=out/cold/$name.tar
  mb=$(du -sm "$D" | cut -f1); free=$(df -m . | tail -1 | awk '{print $4}')
  if [ $((free - mb)) -lt 5000 ]; then say "skip $D ($mb MB): only $free MB free, the tar would leave under 5 GB"; continue; fi
  say "packing $D ($mb MB)"
  tar -cf "$tarf" "$D" 2>> "$LOG" || { say "tar FAILED for $D: left as it was"; rm -f "$tarf"; continue; }
  out=$(tools/hf_archive.sh "$tarf" "lab_cold/$name.tar" 2>&1 | tail -1)
  case "$out" in
    VERIFIED*)
      n=$(find "$D" -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.gif' -o -iname '*.webp' -o -iname '*.mp4' -o -iname '*.mov' -o -iname '*.m4a' -o -iname '*.wav' -o -iname '*.exr' -o -iname '*.hdr' -o -iname '*.tar' -o -iname '*.zip' \) | wc -l | tr -d ' ')
      find "$D" -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.gif' -o -iname '*.webp' -o -iname '*.mp4' -o -iname '*.mov' -o -iname '*.m4a' -o -iname '*.wav' -o -iname '*.exr' -o -iname '*.hdr' -o -iname '*.tar' -o -iname '*.zip' \) -delete
      printf '# This folder is COLD\n\nOn %s its pictures, videos, sounds and archives (%s files) were moved to the private Hugging Face dataset\n`baseten/halden-film-archive`, file `lab_cold/%s.tar` (the whole folder as it was, %s MB), and deleted here to free the disk. Text, scripts and tools stayed.\nTo bring it back: download that tar and unpack it in the project root.\n' "$(date +'%d %b %Y %H:%M')" "$n" "$name" "$mb" > "$D/COLD.md"
      rm -f "$tarf"; say "COLD $D: $n media files deleted here, $(du -sm "$D" | cut -f1) MB left; $out";;
    *) rm -f "$tarf"; say "NOT VERIFIED for $D: left as it was ($out)";;
  esac
done
say "done; free $(df -g . | tail -1 | awk '{print $4}') GiB"
