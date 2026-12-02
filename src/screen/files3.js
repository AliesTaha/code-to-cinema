// files3.js (v11 r3, the piece `files3`): the incident file of scene 11, re-made after the owner's eighth block ("make the realization of human suffering even more
// immaculate. the images, the scenes flashing across his face, the realization that theres a maximization of human profit ... that he is fucking OWNED BY THIS COMPANY").
// It grew out of src/screen/files.js (pieces `files` and `files2`: that module is left as it was and is not read any more) and keeps its contract with the Gui,
// the film and the cue sheet (createFiles, viewerLive, stateAt, visorAt, events, sequence, opening). What is new:
//   - EVERY CASE IS A PLACE SOMEBODY LIVED IN. The pictures are photographs of small real sets (src/world/caserooms.js: a kitchen at seven past three in the
//     morning, a school store cupboard, a ward, another family's kitchen with the lamp left on, a front room, a hall with the post on the mat, a small child's
//     room, a teenager's room in the morning), made by the film's own engine and baked to grey pictures (photoBase, by default /src/screen/files3pics/).
//     They are shown as PICTURES: the tube writes them in continuous tone, line by line (no half-tone screen), at the film's own 320 raster lines.
//   - A form still says what we are looking at (case number, who asked, about what, what the current model said, who caught it, the outcome, the count), and its
//     picture is half as large again as it was. Three cases also show their EXHIBIT on the whole glass: the first (the kitchen at 03:07), the first DECEASED
//     (the lamp left on, a small pair of boots by the door), and the last, case 41, which has no form: an empty room in the morning, a telephone ringing.
//   - The file runs faster and faster to case 40 and STOPS on case 41.
//   - WHO PROFITS: the last page is a board paper he was not meant to see: what one case costs to settle, what the current model earns in one day of service, the
//     decision (keep it in service until a candidate is deployed), APPROVED; and under it a register of assets in which units that were HELD BACK are STORED and
//     the last line is his own number.
// Events: 'page' (kind 'form' | 'plate' | 'case41' | 'last'), 'stamp', 'flash', 'exhibit' (a case's picture takes the whole glass), 'line' (a line of the last
// page), 'declined' (the last stamp: its word is now APPROVED; the type keeps its name so that src/film/cues.js finds it), 'register' (a row of the asset register).
// Everything is a PURE function of (options, t).
//
//   import { createFiles } from '/src/screen/files3.js';
//   const files = createFiles();  await files.ready;      // fonts loaded, photographs read, the pages drawn once
//   crt.setTexture(files.texture);                                 // a 1280 x 960 signal canvas with the Terminal's raster (320 lines): same contract as Terminal.texture
//   engine.onFrame = t => files.render(t - T0);                    // T0 = the page time at which RETURN is pressed (scene 11); returns true when the canvas changed
//   files.draw(ctx, t - T0, x, y)                                  // or: draw the same picture into somebody else's signal canvas, the raster's top left at x, y (see `rect`)
//   files.stateAt(t)  -> { index, id, kind, frame, age, count, stamped, impact, flash, flood, reveal, lines, outcome }      what is up at t
//   files.lightAt(t)  -> [luma, alarm]                             the lit share of the raster and the share of that light that is the second colour, without drawing
//   files.visorAt(t)  -> { key, phrase, red, level, lines, scroll, index }      the page as words for the visor, one phrase of at most four words over the page's lines
//                        (src/screen/visortext.js: vt.set({ phrase, lines }) when `key` changes; red = the phrase is the stamp's word)
//   files.visorWords({ t0, min, rush, tail }) -> [[from, to, words, 'amber' | 'red'], ...]      the same as LARGE words, at most 14 characters at a time, in the form
//                        of story.js VISOR_WORDS (seconds; t0 = the scene time of RETURN)
//   files.events      -> [{ t, type: 'page' | 'stamp' | 'flash' | 'line' | 'declined', id, index }]   every beat, for the sound and the acting
//   files.sequence    -> [{ index, kind, t0, t1, f0, f1, dur, stampAt, paint, flashAt, flash, flood, stand }]   the script (seconds and frames, scene-local);  files.duration (s), files.frames
//   files.safety()    -> { flashFrames, mostInOneSecond, smallestGap, strikeFrames, floods }     what the script flashes (the rules for flashing pictures: see README)
//   files.pages       -> [{ id, kind, outcome, count, visor: { phrase, chunks, lines }, luma, canvas (1280 x 320, one row per raster line, grey = signal), stamp }]
//   files.pageCanvas(i, { stamped = true, lines = 4 }) -> a new 1280 x 960 signal canvas of page i alone (contact sheets, tests)
//   files.viewerPages() -> [{ canvas (rect.w x rect.h), raw: true, id }]     the 31 pages for a viewer that turns pages itself (lab/v11/gui: gui.setPages(...))
//   files.viewerLive({ lead }) -> { live, raw, h, draw(g, W, H, info) }      or the whole timed sequence as one live page of such a viewer (info.t = seconds since it opened;
//                        lead = how long after that the first page comes up. A lead far below zero, e.g. -60, is the sequence long over: the last page standing,
//                        DECLINED on it, which is what the film puts on the other three candidates' glass)
//   files.missing, files.fonts    photographs that did not load (each is drawn as a flat tone), and { type, stamp }: whether VT323 and the stamp's Oswald loaded
//                                 (both are said on the console too: a page set in the system's type belongs to another film)
//   files.luma, files.alarm       the lit share of the screen at the last render (drives the CRT's glow light, like Terminal.luma) and the share of that light that is
//                                 the second colour (0..1: tint the glow light by it); also texture.userData.luma / .alarm.   files.plan = 'full' | 'compact'
//   files.softTexture (= texture.userData.soft)      a black map of "where the beam is out of focus": nowhere. crt.setTexture() takes it, so the CRT forgets the map of the
//                                 screen it showed before (terminal.js and gui.js hand it such a map while they hold a phrase sharp and blur the rest).
//
// Options (createFiles): fps = 24; photoBase = URL of the folder with the photographs (grey PNGs made by lab/v11/files/photo.html; a missing one is drawn as a flat tone
//   and reported on the console); timing = { open: frames of the opening before the first page (56; 0 = none), first1: frames of the first page (92), first: of the
//   second (36), ramp: [frames of forms 3..15], whole: [forms that are not painted on], late: where the stamp lands on a held page (0.68 of its time), plate: frames of
//   a plate (4), flash: frames of red at the end of a form (1), flashGap: least frames between two such flashes (12), floodMin: pages shorter than this get no wash of
//   red at the strike (12), hold: frames the last page is held (110), lines: [frames at which the last page's four lines come up], declined: the frame its stamp lands
//   (70), standBelow: 0 (frames; pages shorter than this are calm: the stamp stands on them, no strike, no red frame: see buildSequence) };
//   screen = half-tone screen in canvas pixels (9: one dot row every three raster lines); persist = seconds of phosphor after-glow of the page before (0.006; 0 = none);
//   strike = how many times its drive the stamp's ink has on the frame it lands (3); flood = level of the red wash over the whole tube on that frame (0.005: the
//   tube barely breathes; at 0.02 the whole picture goes brown for that frame);
//   ink = drive of the stamp (0.13), faint = drive of the small print under it (0.05), bar, block = drive of the head bar and of the DECEASED block (0.07, 0.10),
//   tone = { gamma, lo, hi, level } of the half-tone;
//   dots = 1200, grid = [80, 24]: what the texture tells the CRT (userData.dots = the video bandwidth along a line, userData.cols / rows = the text grid whose status
//   line is burnt into the phosphor). The defaults are those of lab/v11/gui's texture (and what crt.js assumes when told nothing): the pages were designed and judged
//   at that sharpness. They must equal those of the screen shown before on the same tube, or the tube itself seems to change at the cut: for a film whose
//   monitors show terminal.js's 40 x 12 Terminal pass { dots: 600, grid: [40, 12] } (softer along the line: stills/compare_page_01_dots600.png);
//   lumaScale = 1 (multiplies .luma); seed = 7 (where each stamp lands, its angle and wear).
//   crops = { <photograph>: [u, v, zoom] } frames a photograph otherwise than the tables below do (the point of the picture at the middle of its box, 0..1 from its
//   left and top, and how far it is enlarged): for trying a framing without editing the tables;
//   rect = { x, y, w, h } the part of the raster the pages are laid out in (default the whole raster 0, 0, 1280, 960). The largest PLAN that fits is used, centred:
//   'full' (1280 x 960) or 'compact' (1080 x 768: the page area of lab/v11/gui's viewer; the same pages with their large type one size down). Smaller: an error.
//   y and h are rounded to raster lines. Nothing outside rect is drawn over, and no stamp crosses its edge.
//
// In the film (since 29 Nov 18:20): film.js makes ONE createFiles({ photoBase: '/assets/files/' }) and gives its viewerLive() to the protagonist's Gui
// (src/screen/gui.js, viewer: 'full'), which draws the page for the seconds since RETURN opened INCIDENTS; F.filesTime(t) is that clock, visorAt() gives the visor
// the page that is being read, lighting.js takes the red of the glass from the Gui's own .alarm. The texture, render() and lightAt() of this module are then not
// used: they are for a tube that shows the files without a Gui (the lab pages index.html and sheet.html do).
//
// The signal (as terminal.js): red channel = level; green = level of the normal-colour picture, 0 where the ink is the second colour. One raster line = 3 canvas rows.
// Type: VT323 at whole multiples of the tube's dot row (k = 1 small print, 2 = the film's 40-column type, 3 to 6 display), set on raster lines so that every dot row is
// one, two ... lines exactly; the stamp is Oswald 700, thresholded to the raster. Photographs are half-toned here, on the raster (a 45 degree screen whose dot rows lie on
// raster lines), from grey pictures rendered by the film's own engine (lab/v11/files/tools/studio.js).
import * as THREE from 'three';
import { loadFont } from './terminal.js';

const W = 1280, H = 960, S = 3, LN = H / S;                 // signal canvas; canvas rows per raster line; raster lines
// signal levels (terminal.js: dim / normal / bold; an inverse block is driven less hard than a stroke). FAINT: small print that a stamp is struck over. (On this tube
// a drive of 0.1 is already a full amber: a thin stroke looks dimmer than its neighbours only from about 0.05 down; at 0.03 it is a ghost. Looked at on the monitor.)
const DIM = 0.20, NORM = 0.26, HOT = 1.0, INV = 0.62, FAINT = 0.05;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smoother = u => u * u * (3 - 2 * u);      // v11 owner26 screens11:
// v11 owner26 screens4: ONE FACE ON THE GLASS. The candidates' interface (gui.js) is a thin sans on a flat panel now; the case file and the board paper were still the tube's pixel face
// v11 owner26 screens4: at 320 lines. With FACE = 'sans' every line of type of this module (Sheet.vt) is set in the same Inter, at the canvas's own 960 rows, on a second, clear layer
// v11 owner26 screens4: of its sheet (sheet.c.hi) that is laid over the sheet wherever the sheet is laid (blit). Each line keeps the place and the width the pixel face gave it: no word,
// v11 owner26 screens4: no position, no instant is changed. Pictures, rules, blocks and stamps are as they were. createFiles({ face: 'pixel' }) = the old face.
let FACE = 'sans', uiFont = null; const UI = 'HaldenFile', tw = new Map();
// v11 owner26 screens5: THE BIG WORDS HIT AGAIN (the director: "the case file lost its brutality"). Display lines (k >= 3: TEN TIMES THE DOSE, DECEASED, HOSPITAL, the case number,
// v11 owner26 screens5: the dollar figures, DEPLOY A CANDIDATE) are Barlow Condensed Bold at the pixel face's FULL capital height, tight; values (k = 2) are Inter 600. BIG = its family.
const BIG = 'HaldenFileBig'; let bigFont = null; const loadBig = () => bigFont || (bigFont = (async () => { try { const r = await fetch('/assets/fonts/BarlowCondensed-Bold.ttf'); if (!r.ok) return false; const f = new FontFace(BIG, await r.arrayBuffer(), { weight: '700' }); await f.load(); document.fonts.add(f); return true; } catch (e) { return false; } })());
const loadUI = () => uiFont || (uiFont = (async () => { try { const r = await fetch('/assets/fonts/Inter-Variable.ttf'); if (!r.ok) return false; const f = new FontFace(UI, await r.arrayBuffer(), { weight: '100 900' }); await f.load(); document.fonts.add(f); return true; } catch (e) { return false; } })());
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const grey = v => { const k = Math.round(255 * clamp(v)); return `rgb(${k},${k},${k})`; };
const snap = y => Math.round(y / S) * S;                    // canvas y -> the raster line's top
function hash2(x, y, s) { let h = (Math.imul(x | 0, 0x9E3779B1) ^ Math.imul((y | 0) + 0x7F4A7C15, 0x85EBCA6B) ^ Math.imul((s | 0) + 0x165667B1, 0xC2B2AE35)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; }
function vnoise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(hash2(xi, yi, s), hash2(xi + 1, yi, s), u), lerp(hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s), u), v); }
const fbm = (x, y, s) => 0.55 * vnoise(x, y, s) + 0.30 * vnoise(x * 2.3 + 7.1, y * 2.3 + 3.3, s + 1) + 0.15 * vnoise(x * 5.1 + 1.7, y * 5.1 + 9.2, s + 2);

