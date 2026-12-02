# rtx: the film's render farm on RTX PRO 6000 cards

Written by the farm's builder, 29 to 30 Nov 2026 (Toronto), 23:09 to 01:55. "MEASURED" means measured tonight with the commands below on the real
film (`versions/r2b`, 354 s, 8,496 frames); "SEEN" means I opened the picture. What is not verified is one list near the end.

**State when this was written (01:50): the farm is UP. One box, deployment `q9ojm80` of model `halden-rtx-farm` (`qe9vk5r3`), 8 cards, $32 an hour,
built from the tools as they stand; every other deployment of the model is INACTIVE with 0 replicas.** It is up because `lab/v11/rtx/HOLD` and
`BRIEF.md` (the director, 00:56) say the owner holds it up until Tue 1 Dec 00:55; `tools/rtx/down.sh` refuses while that file exists. I did not hear
the owner's words myself. Builders' sessions have rendered on it since 00:11.

## The answer

| the whole film (8,496 frames) on 8 cards, from the command on this Mac to the files on this Mac | time | cost of that time |
|---|---|---|
| `--rough` 1920x1080, 16 samples | **3 min 43 s** (second film on a box), **4 min 0 s** (first film on a fresh box). MEASURED | $2.0 to $2.1 |
| `--hd` 1920x1080, each shot's own samples | **6 min 41 s**. MEASURED once | $3.6 |
| `--uhd` 3840x2160, each shot's own samples | 30 s of film: **2 min 37 s**, MEASURED. The whole film: **about 17 to 19 min, ESTIMATED** from that run | about $10 |

The owner's "what takes three hours here in a matter of minutes" holds, because eight cards work at once and each is 5 to 10 MacBooks
(`BENCH.md`), not because one card is 25 times faster. Other sessions rendered whole films of newer snapshots through the farm while it was being
built: `r2d` rough, 9,691 frames, 6 min 24 s (second image); `r2e` rough, 10,517 frames, 5 min 13 s; `r2e` at full quality.

## The commands (from the project root)

```
tools/rtx/up.sh [8|16]          make the farm ready; says what it will hold and cost before it scales; safe to run again
tools/rtx/film.sh <snapshot> <tag> --rough | --hd | --uhd [--audio mix.wav] [--only shot,shot] [--from-film a --to-film b] [--keep]
tools/rtx/stills.sh --root <snapshot or tree> --times 6,1908 [--w --h --spp --q --fmt png|jpg] --prefix <path>
tools/rtx/seq.sh    --root <snapshot or tree> --frames 120,455,9000-9023 --dir <folder> [--w --h --spp --q --fmt jpg|png]
tools/rtx/status.sh             boxes, replicas, card-minutes and dollars from the ledger, cards held now (by the API)
tools/rtx/down.sh [--now]       every box to zero replicas; waits for work in hand (not with --now); confirms with the API. REFUSES while lab/v11/rtx/HOLD exists
tools/rtx/joincheck.py <tag>    decodes the film's frames either side of three joins and every 24th frame, and compares them with the frames themselves
tools/rtx/sheet.py <tag>        contact sheets of the every-24th-frame set;   tools/rtx/cmp.py <dir A> <dir B>   the same frames from two places, measured
```

- `film.sh` brings the farm up itself if it is down or stale (8 cards; `--cards 16` for two boxes) and brings it down when it has its film unless
  `--keep`, unless somebody else's work is on the box, and unless the hold is on. Start it detached:
  `nohup tools/rtx/film.sh r2b mytag --rough > out/logs/rtx_mytag.log 2>&1 &!`. Last line: `== film done HH:MM:SS: ...` or `== FILM FAILED: ...`.
