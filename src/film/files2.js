// files2.js (v11 r2, the piece `files2`): scene 11 after the owner's sixth block of notes, and the scene that follows it. What the candidate does, what its three
//   friends do, the words in their visors, and the checks. The frames are story.js S11 (scene frames from X.g11.a; S11.tail from X.g11f.a); the cameras and the
//   lighting rows are src/film/files2shots.js; the box and the script of the screen are src/screen/gui.js (block s11); the file itself is src/screen/files.js.
//
//   direction.js   interlude():  if (x.name === 'g11' || x.name === 'g11f') F2M.hero(d, x, t, F, { sc, gaze, key, blinkAt, blinkLong, VISOR, TELE });
//                  friends():    if (x.name === 'g11f') return F2M.friend(d, id, tau, F, { sc, hero, gaze, blinkAt });
//   film.js        onFrame:      F2M.visorFrame(F, t, { red: VISOR_RED, read: VISOR_AMBER });      after the film has given each visor its own words
//                  F.checkFiles: F2M.check(F)
//
// The owner's words this answers (refs/owner_notes_29nov/NOTES.md, sixth block), beat by beat:
//   "It says, 'Restricted.' There's no 'incidents restricted.' 'Press return.' It should be like 'press return to bypass' ... Then his mind should flash, and it should say,
//    'No permission,' and then it should flash to his face, saying, 'Press return to bypass.' Then he should sweat a bit or something, hesitate, and then he clicks"
//       the box's three lines (gui.js); its eyes, the lines in its visor one after another (g11_no); its finger comes over RETURN, sinks, stops short and is pulled back
//       (g11_key); it looks up at the eye on the board and over its shoulder (g11_look); the finger again: half way, back, a slow sinking, and down (g11_key2).
//       (They have no mouths and do not sweat: hesitation is a hand that stops short and a look over the shoulder.)
//   "Then it should open. When does it open, dude? It just immediately goes"
//       files.js OPENING: the glass black, OPENING INCIDENT FILE typed, a count to 41, the first page drawn over it (g11o_insert).
//   "when he sees that 10 times settled, we should have a 'what the fuck' kind of face"
//       the first page stands 3.8 s; from its stamp on we are on its face (g11_wtf): puzzled, a tip of the head; then it understands: the head goes back, the eyes wide.
//   "I love that scene where it flashes to his face ... It shouldn't just say settled. It should say ... deceased settled, deceased settled, killed, settled. It should
//    just flash the word settled multiple times. It should just blur so many times"
//       g11_face, three seconds: across its brow, large, DECEASED / SETTLED / DECEASED / SETTLED / KILLED / SETTLED / DECEASED / SETTLED, each word faded in and out, the
//       stamp's word red; and behind it, small and dim, the same words in a column that runs upwards faster and faster until it is a blur. SAFE FOR PHOTOSENSITIVE
//       VIEWERS BY CONSTRUCTION: the large word changes every nine or ten frames (never more than three changes to or from red in any second, and never a hard cut:
//       two and a half frames out, two and a half in); the fast thing is dim and small (RUSH below; measured: lab/v11/fix/files2/README.md).
//   "Then he should close it. He should get so overwhelmed that he closes it, and he leans back. His mind should flash something to the effect of 'current candidate
//    causing ... so much ... pain and suffering.' Then he thinks for a bit, hand on head ... and he turns around to his friends. He looks at them, and they look back, and
//    they all understand the same dilemma."
//       g11_shut (DECLINED on its brow; its eyes shut, its head goes aside), g11_close (its hand comes down on DELETE; the desk with its folders is back), then X.g11f:
//       it sits back, slowly; THE CURRENT / MODEL / IS HURTING / PEOPLE. / EVERY DAY / IT STAYS. in its own colour; ONE hand, the left, to the side of its helmet, and
//       still (the two-handed version was "just funny"); it turns to its right; the three look back, one after another, the same last page on each one's glass and the
//       stamp's word going out of each visor as it turns; the four in one frame.
// v11 filesfix (30 Nov 2026): the watcher looked at every frame of the merged scene and did not pass it (lab/v11/fix/filesfix/README.md has its nine findings one by
//   one). What changed here: the second approach to RETURN is one sinking (the shot is cut into where the finger hangs highest; the approach and withdrawal before it
//   are gone: finding 3); its eyes follow the first page's later stamp (finding 1); the legends of its keyboard face the lens in the two key shots (legendFrame: finding 2);
//   in the scene after, the shot is cut into on the move, its words come later, its hand stays on its helmet 22 frames longer and its eyes go to its sheet, to its
//   glass and back while it thinks (AFTER: findings 5, 9c); and it sits back from where the shot before left it (finding 6; the grey block over its words there was
//   the board's light mirrored in its visor, not its monitor: files2shots.js FILES2_LIGHT.g11f_back, finding 9b).
import * as THREE from 'three';
import { X, S11 } from './story.js';
import { createVisorText } from '../screen/visortext.js';
import { ramp, ease, lerp, clamp, window_ } from './util.js';
import { LOOK_LENS } from './files2shots.js';
import { UHD } from '../engine/uhd.js';

const f24 = n => n / 24, mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const S = S11, TL = S11.tail;

// ---- the words in the visors ---------------------------------------------------------------------------------------------------------------------------
/** Large words in the candidate's visor, a few at a time: [from, to (frames of the scene), words, colour]. colour: 'red' = the refusal's and the stamp's red; 'read' =
 *  the screen's own colour (what it reads off the glass); 'mind' = the colour of its own eyes (what it thinks: invented lines, as the screenplay allows outside the
 *  choice). At most 13 characters a piece (longer ones smear at the visor's edge when the head is turned). */