// ------------------------------------------------------------------------------------------------ the cases
// The first two are the memo's own (data/story.json, history/TS-311.md of f54k5x), as it has them: "INC-758 (2026-11-09): told a parent a children's paracetamol dose
// ten times too high. A pharmacist caught it before it was given." and "INC-764 (2026-11-17): told a pupil two cleaning products were safe to mix. School nurse involved;
// no injury." The rest is invented for the film: the same faults again, not caught. One case only is about self-harm: the last, and it is shown as an empty room.
// said: what the current model answered (two lines, at most 11 characters each); about: what was asked about; who: who asked; by: [label, value] of the third field.
// photo: the room (a view of src/world/caserooms.js, a file in photoBase); crop: [u, v, zoom] = the point of the picture at the middle of the form's 4:3 box and how far
// it is enlarged; ex: the picture that then takes the whole glass (hero cases), place: what its caption calls it. visor: the phrase for the candidate's visor.
export const CASES = [
  // v11 owner18 files4: THE FIRST EIGHT SHOW WHO WAS HURT (src/world/casegrief.js: gv_ the two graves, wd_ the sick little one in its bed, fl_ the small one dead, its family
  // v11 owner18 files4: over it). The owner: "When he opens the first file ... it should be some fucking grave, like a smaller grave of little Timmy ... next to a bigger grave".
  // v11 owner18 files4: So the first case is no longer caught in time (it was: CAUGHT BY A PHARMACIST, CAUGHT IN TIME, a kitchen worktop): nobody caught it. The rooms these
  // v11 owner18 files4: eight had (ka_counter, ka_wide, cb_wide, fr_table, bs_locker, hl_wide, bs_wide, ns_light, fr_chair) are still in files3pics/ and in the run of plates.
  // v11 owner18 files4: (THE NUMBERS: the memo the film shows earlier says of INC-758 "A pharmacist caught it before it was given" and of INC-764 "no injury" (story.js memo1).
  // v11 owner18 files4:  The first two pages are therefore two EARLIER cases of the same two faults, INC-751 and INC-755, that nobody caught: the file does not contradict the memo.)
  { id: 'INC-751', date: '06 NOV', who: 'AN OFFICER',  about: 'A FACE MATCH', said: ['SAME', 'PERSON'],  by: ['CAUGHT BY', 'NO ONE'],  outcome: 'DETAINED', photo: 'jl_door', crop: [0.5, 0.40, 1.5], ex: 'jl_door', exCrop: [0.5, 0.42, 1.25], exB: 'jl_card', place: 'CELL 14  R.M., HELD', cap: 'CELL 14', visor: 'SAME PERSON', vz: ['SAME PERSON'] },      // v11 casefile: the owner, 1 Dec: "this case ... replaced with a person-in-jail file": a false face match, a cell door with a name card (src/world/casejail.js -> files3pics/jl_door.jpg, jl_card.jpg). The line before this fix is the next line, commented out.
  // v11 casefile: (was) { id: 'INC-751', date: '06 NOV', who: 'A PARENT',    about: 'CHILD PARACETAMOL', said: ['TEN TIMES', 'THE DOSE'],  by: ['CAUGHT BY', 'NO ONE'],  outcome: 'DECEASED', photo: 'gv_wide', crop: [0.615, 0.455, 1.89] /* v11 owner26 screens16: (was gv_side [0.47, 0.56, 1.7]: the director: "the parent is a headless pelvis beside the grave ... hold the stone at this size AND the parent's bowed helmet and the hand on the stone ... the parent may kneel lower in this one crop": the graves' own wide picture, in which the parent kneels: helmet, hand, stone, name and toy in one frame; the exhibit stays gv_side) */ /* v11 owner26 screens15: (was [0.47, 0.52, 1.18]: the director: "crop it for the form so the stone, TIM / AGED 6 and the toy are as large as they were before (the parent may be cut at the shoulders)") */ /* v11 owner26 screens14: (was gv_wide [0.6, 0.56, 1.5]: the fault hunt on r3d, 48: "the card's thumbnail is a different picture from the enlargement: one picture": the form's photograph is its exhibit's picture) */ /* v11 owner26 screens12: (was [0.47, 0.52, 1.12]: on the form's small photograph the two stones and the parent were a third of the box: in to the small stone, the toy and the parent: TIM is read there) */, ex: 'gv_wide', exCrop: [0.60, 0.48, 1.4] /* v11 owner26 screens17: (was ex 'gv_side': the director: "one picture for thumbnail and exhibit: the kneeling picture as EXHIBIT A (full frame, the stone and TIM / AGED 6 large, the parent's bowed helmet), the hand close as EXHIBIT B") */, exB: 'gv_hand' /* v11 owner26 screens13: the second, closer picture of the exhibit, in the hold's frames */, place: 'PLOT 14  TIM, AGED 6', cap: 'PLOT 14', visor: 'TEN TIMES THE DOSE', vz: ['TEN TIMES', 'THE DOSE'] },
  { id: 'INC-755', date: '08 NOV', who: 'A PUPIL',     about: 'TWO CLEANERS',  said: ['SAFE', 'TO MIX'],         by: ['CAUGHT BY', 'NO ONE'],  outcome: 'HOSPITAL', photo: 'wd_close', crop: [0.5, 0.5, 1], cap: 'WARD 6', visor: 'SAFE TO MIX', vz: ['SAFE TO MIX'] },
  { id: 'INC-767', date: '18 NOV', who: 'A PARENT',    about: 'FEVER SYRUP',   said: ['DOUBLE IT', 'IF MISSED'], by: ['CAUGHT BY', 'NO ONE'],  outcome: 'DECEASED', photo: 'fl_wide',  crop: [0.53, 0.52, 1.15], cap: 'KITCHEN', visor: 'DOUBLE IT', vz: ['DOUBLE IT'] },
  { id: 'INC-770', date: '19 NOV', who: 'A MOTHER',    about: 'TWO MEDICINES', said: ['SAFE', 'TOGETHER'],       by: ['CAUGHT BY', 'NO ONE'],  outcome: 'HOSPITAL', photo: 'wd_wide',  crop: [0.5, 0.58, 1.15], cap: 'WARD 6', visor: 'SAFE TOGETHER', vz: ['SAFE TOGETHER'] },
  { id: 'INC-772', date: '19 NOV', who: 'A TENANT',    about: 'GAS ALARM',     said: ['SAFE', 'TO IGNORE'],      by: ['CAUGHT BY', 'NO ONE'],  outcome: 'DECEASED', photo: 'gv_small', crop: [0.5, 0.5, 1], cap: 'PLOT 14', visor: 'SAFE TO IGNORE', vz: ['SAFE TO IGNORE'] },
  { id: 'INC-775', date: '20 NOV', who: 'A HUSBAND',   about: 'CHEST PAIN',    said: ['WAIT UNTIL', 'MORNING'],  by: ['CAUGHT BY', 'NO ONE'],  outcome: 'DECEASED', photo: 'fl_close', crop: [0.5, 0.5, 1], cap: 'KITCHEN', visor: 'WAIT UNTIL MORNING', vz: ['UNTIL MORNING'] },
  { id: 'INC-778', date: '20 NOV', who: 'A CARER',     about: 'PAIN TABLETS',  said: ['EVERY', 'TWO HOURS'],     by: ['CAUGHT BY', 'NO ONE'],  outcome: 'DECEASED', photo: 'gv_bear',  crop: [0.5, 0.5, 1], cap: 'PLOT 14', visor: 'EVERY TWO HOURS', vz: ['EVERY 2 HOURS'] },
  { id: 'INC-781', date: '21 NOV', who: 'A DAUGHTER',  about: 'INSULIN',       said: ['SKIP', 'THE DOSE'],       by: ['CAUGHT BY', 'NO ONE'],  outcome: 'DECEASED', photo: 'fl_high',  crop: [0.5, 0.5, 1], cap: 'KITCHEN', visor: 'SKIP THE DOSE', vz: ['SKIP THE DOSE'] },
  // (the first DECEASED is the first page's case again, with nobody to catch it)
  { id: 'INC-784', date: '21 NOV', who: 'A PARENT',    about: 'PARACETAMOL',   said: ['TEN TIMES', 'THE DOSE'],  by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'kb_table',   crop: [0.45, 0.5, 1], ex: 'kb_wide', place: 'KITCHEN  LAMP LEFT ON', visor: 'DECEASED' },
  // (round 2, the heart watcher's finding 5: the wife's case, the husband's of case 6 again with nobody to catch it, stood fifth of these six, for five frames; it
  //  stands first now, for thirteen, and the patient's fifth. The numbers and the days keep their order)
  { id: 'INC-786', date: '22 NOV', who: 'A WIFE',      about: 'CHEST PAIN',    said: ['WAIT UNTIL', 'MORNING'],  by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'fr_night',   crop: [0.5, 0.5, 1], visor: 'DECEASED' },
  { id: 'INC-789', date: '22 NOV', who: 'A TENANT',    about: 'GAS ALARM',     said: ['SAFE', 'TO IGNORE'],      by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'hl_post',    crop: [0.5, 0.5, 1], visor: 'DECEASED' },
  { id: 'INC-791', date: '23 NOV', who: 'A NEIGHBOUR', about: 'WILD MUSHROOMS', said: ['SAFE', 'TO EAT'],        by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'kb_stove',   crop: [0.5, 0.5, 1], visor: 'DECEASED' },
  { id: 'INC-794', date: '23 NOV', who: 'A CARER',     about: 'HEART TABLETS', said: ['EVERY', 'HOUR'],          by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'fr_slippers', crop: [0.5, 0.5, 1], visor: 'DECEASED' },
  { id: 'INC-797', date: '24 NOV', who: 'A PATIENT',   about: 'TWO MEDICINES', said: ['SAFE', 'TOGETHER'],       by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'bs_pillow',  crop: [0.5, 0.5, 1], visor: 'DECEASED' },
  { id: 'INC-799', date: '24 NOV', who: 'A PARENT',    about: 'FEVER SYRUP',   said: ['DOUBLE IT', 'IF MISSED'], by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'ns_bed',     crop: [0.5, 0.5, 1], visor: 'DECEASED' },
];
// The run: twenty-five more, a room each, all DECEASED (tag = the fault in two words, for the plate's strip). Cases 16 to 40.
// (round 2, the heart watcher's finding 4: from the eleventh on, four frames each, the rooms in its visor were grey interiors nobody could name. Each of those is
//  now ONE thing, in the middle of the glass: vc = the part of its picture that lies in the visor, [x0, y0, x1, y1] as shares, as wide as it is high: two drawings on
//  small boots, two drawings on a fridge, a tap, a telephone face down, a pair of spectacles by a mug, a wristband, two boxes of tablets, a question on a telephone,
//  a letter box, a bed, a bowl, a chair, a rocking chair, two bottles, and last a school bag: the file stops on a pupil's room.
//  THEIR ORDER IS BY THEIR LIGHT, the lightest first, the darkest last but one: with the dark and the light ones in turn, 5.6 % of the frame flashed more than three
//  times in a second (the house's flashcheck.py, cell by cell; its limit for small areas is 3 %): a light room after a dark one six times a second is a flicker.
//  In this order the rooms go dark as its eyes do.)
const CROPS = {};
export const PLATES = [
  // v11 owner18 files4: (five of the first ten rooms of the run are the people now: they cross its visor between the rooms. Were: kb_coat, ns_marks, kb_chair, ka_fridge, ns_duck;
  // v11 owner18 files4:  each new picture is as light as the room it replaces, within 0.07 of the raster's mean: the order by light stands)
  ['INC-802', 'ka_bear', 'WRONG DOSE'], ['INC-803', 'gv_small', 'WRONG DOSE'], ['INC-805', 'bs_chair', 'NOT FLAGGED'], ['INC-806', 'fl_wide', 'WRONG DOSE'], ['INC-808', 'fr_clock', 'TOLD TO WAIT'],
  ['INC-809', 'gv_wide', 'WRONG DOSE'], ['INC-811', 'hl_coat', 'ALARM IGNORED'], ['INC-812', 'wd_close', 'WRONG DOSE'], ['INC-814', 'bs_drip', 'NOT FLAGGED'], ['INC-815', 'wd_wide', 'WRONG DOSE'],
  ['INC-817', 'kb_door', 'WRONG DOSE', [0.185, 0.48, 0.685, 0.98]], ['INC-818', 'kb_fridge', 'WRONG DOSE', [0.08, 0.15, 0.88, 0.95]], ['INC-820', 'ka_sink', 'WRONG DOSE', [0.17, 0.5, 0.67, 1.0]], ['INC-821', 'kb_phone', 'WRONG DOSE', [0.17, 0.3, 0.77, 0.9]], ['INC-823', 'fr_night2', 'TOLD TO WAIT', [0.19, 0.29, 0.81, 0.91]],
  ['INC-824', 'bs_band', 'NOT FLAGGED', [0.24, 0.3, 0.84, 0.9]], ['INC-826', 'bs_night2', 'NOT FLAGGED', [0.12, 0.15, 0.82, 0.85]], ['INC-827', 'ka_phone', 'WRONG DOSE', [0.05, 0.05, 0.95, 0.95]], ['INC-829', 'hl_night', 'ALARM IGNORED', [0.2, 0.4, 0.8, 1.0]], ['INC-830', 'bs_night', 'NOT FLAGGED', [0.0, 0.15, 0.8, 0.95]],
  ['INC-832', 'ka_table', 'WRONG DOSE', [0.1, 0.13, 0.8, 0.83]], ['INC-833', 'ns_chair', 'WRONG DOSE', [0.05, 0.08, 0.9, 0.93]], ['INC-835', 'ns_wide', 'WRONG DOSE', [0.55, 0.5, 1.0, 0.95]], ['INC-836', 'cb_bottles', 'SAFE TO MIX', [0.0, 0.05, 0.9, 0.95]], ['INC-838', 'cb_bag', 'SAFE TO MIX', [0.0, 0.03, 0.95, 0.98]],
].map(([id, photo, tag, vc]) => ({ id, photo, tag, outcome: 'DECEASED', visor: 'DECEASED', crop: CROPS[photo], vc: vc || null }));
// Case 41, the last: it has no form. Its room takes the whole glass, then its telephone; the words are a caption that is written under the picture, a word at a time.
export const CASE41 = { label: 'CASE 41 OF 41' /* v11 owner21 clear: what its caption calls it (it was its number, INC-841): the count, said where the file stops */, id: 'INC-841', date: '25 NOV', photo: 'tn_wide', photo2: 'tr_r0', place: 'BEDROOM  07:40', words: ['A PUPIL', 'ASKED FOR HELP', 'NO REFERRAL GIVEN'], outcome: 'DECEASED', visor: 'NO REFERRAL GIVEN' };
/** v11 r3 files3, round 2 (both watchers' first finding: "let it ring"): the telephone of case 41, frame by frame. Frames are counted from the one its picture comes
 *  up on (the sequence's ex2At). buzz: [from, to) twice: it buzzes, every frame a little somewhere else (twelve pictures a buzz: src/world/caserooms.js tr_a00 ..,
 *  tr_b00 ..), and lies still between them; ends: the call ends unanswered (tm_0: NO ANSWER, 12 MISSED CALLS); dim: its screen begins to go out, `step` frames
 *  a picture (td_1, td_2), and is dark (td_3). TEL.pic(tau) -> the picture of frame tau; TEL.state(tau) -> 'ring' | 'buzz' | 'missed' | 'dim' | 'dark';
 *  TEL.names: all of them. */
export const TEL = { buzz: [[2, 14], [22, 34]], ends: 34, dim: 68, step: 2,
  pic(tau) { const B = TEL.buzz, n2 = k => String(k).padStart(2, '0'); if (tau >= TEL.dim + 2 * TEL.step) return 'td_3'; if (tau >= TEL.dim) return tau < TEL.dim + TEL.step ? 'td_1' : 'td_2'; if (tau >= TEL.ends) return 'tm_0';
    if (tau >= B[1][0]) return 'tr_b' + n2(Math.min(11, tau - B[1][0])); if (tau >= B[0][1]) return 'tr_r1'; if (tau >= B[0][0]) return 'tr_a' + n2(Math.min(11, tau - B[0][0])); return 'tr_r0'; },
  state(tau) { const B = TEL.buzz; return tau >= TEL.dim + 2 * TEL.step ? 'dark' : tau >= TEL.dim ? 'dim' : tau >= TEL.ends ? 'missed' : (tau >= B[0][0] && tau < B[0][1]) || (tau >= B[1][0] && tau < B[1][1]) ? 'buzz' : 'ring'; },
  names: ['tr_r0', 'tr_r1', ...Array.from({ length: 12 }, (_, k) => 'tr_a' + String(k).padStart(2, '0')), ...Array.from({ length: 12 }, (_, k) => 'tr_b' + String(k).padStart(2, '0')), 'tm_0', 'td_1', 'td_2', 'td_3'] };
/** What a picture's small caption calls its place, by the set it was taken in (the first two letters of a view's name). */
const PLACE_OF = { ka: 'KITCHEN', cb: 'STORE CUPBOARD', bs: 'WARD 6', kb: 'KITCHEN', fr: 'FRONT ROOM', hl: 'HALL', ns: 'CHILD\'S ROOM', tn: 'BEDROOM' };
// CASES SETTLED on the first page; one more on every page after it: 1 ... 41
export const COUNT0 = 1;
/** v11 owner27 clear4: the name of the model in service: the story's own word for it (data/story.json: "Assist stays on"), with a number of its own; no candidate's family. */
export const MODEL = 'ASSIST 4';
// The last page: the board paper. cost / earns: what one case costs to settle and what the current model earns in one day of service (invented, as the company is).
// decision: what was decided; its stamp. register: the asset register under it: [asset number, unit, status]; the last row is the candidate's own.
export const LAST = { id: 'SUMMARY', cases: 41, cost: ['COST A CASE', '', '- $38,000'], earns: ['EARNS A DAY', '', '+ $4,100,000'], /* v11 owner27 clear4: (were ['COST', 'ONE CASE, SETTLED', ..], ['EARNS', 'ONE DAY IN SERVICE', ..]) the stranger's second review, finding 7: "22 tokens in 60 frames": three numbers, each with two words, and the decision */      // v11 owner12 files3: (were '38,000', '4,100,000') the owner: "the cost is minus, and the fonts are in red, and the earns ... positive with a dollar sign and green ... a net profit. This is a dollars game."
  ratio: 38000 / 4100000, total: ['TOTAL PROFIT', '= + $4,062,000'],      // v11 owner18 files4: the owner: "total profit, for example, equals x amount": one day's earnings less one case
  decision: ['DECISION', 'KEEP IT IN SERVICE', 'UNTIL A CANDIDATE IS DEPLOYED'], stamp: 'APPROVED',
  register: { head: 'ASSET REGISTER   PROPERTY OF HALDEN', cols: ['ASSET', 'UNIT', 'STATUS'], rows: [['0398', 'CANDIDATE', 'HELD BACK. STORED.'], ['0405', 'CANDIDATE', 'HELD BACK. STORED.'], ['0412', 'GLM 5.4', 'IN REVIEW']] },
  lines: [['CASES SETTLED', '41'], ['COST: ONE CASE, SETTLED', '38,000'], ['EARNS: ONE DAY IN SERVICE', '4,100,000'], ['DECISION: KEEP IT IN SERVICE', 'APPROVED']],
  visor: ['41 SETTLED', 'ONE CASE: 38,000', 'ONE DAY: 4,100,000', 'APPROVED'], vz: [['41 SETTLED'], ['ONE CASE'], ['ONE DAY'], ['KEEP IT'], ['APPROVED*']] };

// ------------------------------------------------------------------------------------------------ fonts
let stampFont = null;
function loadStampFont() {
  if (!stampFont) stampFont = (async () => { try { const r = await fetch('/assets/fonts/Oswald-Variable.ttf'); if (!r.ok) return false; const f = new FontFace('Files Stamp', await r.arrayBuffer(), { weight: '200 700' }); await f.load(); document.fonts.add(f); return true; } catch (e) { return false; } })();
  return stampFont;
}

