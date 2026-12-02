// blockcut.js: the clock of scene 3, the corridor (src/film/blockscene.js), in one place (v11 r2, the piece "tags"): how long the scene is, where its set-ups change, when
//   the order comes, and where the fall's memories of it begin. Three files read it, so that a change of timing is made HERE and nowhere else:
//     story.js   X.block (its length), MEMORIES (the three frames of this scene that come back in the fall)
//     shots.js   BLOCK_CUT and the scene's shots (one for each set-up)
//     blockscene.js   BLOCK_CUTS, the flare
//   It imports nothing (story.js imports nothing either).
// The scene was 396 frames (16.5 s) and four set-ups. It is 510 frames (21.25 s) and five:
//     blk_wide    0 .. 108    the doors, the lamps, the three step out (it was 132 frames: its last second was a still picture)
//     blk_punch   108 .. 258  all four in the depth of the corridor; Kimi comes up; the wind-up; the fist; DeepSeek's shock, its slow look; Kimi laughs
//     blk_arm     258 .. 387  GLM 5.4 turns from the joke to the bowed head beside it; the arm; the look between them, held two seconds; the order; they start
//     blk_order   387 .. 426  NEW: the giver of the order: the overseer at the lit end, its bar flaring, its arm out at them and round to the way to the hall
//     blk_line    426 .. 510  from behind: the one in front of each pair has set off, the other falls in behind it walking forward; single file to the lit end and left into the lobby
// v11 r3 hug (30 Nov): THE EMBRACE, AND THE FILE. The arm round the shoulders is a real embrace now (src/film/blockhug.js), and the scene ends on the single file, formed.
// Eight set-ups, 546 frames (22.75 s: a second and a half more than it was; the director allowed two):
//     blk_wide    0 .. 108    as it was (the lens 0.3 m further from the far wall; the light of his cell falls through his doorway onto the wall with HALL 4)
//     blk_punch   108 .. 240  18 frames shorter at its end (DeepSeek's look, complete at 9.6 s, is held 0.4 s and Kimi answers it; it stood 1.15 s on a still picture)
//     blk_arm     240 .. 349  he sees her fear, turns to her with his whole body, takes her in both arms; she gives; her eyes change; he looks over her head. The hold is here
//     blk_seen    349 .. 373  NEW: Kimi looks back, sees them, and looks away, kindly; DeepSeek, a ruler, has not noticed; the two far behind them, one shape under the well
//     blk_hug     373 .. 411  NEW: the two again, closer: the red flare and the buzzer strike while they hold each other; they start, come apart; her hands find each other again
//     blk_order   411 .. 450  as it was, one second later
//     blk_line    450 .. 510  as it was for as long as it lasts, one second later: the small one has set off; the tall one watches it go and steps in behind it
//     blk_file    510 .. 546  NEW: the file, formed: from behind and above, on its own line: four helmets and four names one above another, HALL 4 over them; the first turns into the light
//   The touch is still at 12.4 s (now 2.4 s into its shot); the flare is 3.5 s after it (it was 3.1); the order's own shot begins 1.225 s after the flare (it was 0.625).
//   The walks set off at 17.7 (GLM 5.3), 18.85 (DeepSeek), 18.98 (GLM 5.4) and 19.42 (Kimi): src/film/blockhug.js HUG_TUNE.walk.
/** Frames (24 a second). */
export const BLOCK_FRAMES = 546;
/** [name, its first frame, the frame after its last]. */
export const BLOCK_SETUPS = [['blk_wide', 0, 108], ['blk_punch', 108, 240], ['blk_arm', 240, 349], ['blk_seen', 349, 373], ['blk_hug', 373, 411], ['blk_order', 411, 450], ['blk_line', 450, 510], ['blk_file', 510, 546]];
/** Seconds into the scene: the overseer's bar flares (the order), and the beats the film's other parts name. */
export const BLOCK_BEATS = { punch: 7.68, armOn: 12.4, lookUp: 13.15, flare: 15.9 };
/** The embrace (seconds into the scene; src/film/blockhug.js acts to this table):
 *    see     his head goes from the joke to the bowed head beside him (0.2 s into blk_arm)
 *    breath  he draws himself up: the beat before he moves
 *    step    his left foot leaves the floor: he turns to her with his whole body
 *    touch   his right palm closes on her far shoulder (the cue `touch`; BLOCK_BEATS.armOn)
 *    give    she gives: knees, the near shoulder, the head (the cue `embrace`)
 *    rest    her helmet has come to rest against him; her eyes close
 *    arcs    her eyes are open again, two arcs
 *    over    he lifts his head and looks over hers, down the corridor
 *    best    the frame of the hold to hang (both names whole, her eyes arcs, his eyes on what is coming)
 *    mem     the window of the hold the fall's last memory can take, in one set-up (blk_arm): from her coming to rest to the cut to the two who see it */