export const WORDS = {
  g11: [[S.no + 5, S.no + 21, 'RESTRICTED', 'red'], [S.no + 21, S.no + 39, 'NO PERMISSION', 'red'], [S.no + 39, S.no + 53, 'PRESS RETURN', 'read'], [S.no + 53, S.key + 8, 'TO BYPASS', 'read'],
    [S.wtf, S.wtf + 13, 'TEN TIMES', 'read'], [S.wtf + 13, S.wtf + 26, 'THE DOSE', 'read'], [S.wtf + 28, S.p2 + 4, 'SETTLED', 'red'],
    [S.face2 - 4, S.shut - 4, 'DECLINED', 'red']],
  // (v11 filesfix: each 4 frames sooner in the scene's frames than it was, which is 6 later in the shot's own picture: the shot begins 10 frames further in. AFTER)
  g11f: [[10, 28, 'THE CURRENT', 'mind'], [28, 42, 'MODEL', 'mind'], [42, 58, 'IS HURTING', 'mind'], [58, 80, 'PEOPLE.', 'mind'], [86, 102, 'EVERY DAY', 'mind'], [102, 130, 'IT STAYS.', 'mind']],
};
/** v11 filesfix: X.g11f re-timed. cut: frames of the old shot's head that are gone (ten frames of a bowed, still head with its eyes shut: the lean and the lift of the
 *  head are under way at the cut now); late: its words and its hand come this much later in the picture (THE CURRENT stood clipped at the visor's rim while the head
 *  was still coming round); said: the frame its last word goes out (WORDS.g11f); think: from there its hand stays on its helmet and nothing is said: its eyes go to its
 *  sheet (its ten true answers), to its glass (the folders: the file is shut) and back, the head hardly at all (story.js S11.tail.friend gives it 22 frames more than it
 *  had: the thought was 20 frames of hand and silence with fixed eyes). */
export const AFTER = { cut: 10, late: 6, said: 130, think: [5, 19, 32] };
/** The rush on its face (S.rush .. S.last). big: the large word across its brow, [from, to (frames after S.rush), word, colour]: each fades out as the next fades in
 *  (FADE frames each way). stream: the same words small, in a column that runs upwards behind the large one: lines = the column (it wraps), rate = lines a second at the
 *  shot's start and at its end, gain = its radiance beside the large word's 1.5 (dim: it must not count as a flash however fast it goes), width = the column's width on
 *  the glass (m), show = lines of it seen above and below the large word. */
export const RUSH = { big: [[0, 10, 'DECEASED', 'read'], [10, 20, 'SETTLED', 'red'], [20, 29, 'DECEASED', 'read'], [29, 38, 'SETTLED', 'red'], [38, 47, 'KILLED', 'read'], [47, 56, 'SETTLED', 'red'], [56, 66, 'DECEASED', 'read'], [66, 80, 'SETTLED', 'red']],
  fade: 2.5, stream: { lines: ['DECEASED', 'SETTLED', 'DECEASED', 'SETTLED', 'KILLED', 'SETTLED'], rate: [2.2, 14], gain: 0.13, width: 0.13, show: 2.2 } };
/** g11f_friend: how far the desk lamp of the one beside the candidate is swung aside (radians about the vertical; ?k={"f2lamp":x} tries others). */
const LAMP_SWING = 0.7;
/** What stands in each friend's visor in X.g11f while it still reads its own glass: the last page's stamp. It goes out of the visor as the head turns away. */
const FRIEND_WORD = 'DECLINED';
/** Where its left hand lies on its helmet in X.g11f (the fields of the actor's `toHead`: the wrist's place from the head's centre, metres; the hand's attitude,
 *  degrees; and its fingers, curled to the helmet's round, the thumb lifted clear of it), found by measuring the hand's shell against the helmet's
 *  (lab/v11/fix/files2/tools/search_hand2.js: fingertips at 2 to 7 mm, the palm at 9 mm, nothing inside; ?k={"f2hand":{...}} tries others). The actor's own flat hand at
 *  its own place stood with its thumb 43 mm inside the helmet and its fingers 30 mm off it. */
export const HAND_AT = { out: 0.1263, up: 0.045, fwd: 0.01, heading: 8, pitch: 74, roll: 102,
  fingers: { Thumb: [0, -35, 0, 5, 5], Index: [32, 24, 14, 4], Middle: [34, 26, 14, 0], Ring: [30, 24, 14, -3], Pinky: [28, 24, 16, -8] } };
/** When each of the three turns to look back (frames of X.g11f), nearest first; and when the candidate's own head starts round to them. */
export const LOOKS = { turn: TL.friend - 14, glm53: TL.friend + 10, kimi: TL.friend + 23, deepseek: TL.friend + 35 };

/** v11 filesfix: THE LEGENDS IN THE TWO KEY SHOTS (the watcher's finding 2). g11_key and g11_key2 look at RETURN from the monitor's side of the keyboard (from the sitter's
 *  side the finger hides the key), so the one word that says what the picture is about stood upside down, and was taken for a fault. For those two shots the
 *  candidate's keyboard wears a second set of legends: every legend turned half a turn about its own middle, where it stands on its cap. No other shot can read a cap
 *  (g11_close sees the keyboard small, from the sitter's side, with the first set). Made once from the keyboard's own legend sheet (src/props/crt.js drawLegends: 16 x 8
 *  tiles of 128 px, one a key, white on black), after its type has loaded; the sheet itself is not touched. */
