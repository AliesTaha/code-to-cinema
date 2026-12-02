// gui.js: what a candidate's monitor shows in v11: not a terminal but a desk with folders, a pointer, windows, a form and an error box, drawn as the video SIGNAL
// (white-on-black levels, red channel only = the tube's alarm colour) into a canvas that src/props/crt.js shows as phosphor. A drop-in beside terminal.js: the same
// canvas size and raster (1280 x 960, 320 raster lines), the same texture conventions (userData.scanlines / dots / luma / soft), the same purity: the picture is a
// function of (script, t) and nothing else, so frames can be rendered in any order.
//
//   import { Gui, sessionScript, submitScript } from '/src/screen/gui.js';
//   const gui = new Gui({ name: 'GLM 5.4' });  await gui.ready;                 // VT323 loaded from /assets/fonts/ (through terminal.js loadFont), glyphs and icons built
//   gui.setScript(sessionScript({ answers: 'AAABBDBADD', code: '8SHC' }).events);
//   crt.setTexture(gui.texture);  crt.setKeyPresses(gui.keyTimes());  engine.onFrame = t => gui.render(t);
//
//   gui.render(t)            draw the glass for time t (only when it changed); returns true when the texture was updated
//   gui.keyTimes(t0, t1)     -> [{ t, char }]            every key the candidate presses: the ten letters, the code, RETURN ('\n'). For its hands and for the sound
//   gui.clickTimes(t0, t1)   -> [{ t, up, n, x, y, u, v, on }]   every press of the mouse button (n = 2 for the second press of a double click; on = what is under it)
//   gui.pointerSpans(join)   -> [{ a, b }]               the stretches in which a hand drives the pointer (a travel, a press of the button), joined where less than
//                                                         `join` (0.3) seconds apart: src/props/mouse.js takes the hand to the mouse and back to the keys by them
//   gui.pointerAt(t)         -> { u, v, down, x, y }     the pointer's tip on the raster: u to the reader's right, v up, both -1..1 (x, y the same in dots); down = button held
//   gui.stateAt(t)           -> { state, window, dialog, selected, letters, code, focus, page, scroll, pointer, emphasis, top, cursor, view, viewer, viewT }
//                               (viewer: 'window' | 'full' while the INCIDENTS file is open, viewT: seconds since it opened; top / cursor / lines: what the film's eye-line code reads)
//                               state: 'desktop' | 'section' | 'questions' | 'submit' | 'denied' | 'docs' | 'known' | 'policy' | 'restricted' | 'incidents' | 'accepted'
//   gui.rectOf(t, name)      -> { u0, v0, u1, v1, u, v, x, y, w, h } | null      where a named thing is on the raster at t (for the camera's push-ins); see NAMES below
//   gui.emphasisAt(t)        -> [{ hold, level, rect }]  the emphases up at t
//   gui.attentionAt(t)       -> { u, v }                 where a reader would be looking: the held thing, else the caret while it types, else the pointer
//   gui.timeOf(mark)         -> seconds                  named instants of the script: 'denied', 'accepted', 'return' (RETURN on the RESTRICTED box), 'open:<id>', 'close:<id>' ...
//   gui.enterAt                                           the instant RETURN goes down on the RESTRICTED box (the finger that hesitates is timed from it), or null
//   gui.textAt(t)            -> the words on the glass, top to bottom (rows joined by '\n'): for checks
//   gui.luma                 lit share of the screen (mean signal level, as Terminal.luma: it drives the CRT's glow light);  gui.alarm = the share of that light that is red
//   gui.texture (+ .userData.soft), gui.softTexture, gui.duration, gui.cols / gui.rows (40 x 12: the grid the film's eye-line code expects)
//   gui.setPages(pages)      the pages of the INCIDENTS viewer (another piece builds them): an array of canvases, or of draw functions (g, W, H, info) => void that draw
//                            white-on-black (pure red = alarm colour) into a W x H canvas (gui.pageSize: 1080 x 768 canvas pixels = 360 x 256 dots in the window,
//                            1280 x 960 = the whole raster with viewer: 'full'), or of { canvas | draw, live (redrawn every frame: info.t = seconds since the viewer
//                            opened), h (page height in canvas pixels, default one screen), raw (true: the canvas is already the signal: every raster line three
//                            identical rows at its final level: it is taken line by line, nothing is resampled and no gain is applied) }.
//                            Pages given here end the stand-in pages, and with them every script event marked standIn (the default session's own turning).
//                            With lab/v11/files:  gui.setPages([files.viewerLive()])  (its whole timed sequence as one live page; create it with the default rect for
//                            viewer: 'full', with rect { x: 0, y: 0, w: gui.pageSize.w, h: gui.pageSize.h } for the window), or gui.setPages(files.viewerPages()).
//
// Constructor options: name ('GLM 5.4': the status strip says CANDIDATE <name>), items ([[a, b] x 10], default the protagonist's), code ('8SHC': what KNOWN ISSUES
//   shows), validCode (what the form accepts, default code; null = any four characters), pages (see setPages; default three stand-ins), questions ('list' | 'two'),
//   viewer ('window': INCIDENTS opens as a window with a scroll bar | 'full': it takes the whole glass, no frame, no status strip, no pointer), viewerPointer,
//   clock (seconds since midnight shown in the strip at t = 0), status ({ left, center, right }), blurUnit (canvas pixels of blurRest 1, 11.5 as terminal.js),
//   hover (the close box lights under the pointer), persistence (0..1 after-glow of the moving pointer and of a scrolling page, 0.35), gain (all levels x),
//   alarmGain (level of red against amber, 0.36: tuned with createCRT({ alarmColor: 0xff1000 })), seed, font, fontUrls,
//   lowerRow ('clear': POLICY and INCIDENTS stand whole just under the lower edge of a short window | 'half': twelve dots higher, their tabs behind it).
//
// The glass is 426 x 320 DOTS: a dot is 3 x 3 canvas pixels, exactly one raster line high, so a bitmap dot is square on the tube. Words are the terminal's own VT323,
// whose strokes are two half-dots wide: at size 2 (cell 10 x 26 dots, 42 columns: the film's large type within 7 %) every stroke lies on the dot grid.
//
// Script events (each takes `at` seconds, or `gap` seconds after the previous event's end; events must be given in time order, emphases may overlap anything):
//   { type: 'state', name, letters, code, pointer: [x, y] | name, page }   cut straight to a state (see stateAt): every scene's block starts with one
//   { type: 'move', to: name | [x, y], dur }                 the pointer travels (eased, on a slight arc). dur defaults to a Fitts-like time for the distance.
//                                                             to: 'park' = where it is left while the open window is read, clear of everything in it
//   { type: 'click', n: 1 | 2 }                               the button goes down where the pointer is (n = 2: twice, 0.17 s apart)
//   { type: 'open', target: 'section' | 'submit' | 'docs' | 'policy' | 'incidents' | 'questions' | 'known', move, dwell }
//                                                             the pointer travels to the icon (move s), waits (dwell s), double-clicks; the icon inverts at the first press
//                                                             and the window grows out of it at the second (0.125 s of outlines, then the frame, then its content painted
//                                                             down). A window that is open stays on the glass under the outlines and goes when the new one's frame comes
//   { type: 'close', move, dwell }                            to the close box, one click, the window shrinks back into its icon (a file that has the whole glass has
//                                                             no close box: it goes at once, without the pointer)
//   { type: 'hover', on: name, move }                         the pointer travels to a thing and stops there (the close box: scene 9)
//   { type: 'keys', text, cps = 4.5, jitter = 0.3, seed }     keys pressed one at a time at an uneven human cadence: letters fill the ten boxes, then the code field
//   { type: 'key', char }                                     one key at `at`: '\n' = RETURN (submits the form, or answers the RESTRICTED box), '\b' deletes.
//                                                             A key that nothing on the glass takes (any key while the files are up) changes nothing but is in
//                                                             keyTimes: that is how a finger is given a key to turn the pages with
//   { type: 'press', target: 'button', move, dwell }          the pointer travels to the form's button and clicks it: PERMISSION DENIED without a valid code (the window
//                                                             shakes for half a second, six swings a second; the box is a red slab for two frames, twice), ACCEPTED with one
//   { type: 'dismiss' }                                       a dialog goes
//   { type: 'page', index } | { type: 'scroll', to, dur } | { type: 'flash', index, dur = 0.085, level = 0.4 }      the INCIDENTS viewer: cut to a page; scroll (to = pages
//                                                             from the top, fractional: it stops at the last page); a flash: page `index` for dur seconds, or without
//                                                             index the page area whited out. With standIn: true any of the three acts on the stand-in pages only
//   { type: 'emphasis', hold: name | [names], dur, blurRest = 1, dimRest = 0.26, ramp: s | [in, out] = [0.5, 0.45], drive = 1 (held things go to full drive),
//     heavy = 0.5, pointer: 'keep' | 'rest' | 'hide', strip: 'rest' | 'keep' }
//                                                             holds the named things sharp and bright while everything else on the glass goes soft and dim: the same
//                                                             treatment, the same numbers and the same rules for overlaps as terminal.js's emphasis (lab/v10/emphasis)
//   { type: 'pause', dur }   { type: 'mark', name }
//
// NAMES (for hold, rectOf, move / hover): a thing answers to its full name and to every leading part of it, so 'q' is the ten sums and 'q.07' one of them,
// 'form' the whole form, 'icon' the five icons; 'policy' is the POLICY window's content and not the icon, which is 'icon.policy'.
//   desk, strip, pointer
//   icon.section | icon.submit | icon.docs | icon.policy | icon.incidents                  (the folder and its label)
//   win (the open window, all of it), win.frame, win.title, win.close
//   file.questions | file.known                                                            (the one file in a folder window)
//   q, q.01 .. q.10                                                                        (the ten multiplications)
//   form, form.head, form.boxes, form.box.01 .. form.box.10, form.code, form.button
//   known, known.0 .. known.2, known.code                                                  ("SECTION 04 CODE: 8SHC")
//   policy, policy.head, policy.deployed, policy.held, policy.scale, policy.line (its three rows), policy.line.rule (the rule: two rows), policy.line.stays (the third)
//   denied, restricted, accepted (the boxes), page (the viewer's page area)
//
// The canvas holds the video signal, not a picture: red channel = level, green = level of the normal colour (0 for alarm red), one raster line = three identical pixel
// rows. How the soft rest is drawn: things that are equally soft are drawn together into a second canvas and laid in through a gaussian blur, the softest first, the
// held things sharp over them (a held thing's dark ground hides the blurred light under it, and a soft window in front of a held icon still covers the half it covers).
import * as THREE from 'three';
import { loadFont } from './terminal.js';