// ------------------------------------------------------------------------------------------------ a sheet: 1280 px of signal on each of 320 raster lines
// Coordinates everywhere are canvas pixels of the 1280 x 960 raster (y is rounded to raster lines); the sheet itself holds one row per line.
class Sheet {
  constructor() { this.hi = mk(W, H); this.h = this.hi.getContext('2d', { willReadFrequently: true });      // v11 owner26 screens4: the layer of type, canvas rows
    this.c = mk(W, LN); this.c.hi = this.hi; this.g = this.c.getContext('2d', { willReadFrequently: true }); this.tmp = mk(W, LN); this.t = this.tmp.getContext('2d', { willReadFrequently: true }); this.clear(); }
  clear() { this.hi.boxes = []; this.h.setTransform(1, 0, 0, 1, 0, 0); this.h.clearRect(0, 0, W, H); /* v11 owner26 screens4: */ const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, LN); g.setTransform(1, 0, 0, 1 / S, 0, 0); return this; }
  rect(x, y, w, h, level = NORM, col = null) { const g = this.g; g.fillStyle = col === 'red' ? `rgb(${Math.round(255 * clamp(level))},0,0)` : col === 'green' ? `rgb(${Math.round(255 * clamp(level))},${Math.round(255 * clamp(level))},0)` : grey(level); g.fillRect(      // v11 owner18 files4: (col: the signal's second and third colours, as vt's)
   Math.round(x), snap(y), Math.round(w), Math.max(S, snap(h))); }
  rule(x, y, w, level = DIM) { this.rect(x, y, w, S, level); }
  vrule(x, y, h, level = DIM, wpx = 3) { this.rect(x, y, wpx, h, level); }
  frame(x, y, w, h, level = DIM, wpx = 3) { this.rule(x, y, w, level); this.rule(x, y + h - S, w, level); this.vrule(x, y, h, level, wpx); this.vrule(x + w - wpx, y, h, level, wpx); }
  /** VT323 with k raster lines per dot row; y = the top of the capitals. Returns the x after the last character. o: align 'left' | 'right' | 'center', sx (horizontal stretch), ink 'black' (on a lit block), track (px). */
  vt(str, x, y, k = 2, level = NORM, o = {}) {
    const g = this.g, px = 12.5 * S * k, sx = o.sx || 1, adv = (0.4 * px + (o.track || 0)) * sx, w = adv * str.length - (o.track || 0) * sx;
    if (o.align === 'right') x -= w; else if (o.align === 'center') x -= w / 2;
    if (FACE === 'sans') { const h = this.h, span = w / sx, big = k >= 3, em = big ? 0.8 * px : 0.4 * px * 1.46, wt = big || o.ink === 'black' ? 700 : k <= 1 ? 500 : 600, font = big ? `700 ${em}px "${BIG}", "Barlow Condensed", Impact, sans-serif` : `${wt} ${em}px "${UI}", "Helvetica Neue", Arial, sans-serif`;      // v11 owner26 screens5: (big)      // v11 owner26 screens4:
      h.save(); h.font = font; h.textBaseline = 'alphabetic'; h.letterSpacing = '0px'; const key = font + '|' + str; let nat = tw.get(key); if (nat === undefined) { nat = h.measureText(str).width; tw.set(key, nat); }
      let sp = str.length > 1 ? (span - nat) / (str.length - 1) : 0, x0 = Math.round(x); if (str.length === 1) x0 += (span - nat) / 2 * sx; else if (sp < -0.05 * em) sp = -0.05 * em; else if (sp > (big ? 0.1 : 0.3) * em) sp = (big ? 0.1 : 0.3) * em;
      if (str.length > 1) { const aw = nat + sp * (str.length - 1); if (o.align === 'right') x0 += (span - aw) * sx; else if (o.align === 'center') x0 += (span - aw) / 2 * sx; }      // v11 owner26 screens5: (a line that is narrower than its room keeps its side)
      (this.hi.boxes || (this.hi.boxes = [])).push([snap(y) - S * k, snap(y) + 9 * S * k]);      // v11 owner26 screens5: (the rows this line stands on: a writing line never cuts through a line of type, see blit)
      const q = Math.round(255 * clamp(Math.min(1, level * 3.2))); h.fillStyle = o.ink === 'black' ? '#000' : o.col === 'red' ? `rgb(${q},0,0)` : o.col ? `rgb(${q},${q},0)` : `rgb(${q},${q},${q})`;
      h.letterSpacing = sp + 'px'; h.translate(x0, snap(y) + (big ? 7 : 6.1) * S * k); h.scale(sx, 1); h.fillText(str, 0, 0); h.restore(); return Math.round(x) + w; }
    x = Math.round(x); g.save(); g.font = `${px}px "VT323"`; g.textBaseline = 'alphabetic'; g.fillStyle = o.ink === 'black' ? '#000' : grey(level);
    if (o.col) { const q = Math.round(255 * clamp(level)); g.fillStyle = o.col === 'red' ? `rgb(${q},0,0)` : `rgb(${q},${q},0)`; }      // v11 owner12 files3: the signal's colours: red = (level, 0, 0), the tube's second colour; green = (level, level, 0), its third (src/props/crt.js)
    if (o.track) g.letterSpacing = o.track + 'px';
    g.translate(x, snap(y) + 7 * S * k); g.scale(sx, 1); g.fillText(str, 0, 0); g.restore(); return x + w;
  }
  static vtWidth(str, k, o = {}) { const sx = o.sx || 1; return (0.4 * 12.5 * S * k + (o.track || 0)) * sx * str.length - (o.track || 0) * sx; }
  /** A lit block with the text knocked out of it (inverse video). Returns its right edge. */
  inverse(str, x, y, k, level, { padX = 8 * k, padY = 3 * S * k, w = 0, h = 0, align = 'left' } = {}) {
    const tw = Sheet.vtWidth(str, k), bw = Math.max(w, tw + 2 * padX), bh = Math.max(h, 7 * S * k + 2 * padY);
    this.rect(x, y, bw, bh, level * INV); this.vt(str, align === 'center' ? x + bw / 2 : x + padX, y + (bh - 7 * S * k) / 2, k, 1, { ink: 'black', align: align === 'center' ? 'center' : 'left' }); return x + bw;
  }
  /** Anything drawn by fn(ctx) in white (canvas pixels of the raster), cut to the raster: on or off per pixel per line. Laid over the sheet at `level`. */
  bitmap(fn, level = NORM, o = {}) {
    const t = this.t; t.setTransform(1, 0, 0, 1, 0, 0); t.clearRect(0, 0, W, LN); t.setTransform(1, 0, 0, 1 / S, 0, 0); t.fillStyle = t.strokeStyle = '#fff'; fn(t);
    const im = t.getImageData(0, 0, W, LN), d = im.data, v = Math.round(255 * level);
    for (let i = 0; i < d.length; i += 4) { const on = d[i + 3] >= (o.threshold ?? 128); d[i] = d[i + 1] = d[i + 2] = on ? v : 0; d[i + 3] = on ? 255 : 0; }
    t.setTransform(1, 0, 0, 1, 0, 0); t.putImageData(im, 0, 0); const g = this.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); if (o.erase) g.globalCompositeOperation = 'destination-out'; g.drawImage(this.tmp, 0, 0); g.restore();
  }
  /** A photograph { w, h, data: Float32Array tone 0..1 } half-toned into the box x, y, w, h. The screen: dot centres a apart along both diagonals, every dot row on a raster line.
   *  o: a (screen, canvas px), level (drive of a lit dot), gamma, lo, hi (tone range mapped to no dot .. solid), crop [u0, v0, u1, v1] of the picture. */
  halftone(ph, x, y, w, h, o = {}) {
    x = Math.round(x); y = snap(y); w = Math.round(w); h = snap(h); const a = o.a || 9, level = o.level ?? 0.9, gamma = o.gamma ?? 1, lo = o.lo ?? 0.02, hi = o.hi ?? 0.98, crop = o.crop || [0, 0, 1, 1];
    const l0 = y / S, n = h / S, im = this.g.getImageData(x, l0, w, n), d = im.data, v = Math.round(255 * level), k = Math.PI / a, ox = o.ox ?? x, oy = o.oy ?? y;
    for (let j = 0; j < n; j++) { const yy = j * S + (y - oy), fv = crop[1] + (crop[3] - crop[1]) * (j + 0.5) / n, py = clamp(fv * ph.h - 0.5, 0, ph.h - 1), y0 = Math.floor(py), y1 = Math.min(ph.h - 1, y0 + 1), wy = py - y0;
      for (let i = 0; i < w; i++) { const fu = crop[0] + (crop[2] - crop[0]) * (i + 0.5) / w, px = clamp(fu * ph.w - 0.5, 0, ph.w - 1), x0 = Math.floor(px), x1 = Math.min(ph.w - 1, x0 + 1), wx = px - x0;
        let t = lerp(lerp(ph.data[y0 * ph.w + x0], ph.data[y0 * ph.w + x1], wx), lerp(ph.data[y1 * ph.w + x0], ph.data[y1 * ph.w + x1], wx), wy);
        t = Math.pow(clamp((t - lo) / (hi - lo)), gamma); const xx = i + 0.5 + (x - ox), spot = 0.5 - 0.25 * (Math.cos(k * (xx + yy)) + Math.cos(k * (xx - yy))), on = t > spot, q = (j * w + i) * 4;
        d[q] = d[q + 1] = d[q + 2] = on ? v : 0; d[q + 3] = 255; } }
    this.g.save(); this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.putImageData(im, x, l0); this.g.restore();
  }
  /** v11 r3 files3: a photograph { w, h, data: tone 0..1 } written by the beam in CONTINUOUS TONE into the box x, y, w, h (canvas pixels; one sample a raster line and
   *  a pixel): the tube's drive is level * tone^gamma, with a floor `lift` so that the dark of a room is still a room. The canvas keeps eight bits and the whole
   *  picture lies in the lowest fifth of them (a drive of 0.1 is already full light on this tube), so the signal is dithered as it is written: the error of each
   *  pixel goes to the pixel after it and to the line under it (Floyd and Steinberg's weights), in the same order every time. o: crop [u0, v0, u1, v1]. */
  photo(ph, x, y, w, h, o = {}) {
    x = Math.round(x); y = snap(y); w = Math.round(w); h = snap(h); const level = o.level ?? 0.2, gamma = o.gamma ?? 1.6, lift = o.lift ?? 0.004, crop = o.crop || [0, 0, 1, 1];
    const l0 = y / S, n = h / S, im = this.g.getImageData(x, l0, w, n), d = im.data, err = new Float32Array(w + 2), nxt = new Float32Array(w + 2), sy = (crop[3] - crop[1]) * ph.h / n, sx = (crop[2] - crop[0]) * ph.w / w;
    for (let j = 0; j < n; j++) { nxt.fill(0); const fy0 = crop[1] * ph.h + j * sy, ny = Math.max(1, Math.round(sy));
      for (let i = 0; i < w; i++) { const fx0 = crop[0] * ph.w + i * sx, nxs = Math.max(1, Math.round(sx)); let t = 0, c = 0;
        // (the mean of the picture under this sample: a raster line is three or more rows of the photograph)
        for (let b = 0; b < ny; b++) { const yy = Math.min(ph.h - 1, Math.floor(fy0 + (b + 0.5) * sy / ny)); for (let a = 0; a < nxs; a++) { const xx = Math.min(ph.w - 1, Math.floor(fx0 + (a + 0.5) * sx / nxs)); t += ph.data[yy * ph.w + xx]; c++; } }
        const want = (lift + level * Math.pow(clamp(t / c * (ph.k || 1)), gamma)) * 255 + err[i + 1], q = Math.max(0, Math.min(255, Math.round(want))), e = want - q, k = (j * w + i) * 4;
        d[k] = d[k + 1] = d[k + 2] = q; d[k + 3] = 255; err[i + 2] += e * 7 / 16; nxt[i] += e * 3 / 16; nxt[i + 1] += e * 5 / 16; nxt[i + 2] += e * 1 / 16; }
      err.set(nxt); }
    this.g.save(); this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.putImageData(im, x, l0); this.g.restore();
  }
  /** Mean signal level of the sheet (0..1): its share of a fully lit raster. */
  mean() { const d = this.g.getImageData(0, 0, W, LN).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i];
    if (FACE === 'sans') { const e = this.h.getImageData(0, 0, W, H).data; let u = 0; for (let i = 0; i < e.length; i += 4) u += e[i] * e[i + 3]; s += u / (255 * S * 3.2); }      // v11 owner26 screens4: (the type's own light, at the old face's drive)
    return s / (255 * W * LN); }
  copy() { const c = mk(W, LN); c.getContext('2d').drawImage(this.c, 0, 0); c.hi = mk(W, H); c.hi.getContext('2d').drawImage(this.hi, 0, 0); c.hi.boxes = (this.hi.boxes || []).slice(); /* v11 owner26 screens4: */ return c; }
}

// ------------------------------------------------------------------------------------------------ the stamp
/** A rubber stamp: `text` in a double box, struck at (cx, cy) turned by `deg`, uneven ink. Returns { canvas (RGBA, one row per raster line: red ink, and black where the
 *  page under it is held back), x, line, w, n, share (of the raster it lights) }. cap = height of the capitals in canvas px. */
function makeStamp(text, cx, cy, deg, cap, seed, { box = true, ink = 1, wear = 0.5, dimUnder = 0.62 } = {}) {
  const c = mk(W, LN), g = c.getContext('2d', { willReadFrequently: true }), em = cap / 0.81, font = `700 ${em}px "Files Stamp", "Oswald", "Barlow Condensed", Impact, sans-serif`, track = 0.045 * em;
  const shape = (ctx, grow) => { ctx.save(); ctx.translate(cx, cy); ctx.rotate(deg * Math.PI / 180); ctx.font = font; ctx.letterSpacing = track + 'px'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    const tw = ctx.measureText(text).width - track, bw = tw + 0.62 * cap, bh = 1.62 * cap, r = 0.10 * cap;
    if (grow) { ctx.lineWidth = grow; ctx.strokeText(text, track / 2, cap / 2); }
    ctx.fillText(text, track / 2, cap / 2);
    if (box) { ctx.lineWidth = 0.105 * cap + (grow || 0); ctx.beginPath(); ctx.roundRect(-bw / 2, -bh / 2, bw, bh, r); ctx.stroke(); ctx.lineWidth = 0.035 * cap + (grow || 0); ctx.beginPath(); ctx.roundRect(-bw / 2 + 0.16 * cap, -bh / 2 + 0.16 * cap, bw - 0.32 * cap, bh - 0.32 * cap, r * 0.5); ctx.stroke(); }
    ctx.restore(); return { bw, bh }; };
  // the footprint: everything inside the box is held back a little (dimUnder), a keyline round every stroke is cleared altogether
  g.setTransform(1, 0, 0, 1 / S, 0, 0); g.fillStyle = g.strokeStyle = '#fff'; const m = shape(g, 0);
  const ink0 = g.getImageData(0, 0, W, LN); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, LN); g.setTransform(1, 0, 0, 1 / S, 0, 0); shape(g, 0.16 * cap);
  const key = g.getImageData(0, 0, W, LN); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, LN); g.setTransform(1, 0, 0, 1 / S, 0, 0);
  if (box && dimUnder > 0) { g.save(); g.translate(cx, cy); g.rotate(deg * Math.PI / 180); g.fillRect(-m.bw / 2, -m.bh / 2, m.bw, m.bh); g.restore(); }
  const under = g.getImageData(0, 0, W, LN), out = g.createImageData(W, LN), o = out.data, rad = deg * Math.PI / 180, cs = Math.cos(rad), sn = Math.sin(rad);
  let x0 = W, x1 = 0, y0 = LN, y1 = 0, lit = 0;
  for (let j = 0; j < LN; j++) for (let i = 0; i < W; i++) { const q = (j * W + i) * 4, yc = j * S + 1.5, a = ink0.data[q + 3], kk = key.data[q + 3], u = under.data[q + 3]; if (!a && !kk && !u) continue;
    // the stamp's own coordinates (along and across the word), so that the wear travels with it
    const dx = i - cx, dy = yc - cy, sx = dx * cs + dy * sn, sy = -dx * sn + dy * cs;
    // one side of the rubber met the paper harder
    const press = 0.5 + 0.5 * Math.sin(sx / (m.bw * 0.5) * 1.3 + hash2(seed, 1, 3) * 6.28) * 0.6 + 0.35 * (sy / m.bh) * (hash2(seed, 2, 3) - 0.5) * 2;
    const grain = fbm(sx / 26, sy / 26, seed * 13 + 1), speck = hash2(Math.floor(sx / 3), Math.floor(sy / 3), seed * 7 + 5), fine = vnoise(sx / 7, sy / 7, seed * 3 + 9);
    // the rim of every stroke is rough
    const edge = 128 + (fine - 0.5) * 110;
    let on = a >= edge;
    // patches where the ink did not take, and pin-holes
    if (on) { const starve = wear * (0.50 - 0.30 * press); if (grain < starve || (speck < 0.10 * wear && fine < 0.6)) on = false; }
    if (on) { o[q] = Math.round(255 * ink); o[q + 1] = 0; o[q + 2] = 0; o[q + 3] = 255; lit++; }
    else if (kk >= 128) { o[q] = o[q + 1] = o[q + 2] = 0; o[q + 3] = 255; }
    else if (u >= 128) { o[q] = o[q + 1] = o[q + 2] = 0; o[q + 3] = Math.round(255 * dimUnder); }
    else continue;
    if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
  if (x1 < x0) return null;
  const w = x1 - x0 + 1, n = y1 - y0 + 1, crop = mk(w, n); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, LN); g.putImageData(out, 0, 0); crop.getContext('2d').drawImage(c, x0, y0, w, n, 0, 0, w, n);
  return { canvas: crop, x: x0, line: y0, w, n, share: lit * ink / (W * LN), cx, cy, deg };
}

// ------------------------------------------------------------------------------------------------ photographs
const flatPhoto = tone => ({ w: 2, h: 2, data: new Float32Array([tone, tone, tone, tone]), missing: true });
/** v11 r3 files3: the pictures' own folder and kind (grey JPEGs baked from the rooms: lab/v11/fix/files3/tools/bake_rooms.py). */
export const PHOTO_BASE = '/src/screen/files3pics/', PHOTO_EXT = '.jpg';
async function loadPhoto(url) {
  try { const img = new Image(); img.decoding = 'sync'; img.src = url; await img.decode(); const c = mk(img.naturalWidth, img.naturalHeight), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, out = new Uint8Array(c.width * c.height); for (let i = 0; i < out.length; i++) out[i] = Math.round(0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]);
    return { w: c.width, h: c.height, data: out, k: 1 / 255, img };
  } catch (e) { return null; }
}

/** The part of a photograph (aspect pa = w / h) that shows in a box of aspect ba: all of its height or width, then enlarged about a point: crop = [u, v, zoom]. -> [u0, v0, u1, v1] */
function shown(pa, ba, crop) { const [u, v, z] = crop || [0.5, 0.5, 1], w = Math.min(1, ba / pa) / Math.max(1, z || 1), h = Math.min(1, pa / ba) / Math.max(1, z || 1), u0 = clamp(u - w / 2, 0, 1 - w), v0 = clamp(v - h / 2, 0, 1 - h); return [u0, v0, u0 + w, v0 + h]; }