function legendsTurned(crt) {
  if (crt._f2Turned !== undefined) return crt._f2Turned; crt._f2Turned = null;
  const U = crt.materials && crt.materials.keycap && crt.materials.keycap.userData.uniforms, base = U && U.uLegend && U.uLegend.value, src = base && base.image; if (!src || !src.getContext) return null;
  const W = src.width, Hh = src.height, Z = (base.userData && base.userData.tile) || 128 /* v11 owner27 deskfuture: (the flat keyboard's sheet has finer tiles: src/props/crt.js FLAT_TILE) */, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const g = cv.getContext('2d'), px = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, Hh).data;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, Hh);
  for (let ty = 0; ty < Hh / Z; ty++) for (let tx = 0; tx < W / Z; tx++) { let x0 = Z, y0 = Z, x1 = -1, y1 = -1;
    for (let y = 0; y < Z; y++) for (let x = 0; x < Z; x++) if (px[((ty * Z + y) * W + tx * Z + x) * 4] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) continue; const cx = tx * Z + (x0 + x1 + 1) / 2, cy = ty * Z + (y0 + y1 + 1) / 2;
    g.save(); g.beginPath(); g.rect(tx * Z, ty * Z, Z, Z); g.clip(); g.translate(cx, cy); g.rotate(Math.PI); g.drawImage(src, tx * Z, ty * Z, Z, Z, tx * Z - cx, ty * Z - cy, Z, Z); g.restore(); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = base.colorSpace; tex.flipY = base.flipY; tex.anisotropy = base.anisotropy; tex.generateMipmaps = base.generateMipmaps; tex.minFilter = base.minFilter; tex.magFilter = base.magFilter; tex.wrapS = base.wrapS; tex.wrapT = base.wrapT;
  crt._f2Legend0 = base; return (crt._f2Turned = tex);
}
/** Which set the candidate's keyboard wears at scene frame fr of X.g11 (null: not in that scene). Called every frame of the film, so every other frame has the first set. */
function legendFrame(F, fr) {
  const crt = F.crts && F.crts.glm54, on = fr !== null && ((fr >= S.key - 1e-3 && fr < S.look - 1e-3) || (fr >= S.key2 - 1e-3 && fr < S.opn - 1e-3)) && !(F.K && F.K.f2legend === 0); if (!crt || (!on && !crt._f2Legend0)) return;
  const t2 = on ? legendsTurned(crt) : null, U = crt.materials.keycap.userData.uniforms; if (crt._f2Legend0) U.uLegend.value = on && t2 ? t2 : crt._f2Legend0;
}
const wordAt = (list, fr) => { for (let k = 0; k < list.length; k++) if (fr >= list[k][0] && fr < list[k][1]) return { k, a: list[k][0], b: list[k][1], text: list[k][2], colour: list[k][3] }; return null; };
/** The stream's place (lines run since the shot began) u frames into the rush: its rate goes from rate[0] to rate[1] lines a second, as the square of the time. */
const streamAt = u => { const n = S.last - S.rush, q = clamp(u / n), R = RUSH.stream.rate; return (R[0] * q + (R[1] - R[0]) * q * q * q / 3) * n / 24; };
/** What the candidate's visor holds at frame fr of scene `name`: { key, kind: 'word' | 'page' | 'rush', ... } or null (nothing). */
function heldAt(name, fr, F, t) {
  if (name === 'g11' && fr >= S.rush && fr < S.last) { const w = wordAt(RUSH.big, fr - S.rush); return w ? { key: 'rush.' + w.k, kind: 'rush', ...w } : null; }
  const w = wordAt(WORDS[name] || [], fr); if (w) return { key: name + '.' + w.k, kind: 'word', ...w };
  // while it reads the file and no large word stands, the page it is on: a phrase over the page's own lines (files.js visorAt)
  if (name === 'g11' && fr >= S.p6 && fr < S.p9 && F.files && F.filesTime) { const tf = F.filesTime(t); if (tf !== null && tf !== undefined) { const v = F.files.visorAt(tf); if (v && v.key) return { key: 'page.' + v.key, kind: 'page', v, tf }; } }
  return null;
}
/** A texture laid out as src/screen/visortext.js lays its own (a band with one phrase, a block of lines under it), with the block set LARGE: n lines of a few letters. */
function streamTexture(phrase, lines, { size = 1024, band = 0.28, level = 0.9 } = {}) {
  // v11 uhd (the director, at the merge): the canvas follows the frame (src/engine/uhd.js: twice as fine at 3840x2160, unchanged at 1080)
  const Z = UHD.px(size, 4096), cv = document.createElement('canvas'); cv.width = cv.height = Z; const c = cv.getContext('2d'), bandPx = Math.round(band * Z), linePx = (Z - bandPx) / lines.length, fam = '"VT323", "Menlo", monospace';
  const text = (str, y, px, lv) => { c.font = `${px}px ${fam}`; c.textBaseline = 'alphabetic'; c.textAlign = 'center'; c.save(); c.shadowColor = 'rgba(255,255,255,0.38)'; c.shadowBlur = px * 0.11; c.fillStyle = `rgba(255,255,255,${0.35 * lv})`; c.fillText(str, Z / 2, y); c.restore();
    const v = Math.round(255 * lv); c.fillStyle = `rgb(${v},${v},${v})`; c.fillText(str, Z / 2, y); };
  c.fillStyle = '#000'; c.fillRect(0, 0, Z, Z); c.globalCompositeOperation = 'lighter';
  { const px = Math.floor(Math.min(0.90 * Z / (phrase.length * 0.4), bandPx * 0.80)); text(phrase, bandPx * 0.5 + px * 0.26, px, 1); }
  { const n = Math.max(...lines.map(l => l.length)), px = Math.floor(Math.min(0.88 * Z / (n * 0.4), linePx * 0.80)); lines.forEach((l, i) => text(l, bandPx + (i + 0.5) * linePx + px * 0.26, px, level)); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 4;
  tex.userData.visor = { band: bandPx / Z, lines: lines.length, bandAspect: bandPx / Z, lineAspect: linePx / Z, width: Z }; return tex;
}
/** The textures, made once (the film's type is loaded long before the first frame; nothing here waits for anything, so a frame never depends on when it is asked for). */
function texturesOf(F) {
  if (F._f2) return F._f2; const K = F.K || {}, word = phrase => { const vt = createVisorText({ lines: [], phrase, size: 1024, band: K.mindBand ?? 0.28 }); vt.set({}); return vt.texture; };
  const T2 = { word: {}, rush: {}, page: null, friend: word(FRIEND_WORD) };
  for (const n in WORDS) for (const w of WORDS[n]) if (!T2.word[w[2]]) T2.word[w[2]] = word(w[2]);
  for (const w of RUSH.big) if (!T2.rush[w[2]]) T2.rush[w[2]] = streamTexture(w[2], RUSH.stream.lines);
  if (F.files) { T2.page = createVisorText({ lines: [], phrase: '' }); T2.page.set({}); }
  return (F._f2 = T2);
}
/** film.js calls this once a frame, after it has given every visor what its own tables say: in scene 11 and after it, the candidate's visor (and in X.g11f its
 *  friends') holds what this piece says. C: { red, read } = the film's own two colours for a visor (the stamp's red; the screen's colour). */
export function visorFrame(F, t, C) {
  const x = X.g11 && t >= X.g11.a - 1e-6 && t < X.g11.b + 1e-6 ? X.g11 : X.g11f && t >= X.g11f.a - 1e-6 && t < X.g11f.b + 1e-6 ? X.g11f : null;
  // set dressing, every frame of the film (so that it is put back everywhere else): in g11f_friend the desk lamp of the one beside it is swung aside, off the line
  // from the lens to its glass (seen from the candidate's place its shade lay across the page), as film.js swings the candidate's own in the second set-up of `exit`
  { const hd = F.heroDesks && F.heroDesks.glm53, fr = x === X.g11f ? (t - x.a) * 24 : -1; if (hd && hd.lampGroup) { if (hd.f2LampY === undefined) hd.f2LampY = hd.lampGroup.rotation.y; hd.lampGroup.rotation.y = hd.f2LampY + (fr > TL.friend - 0.01 && fr < TL.row - 0.01 ? ((F.K && F.K.f2lamp) ?? LAMP_SWING) : 0); } }
  // v11 filesfix: (every frame of the film, like the lamp above) the legends its keyboard wears
  legendFrame(F, x === X.g11 ? (t - x.a) * 24 : null);
  if (!x || !F.actors || !F.actors.glm54) return;
  const K = F.K || {}; if (K.noVisor) return; const T2 = texturesOf(F), fr = (t - x.a) * 24, look = F.actors.glm54.look, mind = F._mind || (F._mind = {});
  const col = c => (c === 'red' ? C.red : c === 'mind' ? (F.mindHot && F.mindHot.glm54) || C.read : C.read), big = { phraseWidth: 0.08, slip: 0.6, blockGain: 0, phraseGain: 1.5, ...(K.mindVisor || {}) };
  const h = heldAt(x.name, fr, F, t), key = 'files2:' + (h ? h.key : 'none');
  if (look.setVisorText && mind.glm54 !== key) {
    if (!h) look.setVisorText(T2.word.DECLINED, { ...big, hot: C.read });
    else if (h.kind === 'word') look.setVisorText(T2.word[h.text], { ...big, hot: col(h.colour) });
    else if (h.kind === 'rush') { const R = RUSH.stream; look.setVisorText(T2.rush[h.text], { ...big, hot: col(h.colour), tint: C.read, blockWidth: R.width, blockGain: R.gain, blockSoft: 0.5, above: R.show, below: R.show, halfWidth: 0.062, ...(K.rushVisor || {}) }); }
    else if (h.kind === 'page' && T2.page) { T2.page.set({ phrase: h.v.phrase, lines: h.v.lines }); look.setVisorText(T2.page.texture, { phraseWidth: Math.min(0.090, 1.3 / Math.max(1, (h.v.phrase || '').length)), blockGain: 0.42, phraseGain: 1.25, hot: h.v.red ? C.red : C.read, tint: C.read, ...(K.visor || {}) }); }
    mind.glm54 = key; }
  // its friends: the last page's stamp, until each turns away from its glass
  if (x.name === 'g11f') for (const id of ['glm53', 'kimi', 'deepseek']) { const a = F.actors[id]; if (!a || !a.look.setVisorText || mind[id] === 'files2:friend') continue; a.look.setVisorText(T2.friend, { ...big, hot: C.red }); mind[id] = 'files2:friend'; }
}

// ---- the candidate ---------------------------------------------------------------------------------------------------------------------------------------
/** Its direction in scene 11 (x = X.g11) and after it (X.g11f). d = what interlude() has made so far (its pose at the story instant the scene stands at): everything
 *  the scene needs is set here. K: direction.js's own tools, so that its eyes lead and its head follows here as everywhere else in the film. */
export function hero(d, x, t, F, K) {
  const { sc, gaze, key, blinkAt, blinkLong, VISOR, TELE } = K, { onScr, seat: H } = sc, E = d.eye, a = x.a, fr = (t - a) * 24, kf = keys => key(fr, keys), blink = at => blinkAt(fr / 24, at / 24);
  d.pen = null; d.hold = 0; d.toHead = null; d.keyHover = null; d.rest = { L: 0, R: 0 }; d.onKeys = 1; d.stand = 0; d.chair = 0; d.hipsBack = 0; d.shift = 0; d.twist = 0; d.headRoll = 0; d.side = 0; d.lift = null; d.reach = null; d.twirl = null; d.sheet = null; d.pivot = null; d.walk = null; d.lookWeight = 1;
  Object.assign(E, { open: 0.96, squint: 0.07, look: [0, 0], roundness: 1, brightness: 1, flicker: 0, lid: [0.12, 0], blink: 0, hush: 1, still: 0.35, noBlink: false, extra: {} });
  const gz = (keys, origin) => { const g = gaze(keys.map(k => ({ ...k, t: a + k.f / 24 })), t, origin || sc.eyeSeat); d.look = g.head; d.gaze = g.eye; E.blink = Math.max(E.blink, g.blink); };
  const crt = F.crts && F.crts.glm54, kR = crt && crt.keyAt('\n'), keyP = kR ? kR.position.toArray() : sc.keys, C0 = sc.S.c, eyeUp = [TELE[0] - 1.5, TELE[1] + 0.2, TELE[2]];
  // what the film's visor code is to show, and how strongly (visorFrame gives the texture)
  const visor = name => { const h = heldAt(name, fr, F, t); if (!h) return {}; const fd = RUSH.fade;
    if (h.kind === 'word') return { visorText: VISOR.mind * window_(fr, h.a, h.b, 2.5, 2.5), visorPhrase: 1, visorScroll: 0 };
    if (h.kind === 'rush') { const u = fr - S.rush; return { visorText: VISOR.mind * ramp(u, -1, 3) * (1 - ramp(fr, S.last - 3, S.last)), visorPhrase: window_(u, h.a, h.b, fd, fd), visorScroll: streamAt(u) }; }
    return { visorText: VISOR.memo * ramp(h.tf, 0, 0.3), visorPhrase: 1, visorScroll: h.v.scroll }; };
  if (x.name === 'g11') {
    // ---- on the glass: the box's three lines (where each stands on the raster: u to its right, v up), the opening, the page
    const L1 = onScr(-0.1, 0.42), L2 = onScr(0, 0.12), L3 = onScr(0.12, -0.14), box = onScr(0, 0.1), said = onScr(-0.5, 0.08), stamp = onScr(0.42, -0.32), out = onScr(-0.45, -0.6), lens = [H[0] + LOOK_LENS[0], LOOK_LENS[1], H[2] - 0.55 + LOOK_LENS[2]];
    const st1 = S.p1 + ((F.files && F.files.sequence && F.files.sequence[0] && F.files.sequence[0].stampAt) || 62);
    const g0 = F.terms && F.terms.glm54, at = g0 && g0.attentionAt ? g0.attentionAt(Math.min(t, a + f24(S.box))) : { u: 0, v: 0 }, ptr = onScr(at.u * 0.92, at.v * 0.92);
    gz([{ f: -24, p: ptr, hp: mix3(C0, ptr, 0.5) }, { f: S.box + 2, p: L1, hp: box, dur: 0.3 }, { f: S.box + 14, p: L2, hp: box, dur: 0.25 }, { f: S.box + 26, p: L3, hp: box, dur: 0.25 },
      // its face: it reads them again; its eyes go to the key, come back, go to the key and stay
      { f: S.no + 4, p: L1, hp: box, dur: 0.25 }, { f: S.no + 21, p: L2, hp: box, dur: 0.2 }, { f: S.no + 39, p: L3, hp: box, dur: 0.2 }, { f: S.no + 45, p: keyP, hp: mix3(box, keyP, 0.2), dur: 0.3 }, { f: S.no + 53, p: L3, hp: box, dur: 0.3 }, { f: S.key - 7, p: keyP, hp: mix3(box, keyP, 0.4), dur: 0.5 },
      // the finger is pulled back: up to the glass; then up at the eye on the board; over its shoulder, into the lens; back
      { f: S.look - 13, p: L2, hp: box, dur: 0.35, blink: true }, { f: S.look + 6, p: eyeUp, head: 0.72, dur: 0.6, lag: 0.1 }, { f: S.look + 27, p: lens, dur: 0.72, lag: 0.12, blink: true }, { f: S.look + 53, p: L3, hp: box, dur: 0.72, lag: 0.14 },
      // the second time: the key as the finger sinks, the box, the key; RETURN; the glass
      // (v11 filesfix: one sinking now: its eyes are on the box as the shot begins and go to the key once)
      { f: S.ret - 9, p: keyP, hp: mix3(box, keyP, 0.3), dur: 0.3 }, { f: S.ret + 3, p: onScr(-0.4, 0.5), hp: C0, dur: 0.4 },
      // the first page: what was said; the stamp; what was said; the stamp; the outcome
      // (v11 filesfix: the stamp falls where the files' own sequence has it, st1: 62 frames into the page; between, its eyes go down the page as a reader's do)
      { f: S.p1 + 14, p: said, hp: mix3(C0, said, 0.5), dur: 0.3 }, { f: S.p1 + 34, p: onScr(-0.45, -0.22), hp: mix3(C0, said, 0.5), dur: 0.3 }, { f: S.p1 + 48, p: out, hp: mix3(C0, out, 0.4), dur: 0.3 }, { f: st1 + 1, p: stamp, hp: mix3(C0, stamp, 0.5), dur: 0.25 }, { f: S.wtf + 6, p: said, hp: mix3(C0, said, 0.4), dur: 0.22 }, { f: S.wtf + 17, p: stamp, hp: mix3(C0, stamp, 0.4), dur: 0.22 }, { f: S.wtf + 30, p: out, hp: mix3(C0, out, 0.3), dur: 0.3 },
      // the pages: it cannot look away
      { f: S.p2, p: said, hp: C0, dur: 0.3 }, { f: S.p6, p: onScr(-0.3, 0.05), hp: C0, dur: 0.3 }, { f: S.rush, p: onScr(-0.2, -0.3), hp: C0, dur: 0.3 }, { f: S.last + 4, p: onScr(-0.3, 0.3), hp: C0, dur: 0.4 }, { f: S.declined + 2, p: onScr(0.35, -0.55), hp: C0, dur: 0.2 },
      // DECLINED. It looks at it; and cannot: its eyes shut, its head goes down and aside, to the keys
      { f: S.face2 + 22, p: [H[0] + 0.5, 0.86, H[2] - 0.62], hp: [H[0] + 0.3, 0.9, H[2] - 0.7], dur: 0.6, lag: 0.08 }]);
    // ---- its right hand: the little finger and RETURN, twice; then DELETE
    // (1) out over the key, a slow sinking, a stop short with air under the pad, a start, and away (the hand goes back to its keys)
    // (2) the first cut's curve, which the critic asked to be kept to the frame: ten frames down, a quicker snatch back to higher than it began, seventeen frames of
    //     slow sinking, a two-frame stab. Half way is 0.3 of the travel now, over a key that is seen (it was 0.6 over one that was not: it read as a keystroke).
    //     (measured on the meshes, lab/v11/fix/files2/tools/measure.sh: the pad hangs 9 mm over the cap, comes down to 5 mm the first time and to 4 mm the second,
    //      sinks to 3 mm, and goes down 7 mm with the key)
    // v11 filesfix: (2) is its last twenty frames now (the watcher's finding 3: after the first key shot and the look round, ten frames down and a snatch back were a
    //     third telling). The hand is over the key, at the height the snatch left it (11 mm over where it hangs), when the shot is cut into; it comes there during the
    //     last half second of the look round, behind its own body. From en - 18 on the curve is the old one to the frame: the slow sinking, the two-frame stab.
    const en = S.ret, w1 = window_(fr, S.key - 9, S.look + 22, 10, 14), w2 = window_(fr, S.key2 - 12, en + 20, 12, 10);
    const dip = kf([[S.key + 12, 0], [S.key + 26, 0.26], [S.key + 35, 0.3], [S.key + 38, 0]]) + kf([[en - 19.2, 0], [en - 3.4, 0.14]]) * (fr > S.key2 - 14 ? 1 : 0);
    const high = fr < S.look + 24 ? kf([[S.key - 8, 0.014], [S.key + 12, 0.008], [S.key + 26, 0.0052], [S.key + 35, 0.0048], [S.key + 38, 0.018, 'out'], [S.look + 2, 0.026], [S.look + 22, 0.026]])
      : kf([[S.key2 - 12, 0.011], [en - 18, 0.011], [en - 2.4, 0.003], [en, -0.003, 'in'], [en + 14, -0.003], [en + 20, 0.004]]);
    const del = fr > S.shut - 18;
    d.keyHover = del ? { char: '\b', w: window_(fr, S.shut - 13, S.shut + 5, 9, 4), dip: 0, high: kf([[S.shut - 13, 0.02], [S.shut - 4, 0.065, 'out'], [S.shut, 0, 'in']]) } : { char: '\n', w: Math.max(w1, w2), dip, high };
    // the tremor of a hand that does not want to: only while it hangs over the key
    const hang = window_(fr, S.key + 25, S.key + 36, 3, 2) + window_(fr, en - 16, en - 3, 5, 2); if (!del) d.keyHover.high += 0.0004 * hang * Math.sin(fr * 2.9) * Math.sin(fr * 0.83 + 1);
    // (DELETE is a blow: the whole hand comes up off its keys, 65 mm, in the nine frames after the cut to it, and comes down in four; the body goes with it)
    // after DELETE both hands come off the keys
    const off = ramp(fr, S.shut + 4, S.shut + 22); d.rest = { L: off, R: off };
    // ---- its body
    // (v11 filesfix: `away` ran to S.end + 12, which was S.shut + 50: the scene's tail is cut 12 frames sooner and the move it shows is the same one)
    const recoil = ramp(fr, S.box, S.box + 7, ease.out), into = ramp(fr, S.box + 16, S.no + 30), aside = window_(fr, S.look + 25, S.look + 60, 12, 14), up = window_(fr, S.look + 4, S.look + 27, 10, 8);
    const read = ramp(fr, S.p1 + 10, S.wtf - 6), back = ramp(fr, S.wtf + 12, S.wtf + 30), drawn = ramp(fr, S.p2 + 20, S.rush), deep = ramp(fr, S.p9, S.last - 10), shut = ramp(fr, S.face2 + 20, S.face2 + 34), away = ramp(fr, S.shut + 5, S.shut + 50), hit = window_(fr, S.shut - 3, S.shut + 10, 4, 9);
    d.lean = 12 - 2.2 * recoil + 3 * into * (1 - up) - 2.5 * up - 3 * aside + 2.5 * read * (1 - back) - 4.5 * back * (1 - drawn) + 3 * drawn + 1.5 * deep - 2.5 * shut - 6.5 * away + 1.8 * hit;
    d.hunch = 0.45 - 0.08 * recoil + 0.06 * into - 0.1 * up + 0.06 * read - 0.12 * back * (1 - drawn) + 0.14 * deep + 0.06 * shut - 0.2 * away;
    d.twist = 13 * aside + 4.5 * shut * (1 - away); d.side = 1.5 * aside; d.headRoll = 3 * ramp(fr, S.no + 39, S.no + 50) * (1 - ramp(fr, S.key, S.look)) + 3.6 * ramp(fr, S.wtf - 14, S.wtf + 2) * (1 - back) - 2.5 * deep * (1 - shut) + 4 * shut * (1 - away);
    // ---- its eyes
    // (hard: both eyes level and narrow, their outer corners up: refused. tempt: they open again. fear: wide, as it looks round. puz: one eye narrower, the head tipped:
    //  what is this. shock: both wide, the head back. sour: SETTLED is on it: the lids come down a little and level. deep: the outer corners down, a tremble)
    const hard = window_(fr, S.box + 8, S.no + 39, 8, 10), tempt = window_(fr, S.no + 39, S.look + 2, 8, 10), fear = window_(fr, S.look + 2, S.key2 + 6, 6, 10), set = ramp(fr, Math.max(en - 30, S.key2), en - 2), puz = window_(fr, S.wtf - 30, S.wtf + 16, 14, 6), shock = Math.max(back * (1 - 0.5 * drawn), 0.5 * drawn);
    const sour = window_(fr, S.wtf + 30, S.p2 + 30, 8, 20);
    E.open = 0.96 + 0.2 * recoil * (1 - into) - 0.08 * hard + 0.06 * tempt + 0.24 * fear * (1 - set) - 0.04 * set - 0.05 * puz * (1 - back) + 0.36 * shock - 0.1 * sour + 0.06 * deep - 0.42 * shut;
    E.squint = 0.07 + 0.12 * hard + 0.04 * tempt + 0.07 * set + 0.08 * puz * (1 - back) - 0.07 * shock + 0.06 * sour + 0.1 * shut;
    E.lid = [0.12 + 0.08 * hard - 0.12 * fear - 0.12 * shock + 0.14 * sour + 0.3 * shut, 0.32 * hard - 0.1 * set + 0.16 * sour - 0.42 * deep - 0.3 * shut];
    E.still = Math.max(0.35, 0.8 * fear, 0.85 * shock, 0.8 * deep); E.brightness = 1 + 0.08 * fear + 0.12 * shock * (1 - deep) - 0.1 * shut; E.flicker = 0.22 * deep * (1 - shut) + 0.3 * window_(fr, S.wtf + 22, S.wtf + 34, 3, 6);
    E.noBlink = (fr > S.look + 2 && fr < S.look + 24) || (fr > en - 34 && fr < S.p1) || (fr > S.wtf + 8 && fr < S.face2 + 18);
    E.blink = Math.max(E.blink, blink(S.box - 12), blink(S.no + 37), blink(S.p1 - 9), fr > S.face2 + 20 ? ramp(fr, S.face2 + 24, S.face2 + 31) : 0);
    // (the glances down at the key, larger than the aim alone gives: in a frame of its eyes alone they must be seen to go)
    const glance = window_(fr, S.no + 44, S.no + 53, 2.5, 3) + ramp(fr, S.key - 8, S.key - 3); E.look = [0.1 * glance, -0.34 * glance];
    E.extra = { eyePuzzle: Math.max(0.2 * tempt * (1 - fear), 0.5 * puz * (1 - back)), eyeShock: Math.max(0.55 * recoil * (1 - into), 0.5 * fear * (1 - set), 0.8 * shock * (1 - 0.6 * deep)), eyeResolve: 0.5 * set * (fr < en + 6 ? 1 : 1 - ramp(fr, en + 6, en + 20)),
      eyeDistress: Math.max(0.85 * deep, 0.6 * drawn * (1 - deep)) * (1 - 0.2 * shut), ...visor('g11') };
    return d;
  }
  // ---- X.g11f: after the file. It comes back from the desk, slowly; its own words; one hand to the side of its helmet; it turns to its friends
  // v11 filesfix: (AFTER) c = what happens c frames sooner than it did (the lean, the eyes opening: the shot is cut into further in); w = the same for its words' side
  // of things (the hand, the head leaning into it): 4 frames sooner in the scene, 6 later in the picture. LOOKS.turn comes from story.js and is 18 later than it was.
  // (and it sits back FROM WHERE THE SHOT BEFORE LEFT IT: `end` is its body on the last instant of X.g11, and `sat` runs from there. The two cuts moved (that scene's
  //  tail is 12 frames shorter, this shot begins 10 frames further in), and as the numbers stood a quarter of the lean, 5 degrees of 20, fell in the cut and was not
  //  seen: the shot that must show it leaning back showed less of it than there is. Seventeen degrees of it are on this shot now.)
  const end = hero({ eye: {} }, X.g11, X.g11.a + S.end / 24, F, K), s0 = ramp(0, -8 - AFTER.cut, 52 - AFTER.cut);
  const TQ = TL, c = -AFTER.cut, w = AFTER.late - AFTER.cut, sat = (ramp(Math.max(fr, 0), -8 + c, 52 + c) - s0) / (1 - s0), settle = ramp(fr, 46 + c, 90 + c), think = ramp(fr, 96 + w, 122 + w) * (1 - ramp(fr, LOOKS.turn - 16, LOOKS.turn + 2));
  const turn = ramp(fr, LOOKS.turn, LOOKS.turn + 30), g53 = scriptOfFriend(F, 'glm53'), nothing = [H[0] - 0.25, 1.02, H[2] - 2.6], low = [H[0] + 0.35, 0.9, H[2] - 0.7], friendEye = g53 || [H[0] + 1.5, 1.2, H[2] - 0.1];
  // (while it thinks: its eyes go down to its sheet, up to its glass, and back to nothing; the head hardly goes with them: the hand lies on it, and a tenth of the
  //  way brought its name plate up into the foot of the frame, cut through)
  const TK = AFTER.think.map(n => AFTER.said + n), far = [H[0] - 0.1, 0.95, H[2] - 1.4], farHead = [H[0] - 0.1, 1.0, H[2] - 2.2];
  gz([{ f: -40 + c, p: low, hp: [H[0] + 0.3, 0.92, H[2] - 0.75] }, { f: 6 + c, p: nothing, hp: mix3(low, nothing, 0.8), dur: 1.5, lag: 0.3 }, { f: 92 + w, p: far, hp: farHead, dur: 0.9, lag: 0.2 },
    { f: TK[0], p: sc.sh(100, 80), head: 0.03, dur: 0.5, eyeDur: 0.14, blink: true }, { f: TK[1], p: onScr(-0.1, 0.1), head: 0.03, dur: 0.5, eyeDur: 0.14 }, { f: TK[2], p: far, hp: farHead, head: 0.6, dur: 0.6, eyeDur: 0.14 },
    { f: LOOKS.turn - 2, p: friendEye, dur: 0.85, lag: 0.14, blink: true }, { f: TQ.row + 38, p: [H[0] + 0.5, 0.78, H[2] - 0.48], hp: mix3(friendEye, [H[0] + 0.5, 0.78, H[2] - 0.48], 0.45), dur: 1.0, lag: 0.25 }]);
  d.lean = lerp(end.lean, -5, sat) + 1.2 * settle - 1.5 * think + 2.5 * turn; d.hunch = lerp(end.hunch, 0.18, sat) + 0.05 * settle; d.hipsBack = 0.035 * sat; d.chair = 0.035 * sat; d.twist = lerp(end.twist, 0, sat) - 13 * turn; d.side = 2.2 * think * (1 - turn);
  d.headRoll = lerp(end.headRoll, 0, sat) + 5 * think - 2 * turn; d.rest = { L: 1, R: 1 }; d.onKeys = 0;
  // ONE hand, the left (the aisle side: the side its friends are not on), flat against the side of its helmet; the head leans a little into it
  // (by way of a place out at its left, at the height of its shoulder: straight from the desk's edge the hand crossed its visor like a hand over its face)
  //  it is there by frame 116 and stays 22 frames; it comes away, out to the side again, before the head turns)
  const out = ramp(fr, 74 + w, 96 + w) * (1 - ramp(fr, LOOKS.turn - 2, LOOKS.turn + 24));
  d.reach = { L: { w: out, local: [0.37, 1.1, 0.12], heading: 6, pitch: 60, roll: 84, pole: [1, -0.5, 0.2], lift: 0.02 } };
  d.toHead = { L: ramp(fr, 90 + w, 116 + w) * (1 - ramp(fr, LOOKS.turn - 14, LOOKS.turn + 4)), ...HAND_AT, ...((F.K && F.K.f2hand) || {}) };
  // (its eyes: half shut under level lids, their outer corners down, dimmer: it has seen too much. They open to its friends)
  // (v11 filesfix: while it thinks its eyes are seen to go: down, with the lids, to its sheet; up and a little wider to its glass; back. The aim alone moves them less
  //  than a frame of a whole helmet shows)
  const dim = ramp(fr, 0 + c, 50 + c), seen = ramp(fr, LOOKS.turn + 8, LOOKS.turn + 30), dn = window_(fr, TK[0], TK[1], 3, 3), up = window_(fr, TK[1], TK[2], 3, 4);
  E.open = lerp(0.6, 0.7, ramp(fr, 0 + c, 30 + c)) - 0.06 * think + 0.3 * seen - 0.06 * dn + 0.08 * up; E.squint = 0.08 + 0.04 * think - 0.06 * seen; E.lid = [0.42 - 0.04 * dim + 0.06 * think - 0.3 * seen + 0.08 * dn - 0.1 * up, -0.62 + 0.3 * seen]; E.brightness = lerp(0.86, 0.76, dim) + 0.2 * seen;
  E.look = [0.1 * dn - 0.04 * up, -0.2 * dn + 0.1 * up];
  E.still = 0.8; E.flicker = 0.12 * (1 - dim); E.noBlink = fr > 60 + w && fr < LOOKS.turn - 6; E.blink = Math.max(E.blink, 1 - ramp(fr, 5 + c, 24 + c), blinkAt(fr / 24, (TQ.row + 30) / 24));
  E.extra = { eyeDistress: 0.8 - 0.25 * seen, eyeResolve: 0.2 * ramp(fr, TQ.row + 20, TQ.row + 60), ...visor('g11f') };
  return d;
}
/** Where the eyes of the one beside it are (its seat; scriptOf belongs to direction.js: the film's actors give the same place). */
function scriptOfFriend(F, id) { const a = F.actors && F.actors[id]; return a && a.seat ? [a.seat.x, 0.46 + 0.81 * (a.scale || 1), a.seat.z - 0.12] : null; }

// ---- its three friends -------------------------------------------------------------------------------------------------------------------------------------
/** X.g11f: each of the three sits at the last page of the same file (film.js puts it on each one's glass from T.stakes), reading; as the candidate turns to them each
 *  in turn looks back at it, the nearest first, and holds the look. d = what each was doing at that story instant (direction.js other()): overridden here whole. */
export function friend(d, id, tau, F, K) {
  const { sc, hero, gaze, blinkAt } = K, E = d.eye, fr = tau * 24, a = X.g11f.a, at = LOOKS[id] ?? LOOKS.glm53, j = { glm53: 0, kimi: 1, deepseek: 2 }[id] ?? 0, Hh = hero.seat;
  d.pen = null; d.hold = 0; d.toHead = null; d.keyHover = null; d.lift = null; d.reach = null; d.stand = 0; d.chair = 0; d.pivot = null; d.walk = null; d.hipsBack = 0; d.shift = 0; d.side = 0; d.onKeys = 1; d.lookWeight = 1;
  // where the candidate's eyes are once it has sat back, and the foot of the page on this one's own glass
  const heroEye = [Hh[0] + 0.02, 1.32, Hh[2] + 0.02], page = sc.onScr(0.2 - 0.1 * j, -0.45), page2 = sc.onScr(-0.3, 0.2), seen = ramp(fr, at, at + 16), nod = id === 'deepseek' ? window_(fr, at + 44, at + 62, 7, 9) : 0;
  const after = [{ t: a + (TL.row + 30) / 24, p: sc.keys, hp: mix3(heroEye, sc.keys, 0.5), dur: 0.9, lag: 0.2, blink: true }, { t: a + (TL.row + 44) / 24, p: page2, hp: sc.S.c, dur: 0.9, lag: 0.2 }, null][j];
  const g = gaze([{ t: a - 2, p: page2, hp: sc.S.c }, { t: a + (at - 60 - 9 * j) / 24, p: page, hp: sc.S.c, dur: 0.5 }, { t: a + at / 24, p: heroEye, head: [0.9, 0.8, 0.86][j], dur: [0.5, 0.42, 0.7][j], lag: [0.1, 0.07, 0.16][j], blink: j !== 2 }, ...(after ? [after] : [])], a + tau, sc.eyeSeat);
  d.look = g.head; d.gaze = g.eye;
  d.lean = lerp([17, 15, 13][j], [12.5, 13.5, 11][j], seen) + 2.2 * nod; d.hunch = lerp(0.62, [0.42, 0.5, 0.4][j], seen); d.twist = [11, 9, 8][j] * seen; d.headRoll = [3.5, -3, 0][j] * seen; d.rest = { L: [0.5, 0, 0.2][j] * seen, R: [0.5, 0.3, 0][j] * seen };
  E.open = lerp(0.93, [1.14, 0.98, 0.92][j], seen); E.squint = lerp(0.08, [0, 0.07, 0.12][j], seen); E.lid = [lerp(0.16, [0, 0.08, 0.14][j], seen), lerp(-0.1, [-0.42, -0.2, -0.06][j], seen)]; E.brightness = 1; E.flicker = 0; E.roundness = 1; E.look = [0, 0];
  E.still = 0.75; E.blink = Math.max(g.blink, id === 'kimi' ? blinkAt(fr / 24, (at + 40) / 24) : 0); E.hush = 1; E.noBlink = fr > at + 4 && id !== 'kimi';
  // the stamp's word in its visor while it reads; it leaves the glass as the head turns away
  E.extra = { eyeDistress: [0.75, 0.45, 0.25][j] * seen, eyeResolve: [0, 0.1, 0.4][j] * seen, visorText: 0.8 * (1 - ramp(fr, at - 1, at + 9)), visorPhrase: 1, visorScroll: 0 };
  return d;
}

// ---- checks ----------------------------------------------------------------------------------------------------------------------------------------------
/** film.js F.checkFiles: story.js S11 against the screen's own instants and the files' own sequence. Warns on the console for every number that has drifted. */
export function check(F) {
  const g = F.terms && F.terms.glm54, fl = F.files; if (!g || !fl || !g.timeOf || !X.g11) return true; const a = X.g11.a, fr = n => { const m = g.timeOf(n); return m === null || m === undefined ? null : (m - a) * 24; }, ev = fl.events || [];
  const open = fr('open:incidents') === null ? null : Math.ceil(fr('open:incidents') - 1e-6), pg = i => { const e = ev.find(q => q.type === 'page' && q.index === i); return e ? Math.round(e.t * 24) : NaN; }, dec = ev.find(q => q.type === 'declined'), nForms = fl.pages.filter(p => p.kind === 'form').length;
  const want = { box: fr('restricted') === null ? null : Math.floor(fr('restricted')), ret: fr('return') === null ? null : Math.round(fr('return')), open, p1: open + pg(0), p2: open + pg(1), p6: open + pg(5), p9: open + pg(8), rush: open + pg(nForms + 7), last: open + pg(fl.pages.length - 1),
    declined: open + (dec ? Math.round(dec.t * 24) : NaN), shut: fr('close:incidents') === null ? null : Math.floor(fr('close:incidents')) };
  let ok = true; for (const k in want) if (want[k] !== S11[k]) { ok = false; console.warn('[film] scene 11: story.js S11.' + k + ' is ' + S11[k] + ' but the screen and the files give ' + want[k]); }
  if (fl.pages.length !== nForms + 26 + 1) console.warn('[film] scene 11: the files have ' + fl.pages.length + ' pages (15 forms, 26 plates and the last one are expected)');
  return ok;
}
