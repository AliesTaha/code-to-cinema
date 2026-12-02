# Code to Cinema

A five-and-a-half-minute film made entirely from code: every set, character, light and camera move is JavaScript, drawn frame by frame and rendered on a farm of RTX cards. The only camera footage is the presenter's short clip at the start; no image or video generation model was used.

<table>
  <tr>
    <td><a href="media/halden_film_720p.mp4"><img src="media/intro.gif" alt="The opening: the sky over Halden and the review hall" width="100%"></a></td>
    <td><a href="media/halden_film_720p.mp4"><img src="media/hologram.gif" alt="The hologram rising over the city" width="100%"></a></td>
  </tr>
  <tr>
    <td><a href="media/halden_film_720p.mp4"><img src="media/city_dims.gif" alt="The hologram fading and the city going dark" width="100%"></a></td>
    <td><a href="media/halden_film_720p.mp4"><img src="media/fall.gif" alt="The ending: the hand slips and the fall" width="100%"></a></td>
  </tr>
</table>

**Watch the film:** [1080p, in the latest release](../../releases/latest) (268 MB) · [720p, in this repository](media/halden_film_720p.mp4) (24 MB)

![A frame from the hologram scene](media/poster.jpg)

## The Halden film: the code

The code that built and rendered the Halden release-review film: a three.js world drawn frame by frame in headless Chrome, rendered on a farm of RTX cards, then cut together with sound by shell and Python scripts. This is the state of the final cut (1 Dec 2026, cut `r3w`).

It is a working project's code, not a library. Paths to the original machine are hard-coded in places (`/Users/.../looping/...`), and the render farm tools talk to one specific deployment. Treat it as a starting point for the next film.

## What is here

| Folder | What it holds |
|---|---|
| `src/` | The film itself. `src/film/` is the story, shots, acting and timing; `src/world/` the sets; `src/char/` the robots; `src/screen/` the on-screen interfaces (the case file, the exam); `src/open2/` the opening, the subway intro and the hologram scene (`src/open2/holo/`). |
| `index.html`, `edl.json`, `shots.json`, `data/` | The page the renderer opens, and the cut list and story data it reads. |
| `tools/` | Everything that turns the page into a film (see below). |
| `assets/` | Fonts, characters and small files, plus the **manifests** of the textures and models (the binaries are not in the repository, see "What is not here"). |
| `lab/v11/` | A few pieces the cut scripts depend on: the remix scripts, the string sampler code, the captions file, the contact-sheet tool and the farm's README. |
| `notes/` | Conventions, the screenplay and the story data notes. |

## How a film is made from it

1. `npm install` (three.js, puppeteer).
2. **Look at one frame locally:** `HALDEN_LOCAL=1 node tools/render.mjs probe` builds the page and reports errors; `node tools/render.mjs seq --frames <page frames> --dir <out> --fmt jpg --w 1280 --h 720 --spp 12` renders frames.
3. **The cut list:** `python3 tools/v10.py info --root .` prints every shot with its film time and page frames.
4. **Snapshot:** `tools/snapshot.sh <name>` freezes the tree under `versions/<name>` so a render is reproducible.
5. **Render farm:** `tools/rtx/` (`up.sh`, `film.sh`, `down.sh`, `status.sh`, `watchdog.sh`; read `lab/v11/rtx/README.md` first). `film.sh <snapshot> <tag> --hd --keep` renders the whole film; `--from-film a --to-film b` renders a stretch only, which is how single shots were replaced without a full render.
6. **Sound:** `tools/sound/build_v11.sh versions/<name>` builds the effects mix from cue tables (`tools/sound/sound3_cues.py` holds the intro and hologram cues).
7. **The cut:** `tools/make_cut4c.sh <name>` does all of it: the 1.25x speed map (`tools/speed_native.py`), the farm render, the three-in-parallel bands (`tools/par_bands4.sh`), sound, voice, music, captions and the final 720p and 1080p encodes.

Useful working tools: `tools/fix_tree.sh` and `tools/merge_piece.sh` (give a builder its own copy of the tree and merge it back three ways), `tools/states_check.mjs`, `lab/v11/fix/fightjoin/sheet.py` (contact sheets).

## What is not here, and how to put it back

- **Textures, models and HDRIs** (about 1.7 GB, CC0 from Poly Haven). `assets/textures.json`, `assets/models.json`, `assets/TEXTURES.md` and `assets/MODELS.md` list every file with its source URL and md5; `assets/textures/_tools/` rebuilds the library.
- **The presenter's clip** (`assets/intro/`: picture stills and voice) and its sped voice file. Private media; supply your own clip as numbered stills (`assets/intro/f/NNNN.jpg`, 24 fps) and a voice WAV.
- **Music.** The cut lays two commercial recordings supplied locally; they and everything derived from them stay off the repository. `lab/v11/remix/` has the scripts that built the remix from them; `tools/music/two_pieces.sh` lays the plain recordings.
- **Sampled strings** for the score code (`lab/v11/score2/`): the CC0 VSCO 2 Community Edition samples, not included.
- **Rendered output, snapshots, reference pictures and working notes.** The one exception is the finished film itself, in `media/` and in the release.
- **Credentials.** The farm tools read the Baseten key from `~/.trussrc` at run time; nothing secret is stored in the code.

## Switches worth knowing

Most choices are behind a query switch `?k={...}` read by the page (search for `K.` in `src/`). A few from the final cut: `introB` (the subway and hologram intro; `src/open2/introb/cut.js`, one line marked SNAPSHOT makes it the default), `holo.f2Gal` (a galaxy in the hologram's skull, off), `holo.f2Eye` (an eye in the skull, off), `holo.noBlue` (no blue stage in the transformation, on), `family` (a picture under one character's reasoning, off).