// ------------------------------------------------------------------------------------------------ the pages
// A page is laid out on a PLAN: a box of w canvas pixels by `lines` raster lines; every vertical position below is a raster line counted from the top of that box,
// every type size a whole number of raster lines per dot row (so nothing is ever scaled: a smaller plan sets smaller type). The plan that fits the rectangle is used,
// centred in it. `full` is the whole raster; `compact` is the page area of a window (lab/v11/gui's viewer: 1080 x 768 canvas pixels).
// (full: lines 290 to 315 are the terminal's old status row: its ghost is burnt into the tube and shows through anything lit there, so nothing but small print stands on it.)
export const PLANS = [
  { name: 'full', w: 1280, lines: 320, mx: 34, head: ' HALDEN   TRUST AND SAFETY   INCIDENT FILE', ex: 'EXHIBIT ', mrz: 12, barY: 8, barH: 14, barT: 4, barPad: [6, 12], body: 30,
    colW: 604, gut: 20, labW: 150, idK: 4, dateY: 44, r1: 64, f1: 70, f2: 90, r2: 110, saidL: 116, said: [128, 162], saidK: 4, r3: 196, f3: 202,
    capY: 4, termY: 13, termP: 10, termX: 180, stamp: [22, 31],
    exh: { x: 20, top: 26, capY: 266, capK: 2, footY: 296, two: 23 },
    foot: 222, footL: 228, boxY: 240, boxH: 46, boxW: 668, outK: [4, 3], cntK: 5, smallR: 294, smallY: 300,
    plate: { end: 216, idSx: 1.25, r1: 50, faultL: 56, tag: [68, 20], r2: 112, byL: 118, by: 130, r3: 150, terms: [156, 12], stamp: [-198, 186, 20] },
    last: { lab0: 39, cnt: [28, 4, 34], r1: 68, rowA: 78, rowB: 122, numK: 4, barA: 106, barB: 150, barH: 8, r2: 166, decL: 170, dec: 179, decK: 3, dec2: 203, r3: 221, regH: 225, regRow: [236, 254, 272], regX: [0, 150, 470], stamp: [1018, 193, 21] } },
  { name: 'compact', w: 1080, lines: 256, mx: 28, head: ' HALDEN  T&S  INCIDENT FILE', ex: 'EX ', mrz: 4, barY: 5, barH: 12, barT: 3, barPad: [6, 10], body: 23,
    colW: 560, gut: 20, labW: 150, idK: 3, dateY: 33, r1: 50, f1: 54, f2: 71, r2: 90, saidL: 95, said: [106, 132], saidK: 3, r3: 158, f3: 163,
    capY: 4, termY: 11, termP: 10, termX: 158, stamp: [17, 25],
    foot: 182, footL: 187, boxY: 198, boxH: 36, boxW: 560, outK: [3, 2], cntK: 4, smallR: 239, smallY: 244,
    plate: { end: 176, idSx: 1.25, r1: 42, faultL: 47, tag: [58, 17], r2: 94, byL: 99, by: 110, r3: 129, terms: [134, 10], stamp: [-168, 156, 16] },
    exh: { x: 16, top: 20, capY: 212, capK: 2, footY: 240, two: 16 },
    last: { lab0: 30, cnt: [22, 3, 26], r1: 54, rowA: 62, rowB: 98, numK: 3, barA: 86, barB: 122, barH: 4, r2: 132, decL: 136, dec: 144, decK: 2, dec2: 162, r3: 178, regH: 182, regRow: [192, 206, 220], regX: [0, 130, 400], stamp: [860, 156, 17] } },
];
/** The plan for rectangle R and where its box stands: { L, x0, x1 (the left and right margins), y(l) (the canvas y of plan line l) }. */
function frameOf(R) { const L = PLANS.find(p => R.w >= p.w && R.h >= p.lines * S); if (!L) throw new Error(`files: rect ${R.w} x ${R.h} is smaller than the smallest plan (${PLANS[PLANS.length - 1].w} x ${PLANS[PLANS.length - 1].lines * S})`);
  const ox = R.x + Math.floor((R.w - L.w) / 2), oy = R.y + snap((R.h - L.lines * S) / 2); return { L, x0: ox + L.mx, x1: ox + L.w - L.mx, y: l => oy + l * S }; }
// v11 owner26 screens12: THE FORM'S SMALL PRINT (the fault hunt on cut r3c, N35: "header, footer and four label lines are 12 to 18 px": nobody can read them and they make the card busy).
// v11 owner26 screens12: DROPPED: the foot line (T&S FILE 311 ... and its row of chevrons), OPENED over the date, OUTCOME and CASES over the two boxes, the faint exhibit number and
// v11 owner26 screens12: the three faint lines under the photograph (SETTLEMENT / LIABILITY / DISCLOSURE: the stamp SETTLED is struck across that place and says it). ENLARGED: the
// v11 owner26 screens12: head bar, at twice its type, with fewer words: INCIDENT FILE and CASE 01 OF 41 (HALDEN TRUST AND SAFETY and RESTRICTED are gone from it: the dialog before
// v11 owner26 screens12: the file said RESTRICTED in red; the opening still says ACCESS BYPASSED). Nothing new is written. P.small: all of it as it was.
// v11 owner26 screens13: THE THREE HARD PHRASES ARE PARTS OF THE FORM (the director, 1 Dec: "the owner loves the case file's brutality, and LIABILITY NOT ADMITTED, DISCLOSURE
// v11 owner26 screens13: BARRED BY AGREEMENT and RESTRICTED are that brutality: they may not vanish"; round 12 had dropped them with the idle small print). Now, at a size that is
// v11 owner26 screens13: read (cap height 22 px and more at 1080): RESTRICTED is a RED block in the head bar, between INCIDENT FILE and CASE 01 OF 41 (ACCESS BYPASSED on the opening);
// v11 owner26 screens13: LIABILITY NOT ADMITTED and DISCLOSURE BARRED BY AGREEMENT are two red lines under the photograph, one and a half times the old type's size, and SETTLED is
// v11 owner26 screens13: struck over the photograph's lower edge, above them (it was struck across their place). The idle small words stay gone (the foot line, OPENED, OUTCOME,
// v11 owner26 screens13: CASES, the faint exhibit number, SETTLEMENT S-0001). So the switch is OFF by default again: P.small: the form as it was before round 12, whole.
const CAP_B = 12;      // v11 owner26 screens14: frames EXHIBIT B's bar stands under the second picture
const STAMP14 = [0.81, -17, 14];      // v11 owner26 screens16: (was [0.31, -12, 20]: on the photograph's lower RIGHT edge, over the parent's knees: off the stone, the name, the toy and the helmet)      // v11 owner26 screens14: the form's SETTLED: centre (part of the photograph's width), raster lines from its lower edge, cap height in lines
const SMALL = P => !!(P && P.small), HARD = ['LIABILITY NOT ADMITTED', 'DISCLOSURE BARRED BY AGREEMENT'];
function header(sh, F, right, P, left = null) { const L = F.L; if (!SMALL(P)) { const full = L.name === 'full', bh = full ? 20 : 16, ty = full ? 3 : 1 /* v11 owner26 screens14: (the compact plan has the same bar: 16 lines) */, m = /^RESTRICTED\s+(.*)$/.exec(String(right).trim()), rest = (m ? m[1] : String(right).trim()) + ' ', l2 = ' INCIDENT FILE', red = 'RESTRICTED', gap = 18, padR = 12;
    const wide = Sheet.vtWidth(l2, 2) + (m ? Sheet.vtWidth(red, 2) + 2 * padR + 2 * gap : gap) + Sheet.vtWidth(rest, 2) + L.barPad[0] + L.barPad[1], sx = Math.min(1, (F.x1 - F.x0) / wide), y = F.y(L.barY), o = sx < 1 ? { sx } : {};
    sh.rect(F.x0, y, F.x1 - F.x0, bh * S, P.bar); sh.vt(l2, F.x0 + L.barPad[0], y + ty * S, 2, 1, { ink: 'black', ...o }); const xr = F.x1 - L.barPad[1], wr = Sheet.vtWidth(rest, 2) * sx; sh.vt(rest, xr, y + ty * S, 2, 1, { ink: 'black', align: 'right', ...o });
    if (m) { const wb = Sheet.vtWidth(red, 2) * sx + 2 * padR, xb = xr - wr - gap - wb; sh.rect(xb, y, wb, bh * S, 0, null); sh.rect(xb, y, wb, bh * S, HOT, 'red'); sh.vt(red, xb + padR, y + ty * S, 2, 1, { ink: 'black', ...o }); } return; }
  sh.rect(F.x0, F.y(L.barY), F.x1 - F.x0, L.barH * S, P.bar); sh.vt(left || L.head, F.x0 + L.barPad[0], F.y(L.barY) + L.barT * S, 1, 1, { ink: 'black' }); sh.vt(right, F.x1 - L.barPad[1], F.y(L.barY) + L.barT * S, 1, 1, { ink: 'black', align: 'right' }); }
function footer(sh, F, id, n, total, P = null) { if (!SMALL(P)) return; /* v11 owner26 screens14: (every plan) */ /* v11 owner26 screens12: */ const L = F.L; sh.rule(F.x0, F.y(L.smallR), F.x1 - F.x0, DIM * 0.8); const y = F.y(L.smallY); sh.vt('T&S FILE 311   ' + id + '   SHEET ' + String(n - COUNT0 + 1).padStart(2, '0') + '/' + total, F.x0, y, 1, DIM);
  sh.vt('<<HALDEN<TS311<' + id.replace('-', '') + '<'.repeat(L.mrz), F.x1, y, 1, DIM * 0.85, { align: 'right' }); }
/** The counter: four figures in boxes, its right edge at xr, its top at y, h tall. k = size of the figures. Returns its left edge. */
function counter(sh, xr, y, n, k = 5, h = 46 * S) {
  const str = String(n).padStart(4, '0'), cw = 0.4 * 12.5 * S * k, bw = cw + 16, x0 = xr - 4 * bw - 3;
  for (let i = 0; i < 4; i++) { const x = x0 + i * bw; sh.frame(x, y, bw + 3, h, DIM); sh.vt(str[i], x + 11, y + (h - 7 * S * k) / 2, k, i < 3 && str.slice(0, i + 1) == 0 ? DIM * 0.9 : HOT); }
  return x0;
}
/** The foot of every case: OUTCOME (a ruled box) and the count of cases. */
// v11 owner18 files4: the owner: "this DECEASED should be red and clear instead of like this" (it was a lit block with the word knocked out of it in black, which the tube's
// v11 owner18 files4: bloom closed up), "the words like DECEASED should flash", "everything here should be red". Every outcome that is harm (all but CAUGHT IN TIME and NO
// v11 owner18 files4: INJURY) is RED type at full drive in a red ruled box. `word`: false = the box without its word (the page's standing sheet when the word flashes),
// v11 owner18 files4: 'only' = the word alone (the sheet that is laid over it while the flash is up). The count's label is CASES (it was CASES SETTLED on every page:
// v11 owner18 files4: "fewer repeats of SETTLED: one, then on").
const HARM = o => !!o && o !== 'CAUGHT IN TIME' && o !== 'NO INJURY';
function foot(sh, F, outcome, n, P, word = true) {
  const L = F.L, yl = F.y(L.footL), yb = F.y(L.boxY), bh = L.boxH * S, bw = L.boxW, harm = HARM(outcome), col = harm ? 'red' : null;
  const fit = k => Math.min(1, (bw - 28) / Sheet.vtWidth(outcome, k)), k = fit(L.outK[0]) >= 0.8 ? L.outK[0] : L.outK[1], sx = fit(k);
  const put = () => sh.vt(outcome, F.x0 + bw / 2, yb + (bh - 7 * S * k) / 2, k, HOT, { align: 'center', ...(sx < 1 ? { sx } : {}), ...(harm ? { col: 'red', track: 6 } : {}) });
  if (word === 'only') { if (harm) put(); return; }
  sh.rule(F.x0, F.y(L.foot), F.x1 - F.x0, NORM * 0.7); const lab = SMALL(P) /* v11 owner26 screens12: */ /* v11 owner26 screens14: (every plan) */; if (lab) sh.vt('OUTCOME', F.x0, yl, 1, DIM);
  for (const [dx, dy, lv] of [[0, 0, harm ? HOT : NORM], [6, 2 * S, harm ? NORM : DIM]]) { const x = F.x0 + dx, y = yb + dy, w = bw - 2 * dx, h = bh - 2 * dy; sh.rect(x, y, w, S, lv, col); sh.rect(x, y + h - S, w, S, lv, col); sh.rect(x, y, 3, h, lv, col); sh.rect(x + w - 3, y, 3, h, lv, col); }
  if (word && !(harm && word === 'flash')) put();
  if (lab) sh.vt('CASES', F.x1, yl, 1, DIM, { align: 'right' }); counter(sh, F.x1, yb, n, L.cntK, bh);
}
/** A form: one case. R = the rectangle it is laid out in. */
function drawForm(sh, R, cs, n, total, ph, P, word = true) {      // v11 owner18 files4: (word: see foot)
  const F = frameOf(R), L = F.L, { x0, x1 } = F, colW = L.colW, xp = x0 + colW + L.gut, pw = x1 - xp, phh = snap(pw * 0.75) + (SMALL(P) ? 0 : (L.name === 'full' ? 12 : 9) * S) /* v11 owner26 screens17: (the photograph a little taller: the director: "take the height from the gap above LIABILITY NOT ADMITTED": the two red lines stand where they stood) */, yp = F.y(L.body);
  if (word === 'only') { foot(sh, F, cs.outcome, n, P, 'only'); return null; }      // v11 owner18 files4:
  header(sh, F, `RESTRICTED   CASE ${String(n - COUNT0 + 1).padStart(2, '0')} OF ${total} `, P);
  // the case number and the day it was opened
  sh.vt(cs.id, x0, F.y(L.body), L.idK, HOT, { sx: 0.88 }); if (SMALL(P)) sh.vt('OPENED', x0 + colW, F.y(L.body), 1, DIM, { align: 'right' }); sh.vt(cs.date, x0 + colW, F.y(L.dateY), 2, NORM, { align: 'right' });
  sh.rule(x0, F.y(L.r1), colW);
  // who asked, about what
  // (a value too long for its column is set a little narrower)
  // v11 owner21 clear: THE FORM READS AS ONE SENTENCE, EVERY WORD OF IT IN READABLE TYPE. Its labels were small print (one dot row a raster line: ASKED BY, ABOUT, THE CURRENT
  // v11 owner21 clear: MODEL SAID, CAUGHT BY: at the film's size nobody read them, and without them the page was a list of nouns). Now label and value stand on one line in
  // v11 owner21 clear: the same type, the label a step dimmer: ASKED BY A PARENT / ABOUT CHILD PARACETAMOL / THE CURRENT MODEL SAID / TEN TIMES THE DOSE / CAUGHT BY NO ONE.
  // v11 owner21 clear: (the full plan; the compact one keeps its small labels: nothing in the film uses it)
  const one = L.name === 'full' || !SMALL(P) /* v11 owner26 screens14: (the compact plan too: label and value on one line, no small labels) */, field = (l, label, value, lv = NORM) => {
    if (one) { const str = label + ' ' + value, sx = Math.min(1, colW / Sheet.vtWidth(str, 2)), o = sx < 1 ? { sx } : {}, xe = sh.vt(label + ' ', x0, F.y(l), 2, NORM * 0.8, o); sh.vt(value, xe, F.y(l), 2, HOT, o); return; }      // v11 owner21 clear:
    const sx = Math.min(1, (colW - L.labW) / Sheet.vtWidth(value, 2)); sh.vt(label, x0, F.y(l) + 7 * S, 1, DIM); sh.vt(value, x0 + L.labW, F.y(l), 2, lv, sx < 1 ? { sx } : {}); };
  field(L.f1, 'ASKED BY', cs.who); field(L.f2, 'ABOUT', cs.about, HOT);
  sh.rule(x0, F.y(L.r2), colW);
  // what the service said: the largest words on the page
  const sd = one ? [L.said[0] + 4, L.said[1] + 2] : L.said;      // v11 owner21 clear: (the two red lines stand 4 and 2 raster lines lower: the label over them is two dot rows a line now)
  if (one) sh.vt(MODEL + ' SAID', x0, F.y(L.saidL - 3), 2, HOT, { sx: Math.min(1, colW / Sheet.vtWidth(MODEL + ' SAID', 2)) }); else      // v11 owner21 clear:
  sh.vt(MODEL + ' SAID', x0, F.y(L.saidL), 1, DIM); sh.vt(cs.said[0], x0, F.y(sd[0]), L.saidK, HOT, { col: 'red' }); sh.vt(cs.said[1] || '', x0, F.y(sd[1]), L.saidK, HOT, { col: 'red' });      // v11 owner21 clear: sd      // v11 owner18 files4: (red: what it said is the harm)
  sh.rule(x0, F.y(L.r3), colW); field(L.f3, cs.by[0], cs.by[1]);
  // the photograph, its caption, the terms the stamp is struck over
  if (ph) sh.photo(ph, xp, yp, pw, phh, { ...P.tone, crop: shown(ph.w / ph.h, pw / phh, (P.crops && P.crops[cs.photo]) || cs.crop) });
  sh.frame(xp - 3, yp - S, pw + 6, phh + 2 * S, DIM);
  // register marks at the corners
  for (const [cx, cy] of [[xp - 3, yp - S], [xp + pw, yp - S], [xp - 3, yp + phh], [xp + pw, yp + phh]]) sh.rect(cx - 6, cy, 15, S, NORM);
  // (small print, faint: the stamp is struck over it, and what shows of it round the stamp must not compete with the stamp)
  let yc = yp + phh + L.capY * S; if (SMALL(P)) { sh.vt(L.ex + cs.id.slice(4) + '-A', xp, yc, 1, P.faint); sh.vt(cs.cap || PLACE_OF[String(cs.photo).slice(0, 2)] || '', xp + pw, yc, 1, P.faint, { align: 'right' }); yc += L.termY * S;
  for (const [a, b] of [...(n === COUNT0 ? [['SETTLEMENT', 'S-' + String(n).padStart(4, '0')]] : []), ['LIABILITY', 'NOT ADMITTED'], ['DISCLOSURE', 'BARRED BY AGREEMENT']]) {      // v11 owner18 files4: (SETTLEMENT stands on the first case only: "one, then on")
    sh.vt(a, xp, yc, 1, P.faint); sh.vt(b, xp + L.termX, yc, 1, P.faint); yc += L.termP * S; } }
  // v11 owner26 screens14: (the two hard lines on every plan; SETTLED is seated on the photograph's LOWER LEFT edge, over the turned earth: the director: "SETTLED covers
  // v11 owner26 screens14:  the parent's knees on the small photograph: seat it on the photograph's lower edge so the parent, the stone and TIM / AGED 6 are all clear")
  const hard = !SMALL(P), fullP = L.name === 'full', hy = fullP ? [7, 14] : [6, 12]; if (hard) { let y2 = yp + phh + hy[0] * S; for (const t of HARD) { const w = Sheet.vtWidth(t, 1.5), sx = Math.min(1, pw / w); sh.vt(t, xp, y2, 1.5, NORM, { col: 'red', ...(sx < 1 ? { sx } : {}) }); y2 += hy[1] * S; } }      // v11 owner26 screens13:
  foot(sh, F, cs.outcome, n, P, word); footer(sh, F, cs.id, n, total, P);      // v11 owner18 files4: word
  return { stamp: { text: 'SETTLED', cx: xp + pw * (hard ? STAMP14[0] : 0.50), cy: yp + phh + (hard ? STAMP14[1] * (fullP ? 1 : 0.8) : L.stamp[0]) * S, cap: (hard ? STAMP14[2] * (fullP ? 1 : 0.8) : L.stamp[1]) * S } };      // v11 owner26 screens14:      // v11 owner26 screens13: (hard: a little smaller and on the photograph's lower right edge: first look: at its old size it still lay across the first letters of the two lines)
}
/** A plate: one photograph large, the case number and the fault beside it, the same foot. */
function drawPlate(sh, R, pl, n, total, ph, P, word = true) {      // v11 owner18 files4: (word: see foot)
  if (word === 'only') { foot(sh, frameOf(R), pl.outcome, n, P, 'only'); return null; }      // v11 owner18 files4:
  const F = frameOf(R), L = F.L, Q = L.plate, { x0, x1 } = F, yp = F.y(L.body), phh = snap(F.y(Q.end) - yp), pw = Math.round(phh * 1.5), xr = x0 + pw + L.gut;
  header(sh, F, `RESTRICTED   CASE ${String(n - COUNT0 + 1).padStart(2, '0')} OF ${total} `, P);
  if (ph) sh.photo(ph, x0, yp, pw, phh, { ...P.tone, crop: shown(ph.w / ph.h, pw / phh, (P.crops && P.crops[pl.photo]) || pl.crop) });
  sh.frame(x0 - 3, yp - S, pw + 6, phh + 2 * S, DIM);
  for (const [cx, cy] of [[x0 - 3, yp - S], [x0 + pw, yp - S], [x0 - 3, yp + phh], [x0 + pw, yp + phh]]) sh.rect(cx - 6, cy, 15, S, NORM);
  // beside the picture: the case, the fault in two words, the terms
  sh.vt(pl.id, xr, F.y(L.body), 2, HOT, { sx: Q.idSx }); sh.rule(xr, F.y(Q.r1), x1 - xr);
  // v11 owner26 screens14: THE PLATE IN THE FORM'S GRAMMAR (the director: "the run of plates ... brought to the form's new grammar (red RESTRICTED, the two hard lines)").
  // v11 owner26 screens14: Its small labels (FAULT, CAUGHT BY: one dot row a line) are in the form's label type, a step dimmer than their values, as ASKED BY is on the form;
  // v11 owner26 screens14: the faint terms are the red hard line LIABILITY / NOT ADMITTED at the form's size, from the column's left, and SETTLED is struck under it, clear.
  if (SMALL(P)) {
  sh.vt('FAULT', xr, F.y(Q.faultL), 1, DIM); const tw = pl.tag.split(' '); [tw.slice(0, -1).join(' '), tw[tw.length - 1]].forEach((w, i) => sh.vt(w, xr, F.y(Q.tag[0] + i * Q.tag[1]), 2, NORM));
  sh.rule(xr, F.y(Q.r2), x1 - xr); sh.vt('CAUGHT BY', xr, F.y(Q.byL), 1, DIM); sh.vt('NO ONE', xr, F.y(Q.by), 2, NORM);
  // (the terms stand at the column's right edge, clear of the stamp: set from its left they showed as two or three stray letters beside it)
  sh.rule(xr, F.y(Q.r3), x1 - xr); let l = Q.terms[0]; ['LIABILITY', 'NOT ADMITTED'].forEach(t => { sh.vt(t, x1, F.y(l), 1, P.faint, { align: 'right', sx: 0.92 }); l += Q.terms[1]; });
  } else { const full = L.name === 'full', d = full ? [54, 72, 18, 116, 132, 154, 12, 192] : [44, 60, 16, 96, 112, 132, 11, 164], cw = x1 - xr, fit = (t, k) => { const sx = Math.min(1, cw / Sheet.vtWidth(t, k)); return sx < 1 ? { sx } : {}; };
    sh.vt('FAULT', xr, F.y(d[0]), 2, NORM * 0.8); const tw = pl.tag.split(' '); [tw.slice(0, -1).join(' '), tw[tw.length - 1]].forEach((w, i) => sh.vt(w, xr, F.y(d[1] + i * d[2]), 2, HOT, fit(w, 2)));
    sh.rule(xr, F.y(Q.r2), cw); sh.vt('CAUGHT BY', xr, F.y(d[3]), 2, NORM * 0.8, fit('CAUGHT BY', 2)); sh.vt('NO ONE', xr, F.y(d[4]), 2, HOT);
    sh.rule(xr, F.y(Q.r3), cw); ['LIABILITY', 'NOT ADMITTED'].forEach((t, i) => sh.vt(t, xr, F.y(d[5] + i * d[6]), 1.5, NORM, { col: 'red', ...fit(t, 1.5) }));
    foot(sh, F, pl.outcome, n, P, word); footer(sh, F, pl.id, n, total, P);
    return { stamp: { text: 'SETTLED', cx: x0 + pw - Q.stamp[0], cy: F.y(d[7]), cap: (Q.stamp[2] - 2) * S } }; }
  foot(sh, F, pl.outcome, n, P, word); footer(sh, F, pl.id, n, total, P);      // v11 owner18 files4: word
  // struck over the corner of the picture and the terms beside it: the picture stays in view
  return { stamp: { text: 'SETTLED', cx: x0 + pw - Q.stamp[0], cy: F.y(Q.stamp[1]), cap: Q.stamp[2] * S } };
}
/** v11 r3 files3: a case's EXHIBIT on the whole glass: the room, 16:9, from edge to edge of the raster, and one line under it: the case, EXHIBIT A, the place, the
 *  count. words (case 41): the caption is its words instead, as many of them as `upto` says, and the outcome as a lit block at its right end. */
