# Common rules for the owner's fixes of 30 Nov (ninth and tenth blocks)

Project: /Users/ataha/Desktop/projects/at/deep-learning/looping/video/halden_world (a three.js film rendered offline through code). Always cd there.
zsh: use /bin/ls; use find, not globs; no "sleep N; cmd" chains (wait with an until-loop around /bin/sleep). Python:
/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python. Nothing in /tmp. No git. Never a raw full-command process listing.
No image or video model. No halo and no lamp over or behind a head. Name bands whole.

1. Read lab/v11/r3/BRIEF.md (house rules; sections 0 to 0c first), then refs/owner_notes_29nov/NOTES.md NINTH and TENTH BLOCKS (the owner's own words: they
   outrank every older brief and every watcher), then what your task names.
2. Work ONLY in your private tree lab/v11/fix/<key>/tree (if it exists, it is yours as it stands: `tools/fix_tree.sh diff <key>` shows what is already
   changed in it; if your task says make a fresh one: `mv tree tree_old; mv base base_old; tools/fix_tree.sh make <key>`). Never edit the live src/.
3. Render on the RTX farm: `node tools/render.mjs seq --root lab/v11/fix/<key>/tree --frames <page frames = page time x 24> --dir lab/v11/fix/<key>/work/o9/<shot>
   --fmt jpg --w 1280 --h 720 --spp 12` (page times: `python tools/v10.py info --root lab/v11/fix/<key>/tree`). Make strips of consecutive frames, open them
   with the Read tool, fix. AT MOST THREE ROUNDS. Append ten lines to lab/v11/fix/<key>/work/NOTES.md after each round.
4. NO REVIEWERS WILL RUN. The owner: "just give that to me." Hand over ONCE, fast: a new top section "The owner's ninth and tenth blocks" in
   lab/v11/fix/<key>/README.md: what is on the screen now, every file changed (mark changed lines `// v11 owner10 <key>:`), cut-list changes, the film's
   new length, the path of one strip or small video per changed shot, what you did not verify. Your final message is the same, in twenty lines.
