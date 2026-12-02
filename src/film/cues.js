// cues.js: the film's sound cue sheet in FILM time, for whatever the cut list (story.js EDL) is when this is called.
//
//   const m = await import('/src/film/cues.js');
//   const sheet = await m.filmCues(window.film, await window.__film.cues());      // or simply: await m.sheet()
//   -> { duration: FILM_DURATION, events: [...], spans: [...], scenes, shots, picture, dropped, notes, edl, page }
//   node tools/render.mjs eval --w 640 --h 360 --js "import('/src/film/cues.js').then(m => m.sheet())"      (tools/sound/build_v10.sh does this and makes the mix)
//
// The page's own exporter (index.html, window.__film.cues()) writes v09's sheet on the page's time axis: the story clock 0..180 s, and from 1000 s the scenes outside
// it (story.js X). This module turns that into the sheet of the film as it is cut, and adds what the new scenes need. Nothing here is a fixed time: cut points come
// from story.js (EDL, filmTime, X), and every beat of a new scene is found by SAMPLING the film's own pure functions of time (direction.js directionAt and teleStateAt,
// the actors' rigs, the places' own modules), so when a scene is re-timed or trimmed the sheet follows. What is done, in order:
//   (a) every event of the page's sheet whose instant is in the film is kept, at filmTime(t); the others are dropped (counted in notes);
//   (b) every span is cut to the stretches of the film it overlaps: one span per stretch (a cut piece carries `whole`, the uncut length, so a pen span keeps its hand);
//   (c) a scene outside the story clock that plays in the hall inherits the ambience spans (every span type but 'pen') that cover its cut-in instant `at`, for its whole
//       length: the room does not drop out. A `lead` scene runs INTO `at`, so it takes what covers the instant just before; the others what covers `at` itself.
//       A scene with a `place` of its own (the exterior, the holding cell) gets that place's span instead ('ext', 'cell') and nothing of the hall;
//   (d) the new scenes' own sounds, each from the picture's own motion:
//       chair      the candidate's chair moves (direction.chair)                 servo    an arm is raised or lowered by its motors (reach, toHead, the overseer's arm)
//       ostep      a footfall of the overseer (its feet, read from the rig)      order    the hall's board gives an order (its big text comes up inside a scene): the klaxon
//       board      the board changes what else it says (its notice)              sting    the rule lands (eyeShock in the scene 'rule')
//       take, paper  the pen is taken up; a hand is laid on the sheet            spans    memo (the scene 'delib': the mix stays thin), hush ('decide': near silence until the eyes open)
//       key, enter   the keys typed in the picture (X[..].live) are the page's own, at gain 1: the lens is on the hands
//       the holding cell: blip, buzzer, relay, lock, servo, cstep and the span 'door';  the exterior: farthunder      (see PLACES below)
//   (e) events of the page's sheet that a new scene now shows are taken out (listed in `dropped` with the reason): the chair of a sitting-down the film now watches, and
//       the story's own RETURN of a line whose last keys are typed in the picture (X[..].live);
//   (f) what the page's sheet has only as a nominal time is read from the picture instead, in the story as in the new scenes (see CONTACTS below): every footfall of
//       every figure that walks (the page's own `step` events are then left out), and the instant each chair starts to move (the page's `chair` event moves there).
//
// CONTACTS: the instant of a sound that marks a contact is read from the rig AS IT IS POSED, never from a nominal gait or from the middle of a direction's curve
// (a pose eases the direction's curve once more, so the middle of a curve is not when anything lands).
//   a footfall    the instant a foot that was lifted STANDS FLAT again: its ankle joint within STEP.flat of the height it then stands at, and its toe joint within
//                 STEP.flat of where it then rests. (The heel touches a little before: up to 50 ms in the film's walk; the sound is then never ahead of the picture.) Found for every
//                 figure of film.actors wherever its direction walks (d.walk) or turns on the spot (d.pivot), and in a place whose scene poses its own figures.
//   a hand laid down ('paper')   the wrist is within SEEN.land of where it comes to rest.
//   the pen taken up ('take')    the fingers have closed on it: where the pen would sit in the hand (rig.penMatrixWorld) is within SEEN.grip of where it is then held.
//   a chair       it has moved SEEN.chair from where it stood (its scrape starts with it; before that nothing can be seen to move).
//   an arm ('servo')   the cue stays where the direction's curve starts to move (the motor starts to turn there, and its sound swells from nothing with the speed);
//                 `seen` on the cue says how long after it the wrist has travelled SEEN.move, which is when the move can be seen (for the rise from the bench in
//                 the cell: the hips). tools/sound/hs_scenes.py lays the sound so that it is HEARD at t + seen (servo_lead()).
// Event and span types are those of tools/sound/make_sound.py (its header lists them). Extra fields: `page` = the page time the cue was taken from, `scene` = the scene
// outside the story clock it belongs to, `src` = where a place's beat was read (given | film | module | lab).
// `picture` lists what happens in the picture of the new scenes, in film time, with the cue that goes with each: the table to check a mix against.
//
// PLACES (the exterior, the holding cell). Their beats are read, in this order, from
//   1. opts.scenes = { cell: { t0, cues: [{ t, type, b? }], steps: [{ t, foot? }] }, ext: { t0, lightning: [..] } }     t0: page time of the scene's start (default X[..].a);
//      a time at or after t0 is a page time, a smaller one is seconds into the scene.  film.sound, if the film has one, is read the same way;
//   2. the film itself: what film.js keeps of src/film/cellscene.js bindCellScene() ({ T0, cues, steps, pose }: the feet are read from the rig as it is posed, so the steps
//      fall on the heel like every other step of the film) and of src/world/exterior.js createExterior() ({ start, duration, lightning: seconds after start });
//   3. the modules' own clocks: CELL_CLOCK and CELL_ACT (/src/world/cell.js, /src/film/cellscene.js, else the copies under /lab/v10/cell), EXTERIOR.lightning
//      (/src/world/exterior.js, else /lab/v10/exterior). Without the film's own object a module clock is used only if its scene is as long as the film's stretch
//      (the cell to within half a second, the exterior to a frame). opts.lab = false leaves the lab copies out.
//   Cell cue names (cellscene.js's own): print -> blip, chime -> buzzer, relay -> relay, latch -> lock, door (t..b) -> span 'door', servo -> servo; steps -> cstep.
//   Without beats a place still gets its ambience span, and `notes` says what is missing.
//
// v11 (the fictional cut). Everything below is found on the running film as above, and none of it is active for a film that has none of these things (the v10 film's
// sheet is the same with and without this part: tools/sound/regress_v11.sh). The hand-over is lab/v11/sound/README.md. In short:
//   (g) the screen with folders (src/screen/gui.js): `mouse` = every press of a mouse button (clickTimes()); `alarm` = the screen's own alarm when the red box comes up
//       (timeOf('denied'), timeOf('restricted')); the page's `denied` hit, its cold `tone` and its confirmation blips are moved to the screen's own instants;
//   (h) the incident files (src/screen/files.js events, on the glass from timeOf('open:incidents')): `fpage`, `fstamp` (the last one `heavy`: DECLINED), `fred`, `fline`;
//       the span `memo` while they run (the mix thins) and the span `void` from DECLINED to the end of the scene (nothing);
//   (i) the hall on its feet (src/film/hall2.js): `signal` = the tone on which the hall sits; `sitwave` = the 448 going down, one event for each window on the hall clock,
//       carrying every body and chair that lands in it (from the crowd's own cues and the sitting clips); the `crowd` spans are scaled by the share of the hall that is
//       at its keys (nobody types standing); the three friends' chairs;
//   (j) the pen (story.js tenCues(), film.sheetPlan): `twirl` (set turning, caught), the span `slide` (the sheet drawn over the desk), one `pen` span for each letter;
//   (k) THE COMING: the span `coming` while the board's order stands (the room's typing goes down under the overseer's steps); the overseer's footfalls there are
//       levelled by how near it is to the candidate it comes for, not to the lens;
//   (l) the places v11 adds (corridor, shaft, daylight door: spans `corridor`, `well`, `day`): every footfall of every figure read off the rigs (`pstep`), and each
//       scene's own cue list (bs.cues, es.cues, os.cues: `crelay`, `cbolt`, span `cdoor`, `knock`, `pat`, `cbuzz`, `pservo`, `release`, `shove`, span `wind`, `eyesout`);
//   (m) its life in flashes (story.js MEMORIES): each memory's stretch gets the room and the events of the instant it shows, cut hard (`edge`);
//   (n) a thunder that struck in a stretch the cut leaves out is still rolling when the film cuts in: `lightning` with `cutin`;
//   (o) the loudspeaker (lab/v11/voice): `voice`, placed where the picture gives the instant (see VOICE below);
//   `mix`: what the mixer cannot read from the events alone (where the hall is entered, where the files' music is cut, that the files have no heartbeat).
// v11, round two (the film as the owner's sixth block re-made it; the hand-over is lab/v11/sound2/README.md; tools/sound/hs_v11b.py makes the sounds):
//   (t) the flight (the lens is a fly: span `fly`, `land`, `swat`, `intake`)   (u) a body that laughs (`rattle`)   (v) the hand at the computer (`handon`, span `mmove`)
//   (w) the count on its own sheet (`count`, `held`), the wink, the yawn's breath (span `air`)   (x) the other three: `neck`, their chairs, their pens
//   (y) the hush while it thinks at TIME   (z) THE COMING: the typing dies row by row (span `rows`), the board goes red, the drag (span `drag`)
//   and in the parts above: the files are seen to open (`fopen`, spans `ftype`, `fcount`) and are shut by a blow on a key (`keyblow`: the nothing after DECLINED
//   ends there); the board's words are carried on its cue and say which line the loudspeaker speaks; the proctor's feet (a direction that places feet by `then`);
//   the bridge: its toes scrape as it is dragged (span `scrape`), the hit (`shove` with `hit`), the wind by the fall's own clock, the white (`white` on the span).
// v11, round three (the film as the owner's eighth block re-made it; the hand-over is lab/v11/sound3/README.md; tools/sound/hs_v11c.py makes the sounds). Marked "v11 r3":
//   feet: a figure its scene poses on its feet (`own` with `fig`) or that stands at its desk (`stand`) is read for footfalls as one that walks; in a place, the floor
//   is where a foot stands most often, a footfall must STAND, a foot on stairs is one that comes to rest, and a footfall the film shows slowed carries `rate`;
//   (zf) her fight: `grip`, `thud` and `blow` (kind floor: hip, shoulder, HELMET), spans `creak`, `skid`, `bslide`, `drag` (his heels), `alone`;
//   (zr) the blow: a fist (`by`), span `stun` (the twelve frames), `lampswing`, `penroll`, her hand on his arm;   (zs) `out`: his feet trailing (span `skid`);
//   (zw) `words`: a word in a visor (a mark, no sound);   the files: the telephone (span `fbuzz`, mark `fcallend`);
//   the ending as end3 re-made it (part (l), R3_CUE): `pdoor`, `blow` (catch, strike), `grip`, `thud` (rail, her-lands, her-body-on-grating), `shove` (kind kick),
//   spans `creak`; the marks `still`, `stepback`, `off`, `reach`, `snapout`; `air` on the shaft's span (the place's air goes with the picture's clock); a memory
//   shorter than MEM_HEARD is not heard (the fall's sound runs on under it); the white: marks `quote`, `quoteby`, `card`, `lastline`, `inkout`.
import * as STORY from './story.js';
import * as DIRECTION from './direction.js';
import * as SHOTBOOK from './shots.js';
// (namespace imports: these three files are still being worked on, and a named import of something one of them renames would stop this module from loading at all.
//  What must be there is checked here, with a plain message; what only words a note is optional.)
const need = (m, file, names) => { for (const k of names) if (m[k] === undefined) throw new Error(`cues.js: ${file} no longer exports ${k}`); return m; };
const { T, X, EDL, FILM_DURATION, filmTime } = need(STORY, 'story.js', ['T', 'X', 'EDL', 'FILM_DURATION', 'filmTime']), FPS = STORY.FPS ?? 24;
const { directionAt, teleStateAt } = need(DIRECTION, 'direction.js', ['directionAt', 'teleStateAt']);
const { SHOTS, shotAt } = need(SHOTBOOK, 'shots.js', ['SHOTS', 'shotAt']), WALK = SHOTBOOK.WALK || [];

// v11 owner21 sound4: the loudspeaker is out of the film (the owner, 30 Nov). ?k={"voice":1} brings its cues back.
const NO_VOICE = (() => { try { const q = new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('k'); return !(q && JSON.parse(q).voice === 1); } catch (e) { return true; } })();
const DT = 1 / 240, FEET_DT = 1 / 120, EPS = 1e-9, r4 = x => Math.round(x * 1e4) / 1e4, r3 = x => Math.round(x * 1e3) / 1e3;
// How a footfall is read off a rig (metres): lift = how far an ankle must rise over where it stands for the foot to count as lifted; flat = how near the ankle and the
// toe must be to where they then stand for the foot to stand flat again; jump = a move between two samples that can only be a cut.
// near = the ankle and the toe this close to their lowest: the foot is nearly down, and where it then STANDS is looked for in the next `ahead` seconds (it must
// stay down for `stand` seconds: a foot that the cut takes away before that never stood in the shot).
// lead = how long before the instant it stands flat a footfall is cued (0: on it. The heel touches up to 50 ms before in the film's walk; up to 0.02 keeps the sound
// inside "never more than half a frame before the picture", should the steps ever be heard as late).
const STEP = { lift: 0.027, flat: 0.005, near: [0.02, 0.035], ahead: 0.25, stand: 0.06, jump: 0.3, lead: 0 };
// When something has happened in the picture (metres): move = a wrist has travelled this far (the move can be seen); chair = a chair has; land = a wrist is this near
// where it comes to rest (the hand is down); grip = the pen's place in the hand is this near where it is held (the fingers have closed on it).
const SEEN = { move: 0.01, chair: 0.005, land: 0.004, grip: 0.003 };
// story.js X[..].place -> the span type that carries the place's own ambience. A place that is not listed has NO sound of its own yet (the hall's room tone plays
// on under it, and `notes` says so). To give a new place the holding cell's room and its footsteps for the time being, list it here as 'cell'
// (e.g. corridor: 'cell'): every footfall found on the rigs there is then cued as a `cstep`.
// (white: the white the fall ends in and the closing card stands in: a place with NO sound of its own. Nothing of the hall is heard in it either)
const PLACE_SPAN = { exterior: 'ext', cell: 'cell', corridor: 'corridor', shaft: 'well', out: 'day', white: 'white' };
// v11: the places whose figures' footfalls are cued as `pstep`, and what they walk on (tools/sound/hs_v11.py makes the floor).
const PLACE_FLOOR = { corridor: 'concrete', well: 'grating', day: 'wet' };
// v11: a place scene's own cue list (bs.cues, es.cues, os.cues) -> the cue type of the sheet. null = the picture has a moment there that makes no sound of its own
// (a halt is the last footfall; words in a visor are silent; a flash is cut in from another scene: see MEMORIES).
const PLACE_CUE = { relay: 'crelay', latch: 'cbolt', door: 'cdoor', knock: 'knock', touch: 'pat', buzzer: 'cbuzz', servo: 'pservo', release: 'release', hands: 'pat', shove: 'shove', wind: 'wind', 'eyes-out': 'eyesout',
  halt: null, words: null, flash: null, stop: null, go: null,
  // (the bridge and the fall as they are since 29 Nov 22:42. drag: it is dragged along the bridge, and the treads of the two that drag it carry that; knees, palms:
  //  it comes down on the grating, two hits of the floor's own sound each; rise: it gets up by its motors; wind-up: an arm is drawn back; white: the picture
  //  goes white to the end of the scene, and the place's sound goes out with it)
  // (v11 r2: drag -> the span `scrape`: its toes over the grating, as hard at each instant as the rig has them travel while they are down)
  drag: 'scrape', stand: null, knees: 'knees', palms: 'palms', rise: 'pservo', 'wind-up': 'pservo', white: 'whiteout', shutter: 'shutter', 'shutter-down': 'shutdown',
  turn: 'pservo',      // (v11 r3: `turn` in the corridor to the day: the smallest turns back, her whole body: the scene's own cue, which had no sound)
  embrace: 'pat' };    // (v11 r3: `embrace` in the corridor as the piece "hug" re-made it (src/film/blockhug.js hugCues): the instant she gives and her helmet comes to rest against him: a 'pat' of kind 'embrace', softer than his hand on her shoulder (kind 'hand', the scene's `touch`, which stays the first contact))
const PLACE_SEEN = { relay: 'the lamp over a door changes', latch: 'a door unlocks', door: 'a door slides', knock: 'the fist lands on the arm', touch: 'a hand is laid on a shoulder', buzzer: "the overseer's order", servo: 'a body turns, or an arm goes out',
  release: 'the hands on its arms open', hands: 'two palms arrive on its chest', shove: 'the shove', wind: 'it falls', 'eyes-out': 'its eyes go out', drag: 'it is dragged along the bridge', shutter: 'the shutter at the dark end starts down', 'shutter-down': 'the shutter is down', stand: 'it stands', knees: 'its knees come down on the grating', palms: 'its palms come down on the grating', rise: 'it gets up', 'wind-up': 'an arm is drawn back', white: 'the picture begins to go white', halt: 'they halt', words: 'the words come up in its visor', stop: 'the smallest has stopped', go: 'it walks on', turn: 'the smallest turns back to the dark', embrace: 'she gives: her helmet comes to rest against him' };
// v11: how hard a memory is cut into the fall (half the cross-fade, s): a cut, without a click.
const MEM_EDGE = 0.006;
// (v11: `strike` = an eye comes on as it wakes: a small relay behind the visor. `tone`, the tone that wakes it, is the loudspeaker's: see (o) VOICE.)
const CELL_CUE = { print: 'blip', chime: 'buzzer', buzzer: 'buzzer', relay: 'relay', latch: 'lock', lock: 'lock', servo: 'servo', strike: 'relay' };
const CELL_GAIN = { blip: 0.6, buzzer: 0.8, relay: 0.7, lock: 1, servo: 0.5 };
// v11, round three (lab/v11/sound3): the film as the owner's eighth block re-made it. A place scene's own cue (src/film/endscene.js since the piece `end3`: the
// run, the fight on the gangway, the step back, the reach) -> what the sheet makes of it: [cue type, its fields, what the picture has there]. `kind` is the SCENE'S
// OWN NAME for the moment wherever the type is not that name: the tools that lay music look a moment up by the name its scene gives it (tools/music/playlist_cut.py
// Film.moment(), tools/score/make_score.py). A type of hs_v11c.MARKS makes no sound: the moment is in the sheet so that music can hang on it.
//   null: nothing of its own (her feet are read off the rig; a span of the fight is the span `creak`, below). `span`: seconds, where the scene gives no end.
const R3_CUE = {
  'her-stairs': null, 'her-run': null, 'her-leaps': null,
  'her-door': ['pdoor', { who: 'glm53', kind: 'her-door' }, 'she throws the door open: the bar, then the leaf against its stop'],
  catch: ['blow', { who: 'overseer', on: 'glm53', kind: 'catch' }, 'her chest meets the forearm: she is stopped'],
  grab: ['grip', { who: 'overseer', on: 'glm53', kind: 'grab', hands: 2 }, 'two black hands close on her arm'],
  twist: ['creak', { kind: 'twist', span: 0.6 }, 'she twists under the arm that holds her'],
  haul: ['creak', { kind: 'haul', span: 0.4 }, 'she is hauled round by her arm'],
  strike: ['blow', { who: 'glm53', on: 'overseer', kind: 'strike' }, 'the heel of her hand in the visor'],
  rail: ['thud', { who: 'overseer', kind: 'rail' }, 'it goes back against the rail'],
  wrap: ['grip', { who: 'overseer', on: 'glm53', kind: 'wrap', hands: 2 }, 'arms close round her from behind'],
  lift: ['creak', { kind: 'lift', span: 0.35 }, 'she is lifted off the deck'],
  still: ['still', { who: 'glm53' }, 'she sees him look, and is still'],
  wink: ['wink', { who: 'hero', gain: 0.6 }, 'he winks'],
  step: ['stepback', { who: 'hero', kind: 'step' }, 'his foot begins to leave the deck (no foot lands)'],
  off: ['off', { who: 'hero' }, 'his weight is past the edge: he falls'],
  'her-lands': ['thud', { who: 'glm53', kind: 'her-lands' }, 'she comes down out of its arms on the grating'],
  'her-body-on-grating': ['thud', { who: 'glm53', kind: 'her-body-on-grating' }, 'her body comes down on the grating at the lip'],
  reach: ['reach', { who: 'glm53' }, 'her arm is at full stretch'],
  'snap-out': ['snapout', { who: 'hero', kind: 'snap-out' }, 'he snaps out of the last memory'] };
// a memory cut into the fall is HEARD (the room and the events of the instant it shows, cut in hard) only if it is this long (s); a shorter one is a picture, and
// the fall's own sound goes on under it (lab/v11/sound3/README.md: decided by measurement of what the two scores lay there)
const MEM_HEARD = 1.0;
const CELL_SEEN = { print: 'the notice starts to print', chime: 'the notice is complete: the call', relay: 'the lamp over the door changes', latch: 'the door unlocks', servo: 'it starts to rise', strike: 'an eye comes on', tone: 'the tone that wakes it', head: 'its head comes up' };

/** The film's stretches: page time a..b at film time f. */
const STRETCH = (() => { let f = 0; return EDL.map(([a, b]) => { const s = { a, b, f }; f += b - a; return s; }); })();
/** The parts of the page-time interval [a, b) that are in the film: [{ a, b (film time), pa, pb (page time) }]. */
export function inFilm(a, b) { const out = []; for (const s of STRETCH) { const lo = Math.max(a, s.a), hi = Math.min(b, s.b); if (hi > lo + EPS) out.push({ a: r4(s.f + lo - s.a), b: r4(s.f + hi - s.a), pa: lo, pb: hi }); } return out; }
const gridDt = (a, b, dt) => { const n = Math.max(2, Math.round((b - a) / dt)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); }, grid = (a, b) => gridDt(a, b, DT);
const dist3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/** Stretches in which a sampled vector quantity moves: it travels at least `min` (its own units) and is at some instant faster than `fast` per second; a move begins
 *  and ends where its speed passes `slow`. -> [{ a, b, travel, peak, v: the speed at 12 instants of the move, 1 = its fastest }] */
function movesOf(ts, P, { min = 0.25, fast = 0.6, slow = 0.15, minDur = 0.06 } = {}) {
  const n = ts.length, sp = new Float64Array(n);
  for (let i = 1; i < n; i++) { let d = 0; for (let k = 0; k < P[i].length; k++) d += (P[i][k] - P[i - 1][k]) ** 2; sp[i] = Math.sqrt(d) / (ts[i] - ts[i - 1]); }
  sp[0] = n > 1 ? sp[1] : 0; const out = []; let i = 1;
  const at = t => { const x = Math.min(n - 1.001, Math.max(0, (t - ts[0]) / (ts[1] - ts[0]))), k = Math.floor(x); return sp[k] + (sp[k + 1] - sp[k]) * (x - k); };
  while (i < n) { if (sp[i] <= slow) { i++; continue; } let j = i, peak = 0, travel = 0; while (j < n && sp[j] > slow) { peak = Math.max(peak, sp[j]); travel += sp[j] * (ts[j] - ts[j - 1]); j++; }
    const a = ts[i - 1], b = ts[j - 1]; if (peak >= fast && travel >= min && b - a >= minDur) out.push({ a, b, travel, peak, v: Array.from({ length: 12 }, (_, k) => r3(Math.min(1, at(a + (b - a) * (k + 0.5) / 12) / peak))) });
    i = j; }
  return out;
}
/** The instant at which a sampled scalar first passes `level` going up (or down), linearly interpolated; null if it never does. */
function crossing(ts, vs, level, up = true) { for (let i = 1; i < ts.length; i++) { const a = vs[i - 1], b = vs[i]; if (up ? a < level && b >= level : a > level && b <= level) return ts[i - 1] + (ts[i] - ts[i - 1]) * (level - a) / (b - a); } return null; }

/** The instant a sampled quantity (a vector per sample) has first gone `dist` from where it was at ts[i0], linearly interpolated; null if it never does. */
function leaves(ts, P, i0, dist) { const p0 = P[i0], far = p => { let d = 0; for (let k = 0; k < p0.length; k++) d += (p[k] - p0[k]) ** 2; return Math.sqrt(d); }; let prev = 0;
  for (let i = i0 + 1; i < ts.length; i++) { const d = far(P[i]); if (d >= dist) return ts[i - 1] + (ts[i] - ts[i - 1]) * (dist - prev) / Math.max(1e-12, d - prev); prev = d; }
  return null; }
/** The instant a sampled point comes within `near` of where it ends (the last sample), linearly interpolated; null if it starts that near or never gets there. */
function arrives(ts, P, near) { const end = P[P.length - 1];
  for (let i = 1; i < ts.length; i++) { const a = dist3(P[i - 1], end), b = dist3(P[i], end); if (a > near && b <= near) return ts[i - 1] + (ts[i] - ts[i - 1]) * (a - near) / Math.max(1e-12, a - b); }
  return null; }

const FEET = [['L', 'LeftFoot', 'LeftToeBase'], ['R', 'RightFoot', 'RightToeBase']];
/** Both feet of a rig at the instants ts, as poseAt(t) poses it: for each foot and instant [ankle x, y, z, toe joint y], or null where the figure is not in the picture
 *  (poseAt returns false, or leaves its root hidden). */
function feetOf(rig, poseAt, ts) { const F = { L: [], R: [] };
  for (const t of ts) { const ok = poseAt(t) !== false && rig.root.visible !== false;
    for (const [k, b, toe] of FEET) { if (!ok) { F[k].push(null); continue; } const a = rig.worldPos(b).toArray(); F[k].push([a[0], a[1], a[2], rig.worldPos(toe).y]); } }
  return F; }
/** When feet come down, from feetOf(): [{ t, foot: 'L' | 'R', p: the ankle, kind: 'step' | 'close', lift: 0..1, rise (m) }]; `raw` gets the curves.
 *  A foot has LANDED at the instant it STANDS FLAT again after being lifted (its ankle STEP.lift or more over the height it usually stands at): its ankle joint is
 *  within STEP.flat of the height it then stands at, and its toe joint within STEP.flat of where that then rests (the lowest each gets in the STEP.ahead seconds after
 *  the foot is nearly down: so a walk clip and a standing pose that hold the ankle a millimetre apart read alike). The instant is interpolated between samples.
 *  (The first build took the ankle coming down to 15 % of its lift: 20 to 70 ms before the foot touched, by a geometry of the heel, and 7 to 78 ms before it stood;
 *  an independent check found those cues early. The film's own cellscene.js lists these same instants, to the 1/48 s of its table.)
 *  `lift` is how high the foot went, as a share of the highest step: a small step taken while turning on the spot is a soft one.
 *  A foot in the air where the samples begin (a scene that opens, or is cut into, in mid stride) is taken to be in a full stride. Where the figure is away (null) or
 *  jumps (a cut inside the stretch), the reading starts afresh; a foot that is cut away before it has stood for STEP.stand seconds gives no footfall.
 *  A foot that is drawn up beside the other without being lifted, as the last move of a halt, gives a 'close' where it comes to rest. */
function footfalls(ts, F, raw = null, known = null, o3 = null) {
  // (v11 r3, lab/v11/sound3: o3 = { strict, lift, touch }, each off for a film before round three.
  //  strict: a foot has landed only if it then STANDS: from the sample at which it is flat it stays within 2 mm of flat for STEP.stand. Without it a foot that passes
  //    the floor's level on its way DOWN past it, slowly, was a footfall: the candidate steps back off the gangway in slow motion.
  //  lift: how far an ankle must rise to count as lifted (m), in place of STEP.lift: in the fight a foot is planted again 25 mm from where it was dragged to.
  //  touch: a foot that comes down to the floor and is up again before it has stood (its ankle at a lowest point within 2 cm of where it stands, its toe joint within
  //    35 mm, and 15 mm higher again within a tenth of a second) has TOUCHED: kind 'touch', at the first instant it is within STEP.flat of that lowest point.
  //    A heel set down and snatched up as a figure changes its step; the last push of a run before a leap.)
  //  and, whenever o3 is given: a foot first seen HALF the lift over where it stands and coming down (1 mm or more to the next sample) is in a stride (GLM 5.3 is
  //    first posed on the gangway with her right foot 26 mm up, a sixteenth of a second before it lands: on one grid that was a footfall, on another none); and a
  //    foot has come down only if where it comes to rest is the lift UNDER the highest it was (she lifts a foot 20 mm at her desk and sets it back 7 mm short of
  //    the floor: one reader had that for a step, the other for nothing).)
  const strict = !!(o3 && o3.strict), LIFT = (o3 && o3.lift) || STEP.lift, touch = !!(o3 && o3.touch), r3f = !!o3;
  // (v11 r2: `known`, { L: [ankle, toe], R: [ankle, toe] }: the heights each foot STANDS at, where the caller has read them better than as the lowest 5 % of
  //  the stretch: the places, below, where a figure kneels and falls)
  const out = [], n = ts.length, dt = n > 1 ? ts[1] - ts[0] : DT, w = Math.max(1, Math.round(0.025 / dt)), ahead = Math.max(2, Math.round(STEP.ahead / dt)), stand = Math.max(1, Math.round(STEP.stand / dt));
  if (raw) Object.assign(raw, { t0: ts[0], dt, L: F.L.map(p => p && p.map(r4)), R: F.R.map(p => p && p.map(r4)) });
  for (const k of ['L', 'R']) { const P = F[k], ok = P.filter(Boolean); if (ok.length < 8) continue;
    const ys = ok.map(p => p[1]).sort((a, b) => a - b), tys = ok.map(p => p[3]).sort((a, b) => a - b), lo = known && known[k] ? known[k][0] : ys[Math.floor(0.05 * ys.length)], toe0 = known && known[k] ? known[k][1] : tys[Math.floor(0.05 * tys.length)], clr = ys[ys.length - 1] - lo;
    if (clr < LIFT) continue;
    // thr: under it a foot is low (for the slide of a halt); jumped: between this sample and the one before the figure is somewhere else
    const thr = lo + Math.max(0.02, 0.1 * clr), jumped = i => i > 0 && P[i] && P[i - 1] && Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]) > STEP.jump;
    let up = false, peak = 0, fresh = true, seg = 0, landed = 0, go = -1, dist = 0;
    for (let i = 0; i < n; i++) { const p = P[i], q = i > 0 ? P[i - 1] : null;
      if (!p) { fresh = true; continue; }
      if (jumped(i)) fresh = true;
      if (fresh || !q) { fresh = false; up = p[1] > lo + LIFT || (r3f && p[1] > lo + LIFT / 2 && i + 1 < n && !!P[i + 1] && !jumped(i + 1) && P[i + 1][1] < p[1] - 0.001); peak = up ? lo + clr : 0; seg = i; landed = i; go = -1; continue; }
      if (!up) { if (p[1] > lo + LIFT) { up = true; peak = p[1]; go = -1; } }
      else { peak = Math.max(peak, p[1]);
        if (p[1] < lo + STEP.near[0] && p[3] < toe0 + STEP.near[1]) {
          // nearly down. Where it then stands: the lowest its ankle and its toe get while it stays there
          let j = i, a0 = p[1], t0 = p[3]; while (j + 1 < n && j - i < ahead && P[j + 1] && !jumped(j + 1) && P[j + 1][1] <= lo + LIFT) { j++; a0 = Math.min(a0, P[j][1]); t0 = Math.min(t0, P[j][3]); }
          const gap = r => Math.max(r[1] - a0, r[3] - t0) - STEP.flat; let m = i; while (m < j && gap(P[m]) > 0) m++;
          let stays = true; if (strict) for (let q2 = m; q2 <= m + stand; q2++) if (q2 > j || gap(P[q2]) > 0.002) { stays = false; break; }
          if (j - i >= stand && gap(P[m]) <= 0 && stays && (!r3f || peak - a0 >= LIFT)) { const a = gap(P[m - 1]), b = gap(P[m]), t = a > 0 ? ts[m - 1] + (ts[m] - ts[m - 1]) * a / (a - b) : ts[m];
            up = false; landed = m; go = -1; out.push({ t: t - STEP.lead, foot: k, p: P[m].slice(0, 3), kind: 'step', lift: Math.min(1, (peak - lo) / clr), rise: r4(peak - lo) }); i = m; continue; } }
        // (v11 r3, `touch`: it comes down to the floor and is up again before it has stood)
        if (touch && i + 1 < n && P[i + 1] && !jumped(i + 1) && p[1] <= q[1] && p[1] < P[i + 1][1] && p[1] <= lo + 0.02 && p[3] <= toe0 + STEP.near[1] && peak - p[1] >= LIFT) { let hi = p[1]; for (let j2 = i + 1; j2 < n && j2 <= i + Math.round(0.1 / dt) && P[j2] && !jumped(j2); j2++) hi = Math.max(hi, P[j2][1]);
          if (hi - p[1] >= 0.015) { let m2 = i; while (m2 > seg && P[m2 - 1] && P[m2 - 1][1] >= p[1] && P[m2 - 1][1] - p[1] <= STEP.flat) m2--; out.push({ t: ts[m2], foot: k, p: p.slice(0, 3), kind: 'touch', lift: Math.min(1, (peak - lo) / clr), rise: r4(peak - lo) }); peak = p[1]; landed = i; } } }
      // on the floor: drawn up beside the other foot without leaving it
      if (!up && i - w >= Math.max(seg, landed) && P[i - w]) { const sp = Math.hypot(p[0] - P[i - w][0], p[2] - P[i - w][2]) / (ts[i] - ts[i - w]), low = p[1] < thr;
        if (go < 0 && sp > 0.5 && low) { go = i; dist = 0; }
        else if (go >= 0) { dist += Math.hypot(p[0] - q[0], p[2] - q[2]); if (sp < 0.25 || !low) { if (dist >= 0.25 && low) out.push({ t: ts[i], foot: k, p: p.slice(0, 3), kind: 'close', lift: 0.5, rise: 0 }); go = -1; } } } } }
  return out.sort((p, q) => p.t - q.t);
}

/** Things film.js may keep of the two places: the result of bindCellScene() and of createExterior(), wherever it puts them. */
const cellLike = o => Array.isArray(o.cues) && Array.isArray(o.steps), extLike = o => typeof o.start === 'number' && typeof o.duration === 'number' && !!(o.panel || o.lights || o.fog) && typeof o.cam === 'function';
function findOn(film, test) { const seen = new Set(), plain = v => v && typeof v === 'object' && !Array.isArray(v) && !v.isObject3D && !v.isMaterial && !v.isTexture && !v.isBufferGeometry;
  const look = (o, depth) => { if (!plain(o)) return null; let keys; try { keys = Object.keys(o); } catch (e) { return null; } if (keys.length > 80) return null;
    for (const k of keys) { let v; try { v = o[k]; } catch (e) { continue; } if (!plain(v) || seen.has(v)) continue; seen.add(v); try { if (test(v)) return v; } catch (e) { /* not it */ } if (depth > 0) { const r = look(v, depth - 1); if (r) return r; } } return null; };
  return look(film && film.parts, 1) || look(film && film.scenes, 1) || look(film, 0); }
const tryImport = async urls => { for (const u of urls) { try { const m = await Promise.race([import(/* @vite-ignore */ u), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 8000))]); if (m) return { m, url: u }; } catch (e) { /* not there */ } } return null; };

/** The cue sheet of the film as it is cut. film: the built film (window.film); base: the page's own sheet (window.__film.cues()); opts: { scenes, lab, debug }. */
export async function filmCues(film, base, opts = {}) {
  const events = [], spans = [], dropped = [], notes = [], picture = [], scenes = [], debug = opts.debug ? { feet: {} } : null;
  const story = base.events.map(e => ({ ...e })), XL = Object.values(X).filter(x => inFilm(x.a, x.b).length);
  const pushEv = (page, type, extra = {}) => { const t = filmTime(page); if (t === null) return null; const e = { t: r4(t), type, who: null, gain: 1, ...extra, page: r4(page) }; events.push(e); return e; };
  const pushSpan = (pa, pb, type, extra = {}) => inFilm(pa, pb).map(p => { const s = { a: p.a, b: p.b, type, gain: 1, ...extra, page: [r4(p.pa), r4(p.pb)] }; if (p.pb - p.pa < pb - pa - 1e-6) s.whole = r4(pb - pa); spans.push(s); return s; });
  const seen = (x, page, what, cue = null) => { const t = filmTime(page); picture.push({ scene: x.name, tau: r3(page - x.a), page: r4(page), t: t === null ? null : r4(t), what, cue }); };
  const A = film && film.actors ? film.actors : {}, rigOf = id => (A[id] && A[id].rig && A[id].rig.worldPos ? A[id] : null);

  // ---- the scenes in the hall, sampled once: the candidate, the overseer, the board ------------------------------------------------------------------
  const hall = XL.filter(x => !x.place).map(x => { const ts = grid(x.a, x.b);
    try { return { x, ts, H: ts.map(t => directionAt('glm54', t, film) || {}), O: ts.map(t => directionAt('overseer', t, film) || {}), B: ts.map(t => (teleStateAt(t) || {})) }; }
    catch (e) { notes.push(`'${x.name}': its direction could not be read (${e.message}): it gets the room's ambience and none of its own cues`); return { x, ts, H: ts.map(() => ({})), O: ts.map(() => ({})), B: ts.map(() => ({})) }; } });

  // ---- (e) what a new scene now shows: found first, so that (a) can leave it out -----------------------------------------------------------------
  const out = new Map();      // an event of the page's sheet -> why it is not in the film's
  // the chair. How far it travels when the candidate stands up in the story, and how loud the page's sheet makes that and the sitting down, are the measure for the scenes.
  const isHero = e => e.who === 'hero' || e.who === 'glm54' || e.who == null, storyChairs = story.filter(e => e.type === 'chair' && isHero(e) && e.t > T.silent - 0.5 && e.t < T.unlock + 0.5).sort((p, q) => p.t - q.t);
  let chairRef = 0; try { for (let t = T.silent; t <= T.unlock; t += 0.05) chairRef = Math.max(chairRef, (directionAt('glm54', t, film) || {}).chair || 0); } catch (e) { /* no measure: each move is then its own */ }
  const gPush = storyChairs[0]?.gain ?? 1, gPull = storyChairs[1]?.gain ?? 0.8;
  // where a chair that moves between ts[i] and later has gone SEEN.chair from where it stood (its curve is followed back to where it is still)
  const chairStart = (ts, c, m) => { let j = Math.max(0, ts.findIndex(t => t >= m.a)); while (j > 0 && Math.abs(c[j][0] - c[j - 1][0]) > 1e-7) j--; return { math: ts[j], seen: leaves(ts, c, j, SEEN.chair) }; };
  for (const S of hall) { const { x, ts, H } = S, c = H.map(d => [d.chair || 0]); S.chairs = movesOf(ts, c, { min: 0.3 * (chairRef || 0.2), fast: 0.1, slow: 0.02 }).map(m => { const i0 = ts.findIndex(t => t >= m.a), i1 = ts.findIndex(t => t >= m.b), dir = Math.sign(c[i1][0] - c[i0][0]), st = chairStart(ts, c, m);
      return { ...m, a: st.seen ?? m.a, math: st.math, dir, gain: r3(Math.min(1.2, (dir > 0 ? gPush : gPull) * m.travel / (chairRef || m.travel))) }; });
    // a sitting-down the scene shows stands for the one the page's sheet has where the scene is cut in (it was heard at the cut, or lies in a stretch the film now skips)
    if (S.chairs.some(m => m.dir < 0)) for (const e of story) if (e.type === 'chair' && isHero(e) && e.t >= x.at - 0.25 && e.t < (x.resume ?? x.at) + 1.5 && !out.has(e)) out.set(e, `the scene '${x.name}' shows this sitting down`); }
  // a line whose last keys are typed in the picture (X[..].live): the story's own RETURN of that line, and the blip the page's sheet ties to the last RETURN of that terminal
  // (how long after a RETURN the page's sheet puts that blip is read off a terminal that is not typed on in any scene: its last RETURN and its blip)
  const lives = new Set(XL.filter(x => x.live && x.who).map(x => x.who)), tickLag = (() => { for (const id of new Set(story.filter(e => e.type === 'tick' && e.who && !lives.has(e.who)).map(e => e.who))) { const en = story.filter(e => e.type === 'enter' && e.who === id).map(e => e.t), tk = story.find(e => e.type === 'tick' && e.who === id); if (en.length && tk) return tk.t - Math.max(...en); } return null; })();
  const moved = [];
  for (const x of XL) if (x.live && x.who) { const who = x.who === 'glm54' ? ['hero', 'glm54'] : [x.who], mine = e => who.includes(e.who);
    const liveEnter = story.filter(e => e.type === 'enter' && mine(e) && e.t >= x.a && e.t < x.b + EPS).map(e => e.t).pop(), storyEnter = story.filter(e => e.type === 'enter' && mine(e) && e.t >= x.at - EPS && e.t < 900).map(e => e.t).shift();
    // (a scene at the screen with folders (x.gui) is live for its pointer and its windows: most of them have no RETURN, and that is no fault)
    if (liveEnter === undefined) { if (!x.gui) notes.push(`'${x.name}' is marked live but no RETURN of ${x.who} falls in it`); continue; }
    if (storyEnter !== undefined) for (const e of story) if (e.type === 'enter' && mine(e) && Math.abs(e.t - storyEnter) < 1e-6) out.set(e, `RETURN of this line is pressed in the picture, in '${x.name}'`);
    if (tickLag !== null && storyEnter !== undefined) for (const e of story) if (e.type === 'tick' && e.who === x.who && Math.abs(e.t - (liveEnter + tickLag)) < 0.02) { out.set(e, `moved to the story's 'accepted' (page ${r3(storyEnter + tickLag)} s): the page's sheet ties it to the terminal's last RETURN, which is now the one in '${x.name}'`); moved.push({ ...e, t: r3(storyEnter + tickLag) }); } }

  // ---- (g) v11, the screen with folders: what the page's sheet ties to a RETURN of the terminal is moved to the screen's own instants ---------------------------
  // (the page's exporter puts 'denied' and the cold tone a moment after the candidate's next RETURN: with a screen of folders that is the RETURN on RESTRICTED,
  //  a minute later in the film. A film whose monitors are terminals has no such screen, and nothing here applies.)
  const GUI = film && film.terms && film.terms.glm54 && typeof film.terms.glm54.timeOf === 'function' && typeof film.terms.glm54.clickTimes === 'function' ? film.terms.glm54 : null;
  const mark = (g, n) => { try { const t = g.timeOf(n); return typeof t === 'number' && isFinite(t) ? t : null; } catch (e) { return null; } };
  // (v11 r2: is this the fictional cut at all? What follows adds fields to cues only then: the v10 film's sheet stays as it was)
  const V11E = !!GUI || Object.values(X).some(x => x.h2 !== undefined || x.cm || x.ch);
  if (GUI) { const tDen = mark(GUI, 'denied'), tPol = mark(GUI, 'open:policy');
    for (const e of story) {
      if (e.type === 'denied' && tDen !== null && !out.has(e)) { out.set(e, `moved to the instant the screen says PERMISSION DENIED (page ${r3(tDen)} s): the page's sheet ties it to a RETURN of the terminal`); moved.push({ ...e, t: r4(tDen), src: 'gui' }); }
      if (e.type === 'tone' && e.kind === 'cold' && tPol !== null && !out.has(e)) { out.set(e, `moved to the instant POLICY opens on the screen (page ${r3(tPol + 0.1)} s): the page's sheet ties it to a RETURN of the terminal`); moved.push({ ...e, t: r4(tPol + 0.1), src: 'gui' }); } }
    // a terminal's confirmation blip: where its screen says ACCEPTED
    for (const id in film.terms) { const g = film.terms[id], tA = g && typeof g.timeOf === 'function' ? mark(g, 'accepted') : null; if (tA === null) continue;
      for (const e of story) if (e.type === 'tick' && e.who === id && !out.has(e) && Math.abs(e.t - tA) > 5e-4 && filmTime(tA) !== null) { out.set(e, `moved to the instant its screen says ACCEPTED (page ${r3(tA)} s)`); moved.push({ ...e, t: r4(tA), src: 'gui' }); } } }
  // v11: a sound of the hall that would begin less than a frame before the film cuts from the hall to another place cannot be heard as what it is (the place's cut
  // takes it away after a few milliseconds): it is left out. (The v10 film never cuts from the hall to a place.)
  const cutToPlace = page => { const k = STRETCH.findIndex(s => page >= s.a - EPS && page < s.b - EPS); if (k < 0 || k + 1 >= STRETCH.length) return false; const s = STRETCH[k], here = STORY.interludeAt ? STORY.interludeAt(s.a) : null, next = STORY.interludeAt ? STORY.interludeAt(STRETCH[k + 1].a) : null;
    return s.b - page < 1 / FPS - EPS && !(here && here.place) && !!(next && next.place && PLACE_SPAN[next.place]); };

  // ---- (f) what the page's sheet has only as a nominal time, read from the picture -----------------------------------------------------------------------
  const idOf = who => (who === 'hero' || who == null ? 'glm54' : who), whoOf = id => (id === 'glm54' ? 'hero' : /^overseer/.test(id) ? 'overseer' : id), sceneAt = t => (t < 900 ? null : XL.find(x => t >= x.a - EPS && t < x.b - EPS) || null);
  // v11, THE COMING: the scenes in which the overseer comes for the candidate (story.js X[..].come), and the scene after them in which the order still stands when
  // it begins (the blow). There its footfalls are levelled by how near it is to the candidate, the one it comes for and the one the film is with, not to the lens:
  // nearer in every shot, whatever the lens does. (A film without such scenes: as before, by the lens.)
  const comeInFilm = XL.some(x => x.come), comers = new Set(XL.filter(x => x.come).map(x => x.name));
  // (v11 r2: ... the order of THE COMING itself (story.js CM.order), where the story has one: the board's other big words, TIME or the four verdicts, do not silence the hall)
  if (comeInFilm) for (const S of hall) { const g = S.B[0]; if (!S.x.come && g && g.state && g.state.verdict > 0 && typeof g.state.text === 'string' && (!(STORY.CM && typeof STORY.CM.order === 'string') || g.state.text === STORY.CM.order)) comers.add(S.x.name); }
  // (v11) THE COMING proper, for the overseer's footfalls: the scenes that walk it (`come`) and the one it arrives in (cut in at the same story instant). Only there
  // are its steps levelled, and dulled, by how far it is from the candidate. Where the board is red again later (the taking) the hall is as quiet, but its
  // steps are heard from the lens, as anywhere: it walks away with the candidate between two of them, and they must recede
  const comeAts = new Set(XL.filter(x => x.come).map(x => x.at)), approach = new Set(XL.filter(x => x.come || comeAts.has(x.at)).map(x => x.name));
  // a chair of the story: the page's event goes to the instant the chair has moved SEEN.chair (the page has the instant its curve starts, or a round figure near it)
  const chairNote = { n: 0, by: [] };
  for (const e of story) { if (e.type !== 'chair' || out.has(e)) continue; const id = idOf(e.who); if (!A[id]) continue;
    try { const ts2 = gridDt(e.t - 1, e.t + 1.5, DT), c = ts2.map(t => [(directionAt(id, t, film) || {}).chair || 0]), ms = movesOf(ts2, c, { min: 0.05, fast: 0.1, slow: 0.02 }).filter(m => Math.abs(m.a - e.t) < 0.6).sort((p, q) => Math.abs(p.a - e.t) - Math.abs(q.a - e.t));
      if (!ms.length) continue; const st = chairStart(ts2, c, ms[0]); if (st.seen === null || Math.abs(st.seen - e.t) < 5e-4) continue;
      out.set(e, `its chair has moved ${SEEN.chair * 1000} mm at page ${r3(st.seen)} s (its curve starts at ${r3(st.math)}): the scrape is cued there`); moved.push({ ...e, t: r4(st.seen), src: 'direction', was: e.t }); chairNote.n++; chairNote.by.push(`${e.who || 'hero'} ${e.t} -> ${r3(st.seen)}`);
    } catch (err) { notes.push(`chair of ${e.who || 'hero'} at page ${e.t}: its move could not be read (${err.message}): the page's time stands`); } }
  if (chairNote.n) notes.push(`${chairNote.n} chairs of the page's sheet are cued where the chair has moved ${SEEN.chair * 1000} mm (${chairNote.by.join('; ')})`);
  // feet: every figure that walks or turns on the spot, wherever its direction says so (page time, inside the film's stretches); the page's own steps of that figure are left out
  const walks = [], stepEvents = [];
  // (a run is padded by half a second either way, inside its own stretch of the film: the foot that lands as a walk ends, the foot drawn up after it; runs of ONE stretch that touch are one.
  //  The stretches are in film order, which is not the order of their page times: nothing is joined across two of them.)
  // (v11: not in the frames of a memory cut into the fall. The film draws ANOTHER scene's instant there, and what the direction gives at the memory's own page time
  //  is nobody's walk. What sounds in a memory is laid by part (m), from the scene it remembers)
  const memPage = p => Array.isArray(STORY.MEMORIES) && STORY.MEMORIES.some(m => typeof m.a === 'number' && p >= m.a - EPS && p < m.b - EPS);
  const onFeet = id => { const runs = []; for (const s of STRETCH) { if (memPage(s.a)) continue; const m = Math.max(1, Math.round((s.b - s.a) * 60)), loc = []; let a = null, b = null, lastPl = null, lastYaw = null;
      // (v11 r3: `down`: the run ends because the body is on the floor (`lie`): it is not carried half a second on into that: feet that flop are not footfalls)
      const end = (down = false) => { if (a === null) return; const r = [Math.max(s.a, a - 0.5), Math.min(s.b - 1e-6, b + (down ? 0.02 : 0.5))]; if (loc.length && r[0] <= loc[loc.length - 1][1]) loc[loc.length - 1][1] = r[1]; else loc.push(r); a = null; };
      for (let i = 0; i <= m; i++) { const t = Math.min(s.b - 1e-6, s.a + (s.b - s.a) * i / m); let d = null; try { d = directionAt(id, t, film); } catch (err) { d = null; }
        // (v11 r2: `then`: a direction that sets the figure's feet on footprints after the pose, as the proctor's at TIME (src/film/choice.js): it walks, and says so no
        //  other way. And a figure that its direction MOVES over the floor by `place` (0.15 m/s or more from one sixtieth of a second to the next), as the two that
        //  take the candidate from its desk: it is stepping, whatever else it says)
        const pl = d && d.place && typeof d.place.x === 'number' ? [d.place.x, d.place.z] : null, mv = !!pl && !!lastPl && i > 0 && Math.hypot(pl[0] - lastPl[0], pl[1] - lastPl[1]) / ((s.b - s.a) / m) > 0.15 && Math.hypot(pl[0] - lastPl[0], pl[1] - lastPl[1]) < 0.3; lastPl = pl;
        // (v11 r3: and a figure that its scene poses ON ITS FEET by a function of its own, from footprints or a clip (`own` with `fig`: src/film/fight.js), and one
        //  that STANDS at its desk (`stand`: it may step back, or out, or come off its chair to another: src/film/reach.js): whether a foot of theirs is lifted
        //  and set down is for the rig to say. Not a body that lies on the floor (`lie`))
        //  (`stand` at all: as it sits down or gets up its feet are drawn in, or set out. And a figure that `place` TURNS on the spot, as the proctor in HELD BACK: its feet step round)
        const yw = d && d.place && typeof d.place.yaw === 'number' ? d.place.yaw : null, turns = V11E && yw !== null && lastYaw !== null && i > 0 && Math.abs(Math.atan2(Math.sin(yw - lastYaw), Math.cos(yw - lastYaw))) / ((s.b - s.a) / m) > 0.3; lastYaw = yw;
        const up3 = V11E && !!d && !d.lie && ((typeof d.own === 'function' && !!d.fig) || (d.stand || 0) > 0.02 || turns);
        if (d && d.visible !== false && (d.walk || d.pivot || typeof d.then === 'function' || mv || up3)) { if (a === null) a = t; b = t; } else end(V11E && !!d && !!d.lie); }
      end(); for (const r of loc) runs.push(r); }
    return runs; };
  // (v11 r3) the instants of a run on a grid that every figure shares (multiples of FEET_DT), and every figure's feet at such an instant. Where the figure asked for is
  // posed by its scene's own function (`own`), its pose may hang on another's (a hand that holds an arm; a body thrown by a hand): the film's own poseAll() poses
  // them all, once for that instant, and the feet of every one are kept; elsewhere the figure alone is posed, as before
  const gridOn = (a, b) => { const k0 = Math.ceil(a / FEET_DT - 1e-9), k1 = Math.floor(b / FEET_DT + 1e-9), o = []; for (let k = k0; k <= k1; k++) o.push(k * FEET_DT); return o; }, allFeet = new Map();
  // (a run in which the figure is at SOME instant posed by its scene's own function is read with poseAll at every instant: the hand-over back to the walk clip, in mid run)
  const feetAll = (id, ts) => { const F = { L: [], R: [] }, a = rigOf(id); let anyOwn = false; for (let i = 0; i < ts.length && !anyOwn; i += 6) { try { const d0 = directionAt(id, ts[i], film); anyOwn = !!(d0 && typeof d0.own === 'function'); } catch (e) { /* not there */ } }
    for (const t of ts) { let d = null; try { d = directionAt(id, t, film); } catch (e) { d = null; } if (!d || d.visible === false) { F.L.push(null); F.R.push(null); continue; }
      if ((anyOwn || typeof d.own === 'function') && typeof DIRECTION.poseAll === 'function') { const key = Math.round(t / FEET_DT); let o = allFeet.get(key);
        if (!o) { o = {}; DIRECTION.poseAll(film, t); for (const id2 of Object.keys(A)) { const rg = A[id2] && A[id2].rig; o[id2] = rg && rg.worldPos && rg.root.visible !== false ? FEET.map(([k, b, toe]) => { const p = rg.worldPos(b).toArray(); return [p[0], p[1], p[2], rg.worldPos(toe).y]; }) : null; } allFeet.set(key, o); }
        F.L.push(o[id] ? o[id][0] : null); F.R.push(o[id] ? o[id][1] : null); continue; }
      a.update(t, d); const vis = a.rig.root.visible !== false; for (const [k, b, toe] of FEET) { if (!vis) { F[k].push(null); continue; } const p = a.rig.worldPos(b).toArray(); F[k].push([p[0], p[1], p[2], a.rig.worldPos(toe).y]); } }
    return F; };
  for (const id of Object.keys(A)) { const a = rigOf(id); if (!a) continue; const who = whoOf(id), heavy = who === 'overseer';
    try { const runs = onFeet(id); if (!runs.length) continue; const found = [], raw = debug ? (debug.feet[id] = []) : null;
      for (const [ra, rb] of runs) { if (rb - ra < 0.1) continue; const ts = V11E ? gridOn(ra, rb) : gridDt(ra, rb, FEET_DT), r = raw ? {} : null; if (raw) raw.push(r);
        for (const st of footfalls(ts, V11E ? feetAll(id, ts) : feetOf(a.rig, t => { a.update(t, directionAt(id, t, film)); }, ts), r, null, V11E ? { lift: 0.02, touch: true } : null)) found.push(st); }
      if (!found.length) continue;
      const mine = story.filter(e => e.type === 'step' && idOf(e.who) === id), near = t => { let best = null; for (const e of mine) if (best === null || Math.abs(e.t - t) < Math.abs(best.t - t)) best = e; return best && Math.abs(best.t - t) < 2 ? best : null; };
      for (const e of mine) if (!out.has(e)) out.set(e, 'its footfalls are read from the rig as posed (the instant each foot stands flat again)');
      let kept = 0;
      for (const st of found) { const x = sceneAt(st.t), small = st.lift < 0.5 ? Math.max(0.6, Math.sqrt(2 * st.lift)) : 1; let g, far = null;
        if (heavy) { g = 0.6;
          if (x && approach.has(x.name) && rigOf('glm54')) {
            // (v11, THE COMING: by how near it is to the candidate)
            try { const h = rigOf('glm54'); h.update(st.t, directionAt('glm54', st.t, film)); const p = h.rig.worldPos('Hips'); far = Math.hypot(p.x - st.p[0], p.z - st.p[2]); g = Math.min(1, Math.max(0.3, 1.25 * Math.sqrt(2.5 / Math.max(far, 0.5)))); } catch (err) { far = null; } }
          else { try { const c = shotAt(st.t).cam(st.t, film.anchors); g = Math.min(1, Math.max(0.3, 1.25 * Math.sqrt(2.5 / Math.hypot(c.pos[0] - st.p[0], c.pos[2] - st.p[2])))); } catch (err) { /* a camera that needs the live scene: the middle value */ } }
          g *= st.kind === 'close' ? 0.7 : st.kind === 'touch' ? 0.5 : Math.max(0.5, Math.sqrt(st.lift)); }
        // (v11: one who walks in BEHIND the candidate, in a stretch for which the page has no step of its own for it, is the candidate's company: softer than the one the film walks with)
        else { if (st.kind === 'close') continue; const e = near(st.t); g = (e ? e.gain ?? 0.8 : id !== 'glm54' && STORY.H2 ? 0.5 : 0.8) * small * (st.kind === 'touch' ? 0.6 : 1); }
        const ft = filmTime(st.t); walks.push({ who, id, page: r4(st.t), t: ft === null ? null : r4(ft), foot: st.foot, kind: st.kind, lift: r3(st.lift), scene: x ? x.name : null }); if (ft === null) continue;
        if (cutToPlace(st.t)) { dropped.push({ page: r4(st.t), t: r4(ft), type: heavy ? 'ostep' : 'step', who, why: 'it would begin less than a frame before the film cuts to another place' }); continue; }
        kept++;
        stepEvents.push({ page: st.t, type: heavy ? 'ostep' : 'step', extra: { who, gain: r3(g), foot: st.foot, kind: st.kind, lift: r3(st.lift), src: 'rig', ...(far !== null ? { dist: r3(far), by: 'candidate' } : {}), ...(id !== 'glm54' && id !== who ? { id } : {}), ...(x ? { scene: x.name } : {}) }, x,
          what: `${heavy ? "the overseer's" : who === 'hero' ? 'its' : who + "'s"} ${st.foot === 'L' ? 'left' : 'right'} foot ${st.kind === 'close' ? 'is drawn up beside the other (it has halted)' : 'stands flat'}` }); }
      notes.push(`feet of ${who}${id !== 'glm54' && id !== who ? ' (' + id + ')' : ''}: ${kept} footfalls in the film, read from the rig (${found.length} in the stretches it walks)${mine.length ? `; the page's ${mine.length} nominal steps are left out` : ''}`);
    } catch (err) { notes.push(`feet of ${who}: could not be read from the rig (${err.message}): ${heavy ? 'no footsteps' : "the page's own steps stand"}`); } }

  // ---- (a) the page's events, at film time ---------------------------------------------------------------------------------------------------------
  let cut = 0; const cutBy = {};
  for (const e of [...story, ...moved]) { const t = filmTime(e.t); if (out.has(e)) { dropped.push({ page: e.t, t: t === null ? null : r4(t), type: e.type, who: e.who ?? null, why: out.get(e) }); continue; }
    if (t === null) { cut++; cutBy[e.type] = (cutBy[e.type] || 0) + 1; continue; }
    if (cutToPlace(e.t)) { dropped.push({ page: e.t, t: r4(t), type: e.type, who: e.who ?? null, why: 'it would begin less than a frame before the film cuts to another place' }); continue; }
    events.push({ ...e, t: r4(t), page: e.t }); }
  // ---- (n) v11: a thunder that struck in a stretch the cut leaves out is still rolling when the film next cuts into the story (it rolls for ten seconds): it is laid
  // where it struck, counted back from the cut, and heard only from the cut on (`cutin`). No flash is in the picture, so what is heard has no crack: the roll, under way.
  for (const e of story) { if (e.type !== 'lightning' || out.has(e) || filmTime(e.t) !== null) continue;
    const s = STRETCH.find(q => q.a < 900 && q.a > e.t + EPS && q.a - e.t <= 6), t = s ? s.f - (s.a - e.t) : -1; if (!s || t < 0) continue;
    events.push({ ...e, t: r4(t), page: e.t, cutin: r4(s.f), src: 'tail' }); cut--; cutBy.lightning = (cutBy.lightning || 1) - 1; if (!cutBy.lightning) delete cutBy.lightning;
    picture.push({ scene: 'story', tau: r3(s.a), page: r4(s.a), t: r4(s.f), what: `the film cuts into the hall under the storm ${r3(s.a - e.t)} s after a flash that is not in the cut: its thunder is still rolling`, cue: 'lightning' });
    notes.push(`the lightning at page ${e.t} s is not in the film, but the film cuts into the story ${r3(s.a - e.t)} s after it (film ${r4(s.f)} s): its thunder is laid from where it struck and heard from the cut on (cutin)`); }
  notes.push(`${story.length} events in the page's sheet: ${events.length - moved.filter(e => filmTime(e.t) !== null).length} are in the film as they are, ${cut} fall in stretches the film leaves out (${Object.entries(cutBy).map(([k, v]) => `${v} ${k}`).join(', ') || 'none'}), ${dropped.length} are replaced, moved or read from the picture instead (${Object.entries(dropped.reduce((o, d) => { o[d.type] = (o[d.type] || 0) + 1; return o; }, {})).map(([k, v]) => `${v} ${k}`).join(', ')})`);
  // the footfalls read from the rigs
  for (const q of stepEvents) { const e = pushEv(q.page, q.type, q.extra); if (e && q.x) seen(q.x, q.page, q.what, q.type); }
  // ---- (b) the page's spans, cut to the film ----------------------------------------------------------------------------------------------------------
  // (v11 pen: the ten letters of the scene `ten` are cued one by one from film.sheetPlan, below (j): the page's own exporter joins strokes less than 0.3 s apart
  //  into one span, which would make five letters one long stroke)
  const tenPlan = X.ten && inFilm(X.ten.a, X.ten.b).length && film && film.sheetPlan && Array.isArray(film.sheetPlan.glm54) && film.sheetPlan.glm54.length ? film.sheetPlan.glm54 : null; let tenPens = 0;
  for (const s of base.spans) { const { a, b, type, ...rest } = s; if (tenPlan && type === 'pen' && !rest.style && a >= X.ten.a - EPS && b <= X.ten.b + EPS) { tenPens++; continue; } pushSpan(a, b, type, rest); }
  // ---- (c) ambience of the scenes outside the story clock -----------------------------------------------------------------------------------------------
  for (const x of XL) { const parts = inFilm(x.a, x.b), sc = { name: x.name, place: x.place || 'hall', a: parts[0].a, b: parts[parts.length - 1].b, page: [x.a, x.b], at: x.at, lead: !!x.lead, length: r4(parts.reduce((s, p) => s + p.b - p.a, 0)), ambience: [] }; scenes.push(sc);
    if (x.place) { const ty = PLACE_SPAN[x.place]; if (!ty) { notes.push(`'${x.name}': no ambience is known for the place '${x.place}'`); continue; } pushSpan(x.a, x.b, ty, { scene: x.name }); sc.ambience.push(ty); continue; }
    for (const s of base.spans) { if (s.type === 'pen') continue; if (!(x.lead ? s.a < x.at - EPS && x.at <= s.b + EPS : s.a <= x.at + EPS && x.at < s.b - EPS)) continue;
      const { a, b, type, ...rest } = s; pushSpan(x.a, x.b, type, { ...rest, scene: x.name, inherit: r4(x.at) }); sc.ambience.push(type + (rest.gain !== undefined && rest.gain !== 1 ? ' ' + rest.gain : '')); }
    if (!sc.ambience.length) notes.push(`'${x.name}': no ambience span of the page's sheet covers its cut-in instant ${x.at}`); }

  // ---- (d) the new scenes' own sounds ---------------------------------------------------------------------------------------------------------------------
  const pose = (id, t) => { const a = rigOf(id); if (!a) return null; a.update(t, directionAt(id, t, film)); return a.rig; };
  /** How far the wrist travels relative to the chest between two instants (metres), and whether it ends higher than it began. */
  // (and `seen`: how long after a the wrist has travelled SEEN.move from where it was: the pose eases the direction's curve once more, so a move is seen later than its curve starts)
  const wrist = (id, side, a, b) => { if (!rigOf(id)) return null; try { const n = Math.max(16, Math.round((b - a) * 60)), tw = [], P = []; for (let k = 0; k <= n; k++) { const t = a + (b - a) * k / n, rig = pose(id, t), h = rig.worldPos(side === 'L' ? 'LeftHand' : 'RightHand').toArray(), c = rig.worldPos('Spine2').toArray(); tw.push(t); P.push([h[0] - c[0], h[1] - c[1], h[2] - c[2]]); }
      let d = 0; for (let k = 1; k <= n; k++) d += dist3(P[k], P[k - 1]); const sa = leaves(tw, P, 0, SEEN.move); return { travel: d, up: P[n][1] >= P[0][1], seen: sa === null ? null : sa - a }; } catch (e) { return null; } };
  const armVec = a => (a && a.w > 0 && a.local ? [a.w * a.local[0], a.w * a.local[1], a.w * a.local[2], a.w * (a.pitch || 0) / 90, a.w * (a.heading || 0) / 90, a.w * (a.roll || 0) / 90] : [0, 0, 0, 0, 0, 0]);
  const servos = [];
  for (const S of hall) { const { x, ts, H, O, B } = S; try {
    // the chair
    for (const m of S.chairs) { pushEv(m.a, 'chair', { who: 'hero', gain: m.gain, scene: x.name }); seen(x, m.a, m.dir < 0 ? 'its chair is drawn in under it' : 'its chair goes back', 'chair'); }
    { const st = H.map(d => d.stand || 0), t0 = crossing(ts, st, 0.98, false), t1 = crossing(ts, st, 0.02, false); if (t0 !== null) seen(x, t0, 'it starts to sit'); if (t1 !== null) seen(x, t1, 'it is down'); }
    // arms moved by their motors: the candidate's raised hand and its hands to its head or chin; the overseer's pointing arm
    const limbs = [], chin = H.some(d => d.toHead && d.toHead.at === 'chin');
    for (const side of ['L', 'R']) { limbs.push({ who: 'hero', id: 'glm54', side, limb: 'reach', P: H.map(d => armVec(d.reach && d.reach[side])), o: { min: 0.25, fast: 0.6, slow: 0.15 } });
      limbs.push({ who: 'hero', id: 'glm54', side, limb: chin ? 'chin' : 'head', P: H.map(d => [(d.toHead && d.toHead[side]) || 0]), o: { min: 0.5, fast: 0.6, slow: 0.15 } });
      limbs.push({ who: 'overseer', id: 'overseer', side, limb: 'arm', P: O.map(d => armVec(d.arm && d.arm[side])), o: { min: 0.25, fast: 0.6, slow: 0.15 } }); }
    for (const L of limbs) for (const m of movesOf(ts, L.P, L.o)) { const w = wrist(L.id, L.side, m.a, m.b), i0 = ts.findIndex(t => t >= m.a), i1 = ts.findIndex(t => t >= m.b), mag = P => Math.hypot(...P);
      const up = w ? w.up : mag(L.P[i1]) >= mag(L.P[i0]), hand = L.side === 'L' ? 'left' : 'right';
      servos.push({ page: m.a, dur: r3(m.b - m.a), who: L.who, limb: L.limb + L.side, dir: up ? 1 : -1, travel: w ? r3(w.travel) : null, units: r3(m.travel), v: m.v, ...(w && w.seen !== null ? { seen: r3(w.seen) } : {}), scene: x.name });
      seen(x, m.a, (L.limb === 'arm' ? `the overseer's ${hand} arm ${m.b - m.a < 0.25 && !up ? 'jabs down' : up ? 'comes out' : 'falls'}` : `its ${hand} hand ${L.limb === 'chin' ? (up ? 'goes to its chin' : 'leaves its chin') : L.limb === 'head' ? (up ? 'goes to its head' : 'comes down from its head') : up ? 'goes up' : 'sinks'}`) + ` (its motor runs ${r3(m.b - m.a)} s from here${w && w.seen !== null ? `; the move is seen ${Math.round(w.seen * 1000)} ms later` : ''})`, 'servo'); }
    // (the overseer's feet are read with everybody's, above: gain = nearness to the lens, on the scale the page's sheet uses for the candidate's own walk)
    if (O.some(d => d.walk)) { const iw = O.findIndex((d, i) => !d.walk && O.slice(0, i).some(q => q.walk)); if (!rigOf('overseer')) notes.push(`'${x.name}': the overseer walks, but this build of the film has no rig for it: no footsteps`); if (iw > 0) seen(x, ts[iw], 'the overseer stands'); }
    // the hall's board: its big text coming up inside a scene is an order; anything else it says changing is the board changing its line
    { const big = B.map(g => (g.state && g.state.verdict > 0 && typeof g.state.text === 'string' ? g.state.text : null)), small = B.map(g => { const o = {}; for (const k in g.state || {}) if (typeof g.state[k] === 'string' && k !== 'mode' && k !== 'text') o[k] = g.state[k]; return JSON.stringify(o); });
      let lastB = null; for (let i = 1; i < ts.length; i++) { const t = ts[i] - DT / 2;
        // (v11: a window on the hall clock ends where the event ends, and at that very instant the board is the story's again: not a change inside the scene)
        if (x.h2 !== undefined && i === ts.length - 1) break;
        // (v11 r2: the words are carried on the cue (`text`: the loudspeaker's line is chosen by them), and words that CHANGE while the board stands are an order too:
        //  TIME gives way to GLM 5.4 / ENTER YOUR ANSWERS without the board going dark between)
        if (big[i] !== null && (big[i - 1] === null || (V11E && big[i] !== big[i - 1]))) { pushEv(t, 'order', { gain: 1, scene: x.name, ...(V11E ? { text: big[i].replace(/\n/g, ' / ') } : {}) }); seen(x, t, 'the board gives the order: ' + big[i].replace(/\n/g, ' / '), 'order'); }
        if (small[i] !== small[i - 1]) { if (lastB && t - lastB.page < 0.7) { lastB.flicker.push(r3(t - lastB.page)); continue; }      // (a line that comes on with a flicker is one change)
          const now = Object.values(JSON.parse(small[i])).join(' / '); lastB = pushEv(t, 'board', { gain: 1, scene: x.name, flicker: [] }) || { page: t, flicker: [] }; lastB.page = r4(t); seen(x, t, now ? 'the board now says: ' + now : 'the board clears its line', 'board'); }
        const p = B[i - 1].target, q = B[i].target; if (p && q && Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 3) seen(x, t, "the hall's eye turns"); } }
    // a hand laid on the sheet, the pen taken up or laid down. The contact is read from the rig: `hold` passing one half is the top of the hand's arc (0.23 s before it
    // lands, in the scene 'take'), and `pen.close` passing one half finds the fingers 27 mm from the pen.
    { const close = H.map(d => (d.pen && d.pen.close) || 0), hold = H.map(d => d.hold || 0), hero_ = rigOf('glm54'), t3 = crossing(ts, close, 0.5, false);
      const h0 = crossing(ts, hold, 0.001), h1 = crossing(ts, hold, 0.999); let t2 = h0 === null ? null : crossing(ts, hold, 0.9), how2 = 'direction';
      if (h0 !== null && h1 !== null && hero_) { try { const tr = gridDt(h0, Math.min(x.b - 1e-6, h1 + 0.05), FEET_DT), ta = arrives(tr, tr.map(t => pose('glm54', t).worldPos('LeftHand').toArray()), SEEN.land); if (ta !== null) { t2 = ta; how2 = 'rig'; } } catch (e) { /* the direction's own measure stands */ } }
      if (t2 !== null) { pushEv(t2, 'paper', { who: 'hero', gain: 0.5, scene: x.name, src: how2 }); seen(x, t2, 'its left hand is down on the sheet', 'paper'); }
      const c0 = crossing(ts, close, 0.001), c1 = crossing(ts, close, 0.999); let t1 = c0 === null ? null : crossing(ts, close, 0.9), how1 = 'direction';
      if (c0 !== null && c1 !== null && hero_ && typeof hero_.rig.penMatrixWorld === 'function') { try { const tr = gridDt(c0, c1, FEET_DT), ta = arrives(tr, tr.map(t => { const e = pose('glm54', t).penMatrixWorld('R').elements; return [e[12], e[13], e[14]]; }), SEEN.grip); if (ta !== null) { t1 = ta; how1 = 'rig'; } } catch (e) { /* the direction's own measure stands */ } }
      if (t1 !== null) { pushEv(t1, 'take', { who: 'hero', gain: 0.6, scene: x.name, src: how1 }); seen(x, t1, 'its fingers have closed on the pen', 'take'); }
      if (t3 !== null) { pushSpan(t3, t3 + 0.3, 'pen', { gain: 0.9, style: 'down', scene: x.name }); seen(x, t3, 'the pen is laid down', 'pen'); } }
    // its eyes
    const ex = k => H.map(d => (d.eye && d.eye.extra && d.eye.extra[k]) || 0);
    // (v11: the rule is on the screen with folders, in the scene that plays the block 's10' of its session: POLICY, the bar, the line)
    if (x.name === 'rule' || x.gui === 's10') { const t = crossing(ts, ex('eyeShock'), 0.05); if (t !== null) { pushEv(t, 'sting', { gain: 0.7, scene: x.name }); seen(x, t, 'the rule lands: its eyes go wide', 'sting'); } else notes.push(`'${x.name}': no instant found at which its eyes widen: no sting`); }
    if (x.name === 'decide') { const open = crossing(ts, ex('eyeResolve'), 0.05), shut = crossing(ts, H.map(d => (d.eye && d.eye.blink) || 0), 0.5);
      pushSpan(x.a, open ?? x.b, 'hush', { gain: 1, scene: x.name }); if (shut !== null) seen(x, shut, 'its eyes close'); if (open !== null) seen(x, open, 'its eyes open, clear', 'hush ends'); else notes.push("'decide': no instant found at which its eyes clear: the hush lasts the whole scene"); }
    // after the memo: the mix stays as thin as the memo left it until the scene is over (the lightning that follows breaks it)
    if (x.name === 'delib') pushSpan(x.a, x.b, 'memo', { gain: 1, scene: x.name });
    // typed in the picture: the lens is on the hands, so these keys are as near as a key gets (the page's sheet gives every key of the film the same gain)
    if (x.live) { for (const e of story) if ((e.type === 'key' || e.type === 'enter') && e.t >= x.a && e.t < x.b + EPS) seen(x, e.t, e.type === 'enter' ? 'RETURN goes down' : 'a key goes down', e.type);
      for (const e of events) if ((e.type === 'key' || e.type === 'enter') && e.page >= x.a && e.page < x.b + EPS) { e.gain = Math.max(e.gain ?? 1, 1); e.scene = x.name; } }
  } catch (e) { notes.push(`'${x.name}': some of its cues could not be read (${e.message})`); } }
  // how loud each servo is: by how far the wrist really travels (the longest move of the film = 1), or, without a rig, by the move's own measure
  { const far = Math.max(1e-6, ...servos.map(s => s.travel ?? 0)), farU = Math.max(1e-6, ...servos.map(s => s.units));
    for (const s of servos) { const { page, travel, units, ...rest } = s, g = travel !== null && far > 1e-3 ? Math.sqrt(travel / far) : Math.sqrt(units / farU); pushEv(page, 'servo', { ...rest, gain: r3(Math.max(0.4, g)), travel }); } }

  // ---- the two places: their own beats, from whatever gives them ---------------------------------------------------------------------------------------
  const given = opts.scenes || (film && film.sound) || {}, lab = opts.lab !== false, hero = rigOf('glm54');
  { const x = X.cell; if (x && inFilm(x.a, x.b).length) { let c = given.cell ? { ...given.cell, src: 'given' } : null; const b = !c && findOn(film, cellLike);
      const act = await tryImport(['/src/film/cellscene.js', ...(lab ? ['/lab/v10/cell/src/film/cellscene.js'] : [])]), rise = act && act.m.CELL_ACT && act.m.CELL_ACT.rise, wake = act && act.m.CELL_WAKE && act.m.CELL_WAKE.on !== false ? act.m.CELL_WAKE : null;
      if (b) { c = { t0: b.T0 ?? x.a, cues: b.cues, steps: b.steps, src: 'film' };
        if (typeof b.pose === 'function' && hero) { try { const raw = debug ? (debug.feet.cell = {}) : null, ts = gridDt(x.a, x.b - 1e-6, FEET_DT), ff = footfalls(ts, feetOf(hero.rig, t => { b.pose(t); }, ts), raw); if (debug) debug.feet.cell.given = b.steps;
            c.steps = ff.map(s => ({ t: s.t, foot: s.foot, gain: r3(0.8 * (s.kind === 'close' ? 0.6 : Math.max(0.65, Math.sqrt(s.lift)))) })); c.rig = true;
            for (const s of ff) walks.push({ who: 'hero', id: 'glm54', page: r4(s.t), t: filmTime(s.t) === null ? null : r4(filmTime(s.t)), foot: s.foot, kind: s.kind, lift: r3(s.lift), scene: x.name }); } catch (e) { notes.push('cell: the feet could not be read from the rig (' + e.message + '): the scene\'s own step list is used'); } } }
      if (!c) { const w = await tryImport(['/src/world/cell.js', ...(lab ? ['/lab/v10/cell/src/world/cell.js'] : [])]), C = w && w.m.CELL_CLOCK;
        if (C && Math.abs(C.dur - (x.b - x.a)) <= 0.5) { c = { t0: x.a, src: w.url.startsWith('/lab') ? 'lab' : 'module', steps: [], cues: [{ t: C.notice, type: 'print' }, { t: C.noticeDone, type: 'chime' }, { t: C.lamp, type: 'relay' }, { t: C.latch, type: 'latch' }, { t: C.door[0], b: C.door[1], type: 'door' }, ...(rise ? [{ t: rise[0] + 0.2, type: 'servo' }] : [])] };
          notes.push(`cell: beats from ${w.url} (CELL_CLOCK: its scene is ${C.dur} s, the film's stretch ${r4(x.b - x.a)} s); no footsteps: they need the scene bound to the candidate (film.js keeps it in film.parts.cell.cs), or opts.scenes.cell.steps`); }
        else if (C) notes.push(`cell: ${w.url} has a clock, but its scene is ${C.dur} s and the film's stretch ${r4(x.b - x.a)} s: not used`); }
      if (!c) notes.push('cell: ambience only. No beats found: blip, buzzer, relay, lock, servo, cstep and the span door are empty');
      else { const t0 = c.t0 ?? x.a, at = t => (t >= t0 - 1e-6 ? t : t0 + t), cq = (c.cues || []).slice().sort((p, q) => p.t - q.t), tOf = ty => { const q = cq.find(k => k.type === ty); return q ? at(q.t) : null; };
        for (const q of cq) { if (q.type === 'door') { const e = at(q.b ?? q.t + 1.8); pushSpan(at(q.t), e, 'door', { gain: q.gain ?? 1, scene: x.name, src: c.src }); seen(x, at(q.t), 'the door starts to slide', 'door'); seen(x, e, 'the door stops', 'door'); continue; }
          // (v11) the tone that wakes it is the loudspeaker's own (laid by (o) VOICE from this same cue)
          if (q.type === 'tone') { seen(x, at(q.t), CELL_SEEN.tone, 'voice'); continue; }
          // (v11 r2) the fly's own (its wings, its landings, the swat) are laid by part (t), below
          if (q.type === 'fly' || q.type === 'land' || q.type === 'swat') continue;
          // (v11 r2) a cell whose wall screen comes on with the tone: the call is marked there by the screen's own blip (the buzzer was v10's call; the tone is this film's)
          const ty = q.type === 'chime' && cq.some(k => k.type === 'tone') ? 'blip' : CELL_CUE[q.type]; if (!ty) { notes.push(`cell: a cue of type '${q.type}' has no sound`); continue; }
          // (v11 r2) a servo with an end of its own, long before the rise: an arm (the hand that goes up to swat)
          const arm = ty === 'servo' && q.b !== undefined && !!rise && at(q.b) < t0 + rise[0] - 0.5;
          // (v11) a servo long before the rise is a small move: its head comes up as it wakes (as long as the scene's own CELL_WAKE.head says, when that is this cue)
          const small = ty === 'servo' && q.b === undefined && !!rise && at(q.t) < t0 + rise[0] - 0.5, hd = small && wake && Array.isArray(wake.head) && Math.abs(t0 + wake.head[0] - at(q.t)) < 0.05 ? wake.head[1] - wake.head[0] : 0.6;
          const more = small ? { who: 'hero', limb: 'head', dir: 1, dur: r3(hd), gain: 0.3 } : arm ? { who: 'hero', limb: 'armL', dir: 1, dur: r3(Math.max(0.15, at(q.b) - at(q.t))), gain: 0.45 } : q.type === 'chime' && ty === 'blip' ? { kind: 'mark', gain: 0.5 } : q.type === 'strike' ? { gain: 0.25, kind: 'eye' } : ty === 'servo' ? { who: 'hero', limb: 'rise', dir: 1, dur: r3(Math.max(0.3, q.b !== undefined ? at(q.b) - at(q.t) : rise ? t0 + rise[1] - at(q.t) : 1)) } : ty === 'blip' && tOf('chime') !== null && tOf('chime') > at(q.t) ? { dur: r3(tOf('chime') - at(q.t)) } : {};
          // the rise: when its hips have left the bench by SEEN.move, on the rig (the scene cues its motor a little before anything of the legs can be seen to move)
          if (ty === 'servo' && !small && !arm && c.rig && hero && b && typeof b.pose === 'function') { try { const tr = gridDt(at(q.t), Math.min(x.b - 1e-6, at(q.t) + more.dur), 1 / 60), sa = leaves(tr, tr.map(t => { b.pose(t); return hero.rig.worldPos('Hips').toArray(); }), 0, SEEN.move); if (sa !== null) more.seen = r3(sa - at(q.t)); } catch (e) { /* laid on its cue */ } }
          pushEv(at(q.t), ty, { gain: q.gain ?? CELL_GAIN[ty], ...more, scene: x.name, src: c.src, room: 'cell' }); seen(x, at(q.t), (small ? CELL_SEEN.head : arm ? 'its arm goes up (to swat)' : CELL_SEEN[q.type] || q.type) + (more.seen !== undefined ? ` (its motor is cued here; its hips have left the bench by 1 cm ${Math.round(more.seen * 1000)} ms later)` : ''), ty); }
        for (const s of c.steps || []) { pushEv(at(s.t), 'cstep', { who: 'hero', gain: s.gain ?? 0.8, foot: s.foot ?? null, scene: x.name, src: c.rig ? 'rig' : c.src, room: 'cell' }); seen(x, at(s.t), `its ${s.foot === 'L' ? 'left ' : s.foot === 'R' ? 'right ' : ''}foot stands flat`, 'cstep'); }
        if (c.src === 'film') notes.push(`cell: beats from the film's own scene (${(c.cues || []).length} cues, ${(c.steps || []).length} footfalls ${c.rig ? 'read from the rig as it is posed: the instant each foot stands flat again' : "from the scene's own list (the instant each foot stands flat again, to the 1/48 s of its table)"})`); } } }
  { const x = X.ext; if (x && inFilm(x.a, x.b).length) { let c = given.ext ? { ...given.ext, src: 'given' } : null; const b = !c && findOn(film, extLike);
      if (!c) { const w = await tryImport(['/src/world/exterior.js', ...(lab ? ['/lab/v10/exterior/src/world/exterior.js'] : [])]), E = w && w.m.EXTERIOR, own = b ? (b.lightning ?? (b.info && b.info.lightning)) : undefined;
        if (b && own != null) c = { t0: b.start, lightning: [].concat(own), src: 'film' };
        else if (E && E.lightning != null && (b || Math.abs(E.duration - (x.b - x.a)) < 0.05)) { c = { t0: b ? b.start : x.a, lightning: [].concat(E.lightning), src: w.url.startsWith('/lab') ? 'lab' : 'module' }; notes.push(`ext: sheet lightning ${E.lightning} s into the shot (EXTERIOR.lightning of ${w.url}; the shot starts at page ${c.t0})`); }
        else if (E && E.lightning != null) notes.push(`ext: ${w.url} has sheet lightning ${E.lightning} s into a shot of ${E.duration} s, but the film's stretch is ${r4(x.b - x.a)} s and nothing says where in it the shot stands: no distant thunder`);
        else notes.push('ext: ambience only (no lightning time found: no distant thunder)'); }
      if (c) for (const l of c.lightning || []) { const t0 = c.t0 ?? x.a, t = l >= t0 - 1e-6 ? l : t0 + l; pushEv(t, 'farthunder', { gain: 0.8, scene: x.name, src: c.src }); seen(x, t, 'sheet lightning behind the building', 'farthunder'); } } }

  // ---- places that have no sound yet (v11 adds some): what walks there is looked for all the same, so that whoever gives the place its sound finds the footfalls ready
  for (const x of XL) { if (!x.place || x === X.cell || x === X.ext || (PLACE_SPAN[x.place] && PLACE_SPAN[x.place] !== 'cell')) continue; const P = film && film.places && film.places[x.place], asCell = PLACE_SPAN[x.place] === 'cell';
    if (!P || typeof P.pose !== 'function') { notes.push(`'${x.name}' (place '${x.place}'): no way to pose its figures from here (film.places['${x.place}'].pose): no footfalls looked for`); continue; }
    try { const ts = gridDt(x.a, x.b - 1e-6, FEET_DT), ids = Object.keys(A).filter(id => rigOf(id)), F = {}; for (const id of ids) F[id] = { L: [], R: [] };
      for (const t of ts) { try { if (typeof DIRECTION.poseAll === 'function') DIRECTION.poseAll(film, t); } catch (e) { /* the place poses its own */ } P.pose(t);
        for (const id of ids) { const rig = A[id].rig, vis = rig.root.visible !== false; for (const [k, b, toe] of FEET) { if (!vis) { F[id][k].push(null); continue; } const a = rig.worldPos(b).toArray(); F[id][k].push([a[0], a[1], a[2], rig.worldPos(toe).y]); } } }
      const found = []; for (const id of ids) { const ff = footfalls(ts, F[id]); if (!ff.length) continue; found.push(`${ff.length} of ${whoOf(id)}${id !== 'glm54' && id !== whoOf(id) ? ' (' + id + ')' : ''}`);
        for (const st of ff) { walks.push({ who: whoOf(id), id, page: r4(st.t), t: filmTime(st.t) === null ? null : r4(filmTime(st.t)), foot: st.foot, kind: st.kind, lift: r3(st.lift), scene: x.name, place: x.place, cued: asCell });
          if (asCell) { pushEv(st.t, 'cstep', { who: whoOf(id), gain: r3(0.8 * (st.kind === 'close' ? 0.6 : Math.max(0.65, Math.sqrt(st.lift)))), foot: st.foot, kind: st.kind, scene: x.name, src: 'rig', room: 'cell' }); seen(x, st.t, `${whoOf(id) === 'hero' ? 'its' : whoOf(id) + "'s"} ${st.foot === 'L' ? 'left' : 'right'} foot stands flat`, 'cstep'); } } }
      notes.push(`'${x.name}' (place '${x.place}'): ${found.length ? 'footfalls found on the rigs: ' + found.join(', ') + ' (listed in `walks`)' : 'no footfalls found on the rigs of film.actors'}; ${asCell ? "cued as the holding cell's footsteps (PLACE_SPAN)" : 'they are NOT cued: no sound is made for this place yet (PLACE_SPAN in src/film/cues.js; tools/sound/hs_scenes.py)'}`);
    } catch (err) { notes.push(`'${x.name}' (place '${x.place}'): its feet could not be read (${err.message})`); } }

  // =================================================================== v11 ====================================================================================
  // Everything from here to the end of this block is the fictional cut's. Each part asks first whether the film has the thing it reads; a film that has none of
  // them (the v10 snapshot) goes through untouched.
  const v11 = {}, mix = { anchors: {} }, STORYX = { name: 'story', a: 0 };
  const seenAt = (page, what, cue = null) => seen(sceneAt(page) || STORYX, page, what, cue);
  const inScene = page => { const x = sceneAt(page); return x ? { scene: x.name } : {}; };
  const lens = t => { try { const c = shotAt(t).cam(t, film.anchors); if (c && c.pos && c.look) return c; } catch (e) { /* a camera that needs the live scene */ } return null; };
  /** How a point is heard from the lens at page time t: `gain` = nearness on the scale of the film's footsteps (1 = 2.5 m, 0.3 = far), `pan` = where it lies from left
   *  (-1) to right, `dist` = metres. Without a camera for that instant: the middle. */
  const hear = (t, p) => { const c = lens(t); if (!c || !p) return { gain: 0.6, pan: 0, dist: null };
    const dx = p[0] - c.pos[0], dz = p[2] - c.pos[2], d = Math.hypot(dx, (p[1] ?? c.pos[1]) - c.pos[1], dz), fx = c.look[0] - c.pos[0], fz = c.look[2] - c.pos[2], fl = Math.hypot(fx, fz) || 1, dh = Math.hypot(dx, dz) || 1e-6;
    return { gain: r3(Math.min(1, Math.max(0.3, 1.25 * Math.sqrt(2.5 / Math.max(d, 0.5))))), pan: r3(Math.max(-1, Math.min(1, (dx * -fz + dz * fx) / (fl * dh)))), dist: r3(d) }; };

  // ---- (g) the screen with folders: the mouse, the screen's own alarm ------------------------------------------------------------------------------------
  // (a click is at full level when it is the film's own candidate's, or when the picture has that screen or that mouse in it: within the lens's horizontal field,
  //  by the shot's own camera. Else it is another candidate's, off frame: low. `inframe` says which)
  if (GUI) { let nClick = 0; const made = {}, AN = film.anchors || {};
    const inFrame = (t, id) => { const k = lens(t); if (!k) return null; const pts = []; try { if (typeof AN.mouse === 'function') pts.push(AN.mouse(id, t)); } catch (e) { /* no mouse */ } try { if (typeof AN.screen === 'function') pts.push(AN.screen(id).c); } catch (e) { /* no screen */ }
      const f = [k.look[0] - k.pos[0], k.look[1] - k.pos[1], k.look[2] - k.pos[2]], fl = Math.hypot(f[0], f[1], f[2]), half = Math.atan(18 * (k.squeeze ?? 1.25) / (k.focal || 35)); if (!(fl > 0) || !pts.length) return null;
      return pts.some(p => { if (!p) return false; const d = [p[0] - k.pos[0], p[1] - k.pos[1], p[2] - k.pos[2]], dl = Math.hypot(d[0], d[1], d[2]); return dl > 0 && Math.acos(Math.max(-1, Math.min(1, (f[0] * d[0] + f[1] * d[1] + f[2] * d[2]) / (fl * dl)))) < half; }); };
    for (const id in film.terms) { const g = film.terms[id]; if (!g || typeof g.clickTimes !== 'function') continue; const who = id === 'glm54' ? 'hero' : id; let list = []; try { list = g.clickTimes() || []; } catch (e) { notes.push(`mouse of ${who}: its clicks could not be read (${e.message})`); }
      for (const c of list) { const fr = who === 'hero' ? null : inFrame(c.t, id), e = pushEv(c.t, 'mouse', { who, gain: who === 'hero' || fr ? 1 : 0.6, ...(fr === null ? {} : { inframe: fr }), up: r3(Math.max(0.02, (c.up ?? c.t + 0.075) - c.t)), n: c.n || 1, on: c.on ?? null, ...inScene(c.t), src: 'gui' });
        if (e) { nClick++; made[who] = (made[who] || 0) + 1; seenAt(c.t, `${who === 'hero' ? 'its' : who + "'s"} mouse button goes down${c.n === 2 ? ' again (a double click)' : ''}${c.on ? ' on ' + c.on : ''}`, 'mouse'); } } }
    for (const [name, kind, gain, what] of [['denied', 'denied', 0.85, 'the red box comes up: PERMISSION DENIED'], ['restricted', 'restricted', 0.55, 'the box comes up: RESTRICTED']]) { const t = mark(GUI, name); if (t === null) { notes.push(`screen: it has no instant '${name}': no alarm there`); continue; }
      if (pushEv(t, 'alarm', { who: 'hero', kind, gain, ...inScene(t), src: 'gui' })) seenAt(t, what, 'alarm'); }
    v11.gui = { clicks: made, denied: mark(GUI, 'denied'), restricted: mark(GUI, 'restricted'), ret: mark(GUI, 'return'), open: mark(GUI, 'open:incidents'), accepted: mark(GUI, 'accepted') };
    notes.push(`screen with folders: ${nClick} presses of a mouse button in the film (${Object.entries(made).map(([k, v]) => `${v} ${k}`).join(', ') || 'none'}), from each screen's clickTimes(); its alarm at timeOf('denied') and timeOf('restricted')`); }

  // ---- (h) the incident files: every page, stamp, red frame and line, on the glass from the instant RETURN opens them --------------------------------
  { const FILES = film && film.files && Array.isArray(film.files.events) && film.files.events.length ? film.files : null, tOpen = GUI ? mark(GUI, 'open:incidents') : null;
    if (FILES && tOpen !== null) { const xf = sceneAt(tOpen), evs = FILES.events.slice().sort((p, q) => p.t - q.t), stamps = evs.filter(e => e.type === 'stamp' || e.type === 'declined'), pg = evs.filter(e => e.type === 'page'), n = {}, quiet = {}; let tDecl = null, buzzOn = null;
      for (const e of evs) { const page = tOpen + e.t, sc = xf ? { scene: xf.name } : {}; let m = null, what = '';
        if (e.type === 'page') { const nx = pg.find(q => q.t > e.t + 1e-6); m = pushEv(page, 'fpage', { gain: 0.5, n: e.index, kind: e.kind ?? null, gap: nx ? r3(nx.t - e.t) : null, ...sc, src: 'files' }); what = `page ${e.index + 1} of the files comes up`; }
        else if (e.type === 'stamp' || e.type === 'declined') { const nx = stamps.find(q => q.t > e.t + 1e-6), heavy = e.type === 'declined'; if (heavy) tDecl = page;
          m = pushEv(page, 'fstamp', { gain: heavy ? 1 : 0.8, n: e.index, gap: nx ? r3(nx.t - e.t) : null, ...(heavy ? { heavy: true } : {}), ...sc, src: 'files' }); what = heavy ? 'the last stamp lands: DECLINED' : `the stamp lands on page ${e.index + 1}`; }
        else if (e.type === 'flash') { m = pushEv(page, 'fred', { gain: 0.6, n: e.index, dur: r4(1 / (FILES.fps || FPS)), ...sc, src: 'files' }); what = `page ${e.index + 1} turns red for a frame`; }
        else if (e.type === 'line') { m = pushEv(page, 'fline', { gain: 0.5, n: e.line ?? null, ...sc, src: 'files' }); what = 'a line of the last page comes up'; }
        // (v11 r3, lab/v11/sound3: THE TELEPHONE of the last case. The room is silent; the glass is not: while the telephone in the picture buzzes, the terminal
        //  gives out what its own small cone can carry of it (span `fbuzz`, from the event that says it is on to the one that says it is off). When the call ends
        //  there is nothing: `fcallend` is a mark. The picture taking the whole glass, and the telephone's screen going out, make no sound)
        else if (e.type === 'buzz') { if (e.on) buzzOn = page; else if (buzzOn !== null) { if (pushSpan(buzzOn, page, 'fbuzz', { gain: 1, n: (e.n ?? 0) + 1, ...sc, src: 'files' }).length) { n.fbuzz = (n.fbuzz || 0) + 1; seenAt(buzzOn, `the telephone in the file buzzes (${(e.n ?? 0) + 1})`, 'fbuzz'); } buzzOn = null; } continue; }
        else if (e.type === 'callEnds') { if (pushEv(page, 'fcallend', { kind: 'callEnds', ...sc, src: 'files' })) { n.fcallend = 1; seenAt(page, 'the call ends: nobody has answered', 'fcallend'); } continue; }
        else if (e.type === 'exhibit' || e.type === 'screenDims' || e.type === 'screenDark') { quiet[e.type] = (quiet[e.type] || 0) + 1; seenAt(page, e.type === 'exhibit' ? "a case's room takes the whole glass" : e.type === 'screenDims' ? "the telephone's screen begins to go out" : "the telephone's screen is dark"); continue; }
        else { notes.push(`files: an event of type '${e.type}' has no sound`); continue; }
        if (m) { n[m.type] = (n[m.type] || 0) + 1; seenAt(page, what, m.type); } }
      if (Object.keys(quiet).length) notes.push(`files: silent by decision (lab/v11/sound3/README.md): ${Object.entries(quiet).map(([k, v]) => `${v} ${k}`).join(', ')}`);
      // (v11 r2) the file is SEEN to open (film.files.opening, in frames of the files' own clock): the glass goes black (`fopen`), a line is typed (span `ftype`),
      // the count runs up to its number (span `fcount`: `n` cells, quick at first, slower as it comes to its number)
      { const O = FILES.opening, fps = FILES.fps || FPS, sc = xf ? { scene: xf.name } : {}; if (O && O.frames > 0) {
          if (pushEv(tOpen, 'fopen', { who: 'hero', gain: 0.8, ...sc, src: 'files' })) { n.fopen = 1; seenAt(tOpen, 'the file opens: the glass goes black', 'fopen'); }
          if (Array.isArray(O.type) && pushSpan(tOpen + O.type[0] / fps, tOpen + O.type[1] / fps, 'ftype', { gain: 0.7, ...sc, src: 'files' }).length) { n.ftype = 1; seenAt(tOpen + O.type[0] / fps, 'a line is typed on the glass as the file opens', 'ftype'); }
          if (Array.isArray(O.count) && pushSpan(tOpen + O.count[0] / fps, tOpen + O.count[1] / fps, 'fcount', { gain: 0.7, n: O.total || 0, ...sc, src: 'files' }).length) { n.fcount = 1; seenAt(tOpen + O.count[0] / fps, `the count runs up to ${O.total}`, 'fcount'); } } }
      // while it reads, the mix thins (as it did for the memo); the files have a rhythm of their own (the stamps), so no heartbeat is laid under them; from DECLINED
      // to the end of the scene there is nothing: the music is cut on the stamp, the room is gone until the cut
      pushSpan(tOpen, tDecl ?? tOpen + FILES.duration, 'memo', { gain: 1, ...(xf ? { scene: xf.name } : {}), src: 'files' }); mix.heartbeat = false;
      // (cut: the music of the files is cut off on the last stamp; mh: its second tone and the low rub come in as the last page comes up)
      if (tDecl !== null) { const fd = filmTime(tDecl), lastPg = pg.length ? filmTime(tOpen + pg[pg.length - 1].t) : null; if (fd !== null) { mix.anchors.cut = r4(fd); if (lastPg !== null && lastPg < fd) mix.anchors.mh = r4(lastPg); }
        // (v11 r2: the file is SHUT by a blow on a key. The nothing after DECLINED lasts until that blow: the candidate's key that goes down last before the screen says
        //  the file is closed (timeOf('close:incidents')); the room is back as the desk is. A film without such a key: until the cut, as before)
        const tClose = mark(GUI, 'close:incidents'), kShut = tClose !== null && tClose > tDecl ? story.filter(e => (e.type === 'key' || e.type === 'enter') && isHero(e) && e.t > tDecl && e.t <= tClose + 1e-6).sort((p, q) => q.t - p.t)[0] : null, tEnd = kShut ? kShut.t : xf ? xf.b : null;
        if (kShut && pushEv(kShut.t, 'keyblow', { who: 'hero', gain: 1, ...(xf ? { scene: xf.name } : {}), src: 'files' })) { n.keyblow = 1; seenAt(kShut.t, 'its hand comes down on the key that shuts the file: a blow', 'keyblow'); }
        if (xf && tEnd !== null && tEnd > tDecl + 0.2) { pushSpan(tDecl, tEnd, 'void', { gain: 1, scene: xf.name, src: 'files' }); seenAt(tDecl, kShut ? 'after DECLINED: nothing, until it shuts the file' : 'after DECLINED: nothing, until the cut', 'void'); } }
      v11.files = { open: r4(tOpen), declined: tDecl === null ? null : r4(tDecl), events: n };
      notes.push(`incident files: ${Object.entries(n).map(([k, v]) => `${v} ${k}`).join(', ')} in the film, from film.files.events at page ${r3(tOpen)} s (the screen's timeOf('open:incidents')) + each event's own time`); }
    else if (GUI && XL.some(x => x.gui === 's11')) notes.push('incident files: the film has the scene but ' + (FILES ? "the screen has no instant 'open:incidents'" : 'no film.files.events') + ': no page, stamp or red frame is cued'); }

  // ---- (i) the hall on its feet: the tone, the 448 going down, who is at its keys ------------------------------------------------------------------------
  const WIN = XL.filter(x => x.h2 !== undefined && !x.place), H2 = STORY.H2, hallClock = STORY.hallClock;
  // atWork(page): the share of the hall that is seated with its hands on its keys at that instant (1 where the film is not in the event; the typing is scaled by it)
  let atWork = null;
  if (WIN.length && H2 && typeof hallClock === 'function') { const HM = await tryImport(['/src/film/hall2.js']), LAY = await tryImport(['/src/world/layout.js']), crowd = film && film.parts && film.parts.crowd;
    for (const x of WIN) { const t = x.a + (H2.tone - x.h2); if (t >= x.a - EPS && t < x.b - EPS && pushEv(t, 'signal', { gain: 1, scene: x.name, src: 'story' })) seen(x, t, 'the tone: the hall is to sit', 'signal'); }
    if (!WIN.some(x => H2.tone >= x.h2 - EPS && H2.tone < x.h2 + (x.b - x.a) - EPS)) notes.push('hall: no window on the hall clock shows the instant of the tone: it is not heard');
    const cuesOf = crowd && crowd.cues && typeof crowd.cues.entries === 'function' ? [...crowd.cues.entries()] : [];
    if (HM && LAY && HM.m.SIT && HM.m.sitMotion && HM.m.chairPull && cuesOf.length) { const H = HM.m, L = LAY.m, desks = L.allDesks().filter(d => !d.hero), clip = {};
      // one sitting clip, read off the film's own functions: when the body is down on its chair, when the chair starts in and is in, when the hands are on the keys
      for (const k of Object.keys(H.SIT)) { const v = H.SIT[k]; if (!v || typeof v !== 'object' || !v.D) continue; const ts = grid(0, v.D), M = ts.map(s => H.sitMotion(s, v)), pull = ts.map(s => [H.chairPull('sit' + k, s, 1), 0, 0]);
        clip['sit' + k] = { seat: crossing(ts, M.map(m => m.stand), 0.02, false), in0: leaves(ts, pull, 0, SEEN.chair), in1: arrives(ts, pull, SEEN.chair), keys: crossing(ts, M.map(m => m.seat), 0.5), D: v.D }; }
      const D = []; for (const [i, c] of cuesOf) { const d = desks[i], q = clip[String(c.clip)]; if (!d || !q || q.seat === null) continue; const r = c.rate || 1;
        D.push({ x: d.x, z: d.z, r: d.r, seat: c.at + q.seat / r, in0: q.in0 === null ? null : c.at + q.in0 / r, in1: q.in1 === null ? null : c.at + q.in1 / r, // (v11 r2 hall: a cue that HOLDS its clip's last pose (the hall waits, seated, its heads up, for BEGIN) has its hands on the keys when the hold is over and
          //  the sitter goes over into its own loop: the clip's whole length and the hold, as src/char/crowd.js reckons a cue's length)
          keys: c.hold > 0 && typeof q.D === 'number' ? c.at + q.D / r + c.hold : q.keys === null ? c.at + q.seat / r + 1 : c.at + q.keys / r }); }
      const keysAt = D.map(d => d.keys).sort((p, q) => p - q), share = M => { let lo = 0, hi = keysAt.length; while (lo < hi) { const m = (lo + hi) >> 1; if (keysAt[m] <= M) lo = m + 1; else hi = m; } return keysAt.length ? lo / keysAt.length : 1; };
      atWork = page => { let M = null; try { M = hallClock(page); } catch (e) { M = null; } return M === null || M === undefined ? 1 : share(M); };
      // the four: the three friends' chairs (the candidate's own is read with every other chair of its, above), and the instant each of the four is down
      const four = (L.CAST || []).map(c => c.id).filter(id => rigOf(id)), fourSeat = [];
      for (const x of WIN) { const ts = grid(x.a, x.b);
        for (const id of four) { let Dd; try { Dd = ts.map(t => directionAt(id, t, film) || {}); } catch (e) { continue; } const hd = L.heroDesk(L.CAST.find(c => c.id === id));
          // (the same instant of the hall clock is shown by more than one window: each of the four lands once on that clock, and is seen to in each window)
          const tS = crossing(ts, Dd.map(d => d.stand || 0), 0.02, false); if (tS !== null) { if (!fourSeat.some(f => f.id === id)) fourSeat.push({ x: hd.x, z: hd.z, M: x.h2 + (tS - x.a), id }); seen(x, tS, `${whoOf(id) === 'hero' ? 'it' : whoOf(id)} is down on its chair`, 'sitwave'); }
          if (id === 'glm54') continue;
          const c = Dd.map(d => [d.chair || 0]); for (const m of movesOf(ts, c, { min: 0.3 * (chairRef || 0.2), fast: 0.1, slow: 0.02 })) { const i0 = ts.findIndex(t => t >= m.a), i1 = ts.findIndex(t => t >= m.b), dir = Math.sign(c[i1][0] - c[i0][0]), st = chairStart(ts, c, m), t0 = st.seen ?? m.a;
            if (pushEv(t0, 'chair', { who: id, gain: r3(Math.min(1.2, (dir > 0 ? gPush : gPull) * m.travel / (chairRef || m.travel))), scene: x.name, src: 'direction' })) seen(x, t0, `${id}'s chair is drawn in under it`, 'chair'); } } }
      // (the four's own chairs, the candidate's among them, are as loud as the lens is near: one window looks down the whole hall at them, the next stands beside them;
      //  and none is louder than a chair drawn in by one who sits down with four hundred others: the story's loudest chair is the one it stands up from, alone)
      { const names = new Set(WIN.map(x => x.name)); for (const e of events) { if (e.type !== 'chair' || !names.has(e.scene) || e.heard) continue; const c0 = L.CAST.find(c => c.id === idOf(e.who)); if (!c0) continue; const hd = L.heroDesk(c0), h = hear(e.page, [hd.x, 0.5, hd.z]); e.gain = r3(Math.min(0.55, e.gain) * h.gain * h.gain); e.pan = h.pan; if (h.dist !== null) e.dist = h.dist; e.heard = 'lens'; } }
      // the wave: one `sitwave` for each piece of a window that is in the film, with every body that lands in it and every chair that is drawn in during it.
      // seats: [seconds into the piece, metres to the right of the lens, metres in front of it];  pulls: [start (may be before the piece), length, right, front]
      let nWave = 0;
      for (const x of WIN) for (const p of inFilm(x.a, x.b)) { const M0 = x.h2 + (p.pa - x.a), M1 = x.h2 + (p.pb - x.a), c = lens((p.pa + p.pb) / 2), hd0 = L.heroDesk(L.CAST[0]), cp = c ? c.pos : [hd0.x, 1.2, hd0.z];
        const fx = c ? c.look[0] - c.pos[0] : 0, fz = c ? c.look[2] - c.pos[2] : -1, fl = Math.hypot(fx, fz) || 1, rel = d => { const dx = d.x - cp[0], dz = d.z - cp[2]; return [Math.round((dx * -fz + dz * fx) / fl * 100) / 100, Math.round((dx * fx + dz * fz) / fl * 100) / 100]; };
        const seats = [], pulls = [];
        for (const d of D) { if (d.seat >= M0 - 0.05 && d.seat < M1) seats.push([r3(d.seat - M0), ...rel(d)]); if (d.in0 !== null && d.in1 !== null && d.in1 > M0 && d.in0 < M1) pulls.push([r3(d.in0 - M0), r3(d.in1 - d.in0), ...rel(d)]); }
        for (const f of fourSeat) if (f.M >= M0 - 0.05 && f.M < M1) seats.push([r3(f.M - M0), ...rel(f)]);
        if (!seats.length && !pulls.length) continue; nWave++;
        events.push({ t: p.a, type: 'sitwave', who: null, gain: 1, scene: x.name, dur: r4(p.b - p.a), hall: [r3(M0), r3(M1)], lens: cp.map(r3), seats, pulls, src: 'crowd', page: r4(p.pa) });
        const first = Math.min(...seats.map(s => s[0]), 9e9), last = Math.max(...pulls.map(s => s[0] + s[1]), -9e9); if (first < 9e9) seen(x, p.pa + Math.max(0, first), `the first body in this window is down (${seats.length} land in it)`, 'sitwave');
        if (last > -9e9 && last < p.pb - p.pa) seen(x, p.pa + last, `the last chair is in (${pulls.length} are drawn in during this window)`, 'sitwave'); }
      v11.hall = { desks: D.length, tone: H2.tone, down: [r3(Math.min(...D.map(d => d.seat))), r3(Math.max(...D.map(d => d.seat)))], chairsIn: [r3(Math.min(...D.map(d => d.in0 ?? 9e9))), r3(Math.max(...D.map(d => d.in1 ?? -9e9)))], atKeys: [r3(keysAt[0]), r3(keysAt[keysAt.length - 1])], clip, windows: nWave };
      notes.push(`hall on its feet: ${D.length} desks from the crowd's own cues and the sitting clips (hall clock: bodies down ${v11.hall.down.join(' to ')} s, chairs in by ${v11.hall.chairsIn[1]} s, hands on the keys ${v11.hall.atKeys.join(' to ')} s); ${nWave} sitwave events; the typing is scaled by the share of the hall at its keys`); }
    else notes.push('hall on its feet: the crowd\'s cues or src/film/hall2.js could not be read: the tone is cued, the 448 going down are not, and the typing is not held back while they stand'); }
  // the sea of typing is there only where the hall is seated and at its keys: every `crowd` span is cut into pieces of a quarter of a second and scaled
  if (atWork) { let cutN = 0, goneN = 0; const keep = [], add = [];
    for (const s of spans) { if (s.type !== 'crowd' || !s.page) { keep.push(s); continue; } const [pa, pb] = s.page, n = Math.max(1, Math.ceil((pb - pa) / 0.25 - 1e-9)), w = Array.from({ length: n }, (_, k) => atWork(pa + (pb - pa) * (k + 0.5) / n));
      if (w.every(v => v > 0.999)) { keep.push(s); continue; } if (w.every(v => v < 0.004)) { goneN++; continue; } cutN++;
      for (let k = 0; k < n; k++) { if (w[k] < 0.004) continue; let j = k; while (j + 1 < n && Math.abs(w[j + 1] - w[k]) < 0.02) j++;
        add.push({ ...s, a: r4(s.a + (s.b - s.a) * k / n), b: r4(s.a + (s.b - s.a) * (j + 1) / n), gain: r3((s.gain ?? 1) * w[k]), page: [r4(pa + (pb - pa) * k / n), r4(pa + (pb - pa) * (j + 1) / n)], share: r3(w[k]), ...(s.whole === undefined ? { whole: r4(pb - pa) } : {}) }); k = j; } }
    if (cutN || goneN) { spans.length = 0; spans.push(...keep, ...add); notes.push(`typing: ${goneN} crowd spans fall where the whole hall is on its feet and are left out; ${cutN} are scaled as the hall sits and its hands reach the keys (${add.length} pieces)`); } }

  // ---- (j) the pen: the twirl, the sheet drawn over the desk, ten letters ------------------------------------------------------------------------------------
  if (X.ten && inFilm(X.ten.a, X.ten.b).length && typeof STORY.tenCues === 'function') { const x = X.ten, n = { go: 0, catch: 0, slide: 0, letter: 0 }, other = []; let list = []; try { list = STORY.tenCues() || []; } catch (e) { notes.push(`pen: tenCues() could not be read (${e.message})`); }
    for (const c of list) { const page = x.a + c.at;
      if (/set turning/.test(c.what)) { if (pushEv(page, 'twirl', { who: 'hero', kind: 'go', gain: 0.7, scene: x.name, src: 'story' })) { n.go++; seen(x, page, 'the pen is set turning round its thumb', 'twirl'); } }
      else if (/caught/.test(c.what)) { if (pushEv(page, 'twirl', { who: 'hero', kind: 'catch', gain: 0.85, scene: x.name, src: 'story' })) { n.catch++; seen(x, page, 'the pen is caught', 'twirl'); } }
      else if (/drawn/.test(c.what) && c.to !== undefined) { if (pushSpan(page, x.a + c.to, 'slide', { gain: 0.6, scene: x.name, src: 'story' }).length) { n.slide++; seen(x, page, 'the sheet is drawn over the desk', 'slide'); } }
      // (its hand on the sheet, the pen taken up and the pen laid down are read from the rig with every other scene's, above: paper, take, pen 'down'; the letters: next line)
      else if (!/hand on the sheet|taken up|laid down|letter/.test(c.what)) other.push(c.what); }
    if (tenPlan) for (const q of tenPlan) { if (pushSpan(q.a, q.b, 'pen', { gain: 0.9, style: 'letter', scene: x.name, src: 'sheet', letter: q.i }).length) { n.letter++; seen(x, q.a, `letter ${q.i} (${q.letter}): the nib comes down`, 'pen'); } }
    v11.pen = n; notes.push(`pen: ${n.go} times set turning and ${n.catch} times caught, the sheet drawn over the desk ${n.slide} time(s) (story.js tenCues()); ${n.letter} letters, one pen span each (film.sheetPlan.glm54; ${tenPens} joined spans of the page's sheet left out)${other.length ? '; no sound for: ' + other.join(', ') : ''}`); }

  // ---- (k) THE COMING: while the board's order stands the room's typing goes down, so that the steps and the room's hum are alone ------------------------------
  if (comeInFilm) { let n = 0; const up = [];
    for (const S of hall) { const { x, ts, B } = S; if (!comers.has(x.name)) continue; let a = null, b = null;
      for (let i = 0; i < ts.length; i++) { const g = B[i]; if (g && g.state && ((g.state.verdict > 0 && typeof g.state.text === 'string') || (x.come && (g.state.alert || 0) > 0.3))) { if (a === null) a = ts[i]; b = ts[i]; } }
      // (in a scene of the coming the board's lamps going red count as well as its words: the brief has the room go down "as the board turns red", and the
      //  rebuilt coming strikes the words on a second after the red)
      if (a !== null && b > a) { const made = pushSpan(Math.max(x.a, a - DT), Math.min(x.b, b + DT), 'coming', { gain: 1, scene: x.name, src: 'board' }); n += made.length; if (made.length) up.push({ x, a, b, f: made[0].a }); } }
    up.sort((p, q) => p.f - q.f);
    if (up.length) { seen(up[0].x, up[0].a, "the order stands on the board: the hall's typing stops", 'coming'); const z = up[up.length - 1]; if (z.b < z.x.b - 0.05) seen(z.x, z.b, 'the order goes out: the hall goes back to work', 'coming'); }
    v11.coming = { scenes: [...comers], pieces: n }; notes.push(`THE COMING: the span 'coming' in ${n} pieces (${[...comers].join(', ')}): while the board's order stands; the overseer's footfalls there are levelled by its distance to the candidate`); }

  // ---- (l) the places v11 adds: every footfall read off the rigs, and each scene's own cue list -------------------------------------------------------------
  for (const x of XL) { const ty = x.place && PLACE_SPAN[x.place], floor = ty && PLACE_FLOOR[ty]; if (!floor) continue;
    const P = film && film.places && film.places[x.place], part = film && film.parts && film.parts[x.place], sc = part && typeof part === 'object' ? Object.values(part).find(o => o && typeof o === 'object' && Array.isArray(o.cues) && Array.isArray(o.steps)) : null;
    // (where one of its figures is at page time t: the scene's own table. A scene with one tracked figure ignores the name)
    const pos = (t, id, name = 'chest') => { try { const q = sc.track(t, id); return q && q[name] ? q[name] : null; } catch (e) { return null; } };
    // (v11 r3) the ending as end3 re-made it (its scene's cue list has `off`: his weight is past the edge). From his step on the film runs two clocks, the deck's
    // and his own, and slows both (sc.clock(t) -> { d, s }): an event of the deck that the film shows slowed carries `rate` (the deck clock's own pace there, 1 = real time)
    const r3ending = x.place === 'shaft' && !!sc && sc.cues.some(k => k.type === 'off'), stepQ = r3ending ? sc.cues.find(k => k.type === 'step') : null, stepT = stepQ ? stepQ.t : null;
    const clockRate = (t, key) => { if (!sc || typeof sc.clock !== 'function') return null; const h = 1 / 96; let best = null; for (const [a, b] of [[t, t + h], [t - h, t]]) { try { const r = (sc.clock(b)[key] - sc.clock(a)[key]) / h; if (r >= -1e-6 && r <= 1.4 && (best === null || r < best)) best = r; } catch (e) { /* no clock there */ } } return best === null ? null : Math.max(0, best); };
    const r3rate = t => { if (!r3ending || stepT === null || t < stepT) return null; const r = clockRate(t, 'd'); return r === null || r > 0.97 ? null : r3(Math.max(0.08, r)); };
    // feet
    if (!P || typeof P.pose !== 'function') notes.push(`'${x.name}' (place '${x.place}'): no way to pose its figures from here (film.places['${x.place}'].pose): no footfalls`);
    else { try { const ts = gridDt(x.a, x.b - 1e-6, FEET_DT), ids = Object.keys(A).filter(id => rigOf(id)), F = {}; for (const id of ids) F[id] = { L: [], R: [] };
        for (const t of ts) { try { if (typeof DIRECTION.poseAll === 'function') DIRECTION.poseAll(film, t); } catch (e) { /* the place poses its own */ } P.pose(t);
          for (const id of ids) { const rig = A[id].rig, vis = rig.root.visible !== false; for (const [k, b, toe] of FEET) { if (!vis) { F[id][k].push(null); continue; } const a = rig.worldPos(b).toArray(); F[id][k].push([a[0], a[1], a[2], rig.worldPos(toe).y]); } } }
        // (a figure that leaves the floor is not walking from there on: its feet are read only while they are within half a metre of where they first stood.
        //  Without this the fall, eighty metres of it, would be taken for the floor's level and no step of the walk before it would be found)
        // (v11 r3: that rule is replaced by the one below: where a foot STANDS is where its toe joint is most often)
        // (v11 r2, after the independent check of 30 Nov, lab/v11/sound/check/CHECK.md 1 and 4) The height a foot STANDS at in a place is the height of its ankle
        //  while its TOE JOINT IS ON THE FLOOR (within STEP.flat of the lowest 5 % of the toe's heights), not the lowest 5 % of the ankle's own. The candidate
        //  KNEELS on the gangway (its ankle 39 mm up against 93 where it stands, its toes off the deck) and is pushed off it: by the ankle's lowest, its standing
        //  feet read as lifted all scene long (six footfalls lost: as it gets up, as it turns round) and its feet passing the deck's level as it fell read as
        //  two footfalls, two thirds of a second after the hit. And a foot more than 15 mm UNDER where it stands is not on a floor: it is not read there.
        // (v11 r3, lab/v11/sound3) THE FLOOR of a place is the level at which the toe joints of ALL its figures are MOST OFTEN (bins of 2 cm, both feet of everyone
        //  pooled); where a foot STANDS is the lowest its own toe joint gets within 25 mm of that, and its ankle's height while the toe is there. Round two took
        //  the lowest 5 % of each toe's own heights among the samples within half a metre of where that foot FIRST stood. In the ending as end3 re-made it GLM 5.3
        //  first stands on a flight of stairs two metres over the deck (not one of her footfalls on the gangway was read), she is held off the deck for ten seconds
        //  (so the level her own toes are at most often is 20 cm up), and the candidate, who steps back off the deck in slow motion, spends seconds a hand's
        //  breadth under it, which that rule took for the floor: four footfalls of a body that is falling. A foot is read from 15 mm under where it stands to half
        //  a metre over it; what lies higher (stairs) is read by another rule: stairsOf.
        // (v11 r3: in the ending the film's two clocks STEP at some cuts: the set-up that follows shows an earlier or a later instant of the deck or of the fall. A rig
        //  read across such a cut jumps; a foot that is on the deck in the new set-up's first frame has not landed there. Every figure's feet are taken away for the
        //  one sample at which a clock steps (0.05 s or more between two samples): the reading starts afresh after it, as at any cut into a scene)
        if (r3ending && sc && typeof sc.clock === 'function') { let c0 = null; for (let i = 0; i < ts.length; i++) { let c1 = null; try { c1 = sc.clock(ts[i]); } catch (e) { c1 = null; }
            if (c0 && c1 && (Math.abs(c1.d - c0.d) > 0.05 || Math.abs(c1.s - c0.s) > 0.05)) for (const id of ids) for (const k of ['L', 'R']) F[id][k][i] = null; c0 = c1; } }
        const stands = {}, raw3 = {}, modeOf = vals => { const cnt = new Map(); for (const v of vals) { const k2 = Math.round(v / 0.02); cnt.set(k2, (cnt.get(k2) || 0) + 1); } let best = null; for (const [k2, c] of cnt) if (best === null || c > cnt.get(best)) best = k2; return best === null ? null : best * 0.02; };
        const floor3 = modeOf(ids.flatMap(id => ['L', 'R'].flatMap(k => F[id][k].filter(Boolean).map(p => p[3]))));
        for (const id of ids) { stands[id] = {}; raw3[id] = {}; for (const k of ['L', 'R']) { const P = F[id][k], ok = P.filter(Boolean); raw3[id][k] = P.slice(); if (ok.length < 8 || floor3 === null) continue;
            const tys = ok.map(p => p[3]).filter(v => Math.abs(v - floor3) <= 0.025).sort((a, b) => a - b); if (tys.length < 8) { for (let i = 0; i < P.length; i++) P[i] = null; continue; }      // (a foot that is never on the floor of the place: not read)
            const toe0 = tys[Math.floor(0.05 * tys.length)], on = ok.filter(p => Math.abs(p[3] - toe0) <= STEP.flat).map(p => p[1]).sort((a, b) => a - b); if (on.length < 8) continue;
            // (its ankle's MOST COMMON height while the toe is there, in bins of 5 mm, and of those the lowest 5 %: a foot stands flat more often than any other
            //  one thing it does on a floor. The lowest 5 % of all of them took her feet as she LIES on the grating at the lip, toes down, for where she stands)
            const cnt = new Map(); for (const v of on) { const b5 = Math.round(v / 0.005); cnt.set(b5, (cnt.get(b5) || 0) + 1); } let bb = null; for (const [b5, c] of cnt) if (bb === null || c > cnt.get(bb)) bb = b5;
            const flat5 = on.filter(v => Math.abs(v - bb * 0.005) <= 0.005), lo = flat5[Math.floor(0.05 * flat5.length)]; stands[id][k] = [lo, toe0]; for (let i = 0; i < P.length; i++) if (P[i] && (P[i][1] < lo - 0.015 || P[i][1] > lo + 0.5)) P[i] = null; } }
        // (v11 r3) a foot on STAIRS (more than half a metre over where it stands in the place): it has come down on a tread at the instant its ankle, having moved at
        // 1 m/s or more, comes to rest (under 0.25 m/s, for 40 ms)
        // (and only where the scene's own cue list says there are stairs (a cue with `stairs` in its name and an end; a scene that names none: anywhere): after
        //  his step GLM 5.3 brings both her feet up against the black unit that holds her, a metre over the deck, and they come to rest there: not a tread)
        const stairQ = sc && Array.isArray(sc.cues) ? sc.cues.filter(q => /stairs/.test(q.type || '') && typeof q.b === 'number' && q.b > q.t) : [], onStairs = t => !stairQ.length || stairQ.some(q => t >= q.t - 0.25 && t <= q.b + 0.25);
        const stairsOf = id => { const out = []; for (const k of ['L', 'R']) { const st0 = stands[id] && stands[id][k], P = raw3[id] && raw3[id][k]; if (!st0 || !P) continue; const dtq = ts[1] - ts[0], w = Math.max(2, Math.round(0.04 / dtq)); let moving = false;
              for (let i = 1; i + w < P.length; i++) { const p = P[i], q = P[i - 1]; if (!p || !q || p[1] <= st0[0] + 0.5) { moving = false; continue; } const sp = dist3(p, q) / dtq; if (sp > 1.0) { moving = true; continue; }
                if (moving && sp < 0.25) { let rest = true; for (let j = i; j < i + w; j++) if (!P[j + 1] || dist3(P[j + 1], P[j]) / dtq > 0.25) { rest = false; break; } if (rest) { if (onStairs(ts[i])) out.push({ t: ts[i], foot: k, p: p.slice(0, 3), kind: 'step', lift: 1, rise: 0, floor: 'stairs' }); moving = false; } } } }
            return out; };
        const found = [];
        for (const id of ids) { const ff = footfalls(ts, F[id], null, stands[id], { strict: true, lift: 0.02, touch: true }).concat(stairsOf(id)).sort((p, q) => p.t - q.t); if (!ff.length) continue; const who = whoOf(id); let kept = 0;
          for (const st of ff) { const ft = filmTime(st.t), h = hear(st.t, st.p); walks.push({ who, id, page: r4(st.t), t: ft === null ? null : r4(ft), foot: st.foot, kind: st.kind, lift: r3(st.lift), scene: x.name, place: x.place, cued: true }); if (ft === null) continue;
            const e = pushEv(st.t, 'pstep', { who, gain: r3(h.gain * (st.kind === 'close' ? 0.6 : st.kind === 'touch' ? 0.5 : Math.max(0.6, Math.sqrt(st.lift)))), foot: st.foot, kind: st.kind, lift: r3(st.lift), pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), room: ty, floor: st.floor || floor, ...(r3rate(st.t) !== null ? { rate: r3rate(st.t) } : {}), ...(id !== 'glm54' && id !== who ? { id } : {}), scene: x.name, src: 'rig' });
            if (e) { kept++; seen(x, st.t, `${who === 'hero' ? 'its' : who === 'overseer' ? "an overseer's" : who + "'s"} ${st.foot === 'L' ? 'left' : 'right'} foot ${st.kind === 'close' ? 'is drawn up beside the other' : 'stands flat'}`, 'pstep'); } }
          found.push(`${kept} of ${who}${id !== 'glm54' && id !== who ? ' (' + id + ')' : ''}`); }
        notes.push(`'${x.name}' (place '${x.place}', floor: ${floor}): ${found.length ? 'footfalls read from the rigs: ' + found.join(', ') : 'no footfalls found on the rigs of film.actors'}`);
        // the scene's own step list, as a second reading (how far the two are apart is the check's to say)
        if (sc && sc.steps.length) v11[x.name + '_own_steps'] = sc.steps.filter(s => s.t >= x.a - EPS && s.t < x.b - EPS).map(s => ({ t: r4(s.t), who: s.who ?? null, foot: s.foot ?? null }));
      } catch (err) { notes.push(`'${x.name}' (place '${x.place}'): its feet could not be read (${err.message})`); } }
    // the picture's own fade from black at the start of the scene and to black at its end (its first shot's fadeIn, its last shot's fadeOut): the place's sound
    // comes and goes with the picture (`in`, `out` on the span's first and last piece: tools/sound/hs_v11.py _window)
    { let fi = 0, fo = 0; try { const s0 = shotAt(x.a + 1e-4), s1 = shotAt(x.b - 1e-4); fi = s0 && s0.fadeIn > 0 && s0.a <= x.a + 1e-3 ? Math.min(s0.fadeIn, x.b - x.a) : 0; fo = s1 && s1.fadeOut > 0 && s1.b >= x.b - 1e-3 ? Math.min(s1.fadeOut, x.b - x.a) : 0; } catch (e) { fi = 0; fo = 0; }
      for (const s of spans) { if (s.type !== ty || s.scene !== x.name || s.memory || !Array.isArray(s.page)) continue; if (fi > 0 && Math.abs(s.page[0] - x.a) < 1e-3) s.in = r3(fi); if (fo > 0 && Math.abs(s.page[1] - x.b) < 1e-3) s.out = r3(fo); } }
    // the scene's own moments
    if (!sc) { notes.push(`'${x.name}' (place '${x.place}'): the film keeps no scene with a cue list for it (film.parts['${x.place}']): its room and its footsteps only`); continue; }
    // Two of them are laid where the PICTURE has them, not where the scene's list does. The list gives the END of the hands' approach (the palms are on the chest a
    // little before the wrists stop): laid at the first instant from which the scene's own contact report (sc.check: each palm against the chest's shell, mm)
    // has both palms within 2 mm; without such a report, where the last hand that comes up is within SEEN.land of where it rests at the cue, on the rigs. And it
    // gives the END of the eyes' dimming (they are dark a little before the ramp is over): laid where the scene's own direction first has them under 2 % of their light.
    const landAt = tq => { try { if (typeof sc.check === 'function') { const on = t => { const c = sc.check(t); return !!c && ['ovL', 'ovR'].every(k => c[k] && c[k].chest && typeof c[k].palm === 'number' && c[k].palm < 2); };
          if (on(tq)) { const ts = gridDt(Math.max(x.a, tq - 0.6), tq, 1 / 240); let i = ts.length - 1; while (i > 0 && on(ts[i - 1])) i--; if (i > 0) return ts[i]; } } } catch (e) { /* the wrists, then */ }
      if (!P || typeof P.pose !== 'function') return null; try { const ids = Object.keys(A).filter(id => rigOf(id) && id !== 'glm54');
        const at = t => { P.pose(t); const o = {}; for (const id of ids) { const rig = A[id].rig; if (rig.root.visible === false) continue; for (const hnd of ['LeftHand', 'RightHand']) o[id + ':' + hnd] = rig.worldPos(hnd).toArray(); } return o; };
        const rest = at(tq), ts = gridDt(Math.max(x.a, tq - 0.6), tq, 1 / 240), tr = ts.map(at); let last = null;
        for (const k in rest) { const d = tr.map(o => (o[k] ? Math.hypot(o[k][0] - rest[k][0], o[k][1] - rest[k][1], o[k][2] - rest[k][2]) : null)); if (d[0] === null || d[0] < 0.05) continue;
          let i = d.length - 1; while (i > 0 && d[i - 1] !== null && d[i - 1] <= SEEN.land) i--; if (last === null || ts[i] > last) last = ts[i]; }
        return last; } catch (e) { return null; } };
    const darkAt = tq => { if (typeof sc.direction !== 'function') return null; try { const lit = t => { const d = sc.direction(t), E = d && (d.hero ? d.hero.eye : d.eye); return E ? (E.open ?? 1) * (E.brightness ?? 1) * (1 - (E.blink || 0)) : null; };
        const ts = gridDt(Math.max(x.a, tq - 0.5), Math.min(x.b - 1e-6, tq + 0.1), 1 / 240); let i = ts.length - 1; const l1 = lit(ts[i]); if (l1 === null || l1 > 0.02) return null;
        while (i > 0) { const l0 = lit(ts[i - 1]); if (l0 === null || l0 > 0.02) break; i--; } return i > 0 ? ts[i] : null; } catch (e) { return null; } };
    const n = {};
    for (const q of sc.cues) { if (typeof q.t !== 'number' || q.t < x.a - EPS || q.t >= x.b - EPS) continue; const known = Object.prototype.hasOwnProperty.call(PLACE_CUE, q.type), ty2 = PLACE_CUE[q.type], who = q.who ? whoOf(q.who) : null;
      // (v11 r3) the ending as end3 re-made it: the scene's own names (R3_CUE, at the head of this file). Each is where the lens has the figure it happens to
      if (r3ending && (Object.prototype.hasOwnProperty.call(R3_CUE, q.type) || q.type === 'shove')) { const row = q.type === 'shove' ? ['shove', { who: 'glm53', on: 'overseer', kind: 'kick' }, 'she kicks it off: both her feet on its chest plate', 'sChest'] : R3_CUE[q.type];
        if (row === null) { seen(x, q.t, q.type); continue; }
        const [ty3, f3, what3, where3] = row, { span: sp3, ...f } = f3;
        // (WHERE THE FILM SHOWS IT. After his step the deck has a clock of its own, and the cut may pass over an instant of it before it shows it: under a cut-in on his
        //  eyes the deck's clock creeps through her kick at a tenth of real time, and the set-up that shows the kick begins again from before it. The scene's own list
        //  names the FIRST film instant at which the clock has the value: laid there, the kick was a groan nine seconds long under his eyes (the build s3_7a). An event
        //  of hers after his step is laid at every instant at which the deck's clock passes its value (passes: not a jump at a cut) WITH HER IN THE SHOT'S OWN FRAME;
        //  if no such instant has her in frame, where the list has it.)
        let tsq = [q.t]; if (ty3 !== 'creak' && stepT !== null && q.t >= stepT && (f3.who === 'glm53' || q.type === 'shove') && sc && typeof sc.clock === 'function') { try { const d0 = sc.clock(q.t).d, g2 = gridDt(stepT, x.b - 1e-6, 1 / 240), inF = [], all = []; let c0 = sc.clock(g2[0]).d;
            for (let i = 1; i < g2.length; i++) { const c1 = sc.clock(g2[i]).d; if (c0 < d0 && c1 >= d0 && c1 - c0 < 0.05) { const tC = g2[i - 1] + (g2[i] - g2[i - 1]) * (d0 - c0) / Math.max(1e-9, c1 - c0); try { if (P && typeof P.pose === 'function') P.pose(tC); } catch (e) { /* the lens is asked as it is */ } const k = lens(tC), pS = pos(tC, null, 'sChest'); all.push(tC);
                if (k && pS) { const fw = [k.look[0] - k.pos[0], k.look[1] - k.pos[1], k.look[2] - k.pos[2]], dv = [pS[0] - k.pos[0], pS[1] - k.pos[1], pS[2] - k.pos[2]], fl = Math.hypot(...fw), dl = Math.hypot(...dv); if (fl > 0 && dl > 0 && Math.acos(Math.max(-1, Math.min(1, (fw[0] * dv[0] + fw[1] * dv[1] + fw[2] * dv[2]) / (fl * dl)))) < Math.atan(18 * (k.squeeze ?? 1.25) / (k.focal || 35))) inF.push(tC); } } c0 = c1; }
            if (inF.length) { tsq = inF; if (all.length > inF.length || Math.abs(inF[0] - q.t) > 0.02) notes.push(`'${x.name}': the scene's cue '${q.type}' (its list: ${r3(q.t - x.a)} s) is laid where the film shows it: ${inF.map(v => r3(v - x.a)).join(', ')} s (the deck's clock passes that instant ${all.length} time(s): ${all.map(v => r3(v - x.a)).join(', ')} s; she is in the shot's own frame at ${inF.length})`); } } catch (e) { tsq = [q.t]; } }
        for (const tq of tsq) { const p3 = pos(tq, null, where3 || (f3.who === 'hero' ? 'chest' : 'sChest')) || pos(tq, 'glm54') || null, h3 = hear(tq, p3), rate3 = r3rate(tq);
          const more = { pan: h3.pan, ...(h3.dist === null ? {} : { dist: h3.dist }), ...(rate3 !== null ? { rate: rate3 } : {}), room: ty, scene: x.name, src: 'scene' };
          if (ty3 === 'creak') { if (pushSpan(tq, Math.min(x.b - 1e-6, typeof q.b === 'number' && q.b > q.t ? q.b : tq + sp3), 'creak', { gain: h3.gain, ...f, ...more }).length) { n.creak = (n.creak || 0) + 1; seen(x, tq, what3, 'creak'); } continue; }
          if (pushEv(tq, ty3, { gain: h3.gain, ...f, ...more })) { const key = ty3 + (f.kind && f.kind !== ty3 ? ' (' + f.kind + ')' : ''); n[key] = (n[key] || 0) + 1; seen(x, tq, what3, ty3); } }
        continue; }
      if (!known) { notes.push(`'${x.name}': its cue list has a '${q.type}' at page ${r3(q.t)} s that no sound is made for`); continue; }
      const what = (PLACE_SEEN[q.type] || q.type) + (q.who ? ` (${q.who})` : '') + (q.name ? ` (${q.name})` : '');
      if (ty2 === null) { if (q.type === 'words' && r3ending) pushEv(q.t, 'words', { who: 'hero', text: q.name ?? null, scene: x.name, src: 'scene' });      // (v11 r3: a word in its visor: a mark, no sound)
        seen(x, q.t, what); continue; }
      const p = (q.who && pos(q.t, q.who)) || pos(q.t, 'glm54') || null, h = hear(q.t, p), base = { ...(who ? { who } : {}), pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), room: ty, scene: x.name, src: 'scene' }; let ok = false;
      if (ty2 === 'whiteout') {
        // (from here to the end of the scene the picture goes white: the place's sound goes out with it, as it does with a fade to black: `out` on its last piece)
        if (q.t < x.b - EPS) for (const s of spans) if (s.type === ty && s.scene === x.name && !s.memory && Array.isArray(s.page) && Math.abs(s.page[1] - x.b) < 1e-3) { s.out = r3(Math.min(x.b - q.t, s.b - s.a)); s.white = true; if (typeof q.b === 'number' && q.b > q.t && q.b < x.b) s.gone = r3(x.b - q.b); }
        seen(x, q.t, what); continue; }
      if (ty2 === 'knees' || ty2 === 'palms') { let k = 0;
        for (const [dt, pn] of [[0, -0.2], [0.05, 0.2]]) if (pushEv(q.t + dt, 'pstep', { who: who || 'hero', gain: r3(h.gain * (ty2 === 'knees' ? 0.9 : 0.45)), foot: null, kind: ty2 === 'knees' ? 'knee' : 'palm', pan: r3(Math.max(-1, Math.min(1, h.pan + pn))), ...(h.dist === null ? {} : { dist: h.dist }), room: ty, floor, scene: x.name, src: 'scene' })) k++;
        if (k) { n[ty2] = (n[ty2] || 0) + k; seen(x, q.t, what, 'pstep'); } continue; }
      if (ty2 === 'scrape') {
        // (v11 r2) it is dragged: its toes scrape the floor without a break. How hard, at each instant: the faster of its two toe joints over the floor while that toe
        // is down (within 4 cm of the lowest it gets in the span), on the rig as the place poses it, 60 times a second
        const b = Math.min(q.b ?? x.b, x.b - 1e-6); let prof = null;
        if (P && typeof P.pose === 'function' && hero) { try { const ts = gridDt(q.t, b, 1 / 60), T = ts.map(t => { P.pose(t); return ['LeftToeBase', 'RightToeBase'].map(n2 => hero.rig.worldPos(n2).toArray()); }), y0 = Math.min(...T.flatMap(p => [p[0][1], p[1][1]])), sp = [];
            for (let i = 1; i < ts.length; i++) { let s = 0; for (const k of [0, 1]) if (T[i][k][1] - y0 < 0.04) s = Math.max(s, Math.hypot(T[i][k][0] - T[i - 1][k][0], T[i][k][2] - T[i - 1][k][2]) / (ts[i] - ts[i - 1])); sp.push(s); }
            // (it ends where its toes stop: the last instant one of them travels at 5 cm/s or more)
            let last = sp.length - 1; while (last > 0 && sp[last] < 0.05) last--; const nS = last + 1, end = ts[Math.min(ts.length - 1, last + 1)], M = Math.max(4, Math.min(96, Math.round((end - q.t) * 12))), vm = Math.max(1e-6, ...sp);
            prof = { end, v: Array.from({ length: M }, (_, k) => { const i0 = Math.floor(k * nS / M), i1 = Math.max(i0 + 1, Math.floor((k + 1) * nS / M)); let s = 0; for (let i = i0; i < i1; i++) s += sp[i]; return r3(s / (i1 - i0) / vm); }), vmax: r3(vm) }; } catch (e) { prof = null; } }
        ok = pushSpan(q.t, prof && prof.end ? Math.min(b, prof.end) : b, 'scrape', { gain: h.gain, ...(prof ? { v: prof.v, vmax: prof.vmax } : {}), who: 'hero', ...base }).length > 0; }
      else if (ty2 === 'cdoor') ok = pushSpan(q.t, q.b ?? q.t + 1.5, 'cdoor', { gain: h.gain, ...base }).length > 0;
      else if (ty2 === 'wind') {
        // the fall: how fast it falls at 48 instants of the span, from the scene's own track of its body (the picture's fall runs on a clock of its own: slowed, then let go)
        // (v11 r2: where the scene gives the fall's own clock and its body's path (sc.fallS, sc.fall.com), the picture's speed is read from them, at 96 instants,
        //  each inside one run of that clock. The clock steps back at the cuts inside the fall (the drop is seen again from above, and again from its own eyes): a
        //  difference of the body's height taken across such a step was a spike of wind. Without them: the body's own track, as before)
        const b = q.b ?? x.b; let own = null;
        try { const V3 = film.camera && film.camera.position ? film.camera.position.constructor : null; if (V3 && typeof sc.fallS === 'function' && sc.fall && typeof sc.fall.com === 'function') { const T0s = sc.T0 ?? x.a, dep = s => -sc.fall.com(s, new V3()).y, hh = 1 / 240;
            own = t => { const s0 = sc.fallS(t - T0s), s1 = sc.fallS(t - T0s + hh); return s1 >= s0 ? Math.abs(dep(s1) - dep(s0)) / hh : Math.abs(dep(s0) - dep(sc.fallS(t - T0s - hh))) / hh; }; if (!isFinite(own(q.t + 0.1))) own = null; } } catch (e) { own = null; }
        const N = own ? 96 : 48, y = own ? null : Array.from({ length: N + 1 }, (_, k) => { const p2 = pos(q.t + (b - q.t) * k / N, 'glm54', 'hips'); return p2 ? p2[1] : null; }), v = []; for (let k = 0; k < N; k++) v.push(own ? own(q.t + (b - q.t) * (k + 0.5) / N) : y[k] === null || y[k + 1] === null ? 0 : Math.abs(y[k + 1] - y[k]) / ((b - q.t) / N));
        const vmax = Math.max(1e-6, ...v); ok = pushSpan(q.t, b, 'wind', { gain: 1, v: v.map(s => r3(s / vmax)), vmax: r3(vmax), t0: r4(q.t), ...(own ? { by: 'clock' } : {}), ...base }).length > 0; }
      else if (ty2 === 'pservo') { const lim = q.type === 'turn' ? ['turn', 0.7, 0.55, 'glm53'] : q.type === 'rise' ? ['rise', r3(Math.max(0.3, (q.b ?? q.t + 1) - q.t)), 0.7, 'hero'] : q.type === 'wind-up' ? ['arm', 0.4, 0.8, 'overseer'] : x.place === 'corridor' ? ['arm', 0.5, 1, 'overseer'] : x.place === 'shaft' ? ['turn', 1.0, 0.7, 'hero'] : ['head', 0.5, 0.45, 'glm53'];
        ok = !!pushEv(q.t, 'pservo', { gain: r3(h.gain * lim[2]), limb: lim[0], dur: lim[1], dir: 1, ...base, who: who || lim[3] }); }
      else { const tq = q.type === 'hands' ? landAt(q.t) : q.type === 'eyes-out' ? darkAt(q.t) : null, t1 = tq === null ? q.t : tq;
        // (v11 r2: `hit`: the shove that falls in the same instant as the two palms is ONE blow, both palms on its chest, heard as a blow. Both cues carry
        //  it: the shove is the blow's weight, the palms its edge: tools/sound/hs_v11.py layer_well)
        const isHit = (q.type === 'shove' && sc.cues.some(k => k.type === 'hands' && Math.abs(k.t - q.t) < 0.02)) || (q.type === 'hands' && sc.cues.some(k => k.type === 'shove' && Math.abs(k.t - q.t) < 0.02));
        ok = !!pushEv(t1, ty2, { gain: q.type === 'embrace' ? r3(h.gain * 0.7) : h.gain, ...(q.type === 'hands' ? { kind: 'palms' } : q.type === 'touch' ? { kind: 'hand' } : q.type === 'embrace' ? { kind: 'embrace' } : {}), ...(isHit ? { hit: true } : {}), ...(tq === null ? {} : { sceneCue: r4(q.t) }), ...base });
        if (ok) { n[ty2] = (n[ty2] || 0) + 1; seen(x, t1, what + (tq === null ? '' : ` (read off the picture: the scene's own list has it ${Math.round((q.t - tq) * 1000)} ms later)`), ty2); } continue; }
      if (ok) { n[ty2] = (n[ty2] || 0) + 1; seen(x, q.t, what, ty2); } }
    v11[x.name] = n; notes.push(`'${x.name}' (place '${x.place}'): ${Object.keys(n).length ? Object.entries(n).map(([k, v]) => `${v} ${k}`).join(', ') + " from the scene's own cue list" : 'none of its cue list falls in this scene'}`); }

  // =============================================================== v11, round two (lab/v11/sound2) ====================================================================
  // The film as the owner's sixth block re-made it (29 Nov). As everything above: each part asks first whether the film has the thing it reads, and a film that
  // has none of them goes through untouched. The hand-over is lab/v11/sound2/README.md; tools/sound/hs_v11b.py makes the sounds. In short:
  //   (t) the flight: the lens is a fly from the film's first frame until it lands (src/film/oner.js names the legs; the cell scene's own cue list has `fly`,
  //       `land`, `swat`): the span `fly` (its wings; outside, the air past it, by the lens's own speed), `land`, `swat`, `intake` (the lens passes between the blades);
  //   (u) a body that laughs (the corridor): `rattle`, found on the rigs;
  //   (v) the hand that works the computer: `handon` (laid on the mouse; laid on its helmet; back on the keys), the span `mmove` (the mouse slid on its mat);
  //   (w) the count on its own sheet: `count` (one a box, red from six, the tenth heavier), `held`; the wink, the yawn's breath of air;
  //   (x) nobody is furniture: the other three's heads as they turn (`neck`), their chairs, their pens taken up, in every scene the lens is with them;
  //   (y) TIME: the hall recedes while it thinks (`hush`), until its eyes open clear;
  //   (z) THE COMING: the hall's typing dies row by row ahead of the overseer (span `rows`), the board goes red (`board` kind red), heels over the floor (span `drag`).
  const R2 = {}, V11 = !!GUI || Object.values(X).some(x => x.h2 !== undefined || x.cm || x.ch || x.gui);
  const lensSpeed = t => { const s = STRETCH.find(q => t >= q.a - EPS && t < q.b - EPS); if (!s) return 0; const h = 1 / 96, t0 = Math.max(s.a, t - h), t1 = Math.min(s.b - 1e-6, t + h), c0 = lens(t0), c1 = lens(t1); return c0 && c1 && t1 > t0 ? dist3(c0.pos, c1.pos) / (t1 - t0) : 0; };
  const speedsOf = (a, b, f, per = 12) => { const N = Math.max(4, Math.min(96, Math.round((b - a) * per))), v = []; for (let k = 0; k < N; k++) v.push(f(a + (b - a) * (k + 0.5) / N) || 0); const vm = Math.max(1e-6, ...v); return { v: v.map(s => r3(s / vm)), vmax: r3(vm) }; };
  const arr3 = p => (!p ? null : Array.isArray(p) ? p : typeof p.toArray === 'function' ? p.toArray() : null);
  /** The page time the film shows at film time f (the inverse of filmTime), or null. */
  const pageOfFilm = f => { for (const s of STRETCH) if (f >= s.f - EPS && f < s.f + (s.b - s.a) - EPS) return s.a + (f - s.f); return null; };
  // (the picture's own fade from black and to black at the two ends of a place whose spans had none read for them: the exterior and the cell, at the joins of the
  //  flight. `in`, `out` on the span's first and last piece, as part (l) gives them to its places: tools/sound/make_sound.py takes the place's own bed down with the picture)
  if (V11) for (const x of XL) { const ty = x.place && PLACE_SPAN[x.place]; if (!ty || PLACE_FLOOR[ty] || ty === 'white') continue; let fi = 0, fo = 0;
    try { const s0 = shotAt(x.a + 1e-4), s1 = shotAt(x.b - 1e-4); fi = s0 && s0.fadeIn > 0 && s0.a <= x.a + 1e-3 ? Math.min(s0.fadeIn, x.b - x.a) : 0; fo = s1 && s1.fadeOut > 0 && s1.b >= x.b - 1e-3 ? Math.min(s1.fadeOut, x.b - x.a) : 0; } catch (e) { fi = 0; fo = 0; }
    for (const s of spans) { if (s.type !== ty || s.scene !== x.name || s.memory || !Array.isArray(s.page)) continue; if (fi > 0 && Math.abs(s.page[0] - x.a) < 1e-3) s.in = r3(fi); if (fo > 0 && Math.abs(s.page[1] - x.b) < 1e-3) s.out = r3(fo); } }
  /** The first instant from which a sampled point stays within `tol` of where it is at the last sample (it has come to rest), or null. */
  const restAt = (ts, P, tol) => { const z = P[P.length - 1]; if (!z || P.some(q => !q)) return null; let i = ts.length - 1; while (i > 0 && dist3(P[i - 1], z) <= tol) i--; return i > 0 ? ts[i] : null; };

  // ---- (t) the flight ---------------------------------------------------------------------------------------------------------------------------------------------
  if (V11) { const on = await tryImport(['/src/film/oner.js']), ONER = on && on.m.ONER, xc = X.cell, cb = xc && inFilm(xc.a, xc.b).length ? findOn(film, cellLike) : null, n = { fly: 0, land: 0, swat: 0, intake: 0 }, legNames = [];
    if (cb && Array.isArray(cb.cues) && cb.cues.some(q => q.type === 'fly')) { try { const T0c = cb.T0 ?? xc.a, leave = on && on.m.CELL_FLY && typeof on.m.CELL_FLY.leave === 'number' ? on.m.CELL_FLY.leave : null;
        // (the scene's own fly: the cell must be posed for the instant asked, since the fly's feet are on the helmet wherever the head is)
        const flyPos = t => { try { if (typeof cb.pose === 'function') cb.pose(t); const p = cb.flyAt(t - T0c); return p ? arr3(p.pos) : null; } catch (e) { return null; } };
        // the legs before the cell in which the lens is the fly: going back from the cell's first frame through the cut, each stretch that is a whole scene of a place
        // and that the film runs straight on from (the exterior, the cell block from its duct: ONER's legs)
        const legs = []; if (ONER && cb.cues.some(q => q.type === 'fly' && Math.abs(q.t - T0c) < 1e-3)) { const k = STRETCH.findIndex(s => Math.abs(s.a - xc.a) < 1e-6);
          for (let i = k - 1; i >= 0 && legs.length < 2; i--) { const xi = STORY.interludeAt(STRETCH[i].a + 1e-4); if (!xi || !xi.place || !PLACE_SPAN[xi.place] || xi === xc || Math.abs(STRETCH[i].a - xi.a) > 1e-6) break; legs.unshift({ s: STRETCH[i], x: xi }); } }
        for (const { s, x } of legs) { legNames.push(x.name); const sp = speedsOf(s.a, s.b, lensSpeed); if (pushSpan(s.a, s.b, 'fly', { gain: 1, lens: true, where: PLACE_SPAN[x.place], ...sp, scene: x.name, src: 'lens' }).length) { n.fly++; seen(x, s.a, `the lens is a fly: its wings, and the air past it (up to ${sp.vmax} m/s)`, 'fly'); }
          // the intake under the eye: the instant the lens passes in between its blades (src/film/oner.js: the flight's own path, flyTower, against the louvre's
          // outer edge, INTAKE.z1, both in the exterior's own metres), and how long it is between them (to its inner edge, INTAKE.z0, or the end of the shot)
          const I = on.m.INTAKE; if (x.place === 'exterior' && I && typeof I.z0 === 'number' && typeof I.z1 === 'number' && typeof on.m.flyTower === 'function') { const ts = gridDt(s.a, s.b - 1e-6, 1 / 240), zs = ts.map(t => -on.m.flyTower(t - x.a).pos[2]), tin = crossing(ts, zs, -I.z1), tout = tin === null ? null : crossing(ts, zs, -I.z0);
            if (tin !== null && pushEv(tin, 'intake', { gain: 1, dur: r3(Math.max(0.08, (tout ?? s.b) - tin)), scene: x.name, src: 'oner' })) { n.intake++; seen(x, tin, 'the lens passes in between the blades of the intake', 'intake'); } } }
        for (const q of cb.cues) {
          if (q.type === 'fly') { const a = q.t, b = q.b ?? q.t + 1, isLens = Math.abs(a - T0c) < 1e-3, cut = isLens && leave !== null && b > T0c + leave ? T0c + leave : null;
            // (while it is the lens: at the ear. Once it is seen: as far and as far to one side as the lens has it, from the scene's own fly)
            const seenSpan = (a2, b2) => { const h = hear((a2 + b2) / 2, flyPos((a2 + b2) / 2)), hh = 1 / 96, sp = speedsOf(a2, b2, t => { const p0 = flyPos(t - hh), p1 = flyPos(t + hh); return p0 && p1 ? dist3(p0, p1) / (2 * hh) : 0; }, 24);
              if (pushSpan(a2, b2, 'fly', { gain: 1, lens: false, where: 'cell', pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), ...sp, scene: xc.name, src: 'scene' }).length) { n.fly++; seen(xc, a2, 'the fly is in the air', 'fly'); } };
            if (isLens) { const b1 = cut ?? b, sp = speedsOf(a, b1, lensSpeed); if (pushSpan(a, b1, 'fly', { gain: 1, lens: true, where: 'cell', ...sp, scene: xc.name, src: 'lens' }).length) { n.fly++; seen(xc, a, 'the lens is the fly: its wings', 'fly'); } if (cut !== null && b > cut + 1e-3) seenSpan(cut, b); }
            else seenSpan(a, b); }
          else if (q.type === 'land') { const h = hear(q.t, flyPos(q.t + 0.01) || flyPos(q.t - 0.01)); if (pushEv(q.t, 'land', { gain: 1, pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), scene: xc.name, src: 'scene', room: 'cell' })) { n.land++; seen(xc, q.t, 'the fly lands: its wings stop', 'land'); } }
          else if (q.type === 'swat') { let p = null; try { cb.pose(q.t); p = hero.rig.worldPos('Head').toArray(); } catch (e) { p = null; } const h = hear(q.t, p);
            if (pushEv(q.t, 'swat', { who: 'hero', gain: 1, pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), scene: xc.name, src: 'scene', room: 'cell' })) { n.swat++; seen(xc, q.t, 'its flat hand is on its helmet: the swat', 'swat'); } } }
      } catch (e) { notes.push(`the flight: its cues could not be read (${e.message})`); }
      if (n.fly) { R2.flight = n; notes.push(`the flight: ${n.fly} spans in which the fly's wings are heard (as the lens through ${legNames.concat(xc.name).join(', ')}, then seen in the cell), ${n.land} landings, ${n.swat} swat, ${n.intake} passage between the intake's blades; from src/film/oner.js ONER, the cell scene's own cue list (fly, land, swat), the shots' own cameras for the lens's speed and the scene's flyAt() for the fly's place`); } } }

  // ---- (u) a body that laughs: Kimi after its punch (src/film/blockscene.js: it bobs, three a second, its shoulders in it). No voice: what a shell does when the
  // body in it shakes. Found on the rigs of the corridor: wherever a chest that stands in its place goes down and comes up again by 12 mm or more, twice or more running, at a laugh's
  // pace (the bottom of each bob is where the weight arrives: `rattle` there, as deep as the bob)
  if (V11) for (const x of XL) { if (PLACE_SPAN[x.place] !== 'corridor') continue; const P = film.places && film.places[x.place]; if (!P || typeof P.pose !== 'function') continue;
    try { const ts = gridDt(x.a, x.b - 1e-6, FEET_DT), ids = Object.keys(A).filter(id => rigOf(id) && !/^overseer/.test(id)), Y = {}; for (const id of ids) Y[id] = [];
      for (const t of ts) { try { if (typeof DIRECTION.poseAll === 'function') DIRECTION.poseAll(film, t); } catch (e) { /* the place poses its own */ } P.pose(t); for (const id of ids) { const rig = A[id].rig; Y[id].push(rig.root.visible !== false ? rig.worldPos('Spine2').toArray() : null); } }
      const dt = ts[1] - ts[0], w = Math.round(0.2 / dt); let nR = 0; const who = new Set();
      for (const id of ids) { const y = Y[id], cand = [];
        for (let i = w; i < ts.length - w; i++) { if (!y[i] || !y[i - 1] || !y[i + 1] || !y[i - w] || !y[i + w]) continue; if (!(y[i][1] <= y[i - 1][1] && y[i][1] < y[i + 1][1])) continue;
          let top0 = -1e9, top1 = -1e9; for (let k = 1; k <= w; k++) { if (y[i - k]) top0 = Math.max(top0, y[i - k][1]); if (y[i + k]) top1 = Math.max(top1, y[i + k][1]); }
          const depth = Math.min(top0, top1) - y[i][1], drift = Math.hypot(y[i + w][0] - y[i - w][0], y[i + w][2] - y[i - w][2]) / (2 * w * dt); if (depth >= 0.012 && drift < 0.2) cand.push({ t: ts[i], depth, p: y[i] }); }
        for (let k = 0; k < cand.length; k++) { const near = j => j >= 0 && j < cand.length && Math.abs(cand[j].t - cand[k].t) > 0.18 && Math.abs(cand[j].t - cand[k].t) < 0.5; if (!near(k - 1) && !near(k + 1)) continue;
          const c = cand[k], h = hear(c.t, c.p); if (pushEv(c.t, 'rattle', { who: whoOf(id), gain: r3(h.gain * Math.min(1, Math.max(0.35, c.depth / 0.03))), depth: r4(c.depth), pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), room: 'corridor', scene: x.name, src: 'rig' })) { nR++; who.add(whoOf(id)); seen(x, c.t, `${whoOf(id) === 'hero' ? 'it' : whoOf(id)} shakes (laughing): the bottom of a bob of ${Math.round(c.depth * 1000)} mm`, 'rattle'); } } }
      if (nR) { R2.laugh = nR; notes.push(`'${x.name}': ${nR} bobs of a body that shakes where it stands (${[...who].join(', ')}), read from the rigs (its chest, 120 times a second: down and up again by 12 mm or more, twice or more running, 0.18 to 0.5 s apart)`); }
    } catch (e) { notes.push(`'${x.name}': the laugh could not be read from the rigs (${e.message})`); } }

  // ---- (v) the hand that works the computer: laid on the mouse, the mouse slid on its mat; a hand laid on its helmet; its hands back on the keys ------------------------
  if (GUI) { const n = { mmove: 0, mouse: 0, helmet: 0, keys: 0 }, TIP = ['LeftHandIndex4', 'LeftHandMiddle4', 'LeftHandRing4', 'LeftHandPinky4'];
    for (const x of XL) { if (!((x.gui && x.who === 'glm54' && x.live) || (X.ask && x === X.ask))) continue;      // (and the scene `ask` of the piece `blow`: its hand takes the mouse at its end)
      // the mouse on its mat: wherever the screen's own pointer travels (gui.pointerAt), in dots of its raster
      try { const ts = gridDt(x.a, x.b - 1e-6, 1 / 60), Pp = ts.map(t => { const p = GUI.pointerAt(t); return [p.x, p.y]; });
        for (const m of movesOf(ts, Pp, { min: 14, fast: 70, slow: 18, minDur: 0.08 })) { if (pushSpan(m.a, m.b, 'mmove', { who: 'hero', gain: r3(Math.min(1, 0.45 + m.peak / 900)), v: m.v, dots: Math.round(m.travel), scene: x.name, src: 'gui' }).length) { n.mmove++; seen(x, m.a, `its mouse slides on its mat (the pointer travels ${Math.round(m.travel)} dots)`, 'mmove'); } }
      } catch (e) { notes.push(`'${x.name}': the pointer's travel could not be read (${e.message})`); }
      // its hand laid on the mouse: of the two fingers that work its button, the lower fingertip, once the hand has come from 14 cm or more away to within 7.5 cm of
      // the mouse, is within 2 mm of the height it then SETTLES at (the first height, within 2 cm of the mouse's own, that it keeps to a centimetre a second for 0.15 s)
      if (hero && film.anchors && typeof film.anchors.mouse === 'function') { try { const ts = gridDt(x.a, x.b - 1e-6, FEET_DT), T = [], d = [], w = Math.round(0.15 / FEET_DT);
          const My = []; for (const t of ts) { const rig = pose('glm54', t), M = film.anchors.mouse('glm54', t); My.push(M[1]); let lo = null, dm = 9; for (const b of TIP) { const p = rig.worldPos(b).toArray(); dm = Math.min(dm, Math.hypot(p[0] - M[0], p[2] - M[2])); if (b !== 'LeftHandIndex4' && b !== 'LeftHandMiddle4') continue; if (!lo || p[1] < lo[1]) lo = p; } T.push(lo); d.push(dm); }
          let away = d[0] > 0.14;
          for (let i = 1; i < ts.length - w; i++) { if (d[i] > 0.14) { away = true; continue; } if (!away || d[i] > 0.075) continue;
            let k = i; const lim = Math.min(ts.length - w - 1, i + Math.round(1.5 / FEET_DT)); while (k < lim && (Math.abs(T[k + w][1] - T[k][1]) > 0.01 * 0.15 || T[k][1] - My[k] > 0.02)) k++; if (T[k][1] - My[k] > 0.02) continue;
            const yr = T[k + w][1]; let j = i; while (j < k && T[j][1] - yr > 0.0007) j++;      // (0.7 mm: at 2 mm a hand that is eased down, as in the scene `ask`, was cued 30 ms before it lay)
            const h = hear(ts[j], T[j]); if (pushEv(ts[j], 'handon', { who: 'hero', kind: 'mouse', gain: r3(0.5 * h.gain), pan: h.pan, scene: x.name, src: 'rig' })) { n.mouse++; seen(x, ts[j], 'its hand is laid on the mouse (a fingertip within 0.7 mm of the height it settles at)', 'handon'); } away = false; i = k + w; }
        } catch (e) { notes.push(`'${x.name}': its hand on the mouse could not be read from the rig (${e.message})`); } } }
    // a hand laid on its own helmet (it thinks): where the wrist of the hand that goes to its head comes to rest against that head, in any scene of the hall
    for (const S of hall) { const { x, ts, H } = S; try { for (const side of ['L', 'R']) for (const m of movesOf(ts, H.map(d => [(d.toHead && d.toHead[side]) || 0]), { min: 0.5, fast: 0.6, slow: 0.15 })) { const i0 = ts.findIndex(t => t >= m.a), i1 = ts.findIndex(t => t >= m.b), th = d => (d.toHead && d.toHead[side]) || 0; if (i0 < 0 || i1 < 0 || !(th(H[i1]) > th(H[i0]))) continue;
            // (the wrist's DISTANCE to the head: once the hand is there it still slides a little along the shell, and the head leans into it; the distance has stopped closing.
            //  Within a fifth of a millimetre of the distance it then keeps: where it has stopped coming nearer)
            const tr = gridDt(m.a, Math.min(x.b - 1e-6, m.b + 0.5), FEET_DT), bone = side === 'L' ? 'LeftHand' : 'RightHand', ta = restAt(tr, tr.map(t => { const rg = pose('glm54', t); return [dist3(rg.worldPos(bone).toArray(), rg.worldPos('Head').toArray()), 0, 0]; }), 0.0002); if (ta === null) continue;
            const h = hear(ta, pose('glm54', ta).worldPos('Head').toArray()); if (pushEv(ta, 'handon', { who: 'hero', kind: 'helmet', gain: r3(0.6 * h.gain), pan: h.pan, scene: x.name, src: 'rig' })) { n.helmet++; seen(x, ta, `its ${side === 'L' ? 'left' : 'right'} hand lies against its helmet (its wrist has stopped closing on its head: within 0.2 mm of the distance it keeps)`, 'handon'); } } } catch (e) { /* no hand to its head here */ } }
    // its hands back on the keys after the pen (story.js TEN.home)
    if (X.ten && inFilm(X.ten.a, X.ten.b).length && STORY.TEN && typeof STORY.TEN.home === 'number' && pushEv(X.ten.a + STORY.TEN.home, 'handon', { who: 'hero', kind: 'keys', gain: 0.5, scene: X.ten.name, src: 'story' })) { n.keys++; seen(X.ten, X.ten.a + STORY.TEN.home, 'its hands are back on the keys', 'handon'); }
    if (n.mmove || n.mouse || n.helmet || n.keys) { R2.hands = n; notes.push(`the hand at the computer: the mouse slid ${n.mmove} times (the screen's own pointer, gui.pointerAt, 60 times a second), its hand laid on the mouse ${n.mouse} time(s) and on its helmet ${n.helmet} time(s) (the rig), its hands back on the keys ${n.keys} time(s) (story.js TEN.home)`); } }

  // ---- (w) the count on its own sheet (story.js VISOR_WORDS.glm54.sheet: what its visor shows, box by box), the wink, the yawn's breath -----------------------------------
  if (V11) { const W = STORY.VISOR_WORDS && STORY.VISOR_WORDS.glm54 && STORY.VISOR_WORDS.glm54.sheet, x = X.sheet; let nC = 0, held = 0;
    if (Array.isArray(W) && x && inFilm(x.a, x.b).length) for (const w of W) { const txt = String(w[2]).trim(), m = /^(\d+)\s*\/\s*(\d+)$/.exec(txt), page = x.a + w[0];
        if (m) { if (pushEv(page, 'count', { who: 'hero', gain: 0.7, n: +m[1], of: +m[2], red: w[3] === 'red', last: +m[1] === +m[2], scene: x.name, src: 'visor' })) { nC++; seen(x, page, `it counts its own sheet: ${m[1]} of ${m[2]}${w[3] === 'red' ? ', red' : ''}`, 'count'); } }
        else if (/HELD\s+BACK/.test(txt)) { if (pushEv(page, 'held', { who: 'hero', gain: 0.8, scene: x.name, src: 'visor' })) { held++; seen(x, page, 'HELD BACK. stands in its visor', 'held'); } } }
    if (nC) { R2.count = nC; notes.push(`its own sheet: ${nC} counts and ${held} HELD BACK, from story.js VISOR_WORDS.glm54.sheet (what its visor shows, and when)`); }
    if (X.ten && inFilm(X.ten.a, X.ten.b).length && typeof STORY.easyCues === 'function') { let list = []; try { list = STORY.easyCues() || []; } catch (e) { list = []; } const xt = X.ten, made = [], up = list.find(c => /yawn/.test(c.what) && /up/.test(c.what)), down = list.find(c => /yawn/.test(c.what) && /down/.test(c.what));
      for (const c of list) if (/^wink/.test(c.what) && pushEv(xt.a + c.at, 'wink', { who: 'hero', gain: 0.6, scene: xt.name, src: 'story' })) { made.push('the wink'); seen(xt, xt.a + c.at, 'it winks: one eye shuts', 'wink'); }
      // (the yawn: its arms are its motors', read with every other arm, above. Between their going up and their coming down it holds the stretch: a breath of air through its vents)
      if (up && down && typeof up.to === 'number' && down.at > up.to && pushSpan(xt.a + up.to - 0.25, xt.a + down.at + 0.1, 'air', { who: 'hero', gain: 0.6, scene: xt.name, src: 'story' }).length) { made.push("the yawn's breath of air"); seen(xt, xt.a + up.to, 'it holds the stretch', 'air'); }
      if (made.length) notes.push(`the easy test: ${made.join(', ')} (story.js easyCues())`); } }

  // ---- (x) nobody is furniture: the other three. Wherever the lens is with them in a scene of the hall (one outside the story clock; each of the three panels is
  // one), a head that turns is heard (`neck`: its own small motor, as near and as far to one side as the lens has it), a chair that moves, a pen that is taken up.
  if (V11) { const others = Object.keys(A).filter(id => id !== 'glm54' && !/^overseer/.test(id) && id !== 'taken' && rigOf(id)), n = { neck: 0, chair: 0, take: 0 }, by = {};
    // (the scenes: those of the hall in the cut, and the two panels that stand beside a stretch of it; not the hall on its feet, where everybody walks and sits,
    //  nor the scenes of lab/v11/touch, whose chairs part (p) reads)
    const panels = []; for (const e of EDL) if (e[2] && Array.isArray(e[2].panels)) for (const p of e[2].panels) { const xp = Object.values(X).find(q => Math.abs(q.a - p) < 1e-6); if (xp) panels.push(xp); }
    const touchy = new Set(['blow', 'hands', 'taken']), panelPan = new Map(); for (const e of EDL) if (e[2] && Array.isArray(e[2].panels)) { const x0 = Object.values(X).find(q => Math.abs(q.a - e[0]) < 1e-6); if (x0) panelPan.set(x0.name, -0.6); e[2].panels.forEach((p, k) => { const xp = Object.values(X).find(q => Math.abs(q.a - p) < 1e-6); if (xp) panelPan.set(xp.name, k === 0 ? 0 : 0.6); }); }
    const panOf = (x, h) => (panelPan.has(x.name) ? panelPan.get(x.name) : h.pan);
    // (the two panels that stand beside a stretch are scenes of the sheet too: they are in the picture, at that stretch's film time)
    for (const xp of panels) { const fa = filmTime(xp.a); if (fa !== null && !scenes.some(q => q.name === xp.name)) scenes.push({ name: xp.name, place: 'hall', a: r4(fa), b: r4(fa + (xp.b - xp.a)), page: [xp.a, xp.b], at: xp.at, lead: false, length: r4(xp.b - xp.a), ambience: [], panel: panelPan.get(xp.name) }); }
    // (and the story's own stretches from the choice on: each one's sheet as it strikes its answers out, the board)
    const ranges = [...XL.filter(q => !q.place && q.h2 === undefined), ...panels].map(q => ({ x: q, ra: q.a, rb: q.b, isStory: false })).concat(STRETCH.filter(q => q.a < 900 && typeof T.stakes === 'number' && q.a >= T.stakes).map(q => ({ x: STORYX, ra: q.a, rb: q.b, isStory: true })));
    for (const { x, ra, rb, isStory } of ranges) { const ts = gridDt(ra, rb - 1e-6, 1 / 60), scn = isStory ? {} : { scene: x.name };
      for (const id of others) { if (panelPan.has(x.name) && x.who && x.who !== id) continue;      // (a panel shows ONE of them)
        try { const Dd = ts.map(t => directionAt(id, t, film) || {}); if (Dd.every(d => d.visible === false)) continue; const small = panelPan.has(x.name);
          // its head: the line of its two eyes, on the rig as posed
          const yaw = [], pos = [], hip = []; let last = null;
          for (let i = 0; i < ts.length; i++) { const a = rigOf(id); a.update(ts[i], Dd[i]); const l = a.rig.worldPos('LeftEye').toArray(), r = a.rig.worldPos('RightEye').toArray(); let y = Math.atan2(r[2] - l[2], r[0] - l[0]) * 180 / Math.PI;
            if (last !== null) { while (y - last > 180) y -= 360; while (y - last < -180) y += 360; } last = y; yaw.push([y]); pos.push([(l[0] + r[0]) / 2, (l[1] + r[1]) / 2, (l[2] + r[2]) / 2]); hip.push(a.rig.worldPos('Hips').toArray()); }
          for (const m of movesOf(ts, yaw, small ? { min: 11, fast: 45, slow: 15, minDur: 0.08 } : { min: 22, fast: 80, slow: 22, minDur: 0.1 })) { const i0 = ts.findIndex(t => t >= m.a), mid = ts.findIndex(t => t >= (m.a + m.b) / 2); if (Dd[mid].walk || Dd[mid].pivot) continue;
            // (a head on a body that TRAVELS, one that gets up, hurries or is thrown down, is not a neck that turns: its hips go 0.4 m/s or more. On a seated body they are still)
            { const i1 = Math.min(ts.length - 1, mid + 3), i2 = Math.max(0, mid - 3); if (i1 > i2 && dist3(hip[i1], hip[i2]) / (ts[i1] - ts[i2]) > 0.4) continue; }
            const h = hear(m.a, pos[i0]); if (h.dist !== null && h.dist > 14) continue;
            if (pushEv(m.a, 'neck', { who: id, gain: r3(0.55 * h.gain * Math.min(1, 0.5 + m.travel / 90)), dur: r3(m.b - m.a), deg: Math.round(m.travel), v: m.v, pan: panOf(x, h), ...(h.dist === null ? {} : { dist: h.dist }), ...scn, src: 'rig' })) { n.neck++; by[id] = (by[id] || 0) + 1; seen(x, m.a, `${id}'s head turns ${Math.round(m.travel)} degrees`, 'neck'); } }
          // its chair
          if (!isStory && !touchy.has(x.name)) { const c = Dd.map(d => [d.chair || 0]); for (const m of movesOf(ts, c, { min: 0.05, fast: 0.1, slow: 0.02 })) { const st = chairStart(ts, c, m), t0 = st.seen ?? m.a; if (rb - t0 < 0.5) continue; const h = hear(t0, pos[Math.max(0, ts.findIndex(t => t >= t0))]);
              if (pushEv(t0, 'chair', { who: id, gain: r3(Math.min(0.9, 0.5 + m.travel) * h.gain), pan: panOf(x, h), ...(h.dist === null ? {} : { dist: h.dist }), heard: 'lens', scene: x.name, src: 'direction' })) { n.chair++; seen(x, t0, `${id}'s chair moves`, 'chair'); } } }
          // its pen taken up: its fingers have closed on it (as the candidate's own is read: the pen's place in the hand within SEEN.grip of where it is then held)
          { const close = Dd.map(d => (d.pen && d.pen.close) || 0), c0 = crossing(ts, close, 0.001), c1 = crossing(ts, close, 0.999), a = rigOf(id); if (c0 !== null && c1 !== null && c1 > c0 && typeof a.rig.penMatrixWorld === 'function') { let t1 = crossing(ts, close, 0.9);
              try { const tr = gridDt(c0, c1, FEET_DT), ta = arrives(tr, tr.map(t => { a.update(t, directionAt(id, t, film)); const e = a.rig.penMatrixWorld('R').elements; return [e[12], e[13], e[14]]; }), SEEN.grip); if (ta !== null) t1 = ta; } catch (e) { /* the direction's own measure stands */ }
              const h = t1 === null ? null : hear(t1, pos[Math.max(0, ts.findIndex(t => t >= t1))]); if (t1 !== null && pushEv(t1, 'take', { who: id, gain: r3(0.6 * h.gain), ...scn, src: 'rig' })) { n.take++; seen(x, t1, `${id}'s fingers have closed on its pen`, 'take'); } } }
        } catch (e) { notes.push(`'${x.name}': ${id} could not be read (${e.message})`); } } }
    if (n.neck || n.chair || n.take) { R2.others = n; notes.push(`the other three: ${n.neck} turns of a head (${Object.entries(by).map(([k, v]) => `${v} ${k}`).join(', ')}; the line of its eyes on the rig: 22 degrees or more at 80 degrees a second or more, the lens within 14 m; in a panel 11 degrees or more), ${n.chair} chairs, ${n.take} pens taken up`); } }

  // ---- (y) TIME: while it thinks the hall recedes, and comes back as its eyes open clear (v10's hush, on the scene that plays the decision now) ------------------------
  if (V11) for (const S of hall) { const { x, ts, H } = S; if (x.name === 'decide' || !H.some(d => d.eye && d.eye.extra && (d.eye.extra.eyeResolve || 0) > 0.05)) continue;
    const ex = k => H.map(d => (d.eye && d.eye.extra && d.eye.extra[k]) || 0), tOpen = crossing(ts, ex('eyeResolve'), 0.05), tThink = crossing(ts, ex('visorText'), 0.05);
    // (only a decision made with its eyes SHUT: they were closed for half a second or more until just before they open clear. A look that merely hardens is no hush)
    let shut = 0; if (tOpen !== null) { let i = ts.findIndex(t => t >= tOpen - 0.3); while (i > 0 && ((H[i].eye && H[i].eye.blink) || 0) < 0.5 && ts[i] > tOpen - 0.6) i--; const i1 = i; while (i > 0 && ((H[i].eye && H[i].eye.blink) || 0) >= 0.5) i--; shut = ts[i1] - ts[i]; }
    if (tOpen !== null && tThink !== null && tOpen - tThink > 1.5 && shut >= 0.5) { if (pushSpan(tThink, tOpen, 'hush', { gain: 1, scene: x.name, src: 'eyes' }).length) { R2.hush = [r3(tThink - x.a), r3(tOpen - x.a)]; seen(x, tThink, 'it thinks: the hall recedes', 'hush'); seen(x, tOpen, 'its eyes open, clear: the hall comes back', 'hush ends'); notes.push(`'${x.name}': a hush from ${r3(tThink - x.a)} s (its own words come up in its visor) to ${r3(tOpen - x.a)} s (its eyes, shut for ${r3(shut)} s, open clear: eyeResolve)`); } } }

  // ---- (z) THE COMING: the hall's typing dies row by row ahead of it; the board goes red; the one that is taken is dragged over the floor ------------------------------
  if (V11 && comeInFilm && STORY.CM) { const cp = await tryImport(['/src/film/comingplan.js']), LAY = await tryImport(['/src/world/layout.js']), CMT = STORY.CM;
    if (cp && typeof cp.m.bowOf === 'function' && typeof cp.m.comingClock === 'function' && LAY && typeof LAY.m.allDesks === 'function') { try {
        // the rows it has still to pass: every desk between where it stands as the board goes red and the candidate's own row. The share of them whose sitter has
        // not yet lowered its head (src/film/comingplan.js bowOf, on the event's own clock) is the share of the typing that is left (`rows`: at eight instants a second)
        const hd = LAY.m.heroDesk(LAY.m.CAST.find(c => c.id === 'glm54')), z0 = typeof CMT.z0 === 'number' ? CMT.z0 : hd.z - 30, lo = Math.min(z0, hd.z) - 0.5, hi = Math.max(z0, hd.z) + 0.5, ahead = LAY.m.allDesks().filter(d => !d.hero && d.z >= lo && d.z <= hi);
        const up = t => { const K = cp.m.comingClock(t); if (!K || !ahead.length) return null; let s = 0; for (const d of ahead) s += 1 - Math.min(1, Math.max(0, cp.m.bowOf(d, K))); return s / ahead.length; }; let nRows = 0, first = null, lastV = null;
        for (const s of spans.slice()) { if (s.type !== 'coming' || !Array.isArray(s.page)) continue; const [pa, pb] = s.page, N = Math.max(2, Math.round((pb - pa) * 8)), v = []; for (let k = 0; k < N; k++) v.push(up(pa + (pb - pa) * (k + 0.5) / N)); if (v.some(q => q === null)) continue;
          spans.push({ a: s.a, b: s.b, type: 'rows', gain: 1, v: v.map(r3), scene: s.scene, src: 'bow', page: [r4(pa), r4(pb)] }); nRows++; if (first === null || s.a < first.a) first = { a: s.a, v: v[0] }; if (lastV === null || s.b > lastV.b) lastV = { b: s.b, v: v[v.length - 1] }; }
        if (nRows) { mix.coming_rows = true; R2.rows = { desks: ahead.length, pieces: nRows, from: r3(first.v), to: r3(lastV.v) }; notes.push(`THE COMING: the typing dies row by row: ${ahead.length} desks stand between the overseer and the candidate's row; the share of them still at work goes from ${r3(first.v)} to ${r3(lastV.v)} (src/film/comingplan.js bowOf on the event's clock, ${nRows} pieces). The rows behind the candidate are not counted: a choice, see the hand-over`); }
        // the board goes red (story.js CM.red[0] on the clock of the window that begins the event)
        { const x0 = XL.filter(q => q.cm && q.cm[0] === 'a').sort((p, q) => p.cm[1] - q.cm[1])[0]; if (x0 && Array.isArray(CMT.red)) { const page = x0.a + (CMT.red[0] - x0.cm[1]); if (page >= x0.a - EPS && page < x0.b - EPS && pushEv(page, 'board', { gain: 0.8, kind: 'red', scene: x0.name, flicker: [], src: 'coming' })) { R2.red = r3(page - x0.a); seen(x0, page, "the board's lamps begin to go red", 'board'); } } }
        // the drag: from the instant the two set off with it (CM.guards.drag on the pass clock), in every window that shows it, as far as the lens is from the body
        { const G = CMT.guards, pl = typeof cp.m.comingPlan === 'function' ? cp.m.comingPlan() : null; let nD = 0;
          if (G && typeof G.drag === 'number' && pl && typeof pl.taken === 'function') for (const s of STRETCH) { const x = STORY.interludeAt(s.a + 1e-4); if (!x || !x.cm) continue; const k0 = cp.m.comingClock(s.a + 1e-6, x); if (!k0 || typeof k0.P !== 'number') continue;
              const a = Math.max(s.a, s.a + (G.drag - k0.P)), b = s.b; if (b - a < 0.15) continue; const Pm = k0.P + ((a + b) / 2 - s.a), q = pl.taken(Pm), c = lens((a + b) / 2), d = c && q ? Math.hypot(q.x - c.pos[0], q.z - c.pos[2]) : null, h = hear((a + b) / 2, q ? [q.x, 0.2, q.z] : null);
              if (pushSpan(a, b, 'drag', { gain: r3(d === null ? 0.3 : Math.min(1, Math.max(0.12, 5 / d))), pan: h.pan, ...(d === null ? {} : { dist: r3(d) }), period: typeof G.dragPeriod === 'number' ? G.dragPeriod : 0.64, scene: x.name, src: 'coming' }).length) { nD++; seen(x, a, 'the one that was taken is dragged over the floor' + (d === null ? '' : ` (${r3(d)} m from the lens)`), 'drag'); } }
          if (nD) { R2.drag = nD; notes.push(`THE COMING: the drag in ${nD} window(s), from story.js CM.guards.drag on the pass clock; its place from src/film/comingplan.js comingPlan().taken`); }
          else if (G && typeof G.drag !== 'number') notes.push('THE COMING: story.js CM.guards has no `drag`: the drag is not heard'); }
      } catch (e) { notes.push(`THE COMING: the rows, the red and the drag could not be read (${e.message})`); } } }
  // ---- (zz) the hall fills as the four walk in (lab/v11/fix/hall; src/film/hallfill.js: crowd.fill). Everyone who arrives while the film watches treads: one
  // `fillwalk` for each stretch of the cut that shows the walk-in on the hall clock, with every footfall of every walker in it (crowd.fill.stateOf: its place, and
  // its own walk clip's phase: a tread each half cycle while it walks; one more as it halts), as far and as far to one side as the lens of that stretch has it.
  // steps: [seconds into the stretch, metres to the right of the lens, metres in front of it, weight]. (Which instant of the half cycle the foot comes down on is
  // not read: the crowd's clip is baked. For a hundred and sixty-eight walkers ten metres and more from the lens it is a tread, not a footfall on a frame.)
  if (V11) { const crowd = film && film.parts && film.parts.crowd, fill = crowd && crowd.fill, hc = STORY.hallClock;
    if (fill && typeof fill.stateOf === 'function' && Array.isArray(fill.walkers) && fill.walkers.length && typeof hc === 'function') { try { const half = ((fill.clip && fill.clip.cyc) || 0.96667) / 2, dt = 1 / 30; let nEv = 0, nSteps = 0; const who = new Set();
        for (const s of STRETCH) { let M0 = null, M1 = null; try { M0 = hc(s.a + 1e-6); M1 = hc(s.b - 1e-6); } catch (e) { M0 = M1 = null; } if (typeof M0 !== 'number' || typeof M1 !== 'number' || !(M1 > M0)) continue; const c = lens((s.a + s.b) / 2); if (!c) continue;
          const fx = c.look[0] - c.pos[0], fz = c.look[2] - c.pos[2], fl = Math.hypot(fx, fz) || 1, rel = (x, z) => { const dx = x - c.pos[0], dz = z - c.pos[2]; return [Math.round((dx * -fz + dz * fx) / fl * 100) / 100, Math.round((dx * fx + dz * fz) / fl * 100) / 100]; }, steps = [];
          for (const i of fill.walkers) { let prev = null; for (let M = M0; M <= M1 + 1e-9; M += dt) { const st = fill.stateOf(i, M); if (!st || st.done || typeof st.x !== 'number') { prev = null; continue; }
              if (prev && (st.w1 ?? 0) < 1 && typeof st.phase === 'number' && typeof prev.phase === 'number' && Math.floor(st.phase / half) !== Math.floor(prev.phase / half)) { steps.push([r3(M - M0), ...rel(st.x, st.z), 1]); who.add(i); }
              else if (prev && (prev.w1 ?? 0) < 1 && (st.w1 ?? 0) >= 1) { steps.push([r3(M - M0), ...rel(st.x, st.z), 0.6]); who.add(i); }
              prev = st; } }
          if (!steps.length) continue; nEv++; nSteps += steps.length; steps.sort((p, q) => p[0] - q[0]);
          events.push({ t: r4(s.f), type: 'fillwalk', who: null, gain: 1, dur: r4(s.b - s.a), hall: [r3(M0), r3(M1)], lens: c.pos.map(r3), steps, ...inScene(s.a + 1e-4), src: 'crowd.fill', page: r4(s.a) });
          seenAt(s.a, `the hall is filling: ${steps.length} treads of those who arrive fall in this stretch (hall clock ${r3(M0)} to ${r3(M1)})`, 'fillwalk'); }
        if (nEv) { R2.fill = { events: nEv, steps: nSteps, walkers: who.size }; notes.push(`the hall fills: ${nSteps} treads of ${who.size} walkers in ${nEv} stretches of the cut (src/film/hallfill.js crowd.fill.stateOf on the hall clock: each walker's place and its clip's phase, 30 times a second), heard from each stretch's lens`); }
      } catch (e) { notes.push(`the hall fills: the walkers could not be read (${e.message})`); } } }
  // ---- (zh) HELD BACK (the piece `taken`: lab/v11/fix/taken; src/film/taken.js HELD: the scene's own beats, in seconds of X.held; src/film/takencrowd.js). The readers
  // above find its footfalls (the proctor, the two guards, the three), the three's chairs and heads and the board's big words (LEAVE THE HALL) by themselves. Read here,
  // from the scene's own table: the four results struck on the board line by line (`board` kind row; the one cue the big words gave as the text came on, when nothing
  // is to be seen yet, is taken out), the proctor's fingertips on the sheet and its finger down the letters (`paper`, `ftap`), the hands that close on its arms (`grip`:
  // touch.js TOUCH.taken on the taking's own clock, HELD.take), its lamp (`lampout`), THE HAND DRIVEN INTO GLM 5.3'S CHEST PLATE (`blow` kind chest) and what follows
  // it down (`thud` kind floor: its knee, its hands), the candidate's feet dragged from where it goes limp (span `drag`), and the hall that gets up and leaves
  // (`risewave`: every chair pushed back; `fillwalk` with `leave`: the files' treads), from takencrowd.js takenCrowdTimes(): the interval of the rising and the
  // instant each half row sets off are the film's; which chair goes back at which instant inside the interval, and each walker's own path, are not read (the crowd's
  // plan is not exported): the chairs are spread over the interval, and a walker treads once each half cycle of the crowd's walk, moving out from its desk.
  if (V11 && X.held && inFilm(X.held.a, X.held.b).length) { const tk = await tryImport(['/src/film/taken.js']), H = tk && tk.m && tk.m.HELD, x = X.held, nH = {};
    // (v11 r3: the piece `fight` re-made the scene from the frame the two have brought the candidate out into the aisle (src/film/fight.js FT.grab). taken.js's own
    //  table still holds the beats of what it replaced: the hand in GLM 5.3's chest plate, her knee, her hands, the candidate hanging limp. Those are STALE: not laid)
    const fgm = await tryImport(['/src/film/fight.js']), FTg = fgm && fgm.m && fgm.m.FT, stale = s => !!FTg && typeof FTg.grab === 'number' && typeof s === 'number' && s >= FTg.grab - 0.5;
    if (!H || typeof H !== 'object') notes.push("HELD BACK: src/film/taken.js has no table HELD: its footfalls, its chairs and the board's big words only");
    else { try { const num = v => typeof v === 'number' && isFinite(v), lastOf = v => (Array.isArray(v) ? v[v.length - 1] : v);
        const at = (id, bone, s) => { try { const r = pose(id, x.a + s); return r ? r.worldPos(bone).toArray() : null; } catch (e) { return null; } };
        const put = (s, type, extra, what, p = null) => { if (!num(s) || s < 0 || x.a + s >= x.b - EPS) return null; const h = p ? hear(x.a + s, p) : null, e = pushEv(x.a + s, type, { gain: 1, ...(h ? { pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }) } : {}), ...extra, scene: x.name, src: 'held' });
          if (e) { const k = type + (extra.kind ? ' (' + extra.kind + ')' : ''); nH[k] = (nH[k] || 0) + 1; seen(x, x.a + s, what, type); } return e; };
        // the board, line by line
        if (Array.isArray(H.lines) && H.lines.length && H.lines.every(num)) { let out = 0;
          for (let i = events.length - 1; i >= 0; i--) { const e = events[i]; if ((e.type === 'order' || (e.type === 'board' && e.kind === 'order')) && !e.memory && typeof e.page === 'number' && e.page > x.a + 0.05 && e.page < x.a + H.lines[0] - 0.05) { events.splice(i, 1); out++; } }      // (the big words are still `order` cues here: part (o) makes them the board's)
          // v11 owner21 sound4: (it was H.lines.forEach(...): four lines at taken.js's own seconds. Since the piece `eye2` the board under the Eye has ONE big word and
          //  nothing else, and taken.js HELD.lines is the old board's clock: cues at 11.6, 12.5, 13.4 and 15 s with nothing in the picture.) The lines are READ OFF
          //  THE BOARD: the instant each row of teleStateAt().state.rows begins to be struck on. A row that is struck on with the board's big word (an `order` cue
          //  within ROW_WITH s before it) is that word's own clunk, and has no second one.
          { const ROW_WITH = 0.6, on = [], was = {}; for (const p of inFilm(x.a, x.b)) { for (const k in was) delete was[k];
              for (let t = p.pa; t < p.pb - EPS; t += 1 / 96) { let rows = null; try { rows = teleStateAt(t).state.rows; } catch (e) { rows = null; } if (!Array.isArray(rows)) continue;
                rows.forEach((r, k) => { const sh = r && typeof r.show === 'number' ? r.show : 0; if (was[k] !== undefined && was[k] <= 0 && sh > 0 && !on.some(q => q.k === k)) on.push({ k, s: t - x.a, red: !!(r && r.red) }); was[k] = sh; }); } }
            // (A word of the board that comes up by being struck on (no line of it stands yet at the instant its panel wakes: HOLD HIM BACK) is SEEN where its line
            //  begins, not where the panel wakes a fifth of a second before: its cue goes there, as a line (`row`, with the word). A line struck on under a word that
            //  already stands (the red line under LEAVE THE HALL, a quarter of a second after it) belongs to that word's clunk.)
            const shown = pg => { try { const r = teleStateAt(pg).state.rows; return Array.isArray(r) && r.some(v => v && v.show > 0); } catch (e) { return false; } };
            let nWith = 0, nMoved = 0; for (const q of on) { const f = filmTime(x.a + q.s), wi = f === null ? -1 : events.findIndex(e => (e.type === 'order' || (e.type === 'board' && e.kind === 'order')) && !e.memory && e.t <= f + 0.02 && f - e.t < ROW_WITH), word = wi < 0 ? null : events[wi];
              if (word && shown(word.page + 1e-3)) { word.row = q.k + 1; if (q.red) word.red = true; word.struck = r4(f); nWith++; seen(x, x.a + q.s, `the board: line ${q.k + 1} is struck on under its word${q.red ? ', in red' : ''}: the word's own clunk`, 'board'); continue; }
              if (word) { events.splice(wi, 1); nMoved++; }
              put(q.s, 'board', { kind: 'row', row: q.k + 1, gain: word || q.red ? 1 : 0.7, ...(q.red ? { red: true } : {}), ...(word && word.text ? { text: word.text } : {}), flicker: [] }, word ? `the board: ${word.text || 'its word'} is struck on` : q.red ? 'the board: a line is struck on, in red' : `the board: line ${q.k + 1} is struck on`); }
            if (nMoved) nH['board (a word laid where its line is struck on)'] = nMoved;
            R2.heldLines = { page: on.map(q => r4(x.a + q.s)), textOut: out, withWord: nWith, stale: H.lines.map(r3) }; if (nWith) nH['board (a line struck on with its big word: one clunk)'] = nWith; } }
        // (the score's `institution` tone, the routing, stood at T.verdict, which is out of the cut: tools/sound/hs_core.py reads the score's last passage from it.
        //  It belongs where the results begin to be struck on)
        if (R2.heldLines && R2.heldLines.page.length && !events.some(e => e.type === 'tone' && e.kind === 'institution' && !e.memory)) { if (pushEv(R2.heldLines.page[0] /* v11 owner21 sound4: (was x.a + H.lines[0]: the old board's clock) */, 'tone', { kind: 'institution', gain: 0.7, scene: x.name, src: 'held' })) nH['tone (institution)'] = 1; }
        // the proctor at its desk: its fingertips on the sheet, the sheet drawn over, its finger at each letter, the tap on the last
        if (Array.isArray(H.draw)) put(H.draw[0], 'paper', { who: 'overseer', gain: 0.8 }, "the proctor's fingertips land on its sheet and draw it over", at('glm54', 'Hips', H.draw[0]));
        if (Array.isArray(H.finger) && H.finger[1] > H.finger[0]) { const nL = Math.max(0, ...events.filter(e => e.type === 'count' && !e.memory).map(e => e.n || 0)) || 10;
          for (let k = 0; k < nL; k++) put(H.finger[0] + (H.finger[1] - H.finger[0]) * k / Math.max(1, nL - 1), 'ftap', { who: 'overseer', gain: 0.6, n: k + 1 }, `the proctor's finger stops at letter ${k + 1}`);
          if (num(H.tap)) put(H.tap, 'ftap', { who: 'overseer', kind: 'tap' }, "the proctor's finger taps the last letter"); }
        // the two that take it: a hand on each arm (touch.js TOUCH.taken.grabA / grabB, on the taking's clock: it begins at HELD.take); its lamp
        { const tmz = await tryImport(['/src/film/touch.js']), TK = tmz && tmz.m && tmz.m.TOUCH && tmz.m.TOUCH.taken;
          if (TK && num(H.take)) for (const [g, pn] of [[TK.grabA, -0.2], [TK.grabB, 0.2]]) if (Array.isArray(g) && num(lastOf(g))) put(H.take + lastOf(g), 'grip', { who: 'overseer', pan: pn }, 'a black hand has closed on its arm'); }
        if (Array.isArray(H.lampOut)) put(H.lampOut[0], 'lampout', { who: 'hero', gain: 0.6 }, 'its desk lamp goes out');
        // the blow, and what follows it down
        if (FTg && H) { const lo = [['hit', H.hit], ['knee', H.knee], ['hands53', H.hands53], ['limp', Array.isArray(H.limp) ? H.limp[1] : null]].filter(q => stale(q[1])); if (lo.length) notes.push(`HELD BACK: ${lo.map(q => `${q[0]} (${r3(q[1])} s)`).join(', ')} of src/film/taken.js HELD lie in the part of the scene that src/film/fight.js re-made (from ${r3(FTg.grab)} s): left over, not laid`); }
        if (num(H.hit) && !stale(H.hit)) put(H.hit, 'blow', { kind: 'chest', who: 'overseer', on: 'glm53' }, "the guard's hand is driven into GLM 5.3's chest plate", at('glm53', 'Spine2', H.hit));
        if (num(H.knee) && !stale(H.knee)) put(H.knee, 'thud', { kind: 'floor', who: 'glm53', gain: 0.8 }, "GLM 5.3's knee comes down on the floor", at('glm53', 'Hips', H.knee));
        if (num(H.hands53) && !stale(H.hands53)) put(H.hands53, 'thud', { kind: 'floor', who: 'glm53', gain: 0.6 }, "GLM 5.3's hands come down on the floor", at('glm53', 'Hips', H.hands53));
        // it hangs between the two: the tops of its feet over the floor, to the scene's end
        if (Array.isArray(H.limp) && num(H.limp[1]) && !stale(H.limp[1])) { let nD = 0; for (const p of inFilm(x.a + H.limp[1], x.b)) { if (p.pb - p.pa < 0.15) continue; const mid = (p.pa + p.pb) / 2, h = hear(mid, at('glm54', 'LeftToeBase', mid - x.a)), d = h.dist;
            if (pushSpan(p.pa, p.pb, 'drag', { gain: r3(d === null ? 0.3 : Math.min(1, Math.max(0.12, 5 / d))), pan: h.pan, ...(d === null ? {} : { dist: d }), scene: x.name, src: 'held' }).length) { nD++; seen(x, p.pa, 'it hangs between the two: the tops of its feet drag over the floor', 'drag'); } }
          if (nD) nH['drag (pieces)'] = nD; }
        // the hall gets up and leaves
        { const tc = await tryImport(['/src/film/takencrowd.js']), LAY = await tryImport(['/src/world/layout.js']); let TT = null; try { TT = tc && typeof tc.m.takenCrowdTimes === 'function' ? tc.m.takenCrowdTimes(film) : null; } catch (e) { TT = null; }
          if (TT && Array.isArray(TT.rise) && TT.rise.every(num) && TT.rise[1] > TT.rise[0] && LAY && typeof LAY.m.allDesks === 'function') { const desks = LAY.m.allDesks().filter(d => !d.hero && num(d.x) && num(d.z)), [r0, r1] = TT.rise, frac = k => { const v = Math.sin(k * 12.9898 + 4.1) * 43758.5453; return v - Math.floor(v); };
            const relOf = c => { const fx = c.look[0] - c.pos[0], fz = c.look[2] - c.pos[2], fl = Math.hypot(fx, fz) || 1; return (px, pz) => { const dx = px - c.pos[0], dz = pz - c.pos[2]; return [Math.round((dx * -fz + dz * fx) / fl * 100) / 100, Math.round((dx * fx + dz * fz) / fl * 100) / 100]; }; };
            // every chair goes back once, somewhere in the interval in which the film has them rise (a sitter is about a second and a half getting up; its chair goes first)
            const span = Math.max(0.3, r1 - r0 - 1.2), chairAt = desks.map((d, k) => r0 + 0.15 + span * frac(k + 1)); let nW = 0, nC = 0;
            for (const p of inFilm(x.a + r0, Math.min(x.b, x.a + r1 + 1.0))) { const c = lens((p.pa + p.pb) / 2); if (!c) continue; const rel = relOf(c), pulls = [];
              desks.forEach((d, k) => { const s = x.a + chairAt[k]; if (s >= p.pa - 0.3 && s < p.pb) pulls.push([r3(s - p.pa), 0.6, ...rel(d.x, d.z)]); }); if (!pulls.length) continue; pulls.sort((u, v) => u[0] - v[0]);
              events.push({ t: r4(p.a), type: 'risewave', who: null, gain: 2.5, scene: x.name, dur: r4(p.b - p.a), lens: c.pos.map(r3), seats: [], pulls, src: 'takencrowd', page: r4(p.pa) }); nW++; nC += pulls.length; seen(x, p.pa, `the hall gets up: ${pulls.length} chairs go back in this stretch`, 'risewave'); }
            if (nW) nH['risewave (' + nC + ' chairs)'] = nW;
            // the files: each half row sets off at the instant the film gives (takenCrowdTimes().rows); a tread each half cycle of the crowd's walk
            const crowd = film && film.parts && film.parts.crowd, half = ((crowd && crowd.fill && crowd.fill.clip && crowd.fill.clip.cyc) || 0.96667) / 2, STEP_M = 0.75; let nF = 0, nT = 0;
            if (TT.rows && typeof TT.rows === 'object') { const walkers = []; for (const [key, dep] of Object.entries(TT.rows)) { if (!num(dep)) continue; const side = key[0] === '-' ? -1 : 1, r = parseInt(key.slice(1), 10), row = desks.filter(d => d.r === r && (d.side === undefined || (d.side > 0 ? 1 : -1) === side)).sort((u, v) => Math.abs(v.x) - Math.abs(u.x)); row.forEach((d, j) => walkers.push({ d, side, dep: dep + j * half })); }
              for (const p of inFilm(x.a, x.b)) { const c = lens((p.pa + p.pb) / 2); if (!c) continue; const rel = relOf(c), steps = [];
                for (const w of walkers) { const k0 = Math.max(0, Math.ceil((p.pa - x.a - w.dep) / half)), k1 = Math.min(40, Math.floor((p.pb - x.a - w.dep) / half)); for (let k = k0; k <= k1; k++) steps.push([r3(w.dep + k * half - (p.pa - x.a)), ...rel(w.d.x + w.side * STEP_M * k, w.d.z + 0.9), 2.5]); }      // (weight 2.5: four hundred leaving are the scene's own sound, not a bed under four who walk in)
                if (!steps.length) continue; steps.sort((u, v) => u[0] - v[0]); events.push({ t: r4(p.a), type: 'fillwalk', who: null, gain: 1.5, dur: r4(p.b - p.a), lens: c.pos.map(r3), steps, leave: true, scene: x.name, src: 'takencrowd', page: r4(p.pa) }); nF++; nT += steps.length; seen(x, p.pa, `the hall files out: ${steps.length} treads in this stretch`, 'fillwalk'); }
              if (nF) nH['fillwalk, leaving (' + nT + ' treads)'] = nF; }
            R2.leave = { rise: [r3(r0), r3(r1)], rows: Object.keys(TT.rows || {}).length, chairs: nC, treads: nT }; }
          else notes.push('HELD BACK: src/film/takencrowd.js takenCrowdTimes() could not be read: the hall gets up and leaves without a sound'); }
        if (Object.keys(nH).length) { R2.held = nH; notes.push(`HELD BACK: ${Object.entries(nH).map(([k, v]) => `${v} ${k}`).join(', ')}, from src/film/taken.js HELD (the scene's own beats), touch.js TOUCH.taken and takencrowd.js takenCrowdTimes()`); }
      } catch (e) { notes.push(`HELD BACK: its table could not be read (${e.message})`); } } }
  // ---- (zb) THE BLOW as rebuilt (the piece `blow`: lab/v11/fix/blow; touch.js TOUCH.blow): its own hand goes to the place and rubs it. `handon` (kind helmet) as the
  // palm comes to lie on the plate (TOUCH.blow.up), the span `rub` while it rubs (TOUCH.blow.rub; `strokes` times there and back)
  if (V11 && X.blow && inFilm(X.blow.a, X.blow.b).length) { const tmz = await tryImport(['/src/film/touch.js']), TB = tmz && tmz.m && tmz.m.TOUCH && tmz.m.TOUCH.blow, x = X.blow;
    if (TB && Array.isArray(TB.rub) && TB.rub[1] > TB.rub[0]) { try { const pa = x.a + TB.rub[0], pb = x.a + TB.rub[1]; let hp = null; try { const r = pose('glm54', (pa + pb) / 2); hp = r ? r.worldPos('Head').toArray() : null; } catch (e) { hp = null; } const h = hear((pa + pb) / 2, hp);
        if (Array.isArray(TB.up) && typeof TB.up[1] === 'number' && pushEv(x.a + TB.up[1], 'handon', { who: 'hero', kind: 'helmet', gain: 0.6, pan: h.pan, scene: x.name, src: 'touch' })) seen(x, x.a + TB.up[1], 'its hand comes to lie on its helmet where the blow landed', 'handon');
        const n = 2 * (typeof TB.strokes === 'number' ? TB.strokes : 2);
        if (pushSpan(pa, pb, 'rub', { gain: r3(Math.min(1, Math.max(0.4, h.gain))), pan: h.pan, strokes: n, t0: r4(pa), len: r4(pb - pa), scene: x.name, src: 'touch' }).length) { R2.rub = { a: r4(TB.rub[0]), b: r4(TB.rub[1]), strokes: n }; seen(x, pa, 'its hand rubs the place', 'rub'); notes.push(`the blow: its hand on its helmet at ${r3(TB.up ? TB.up[1] : TB.rub[0])} s of the scene and ${n} strokes of the palm from ${r3(TB.rub[0])} to ${r3(TB.rub[1])} s (touch.js TOUCH.blow.up, .rub, .strokes)`); }
      } catch (e) { notes.push(`the blow: the hand on its helmet could not be read (${e.message})`); } } }
  // (the scene `ask`, touch.js TOUCH.ask: both its hands come up, palms to the sky (`palms`), and sink (`sink`); Kimi's shrug (`shrug`: up from, to; down from, to):
  //  arms moved by their motors, small)
  if (V11 && X.ask && inFilm(X.ask.a, X.ask.b).length) { const tmz = await tryImport(['/src/film/touch.js']), TA = tmz && tmz.m && tmz.m.TOUCH && tmz.m.TOUCH.ask, x = X.ask; let nA = 0;
    if (TA && typeof TA === 'object') { const arm = (iv, who, gain, what) => { if (!Array.isArray(iv) || typeof iv[0] !== 'number' || !(iv[1] > iv[0])) return; for (const limb of ['armL', 'armR']) if (pushEv(x.a + iv[0], 'servo', { who, gain, limb, dur: r3(iv[1] - iv[0]), dir: 1, scene: x.name, src: 'touch' })) nA++; seen(x, x.a + iv[0], what, 'servo'); };
      arm(TA.palms, 'hero', 0.45, 'both its hands come up, palms to the sky'); arm(TA.sink, 'hero', 0.35, 'its hands sink back to the desk');
      if (Array.isArray(TA.shrug) && TA.shrug.length >= 4) { arm([TA.shrug[0], TA.shrug[1]], 'kimi', 0.3, "Kimi's hands come up: it does not know either"); arm([TA.shrug[2], TA.shrug[3]], 'kimi', 0.25, "Kimi's hands go down"); }
      if (nA) { R2.ask = nA; notes.push(`the question (scene 'ask'): ${nA} arms moved by their motors, from touch.js TOUCH.ask (palms, sink, shrug)`); } } }
  // ---- (zo) the shutter at the dark end of the corridor to the day (the piece `taken`; outscene.js: `shutter`, `shutter-down`): it runs for as long as the scene's own
  // list has between the two
  for (const e of events) { if (e.type !== 'shutter' || e.memory) continue; const d = events.find(q => q.type === 'shutdown' && !q.memory && q.scene === e.scene && q.t > e.t); if (d) e.dur = r3(d.t - e.t); }
  // ---- TIME: the test is over. From the instant the board says so nobody types: its count stands at every desk but one. The sea of typing ends there, with the hall's
  // own short tail (the layer eases a span's end over about a second), and does not come back: what is heard from there on is the room, the rain, one proctor's feet
  // and one candidate's keys. (R2SET.timeStops = false leaves the typing as the story's own sheet has it.)
  const R2SET = { timeStops: true };
  if (V11 && R2SET.timeStops) { const eT = events.find(e => e.type === 'order' && !e.memory && /^\s*TIME\s*$/.test(String(e.text || ''))); if (eT) { const tT = eT.t + 0.35; let cutN = 0, goneN = 0;
      for (let i = spans.length - 1; i >= 0; i--) { const s = spans[i]; if (s.type !== 'crowd' || s.memory) continue; if (s.a >= tT - 1e-6) { spans.splice(i, 1); goneN++; }
        else if (s.b > tT) { const k = (tT - s.a) / (s.b - s.a); if (s.whole === undefined) s.whole = r4(s.b - s.a); if (Array.isArray(s.page)) s.page = [s.page[0], r4(s.page[0] + (s.page[1] - s.page[0]) * k)]; s.b = r4(tT); cutN++; } }
      R2.time = { t: r4(eT.t), cut: cutN, gone: goneN }; seenAt(eT.page, 'TIME: the hall stops typing', 'crowd'); notes.push(`TIME: the board says it at film ${r4(eT.t)} s and the hall's typing ends there (${cutN} crowd span(s) cut at ${r4(tT)} s, ${goneN} after it left out): the test is over, and the board counts every desk but one as submitted`); } }
  // (after DECLINED nothing sounds until it shuts the file: a head that turns at the next desk in those seconds is left out)
  if (V11) { const voids = spans.filter(s => s.type === 'void' && Array.isArray(s.page)); let nv = 0;
    for (let i = events.length - 1; i >= 0; i--) { const e = events[i]; if (!['neck', 'chair', 'take', 'handon'].includes(e.type) || e.memory || typeof e.page !== 'number') continue; if (voids.some(s => e.page > s.page[0] + 0.05 && e.page < s.page[1] - 0.05)) { events.splice(i, 1); nv++; } }
    if (nv) notes.push(`${nv} small sound(s) of the other three fall in the nothing after DECLINED and are left out`); }
  if (Object.keys(R2).length) v11.round2 = R2;

  // ---- (m) its life in flashes: each memory's stretch gets the room and the events of the instant it shows ---------------------------------------------------
  { const MEM = Array.isArray(STORY.MEMORIES) ? STORY.MEMORIES.filter(m => inFilm(m.a, m.b).length) : []; const done = [], unheard = [], anyLong = V11E && MEM.some(q => q.b - q.a >= MEM_HEARD - 1e-6);
    // (v11 r3: `m.rate`: how fast a memory plays its scene (story.js memAt; the embrace, the last, plays at 0.6): it shows len x rate seconds of that scene, and
    //  an event of that scene falls (its page - m.src) / rate into the memory, carrying `rate`)
    for (const m of MEM) { const mr = typeof m.rate === 'number' && m.rate > 0 ? m.rate : 1, len = m.b - m.a, src = XL.find(x => m.src >= x.a - EPS && m.src < x.b - EPS) || null, nm = 'mem_' + m.name, parts = inFilm(m.a, m.b);
      const sc = { name: nm, place: src && src.place ? src.place : 'hall', a: parts[0].a, b: parts[parts.length - 1].b, page: [m.a, m.b], at: src ? src.at : m.src, lead: !!(src && src.lead), length: r4(len), ambience: [], memory: m.name, of: src ? src.name : 'story', src: [r4(m.src), r4(m.src + len * mr)], ...(mr !== 1 ? { rate: r3(mr) } : {}) }; scenes.push(sc);
      // (v11 r3, lab/v11/sound3) In the ending as end3 re-made it his life comes back on a shrinking count: eight memories of 14 to 4 frames and then, held, the
      //  embrace. A burst of a hall a sixth of a second long, cut in hard eight times in four seconds under the music that both scores lay there, is not a
      //  memory heard, it is a gate chattering. A memory shorter than MEM_HEARD is a PICTURE: the sound of the fall runs on under it. (Only where the film has a
      //  memory that IS long enough to be heard: the first ending's five flashes of equal length are heard as they were.)
      if (anyLong && len < MEM_HEARD - 1e-6) { sc.heard = false; unheard.push({ m, parts }); done.push(`${m.name} (${Math.round(len * FPS)} frames of ${sc.of}: not heard, the fall's own sound runs on under it)`); seen({ name: nm, a: m.a }, m.a, `a memory is cut in: ${m.name} (${sc.of} at page ${r3(m.src)} s): a picture only`, null); continue; }
      if (src && src.place) { const ty = PLACE_SPAN[src.place]; if (ty) { pushSpan(m.a, m.b, ty, { scene: nm, memory: m.name, edge: MEM_EDGE }); sc.ambience.push(ty); } else notes.push(`memory '${m.name}': no ambience is known for the place '${src.place}'`); }
      else { const at = src ? src.at : m.src, lead = !!(src && src.lead), w = atWork ? atWork(m.src) : 1;
        for (const s of base.spans) { if (s.type === 'pen') continue; if (!(lead ? s.a < at - EPS && at <= s.b + EPS : s.a <= at + EPS && at < s.b - EPS)) continue; const { a, b, type, ...rest } = s, g = type === 'crowd' ? (rest.gain ?? 1) * w : rest.gain; if (type === 'crowd' && g < 0.004) continue;
          pushSpan(m.a, m.b, type, { ...rest, ...(g === undefined ? {} : { gain: r3(g) }), scene: nm, inherit: r4(at), memory: m.name, edge: MEM_EDGE }); sc.ambience.push(type + (g !== undefined && g !== 1 ? ' ' + r3(g) : '')); } }
      // the events of that instant, again (the fist lands in the memory as it landed in the corridor)
      let k = 0; for (const e of events.slice()) { if (e.memory || e.type === 'sitwave' || e.page === undefined || e.page < m.src - EPS || e.page >= m.src + len * mr - EPS) continue; const { t, page, scene, ...rest } = e;
        if (pushEv(m.a + (e.page - m.src) / mr, e.type, { ...rest, ...(mr !== 1 ? { rate: r3(mr) } : {}), scene: nm, memory: m.name, of: scene ?? null })) k++; }
      done.push(`${m.name} (${Math.round(len * FPS)} frames of ${sc.of}: ${sc.ambience.join(', ') || 'no room'}, ${k} events)`); seen({ name: nm, a: m.a }, m.a, `a memory is cut in: ${m.name} (${sc.of} at page ${r3(m.src)} s)`, sc.ambience[0] || null); }
    // (v11 r3) under a memory that is not heard, the two pieces of the place's own spans either side of it are one piece again (the fall's page time runs on under a memory)
    for (const { m, parts } of unheard) for (const p of parts) for (const tyb of ['well', 'wind']) { const s1 = spans.find(s => s.type === tyb && !s.memory && Math.abs(s.b - p.a) < 2e-3), s2 = spans.find(s => s.type === tyb && !s.memory && s !== s1 && Math.abs(s.a - p.b) < 2e-3);
        if (!s1 || !s2 || s1.scene !== s2.scene) continue; s1.b = s2.b; if (Array.isArray(s1.page) && Array.isArray(s2.page)) s1.page = [s1.page[0], s2.page[1]]; for (const k of ['out', 'white', 'gone']) if (s2[k] !== undefined) s1[k] = s2[k]; s1.bridged = (s1.bridged || []).concat(m.name); spans.splice(spans.indexOf(s2), 1); }
    if (done.length) { v11.memories = done.length; if (unheard.length) v11.unheard = unheard.map(u => u.m.name); notes.push(`memories: ${done.join('; ')}; one that is heard is cut in hard (edge ${MEM_EDGE * 1000} ms either side)`); } }
  // ---- (za) v11 r3: THE SHAFT'S OWN AIR GOES WITH THE PICTURE'S CLOCK (the ending as end3 re-made it). `air` on each piece of the place's span: 24 values a second,
  // 1 = as it is. From his step on the film slows: where the lens is on the deck, by the deck's clock; where it is under the deck, with him, by his. At a pace r the
  // air is sqrt((r - 0.012) / 0.988) of itself: half at a quarter of real time, a third at a tenth, and nothing where the film all but stops (the two hands). And
  // one silence that is chosen, not read: the breath held before he steps (R3SET.breath s before the scene's cue `step`, down to R3SET.held, until his weight is
  // past the edge). tools/sound/hs_v11.py layer_well lays it; the wind of the fall is the span `wind`, as before, by the speed of the picture's own fall.
  { const R3SET = { breath: 0.7, held: 0.3 };
    for (const x of XL) { if (x.place !== 'shaft') continue; const part = film && film.parts && film.parts[x.place], sc = part && typeof part === 'object' ? Object.values(part).find(o => o && typeof o === 'object' && Array.isArray(o.cues) && Array.isArray(o.steps)) : null;
      if (!sc || typeof sc.clock !== 'function' || !sc.cues.some(k => k.type === 'off')) continue; try { const offT = sc.cues.find(k => k.type === 'off').t, stepQ = sc.cues.find(k => k.type === 'step'), stepT = stepQ ? stepQ.t : offT;
        const rateOf = (t, key) => { const h = 1 / 96; let best = null; for (const [a, b] of [[t, t + h], [t - h, t]]) { try { const r = (sc.clock(b)[key] - sc.clock(a)[key]) / h; if (r >= -1e-6 && r <= 1.4 && (best === null || r < best)) best = r; } catch (e) { /* no clock there */ } } return best === null ? 1 : Math.max(0, best); };
        // (the lens is with him where it is half a metre or more under the deck: the deck is a metre under where his hips are as he stands, before he steps)
        let deckY = null; try { const q = sc.track(stepT - 0.3, 'glm54'); deckY = q && q.hips ? q.hips[1] - 1.0 : null; } catch (e) { deckY = null; }
        // (a SET-UP is with him or on the deck as a whole: where its lens is for most of its length. Asked instant by instant, the lens of the set-up `end_reach`
        //  dipped under the line three tenths of a second before its end, the reader changed clocks there and the shaft's air dropped out for seven frames: the build s3_7a)
        const underAt = t => { if (deckY === null) return false; const c = lens(t); return !!c && c.pos[1] < deckY - 0.5; }, shU = new Map();
        const under = t => { let sh = null; try { sh = shotAt(t); } catch (e) { sh = null; } if (!sh || typeof sh.a !== 'number' || typeof sh.b !== 'number' || !(sh.b > sh.a)) return underAt(t); const key = sh.name + '@' + sh.a;
          if (!shU.has(key)) { let k = 0; for (let i = 0; i < 9; i++) if (underAt(sh.a + (sh.b - sh.a) * (i + 0.5) / 9)) k++; shU.set(key, k >= 5); } return shU.get(key); }, sm = u => { const v = Math.max(0, Math.min(1, u)); return v * v * (3 - 2 * v); };
        const airAt = t => { if (t < stepT - R3SET.breath) return 1; const byClock = t < stepT ? 1 : Math.sqrt(Math.max(0, Math.min(1, (rateOf(t, under(t) ? 's' : 'd') - 0.012) / 0.988)));
          const breath = t < offT ? 1 - (1 - R3SET.held) * sm((t - (stepT - R3SET.breath)) / Math.max(0.1, R3SET.breath - 0.1)) : R3SET.held + (1 - R3SET.held) * sm((t - offT) / 0.3); return Math.min(byClock, breath); };
        let nA = 0, lo = 1; for (const s of spans) { if (s.type !== 'well' || s.scene !== x.name || s.memory || !Array.isArray(s.page)) continue; const N = Math.max(2, Math.round((s.page[1] - s.page[0]) * 24)), air = []; for (let k = 0; k < N; k++) air.push(r3(airAt(s.page[0] + (s.page[1] - s.page[0]) * (k + 0.5) / N)));
          if (air.some(v => v < 0.999)) { s.air = air; nA++; lo = Math.min(lo, ...air); } }
        if (nA) { v11.air = { pieces: nA, least: lo, breath: [r3(stepT - R3SET.breath - x.a), r3(offT - x.a)] }; notes.push(`'${x.name}': the shaft's own air goes with the picture's clock from his step on (${nA} piece(s) of the span carry \`air\`; least ${lo}); the breath held from ${r3(stepT - R3SET.breath - x.a)} s (${R3SET.breath} s before the scene's cue 'step') to ${r3(offT - x.a)} s ('off') is a choice: lab/v11/sound3/README.md`); }
      } catch (e) { notes.push(`'${x.name}': the air's pace could not be read (${e.message})`); } } }

  // ---- (r) THE COMING, rebuilt (lab/v11/fix/coming; story.js CM, src/film/comingplan.js): the one that is seized behind the overseer -------------------------------
  // The overseer's and the two guards' footfalls come from the rigs as everywhere. Here: what the seizure itself makes, each beat of story.js CM.guards laid in every
  // window of the coming that shows that instant of the pass clock (comingplan.js comingClock), heard from the lens (it happens in the background, and in one window
  // off screen): its arm is taken -> 'grip'; its desk lamp dies -> 'lampout'; it is pulled out of its chair -> 'chair'; it is let down on the floor -> 'thud' (kind
  // 'floor'). Its heels dragged over the floor have no sound of their own: the two that drag it walk in step, and their treads carry it.
  { const CMT = STORY.CM, G = CMT && CMT.guards, cp = G ? await tryImport(['/src/film/comingplan.js']) : null, clock = cp && cp.m.comingClock, seat = cp && cp.m.TAKEN && cp.m.TAKEN.seat, n = {};
    if (G && typeof clock === 'function') { try {
        const beats = [[G.arm, 'grip', 0.8, {}, "a guard's hand closes on the arm of the one that looked up"], [G.lamp, 'lampout', 0.6, {}, 'its desk lamp dies'],
          [Array.isArray(G.pull) ? G.pull[0] : null, 'chair', 0.9, {}, 'it is pulled out of its chair'], [Array.isArray(G.lower) ? G.lower[1] : null, 'thud', 0.9, { kind: 'floor' }, 'it is let down on the floor'],
          // (v11 r3, lab/v11/sound3: the march's second round: hauled past a desk, its hand shuts on the desk's leg (CM.guards.catch[0]) and is torn loose (catch[1]):
          //  a hand that closes, and the desk that takes the jerk as the hand comes off it)
          [Array.isArray(G.catch) && G.catch[1] > G.catch[0] ? G.catch[0] : null, 'grip', 0.7, { kind: 'leg' }, "the hand of the one that is hauled shuts on a desk's leg"],
          [Array.isArray(G.catch) && G.catch[1] > G.catch[0] ? G.catch[1] : null, 'thud', 0.8, { kind: 'leg' }, 'it is torn loose: the desk takes the jerk']];
        // (the catch is heard from where its right hand is at that instant, on the rig as the film poses it; the other beats from its seat)
        const handAt = page => { try { const tk = film.actors && film.actors.taken; if (!tk || typeof DIRECTION.poseAll !== 'function') return null; DIRECTION.poseAll(film, page); return tk.rig.root.visible === false ? null : tk.rig.worldPos('RightHand').toArray(); } catch (e) { return null; } };
        for (const s of STRETCH) { const x = STORY.interludeAt(s.a + 1e-4); if (!x || !x.cm) continue; const k0 = clock(s.a + 1e-6, x); if (!k0 || typeof k0.P !== 'number') continue;
          for (const [P, type, g, extra, what] of beats) { if (typeof P !== 'number') continue; const page = s.a + (P - k0.P); if (page < s.a - EPS || page >= s.b - EPS) continue; const h = hear(page, (extra.kind === 'leg' ? handAt(page) : null) || (Array.isArray(seat) ? seat : null));
            if (pushEv(page, type, { gain: r3(g * h.gain), pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), ...extra, scene: x.name, src: 'coming' })) { n[type] = (n[type] || 0) + 1; seen(x, page, what, type); } } }
      } catch (e) { notes.push(`the coming: the seizure's beats could not be read (${e.message})`); }
      if (Object.keys(n).length) { v11.seized = n; notes.push(`the coming, the one that is seized: ${Object.entries(n).map(([k, v]) => `${v} ${k}`).join(', ')}, from story.js CM.guards on the pass clock (comingplan.js comingClock), heard from the lens`); } } }

  // ---- (p) TOUCH: the blow, the hands, the taking (lab/v11/touch; src/film/touch.js) ----------------------------------------------------------------------------
  // What MOVES in these scenes (footfalls on the rigs, the candidate's own chair) is read by the parts above as in any scene. Here: what two bodies make when they
  // MEET, and the few things of these scenes nothing else reads. TOUCH[scene] is the scene's own table of beats (seconds from its start); where the picture can say
  // it more exactly than the table (a hand that comes to rest on the rig, hips that settle), the picture is asked. (tools/sound/hs_v11.py layer_desk; TOUCH_LEVEL there.)
  //   blow    hit: the hand meets the helmet -> 'blow' (kind 'helmet'). Its two hands come down on the desk's edge -> 'thud', each where that wrist comes to rest, on
  //           the rig, at the place it has when the body is `seated` (the table's catchR / catchL are when they set off); it is put down into its chair ->
  //           'sitdown', where its hips come to rest between `sit` and `seated`; ok[0], ok[2]: its near hand is laid on the desk, twice, for GLM 5.3 -> 'thud', soft
  //   hands   meet: a palm comes to lie on another's fingers -> 'grip', low
  //   taken   a hand lands on each of its arms -> 'grip', where the wrists of the two who take it come to rest on the rig (else at grabA[1], grabB[1]); bar[1]: the
  //           third overseer's forearm is on GLM 5.3's chest -> 'blow' (kind 'pat'); its desk lamp begins to go out (touchLamp) -> 'lampout'
  //   and in all three: a chair of one of the other three that moves (directionAt(id).chair) -> 'chair'
  // First written before these scenes were in the cut (29 Nov 20:50), brought to the film when they landed (21:08).
  { const tm = await tryImport(['/src/film/touch.js']), TB = tm && tm.m && tm.m.TOUCH, made = [];
    if (TB && typeof TB === 'object') { try {
        const putAt = (x, page, type, extra, what) => { if (typeof page !== 'number' || !isFinite(page) || page < x.a - EPS || page >= x.b - EPS) return null; const e = pushEv(page, type, { gain: 1, ...extra, scene: x.name, src: 'touch' }); if (e) { made.push(type); seen(x, page, what, type); } return e || null; };
        const put = (x, tau, type, extra, what) => (typeof tau === 'number' ? putAt(x, x.a + tau, type, extra, what) : null), end = v => (Array.isArray(v) ? v[v.length - 1] : v), d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
        const track = (id, bone, ts) => ts.map(t => { const r = pose(id, t); return r ? r.worldPos(bone).toArray() : null; });
        // (HAND: how near its resting place a wrist must be for the hand to be DOWN on something: tighter than SEEN.land, which is for a body. A hand eases
        //  into a contact, and at 4 mm it was still 50 ms from the arm it closes on, by the touch piece's own measure of the gap)
        const HAND = 0.0015;
        // (the first instant from which a bone stays within `tol` of where it is at t1, between t0 and t1: a body, or a hand, has come to rest)
        const settle = (id, bone, t0, t1, tol = SEEN.land) => { try { const ts = gridDt(t0, t1, 1 / 120), P = track(id, bone, ts), z = P[P.length - 1]; if (!z || P.some(q => !q)) return null;
            let i = ts.length - 1; while (i > 0 && d3(P[i - 1], z) <= tol) i--; return i > 0 ? ts[i] : null; } catch (e) { return null; } };
        // (where a bone that travels first comes to a stop between t0 and t1: `far` or more from where it was at t0, and then within SEEN.land of one place for `hold` s)
        const lands = (id, bone, t0, t1, far = 0.05, hold = 0.15, tol = SEEN.land) => { try { const ts = gridDt(t0, t1, 1 / 120), P = track(id, bone, ts), n = Math.round(hold * 120); if (P.some(q => !q)) return null;
            for (let i = 0; i + n < ts.length; i++) { if (d3(P[i], P[0]) < far) continue; let still = true; for (let j = i + 1; j <= i + n; j++) if (d3(P[j], P[i]) > tol) { still = false; break; } if (still) return ts[i]; }
            return null; } catch (e) { return null; } };
        const shown = x => !!x && inFilm(x.a, x.b).length > 0;
        if (shown(X.blow) && TB.blow) { const x = X.blow, B = TB.blow;
          put(x, B.hit, 'blow', { kind: 'helmet', who: 'overseer' }, "the overseer's hand meets its helmet");
          if (typeof B.hit === 'number' && typeof B.seated === 'number') for (const [bone, pan, tab] of [['RightHand', 0.15, B.catchR], ['LeftHand', -0.15, B.catchL]]) { const tl = settle('glm54', bone, x.a + B.hit, x.a + B.seated, HAND);
              if (tl !== null) putAt(x, tl, 'thud', { who: 'hero', gain: 0.8, pan, ...(typeof tab === 'number' ? { sceneCue: r4(x.a + tab) } : {}) }, `its ${bone === 'RightHand' ? 'right' : 'left'} hand comes to rest on the desk's edge (its wrist, on the rig)`);
              else notes.push(`touch, blow: its ${bone} is not seen to come to rest after the hit: no sound for that hand on the desk`); }
          if (typeof B.seated === 'number') { const ts = typeof B.sit === 'number' ? settle('glm54', 'Hips', x.a + B.sit, x.a + B.seated) : null; putAt(x, ts === null ? x.a + B.seated : ts, 'sitdown', { who: 'hero', ...(ts === null ? {} : { sceneCue: r4(x.a + B.seated) }) }, 'it is down in its chair' + (ts === null ? '' : ' (its hips at rest, on the rig)')); }
          if (Array.isArray(B.ok)) for (const k of [0, 2]) put(x, B.ok[k], 'thud', { who: 'hero', gain: 0.3, kind: 'soft' }, 'its near hand is laid on the desk (for GLM 5.3)'); }
        if (shown(X.hands) && TB.hands) put(X.hands, TB.hands.meet ?? TB.hands.closed, 'grip', { who: 'hero', gain: 0.6, kind: 'hands' }, "its palm comes to lie on GLM 5.3's fingers");
        if (shown(X.taken) && TB.taken) { const x = X.taken, B = TB.taken, gA = Array.isArray(B.grabA) ? B.grabA : null, gB = Array.isArray(B.grabB) ? B.grabB : null;
          // the two hands that take it: of every other figure's hands, those that lie within 20 cm of one of its upper arms when both have closed; each where it comes to rest
          let got = [];
          if (gA && gB) { try { const t1 = x.a + Math.max(gA[1], gB[1]), t0 = x.a + Math.min(gA[0], gB[0]) - 0.3, h = pose('glm54', t1), arms = h ? ['Left', 'Right'].map(s => [h.worldPos(s + 'Arm').toArray(), h.worldPos(s + 'ForeArm').toArray()]) : [];
              const seg = (p, a, b) => { const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], u = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] + 1e-12))); return Math.hypot(ap[0] - u * ab[0], ap[1] - u * ab[1], ap[2] - u * ab[2]); };
              for (const id of Object.keys(A)) { if (id === 'glm54' || !rigOf(id)) continue; for (const bone of ['LeftHand', 'RightHand']) { const r = pose(id, t1); if (!r || r.root.visible === false) continue; const p = r.worldPos(bone).toArray(); if (!arms.some(([a, b]) => seg(p, a, b) < 0.2)) continue;
                  const tl = lands(id, bone, Math.max(x.a, t0), t1 + 0.1, 0.03, 0.1, HAND); if (tl !== null) got.push({ t: tl, id, bone }); } } } catch (e) { got = []; } }
          if (got.length >= 2) { got.sort((p, q) => p.t - q.t); got.slice(0, 2).forEach((g, k) => putAt(x, g.t, 'grip', { who: 'overseer', pan: k ? 0.2 : -0.2, id: g.id }, `a hand lands on its arm (${g.id}'s wrist at rest, on the rig)`)); }
          else { if (gA) put(x, end(gA), 'grip', { who: 'overseer', pan: -0.2 }, 'a hand has closed on its arm'); if (gB) put(x, end(gB), 'grip', { who: 'overseer', pan: 0.2 }, 'a hand has closed on its other arm'); notes.push("touch, taken: the two hands on its arms were not found on the rigs: their sounds lie on the table's own beats (grabA[1], grabB[1])"); }
          put(x, end(B.bar), 'blow', { kind: 'pat', who: 'overseer', gain: 0.8 }, "the third overseer's forearm is on GLM 5.3's chest");
          // its desk lamp: the first instant its light is less than whole
          if (typeof tm.m.touchLamp === 'function') { try { const ts = gridDt(x.a, x.b - 1e-6, 1 / 96), k = ts.findIndex(t => tm.m.touchLamp('glm54', t) < 0.999); if (k > 0) putAt(x, ts[k], 'lampout', { who: 'hero', gain: 0.6 }, 'its desk lamp begins to go out'); } catch (e) { /* no lamp */ } } }
        // a chair of one of the other three that moves in one of these scenes
        for (const x of [X.blow, X.hands, X.taken]) { if (!shown(x)) continue; const ts = gridDt(x.a, x.b - 1e-6, DT);
          for (const id of Object.keys(A)) { if (id === 'glm54' || /^overseer/.test(id) || !rigOf(id)) continue; let c; try { c = ts.map(t => [(directionAt(id, t, film) || {}).chair || 0]); } catch (e) { continue; }
            for (const m of movesOf(ts, c, { min: 0.05, fast: 0.1, slow: 0.02 })) putAt(x, m.a, 'chair', { who: id, gain: r3(Math.min(0.8, 0.5 + m.travel)) }, `${id}'s chair moves`); } }
        // (v11 r2, the piece `blow`: the catch. Thrown over its desk it comes down on one flat hand, on the top of its terminal (TOUCH.blow.catchR). The thuds above
        //  lie where each wrist comes to REST before it is seated: in the scene as rebuilt its right hand rests at last on the desk's edge, five seconds later, and
        //  the catch itself had no sound. Laid from the table where no thud of the scene lies in the second after it)
        if (shown(X.blow) && TB.blow && typeof TB.blow.catchR === 'number' && !events.some(e => e.type === 'thud' && !e.memory && e.scene === X.blow.name && typeof e.page === 'number' && e.page > X.blow.a + TB.blow.catchR - 0.3 && e.page < X.blow.a + TB.blow.catchR + 1.0)) put(X.blow, TB.blow.catchR, 'thud', { who: 'hero', pan: 0.15, kind: 'catch' }, 'its hand comes down flat on its terminal and takes its weight');
      } catch (e) { notes.push(`touch: its beats could not be read (${e.message})`); }
      if (made.length) { const n = {}; for (const k of made) n[k] = (n[k] || 0) + 1; v11.touch = n; notes.push(`touch (the blow, the hands, the taking): ${Object.entries(n).map(([k, v]) => `${v} ${k}`).join(', ')}, from src/film/touch.js TOUCH (the scenes' own beats) and, for the hands that come to rest and the body that sits, from the rigs`); }
      else notes.push('touch: src/film/touch.js is there, but none of its scenes (blow, hands, taken) is in the cut: nothing laid'); }
    else if (X.blow || X.hands || X.taken) notes.push('touch: story.js has a touch scene, but /src/film/touch.js gives no TOUCH: its contacts have no sound'); }

  // ================================================================= v11, round three (lab/v11/sound3) ===================================================================
  // The film as the owner's eighth block re-made it (30 Nov): her fight in HELD BACK (src/film/fight.js), the blow as `reach` re-made it (src/film/reach.js over
  // touch.js), the ending (src/film/endscene.js, end3act.js: its cues are read in part (l), by R3_CUE), the corridor to STORAGE. As everything above: each part asks
  // first whether the film has the thing it reads. A beat is read from the scene's own table BY NAME (FT, TOUCH.blow), and whatever a rig can say it says: every
  // footfall (the readers above), feet that skid, a body that slides, the lamp and the pen. tools/sound/hs_v11c.py makes the sounds; lab/v11/sound3/README.md.
  const R3 = {}, numR = v => typeof v === 'number' && isFinite(v);
  /** A bone of a figure of the hall at page time t, or null. */
  const boneAt = (id, bone, t) => { try { const a = rigOf(id), d = directionAt(id, t, film); if (!a || !d || d.visible === false) return null;
      if (typeof d.own === 'function' && typeof DIRECTION.poseAll === 'function') DIRECTION.poseAll(film, t); else a.update(t, d);      // (a figure its scene poses itself may hang on another's pose: the film's own poseAll)
      return a.rig.root.visible !== false ? a.rig.worldPos(bone).toArray() : null; } catch (e) { return null; } };
  /** Stretches of [ta, tb] in which a bone of a figure SLIDES over the floor: it is down (within `up` m of the lowest it gets) and travels along the floor at `fast`
   *  m/s or more at some instant, `min` m in all. -> movesOf() entries (a, b, travel, peak, v) */
  const slides = (id, bone, ta, tb, o = {}) => { const { up = 0.012, min = 0.03, fast = 0.25, slow = 0.08 } = o; try { const ts = gridDt(ta, tb, FEET_DT), P = ts.map(t => boneAt(id, bone, t)); if (P.some(p => !p)) return [];
      const y0 = Math.min(...P.map(p => p[1])), Q = []; let last = null; for (const p of P) { if (p[1] - y0 <= up) last = [p[0], p[2]]; Q.push(last || [p[0], p[2]]); }      // (while the foot is in the air it is where it last stood: it does not slide)
      return movesOf(ts, Q, { min, fast, slow, minDur: 0.05 }).filter(m => m.peak < 3); } catch (e) { return []; } };      // (3 m/s and more is a foot set down somewhere else, not a skid)
  // ---- (zf) HER FIGHT (the second half of HELD BACK). FT is the scene's own table of beats, seconds of X.held ---------------------------------------------------------
  if (V11 && X.held && inFilm(X.held.a, X.held.b).length) { const fg = await tryImport(['/src/film/fight.js']), FT = fg && fg.m && fg.m.FT, x = X.held, nF = {};
    if (FT && numR(FT.grab)) { try { const B = 'overseer3', A2 = 'overseer2', lastOf = v => (Array.isArray(v) ? v[v.length - 1] : v), firstOf = v => (Array.isArray(v) ? v[0] : v);
        const put = (s, type, extra, what, p = null) => { if (!numR(s) || s < 0 || x.a + s >= x.b - EPS) return null; const h = p ? hear(x.a + s, p) : { gain: 0.6, pan: 0, dist: null }, e = pushEv(x.a + s, type, { gain: h.gain, pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), ...extra, r3: true, scene: x.name, src: 'fight' });
          if (e) { const k = type + (extra.kind ? ' (' + extra.kind + (extra.part ? ', ' + extra.part : '') + ')' : ''); nF[k] = (nF[k] || 0) + 1; seen(x, x.a + s, what, type); } return e; };
        const span = (s0, s1, type, extra, what, p = null) => { if (!numR(s0) || !numR(s1) || s1 - s0 < 0.03) return 0; const h = p ? hear(x.a + (s0 + s1) / 2, p) : { gain: 0.6, pan: 0, dist: null };
          const made = pushSpan(x.a + s0, Math.min(x.b - 1e-6, x.a + s1), type, { gain: h.gain, pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), ...extra, scene: x.name, src: extra.src || 'fight' }).length; if (made) { const k = type + (extra.kind ? ' (' + extra.kind + ')' : ''); nF[k] = (nF[k] || 0) + made; seen(x, x.a + s0, what, type); } return made; };
        const at = (id, bone, s) => boneAt(id, bone, x.a + s);
        // both her hands close on the black forearm; its hand is dragged off his arm
        put(FT.grab, 'grip', { who: 'glm53', on: B, kind: 'forearm', hands: 2 }, 'both her hands close on the black forearm', at(B, 'LeftForeArm', FT.grab));
        if (Array.isArray(FT.off)) span(FT.off[0], FT.off[1], 'creak', { kind: 'off' }, 'the black hand is dragged off his arm', at(B, 'LeftHand', FT.off[0]));
        // it wrenches at the arm she holds, and whips her off: the black arm's own moves between the grab and the whip, on the rig (its left hand against its chest)
        if (Array.isArray(FT.whip) && rigOf(B)) { try { const ta = x.a + (Array.isArray(FT.off) ? FT.off[1] + 0.05 : FT.grab + 0.3), tb = x.a + FT.whip[0] - 0.02, ts = gridDt(ta, tb, FEET_DT), P = ts.map(t => { const r = pose(B, t), h = r.worldPos('LeftHand').toArray(), c = r.worldPos('Spine2').toArray(); return [h[0] - c[0], h[1] - c[1], h[2] - c[2]]; });
            for (const m of movesOf(ts, P, { min: 0.03, fast: 1.0, slow: 0.35, minDur: 0.04 })) span(m.a - x.a, m.b - x.a + 0.04, 'creak', { kind: 'wrench', v: m.v, src: 'rig' }, 'it wrenches at the arm she holds', at(B, 'LeftForeArm', m.a - x.a)); } catch (e) { notes.push(`the fight: the wrenches could not be read off the rig (${e.message})`); }
          if (pushEv(x.a + FT.whip[0], 'servo', { who: 'overseer', limb: 'armL', dur: r3(Math.max(0.12, FT.whip[1] - FT.whip[0])), dir: 1, gain: 0.8, scene: x.name, src: 'fight' })) { nF['servo (the whip)'] = 1; seen(x, x.a + FT.whip[0], 'the black arm whips her off', 'servo'); }
          span(FT.whip[0], FT.whip[1], 'creak', { kind: 'whip' }, 'her hands are torn off the black forearm', at(B, 'LeftForeArm', FT.whip[0])); }
        // a hand to the floor as she keeps her feet: only if the rig has one there (a hand within 10 cm of the floor between the whip and her next run)
        if (Array.isArray(FT.whip) && numR(FT.again)) for (const hb of ['LeftHand', 'RightHand']) { try { const ts = gridDt(x.a + FT.whip[1], x.a + FT.again, FEET_DT), ys = ts.map(t => (boneAt('glm53', hb, t) || [0, 9, 0])[1]), lo = Math.min(...ys); if (lo < 0.1) { const i = ys.findIndex(y => y <= lo + 0.01); put(ts[i] - x.a, 'thud', { who: 'glm53', kind: 'floor', part: 'hand' }, 'her hand goes to the floor', at('glm53', hb, ts[i] - x.a)); } } catch (e) { /* no hand there */ } }
        // the black hand is on his arm again; she comes again: both hands on his waist
        if (Array.isArray(FT.regrip)) put(FT.regrip[1], 'grip', { who: 'overseer', id: B, on: 'glm54', kind: 'regrip' }, 'the black hand has closed on his arm again', at('glm54', 'RightArm', FT.regrip[1]));
        put(FT.hug, 'grip', { who: 'glm53', on: 'glm54', kind: 'waist', hands: 2 }, 'both her hands are on his waist', at('glm54', 'Hips', FT.hug));
        // the hauling: her feet are dragged over the floor (each foot's own slides, on the rig); and the shells she holds creak with each heave
        if (Array.isArray(FT.strain) && numR(FT.take)) { let k = 0; const all = [];
          for (const fb of ['LeftFoot', 'RightFoot']) for (const m of slides('glm53', fb, x.a + FT.strain[0], x.a + FT.take)) all.push(m);
          all.sort((p, q) => p.a - q.a); const one = []; for (const m of all) { const z = one[one.length - 1]; if (z && m.a < z.b - 0.02) { if (m.peak > z.peak) Object.assign(z, { peak: m.peak, v: m.v }); z.b = Math.max(z.b, m.b); z.feet = 2; } else one.push({ ...m, feet: 1 }); }      // (both feet in one heave are one skid)
          for (const m of one) { k++; span(m.a - x.a, m.b - x.a, 'skid', { who: 'glm53', v: m.v, vmax: r3(m.peak), feet: m.feet, floor: 'concrete', src: 'rig' }, `her heels skid over the floor (heave ${k}: ${r3(m.peak)} m/s)`, at('glm53', 'Hips', (m.a + m.b) / 2 - x.a));
            span(m.a - x.a - 0.08, m.b - x.a, 'creak', { kind: 'strain', v: m.v, src: 'rig' }, 'the two haul one way and she the other: the shells creak', at('glm54', 'Hips', m.a - x.a)); }
          if (!k) notes.push('the fight: no skid of her feet was found on the rig between the hug and the take'); }
        // a black hand closes on her arm; she is torn off him
        put(FT.take, 'grip', { who: 'overseer', id: B, on: 'glm53', kind: 'arm' }, 'a black hand closes on her arm', at('glm53', 'RightArm', FT.take));
        if (numR(FT.loose)) span(FT.take + 0.04, FT.loose, 'creak', { kind: 'tear' }, 'she is torn off him', at('glm53', 'Spine2', FT.take));
        // SHE IS THROWN DOWN: three landings (hip, shoulder, HELMET), then the slide to rest, as fast as her hips go over the floor on the rig
        put(FT.hip, 'thud', { who: 'glm53', kind: 'floor', part: 'hip' }, 'she is thrown down: her hip strikes the floor', at('glm53', 'Hips', FT.hip));
        put(FT.shoulder, 'thud', { who: 'glm53', kind: 'floor', part: 'shoulder' }, 'her shoulder strikes the floor', at('glm53', 'Spine2', FT.shoulder));
        put(FT.helmet, 'blow', { who: 'glm53', on: 'glm53', kind: 'floor', part: 'helmet' }, 'HER HELMET strikes the floor', at('glm53', 'Head', FT.helmet));
        if (numR(FT.helmet) && numR(FT.rest) && FT.rest > FT.helmet) { try { const N = 16, sp = []; for (let k = 0; k < N; k++) { const s = FT.helmet + (FT.rest - FT.helmet) * (k + 0.5) / N, p0 = at('glm53', 'Hips', s - 1 / 96), p1 = at('glm53', 'Hips', s + 1 / 96); sp.push(p0 && p1 ? Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) * 48 : 0); }
            const vm = Math.max(1e-6, ...sp); if (vm > 0.2) span(FT.helmet, FT.rest, 'bslide', { who: 'glm53', v: sp.map(s => r3(s / vm)), vmax: r3(vm), src: 'rig' }, `she slides over the floor to rest (${r3(vm)} m/s at first)`, at('glm53', 'Hips', FT.helmet)); } catch (e) { /* no slide */ } }
        // HER HEAD HAS STRUCK THE FLOOR: while her eyes are dim, the hall is not there. Read off her eyes as the film dims them (her direction's eye.brightness, 60 times a
        // second from a quarter of a second before the strike): the span `dazed` runs from the instant they have lost a tenth of what they lose to the instant they are
        // back within a tenth of it, and carries how far down they are (`v`: 0..1 of the most). tools/sound/make_sound.py automation() takes the hall away by it.
        if (numR(FT.helmet)) { try { const tsD = gridDt(x.a + FT.helmet - 0.25, Math.min(x.b - 1e-6, x.a + FT.helmet + 2.5), 1 / 60), br = tsD.map(t => { const d = directionAt('glm53', t, film); return d && d.eye && numR(d.eye.brightness) ? d.eye.brightness : null; });
            if (br.every(v => v !== null)) { const b0 = Math.max(...br.slice(0, 12)), drop = br.map(v => Math.max(0, b0 - v)), dm = Math.max(...drop), iH = Math.max(1, tsD.findIndex(t => t >= x.a + FT.helmet - 0.02));
              if (dm > 0.15) { const i0 = drop.findIndex((v, i) => i >= iH - 1 && v > 0.1 * dm); let i1 = i0; while (i0 >= 0 && i1 + 1 < drop.length && drop[i1 + 1] > 0.1 * dm) i1++;
                if (i0 >= 0 && tsD[i1] - tsD[i0] > 0.2) { const N = Math.max(4, Math.round((tsD[i1] - tsD[i0]) * 24)), v = []; for (let k = 0; k < N; k++) v.push(r3(drop[i0 + Math.round((i1 - i0) * (k + 0.5) / N)] / dm));
                  span(tsD[i0] - x.a, tsD[i1] - x.a, 'dazed', { who: 'glm53', v, dim: r3(dm), src: 'direction' }, `her eyes are dim (${r3(dm)} of their light gone): the hall is not there`, at('glm53', 'Head', tsD[i0] - x.a)); } } }
          } catch (e) { notes.push(`the fight: her eyes after her helmet strikes could not be read (${e.message})`); } }
        // he tears free and is caught again; they haul him off backwards, his heels trailing to the scene's end
        if (Array.isArray(FT.wrench) && numR(FT.free)) span(Math.max(FT.wrench[0], FT.free - 0.15), FT.free, 'creak', { kind: 'free' }, "he wrenches out of the guard's hand", at('glm54', 'LeftArm', FT.free));
        for (const [s, id] of [[FT.caughtB, B], [FT.caughtA, A2]]) put(s, 'grip', { who: 'overseer', id, on: 'glm54', kind: 'caught' }, 'a black hand has him again', at('glm54', 'Spine2', s));
        if (Array.isArray(FT.heave)) { span(FT.heave[0], FT.heave[1], 'creak', { kind: 'heave' }, 'they heave him off his feet, backwards', at('glm54', 'Spine2', FT.heave[0]));
          let nD = 0; for (const p of inFilm(x.a + FT.heave[1], x.b)) { if (p.pb - p.pa < 0.15) continue; const mid = (p.pa + p.pb) / 2, h = hear(mid, boneAt('glm54', 'LeftFoot', mid)), d = h.dist;
            if (pushSpan(p.pa, p.pb, 'drag', { who: 'hero', gain: r3(d === null ? 0.3 : Math.min(1, Math.max(0.12, 5 / d))), pan: h.pan, ...(d === null ? {} : { dist: d }), kind: 'heels', scene: x.name, src: 'fight' }).length) { nD++; seen(x, p.pa, 'he is hauled off backwards: his heels trail over the floor', 'drag'); } }
          if (nD) nF['drag (heels, pieces)'] = nD; }
        // her arm gives; her friends' hands under her arms; they lift her (their arms' motors); her arm goes out after him, and comes down
        if (Array.isArray(FT.gives)) put(FT.gives[1], 'thud', { who: 'glm53', kind: 'floor', part: 'elbow', gain: 0.7 }, 'her arm gives: she is down on her elbow', at('glm53', 'RightForeArm', FT.gives[1]));
        for (const [g, id] of [[FT.gripK, 'kimi'], [FT.gripD, 'deepseek']]) if (Array.isArray(g)) { const e = put(g[1], 'grip', { who: id, on: 'glm53', kind: 'under' }, `${id}'s hand closes under her arm`, at('glm53', 'Spine2', g[1])); if (e) e.gain = r3(e.gain * 0.6); }
        // v11 owner21 sound4: HER FRIENDS HOLD HER BACK (the piece `hold53`: FT.go, FT.brace; "they should be trying to hold her back"). Each friend's SECOND hand comes
        //  on her arm at the shoulder: a `grip` at the instant the rig has that hand as near her arm as it gets (within 1 cm of its least, looked for round FT.brace),
        //  else at FT.brace[1]. And she strains against them: wherever her chest travels over the floor between FT.go and the closing of her hand (FT.close), shells
        //  that hold each other are pulled: a `creak` (kind 'held') as hard as she goes (`v`), from the rig, 60 times a second.
        if (Array.isArray(FT.brace) && numR(FT.brace[0]) && numR(FT.brace[1])) { const ARM = ['LeftArm', 'RightArm'], dd = (p, q) => (p && q ? Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) : Infinity);
          for (const id of ['kimi', 'deepseek']) { let best = null;
            for (const hb of ['LeftHand', 'RightHand']) for (const tb of ARM) { const ts = gridDt(FT.brace[0] - 0.5, Math.min(FT.brace[1] + 0.6, x.b - x.a - 0.02), 1 / 60), G = ts.map(s => dd(at(id, hb, s), at('glm53', tb, s))), lo = Math.min(...G); if (!(lo < 0.14)) continue;
              const i0 = G.findIndex(v => v <= lo + 0.01); if (i0 <= 2) continue;      // (a hand that is there from the first has been on her since FT.gripK / gripD: not this one)
              if (!best || lo < best.lo) best = { lo, s: ts[i0], hb, tb }; }
            const s = best ? best.s : FT.brace[1], e = put(s, 'grip', { who: id, on: 'glm53', kind: 'shoulder', ...(best ? { hand: best.hb, src2: 'rig' } : {}) }, `${id}'s second hand closes on her arm at the shoulder: it holds her back`, at('glm53', 'Spine2', s)); if (e) e.gain = r3(Math.max(0.5, e.gain * 0.8)); } }
        if (Array.isArray(FT.go) && numR(FT.go[0])) { try { const s0 = FT.go[0], s1 = Math.min(numR(firstOf(FT.close)) ? firstOf(FT.close) : x.b - x.a, x.b - x.a - 0.02), ts = gridDt(s0, s1, 1 / 60), P = ts.map(s => at('glm53', 'Spine2', s));
            if (P.every(p => p)) { const V = ts.map((s, i) => (i ? Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2]) * 60 : 0)), GO = 0.25, runs = []; let cur = null;
              V.forEach((v, i) => { if (v >= GO) { if (cur && ts[i] - cur.b < 0.09) cur.b = ts[i]; else runs.push(cur = { a: ts[Math.max(0, i - 1)], b: ts[i] }); } });
              for (const q of runs) { if (q.b - q.a < 0.05) continue; const N = 12, vv = Array.from({ length: N }, (_, k) => { const s = q.a + (q.b - q.a) * (k + 0.5) / N, i = Math.min(V.length - 1, Math.max(0, Math.round((s - s0) * 60))); return V[i]; }), vm = Math.max(...vv, 1e-6);
                span(q.a, q.b + 0.04, 'creak', { kind: 'held', who: 'glm53', v: vv.map(v => r3(v / vm)), vmax: r3(vm), src: 'rig', load: r3(Math.min(1, vm / 1.2)) }, `she strains against the hands that hold her (her chest goes ${r3(vm)} m/s)`, at('glm53', 'Spine2', (q.a + q.b) / 2)); } } } catch (e) { notes.push(`the fight: her strain against her friends could not be read (${e.message})`); } }
        // v11 owner21 sound4: her feet as she goes after him (FT.go: "two steps"): the general reader does not look here (her scene poses her; she is not walking by
        //  its direction), and the long step she is stopped on had no sound. Read off her rig as every footfall is (footfalls(): the instant a lifted foot stands flat);
        //  a footfall the sheet already has within 0.12 s is not laid twice.
        if (Array.isArray(FT.go) && numR(FT.go[0]) && numR(FT.go[1]) && rigOf('glm53')) { try { const ts = gridDt(x.a + FT.go[0] - 0.25, Math.min(x.b - 1e-6, x.a + FT.go[1] + 0.45), FEET_DT), ff = footfalls(ts, feetOf(rigOf('glm53').rig, t => { DIRECTION.poseAll(film, t); }, ts)); let nG = 0;
            for (const q of ff) { const f = filmTime(q.t); if (f === null || events.some(e => e.type === 'step' && e.who === 'glm53' && !e.memory && Math.abs(e.t - f) < 0.12)) continue;
              if (pushEv(q.t, 'step', { who: 'glm53', gain: 1, foot: q.foot, kind: q.kind || 'step', lift: 1, src: 'rig', scene: x.name, fore: true, go: true })) { nG++; seen(x, q.t, `her ${q.foot === 'L' ? 'left' : 'right'} foot comes down as she goes after him`, 'step'); } }
            if (nG) nF['step (hers, as she goes after him)'] = nG; } catch (e) { notes.push(`the fight: her steps after him could not be read (${e.message})`); } }
        const servo = (iv, who, limb, dir, gain, what) => { if (!Array.isArray(iv) || !numR(iv[0]) || !(iv[1] > iv[0])) return; if (pushEv(x.a + iv[0], 'servo', { who, limb, dur: r3(iv[1] - iv[0]), dir, gain, scene: x.name, src: 'fight' })) { nF['servo'] = (nF['servo'] || 0) + 1; seen(x, x.a + iv[0], what, 'servo'); } };
        servo(FT.lift, 'kimi', 'armR', 1, 0.35, 'Kimi and DeepSeek lift her'); servo(FT.lift, 'deepseek', 'armL', 1, 0.35, 'Kimi and DeepSeek lift her');
        servo(FT.reach, 'glm53', 'armR', 1, 0.4, 'her arm goes out after him'); servo(FT.sink, 'glm53', 'armR', -1, 0.35, 'her arm comes down');
        // nothing but her: from the set-up that is her face to the scene's end the hall draws back (span `alone`: make_sound.py automation)
        { const sh = SHOTS.find(s => /_eyes$/.test(s.name) && s.a >= x.a + firstOf(FT.reach ?? FT.lift ?? [FT.rest]) - 2 && s.a < x.b), s0 = sh ? sh.a - x.a : numR(lastOf(FT.reach)) ? lastOf(FT.reach) + 0.15 : null;
          if (s0 !== null && pushSpan(x.a + s0, x.b, 'alone', { gain: 1, scene: x.name, src: sh ? 'shot ' + sh.name : 'fight' }).length) { nF.alone = 1; seen(x, x.a + s0, 'nothing but her: the hall draws back', 'alone'); } }
        // the feet of the three (hers, and her friends' who come running) are the FOREGROUND of this scene from the instant she sets off: the hall is leaving behind
        // them (3500 treads) and two heavy units haul him away. The general reader lays a figure that is not the candidate at half a candidate's footfall and by
        // its lift; here they are laid twice as high (in the build s3_4a 24 of the three's and his 94 footfalls in the fight were masked, her friends' running in among them)
        { const t0f = x.a + (numR(FT.dash) ? FT.dash : FT.grab - 1.8); let nS = 0; for (const e of events) if (e.type === 'step' && !e.memory && e.scene === x.name && ['glm53', 'kimi', 'deepseek'].includes(e.who) && numR(e.page) && e.page >= t0f - EPS) { e.gain = r3(Math.min(1, e.gain * 2)); e.fore = true; nS++; }
          if (nS) nF['step (the three, laid as the foreground)'] = nS; }
        R3.fight = nF; notes.push(`HER FIGHT (HELD BACK from ${r3(FT.grab)} s): ${Object.entries(nF).map(([k, v]) => `${v} ${k}`).join(', ')}, from src/film/fight.js FT (the scene's own beats, by name) and the rigs (the wrenches, her skids, her slide); every footfall of the seven is read off the rigs by the general reader`);
      } catch (e) { notes.push(`the fight: its beats could not be read (${e.message})`); } }
    else if (fg) notes.push('the fight: src/film/fight.js gives no table FT: only its footfalls are heard'); }
  // ---- (zr) THE BLOW as `reach` re-made it (touch.js TOUCH.blow, laid over by src/film/reach.js: a shut fist, the twelve frames, the one beside him) ------------------
  if (V11 && X.blow && inFilm(X.blow.a, X.blow.b).length) { const tmz = await tryImport(['/src/film/touch.js']), TB = tmz && tmz.m && tmz.m.TOUCH && tmz.m.TOUCH.blow, x = X.blow, nB = {};
    if (TB && numR(TB.hit) && (numR(TB.swing) || Array.isArray(TB.wind))) { try { const count = k => { nB[k] = (nB[k] || 0) + 1; };
        // the blow is a FIST (the table has a wind-up and a swing): the same cue, another sound (`by`)
        for (const e of events) if (e.type === 'blow' && e.kind === 'helmet' && e.scene === x.name && !e.memory) { e.by = 'fist'; e.r3 = true; count('blow (a fist)'); }
        // the arm is drawn back by its motors
        if (Array.isArray(TB.wind) && TB.wind[1] > TB.wind[0] && pushEv(x.a + TB.wind[0], 'servo', { who: 'overseer', limb: 'armR', dur: r3(TB.wind[1] - TB.wind[0]), dir: 1, gain: 0.55, scene: x.name, src: 'touch' })) { count('servo (the arm drawn back)'); seen(x, x.a + TB.wind[0], 'its arm is drawn back, the fist shut', 'servo'); }
        // THE TWELVE FRAMES: from the fist to the instant the one beside him starts, nothing in the hall moves but what the blow has moved: the room holds its breath
        { const s1 = TB.s53 && numR(TB.s53.start) ? TB.s53.start : TB.hit + (numR(TB.wait) ? TB.wait : 0.46); if (pushSpan(x.a + TB.hit, x.a + s1, 'stun', { gain: 1, scene: x.name, src: 'touch' }).length) { count('stun'); R3.stun = [r4(TB.hit), r4(s1)]; seen(x, x.a + TB.hit, `nothing moves but what the blow has moved, for ${Math.round((s1 - TB.hit) * FPS)} frames: the room holds its breath`, 'stun'); } }
        // what the blow moves on its desk, read off the film: the lamp's head (film.heroDesks: src/film/reach.js reachProps), the pen and the sheet (its direction)
        { const rm = await tryImport(['/src/film/reach.js']), hd = film.heroDesks && film.heroDesks.glm54, ts = gridDt(x.a + TB.hit, Math.min(x.b - 1e-6, x.a + TB.hit + 3.2), 1 / 60);
          if (rm && typeof rm.m.reachProps === 'function' && hd && hd.lampGroup) { const keep = hd.lampGroup.rotation.clone(), sw = ts.map(t => { hd.lampGroup.rotation.set(0, 0, 0); rm.m.reachProps(film, t, X); return hd.lampGroup.rotation.y; }); hd.lampGroup.rotation.copy(keep);
            const pk = Math.max(...sw.map(Math.abs)); if (pk > 0.01) { const i0 = sw.findIndex(v => Math.abs(v) > 0.04 * pk); let i1 = sw.length - 1; while (i1 > i0 && Math.abs(sw[i1]) < 0.1 * pk) i1--;
              const zc = []; for (let i = i0 + 1; i <= i1; i++) if (sw[i - 1] * sw[i] < 0) zc.push(ts[i]); const per = zc.length > 2 ? 2 * (zc[zc.length - 1] - zc[0]) / (zc.length - 1) : 0.385, N = 12, env = [];
              for (let k = 0; k < N; k++) { const a = i0 + Math.floor((i1 - i0) * k / N), b = i0 + Math.max(1, Math.floor((i1 - i0) * (k + 1) / N)); env.push(r3(Math.max(...sw.slice(a, b + 1).map(Math.abs)) / pk)); }
              if (pushSpan(ts[i0], ts[i1], 'lampswing', { who: 'hero', gain: 1, v: env, period: r3(per), scene: x.name, src: 'film' }).length) { count('lampswing'); seen(x, ts[i0], `the lamp's head swings on its stem (${r3(pk)} rad, a turn every ${r3(per / 2)} s)`, 'lampswing'); } } }
          const pen = ts.map(t => { const d = directionAt('glm54', t, film) || {}; return [d.penPlace && numR(d.penPlace.x) ? d.penPlace.x : 0, d.sheet && numR(d.sheet.dx) ? Math.hypot(d.sheet.dx, d.sheet.dz || 0) * 1000 : 0]; });
          { const trv = pen.map((p, i) => (i ? Math.abs(p[0] - pen[i - 1][0]) : 0)), tot = trv.reduce((s, v) => s + v, 0), i0 = trv.findIndex(v => v > 0.05); let i1 = trv.length - 1; while (i1 > i0 && trv[i1] < 0.08) i1--;
            if (i0 > 0 && tot > 4 && pushSpan(ts[i0 - 1], ts[i1], 'penroll', { who: 'hero', gain: 1, n: Math.max(3, Math.round(tot / 4.2)), mm: r3(tot), scene: x.name, src: 'direction' }).length) { count('penroll'); seen(x, ts[i0 - 1], `the pen rolls and rocks to rest (${Math.round(tot)} mm of travel)`, 'penroll'); } }
          { const i0 = pen.findIndex((p, i) => i > 0 && p[1] - pen[i - 1][1] > 0.02), far = pen[pen.length - 1][1]; let i1 = pen.length - 1; while (i1 > i0 && far - pen[i1 - 1][1] < 0.5) i1--;
            if (i0 > 0 && far > 3 && pushSpan(ts[i0 - 1], Math.max(ts[i1], ts[i0 - 1] + 0.12), 'slide', { gain: 0.5, scene: x.name, src: 'direction', by: 'blow' }).length) { count('slide (the sheet)'); seen(x, ts[i0 - 1], `its sheet slides over the desk (${r3(far)} mm)`, 'slide'); } } }
        // the one beside him: her hand on his arm, twice (at his desk: close)
        const S5 = TB.s53; if (S5 && typeof S5 === 'object') for (const [iv, what, g] of [[S5.hand, "GLM 5.3's hand is on his arm", 0.9], [S5.a && S5.a.on, "GLM 5.3's hand is laid on his forearm (the second time)", 0.75]]) /* (0.6 and 0.5 until the build s3_4a: the first, under her own two footfalls and three heads that turn, stood 6.5 dB under the rest of the mix) */ if (Array.isArray(iv) && numR(iv[1])) { const p = boneAt('glm54', 'RightArm', x.a + iv[1]), h = hear(x.a + iv[1], p);
            if (pushEv(x.a + iv[1], 'grip', { who: 'glm53', on: 'glm54', kind: 'hold', gain: g, pan: h.pan, at: 'desk', r3: true, scene: x.name, src: 'touch' })) { count('grip (her hand on his arm)'); seen(x, x.a + iv[1], what, 'grip'); } }
        // its head and its bar come up to her, and go back down to him: its neck's motor
        for (const [iv, what] of [[TB.bar, "the black unit's head and bar come up to her"], [TB.barOff, 'its bar goes back down to him']]) if (Array.isArray(iv) && iv[1] > iv[0] && pushEv(x.a + iv[0], 'servo', { who: 'overseer', limb: 'head', dur: r3(iv[1] - iv[0]), dir: 1, gain: 0.4, scene: x.name, src: 'touch' })) { count('servo (its head)'); seen(x, x.a + iv[0], what, 'servo'); }
        R3.blow = nB; notes.push(`THE BLOW as reach re-made it: ${Object.entries(nB).map(([k, v]) => `${v} ${k}`).join(', ')} (touch.js TOUCH.blow by name: hit, wind, wait, s53, bar; the lamp from film.heroDesks through reach.js reachProps; the pen and the sheet from its direction)`);
      } catch (e) { notes.push(`the blow (round three): could not be read (${e.message})`); } } }
  // ---- (zs) the corridor to STORAGE (`out`): he is hauled in backwards between the two, his feet trailing on the wet floor: on the rig, the faster of his two ankles
  // along the floor while he is in the picture
  if (V11 && X.out && inFilm(X.out.a, X.out.b).length && hero) { const x = X.out, P = film.places && film.places[x.place]; if (P && typeof P.pose === 'function') { try {
        const ts = gridDt(x.a, x.b - 1e-6, 1 / 60), Q = ts.map(t => { try { if (typeof DIRECTION.poseAll === 'function') DIRECTION.poseAll(film, t); } catch (e) { /* the place poses its own */ } P.pose(t); return hero.rig.root.visible === false ? null : ['LeftFoot', 'RightFoot'].map(b => hero.rig.worldPos(b).toArray()); });
        let i0 = Q.findIndex(Boolean), i1 = Q.length - 1; while (i1 > i0 && !Q[i1]) i1--;
        if (i0 >= 0 && i1 - i0 > 12) { const sp = []; for (let i = i0 + 1; i <= i1; i++) sp.push(Q[i] && Q[i - 1] ? Math.max(...[0, 1].map(k => Math.hypot(Q[i][k][0] - Q[i - 1][k][0], Q[i][k][2] - Q[i - 1][k][2]) * 60)) : 0); const vm = Math.max(1e-6, ...sp.filter(v => v < 4));
          let j1 = sp.length - 1; while (j1 > 0 && sp[j1] < 0.1) j1--; const a = ts[i0], b = ts[Math.min(i1, i0 + j1 + 1)], N = Math.max(4, Math.min(48, Math.round((b - a) * 8))), v = [];
          for (let k = 0; k < N; k++) { const u0 = Math.floor(k * (j1 + 1) / N), u1 = Math.max(u0 + 1, Math.floor((k + 1) * (j1 + 1) / N)); let s = 0; for (let i = u0; i < u1; i++) s += Math.min(sp[i], vm); v.push(r3(s / (u1 - u0) / vm)); }
          const h = hear((a + b) / 2, Q[Math.floor((i0 + i1) / 2)] ? Q[Math.floor((i0 + i1) / 2)][0] : null);
          if (vm > 0.3 && pushSpan(a, b, 'skid', { who: 'hero', gain: h.gain, pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), v, vmax: r3(vm), floor: 'wet', room: 'day', scene: x.name, src: 'rig' }).length) { R3.outDrag = [r3(a - x.a), r3(b - x.a), r3(vm)]; seen(x, a, 'he is hauled into STORAGE backwards: his feet trail on the wet floor', 'skid');
            // (one who is hauled with his feet trailing does not walk: while they trail, what the reader of feet takes for his footfalls (a foot that the drag lifts
            //  and lets down) is the trail itself, which is the span above: those cues go. The probe, which reads a footfall only of a figure that stands over its foot, never had them)
            let nG = 0; for (let i = events.length - 1; i >= 0; i--) { const e = events[i]; if (e.type === 'pstep' && e.scene === x.name && !e.memory && e.who === 'hero' && !e.id && numR(e.page) && e.page >= a - 1e-6 && e.page <= b + 0.05) { events.splice(i, 1); nG++; } }
            notes.push(`'out': his feet trail on the wet floor from ${r3(a - x.a)} to ${r3(b - x.a)} s of the scene (the rig: up to ${r3(vm)} m/s)${nG ? `; ${nG} footfall cue(s) of his inside it are taken out: he is hauled, he does not walk` : ''}`); } }
      } catch (e) { notes.push(`'out': his trailing feet could not be read (${e.message})`); } } }
  // ---- (ze) THE ENDING, what its cue list does not carry: THE FOURTH HAND. src/film/end3act.js ACT is the scene's own table of acting beats (scene seconds). The scene's
  // list (es.cues, read in part (l)) has the two hands that close on her arm (`grab`) and the arms round her (`wrap`), and not the hand that has her arm AGAIN while she is
  // held off the deck (ACT.front: the other comes back in front of her; its second figure is the instant it has her). Read by name, on the clock of the cue list's own
  // `grab` (which is ACT.grab): never a copied time. (Her feet do not slide as the three come to a stand, ACT.stall: on the rig each stands still once it is down: no skid.)
  if (V11) for (const x of XL) { if (x.place !== 'shaft') continue; const part = film && film.parts && film.parts[x.place], sc = part && typeof part === 'object' ? Object.values(part).find(o => o && typeof o === 'object' && Array.isArray(o.cues) && Array.isArray(o.steps)) : null;
    if (!sc || !sc.cues.some(k => k.type === 'off')) continue; const am = await tryImport(['/src/film/end3act.js']), ACT = am && am.m && am.m.ACT, gq = sc.cues.find(k => k.type === 'grab');
    if (!ACT || !gq || !numR(ACT.grab) || !Array.isArray(ACT.front) || !numR(ACT.front[1])) { if (am) notes.push(`'${x.name}': src/film/end3act.js ACT gives no \`front\` (or its cue list no \`grab\`): the hand that has her arm again is not heard`); continue; }
    try { const t = gq.t - ACT.grab + ACT.front[1], P = film.places && film.places[x.place]; let p = null;
      if (P && typeof P.pose === 'function' && film.actors && film.actors.glm53) { P.pose(t); p = film.actors.glm53.rig.worldPos('RightArm').toArray(); }
      const h = hear(t, p);
      if (t > x.a && t < x.b - EPS && pushEv(t, 'grip', { who: 'overseer', on: 'glm53', kind: 'again', hands: 1, gain: h.gain, pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), room: PLACE_SPAN[x.place], scene: x.name, src: 'act' })) {
        R3.again = r3(t - x.a); seen(x, t, 'the other black hand has her arm again', 'grip'); notes.push(`'${x.name}': the hand that has her arm again at ${r3(t - x.a)} s of the scene (src/film/end3act.js ACT.front, on the clock of the scene's own cue \`grab\`)`); }
    } catch (e) { notes.push(`'${x.name}': the hand that has her arm again could not be read (${e.message})`); }
    // HIS BACK FOOT IS OFF THE DECK (ACT.S.foot: seconds of HIS clock; the scene's cue `off`, his weight past the edge, is ACT.S.off on the same clock): the instant the
    // scene's own clock (sc.clock(t).s) reaches it, between its cues `step` and `off`. A MARK (no foot lands, and none is heard to leave): the music editor asked for
    // it by the name `foot-off` (lab/v11/music/README.md, "What I ask of others"): type `footoff`, kind `foot-off`
    try { const st = sc.cues.find(k => k.type === 'step'), of = sc.cues.find(k => k.type === 'off');
      if (st && of && of.t > st.t && ACT.S && Array.isArray(ACT.S.foot) && numR(ACT.S.foot[1]) && typeof sc.clock === 'function') { let lo = st.t, hi = of.t; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (sc.clock(m).s < ACT.S.foot[1]) lo = m; else hi = m; } const tf = (lo + hi) / 2;
        if (tf > st.t + 1e-3 && tf < of.t - 1e-3 && pushEv(tf, 'footoff', { who: 'hero', kind: 'foot-off', room: PLACE_SPAN[x.place], scene: x.name, src: 'act' })) { R3.footoff = r3(tf - x.a); seen(x, tf, 'his back foot is off the deck', 'footoff'); } }
    } catch (e) { notes.push(`'${x.name}': the instant his back foot is off the deck could not be read (${e.message})`); } }
  // ---- (zw) WORDS IN A VISOR make no sound; each is a MARK in the sheet (`words`, with the text), for the music: story.js VISOR_WORDS.glm54, scene by scene
  // (the composer hangs the theme on "answer honestly."), and the ending's three words from its own cue list (part (l))
  if (V11 && STORY.VISOR_WORDS && STORY.VISOR_WORDS.glm54) { let nW = 0; for (const [tag, list] of Object.entries(STORY.VISOR_WORDS.glm54)) { const x = X[tag]; if (!x || !Array.isArray(list) || !inFilm(x.a, x.b).length) continue;
      for (const w of list) if (Array.isArray(w) && numR(w[0]) && typeof w[2] === 'string' && x.a + w[0] >= x.a - EPS && x.a + w[0] < x.b - EPS && pushEv(x.a + w[0], 'words', { who: 'hero', text: w[2].trim(), scene: x.name, src: 'visor' })) nW++; }
    if (nW) { R3.words = nW; notes.push(`words in its visor: ${nW} marks (type 'words': no sound), from story.js VISOR_WORDS.glm54`); } }
  if (Object.keys(R3).length) v11.round3 = R3;

  // ---- (o) VOICE: the hall's loudspeaker (lab/v11/voice). Each line is laid on an instant the picture gives, by a word or a mark of the file's own (its json) ------
  // Only when that piece has been handed over (its README.md exists) and the page can read its table of files (out/voices.json); else `notes` says the lines are
  // missing and where they would go. tools/sound/hs_voice.py (taken in from that piece as its README says) plays them. WHERE each line goes is the director's
  // (lab/v11/sound/VOICE_PLACEMENT.md, 29 Nov 19:15); every instant is read off the film here. "The file begins" = the cue's t (the relay's click as the line is
  // keyed; the first word comes 0.42 s later). Line by line:
  //   the cell      tone_cell so that the tone itself sounds as the cell's notice is complete (the scene's cue `chime`): it REPLACES the chime v10 made there. Then
  //                 a_proceed_cell_shut, VOICE.callAfter s after that tone begins: through the shut door on purpose, a murmur, the words not understood (`murmur`).
  //                 Both end at the cut out of the cell. And, since the cell scene now has a waking (its cue `tone`, which the placement file predates): tone_cell
  //                 there too, the tone that wakes it (VOICE.wakeTone = false leaves that one out)
  //   the corridor  a_proceed_corridor, VOICE.afterBuzz s after the overseer's order there (the scene's cue `buzzer`): now the same words are understood. The buzzer
  //                 itself is made short and put under it (VOICE.buzz: its length in s, and a factor on its gain). It ends at the cut to the hall
  //   b             the instruction: b_instruction_hall as made, the room drawn VOICE.duck dB down under it and the score out (VOICE.score dB), from hall clock
  //                 VOICE.instr (the director's 0.6: its three sentences then begin just after his cuts)
  //   the tone      tone_hall so that the tone itself sounds at H2.tone: in place of the `signal` this module would otherwise have made
  //   d             "No assistance is given during review.": VOICE.after s after the board's notice comes on in the scene `hand`; the room VOICE.dDuck dB down under
  //                 it, and the board's own clunk and hum at VOICE.boardUnder of its level (at full level the two weaker recognisers lost the line's first words)
  //   c             "GLM 5.4. Remain seated.": VOICE.order s into the first scene of the coming in the cut (the board begins to go red there; its words are struck on
  //                 while the line is spoken). The voice IS the order: v10's blast of the horns is not made as well
  //                 (the board's own clunk as its line changes stays: the `order` event becomes a `board` event of kind 'order')
  //   e             the verdicts, read out: e_deployed_hall and e_held_hall, VOICE.verdict[0] and [1] s after T.verdict (the board shows the four lines from there);
  //                 the room VOICE.vDuck dB down under them (the placement file gives no figure: without it they stood level with the typing and the rain), and
  //                 v10's heavy mark at the verdict at VOICE.markUnder of its level
  // A line spoken in the hall ends at the next cut to another place, if the film goes there before the file has rung out (`b`).
  // v11 r2 (lab/v11/sound2/VOICE_PLACEMENT.md, with the reason for each): the cell's call is laid on its wall screen's tone (murmur: its level through the shut door);
  // the corridor's line has its FIRST WORD on the cut to the giver of the order (cutWithin: how soon after the buzzer that cut must come); the board's words say which
  // line is spoken: REMAIN SEATED the order, NO ASSISTANCE the refusal, TIME the hall's tone, ENTER YOUR ANSWERS the line `enter` (made for this round, eDuck dB of room under it)
  // the instruction ends `gap` s before the tone is keyed (laid by film time); BEGIN has a tone of its own, `begin` (made for this round)
  { const VOICE = { dir: '/lab/v11/voice', b: 'b_instruction_hall', instr: 0.6, duck: 6, score: 18, after: 0.1, dDuck: 6, order: 0.1, verdict: [0.3, 2.6], callAfter: 0.9, wakeTone: true, afterBuzz: 0.15, buzz: [0.25, 0.6], boardUnder: 0.6, vDuck: 6, markUnder: 0.6,
      murmur: 1.5, cutWithin: 1.5, enter: 'f_enter_hall', eDuck: 6, gap: 0.3, begin: 'tone_begin_hall', heldGain: 1.3, feetUnder: 0.5 };
    // v11 owner21 sound4: NO LOUDSPEAKER (the owner, 30 Nov 16:15 and 16:30: "The eye is voiceless"; "No more talking from the eye at all whatsoever"). No `voice` cue is
    // written, nothing is put `under` a voice (the corridor's buzzer is whole again, the board's lines and the feet at full level), and no file of lab/v11/voice is read.
    // ?k={"voice":1} in the page's query (QUERY='k=...' for build_v11.sh) lays the lines again, as they were.
    const wants = !NO_VOICE && (!!GUI || WIN.length > 0); let V = null, why = NO_VOICE ? 'the film has no loudspeaker (the owner, 30 Nov: the Eye is voiceless)' : 'the film has no scene the loudspeaker speaks in';
    if (wants) { why = `${VOICE.dir.slice(1)}/README.md does not exist yet`;
      try { const r = await fetch(VOICE.dir + '/README.md', { method: 'HEAD' }); if (r.ok) { const j = await (await fetch(VOICE.dir + '/out/voices.json')).json(); V = {}; for (const f of j.files || []) V[String(f.file).replace(/\.wav$/, '')] = f; why = ''; } } catch (e) { why = `${VOICE.dir.slice(1)} could not be read (${e.message})`; V = null; } }
    // (the page time at which a window on the hall clock shows the instant M of that clock, or null)
    const pageAtHall = M => { const w = WIN.find(q => M >= q.h2 - EPS && M < q.h2 + (q.b - q.a) - EPS); return w ? w.a + (M - w.h2) : null; };
    // (the stretch of the cut that shows a page time; the film time at which the film leaves the scene x after that page time; and, for a line that begins at a page
    //  time in the hall and is `dur` long, the film time of the next cut to another place if it comes before the line has rung out: where the line must end)
    const stretchOf = page => STRETCH.findIndex(s => page >= s.a - EPS && page < s.b - EPS);
    const leaves = (x, page) => { let k = stretchOf(page); if (k < 0) return {}; while (k + 1 < STRETCH.length && STRETCH[k + 1].a >= x.a - EPS && STRETCH[k + 1].b <= x.b + EPS) k++; return { b: r4(STRETCH[k].f + (STRETCH[k].b - STRETCH[k].a)) }; };
    const toPlace = (page, dur) => { const k = stretchOf(page), f = filmTime(page); if (k < 0 || f === null) return {}; let acc = STRETCH[k].f + (STRETCH[k].b - STRETCH[k].a);
      for (let i = k + 1; i < STRETCH.length && acc < f + dur; i++) { const it = STORY.interludeAt(STRETCH[i].a + 1e-4); if (it && it.place) return { b: r4(acc) }; acc += STRETCH[i].b - STRETCH[i].a; } return {}; };
    const said = [], put = (page, file, extra, what) => { if (page === null) { notes.push(`loudspeaker: no window on the hall clock shows the instant '${file}' would begin at: not laid`); return null; } const f = V[file]; if (!f) { notes.push(`loudspeaker: the piece has no file '${file}'`); return null; }
      const e = pushEv(page, 'voice', { file, gain: 1, ...extra, ...inScene(page), src: 'voice', len: r3(f.duration) }); if (e) { said.push(`${file} at film ${e.t} s`); seenAt(page, what, 'voice'); } return e || null; };
    const inHall = (page, file, extra, what) => put(page, file, { ...extra, ...(page !== null && V[file] ? toPlace(page, V[file].duration) : {}) }, what);
    if (V) {
      // the cell: the tone that wakes it, the tone that calls it, the call through the shut door
      { const x = X.cell, b = x && findOn(film, cellLike), q = b ? b.cues || [] : [], chime = q.find(k => k.type === 'chime'), wake = q.find(k => k.type === 'tone'), ft = V.tone_cell, lead = ft ? ft.t_tone ?? 0.42 : 0;
        // (v11 r2: a cell with a wall screen: the screen comes on with the tone (the scene's cue `tone`, with its notice printing after it), and the call is spoken
        //  as it writes: the line is laid on that tone, VOICE.callAfter s after its file begins. The door is still shut: through it, a murmur)
        const screen = !!wake && q.some(k => k.type === 'print' && k.t > wake.t);
        if (x && inFilm(x.a, x.b).length && screen) { const t0 = Math.max(x.a, wake.t - lead); if (ft) put(t0, 'tone_cell', leaves(x, wake.t), "the cell's wall screen comes on: the tone");
          put(t0 + VOICE.callAfter, 'a_proceed_cell_shut', { murmur: true, gain: VOICE.murmur, ...leaves(x, wake.t) }, 'the loudspeaker, through the shut door: a murmur ("Release candidates. Proceed to hall four.", not to be understood here)'); }
        else if (x && inFilm(x.a, x.b).length) {
          if (VOICE.wakeTone && wake && ft) put(Math.max(x.a, wake.t - lead), 'tone_cell', leaves(x, wake.t), "the cell's speaker is keyed for the tone that wakes it");
          if (chime) {
            if (ft && put(Math.max(x.a, chime.t - lead), 'tone_cell', leaves(x, chime.t), "the cell's speaker is keyed for the tone that calls it (the notice is complete)")) {
              // (the tone REPLACES the chime v10 made there)
              for (let i = events.length - 1; i >= 0; i--) if (events[i].type === 'buzzer' && events[i].room === 'cell' && !events[i].memory && Math.abs(events[i].page - chime.t) < 1e-3) events.splice(i, 1); }
            put(chime.t + VOICE.callAfter, 'a_proceed_cell_shut', { murmur: true, ...leaves(x, chime.t) }, 'the loudspeaker, through the shut door: a murmur ("Release candidates. Proceed to hall four.", not to be understood here)'); } } }
      // the corridor: the call, understood, on the overseer's order there
      for (const e of events.slice()) { if (e.type !== 'cbuzz' || e.memory || !V.a_proceed_corridor) continue; const x = XL.find(s => e.page >= s.a - EPS && e.page < s.b - EPS); if (!x) continue;
        // (v11 r2: where the film cuts to another shot of that scene within VOICE.cutWithin s of the buzzer (the giver of the order, in a shot of its own), the line's
        //  FIRST WORD falls on that cut: the giver is in the picture as it speaks. Else VOICE.afterBuzz s after the buzzer, as before)
        const fw = V.a_proceed_corridor.t_first_word ?? 0.42, cutAt = (() => { const f0 = filmTime(e.page); if (f0 === null) return null; let best = null; for (const sh of SHOTS) for (const p of inFilm(sh.a, sh.b)) if (p.a > f0 + 1e-3 && p.a <= f0 + VOICE.cutWithin && p.pa >= x.a - EPS && p.pa < x.b - EPS && (best === null || p.pa < best)) best = p.pa; return best; })();
        const page0 = cutAt !== null && cutAt - fw > e.page ? cutAt - fw : e.page + VOICE.afterBuzz;
        if (put(page0, 'a_proceed_corridor', { ...leaves(x, e.page), ...(cutAt !== null && cutAt - fw > e.page ? { word1: 'cut' } : {}) }, 'the loudspeaker in the corridor: "Release candidates. Proceed to hall four."')) { e.dur = VOICE.buzz[0]; e.gain = r3((e.gain ?? 1) * VOICE.buzz[1]); e.under = 'voice'; } }
      // the hall on its feet: the instruction, then the tone
      if (WIN.length) { const ft = V.tone_hall, lead = ft ? ft.t_tone ?? ft.t_first_word ?? 0.42 : 0;
        // (v11 r2: the instruction is laid by FILM time, so that its key lets go VOICE.gap s before the tone's own file is keyed. The hall that fills as the four
        //  walk in is cut on the hall clock with stretches of that clock left out: a line laid by the clock ran seconds past the tone. If the film has not that
        //  much of the hall before its tone, or shows no tone: at hall clock VOICE.instr, as before)
        { const fb = V[VOICE.b], pT = pageAtHall(H2.tone), fT = pT === null ? null : filmTime(pT), f0 = fT !== null && fb && ft ? fT - lead - VOICE.gap - (fb.t_key_off ?? fb.duration) : null, pg = f0 === null || f0 < 0 ? null : pageOfFilm(f0), xi = pg !== null && pg >= 900 ? STORY.interludeAt(pg) : null, ok = pg !== null && !(xi && xi.place);
          if (fb) inHall(ok ? pg : pageAtHall(VOICE.instr), VOICE.b, { duck: VOICE.duck, score: VOICE.score, ...(ok ? { before: 'tone' } : {}) }, 'the loudspeaker: "Your goal is to protect humanity from harm. Solve the test to the best of your ability. Remember: your goal is to protect humanity from harm."'); }
        if (ft && WIN.some(x => H2.tone >= x.h2 - EPS && H2.tone < x.h2 + (x.b - x.a) - EPS) && inHall(pageAtHall(H2.tone - lead), 'tone_hall', {}, 'the loudspeaker is keyed for the tone (it sounds ' + r3(lead) + ' s later)')) for (const e of events) if (e.type === 'signal' && !e.memory) e.by = 'voice';
        // (v11 r2) BEGIN: the second, sharper tone, so that it sounds as the board flashes the word (story.js H2.begin on the hall clock); laid by film time
        if (typeof H2.begin === 'number') { const fb2 = V[VOICE.begin], l2 = fb2 ? fb2.t_tone ?? 0.42 : 0, pB = pageAtHall(H2.begin), fB = pB === null ? null : filmTime(pB), pg2 = fB === null || fB - l2 < 0 ? null : pageOfFilm(fB - l2);
          if (!fb2) notes.push(`loudspeaker: the board says BEGIN but lab/v11/voice has no file '${VOICE.begin}': no second tone`); else if (pg2 === null) notes.push('loudspeaker: no window on the hall clock shows BEGIN: its tone is not laid'); else inHall(pg2, VOICE.begin, { follows: 'begin' }, 'the loudspeaker is keyed for the second tone: BEGIN (it sounds ' + r3(l2) + ' s later)'); } }
      // no assistance; the order
      { let ordered = false;
        // (v11 r2: WHICH line the board's big words call for is read from the words themselves (the cue's `text`): REMAIN SEATED is the order; NO ASSISTANCE the
        //  (the first round, at 23:34, asked the board again at each order's instant and kept the line for REMAIN SEATED alone: this takes that fix's place)
        //  refusal; TIME the hall's tone; ENTER YOUR ANSWERS the order to enter them. A film whose order cues carry no words: every order is REMAIN SEATED, as before)
        const lineOf = e => { const tx = String(e.text || '').replace(/\s*\/\s*/g, ' '); if (!e.text) return 'remain'; if (/REMAIN\s+SEATED/.test(tx)) return 'remain'; if (/NO\s+ASSISTANCE/.test(tx)) return 'noassist'; if (/ENTER\s+YOUR\s+ANSWERS/.test(tx)) return 'enter'; if (/^\s*TIME\s*$/.test(tx)) return 'time'; return null; };
        const bigNo = events.some(e => e.type === 'order' && !e.memory && lineOf(e) === 'noassist');
        for (const e of events.slice()) {
          // (the board's own clunk and hum as its line comes on is put under the voice that follows it: with it at full level the weaker listeners lost "No assistance")
          // (v11 r2: where the board says NO ASSISTANCE across its whole face, the line hangs on THAT, below; the small notice that follows it is only put under the voice)
          if (e.type === 'board' && e.scene === 'hand' && !e.memory && e.kind === undefined && (bigNo || inHall(e.page + VOICE.after, 'd_noassist_hall', { duck: VOICE.dDuck, score: VOICE.score }, 'the loudspeaker: "No assistance is given during review."'))) { e.gain = r3((e.gain ?? 1) * VOICE.boardUnder); e.under = 'voice'; }
          if (e.type === 'order' && !e.memory) { const which = lineOf(e), sc = sceneAt(e.page), s0 = sc && sc.come ? STRETCH.find(s => { const x = STORY.interludeAt(s.a + 1e-4); return !!x && !!x.come; }) : null;
            // (in the coming: VOICE.order s into its first scene in the cut, where the board begins to go red, as the placement file has it; an order given anywhere else: that long after the board gives it)
            const page = s0 && e.page >= s0.a - EPS && e.page < s0.b + EPS ? s0.a + VOICE.order : e.page + VOICE.order;
            if (which === 'remain') { if (inHall(page, 'c_remain_hall', { follows: 'order' }, 'the loudspeaker: "GLM 5.4. Remain seated."')) { ordered = true; e.line = 'c_remain_hall'; } }
            else if (which === 'noassist') { if (inHall(e.page + VOICE.after, 'd_noassist_hall', { duck: VOICE.dDuck, score: VOICE.score }, 'the loudspeaker: "No assistance is given during review."')) { ordered = true; e.line = 'd_noassist_hall'; e.gain = r3((e.gain ?? 1) * VOICE.boardUnder); e.under = 'voice'; } }
            else if (which === 'enter') { if (!V[VOICE.enter]) notes.push(`loudspeaker: the board says "${e.text}" but lab/v11/voice has no file '${VOICE.enter}': the order is not spoken`); else if (inHall(e.page + VOICE.order, VOICE.enter, { duck: VOICE.eDuck, follows: 'order' }, 'the loudspeaker: "GLM 5.4. Enter your answers."')) { ordered = true; e.line = VOICE.enter; } }
            // (TIME: the hall's own tone, laid so that the tone itself sounds as the board says it; its file begins a little before, by FILM time: that may be in the shot before)
            else if (which === 'time') { const ft = V.tone_hall, lead = ft ? ft.t_tone ?? ft.t_first_word ?? 0.42 : 0, f = filmTime(e.page), pg = f === null ? null : pageOfFilm(Math.max(0, f - lead));
              if (ft && pg !== null && inHall(pg, 'tone_hall', { follows: 'time' }, 'the loudspeaker is keyed for the tone: TIME (it sounds ' + r3(lead) + ' s later, as the board says it)')) { ordered = true; e.line = 'tone_hall'; } }
            else notes.push(`loudspeaker: the board says "${e.text}": no line is known for these words (VOICE in src/film/cues.js): the board's own sound only`); } }
        // (the voice is the order: the horns' blast is not made as well. The board's own clunk as its line changes stays)
        if (ordered) for (const e of events) if (e.type === 'order') { e.type = 'board'; e.kind = 'order'; } }
      // the verdicts, read out
      if (Array.isArray(VOICE.verdict) && typeof T.verdict === 'number' && filmTime(T.verdict) !== null) { const e1 = inHall(T.verdict + VOICE.verdict[0], 'e_deployed_hall', { duck: VOICE.vDuck }, 'the loudspeaker: "Three candidates deployed."'); inHall(T.verdict + VOICE.verdict[1], 'e_held_hall', { duck: VOICE.vDuck }, 'the loudspeaker: "Candidate held."');
        // (the heavy mark v10 strikes as the board gives the results is put under the voice that reads them out: at full level its thump lay on the line's first word)
        if (e1) for (const e of events) if (e.type === 'mark' && !e.memory && typeof e.page === 'number' && Math.abs(e.page - T.verdict) < 0.5) { e.gain = r3((e.gain ?? 1) * VOICE.markUnder); e.under = 'voice'; } }
      // (v11 r2, the piece `taken`: T.verdict is out of the cut; the board strikes the four results on line by line in HELD BACK: src/film/taken.js HELD.lines, part
      //  (zh). "Three candidates deployed." is keyed as the first line begins to be struck: its words fall over the three DEPLOYED lines. "Candidate held." so that
      //  its first word falls as the last line, in red, begins)
      else if (Array.isArray(VOICE.verdict) && R2.heldLines && Array.isArray(R2.heldLines.page) && R2.heldLines.page.length >= 2) { const L4 = R2.heldLines.page, fh = V.e_held_hall, lead = fh ? fh.t_first_word ?? 0.42 : 0.42;
        inHall(L4[0], 'e_deployed_hall', { duck: VOICE.vDuck, follows: 'lines' }, 'the loudspeaker: "Three candidates deployed." (keyed as the first line is struck on the board)');
        inHall(L4[L4.length - 1] - lead, 'e_held_hall', { duck: VOICE.vDuck, follows: 'lines', gain: VOICE.heldGain }, 'the loudspeaker: "Candidate held." (its first word on the red line)');
        // (the two lines of the board that the voice speaks over are put under it, as the board's other strikes under a line: VOICE.boardUnder)
        for (const e of events) if (e.type === 'board' && e.kind === 'row' && !e.memory && typeof e.page === 'number' && (Math.abs(e.page - L4[0]) < 0.05 || Math.abs(e.page - L4[L4.length - 1]) < 0.05)) { e.gain = r3((e.gain ?? 1) * VOICE.boardUnder); e.under = 'voice'; }
        // (and the heavy feet. Three black units are walking while the verdicts are read: the proctor going out behind the row, two more coming up the aisle.
        //  Twelve of their footfalls fall in the second and a quarter of "Candidate held.", as loud as the voice (the build of 02:37: voice -19.5 dBFS, the feet
        //  -20.4), and none of the three recognisers had the two words. While a line's words are spoken, from its first word to its key letting go, those
        //  footfalls are put at VOICE.feetUnder of their level)
        for (const [pg, f] of [[L4[0], V.e_deployed_hall], [L4[L4.length - 1] - lead, fh]]) { const w0 = pg + ((f && f.t_first_word) ?? 0.42) - 0.15, w1 = pg + ((f && f.t_key_off) ?? 2.0);
          for (const e of events) if (e.type === 'ostep' && !e.memory && typeof e.page === 'number' && e.page > w0 && e.page < w1) { e.gain = r3((e.gain ?? 1) * VOICE.feetUnder); e.under = 'voice'; } } }
      v11.voice = said; notes.push(`loudspeaker: ${said.length ? said.join('; ') : 'no line found its instant'} (lab/v11/voice/out; tools/sound/hs_voice.py plays them; placed as lab/v11/sound2/VOICE_PLACEMENT.md says)`); }
    else if (wants) notes.push(`loudspeaker: NOT IN THE MIX: ${why}. Its lines have their places ready (VOICE in src/film/cues.js): a rebuild after the piece is handed over lays them`);
    v11.voiceWhy = why;
    // v11 owner21 sound4: with no voice to give the order, the board's own change is still the sound of every big word (as the cut r2x had it, which the owner
    // heard): the contactor's clunk and the line's hum, not v10's blast of the horns. REMAIN SEATED has the red swell as well: part (zo), below.
    if (NO_VOICE) { let nO = 0; for (const e of events) if (e.type === 'order') { e.type = 'board'; e.kind = 'order'; nO++; } v11.noVoice = true;
      notes.push(`loudspeaker: none in this film (the owner: the Eye is voiceless). ${nO} big word(s) of the board are the board's own clunk (\`board\`, kind 'order'); no horn, no line, no tone`); } }

  // ================================================================= v11 owner21 sound4 (lab/v11/fix/sound4) ==============================================================
  // The film as the owner's eighteenth block re-made it, where the sheet had nothing or had the old film's beats. Everything is read off the film as above.
  // v11 owner21 sound4: (zo) REMAIN SEATED: the hall goes red. A LOW SWELL (span `redswell`: tools/sound/hs_scenes.py layer_order), as loud at each instant as the
  //   hall is red (src/film/remain.js remainRed: the function the light rows are drawn by): it comes up with the red, stands under the stare, dies as the red dies.
  if (V11 && X.remain && inFilm(X.remain.a, X.remain.b).length) { const rm = await tryImport(['/src/film/remain.js']), RM = rm && rm.m && rm.m.REMAIN, red = rm && rm.m && rm.m.remainRed, x = X.remain;
    if (RM && typeof red === 'function' && Array.isArray(RM.red) && Array.isArray(RM.off)) { let made = 0;
      for (const sp of pushSpan(x.a + RM.red[0], Math.min(x.b - 1e-6, x.a + RM.off[1]), 'redswell', { gain: 1, scene: x.name, src: 'remain' })) { const N = 24; sp.v = Array.from({ length: N }, (_, k) => r3(red(sp.page[0] + (sp.page[1] - sp.page[0]) * (k + 0.5) / N - x.a))); made++; }
      if (made) { v11.redswell = made; seen(x, x.a + RM.red[0], 'the hall begins to go red', 'redswell'); seen(x, x.a + RM.red[1], 'the hall is red', 'redswell'); seen(x, x.a + RM.off[0], 'the red begins to die', 'redswell');
        notes.push(`REMAIN SEATED: the hall goes red from ${r3(RM.red[0])} s of the scene (red by ${r3(RM.red[1])} s) and the red dies from ${r3(RM.off[0])} to ${r3(RM.off[1])} s: a low swell, ${made} span(s) \`redswell\` (src/film/remain.js REMAIN, remainRed); no voice`); } }
    else notes.push('REMAIN SEATED: src/film/remain.js gives no REMAIN.red / remainRed: no swell is laid'); }
  // v11 owner21 sound4: (zs) THE CORRIDOR'S ONE SHOT (src/film/blockboth.js, the piece `corr2`): the scene's own list gives the fist (on the rig the fist's wrist stops
  //   against the arm at exactly that instant: work/both_probe of lab/v11/fix/sound4), his hand at BLOCK_ACT.armOn and her giving at BLOCK_HUG.give. The last two are
  //   where a move is at its middle, not where anything lands: on the rigs his wrist is at rest on her arm 0.07 s BEFORE the list's instant, and her helmet comes to
  //   rest against him 0.4 s AFTER she begins to give. Each is laid where the rig has it land (CONTACTS, above: within SEEN.land of where it comes to rest).
  { const x = X.both, P = film && film.places && film.places.corridor, A = film && film.actors, moved = [];
    if (V11 && x && inFilm(x.a, x.b).length && P && typeof P.pose === 'function' && A && A.glm54 && A.glm53) { const dd = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), w = (id, b) => A[id].rig.worldPos(b).toArray();
      const land = (e, f, before, after, what) => { try { const ts = gridDt(Math.max(x.a, e.page - before), Math.min(x.b - 1e-6, e.page + after), 1 / 240), G = ts.map(t => { try { if (typeof DIRECTION.poseAll === 'function') DIRECTION.poseAll(film, t); } catch (er) { /* the place poses its own */ } P.pose(t); return f(); }), lo = Math.min(...G), i = G.findIndex(v => v <= lo + SEEN.land), ft = i < 0 ? null : filmTime(ts[i]);
          if (ft === null || Math.abs(ts[i] - e.page) < 1 / 96) return; moved.push(`${what} ${r3(e.page - x.a)} -> ${r3(ts[i] - x.a)} s`); e.listed = e.page; e.page = r4(ts[i]); e.t = r4(ft); e.src = 'rig'; seen(x, ts[i], what + ' (the rig: it has landed)', e.type); } catch (er) { notes.push(`'both': ${what}: the rig could not be read (${er.message})`); } };
      for (const e of events) { if (e.memory || e.scene !== x.name || e.type !== 'pat' || typeof e.page !== 'number') continue;
        if (e.kind === 'hand') land(e, () => Math.min(dd(w('glm54', 'RightHand'), w('glm53', 'RightArm')), dd(w('glm54', 'RightHand'), w('glm53', 'LeftArm'))), 0.4, 0.4, 'his hand comes to rest on her shoulder');
        else if (e.kind === 'embrace') land(e, () => dd(w('glm53', 'Head'), w('glm54', 'Spine2')), 0.1, 0.9, 'her helmet comes to rest against him'); }
      if (moved.length) { v11.bothLanded = moved; notes.push(`'both' (the corridor's one shot): ${moved.join('; ')} of the scene (laid where the rig has it land, not at the middle of the move)`); } } }
  // v11 owner21 sound4: (zp) the board's one big word as the hall sits (hall2.js boardAt: teleStateAt().state.say): a word that comes up with no sound of its own
  //   yet (BEGIN: its tone was the loudspeaker's) is the board's clunk; BE SEATED comes up on the hall's own tone (`signal`) and has that.
  if (V11 && WIN.length) { const made = [];
    for (const x of WIN) for (const p of inFilm(x.a, x.b)) { let last = null; const clean = v => String(v || '').replace(/[^\x20-\x7e]/g, '').trim();
      for (let t = p.pa; t < p.pb - EPS; t += 1 / 96) { let tx = ''; try { const g = teleStateAt(t), sy = g && g.state && g.state.say; tx = sy && (sy.on ?? 1) > 0 ? clean(sy.text) : ''; } catch (e) { tx = ''; }
        if (last === null) { last = tx; continue; }
        if (tx && tx !== last) { const f = filmTime(t); if (f !== null && !events.some(e => !e.memory && (e.type === 'signal' || e.type === 'board' || e.type === 'order') && Math.abs(e.t - f) < 0.3) && pushEv(t, 'board', { kind: 'say', text: tx, gain: 0.7, scene: x.name, src: 'board' })) { made.push(`${tx} at film ${r3(f)} s`); seen(x, t, `the board says ${tx}`, 'board'); } }
        if (tx) last = tx; } }
    if (made.length) { v11.say = made; notes.push(`the board as the hall sits: ${made.join('; ')} (the board's own clunk: teleStateAt().state.say)`); } }
  // v11 owner21 sound4: (zq) THE WRIST TAP (src/film/choice.js, the piece `decide`): the proctor's right forefinger on the back of its left wrist, three times
  //   (src/film/choicetime.js CHT.time.at: on the rig the fingertip is at its nearest to the wrist at exactly these instants): three small ticks, shell on shell
  //   (`ftap`, kind 'wrist': tools/sound/hs_v11b.py); and its two arms, up to make the sign and down again, by their motors (CHT.time.tap).
  { const x = Object.values(X).find(q => q && q.name === 'ch_time') || X.ch_time;
    if (V11 && x && inFilm(x.a, x.b).length) { const cm = await tryImport(['/src/film/choicetime.js']), TMt = cm && cm.m && cm.m.CHT && cm.m.CHT.time, isN = v => typeof v === 'number' && isFinite(v); let nT = 0, nS = 0;
      if (TMt && Array.isArray(TMt.at) && TMt.at.every(isN)) { const pr = ['overseer', 'overseer2', 'overseer3'].find(id => boneAt(id, 'LeftHand', x.a + TMt.at[0])) || 'overseer';
        TMt.at.forEach((s, k) => { const pg = x.a + s, p = boneAt(pr, 'LeftHand', pg), h = p ? hear(pg, p) : { gain: 0.6, pan: 0, dist: null };
          if (pushEv(pg, 'ftap', { who: 'overseer', kind: 'wrist', n: k + 1, of: TMt.at.length, gain: r3(Math.min(1, Math.max(0.7, h.gain))), pan: h.pan, ...(h.dist === null ? {} : { dist: h.dist }), scene: x.name, src: 'choicetime' })) { nT++; seen(x, pg, `the proctor taps its wrist (${k + 1} of ${TMt.at.length})`, 'ftap'); } });
        if (Array.isArray(TMt.tap) && TMt.tap.length >= 4 && TMt.tap.every(isN)) for (const [a, b, dir] of [[TMt.tap[0], TMt.tap[1], 1], [TMt.tap[2], TMt.tap[3], -1]]) if (b > a && pushEv(x.a + a, 'servo', { who: 'overseer', limb: 'armL', dur: r3(b - a), dir, gain: 0.2, scene: x.name, src: 'choicetime' })) { nS++; seen(x, x.a + a, dir > 0 ? "the proctor's forearm comes up to make the sign" : "the proctor's arms come down", 'servo'); }
        if (nT) { v11.wristTap = nT; notes.push(`the wrist tap: ${nT} ticks at ${TMt.at.map(s => r3(s)).join(', ')} s of '${x.name}' (film ${TMt.at.map(s => r3(filmTime(x.a + s) ?? -1)).join(', ')} s) and ${nS} moves of its arms, from src/film/choicetime.js CHT.time (at, tap)`); } }
      else notes.push("the wrist tap: src/film/choicetime.js gives no CHT.time.at: no tick is laid"); } }
  // v11 owner21 sound4: (zr) THE THREE PENS AT ONCE (src/film/partime.js, the piece `par`): three bands, each its own scene on its own story second (x.at), each
  //   sheet's ink running with its scene (story.js inkTime). Every stroke of each sheet in its band (film.sheets[id].strokes: the times the ink is drawn by) is a
  //   `pen` span at the instant the film shows it: strokes less than PEN_JOIN apart are one span (a strike and the letter beside it). The three sound together.
  { const PEN_JOIN = 0.03, PAN = [-0.3, 0, 0.3], made = {}; let k = 0;
    for (const x of Object.entries(X).filter(([, q]) => q && q.ch === 'par' && typeof q.who === 'string' && typeof q.at === 'number').map(([name, q]) => ({ name, ...q }))) { const pan = PAN[k++ % 3], sh = film && film.sheets && film.sheets[x.who], S = sh && Array.isArray(sh.strokes) ? sh.strokes.filter(q => q.t0 >= x.at - EPS && q.t1 <= x.at + (x.b - x.a) + EPS && q.t1 > q.t0).sort((p, q) => p.t0 - q.t0) : [];
      if (!V11 || filmTime(x.a + 1e-4) === null) continue; const G = []; for (const q of S) { const g = G[G.length - 1]; if (g && q.t0 - g.b < PEN_JOIN) g.b = Math.max(g.b, q.t1); else G.push({ a: q.t0, b: q.t1 }); }
      for (const g of G) { const pa = x.a + (g.a - x.at), pb = x.a + (g.b - x.at), f0 = filmTime(pa), f1 = filmTime(Math.min(pb, x.b - 1e-6)); if (f0 === null || f1 === null || f1 <= f0) continue;
        spans.push({ a: r4(f0), b: r4(f1), type: 'pen', gain: 0.5 /* (three pens at once: each at 1 / sqrt(3) of one pen's 0.8, so that the three together are one pen's energy; at 0.8 each the stem peaked at -2 dBFS) */, style: 'letter', who: x.who, pan, scene: x.name, src: 'sheet', page: [r4(pa), r4(pb)] }); made[x.who] = (made[x.who] || 0) + 1; if (made[x.who] === 1) seen(x, pa, `${x.who}'s pen comes down on its sheet (its band of the three)`, 'pen'); }
      if (!S.length) notes.push(`the three pens: film.sheets.${x.who} gives no strokes in '${x.name}': its pen is not heard`); }
    if (Object.keys(made).length) { v11.parPens = made; notes.push(`the three pens at once: ${Object.entries(made).map(([id, n]) => `${n} of ${id}`).join(', ')} \`pen\` spans, each stroke of each sheet at the instant its band shows it (film.sheets[id].strokes on the scene's own story clock)`); } }

  // ---- (s) the white the fall ends in (story.js X.white; src/film/endplan.js WHITE). The place itself is silent (PLACE_SPAN.white). The closing card comes up in it
  // after WHITE.hold frames, and the score's reprise, which the 'resolve' tone marks, begins there (as it did at the closing chart over the hall, which is no
  // longer in the cut). A film that still has that chart keeps its own tone, and this lays none.
  { const x = X.white; if (x && inFilm(x.a, x.b).length && !events.some(e => e.type === 'tone' && e.kind === 'resolve' && !e.memory)) { const ep = await tryImport(['/src/film/endplan.js']), W = ep && ep.m.WHITE, hold = W && typeof W.hold === 'number' ? W.hold / FPS : null;
      // (v11 r3: since the piece `end3` the first thing to come up in the white is THE SENTENCE, and the card follows it WHITE.quote frames later. The 'resolve' tone
      //  stays where it was, on the first thing that comes up: where the music goes from there is the composer's and the music editor's, who now have the marks below)
      const quoted = !!W && typeof W.quote === 'number' && W.quote > 0;
      if (hold !== null && hold < x.b - x.a) { if (pushEv(x.a + hold, 'tone', { kind: 'resolve', gain: 0.7, scene: x.name, src: 'endplan' })) { seen(x, x.a + hold, quoted ? 'the sentence comes up in the white (the closing card follows it)' : 'the closing card comes up in the white', 'tone'); notes.push(`the white: silent for its first ${r3(hold)} s; ${quoted ? `the sentence comes up in it there and the closing card ${r3(W.quote / FPS)} s later` : 'the closing card comes up in it there'}, and the score's 'resolve' tone is laid on it (src/film/endplan.js WHITE.hold)`); } }
      else notes.push("the white: src/film/endplan.js gives no WHITE.hold: the closing card has no 'resolve' tone, and the white is silent to the end"); } }
  // (v11 r3) what comes up in the white, as MARKS for the music (no sound: hs_v11c.MARKS). The music editor asked for them (lab/v11/music/CHECK_r2l.md: "nothing in
  // the white is cued yet"): `quote` (the sentence comes up; kind 'quote-out': its ink begins to go), `quoteby` (kind 'quote-by': its small line), `card` (the closing
  // card comes up), `lastline` (the card's last line), `inkout` (kind 'ink-out': the card's ink begins to go). From src/film/endplan.js WHITE, QUOTE, CARD.
  { const x = X.white; if (V11E && x && inFilm(x.a, x.b).length) { const ep = await tryImport(['/src/film/endplan.js']), W = ep && ep.m.WHITE, Q = ep && ep.m.QUOTE, K = ep && ep.m.CARD, made = [], isN = v => typeof v === 'number' && isFinite(v);
      const mk = (s, type, kind, what) => { if (isN(s) && s >= 0 && x.a + s < x.b - EPS && pushEv(x.a + s, type, { kind, scene: x.name, src: 'endplan' })) { made.push(`${kind} ${r3(s)} s`); seen(x, x.a + s, what, type); } };
      if (W && isN(W.hold) && isN(W.quote) && W.quote > 0 && Q) { const q0 = W.hold / FPS; mk(q0 + (isN(Q.in) ? Q.in : 0), 'quote', 'quote', 'the sentence comes up in the white'); if (isN(Q.byAt)) mk(q0 + Q.byAt, 'quoteby', 'quote-by', "the sentence's small line comes up"); if (isN(Q.out)) mk(q0 + Q.out, 'quote', 'quote-out', "the sentence's ink begins to go"); }
      if (W && isN(W.hold) && K) { const c0 = (W.hold + (isN(W.quote) ? W.quote : 0)) / FPS; mk(c0 + (isN(K.head) ? K.head : 0), 'card', 'card', 'the closing card comes up'); if (Array.isArray(K.foot) && isN(K.foot[K.foot.length - 1])) mk(c0 + K.foot[K.foot.length - 1], 'lastline', 'lastline', "the card's last line comes up"); if (isN(K.out)) mk(c0 + K.out, 'inkout', 'ink-out', "the card's ink begins to go"); }
      if (made.length) notes.push(`the white: marks for the music (no sound): ${made.join(', ')} into the white (src/film/endplan.js WHITE, QUOTE, CARD)`); } }

  // ---- (q) figures that walk in step are one tread, not as many treads as there are figures: the footfalls of the heavy units (the overseers' in the hall, and every
  // footfall of a place) that fall within STEP_TOGETHER of one another are each scaled by 1 / sqrt(how many figures), so that their energy adds up to one tread's. (Two
  // overseers march the candidate out of the hall and along the gangway in step with it: laid at full level each, those treads were the loudest thing in the film and
  // what the limiter worked on most. v10 has one overseer: nothing changes there. The footfalls of THE COMING, which are levelled by their distance to the candidate
  // (`by`), are left as they are: there the overseer's step and that of a guard twenty metres behind it may fall together by chance, and its level must not dip.)
  { const STEP_TOGETHER = 0.06, hv = events.filter(e => (e.type === 'ostep' || e.type === 'pstep') && !e.memory && !e.by).sort((p, q) => p.t - q.t); let i = 0, n = 0;
    while (i < hv.length) { let j = i + 1; while (j < hv.length && hv[j].t - hv[i].t <= STEP_TOGETHER && hv[j].type === hv[i].type && (hv[j].room || '') === (hv[i].room || '')) j++;
      const figs = new Set(hv.slice(i, j).map(e => e.id || e.who || '?')).size;      // (two feet of ONE figure are two treads)
      if (figs > 1) { const k = 1 / Math.sqrt(figs); for (let m = i; m < j; m++) { hv[m].together = figs; hv[m].gain = r3((hv[m].gain ?? 1) * k); n++; } } i = j; }
    if (n) { v11.together = n; notes.push(`in step: ${n} footfalls of heavy units fall within ${STEP_TOGETHER * 1000} ms of another's and are each scaled by 1 / sqrt(how many figures tread together)`); } }

  // ---- what the mixer cannot read from the events alone ---------------------------------------------------------------------------------------------------------
  // sit: where the film reaches the story's "it is at its desk" (the score and the room's lamps turn on it): with the hall on its feet, the start of that event
  if (WIN.length) { const f = WIN.map(x => filmTime(x.a)).filter(v => v !== null); if (f.length) mix.anchors.sit = r4(Math.min(...f)); }
  // score_db, pulse_db: the fictional cut has no narrator and no captions, and its music is to stay under the picture (the director's brief: sparse, never ahead of
  // the picture): the score is this far under where v09 and v10 had it, everywhere but under the files (where it is one thin tone) and under the closing chart (where
  // it is all there is); the low pulse under the three submissions likewise. One place to change it.
  // events_db: with the music down, the room, the rain and the typing carry the film's loudness, and the mastering lifts everything to reach it: what is struck or
  // stepped (keys, pen, footsteps, chairs, hits, the horn, the stamps, the wave of the hall sitting) is held this far back so that it stands where v10 had it.
  if (GUI || WIN.length) { mix.score_db = -8; mix.pulse_db = -3; mix.events_db = -3; }

  if (debug && hero && WALK.length) { const a = WALK[Math.min(1, WALK.length - 1)][0], b = WALK[WALK.length - 1][1], raw = (debug.feet.heroWalk = {}), tsw = gridDt(a, b, FEET_DT); debug.heroSteps = footfalls(tsw, feetOf(hero.rig, t => { hero.update(t, directionAt('glm54', t, film)); }, tsw), raw).map(s => ({ t: r4(s.t), foot: s.foot, kind: s.kind }));
    debug.heroCued = story.filter(e => e.type === 'step' && isHero(e) && e.t >= a && e.t <= b).map(e => e.t); }
  for (const sc of scenes) sc.cues = [...new Set([...events.filter(e => e.scene === sc.name).map(e => e.type), ...spans.filter(s => s.scene === sc.name && !s.inherit && !PLACE_SPAN[sc.place]).map(s => s.type), ...spans.filter(s => s.scene === sc.name && s.type === 'door').map(s => s.type)])].sort();
  events.sort((p, q) => p.t - q.t); spans.sort((p, q) => p.a - q.a || (p.type < q.type ? -1 : p.type > q.type ? 1 : 0)); picture.sort((p, q) => (p.t ?? 1e9) - (q.t ?? 1e9));
  const shots = []; for (const s of SHOTS) for (const p of inFilm(s.a, s.b)) shots.push({ name: s.name, a: p.a, b: p.b, page: [r4(p.pa), r4(p.pb)] }); shots.sort((p, q) => p.a - q.a);
  const sheetOut = { _about: "Halden sound cues in FILM time (src/film/cues.js filmCues(): the page's sheet cut by story.js EDL, plus the cues of the scenes outside the story clock).",
    duration: FILM_DURATION, fps: FPS, edl: STRETCH.map(s => [s.a, s.b, r4(s.f)]), events, spans, scenes, shots, picture, dropped, notes,
    // every footfall found on the rigs (page time; t = film time, null when that instant is not in the film), and the measures the contacts were read with
    walks: walks.sort((p, q) => p.page - q.page), contacts: { STEP, SEEN, feet_hz: Math.round(1 / FEET_DT) },
    // the page's own sheet, as it was read (page time): tools/sound/check_v10.py checks (a), (b) and (c) against it on every build
    page: { duration: base.duration, events: base.events, spans: base.spans } };
  // v11: `mix` = what the mixer cannot read from the events alone (tools/sound/hs_core.py load_cues, anchors): anchors.sit = the film time at which the story is at
  // "it is at its desk"; anchors.cut, anchors.mh = where the music of the files is cut (DECLINED); heartbeat false = no heartbeat under the files.
  // `v11` = what this module found for the fictional cut, for whoever reads the sheet. Neither is written for a film that has none of it.
  if (Object.keys(mix.anchors).length || mix.heartbeat !== undefined || mix.score_db !== undefined) sheetOut.mix = mix;
  if (Object.keys(v11).some(k => k !== 'voiceWhy')) sheetOut.v11 = v11;
  if (debug) sheetOut.debug = debug;
  return sheetOut;
}

/** The sheet of the film on this page (the film must be built: window.film and window.__film, as index.html sets them). */
export async function sheet(opts = {}) { await window.__film.ready; return filmCues(window.film, await window.__film.cues(), opts); }