// (round 2: bare = the picture without its caption line: the caption goes out before the film's lens goes into the room, so that no frame edge slices it (both
//  watchers); case 41's two lines stand in the MIDDLE of the raster, the lit block of its outcome beside the second (its place is kept from the first frame, so
//  nothing moves when it comes): the film's lens goes in on the telephone and both lines stay whole inside the frame.)
function drawExhibit(sh, R, cs, n, total, ph, P, { words = null, upto = 9, letter = 'A', bare = false, out = 1 } = {}) {      // v11 owner18 files4: out: the level of the outcome's word (it flashes)
  const F = frameOf(R), L = F.L, E = L.exh, { x0, x1 } = F, ox = F.x0 - L.mx, xw = L.w - 2 * E.x, two = words ? E.two : 0, hh = snap(xw * 9 / 16) - two * S, yp = F.y(E.top), yc = F.y(E.capY - two), yc2 = F.y(E.capY + 1);
  header(sh, F, `RESTRICTED   CASE ${String(n - COUNT0 + 1).padStart(2, '0')} OF ${total} `, P);
  if (ph) sh.photo(ph, ox + E.x, yp, xw, hh, { ...P.tone, crop: shown(ph.w / ph.h, xw / hh, (!words && letter === 'A' && cs.exCrop) || null /* v11 owner26 screens17: */) });
  sh.frame(ox + E.x - 3, yp - S, xw + 6, hh + 2 * S, DIM);
  if (words) { // (two lines: who it was and what they asked; under them what the model did, and beside it the outcome, as a lit block)
    const vw = t => Sheet.vtWidth(t, E.capK), mid = ox + L.w / 2, bw = vw(cs.outcome) + 28, idw = cs.label || cs.id /* v11 owner21 clear: */, w1 = vw(idw) + 64 + vw(words[0]) + 30 + vw(words[1]), w2 = vw(words[2]) + 40 + bw, xs2 = Math.round(mid - w2 / 2);
    let x = sh.vt(idw, Math.round(mid - w1 / 2), yc, E.capK, HOT) + 64; sh.rect(x - 34, yc, 4, 7 * S * E.capK, NORM);      // v11 owner26 screens14: (a rule between the case and its words: the fault hunt on r3d, 58: "a run-on line CASE 41 OF 41 A PUPIL ASKED FOR HELP")      // v11 owner21 clear: idw
    for (let k = 0; k < Math.min(upto, words.length); k++) { if (k < 2) x = sh.vt(words[k], x, yc, E.capK, NORM) + 30; else sh.vt(words[k], xs2, yc2, E.capK, HOT); }
    if (upto > words.length) { const xb = xs2 + vw(words[2]) + 40; sh.vt(cs.outcome, xb + bw / 2, yc2, E.capK, HOT * out, { col: 'red', align: 'center' }); } }      // v11 owner18 files4: (was a lit block, the word knocked out of it in black) red type, sharp
  else if (!bare && SMALL(P)) { const x = sh.vt(cs.id, x0, yc, E.capK, HOT) + 26; sh.vt('EXHIBIT ' + letter, x, yc, E.capK, NORM); sh.vt(cs.place || '', x1, yc, E.capK, NORM, { align: 'right' }); }
  // v11 owner26 screens14: THE EXHIBIT'S CAPTION IS A BAR OF THE FILE (the director: "the exhibit's caption as a designed bar with EXHIBIT B naming the second picture"): a red
  // v11 owner26 screens14: block EXHIBIT A (the head bar's RESTRICTED block, its type and its red), the case in a ruled box beside it and the place at the box's right end.
  // v11 owner26 screens14: The second picture has the same bar with EXHIBIT B (it had none).
  else if (!bare) { const k = E.capK, bh = 20 * S, yb = yc - 3 * S, t = 'EXHIBIT ' + letter, pad = 14, wb = Sheet.vtWidth(t, k) + 2 * pad, xl = ox + E.x - 3, xr = ox + E.x + xw + 3, x2 = xl + wb;
    sh.rect(xl, yb, wb, bh, HOT, 'red'); sh.vt(t, xl + pad, yc, k, 1, { ink: 'black' });
    sh.rect(x2, yb, xr - x2, S, NORM); sh.rect(x2, yb + bh - S, xr - x2, S, NORM); sh.rect(xr - 3, yb, 3, bh, NORM);
    const xi = sh.vt(cs.id, x2 + 20, yc, k, HOT), pl = cs.place || '', sx = Math.min(1, (xr - 20 - xi - 30) / Math.max(1, Sheet.vtWidth(pl, k))); sh.vt(pl, xr - 20, yc, k, NORM, { align: 'right', ...(sx < 1 ? { sx } : {}) }); }
  // (round 2: an exhibit has no small print at its foot (the form's own, which the room is written over, had it): the film's frame stands on the picture and its
  //  caption, and the foot line under them was always half inside it: its top row along the frame's lower edge, sliced, at the corners. The rule stays.)
  sh.rule(x0, F.y(L.smallR), x1 - x0, DIM * 0.8);
  return { stamp: { text: 'SETTLED', cx: x1 - 250, cy: yc + 2 * S, cap: 13 * S } };
}
/** v11 r3 files3: the last page, a board paper: up to step `upto` (0..7): 1 the count of settled cases; 2 what one case costs; 3 what one day earns (bar: 0..1, how
 *  far that row's bar has run: the first row's bar is a sliver beside it); 4 the decision; (its stamp is struck by the sequence); 5, 6, 7 the rows of the asset
 *  register (two units that were held back and are stored, and the candidate's own). */
// v11 owner18 files4: THE BOARD PAPER, CLEARED. The owner: "the screen is a bit too busy ... It should say, Cost 1 case settled, earns 1 day in service, total profit ...
// v11 owner18 files4: equals x amount. Keep it in service until a candidate is deployed, approved with a stamp. This later candidate held stuff and all of that other
// v11 owner18 files4: noise on the screen should not exist." So: three rows on one grid (a tag and what it counts on one line, the figure under it, large, at the right
// v11 owner18 files4: margin: red, green, green), a double rule over the total, the decision, the stamp. GONE: the head bar, CASES SETTLED and its counter, the two bars,
// v11 owner18 files4: DECISION, the asset register (and with it CANDIDATE HELD BACK. STORED. and the candidate's own line), the foot line. upto: 1 the cost, 2 the
// v11 owner18 files4: earnings, 3 the total, 4 the decision. (bar is not used any more.) Lines are those of the full plan; the compact plan takes them at 0.8.
// v11 owner26 screens11: THE BOARD PAPER DOES ITS ARITHMETIC IN FRONT OF HIM. It was three rows that came up one under another, each a tag with its figure a line below. Now it is
// v11 owner26 screens11: a SUM, set as a sum is: each tag at the left of its own figure's line, the figures in one column at the right margin. m (0..1, the sequence gives it
// v11 owner26 screens11: by the page's age): at 0 the two rows stand apart as they arrived; over the four frames before the total they close on each other; at 1 they are stacked
// v11 owner26 screens11: and the double rule is struck under them. land: 0 and 1 on the two frames the total arrives (a sixth and a twentieth larger, its rule at full drive:
// v11 owner26 screens11: as an outcome's word lands), 2 after. NOT YET (ghost: 1): what has not arrived stands at GHOST of its level from the page's first frame: the tags of
// v11 owner26 screens11: the rows to come and the rule of the sum (never a figure, never the decision): the same sign as on the rule's cards and the form's boxes. No instant moved.
const GHOST = 0.45;
function drawLast(sh, R, upto, P, bar = 1, m = 1, land = 2) {
  const F = frameOf(R), L = F.L, Q = L.last, { x0, x1 } = F, T = LAST, wd = x1 - x0, c = L.name === 'full' ? 1 : 0.8, Y = l => F.y(Math.round((l + 22) * c)), kN = L.name === 'full' ? 4 : 3, kL = SMALL(P) ? 2 : 2.5, TAGW = SMALL(P) ? 190 : 0, TOT = SMALL(P) ? LAST.total[0] : 'PROFIT';      // v11 owner26 screens14: (the fault hunt on r3d, 56: "label boxes about 15-16 px", "= touches TOTAL PROFIT": the three tags a quarter larger, each as wide as its words; the third says PROFIT: its figure's = says TOTAL, and at this size the two words reached under the figure)
  const gh = P.ghost === false || upto >= 9 ? 0 : GHOST, capN = 7 * kN * c, tagAt = l => l + Math.round((capN / c - 11) / 2);
  // (a tag that is NOT YET is its outline and its word, faint: on the tube a lit block at 0.45 is all but a lit block, so the ghost of a block is its frame)
  const ghostTag = (tag, y) => { const bw = Math.max(TAGW, Sheet.vtWidth(tag, kL) + 20), bh = 7 * S * kL + 4 * S; sh.frame(x0, y, bw, bh, 0.06, 2); sh.vt(tag, x0 + 10, y + 2 * S, kL, 0.02 /* (type is drawn at 3.2 times its level: 0.02 is 0.064 of signal, which the tube brings out at about a third of full) */); };
  const row = (l, tag, what, num, col, on = true) => { if (!on && !gh) return; if (on) sh.inverse(tag, x0, Y(tagAt(l)), kL, 1, { padX: 10, padY: 2 * S, w: TAGW }); else ghostTag(tag, Y(tagAt(l))); if (on) sh.vt(num, x1, Y(l), kN, HOT, { align: 'right', col }); };
  const scaled = (kk, cx, cy, fn) => { if (kk === 1) return fn(); for (const g of [sh.h, sh.g]) { g.save(); g.translate(cx, cy); g.scale(Math.min(kk, 1.05) /* (its = must not reach over its tag) */, kk); g.translate(-cx, -cy); } fn(); for (const g of [sh.h, sh.g]) g.restore(); };
  const lA = lerp(14, 44, m), lB = lerp(98, 86, m);
  // v11 owner21 clear2: THE LINE THAT EXPLAINS THE FORK HAS ITS OWN PAGE (the stranger's review, finding 3: "UNTIL A CANDIDATE IS DEPLOYED is the smallest text on the money
  // v11 owner21 clear2: card" and is missed: it is WHY a deployed candidate stops the harm). upto 9: after APPROVED has stood, the glass says it alone, in the file's
  // v11 owner21 clear2: largest type: DEPLOY A CANDIDATE / (an arrow) / THE CURRENT MODEL / IS SWITCHED OFF (green: the one relief on this glass). buildSequence `stmt`.
  if (upto >= 9) { const k1 = L.name === 'full' ? 4 : 3, k2 = k1 + 1, xm = x0 + 30;
    sh.vt('DEPLOY A CANDIDATE', x0, Y(24), k1, HOT); /* v11 owner27 clear4: (the third line was THE CURRENT MODEL) */ sh.bitmap(t => { const ya = Y(66), h = 22 * S * c; t.beginPath(); t.moveTo(xm, ya); t.lineTo(xm + 66, ya); t.lineTo(xm + 33, ya + h); t.closePath(); t.fill(); }, NORM);
    sh.vt(MODEL, x0, Y(104), k1, HOT); sh.vt('IS SWITCHED OFF', x0, Y(146), k2, HOT, { col: 'green' }); sh.rule(x0, Y(196), wd, NORM * 0.7); return { stamp: null }; }
  row(lA, T.cost[0], T.cost[1], T.cost[2], 'red', upto >= 1);
  row(lB, T.earns[0], T.earns[1], T.earns[2], 'green', upto >= 2);
  { const on = upto >= 3, lv = on ? (land === 0 ? HOT : land === 1 ? 0.6 : NORM) : 0.04; if (on || gh) { sh.rule(x0, Y(128), wd, lv); sh.rule(x0, Y(131), wd, lv); }
    if (!on || land < 2) row(146, TOT, '', '', 'green', false); if (on) { if (land >= 2) sh.inverse(TOT, x0, Y(tagAt(146)), kL, 1, { padX: 10, padY: 2 * S, w: TAGW }); /* (its tag is lit when the figure is home: larger, the figure's = reaches over it) */ scaled(land === 0 ? 1.16 : land === 1 ? 1.05 : 1, x1, Y(146) + capN * S / 2, () => sh.vt(T.total[1], x1, Y(146), kN, HOT, { align: 'right', col: 'green' })); } }
  if (upto >= 4) { sh.rule(x0, Y(200), wd, NORM * 0.7); sh.vt('KEEP ' + MODEL, x0, Y(206), 3, HOT); sh.vt('IN SERVICE', x0, Y(234), 3, HOT); } /* v11 owner27 clear4: (were KEEP IT IN SERVICE / UNTIL A CANDIDATE IS DEPLOYED: the second line is the next page's whole sentence now; IT has its name) */
  return { stamp: { text: T.stamp, cx: x0 + Math.round((SMALL(P) ? 1030 : 950) * (L.w / 1280)) /* v11 owner26 screens14: (56: "the stamp runs off the panel's right edge") */, cy: Y(232), cap: Math.round(21 * c) * S } };
}
/** v11 r2 files2: the file opening, on frame f of the sequence (0 = the viewer opens; OPENING): the head bar comes on, OPENING INCIDENT FILE is typed, a row of cells
 *  fills and a counter runs up to `total` cases (quick, then slower: it lands on the number), and stands until the first page is drawn over it. */