- What comes back. `--rough`: `out/preview_v11/<tag>_rough_silent.mp4` (H.264 CRF 20, preset medium: `tools/rough_v11.sh`'s settings). `--hd`:
  `out/video/<tag>_silent.mp4` (High 4.1, CRF 15, preset slow, BT.709 limited: `tools/encode_v11.sh`'s main file). `--uhd`:
  `out/video/<tag>_uhd_silent.mp4` (3840x2160 High 5.1, CRF 16, preset slow) and `<tag>_uhd1080_silent.mp4` (1920x1080 made from the 4K frames,
  Lanczos, CRF 15). Always `<tag>_small_silent.mp4` (1280x720, two passes, sized so that the whole film with 96 kbit/s of sound stays under 30 MiB:
  24.6 to 24.9 MiB for r2b). With `--audio` the sound is laid beside the picture here without encoding the picture again and the names lose
  `_silent` (the names are those of `tools/farm/film.sh`). Also `out/rtx/<tag>/every/fNNNNNN.jpg` (every 24th film frame, the film's own JPEG at full
  size), `out/rtx/<tag>/edges/` (the frames either side of three joins), `out/rtx/<tag>/frames.json` (per film frame: page frames, mean and
  99.9th-percentile brightness at 1/8 size, bytes, a flag for black-where-the-film-has-a-picture), `out/logs/rtx_<tag>_summary.json`.
- A second run of the same command goes on where the first stopped: pieces already here are kept, frames already on the box are not rendered again,
  a job still running on the box is followed and not started twice. A finished film is not rendered again: the command says it is here, and with
  `--audio` only lays the sound beside it. `--restart` throws the tag's pieces away. Another snapshot or setting under the same tag is refused.
- `stills.sh` and `seq.sh` name their files as `tools/render.mjs stills` / `seq` do (`<prefix>t0006.00.png`, `fNNNNNN.jpg`), take paths relative to
  where they are called, and exit with status 2 and one line if no box of the present tools is up (they never bring the farm up). `--gpus 0` keeps
  the work on one card, one browser, in list order (the Mac tool's order).
- A fetch that would leave this Mac under 4 GiB free is refused (the result waits on the box; the same command fetches it later); under 10 GiB it
  says so loudly and fetches.

## The shape, and why

**A BOX is one Baseten deployment of the model `halden-rtx-farm` with exactly one replica: one machine with eight cards (`RTX-PRO-6000:8`: 128 vCPU on
paper, `cpu.max` 119.8, 995 GB of memory, 8 TB of disk free).** A small job server on it (`tools/rtx/box/server.py`) does a fixed set of things;
browsers are pinned to cards; the frames stay on the box's own disk; the film is assembled, checked and encoded there in pieces; the Mac brings back
the encoded pieces and joins them. More cards = more boxes, each addressed by its own deployment id (`up.sh 16`: two boxes; the film's pieces are
dealt between them by weight and joined here). This is shape (A) of the brief. Decided in the first twenty minutes by trying:

- 23:15 a probe image on `RTX-PRO-6000:8`: built in 2 min 50 s, **scheduled 45 s after the build**, all eight cards visible in the one container
  (driver 595.112.07; the benchmark's one-card replicas have 580.178.04), 256 CPUs visible, 119.8 usable.
- Every type has the same CPUs per card (16 on paper), so one eight-card box loses nothing against eight one-card replicas, and it needs no shared
  storage, no requests that carry frames, and no trust in how the platform spreads requests over replicas. (B) is not built.
- **Pinning a browser to a card did not work the B200 farm's way** (Mesa's device-select layer of Debian 12, 22.3.6: asked for any one card by PCI
  address it gives the last of the list; seven of eight browsers landed on one card, MEASURED 23:27). The box carries a Vulkan layer of its own,
  100 lines (`tools/rtx/box/pick.c`, compiled when the box starts): the browser is shown ONE physical device, number `HALDEN_VK_PICK` of the
  driver's list. The box tests it on every number with `vulkaninfo` at start and writes which number is which card; `up.sh` then has one browser on
  EVERY card build the film's page on an NVIDIA renderer and draw a frame before it calls the box fit (54 s).
- The benchmark found a one-card replica on a node where Chrome got no NVIDIA device at all. Eight-card boxes came up right six times tonight (six
  deployments). The self-test is there for the day one does not; it reports the box unfit. It does NOT fetch NVIDIA's libraries itself (the
  director's note asked for that; not built: no eight-card box showed the fault to test it on).

Transport: the snapshot goes in with the work (src, the page, and every file of assets/data/node_modules that is not in the image byte for byte:
2.8 MB for r2b at 23:45, 45 MB after the project's assets moved at 01:20; a box that has a snapshot does not take it twice). Results come back at
18 to 24 MB a second (269 MB of rough-cut pieces in 14 s, 1.3 GB of full-quality pieces in 55 s).

## How a film is made on a box (and why it is the same film)

1. `film.sh` reads the cut list with the live `tools/v10.py` (nothing is written into the snapshot), cuts the wanted film frames into PIECES of up to
   240 frames, and sends the box numbers only: page frames, each frame's samples, where units of work begin, the cut list's stretches (with the
   three-panel ones), the pieces.
2. `tools/rtx/box/drive.mjs` renders. It is `tools/farm/fast/fast.mjs` (proven byte for byte against `tools/render.mjs` on the B200 farm) with the
   same page calls: the browser's command line, viewport and page address of the `tools/render.mjs` that travels with the snapshot (through
   `tools/farm/fast/lib.mjs`, which is in the image; the flags are the benchmark's: `--no-sandbox --use-angle=vulkan
   --disable-accelerated-2d-canvas --disable-dev-shm-usage`, plus `--disable-gpu-watchdog` from the launch call), `__film.render` with the same
   object, `toDataURL(type, 0.97)`, PNG for a frame that has words, the words made by `__film.overlay` in the picture's own page. Chrome for Testing
   158.0.8127.36; fonts as on the B200 farm (one face, Barlow Condensed Bold answering to "DIN Condensed", hinting off). A lost context writes no
   frame: the browser is ended and a fresh one renders its frames (tested for before and after the read-back). A page that is not built ends the
   browser at once (a page error) or after 240 s (it never became ready), once, with what the page said.
   What differs from `fast.mjs` is the dealing: **units**. A unit is a stretch of consecutive frames that begins at a cut (or, in a long shot, at
   fixed places, so that no unit is more than half a browser's share); a unit is rendered whole, in order, by one browser; the browsers draw units
   from one queue, heaviest first. Six browsers on each card at 1920x1080, four at 3840x2160.
3. The image's own copy of `tools/v10.py` assembles the film's frames (`assemble`: words over plates with the grain, three-panel tiles) with the
   Mac's Python 3.14, Pillow 13.0.0 and numpy 2.5.4. If the functions of `tools/v10.py` that do this change, a box is stale for films and the next
   `film.sh` / `up.sh` builds the image again by itself (it happened at 00:34 when the 4K grain went into `_grain`).
4. Every film frame is read back (a whole JPEG of the right size; brightness). A frame that is black or nearly so is rendered again at 1/8 size in a
   fresh browser: black there too = the film is black at that instant (r2b: film frames 0-2, 203-206, 324-327, 7214-7217, at fades and cuts);
   otherwise the job FAILS. A frame that could not be checked has not passed.
5. Each piece is encoded by itself (closed GOPs, the settings above, MPEG-TS), 19 at a time; then the small copy piece by piece, each piece at the
   share of the bits that its constant-quality encode says it needs (one two-pass encode of the whole film took five minutes; this takes thirty
   seconds and comes out at the same size).
6. Here: the pieces are joined with `ffmpeg -f concat -c copy` (each piece's duration given exactly), the file is probed (frame count against the
   selection, every frame one step after the last), the sound is laid beside it, and the pieces are deleted (the Mac's disk is short).

## What a whole film costs (8,496 frames; $4.00 a card-hour = $0.53 a minute for 8 cards)

| | 8 cards (one box) | 16 cards (two boxes) |
|---|---|---|
| `--rough` | **223 to 240 s MEASURED** (on the box 190 to 208: page builds about 60, drawing about 90, assemble 6, checks 1.5, encode 34; back here in 15 s, the every-24th set in 10 more): **$2.0 to $2.1** | about 2.5 to 3 min ESTIMATED (the page builds do not shrink): about $3 |
| `--hd` | **401 s MEASURED** (on the box 320: render 247, assemble 6, encode 65; 1.3 GB back in 55 s): **$3.6** | about 4.5 min ESTIMATED: about $4.8 |
| `--uhd` | **17 to 19 min ESTIMATED** from 30 s MEASURED (720 frames in 157 s: render 74 s of which page builds 26, encode 56 s for 4 pieces, 398 MB back in 15 s): render about 9 min, encode about 4.5, 3 to 4 GB back in 3 to 4 min: **about $10** | about 10 min ESTIMATED: about $11 |
| bringing the farm up first | an inactive box of the present image: **34 s MEASURED** (activate, DEPLOYING, ACTIVE at 25 s, ready at 34 s; its disk is fresh) + 54 s self-test. No such box (the tools changed): **5 to 8 min MEASURED six times** (upload 1 to 3, build 3 to 5, schedule 45 s, start 10 s, self-test 54 s) | the same, twice |

The farm costs $32 an hour while it is up, used or not. Tonight by the ledger, to 01:47: 1,161 card-minutes = **$77** (five image builds and their
tests, about twenty minutes with two boxes up side by side during replacements, and from 00:11 other sessions' films, stills and sequences).

Browsers per card. MEASURED on the eight-card box, whole rough cut: 4 a card 145 s of rendering (page builds 35 to 41 s, then 6,100 to 8,350 frames a
minute), **6 a card 129 s** (builds 37 to 64 s, then 9,300 to 10,000), 8 a card about 140 s (builds to 80 s, then 8,200 to 9,800; the cards at
100 %). The benchmark says 8 (one card, steady state: 14.9 frames a second against 12.2 with four); on a whole film the longer page builds of 64
browsers at once eat the gain, and 64 browsers are about all the processes a box carries, so six (four at 3840x2160, where the benchmark found
eight worth 8 % more for twice the card memory). `--per-gpu N` overrides, up to 6.

## Proofs

- **The whole film, `--rough`, three times with the final dealing** (`out/logs/rtx_r2b_rtx3_summary.json`, `rtx4`, `rtx5`): 8,496 of 8,496 film
  frames, 36 pieces, 35 joins, timestamps even, no context lost, no browser died. `joincheck.py`: the 12 frames either side of three joins (film
  frames 2160, 4320, 6480) decoded from the film are each nearest to their own picture (0.60 to 0.97 levels from their own, 1.2 to 22.9 from a
  neighbour's); all 354 every-24th frames of the file against the frames themselves: largest mean difference 1.07 levels (the encode's loss). SEEN:
  four of the ten contact sheets of the every-24th set (the title over the tower, the corridor, cell, faces, the hall, the screens with their text,
  the fall, the closing card with its chart and its four lines): in order, nothing black but frame 0.
- **`--hd`, whole** (`rtx_r2b_hd1_summary.json`): 8,496 frames, 1,251 MiB at 29.6 Mbit/s, High 4.1, BT.709 limited; joins and every-24th check OK
  (largest 2.38 levels).
- **`--uhd`, 30 s** (film frames 1146 to 1866: the hall wide, the rows, the door, the four walking in, a face; `rtx_r2b_uhd30_summary.json`;
  `out/video/r2b_uhd30_uhd_silent.mp4`): 720 frames, 3840x2160 High 5.1 yuv420p BT.709 at 88.8 Mbit/s (317.5 MiB: the film's heaviest pictures at
  CRF 16), the 1920x1080 file at 12.3 Mbit/s, the small copy; 3 joins OK (one frame "cannot be told from its neighbour": the picture stands still
  there); no context lost in 720 4K frames. SEEN at 100 %: the hall's screen text, banners and rows are drawn at 4K, not enlarged
  (`lab/v11/rtx/farm/sheets/uhd30_f001200_crop100_0.jpg`).
- **Two cards, the same 24 frames, lossless**: card 0 and card 5, one browser each, 1920x1080, 16 samples, PNG (text screens, a face, the hall wide,
  the corridor, the fall, the closing card): **24 of 24 the same bytes** (`lab/v11/rtx/farm/work/cmp_card0_vs_card5.json`).
- **Two whole films against each other.** Runs 3 and 4 were on two different machines: 33 of 36 encoded pieces are the same bytes, and 350 of the
  354 every-24th frames; the four that differ: `deepseek_submit` (mean 0.013 levels, at most 8, 0.4 % of pixels more than one level apart) and
  `glm53_sheet` (mean 0.0002, at most 2). Runs 4 and 5 (the same box): 31 of 36 pieces. See "Not verified".
- **The picture against the Mac's and the benchmark's card**: the benchmark's twelve stills (1920x1080, own samples) from this box, one browser, in
  order: against the benchmark's one-card replica (another driver version) mean difference **0.003 levels**, 0.005 % of pixels more than 8 apart;
  against the Mac **1.21 levels**, per still what the benchmark measured for its card (0.85, 0.59, 2.19, 2.02, 2.68 ...). So `BENCH.md`'s verdict is
  this box's: the film, the B200 farm's picture, the screen-lit shots 2 to 2.5 levels darker than the Mac's, type and layout the Mac's. SEEN:
  `lab/v11/rtx/farm/sheets/mac_vs_box_s_t0149.00.jpg` (the wall of results: the same letters in the same places, a weaker glow round them).
- **Three-panel stretches**: r2b has none. SEEN in another session's film rendered through the farm (`out/rtx/r2e_a/every/f006840.jpg`): three panels
  with their gutters, as `tools/v10.py _tile` makes them.
- **Broken on purpose.** (1) The box's job stopped at frame 279 of 2,400: the command said "once more (frames on the box are kept)", the box rendered
  only what was missing, the film came out whole (2,400 frames, 9 joins, checked). (2) The command killed at frame 200 of 2,400 and run again: it
  found the job still running on the box, followed it, 55 s to the files. (3) A tree with a syntax error: failed in 1 s with the page's own
  message (`Unexpected identifier`); a tree importing a module that is not there: failed once, after 240 s, naming the 404
  (`lab/v11/rtx/farm/work/bsyn.log`, `b404.log`). (4) A second film while one is rendering waits its turn (`queued`): seen three times.
- **One film dealt as two jobs** (the dealing between boxes, tried with ONE box given the film twice over): 2,400 frames from 5 + 5 pieces of two
  jobs, 9 joins, checked.
- **`--audio`** on a finished film: the mix laid beside the picture without encoding (2,400 video frames, AAC beside them).
- **Stills and sequences from builders' trees**: other sessions ran dozens of `seq.sh` and `stills.sh` jobs from `lab/v11/fix/*/tree` while this was
  built (4K stills among them); mine: 4 stills of r2b in 56 s.

## Operations: several sessions, upgrades, the image, the money

- **The farm is shared the moment it is up.** One film's picture at a time per box, and at most 16 browsers of stills, sequences and black checks
  beside it; the rest wait (state `queued`). Before that rule two films at once (96 browsers) ran the box out of processes and mine fell over (00:12).
- **`up.sh` and `down.sh` are one at a time on this Mac** (a lock). A box that is to go (another image, a stale assembly tool) takes no new work, is
  **waited for while it has work in hand** (20 minutes at most) and only then brought down; when the cards allow (16 in all) its replacement is
  brought up beside it first. If the box's own tools changed (`tools/rtx/box/*`, `tools/farm/fast/lib.mjs`), stills and sequences are refused until
  the new box is up (6 to 8 minutes; `tools/render.mjs`'s hand-off then renders on the Mac): **so do not edit those files casually.** If only the
  assembly functions of `tools/v10.py` changed, stills go on on the old box meanwhile.
- **The image** (`lab/v11/rtx/farm/truss/`: `data/proj.tar`, fork 3's tar of assets, data and node_modules as of 22:30, a copy-on-write clone; the
  box's tools are copied in at each push). Files of assets/data/node_modules that changed since travel with each snapshot (42 MB at 01:20). The
  director's `tools/rtx/reimage.sh` rebuilds the tar from the live assets.
- **Money.** `up.sh` says the cards and the dollars an hour before it scales and refuses anything over 16 cards, counted by the API over this
  work's models. `status.sh` adds up card-minutes from `lab/v11/rtx/farm/ledger.jsonl` (each box from the moment it is scheduled to its
  deactivation). `lab/v11/rtx/STATE.md` (the FARM section) is rewritten by the tool from the API after every up and down.
- **The box's server** takes numbers, short names, lists of numbers, a query string for the film's page address (letters, digits and `_ . , = & % -`
  only), and the film's source as a tar that is unpacked into a folder of its own and only ever SERVED to Chrome; the one file `_tool/render.mjs` in
  it is read as text for its browser flags. No action runs a command or takes a path. The key of `~/.trussrc` is read by `tools/rtx/rtx.py` and sent
  only in the `Authorization` header to `api.baseten.co` and `model-<id>.api.baseten.co` (asserted in the code); it is in no file, log or image.
- Not mine, added by the director while this was being built: the hold (`lab/v11/rtx/HOLD` and its check in `rtx.py`), `tools/rtx/watchdog.sh` and
  `health.py`, `tools/rtx/reimage.sh`, the hand-off from `tools/render.mjs` (`lab/v11/rtx/ROUTE`, `route_fail.log`).

## Not verified, and known faults

- **`up.sh 16` (two boxes at once) was never run.** The dealing and the join across jobs were run with one box given the film as two jobs; two
  machines rendering one film at the same time were not. The 16-card columns are estimates.
- **The whole film at 3840x2160 was not rendered**; 30 seconds were. Its time, its size (3 to 4 GB for the 4K file at CRF 16 if the rest compresses
  like the hall; this Mac had 9 to 17 GiB free tonight) and whether 8,496 4K frames pass without a lost context are not known. The 4K assembly of
  frames WITH words (the closing card, with tonight's 4K grain in `tools/v10.py`) was not looked at: the 30 seconds have no words.
- **Two runs of a film are not the same bytes in a few shots** (3 to 5 of 36 pieces; in the sampled frames at most 8 levels in under half a percent
  of pixels: nothing to see). Units give every frame the same history within its unit in every run; what still differs must come from what the same
  page drew BEFORE the unit, which depends on which browser took which unit. Not looked into further. For the same reason, and because the cards'
  picture differs from the Mac's by the levels above, a frame can differ slightly from the Mac's: a film must come whole from the cards.
- **`--only <shots>`** and other selections with gaps: written, never run. `--audio` given at the first run (not on a finished film): the same code
  path as the join, not run by itself.
- **A replica that dies mid-film** (a node failure) was not provoked. Frames live on the box's disk only: a dead replica costs that box's unfinished
  pieces; the platform starts a new replica with an empty disk, and the same command sends the snapshot again and renders them.
- **A lost context** never happened in my runs (0 in about 60,000 frames of films, 720 of them 4K): the guard is `fast.mjs`'s own, and the path
  (browser ended, its frames to others) was not exercised here by a real loss.
- **The box does not fetch NVIDIA's graphics libraries** if a node lacks them (the benchmark's bad node): the self-test would call such a box unfit
  and `up.sh` would stop there; replacing it is by hand (`down.sh --now` for that box is not built either: deactivate it with the API or the console).
- The first film on a fresh box pays for cold shader caches (about 15 s here against the second; the benchmark saw minutes on a one-card replica
  with 14.8 CPUs). Nothing warms a box beyond the self-test's one frame.
- A page that imports a missing module is only found after 240 s (a 404 on something optional is normal, so it cannot fail at once).
- The every-24th-frame set is as big as a rough cut (218 MB; it comes back after the film, 10 s); at 4K it will be about 0.9 GB.
- Encodes are made by Debian 12's ffmpeg 5.1.9 on the box, joins by this Mac's ffmpeg 8.0.1. The files were probed and decoded here; they were not
  played on a phone or a television.
- What I did to things that were not mine: at 01:07 I deleted `out/rtx/_frames` (36 MB), the folder stills and sequences are downloaded into before
  they are moved: a download of another session in flight at that instant would have failed (none seen failing). The replacement of the box at
  01:31 to 01:39 (the last image) made stills and sequences fall back to the Mac for those minutes (7 failed hand-offs in `route_fail.log`). I
  stopped nobody's job; a sequence of another session that hung for thirty minutes on the 00:34 image was left to fail by itself.
- Proof films of mine (`out/preview_v11/r2b_rtx*.mp4`, their every-24th sets) were deleted, by me or by other sessions freeing the disk; the
  summaries (`out/logs/rtx_*_summary.json`), the logs and the sheets in `lab/v11/rtx/farm/sheets/` remain, and the 4K files of the 30 seconds.

## Files

`tools/rtx/`: `up.sh film.sh stills.sh seq.sh status.sh down.sh` (thin; all of it is `rtx.py`), `joincheck.py`, `sheet.py`, `cmp.py`;
`box/server.py` (the fixed actions), `box/job.py` (one job: render, assemble, check, encode), `box/drive.mjs` (the browsers), `box/pick.c` (the layer
that shows a browser one card), `box/config.yaml` (the image's recipe). `lab/v11/rtx/farm/`: `farm.json` (the boxes and what they were built from),
`ledger.jsonl`, `truss/` (the image as pushed), `logs/`, `sheets/`, `work/`. Summaries of tonight's runs: `out/logs/rtx_*_summary.json`.
