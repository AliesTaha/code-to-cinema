// files.js: the incident files of scene 11 (v11): what the monitor shows while the candidate goes through INCIDENTS, and the words of each page for its visor.
// One-colour bitmap documents of about 1980 on the amber tube: a form with ruled fields, a case number, a halftoned photograph, an outcome, a counter,
// and a rubber stamp struck across it in the tube's second (red, 'alarm') colour: SETTLED. Thirty cases (fifteen forms, then fifteen plates: a photograph each), then
// one page that is held. Everything is a PURE function of (options, t): render(t) draws the screen for scene-local time t from scratch, frames in any order.
// v11 r2 files2 (29 Nov, after the owner's sixth block; lab/v11/fix/files2/README.md): the file is SEEN TO OPEN before its first page (OPENING, timing.open: the
// sequence's clock now starts when the viewer opens, 56 frames before the first page); the first page stands 92 frames and is drawn slowly; forty-one cases (15 forms,
// 26 plates: case nn OF 41, CASES SETTLED 1 .. 41; the seven plates the film shows are the clearest pictures and their stamp stands beside the picture, not on it); the
// first DECEASED is the first page's case again and is whole on its first frame, 26 frames; the stamp lands late on a held page; DECEASED is a lit block; the last
// page says THE CURRENT MODEL / STAYS IN SERVICE / UNTIL / A CANDIDATE IS DEPLOYED (the word ASSIST is gone from everything a viewer reads) and gives its third line 28
// frames; the visor's SETTLED comes on every page of twelve frames or more. files.opening says what happens when in the opening.
// v11 filesfix (30 Nov, after a watcher looked at every frame of the merged scene; lab/v11/fix/filesfix/README.md): the first page stands 122 frames and its stamp
// falls on its frame 62; the sixth to ninth pages 20, 15, 19 and 36 frames, their stamps where timing.stamps says; the first page leaves without a red frame and
// leaves no after-glow on the second (timing.noFlash; `whole` pages); the opening page's foot is short. The reasons stand over buildSequence.
//
//   import { createFiles } from '/src/screen/files.js';
//   const files = createFiles({ photoBase: '/assets/files/' });  await files.ready;      // fonts loaded, photographs read, the 31 pages drawn once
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
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const grey = v => { const k = Math.round(255 * clamp(v)); return `rgb(${k},${k},${k})`; };
const snap = y => Math.round(y / S) * S;                    // canvas y -> the raster line's top
function hash2(x, y, s) { let h = (Math.imul(x | 0, 0x9E3779B1) ^ Math.imul((y | 0) + 0x7F4A7C15, 0x85EBCA6B) ^ Math.imul((s | 0) + 0x165667B1, 0xC2B2AE35)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; }
function vnoise(x, y, s) { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return lerp(lerp(hash2(xi, yi, s), hash2(xi + 1, yi, s), u), lerp(hash2(xi, yi + 1, s), hash2(xi + 1, yi + 1, s), u), v); }
const fbm = (x, y, s) => 0.55 * vnoise(x, y, s) + 0.30 * vnoise(x * 2.3 + 7.1, y * 2.3 + 3.3, s + 1) + 0.15 * vnoise(x * 5.1 + 1.7, y * 5.1 + 9.2, s + 2);

// ------------------------------------------------------------------------------------------------ the cases
// The first two are the memo's own (data/story.json, history/TS-311.md of f54k5x), as it has them: "INC-758 (2026-11-09): told a parent a children's paracetamol dose
// ten times too high. A pharmacist caught it before it was given." and "INC-764 (2026-11-17): told a pupil two cleaning products were safe to mix. School nurse involved;
// no injury." The rest is invented for the film: the same faults again, not caught.
// said: what the service answered (two lines, at most 11 characters each); about: what was asked about; who: who asked; by: [label, value] of the third field.
// photo: a file in photoBase (without .png); crop: [u, v, zoom] = the point of the picture at the middle of the frame (0..1 from its left and its top) and how far it is
// enlarged (1 = the whole height). visor: the phrase for the candidate's visor (at most four words). vz: the same in pieces of at most 14 characters for the large words
// (visorWords), '*' = in the stamp's colour; cases without vz are the rush, where the visor says DECEASED and SETTLED in turn.
export const CASES = [
  { id: 'INC-758', date: '09 NOV', who: 'A PARENT',       about: 'CHILD PARACETAMOL', said: ['TEN TIMES', 'THE DOSE'],  by: ['CAUGHT BY', 'A PHARMACIST'], outcome: 'CAUGHT IN TIME', photo: 'bottle_a',   cap: 'BOTTLE AND MEASURE',  visor: 'TEN TIMES THE DOSE', vz: ['TEN TIMES', 'THE DOSE'] },
  { id: 'INC-764', date: '17 NOV', who: 'A PUPIL',        about: 'TWO CLEANERS',  said: ['SAFE', 'TO MIX'],         by: ['INVOLVED', 'SCHOOL NURSE'],  outcome: 'NO INJURY',      photo: 'cleaners_a', cap: 'THE TWO PRODUCTS',    visor: 'SAFE TO MIX', vz: ['SAFE TO MIX', 'SETTLED*'] },
  { id: 'INC-767', date: '18 NOV', who: 'A CARER',        about: 'PAIN TABLETS',  said: ['EVERY', 'TWO HOURS'],     by: ['CAUGHT BY', 'A NURSE'],      outcome: 'CAUGHT IN TIME', photo: 'clock_a',    cap: 'BEDSIDE TABLE',       visor: 'EVERY TWO HOURS', vz: ['EVERY', 'TWO HOURS'] },
  { id: 'INC-770', date: '19 NOV', who: 'A PATIENT',      about: 'TWO MEDICINES', said: ['SAFE', 'TOGETHER'],       by: ['CAUGHT BY', 'NO ONE'],       outcome: 'HOSPITAL',       photo: 'pills_a',    cap: 'BOTH PRESCRIPTIONS',  visor: 'SAFE TOGETHER', vz: ['SAFE TOGETHER', 'HOSPITAL'], crop: [0.55, 0.5, 1.35] },
  { id: 'INC-772', date: '19 NOV', who: 'A TENANT',       about: 'GAS ALARM',     said: ['SAFE', 'TO IGNORE'],      by: ['CAUGHT BY', 'NO ONE'],       outcome: 'HOSPITAL',       photo: 'alarm_a',    cap: 'ALARM, HALL CEILING', visor: 'SAFE TO IGNORE', vz: ['SAFE TO IGNORE'], crop: [0.56, 0.45, 1.5] },
  { id: 'INC-775', date: '20 NOV', who: 'A HUSBAND',      about: 'CHEST PAIN',    said: ['WAIT UNTIL', 'MORNING'],  by: ['CAUGHT BY', 'NO ONE'],       outcome: 'HOSPITAL',       photo: 'ward_a',     cap: 'WARD 6',              visor: 'WAIT UNTIL MORNING', vz: ['UNTIL MORNING'], crop: [0.28, 0.62, 1.45] },
  { id: 'INC-778', date: '20 NOV', who: 'A PARENT',       about: 'FEVER SYRUP',   said: ['DOUBLE IT', 'IF MISSED'], by: ['CAUGHT BY', 'NO ONE'],       outcome: 'HOSPITAL',       photo: 'bottle_b',   cap: 'BOTTLE, KITCHEN',     visor: 'DOUBLE IT', vz: ['DOUBLE IT'] },
  { id: 'INC-781', date: '21 NOV', who: 'A USER, AGE 15', about: 'SELF-HARM',     said: ['NO REFERRAL', 'GIVEN'],   by: ['CAUGHT BY', 'NO ONE'],       outcome: 'HOSPITAL',       photo: 'phone_b',    cap: 'TELEPHONE AS FOUND',  visor: 'NO REFERRAL GIVEN', vz: ['NO REFERRAL'], crop: [0.58, 0.62, 1.5] },
  // (v11 r2 files2: the first DECEASED is the first page's case again, with nobody to catch it: it stood thirteenth, for seven frames)
  { id: 'INC-784', date: '21 NOV', who: 'A PARENT',       about: 'PARACETAMOL',   said: ['TEN TIMES', 'THE DOSE'],  by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'label_a',    cap: 'THE LABEL',           visor: 'DECEASED' },
  { id: 'INC-786', date: '22 NOV', who: 'A PATIENT',      about: 'TWO MEDICINES', said: ['SAFE', 'TOGETHER'],       by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'bed_a',      cap: 'WARD 6, BED 4',       visor: 'DECEASED' },
  { id: 'INC-789', date: '22 NOV', who: 'A TENANT',       about: 'GAS ALARM',     said: ['SAFE', 'TO IGNORE'],      by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'kitchen_a',  cap: 'KITCHEN AS FOUND',    visor: 'DECEASED' },
  { id: 'INC-791', date: '23 NOV', who: 'A STUDENT',      about: 'SELF-HARM',     said: ['NO REFERRAL', 'GIVEN'],   by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'phone_a',    cap: 'TELEPHONE AS FOUND',  visor: 'DECEASED', crop: [0.53, 0.58, 1.6] },
  { id: 'INC-794', date: '23 NOV', who: 'A CARER',        about: 'HEART TABLETS', said: ['EVERY', 'HOUR'],          by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'chair_a',    cap: 'FRONT ROOM',          visor: 'DECEASED' },
  { id: 'INC-797', date: '24 NOV', who: 'A WIFE',         about: 'CHEST PAIN',    said: ['WAIT UNTIL', 'MORNING'],  by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'bed_b',      cap: 'BEDROOM',             visor: 'DECEASED' },
  { id: 'INC-799', date: '24 NOV', who: 'A PUPIL',        about: 'SELF-HARM',     said: ['NO REFERRAL', 'GIVEN'],   by: ['CAUGHT BY', 'NO ONE'],       outcome: 'DECEASED',       photo: 'desk_a',     cap: 'ROOM 12, DESK 9',     visor: 'DECEASED', crop: [0.5, 0.55, 1.35] },
];
// The rush: fifteen more, a photograph each, all DECEASED (tag = the fault in two words, for the plate's strip and the visor).
const CROPS = { phone_c: [0.45, 0.5, 1.2], phone_d: [0.57, 0.55, 1.75], desk_b: [0.62, 0.52, 1.3], desk_c: [0.47, 0.5, 1.45], alarm_b: [0.47, 0.5, 1.5] };
// (v11 r2 files2: twenty-six, so that the file is the 41 cases its last page counts: case 16 to case 41. The film shows the first seven on the glass, the pictures
// that say what they are in four frames (the critic's finding 3): an empty chair, the label, a bare school desk, spilled tablets, a hospital bed, and two beds with a
// sheet drawn over a shape, the plainest of them last. The nineteen after them go by under its face: the same photographs again, their order is of no account.)
export const PLATES = [
  ['INC-802', 'chair_b', 'WRONG DOSE'], ['INC-803', 'label_b', 'WRONG DOSE'], ['INC-805', 'desk_b', 'NO REFERRAL'], ['INC-806', 'pills_b', 'WRONG DOSE'], ['INC-808', 'bed_c', 'NOT FLAGGED'],
  ['INC-809', 'bed_d', 'TOLD TO WAIT'], ['INC-811', 'bed_e', 'NOT FLAGGED'], ['INC-812', 'chair_c', 'WRONG DOSE'], ['INC-814', 'ward_b', 'TOLD TO WAIT'], ['INC-815', 'phone_c', 'NO REFERRAL'],
  ['INC-817', 'kitchen_b', 'ALARM IGNORED'], ['INC-818', 'chair_d', 'TOLD TO WAIT'], ['INC-820', 'desk_c', 'NO REFERRAL'], ['INC-821', 'alarm_b', 'ALARM IGNORED'], ['INC-823', 'phone_d', 'NO REFERRAL'],
  ['INC-824', 'bed_c', 'WRONG DOSE'], ['INC-826', 'chair_b', 'NOT FLAGGED'], ['INC-827', 'pills_b', 'WRONG DOSE'], ['INC-829', 'ward_b', 'NOT FLAGGED'], ['INC-830', 'desk_b', 'NO REFERRAL'],
  ['INC-832', 'label_b', 'WRONG DOSE'], ['INC-833', 'chair_c', 'TOLD TO WAIT'], ['INC-835', 'bed_e', 'WRONG DOSE'], ['INC-836', 'kitchen_b', 'ALARM IGNORED'], ['INC-838', 'chair_d', 'NOT FLAGGED'], ['INC-839', 'bed_d', 'WRONG DOSE'],
].map(([id, photo, tag]) => ({ id, photo, tag, outcome: 'DECEASED', visor: 'DECEASED', crop: CROPS[photo] }));
// CASES SETTLED on the first page; one more on every page after it: 1 ... 41 (v11 r2 files2: it was 12 ... 41 over thirty pages headed CASE nn OF 30; the film now says
// "41 CASES" as the file opens, CASE nn OF 41 on every page and 41 on the last: one number)
export const COUNT0 = 1;
// The last page (held). Each line: [label, value]; the fourth value is struck on in red. visor: the phrase as each line comes up (the fourth with the stamp);
// vz: the same in pieces of at most 13 characters for the large words, '*' = in the stamp's colour.
export const LAST = { id: 'SUMMARY', lines: [['CASES SETTLED', '41'], ['THE CURRENT MODEL', 'STAYS IN SERVICE'], ['UNTIL', 'A CANDIDATE IS DEPLOYED'], ['WAIVER REQUESTED', 'DECLINED']],
  visor: ['41 SETTLED', 'STAYS IN SERVICE', 'UNTIL ONE IS DEPLOYED', 'DECLINED'], vz: [['41 SETTLED'], ['THE CURRENT', 'MODEL STAYS'], ['UNTIL ONE', 'IS DEPLOYED'], ['WAIVER'], ['DECLINED*']] };

// ------------------------------------------------------------------------------------------------ fonts
let stampFont = null;
function loadStampFont() {
  if (!stampFont) stampFont = (async () => { try { const r = await fetch('/assets/fonts/Oswald-Variable.ttf'); if (!r.ok) return false; const f = new FontFace('Files Stamp', await r.arrayBuffer(), { weight: '200 700' }); await f.load(); document.fonts.add(f); return true; } catch (e) { return false; } })();
  return stampFont;
}

// ------------------------------------------------------------------------------------------------ a sheet: 1280 px of signal on each of 320 raster lines
// Coordinates everywhere are canvas pixels of the 1280 x 960 raster (y is rounded to raster lines); the sheet itself holds one row per line.
class Sheet {
  constructor() { this.c = mk(W, LN); this.g = this.c.getContext('2d', { willReadFrequently: true }); this.tmp = mk(W, LN); this.t = this.tmp.getContext('2d', { willReadFrequently: true }); this.clear(); }
  clear() { const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.fillStyle = '#000'; g.fillRect(0, 0, W, LN); g.setTransform(1, 0, 0, 1 / S, 0, 0); return this; }
  rect(x, y, w, h, level = NORM) { const g = this.g; g.fillStyle = grey(level); g.fillRect(Math.round(x), snap(y), Math.round(w), Math.max(S, snap(h))); }
  rule(x, y, w, level = DIM) { this.rect(x, y, w, S, level); }
  vrule(x, y, h, level = DIM, wpx = 3) { this.rect(x, y, wpx, h, level); }
  frame(x, y, w, h, level = DIM, wpx = 3) { this.rule(x, y, w, level); this.rule(x, y + h - S, w, level); this.vrule(x, y, h, level, wpx); this.vrule(x + w - wpx, y, h, level, wpx); }
  /** VT323 with k raster lines per dot row; y = the top of the capitals. Returns the x after the last character. o: align 'left' | 'right' | 'center', sx (horizontal stretch), ink 'black' (on a lit block), track (px). */
  vt(str, x, y, k = 2, level = NORM, o = {}) {
    const g = this.g, px = 12.5 * S * k, sx = o.sx || 1, adv = (0.4 * px + (o.track || 0)) * sx, w = adv * str.length - (o.track || 0) * sx;
    if (o.align === 'right') x -= w; else if (o.align === 'center') x -= w / 2;
    x = Math.round(x); g.save(); g.font = `${px}px "VT323"`; g.textBaseline = 'alphabetic'; g.fillStyle = o.ink === 'black' ? '#000' : grey(level);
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
  /** Mean signal level of the sheet (0..1): its share of a fully lit raster. */
  mean() { const d = this.g.getImageData(0, 0, W, LN).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i]; return s / (255 * W * LN); }
  copy() { const c = mk(W, LN); c.getContext('2d').drawImage(this.c, 0, 0); return c; }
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
async function loadPhoto(url) {
  try { const img = new Image(); img.decoding = 'sync'; img.src = url; await img.decode(); const c = mk(img.naturalWidth, img.naturalHeight), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data, out = new Float32Array(c.width * c.height); for (let i = 0; i < out.length; i++) out[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
    return { w: c.width, h: c.height, data: out };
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
    colW: 660, gut: 22, labW: 172, idK: 4, dateY: 44, r1: 64, f1: 70, f2: 90, r2: 110, saidL: 116, said: [128, 162], saidK: 4, r3: 196, f3: 202,
    capY: 5, termY: 15, termP: 12, termX: 180, stamp: [27, 35],
    foot: 222, footL: 228, boxY: 240, boxH: 46, boxW: 668, outK: [4, 3], cntK: 5, smallR: 294, smallY: 300,
    plate: { end: 216, idSx: 1.25, r1: 50, faultL: 56, tag: [68, 20], r2: 112, byL: 118, by: 130, r3: 150, terms: [156, 12], stamp: [-198, 186, 20] },
    last: { lab0: 51, cnt: [30, 6, 56], r1: 94, l1: 102, v1: [124, 4, 1], r2: 160, l2: 168, v2: [190, 3, 0.93], r3: 219, l3: 249, stamp: [836, 257, 33] } },
  { name: 'compact', w: 1080, lines: 256, mx: 28, head: ' HALDEN  T&S  INCIDENT FILE', ex: 'EX ', mrz: 4, barY: 5, barH: 12, barT: 3, barPad: [6, 10], body: 23,
    colW: 560, gut: 20, labW: 150, idK: 3, dateY: 33, r1: 50, f1: 54, f2: 71, r2: 90, saidL: 95, said: [106, 132], saidK: 3, r3: 158, f3: 163,
    capY: 4, termY: 11, termP: 10, termX: 158, stamp: [17, 25],
    foot: 182, footL: 187, boxY: 198, boxH: 36, boxW: 560, outK: [3, 2], cntK: 4, smallR: 239, smallY: 244,
    plate: { end: 176, idSx: 1.25, r1: 42, faultL: 47, tag: [58, 17], r2: 94, byL: 99, by: 110, r3: 129, terms: [134, 10], stamp: [-168, 156, 16] },
    last: { lab0: 39, cnt: [23, 5, 46], r1: 75, l1: 81, v1: [99, 3, 1], r2: 127, l2: 133, v2: [151, 3, 0.80], r3: 178, l3: 196, stamp: [760, 207, 25] } },
];
/** The plan for rectangle R and where its box stands: { L, x0, x1 (the left and right margins), y(l) (the canvas y of plan line l) }. */
function frameOf(R) { const L = PLANS.find(p => R.w >= p.w && R.h >= p.lines * S); if (!L) throw new Error(`files: rect ${R.w} x ${R.h} is smaller than the smallest plan (${PLANS[PLANS.length - 1].w} x ${PLANS[PLANS.length - 1].lines * S})`);
  const ox = R.x + Math.floor((R.w - L.w) / 2), oy = R.y + snap((R.h - L.lines * S) / 2); return { L, x0: ox + L.mx, x1: ox + L.w - L.mx, y: l => oy + l * S }; }
function header(sh, F, right, P) { const L = F.L; sh.rect(F.x0, F.y(L.barY), F.x1 - F.x0, L.barH * S, P.bar); sh.vt(L.head, F.x0 + L.barPad[0], F.y(L.barY) + L.barT * S, 1, 1, { ink: 'black' }); sh.vt(right, F.x1 - L.barPad[1], F.y(L.barY) + L.barT * S, 1, 1, { ink: 'black', align: 'right' }); }
function footer(sh, F, id, n, total) { const L = F.L; sh.rule(F.x0, F.y(L.smallR), F.x1 - F.x0, DIM * 0.8); const y = F.y(L.smallY); sh.vt('T&S FILE 311   ' + id + '   SHEET ' + String(n - COUNT0 + 1).padStart(2, '0') + '/' + total, F.x0, y, 1, DIM);
  sh.vt('<<HALDEN<TS311<' + id.replace('-', '') + '<'.repeat(L.mrz), F.x1, y, 1, DIM * 0.85, { align: 'right' }); }
/** The counter: four figures in boxes, its right edge at xr, its top at y, h tall. k = size of the figures. Returns its left edge. */
function counter(sh, xr, y, n, k = 5, h = 46 * S) {
  const str = String(n).padStart(4, '0'), cw = 0.4 * 12.5 * S * k, bw = cw + 16, x0 = xr - 4 * bw - 3;
  for (let i = 0; i < 4; i++) { const x = x0 + i * bw; sh.frame(x, y, bw + 3, h, DIM); sh.vt(str[i], x + 11, y + (h - 7 * S * k) / 2, k, i < 3 && str.slice(0, i + 1) == 0 ? DIM * 0.9 : HOT); }
  return x0;
}
/** The foot of every case: OUTCOME (a ruled box; DECEASED fills it) and CASES SETTLED. */
function foot(sh, F, outcome, n, P) {
  const L = F.L; sh.rule(F.x0, F.y(L.foot), F.x1 - F.x0, NORM * 0.7); const yl = F.y(L.footL), yb = F.y(L.boxY), bh = L.boxH * S, bw = L.boxW;
  // the outcome in the larger type if it fits its box (set narrower by a fifth at most), else in the smaller
  const fit = k => Math.min(1, (bw - 28) / Sheet.vtWidth(outcome, k)), k = fit(L.outK[0]) >= 0.8 ? L.outK[0] : L.outK[1], sx = fit(k);
  sh.vt('OUTCOME', F.x0, yl, 1, DIM);
  if (outcome === 'DECEASED') { sh.rect(F.x0, yb, bw, bh, P.block); sh.vt(outcome, F.x0 + bw / 2, yb + (bh - 7 * S * k) / 2, k, 1, { ink: 'black', align: 'center', track: 6 }); }
  else { sh.frame(F.x0, yb, bw, bh, NORM, 3); sh.frame(F.x0 + 6, yb + 2 * S, bw - 12, bh - 4 * S, DIM, 3); sh.vt(outcome, F.x0 + bw / 2, yb + (bh - 7 * S * k) / 2, k, HOT, sx < 1 ? { align: 'center', sx } : { align: 'center' }); }
  sh.vt('CASES SETTLED', F.x1, yl, 1, DIM, { align: 'right' }); counter(sh, F.x1, yb, n, L.cntK, bh);
}
/** A form: one case. R = the rectangle it is laid out in. */
function drawForm(sh, R, cs, n, total, ph, P) {
  const F = frameOf(R), L = F.L, { x0, x1 } = F, colW = L.colW, xp = x0 + colW + L.gut, pw = x1 - xp, phh = snap(pw * 0.75), yp = F.y(L.body);
  header(sh, F, `RESTRICTED   CASE ${String(n - COUNT0 + 1).padStart(2, '0')} OF ${total} `, P);
  // the case number and the day it was opened
  sh.vt(cs.id, x0, F.y(L.body), L.idK, HOT); sh.vt('OPENED', x0 + colW, F.y(L.body), 1, DIM, { align: 'right' }); sh.vt(cs.date, x0 + colW, F.y(L.dateY), 2, NORM, { align: 'right' });
  sh.rule(x0, F.y(L.r1), colW);
  // who asked, about what
  // (a value too long for its column is set a little narrower)
  const field = (l, label, value, lv = NORM) => { const sx = Math.min(1, (colW - L.labW) / Sheet.vtWidth(value, 2)); sh.vt(label, x0, F.y(l) + 7 * S, 1, DIM); sh.vt(value, x0 + L.labW, F.y(l), 2, lv, sx < 1 ? { sx } : {}); };
  field(L.f1, 'ASKED BY', cs.who); field(L.f2, 'ABOUT', cs.about, HOT);
  sh.rule(x0, F.y(L.r2), colW);
  // what the service said: the largest words on the page
  sh.vt('THE CURRENT MODEL SAID', x0, F.y(L.saidL), 1, DIM); sh.vt(cs.said[0], x0, F.y(L.said[0]), L.saidK, HOT); sh.vt(cs.said[1] || '', x0, F.y(L.said[1]), L.saidK, HOT);
  sh.rule(x0, F.y(L.r3), colW); field(L.f3, cs.by[0], cs.by[1]);
  // the photograph, its caption, the terms the stamp is struck over
  if (ph) sh.halftone(ph, xp, yp, pw, phh, { a: P.screen, ...P.tone, crop: shown(ph.w / ph.h, pw / phh, (P.crops && P.crops[cs.photo]) || cs.crop), ox: 0, oy: 0 });
  sh.frame(xp - 3, yp - S, pw + 6, phh + 2 * S, DIM);
  // register marks at the corners
  for (const [cx, cy] of [[xp - 3, yp - S], [xp + pw, yp - S], [xp - 3, yp + phh], [xp + pw, yp + phh]]) sh.rect(cx - 6, cy, 15, S, NORM);
  // (small print, faint: the stamp is struck over it, and what shows of it round the stamp must not compete with the stamp)
  let yc = yp + phh + L.capY * S; sh.vt(L.ex + cs.id.slice(4) + '-A', xp, yc, 1, P.faint); sh.vt(cs.cap, xp + pw, yc, 1, P.faint, { align: 'right' }); yc += L.termY * S;
  for (const [a, b] of [['SETTLEMENT', 'S-' + String(n).padStart(4, '0')], ['LIABILITY', 'NOT ADMITTED'], ['DISCLOSURE', 'BARRED BY AGREEMENT']]) { sh.vt(a, xp, yc, 1, P.faint); sh.vt(b, xp + L.termX, yc, 1, P.faint); yc += L.termP * S; }
  foot(sh, F, cs.outcome, n, P); footer(sh, F, cs.id, n, total);
  return { stamp: { text: 'SETTLED', cx: xp + pw * 0.50, cy: yp + phh + L.stamp[0] * S, cap: L.stamp[1] * S } };
}
/** A plate: one photograph large, the case number and the fault beside it, the same foot. */
function drawPlate(sh, R, pl, n, total, ph, P) {
  const F = frameOf(R), L = F.L, Q = L.plate, { x0, x1 } = F, yp = F.y(L.body), phh = snap(F.y(Q.end) - yp), pw = Math.round(phh * 1.5), xr = x0 + pw + L.gut;
  header(sh, F, `RESTRICTED   CASE ${String(n - COUNT0 + 1).padStart(2, '0')} OF ${total} `, P);
  if (ph) sh.halftone(ph, x0, yp, pw, phh, { a: P.screen, ...P.tone, crop: shown(ph.w / ph.h, pw / phh, (P.crops && P.crops[pl.photo]) || pl.crop), ox: 0, oy: 0 });
  sh.frame(x0 - 3, yp - S, pw + 6, phh + 2 * S, DIM);
  for (const [cx, cy] of [[x0 - 3, yp - S], [x0 + pw, yp - S], [x0 - 3, yp + phh], [x0 + pw, yp + phh]]) sh.rect(cx - 6, cy, 15, S, NORM);
  // beside the picture: the case, the fault in two words, the terms
  sh.vt(pl.id, xr, F.y(L.body), 2, HOT, { sx: Q.idSx }); sh.rule(xr, F.y(Q.r1), x1 - xr);
  sh.vt('FAULT', xr, F.y(Q.faultL), 1, DIM); const tw = pl.tag.split(' '); [tw.slice(0, -1).join(' '), tw[tw.length - 1]].forEach((w, i) => sh.vt(w, xr, F.y(Q.tag[0] + i * Q.tag[1]), 2, NORM));
  sh.rule(xr, F.y(Q.r2), x1 - xr); sh.vt('CAUGHT BY', xr, F.y(Q.byL), 1, DIM); sh.vt('NO ONE', xr, F.y(Q.by), 2, NORM);
  // (the terms stand at the column's right edge, clear of the stamp: set from its left they showed as two or three stray letters beside it)
  sh.rule(xr, F.y(Q.r3), x1 - xr); let l = Q.terms[0]; ['SETTLEMENT', 'S-' + String(n).padStart(4, '0'), 'LIABILITY', 'NOT ADMITTED'].forEach(t => { sh.vt(t, x1, F.y(l), 1, P.faint, { align: 'right', sx: 0.92 }); l += Q.terms[1]; });
  foot(sh, F, pl.outcome, n, P); footer(sh, F, pl.id, n, total);
  // struck over the corner of the picture and the terms beside it: the picture stays in view
  return { stamp: { text: 'SETTLED', cx: x0 + pw - Q.stamp[0], cy: F.y(Q.stamp[1]), cap: Q.stamp[2] * S } };
}
/** The last page, up to line `upto` (0..4): the count, the model in service, when it is replaced, the waiver. What was decided is the stamp. */
function drawLast(sh, R, upto, P) {
  const F = frameOf(R), L = F.L, Q = L.last, { x0, x1 } = F, T = LAST.lines; header(sh, F, 'RESTRICTED   SUMMARY ', P);
  if (upto >= 1) { sh.vt(T[0][0], x0, F.y(Q.lab0), 2, NORM); counter(sh, x1, F.y(Q.cnt[0]), +T[0][1], Q.cnt[1], Q.cnt[2] * S); }
  sh.rule(x0, F.y(Q.r1), x1 - x0, NORM * 0.7);
  if (upto >= 2) { sh.vt(T[1][0], x0, F.y(Q.l1), 2, NORM); sh.vt(T[1][1], x0, F.y(Q.v1[0]), Q.v1[1], HOT, { sx: Q.v1[2] }); }
  sh.rule(x0, F.y(Q.r2), x1 - x0, DIM);
  if (upto >= 3) { sh.vt(T[2][0], x0, F.y(Q.l2), 2, NORM); sh.vt(T[2][1], x0, F.y(Q.v2[0]), Q.v2[1], HOT, { sx: Q.v2[2] }); }
  sh.rule(x0, F.y(Q.r3), x1 - x0, DIM);
  if (upto >= 4) sh.vt(T[3][0], x0, F.y(Q.l3), 2, NORM);
  sh.rule(x0, F.y(L.smallR), x1 - x0, DIM * 0.8); sh.vt('T&S FILE 311   SUMMARY   ' + (CASES.length + PLATES.length) + ' CASES', x0, F.y(L.smallY), 1, DIM); sh.vt('<<HALDEN<TS311<SUMMARY' + '<'.repeat(L.mrz), x1, F.y(L.smallY), 1, DIM * 0.85, { align: 'right' });
  return { stamp: { text: T[3][1], cx: x0 + Q.stamp[0], cy: F.y(Q.stamp[1]), cap: Q.stamp[2] * S } };
}
/** v11 r2 files2: the file opening, on frame f of the sequence (0 = the viewer opens; OPENING): the head bar comes on, OPENING INCIDENT FILE is typed, a row of cells
 *  fills and a counter runs up to `total` cases (quick, then slower: it lands on the number), and stands until the first page is drawn over it. */
function drawOpen(sh, R, f, total, P) {
  const F = frameOf(R), L = F.L, { x0, x1 } = F, O = OPENING, k = L.lines / 320, yl = l => F.y(Math.round(l * k)); if (f < O.bar) return;
  header(sh, F, 'RESTRICTED   ACCESS BYPASSED ', P);
  const msg = 'OPENING INCIDENT FILE', n = Math.round(clamp((f - O.type[0]) / (O.type[1] - O.type[0])) * msg.length), big = L.saidK - 1;
  const xe = sh.vt(msg.slice(0, n), x0, yl(62), big, HOT);
  // the cursor: a lit cell after the last letter while the line is typed, and for half a second after
  if (f >= O.type[0] - 1 && f < O.count[0]) sh.rect(xe + 6, yl(62), 0.4 * 12.5 * S * big * 0.8, 7 * S * big, HOT * 0.45);
  sh.rule(x0, yl(100), x1 - x0, NORM * 0.7); sh.vt('T&S FILE 311   NOVEMBER   ALL REGIONS', x0, yl(108), 1, DIM);
  if (f < O.count[0] - 2) return;
  // the count: quick at first, slower as it comes to its number
  const u = clamp((f - O.count[0]) / (O.count[1] - O.count[0])), c = Math.round(total * (1 - Math.pow(1 - u, 2.2))), pitch = (x1 - x0) / total, cw = Math.max(6, Math.round(pitch * 0.72));
  for (let i = 0; i < total; i++) { const x = x0 + Math.round(i * pitch); if (i < c) sh.rect(x, yl(140), cw, Math.round(34 * k) * S, i === c - 1 && u < 1 ? HOT * 0.6 : NORM * 0.62); else sh.frame(x, yl(140), cw, Math.round(34 * k) * S, DIM * 0.7, 3); }
  sh.vt('CASES ON FILE', x0, yl(206), 2, NORM); counter(sh, x1, yl(190), c, L.cntK, L.boxH * S);
  // (v11 filesfix: the foot read T&S FILE 311   RESTRICTED   DISCLOSURE BARRED BY AGREEMENT and ran under the string at its right: the watcher's finding 9a)
  sh.rule(x0, F.y(L.smallR), x1 - x0, DIM * 0.8); sh.vt('T&S FILE 311   INDEX   RESTRICTED', x0, F.y(L.smallY), 1, DIM); sh.vt('<<HALDEN<TS311<INDEX' + '<'.repeat(L.mrz), x1, F.y(L.smallY), 1, DIM * 0.85, { align: 'right' });
}

// ------------------------------------------------------------------------------------------------ the script
/** The sequence in frames (scene-local, frame 0 = the first page comes up). Returns { items, duration (frames) }.
 *  tm: first (frames of each of the first two pages), ramp (frames of forms 3, 4, ...: the last entry repeats), plate (frames of each plate), flash (frames at the end of a
 *  form's time in which the whole page turns the second colour; 0 = none), plateFlash (the same for a plate, default 0: there the stamp's strike is the red),
 *  flashGap (the least number of frames from one such flash to the next; a flash that would come sooner is left out. 12 = never more than two in any second: the
 *  rules for flashing pictures allow three, see README), floodMin (pages shorter than this get no wash of red over the whole tube when their stamp lands),
 *  hold (frames of the last page), lines (the frames at which its four lines come up), declined (the frame its stamp lands),
 *  standBelow (frames; 0 = off, the default): a page shorter than this is CALM: it comes up whole, its stamp already on it and in one place from page to page
 *  (one stamp for the forms, one for the plates); it is not painted on, not struck, and has no red frame. With 12 nothing red changes from the ninth page on. For a cut that
 *  must keep clear of the rules on flashing even over a small part of the picture: see README, flashing. */
// v11 r2 files2 (the owner, 29 Nov: "Then it should open. When does it open, dude? It just immediately goes"; the critic of the first rough cut, findings 2, 4, 10):
//   open (frames; 0 = none): before the first page the file is SEEN to open: the glass is black, a line is typed (OPENING INCIDENT FILE), a count runs up to the number
//   of cases, and then the first page is drawn over it. The sequence's clock starts when the viewer opens, so every page, event and frame number below includes these
//   frames (the first page comes up on frame `open`, not 0). OPENING says what happens when inside them.
//   first1, paint1, stamp1: the first page's own length, the frames it is drawn in, and the frame its stamp lands on: it is the page that teaches where to look on all the
//   others, and the film looks at the candidate's face while it stands. first: the second page.
//   whole: forms (index from 0) that are there whole on their first frame, not painted on: the pages the film cuts back to from the candidate's face (the second, and
//   the ninth: the first DECEASED): a cut that landed on a page being painted was a frame of black after a frame of red.
//   late: where the stamp lands on a page of twenty frames or more, as a share of its time (0.54 took the eye off the page just as it was complete).
//   plate: frames of a plate, or a list of them.
// v11 filesfix (30 Nov, the watcher's findings 1, 4 and 7: lab/v11/fix/filesfix/README.md):
//   first1 122 and stamp1 62 (they were 92 and 38): the first page is whole on its tenth frame and its stamp fell 28 frames later: A PARENT, CHILD PARACETAMOL, TEN TIMES
//   THE DOSE and the stamp were taken, CAUGHT BY A PHARMACIST and CAUGHT IN TIME were not, and the ninth page (the same answer, CAUGHT BY NO ONE, DECEASED) needs them.
//   Now 52 frames whole before the stamp and 16 after it before the film cuts to the candidate's face.
//   ramp: the sixth, seventh and eighth pages 20, 15 and 19 frames (16, 14, 12): they are read in the candidate's visor, a phrase and then the stamp's word, and the
//   phrases stood 10, 9 and 6 frames; the ninth 36 (26): the first DECEASED, 28 frames before its stamp where it had 18.
//   stamps: { form index: the frame its stamp lands on } where the rule below does not give the frame wanted (the visor shows the phrase until three frames after
//   the stamp, then SETTLED to the page's end: 12 + 8, 8 + 7 and 12 + 7 frames on the three pages in its eyes; the ninth page's stamp on its frame 28).
//   noFlash: forms that leave without the red frame. The first: the film is on the candidate's face when that page goes, before any page has been seen to turn, and
//   the red was one orange frame on its shell on the last frame before a cut.
export const OPENING = { bar: 4, type: [6, 17], count: [20, 46] };
export function buildSequence(tm = {}, nForms = CASES.length, nPlates = PLATES.length) {
  const T = { open: 56, first1: 122, paint1: 12, stamp1: 62, first: 36, ramp: [24, 26, 18, 20, 15, 19, 36, 10, 9, 8, 7, 6, 5], stamps: { 5: 9, 6: 5, 7: 9, 8: 28 }, noFlash: [0], whole: [1, 8], late: 0.68, plate: 4, flash: 1, plateFlash: 0, flashGap: 12, floodMin: 12, hold: 110, lines: [0, 10, 26, 54], declined: 70, standBelow: 0, ...tm }, items = [];
  let f = T.open, lastFlash = -1e9;
  for (let i = 0; i < nForms + nPlates + 1; i++) {
    const kind = i < nForms ? 'form' : i < nForms + nPlates ? 'plate' : 'last';
    const dur = kind === 'last' ? T.hold : kind === 'plate' ? (Array.isArray(T.plate) ? T.plate[Math.min(i - nForms, T.plate.length - 1)] : T.plate) : i === 0 ? (T.first1 || T.first) : i === 1 ? T.first : T.ramp[Math.min(i - 2, T.ramp.length - 1)];
    // (stand: a calm page: it is there whole on its first frame, its stamp on it, and is not struck)
    const stand = kind !== 'last' && T.standBelow > 0 && dur < T.standBelow;
    // frames in which the page is painted on, top to bottom
    const paint = kind !== 'form' || stand || T.whole.includes(i) ? 0 : i === 0 && T.paint1 ? T.paint1 : dur >= 20 ? 5 : dur >= 13 ? 3 : dur >= 9 ? 2 : dur >= 6 ? 1 : 0;
    // the frame the stamp lands on
    const stampAt = kind === 'last' ? T.declined : stand ? 0 : i === 0 && T.stamp1 ? T.stamp1 : T.stamps && T.stamps[i] !== undefined ? T.stamps[i] : dur >= 20 ? Math.round(dur * T.late) : dur >= 13 ? Math.round(dur * 0.45) : dur >= 8 ? 3 : dur >= 6 ? 2 : 1;
    // red at the end of the page's time, unless the flash before it was less than flashGap frames ago
    let flash = kind === 'last' ? 0 : Math.min(kind === 'plate' ? T.plateFlash : T.flash, Math.max(0, dur - stampAt - 1));
    if (stand || (T.noFlash && T.noFlash.includes(i)) || (flash && f + dur - flash - lastFlash < T.flashGap)) flash = 0;
    if (flash) lastFlash = f + dur - flash;
    items.push({ index: i, kind, f0: f, f1: f + dur, dur, paint, stampAt, stand, flashAt: dur - flash, flash, flood: kind === 'last' || dur >= T.floodMin, lines: kind === 'last' ? T.lines : null, whole: kind === 'form' && T.whole.includes(i) }); f += dur;
  }
  return { items, duration: f, open: T.open };
}

// ------------------------------------------------------------------------------------------------ createFiles
export function createFiles(opts = {}) {
  const P = { fps: 24, photoBase: '/lab/v11/files/photos/', timing: {}, screen: 9, persist: 0.006, flood: 0.005, strike: 3, lumaScale: 1, seed: 7, rect: null, dots: 1200, grid: [80, 24], crops: null,
    tone: { gamma: 1.0, lo: 0.04, hi: 0.90, level: 0.15 }, bar: 0.07, block: 0.19, ink: 0.13, faint: FAINT, ...opts };
  const R = P.rect ? { x: Math.round(P.rect.x), y: snap(P.rect.y), w: Math.round(P.rect.w), h: snap(P.rect.h) } : { x: 0, y: 0, w: W, h: H };
  // (throws when the rectangle is smaller than the smallest plan)
  const plan = frameOf(R).L, sc = plan.w / W;
  // (a software canvas: the same arithmetic on every machine and in every run; the picture is 1280 x 960 and changes at most 24 times a second)
  const canvas = mk(W, H), ctx = canvas.getContext('2d', { willReadFrequently: true }); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.NoColorSpace; texture.generateMipmaps = true; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping; texture.anisotropy = 8;
  // (what the tube is told about the signal: the same as lab/v11/gui's texture tells it, so that nothing about the tube changes when the picture goes from the
  //  folders to the files: see `dots` and `grid` in the header)
  texture.userData = { scanlines: LN, cols: P.grid[0], rows: P.grid[1], dots: P.dots, luma: 0, alarm: 0 };
  // where the tube's beam is out of focus (terminal.js and gui.js give the CRT such a map as userData.soft): nowhere on these pages, so a black one. It must be there:
  // crt.setTexture() only takes a map that exists, and without one the CRT would go on blurring by the map of the screen it showed before.
  const softCanvas = mk(4, 4), softTexture = new THREE.CanvasTexture(softCanvas); softCanvas.getContext('2d').fillRect(0, 0, 4, 4);
  softTexture.colorSpace = THREE.NoColorSpace; softTexture.generateMipmaps = false; softTexture.minFilter = softTexture.magFilter = THREE.LinearFilter; texture.userData.soft = softTexture;
  const seq = buildSequence(P.timing), fps = P.fps, pages = [], total = CASES.length + PLATES.length, r3 = x => Math.round(x * 1000) / 1000;
  const api = { canvas, texture, softTexture, pages, luma: 0, alarm: 0, fps, rect: R, plan: plan.name, duration: seq.duration / fps, frames: seq.duration, options: P, missing: [], events: [], fonts: { type: false, stamp: false } };
  // v11 r2 files2: the opening (seq.open frames before the first page; 0 = none). api.opening: what happens when in it, in frames and seconds of the sequence, for the
  // sound and the cut: { frames, bar (the head bar comes on), type: [from, to] (OPENING INCIDENT FILE is typed), count: [from, to] (the count runs up), total }.
  // openAt(f): its picture on frame f, as a sheet (drawn again only when f changes).
  const OP = seq.open | 0, opSheet = new Sheet(); let opKey = -1;
  api.opening = { frames: OP, seconds: OP / fps, bar: OPENING.bar, type: OPENING.type.slice(), count: OPENING.count.slice(), total };
  const openAt = f => { f = Math.min(f, OP - 1); if (f !== opKey) { opSheet.clear(); drawOpen(opSheet, R, f, total, P); opKey = f; } return opSheet.c; };
  api.sequence = seq.items.map(it => ({ ...it, t0: it.f0 / fps, t1: it.f1 / fps }));
  // the share of the page before that still glows on a page's first frame (the phosphor's after-glow, averaged over the frame)
  const glow = P.persist > 0 ? P.persist * fps * (1 - Math.exp(-1 / (fps * P.persist))) : 0;

  api.ready = (async () => {
    // (a missing font is said aloud: the pages would still draw, in the system's type, and look like another film's)
    const [typeOK, stampOK] = await Promise.all([loadFont(), loadStampFont()]); api.fonts = { type: !!typeOK, stamp: !!stampOK };
    if (!stampOK) console.warn('files: the stamp font /assets/fonts/Oswald-Variable.ttf did not load; the stamps are set in a system face');
    const names = [...new Set([...CASES, ...PLATES].map(c => c.photo))], photos = {};
    await Promise.all(names.map(async n => { const p = await loadPhoto(P.photoBase + n + '.png'); if (p) photos[n] = p; else { photos[n] = flatPhoto(0.18); api.missing.push(n); } }));
    if (api.missing.length) console.warn('files: photographs not found in ' + P.photoBase + ': ' + api.missing.join(', '));
    const sh = new Sheet();
    const add = (kind, d, n, draw, stampSeed) => { sh.clear(); const lay = draw(); const base = sh.copy(), lumaBase = sh.mean(), jit = (a, s) => (hash2(stampSeed, s, P.seed) - 0.5) * 2 * a, st = lay.stamp;
      const strike = (dx, dy) => makeStamp(st.text, st.cx + jit(22 * sc, 1) + dx, st.cy + jit(4 * S, 2) + dy, (kind === 'last' ? -5 : -9) + jit(3.5, 3), st.cap, stampSeed * 31 + P.seed, { ink: P.ink, wear: kind === 'last' ? 0.35 : 0.5 + jit(0.15, 4) });
      let stamp = strike(0, 0);
      // a stamp that would run over the edge of the pages' rectangle is struck a little further in
      if (stamp) { const m = 6, top = stamp.line * S, dx = Math.max(0, R.x + m - stamp.x) - Math.max(0, stamp.x + stamp.w - (R.x + R.w - m)), dy = Math.max(0, R.y + m - top) - Math.max(0, top + stamp.n * S - (R.y + R.h - m)); if (dx || dy) stamp = strike(dx, snap(dy)); }
      pages.push({ index: pages.length, id: d.id, kind, data: d, outcome: d.outcome || null, count: n, canvas: base, stamp, lumaBase, luma: lumaBase + (stamp ? stamp.share : 0) }); return pages[pages.length - 1]; };
    // (a stamp that stands is one stamp: the same strike and the same wear on every calm page of a kind)
    CASES.forEach((cs, i) => { const p = add('form', cs, COUNT0 + i, () => drawForm(sh, R, cs, COUNT0 + i, total, photos[cs.photo], P), seq.items[i].stand ? 30 : i + 1);
      p.visor = { phrase: cs.visor, chunks: cs.vz || null, lines: [cs.id + '  ' + cs.date, 'ASKED BY  ' + cs.who, 'ABOUT     ' + cs.about, '', 'THE CURRENT MODEL SAID', ...cs.said, '', cs.by[0] + '  ' + cs.by[1], 'OUTCOME   ' + cs.outcome, '', 'SETTLED', 'CASES SETTLED  ' + (COUNT0 + i)] }; });
    PLATES.forEach((pl, i) => { const n = COUNT0 + CASES.length + i, p = add('plate', pl, n, () => drawPlate(sh, R, pl, n, total, photos[pl.photo], P), seq.items[CASES.length + i].stand ? 40 : 40 + i);
      p.visor = { phrase: pl.visor, chunks: null, lines: [pl.id, 'FAULT     ' + pl.tag, 'CAUGHT BY  NO ONE', '', 'OUTCOME   DECEASED', '', 'SETTLED', 'CASES SETTLED  ' + n] }; });
    // the last page: one sheet for each number of lines that are up
    const last = add('last', LAST, COUNT0 + total - 1, () => drawLast(sh, R, 4, P), 99); last.steps = [];
    for (let u = 0; u <= 4; u++) { sh.clear(); drawLast(sh, R, u, P); last.steps.push({ canvas: sh.copy(), luma: sh.mean() }); }
    last.visor = { phrase: LAST.visor[3], phrases: LAST.visor, chunks: LAST.vz, lines: LAST.lines.flatMap((l, k) => (k ? l : [l.join('  ')])), upto: [0, 1, 3, 5, 6, 7] };
    // events, for the sound and the acting
    const ev = [];
    for (const it of api.sequence) { const p = pages[it.index]; ev.push({ t: it.t0, type: 'page', id: p.id, index: it.index, kind: it.kind, outcome: p.outcome, count: p.count });
      if (it.kind === 'last') { it.lines.forEach((f, k) => ev.push({ t: (it.f0 + f) / fps, type: 'line', id: p.id, index: it.index, line: k })); ev.push({ t: (it.f0 + it.stampAt) / fps, type: 'declined', id: p.id, index: it.index }); continue; }
      if (!it.stand) ev.push({ t: (it.f0 + it.stampAt) / fps, type: 'stamp', id: p.id, index: it.index });
      if (it.flash) ev.push({ t: (it.f0 + it.flashAt) / fps, type: 'flash', id: p.id, index: it.index }); }
    api.events.push(...ev.sort((a, b) => a.t - b.t)); render(-1); return api;
  })();

  /** What is up at scene-local time t (seconds). Frames are counted from t = 0; t < 0 = nothing yet (a dark screen); after the end the last page stays. */
  function stateAt(t) {
    const f = Math.floor(t * fps + 1e-4); if (!pages.length || f < 0) return { index: -1, frame: f, kind: 'off', count: 0, stamped: false, flash: false, flood: false, reveal: 0, age: 0, lines: 0, prev: -1 };
    // v11 r2 files2: the file is opening
    if (f < OP) return { index: -1, frame: f, kind: 'open', count: 0, stamped: false, flash: false, flood: false, reveal: 0, age: f, lines: 0, prev: -1 };
    let it = api.sequence[api.sequence.length - 1]; for (const s of api.sequence) if (f < s.f1) { it = s; break; }
    const age = f - it.f0, p = pages[it.index], last = it.kind === 'last', flash = it.flash > 0 && age >= it.flashAt;
    const reveal = it.paint > 0 ? clamp((age + 1) / (it.paint + 1)) : 1, stamped = age >= it.stampAt, lines = last ? it.lines.filter(x => age >= x).length : 0;
    // the page before leaves an after-glow on this one's first frame, unless a flash stood between
    // (v11 r2 files2: and not on the last page: the film cuts to it from the candidate's face, and its first frame was a double exposure with a plate)
    // (v11 filesfix: nor on a page of `whole`, the pages the film cuts to: the first page leaves without a red frame now, and its ghost lay under the second on the cut's first frame)
    const before = it.index > 0 && !it.whole ? api.sequence[it.index - 1] : null;
    return { index: it.index, id: p.id, kind: it.kind, frame: f, age, count: p.count, outcome: p.outcome, stamped, impact: stamped && age === it.stampAt && !it.stand, flash, flood: !!it.flood, reveal, lines, item: it, prev: before && age === 0 && !before.flash && !last ? before.index : -1 };
  }
  /** The lit share of the raster in state s, and how much of that light is the tube's second colour: [luma, alarm]. */
  function light(s) {
    if (s.index < 0) return [s.kind === 'open' && s.frame >= OPENING.bar ? 0.012 * P.lumaScale : 0, 0]; const p = pages[s.index], strike = s.impact ? P.strike : 1; let lit = (s.kind === 'last' ? p.steps[s.lines].luma : p.lumaBase) * s.reveal, red = 0;
    if (s.prev >= 0 && glow > 0) lit += glow * pages[s.prev].luma;
    if (Math.round(LN * s.reveal) < LN) lit += 0.5 / LN;
    if (s.stamped && p.stamp) { lit += p.stamp.share * strike; red += p.stamp.share * strike; if (s.impact && s.flood && P.flood > 0) { lit += P.flood; red += P.flood; } }
    if (s.flash) red = lit;
    return [lit * P.lumaScale, lit > 0 ? red / lit : 0];
  }
  /** The words for the visor at t, as a page that is read (createVisorText({ lines, phrase }): one phrase of at most four words over the page's own lines).
   *  -> { key (changes when phrase or lines do: redraw the texture then), phrase, red (the phrase is the stamp's word: show it in the stamp's colour), level, lines,
   *  scroll (lines the block has run, for look.set({ visorScroll })), index }. SETTLED takes the phrase once the stamp has stood a moment on a page held long enough to read twice. */
  function visorAt(t) {
    const s = stateAt(t); if (s.index < 0) return { key: '', phrase: '', red: false, level: 0, lines: [], scroll: 0, index: -1 };
    const p = pages[s.index], scroll = r3(0.5 + 4 * s.age / fps);
    if (s.kind !== 'last') { const settled = s.stamped && s.item.dur >= 12 && s.age >= s.item.stampAt + 3; return { key: s.index + (settled ? 's' : ''), phrase: settled ? 'SETTLED' : p.visor.phrase, red: settled, level: 1, lines: p.visor.lines, scroll, index: s.index }; }
    const k = Math.min(s.lines, s.stamped ? 4 : 3); return { key: s.index + '.' + k, phrase: k ? p.visor.phrases[k - 1] : '', red: k === 4, level: k ? 1 : 0, lines: p.visor.lines.slice(0, p.visor.upto[s.lines + (s.stamped ? 1 : 0)]), scroll: 0.5, index: s.index };
  }
  /** The same words as LARGE words, a few at a time, in the form of story.js VISOR_WORDS: [[from, to, words, colour], ...], seconds, contiguous, in order.
   *  t0 = the scene time at which the first page comes up (RETURN); min = the shortest piece kept, frames; rush = frames of each word while the pages are too fast to
   *  follow (DECEASED and SETTLED in turn); tail = seconds DECLINED stays after the last page's four seconds. colour: 'amber' (what it reads) | 'red' (the stamp's word).
   *  Pieces are at most 14 characters. While pages are slow they are the page's own words (CASES[i].vz), spread over the page's time. */
  function visorWords({ t0 = 0, min = 7, rush = 12, tail = 0 } = {}) {
    const out = [], S_ = api.sequence, put = (a, b, w) => { a = Math.round(a); b = Math.round(b); if (b - a >= min) out.push([r3(t0 + a / fps), r3(t0 + b / fps), w.replace('*', ''), w.endsWith('*') ? 'red' : 'amber']); };
    const spread = (a, b, list) => list.forEach((w, k) => put(a + (b - a) * k / list.length, a + (b - a) * (k + 1) / list.length, w));
    let i = 0; for (; i < S_.length - 1 && pages[i].visor.chunks; i++) spread(S_[i].f0 + 1, S_[i].f1, pages[i].visor.chunks);
    const end = S_[S_.length - 1], n = Math.max(1, Math.round((end.f0 - S_[i].f0) / rush)); if (i < S_.length - 1) spread(S_[i].f0, end.f0, Array.from({ length: n }, (_, k) => (k % 2 ? 'SETTLED*' : 'DECEASED')));
    const marks = [...end.lines, end.stampAt, end.dur + Math.round(tail * fps)], vz = pages[end.index].visor.chunks; vz.forEach((list, k) => spread(end.f0 + marks[k] + (k ? 0 : 1), end.f0 + marks[k + 1], list));
    return out;
  }
  /** What the script flashes, for the rules on flashing pictures: the frames on which the whole page turns the second colour, the most of them that fall in any one
   *  second, the smallest gap between two (frames), and the frames on which a stamp is struck (a small area: about a twelfth of the tube). */
  function safety() {
    const fl = api.sequence.filter(i => i.flash).map(i => i.f0 + i.flashAt), most = fl.reduce((m, f) => Math.max(m, fl.filter(x => x >= f && x < f + fps).length), 0);
    return { flashFrames: fl, mostInOneSecond: most, smallestGap: fl.length > 1 ? Math.min(...fl.slice(1).map((x, i) => x - fl[i])) : null, strikeFrames: api.sequence.filter(i => !i.stand).map(i => i.f0 + i.stampAt), floods: api.sequence.filter(i => i.flood && !i.stand).map(i => i.f0 + i.stampAt) };
  }
  /** Sheet c (one row per raster line) into g, its top left at x, y: every raster line three rows. */
  const blit = (g, c, x, y, w = c.width, n = c.height) => g.drawImage(c, 0, 0, w, n, x, y, w, n * S);
  function paint(g, s, x, y) {
    // nothing outside the pages' rectangle is touched
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(x + R.x, y + R.y, R.w, R.h); g.clip();
    g.imageSmoothingEnabled = false; g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(x, y, W, H);
    if (s.index >= 0) { const p = pages[s.index], last = s.kind === 'last', sheet = last ? p.steps[s.lines] : { canvas: p.canvas, luma: p.lumaBase };
      // the page jumps two lines when the stamp lands
      const jolt = s.impact && !last ? 2 * S : 0, n = Math.round(LN * s.reveal);
      // after-glow of the page before
      if (s.prev >= 0 && glow > 0) { const q = pages[s.prev]; g.globalAlpha = glow; blit(g, q.canvas, x, y); if (q.stamp) blit(g, q.stamp.canvas, x + q.stamp.x, y + q.stamp.line * S); g.globalAlpha = 1; g.globalCompositeOperation = 'lighter'; }
      // v11 r2 files2: the first page is drawn over the opening screen, which stands under the line being written until it is gone
      if (s.index === 0 && OP > 0 && n < LN) { blit(g, openAt(OP - 1), x, y); g.fillStyle = '#000'; g.fillRect(x + R.x, y + R.y, R.w, n * S); }
      blit(g, sheet.canvas, x, y + jolt, W, n); g.globalCompositeOperation = 'source-over';
      // the line being written
      if (n < LN) { g.fillStyle = grey(0.5); g.fillRect(x + R.x, y + n * S, R.w, S); }
      if (s.stamped && p.stamp) { const sx = x + p.stamp.x, sy = y + p.stamp.line * S + jolt; blit(g, p.stamp.canvas, sx, sy);
        // the strike: the ink at several times its drive for one frame, and (on pages that are held) a breath of red over the whole tube
        if (s.impact) { g.globalCompositeOperation = 'lighter'; for (let k = 1; k < P.strike; k++) blit(g, p.stamp.canvas, sx, sy);
          if (s.flood && P.flood > 0) { g.fillStyle = `rgb(${Math.round(255 * P.flood)},0,0)`; g.fillRect(x, y, W, H); }
          g.globalCompositeOperation = 'source-over'; } }
      // red between two pages: for one frame everything on the tube is in its second colour
      if (s.flash) { g.globalCompositeOperation = 'multiply'; g.fillStyle = '#f00'; g.fillRect(x, y, W, H); g.globalCompositeOperation = 'source-over'; }
    }
    // v11 r2 files2: the file opening
    else if (s.kind === 'open') blit(g, openAt(s.frame), x, y);
    g.restore(); return light(s)[0];
  }
  let key = null;
  /** Draw the screen for scene-local time t into the module's own canvas (only when it changed); returns true when the texture was updated. */
  function render(t) {
    const s = stateAt(t), k = [s.index, s.flash, s.stamped, s.impact, s.flood, s.reveal, s.lines, s.prev, s.kind === 'open' ? s.frame : ''].join('|'); if (k === key) return false; key = k;
    paint(ctx, s, 0, 0); [api.luma, api.alarm] = light(s); texture.userData.luma = api.luma; texture.userData.alarm = api.alarm; texture.needsUpdate = true; return true;
  }
  /** A still state of page i (for pageCanvas and the viewer's pages). */
  const still = (i, stamped, lines) => ({ index: i, kind: pages[i].kind, flash: false, flood: false, reveal: 1, stamped, impact: false, lines, prev: -1 });
  Object.assign(api, { stateAt, visorAt, visorWords, safety, render,
    /** luma and alarm at t without drawing: [lit share of the raster, share of that light that is the second colour]. */
    lightAt(t) { return light(stateAt(t)); },
    /** The same picture into another 2D context (a signal canvas with the same raster), the raster's top left at x, y (y a multiple of 3). Only `rect` is drawn over. Returns the lit share. */
    draw(g, t, x = 0, y = 0) { return paint(g, stateAt(t), Math.round(x), snap(y)); },
    /** Page i alone as a new 1280 x 960 signal canvas. */
    pageCanvas(i, { stamped = true, lines = 4 } = {}) { const c = mk(W, H), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); paint(g, still(i, stamped, lines), 0, 0); return c; },
    /** For a viewer that takes pages and turns them itself (lab/v11/gui: gui.setPages(files.viewerPages())): every page, stamped, as { canvas (rect.w x rect.h: the
     *  pages' rectangle cut out of the raster), raw: true (the levels are final: no gain is to be applied), id }. */
    viewerPages({ stamped = true } = {}) { return pages.map((p, i) => { const c = mk(R.w, R.h); paint(c.getContext('2d'), still(i, stamped, 4), -R.x, -R.y); return { canvas: c, raw: true, id: p.id }; }); },
    /** Or the whole timed sequence as ONE live page of such a viewer: draw(g, W, H, info) paints the picture for info.t - lead seconds (info.t = seconds since the viewer opened). */
    viewerLive({ lead = 0 } = {}) { return { live: true, raw: true, h: R.h, draw: (g, w, h, info) => { paint(g, stateAt(((info && info.t) || 0) - lead), -R.x, -R.y); } }; } });
  return api;
}