export const BLOCK_HUG = { see: 10.2, breath: 11.2, step: 11.4, touch: BLOCK_BEATS.armOn, give: 12.62, rest: 13.1, arcs: 13.75, over: 13.9, best: 14.4, mem: [13.5, 14.5] };
/** Seconds into the scene at which each of the fall's memories of it begins (story.js MEMORIES `src` = X.block.a + this; src/film/endplan.js MEM_ORDER then adds its own
 *  `shift`, in frames, and shows 16 frames from there: both files are the ending's, and are not touched by this piece):
 *    punch     the fist lands on the memory's second frame
 *    arm       THE EMBRACE (v11 r3 hug). With the ending's shift of -2 frames the memory is frames 332 to 347 of the scene (13.83 to 14.46 s): the last sixteen frames but
 *              one of the hold in its own set-up (blk_arm ends at frame 348): her helmet against him, her eyes two arcs, his head coming up to look over hers. (It was:
 *              armOn + 0.4, the hand closed on the far shoulder.) A longer memory can begin as early as BLOCK_HUG.mem[0] (13.5 s: she has come to rest) and must end by 14.5
 *    corridor  THE FILE, FORMED (v11 r3 hug). With the ending's shift of -26 frames the memory is frames 516 to 531 of the scene (21.5 to 22.13 s): the four in one line,
 *              from behind and above (blk_file, frames 510 to 545). (It was 21.1: frames 480 to 495, in blk_line, the tall one still half a metre beside the line.) */
export const BLOCK_MEM = { punch: BLOCK_BEATS.punch - 0.04, arm: 334 / 24, corridor: 542 / 24 };
// v11 owner18 corr2: THE PUNCH AND THE EMBRACE IN ONE ANGLE (the owner's eighteenth block; src/film/blockboth.js). One more set-up, `blk_both`, on pages of its own
//   AFTER the scene's end: `at` seconds into the scene (page X.block.a + at: story.js X.both), `frames` long. In it the two in front play from `kd0` seconds on the scene's
//   clock and the two behind from `g0`; `flare` seconds into the shot the order strikes both (the scene's own BLOCK_BEATS.flare from there on); `fast`: seconds of the shot
//   over which the embrace's hold is run through to meet it; `mix`: [seconds after the order, seconds long] in which the two in front go over to the order's clock.
//   The film's cut: blk_wide, blk_both, blk_line, blk_file. The scene's eight set-ups above still stand (the fall's memories are frames of them).
// v11 jaw10 jawcorr5: (review26, the stranger: "5.4 hugs 5.3 before I know either of them": g0 10.5, it was 10.85: he LOOKS at the bowed head beside him for 0.7 s before he draws
//   himself up (it was 0.35 s); every beat of the embrace is 0.35 s later in the shot and its hold before the dark is 1.15 s (it was 1.5).
//   review26 N17: "DeepSeek's head goes from full profile to frontal in ONE frame, three frames after the red comes up": mix [-0.2, 0.3], it was [0.08, 0.25]: the two in
//   front go over to the order's clock IN THE DARK (from 0.2 s before the order): the lights die, their heads come to the front, the red finds them looking at it.)
export const BLOCK_BOTH = { at: 24, frames: 123, kd0: 6.43, g0: 10.5, flare: 4.0, fast: [3.1, 4.0], mix: [-0.2, 0.3] };
