// nofly.js (v11 owner18 open3). NO FLY: the switch and the numbers the cut list needs, and nothing else (no import: story.js, shots.js and the node tools load this file).
// The owner, 30 Nov 15:5x (EIGHTEENTH BLOCK): "In the intro, there's no longer a fly ... The camera just pans out to him and to the cell that he is in at second
// 15-ish, and second 15 is when second 25 starts. ... It's just like a drone moving through. No more fly." / "By second 15, we're in the cell. Second 16, we're
// positioned. The camera angle is in the corner where it should be positioned".
//
//   NOFLY        true: no fly is drawn anywhere (the animal on the plate in frames 0 to 18 of the opening, the fly in the cell), nobody swats, and the cell scene's
//                first shot is the flight going on in by his window to the corner where `cell_wide` stands (src/open2/cellin.js), 64 frames, WITHOUT A CUT: it IS
//                `cell_wide` now, begun 64 frames sooner. false with ?k={"fly":1} in the page or HALDEN_FLY=1 in node: the film as it was (cell_fly, cell_face).
//   CELL_IN      frames of the cell scene's own clock (seconds x 24 after X.cell.a): `from` = where the cell scene begins in the cut now (the lens is at the join
//                of the opening flight), `wide` = the frame `cell_wide` began on (276: unchanged, and nothing after it is changed), `rest` = the frame at which the
//                lens has come to rest in the corner and is the wide set-up's own (276: film second 16.0). The wide's slow push began 0.4 s before 276 from
//                rest: the way in carries that drift for its last 0.4 s, so the place AND the speed of the lens join at 276
//   WAKE_LATE    seconds its waking is put back on the cell's clock (its first eye struck at 6.0 s, under the fly; now at 10.0 s = 28 frames into the shot, as the
//                lens comes round on it; its head is up as the lens comes to rest, and its look at the door, 11.78 s, is as it was)
export const NOFLY = (() => { try {
  if (typeof location !== 'undefined' && location.search) { const k = new URLSearchParams(location.search).get('k'); if (k && JSON.parse(k).fly) return false; }
  if (typeof process !== 'undefined' && process.env && process.env.HALDEN_FLY) return false; } catch (e) {} return true; })();
export const CELL_IN = { from: 276 - 64, wide: 276, rest: 276 };
export const WAKE_LATE = 4.0;
// v11 owner18 open3 (the director, 16:05: A SLOT, OFF BY DEFAULT): THE INTRODUCTION. A filmed clip of a person talking plays on the cell's wall screen as we arrive;
// from the corner (frame CELL_IN.rest) the lens pushes in until the clip is the whole frame, the clip is held full frame, on its last word the picture breaks up
// in static, and the lens pulls back to the same corner frame; then the cell scene goes on from frame 276 exactly as it does without the slot.
//   ON:   in the page  ?k={"introClip":"assets/intro/clip.mp4","introLen":24}   (introClip: a path the page can fetch, under the tree; "" or 1: no file, the grey
//         card INTRODUCTION with a running clock stands in; introLen: seconds the clip is held full frame, default 24)
//         in node (tools/v10.py info, the cut list)  HALDEN_INTRO_CLIP=<path or 1>  HALDEN_INTRO_LEN=<seconds>     (BOTH must be given the same way: the page
//         renders the frames, node says which frames are in the cut)
//   INTRO.push / tail / pull: seconds of the push-in, of static after the clip's last frame (still full frame), of the pull-out. The clip's own time 0 is the
//         first frame of the push-in (until then the wall screen shows its first frame); its full-frame part is clip time `push` .. `push + len`: THE CLIP MUST BE
//         push + len SECONDS LONG (1.5 + introLen), 16:9, the person speaking from 1.5 s on.
//   INTRO.a: the insert's own page time (the open2 hundred has 3560 .. 3599 free); INTRO.frames: its length.
export const INTRO = (() => { let on = false, clip = null, len = 24; try {
  if (typeof location !== 'undefined' && location.search) { const k = new URLSearchParams(location.search).get('k'), o = k ? JSON.parse(k) : {}; if (o.introClip !== undefined || o.introLen) { on = true; clip = typeof o.introClip === 'string' && o.introClip ? o.introClip : null; if (+o.introLen > 0) len = +o.introLen; } }
  else if (typeof process !== 'undefined' && process.env && (process.env.HALDEN_INTRO_CLIP || process.env.HALDEN_INTRO_LEN)) { on = true; const c = process.env.HALDEN_INTRO_CLIP; clip = c && c !== '1' ? c : null; if (+process.env.HALDEN_INTRO_LEN > 0) len = +process.env.HALDEN_INTRO_LEN; } } catch (e) {}
  // v11 owner21 intro2: THE NEW SCHEME (the owner's twenty-first block and the three additions of 18:30 to 18:42). All in WHOLE FRAMES of the insert (24 a second):
  //   at      the frame of the cell scene at which the insert is cut in (282: his head is up and his body at rest; it was CELL_IN.rest, 276, where he was still moving)
  //   strike  HE has raised his hand to the screen and it strikes on: CLIP SECOND 0 (the voice is laid from here; the clip then runs without a break, `rate` x real time)
  //   pushA .. pushB   the lens goes in, slowly, the clip playing on the tube; at pushB the clip IS the frame (clip second 7.5 = the sixth second of speech)
  //   pullA .. pullB   the lens comes away again (it begins 6.1 s before the last word); from pullB the clip plays on the tube in his cell and he watches
  //   last    the last word has been said (clip second 32.1)          off    HE switches it off (his hand is up): static on the tube, dying
  //   frames  the insert's length; the cell scene then goes on from its frame `at` (he looks to the door; the screen comes back BY ITSELF with the call)
  // `len` keeps its old meaning for the switch's sake (the clip is 1.5 + len seconds long: 31 for the owner's clip of 32.5 s); push/tail/pull are no longer used.
  // v11 owner21 intro2:
  on = on && NOFLY; len = Math.min(38, Math.round(len * 24) / 24); const rate = 1, clipFrames = Math.round((1.5 + len) * 24), cf = c => Math.round(c * 24 / rate);
  // v11 owner21 intro2:
  const at = 282, strike = 34, pushA = strike + cf(1.0), pushB = strike + cf(7.5), lastC = 1.5 + len - 0.4, pullA = strike + cf(lastC - 6.1), pullB = pullA + 108, last = strike + cf(lastC), off = strike + Math.ceil(clipFrames / rate), frames = off + 26;
  // v11 owner21 intro2: (it was: return { on, clip, len, push, tail, pull, a: 3560, frames, b: 3560 + frames / 24 })
  return { on, clip, len, rate, clipFrames, at, strike, pushA, pushB, pullA, pullB, last, off, a: 3560, frames, b: 3560 + frames / 24 }; })();
