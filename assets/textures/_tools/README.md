# Asset library tools

The scripts that downloaded, measured and documented `assets/textures/`, `assets/hdri/` and `assets/fonts/`. They only read data: nothing downloaded is ever executed. Run them from the project root with the pipeline Python in isolated mode (`-I`).

```sh
PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
T=assets/textures/_tools; S=$T/state          # S holds the API listings, the download logs and the measured stats
NOW="$(date +%Y-%m-%dT%H:%M:%S%z)"
```

## Rebuild the documents from what is on disk

```sh
$PY -I $T/tex_stats.py $S .                               # re-measure every map -> $S/tex_stats.json
$PY -I $T/build_textures_manifest.py $S . "$NOW"          # assets/textures.json, assets/TEXTURES.md
$PY -I $T/contact_textures.py .                           # assets/contact_textures.png
$PY -I $T/hdri_stats.py $S .                              # $S/hdri_stats.json, assets/contact_hdri.png
$PY -I $T/build_hdri_manifest.py $S . "$NOW"              # assets/hdri/hdri.json, assets/hdri/HDRI.md
$PY -I $T/hershey_convert.py assets/fonts/hershey/hersheytext.json assets/fonts/hershey   # hershey_*.json
$PY -I $T/build_fonts_manifest.py . "$NOW"                # assets/fonts/fonts.json, fonts.css, FONTS.md
$PY -I $T/contact_fonts.py .                              # assets/fonts/contact_fonts.png
```

Lit checks in three.js (page: `assets/textures/_preview/index.html`, views listed in its header comment):

```sh
node tools/render.mjs still --page assets/textures/_preview/index.html --t 0 --spp 1 --w 1920 --h 1080 --out assets/textures/_preview/materials_1.png
```

## Add a texture set

1. Find it: `$PY -I $T/kw.py $S/api/textures.json "galvani,brushed"` (keywords in id, tags, category, description) or `$PY -I $T/bycat.py $S/api/textures.json "Metal"` (category prefix). `$S/api/textures.json` is the Poly Haven listing of 873 textures as of 2026-11-29; refresh it with `curl -sS -A asset-library-fetch/1.0 -o $S/api/textures.json "https://api.polyhaven.com/assets?t=textures"`.
2. `curl -sS -A asset-library-fetch/1.0 -o $S/api/files/<id>.json https://api.polyhaven.com/files/<id>` and append `<id>` to `$S/sel_textures.txt`.
3. `$PY -I $T/dl_textures.py $S .` downloads the missing 2k JPG maps with curl into `assets/textures/<id>/` and checks size and md5 against the API (existing files are verified, not fetched again).
4. Add a row for the id to the dictionary `C` in `build_textures_manifest.py` (slot, requested or extra, group, one-line use, three.js hints), then run the four texture commands above.

## Add an HDRI

`curl -sS -A asset-library-fetch/1.0 -o $S/api/hfiles/<id>.json https://api.polyhaven.com/files/<id>`, then `$PY -I $T/dl_hdri.py $S . <all ids, old and new>` (it rewrites `$S/dl_hdri_log.json`, so pass every id), add the id to `ROLE` in `hdri_stats.py` and to `NOTE` in `build_hdri_manifest.py`, and run the two HDRI commands above.

## Files

| script | does |
|---|---|
| `dl_textures.py`, `dl_hdri.py` | curl downloads with md5 verification against the Poly Haven API |
| `tex_stats.py`, `hdri_stats.py` | measurements: pixel size, mean albedo, roughness, metalness, normal tilt; HDRI luminance, sky colour, brightest source |
| `build_textures_manifest.py`, `build_hdri_manifest.py`, `build_fonts_manifest.py` | manifests and the Markdown documents (the curated notes live in these files) |
| `contact_textures.py`, `contact_fonts.py` | contact sheets (the HDRI sheet is written by `hdri_stats.py`) |
| `hershey_lib.py`, `hershey_convert.py` | hersheytext JSON -> stroke polylines |
| `kw.py`, `bycat.py`, `sheet.py`, `hsheet.py`, `crops.py` | search the listings and make quick preview sheets while choosing |

Sources: `api.polyhaven.com` and `dl.polyhaven.org` (CC0), `raw.githubusercontent.com/google/fonts` (OFL 1.1), `registry.npmjs.org/hersheytext` (tarball 2.0.0, sha1 `49609bcbc20f9f55d0eb7cd1f1d8febb3675b472`; registry record in `state/hersheytext_npm_registry.json`).