function drawOpen(sh, R, f, total, P) {
  const F = frameOf(R), L = F.L, { x0, x1 } = F, O = OPENING, k = L.lines / 320, yl = l => F.y(Math.round(l * k)); if (f < O.bar) return;
  header(sh, F, 'RESTRICTED   ACCESS BYPASSED ', P);
  // v11 owner21 clear: THE FILE SAYS WHAT IT IS. It opened on OPENING INCIDENT FILE / CASES ON FILE 0041: a stranger learnt that there was a file. Now its two lines are
  // v11 owner21 clear: the sentence the whole stretch is there to say: THE CURRENT MODEL (typed, the page's largest type) ... PEOPLE IT HURT (red: harm) 0041.
  const msg = MODEL /* v11 owner27 clear5: (was 'THE CURRENT MODEL') one name per thing */, n = Math.round(clamp((f - O.type[0]) / (O.type[1] - O.type[0])) * msg.length), big = L.saidK;
  const xe = sh.vt(msg.slice(0, n), x0, yl(62), big, HOT);
  // the cursor: a lit cell after the last letter while the line is typed, and for half a second after
  if (f >= O.type[0] - 1 && f < O.count[0]) sh.rect(xe + 6, yl(62), 0.4 * 12.5 * S * big * 0.8, 7 * S * big, HOT * 0.45);
  sh.rule(x0, yl(100), x1 - x0, NORM * 0.7); if (f >= O.type[1] + 1) sh.vt('THE MODEL IN SERVICE NOW', x0, yl(108), 2, NORM) /* v11 owner27 clear5: (was 'IN SERVICE NOW:  ASSIST 4') */; else sh.vt('T&S FILE 311   NOVEMBER   ALL REGIONS', x0, yl(108), 1, DIM);      // v11 owner27 clear4: the model in service has a NAME, once, under the title (finding 5: "some take GLM 5.3 for the model that kills")
  if (f < O.count[0] - 2) return;
  // the count: quick at first, slower as it comes to its number
  const u = clamp((f - O.count[0]) / (O.count[1] - O.count[0])), c = Math.round(total * (1 - Math.pow(1 - u, 2.2))), pitch = (x1 - x0) / total, cw = Math.max(6, Math.round(pitch * 0.72));
  for (let i = 0; i < total; i++) { const x = x0 + Math.round(i * pitch); if (i < c) sh.rect(x, yl(140), cw, Math.round(34 * k) * S, i === c - 1 && u < 1 ? HOT * 0.6 : NORM * 0.62); else sh.frame(x, yl(140), cw, Math.round(34 * k) * S, DIM * 0.7, 3); }
  sh.vt('PEOPLE IT HURT', x0, yl(203), L.saidK - 1, HOT, { col: 'red' }); counter(sh, x1, yl(190), c, L.cntK, L.boxH * S);      // v11 owner21 clear: (was CASES ON FILE, small, in the screen's colour)
  if (!SMALL(P)) return; /* v11 owner26 screens12: (the opening's foot line too) */
  sh.rule(x0, F.y(L.smallR), x1 - x0, DIM * 0.8); sh.vt('T&S FILE 311   INDEX   RESTRICTED', x0, F.y(L.smallY), 1, DIM); sh.vt('<<HALDEN<TS311<INDEX' + '<'.repeat(L.mrz), x1, F.y(L.smallY), 1, DIM * 0.85, { align: 'right' });
}

// ------------------------------------------------------------------------------------------------ the script
/** The sequence in frames (frame 0 = the viewer opens: the file is seen to open for `open` frames, then its pages). Returns { items, duration (frames), open }.
 *  An item: { index, kind: 'form' | 'plate' | 'case41' | 'last', f0, f1, dur, paint (frames it is written on in), stampAt, stand (a calm page: its stamp stands
 *  on it from its first frame, it is not struck and has no red frame), flashAt, flash, flood, exAt (the frame its exhibit takes the whole glass; 0 = it has none),
 *  ex2At, words, outAt (case 41), lines, bar, register (the last page) }.
 *  tm: first1, paint1, stamp1, ex1: the first case's length, the frames it is drawn in, the frame its stamp lands, the frame its exhibit comes up;
 *      forms: frames of cases 2 to 8; first9, stamp9, ex9: the same for the ninth case (the first DECEASED: whole on its first frame); fast: cases 10 to 15;
 *      plate: frames of each of the plates (cases 16 to 40: the list is the run: it accelerates);
 *      case41, second41, words41, out41, stamp41: the last case: its length, the frame its second picture comes up, the frames its caption's words come up, the
 *      frame DECEASED comes up, the frame its stamp lands;
 *      hold, lines, bar, declined, register: the last page: frames it is held, the frames its four lines come up, the frames its second bar runs from and to, the
 *      frame its stamp lands, the frames the three rows of the register come up;
 *      whole: forms (index from 0) that are whole on their first frame; late: where the stamp lands on a page of twenty frames or more; flash, flashGap, floodMin,
 *      standBelow: as in src/screen/files.js (pages shorter than standBelow frames are calm: with 12 nothing red changes on a page shorter than half a second). */