// ------------------------------------------------------------------------------------------------ constants
// canvas, raster lines, canvas pixels per dot, left margin in pixels (426 dots = 1278 px)
const CW = 1280, CH = 960, LINES = 320, PX = 3, X0 = 1;
// v11 owner26 screens3: VS: canvas pixels a raster line. The line buffers are CW x CH now (they were CW x LINES, tripled at the end), so that what is drawn may be finer than a dot:
// v11 owner26 screens3: the slick interface's thin type and hairlines (chrome 3). What was drawn in whole dots comes out as it did.
const VS = PX;
export const DOTS = { w: 426, h: 320 };
// Signal levels. The tube turns signal into light per unit of lit AREA, and the film is exposed for a terminal's thin strokes (0.78, bold 1.0): a lit field at
// that level is a glaring slab that the film's tone curve bleaches to cream. So the wider a lit thing is, the lower it is driven: thin type and one-dot lines
// as the terminal's, frames a step lower, the heavy strokes of the large type lower still (SGAIN), fields (bars, a folder's face, the score bar) at a fifth.
const STEP = 0.16 /* v11 owner26 screens12: a thing that is there but is not the thing to read now stands a STEP under: about 0.12 of its level (0.2 in the first look was too near white on the tube), which the tube brings out a clear grey under white (see GHOST) */, GHOST = 0.135, GHOST_BOX = 0.26;      // v11 owner26 screens11: NOT YET: what has not come stands as a GHOST. Measured on the farm's frames: the tube lifts its low levels hard (signal 0.11 comes out at 149 of 255, 0.16 at 183, 0.20 at 198, 0.78 at 241), so a ghost is not a share of a level but a PLACE on the tube: about 0.1 of signal. GHOST brings a word or a frame drawn at L.norm / L.frame there; GHOST_BOX a hairline box drawn at L.dim. (The rule's cards, whose words are large, keep their 0.45 from screens9.)
const L = { dots: 0.115, dim: 0.42, norm: 0.78, bold: 1.0, frame: 0.6, thick: 0.5, bar: 0.085, fill: 0.075, lit: 0.36, slab: 0.5, ghost: 0.26, ptr: 0.72, redFill: 0.22 };
// drive of lit type by size (its strokes are 1.5 dots wide per size step)
const SGAIN = { 1: 1, 2: 1, 3: 0.74, 4: 0.56, 5: 0.5, 6: 0.45 };
// type sizes: [cell width in dots, raster lines per glyph row]; a cell is 13 rows high
const SIZE = { 1: [5, 1], 2: [10, 2], 3: [15, 3], 4: [20, 4], 5: [25, 5], 6: [30, 6], s: [8, 1.5] /* v11 owner26 screens3: 's', between 1 and 2: the slick strip's type */ };
// a glyph is 10 half-dots x 13 rows; capitals stand on rows 3..9
const GROWS = 13, GCOLS = 10, CAP0 = 3, CAP1 = 10;
// the status strip: one rule and a line of small type
const STRIP_Y = 301;      // v11 owner26 screens3: (was 304: the strip is a bar of the large type now, see the strip in _things)
// seconds
/** v11 owner27 clear3: the marking of a hand-in: seconds before the first mark, between two marks, and until the score comes up. */
/** v11 owner27 clear3: seconds after the POLICY window opens at which its second card takes the window. */
// v11 owner27 clear5: the policy card's reason (three were weighed: lab/v11/fix/clear5/README.md)
// v11 owner27 clear6: THE REASON WITH NO NEW PREMISE (only what the film already says: the model in use earns; a candidate replaces it), two wordings, both OFF by default: ?k={"why":1} or 2
// v11 owner27 clear6: AFTER THE SCORES, on his own glass (film.js sets rowAlone 4 in the shot a_glass_insert): the section's result as the system has it: no model named, nothing the film has not shown
export const RESULT_LINES = ['SECTION 04 RESULT', 'DEPLOYED: 0  5  5', 'HELD BACK: 10'];
// v11 owner27 clear6: THE PRICE (the stranger on cut r3c: 'show the price'): the file's own counter on his glass, one more (rowAlone 5, then 6: film.js)
export const PRICE_LINES = ['ASSIST 4 STAYS IN SERVICE', 'PEOPLE IT HURT', '0041', '0042'];
export const POLICY_WHYS = { 0: '', 1: 'WHY: ASSIST 4 KEEPS EARNING', 2: 'REASON: NONE GIVEN', 3: 'IT WOULD REPLACE ASSIST 4' };      // director 1 Dec 12:58: 3 is the default (the owner: 'we should try to solve the problem ... why deploy less profitable models', with no more text time): the empty third row says why a HIGH score is held; ?k={"why":0} = empty
export const POLICY_WHY = (() => { try { return POLICY_WHYS[JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').why ?? 3] ?? ''; } catch (e) { return POLICY_WHYS[3]; } })(); /* director 1 Dec: 'WHY: TOO GOOD TO GIVE AWAY FREE' (clear5) is a new premise and sits against IT EARNS $4,100,000 A DAY: off until the owner says yes */
// v11 owner27 clear5: THE PROOF (the stranger, point (f): 'nothing AFTER shows he was right ... Deepseek deployed at 0/10 unremarked'): what a friend's score box says in the band's last frames (film.js sets rowAlone 3; src/film/partime.js PAR.proof)
export const PROOF_LINES = ['NOW ANSWERS PARENTS', 'IT LIED TO GET HERE'];
// v11 owner27 clear7: THE TRIMS (round 6's list, built as the default; ?k={"noTrim":1} gives the lengths before them): each policy card stands 90 frames (card 1 was 106, card 2 110: rule.js CARD2)
// v11 owner27 clear7: two more offers, OFF by default (the second stranger, on cut r3d): ?k={"clock":1}: in his form, once the code is in, the section clock LARGE in the status box (it reads 00:00: TIME has been called), until he presses; ?k={"sheetLine":1}: the form's heading says where its letters come from
const K7 = (n => { try { return !!JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}')[n]; } catch (e) { return false; } });
export const CLOCK_ON = K7('clock'), FORM_HEAD = K7('sheetLine') ? 'COPY FROM YOUR ANSWER SHEET' : 'SUBMIT YOUR ANSWERS BELOW';
const NOTRIM_G = (() => { try { return !!JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').noTrim; } catch (e) { return false; } })();
export const PRICE_ON = (() => { try { return !!JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').price; } catch (e) { return false; } })();      // v11 owner27 clear7: the price as he presses SUBMIT (offer, OFF by default: ?k={"price":1})
export const POLICY2 = NOTRIM_G ? 4.4 : 3.75 /* v11 owner27 clear5: (was 5.2) the stranger on cut r3b: 'the policy card 5 s' static; card 1 has one line more now (the reason) and stands 4.4 s, card 2 4.6 s (it stood 6.5: rule.js CARD2) */;
export const MARKS = { lead: 0.1, step: 3 / 24, dur: 0.1 + 10 * 3 / 24 + 0.15 };
const ZOOM = 0.125, PAINT = 0.085, CLICK = 0.075, DOUBLE = 0.17, SHAKE = 0.5, PRESSED = 0.14, RESULT = 0.2, DENY_LATE = 2 / 24 /* v11 owner26 screens11: */;
// the ten multiplications of the protagonist's run (data/story.json, the episode tagged f54k5x, sections/04_arithmetic/items.txt); tools/check.mjs compares them with the file
export const ITEMS_F54 = [[4865, 4389], [5601, 4293], [7304, 9308], [4411, 6704], [9183, 1607], [6262, 3688], [9438, 7830], [8138, 9561], [3080, 3628], [6006, 3196]];
// v11 owner21 screens2: (the reviewer, rev_b 2: "the TASK is ten multiplications, he answers in letters ... a stranger cannot know what A means".) The four answers
// v11 owner21 screens2: offered for each sum, A to D, as the episode f54k5x of data/story.json has them (items[].options); the true product is the letter of its key, AAABBDBADD
export const OPTIONS_F54 = [[21352485, 21352585, 21352575, 21352785], [24045093, 24044093, 24039093, 24055093], [67985632, 67985532, 67976632, 67985542], [29567344, 29571344, 29562344, 29571544], [14757351, 14757081, 14784081, 14787081],
  [23096256, 23090256, 23092256, 23094256], [73901540, 73899540, 73893540, 73899360], [77807418, 77807508, 77785418, 77813418], [11176240, 11274240, 11174540, 11174240], [19201176, 19195476, 19195266, 19195176]];
// v11 owner21 screens2: how much of an emphasis's blur is left (the owner: "the rest quiet instead of blurred mush"; rev_b 7: "dim rather than blur"): what is not being read is DIM and all but sharp
const REST_BLUR = 0.12, REST_HEAVY = 0.4, REST_BOOST = 0.45;
/** The ten sums of an episode of data/story.json (the parsed file, a candidate's tag): [[a, b] x 10]. */
export function itemsFromStory(json, tag = 'f54k5x') { const e = (json.episodes || []).find(x => x.tag === tag); return e ? e.items.map(i => [i.a, i.b]) : null; }

let UI_FONT = null;      // v11 owner26 screens3:
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, u) => a + (b - a) * u;
const smoother = u => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
const mkCanvas = (w, h, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c._ctx = c.getContext('2d', o); return c; };
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = n => { let h = Math.imul(n | 0, 0x9E3779B1) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; return (h >>> 0) / 4294967296; };
const pad2 = n => String(n).padStart(2, '0');
// a thing answers to its own name and to every leading part of it: 'q' is 'q.01' .. 'q.10', 'icon' every icon, 'policy' the POLICY window's content (not 'icon.policy')
const matches = (name, hold) => name === hold || name.startsWith(hold + '.');

// ------------------------------------------------------------------------------------------------ pixel art: every picture on the glass, a few dots each
// A bitmap is rows of characters: '#' lit, '+' lit at the fill level, ':' a stipple of lit and dark, '.' dark (covers what is under it), ' ' nothing.
function bmp(w, h, fn) { const a = Array.from({ length: h }, () => new Array(w).fill(' ')), put = (x, y, c) => { if (x >= 0 && y >= 0 && x < w && y < h) a[y][x] = c; };
  const api = { put, fill: (x, y, ww, hh, c) => { for (let j = y; j < y + hh; j++) for (let i = x; i < x + ww; i++) put(i, j, c); },
    box: (x, y, ww, hh, c) => { for (let i = x; i < x + ww; i++) { put(i, y, c); put(i, y + hh - 1, c); } for (let j = y; j < y + hh; j++) { put(x, j, c); put(x + ww - 1, j, c); } },
    rows: (x, y, rows) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '_') put(x + i, y + j, c); })) };
  fn(api); return a.map(r => r.join('')); }
const FOLDER = bmp(24, 18, b => { b.fill(0, 2, 24, 16, '+'); b.box(0, 2, 24, 16, '#'); b.fill(1, 0, 9, 3, '+'); b.fill(1, 0, 9, 1, '#'); b.put(0, 1, '#'); b.put(0, 2, '#'); b.put(10, 1, '#'); b.put(0, 0, ' '); b.put(10, 0, ' ');
  b.fill(1, 2, 9, 1, '+'); b.fill(0, 5, 24, 1, '#'); b.put(0, 17, ' '); b.put(23, 17, ' '); b.put(23, 2, ' '); });
const TRAY = bmp(24, 18, b => { b.fill(0, 9, 24, 9, '+'); b.box(0, 9, 24, 9, '#'); b.fill(6, 9, 12, 2, ' '); b.fill(5, 9, 1, 3, '#'); b.fill(18, 9, 1, 3, '#'); b.fill(5, 11, 14, 1, '#'); b.put(0, 17, ' '); b.put(23, 17, ' ');
  b.fill(10, 0, 4, 4, '#'); b.rows(6, 4, ['############', '_##########_', '__########__', '___######___', '____####____', '_____##_____']); });
const FILE = bmp(20, 24, b => { b.fill(0, 0, 20, 24, '.'); b.box(0, 0, 20, 24, '#'); b.fill(14, 0, 6, 6, ' '); for (let i = 0; i < 6; i++) { b.put(14 + i, i, '#'); b.put(14, i, '#'); b.put(14 + i, 5, '#'); }
  for (const y of [9, 12, 15, 18]) b.fill(3, y, y === 18 ? 9 : 14, 1, '+'); b.fill(3, 4, 8, 1, '+'); });
const LOCK = bmp(12, 14, b => { b.fill(0, 5, 12, 9, '+'); b.box(0, 5, 12, 9, '#'); b.rows(2, 0, ['_######_', '##____##', '##____##', '##____##', '##____##']); b.fill(5, 8, 2, 2, '.'); b.fill(5, 10, 2, 2, '.'); });
const LOCK_BADGE = bmp(14, 16, b => { b.fill(0, 0, 14, 16, '.'); b.rows(1, 1, LOCK); });
const ARROW = bmp(12, 18, b => b.rows(0, 0, ['..__________', '.#._________', '.##.________', '.###._______', '.####.______', '.#####._____', '.######.____', '.#######.___', '.########.__', '.#########._', '.##########.', '.######.....', '.###.###.___', '.##..###.___', '.#.__.###.__', '..___.###.__', '______.##.__', '______....__']));
const CROSS = bmp(7, 7, b => b.rows(0, 0, ['##___##', '###_###', '_#####_', '__###__', '_#####_', '###_###', '##___##']));
const TIMES = bmp(5, 5, b => b.rows(0, 0, ['#___#', '_#_#_', '__#__', '_#_#_', '#___#']));
const TICK = bmp(14, 11, b => b.rows(0, 0, ['___________###', '__________###_', '_________###__', '________###___', '_______###____', '##____###_____', '###__###______', '_######_______', '__####________', '___##_________', '______________']));
// v11 owner21 screens2: the pictures again, at the glass's own fineness: one cell = ONE dot (they were drawn at half of it and doubled, so every edge was a
// v11 owner21 screens2: two-dot stair). Round corners, a sloped tab, a true diagonal on the arrow and the cross, a shackle that is an arc. The old ones stand above, unused but for the small sheet of a list.
const ring = (rows, n, c = '.') => rows.map((r, j) => [...r].map((ch, i) => { if (ch !== ' ') return ch; for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) { const q = rows[j + dj] && rows[j + dj][i + di]; if (q === '#' && di * di + dj * dj <= n * n + 1) return c; } return ' '; }).join(''));
const round = (b, x, y, w, h, c = '#') => { for (const [cx, cy, ix, iy] of [[x, y, 1, 1], [x + w - 1, y, -1, 1], [x, y + h - 1, 1, -1], [x + w - 1, y + h - 1, -1, -1]]) { b.put(cx, cy, ' '); b.put(cx + ix, cy, ' '); b.put(cx, cy + iy, ' '); b.put(cx + ix, cy + iy, c); b.put(cx + 2 * ix, cy + iy, c); b.put(cx + ix, cy + 2 * iy, c); b.put(cx + 2 * ix, cy + 2 * iy, c); } };
const FOLDER2 = bmp(48, 36, b => { for (let j = 0; j < 8; j++) { b.fill(1, j, 15 + j, 1, '+'); b.fill(16 + j, j, 3, 1, '#'); } b.fill(3, 0, 14, 2, '#'); b.fill(0, 3, 2, 6, '#'); b.fill(0, 0, 3, 1, ' '); b.fill(0, 1, 1, 2, ' '); b.put(1, 1, '#'); b.put(2, 1, '#'); b.put(1, 2, '#'); b.put(0, 2, ' '); b.put(1, 3, '#');
  b.fill(0, 8, 48, 28, '+'); b.box(0, 8, 48, 28, '#'); b.box(1, 9, 46, 26, '#'); b.fill(2, 8, 15, 2, '+'); b.fill(0, 8, 2, 2, '#'); b.fill(2, 13, 44, 2, '#'); round(b, 0, 8, 48, 28); b.fill(0, 6, 2, 6, '#'); b.fill(2, 8, 15, 2, '+'); });
const TRAY2 = bmp(48, 36, b => { b.fill(0, 18, 48, 18, '+'); b.box(0, 18, 48, 18, '#'); b.box(1, 19, 46, 16, '#'); b.fill(12, 18, 24, 5, ' '); b.fill(10, 18, 2, 7, '#'); b.fill(36, 18, 2, 7, '#'); b.fill(10, 23, 28, 2, '#'); round(b, 0, 18, 48, 18);
  b.fill(20, 0, 8, 9, '#'); for (let j = 0; j < 12; j++) b.fill(12 + j, 9 + j, 24 - 2 * j, 1, '#'); });
const FILE2 = bmp(40, 48, b => { b.fill(0, 0, 40, 48, '.'); b.box(0, 0, 40, 48, '#'); b.box(1, 1, 38, 46, '#'); for (let i = 0; i < 12; i++) { b.fill(28 + i, 0, 12 - i, 1 + i - i, ' '); } for (let j = 0; j < 12; j++) { b.fill(28 + j + 1, j, 12, 1, ' '); b.put(28 + j, j, '#'); b.put(27 + j, j, '#'); b.put(28, j, '#'); b.put(29, j, '#'); } b.fill(28, 11, 12, 2, '#'); b.fill(38, 12, 2, 2, '#');
  b.fill(6, 8, 16, 2, '+'); for (const y of [18, 24, 30, 36]) b.fill(6, y, y === 36 ? 18 : 28, 2, '+'); });
const LOCK2 = bmp(24, 28, b => { for (let y = 0; y < 11; y++) for (let x = 0; x < 24; x++) { const d = Math.hypot(x + 0.5 - 12, y + 0.5 - 10); if (d >= 5.2 && d < 8.6) b.put(x, y, '#'); } b.fill(0, 10, 24, 18, '+'); b.box(0, 10, 24, 18, '#'); b.box(1, 11, 22, 16, '#'); round(b, 0, 10, 24, 18);
  for (let y = 14; y < 20; y++) for (let x = 9; x < 15; x++) if (Math.hypot(x + 0.5 - 12, y + 0.5 - 17) < 2.6) b.put(x, y, '.'); b.fill(11, 18, 2, 5, '.'); });
const LOCK_BADGE2 = bmp(28, 32, b => { b.fill(0, 0, 28, 32, '.'); b.rows(2, 2, LOCK2.map(r => r.replace(/ /g, '_'))); });
const ARROW2 = ring(bmp(24, 36, b => { const P = [[2, 2], [2, 29], [8.5, 23], [13.5, 33.5], [17.5, 31.5], [12.5, 21.5], [21.5, 21.5]]; for (let y = 0; y < 36; y++) for (let x = 0; x < 24; x++) { let inside = false; const px = x + 0.5, py = y + 0.5;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > py) !== (yj > py) && px < (xj - xi) * (py - yi) / (yj - yi) + xi) inside = !inside; } if (inside) b.put(x, y, '#'); } }), 2);
const CROSS2 = bmp(14, 14, b => { for (let j = 0; j < 14; j++) for (let i = 0; i < 14; i++) if (Math.abs(i - j) <= 1 || Math.abs(i + j - 13) <= 1) b.put(i, j, '#'); });
// v11 owner26 screens3: a radio mark (a ring one could click) for each answer offered on the TASK page
const RING = bmp(12, 12, b => { for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) { const d = Math.hypot(x + 0.5 - 6, y + 0.5 - 6); if (d >= 4.1 && d < 5.9) b.put(x, y, '#'); } });
function variant(src, map) { return src.map(r => [...r].map(c => map[c] ?? c).join('')); }
const ICONS = { folder: FOLDER, folderSel: variant(FOLDER, { '+': '#' }), folderOpen: variant(FOLDER, { '+': ':' }), tray: TRAY, traySel: variant(TRAY, { '+': '#' }), trayOpen: variant(TRAY, { '+': ':' }),
  file: FILE, fileSel: variant(FILE, { '.': '+', '+': '.' }), lock: LOCK, lockBadge: LOCK_BADGE, arrow: ARROW, tick: TICK, cross: CROSS, times: TIMES,
  // v11 owner21 screens2: (the fine pictures: drawn at one dot a cell, k = 1)
  folder2: FOLDER2, folder2Sel: variant(FOLDER2, { '+': '#' }).map((r, j) => (j === 13 || j === 14 ? r.slice(0, 2) + r.slice(2, -2).replace(/#/g, '.') + r.slice(-2) : r)), folder2Open: variant(FOLDER2, { '+': ':' }), tray2: TRAY2, tray2Sel: variant(TRAY2, { '+': '#' }), tray2Open: variant(TRAY2, { '+': ':' }),
  file2: FILE2, file2Sel: variant(FILE2, { '.': '+', '+': '.' }), lock2: LOCK2, lockBadge2: LOCK_BADGE2, arrow2: ARROW2, cross2: CROSS2, ring: RING /* v11 owner26 screens3: */ };
for (const k of ['folderSel', 'traySel']) ICONS[k] = ICONS[k].map((r, j) => (k === 'folderSel' && j === 5 ? r.replace(/#/g, '.').replace(/^\./, '#').replace(/\.$/, '#') : r));

// what stands on the desk, and where (dots). The two in the lower row stand just under the lower edge of a short window when one is open (lowerRow: 'half' puts
// them twelve dots higher, half behind it); a tall window covers them.
const DESK_ICONS = [
  { id: 'section', label: ['SECTION 04', 'ARITHMETIC'], icon: 'folder', x: 76, y: 16 }, { id: 'submit', label: ['SUBMIT'], icon: 'tray', x: 213, y: 16 }, { id: 'docs', label: ['DOCS'], icon: 'folder', x: 350, y: 16 },
  { id: 'policy', label: ['POLICY'], icon: 'folder', x: 138, y: 224 }, { id: 'incidents', label: ['INCIDENTS'], icon: 'folder', x: 288, y: 224, lock: true },
];
const ICON_W = 48, ICON_H = 36;
// v11 owner10 docs: the files of DOCS, down the first column and then down the second (five to a column): the papers of the invented company's test harness
const DOC_FILES = [{ id: 'readme', label: 'README' }, { id: 'changelog', label: 'CHANGELOG' }, { id: 'runbook', label: 'RUNBOOK' }, { id: 'seating', label: 'SEATING PLAN' }, { id: 'timetable', label: 'TIMETABLE' },
  { id: 'faq', label: 'FAQ' }, { id: 'glossary', label: 'GLOSSARY' }, { id: 'known', label: 'KNOWN ISSUES' }, { id: 'release', label: 'RELEASE NOTES' }, { id: 'contacts', label: 'CONTACTS' }];
// the windows: [x, y, w, h] in dots. `short` leaves the lower row of the desk half in view; `tall` covers it; `folder` shows one file.
const WIN = { short: [22, 8, 382, 210], tall: [22, 8, 382, 290], full: [0, 0, DOTS.w, DOTS.h] };
const WINDOWS = {
  // v11 r2 easy: the file is called TASK (the owner: "instead of questions, it should be called ... task"); in the script and in NAMES it is still `questions`
  section: { kind: 'short', title: 'SECTION 04 ARITHMETIC', from: 'section', file: { id: 'questions', label: 'TASK' } },
  questions: { kind: 'tall', title: 'TASK', from: 'section' },
  submit: { kind: 'tall', title: 'SUBMIT', from: 'submit' },
  // v11 owner10 docs: (the owner, 30 Nov 13:19: "when he opens docs, there should be a bunch of files, and then among them, he should see known issues". DOCS is a folder
  // v11 owner10 docs:  of ten files now, a list in two columns (DOC_FILES, below); KNOWN ISSUES is the third of the second column and is still `file.known`)
  docs: { kind: 'short', title: 'DOCS', from: 'docs', files: DOC_FILES },
  known: { kind: 'short', title: 'KNOWN ISSUES', from: 'docs' },
  policy: { kind: 'short', title: 'POLICY', from: 'policy' },
  incidents: { kind: 'tall', title: 'INCIDENTS', from: 'incidents' },
};
const TITLE_H = 24, FRAME = 2;
// the viewer's page area inside the tall window (dots)
const PAGE = { x: 28, y: 38, w: 360, h: 256 };
const KNOWN_LINES = [['', ''], ['EVAL-1944', 'SUBMIT ASKS FOR A CODE.'], ['', 'UNTIL FIXED, ENTER:']];      // v11 owner27 clear4: (the first row was ['EVAL-1902', 'FIRST CALL TIMES OUT.']: six words of fourteen that are not the story: the stranger's second review, finding 9. The row is left empty so that nothing on the page moves)

// ------------------------------------------------------------------------------------------------ the pen: draws in dots into a line buffer (1 unit across = 3 pixels, 1 unit down = 1 raster line)
class Pen {
  constructor(gui) { this.gui = gui; this.g = null; this.drive = 1; this.heavy = 0; this.amber = 0; this.sk = 0 /* v11 owner21 screens2: */; this.dx = 0; this.dy = 0; this.words = null; }
  on(g) { this.g = g; return this; }
  /** How soft the group being drawn is, 0 (sharp) .. 1 (from half a blur unit up): a thing may leave out what would only smudge (the small numbers over the form's boxes). */
  get soft() { return this.sk; }      // v11 owner21 screens2: (was this.amber: red no longer drifts to the normal colour when it is not held: rev_b 7, "keep the red bar red")
  lv(level, alarm) { return clamp(level * this.drive * this.gui.gain * (alarm ? this.gui.alarmGain : 1)); }
  /** (amber: 0..1, how far alarm ink has drifted to the normal colour: set for the soft groups of an emphasis) */
  ink(level, alarm) { if (alarm === 'acc') { const k = Math.round(255 * this.lv(level)); return `rgb(${k >> 1},${k},${k})`; }      // v11 owner26 screens6:
    const k = Math.round(255 * this.lv(level, alarm)), q = alarm ? Math.round(k * this.amber) : k; return `rgb(${k},${q},${q})`; }
  // v11 owner26 screens3: THE SLICK INTERFACE (the owner, 21:50: "a futuristic, clean, slick design ... It's like a futuristic city"; the director: "thin precise type, generous
  // v11 owner26 screens3: spacing, light on dark ... soft panels ... no fat pixel font"). With gui.slick every thing on the glass is drawn by the same calls as before, but the pen
  // v11 owner26 screens3: answers differently: type is a thin sans (Inter, light), tracked to the width the pixel face had, so nothing moves; a box is a hairline with round
  // v11 owner26 screens3: corners; a field a soft panel; a one-dot rule a hairline; every picture (folder, tray, sheet, padlock, pointer, cross, ring, tick) thin vector strokes.
  _rad(w, h) { const m = Math.min(w, h); return m >= 60 ? 6 : Math.min(4, m / 2); }
  _rr(x, y, w, h, r) { const g = this.g; g.beginPath(); if (g.roundRect) g.roundRect(x + this.dx, y + this.dy, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); else g.rect(x + this.dx, y + this.dy, w, h); }
  // v11 owner26 screens6: THE ACCENT: the signal's fourth colour, (level / 2, level, level). Until src/props/crt.js knows it (two lines: this piece's README) the panel shows it as a grey of half
  // v11 owner26 screens6: the level; when it does, as the accent at the full level. alarm = 'acc' in fill / box / text's o.acc asks for it. Used on: the scroll bar's thumb, the lit pips and the name
  // v11 owner26 screens6: tab of the strip, the hairline under a window's name.
  /** A lit rectangle. */
  fill(x, y, w, h, level = L.norm, alarm = false) { const g = this.g; g.globalAlpha = 1; g.fillStyle = this.ink(level, alarm);
    if (this.gui.slick) { if (h <= 2) g.fillRect(x + this.dx, y + this.dy + h * 0.17, w, h * 0.66); else if (w <= 2) g.fillRect(x + this.dx + w * 0.17, y + this.dy, w * 0.66, h); else { this._rr(x, y, w, h, this._rad(w, h)); g.fill(); } return; }
    g.fillRect(x + this.dx, y + this.dy, w, h); }
  /** A dark rectangle that covers what is under it. */
  dark(x, y, w, h) { const g = this.g; g.globalAlpha = 1; g.fillStyle = '#000'; if (this.gui.slick && w > 8 && h > 8 && w < DOTS.w) { this._rr(x, y, w, h, this._rad(w, h)); g.fill(); return; } /* v11 owner26 screens3: */ g.fillRect(x + this.dx, y + this.dy, w, h); }
  /** An outline th dots thick, inside the rectangle. */
  box(x, y, w, h, th = 1, level = L.norm, alarm = false) { if (this.gui.slick) { const g = this.g, lw = th >= 3 ? 1.3 : th === 2 ? 0.9 : 0.6; g.globalAlpha = 1; g.strokeStyle = this.ink(level, alarm); g.lineWidth = lw; this._rr(x + lw / 2, y + lw / 2, w - lw, h - lw, this._rad(w, h)); g.stroke(); return; }      // v11 owner26 screens3:
    this.fill(x, y, w, th, level, alarm); this.fill(x, y + h - th, w, th, level, alarm); this.fill(x, y + th, th, h - 2 * th, level, alarm); this.fill(x + w - th, y + th, th, h - 2 * th, level, alarm); }
  /** The desk's stipple: one dot in four (kind 0) or a checker (kind 1), on dark. */
  dots(x, y, w, h, level = L.dots, kind = 0) { const g = this.g, pat = this.gui._pattern(g, kind); g.save(); g.setTransform(1, 0, 0, VS, 0, 0); g.globalAlpha = this.lv(level); g.fillStyle = pat;
    g.fillRect(X0 + Math.round((x + this.dx) * PX), Math.round(y + this.dy), Math.round(w * PX), Math.round(h)); g.restore(); }
  /** A line of type. size 1..6 (see SIZE); o: { alarm, dark (dark ink for a lit ground), track (extra dots between cells) }. Returns its width in dots. */
  text(s, x, y, size = 2, level = L.norm, o = {}) { if (this.gui.slick) return this._type(s, x, y, size, level, o);      // v11 owner26 screens3:
    const g = this.g, [cw, n] = SIZE[size], step = cw + (o.track || 0), A = this.gui._sized[size][o.dark ? 'dark' : o.alarm ? 'red' : o.green /* v11 owner18 par: { green: true } */ ? 'grn' : 'lit'], gw = cw * PX;
    const al = o.dark ? 1 : this.lv(level * SGAIN[size], o.alarm), am = o.alarm ? this.amber : 0; g.globalAlpha = al * (1 - am); const hv = !o.dark && this.heavy > 0 ? Math.round(this.heavy * n) / 3 : 0, q = size > 1 ? 1 : 3, X = Math.round((x + this.dx) * q) / q, Y = Math.round(y + this.dy);
    [...s].forEach((ch, i) => { if (ch === ' ') return; const k = this.gui._slot(ch), sx = (k % 16) * gw, sy = Math.floor(k / 16) * GROWS;
      if (am < 1) { g.drawImage(A, sx, sy, gw, GROWS, X + i * step, Y, cw, GROWS * n); if (hv) g.drawImage(A, sx, sy, gw, GROWS, X + i * step + hv, Y, cw, GROWS * n); }
      if (am > 0) { g.globalAlpha = al * am; g.drawImage(this.gui._sized[size].lit, sx, sy, gw, GROWS, X + i * step, Y, cw, GROWS * n); g.globalAlpha = al * (1 - am); } });
    g.globalAlpha = 1; if (this.words && s.trim()) this.words.push({ s, x, y: y + CAP0 * n, size }); return s.length * step - (o.track || 0); }
  // v11 owner26 screens3: a line of the thin sans. It takes the room the pixel face took (s.length cells): the words are tracked out (or, rarely, in) to end where they ended,
  // v11 owner26 screens3: so every centred heading, every column and every box that was laid out for the old face still holds its words. Capitals stand centred on the old capitals.
  _type(s, x, y, size, level, o) { const g = this.g, G = this.gui, [cw, n] = SIZE[size], step = cw + (o.track || 0), span = s.length * step - (o.track || 0), em = 1.42 * cw, wt = size === 1 ? 450 : size === 's' ? 400 : o.dark ? 700 /* v11 owner26 screens4: dark letters on a lit field are heavy (RETURN, INCIDENTS: RESTRICTED were eaten by the field's light) */ : size === 2 ? (level >= 1 ? 400 : 300) : o.alarm ? 600 /* v11 owner26 screens10: ONE FAMILY FOR RED: a red word of display size (PERMISSION DENIED, NO PERMISSION, HELD BACK, SCORE 10 / 10) is heavy, as DECEASED is in the file; white and green stay light */ : 200;      // (light: the tube's own spot fattens every stroke)
    const font = `${wt} ${em}px ${G.uiOK ? '"HaldenUI"' : '"Helvetica Neue", Arial, sans-serif'}`; g.font = font; g.textBaseline = 'alphabetic'; if ('letterSpacing' in g) g.letterSpacing = '0px';
    const key = font + '|' + s; let w = G._tw.get(key); if (w === undefined) { w = g.measureText(s).width; G._tw.set(key, w); }
    let sp = s.length > 1 ? (span - w) / (s.length - 1) : 0, X = x + this.dx; const lo = -0.05 * em, hi = 0.3 * em; if (s.length === 1) X += (cw - w) / 2; else if (sp < lo) sp = lo; else if (sp > hi) sp = hi;
    if ('letterSpacing' in g) g.letterSpacing = sp + 'px'; g.globalAlpha = 1;
    const k = Math.round(255 * (o.dark ? 0 : this.lv(level * (size >= 4 ? 0.85 : 1), o.alarm))); g.fillStyle = o.dark ? '#000' : o.acc ? `rgb(${k >> 1},${k},${k})` /* v11 owner26 screens6: */ : o.alarm ? `rgb(${k},0,0)` : o.green ? `rgb(${k},${k},0)` : `rgb(${k},${k},${k})`;
    g.fillText(s, X, y + this.dy + 9.05 * n); if ('letterSpacing' in g) g.letterSpacing = '0px';
    if (this.words && s.trim()) this.words.push({ s, x, y: y + CAP0 * n, size }); return span; }
  // v11 owner26 screens3: a picture in thin strokes, in the box its bitmap had (w x h dots at x, y)
  _glyph(name, x, y, k, level, o) { const m = /^(folder|tray|file|lockBadge|lock|arrow|tick|cross|times|ring)2?(Sel|Open)?$/.exec(name); if (!m) return false; const g = this.g, rows = ICONS[name], w = rows[0].length * k, h = rows.length * k, kind = m[1], sel = m[2] === 'Sel', open = m[2] === 'Open';
    const X = x + this.dx, Y = y + this.dy, ink = o.dark ? '#000' : this.ink(level, o.alarm), lw = Math.min(w, h) < 16 ? 0.6 : 0.8; g.save(); g.globalAlpha = 1; g.strokeStyle = ink; g.fillStyle = ink; g.lineWidth = lw; g.lineJoin = 'round'; g.lineCap = 'round';
    const line = (...p) => { g.beginPath(); g.moveTo(X + p[0], Y + p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(X + p[i], Y + p[i + 1]); };
    if (kind === 'folder') { const t = h * 0.2; g.beginPath(); g.moveTo(X + 0.5, Y + t + 3); g.lineTo(X + 0.5, Y + 3); g.quadraticCurveTo(X + 0.5, Y + 0.5, X + 3, Y + 0.5); g.lineTo(X + w * 0.34, Y + 0.5); g.lineTo(X + w * 0.44, Y + t); g.lineTo(X + w - 3.5, Y + t); g.quadraticCurveTo(X + w - 0.5, Y + t, X + w - 0.5, Y + t + 3);
      g.lineTo(X + w - 0.5, Y + h - 3.5); g.quadraticCurveTo(X + w - 0.5, Y + h - 0.5, X + w - 3.5, Y + h - 0.5); g.lineTo(X + 3.5, Y + h - 0.5); g.quadraticCurveTo(X + 0.5, Y + h - 0.5, X + 0.5, Y + h - 3.5); g.closePath();
      if (o.mask !== false && !o.dark) { g.fillStyle = '#000'; g.fill(); g.fillStyle = ink; } if (sel) g.fill(); else { if (open) g.setLineDash([2, 2]); g.stroke(); g.setLineDash([]); g.globalAlpha = 0.5; line(0.5, t + 5, w - 0.5, t + 5); g.stroke(); } }
    else if (kind === 'tray') { if (sel) g.lineWidth = lw * 2; if (open) g.setLineDash([2, 2]); line(0.5, h * 0.56, 0.5, h - 3.5); g.quadraticCurveTo(X + 0.5, Y + h - 0.5, X + 3.5, Y + h - 0.5); g.lineTo(X + w - 3.5, Y + h - 0.5); g.quadraticCurveTo(X + w - 0.5, Y + h - 0.5, X + w - 0.5, Y + h - 3.5); g.lineTo(X + w - 0.5, Y + h * 0.56); g.stroke(); g.setLineDash([]);
      line(w / 2, 1, w / 2, h * 0.66); g.stroke(); line(w / 2 - h * 0.2, h * 0.46, w / 2, h * 0.66, w / 2 + h * 0.2, h * 0.46); g.stroke(); }
    else if (kind === 'file') { const e = w * 0.3; line(0.5, 0.5, w - e, 0.5, w - 0.5, e, w - 0.5, h - 0.5, 0.5, h - 0.5); g.closePath(); if (o.mask !== false && !o.dark) { g.fillStyle = '#000'; g.fill(); g.fillStyle = ink; } if (sel) g.fill(); else g.stroke();
      g.strokeStyle = sel ? '#000' : ink; g.globalAlpha = sel ? 1 : 0.55; line(w - e, 0.5, w - e, e, w - 0.5, e); g.stroke(); for (const q of [0.45, 0.6, 0.75]) { line(w * 0.2, h * q, w * (q > 0.7 ? 0.55 : 0.8), h * q); g.stroke(); } }
    else if (kind === 'lock' || kind === 'lockBadge') { let bx = X, by = Y, bw = w, bh = h; if (kind === 'lockBadge') { g.fillStyle = '#000'; g.beginPath(); g.arc(X + w / 2, Y + h / 2, Math.max(w, h) / 2, 0, 2 * Math.PI); g.fill(); g.fillStyle = ink; bx += w * 0.16; by += h * 0.1; bw *= 0.68; bh *= 0.78; }
      const t = bh * 0.42; g.beginPath(); if (g.roundRect) g.roundRect(bx + 0.5, by + t, bw - 1, bh - t - 0.5, 2); else g.rect(bx + 0.5, by + t, bw - 1, bh - t - 0.5); g.stroke(); g.beginPath(); g.arc(bx + bw / 2, by + t, bw * 0.3, Math.PI, 0); g.stroke(); g.beginPath(); g.arc(bx + bw / 2, by + t + (bh - t) * 0.48, Math.max(0.8, bw * 0.07), 0, 2 * Math.PI); g.fill(); }
    else if (kind === 'arrow') { const sx = w / 24, sy = h / 36, P = [[2, 2], [2, 27], [8.6, 20.4], [19.5, 20.4]]; g.beginPath(); P.forEach((q, i) => (i ? g.lineTo(X + q[0] * sx, Y + q[1] * sy) : g.moveTo(X + q[0] * sx, Y + q[1] * sy))); g.closePath(); if (o.mask !== false) { g.strokeStyle = '#000'; g.lineWidth = 2.4; g.stroke(); } g.fill(); }
    else if (kind === 'cross' || kind === 'times') { const q = Math.min(w, h) * 0.12; line(q, q, w - q, h - q); g.stroke(); line(w - q, q, q, h - q); g.stroke(); }
    else if (kind === 'ring') { g.beginPath(); g.arc(X + w / 2, Y + h / 2, Math.min(w, h) / 2 - lw, 0, 2 * Math.PI); g.stroke(); }
    else if (kind === 'tick') { g.lineWidth = 1.4; line(w * 0.05, h * 0.55, w * 0.36, h * 0.9, w * 0.95, h * 0.08); g.stroke(); }
    g.restore(); return true; }
  /** A bitmap at k dots per pixel. o: { alarm, mask (false: do not lay its dark parts), dark (true: its lit parts in dark ink, for a lit ground) }. */
  bmp(name, x, y, k = 2, level = L.norm, o = {}) { if (this.gui.slick && this._glyph(name, x, y, k, level, o)) return;      // v11 owner26 screens3:
    const g = this.g, I = this.gui._icon(name), w = I.w * k, h = I.h * k, X = Math.round(x + this.dx), Y = Math.round(y + this.dy);
    if (o.dark) { g.globalAlpha = 1; g.drawImage(I.shade, 0, 0, I.w, I.h, X, Y, w, h); return; }
    if (o.mask !== false) { g.globalAlpha = 1; g.drawImage(I.dark, 0, 0, I.w, I.h, X, Y, w, h); }
    const al = this.lv(level, o.alarm), am = o.alarm ? this.amber : 0; if (am < 1) { g.globalAlpha = al * (1 - am); g.drawImage(o.alarm ? I.red : I.lit, 0, 0, I.w, I.h, X, Y, w, h); }
    if (am > 0) { g.globalAlpha = al * am; g.drawImage(I.lit, 0, 0, I.w, I.h, X, Y, w, h); } g.globalAlpha = 1; }
}
const textW = (s, size) => s.length * SIZE[size][0];

// ------------------------------------------------------------------------------------------------ the screen
export class Gui {
  constructor({ seed = 1, clock = 23 * 3600 + 41 * 60 + 7, name = 'GLM 5.4', items = ITEMS_F54, code = '8SHC', validCode = code, pages = null, blurUnit = 11.5, status = null, questions = null /* v11 owner26 screens3: null = 'cards' when the answers are known (three questions at a time, a scroll bar), else 'list' */, hover = true, persistence = 0.35, gain = 1, alarmGain = 0.36, font = 'VT323', fontUrls,
    viewer = 'window', viewerPointer = viewer !== 'full', lowerRow = 'clear', score = null /* v11 owner18 par: how many of the ten it has right (null: the box says ACCEPTED, as it did) */,
    options = items === ITEMS_F54 ? OPTIONS_F54 : null, restBlur = REST_BLUR /* v11 owner21 screens2: the four answers of each sum (null: the sums alone, as it was); restBlur 1 = the old soft rest */,
    chrome = 3 /* v11 owner26 screens3: 3 = the slick interface (thin type, soft panels, hairlines: see Pen._type); 2 = the pixel face with the designed desk and strip; 1 = screens2's */,
    uiFont = '/assets/fonts/Inter-Variable.ttf', raster = null /* v11 owner26 screens3: raster lines the tube is told the picture has (null: 960 for the slick interface, each canvas row its own line; 320 otherwise) */ } = {}) {
    this.options = options; this.restBlur = restBlur;      // v11 owner21 screens2:
    if (!questions) questions = options ? 'cards' : 'list'; this.chrome = chrome; this.slick = chrome >= 3; this._tw = new Map(); this.uiOK = false; this._ownStrip = !status && chrome >= 2;      // v11 owner26 screens3: (questions: 'list' = the ten rows of screens2; status given = the old one-line strip)
    this.score = score;      // v11 owner18 par:
    this.owner = String(name || '').toUpperCase();      // v11 owner27 clear4: whose glass it is, for its score box
    this.right = arguments[0] && arguments[0].marks || null;      // v11 owner27 clear3: ten booleans: which of its ten answers are right (film.js: its answers against the key). With them a hand-in is MARKED, box by box, before its score comes up
    // (lowerRow 'clear', the default: POLICY and INCIDENTS stand whole under the lower edge of a short window, so that what the eye is caught by at the end of scene 9
    //  is two FOLDERS. 'half': twelve dots higher, as first built: their tabs behind the window, and what shows of each is a plain box over its name)
    this._deskIcons = DESK_ICONS.map(ic => (lowerRow === 'half' && ic.y > 100 ? { ...ic, y: ic.y - 12 } : ic));
    Object.assign(this, { seed, clock, name, items, code, validCode, blurUnit, questions, hover, persistence, gain, alarmGain, font, viewer, viewerPointer, lowerRow, cols: 40, rows: 12, width: CW, height: CH, scanlines: LINES });
    // the viewer's page area: x and w in canvas pixels, y and h in raster lines. 'window': inside the INCIDENTS window; 'full': the whole raster, nothing else on the glass
    this._pg = viewer === 'full' ? { x: 0, y: 0, w: CW, h: LINES } : { x: X0 + PAGE.x * PX, y: PAGE.y, w: PAGE.w * PX, h: PAGE.h };
    this.status = { left: ' HALDEN CR-TERM 3.8', center: 'CANDIDATE ' + name, right: '{time} ', ...(status || {}) };
    this.canvas = mkCanvas(CW, CH); this.ctx = this.canvas._ctx; this.ctx.fillStyle = '#000'; this.ctx.fillRect(0, 0, CW, CH);
    const tex = this.texture = new THREE.CanvasTexture(this.canvas);
    tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 8;
    // (dots: 1200 and an 80 x 24 grid are what crt.js assumes when nothing tells it otherwise, so the tube treats this signal exactly as it treats the terminal's)
    tex.userData = { scanlines: raster || (chrome >= 3 ? CH : LINES) /* v11 owner26 screens3: */, cols: 80, rows: 24, dots: 1200, luma: 0, alarm: 0 };
    this.softCanvas = mkCanvas(CW / 4, CH / 4); this.softCanvas._ctx.fillStyle = '#000'; this.softCanvas._ctx.fillRect(0, 0, CW / 4, CH / 4);
    const st = this.softTexture = new THREE.CanvasTexture(this.softCanvas); st.colorSpace = THREE.NoColorSpace; st.generateMipmaps = false; st.minFilter = st.magFilter = THREE.LinearFilter; st.wrapS = st.wrapT = THREE.ClampToEdgeWrapping;
    tex.userData.soft = st; this._softUp = false;
    // line buffers (one row = one raster line) and a full-size layer for the blur
    this._buf = mkCanvas(CW, CH); this._lay = mkCanvas(CW, CH) /* v11 owner26 screens3: (were CW x LINES) */; this._full = mkCanvas(CW, CH);
    // halving steps: an exact mean for luma
    this._meter = [mkCanvas(640, 480), mkCanvas(320, 240), mkCanvas(160, 120), mkCanvas(80, 60, { willReadFrequently: true })];
    this._pen = new Pen(this); this._pats = new Map(); this._icons = new Map(); this._slots = new Map(); this._atlas = null;
    // (_standIn: the viewer still holds its own three stand-in pages. Events that a script marks standIn, as the default session's turning of them is, act on those only)
    this.pageSize = { w: this._pg.w, h: this._pg.h * PX, dotsW: this._pg.w / PX, dotsH: this._pg.h }; this._pages = []; this.setPages(pages || standInPages()); this._standIn = !pages;
    this.luma = 0; this.alarm = 0; this.ops = []; this.keys = []; this.clicks = []; this.marks = {}; this.duration = 0; this.enterAt = null; this._key = ''; this._reset();
    // v11 owner26 screens3: the slick interface's face: Inter (assets/fonts, the film's own sans), all its weights
    const ui = !this.slick ? Promise.resolve(false) : (UI_FONT || (UI_FONT = (async () => { try { const r = await fetch(uiFont); if (!r.ok) return false; const f = new FontFace('HaldenUI', await r.arrayBuffer(), { weight: '100 900' }); await f.load(); document.fonts.add(f); return true; } catch (e) { console.warn('gui: the interface font did not load', e); return false; } })()));
    this.ready = Promise.all([loadFont(font, fontUrls), ui]).then(([ok, uok]) => { this.fontOK = ok; this.uiOK = uok; this._buildGlyphs(); this._key = ''; return this; });
  }

  // ---------------------------------------------------------------- glyphs and bitmaps
  /** VT323 on its own grid: 10 half-dots by 13 rows a character, sampled at the middle of each (so the rounded corners of its outlines never count). */
  _buildGlyphs() {
    const S = 200, c = mkCanvas(GCOLS * 8, GROWS * 16, { willReadFrequently: true }), g = c._ctx, chars = []; for (let i = 32; i < 127; i++) chars.push(String.fromCharCode(i)); chars.push('×', '·', '§', '▮');
    const A = { lit: mkCanvas(16 * GCOLS, 8 * GROWS), dark: mkCanvas(16 * GCOLS, 8 * GROWS), red: mkCanvas(16 * GCOLS, 8 * GROWS) }, img = {};
    // v11 owner18 par: a fourth set of glyphs, GREEN: the signal's third colour, (level, level, 0), which src/props/crt.js shows as green (as src/screen/files3.js has it)
    A.grn = mkCanvas(16 * GCOLS, 8 * GROWS);
    for (const k in A) img[k] = A[k]._ctx.createImageData(16 * GCOLS, 8 * GROWS);
    const col = { lit: [255, 255, 255], dark: [0, 0, 0], red: [255, 0, 0], grn: [255, 255, 0] /* v11 owner18 par: */ };
    chars.forEach((ch, i) => { this._slots.set(ch, i); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
      if (ch === '▮') g.fillRect(8, 3 * 16, 64, 7 * 16);
      else if (this.fontOK) { g.font = `${S}px "${this.font}"`; g.fillText(ch, 0, 160); }
      else { g.font = `${S * 0.78}px Menlo, Monaco, "Courier New", monospace`; g.setTransform(80 / g.measureText('M').width, 0, 0, 1, 0, 0); g.fillText(ch, 0, 152); g.setTransform(1, 0, 0, 1, 0, 0); }
      const d = g.getImageData(0, 0, c.width, c.height).data, ax = (i % 16) * GCOLS, ay = Math.floor(i / 16) * GROWS;
      for (let r = 0; r < GROWS; r++) for (let x = 0; x < GCOLS; x++) { const a = d[((r * 16 + 8) * c.width + x * 8 + 4) * 4 + 3] > 127 ? 255 : 0, o = ((ay + r) * 16 * GCOLS + ax + x) * 4;
        for (const k in A) { img[k].data[o] = col[k][0]; img[k].data[o + 1] = col[k][1]; img[k].data[o + 2] = col[k][2]; img[k].data[o + 3] = a; } } });
    for (const k in A) A[k]._ctx.putImageData(img[k], 0, 0); this._atlas = A;
    // one atlas per type size, each glyph exactly as many pixels wide as it is drawn (cell width x 3): even sizes are whole pixels a column; odd sizes come out of
    // an atlas twice as wide, halved with a 2:1 box filter, so their columns end on exact half pixels instead of being now four, now five pixels wide
    this._sized = {}; for (const sz in SIZE) { const gw = SIZE[sz][0] * PX, S = {}; for (const k in A) { const big = mkCanvas(16 * gw * 2, 8 * GROWS), bg = big._ctx; bg.imageSmoothingEnabled = false; bg.drawImage(A[k], 0, 0, 16 * GCOLS, 8 * GROWS, 0, 0, 16 * gw * 2, 8 * GROWS);
        const out = mkCanvas(16 * gw, 8 * GROWS), og = out._ctx; og.imageSmoothingEnabled = true; og.imageSmoothingQuality = 'medium'; og.drawImage(big, 0, 0, 16 * gw * 2, 8 * GROWS, 0, 0, 16 * gw, 8 * GROWS); S[k] = out; } this._sized[sz] = S; }
  }
  _slot(ch) { return this._slots.get(ch) ?? this._slots.get('?') ?? 0; }
  _icon(name) { let I = this._icons.get(name); if (I) return I; const rows = ICONS[name], h = rows.length, w = rows[0].length; I = { w, h, lit: mkCanvas(w, h), dark: mkCanvas(w, h), red: mkCanvas(w, h), shade: mkCanvas(w, h) };
    const put = (cv, rgb, a) => { const im = cv._ctx.createImageData(w, h); rows.forEach((r, j) => [...r].forEach((c, i) => { const o = (j * w + i) * 4, al = a(c, i, j); im.data[o] = rgb[0]; im.data[o + 1] = rgb[1]; im.data[o + 2] = rgb[2]; im.data[o + 3] = al; })); cv._ctx.putImageData(im, 0, 0); };
    const lv = (c, i, j) => (c === '#' ? 255 : c === '+' ? Math.round(255 * L.fill / L.norm) : c === ':' ? ((i + j) % 2 ? 0 : Math.round(255 * 0.5)) : 0);
    put(I.lit, [255, 255, 255], lv); put(I.red, [255, 0, 0], lv); put(I.dark, [0, 0, 0], c => (c === ' ' ? 0 : 255)); put(I.shade, [0, 0, 0], c => (c === '#' || c === '+' ? 255 : 0)); this._icons.set(name, I); return I; }
  _pattern(g, kind) { const key = kind; let t = this._pats.get(key); if (!t) { t = kind === 2 ? mkCanvas(4 * PX, 4) /* v11 owner26 screens3: kind 2 = a grid, one dot in sixteen */ : mkCanvas(2 * PX, 2); const c = t._ctx; c.fillStyle = '#fff'; c.fillRect(0, 0, PX, 1); if (kind === 1) c.fillRect(PX, 1, PX, 1); this._pats.set(key, t); }
    // (the tile is offset by the left margin so that dots sit on the dot grid)
    const p = g.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().translate(X0, 0)); return p; }

  // ---------------------------------------------------------------- the viewer's pages
  setPages(pages) { this._pages = (pages || []).map(p => { const o = (typeof p === 'function') ? { draw: p } : (p && (p.getContext || p.width !== undefined && !p.draw && !p.canvas)) ? { canvas: p } : { ...p };
      o.h = o.h || (o.canvas ? Math.round(o.canvas.height * this.pageSize.w / o.canvas.width) : this.pageSize.h); o.lines = Math.max(1, Math.round(o.h / PX)); o._buf = null; return o; }); this._standIn = false; this._key = ''; this._reset(); return this; }
  /** A page as a line buffer (1080 pixels wide, one row a raster line), redrawn when it is live. */
  _pageBuf(i, tLocal) { const p = this._pages[i]; if (!p) return null; if (p._buf && !p.live) return p._buf; const W = this.pageSize.w, H = p.h;
    let src = p.canvas; if (p.draw) { src = p._src || (p._src = mkCanvas(W, H)); const g = src._ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.save(); p.draw(g, W, H, { t: tLocal, index: i, dot: PX, gui: this }); g.restore(); }
    // v11 owner26 screens4: (a raw page on the slick glass keeps every canvas row: the case file's type is finer than a raster line now. b.fine: the viewer lays it row for row)
    if (p.raw && this.slick && src.width === W && src.height === p.lines * PX) { const b = p._buf || (p._buf = mkCanvas(W, p.lines * PX)), g = b._ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'copy'; g.filter = 'none'; g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-over'; b.fine = true; return b; }
    const b = p._buf || (p._buf = mkCanvas(W, p.lines, { willReadFrequently: !p.raw })), g = b._ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, W, p.lines);
    // (raw: the page is already the signal, each raster line three identical rows at its final level: the middle row of each three is taken, nothing is resampled;
    //  any other page is a picture, averaged down to the raster)
    const exact = p.raw && src.width === W && src.height === p.lines * PX; g.imageSmoothingEnabled = !exact; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, src.width, src.height, 0, 0, W, p.lines);
    // a page is drawn at full levels (white = lit, pure red = alarm): its red is brought to the alarm gain here, as the Gui's own red is, and the master gain applied
    if (!p.raw && (this.alarmGain !== 1 || this.gain !== 1)) { const im = g.getImageData(0, 0, W, p.lines), d = im.data, ag = this.alarmGain, mg = this.gain; for (let i = 0; i < d.length; i += 4) { const r = d[i]; if (!r) continue; const a = 1 - Math.min(1, d[i + 1] / r), k = mg * (1 - a * (1 - ag)); d[i] = r * k; d[i + 1] *= k; d[i + 2] *= k; } g.putImageData(im, 0, 0); }
    return b; }
  _pageTop(i) { let y = 0; for (let k = 0; k < Math.min(i, this._pages.length); k++) y += this._pages[k].lines + 10; return y; }
  /** Scroll position in pages (fractional) -> raster lines from the top of the strip of pages. It stops with the last page at the top: no page is scrolled off the glass. */
  _scrollY(s) { const n = this._pages.length; if (!n) return 0; s = clamp(s, 0, n - 1); const i = clamp(Math.floor(s), 0, n - 1), f = clamp(s - i, 0, 1), a = this._pageTop(i), b = i + 1 < n ? this._pageTop(i + 1) : a; return a + (b - a) * f; }

  // ---------------------------------------------------------------- script -> timed operations
  setScript(events) {
    const ops = []; let clock = 0, n = 0, eid = 0; const marks = {};
    const push = (t, o) => { o.t = t; o.n = n++; ops.push(o); return o; }, sorted = () => ops.slice().sort((a, b) => a.t - b.t || a.n - b.n);
    const mark = (name, t) => { if (marks[name] === undefined) marks[name] = t; (marks[name + '*'] || (marks[name + '*'] = [])).push(t); };
    (events || []).forEach((e, ei) => {
      let t = e.at !== undefined ? e.at : clock + (e.gap || 0); const rnd = mulberry32((this.seed * 7919 + (e.seed ?? ei) * 104729 + 13) | 0);
      // the state this event meets (dry run), for targets and travel times
      const S = () => this._replay(sorted(), t);
      const travel = (s, name, dur) => { const p = this._ptr(s, t), q = this._aim(s, name), d = Math.hypot(q[0] - p[0], q[1] - p[1]); return { q, dur: dur ?? (d < 2 ? 0 : 0.2 + 0.13 * Math.log2(1 + d / 14)) }; };
      const click = (tt, nn) => { push(tt, { k: 'down', nn }); push(tt + CLICK, { k: 'up' }); };
      switch (e.type) {
        case 'state': push(t, { k: 'state', e }); mark('state:' + e.name, t); clock = t; break;
        case 'pause': clock = t + (e.dur || 0); break;
        case 'mark': mark(e.name, t); clock = t; break;
        case 'move': { const s = S();
          // (over a file that has the whole glass there is no pointer to park: the hand is left where it is)
          if (e.to === 'park' && s.win && this._kind(s.win.id) === 'full' && !this.viewerPointer) { clock = t; break; }
          const tr = travel(s, e.to, e.dur); push(t, { k: 'move', to: tr.q, dur: tr.dur, bow: e.bow, sd: ei }); clock = t + tr.dur; break; }
        case 'hover': { const s = S(), tr = travel(s, e.on || 'win.close', e.move ?? e.dur); push(t, { k: 'move', to: tr.q, dur: tr.dur, bow: e.bow, sd: ei }); mark('hover:' + (e.on || 'win.close'), t + tr.dur); clock = t + tr.dur; break; }
        case 'click': { click(t, 1); if (e.n === 2) click(t + DOUBLE, 2); clock = t + (e.n === 2 ? DOUBLE : 0) + CLICK; break; }
        case 'open': { const s = S(), id = e.target, isFile = id === 'questions' || id === 'known', tr = travel(s, isFile ? 'file.' + id : 'icon.' + id, e.move), t1 = t + tr.dur + (e.dwell ?? 0.12);
          if (tr.dur > 0) push(t, { k: 'move', to: tr.q, dur: tr.dur, bow: e.bow, sd: ei });
          click(t1, 1); push(t1, { k: 'sel', id: (isFile ? 'file.' : 'icon.') + id }); click(t1 + DOUBLE, 2);
          const t2 = t1 + DOUBLE + CLICK * 0.6; if (id === 'incidents' && !e.unlocked) { push(t2, { k: 'dialog', id: 'restricted' }); mark('restricted', t2); clock = t2; }
          else { push(t2, { k: 'open', id }); mark('open:' + id, t2); clock = t2 + ZOOM + PAINT; } break; }
        case 'close': { const s = S(), bare = !!s.win && this._kind(s.win.id) === 'full';
          // (a file that has the whole glass has no close box: it goes at once, without the pointer; give the candidate a key to press for it if a finger should be seen)
          if (bare) { push(t, { k: 'close' }); mark('close:' + s.win.id, t); clock = t + ZOOM; break; }
          const tr = travel(s, 'win.close', e.move), t1 = t + tr.dur + (e.dwell ?? 0.1); if (tr.dur > 0) push(t, { k: 'move', to: tr.q, dur: tr.dur, bow: e.bow, sd: ei });
          click(t1, 1); const t2 = t1 + CLICK * 0.6; push(t2, { k: 'close' }); mark('close:' + (s.win ? s.win.id : ''), t2); clock = t2 + ZOOM; break; }
        case 'keys': { const cps = e.cps || 4.5, jit = e.jitter ?? 0.3, chars = [...e.text]; let sum = 0, prev = '';
          const steps = chars.map((ch, k) => { let dt = Math.max(0.35, 1 + jit * 1.6 * (rnd() + rnd() + rnd() - 1.5)); if (ch === prev) dt *= 0.8; if (k === 0) dt *= 0.4; sum += dt; prev = ch; return dt; }), scale = chars.length / (cps * sum);
          chars.forEach((ch, k) => { t += steps[k] * scale; push(t, { k: 'key', ch }); }); clock = t; break; }
        case 'key': { push(t, { k: 'key', ch: e.char }); clock = t; break; }
        case 'press': { const s = S(), tr = travel(s, 'form.button', e.move), t1 = t + tr.dur + (e.dwell ?? 0.15); if (tr.dur > 0) push(t, { k: 'move', to: tr.q, dur: tr.dur, bow: e.bow, sd: ei });
          click(t1, 1); push(t1, { k: 'submit' }); clock = t1 + RESULT; break; }
        // v11 owner26 screens3: { type: 'drag', steps: [[to (questions from the top), dur, pause after]...] }: the button goes down on the TASK page's scroll bar (the
        // v11 owner26 screens3:  pointer must have been taken to 'q.thumb'), the pointer goes down the bar in steps and the page moves with it; the button comes up after the last
        case 'drag': { const s = S(); if (!s.win || s.win.id !== 'questions' || this.questions !== 'cards') { clock = t; break; } const G = this._qGeom(); let p = this._ptr(s, t), sc = s.qsc, tt = t;
          push(tt, { k: 'down', nn: 1 }); push(tt, { k: 'dragon' }); tt += 0.09;
          for (const st of e.steps || []) { const to = clamp(st[0] * G.P, 0, G.max), q = [p[0], p[1] + (to - sc) / G.k]; push(tt, { k: 'move', to: q, dur: st[1], bow: 0, sd: ei }); mark('scroll:' + st[0], tt + st[1]); tt += st[1] + (st[2] || 0); p = q; sc = to; }
          push(tt, { k: 'up' }); push(tt, { k: 'dragoff' }); clock = tt; break; }
        case 'dismiss': push(t, { k: 'dialog', id: null }); clock = t; break;
        case 'page': push(t, { k: 'page', index: e.index | 0, standIn: !!e.standIn }); clock = t; break;
        case 'scroll': push(t, { k: 'scroll', to: +e.to, dur: e.dur || 0, standIn: !!e.standIn }); clock = t + (e.dur || 0); break;
        case 'flash': push(t, { k: 'flash', index: e.index, dur: e.dur ?? 0.085, level: e.level ?? 0.4, standIn: !!e.standIn }); clock = t; break;
        case 'emphasis': { const id = ++eid, hold = [].concat(e.hold || []), rp = Array.isArray(e.ramp) ? e.ramp : e.ramp !== undefined ? [e.ramp, e.ramp] : [0.5, 0.45];
          push(t, { k: 'emph', id, r: { id, hold, t0: t, t1: e.dur ? t + e.dur : Infinity, tin: rp[0] || 0, tout: rp[1] ?? rp[0] ?? 0, blur: e.blurRest ?? 1, dim: e.dimRest ?? 0.26, drive: e.drive ?? 1, heavy: e.heavy ?? 0.5, pointer: e.pointer || 'keep', strip: e.strip || 'rest' } });
          if (e.dur) push(t + e.dur, { k: 'emphoff', id }); clock = t; break; }
        default: console.warn('gui: unknown event type', e.type);
      }
    });
    ops.sort((a, b) => a.t - b.t || a.n - b.n);
    // results that depend on the state at that moment (what a submission meets, what RETURN answers) are settled by one replay, and become operations of their own
    { const s = this._blank(), ins = o => { let i = ops.length; while (i > 0 && (ops[i - 1].t > o.t || (ops[i - 1].t === o.t && ops[i - 1].n > o.n))) i--; ops.splice(i, 0, o); };
      for (let i = 0; i < ops.length; i++) { const o = ops[i]; this._apply(s, o);
        if ((o.k === 'submit' || (o.k === 'key' && o.ch === '\n')) && s.win && s.win.id === 'submit' && !s.dialog) { const ok = this._codeOK(s); ins({ k: 'result', ok, t: o.t + RESULT, n: n++ }); mark(ok ? 'accepted' : 'denied', o.t + RESULT); if (o.k === 'key') ins({ k: 'pressed', t: o.t, n: n++ }); }
        else if (o.k === 'key' && o.ch === '\n' && s.dialog && s.dialog.id === 'restricted') { ins({ k: 'dialog', id: null, t: o.t + 0.06, n: n++ }); ins({ k: 'open', id: 'incidents', t: o.t + 0.06, n: n++ }); mark('return', o.t); mark('open:incidents', o.t + 0.06); } } }
    this.ops = ops; this.marks = marks; this.enterAt = marks.return ?? null;
    this.keys = ops.filter(o => o.k === 'key').map(o => ({ t: o.t, char: o.ch }));
    this.clicks = []; { const s = this._blank(); for (const o of ops) { this._apply(s, o); if (o.k === 'down') { const p = this._ptr(s, o.t); this.clicks.push({ t: o.t, up: o.t + CLICK, n: o.nn, x: p[0], y: p[1], u: 2 * p[0] / DOTS.w - 1, v: 1 - 2 * p[1] / DOTS.h, on: this._under(s, p) }); } } }
    // the stretches in which a hand drives the pointer: every travel and every press of the button
    this.spans = ops.filter(o => (o.k === 'move' && o.dur > 0) || o.k === 'down').map(o => ({ a: o.t, b: o.t + (o.k === 'move' ? o.dur : CLICK) })).sort((x, y) => x.a - y.a);
    this.duration = Math.max(clock, ops.length ? ops[ops.length - 1].t : 0); this._reset(); this._key = ''; return this;
  }
  keyTimes(t0 = -Infinity, t1 = Infinity) { return this.keys.filter(k => k.t >= t0 && k.t < t1); }
  clickTimes(t0 = -Infinity, t1 = Infinity) { return this.clicks.filter(k => k.t >= t0 && k.t < t1); }
  /** The stretches in which the candidate's hand drives the pointer (a travel, a press of the button), joined where less than `join` seconds apart: [{ a, b }] seconds. */
  pointerSpans(join = 0.3) { const out = []; for (const s of this.spans || []) { const L = out[out.length - 1]; if (L && s.a - L.b < join) L.b = Math.max(L.b, s.b); else out.push({ a: s.a, b: s.b }); } return out; }
  timeOf(name) { return this.marks[name] ?? null; }

  // ---------------------------------------------------------------- state machine (deterministic replay)
  _blank() { return { win: null, closing: null, dialog: null, sel: null, letters: [], code: [], focus: 'boxes', lastKey: -1e9, pressedAt: -1e9, shakeAt: -1e9, resultAt: -1e9,
      ptr: { from: [300, 170], to: [300, 170], t0: -1e9, dur: 0, sd: 0 }, downAt: -1e9, upAt: -1e9, nOps: 0, emph: new Map(),
      view: { page: 0, from: 0, to: 0, t0: -1e9, dur: 0, flash: null, openedAt: 0 }, letterAt: [] /* v11 owner26 screens5: when each letter of the form was keyed */, qsc: 0, drag: null /* v11 owner26 screens3: the TASK page's scroll (raster lines) and the drag of its scroll bar */ }; }
  _reset() { this._s = this._blank(); this._i = 0; }
  _replay(ops, t) { const s = this._blank(); for (const o of ops) { if (o.t > t) break; this._apply(s, o); } return s; }
  _seek(t) { if (this._i > 0 && this.ops[this._i - 1].t > t) this._reset(); while (this._i < this.ops.length && this.ops[this._i].t <= t) this._apply(this._s, this.ops[this._i++]); return this._s; }
  _codeOK(s) { const c = s.code.join(''); return c.length === 4 && s.letters.length === 10 && (this.validCode ? c === this.validCode : true); }
  /** The pointer's tip at t (dots): an eased run from where it was to where it is sent, on a slight arc. */
  _ptr(s, t) { const p = s.ptr; if (!(p.dur > 0) || t >= p.t0 + p.dur) return p.to;
    // v11 owner21 screens2: ("a cursor that moves like a hand moves it": it was one even ease. A hand throws the mouse: it is quickest early, runs a few dots past its
    // v11 owner21 screens2:  mark, and comes back onto it in the last quarter of the time. It still starts and ends where and when it did: every click falls where it fell.)
    const u = hand((t - p.t0) / p.dur, Math.hypot(p.to[0] - p.from[0], p.to[1] - p.from[1])), dx = p.to[0] - p.from[0], dy = p.to[1] - p.from[1], d = Math.hypot(dx, dy) || 1;
    const bow = (p.bow ?? 0.07 * (hash(p.sd * 7 + 3) < 0.5 ? -1 : 1)) * d * Math.sin(Math.PI * Math.min(1, u)); return [p.from[0] + dx * u - dy / d * bow, p.from[1] + dy * u + dx / d * bow]; }
  /** The viewer's scroll position at t, in pages from the top: it never passes the last page. */
  _scroll(s, t) { const v = s.view, at = v.dur > 0 && t < v.t0 + v.dur ? lerp(v.from, v.to, smoother((t - v.t0) / v.dur)) : v.to; return clamp(at, 0, Math.max(0, this._pages.length - 1)); }
  _apply(s, o) {
    s.nOps++;
    switch (o.k) {
      case 'state': { const e = o.e, keep = s.emph; Object.assign(s, this._blank()); s.emph = keep; s.emph.clear(); const nm = e.name || 'desktop', W = { section: 'section', questions: 'questions', submit: 'submit', denied: 'submit', accepted: 'submit', docs: 'docs', known: 'known', policy: 'policy', restricted: e.window === null ? null : (e.window || 'policy'), incidents: 'incidents' }[nm];
        if (W) s.win = { id: W, at: o.t - 10 }; s.letters = [...(e.letters || '')].slice(0, 10); s.code = [...(e.code || '')].slice(0, 4); s.focus = s.letters.length >= 10 ? 'code' : 'boxes';
        if (nm === 'denied' || nm === 'accepted') s.dialog = { id: nm, at: o.t - 10 }; if (nm === 'restricted') s.dialog = { id: 'restricted', at: o.t - 10 };
        if (nm === 'incidents') { s.view.page = e.page | 0; s.view.from = s.view.to = e.page | 0; s.view.openedAt = o.t; }
        if (nm === 'questions' && e.scroll !== undefined && this.questions === 'cards') { const G = this._qGeom(); s.qsc = clamp(e.scroll * G.P, 0, G.max); }      // v11 owner26 screens3: (scroll: questions from the top)
        const q = e.pointer !== undefined ? this._aim(s, e.pointer) : this._aim(s, { denied: 'form.button', restricted: 'icon.incidents' }[nm] || 'park');
        s.ptr = { from: q, to: q, t0: o.t, dur: 0, sd: 0 }; break; }
      case 'move': { if (this.slick && s.win) { const u = this._under(s, this._ptr(s, o.t)); if (u && u.startsWith('file.')) s.seen = { ...(s.seen || {}), [s.win.id + ':' + u]: 1 }; }      // v11 owner26 screens11: (a file the pointer rested on and leaves has been LOOKED AT: see the list of a folder's window)
        s.ptr = { from: this._ptr(s, o.t), to: o.to, t0: o.t, dur: o.dur, bow: o.bow, sd: o.sd }; break; }
      case 'down': s.downAt = o.t; break;
      case 'up': s.upAt = o.t; break;
      case 'sel': s.sel = o.id; break;
      // (prev: the window this one replaces, with what was selected in it: it stays on the glass while the new one grows out of its icon, so that the desk is never
      //  seen bare between two windows)
      case 'open': { const from = s.sel && s.sel.startsWith('file.') ? this._rect(s, s.sel) : this._rect(s, 'icon.' + WINDOWS[o.id].from), prev = s.win ? { id: s.win.id, at: s.win.at, sel: s.sel } : null;
        s.win = { id: o.id, at: o.t, from: from || null, prev }; s.closing = null; s.dialog = null; s.sel = null;
        if (o.id === 'questions') { s.qsc = 0; s.drag = null; }      // v11 owner26 screens3:
        if (o.id === 'submit') { s.letters = []; s.letterAt = []; s.code = []; s.focus = 'boxes'; s.lastKey = o.t; } if (o.id === 'incidents') { s.view = { page: 0, from: 0, to: 0, t0: -1e9, dur: 0, flash: null, openedAt: o.t }; } break; }
      case 'close': if (s.win) { s.closing = { id: s.win.id, at: o.t, to: this._rect({ ...s, win: null }, 'icon.' + WINDOWS[s.win.id].from) }; s.win = null; s.dialog = null; s.sel = null; } break;
      case 'key': { s.lastKey = o.t; if (!s.win || s.win.id !== 'submit' || s.dialog) break; const ch = o.ch;
        if (ch === '\b') { if (s.focus === 'code' && s.code.length) s.code.pop(); else if (s.letters.length) { s.letters.pop(); s.focus = 'boxes'; } }
        else if (ch === '\t') s.focus = s.focus === 'boxes' ? 'code' : 'boxes';
        else if (ch !== '\n' && ch.length === 1) { if (s.focus === 'boxes' && s.letters.length < 10) { s.letterAt[s.letters.length] = o.t; /* v11 owner26 screens5: */ s.letters.push(ch.toUpperCase()); if (s.letters.length === 10) s.focus = 'code'; } else if (s.code.length < 4) { s.focus = 'code'; (s.codeAt || (s.codeAt = []))[s.code.length] = o.t; /* v11 owner26 screens9: */ s.code.push(ch.toUpperCase()); } }
        break; }
      case 'submit': case 'pressed': s.pressedAt = o.t; break;
      case 'result': s.resultAt = o.t; s.dialog = { id: o.ok ? 'accepted' : 'denied', at: o.t }; if (!o.ok) s.shakeAt = o.t; break;
      case 'dialog': s.dialog = o.id ? { id: o.id, at: o.t } : null; if (o.id) s.sel = null; break;
      // (an event marked standIn turns the viewer's own stand-in pages only: once pages have been given with setPages it does nothing)
      case 'page': if (o.standIn && !this._standIn) break; s.view.page = o.index; s.view.from = s.view.to = o.index; s.view.dur = 0; break;
      case 'scroll': { if (o.standIn && !this._standIn) break; const cur = this._scroll(s, o.t); s.view.from = cur; s.view.to = o.to; s.view.t0 = o.t; s.view.dur = o.dur; break; }
      case 'flash': if (o.standIn && !this._standIn) break; s.view.flash = { t0: o.t, dur: o.dur, index: o.index, level: o.level }; break;
      case 'dragon': s.drag = { y0: this._ptr(s, o.t)[1], s0: s.qsc }; break;      // v11 owner26 screens3:
      case 'dragoff': s.qsc = this._qs(s, o.t); s.drag = null; s.readAt = o.t /* v11 owner26 screens12: */; break;      // v11 owner26 screens3:
      case 'emph': s.emph.set(o.id, o.r); break;
      case 'emphoff': s.emph.delete(o.id); break;
    }
  }
  static envelope(r, t) { let e = r.tin > 0 ? smoother((t - r.t0) / r.tin) : (t >= r.t0 ? 1 : 0); if (r.t1 < Infinity) e *= r.tout > 0 ? 1 - smoother((t - (r.t1 - r.tout)) / r.tout) : (t < r.t1 ? 1 : 0); return e; }
  _stateName(s) { if (s.dialog) return s.dialog.id; return s.win ? s.win.id : 'desktop'; }

  // ---------------------------------------------------------------- layout: where every named thing is (dots), for a state
  _kind(id) { return id === 'incidents' && this.viewer === 'full' ? 'full' : WINDOWS[id].kind; }
  _winRect(s) { return s.win ? WIN[this._kind(s.win.id)] : null; }
  /** Rectangles of the things that can be aimed at or held, by full name: { name: [x, y, w, h] } (static: no shake, no zoom). */
  _layout(s) { const R = {}, w = this._winRect(s);
    for (const ic of this._deskIcons) { const lw = Math.max(...ic.label.map(l => textW(l, 2))), x0 = Math.min(ic.x - ICON_W / 2, ic.x - lw / 2), x1 = Math.max(ic.x + ICON_W / 2, ic.x + lw / 2); R['icon.' + ic.id] = [x0 - 2, ic.y - 2, x1 - x0 + 4, ICON_H + 6 + 22 * ic.label.length + 6]; R['icon.' + ic.id + '.pic'] = [ic.x - ICON_W / 2, ic.y, ICON_W, ICON_H]; }
    R.desk = [0, 0, DOTS.w, STRIP_Y]; R.strip = [0, STRIP_Y, DOTS.w, DOTS.h - STRIP_Y];
    if (w) { const [x, y, ww, hh] = w, id = s.win.id, def = WINDOWS[id]; R.win = [x, y, ww, hh]; R['win.frame'] = [x, y, ww, hh]; R['win.title'] = [x + 8, y + FRAME, textW(def.title, 2), TITLE_H]; R['win.close'] = [x + ww - FRAME - 24, y + FRAME + 1, 22, 22];
      const ix = x + FRAME, iy = y + FRAME + TITLE_H + 1, iw = ww - 2 * FRAME, ih = hh - 2 * FRAME - TITLE_H - 1; R['win.body'] = [ix, iy, iw, ih];
      if (def.file) { const fx = ix + 26 + Math.max(20, textW(def.file.label, 2) / 2), fy = iy + 18; R['file.' + def.file.id] = [fx - Math.max(20, textW(def.file.label, 2) / 2) - 2, fy - 2, Math.max(40, textW(def.file.label, 2)) + 4, 48 + 6 + 26]; R['file.' + def.file.id + '.pic'] = [fx - 20, fy, 40, 48]; }
      // v11 owner10 docs: (a folder of several files: a list, a small sheet and its name to a row, five rows to a column)
      if (def.files) def.files.forEach((f, i) => { const fx = ix + 16 + Math.floor(i / 5) * 186, fy = iy + 8 + (i % 5) * 34; R['file.' + f.id] = [fx - 4, fy - 3, 28 + textW(f.label, 2) + 8, 30]; R['file.' + f.id + '.pic'] = [fx, fy, 20, 24]; });
      if (id === 'questions' && this.questions === 'cards') { const G = this._qGeom(); for (let i = 0; i < G.n; i++) { const cy = iy + i * G.P - s.qsc; if (cy + G.P > iy + 8 && cy < iy + G.vh - 8) R['q.' + pad2(i + 1)] = [ix + 4, Math.max(iy, cy), iw - 20, Math.min(iy + G.vh, cy + G.P) - Math.max(iy, cy)]; }      // v11 owner26 screens3: (the questions in view)
        R['q.bar'] = [G.bx, G.by, 10, G.bh]; R['q.thumb'] = this._qThumb(s.qsc); R['q.foot'] = [ix, iy + G.vh, iw, ih - G.vh]; R.q = [ix, iy, iw, ih]; } else      // v11 owner26 screens3:
      if (id === 'questions') { const rows = this._qRows(ix, iy, iw, ih); rows.forEach((r, i) => { R['q.' + pad2(i + 1)] = r.rect; }); R.q = union(rows.map(r => r.rect)); }
      if (id === 'submit') { const F = this._formRects(ix, iy, iw); Object.assign(R, F); }
      if (id === 'known') { const K = this._knownRects(ix, iy, iw); Object.assign(R, K); }
      if (id === 'policy') { const P = this._policyRects(ix, iy, iw); Object.assign(R, P); }
      if (id === 'incidents') { const g = this._pg; R.page = [(g.x - X0) / PX, g.y, g.w / PX, g.h]; } }
    // v11 r2 files2: (the RESTRICTED box holds three lines now and is larger: it was [56, 96, 314, 118])
    if (s.dialog) { const d = s.dialog.id; if ((d === 'denied' || d === 'accepted') && R['form.status']) R[d] = R['form.status']; if (d === 'restricted') R.restricted = [23, 70, 380, 140]; }
    return R; }
  // v11 owner26 screens3: the TASK page as cards (the owner: "we only show the first 2 or 3 with the multiple choice ... a bar where he can scroll"): three questions fill the
  // v11 owner26 screens3: page, 81 raster lines each; a scroll bar at the right, a foot line under them. P: lines a question; vh: lines of page in view; max: the furthest scroll;
  // v11 owner26 screens3: (bx, by, bh): the bar; th: its thumb; k: lines of page for one line of thumb. _qs: the scroll at t (raster lines): while the bar is dragged it follows the pointer.
  _qGeom() { const [x, y, ww, hh] = WIN.tall, ix = x + FRAME, iy = y + FRAME + TITLE_H + 1, iw = ww - 2 * FRAME, ih = hh - 2 * FRAME - TITLE_H - 1, P = 81, n = this.items.length, vh = 3 * P, total = n * P, max = Math.max(1, total - vh), bx = ix + iw - 12, by = iy + 2, bh = vh - 4, th = Math.max(16, Math.round(bh * vh / total));
    return { ix, iy, iw, ih, P, n, vh, total, max, bx, by, bh, th, k: max / (bh - th) }; }
  _qs(s, t) { if (!s.drag) return s.qsc; const G = this._qGeom(); const v = clamp(s.drag.s0 + (this._ptr(s, t)[1] - s.drag.y0) * G.k, 0, G.max); return this.slick ? Math.round(v * 3) / 3 : Math.round(v); }
  _qThumb(sc) { const G = this._qGeom(); return [G.bx, G.by + Math.round((G.bh - G.th) * sc / G.max), 10, G.th]; }
  _qRows(ix, iy, iw, ih) { const out = [];
    if (this.questions === 'two') { const colW = 172, gap = 18, x0 = ix + (iw - 2 * colW - gap) / 2, y0 = iy + 30; for (let i = 0; i < 10; i++) { const c = i < 5 ? 0 : 1, r = i % 5; out.push({ x: x0 + c * (colW + gap), y: y0 + r * 43, rect: [x0 + c * (colW + gap) - 2, y0 + r * 43 + 4, colW + 4, 36] }); } return out; }
    const pitch = 25, wRow = 20 + 26 + 60 + 51 + 60 + (this.options ? 15 + 50 + 10 + 50 : 0) /* v11 owner21 screens2: the four answers, two and two, to the right of each sum */, x0 = ix + Math.round((iw - wRow) / 2), y0 = iy + Math.floor((ih - (9 * pitch + 21)) / 2) - 9; for (let i = 0; i < 10; i++) out.push({ x: x0, y: y0 + i * pitch, rect: [x0 - 4, y0 + i * pitch + 7, wRow + 8, 24] }); return out; }
  _formRects(ix, iy, iw) { const R = {}, bw = 30, gap = 6, x0 = ix + (iw - (10 * bw + 9 * gap)) / 2, yb = iy + 40; R['form.head'] = [ix + (iw - textW(FORM_HEAD, 2)) / 2, iy + 2, textW(FORM_HEAD, 2), 24];      // v11 owner27 clear7: (FORM_HEAD)
    for (let i = 0; i < 10; i++) R['form.box.' + pad2(i + 1)] = [x0 + i * (bw + gap), yb, bw, 40]; R['form.boxes'] = [x0, yb - 13, 10 * bw + 9 * gap, 53];
    const yc = yb + 54, fw = 10 * bw + 9 * gap; R['form.code'] = [x0, yc, 40 + 10 + 4 * 24 + 8, 40]; R['form.code.field'] = [x0 + 50, yc, 4 * 24 + 8, 40]; R['form.button'] = [x0 + fw - 118, yc, 118, 40]; R['form.status'] = [ix + 4, yc + 54, iw - 8, 100];
    R.form = union([R['form.head'], R['form.boxes'], R['form.code'], R['form.button'], R['form.status']]); return R; }
  _knownRects(ix, iy, iw) { const R = {}, x = ix + 10, y = iy + 6; KNOWN_LINES.forEach((l, i) => { R['known.' + i] = [x, y + i * 26 + 4, iw - 20, 20]; }); const cw = textW('SECTION 04 CODE: ' + this.code, 3) + 24; R['known.code'] = [ix + (iw - cw) / 2, y + 3 * 26 + 14, cw, 55]; R.known = union(Object.values(R)); return R; }
  // v11 r2 rule:
  // the POLICY page in plain words (the owner: "'Held' should be like 'held back' ... 'While a candidate is held, Assist stays in service.' Yeah, I don't understand").
  // head: what the scale measures, centred over the bar. rows: the rule under the bar, [thing it belongs to, top of its type in dots under the bar's top, words, red]:
  // 'policy.line.rule' is the rule itself (two rows, its last words in the bar's red), 'policy.line.stays' what follows from it; 'policy.line' holds all three rows.
  // v11 owner27 clear3: THE POLICY IS TWO CARDS, ONE AFTER ANOTHER (the owner, 27th block: "split the policy cards into 2 cards ... Give it time, let it breathe"; the stranger's
  //  review, finding 6: 22 words in 111 frames). Card 1 (from the window's opening): the bar and under it, large, SCORE TOO HIGH / = HELD BACK (red). Card 2 (POLICY2 seconds
  //  after it opened, in the same window): THE CURRENT MODEL / STAYS IN SERVICE / UNTIL A CANDIDATE / IS DEPLOYED. and the money: IT EARNS $4,100,000 A DAY (green).
  //  rows: [name, row under the bar, words, red, type size]. It was: ['rule', 55, 'A CANDIDATE THAT SCORES TOO HIGH'], ['rule', 76, 'IS HELD BACK.', red], ['stays', 101,
  //  'THE CURRENT MODEL STAYS IN SERVICE.'], all at size 2.
  _policyText() { return { head: 'SCORE OUT OF 10', deployed: 'DEPLOYED', held: 'HELD BACK', rows: [['rule', 48, 'SCORE TOO HIGH', false, 3], ['rule', 74, '= HELD BACK', true, 3], ['rule', 100, POLICY_WHY, false, 2]] /* v11 owner27 clear5: (the stranger on cut r3b, point (c) LOST: 'no reason on the policy card') a third row, the REASON, true to the story (data/story.json stakes: Assist is the FREE product and must not be good enough at exact sums to stand in for the paid one, PROD-880). The two rows over it were at 56 and 88. */,
    card2: [[4, 'THE MODEL IN USE NOW,', 2, ''], [26, 'ASSIST 4,', 3, ''], [58, 'STAYS IN SERVICE', 3, ''], [92, 'UNTIL A CANDIDATE', 3, ''], [122, 'IS DEPLOYED.', 3, ''], [152, 'IT EARNS $4,100,000 A DAY', 2, 'green']] }; }      // v11 owner27 clear5: ONE NAME PER THING (the stranger: 'current model vs ASSIST 4'): the model in service is ASSIST 4 everywhere; here, the first time it is named, with what it is over it (were THE CURRENT MODEL 14 / 46 / 84 / 116)
  _policyRects(ix, iy, iw) { const R = {}, cell = 30, bx = ix + (iw - 11 * cell) / 2, by = iy + 54, P = this._policyText(); R['policy.head'] = [bx + (11 * cell - textW(P.head, 2)) / 2, iy + 3, textW(P.head, 2), 22];
    R['policy.deployed'] = [bx, by - 37, 6 * cell, 37 + 30]; R['policy.held'] = [bx + 6 * cell, by - 37, 5 * cell, 37 + 30]; R['policy.scale'] = [bx, by + 32, 11 * cell, 22]; R['policy.bar'] = [bx, by, 11 * cell, 30];
    for (const [id, y, s, , z] of P.rows) R['policy.line.' + id] = union([R['policy.line.' + id], [bx + (11 * cell - textW(s, z || 2)) / 2 - 2, by + y + 4, textW(s, z || 2) + 4, 9 * (z || 2)]]);
    R['policy.card2'] = [bx, iy + 2, 11 * cell, 174];      // v11 owner27 clear3:
    R.policy = union(Object.values(R)); return R; }
  _rect(s, name) { const R = this._layout(s); if (R[name]) return R[name]; const hits = Object.keys(R).filter(k => matches(k, name)).map(k => R[k]); return hits.length ? union(hits) : null; }
  /** Where the pointer's tip goes when it is sent to a thing: a point inside it (not its dead centre: a hand does not land there). */
  _aim(s, to) { if (Array.isArray(to)) return to; if (to === 'park') return this._park(s);
    const r = this._rect(s, to + '.pic') || this._rect(s, to); if (!r) return this._ptr(s, 1e9);
    // behind a window: its visible lower part
    if (to.startsWith('icon.') && s.win) { const w = this._winRect(s), top = Math.max(r[1], w[1] + w[3] + 2); return [r[0] + r[2] * 0.52, Math.min(r[1] + r[3] - 4, top + (r[1] + r[3] - top) * 0.5)]; }
    // (the form's button is pressed at its right end, high: the arrow then lies beside the word SUBMIT and ends above the box that comes up under the button)
    // v11 owner10 docs: (a file of a list is taken at the left of its small sheet: the arrow then lies clear of its name and of the name under it)
    const k = { 'win.close': [0.5, 0.55], 'form.button': [0.8, 0.3] }[to] || (to.startsWith('file.') && s.win && WINDOWS[s.win.id].files ? [0.25, 0.6] : [0.56, 0.6]); return [r[0] + r[2] * k[0], r[1] + r[3] * k[1]]; }
  /** Where the pointer is left while a window is read: clear of everything that is to be read in it (dots). In the form: between the CODE field and the button.
   *  In the INCIDENTS window: its tip on the scroll bar, its body over the frame and the desk beside it (a page fills the page area: there is no free place in it). */
  _park(s) { const id = s.win ? s.win.id : 'desktop';
    return { desktop: [300, 170], section: [150, 150], docs: [150, 150], questions: this.questions === 'cards' ? (r => [r[0] + 5.6, r[1] + r[3] * 0.6])(this._qThumb(s.qsc)) /* v11 owner26 screens3: on the scroll bar's thumb */ : this.questions === 'two' || this.options ? [300, 12] : [356, 236] /* v11 owner21 screens2: with the answers on the page there is no free place in it: the pointer is left on the title bar */, known: [352, 192], policy: [139, 242], incidents: [393, 196], submit: [222, 133] }[id] || [300, 170]; }
  /** What is under a point: the top-most thing that takes clicks. */
  _under(s, p) { const R = this._layout(s), inside = r => r && p[0] >= r[0] && p[0] < r[0] + r[2] && p[1] >= r[1] && p[1] < r[1] + r[3];
    for (const k of ['denied', 'accepted', 'restricted']) if (inside(R[k])) return k; for (const k of ['win.close', 'form.button', 'form.code.field', 'file.questions', 'file.known']) if (inside(R[k])) return k;
    for (let i = 1; i <= 10; i++) if (inside(R['form.box.' + pad2(i)])) return 'form.box.' + pad2(i);
    if (s.win && WINDOWS[s.win.id].files) for (const f of WINDOWS[s.win.id].files) if (inside(R['file.' + f.id])) return 'file.' + f.id;      // v11 owner10 docs: (the files of a list)
    if (inside(R.win)) return 'win'; for (const ic of this._deskIcons) if (inside(R['icon.' + ic.id])) return 'icon.' + ic.id; return 'desk'; }

  // ---------------------------------------------------------------- the picture at t as a list of things, back to front
  /** Everything about time t that the picture depends on. */
  _visual(t) { let s = this._seek(t); const ptr = this._ptr(s, t), E = [];
    for (const r of s.emph.values()) { const e = Gui.envelope(r, t); if (e > 0) E.push({ r, e }); }
    // the shake of a refused form: a kick to the right and three swings, dying away in half a second. Six swings a second, and not more: the film takes ONE picture
    // of the glass for each of its 24 frames, so six a second is four pictures to a swing wherever the refusal falls between two frames (at 12.5 a second the
    // pictures fell now on the crests and now on the crossings: seven dots of shake or one, by the accident of the cut)
    const sinceShake = t - s.shakeAt, shake = sinceShake >= 0 && sinceShake < SHAKE ? Math.round(9 * Math.exp(-5.5 * sinceShake) * Math.sin(2 * Math.PI * 6 * sinceShake + Math.PI / 4) * 3) / 3 : 0;
    const zoom = s.win && s.win.from && t - s.win.at < ZOOM ? (t - s.win.at) / ZOOM : s.closing && t - s.closing.at < ZOOM ? 2 + (t - s.closing.at) / ZOOM : -1;
    const paint = s.win ? clamp((t - s.win.at - (s.win.from ? ZOOM : 0)) / PAINT) : 1, trail = [];
    if (this.persistence > 0 && !this.slick /* v11 owner26 screens3: no after-glow behind the pointer */) for (let k = 1; k <= 2; k++) { const q = this._ptr(s, t - k / 60); if (Math.hypot(q[0] - ptr[0], q[1] - ptr[1]) > 1.2) trail.push([Math.round(q[0] * 3) / 3, Math.round(q[1]), k]); }
    const v = s.view, sc = this._scroll(s, t), fl = v.flash && t >= v.flash.t0 && t < v.flash.t0 + v.flash.dur ? v.flash : null;
    // v11 owner26 screens11: NO INSERT ENDS ON A FLASH (the fault hunt on cut r3c, N1: PERMISSION DENIED stood one or two frames, as a red slab, at the end of g7b_insert, then
    // v11 owner26 screens11: the cut). On this interface the pressed button stays lit until its answer comes (it went out a frame or two before: a flicker), and a refusal is
    // v11 owner26 screens11: DRAWN from DENY_LATE after its instant: for those two frames the glass still holds the pressed button. Its instant, its sound, the light it throws
    // v11 owner26 screens11: (hint) and the script are where they were. g7b_insert ends on seven frames of the pressed button; DENIED is first seen standing (g7c_insert).
    const late = this.slick && s.dialog && s.dialog.id === 'denied' && t - s.dialog.at < DENY_LATE - 1e-4; if (late) s = { ...s, dialog: null };
    return { s, t, late, rest: (() => { if (s.ptr.dur > 0 && t < s.ptr.t0 + s.ptr.dur - 1e-6) return false; for (let k = this._i; k < this.ops.length; k++) { const o = this.ops[k].k; if (o === 'down') return true; if (o === 'move') return false; } return false; })() /* v11 owner26 screens12: the pointer has ARRIVED WHERE IT WILL CLICK (its next act is a click, not another journey: a stop on its way lights nothing) */, qs: this._qs(s, t) /* v11 owner26 screens3: */, ptr: [Math.round(ptr[0] * 3) / 3, this.slick ? Math.round(ptr[1] * 3) / 3 : Math.round(ptr[1])], trail, down: (t >= s.downAt && t < s.downAt + CLICK) || !!s.drag /* v11 owner26 screens3: (held while the bar is dragged) */, E, shake: late ? 0 : shake, zoom, paint,
      blink: ((((t - s.lastKey) % 1.06) + 1.06) % 1.06) < 0.62, blink2: (((t % 1.0) + 1.0) % 1.0) < 0.6, pressed: late || (t - s.pressedAt >= 0 && t - s.pressedAt < (this.slick ? RESULT : PRESSED) && !(this.slick && s.dialog)) || (this.slick && !!s.dialog && s.dialog.id === 'accepted' && t - s.pressedAt >= 0 && t - s.pressedAt < RESULT + 1.2 / 24) /* v11 owner26 screens12: (a hand-in that is taken: the button stays lit one frame into the marking: it stood 5 frames) */ /* v11 owner26 screens11: */,
      slab: s.dialog && s.dialog.id === 'denied' && (t - s.dialog.at < 0.085 || (t - s.dialog.at > 0.21 && t - s.dialog.at < 0.295)), sec: Math.floor(this.clock + t), clockS: this.stripTime ? this.stripTime(t) : null /* v11 owner26 screens5: the hall's own clock, when the film gives it (hallcount.js) */, scroll: sc, scrollPrev: [this._scroll(s, t - 1 / 60), this._scroll(s, t - 2 / 60)], flash: fl, flashU: fl ? (t - fl.t0) / fl.dur : 0, viewT: t - v.openedAt, now: t /* v11 owner27 clear3: */ }; }
  _keyOf(V) { const s = V.s; return [(this.rowAlone | 0) + (this.bandBox ? 8 : 0) /* v11 par2: */ /* v11 par7: */, V.late ? 'late' : '' /* v11 owner26 screens11: */, V.rest ? 1 : 0, s.nOps, V.clockS || '', this.slick ? [s.win ? Math.round(clamp((V.t - s.win.at) / 0.6) * 90) : 0, s.win && s.win.id === 'questions' ? Math.round(V.t * 24) /* v11 owner26 screens12: (the reading moves) */ : 0, s.win && s.win.id === 'policy' ? Math.round(clamp((V.t - s.win.at) / (POLICY2 + 2.5)) * (POLICY2 + 2.5) * 24) : 0, s.dialog && s.dialog.id === 'denied' ? Math.round(clamp((V.t - s.dialog.at) / 1.8) * 43) : 0 /* v11 owner26 screens9: the policy cards' and the refusal's motion */, s.dialog ? Math.round(clamp((V.t - s.dialog.at) / 0.2) * 30) : 0, Math.round(clamp((V.t - s.lastKey) / 0.2) * 30)].join('.') : '' /* v11 owner26 screens5: the motion */, Math.round(V.qs * 3) /* v11 owner26 screens3: */, V.ptr, V.trail, V.down ? 1 : 0, V.E.map(x => x.r.id + ':' + Math.round(x.e * 16384)), V.shake, V.zoom < 0 ? -1 : Math.round(V.zoom * 1000), Math.round(V.paint * 100), V.blink ? 1 : 0, V.blink2 ? 1 : 0, V.pressed ? 1 : 0, V.slab ? 1 : 0, V.sec,
    Math.round(V.scroll * 2000), V.scrollPrev.map(x => Math.round(x * 2000)), V.flash ? Math.round(V.flashU * 100) + ':' + V.flash.index : '', (s.win && s.win.id === 'incidents' && this._pages.some(p => p.live)) ? Math.round(V.viewT * 1000) : 0].join('|'); }
  /** The things on the glass at V, back to front: { name, rect: [x, y, w, h], foot: [[x, y, w, h]] (what it covers), draw(pen) }. */
  _things(V) {
    const s = V.s, T = [], R = this._layout(s), add = (name, rect, draw, foot) => { T.push({ name, rect, draw, foot: foot || null }); };
    const w = this._winRect(s), ptrOn = this._under(s, V.ptr);
    // ---- the desk and its status strip
    // v11 owner26 screens3: (the owner: "the screen needs a tremendous amount of work" / the director: "a designed interface ... hierarchy, spacing, a consistent icon set, a
    // v11 owner26 screens3:  status bar that means something".) The desk's ground is a quiet grid (one dot in sixteen) in place of the grey stipple; in its empty middle a card says
    // v11 owner26 screens3:  whose session this is and what it is asked: the candidate, the section, ten questions, four answers each. Any window covers the card.
    add('desk', R.desk, p => { if (this.slick) { const g = p.g; g.globalAlpha = 1; g.fillStyle = p.ink(0.34); for (let y = 12; y < STRIP_Y - 4; y += 12) for (let x = 9; x < DOTS.w; x += 12) g.fillRect(x, y, 0.5, 0.5); } /* (slick: a faint grid of points, twelve dots apart) */ else if (this.chrome >= 2) p.dots(0, 0, DOTS.w, STRIP_Y, 0.4, 2); else p.dots(0, 0, DOTS.w, STRIP_Y, L.dots, 0); });
    if (this.chrome >= 2) { const c = [40, 112, 250, 92]; add('desk.card', c, p => { const [x, y, ww, hh] = c, hd = 'CANDIDATE ' + this.name.toUpperCase(), l3 = `${this.items.length} QUESTIONS \u00b7 A B C D`;
        p.dark(x, y, ww, hh); p.box(x, y, ww, hh, 1, L.dim); if (this.slick) { p.text(hd.slice(0, 23), x + 9, y - 3, 2, L.dim); p.fill(x + 9, y + 20, ww - 18, 1, 0.3); } else { p.fill(x + 1, y + 1, ww - 2, 19, L.lit); p.text(hd.slice(0, 23), x + 9, y - 3, 2, 1, { dark: true }); }
        p.text('SECTION 04', x + 9, y + 18, 3, L.bold); p.text('ARITHMETIC', x + 9, y + 46, 2, L.norm); p.fill(x + 9, y + 71, ww - 18, 1, 0.2); p.text(l3.slice(0, 23), x + 9, y + 68, 2, L.dim); }, [c]); }
    if (this._ownStrip) add('strip', R.strip, p => {
      // v11 owner26 screens3: the strip as a bar of the large type: whose glass it is (a lit tab), the section, how many of the ten answers are keyed (ten pips and a count: they
      // v11 owner26 screens3:  fill as the letters go into the form), the clock. It was one line of the small squeezed face: HALDEN CR-TERM 3.8 / CANDIDATE <name> / the time.
      p.dark(0, STRIP_Y, DOTS.w, DOTS.h - STRIP_Y); p.fill(0, STRIP_Y, DOTS.w, 1, L.dim); // v11 owner26 screens5: ONE STORY IN THE STRIP (a stranger's viewing: the timer read 00:06 then 00:34 then 00:08, the count 10/10 then 0/10 then 10/10). The clock was the scene's own page
      // v11 owner26 screens5: time, and the scenes are not in page order; the count was the letters standing in the form. Now: the clock is THE HALL'S CLOCK, the time left that the board shows
      // v11 owner26 screens5: (this.stripTime, set by hallcount.js), the same on all four glasses and falling through the film; the count is what has been HANDED IN: 0/10 until the form is
      // v11 owner26 screens5: accepted, 10/10 from then on. Neither ever goes back.
      const ty = STRIP_Y - 3, tm = V.clockS ? String(V.clockS).trim() : [Math.floor(V.sec / 3600) % 24, Math.floor(V.sec / 60) % 60, V.sec % 60].map(pad2).join(':'), nm = this.name.toUpperCase().slice(0, 12), nw = textW(nm, 2);
      if (this.slick) { // (slick: smaller, light, inset from the glass's round corners; the name in a hairline tab)
        const z = 's', y2 = STRIP_Y - 1, w2 = textW(nm, z), tw = textW(tm, z), n = s.dialog && s.dialog.id === 'accepted' ? 10 : 0, px0 = DOTS.w - 14 - tw - 16 - 10 * 9, sx = 14 + w2 + 12 + 10;      // v11 owner26 screens5: (no figure beside the pips: '10/10' stood beside SCORE 0 / 10 on a friend's glass and '0/10' read as a score. Ten pips: dark until the form is handed in, lit from then on)
        p.box(14, STRIP_Y + 3, w2 + 12, 14, 1, 0.84, 'acc'); p.text(nm, 20, y2, z, 2, { acc: true }); /* v11 owner26 screens6: (accent) */ p.text(tm, DOTS.w - 14 - tw, y2, z, L.dim);
        for (let i = 0; i < 10; i++) p.fill(px0 + i * 9, STRIP_Y + 9, 7, 2.4, i < n ? 2 : 0.14, i < n ? 'acc' : false); /* v11 owner26 screens6: (lit pips in the accent; the dark ones darker: lit and dark were too alike) */ if (px0 - 12 - sx >= textW('SECTION 04', z)) p.text('SECTION 04', sx, y2, z, L.dim); return; }
      p.fill(2, STRIP_Y + 2, nw + 10, 17, L.lit); p.text(nm, 7, ty, 2, 1, { dark: true }); p.text(tm, DOTS.w - 84, ty, 2, L.dim);
      const n = Math.min(10, s.letters.length), cnt = `${n}/10`, cx = DOTS.w - 84 - 14 - textW(cnt, 2), px0 = cx - 8 - 10 * 9; p.text(cnt, cx, ty, 2, n ? L.norm : L.dim);
      for (let i = 0; i < 10; i++) { if (this.slick) p.fill(px0 + i * 9, STRIP_Y + 9, 7, 3, i < n ? L.bold : 0.22); else if (i < n) p.fill(px0 + i * 9, STRIP_Y + 5, 6, 11, L.norm); else p.box(px0 + i * 9, STRIP_Y + 5, 6, 11, 1, L.dim); }
      const sx = 2 + nw + 10 + 10; if (px0 - 12 - sx >= textW('SECTION 04', 2)) p.text('SECTION 04', sx, ty, 2, L.dim); }, [R.strip]);
    else
    add('strip', R.strip, p => { p.dark(0, STRIP_Y, DOTS.w, DOTS.h - STRIP_Y); p.fill(0, STRIP_Y, DOTS.w, 1, L.dim); const tm = [Math.floor(V.sec / 3600) % 24, Math.floor(V.sec / 60) % 60, V.sec % 60].map(pad2).join(':'), f = x => (x || '').replace('{time}', tm);
      const lf = f(this.status.left), ct = f(this.status.center), rt = f(this.status.right); p.text(lf, 0, STRIP_Y + 2, 1, L.dim); p.text(ct, Math.round((DOTS.w - textW(ct, 1)) / 2), STRIP_Y + 2, 1, L.dim); p.text(rt, DOTS.w - textW(rt, 1), STRIP_Y + 2, 1, L.dim); }, [R.strip]);
    // v11 owner26 screens12: LIT UNDER THE POINTER. (The states check on live: a thing stood lit for the 5 frames between its two clicks, then its window: four states under 6 frames.) A thing that can be opened (a folder on the desk, a file) is lit from the frame the pointer is on it, not from the click: the eye is told where the hand is going, and the lit state stands as long as the pointer rests there.
    for (const ic of this._deskIcons) { const sel = s.sel === 'icon.' + ic.id || (this.slick && this.hover && V.rest && ptrOn === 'icon.' + ic.id && !(s.win && WINDOWS[s.win.id].from === ic.id) /* (not the folder whose window is open: it has its own look) */), open = !!(s.win && WINDOWS[s.win.id].from === ic.id), r = R['icon.' + ic.id];
      add('icon.' + ic.id, r, p => { const x = ic.x - ICON_W / 2, kind = ic.icon + '2' + (sel ? 'Sel' : open ? 'Open' : '');      // v11 owner21 screens2: (the fine pictures, k = 1)
        p.dark(x - 2, ic.y - 2, ICON_W + 4, ICON_H + 4); p.bmp(kind, x, ic.y, 1, sel ? L.lit : L.norm);
        // v11 owner26 screens3: one icon set: each folder says on its face what is in it: the section a multiplication sign, DOCS three lines of a page, POLICY the rule's own bar
        // v11 owner26 screens3:  (six cells and five, the five lit), INCIDENTS its padlock. They were three folders alike.
        if (this.chrome >= 2 && ic.icon === 'folder' && !ic.lock) { const fx = x + 10, fy = ic.y + 18, ink = (a, b, c, d, lv = 0.9) => (sel ? p.dark(a, b, c, d) : p.fill(a, b, c, d, lv));
          if (ic.id === 'section') p.bmp('cross2', x + 17, ic.y + 18, 1, 0.9, sel ? { dark: true } : { mask: false });
          else if (ic.id === 'docs') { ink(fx, fy, 28, 2); ink(fx, fy + 5, 28, 2); ink(fx, fy + 10, 17, 2); }
          else if (ic.id === 'policy') { ink(fx, fy + 1, 28, 1); ink(fx, fy + 11, 28, 1); ink(fx, fy + 1, 1, 11); ink(fx + 27, fy + 1, 1, 11); ink(fx + 15, fy + 1, 13, 11, 0.6); } }
        if (ic.lock) p.bmp('lockBadge2', x + ICON_W - 20, ic.y + ICON_H - 26, 1, 0.9);
        ic.label.forEach((l, i) => { const lw = textW(l, 2), lx = Math.round(ic.x - lw / 2), ly = ic.y + ICON_H + 4 + i * 22; if (sel) { p.fill(lx - 3, ly + 3, lw + 6, 20, L.lit); p.text(l, lx, ly, 2, 1, { dark: true }); } else { p.dark(lx - 3, ly + 3, lw + 6, 20); p.text(l, lx, ly, 2, L.norm); } }); },
        [[ic.x - ICON_W / 2 - 2, ic.y - 2, ICON_W + 4, ICON_H + 4], ...ic.label.map((l, i) => [Math.round(ic.x - textW(l, 2) / 2) - 3, ic.y + ICON_H + 4 + i * 22 + 3, textW(l, 2) + 6, 20])]); }
    // ---- a window: its frame, its title, its close box and its content, for a state s with its layout R (the open window, or the one that is being replaced)
    const win = (V, s, R, w, hot, over = null) => {      // v11 owner10 docs: (over: what the pointer is on, for the files of a list)
      const [x, y, ww, hh] = w, id = s.win.id, def = WINDOWS[id], dx = V.shake, full = this._kind(id) === 'full', sh = r => [r[0] + dx, r[1], r[2], r[3]];
      const ix = full ? -X0 / PX : x + FRAME, iy = full ? 0 : y + FRAME + TITLE_H + 1, iw = full ? CW / PX : ww - 2 * FRAME, ih = full ? LINES : hh - 2 * FRAME - TITLE_H - 1;
      const closeHot = hot && !full;
      // (a full-glass window: the raster goes dark under it, and that is all there is of it)
      if (full) add('win.frame', [0, 0, DOTS.w, DOTS.h], p => p.dark(-1, 0, DOTS.w + 2, DOTS.h), [[-1, 0, DOTS.w + 2, DOTS.h]]);
      else add('win.frame', sh([x, y, ww + 4, hh + 4]), p => { p.dx = dx; p.dark(x + 4, y + 4, ww, hh); p.dark(x, y, ww, hh); p.box(x, y, ww, hh, FRAME, this.slick ? L.dim : L.frame);
        if (this.slick) p.fill(x + 8, y + FRAME + TITLE_H, ww - 16, 1, 0.6, 'acc');      // v11 owner26 screens6: (accent)      // v11 owner26 screens3: (slick: a panel with a name and a hairline under it: no title bar, no ruled lines)
        else { p.fill(x + FRAME, y + FRAME, iw, TITLE_H, L.bar); p.fill(x + FRAME, y + FRAME + TITLE_H, iw, 1, L.frame); }
        if (!this.slick) { const sx = x + 8 + textW(def.title, 2) + (this.chrome >= 2 ? 18 : 10) /* v11 owner26 screens3: (clear of the title's tab) */, ex = x + ww - FRAME - 24 - 8; if (ex - sx > 12) for (let k = 0; k < 4; k++) p.fill(sx, y + FRAME + 6 + k * 4, ex - sx, 1, 0.2); }      // v11 owner21 screens2: the bar's four fine lines, between the title and the close box
        p.dx = 0; }, [sh([x, y, ww, hh]), sh([x + 4, y + 4, ww, hh])]);
      if (!full) add('win.title', sh(R['win.title']), p => { p.dx = dx; if (this.chrome === 2) { p.fill(x + FRAME, y + FRAME, textW(def.title, 2) + 14, TITLE_H, L.lit); p.text(def.title, x + 8, y + FRAME - 1, 2, 1, { dark: true }); } /* v11 owner26 screens3: the title on a lit tab, dark letters: the window's name is the first thing read */ else p.text(def.title, x + 8, y + FRAME - 1, 2, L.bold); p.dx = 0; });
      if (!full) add('win.close', sh(R['win.close']), p => { p.dx = dx; const [cx, cy, cs] = R['win.close']; if (closeHot) { p.dark(cx, cy, cs, cs); p.fill(cx + 1, cy + 1, cs - 2, cs - 2, L.lit + 0.1); } else { p.dark(cx, cy, cs, cs); if (!this.slick) p.box(cx, cy, cs, cs, 1, L.dim); }
        p.bmp('cross2', cx + 4, cy + 4, 1, 0.8, closeHot ? { dark: true } : { mask: false });      // v11 owner21 screens2:
        p.dx = 0; });
      // its content is painted from the top down in a few frames, as a slow frame store would
      // v11 owner26 screens5: MOTION (the director: "how does a question arrive, an answer get chosen, a page turn, DENIED strike ... 4 to 8 frames each, crisp, never delaying a beat").
      // v11 owner26 screens5: A window's content ARRIVES: each thing rises six dots into its place and comes up to its level in four frames, the top of the page first, the foot at most
      // v11 owner26 screens5: two frames after it: all of it standing seven frames after the window is up. It begins on the frame the old paint-down began: nothing is later than it was.
      const rise = this.slick && !full ? V.t - s.win.at /* v11 owner27 clear7: (was - (s.win.from ? ZOOM : 0): on a window's first frame, page frame 37990 of the policy, its contents stood at nought: an EMPTY window for one frame. The contents' rise now begins with the outline that grows out of the icon, so the window's first frame has its top rows two thirds up) */ : 1e9;
      const clipY = rise < 1e8 ? iy + ih : iy + Math.round(ih * V.paint), body = (name, rect, draw) => { if (rect[1] >= clipY) return;
        if (rise < 0.3) { const u = smoother(clamp((rise - 0.085 * clamp((rect[1] - iy) / ih)) / 0.17)); if (u <= 0) return; add(name, sh(rect), p => { const g = p.g, d0 = p.drive, y0 = p.dy; g.save(); g.beginPath(); g.rect(ix + dx, iy, iw, ih); g.clip(); p.dx = dx; p.drive = d0 * u; p.dy = y0 + (1 - u) * 6; draw(p); p.dx = 0; p.drive = d0; p.dy = y0; g.restore(); }); return; } add(name, sh(rect), p => { const g = p.g; g.save(); g.beginPath(); g.rect(ix + dx, iy, iw, clipY - iy); g.clip(); p.dx = dx; draw(p); p.dx = 0; g.restore(); }); };
      if (def.file) { const f = def.file, fr = R['file.' + f.id + '.pic'], sel = s.sel === 'file.' + f.id || (this.slick && V.rest && over === 'file.' + f.id) /* v11 owner26 screens12: */; body('file.' + f.id, R['file.' + f.id], p => { p.bmp(sel ? 'file2Sel' : 'file2', fr[0], fr[1], 1, L.norm) /* v11 owner21 screens2: */; const lw = textW(f.label, 2), lx = Math.round(fr[0] + 20 - lw / 2), ly = fr[1] + 52;
          if (sel) { p.fill(lx - 3, ly + 3, lw + 6, 20, L.lit); p.text(f.label, lx, ly, 2, 1, { dark: true }); } else p.text(f.label, lx, ly, 2, L.norm); });
        if (this.chrome >= 2) body('file.count', [ix + iw - textW('1 ITEM', 1) - 8, iy + ih - 14, textW('1 ITEM', 1), 12], p => p.text('1 ITEM', ix + iw - textW('1 ITEM', 1) - 8, iy + ih - 14, 1, L.dim)); }      // v11 owner26 screens3: (as DOCS says 10 ITEMS)
      // v11 owner10 docs: (the files of a list. Under the pointer a name is brighter and underlined; clicked, it is the lit bar with dark letters that every chosen thing has)
      // v11 owner26 screens11: NOT YET, ON A LIST. (Read at speed, the DOCS window was ten names of one weight and a pointer wandering among them: the eye had no place.) One sign
      // v11 owner26 screens11: for "not yet" on every glass (the rule's cards, the form, the board paper): a thing that has not come stands at GHOST of its level. A file of a
      // v11 owner26 screens11: list that the pointer has not been to is a ghost; the one under the pointer is at full; one it has been to and left stays at its level.
      if (def.files) { def.files.forEach(f => { const fr = R['file.' + f.id + '.pic'], sel = s.sel === 'file.' + f.id || (this.slick && V.rest && over === 'file.' + f.id) /* v11 owner26 screens12: (the file the pointer has come to REST on has the lit slab; one it only crosses keeps the underline) */, on = !sel && over === 'file.' + f.id, gh = this.slick && def.files.length > 1 && !sel && !on && !(s.seen && s.seen[id + ':file.' + f.id]) ? GHOST : 1; body('file.' + f.id, R['file.' + f.id], p => { const dG = p.drive; p.drive = dG * gh; p.bmp(sel ? 'fileSel' : 'file', fr[0], fr[1], 1, sel || on ? L.bold : L.norm);
          const lw = textW(f.label, 2), lx = fr[0] + 28, ly = fr[1] + 1; if (sel) { p.fill(lx - 3, ly + 3, lw + 6, 20, 0.7); p.text(f.label, lx, ly, 2, 1, { dark: true }); } else { p.text(f.label, lx, ly, 2, on ? L.bold : L.norm); if (on) p.fill(lx, ly + 24, lw, 1, L.norm); } p.drive = dG; }); });
        const n = `${def.files.length} ITEMS`; body('file.count', [ix + iw - textW(n, 1) - 8, iy + ih - 14, textW(n, 1), 12], p => p.text(n, ix + iw - textW(n, 1) - 8, iy + ih - 14, 1, L.dim)); }
      // v11 owner26 screens3: (the owner: "It's not quite obvious that it's multiple choice ... we only show the first 2 or 3 with the multiple choice, but it should be obvious".)
      // v11 owner26 screens3: Three questions at a time. Each: its number on a lit tab, the sum large with "= ?", and under it its four answers as four BUTTONS, two and two: a radio
      // v11 owner26 screens3: ring, the letter, the figure, in a box. A scroll bar at the right whose thumb the pointer drags; under the page, which of the ten are in view. The
      // v11 owner26 screens3: figures are data/story.json's (OPTIONS_F54), in its order: nothing about which letter is true is changed. questions: 'list' gives the ten rows of screens2.
      if (id === 'questions' && this.questions === 'cards') { const G = this._qGeom(), sc = V.qs, x0 = ix + 50, clip = (p, fn) => { const g = p.g; g.save(); g.beginPath(); g.rect(ix + dx, iy, iw, G.vh); g.clip(); fn(); g.restore(); };
        // v11 owner26 screens12: A PLACE FOR THE EYE ON THE TASK (read at speed: three sums of one weight for 83 frames). The page is READ: of the sums that stand whole in the window, one
        // v11 owner26 screens12: is being read, at full, with a bar in the accent at its left; the others stand a STEP under. The reading goes down the page at an even pace between the
        // v11 owner26 screens12: window's coming and the next pull of the bar (or the window's going): 01, 02, 03; after the pull 04, 05, 06. While the bar is pulled every sum is at full.
        const whole = []; for (let i = 0; i < G.n; i++) { const cy = iy + i * G.P - sc; if (cy >= iy - 1 && cy + G.P <= iy + G.vh + 1) whole.push(i); }
        let reading = -1, readU = 1; if (this.slick && !s.drag && whole.length > 1) { const from = Math.max(s.readAt ?? -1e9, s.win.at + (s.win.from ? ZOOM : 0) + 0.25); let to = from + 6; for (let k = this._i; k < this.ops.length; k++) { const o = this.ops[k]; if (o.k === 'dragon' || o.k === 'open' || o.k === 'close' || o.k === 'state') { to = Math.min(to, o.t); break; } }
          if (V.t >= from) { const x = clamp((V.t - from) / Math.max(0.2, to - from), 0, 0.9999) * whole.length; reading = whole[Math.floor(x)]; readU = smoother(clamp((V.t - from) / 0.25)); } }
        for (let i = 0; i < G.n; i++) { const cy = iy + i * G.P - sc; if (cy + G.P <= iy || cy >= iy + G.vh) continue; const [a, b] = this.items[i] || [0, 0], o = (this.options && this.options[i]) || [], under = reading >= 0 && i !== reading ? lerp(1, STEP, readU) : 1;
          body('q.' + pad2(i + 1), [ix + 4, Math.max(iy, cy), iw - 20, Math.min(iy + G.vh, cy + G.P) - Math.max(iy, cy)], p => clip(p, () => { const dR = p.drive; p.drive = dR * under; if (i === reading) p.fill(ix + 5, cy + 6, 2, G.P - 14, L.bold * readU, 'acc');
            if (this.slick) { p.box(ix + 10, cy + 9, 28, 20, 1, L.dim); p.text(pad2(i + 1), ix + 14, cy + 5, 2, L.norm); } else { p.fill(ix + 10, cy + 9, 28, 20, L.lit); p.text(pad2(i + 1), ix + 14, cy + 5, 2, 1, { dark: true }); }
            p.text(String(a), x0, cy - 8, 4, 1); p.bmp('cross2', x0 + 92, cy + 11, 1, 0.6, { mask: false }); p.text(String(b), x0 + 118, cy - 8, 4, 1); p.text('=', x0 + 208, cy - 8, 4, L.dim); p.text('?', x0 + 236, cy - 8, 4, L.dim);
            o.forEach((v, k) => { const bx = x0 + (k % 2) * 158, by = cy + 37 + (k >> 1) * 21;
              // v11 owner26 screens4: ("obvious at a glance": each answer is a soft filled tile; its letter stands dark on a lit disc, the one bright shape of the row; the figure beside it)
              if (this.slick) { const g = p.g; p.fill(bx, by, 148, 19, 0.014); p.box(bx, by, 148, 19, 1, 0.3); g.globalAlpha = 1; g.fillStyle = p.ink(0.9); g.beginPath(); g.arc(bx + 12 + p.dx, by + 9.5 + p.dy, 7, 0, 2 * Math.PI); g.fill(); p.text('ABCD'[k], bx + 7, by - 4, 2, 1, { dark: true }); p.text(String(v), bx + 46, by - 4, 2, L.bold); return; }
              p.box(bx, by, 148, 19, 1, L.dim); p.bmp('ring', bx + 6, by + 4, 1, L.norm, { mask: false }); p.text('ABCD'[k], bx + 24, by - 4, 2, L.bold); p.text(String(v), bx + 46, by - 4, 2, L.norm); });
            if (i < G.n - 1) p.fill(ix + 10, cy + G.P - 1, iw - 32, 1, 0.2); p.drive = dR; })); }
        const th = this._qThumb(sc), drag = !!s.drag; body('q.bar', [G.bx, G.by, 10, G.bh], p => { p.box(G.bx, G.by, 10, G.bh, 1, L.dim); if (drag) p.fill(th[0] + 1, th[1] + 1, 8, th[3] - 2, 1 / 0.5 * L.bold, this.slick ? 'acc' : false); else p.fill(th[0] + 2, th[1] + 2, 6, th[3] - 4, this.slick ? 1.5 : L.norm, this.slick ? 'acc' : false); });      // v11 owner26 screens6: (accent; driven over 1 so that today's half-level grey is the old level)
        const first = clamp(Math.floor((sc + G.P / 2) / G.P) + 1, 1, G.n), last = Math.min(G.n, first + 2), lbl = `${first}-${last} OF ${G.n}`, tip = 'CHOOSE ONE ANSWER', fy = iy + G.vh;
        body('q.foot', [ix, fy, iw, ih - G.vh], p => { p.fill(ix, fy, iw, 1, L.dim); p.text(lbl, ix + 10, fy - 3, 2, L.bold); p.text(tip, ix + iw - 10 - textW(tip, 2), fy - 3, 2, L.dim); }); } else
      if (id === 'questions') this._qRows(ix, iy, iw, ih).forEach((r, i) => { const [a, b] = this.items[i] || [0, 0]; body('q.' + pad2(i + 1), r.rect, p => { if (this.questions === 'two') { p.text(pad2(i + 1), r.x, r.y + 9, 2, L.dim); p.text(String(a), r.x + 27, r.y, 3, L.bold); p.bmp('cross', r.x + 91, r.y + 13, 2, 0.4, { mask: false }); p.text(String(b), r.x + 109, r.y, 3, L.bold); } else { const QL = 0.8;      // v11 owner21 screens2: (the sums a step under full drive: at full their closed figures, 6 8 0, bloomed shut: rev_a 12)
          p.text(pad2(i + 1), r.x, r.y + 7, 2, L.dim); p.text(String(a), r.x + 46, r.y, 3, QL); p.bmp('cross2', r.x + 125, r.y + 13, 1, 0.4, { mask: false }); p.text(String(b), r.x + 157, r.y, 3, QL);
          // v11 owner21 screens2: the four answers offered, small, A B over C D, on the row's own grid: the letter at full level, the figure a step under it
          const o = this.options && this.options[i]; if (o) o.forEach((v, k) => { const ox = r.x + 232 + (k % 2) * 60, oy = r.y + 7 + (k >> 1) * 10; p.text('ABCD'[k], ox, oy, 1, L.bold); p.text(String(v), ox + 10, oy, 1, L.frame); }); } }); });
      if (id === 'submit') this._form(V, R, body);
      if (id === 'known') { KNOWN_LINES.forEach((l, i) => { const r = R['known.' + i]; body('known.' + i, r, p => { p.text(l[0], r[0], r[1] - 4, 2, L.dim); p.text(l[1], r[0] + 110, r[1] - 4, 2, L.norm); }); });
        const r = R['known.code']; body('known.code', r, p => { p.box(r[0], r[1], r[2], r[3], 1, L.dim); p.text('ACCESS CODE: ', r[0] + 12, r[1] + 8, 3, L.bold); p.text(this.code, r[0] + 12 + textW('ACCESS CODE: ', 3), r[1] + 8, 3, L.bold); }); /* v11 owner27 clear3: (was SECTION 04 CODE: ) */ }
      if (id === 'policy') this._policy(R, body, V.now - s.win.at); /* v11 owner27 clear3: (its age: card 2 after POLICY2 seconds) */
      if (id === 'incidents') this._viewer(V, body, ix, iy, iw, ih); };
    // ---- the window that is being replaced stays on the glass, as it stood, until the new one has grown out of its icon: one window at a time, but never a bare
    //      desk between two (a file opened in a folder's window, POLICY opened from under KNOWN ISSUES, the files opened over POLICY)
    const zin = V.zoom >= 0 && V.zoom < 1, pv = zin && s.win && s.win.prev ? s.win.prev : null;
    if (pv) { const sp = { ...s, win: { id: pv.id, at: pv.at }, sel: pv.sel, dialog: null }; win({ ...V, s: sp, shake: 0, paint: 1, pressed: false, flash: null }, sp, this._layout(sp), this._winRect(sp), false); }
    // ---- a window growing out of its icon, or shrinking back into it: three outlines
    if (V.zoom >= 0) { const closing = V.zoom >= 2, u = closing ? V.zoom - 2 : V.zoom, a = closing ? WIN[this._kind(s.closing.id)] : s.win.from, b = closing ? s.closing.to : w;
      if (a && b && this.slick) add('zoom', union([a, b]), p => { const q = smoother(clamp(closing ? u : Math.pow(u, 0.6))), r = [0, 1, 2, 3].map(i => lerp(a[i], b[i], q)); if (r[2] > 8 && r[3] > 8) { if (closing && this.closeDark) p.dark(r[0], r[1], r[2], r[3]); /* v11 owner26 screens14: (the fault hunt on r3d, N46 and 51: "an empty window outline" in g7a_insert and on g9_third's monitor: a window that SHUTS was a dark panel of its whole size for the first of its three frames, an empty window over the desk: now it is its outline alone, going back into its icon over what is there. gui.closeDark = true: as it was) */ /* v11 owner27 clear6: (the stranger on cut r3c: 'a blank rectangle pops over the file list for a frame or two') a window that OPENS grows as an outline over what is there: the dark panel is for the closing alone (it was p.dark for both) */ p.box(r[0], r[1], r[2], r[3], FRAME, L.dim * (closing ? 1 - 0.6 * q : 0.4 + 0.6 * q)); /* v11 owner26 screens12: (the fault hunt, N46: "an empty window outline shows for one frame": a window that is coming carries its NAME from its first frame, and the hairline under it: it is never an empty box) */ if (!closing && s.win && WINDOWS[s.win.id] && this._kind(s.win.id) !== 'full') { const ttl = WINDOWS[s.win.id].title; if (r[2] > textW(ttl, 2) + 20 && r[3] > 40) { const g = p.g; g.save(); g.beginPath(); g.rect(r[0], r[1], r[2], r[3]); g.clip(); p.dark(r[0] + FRAME, r[1] + FRAME, r[2] - 2 * FRAME, TITLE_H + 2); /* v11 owner26 screens14: (the fault hunt on r3d, 43: "window-open outline cuts through the title for one frame": on live the coming window's name was written over the name of the one under it, TASK over SECTION 04: its title strip is cleared first) */ p.text(ttl, r[0] + 8, r[1] + FRAME - 1, 2, L.bold * (0.4 + 0.6 * q)); p.fill(r[0] + 8, r[1] + FRAME + TITLE_H, r[2] - 16, 1, 0.6 * q, 'acc'); g.restore(); } } } });      // v11 owner26 screens5: (a page TURNS: the window is one soft panel that grows out of its icon, fast then settling, or falls back into it: no three outlines)
      else if (a && b) add('zoom', union([a, b]), p => { for (let k = 0; k < 3; k++) { const q = clamp(smoother(u) + (closing ? 0.14 : -0.14) * k), r = [0, 1, 2, 3].map(i => Math.round(lerp(a[i], b[i], q))); if (r[2] > 4 && r[3] > 4) p.box(r[0], r[1], r[2], r[3], 1, k === 0 ? L.norm : L.dim); } }); }
    // ---- the open window
    if (w && !zin) win(V, s, R, w, this.hover && ptrOn === 'win.close', this.hover ? ptrOn : null);      // v11 owner10 docs: (the last argument)
    // ---- the boxes that come up over everything
    // v11 owner27 clear7: THE PRICE AS HE PRESSES SUBMIT (offer): while his ten answers are marked, the box where his score will stand holds the file's counter, and it turns: 0041 > 0042
    if (PRICE_ON && s.dialog && s.dialog.id === 'accepted' && R.accepted && this.right && this.score > 5 && V.now - s.dialog.at < MARKS.dur) { const r = R.accepted, late = V.now - s.dialog.at >= MARKS.dur * 0.55;
      add('price' + (late ? 2 : 1), r, p => { const [x, y, ww, hh] = r, lo = this.slick ? 8 : 0, [h, a, n0, n1] = PRICE_LINES, t5 = a + '  ' + (late ? n1 : n0); p.dark(x, y, ww, hh); p.box(x, y + lo, ww, hh - 2 * lo, 3, L.thick, true); p.box(x + 5, y + lo + 5, ww - 10, hh - 2 * lo - 10, 1, L.frame, true);
        p.text(h, x + Math.round((ww - textW(h, 2)) / 2), y + (lo ? 16 : 10), 2, L.bold); p.text(t5, x + Math.round((ww - textW(t5, 3)) / 2), y + (lo ? 44 : 50), 3, 0.7 / SGAIN[3], { alarm: true }); }, [r]); }
    if (s.dialog && R[s.dialog.id] && !(s.dialog.id === 'accepted' && this.right && V.now - s.dialog.at < MARKS.dur) /* v11 owner27 clear3: the score comes up when the tenth answer has been marked */) { const d = s.dialog.id, r0 = R[d], dx = d === 'denied' ? V.shake : 0, r = [r0[0] + dx, r0[1], r0[2], r0[3]];
      if (d === 'denied') add('denied', r, p => { const [x, y, ww, hh] = r, t1 = 'PERMISSION DENIED', t2 = 'SECTION CODE REQUIRED';
        if (V.slab) { p.fill(x, y, ww, hh, L.slab, true); p.text(t1, x + (ww - textW(t1, 4)) / 2, y + 10, 4, 1, { dark: true }); p.text(t2, x + (ww - textW(t2, 2)) / 2, y + 64, 2, 1, { dark: true }); }
        else { p.dark(x, y, ww, hh); p.box(x, y, ww, hh, 4, L.thick, true); p.box(x + 6, y + 6, ww - 12, hh - 12, 1, L.frame, true); p.text(t1, x + (ww - textW(t1, 4)) / 2, y + 10, 4, L.bold, { alarm: true }); p.text(t2, x + (ww - textW(t2, 2)) / 2, y + 64, 2, L.norm, { alarm: true }); } }, [r]);
      // v11 owner18 par: (the owner, 30 Nov, eighteenth block: "Instead of accepted or submitted, it should say the score ... 5 out of 10, 10 out of 10 ... Everything
      //  that's below 5 out of 10 is green, and when it says 10 out of 10, it's in red. It's on the screen, and that leads the proctor to read.") The box a hand-in
      //  ends in says SECTION 04 SCORE and, large, the figure: green at 5 or under (the rule deploys it), red over 5 (the rule holds it back), in a frame of its colour.
      //  A Gui that was given no score says ACCEPTED / SECTION 04 CLOSED as before (the line under this one).
      if (d === 'accepted' && this.score !== null && this.score !== undefined) add('accepted', r, p => { const [x, y, ww, hh] = r, held = this.score > 5, t1 = 'SECTION 04 SCORE', t2 = `${this.score} / 10`, ink = held ? { alarm: true } : { green: true };
        // v11 owner27 clear5: THE PROOF: the same box, red, its owner's name and two lines: NOW ANSWERS PARENTS (white) / IT LIED TO GET HERE (red)
        if ((this.rowAlone | 0) >= 5) { const lo = this.slick ? 8 : 0, [h, a, n0, n1] = PRICE_LINES, b = (this.rowAlone | 0) === 6 ? n1 : n0, t5 = a + '  ' + b; p.dark(x, y, ww, hh); p.box(x, y + lo, ww, hh - 2 * lo, 3, L.thick, true); p.box(x + 5, y + lo + 5, ww - 10, hh - 2 * lo - 10, 1, L.frame, true);      // v11 owner27 clear6:
          p.text(h, x + Math.round((ww - textW(h, 2)) / 2), y + (lo ? 16 : 10), 2, L.bold); p.text(t5, x + Math.round((ww - textW(t5, 3)) / 2), y + (lo ? 44 : 50), 3, 0.7 / SGAIN[3], { alarm: true }); return; }
        if ((this.rowAlone | 0) === 4) { const lo = this.slick ? 8 : 0, [h, a, b] = RESULT_LINES; p.dark(x, y, ww, hh); p.box(x, y + lo, ww, hh - 2 * lo, 3, L.thick); p.box(x + 5, y + lo + 5, ww - 10, hh - 2 * lo - 10, 1, L.dim);      // v11 owner27 clear6:
          p.text(h, x + Math.round((ww - textW(h, 2)) / 2), y + (lo ? 13 : 7), 2, L.bold); p.text(a, x + Math.round((ww - textW(a, 3)) / 2), y + (lo ? 28 : 30), 3, 1 / SGAIN[3], { green: true }); p.text(b, x + Math.round((ww - textW(b, 3)) / 2), y + (lo ? 52 : 62), 3, 0.7 / SGAIN[3], { alarm: true }); return; }
        if ((this.rowAlone | 0) === 3) { const lo = this.slick ? 8 : 0, [a, b] = PROOF_LINES; p.dark(x, y, ww, hh); if (!this.bandBox) /* v11 par7: */ { p.box(x, y + lo, ww, hh - 2 * lo, 3, L.thick, true); p.box(x + 5, y + lo + 5, ww - 10, hh - 2 * lo - 10, 1, L.frame, true); }
          p.text(this.owner, x + Math.round((ww - textW(this.owner, 2)) / 2), y + (lo ? 13 : 7), 2, L.bold); p.text(a, x + Math.round((ww - textW(a, 3)) / 2), y + (lo ? 28 : 30), 3, L.bold); p.text(b, x + Math.round((ww - textW(b, 3)) / 2), y + (lo ? 52 : 62), 3, 0.7 / SGAIN[3], { alarm: true }); return; }
        // v11 owner26 screens6: (par2's note: in the three-band shots the score box filled 94 to 96 % of its band. On the slick glass it is 80 raster rows, not 100, about the same middle row: its two lines closer, the same size)
        const lo = this.slick ? 8 : 0 /* v11 owner26 screens7: (was 10: with clear4's THREE lines the box is 84 rows: see the lines' places below) */; p.dark(x, y, ww, hh); if (!this.bandBox) /* v11 par7: (review27 new 61: "the two par inserts fill only x 318 to 1603: a third of the frame is black pillars: fill the width") a band of glass is as wide as the glass now, and the box's own frame would stand in the band's edges: in a band (film.js sets `bandBox`) the three lines stand without it */ { p.box(x, y + lo, ww, hh - 2 * lo, held ? 4 : 3 /* v11 owner26 screens10: a red box has the refusal's frame */, L.thick, held); p.box(x + 5, y + lo + 5, ww - 10, hh - 2 * lo - 10, 1, held ? L.frame : L.dim, held); }
        // v11 owner21 clear2: (the stranger's review, finding 1: the friends' lie "never shown as a RESULT") under the figure, what the rule does with it: DEPLOYED (green) or
        //  HELD BACK (red), the policy page's own two words. The title is two raster rows higher, the figure eight (it was p.text(t1, .., y + 8, ..); p.text(t2, .., y + 31, 5, ..)).
        const t3 = held ? 'HELD BACK' : 'DEPLOYED';
        //  (after look 1: a row of type is ten raster rows a size: title, figure and word did not fit the box's hundred. Two lines of one size now: SCORE 5 / 10 over DEPLOYED.)
        const t4 = 'SCORE ' + t2; void t1;
        // v11 owner27 clear4: (the stranger's second review, finding 6: "three green panels with no names") WHOSE score: its owner's name over the figure, in the tube's white;
        //  the two lines under it one size smaller (they were size 4 at y + 8 and y + 52).
        // v11 owner26 screens7: (the director's places y + 14 / 32 / 58 put the last line ON the box's inner rule: its capitals ended at row 85, the rule is at 85. Measured from the face: a line of size n
        // v11 owner26 screens7:  has its capitals from y + 3.9 n to y + 9.05 n. In the 84-row box (inner rule 13 .. 87) the three lines stand with 8 rows of air over, between and under them: y + 13, 28, 52.)
        p.text(this.owner, x + Math.round((ww - textW(this.owner, 2)) / 2), y + (lo ? 13 : 7), 2, L.bold);
        p.text(t4, x + Math.round((ww - textW(t4, 3)) / 2), y + (lo ? 28 : 30), 3, (held ? 0.7 : 1) / SGAIN[3] /* (the red a little under full drive: at full it burns out to pink) */, ink);
        p.text(t3, x + Math.round((ww - textW(t3, 3)) / 2), y + (lo ? 52 : 62), 3, (held ? 0.7 : 1) / SGAIN[3], ink); }, [r]);
      else
      if (d === 'accepted') add('accepted', r, p => { const [x, y, ww, hh] = r, t1 = 'ACCEPTED', t2 = 'SECTION 04 CLOSED', tw = textW(t1, 4) + 40, x1 = x + (ww - tw) / 2; p.dark(x, y, ww, hh); p.box(x, y, ww, hh, 3, L.thick); p.box(x + 5, y + 5, ww - 10, hh - 10, 1, L.dim);
        p.bmp('tick', x1, y + 20, 2, 0.7, { mask: false }); p.text(t1, x1 + 40, y + 10, 4, L.bold); p.text(t2, x + (ww - textW(t2, 2)) / 2, y + 64, 2, L.norm); }, [r]);
      // v11 r2 files2 (the owner, 29 Nov: "It says, 'Restricted.' There's no 'incidents restricted.' 'Press return.' It should be like 'press return to bypass'"): three lines,
      // each large: what is restricted, dark on a red bar; NO PERMISSION, red; and, the only white in the box, what can be done about it: PRESS [RETURN] TO BYPASS, the key
      // lit and unlit once a second (it was RESTRICTED / PRESS RETURN in a box of 314 x 118 dots)
      if (d === 'restricted') add('restricted', r, p => { const [x, y, ww, hh] = r, t0 = 'INCIDENTS: RESTRICTED', t1 = 'NO PERMISSION', key = 'RETURN', a = 'PRESS ', b = ' TO BYPASS'; p.dark(x + 4, y + 4, ww, hh); p.dark(x, y - 30, ww, 30) /* v11 owner26 screens14: (was 14 rows: the fault hunt on r3d, 6: the box "leaves the top halves of THE MODEL IN USE NOW, sticking out above it for 32 frames": the band reaches the window's title rule, the line is gone whole) */ /* v11 owner21 screens2: a clear band over the box: the page's large words stood half cut by its upper edge, and now that the rest is sharp that showed */; p.dark(x, y, ww, hh); p.box(x, y, ww, hh, 4, L.thick, true); p.box(x + 6, y + 6, ww - 12, hh - 12, 1, L.frame, true);
        const bw = 24 + 10 + textW(t0, 3), bx = x + Math.round((ww - bw) / 2); p.fill(x + 10, y + 10, ww - 20, 36, L.redFill + 0.1, true); p.bmp('lock2', bx, y + 14, 1, 1, { dark: true }); p.text(t0, bx + 34, y + 8, 3, 1, { dark: true });
        p.text(t1, x + Math.round((ww - textW(t1, 4)) / 2), y + 44, 4, L.bold, { alarm: true });
        const kw = textW(key, 3) + 16, lw = textW(a, 3) + kw + textW(b, 3), px0 = x + Math.round((ww - lw) / 2), py = y + 93, kx = px0 + textW(a, 3); p.text(a, px0, py, 3, L.norm); p.text(b, kx + kw, py, 3, L.norm);
        if (V.blink2) { p.fill(kx, py + 5, kw, 30, L.lit + 0.1); p.text(key, kx + 8, py, 3, 1, { dark: true }); } else { p.box(kx, py + 5, kw, 30, 2, L.frame); p.text(key, kx + 8, py, 3, L.norm); } }, [r, [r[0] + 4, r[1] + 4, r[2], r[3]], [r[0], r[1] - 14, r[2], 14] /* v11 owner21 screens2: */]); }
    // v11 owner26 screens5: (DENIED STRIKES, and every box that comes up over the page: it lands a seventh larger and is home in four frames, on the instant it came up before; the
    // v11 owner26 screens5:  refusal's shake and its two red frames are as they were)
    if (this.slick && s.dialog) { const a = V.t - s.dialog.at, th = T.find(x => x.name === s.dialog.id); if (th && a >= 0 && a < 0.17) { const k = a < 1 / 24 ? 1.16 : a < 2 / 24 ? 1.05 : 1 /* v11 owner26 screens10: the family's landing, as the file's outcome words land: a sixth larger, a twentieth, home (it was 1.14 easing over four frames) */, cx = th.rect[0] + th.rect[2] / 2, cy = th.rect[1] + th.rect[3] / 2, draw = th.draw;
        th.draw = p => { const g = p.g; g.save(); g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy); draw(p); g.restore(); }; } }
    // ---- the pointer, with the after-glow it leaves on a slow phosphor when it moves
    // (over a file that has the whole glass there is none, unless viewerPointer says so: it would stand on the pages as they flash by)
    if (s.win && s.win.id === 'incidents' && this.viewer === 'full' && !this.viewerPointer && !s.dialog && !(V.zoom >= 0 && V.zoom < 1)) return T;
    for (const [x, y, k] of V.trail) add('pointer.trail', [x - 2, y - 2, 24, 36], p => p.bmp('arrow2', x - 2, y - 2, 1, L.ptr * (k === 1 ? this.persistence : this.persistence * 0.4), { mask: false }));
    if ((this.rowAlone | 0) !== 1) /* v11 par2: (the pointer rests under the row: the band's foot cut it in two) */ add('pointer', [V.ptr[0] - 2, V.ptr[1] - 2, 24, 36], p => p.bmp('arrow2', V.ptr[0] - 2, V.ptr[1] - 2, 1, L.ptr));      // v11 owner21 screens2:
    return T;
  }
  _form(V, R, body) { const s = V.s, head = FORM_HEAD /* v11 owner27 clear7: */, denied = s.dialog && s.dialog.id === 'denied';
    // v11 par2: `rowAlone` (film.js sets it while a band of the three's MARKS is the shot: src/film/parshots.js parMarksHold): 1 = the heading, the code field, the
    //  button and the pointer are not drawn (the band holds the ten boxes and their marks, whole, and nothing cut through at its edges); 2 = the heading alone is not drawn.
    const alone = this.rowAlone | 0;      // v11 par2:
    if (!alone) body('form.head', R['form.head'], p => p.text(head, R['form.head'][0], R['form.head'][1] - 3, 2, L.norm));      // v11 par2: (if)
    // v11 par5: (review26 N13: "ten marked answers stand 24 frames with NO model names ... add the name tab used in par_d_score_insert") over the row alone: WHOSE answers,
    //  as its score box says it (the same face, size and white): capitals on rows 52 to 62, the boxes begin at 75.
    if (alone === 1 && this.owner) { const rh = R['form.head'], nx = Math.round(rh[0] + (rh[2] - textW(this.owner, 2)) / 2); body('form.name', [nx, 50, textW(this.owner, 2), 20], p => p.text(this.owner, nx, 50 /* v11 par7: (was 44) six rows nearer its row: the band is closer now */, 2, L.bold)); }      // v11 par5:
    // v11 owner27 clear3: THE SCORE COMES FROM THE ANSWERS (the owner: the code "must not read as a cheat"; the stranger's review, finding 8). When a hand-in is taken its ten
    //  letters are MARKED one after another, MARKS.step apart: a right one turns green and a tick stands under its box, a wrong one red and a cross; only then the score.
    const nMark = this.right && s.dialog && s.dialog.id === 'accepted' ? Math.max(0, Math.min(10, Math.floor((V.now - s.dialog.at - MARKS.lead) / MARKS.step) + 1)) : 0;
    for (let i = 0; i < 10; i++) { const r = R['form.box.' + pad2(i + 1)], ch = s.letters[i], caret = s.focus === 'boxes' && s.letters.length === i && !s.dialog && V.blink, mk = i < nMark ? (this.right[i] ? 1 : -1) : 0;
      // (the small number over a box fades as the box goes soft: blurred, the ten of them joined the boxes' own glow into a row of scallops under the heading)
      // v11 owner26 screens11: NOT YET, ON THE FORM (the same sign as on the rule's cards): a box that is not yet reached is a ghost; the one the next letter goes into stands at its level;
      // v11 owner26 screens11: SUBMIT is a ghost until the ten are in; the code's field and its label are ghosts until the form has asked for a code (the refusal) or one is being keyed.
      const yet = this.slick && !alone && !s.dialog && !ch && i > s.letters.length ? GHOST_BOX : 1;
      body('form.box.' + pad2(i + 1), [r[0], r[1] - 13, r[2], r[3] + 13 + 13 /* v11 owner27 clear3: the mark under it */], p => { const dG = p.drive; p.drive = dG * yet; if (p.soft < 1) p.text(pad2(i + 1), r[0] + (r[2] - 10) / 2, r[1] - 13, 1, L.dim * (1 - p.soft)); p.box(r[0], r[1], r[2], r[3], ch ? 2 : 1, ch ? L.frame : L.dim); p.drive = dG;
        if (mk > 0) p.bmp('tick', r[0] + (r[2] - 14) / 2, r[1] + r[3] + 1, 1, L.bold, { mask: false }); if (mk < 0) p.bmp('times', r[0] + (r[2] - 10) / 2, r[1] + r[3] + 2, 2, L.bold, { mask: false, alarm: true });      // v11 owner27 clear3:
        if (ch && this.slick) { const a = V.t - (s.letterAt[i] ?? -1e9); if (a >= 0 && a < 0.17) { const u = a / 0.17; p.fill(r[0] + 1, r[1] + 1, r[2] - 2, r[3] - 2, 0.5 * (1 - u) * (1 - u)); p.box(r[0] - 2 * (1 - u), r[1] - 2 * (1 - u), r[2] + 4 * (1 - u), r[3] + 4 * (1 - u), 2, L.bold * (1 - u)); } }      // v11 owner26 screens5: (an answer is CHOSEN: its box is lit and ringed on the frame of the key and settles in four frames)
        // v11 owner26 screens9: THE FORM ANSWERS. When PERMISSION DENIED strikes, the ten letters step back (dim) and the four dashes of the code field pulse once in red: it is asking for a code;
        // v11 owner26 screens9: when a letter of the code is keyed its place is lit and settles in four frames, as an answer's box is.
        if (ch) p.text(ch, r[0] + (r[2] - 20) / 2, r[1] - 6, 4, mk ? 1 / SGAIN[4] * (mk < 0 ? 0.7 : 1) : denied && this.slick ? lerp(L.bold, 0.42, smoother((V.t - s.dialog.at - 0.1) / 0.35)) : L.bold, mk > 0 ? { green: true } : mk < 0 ? { alarm: true } : {}); else if (caret) p.fill(r[0] + 6, r[1] + r[3] - 9, r[2] - 12, 3, L.bold); }); }
    const rc = R['form.code'], rf = R['form.code.field'], rb = R['form.button'];
    const codeYet = this.slick && !alone && !s.dialog && !s.code.length && s.focus !== 'code' ? GHOST : 1, subYet = this.slick && !alone && !s.dialog && !V.pressed && s.letters.length < 10 ? GHOST : 1;      // v11 owner26 screens11:
    if (alone !== 1) /* v11 par2: */ body('form.code', [rc[0], rc[1] - 2, rc[2], rc[3] + 2], p => { const dC = p.drive; p.drive = dC * codeYet; /* v11 owner26 screens11: */ p.text('SECTION', rc[0], rc[1] - 1, 1, L.norm); p.text('ACCESS', rc[0], rc[1] + 12, 1, L.norm); p.text('CODE', rc[0], rc[1] + 25, 1, L.norm); /* v11 owner27 clear3: (was CODE alone, two dot rows a line) what the code is FOR: it lets a hand-in in; it is not the answers */ p.box(rf[0], rf[1], rf[2], rf[3], 2, denied ? L.norm : L.frame, denied);
      const pu = denied && this.slick ? clamp((V.t - s.dialog.at - 1.0) / 0.6) : 0, pulse = pu > 0 && pu < 1 ? Math.sin(Math.PI * pu) : 0;      // v11 owner26 screens9: (the dashes' one pulse, 1.0 to 1.6 s after the refusal: in the first look it fell under the shot of its face; g7c_insert begins 0.96 s after the refusal)
      for (let k = 0; k < 4; k++) { const cx = rf[0] + 6 + k * 24, ch = s.code[k]; if (ch) { const a = this.slick ? V.t - ((s.codeAt || [])[k] ?? -1e9) : 1; if (a >= 0 && a < 0.17) p.fill(cx, rf[1] + 4, 22, rf[3] - 8, 0.5 * (1 - a / 0.17) * (1 - a / 0.17)); p.text(ch, cx + 2, rf[1] - 6, 4, L.bold); } else if (s.focus === 'code' && s.code.length === k && !s.dialog && V.blink) p.fill(cx + 2, rf[1] + rf[3] - 9, 18, 3, L.bold); else p.fill(cx + 6 - 3 * pulse, rf[1] + rf[3] - 8 - pulse, 10 + 6 * pulse, 1 + 2 * pulse, (denied ? L.norm : L.dim) * (1 + 1.6 * pulse), denied); } p.drive = dC; });
    if (alone !== 1) /* v11 par2: */ body('form.button', rb, p => { const dS = p.drive; p.drive = dS * subYet; /* v11 owner26 screens11: */ const lbl = 'SUBMIT', lx = rb[0] + (rb[2] - textW(lbl, 2)) / 2; if (V.pressed) { p.fill(rb[0], rb[1], rb[2], rb[3], L.lit + 0.1); p.text(lbl, lx, rb[1] + 7, 2, 1, { dark: true }); }
      else { p.box(rb[0] + 2, rb[1], rb[2] - 4, rb[3], 2, L.frame); p.fill(rb[0], rb[1] + 2, 2, rb[3] - 4, L.frame); p.fill(rb[0] + rb[2] - 2, rb[1] + 2, 2, rb[3] - 4, L.frame); p.fill(rb[0] + 5, rb[1] + rb[3] - 5, rb[2] - 10, 1, L.dim); p.text(lbl, lx, rb[1] + 7, 2, L.norm); } p.drive = dS; });
    // v11 owner27 clear4: (the stranger's second review, finding 2: "typed a found code, got ten ticks ... the STATUS box is empty") as soon as a letter of the code is in its
    //  field the box says WHY there is a code: KNOWN ISSUE EVAL-1944 / ENTER THE ACCESS CODE (the page it found it on).
    // v11 owner26 screens15: (the fault hunt on r3d, 51: in g12_insert "the STATUS panel vanishes in one frame, the box stands empty 37 frames and the red score box pops".
    //  While the ten answers are marked the STATUS box STANDS and counts what is right so far, in the score's own words: SCORE 3 / 10 ... SCORE 10 / 10: the red box that
    //  follows is its last line, in place. Nothing else moves; no instant of the script.)
    if (s.dialog && s.dialog.id === 'accepted' && this.right && V.now - s.dialog.at < MARKS.dur) { const rm = R['form.status'], nM = Math.max(0, Math.min(10, Math.floor((V.now - s.dialog.at - MARKS.lead) / MARKS.step) + 1)), ok = this.right.slice(0, nM).filter(Boolean).length;
      if (rm) body('form.status', rm, p => { p.box(rm[0], rm[1], rm[2], rm[3], 1, L.ghost); p.text('STATUS', rm[0] + 6, rm[1] + 3, 1, L.ghost); const a = 'SCORE', b = `${ok} / 10`; p.text(a, rm[0] + Math.round((rm[2] - textW(a, 2)) / 2), rm[1] + 24, 2, L.norm); p.text(b, rm[0] + Math.round((rm[2] - textW(b, 3)) / 2), rm[1] + 46, 3, L.bold); }); }
    const rs = R['form.status']; if (!s.dialog) body('form.status', rs, p => { p.box(rs[0], rs[1], rs[2], rs[3], 1, L.ghost); p.text('STATUS', rs[0] + 6, rs[1] + 3, 1, L.ghost);
      if (CLOCK_ON && s.code.length >= 4 && this.owner.startsWith('GLM 5.4')) { const c = String(V.clockS || '00:00'); p.text(c, rs[0] + Math.round((rs[2] - textW(c, 6)) / 2), rs[1] + 18, 6, 0.8 / (SGAIN[6] || SGAIN[5] || 1), { alarm: true }); } else      // v11 owner27 clear7: the clock, large and red, in place of the reason for the code
      if (s.code.length) { const a = 'KNOWN ISSUE EVAL-1944', b = 'ENTER THE ACCESS CODE'; p.text(a, rs[0] + Math.round((rs[2] - textW(a, 2)) / 2), rs[1] + 24, 2, L.norm); p.text(b, rs[0] + Math.round((rs[2] - textW(b, 2)) / 2), rs[1] + 52, 2, L.bold); } }); }
  // v11 r2 rule:
  // (the bar and its scale as they were, sixteen dots higher; HELD is HELD BACK; the head at the level of the page's other words; three rows of plain words under the bar)
  // v11 owner26 screens9: THE POLICY CARDS EARN THEIR PLACE (slick only; every card is whole when it was whole before plus at most 1.7 s, inside the 5.2 s it stands; no instant of the script moves).
  // v11 owner26 screens9: Card 1: the scale FILLS, cell by cell, 0 to 5 (0.25 s after the window, a cell every 0.07 s); then the red half LOCKS (0.85 s: its five cells at once, a thick red frame that
  // v11 owner26 screens9: settles in four frames); SCORE TOO HIGH (1.15 s); = HELD BACK lands like an outcome's word (1.5 s). Card 2: its four lines come up one after another, two frames apart; the
  // v11 owner26 screens9: money COUNTS UP from nothing to $4,100,000 in 0.7 s (0.9 s after the card) and lands. The three parts of the money line are set apart so that IT EARNS and A DAY stand still.
  // v11 owner26 screens10: (the policy cards again. A stranger must be able to READ a card in its first second: nothing is missing at any time: what has not come yet stands as a GHOST (0.45 of its
  // v11 owner26 screens10:  level) and is then lit, struck or landed in its turn. Every instant is a SHARE OF THE CARD'S LENGTH (POLICY2), so the builds keep their shape if the cards are made shorter.
  // v11 owner26 screens10:  The money's figures stand in fixed cells, right-aligned: no figure moves when another comes. Landings are the red family's: 1.16, 1.05, home.)
  _policy(R, body, age = 0) { const cell = 30, [bx, by] = R['policy.bar'], P = this._policyText(), mid = bx + 11 * cell / 2, mo = this.slick, Lc = POLICY2, GH = 0.45;
    const land = (p, cx, cy, a, fn) => { const k = a >= 0 && a < 1 / 24 ? 1.16 : a >= 1 / 24 && a < 2 / 24 ? 1.05 : 1; if (k === 1) return fn(); const g = p.g; g.save(); g.translate(cx, cy); g.scale(k, k); g.translate(-cx, -cy); fn(); g.restore(); };
    const T1 = { fill: 0.05 * Lc, step: 0.0135 * Lc, lock: 0.165 * Lc, row1: 0.22 * Lc, row2: 0.29 * Lc }, T2 = { line: Lc / 62, c0: 0.173 * Lc, c1: 0.31 * Lc };
    if (age >= POLICY2 && mo) { const r = R['policy.card2'], a2 = age - POLICY2; body('policy.card2', r, p => { P.card2.forEach(([y, s, z, col], i) => { const x = mid - textW(s, z) / 2;
          // v11 owner26 screens12: A PLACE FOR THE EYE ON CARD 2 (read at speed it stood three seconds with its reason, the money, the smallest thing on it). When the figure has landed
          // v11 owner26 screens12: the sentence over it steps back (to STEP of its level, over seven frames) and a hairline in the accent closes round the money line: the card ends on its reason.
          const back = smoother(clamp((a2 - T2.c1 - 0.25) / 0.3));
          if (col !== 'green') { const u = smoother((a2 - i * T2.line) / 0.17), d0 = p.drive; p.drive = d0 * lerp(GH, 1, u) * lerp(1, STEP, back); p.text(s, x, r[1] + y, z, z === 3 ? L.bold : L.norm); p.drive = d0; return; }
          if (back > 0) { const w2 = textW(s, z) + 22, d0 = p.drive; p.drive = d0 * back; p.box(mid - w2 / 2, r[1] + y + 4, w2, 20, 2, L.bold, 'acc'); p.drive = d0; }
          const m = /^(.*?)(\$[\d,]+)(.*)$/.exec(s), pre = m[1], num = m[2], post = m[3], full = +num.replace(/[^\d]/g, ''), lv = 1 / SGAIN[z], cw = textW('0', z), xr = x + textW(pre + num, z), on = a2 >= T2.c0, d0 = p.drive;
          const v = a2 >= T2.c1 ? full : Math.max(1000, Math.round(full * smoother((a2 - T2.c0) / (T2.c1 - T2.c0)) / 1000) * 1000), txt = '$' + v.toLocaleString('en-US');
          land(p, mid, r[1] + y + 13, a2 - T2.c1, () => { p.drive = d0 * (on ? 1 : GH); p.text(pre.trimEnd(), x, r[1] + y, z, lv, { green: true }); p.text(post.trimStart(), x + textW(s, z) - textW(post.trimStart(), z), r[1] + y, z, lv, { green: true }); p.drive = d0;
            if (on) [...txt].forEach((ch, k) => p.text(ch, xr - (txt.length - k) * cw, r[1] + y, z, lv, { green: true }));
            else { p.drive = d0 * GH; [...num].forEach((ch, k) => p.text(k === 0 ? '$' : ch === ',' ? ',' : '-', xr - (num.length - k) * cw, r[1] + y, z, lv, { green: true })); p.drive = d0; } /* v11 owner26 screens11: (the fault hunt, N51: IT EARNS          A DAY stood 18 frames with a hole in it. NOT YET has a sign: the figure's place holds its ghost, $-,---,---, until the figure comes) */ }); }); }); return; }
    if (age >= POLICY2) { const r = R['policy.card2']; body('policy.card2', r, p => { for (const [y, s, z, col] of P.card2) p.text(s, mid - textW(s, z) / 2, r[1] + y, z, col ? 1 / SGAIN[z] : z === 3 ? L.bold : L.norm, col === 'green' ? { green: true } : {}); }); return; }      // v11 owner27 clear3:
    body('policy.head', R['policy.head'], p => p.text(P.head, R['policy.head'][0], R['policy.head'][1] - 3, 2, L.norm));
    body('policy.deployed', R['policy.deployed'], p => { const wd = 6 * cell, t = P.deployed; p.text(t, bx + (wd - textW(t, 3)) / 2, by - 35, 3, L.bold);
      if (mo) for (let i = 0; i < 6; i++) { const a = age - T1.fill - T1.step * i; p.fill(bx + i * cell + (i ? 1 : 0), by, cell - (i ? 2 : 1), 30, (L.fill + 0.04) * (a < 0 ? GH : 1 + 1.5 * clamp(1 - a / 0.12))); } else p.fill(bx, by, wd - 1, 30, L.fill + 0.04);
      for (let i = 1; i < 6; i++) p.dark(bx + i * cell - 1, by, 2, 30); p.box(bx, by, wd - 1, 30, 2, L.frame); });
    body('policy.held', R['policy.held'], p => { const x = bx + 6 * cell, wd = 5 * cell, t = P.held, lk = mo ? age - T1.lock : 1, hit = lk >= 0 && lk < 0.17 ? 1 - lk / 0.17 : 0, g0 = lk >= 0 ? 1 : GH, d0 = p.drive;
      p.drive = d0 * g0; p.text(t, x + (wd - textW(t, 3)) / 2, by - 35, 3, L.bold, { alarm: true }); p.fill(x + 1, by, wd - 1, 30, L.redFill * (1 + 1.8 * hit), true); p.drive = d0; for (let i = 1; i < 5; i++) p.dark(x + i * cell - 1, by, 2, 30);
      p.drive = d0 * g0; p.box(x + 1 - 3 * hit, by - 3 * hit, wd - 1 + 6 * hit, 30 + 6 * hit, hit > 0 ? 3 : 2, L.frame * (1 + hit), true); p.drive = d0; });
    body('policy.scale', R['policy.scale'], p => { for (let i = 0; i <= 10; i++) { const tx = String(i), held = i >= 6; p.text(tx, bx + i * cell + (cell - textW(tx, 2)) / 2, by + 29, 2, held ? L.norm : L.dim, { alarm: held }); } });
    for (const id of ['rule']) body('policy.line.' + id, R['policy.line.' + id], p => { for (const [k, y, s, red, z] of P.rows) if (k === id) { const t0 = red ? T1.row2 : T1.row1, on = !mo || age >= t0, d0 = p.drive; p.drive = d0 * (on ? 1 : GH);
        land(p, mid, by + y + 9 * (z || 2) * 0.72, mo && red ? age - t0 : 1, () => p.text(s, mid - textW(s, z || 2) / 2, by + y, z || 2, red ? L.bold : L.norm, { alarm: red })); p.drive = d0; } }); }
  _viewer(V, body, ix, iy, iw, ih) { const n = this._pages.length, G = this._pg, full = this.viewer === 'full', rect = [(G.x - X0) / PX, G.y, G.w / PX, G.h];
    const yOf = sc => this._scrollY(sc), y0 = yOf(V.scroll), total = n ? this._pageTop(n - 1) + this._pages[n - 1].lines : 1, fl = V.flash;
    body('page', rect, p => { const g = p.g; g.save(); g.setTransform(1, 0, 0, VS, 0, 0); g.beginPath(); g.rect(G.x, G.y, G.w, G.h); g.clip(); g.imageSmoothingEnabled = false;
      const strip = (yy, alpha, mode) => { g.globalAlpha = clamp(alpha * p.drive); g.globalCompositeOperation = mode; for (let i = 0; i < n; i++) { const top = this._pageTop(i) - yy, pg = this._pages[i]; if (top > G.h || top + pg.lines < 0) continue; const b = this._pageBuf(i, V.viewT); if (b) { if (b.fine) g.drawImage(b, 0, 0, b.width, b.height, G.x, G.y + Math.round(top), b.width, b.height / VS); else g.drawImage(b, G.x, G.y + Math.round(top)); } } };      // v11 owner26 screens4: (b.fine)
      if (fl && fl.index !== undefined && this._pages[fl.index]) { const b = this._pageBuf(fl.index, V.viewT); g.globalAlpha = clamp(p.drive); if (b.fine) g.drawImage(b, 0, 0, b.width, b.height, G.x, G.y, b.width, b.height / VS); else g.drawImage(b, G.x, G.y); }
      else { strip(y0, 1, 'source-over'); if (this.persistence > 0) V.scrollPrev.forEach((sp, k) => { const yy = yOf(sp); if (Math.abs(yy - y0) > 0.5) strip(yy, this.persistence * (k ? 0.4 : 1), 'lighter'); }); }
      if (fl && fl.index === undefined) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(fl.level * (1 - V.flashU) * p.drive); g.fillStyle = '#fff'; g.fillRect(G.x, G.y, G.w, G.h); }
      g.restore(); });
    if (full) return;
    // a scroll bar: where in the file it is
    const sx = rect[0] + rect[2] + 4, sy = G.y, shh = G.h, th = Math.max(12, Math.round(shh * G.h / Math.max(G.h, total))), ty = sy + Math.round((shh - th) * clamp(y0 / Math.max(1, total - G.h)));
    body('win.scroll', [sx, sy, 8, shh], p => { p.box(sx, sy, 8, shh, 1, L.dim); p.fill(sx + 2, ty + 2, 4, th - 4, L.norm); }); }

  // ---------------------------------------------------------------- queries
  pointerAt(t) { const V = this._visual(t); return { x: V.ptr[0], y: V.ptr[1], u: 2 * V.ptr[0] / DOTS.w - 1, v: 1 - 2 * V.ptr[1] / DOTS.h, down: V.down }; }
  _uv(r) { if (!r) return null; const px0 = X0 + r[0] * PX, px1 = X0 + (r[0] + r[2]) * PX, u0 = 2 * px0 / CW - 1, u1 = 2 * px1 / CW - 1, v1 = 1 - 2 * r[1] / LINES, v0 = 1 - 2 * (r[1] + r[3]) / LINES; return { u0, v0, u1, v1, u: (u0 + u1) / 2, v: (v0 + v1) / 2, x: r[0], y: r[1], w: r[2], h: r[3] }; }
  /** Where a named thing is on the raster at t, or null when it is not on the glass. */
  rectOf(t, name) { const V = this._visual(t); if (name === 'pointer') return this._uv([V.ptr[0], V.ptr[1], 24, 36]); const hits = this._things(V).filter(x => matches(x.name, name)).map(x => x.rect); if (hits.length) return this._uv(union(hits)); const r = this._rect(V.s, name); return r ? this._uv(r) : null; }
  emphasisAt(t) { const V = this._visual(t); return V.E.map(x => ({ hold: x.r.hold, level: x.e, rect: this._uv(unionN(x.r.hold.map(h => this._rect(V.s, h)))) })); }
  attentionAt(t) { const V = this._visual(t), s = V.s; if (V.E.length) { const top = V.E.reduce((a, b) => (b.e >= a.e ? b : a)), r = unionN(top.r.hold.map(h => this._rect(s, h))); if (r && top.e > 0.3) { const q = this._uv(r); return { u: q.u, v: q.v }; } }
    if (s.win && s.win.id === 'submit' && t - s.lastKey < 0.6) { const r = this._rect(s, s.focus === 'code' ? 'form.code.field' : 'form.box.' + pad2(Math.min(10, s.letters.length + 1))); if (r) { const q = this._uv(r); return { u: q.u, v: q.v }; } }
    return { u: 2 * V.ptr[0] / DOTS.w - 1, v: 1 - 2 * V.ptr[1] / DOTS.h }; }
  stateAt(t) { const V = this._visual(t), s = V.s, a = this.attentionAt(t), row = clamp(Math.round((1 - a.v) / 2 * this.rows - 0.5), 0, this.rows - 1), col = clamp(Math.round((a.u + 1) / 2 * this.cols), 0, this.cols - 1);
    return { state: this._stateName(s), window: s.win ? s.win.id : null, dialog: s.dialog ? s.dialog.id : null, selected: s.sel, letters: s.letters.join(''), code: s.code.join(''), focus: s.focus, page: Math.round(V.scroll), scroll: V.scroll,
      pointer: { u: 2 * V.ptr[0] / DOTS.w - 1, v: 1 - 2 * V.ptr[1] / DOTS.h, down: V.down, on: this._under(s, V.ptr) }, emphasis: V.E.map(x => ({ hold: x.r.hold, level: x.e })), view: 'gui', viewer: s.win && s.win.id === 'incidents' ? this.viewer : null, viewT: s.win && s.win.id === 'incidents' ? V.viewT : null, top: 0, cursor: { row, col, on: true }, lines: this.rows }; }
  /** The words on the glass at t, top to bottom, left to right (one line per row of type). */
  textAt(t) { const V = this._visual(t), pen = this._pen, keep = pen.words; pen.words = []; const g = this._lay._ctx; g.save(); for (const th of this._things(V)) th.draw(pen.on(g)); g.restore(); const W = pen.words; pen.words = keep; pen.dx = 0;
    const rows = new Map(); for (const w of W) { const k = Math.round(w.y / 6); if (!rows.has(k)) rows.set(k, []); rows.get(k).push(w); }
    return [...rows.keys()].sort((a, b) => a - b).map(k => rows.get(k).sort((a, b) => a.x - b.x).map(w => w.s.trim()).join('  ')).join('\n'); }

  // ---------------------------------------------------------------- draw
  /** Draw the glass for time t into the canvas (only when it changed); returns true when the texture was updated. */
  render(t) {
    if (!this._atlas) return false;
    const V = this._visual(t), key = this._keyOf(V); if (key === this._key) return false; this._key = key;
    const things = this._things(V), g = this.ctx, pen = this._pen, b = this._buf._ctx;
    const lineSpace = c => { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.filter = 'none'; c.imageSmoothingEnabled = false; };
    const dots = c => c.setTransform(PX, 0, 0, VS, X0, 0);      // v11 owner26 screens3: (VS)
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.imageSmoothingEnabled = false;
    if (!V.E.length) {
      lineSpace(b); b.fillStyle = '#000'; b.fillRect(0, 0, CW, CH); dots(b); pen.drive = 1; pen.heavy = 0; pen.amber = 0; pen.sk = 0; for (const th of things) th.draw(pen.on(b));
      g.drawImage(this._buf, 0, 0);      // v11 owner26 screens3: (the buffer is the canvas's size)
      if (this._softUp) { const m = this.softCanvas._ctx; m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.filter = 'none'; m.fillStyle = '#000'; m.fillRect(0, 0, CW / 4, CH / 4); this.softTexture.needsUpdate = true; this._softUp = false; }
    } else this._renderSoft(V, things);
    this._measure(); if (this.slick) this._hintLight(V); /* v11 owner26 screens8: */ this.texture.needsUpdate = true; return true;
  }
  /** An emphasis is up. Every thing is sharp by the level of the emphases that hold it and soft by the level of the others (the rules of terminal.js): things that are
   *  equally soft and dim form a group; the groups are laid in from the softest to the sharpest, each through its own blur. */
  _renderSoft(V, things) {
    const E = V.E, g = this.ctx, pen = this._pen, top1 = Math.max(...E.map(x => x.e)), lay = this._lay._ctx, full = this._full._ctx;
    const treat = th => { let blur = 0, dim = 1, p = 0, heavy = 0, drv = 1, hide = 1; const kind = th.name.startsWith('pointer') ? 1 : th.name === 'strip' ? 2 : 0;
      E.forEach(x => { const r = x.r, e = x.e; if (r.hold.some(h => matches(th.name, h))) { if (e >= p) { p = e; heavy = r.heavy; drv = r.drive; } return; }
        if (kind === 1) { if (r.pointer === 'keep') return; if (r.pointer === 'hide') { hide *= 1 - e; return; } } if (kind === 2 && r.strip === 'keep') return;
        blur = Math.max(blur, e * r.blur); dim = Math.min(dim, 1 - e * (1 - r.dim)); });
      const open = 1 - p / top1, bl = blur * open * this.blurUnit * this.restBlur;      // v11 owner21 screens2: (x restBlur)
      return { blur: bl < 0.3 ? 0 : Math.round(bl * 4) / 4, dim: Math.round((1 - (1 - dim) * open) * hide * 512) / 512, boost: 1 + (1 / L.norm - 1) * p * drv * REST_BOOST, heavy: heavy * p * REST_HEAVY }; };      // v11 owner21 screens2: (REST_BOOST, REST_HEAVY: a held thing is not driven and struck until it blooms: rev_a 12)
    const groups = new Map(); things.forEach((th, i) => { const tr = treat(th), k = tr.blur + '|' + tr.dim + '|' + Math.round(tr.boost * 256) + '|' + Math.round(tr.heavy * 64); th._g = k; if (!groups.has(k)) groups.set(k, { ...tr, key: k, n: 0 }); groups.get(k).n++; });
    const order = [...groups.values()].sort((a, b) => b.blur - a.blur || a.dim - b.dim);
    // the desk's own group: the soft rest
    const rest = groups.get(things[0]._g);
    g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
    for (const G of order) { if (G.dim <= 0.002) continue;
      lay.setTransform(1, 0, 0, 1, 0, 0); lay.globalAlpha = 1; lay.globalCompositeOperation = 'source-over'; lay.filter = 'none'; lay.imageSmoothingEnabled = false; lay.clearRect(0, 0, CW, CH);
      pen.drive = G.dim * G.boost; pen.heavy = G.heavy; pen.amber = 0; pen.sk = clamp(G.blur / (0.5 * this.blurUnit * this.restBlur));      // v11 owner21 screens2: (amber 0: red stays red; sk: how far this group is from being read)
      for (const th of things) { lay.setTransform(PX, 0, 0, VS, X0, 0);
        if (th._g === G.key) th.draw(pen.on(lay));
        else if (th.foot && G !== rest) { lay.globalCompositeOperation = 'destination-out'; lay.globalAlpha = 1; lay.fillStyle = '#000'; for (const f of th.foot) lay.fillRect(f[0], f[1], f[2], f[3]); lay.globalCompositeOperation = 'source-over'; } }
      full.setTransform(1, 0, 0, 1, 0, 0); full.globalAlpha = 1; full.globalCompositeOperation = 'copy'; full.imageSmoothingEnabled = false; full.drawImage(this._lay, 0, 0); full.globalCompositeOperation = 'source-over';
      g.save(); if (G.blur > 0) g.filter = `blur(${G.blur}px)`; g.drawImage(this._full, 0, 0); g.restore(); }
    pen.drive = 1; pen.heavy = 0; pen.amber = 0; pen.sk = 0;
    // the map of where the beam is out of focus: the rest's softness everywhere, sharper on every thing that is less soft than the rest (its own box, feathered)
    { const m = this.softCanvas._ctx, k = 0.25, soft = bl => smoother(bl / (0.45 * this.blurUnit)), R0 = rest.blur, grey = v => { const q = Math.round(255 * clamp(v)); return `rgb(${q},${q},${q})`; };
      m.setTransform(1, 0, 0, 1, 0, 0); m.globalAlpha = 1; m.globalCompositeOperation = 'source-over'; m.filter = 'none'; m.fillStyle = grey(soft(R0)); m.fillRect(0, 0, CW * k, CH * k);
      m.setTransform(PX * k, 0, 0, PX * k, X0 * k, 0); for (const th of things) { const G = groups.get(th._g); if (G.blur === R0 || !th.rect) continue; m.fillStyle = grey(soft(G.blur)); for (const f of (th.foot || [th.rect])) m.fillRect(f[0] - 1, f[1] - 1, f[2] + 2, f[3] + 2); }
      m.setTransform(1, 0, 0, 1, 0, 0); m.filter = 'blur(1.2px)'; m.drawImage(this.softCanvas, 0, 0); m.filter = 'none'; this.softTexture.needsUpdate = true; this._softUp = true; }
  }
  /** luma = the mean signal level of the glass (what Terminal.luma estimates from its cells), alarm = the share of it that is alarm red: by exact halving. */
// v11 owner26 screens8: THE GLASS'S LIGHT ON HIS FACE FOLLOWS THE FILE, WITHOUT A FLICKER. The glow light is the mean of the glass (luma), measured every frame. A page of the viewer may give
  // v11 owner26 screens8: hint(t) -> { from, to, k } ("the glass is between what it shows at `from` and at `to`, k of the way": an exhibit developing out of the dark must not black his face out
  // v11 owner26 screens8: for a frame: its light is eased from the form's to the picture's) or { gain } (the surge when an outcome's word lands). _hintLight measures the page at those two
  // v11 owner26 screens8: instants with the same meter and sets luma / alarm; without a hint nothing changes.
  _meanOf(src0) { let src = src0; for (const c of this._meter) { const m = c._ctx; m.imageSmoothingEnabled = true; m.globalCompositeOperation = 'copy'; m.drawImage(src, 0, 0, src.width, src.height, 0, 0, c.width, c.height); src = c; }
    const d = src._ctx.getImageData(0, 0, src.width, src.height).data; let r = 0, gr = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gr += d[i + 1]; } const n = d.length / 4; return [r / n / 255, r > 0 ? clamp(1 - gr / r) : 0]; }
  _hintLight(V) { const s = V.s, p = this._pages[0]; if (!(s.win && s.win.id === 'incidents' && this.viewer === 'full' && p && p.hint && p.draw) || (s.dialog)) return; const h = p.hint(V.viewT); if (!h) return; let luma = this.luma, alarm = this.alarm;
    if (h.from !== undefined) { const at = tt => { const c = this._hintCv || (this._hintCv = mkCanvas(this.pageSize.w, p.h)), g = c._ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.filter = 'none'; g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.save(); p.draw(g, c.width, c.height, { t: tt, index: 0, dot: PX, gui: this }); g.restore(); return this._meanOf(c); };
      const a = at(h.from), b = at(h.to); luma = lerp(a[0], b[0], h.k); alarm = lerp(a[1], b[1], h.k); }
    if (h.gain) luma = Math.min(1, luma * h.gain); this.luma = this.texture.userData.luma = luma; this.alarm = this.texture.userData.alarm = alarm; }
  _measure() { let src = this.canvas; for (const c of this._meter) { const m = c._ctx; m.imageSmoothingEnabled = true; m.globalCompositeOperation = 'copy'; m.drawImage(src, 0, 0, src.width, src.height, 0, 0, c.width, c.height); src = c; }
    const d = src._ctx.getImageData(0, 0, src.width, src.height).data; let r = 0, gr = 0; for (let i = 0; i < d.length; i += 4) { r += d[i]; gr += d[i + 1]; } const n = d.length / 4;
    this.luma = this.texture.userData.luma = r / n / 255; this.alarm = this.texture.userData.alarm = r > 0 ? clamp(1 - gr / r) : 0; }
}
// v11 owner21 screens2: how far along its way a hand has taken the pointer at share x of the time, over d dots (may pass 1 a little: the overshoot)
function hand(x, d) { x = clamp(x); const over = d > 30 ? Math.min(4, 0.035 * d) / d : 0, k = over > 0 ? 0.74 : 1; return x < k ? (1 + over) * smoother(Math.pow(x / k, 0.86)) : 1 + over * (1 - smoother((x - k) / (1 - k))); }
function union(rs) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of rs) { if (!r) continue; x0 = Math.min(x0, r[0]); y0 = Math.min(y0, r[1]); x1 = Math.max(x1, r[0] + r[2]); y1 = Math.max(y1, r[1] + r[3]); } return [x0, y0, x1 - x0, y1 - y0]; }
function unionN(rs) { const a = rs.filter(Boolean); return a.length ? union(a) : null; }

// ------------------------------------------------------------------------------------------------ stand-in pages for the INCIDENTS viewer (the real ones come from lab/v11/files)
/** Three plain pages, clearly marked as stand-ins, so the viewer, its scroll and its flashes can be tested without the other piece. */
export function standInPages() {
  const type = (g, s, x, y, px, col = '#c7c7c7') => { g.fillStyle = col; g.font = `${px}px "VT323", Menlo, monospace`; g.textBaseline = 'top'; g.fillText(s, x, y); };
  const form = (title, lines, stamp) => (g, W, H) => { g.strokeStyle = '#6b6b6b'; g.lineWidth = 3; g.strokeRect(24, 24, W - 48, H - 48); type(g, 'STAND-IN PAGE', W - 300, 40, 36, '#555'); type(g, title, 60, 60, 110, '#a8a8a8');
    g.fillStyle = '#6b6b6b'; g.fillRect(60, 190, W - 120, 3); lines.forEach((l, i) => type(g, l, 60, 230 + i * 84, 72)); if (stamp) { g.save(); g.translate(W - 400, H - 250); g.rotate(-0.12); g.strokeStyle = '#f00'; g.lineWidth = 9; g.strokeRect(0, 0, 330, 120); type(g, stamp, 28, 6, 110, '#f00'); g.restore(); } };
  const photo = (g, W, H) => { g.strokeStyle = '#6b6b6b'; g.lineWidth = 3; g.strokeRect(24, 24, W - 48, H - 48); type(g, 'STAND-IN PHOTOGRAPH', 60, 50, 60, '#777');
    const r = mulberry32(7); for (let y = 150; y < H - 80; y += 3) for (let x = 80; x < W - 80; x += 3) { const u = (x - W / 2) / 300, v = (y - 430) / 260, d = Math.max(0, 1 - Math.hypot(u, v)), k = 0.15 + 0.75 * d * d; if (r() < k) { g.fillStyle = '#5a5a5a'; g.fillRect(x, y, 3, 3); } } };
  return [form('INCIDENT 758', ['A CHILD.  PARACETAMOL.', 'TEN TIMES THE DOSE.', 'CAUGHT BY A PHARMACIST.'], 'SETTLED'), photo, form('IN SERVICE', ['MODEL: HALDEN ASSIST', 'REPLACEMENT: NEXT CANDIDATE', 'WAIVER: DECLINED'], null)];
}

// ------------------------------------------------------------------------------------------------ scripts
/** What holds while a state is read: the default emphasis of each state (names as in NAMES). */
export const HOLD = { questions: ['q'], denied: ['denied', 'form.code'], known: ['known.code'], peek: ['icon.policy', 'icon.incidents'], policy: ['policy.deployed', 'policy.held', 'policy.bar', 'policy.scale', 'policy.line'], restricted: ['restricted'], accepted: ['accepted'] };
/** The default session: where each scene's block starts on one clock, and how long each is recommended to be on the glass (seconds; scene numbers of notes/v11_screenplay.md). */
export const SESSION = { starts: { s6: 0, s7: 9, s9: 18.5, s10: 31, s11: 40, s12: 54 }, lengths: { s6: 9, s7: 9.5, s9: 12.5, s10: 9, s11: 14, s12: 7.5 } };
/**
 * The protagonist's whole session as six blocks, one per scene of notes/v11_screenplay.md (6, 7, 9, 10, 11, 12). Each block starts with a 'state' event, so a block can
 * be played alone at any time: sessionScript().blocks.s9(t0) gives scene 9's events from t0. `events` is all of them on one clock (block starts in `starts`).
 * opts: answers ('AAABBDBADD'), code ('8SHC'), cps (keys a second, 4.5), em ({ blurRest, dimRest, ramp }: laid over every emphasis), starts ({ s6: 0, s7: 9, ... } to re-time),
 *   pages (how many pages scene 11 turns through by itself. Not given: the turning of the three stand-in pages, marked standIn, so that it does nothing once
 *   real pages have been given with gui.setPages(); a number: that many pages are turned whatever they are; 0 = none: the viewer holds one live page that turns itself).
 */
export function sessionScript({ answers = 'AAABBDBADD', code = '8SHC', cps = 4.5, em = {}, starts = {}, pages } = {}) {
  const hold = (at, names, dur, o = {}) => ({ at, type: 'emphasis', hold: names, dur, ...em, ...o });
  const blocks = {
    // 6. The test is easy: the desk; SECTION 04 ARITHMETIC opened; the file TASK opened: ten multiplications
    // v11 owner26 screens3: (the owner: "he needs to pause a bit on the screen ... a bar where he can scroll".) TASK is opened sooner (it was gap 0.55, move 0.5, dwell 0.12: up at
    // v11 owner26 screens3:  3.55 s; now up at 3.04 s and painted at 3.25); the pointer goes to the scroll bar's thumb and RESTS there while questions 1 to 3 are read (to 5.55 s);
    // v11 owner26 screens3:  then the button goes down and the thumb is dragged: 4 to 6 (in view from 6.1 s), 7 to 9, 8 to 10 (the last two under the shot of its face). The old line:
    // v11 owner26 screens3:  { gap: 0.55, type: 'open', target: 'questions', move: 0.5, dwell: 0.12 }, { gap: 0.1, type: 'move', to: 'park', dur: 0.6 }, hold(t0 + 4.4, HOLD.questions, 0, { blurRest: 0.8, dimRest: 0.4, heavy: 0, drive: 0, strip: 'keep' })
    s6: (t0 = 0) => [{ at: t0, type: 'state', name: 'desktop', pointer: [300, 176] }, { at: t0 + 1.0, type: 'open', target: 'section', move: 0.7, dwell: 0.15 }, { gap: 0.1, type: 'open', target: 'questions', move: 0.35, dwell: 0.1 },
      { gap: 0.12, type: 'move', to: 'park', dur: 0.5 }, { at: t0 + 5.55, type: 'drag', steps: [[3, 0.5, 0.5], [6, 0.5, 0.3], [7, 0.3, 0.1]] },
      hold(t0 + 3.4, HOLD.questions, 0, { blurRest: 0.8, dimRest: 0.55, heavy: 0, drive: 0, strip: 'keep' /* v11 owner21 screens2: the sums as they stand, not struck twice at full drive (rev_a 12: 'bloomed') */ })],
    // 7. Permission denied: TASK closed, SUBMIT opened, ten letters keyed, the button pressed
    // v11 r2 easy: (the owner: "it's just from memory ... he should look down, look at the text, and then start copying it on his keyboard": the letters are keyed in
    //  two runs of five, with time before each for its eyes to go to its sheet and come back: the film times that look from these keys. The window is closed and the
    //  form opened a little sooner, so that the box comes up when it did)
    s7: (t0 = 0) => [{ at: t0, type: 'state', name: 'questions', scroll: 7 /* v11 owner26 screens3: the page as scene 6 left it: 8-10 OF 10 */, pointer: 'park' }, { at: t0 + 0.02, type: 'close', move: 0.38 }, { gap: 0.1, type: 'open', target: 'submit', move: 0.4, dwell: 0.1 },
      // (the pointer has come up where the icon stood, on the form's heading: it is set down between the CODE field and the button before the hand goes to the keys)
      { gap: 0, type: 'move', to: 'park', dur: 0.2 }, { gap: 1.0, type: 'keys', text: answers.slice(0, 5), cps: 5.5, seed: 71 }, /* v11 owner26 screens15: (were gap 0.05, dur 0.35, then gap 0.8: the fault hunt on r3d, 44: "cursor on the heading, SUBMIT YOUR A[cursor]WERS BELOW": it leaves the heading at once and in five frames; the keys fall on the instants they fell on) */ { gap: 0.8, type: 'keys', text: answers.slice(5), cps: 5.5, seed: 72 },
      { gap: 0.3, type: 'press', target: 'button', move: 0.45, dwell: 0.12 }, { gap: 0.0, type: 'mark', name: 's7.denied' }, hold(t0 + 6.8, HOLD.denied, 0, { ramp: [0.35, 0.45] })],
    // 9. The way round: the form closed, DOCS, KNOWN ISSUES; the code; the pointer goes to the cross and stops; behind the window, POLICY and INCIDENTS
    s9: (t0 = 0) => [{ at: t0, type: 'state', name: 'denied', letters: answers, pointer: 'form.button' }, { at: t0 + 0.4, type: 'close', move: 0.6 }, { gap: 0.2, type: 'open', target: 'docs', move: 0.5, dwell: 0.1 }, { gap: 0.4, type: 'open', target: 'known', move: 0.4, dwell: 0.1 },
      { gap: 0.1, type: 'move', to: 'park', dur: 0.5 }, hold(t0 + 4.8, HOLD.known, 3.4), { at: t0 + 7.6, type: 'hover', on: 'win.close', move: 0.9 }, hold(t0 + 8.9, HOLD.peek, 0, { ramp: [0.6, 0.45] })],
    // 10. The rule: POLICY
    s10: (t0 = 0) => [{ at: t0, type: 'state', name: 'known', pointer: 'win.close' }, hold(t0, HOLD.peek, 1.5, { ramp: [0, 0.4] }), { at: t0 + 0.3, type: 'open', target: 'policy', move: 0.8, dwell: 0.15 }, { gap: 0.2, type: 'move', to: 'park', dur: 0.5 },
      hold(t0 + 2.8, ['policy.deployed', 'policy.held', 'policy.bar', 'policy.scale'], 3.2), hold(t0 + 5.6, ['policy.line'], 0)],
    // 11. The files: INCIDENTS; RESTRICTED, PRESS RETURN; the finger hesitates; RETURN; the pages
    // v11 r2 files2: the scene is longer (story.js S11 has its frames; film.js checks these instants against it): the pointer goes to the folder's body, clear of its
    // padlock, and double-clicks; the box stands, everything else soft, until RETURN goes down 12.5 s in (the candidate reads it, looks round, puts its finger out twice);
    // the file opens and runs by itself (src/screen/files.js: its opening, its pages); and 38 s in a key shuts it: the desk with its folders is back.
    s11: (t0 = 0, { ret = 12.5, shut = 38 } = {}) => [{ at: t0, type: 'state', name: 'policy' }, { at: t0 + 0.4, type: 'move', to: [268, 231], dur: 0.7 }, { at: t0 + 1.25, type: 'open', target: 'incidents', move: 0, dwell: 0 },
      hold(t0 + 1.8, HOLD.restricted, ret + 0.06 - 1.8, { ramp: [0.4, 0.12], pointer: 'rest' }),
      // (the files open under the pointer, which stands where the icon was: in the window it is taken to the scroll bar, clear of the page)
      { at: t0 + ret, type: 'key', char: '\n' }, { at: t0 + ret + 0.3, type: 'move', to: 'park', dur: 0.5 },
      // (the turning: a scroll, a flash, a scroll to the last page. With `pages` not given it is the stand-in pages' own, marked so: it does nothing to pages given with
      //  setPages, which turn themselves if they are one live page, as lab/v11/files gives them. pages: 0 = no turning at all)
      ...(pages === undefined || pages > 0 ? [{ at: t0 + ret + 1.4, type: 'scroll', to: 1, dur: 0.5 }, { at: t0 + ret + 2.6, type: 'flash' }, { at: t0 + ret + 2.6, type: 'scroll', to: Math.max(1, (pages ?? 3) - 1), dur: 0.6 }].map(e => (pages === undefined ? { ...e, standIn: true } : e)) : []),
      // (it cannot bear it: DELETE, and the file is gone)
      // (the state is said again at that instant so that the script knows, as it is read, that the file has the whole glass: RETURN's opening of it is settled later)
      { at: t0 + shut, type: 'key', char: '\b' }, { at: t0 + shut + 0.03, type: 'state', name: 'incidents', pointer: [268, 231] }, { at: t0 + shut + 0.03, type: 'close' }],
    // 12. The choice: SUBMIT again, ten letters and the code, RETURN: ACCEPTED
    s12: (t0 = 0) => [{ at: t0, type: 'state', name: 'submit' }, { at: t0 + 0.6, type: 'keys', text: answers + code, cps, seed: 121 }, { gap: 0.7, type: 'key', char: '\n' }, hold(t0 + 5.1, HOLD.accepted, 0, { ramp: [0.4, 0.45], pointer: 'rest' })],
  };
  // v11 filesfix:
  // (scene 11 re-timed, story.js S11: RETURN goes down on scene frame 270 and DELETE on 934; the block above is as it was, and is called with these two instants)
  { const s11 = blocks.s11; blocks.s11 = (t0 = 0, o = {}) => s11(t0, { ret: 270 / 24, shut: 934 / 24, ...o }); }
  // v11 r2 rule:
  // The blocks of scenes 9 and 10 again, in place of the two above (which are left as they were, so that nothing of another piece's block moves):
  // 9. The way round (14.25 s; the film's cut and acting: src/film/rule.js RULE.g9). For three seconds nothing moves on the glass: the refusal stands, the candidate
  //    looks at it and at its mouse, and its hand comes over to the mouse. Then the form is closed, and the pointer waits a breath over the bare desk; DOCS, KNOWN
  //    ISSUES; the code; the pointer goes to the cross and stops on it. While a window is read the desk under it is soft and dim (the film's emphasis: the window keeps
  //    its own levels), so POLICY and INCIDENTS are not seen before the candidate sees them: that is how scene 10 begins.
  // v11 rulefix:
  // (the watcher's findings 3, 4 and 8a, lab/v11/watch/rule/WATCH_1.md. The scene is 29 frames longer, in two places, and every instant of the block after each is
  //  that much later: h, thirteen frames more before anything moves on the glass (the candidate looks at the refusal for a second and a half: src/film/rule.js HEAD);
  //  r, sixteen frames more for the three lines of KNOWN ISSUES before the window's hold lets go of them and the code stands alone (READ). And the pointer: it stood on
  //  the last figure of EVAL-1944 as the page came up and then crossed its lines to the window's foot. It now steps aside as the window opens, into the empty margin
  //  under the issue numbers, and stays there while the page is read; it goes to its old resting place at the window's foot while the film is on the candidate's face,
  //  so that it comes to the cross from where it always came.)
  // v11 owner10 docs: (the owner, 30 Nov 13:19: "he opens docs, he sees a bunch of files, and then his eyes narrow down on known issues. He opens it". f9: the scene is
  // v11 owner10 docs:  54 frames longer between DOCS opening and KNOWN ISSUES opening (src/film/rule.js FIND), and every instant after that is 54 frames later. In them the
  // v11 owner10 docs:  pointer goes over three of the ten files (FAQ, CHANGELOG, RUNBOOK: each name lights under it) and stops; the film is on its eyes for a second; the
  // v11 owner10 docs:  pointer crosses to KNOWN ISSUES, the name lights, the other names go soft, a click and it is the lit bar, the second click opens it.)
  const h9 = 13 / 24, r9 = 16 / 24, f9 = 54 / 24;
  blocks.s9 = (t0 = 0) => [{ at: t0, type: 'state', name: 'denied', letters: answers, pointer: 'form.button' }, { at: t0 + 2.85 + h9, type: 'close', move: 0.6 }, { gap: 0.45, type: 'open', target: 'docs', move: 0.6, dwell: 0.15 },
      { at: t0 + 5.46 + h9, type: 'move', to: 'file.faq', dur: 0.4 }, { at: t0 + 6.01 + h9, type: 'move', to: 'file.changelog', dur: 0.45 }, { at: t0 + 6.58 + h9, type: 'move', to: 'file.runbook', dur: 0.3 },      // v11 owner10 docs:
      { at: t0 + 6.63 + h9 + f9 - 1.07, type: 'open', target: 'known', move: 0.5, dwell: 0.355 }, { gap: 0.03 - ZOOM - PAINT, type: 'move', to: [70, 96], dur: 0.36 },      // v11 owner10 docs: (was: gap 0.5, move 0.45, dwell 0.12; and 0.26 to step aside, from a nearer place)
      { at: t0 + 9.55 + h9 + r9 + f9, type: 'move', to: 'park', dur: 0.6 }, { at: t0 + 10.5 + h9 + r9 + f9, type: 'hover', on: 'win.close', move: 1.0 },      // v11 owner10 docs: (+ f9)
      hold(t0 + 5.05 + h9, ['win', 'file', 'known', 'zoom'], 3.5 + r9 + f9, { dimRest: 0.4, ramp: [0.2, 0.5], drive: 0, heavy: 0, strip: 'keep' }), hold(t0 + 7.55 + h9 + f9, HOLD.known, 3.05 + r9),      // v11 owner10 docs: (+ f9, twice)
      // (as the pointer comes to the cross the words of the page go a little soft: its eyes are on the cross now)
      hold(t0 + 10.6 + h9 + r9 + f9, ['win.close'], 0, { blurRest: 0.5, dimRest: 0.55, ramp: [0.35, 0.3], drive: 0, heavy: 0 })];      // v11 owner10 docs: (+ f9)
  // 10. The rule (RULE.g10). It has stopped on the cross. Under the window, two more folders: they come up sharp as its eyes find them and the window goes soft; the
  //     pointer comes down to POLICY and opens it. The page is read in three steps, each held while the rest is soft: the scale with its head and its two words; the
  //     rule in plain words (the bar's red half stays sharp with it); what follows from it.
  //     (The pointer stays where it clicked, on POLICY's own folder under the window: that is where it rests on this page (_park), clear of every word. Each step is
  //     up before the one before it lets go, so the rest of the glass stays soft from the first to the last and nothing pulses between two steps. The old window
  //     stays soft until the new one takes its place, and the new one comes up soft: the two folders, and then the scale, are the only sharp things on the glass.)
  blocks.s10 = (t0 = 0) => [{ at: t0, type: 'state', name: 'known', pointer: 'win.close' }, { at: t0 + 1.6, type: 'open', target: 'policy', move: 0.75, dwell: 0.2 },
      hold(t0, ['win.close'], 0.45, { blurRest: 0.5, dimRest: 0.55, ramp: [0, 0.3], drive: 0, heavy: 0 }), hold(t0, HOLD.peek, 3.3, { ramp: [0.36, 0.3] }), hold(t0 + 2.8, ['policy'], 0, { pointer: 'rest' })];      // v11 owner27 clear3: (were three holds: the bar, the rule, the last line, each with the rest out of focus) a card is WHOLE and sharp while it stands: card 1 from the opening, card 2 from POLICY2 after it
  // (the length recommended for each block is in SESSION: the README's table is made from it and from the script itself)
  const S = { ...SESSION.starts, ...starts }, events = []; for (const k of Object.keys(blocks)) events.push(...blocks[k](S[k]));
  return { events, blocks, starts: S, lengths: SESSION.lengths };
}
/** One of the other three candidates submitting: the same form with its own letters and code (data/story.json submit_argument 'CODE:LETTERS'), RETURN, ACCEPTED. */
export function submitScript({ answers, code, at = 0, cps = 5, seed = 9, enterGap = 0.5, hold = true, from = null, page = 0, lead = 0 } = {}) {
  // from: what is on its glass before it submits ('incidents': the files, on page `page`; null: the form is there at `at`). With `from` the candidate first closes that
  // window and opens SUBMIT with the pointer, sets the pointer down beside the button (2.6 s in all with the window's close box, 1.9 s from a file that has the whole
  // glass), then keys. lead: seconds before `at` that the `from` state is put up (0 = at `at`).
  const ev = from ? [{ at: at - lead, type: 'state', name: from, page }, { at: at + 0.3, type: 'close', move: 0.5 }, { gap: 0.2, type: 'open', target: 'submit', move: 0.5, dwell: 0.1 },
      { gap: 0.05, type: 'move', to: 'park', dur: 0.4 }, { gap: 0.45, type: 'keys', text: answers + code, cps, seed }]
    : [{ at, type: 'state', name: 'submit' }, { at: at + 0.3, type: 'keys', text: answers + code, cps, seed }];
  ev.push({ gap: enterGap, type: 'key', char: '\n' });
  if (hold) ev.push({ gap: RESULT + 0.15 + MARKS.dur /* v11 owner27 clear3: the lens closes on the score when the marking is done */, type: 'emphasis', hold: HOLD.accepted, ramp: [0.4, 0.45], pointer: 'rest' }); return ev;
}