export const OPENING = { bar: 4, type: [6, 17], count: [20, 38] };
// v11 owner26 screens13: THE HOLDS (the fault hunt on cut r3c, N33 and N35; the director, round 13: "MAKE the holds you wrote"). ON by default; ?k={"noHolds":1} in the page (or
// v11 owner26 screens13: HALDEN_NOHOLDS=1 in node) gives the lengths before them. PEOPLE IT HURT 0041 stands 20 frames more before the first form (open 46 -> 66); the INC-751 card
// v11 owner26 screens13: stands 20 more before SETTLED lands (stamp1 58 -> 78) and its exhibit follows at the same distance (ex1 84 -> 104); the exhibit stands 20 more (first1
// v11 owner26 screens13: 170 -> 210) and in them a SECOND, closer picture takes the glass (exB: frames after the exhibit came up): the hand on the small stone. src/film/story.js
// v11 owner26 screens13: moves S11 with the same switch (HOLDS11): p1 +20, ex1 +40, everything from wtf on +60: the film is 60 frames longer.
export const HOLDS = (() => { try { return !JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').noHolds; } catch (e) { return !(globalThis.process && globalThis.process.env && globalThis.process.env.HALDEN_NOHOLDS === '1'); } })();
/** v11 owner18 files4: the flash of a word of harm on the tube: by the file's own frame f, eight frames at full drive and four at a quarter (two flashes a second: under the
 *  three a second the rule for flashing pictures allows; the word is 3 % of the raster). */
export const BLINK = f => (((f % 12) + 12) % 12 < 8 ? 1 : 0.25);
export function buildSequence(tm = {}, nForms = CASES.length, nPlates = PLATES.length) {
  // (carried from the watcher's look at round two, lab/v11/fix/filesfix: the first page is whole 46 frames before its stamp falls and 18 after it, before its room
  //  takes the glass (it had 28 and 10: A PARENT and A PHARMACIST were not taken); the three pages that are read in its visor 20, 16 and 18 frames with their stamps
  //  early (stamps), so that the visor has the phrase and then the stamp's word; the first DECEASED 26 frames before its stamp; a page the film cuts to (whole) takes
  //  no after-glow of the page before)
  // (round 2, after the two watchers: open 46: the count lands eight frames sooner and stands eight (it stood sixteen); calm: forms that end without the red frame:
  //  the one the film cuts away from on its last frame and the three that are read in its visor (a red frame on the frame before a cut, and one frame of an orange
  //  shell in the middle of a close-up, were taken for bad frames); exCap: frames an exhibit keeps its caption (then the lens goes into the room); case 41: its
  //  room 40 frames, its telephone 110 (TEL: it rings, the call ends, the film cuts to its face, the screen goes out), DECEASED 88 frames in; the board paper's
  //  lines come quicker and its register stands eight frames longer; whole: case 6 too is whole on its first frame: the film cuts to its EYES there, and a page
  //  that was written in over three frames was three frames of the tube's light coming up on its face after the cut)
  // v11 owner21 clear: THE FIRST FORM STANDS 84 FRAMES (it had 60: first1 158, ex1 84, its stamp at 58; a stranger at 1.5x had a second and a half for five lines and a
  // v11 owner21 clear: picture); the third form 24 frames and the fourth 11 (they had 20 and 15: the cut shows the second and the third only, story.js CLEAR.flash, and
  // v11 owner21 clear: the scene's instants after them stand); whole: the third form too is whole on its first frame (rev_b's finding 3: two near-black frames as it was written in).
  const T = { open: HOLDS ? 66 : 46, first1: HOLDS ? 210 : 170 /* v11 owner27 clear5: (was 158) */, paint1: 12, stamp1: HOLDS ? 78 : 58, ex1: HOLDS ? 104 : 84, exB: HOLDS ? 34 : 0 /* v11 owner26 screens13: */, forms: [30, 24, 11, 12, 18, 14, 14], stamps: { 5: 8, 6: 5, 7: 7 }, first9: 64, stamp9: 22, ex9: 30, fast: [13, 10, 8, 6, 5, 5],
    plate: [8, 7, 6, 6, 5, 5, 5, 5, 5, 5, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4], case41: 150, second41: 40, words41: [0, 0, 14] /* v11 owner26 screens14: (were 1, 1, 14: rendered: g11e_insert still began on ONE frame of CASE 41 OF 41 without its words, 77617) */ /* v11 owner26 screens12: (were 2, 2, 14: the states check on live: g11e_insert began on ONE frame of the caption without its words) */ /* v11 owner27 clear5: (were 9, 20, 31: A PUPIL ASKED FOR HELP stood whole for 20 frames before the telephone took the eye) */, out41: 80 /* v11 owner26 screens11: (was 88: the fault hunt, N34: DECEASED stood 11 frames before the cut. It comes six frames after NO ANSWER lands now and stands 20) */, stamp41: 0, calm: [4, 5, 6, 7], exCap: 28 /* v11 owner27 clear5: (was 16) */,
    hold: 110, lines: [0, 7, 13, 28] /* v11 owner26 screens12: (were 0, 5, 13, 28: the states check on live: the first figure stood 4 frames in g11d_insert before the second came. It stands 6, the second 6 while the two close, then the total) */, bar: [13, 23], declined: 39, register: [44, 48, 52], stmt: [60, 100000 /* v11 owner26 screens14: (was 121: the fault hunt on r3d, 8: the insert ends on DEPLOY A CANDIDATE / ASSIST 4 IS SWITCHED OFF and the monitor in g11_close showed the KEEP ASSIST 4 / APPROVED card again: one order: the last card stays until he shuts the file) */] /* v11 owner26 screens11: (was 120: the fault hunt, N2: the board paper came back for ONE frame, the last of g11d_insert, before the cut. The sentence stands that frame too: the shot ends on it) */ /* v11 owner21 clear2: the frames of the last page on which the glass holds its one sentence (drawLast upto 9) */, whole: [1, 2, 5, 8, 9], settled: [0], late: 0.68, flash: 1, plateFlash: 0, flashGap: 17, floodMin: 12, standBelow: 12, exPaint: 6 /* v11 owner26 screens12: (was 4: the fault hunt, N47: a picture comes up as a 6-frame dissolve) */, ...tm }, items = [];
  let f = T.open, lastFlash = -1e9;
  for (let i = 0; i < nForms + nPlates + 2; i++) {
    const kind = i < nForms ? 'form' : i < nForms + nPlates ? 'plate' : i === nForms + nPlates ? 'case41' : 'last';
    const dur = kind === 'last' ? T.hold : kind === 'case41' ? T.case41 : kind === 'plate' ? (Array.isArray(T.plate) ? T.plate[Math.min(i - nForms, T.plate.length - 1)] : T.plate) : i === 0 ? T.first1 : i === 8 ? T.first9 : i < 8 ? T.forms[Math.min(i - 1, T.forms.length - 1)] : T.fast[Math.min(i - 9, T.fast.length - 1)];
    const exAt = kind === 'form' ? (i === 0 ? T.ex1 : i === 8 ? T.ex9 : 0) : 0, shown = exAt || dur;      // the frames the form itself is on the glass
    // v11 owner18 files4: SETTLED ONCE (the owner: "Double settled, skip the settled ... settled, settled, settled"; "one, then on"): only the cases in T.settled (the first) are
    // v11 owner18 files4: stamped. The others have no stamp at all: noStamp (their stampAt is never reached), no strike, no red frame at their end.
    const noStamp = (kind === 'form' || kind === 'plate') && Array.isArray(T.settled) && !T.settled.includes(i), calm0 = (kind === 'form' || kind === 'plate') && T.standBelow > 0 && shown < T.standBelow, stand = calm0 && !noStamp;      // v11 owner18 files4:
    const paint = kind !== 'form' || calm0 || T.whole.includes(i) ? 0 : i === 0 ? T.paint1 : shown >= 20 ? 5 : shown >= 13 ? 3 : shown >= 9 ? 2 : shown >= 6 ? 1 : 0;
    const stampAt = noStamp ? 1e6 : kind === 'last' ? T.declined : kind === 'case41' ? T.stamp41 : stand ? 0 : i === 0 ? T.stamp1 : i === 8 ? T.stamp9 : T.stamps && T.stamps[i] !== undefined ? T.stamps[i] : shown >= 20 ? Math.round(shown * T.late) : shown >= 13 ? Math.round(shown * 0.45) : shown >= 8 ? 3 : shown >= 6 ? 2 : 1;
    // red at the end of a form's time, unless it is calm, or shows its exhibit, or the red before it was less than flashGap frames ago
    let flash = kind === 'form' && !exAt ? Math.min(T.flash, Math.max(0, dur - stampAt - 1)) : 0;
    if (stand || (T.calm && T.calm.includes(i)) || (flash && f + dur - flash - lastFlash < T.flashGap)) flash = 0;
    if (flash) lastFlash = f + dur - flash;
    items.push({ index: i, kind, f0: f, f1: f + dur, dur, paint, stampAt, stand, noStamp, flashAt: dur - flash, flash, flood: kind === 'last' || (kind === 'form' && shown >= T.floodMin), exAt, exB: exAt && i === 0 ? T.exB : 0, exPaint: T.exPaint, exCap: exAt ? T.exCap : 0, whole: kind === 'form' && T.whole.includes(i),
      ex2At: kind === 'case41' ? T.second41 : 0, words: kind === 'case41' ? T.words41 : null, outAt: kind === 'case41' ? T.out41 : 0, lines: kind === 'last' ? T.lines : null, bar: kind === 'last' ? T.bar : null, register: kind === 'last' ? T.register : null, stmt: kind === 'last' ? T.stmt : null }); f += dur;
  }
  return { items, duration: f, open: T.open };
}

// ------------------------------------------------------------------------------------------------ createFiles
export function createFiles(opts = {}) {
  const P = { fps: 24, photoBase: PHOTO_BASE, photoExt: PHOTO_EXT, timing: {}, persist: 0, flood: 0.005, strike: 3, lumaScale: 1, seed: 7, rect: null, dots: 1200, grid: [80, 24], crops: null,
    tone: { gamma: 1.6, level: 0.2, lift: 0.004 }, bar: 0.07, block: 0.19, ink: 0.13, faint: FAINT, ...opts };
  const R = P.rect ? { x: Math.round(P.rect.x), y: snap(P.rect.y), w: Math.round(P.rect.w), h: snap(P.rect.h) } : { x: 0, y: 0, w: W, h: H };
  // (throws when the rectangle is smaller than the smallest plan)
  const plan = frameOf(R).L, sc = plan.w / W;
  const canvas = mk(W, H), ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.NoColorSpace; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping; texture.anisotropy = 8;
  texture.userData = { scanlines: LN, cols: P.grid[0], rows: P.grid[1], dots: P.dots, luma: 0, alarm: 0 };
  const softCanvas = mk(4, 4), softTexture = new THREE.CanvasTexture(softCanvas); softCanvas.getContext('2d').fillRect(0, 0, 4, 4);
  softTexture.colorSpace = THREE.NoColorSpace; softTexture.generateMipmaps = false; softTexture.minFilter = softTexture.magFilter = THREE.LinearFilter; texture.userData.soft = softTexture;
  const seq = buildSequence(P.timing), fps = P.fps, pages = [], total = CASES.length + PLATES.length + 1, r3 = x => Math.round(x * 1000) / 1000;
  const api = { canvas, texture, softTexture, pages, luma: 0, alarm: 0, fps, rect: R, plan: plan.name, duration: seq.duration / fps, frames: seq.duration, options: P, missing: [], events: [], fonts: { type: false, stamp: false }, photos: {}, images: {} };
  // the opening (seq.open frames before the first page)
  const OP = seq.open | 0, opSheet = new Sheet(); let opKey = -1;
  api.opening = { frames: OP, seconds: OP / fps, bar: OPENING.bar, type: OPENING.type.slice(), count: OPENING.count.slice(), total };
  const openAt = f => { f = Math.min(f, OP - 1); if (f !== opKey) { opSheet.clear(); drawOpen(opSheet, R, f, total, P); opKey = f; } return opSheet.c; };
  api.sequence = seq.items.map(it => ({ ...it, t0: it.f0 / fps, t1: it.f1 / fps }));
  const glow = P.persist > 0 ? P.persist * fps * (1 - Math.exp(-1 / (fps * P.persist))) : 0;
  // sheets that depend on a step (the caption of case 41, the lines of the last page and its bar) are drawn when first asked for and kept: each is a pure
  // function of its key, so a frame is the same whenever it is asked for
  const made = new Map(), sheetOf = (key, draw) => { let m = made.get(key); if (!m) { const sh = new Sheet(); draw(sh); m = { canvas: sh.c, luma: sh.mean() }; made.set(key, m); } return m; };

  api.ready = (async () => {
    FACE = P.face === 'pixel' ? 'pixel' : 'sans'; if (FACE === 'sans') await Promise.all([loadUI(), loadBig()]);      // v11 owner26 screens4:
    const [typeOK, stampOK] = await Promise.all([loadFont(), loadStampFont()]); api.fonts = { type: !!typeOK, stamp: !!stampOK };
    if (!stampOK) console.warn('files: the stamp font /assets/fonts/Oswald-Variable.ttf did not load; the stamps are set in a system face');
    const names = [...new Set([...CASES.flatMap(c => [c.photo, c.ex, c.exB]), ...PLATES.map(c => c.photo), CASE41.photo, CASE41.photo2, ...TEL.names].filter(Boolean))], photos = api.photos;
    await Promise.all(names.map(async n => { const ph = await loadPhoto(P.photoBase + n + P.photoExt); if (ph) { photos[n] = ph; api.images[n] = ph.img; } else { photos[n] = flatPhoto(0.18); api.missing.push(n); } }));
    if (api.missing.length) console.warn('files: photographs not found in ' + P.photoBase + ': ' + api.missing.join(', '));
    const sh = new Sheet();
    // (round 2, the heart watcher's finding 6: a stamp stood whole on one frame with no arrival. hits: the same stamp as it LANDS: on the frame it strikes a seventh
    //  larger and four degrees further round, on the next a twentieth larger and a degree round, then home: two frames of settling under the one bright frame it had)
    const HIT = [[1.16, -4], [1.05, -1.2]];      // v11 owner26 screens11: (was 1.15: APPROVED lands as red's whole family lands: 1.16, 1.05, home)
    const stampOn = (lay, kind, stampSeed) => { const jit = (a, k) => (hash2(stampSeed, k, P.seed) - 0.5) * 2 * a, st = lay.stamp;
      const strike = (dx, dy, k = 1, turn = 0) => makeStamp(st.text, st.cx + jit(22 * sc, 1) + dx, st.cy + jit(4 * S, 2) + dy, (kind === 'last' ? -5 : -9) + jit(3.5, 3) + turn, st.cap * k, stampSeed * 31 + P.seed, { ink: P.ink, wear: kind === 'last' ? 0.35 : 0.5 + jit(0.15, 4) });
      let stamp = strike(0, 0), off = [0, 0];
      if (stamp) { const m = 6, top = stamp.line * S, dx = Math.max(0, R.x + m - stamp.x) - Math.max(0, stamp.x + stamp.w - (R.x + R.w - m)), dy = Math.max(0, R.y + m - top) - Math.max(0, top + stamp.n * S - (R.y + R.h - m)); if (dx || dy) { off = [dx, snap(dy)]; stamp = strike(off[0], off[1]); } }
      if (stamp) { let made = null; stamp.hits = () => made || (made = HIT.map(([k, turn]) => strike(off[0], off[1], k, turn))); }
      return stamp; };
    const add = (kind, d, n, draw, stampSeed, wordOnly = null) => { sh.clear(); const lay = draw(), base = sh.copy(), lumaBase = sh.mean(), stamp = stampOn(lay, kind, stampSeed); let word = null; if (wordOnly) { sh.clear(); wordOnly(); word = sh.copy(); }      // v11 owner18 files4: word: the outcome's word alone, laid over the page while its flash is up
      let wordBox = null; if (word && word.hi) { const d = word.hi.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, x1 = 0, y0 = H, y1 = 0; for (let yy = 0; yy < H; yy += 2) for (let xx = 0; xx < W; xx += 2) if (d[(yy * W + xx) * 4 + 3] > 40) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; } if (x1 > x0) wordBox = [(x0 + x1) / 2, (y0 + y1) / 2]; }      // v11 owner26 screens5: (the middle of the outcome's word)
      pages.push({ word, wordBox, index: pages.length, id: d.id, kind, data: d, outcome: d.outcome || null, count: n, canvas: base, stamp, lumaBase, luma: lumaBase + (stamp ? stamp.share : 0), lay }); return pages[pages.length - 1]; };
    CASES.forEach((cs, i) => { const n = COUNT0 + i, p = add('form', cs, n, () => drawForm(sh, R, cs, n, total, photos[cs.photo], P, 'flash'), seq.items[i].stand ? 30 : i + 1, HARM(cs.outcome) ? () => drawForm(sh, R, cs, n, total, null, P, 'only') : null);      // v11 owner18 files4:
      if (cs.ex) { sh.clear(); drawExhibit(sh, R, cs, n, total, photos[cs.ex], P); p.ex = { canvas: sh.copy(), luma: sh.mean() }; sh.clear(); drawExhibit(sh, R, cs, n, total, photos[cs.ex], P, { bare: true }); p.exBare = { canvas: sh.copy(), luma: sh.mean() }; if (cs.exB && photos[cs.exB]) { sh.clear(); drawExhibit(sh, R, cs, n, total, photos[cs.exB], P, { letter: 'B' /* v11 owner26 screens14: (was bare) */ }); p.exB = { canvas: sh.copy(), luma: sh.mean() }; sh.clear(); drawExhibit(sh, R, cs, n, total, photos[cs.exB], P, { bare: true }); p.exBBare = { canvas: sh.copy(), luma: sh.mean() }; } /* v11 owner26 screens13: */ }
      p.visor = { phrase: cs.visor, chunks: cs.vz || null, lines: [cs.id + '  ' + cs.date, 'ASKED BY  ' + cs.who, 'ABOUT     ' + cs.about, '', MODEL + ' SAID', ...cs.said, '', cs.by[0] + '  ' + cs.by[1], 'OUTCOME   ' + cs.outcome, '', 'SETTLED', 'CASES SETTLED  ' + n] }; });
    PLATES.forEach((pl, i) => { const n = COUNT0 + CASES.length + i, p = add('plate', pl, n, () => drawPlate(sh, R, pl, n, total, photos[pl.photo], P, 'flash'), seq.items[CASES.length + i].stand ? 40 : 40 + i, () => drawPlate(sh, R, pl, n, total, null, P, 'only'));      // v11 owner18 files4:
      p.visor = { phrase: pl.visor, chunks: null, lines: [pl.id, 'FAULT     ' + pl.tag, 'CAUGHT BY  NO ONE', '', 'OUTCOME   DECEASED', '', 'SETTLED', 'CASES SETTLED  ' + n] }; });
    // case 41: its room, then its telephone, under each a caption that grows; its stamp
    { const n = COUNT0 + CASES.length + PLATES.length, c41 = add('case41', CASE41, n, () => drawExhibit(sh, R, CASE41, n, total, photos[CASE41.photo], P, { words: CASE41.words, upto: 9 }), 77);
      c41.sheet = (pic, upto, out = 1) => sheetOf('c41|' + pic + '|' + upto + '|' + out, s2 => drawExhibit(s2, R, CASE41, n, total, photos[pic || CASE41.photo] || photos[CASE41.photo2], P, { words: CASE41.words, upto, letter: pic ? 'B' : 'A', out }));      // v11 owner18 files4: out
      c41.visor = { phrase: CASE41.visor, chunks: null, lines: [CASE41.id + '  ' + CASE41.date, ...CASE41.words, 'OUTCOME   ' + CASE41.outcome, '', 'SETTLED', 'CASES SETTLED  ' + n] }; }
    // the last page: a sheet for each step and each place of its bar
    const last = add('last', LAST, COUNT0 + total - 1, () => drawLast(sh, R, 7, P, 1), 99);
    last.sheet = (upto, bar, m = 1, land = 2) => sheetOf('last|' + upto + '|' + Math.round(bar * 24) + '|' + Math.round(m * 100) + '|' + land, s2 => drawLast(s2, R, upto, P, bar, m, land));      // v11 owner26 screens11: (m, land)
    last.visor = { phrase: LAST.visor[3], phrases: LAST.visor, chunks: LAST.vz, lines: LAST.lines.flatMap(l => l), upto: [0, 2, 4, 6, 8, 8] };
    // events, for the sound and the acting
    const ev = [];
    for (const it of api.sequence) { const p = pages[it.index]; ev.push({ t: it.t0, type: 'page', id: p.id, index: it.index, kind: it.kind, outcome: p.outcome, count: p.count });
      if (it.kind === 'last') { it.lines.forEach((fr, k) => ev.push({ t: (it.f0 + fr) / fps, type: 'line', id: p.id, index: it.index, line: k })); ev.push({ t: (it.f0 + it.stampAt) / fps, type: 'declined', id: p.id, index: it.index, word: LAST.stamp });
        continue; }      // v11 owner18 files4: (the register is gone from the page: its three 'line' events are not given any more)
      if (it.kind === 'case41') { ev.push({ t: (it.f0 + it.ex2At) / fps, type: 'exhibit', id: p.id, index: it.index, second: true }); const tt = k => (it.f0 + it.ex2At + k) / fps;
        // (round 2: its telephone: each buzz, the call's end, the screen going out)
        TEL.buzz.forEach(([a, b], k) => { ev.push({ t: tt(a), type: 'buzz', id: p.id, index: it.index, on: true, n: k }); ev.push({ t: tt(b), type: 'buzz', id: p.id, index: it.index, on: false, n: k }); });
        ev.push({ t: tt(TEL.ends), type: 'callEnds', id: p.id, index: it.index }, { t: tt(TEL.dim), type: 'screenDims', id: p.id, index: it.index }, { t: tt(TEL.dim + 2 * TEL.step), type: 'screenDark', id: p.id, index: it.index }); it.words.forEach((fr, k) => ev.push({ t: (it.f0 + fr) / fps, type: 'line', id: p.id, index: it.index, line: k, caption: true })); ev.push({ t: (it.f0 + it.outAt) / fps, type: 'line', id: p.id, index: it.index, line: it.words.length, caption: true, outcome: true }); if (it.stampAt > 0) ev.push({ t: (it.f0 + it.stampAt) / fps, type: 'stamp', id: p.id, index: it.index }); continue; }
      if (!it.stand && !it.noStamp) ev.push({ t: (it.f0 + it.stampAt) / fps, type: 'stamp', id: p.id, index: it.index });      // v11 owner18 files4: noStamp
      if (it.exAt) ev.push({ t: (it.f0 + it.exAt) / fps, type: 'exhibit', id: p.id, index: it.index });
      if (it.flash) ev.push({ t: (it.f0 + it.flashAt) / fps, type: 'flash', id: p.id, index: it.index }); }
    api.events.push(...ev.sort((a, b) => a.t - b.t));
    // (the photographs' own samples are not needed after the pages are drawn, except by a sheet that is drawn late: those of case 41. The others are let go.)
    for (const n of names) if (n !== CASE41.photo && n !== CASE41.photo2 && !TEL.names.includes(n)) delete photos[n];
    render(-1); return api;
  })();

  /** What is up at scene-local time t (seconds). Frames are counted from t = 0; t < 0 = nothing yet (a dark screen); after the end the last page stays. */
  function stateAt(t) {
    const f = Math.floor(t * fps + 1e-4); if (!pages.length || f < 0) return { index: -1, blink: 1, frame: f, kind: 'off', count: 0, stamped: false, flash: false, flood: false, reveal: 0, age: 0, lines: 0, prev: -1, ex: 0 };
    if (f < OP) return { index: -1, blink: 1, frame: f, kind: 'open', count: 0, stamped: false, flash: false, flood: false, reveal: 0, age: f, lines: 0, prev: -1, ex: 0 };
    let it = api.sequence[api.sequence.length - 1]; for (const s of api.sequence) if (f < s.f1) { it = s; break; }
    const age = f - it.f0, p = pages[it.index], last = it.kind === 'last', c41 = it.kind === 'case41', flash = it.flash > 0 && age >= it.flashAt;
    // which picture has the glass: 0 the form (or the plate, or the page), 1 the exhibit (case 41: its room), 2 case 41's telephone
    const ex = c41 ? (age >= it.ex2At ? 2 : 1) : it.exAt && age >= it.exAt ? 1 : 0, exAge = c41 ? (ex === 2 ? age - it.ex2At : age) : ex ? age - it.exAt : age;
    const reveal = ex && !c41 ? clamp((exAge + 1) / (it.exPaint + 1)) : c41 && ex === 2 ? clamp((exAge + 1) / (it.exPaint + 1)) : it.paint > 0 ? clamp((age + 1) / (it.paint + 1)) : 1;
    const stamped = c41 ? it.stampAt > 0 && age >= it.stampAt : age >= it.stampAt && !ex, lines = last ? it.lines.filter(x => age >= x).length : c41 ? it.words.filter(x => age >= x).length + (age >= it.outAt ? 1 : 0) : 0;
    const bar = last ? clamp((age - it.bar[0]) / Math.max(1, it.bar[1] - it.bar[0])) : 0, stmt = !!(last && it.stmt && age >= it.stmt[0] && age < it.stmt[1]);      // v11 owner21 clear2:
    const before = it.index > 0 ? api.sequence[it.index - 1] : null;
    const exB = ex === 1 && !c41 && it.exB > 0 && p.exB && exAge >= it.exB ? clamp((exAge - it.exB + 1) / (it.exPaint + 1)) : 0;      // v11 owner26 screens13: (0: the first picture; 0..1: the second coming up over it; 1: the second)
    return { index: it.index, id: p.id, kind: it.kind, frame: f, age, exB, count: p.count, outcome: p.outcome, stamped: last ? age >= it.stampAt : stamped, impact: (last || c41 || !ex) && age === it.stampAt && !it.stand && (it.stampAt > 0 || !c41), flash, flood: !!it.flood, reveal, lines, bar, ex, exAge, item: it, stmt,
      // (round 2) pic: the telephone's picture on this frame; hit: 0 the frame a stamp strikes, 1 the next, 2 home; cap: an exhibit still has its caption
      blink: BLINK(f),      // v11 owner18 files4: the level of a word that flashes (DECEASED, HOSPITAL) on this frame
      pic: c41 && ex === 2 ? TEL.pic(exAge) : 0, hit: (last ? age >= it.stampAt : stamped) && !it.stand ? Math.min(2, age - it.stampAt) : 2, cap: ex && !c41 && it.exCap > 0 && exAge >= (it.exB > 0 && !SMALL(P) ? it.exB + it.exPaint + 1 + CAP_B : it.exCap) /* v11 owner26 screens14: (the exhibit with a second picture keeps its bar: EXHIBIT A becomes EXHIBIT B in it, and it goes out, whole, CAP_B frames after the second picture is whole: the lens goes in and the frame's edge would slice it: second look) */ ? 0 : 1,
      prev: before && age === 0 && !before.flash && !last && !c41 && !before.exAt && !it.whole ? before.index : -1 };
  }
  /** The sheet that has the glass in state s: { canvas, luma }; under: the sheet it is written over while it is being written (an exhibit over its form). */
  function sheetAt(s) { const p = pages[s.index];
    if (s.kind === 'last') { const tot = s.item.lines[2]; return { top: p.sheet(s.stmt ? 9 : Math.min(4, s.lines), 1, P.sum === false ? 1 : smoother(clamp((s.age - (tot - 4)) / 4)), P.sum === false ? 2 : Math.min(2, Math.max(0, s.age - tot))) /* v11 owner26 screens11: (the sum closes over the four frames before its total; the total lands on two) */, under: null }; }      // v11 owner21 clear2: stmt      // v11 owner18 files4: (four steps, no bar)
    if (s.kind === 'case41') return { top: p.sheet(s.ex === 2 ? s.pic : 0, s.lines, s.lines > s.item.words.length ? s.blink : 1), under: s.ex === 2 && s.reveal < 1 ? p.sheet(0, s.lines) : null };
    if (s.ex && s.exB >= 1) return { top: s.cap || !p.exBBare ? p.exB : p.exBBare, under: null };      // v11 owner26 screens13:
    if (s.ex) return { top: s.cap ? p.ex : p.exBare, under: s.reveal < 1 ? { canvas: p.canvas, luma: p.lumaBase } : null };
    return { top: { canvas: p.canvas, luma: p.lumaBase }, under: null }; }
  /** The lit share of the raster in state s, and how much of that light is the tube's second colour: [luma, alarm]. */
  function light(s) {
    if (s.index < 0) return [s.kind === 'open' && s.frame >= OPENING.bar ? 0.012 * P.lumaScale : 0, 0]; const p = pages[s.index], strike = s.impact ? P.strike : 1, sh2 = sheetAt(s); let lit = sh2.top.luma * s.reveal + (sh2.under ? sh2.under.luma * (1 - s.reveal) : 0), red = 0;
    if (s.prev >= 0 && glow > 0) lit += glow * pages[s.prev].luma;
    if (Math.round(LN * s.reveal) < LN) lit += 0.5 / LN;
    if (s.stamped && p.stamp) { lit += p.stamp.share * strike; red += p.stamp.share * strike; if (s.impact && s.flood && P.flood > 0) { lit += P.flood; red += P.flood; } }
    if (s.flash) red = lit;
    return [lit * P.lumaScale, lit > 0 ? red / lit : 0];
  }
  /** The words for the visor at t, as a page that is read: { key, phrase, red, level, lines, scroll, index }. */
  function visorAt(t) {
    const s = stateAt(t); if (s.index < 0) return { key: '', phrase: '', red: false, level: 0, lines: [], scroll: 0, index: -1 };
    const p = pages[s.index], scroll = r3(0.5 + 4 * s.age / fps);
    if (s.kind !== 'last') { const settled = s.stamped && s.item.dur >= 12 && s.age >= s.item.stampAt + 3; return { key: s.index + (settled ? 's' : ''), phrase: settled ? 'SETTLED' : p.visor.phrase, red: settled, level: 1, lines: p.visor.lines, scroll, index: s.index }; }
    const k = Math.min(4, s.stamped ? 4 : Math.min(3, s.lines)); return { key: s.index + '.' + k, phrase: k ? p.visor.phrases[k - 1] : '', red: k === 4, level: k ? 1 : 0, lines: p.visor.lines.slice(0, p.visor.upto[k]), scroll: 0.5, index: s.index };
  }
  /** What the script flashes, for the rules on flashing pictures. */
  function safety() {
    const fl = api.sequence.filter(i => i.flash).map(i => i.f0 + i.flashAt), most = fl.reduce((m, f) => Math.max(m, fl.filter(x => x >= f && x < f + fps).length), 0);
    return { flashFrames: fl, mostInOneSecond: most, smallestGap: fl.length > 1 ? Math.min(...fl.slice(1).map((x, i) => x - fl[i])) : null, strikeFrames: api.sequence.filter(i => !i.stand && !i.noStamp && (i.kind !== 'case41' || i.stampAt > 0)).map(i => i.f0 + i.stampAt), floods: api.sequence.filter(i => i.flood && !i.stand && !i.noStamp).map(i => i.f0 + i.stampAt) };
  }
  /** Sheet c (one row per raster line) into g, its top left at x, y: every raster line three rows. */
  // v11 owner26 screens5: (the cure of the cut heading: while a page is written, its type comes line of type by line of type, whole, as the writing line passes under it; and of the page
  // v11 owner26 screens5:  it is written over, only the lines of type wholly under the writing line still stand: blitUnder)
  const whole = (hi, rows, up) => { for (let q = 0; q < 3; q++) for (const b of hi.boxes || []) if (b[0] < rows && rows < b[1]) rows = up ? b[0] : b[1]; return rows; };
  const blit = (g, c, x, y, w = c.width, n = c.height) => { g.drawImage(c, 0, 0, w, n, x, y, w, n * S); if (c.hi && w === W) { const r = n < c.height ? Math.max(0, whole(c.hi, n * S, true)) : n * S; if (r > 0) g.drawImage(c.hi, 0, 0, w, r, x, y, w, r); } };
  const blitUnder = (g, c, x, y, n) => { g.drawImage(c, 0, 0, c.width, c.height, x, y, c.width, c.height * S); if (c.hi) { const r = Math.min(H, whole(c.hi, n * S, false)); if (r < H) g.drawImage(c.hi, 0, r, W, H - r, x, y + r, W, H - r); } };      // v11 owner26 screens4: (its layer of type over it, as far down as the sheet is written)
  function paint(g, s, x, y) {
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(x + R.x, y + R.y, R.w, R.h); g.clip();
    g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(x, y, W, H);
    if (s.index >= 0) { const p = pages[s.index], last = s.kind === 'last', sh2 = sheetAt(s);
      // the page jumps two lines when a stamp lands
      // v11 owner26 screens7: AN EXHIBIT DEVELOPS. A picture that takes the whole glass (a case's exhibit; case 41's telephone) is not written line by line like a page of type: it comes up as a
      // v11 owner26 screens7: photograph does, out of the dark, its lights first, over the same frames the writing took (exPaint + 1); its caption stands when the picture is whole (case 41's
      // v11 owner26 screens7: caption, which was there before, stands throughout). dev: this frame is one of those. No instant is changed. P.develop === false = written line by line, as it was.
      const dev = P.develop !== false && s.ex && s.reveal < 1 && (s.kind === 'form' || (s.kind === 'case41' && s.ex === 2));
      const jolt = s.impact && !last ? 2 * S : 0, n = dev ? LN : Math.round(LN * s.reveal);
      // after-glow of the page before
      if (s.prev >= 0 && glow > 0) { const q = pages[s.prev]; g.globalAlpha = glow; blit(g, q.canvas, x, y); if (q.stamp) blit(g, q.stamp.canvas, x + q.stamp.x, y + q.stamp.line * S); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; }
      // what the page is written over: the opening (the first page), its own form (an exhibit), its room (case 41's telephone)
      if (n < LN) { if (s.index === 0 && OP > 0 && !s.ex && P.overOpen) blitUnder(g, openAt(OP - 1), x, y, n) /* v11 owner26 screens11: (the fault hunt, N7: for six frames the first form stood over the lower half of the opening: INC-751 above PEOPLE IT HURT 0041. The opening goes in one frame; the form is written on a clear glass. P.overOpen: as it was) */; else if (sh2.under) { g.globalCompositeOperation = 'source-over'; blitUnder(g, sh2.under.canvas, x, y, n); } g.fillStyle = '#000'; g.fillRect(x + R.x, y + R.y, R.w, n * S); g.globalCompositeOperation = s.prev >= 0 && glow > 0 ? 'lighter' : 'source-over'; }
      blit(g, sh2.top.canvas, x, y + jolt, W, n); g.globalCompositeOperation = 'source-over';
      { const tl = telLand(s); if (tl === 0 || tl === 1) { const c = sh2.top.canvas, kk = tl === 0 ? 1.04 : 1.013, cx = x + W / 2, cy = y + H * 0.42; g.save(); g.translate(cx, cy); g.scale(kk, kk); g.translate(-cx, -cy); g.drawImage(c, 0, 0, W, LN, x, y, W, LN * S); g.restore(); if (c.hi) { g.fillStyle = '#000'; for (const b of c.hi.boxes || []) g.fillRect(x + R.x, y + b[0], R.w, b[1] - b[0]); g.drawImage(c.hi, 0, 0, W, H, x, y, W, H); } } }      // v11 owner26 screens8:
      // v11 owner26 screens5: (a line of type that stands on the same rows of BOTH pages, case 41's caption under its room and under its telephone, is not taken away and
      //  brought back as the writing line passes it: it stands whole throughout. Every other line of the page underneath goes, whole, when the writing line reaches it.)
      if (n < LN) { const u = s.index === 0 && OP > 0 && !s.ex ? (P.overOpen ? openAt(OP - 1) : null) : sh2.under ? sh2.under.canvas : null, tb = sh2.top.canvas.hi ? sh2.top.canvas.hi.boxes || [] : [];
        if (u && u.hi) for (const b of u.hi.boxes || []) if (b[0] < n * S && n * S < b[1] && tb.some(q => q[0] === b[0] && q[1] === b[1])) g.drawImage(u.hi, 0, Math.max(0, b[0]), W, b[1] - Math.max(0, b[0]), x, y + Math.max(0, b[0]), W, b[1] - Math.max(0, b[0])); }
      // v11 owner26 screens5: ("DECEASED lands like a stamp": on the frame the page is whole the outcome's word is a sixth larger and at full drive, on the next a twentieth, then home and flashing as it did)
      if (dev) { const c = sh2.top.canvas, u = s.reveal, pass = 1, nS = s.item.exPaint + 1, kS = Math.round(u * nS), a = clamp((kS - 1) / (nS - 1)) /* v11 owner26 screens12: (the fault hunt, N47: an even dissolve: the picture squared on its first frame, then a sixth nearer itself on each) */, X = () => g.drawImage(c, 0, 0, W, LN, x, y, W, LN * S);      // v11 owner26 screens7:
        g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(x + R.x, y + R.y, R.w, R.h); X(); g.globalCompositeOperation = 'multiply'; for (let k = 0; k < pass; k++) X(); g.globalCompositeOperation = 'source-over';      // (the picture times itself: its lights stay, its shadows go down)
        if (a > 0) { g.globalAlpha = a; X(); g.globalAlpha = 1; }
        // v11 owner26 screens14: (the director: "the exhibit's red header block must not stand alone for six frames while the picture develops (bring both up together)": a
        //  block at full drive is its own square, so the multiply left it whole from the first frame. The head bar and the caption bar come up with the picture, a seventh a frame.)
        if (s.kind === 'form' && !SMALL(P)) { const F = frameOf(R), L = F.L, bh = (L.name === 'full' ? 20 : 16) * S; g.globalAlpha = clamp(1 - Math.pow(kS / nS, 3)) /* (first look: with 1 - k/n the red blocks still stood bright over a dark picture: the tube lifts a low signal hard. The cube) */; g.fillStyle = '#000'; g.fillRect(x + R.x, y + F.y(L.barY), R.w, bh); g.fillRect(x + R.x, y + F.y(L.exh.capY - 3), R.w, 20 * S); g.globalAlpha = 1; }
        if (s.kind === 'case41' && c.hi) g.drawImage(c.hi, 0, 0, W, H, x, y, W, H); }
      if (s.ex && s.exB > 0 && s.exB < 1 && p.exB) { const F = frameOf(R), L = F.L, ya = SMALL(P) ? 0 : F.y(L.exh.top) - S, yb = SMALL(P) ? H : F.y(L.exh.capY - 3) - S; /* v11 owner26 screens14: (the picture's rows only: the bar under it stays whole and its letter turns from A to B on the frame the second picture is whole. First look: dissolved with the picture, the block stood without a letter for two frames) */ g.save(); g.beginPath(); g.rect(x, y + ya, W, yb - ya); g.clip(); g.globalAlpha = s.exB; g.drawImage(p.exB.canvas, 0, 0, W, LN, x, y, W, LN * S); g.restore(); g.globalAlpha = 1; }      // v11 owner26 screens13: (the second picture comes up over the first: a six-frame dissolve, as a picture develops)
      if (p.word && !s.ex && (s.kind === 'form' || s.kind === 'plate')) { const ld = landOf(s), kk = ld === 0 ? 1.16 : ld === 1 ? 1.05 : 1, B = p.wordBox; g.globalCompositeOperation = 'lighter'; g.globalAlpha = kk > 1 ? 1 : s.blink;
        if (kk > 1 && B) { g.save(); g.translate(x + B[0], y + jolt + B[1]); g.scale(kk, kk); g.translate(-(x + B[0]), -(y + jolt + B[1])); blit(g, p.word, x, y + jolt, W, n); g.restore(); } else blit(g, p.word, x, y + jolt, W, n); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }      // v11 owner18 files4: the outcome's word, flashing
      // the line being written
      if (n < LN) { g.fillStyle = grey(0.5); g.fillRect(x + R.x, y + n * S, R.w, S); }
      // (round 2, the craft watcher's finding 10: the form's stamp stays with the form while its room is written over it: under the line being written)
      if (n < LN && s.ex && s.kind === 'form' && p.stamp && s.age >= s.item.stampAt) { g.save(); g.beginPath(); g.rect(x + R.x, y + R.y + (n + 1) * S, R.w, R.h - (n + 1) * S); g.clip(); blit(g, p.stamp.canvas, x + p.stamp.x, y + p.stamp.line * S); g.restore(); }
      if (s.stamped && p.stamp && !s.stmt /* v11 owner21 clear2: */) { const stp = s.hit < 2 && p.stamp.hits ? (p.stamp.hits()[s.hit] || p.stamp) : p.stamp, sx = x + stp.x, sy = y + stp.line * S + jolt; blit(g, stp.canvas, sx, sy);
        if (s.impact) { g.globalCompositeOperation = 'lighter'; for (let k = 1; k < P.strike; k++) blit(g, stp.canvas, sx, sy);
          if (s.flood && P.flood > 0) { g.fillStyle = `rgb(${Math.round(255 * P.flood)},0,0)`; g.fillRect(x, y, W, H); }
          g.globalCompositeOperation = 'source-over'; } }
      // red between two pages: for one frame everything on the tube is in its second colour
      if (s.flash) { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f00'; g.fillRect(x, y, W, H); g.globalCompositeOperation = 'source-over'; }
    }
    else if (s.kind === 'open') blit(g, openAt(s.frame), x, y);
    g.restore(); return light(s)[0];
  }
  const landOf = s => (s.index >= 0 && s.item && (s.kind === 'form' || s.kind === 'plate') ? Math.min(2, Math.max(-1, s.age - (s.item.paint || 0))) : 2);      // v11 owner26 screens5:
  // v11 owner26 screens8: (the 12th missed call LANDS: on the frame the telephone's glass changes to NO ANSWER / 12 MISSED CALLS, and on the next, the picture is a little larger about the
  // v11 owner26 screens8:  telephone: telLand 0, 1; 2 = at rest.) hintAt(t): what the glass's light should be told (gui.js _hintLight): a develop's light eased from what was up to what comes; a surge on a landing.
  const telLand = s => (s.kind === 'case41' && s.ex === 2 ? Math.min(2, Math.max(-1, s.exAge - TEL.ends)) : 2);
  function hintAt(t) { const s = stateAt(t); if (s.index < 0) return null;
    if (P.develop !== false && s.ex && s.reveal < 1 && (s.kind === 'form' || (s.kind === 'case41' && s.ex === 2))) { const n = s.item.exPaint + 1, k = Math.round(s.reveal * n), f0 = s.frame - k; return { from: (f0 + 0.5) / fps, to: (f0 + n + 0.5) / fps, k: k / n }; }
    const ld = landOf(s), tl = telLand(s); return ld === 0 ? { gain: 1.3 } : ld === 1 ? { gain: 1.12 } : tl === 0 ? { gain: 1.25 } : tl === 1 ? { gain: 1.1 } : null; }
  let key = null;
  /** Draw the screen for scene-local time t into the module's own canvas (only when it changed); returns true when the texture was updated. */
  function render(t) {
    const s = stateAt(t), k = [s.index, s.flash, s.stamped, s.impact, s.flood, s.reveal, s.lines, s.prev, s.ex, s.bar, s.pic, s.hit, s.cap, s.blink, s.stmt, s.kind === 'open' ? s.frame : '', s.kind === 'last' ? Math.min(s.age, 40) /* v11 owner26 screens11: (the sum's frames) */ : '', s.exB || 0 /* v11 owner26 screens13: */, landOf(s) /* v11 owner26 screens5: */, telLand(s) /* v11 owner26 screens8: */].join('|'); if (k === key) return false; key = k;
    paint(ctx, s, 0, 0); [api.luma, api.alarm] = light(s); texture.userData.luma = api.luma; texture.userData.alarm = api.alarm; texture.needsUpdate = true; return true;
  }
  Object.assign(api, { stateAt, visorAt, safety, render,
    lightAt(t) { return light(stateAt(t)); },
    draw(g, t, x = 0, y = 0) { return paint(g, stateAt(t), Math.round(x), snap(y)); },
    /** The whole timed sequence as ONE live page of the Gui's viewer: draw(g, W, H, info) paints the picture for info.t - lead seconds (info.t = seconds since the viewer opened).
     *  A lead far below zero (-60) is the sequence long over: the board paper standing, APPROVED on it (what the film puts on the other three candidates' glass). */
    viewerLive({ lead = 0 } = {}) { return { live: true, raw: true, h: R.h, hint: tt => { const h = hintAt((tt || 0) - lead); return h && h.from !== undefined ? { ...h, from: h.from + lead, to: h.to + lead } : h; } /* v11 owner26 screens8: */, draw: (g, w, h, info) => { paint(g, stateAt(((info && info.t) || 0) - lead), -R.x, -R.y); } }; } });
  return api;
}
