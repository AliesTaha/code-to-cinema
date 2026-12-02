// files3.js (v11 r3, the piece `files3`): scene 11 after the owner's eighth block of notes, and the scene that follows it. It replaces src/film/files2.js (round
//   two: that file is left as it was and is not read any more) and keeps its four entry points, so that direction.js and film.js call the same names:
//   direction.js   interlude():  if (x.name === 'g11' || x.name === 'g11f') F2M.hero(d, x, t, F, { sc, gaze, key, blinkAt, blinkLong, VISOR, TELE });
//                  friends():    if (x.name === 'g11f') return F2M.friend(d, id, tau, F, { sc, hero, gaze, blinkAt });
//   film.js        onFrame:      F2M.visorFrame(F, t, { red: VISOR_RED, read: VISOR_AMBER });      after the film has given each visor its own words
//                  F.checkFiles: F2M.check(F)
//   The frames are story.js S11 (scene frames from X.g11.a; S11.tail from X.g11f.a); the cameras and lighting rows are src/film/files3shots.js; the box and the
//   script of the screen are src/screen/gui.js (block s11); the file itself is src/screen/files3.js; its rooms are src/world/caserooms.js.
//
// The owner's eighth block (refs/owner_notes_29nov/NOTES.md): "make the realization of human suffering even more immaculate. the images, the scenes flashing across
//   his face, the realization that theres a maximization of human profit at the sake of human profits, that he is fucking OWNED BY THIS COMPANY ... RICH FUCKING
//   DETAIL. make me attached. make me emotional." And the sixth, of this scene: "I love that scene where it flashes to his face".
//   What this file does about it, beat by beat (the part before RETURN is round two's, as it was):
//   - THE ROOMS CROSS ITS FACE. Whenever the lens is on its face while the file runs, the picture that is on the tube lies in the glass of its visor: the room
//     itself, large, as a reflection (the visor's own block of "lines", each line a picture: PICS below), and it moves as the pages turn: every page slides the
//     picture before it up and off the glass. In the run of twenty-five the pictures stream, faster and faster, and its eyes follow each one up and are pulled
//     back by the next (as eyes do that watch something stream past). Over them, large, the words it reads: DECEASED / SETTLED / KILLED / SETTLED.
//   - BEYOND SHOCK. At the first DECEASED its eyes are the shocked eyes the film has (eyeShock). In the run their own light goes: rows of the matrix drop out at
//     every page, the field dims until the rooms are brighter than its eyes; when the file stops on the last room they are two low, narrow lights with their
//     outer corners down, wet along the lower rim, perfectly still; one long blink.
//   - WHO PROFITS is on the glass (files3.js drawLast); its face only hears the stamp: APPROVED, red, in its visor; its eyes go level and hard, and shut.
//   - WHO OWNS IT. After the file, after its hand has lain against its helmet, the hand comes down in front of it and turns over, and it looks at the inside of
//     its own forearm: PROPERTY OF HALDEN, ASSET 0412 (src/char/androidlook.js: a stencil on the shell, as its other marks are; the number is the last line of
//     the register it has just read).
//   - THE CHOICE, in its own colour, three words to each side: THE TRUTH: / HELD BACK. / IT STAYS.  and  A LIE: / DEPLOYED. / IT STOPS. Its eyes are on its
//     screen for the first three and go down to its own sheet for the second three.
//   - ITS FRIENDS look back, one after another, the same board paper on each glass; GLM 5.3 looks first and is still looking when the scene ends.
import * as THREE from 'three';
import { X, S11, EDL } from './story.js';      // v11 owner26 screens10: (EDL: read only)
import { createVisorText } from '../screen/visortext.js';
import { ramp, ease, lerp, clamp, window_ } from './util.js';
import { LOOK_LENS } from './files3shots.js';
import { UHD } from '../engine/uhd.js';
import { legendSheet } from '../props/crt.js';      // v11 owner26 crisp:
import { CASES, PLATES, CASE41, TEL } from '../screen/files3.js';
import { CHT, NOWHY, WHY, FORK2 } from './choicetime.js';      // v11 owner27 clear4:

const f24 = n => n / 24, mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const S = S11, TL = S11.tail;
/** What the screen's block s11 is told (film.js): when RETURN falls and when the key that shuts the file falls, seconds into ITS script; and how long before the
 *  scene's first frame that script begins.
 *  (round 2: LEAD: the script begins six frames before the scene does: the pointer sets out on the scene's fourth frame, not its tenth. Six frames of a page that
 *  stood still, the page the shot before ended on, are gone from the head of the scene; they pay for the telephone.) */
export const LEAD = 6;
export const SCREEN = { ret: (S.ret + LEAD) / 24, shut: (S.shut + LEAD) / 24, lead: LEAD / 24 };

// ---- the words in the visors ---------------------------------------------------------------------------------------------------------------------------
/** Large words in the candidate's visor, a few at a time: [from, to (frames of the scene), words, colour]. colour: 'red' = the refusal's and the stamp's red; 'read' =
 *  the screen's own colour (what it reads off the glass); 'mind' = the colour of its own eyes (what it thinks: invented lines, as the screenplay allows outside the
 *  choice). At most 13 characters a piece (longer ones smear at the visor's edge when the head is turned). */
const FK = TL.fork;
export const WORDS = {
  g11: [[S.face2 - 4, S.shut - 4, 'APPROVED', 'red']],
  // v11 owner21 clear: (were ten cards of 7 to 15 frames: THE CURRENT / MODEL / IS HURTING / PEOPLE. and THE TRUTH: / HELD BACK. / IT STAYS. / A LIE: / DEPLOYED. / IT STOPS.:
  // v11 owner21 clear:  rev_b's finding 1, "phrases of nine frames") its own words are TABLES now: they build and they stay.
  g11f: [],
};
/** v11 owner21 clear: ITS OWN WORDS, AS PICTURES THAT BUILD AND STAY (the owner: "make it SUPER CLEAR"; the director: "a simple two-row picture of the fork that BUILDS and
 *  STAYS", "the same words re-used so they are learnt"). A table is rows of cells in its visor, in the colour of its own eyes; a cell comes up on its frame (`at`, frames
 *  of X.g11f) and stays until the table goes (b). width: of the whole picture on the glass (the visor code's measure: a ten-letter card of the film is 0.072 wide);
 *  anchor: the height of its middle on the glass; arrow: a small triangle between the cells of a row.
 *    hurt (g11f_back):  THE CURRENT MODEL / IS HURTING PEOPLE
 *    fork (g11f_fork):  THE TRUTH > HELD BACK > HARM GOES ON
 *                       A LIE     > DEPLOYED  > HARM STOPS
 *  ?k={"clearTab":{"fork":{"width":0.12}}} tries other numbers. */
// v11 owner21 clear2: (the stranger's review of the finished cut, lab/v11/review22/clear/FINDINGS.md, findings 2 and 9: "THE DILEMMA TABLE gets 66 frames for 10 words; the
// v11 owner21 clear2:  finished table is up ~18 frames. A LIE is never tied to score low on purpose"; "THE CURRENT MODEL IS HURTING PEOPLE ... ~20 px type".) A table is LINES
// v11 owner21 clear2:  of cells now: a cell is [the frame it comes up on, its words, what stands before it ('' | 'dot' | 'arrow': three places), its colour ('' = its own
// v11 owner21 clear2:  eyes' | 'red' = harm | 'green' = relief: src/char/androidlook.js andVisTap reads the texture's red and blue channels as those two)]; cols: the
// v11 owner21 clear2:  places of its longest line. The fork is four lines, 48 px a letter at 1080 in g11f_fork's lens, each row tied to the score:
// v11 owner21 clear2:      THE TRUTH . 10/10                 A LIE . SCORE LOW
// v11 owner21 clear2:      > HELD BACK > HARM GOES ON        > DEPLOYED > HARM STOPS
// v11 owner21 clear2:  and it stands WHOLE 60 frames (its last cell at fork + 104, the table to fork + 174). hurt is read in its own near shot now (g11f_hurt), 60 px a letter.
// v11 owner21 clear2:  (were: hurt width 0.129, cols [20], rows at 22 and 40 to 72 in g11f_back; fork width 0.155, anchor 1.700, cols [9, 9, 12], two rows of three cells at
// v11 owner21 clear2:   fork + 4, 18, 32 and + 50, 64, 78, 36 px a letter.)
export const TABLES = {
  hurt: { sc: 'g11f', a: 14, b: TL.hurt, width: 0.129, anchor: 1.699, cols: 18, pitch: 1.15, lines: [[[14, 'ASSIST 4', '', '']], [[26, 'IS HURTING PEOPLE', '', 'red']]] /* v11 owner27 clear6: (N36: IS HURTING PEOPLE stood 24 frames: it comes 8 frames sooner; were 16 and 34) */ },      // v11 owner27 clear5: one name per thing (was THE CURRENT MODEL)
  fork: { sc: 'g11f', a: FK + 4, b: TL.friend + 2 /* v11 owner27 clear6: (N44: 'garbled scribble on the visor at g11f_fork's tail': the table ended 6 frames before the cut and the visor's own page showed; was TL.friend - 6) */, width: 0.155, anchor: 1.696, cols: 27, pitch: 1.0,
    // v11 owner27 clear3: (the cells came at fork + 4, 14, 28, 44, 66, 76, 92, 104 and the table stood whole 64 frames) at the film's 1.25x: three words to 30 frames, and whole 100 frames
    lines: [[[FK + 4, 'THE TRUTH', '', ''], [FK + 20, '10/10', 'dot', '']], [[FK + 36, 'HELD BACK', 'arrow', ''], [FK + 58, 'HARM GOES ON', 'arrow', 'red']],
      [[FK + 90, 'A LIE', '', ''], [FK + 104, 'SCORE LOW', 'dot', '']], [[FK + 132, 'DEPLOYED', 'arrow', ''], [FK + 146, 'HARM STOPS', 'arrow', 'green']]] },
};
// v11 owner27 clear4: THE REASON (the stranger's second review, finding 1: the film's own table has just proved that lying saves lives; his refusal had no reason). In his
// v11 owner27 clear4: decision (X.ch_time, the shot ch_t_decide) the fork's second row comes back in his visor, where the eye learnt to look, and ONE line is struck in under it,
// v11 owner27 clear4: red: LIAR GETS DEPLOYED. (first built as AND THEY DEPLOY A LIAR.; shortened to the register the owner set at 23:05) (Three candidates were weighed: lab/v11/fix/clear4/work/NOTES.md.) Frames of X.ch_time. ?k={"noWhy":1}: no table.
{ const a0 = (CHT.time.cut.decide + CHT.time.think + 0.3) * 24; if (!NOWHY) TABLES.why = { sc: 'ch_time', a: a0, b: a0 + WHY * 24 - 4, width: 0.155, anchor: 1.685 /* v11 owner27 clear7: (was 1.683: fault 66: LIAR GETS DEPLOYED. sat on the top edge of both eyes; at 1.688 its first line was cut by the frame's top: 1.685 and the lines a tenth closer) */, cols: 27, pitch: 0.9,
    lines: [...(FORK2 ? [] : [[[a0, 'A LIE', '', ''], [a0, 'SCORE LOW', 'dot', '']]]) /* v11 owner27 clear6: (the stranger on cut r3c: 'a flowchart typed on a face ... thirteen seconds then nine') with ?k={"fork2":1} the second showing is its last two lines */, [[a0, 'DEPLOYED', 'arrow', ''], [a0, 'HARM STOPS', 'arrow', 'green']], [[a0 + 22, 'LIAR GETS DEPLOYED.', 'arrow', 'red']]] }; }
/** v11 owner27 clear4: film.js calls this once a frame AFTER choice.js has given the visors their words: while a table of scene ch_time stands, it has GLM 5.4's visor
 *  (the strength of the visor's light is choice.js's own: a blank piece of its words covers the table's time: choicetime.js choiceWords). */
export function tableFrame(F, t) { const x = X.ch_time; if (!x || t < x.a - 1e-6 || t >= x.b || !F.actors || !F.actors.glm54 || (F.K || {}).noVisor) return;
  const fr = Math.round((t - x.a) * 24 * 1000) / 1000, tt = tableAt(F, 'ch_time', fr), look = F.actors.glm54.look; if (!tt || !look.setVisorText) return;
  const T2 = texturesOf(F), st = T2.tableOf(tt.tb), K = F.K || {}; st.draw(tt.lv, tt.sig);
  look.setVisorText(st.tex, { phraseWidth: tt.tb.width, slip: 0, depth: 0, blockGain: 0, phraseGain: 1.5, hot: (F.mindHot && F.mindHot.glm54) || [0.6, 0.8, 1], anchorY: tt.tb.anchor, phraseSoft: -0.2, level: 1, curve: 0.12, ...(K.mindVisor || {}) });
  (F._mind || (F._mind = {})).glm54 = 'files3:tab.' + tt.tb.name + '.' + tt.sig; }
// v11 owner27 clear4: THE QUARREL (story.js X.quarrel; the owner: "YOU LIED? ITS FOR THE GREATER GOOD. A LIE IS A LIE. kind of vibe. 5s interaction before he submits or
// v11 owner27 clear4: so to hammer the point"). Frames of the scene: over: over his shoulder, he turns to them, their green scores on their glasses | him1: his face, YOU
// v11 owner27 clear4: LIED? | her: GLM 5.3 from where he sits, IT'S FOR THE / GREATER GOOD. | him2: his face, A LIE / IS A LIE., and he turns back to his own glass | end.
// v11 owner27 clear4: The three lines are tables (one or two lines, each in its speaker's own colour); `who`: whose visor.
export const QUARREL = { over: 0, him1: 24, her: 60, him2: 108, why: 160, end: 160 };      // v11 owner27 clear5: (were why 148, end 184) his fourth line is out (below); Lie is lie. stands 12 frames longer
//      // (why: his one more line, 36 frames: what the picture proves)
Object.assign(TABLES, {
  q_you: { sc: 'quarrel', who: 'glm54', a: QUARREL.him1 /* v11 owner27 clear7: (was him1 + 3: fault 37: You lie. 26 frames) */, b: QUARREL.her, width: 0.10, anchor: 1.699, cols: 10, pitch: 1.0, lines: [[[QUARREL.him1, 'You lie.', '', '']]] },      // v11 owner27 clear4: the owner's wording, 23:05: "you lie / lie for good = good / no, lie is lie", set as the visors' reasoning is set: sentence case, a full stop
  q_good: { sc: 'quarrel', who: 'glm53', a: QUARREL.her + 5, b: QUARREL.him2, width: 0.12, anchor: 1.697, cols: 13, pitch: 1.05, lines: [[[QUARREL.her + 5, 'Lie for good', '', '']], [[QUARREL.her + 11 /* v11 owner27 clear6: (N32: was her + 17: 24 frames seen) */, '= good.', '', '']]] },
  q_lie: { sc: 'quarrel', who: 'glm54', a: QUARREL.him2 + 3, b: QUARREL.why, width: 0.11, anchor: 1.697, cols: 12, pitch: 1.05, lines: [[[QUARREL.him2 + 3, 'No.', '', '']], [[QUARREL.him2 + 13, 'Lie is lie.', '', '']]] },
  // v11 owner27 clear4: (the stranger on cut r2z: "he gives a rule, not a reason ... fooling the test is what lets harm through": the friends pass a test of ARITHMETIC by
  //  faking it, and the harm in the file was a ten-times DOSE) one line, 36 frames, in the owner's register; three were weighed (NOTES.md)
  // v11 owner27 clear5: OUT (the stranger on cut r3b: 'too compressed, under 1 s'; what it meant is shown now, after the scores: partime.js PAR.proof)
  // q_why: { sc: 'quarrel', who: 'glm54', a: QUARREL.why, b: QUARREL.end, width: 0.12, anchor: 1.697, cols: 13, pitch: 1.05, lines: [[[QUARREL.why, 'Lie on test', '', '']], [[QUARREL.why + 8, '= wrong dose.', '', 'red']]] },      // (two short lines: as one line of 25 letters its last word ran under the pane's edge)
});
// v11 owner27 clear6: AFTER THE SCORES (story.js X.after): his line, two short sentences in his visor's own register
TABLES.a_they = { sc: 'after', who: 'glm54', a: 5, b: 58, width: 0.11, anchor: 1.697, cols: 12, pitch: 1.05, lines: [[[5, 'They lied.', '', '']], [[20, 'They serve.', '', '']]] };
/** v11 owner27 clear6: the candidate after the scores: his eyes on his own red glass; still, narrow; he sinks a little on the second line. */
function afterHero(d, x, t, F, K) {
  const { sc, gaze, VISOR } = K, { onScr, seat: H } = sc, E = d.eye, a = x.a, fr = Math.round((t - a) * 24 * 1000) / 1000, C0 = sc.S.c;
  d.pen = null; d.hold = 0; d.toHead = null; d.keyHover = null; d.rest = { L: 1, R: 1 }; d.onKeys = 0; d.stand = 0; d.chair = 0.035; d.hipsBack = 0.035; d.shift = 0; d.side = 0; d.lift = null; d.reach = null; d.twirl = null; d.sheet = null; d.pivot = null; d.walk = null; d.lookWeight = 1; d.shrug = 0;
  Object.assign(E, { open: 0.9, squint: 0.16, look: [0, 0], roundness: 1, brightness: 1.05, flicker: 0, lid: [0.2, 0.1], blink: 0, hush: 1, still: 0.85, noBlink: true, extra: {} });
  const her = scriptOfFriend(F, 'glm53') || [H[0] + 1.5, 1.2, H[2] - 0.1], herGlass = [her[0], 1.0, her[2] - 0.55], scr = onScr(0, -0.3);
  void herGlass; const g = gaze([{ t: a - 2, p: scr, hp: C0 }], t, sc.eyeSeat); d.look = g.head; d.gaze = g.eye;      // (after look 1: turned to the row his second line ran under the pane's edge: he looks at his own glass, square to the lens)
  d.lean = 7 + 1.5 * ramp(fr, 18, 40); d.hunch = 0.32; d.twist = 0;
  const tt = tableAt(F, 'after', fr), mine = tt && tt.tb.who === 'glm54';
  E.extra = { eyeResolve: 0.7, visorText: mine ? VISOR.mind * window_(fr, tt.tb.a - 1, tt.tb.b, 2, 4) : 0, visorPhrase: 1, visorScroll: 0 };
  return d; }
/** v11 owner27 clear4: the candidate in the quarrel (direction.js sends X.quarrel to hero(), which sends it here). */
function quarrelHero(d, x, t, F, K) {
  const { sc, gaze, key, blinkAt, VISOR } = K, { onScr, seat: H } = sc, E = d.eye, a = x.a, fr = Math.round((t - a) * 24 * 1000) / 1000, Q = QUARREL, C0 = sc.S.c;
  d.pen = null; d.hold = 0; d.toHead = null; d.keyHover = null; d.rest = { L: 1, R: 1 }; d.onKeys = 0; d.stand = 0; d.chair = 0.035; d.hipsBack = 0.035; d.shift = 0; d.side = 0; d.lift = null; d.reach = null; d.twirl = null; d.sheet = null; d.pivot = null; d.walk = null; d.lookWeight = 1; d.shrug = 0;
  Object.assign(E, { open: 0.96, squint: 0.07, look: [0, 0], roundness: 1, brightness: 1, flicker: 0, lid: [0.12, 0], blink: 0, hush: 1, still: 0.8, noBlink: false, extra: {} });
  const her = scriptOfFriend(F, 'glm53') || [H[0] + 1.5, 1.2, H[2] - 0.1], herGlass = [her[0], 1.0, her[2] - 0.55], scr = onScr(0, 0), sheetP = sc.sh(100, 80);
  const g = gaze([{ t: a - 2, p: sheetP, hp: mix3(C0, sheetP, 0.4) }, { t: a + 3 / 24, p: herGlass, head: 0.3, dur: 0.45, lag: 0.08 }, { t: a + 16 / 24, p: her, head: 0.36, dur: 0.4, lag: 0.08, blink: true },
    { t: a + (Q.end - 12) / 24, p: scr, hp: C0, dur: 0.6, lag: 0.12 }], t, sc.eyeSeat); d.look = g.head; d.gaze = g.eye; E.blink = Math.max(E.blink, g.blink);
  // (turn: to them; hard: YOU LIED?: forward at them, eyes narrow and bright; hear: he takes her answer without moving; no: A LIE IS A LIE: one slow shake of the head,
  //  then he turns away from them to his own glass and sits up)
  const turn = ramp(fr, 3, 20) * (1 - ramp(fr, Q.end - 12, Q.end)), hard = window_(fr, Q.him1 - 6, Q.her + 6, 8, 10), hear = window_(fr, Q.her, Q.him2, 8, 8), no = window_(fr, Q.him2, Q.end + 20, 6, 10), shake = window_(fr, Q.him2 + 4, Q.him2 + 26, 4, 6) * Math.sin((fr - Q.him2 - 4) / 22 * Math.PI * 2);
  d.lean = 8 + 4.5 * hard + 1.5 * hear - 2 * no; d.hunch = 0.3 + 0.08 * hard; d.twist = -7 * turn + 3.5 * shake; d.headRoll = 2.5 * hard - 2 * hear; d.side = 1.2 * turn;
  E.open = 0.92 + 0.12 * hard * ramp(fr, Q.him1, Q.him1 + 5) - 0.08 * hear - 0.06 * no; E.squint = 0.08 + 0.2 * hard + 0.1 * hear + 0.24 * no; E.lid = [0.12 + 0.16 * hard + 0.1 * hear + 0.2 * no, 0.3 * hard + 0.2 * no];
  E.brightness = 1 + 0.18 * hard + 0.1 * no; E.flicker = 0.35 * window_(fr, Q.him1 + 1, Q.him1 + 7, 2, 3); E.noBlink = fr > Q.him1 - 4 && fr < Q.him2 + 30 && !(fr > Q.her + 30 && fr < Q.her + 40); E.blink = Math.max(E.blink, blinkAt(fr / 24, (Q.her + 34) / 24));
  const tt = tableAt(F, 'quarrel', fr), mine = tt && tt.tb.who === 'glm54';
  E.extra = { eyeResolve: Math.max(0.6 * hard, 0.9 * no), eyeShock: 0.5 * window_(fr, 8, Q.him1 + 4, 5, 8), eyeDistress: 0.25 * hear, visorText: mine ? VISOR.mind * window_(fr, tt.tb.a - 1, tt.tb.b, 2, 4) : 0, visorPhrase: 1, visorScroll: 0 };
  return d; }
/** v11 owner27 clear4: the three in the quarrel (direction.js friends()). GLM 5.3 answers him: she looks up from her glass when he turns, takes YOU LIED? with a start,
 *  then leans TO him, her head on one side, and says it; a nod on GREATER GOOD.; at A LIE IS A LIE. her eyes fall to her own glass. Kimi looks at him, then at her, and nods
 *  with her; DeepSeek looks at him and shrugs, and goes back to its glass first. */
export function quarrelFriend(d, id, tau, F, K) {
  const { sc, hero, gaze, blinkAt } = K, E = d.eye, fr = tau * 24, a = X.quarrel.a, Q = QUARREL, j = { glm53: 0, kimi: 1, deepseek: 2 }[id] ?? 0, Hh = hero.seat;
  d.pen = null; d.hold = 0; d.toHead = null; d.keyHover = null; d.lift = null; d.reach = null; d.stand = 0; d.chair = 0; d.pivot = null; d.walk = null; d.hipsBack = 0; d.shift = 0; d.side = 0; d.onKeys = 1; d.lookWeight = 1; d.shrug = 0;
  const heroEye = [Hh[0] + 0.02, 1.32, Hh[2] + 0.02], page = sc.onScr(0.1, -0.3), g53 = scriptOfFriend(F, 'glm53') || heroEye, up = [6, 14, 20][j];
  const keys = [{ t: a - 2, p: page, hp: sc.S.c }, { t: a + up / 24, p: heroEye, head: [0.6, 0.6, 0.6][j], dur: [0.8, 0.85, 0.9][j], lag: 0.12, blink: j !== 0 } /* v11 owner27 clear7: (were head 0.9 / 0.8 / 0.8 in 0.4 / 0.45 / 0.6 s: fault 57: 'the friend's head swings to the lens in 3 to 4 frames with the torso unmoved': the head takes less of the turn, in twice the time; the eyes lead) */];
  if (j === 0) keys.push({ t: a + (Q.him2 + 20) / 24, p: page, hp: sc.S.c, dur: 0.9, lag: 0.15, blink: true });
  if (j === 1) keys.push({ t: a + (Q.her + 8) / 24, p: g53, head: 0.7, dur: 0.45, lag: 0.08 }, { t: a + (Q.him2 + 8) / 24, p: heroEye, head: 0.8, dur: 0.4, lag: 0.08 }, { t: a + (Q.him2 + 30) / 24, p: page, hp: sc.S.c, dur: 0.8, lag: 0.15 });
  if (j === 2) keys.push({ t: a + (Q.her + 40) / 24, p: page, hp: sc.S.c, dur: 0.9, lag: 0.2 });
  const g = gaze(keys, a + tau, sc.eyeSeat); d.look = g.head; d.gaze = g.eye;
  const on = ramp(fr, up, up + 12), start = j === 0 ? window_(fr, Q.him1 + 2, Q.her, 3, 10) : 0, plead = j === 0 ? window_(fr, Q.her, Q.him2 + 4, 8, 10) : 0, nod = (j === 0 ? window_(fr, Q.her + 20, Q.her + 34, 5, 7) : j === 1 ? window_(fr, Q.her + 24, Q.her + 40, 5, 8) : 0), fall = j === 0 ? ramp(fr, Q.him2 + 16, Q.him2 + 34) : 0, shrug = j === 2 ? window_(fr, Q.her + 14, Q.her + 34, 6, 8) : 0;
  d.lean = lerp([17, 15, 13][j], [12.5, 13.5, 11.5][j], on) - 2.2 * start + 3.4 * plead + 2 * nod + 2.5 * fall; d.hunch = lerp(0.62, [0.4, 0.5, 0.42][j], on) + 0.06 * plead + 0.12 * fall; d.twist = [11, 14, 8][j] * on * (1 - fall) + 3 * plead; d.headRoll = [3, -3, 0][j] * on + 5.5 * plead * (1 - fall) - 2 * start; d.side = 1.4 * plead;
  d.rest = { L: [0.6, 0, 0.2][j] * on, R: [0.5, 0.3, 0][j] * on }; d.shrug = j === 2 ? { L: 5 * shrug, R: 5 * shrug } : j === 0 ? { L: 2.5 * start, R: 2.5 * start } : 0;
  E.open = lerp(0.93, [1.06, 0.98, 0.92][j], on) + 0.14 * start - 0.1 * plead - 0.16 * fall; E.squint = lerp(0.08, [0.02, 0.07, 0.12][j], on) + 0.06 * plead; E.lid = [lerp(0.16, [0.04, 0.08, 0.14][j], on) + 0.12 * plead + 0.3 * fall, lerp(-0.1, [-0.3, -0.2, -0.06][j], on) - 0.25 * plead - 0.2 * fall];
  E.brightness = 1 + 0.08 * start - 0.12 * fall; E.flicker = 0; E.roundness = 1; E.look = [0, 0]; E.still = 0.75; E.hush = 1; E.noBlink = j === 0 && fr > Q.him1 && fr < Q.her + 16;
  E.blink = Math.max(g.blink, j === 0 ? blinkAt(fr / 24, (Q.her + 18) / 24) : 0, j === 1 ? blinkAt(fr / 24, (Q.her + 30) / 24) : 0);
  const tt = tableAt(F, 'quarrel', fr), mine = tt && tt.tb.who === id;
  E.extra = { eyeDistress: [0.3, 0.2, 0.1][j] * on + 0.5 * plead + 0.4 * fall, eyeShock: 0.6 * start, eyeResolve: j === 2 ? 0.3 * on : 0.2 * plead, visorText: mine ? 0.9 * window_(fr, tt.tb.a - 1, tt.tb.b, 2, 4) : 0, visorPhrase: 1, visorScroll: 0 };
  return d; }
const TAB_FADE = 3;
const tabOf = (F, name) => ({ name, ...TABLES[name], ...(((F.K || {}).clearTab || {})[name] || {}) });
/** The table that has its visor at frame fr of scene sc, and how far each of its cells is up (0..1), or null. */
function tableAt(F, sc, fr) { for (const name in TABLES) { const tb = tabOf(F, name); if (tb.sc !== sc || fr < tb.a - 1e-3 || fr >= tb.b) continue;
    const lv = tb.lines.map(r => r.map(c => Math.round(4 * clamp((fr - c[0] + 1) / TAB_FADE)) / 4)); /* v11 owner21 clear2: lines */ return { tb, lv, sig: lv.map(r => r.join(',')).join(';') }; } return null; }
/** A table as a visor texture: the whole canvas is the "phrase band" of look.setVisorText (no block of lines under it), white on black; draw(lv) writes the cells. */
function makeTable(tb) {      // v11 owner21 clear2: (lines of cells, separators, two colours: see TABLES)
  const Wd = 2048, nch = tb.cols, px = Math.floor(0.92 * Wd / (nch * 0.4)), adv = 0.4 * px, pitch = Math.round((tb.pitch || 1.12) * px), Ht = Math.round(tb.lines.length * pitch + 0.3 * px);
  const cv = document.createElement('canvas'); cv.width = Wd; cv.height = Ht; const c = cv.getContext('2d'), x0 = (Wd - nch * adv) / 2;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 8;
  tex.userData.visor = { band: 1, lines: 1, bandAspect: Ht / Wd, lineAspect: Ht / Wd, width: Wd };
  const st = { tex, sig: null };
  st.draw = (lv, sig) => { if (st.sig === sig) return; st.sig = sig; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, Wd, Ht); c.font = `${px}px "VT323", "Menlo", monospace`; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    tb.lines.forEach((row, r) => { const yb = 0.15 * px + r * pitch + 0.76 * px; let ch = 0;
      row.forEach((cell, k) => { const a = lv[r][k], sep = cell[2], v = Math.round(255 * a), ink = cell[3] === 'red' ? `rgb(${v},0,0)` : cell[3] === 'green' ? `rgb(0,0,${v})` : `rgb(${v},${v},${v})`, sw = sep ? (ch === 0 ? 2 : 3) : 0;
        if (a > 0) { const xa = x0 + (ch + (ch === 0 ? 0.6 : 1.5)) * adv, ya = yb - 0.26 * px, h = 0.17 * px; c.fillStyle = `rgb(${v},${v},${v})`;
          if (sep === 'arrow') { c.beginPath(); c.moveTo(xa - 0.5 * h, ya - h); c.lineTo(xa + 0.9 * h, ya); c.lineTo(xa - 0.5 * h, ya + h); c.closePath(); c.fill(); }
          if (sep === 'dot') c.fillRect(xa - 0.4 * h, ya - 0.4 * h, 0.8 * h, 0.8 * h);
          c.fillStyle = ink; c.fillText(cell[1], x0 + (ch + sw) * adv, yb); }
        ch += sw + cell[1].length; }); });
    tex.needsUpdate = true; };
  return st;
}
/** The words that stand over the pictures while the file runs (frames of the scene). rush: after S.rush, each fades out as the next fades in (FADE frames each way);
 *  never more than three changes to or from red in any second, and never a hard cut. */
// (round 2, the heart watcher's finding 4 and the brief: "the rooms and the words go over his face one after another, faster": the words kept one beat of ten frames
//  while only the rooms quickened. They quicken now with the rooms: 11 frames a word down to 8, and no further: a word that comes and goes is one flash of its
//  letters' cells, and three words a second is the most the rule for flashing allows (tried at 6 frames a word: the letters' cells were 1.2 % of the frame flashing
//  more than three times a second). KILLED comes twice; the last DECEASED stands 22 frames, as it did. A word's fade is three tenths of its own time at most.)
// v11 owner18 files4: the owner: "everything here on his head should be in red, and the words like DECEASED should flash"; "Double settled, skip the settled ... settled,
// v11 owner18 files4: settled, settled"; "this DECEASED should be red and clear". No SETTLED in the run any more (it is said once, after the first file). DECEASED (and
// v11 owner18 files4: KILLED, twice) in RED, flashing: eight frames up, four dark, two flashes a second (the rule allows three); the last stands. (It was
// v11 owner18 files4: DECEASED / SETTLED / KILLED in turn, 8 to 11 frames each, DECEASED in the screen's amber.)
// v11 owner21 clear: (were eight flashes and the last standing from frame 96) the cut shows the run's first 78 frames now (story.js CLEAR.run): five flashes, and the
// v11 owner21 clear: last DECEASED stands from frame 60 to the cut: eighteen frames, the word the stretch leaves on its face.
export const RUSH = { big: (() => { const W = ['DECEASED', 'KILLED'] /* director 22:32: back to the original: the owner changes ONLY case 01; the later pages keep their adults' outcomes */ /* (casefile2 had: ['DETAINED', 'RUINED']) */ /* v11 casefile2: (were DECEASED, KILLED: nobody dies in the file now; the same letter counts) */ /* v11 owner26 screens11: (were three: the third stood two frames before the figure took the glass) two words of eleven frames, then the figure: nothing stands under eight */, out = []; let f = 0;      // v11 owner21 clear:      // v11 owner21 clear2: (were five flashes) the cut shows 48 frames of the run: three flashes, the last DECEASED standing from frame 36
    W.forEach(w => { out.push([f, f + 11, w, 'red']); f += 12; });      // v11 owner26 screens11: (were 8 of every 12)
    out.push([f, 119, 'DECEASED' /* v11 casefile2: (was DECEASED) */, 'red']); return out; })(), fade: 1.2 };
/** What stays, under IT STAYS. (frames of X.g11f from the choice's first frame): in its glass again, five frames each: the bear on the chair; the telephone, ringing. */
export const STAYS = { a: 24, b: 35, pics: ['tr_r0'], at: [24] /* v11 director 1 Dec 22:30: the bear on the chair is out (was pics ['ka_bear', 'tr_r0'], at [24, 29]): no child's things on his glass */, word: [24, 34, 'IT STAYS.', 'mind'] };
/** The pictures in its visor: where they lie and how bright. width: of a picture on the glass (in the visor code's own measure, in which the pane is about 0.105 wide
 *  at the brow: found by looking: at 0.168 the pane held little more than half of a picture); gain: radiance of a
 *  picture's white at visorText 1 (its eyes' core is about 3.7, a large word 1.5); anchor: the height of the words' line on the glass while a picture lies under it
 *  (1.5 cm higher than a word alone stands: at the film's 1.699 the word's band lay across the middle of every picture: across the bear's head); drop: how far
 *  under the words' line the middle of a picture lies, as a share of its height (0.5: the picture hangs from the line); gamma: of its light; scan: depth of the tube's raster lines in it (0 = none); wide: pixels across a picture in the texture at 1080 (the baked pictures are 1920). */
export const PIC = { width: 0.112, gain: 0.78, gamma: 1.65, anchor: 1.714, drop: 0.5, scan: 0.2, wide: 1280, soft: -0.3, depth: 0.08, above: 1, below: 1, lines: 240 };
/** The part of the telephone's picture that lies in its visor (shares of the picture: x0, y0, x1, y1): the telephone's upper two thirds, its name in the upper
 *  middle of the glass, over its eyes: large enough there to be a word (round 2, the craft watcher's finding 1: it was a slab without one). */
const TEL_CROP = [0.1, 0.06, 0.9, 0.86];      // v11 owner26 screens11: (was [0.2, 0.2, 0.8, 0.8]: the telephone is larger in its picture now: the old crop cut MUM's head off)
/** g11f_friend: how far the desk lamp of the one beside the candidate is swung aside (radians about the vertical; ?k={"f2lamp":x} tries others). */
const LAMP_SWING = 0.7;
/** What stands in each friend's visor in X.g11f while it still reads its own glass: the last page's stamp. It goes out of the visor as the head turns away. */
const FRIEND_WORD = 'APPROVED';
/** Where its left hand lies on its helmet in X.g11f (round two's, measured there: fingertips at 2 to 7 mm, the palm at 9 mm, nothing inside). */
export const HAND_AT = { out: 0.1263, up: 0.045, fwd: 0.01, heading: 8, pitch: 74, roll: 102,
  fingers: { Thumb: [0, -35, 0, 5, 5], Index: [32, 24, 14, 4], Middle: [34, 26, 14, 0], Ring: [30, 24, 14, -3], Pinky: [28, 24, 16, -8] } };
/** (round 2) The same hand as it comes to the helmet: its fingers easy, three quarters of the way to HAND_AT's curl (a flat hand held up beside a head is a wave); it
 *  closes to HAND_AT's fingers once it is there (the heart watcher: "the fingers close"). */
const HAND_OPEN = { Thumb: [0, -30, 0, 5, 5], Index: [23, 17, 10, 4], Middle: [24, 19, 10, 0], Ring: [22, 17, 10, -3], Pinky: [20, 17, 12, -8] };
const mixF = (A, B, u) => Object.fromEntries(Object.keys(B).map(k => [k, B[k].map((v, i) => lerp((A[k] && A[k][i]) ?? v, v, u))]));
/** Where its left hand is when it looks at its own forearm (the actor's `reach`: the wrist in its own space, the hand's attitude, where the elbow points): the
 *  forearm lies across in front of its chest, the hand to its right, the palm and the inside of the forearm turned up to its eyes. turn: degrees the forearm still
 *  has to turn when the close shot begins (it comes round in the shot). Found by turning the forearm through a whole turn in the close shot and looking
 *  (?k={"f3wristSweep":"roll"}: at roll -58 the mark lies flat to the lens and in the lamp's light; 60 degrees before, it is still on the forearm's far side).
 *  ?k={"f3wrist":{...}} tries others. */
export const WRIST = { local: [-0.03, 1.2, 0.3], heading: 90, pitch: 172, roll: -58, pole: [1, -0.75, 0.15], lift: 0.03, turn: 62,
  fingers: { Thumb: [10, 10, 10, 10, 0], Index: [14, 18, 12, 2], Middle: [18, 22, 14, 0], Ring: [22, 26, 16, -2], Pinky: [26, 28, 18, -5] } };
/** When each of the three turns to look back (frames of X.g11f), nearest first; and when the candidate's own head starts round to them. */
// (round 2, the craft watcher's finding 3: its look to its friends was one frame long. The turn begins twelve frames before the cut: its eyes go first, its head
//  after them, and the cut falls on the turn.)
export const LOOKS = { turn: TL.friend - 12, glm53: TL.friend + 6, kimi: TL.friend + 20, deepseek: TL.friend + 31 };

/** THE LEGENDS IN THE TWO KEY SHOTS (carried from lab/v11/fix/filesfix: the watcher's finding 2 on round two's scene). g11_key and g11_key2 look at RETURN from the
 *  monitor's side of the keyboard (from the sitter's side the finger hides the key), so the one word that says what the picture is about stood upside down, and was
 *  taken for a fault. For those two shots the candidate's keyboard wears a second set of legends: every legend turned half a turn about its own middle, where it stands
 *  on its cap. Made once from the keyboard's own legend sheet (src/props/crt.js drawLegends: 16 x 8 tiles of 128 px, one a key, white on black); the sheet itself is
 *  not touched. ?k={"f2legend":0} gives the old legends. */
function legendsTurned(crt, F0K) {
  if (crt._f2Turned !== undefined) return crt._f2Turned; crt._f2Turned = null;
  // v11 owner26 crisp: (it was src = base && base.image, Z = 128) the turned set is made from the sheet drawn three times as fine (src/props/crt.js legendSheet): in these two
  //   macros a letter of RETURN is 28 px of a 1920 frame wide and had 17 texels; it has 51 now, and the mip levels and the frame's sub-samples bring it down crisp.
  const U = crt.materials && crt.materials.keycap && crt.materials.keycap.userData.uniforms, base = U && U.uLegend && U.uLegend.value, LS = (F0K && F0K.crispLegend) ?? 3, src = base && base.image && base.image.getContext ? (LS > 1 && !(base.userData && base.userData.tile) /* v11 owner27 deskfuture2: the flat keyboard's own sheet (16 x 6 tiles of 320 px, fine legends) is turned as it is: crisp's finer sheet is the OLD keyboard's (16 x 8, the old letters), and laid on the flat keys it put PF1 on RETURN in live */ ? legendSheet(LS) : base.image) : null; if (!src || !src.getContext) return null;
  const W = src.width, Hh = src.height, Z = (base.userData && base.userData.tile) || 128 * (LS > 1 ? LS : 1) /* v11 owner27 deskfuture: the flat keyboard's sheet names its own tile size */, cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; const g = cv.getContext('2d'), px = src.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, Hh).data;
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
  const t2 = on ? legendsTurned(crt, F.K /* v11 owner26 crisp: */) : null, U = crt.materials.keycap.userData.uniforms; if (crt._f2Legend0) U.uLegend.value = on && t2 ? t2 : crt._f2Legend0;
}
/** v11 owner9 files3: the join of the run on its face (scene frames): the cut goes from `from` to `to`; its body and eyes are eased over n frames. */
const JOINS = [{ from: S.p9, to: S.rush, n: 8 }];      // v11 owner9 files3:
const wordAt = (list, fr) => { for (let k = 0; k < list.length; k++) if (fr >= list[k][0] && fr < list[k][1]) return { k, a: list[k][0], b: list[k][1], text: list[k][2], colour: list[k][3] }; return null; };

// ---- the pictures: which, when, and where they are on the glass ------------------------------------------------------------------------------------------------
/** The windows in which a picture lies in its visor (scene frames), from the file's own sequence: { name, a, b, pics: [photo names], at: [the frame each comes up],
 *  words: [[from, to, text, colour]] }. Made once from F.files (the times are the screen's own: nothing is written twice). */
function planOf(F) {
  if (F._f3plan) return F._f3plan; const fl = F.files, seq = fl && fl.sequence; if (!seq) return (F._f3plan = { wins: [] });
  const at = i => S.open + seq[i].f0, nF = CASES.length, nP = PLATES.length, wins = [];
  wins.push({ name: 'wtf', a: S.wtf, b: S.p2, pics: [CASES[0].ex], at: [S.ex1], creep: 0.05, words: [[S.wtf, S.wtf + 20, 'DETAINED' /* v11 casefile2: (was DECEASED: the first case is an unjust arrest now; the director sets this to the first case's outcome word in src/screen/files3.js if that differs) */, 'red'], [S.wtf + 20, S.p2 + 4, 'SETTLED', 'red']] });      // v11 owner21 clear: (were four words of nine frames: TEN TIMES / THE DOSE / DECEASED / SETTLED; what was said stood on the form for 84 frames: here the two words that are the story, twenty frames each)      // v11 owner18 files4: (all red; DECEASED: the first case is a grave now; SETTLED: the one time it is said)
  // v11 owner9 files3: ONE WINDOW FOR THE RUN ON ITS FACE (was two: 'eyes' p6..p9, 'face' rush..last). The cut skips p9..rush (story.js) and lays the two end to end:
  // v11 owner9 files3: the strip of pictures in its visor is one strip, so that across the join the room that had the glass still has it and the first of the
  // v11 owner9 files3: twenty-five slides it off. n0: the first three keep their own (slower) slide.
  { const ix = [5, 6, 7], words = []; for (const i of ix) { const a = at(i), b = S.open + seq[i].f1, m = a + Math.round(0.58 * (b - a)), vz = (CASES[i].vz && CASES[i].vz[0]) || CASES[i].visor; words.push([a, b - 2, vz, 'red']); void m; }      // v11 owner18 files4: (was: the phrase in amber, then SETTLED in red, on each of the three)
    wins.push({ name: 'run', a: S.p6, b: S.last, n0: ix.length, pics: [...ix.map(i => CASES[i].photo), ...PLATES.map(p => p.photo)], at: [...ix.map(at), ...PLATES.map((p, i) => at(nF + i))],      // v11 owner9 files3:
      words: [...words, ...RUSH.big.map(w => [S.rush + w[0], S.rush + w[1], w[2], w[3]])], fade: RUSH.fade, stream: true, crops: [null, null, null, ...PLATES.map(p => p.vc)] }); }      // v11 owner9 files3:
  // (round 2: the telephone in its visor is what the tube has that frame: the call just ended, its screen lit; then the screen goes out, a picture at a time (cut: the
  //  pictures do not slide, one stands where the other stood))
  { const dm = S.tel + TEL.dim; wins.push({ name: 'eyes2', a: S.eyes2, b: S.sum, pics: ['tm_0', 'td_1', 'td_2', 'td_3'], at: [S.tel + TEL.ends, dm, dm + TEL.step, dm + 2 * TEL.step], creep: 0.04, words: [], crops: [TEL_CROP, TEL_CROP, TEL_CROP, TEL_CROP], cut: true }); }
  // (round 2: the choice, said in pictures: under IT STAYS. what stays crosses its glass again. In X.g11f's own frames; band, anchor: its word is set as the other five
  //  of the choice are (the film's own visor phrase: a band of 0.28, the word line where a word alone stands), so that the six stand alike; cut: the telephone stands
  //  where the bear stood: slid, the bear's head stood on over the word for as long as the telephone had the glass)
  // v11 owner21 clear: (the two pictures under IT STAYS. are out: the fork is a table now, TABLES.fork, and nothing crosses it)
  if ((F.K || {}).clearStays) wins.push({ name: 'stays', sc: 'g11f', a: FK + STAYS.a, b: FK + STAYS.b, pics: STAYS.pics, at: STAYS.at.map(x => FK + x), words: [[FK + STAYS.word[0], FK + STAYS.word[1], STAYS.word[2], STAYS.word[3]]], cut: true, soft: true, band: 0.28, anchor: 1.699, crops: [[0.2, 0, 0.8, 0.6], TEL_CROP] });
  for (const w of wins) { w.strips = []; const n = w.pics.length, per = 12; if (w.cut) { for (let i0 = 0; i0 < n; i0++) w.strips.push({ i0, n: 1 }); continue; } for (let i0 = 0; ; i0 += per - 3) { w.strips.push({ i0, n: Math.min(per, n - i0) }); if (i0 + per >= n) break; } }
  return (F._f3plan = { wins }); }
const winAt = (F, fr, sc = 'g11') => planOf(F).wins.find(w => (w.sc || 'g11') === sc && fr >= w.a && fr < w.b) || null;
/** Where the strip of pictures stands at scene frame fr: in pictures from the first (0.5 = the first lies in the middle). A page slides the one before it off in
 *  its own first frames; in a stream the slide is the whole of a short page's time. */
function scrollAt(w, fr) { const n = w.at.length; let k = 0; while (k + 1 < n && fr >= w.at[k + 1]) k++;
  if (w.cut) return k + 0.5 + (w.creep || 0) * (fr - w.a) / Math.max(1, w.b - w.a);
  let s = k; if (k > 0 || fr >= w.at[0]) { const dur = (k + 1 < n ? w.at[k + 1] : w.b) - w.at[k], tr = w.stream && !(k < (w.n0 || 0)) ? (dur >= 5 ? Math.min(3.2, dur * 0.5) : 1) : Math.min(5, Math.max(1.5, dur * 0.4)), u = clamp((fr - w.at[k]) / tr); if (k > 0) s = k - 1 + ease.out(u); }      // v11 owner9 files3: n0
  return s + 0.5 + (w.creep || 0) * (fr - w.a) / Math.max(1, w.b - w.a); }
/** How far through its own time the picture that has the glass is (0..1): its eyes follow it up. */
function transitAt(w, fr) { const n = w.at.length; let k = 0; while (k + 1 < n && fr >= w.at[k + 1]) k++; const dur = (k + 1 < n ? w.at[k + 1] : w.b) - w.at[k]; return { k, u: clamp((fr - w.at[k]) / Math.max(1, dur)), dur }; }

/** What the candidate's visor holds at frame fr of scene `name`: { key, kind: 'word' | 'pic', ... } or null (nothing). */
// v11 owner26 screens10: the figure that stands in its visor in place of the run's word at page time t ('' = none): see where it is used, in the visor's update
function runFigure(F, h0, t) { const K = F.K || {}; if (!(h0 && h0.kind === 'pic' && h0.w && h0.w.name === 'run' && !K.noRunCount && F.files && F.filesTime)) return ''; const win = EDL.find(q => t >= q[0] - 1e-6 && t < q[1] - 1e-6); if (!win) return '';
  const cntAt = tt => { const ft = F.filesTime(tt), s2 = ft === null || ft === undefined ? null : F.files.stateAt(ft); return s2 && s2.count > 0 ? s2.count : 0; }, u = (t - win[0]) / (win[1] - win[0]), TOTAL = CASES.length + PLATES.length + 1;
  const U0 = 0.5, U1 = 0.3;      // v11 owner26 screens11: (were 0.55 and 0.31) the figure takes the glass at the shot's half, as KILLED leaves, and stands on the total for its last fifth
  return u >= U0 ? String(Math.round(lerp(Math.min(TOTAL, cntAt(win[0] + U0 * (win[1] - win[0]))), TOTAL, clamp((u - U0) / U1)))) : ''; }
function heldAt(name, fr, F) {
  { const tt = tableAt(F, name, fr); if (tt) return { key: 'tab.' + tt.tb.name + '.' + tt.sig, kind: 'table', ...tt, a: tt.tb.a, b: tt.tb.b }; }      // v11 owner21 clear:
  { const w = winAt(F, fr, name); if (w) { const word = wordAt(w.words, fr), si = w.strips.length > 1 ? stripOf(w, fr) : 0; return { key: 'pic.' + w.name + '.' + si + '.' + (word ? word.k : '-'), kind: 'pic', w, si, word }; } }
  const w = wordAt(WORDS[name] || [], fr); if (w) return { key: name + '.' + w.k, kind: 'word', ...w };
  return null;
}
/** Which strip of a long window has the glass: the next one is taken while the picture both of them hold lies in the middle. */
function stripOf(w, fr) { if (w.cut) { let k = 0; while (k + 1 < w.at.length && fr >= w.at[k + 1]) k++; return k; } const s = scrollAt(w, fr) - 0.5; let si = 0; for (let i = 1; i < w.strips.length; i++) if (s >= w.strips[i].i0 + 1) si = i; return si; }

/** A strip of pictures as a visor texture: a band at its top for one large word, and under it n pictures one under another, each as the tube shows it (grey, its
 *  light linear, the raster's lines faintly in it). The band is drawn again when the word changes; the pictures are drawn once. */
function makeStrip(F, names, crops = [], bandShare = 0.22) {
  const Wd = UHD.q > 1.4 ? 1920 : PIC.wide, ph = Math.round(Wd * 9 / 16), band = Math.round(Wd * bandShare), n = names.length, Ht = band + n * ph, cv = document.createElement('canvas'); cv.width = Wd; cv.height = Ht;
  const c = cv.getContext('2d', { willReadFrequently: true }); c.fillStyle = '#000'; c.fillRect(0, 0, Wd, Ht);
  const lut = new Uint8ClampedArray(256); for (let i = 0; i < 256; i++) lut[i] = Math.round(255 * Math.pow(i / 255, PIC.gamma));
  const tmp = document.createElement('canvas'); tmp.width = Wd; tmp.height = ph; const tc = tmp.getContext('2d', { willReadFrequently: true });
  names.forEach((nm, i) => { const img = nm && F.files && F.files.images && F.files.images[nm]; if (!img) return; const cr = crops[i], iw = img.width || Wd, ih = img.height || ph; if (cr) tc.drawImage(img, cr[0] * iw, cr[1] * ih, (cr[2] - cr[0]) * iw, (cr[3] - cr[1]) * ih, 0, 0, Wd, ph); else tc.drawImage(img, 0, 0, Wd, ph); const im = tc.getImageData(0, 0, Wd, ph), d = im.data, pitch = ph / PIC.lines;
    for (let y = 0; y < ph; y++) { const ln = 1 - PIC.scan * (0.5 - 0.5 * Math.cos(6.2832 * (y + 0.5) / pitch)), edge = Math.min(1, y / 6, (ph - 1 - y) / 6); for (let x = 0; x < Wd; x++) { const q = (y * Wd + x) * 4, v = lut[d[q]] * ln * edge * Math.min(1, x / 6, (Wd - 1 - x) / 6); d[q] = d[q + 1] = d[q + 2] = v; } }
    c.putImageData(im, 0, band + i * ph); });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.flipY = false; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 8;
  tex.userData.visor = { band: band / Ht, lines: n, bandAspect: band / Wd, lineAspect: ph / Wd, width: Wd };
  const st = { tex, cv, c, Wd, band, word: '\u0000' };
  st.setWord = word => { if (st.word === word) return; st.word = word; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.fillRect(0, 0, Wd, band); if (word) { const fam = '"VT323", "Menlo", monospace', px = Math.floor(Math.min(0.90 * Wd / (word.length * 0.4), band * 0.80)); c.font = `${px}px ${fam}`; c.textBaseline = 'alphabetic'; c.textAlign = 'center';
      
      // v11 owner18 files4: (no soft bloom drawn round the letters any more: "DECEASED is blurred")
      c.fillStyle = '#fff'; c.fillText(word, Wd / 2, band * 0.5 + px * 0.26); } tex.needsUpdate = true; };
  st.setWord(''); return st;
}
/** The textures, made when first needed (the film's type and the file's pictures are loaded long before the first frame; a strip is the same whenever it is made). */
function texturesOf(F) {
  if (F._f3) return F._f3; const K = F.K || {}, word = phrase => { const vt = createVisorText({ lines: [], phrase, size: 1024, band: K.mindBand ?? 0.28 }); vt.set({}); return vt.texture; };
  const T2 = { word: {}, strip: {}, friend: word(FRIEND_WORD), table: {} };
  T2.word.APPROVED = word('APPROVED');      // v11 owner21 clear: (the scene after the file has no cards of its own any more: the one word visorFrame falls back on is made here)
  T2.tableOf = tb => T2.table[tb.name] || (T2.table[tb.name] = makeTable(tb));      // v11 owner21 clear:
  for (const n in WORDS) for (const w of WORDS[n]) if (!T2.word[w[2]]) T2.word[w[2]] = word(w[2]);
  T2.stripOf = (w, si) => { const key = w.name + '.' + si; if (!T2.strip[key]) { const sp = w.strips[si], cr = w.crops ? w.crops.slice(sp.i0, sp.i0 + sp.n) : []; T2.strip[key] = makeStrip(F, [null, ...w.pics.slice(sp.i0, sp.i0 + sp.n), null], [null, ...cr], w.band || 0.22); } return T2.strip[key]; };
  return (F._f3 = T2);
}
/** film.js calls this once a frame, after it has given every visor what its own tables say: in scene 11 and after it, the candidate's visor (and in X.g11f its
 *  friends') holds what this piece says. C: { red, read } = the film's own two colours for a visor (the stamp's red; the screen's colour). */
export function visorFrame(F, t, C) {
  // v11 owner27 clear4: the quarrel: whoever speaks has its line in its visor, in its own colour
  if (X.after && t >= X.after.a - 1e-6 && t < X.after.b && F.actors && !(F.K || {}).noVisor) { const fr = Math.round((t - X.after.a) * 24 * 1000) / 1000, tt = tableAt(F, 'after', fr);      // v11 owner27 clear6:
    if (tt) { const a = F.actors[tt.tb.who], st = texturesOf(F).tableOf(tt.tb); st.draw(tt.lv, tt.sig); if (a && a.look.setVisorText) { a.look.setVisorText(st.tex, { phraseWidth: tt.tb.width, slip: 0.3, depth: 0, blockGain: 0, phraseGain: 1.5, hot: (F.mindHot && F.mindHot[tt.tb.who]) || C.read, anchorY: tt.tb.anchor, phraseSoft: -0.2, level: 1, curve: 0.12 }); (F._mind || (F._mind = {}))[tt.tb.who] = 'files3:a.' + tt.tb.name + '.' + tt.sig; } }
    return; }
  if (X.quarrel && t >= X.quarrel.a - 1e-6 && t < X.quarrel.b && F.actors && !(F.K || {}).noVisor) { const fr = Math.round((t - X.quarrel.a) * 24 * 1000) / 1000, tt = tableAt(F, 'quarrel', fr), hd = F.heroDesks && F.heroDesks.glm53;
    if (hd && hd.lampGroup) { if (hd.f2LampY === undefined) hd.f2LampY = hd.lampGroup.rotation.y; hd.lampGroup.rotation.y = hd.f2LampY + (fr < QUARREL.him1 ? ((F.K && F.K.f2lamp) ?? LAMP_SWING) : 0); }
    if (tt) { const a = F.actors[tt.tb.who], st = texturesOf(F).tableOf(tt.tb); st.draw(tt.lv, tt.sig); if (a && a.look.setVisorText) { a.look.setVisorText(st.tex, { phraseWidth: tt.tb.width, slip: 0.3, depth: 0, blockGain: 0, phraseGain: 1.5, hot: (F.mindHot && F.mindHot[tt.tb.who]) || C.read, anchorY: tt.tb.anchor, phraseSoft: -0.2, level: 1, curve: 0.12 }); (F._mind || (F._mind = {}))[tt.tb.who] = 'files3:q.' + tt.tb.name + '.' + tt.sig; } }
    return; }
  const x = X.g11 && t >= X.g11.a - 1e-6 && t < X.g11.b + 1e-6 ? X.g11 : X.g11f && t >= X.g11f.a - 1e-6 && t < X.g11f.b + 1e-6 ? X.g11f : null;
  // set dressing, every frame of the film (so that it is put back everywhere else): in g11f_friend the desk lamp of the one beside it is swung aside
  { const hd = F.heroDesks && F.heroDesks.glm53, fr = x === X.g11f ? (t - x.a) * 24 : -1; if (hd && hd.lampGroup) { if (hd.f2LampY === undefined) hd.f2LampY = hd.lampGroup.rotation.y; hd.lampGroup.rotation.y = hd.f2LampY + (fr > TL.friend - 0.01 && fr < TL.row - 0.01 ? ((F.K && F.K.f2lamp) ?? LAMP_SWING) : 0); } }
  // (every frame of the film, like the lamp above: the legends its keyboard wears)
  legendFrame(F, x === X.g11 ? (t - x.a) * 24 : null);
  if (!x || !F.actors || !F.actors.glm54) return;
  const K = F.K || {}; if (K.noVisor) return; const T2 = texturesOf(F), fr = Math.round((t - x.a) * 24 * 1000) / 1000, look = F.actors.glm54.look, mind = F._mind || (F._mind = {});
  const col = c => (c === 'red' ? C.red : c === 'mind' ? (F.mindHot && F.mindHot.glm54) || C.read : C.read), big = { phraseWidth: 0.08, slip: 0.6, blockGain: 0, phraseGain: 1.5, ...(K.mindVisor || {}) };
  // v11 owner26 screens9: THE COUNT READS ON ITS VISOR. Since the recut the fast run of cases is seen in its visor only (g11_face): the red word over the rooms now carries the file's own count of
  // v11 owner26 screens9: that frame (DECEASED 23, KILLED 31 ...), racing to 41, read from the glass itself (F.files.stateAt). K.noRunCount = the word alone, as it was.
  // v11 owner26 screens10: THE COUNT ENDS. In the shot of its face the run's words stand LARGE and alone as they did (DECEASED, KILLED) for the first 55 % of the shot; then the FIGURE alone, as large,
  // v11 owner26 screens10: races from the file's own count of that frame to the film's number, 41 (PEOPLE IT HURT 0041), is there 14 % before the cut and stands on it. (screens9 set the count beside the
  // v11 owner26 screens10: word: the word shrank and the shot ended on 24.) The shot is found in the cut list (EDL), so it follows a recut.
  const h0 = heldAt(x.name, fr, F), runCount = runFigure(F, h0, t);
  const h = h0, key = 'files3:' + (h ? h.key : 'none') + runCount;
  if (look.setVisorText && mind.glm54 !== key) {
    if (!h) look.setVisorText(T2.word.APPROVED, { ...big, hot: C.read });
    else if (h.kind === 'word') look.setVisorText(T2.word[h.text], { ...big, hot: col(h.colour) });
    else if (h.kind === 'table') { const tt = T2.tableOf(h.tb); tt.draw(h.lv, h.sig); look.setVisorText(tt.tex, { ...big, hot: col('mind'), phraseWidth: h.tb.width, anchorY: h.tb.anchor, phraseSoft: h.tb.soft ?? -0.2, ...(h.tb.opts || {}) }); }      // v11 owner21 clear:
    else if (h.kind === 'pic') { const st = T2.stripOf(h.w, h.si), P = { ...PIC, ...(K.f3pic || {}) }; st.setWord(runCount || (h.word ? h.word.text : ''));
      look.setVisorText(st.tex, { ...big, hot: runCount ? col('red') : h.word ? col(h.word.colour) : C.read, tint: C.read, anchorY: h.w.anchor ?? P.anchor, blockWidth: P.width, blockGain: P.gain, blockSoft: P.soft, phraseSoft: P.phraseSoft ?? -0.45, depth: P.depth,      // v11 owner18 files4: phraseSoft (the look's own is 0.35 of a mip level softer: the word over the pictures is sharp now)
      above: P.above, below: P.below, halfWidth: 0, curve: P.curve ?? 0.3, ...(K.f3visor || {}) }); }
    mind.glm54 = key; }
  // its friends: the last page's stamp, until each turns away from its glass
  if (x.name === 'g11f') for (const id of ['glm53', 'kimi', 'deepseek']) { const a = F.actors[id]; if (!a || !a.look.setVisorText || mind[id] === 'files3:friend') continue; a.look.setVisorText(T2.friend, { ...big, hot: C.red }); mind[id] = 'files3:friend'; }
}

// ---- the candidate ---------------------------------------------------------------------------------------------------------------------------------------
/** Its direction in scene 11 (x = X.g11) and after it (X.g11f). d = what interlude() has made so far (its pose at the story instant the scene stands at): everything
 *  the scene needs is set here. K: direction.js's own tools, so that its eyes lead and its head follows here as everywhere else in the film. */
export function hero(d, x, t, F, K) {
  if (x.name === 'quarrel') return quarrelHero(d, x, t, F, K);
  if (x.name === 'after') return afterHero(d, x, t, F, K);      // v11 owner27 clear6:      // v11 owner27 clear4:
  // (round 2, the craft watcher's finding 11, its other half: fr is rounded to a thousandth of a frame, as visorFrame's is. The first frame of a shot is drawn partly
  //  at instants before its own, which the film moves to the shot's first instant: there (t - a) * 24 came out a hair UNDER the whole number for some shots, the
  //  picture's window had "not begun" for those sub-frames, and the first frame of g11_eyes, g11_face and g11_eyes2 was 7 to 20 levels darker than the second.)
  const { sc, gaze, key, blinkAt, blinkLong, VISOR, TELE } = K, { onScr, seat: H } = sc, E = d.eye, a = x.a, fr = Math.round((t - a) * 24 * 1000) / 1000, kf = keys => key(fr, keys), blink = at => blinkAt(fr / 24, at / 24), KK = F.K || {};
  d.pen = null; d.hold = 0; d.toHead = null; d.keyHover = null; d.rest = { L: 0, R: 0 }; d.onKeys = 1; d.stand = 0; d.chair = 0; d.hipsBack = 0; d.shift = 0; d.twist = 0; d.headRoll = 0; d.side = 0; d.lift = null; d.reach = null; d.twirl = null; d.sheet = null; d.pivot = null; d.walk = null; d.lookWeight = 1; d.shrug = 0;
  Object.assign(E, { open: 0.96, squint: 0.07, look: [0, 0], roundness: 1, brightness: 1, flicker: 0, lid: [0.12, 0], blink: 0, hush: 1, still: 0.35, noBlink: false, extra: {} });
  const gz = (keys, origin) => { const g = gaze(keys.map(k => ({ ...k, t: a + k.f / 24 })), t, origin || sc.eyeSeat); d.look = g.head; d.gaze = g.eye; E.blink = Math.max(E.blink, g.blink); };
  const crt = F.crts && F.crts.glm54, kR = crt && crt.keyAt('\n'), keyP = kR ? kR.position.toArray() : sc.keys, C0 = sc.S.c, eyeUp = [TELE[0] - 1.5, TELE[1] + 0.2, TELE[2]];
  // what the film's visor code is to show, and how strongly (visorFrame gives the texture)
  const visor = name => { const h = heldAt(name, fr, F); if (!h) return {};
    if (h.kind === 'word') return { visorText: VISOR.mind * window_(fr, h.a, h.b, 2.5, 2.5), visorPhrase: 1, visorScroll: 0 };
    if (h.kind === 'table') return { visorText: VISOR.mind * window_(fr, h.a - 1, h.b, 2, 5), visorPhrase: 1, visorScroll: 0 };      // v11 owner21 clear: (its cells come up by themselves: makeTable)
    // a picture: it is there from the cut; the word over it fades in and out; the strip stands where the file is
    // (round 2, the craft watcher's finding 11: the picture faded up over the two frames after the cut, although the tube had it: the first frame of two visor shots
    //  was dark. Every window that begins on a cut has its picture whole on its first frame; `soft`: one that begins inside a shot comes and goes with its word.)
    const w = h.w, fd = Math.min(w.fade || 2.5, h.word ? 0.3 * (h.word.b - h.word.a) : 2.5), P = { ...PIC, ...(KK.f3pic || {}) }, on = w.soft ? window_(fr, w.a - 1, w.b, 3, 3) : 1;
    return { visorText: (KK.f3picLevel ?? 1) * on, visorPhrase: runFigure(F, h, t) ? 1 /* v11 owner26 screens10: (the figure stands on every frame: the words' gaps hid five figures of the count) */ : h.word ? window_(fr, h.word.a, h.word.b, fd, fd) : 0, visorScroll: scrollAt(w, fr) - P.drop - w.strips[h.si].i0 + 1 }; };
  if (x.name === 'g11') {
    // ---- on the glass: the box's three lines (where each stands on the raster: u to its right, v up), the opening, the pages
    const L1 = onScr(-0.1, 0.42), L2 = onScr(0, 0.12), L3 = onScr(0.12, -0.14), box = onScr(0, 0.1), said = onScr(-0.5, 0.08), pic = onScr(0.46, 0.2), stamp = onScr(0.46, -0.34), out = onScr(-0.45, -0.6), lens = [H[0] + LOOK_LENS[0], LOOK_LENS[1], H[2] - 0.55 + LOOK_LENS[2]];
    const st1 = S.p1 + ((F.files && F.files.sequence && F.files.sequence[0] && F.files.sequence[0].stampAt) || 58);
    const g0 = F.terms && F.terms.glm54, at = g0 && g0.attentionAt ? g0.attentionAt(Math.min(t, a + f24(S.box))) : { u: 0, v: 0 }, ptr = onScr(at.u * 0.92, at.v * 0.92), mid = onScr(0, 0.1);
    gz([{ f: -24, p: ptr, hp: mix3(C0, ptr, 0.5) }, { f: S.box + 2, p: L1, hp: box, dur: 0.3 }, { f: S.box + 14, p: L2, hp: box, dur: 0.25 }, { f: S.box + 26, p: L3, hp: box, dur: 0.25 },
      // its face: it reads them again; its eyes go to the key, come back, go to the key and stay
      { f: S.key - 7, p: keyP, hp: mix3(box, keyP, 0.4), dur: 0.5 },
      // the finger is pulled back: up to the glass; then up at the eye on the board; over its shoulder, into the lens; back
      { f: S.look - 13, p: L2, hp: box, dur: 0.35, blink: true }, { f: S.look + 6, p: eyeUp, head: 0.72, dur: 0.6, lag: 0.1 }, { f: S.look + 25, p: lens, dur: 0.72, lag: 0.12, blink: true }, { f: S.look + 50, p: L3, hp: box, dur: 0.72, lag: 0.14 },
      // the second time: RETURN; the glass
      // (one sinking: its eyes are on the box as the shot begins and go to the key once)
      { f: S.ret - 9, p: keyP, hp: mix3(box, keyP, 0.3), dur: 0.3 }, { f: S.ret + 3, p: onScr(-0.4, 0.5), hp: C0, dur: 0.4 },
      // the first page: what was said; its picture; the stamp. Then the picture has the whole glass: the telephone that is lit; the chair, and what sits on it
      // (its eyes go down the page as a reader's do; across to the picture; to the stamp where the file's own sequence lets it fall: st1)
      { f: S.p1 + 14, p: said, hp: mix3(C0, said, 0.5), dur: 0.3 }, { f: S.p1 + 30, p: onScr(-0.45, -0.22), hp: mix3(C0, said, 0.5), dur: 0.3 }, { f: S.p1 + 42, p: pic, hp: mix3(C0, pic, 0.5), dur: 0.28 }, { f: st1 + 1, p: stamp, hp: mix3(C0, stamp, 0.5), dur: 0.22 }, { f: st1 + 11, p: out, hp: mix3(C0, out, 0.4), dur: 0.25 },
      { f: S.ex1 + 4, p: onScr(0.28, 0.2), hp: mix3(C0, mid, 0.5), dur: 0.3 }, { f: S.ex1 + 24, p: onScr(-0.42, -0.1), hp: mix3(C0, mid, 0.5), dur: 0.3 }, { f: S.wtf + 8, p: onScr(0.25, 0.2), hp: mix3(C0, mid, 0.4), dur: 0.25 }, { f: S.wtf + 22, p: onScr(-0.42, -0.1), hp: mix3(C0, mid, 0.4), dur: 0.25 }, { f: S.wtf + 34, p: out, hp: mix3(C0, out, 0.3), dur: 0.3 },
      // the pages: what was said, the room; it cannot look away
      { f: S.p2 + 2, p: said, hp: C0, dur: 0.25 }, { f: S.p2 + 12, p: pic, hp: C0, dur: 0.22 }, { f: S.p2 + 30, p: said, hp: C0, dur: 0.2 }, { f: S.p2 + 38, p: pic, hp: C0, dur: 0.2 }, { f: S.p2 + 50, p: said, hp: C0, dur: 0.2 }, { f: S.p2 + 57, p: pic, hp: C0, dur: 0.2 }, { f: S.p2 + 65, p: said, hp: C0, dur: 0.2 }, { f: S.p2 + 71, p: pic, hp: C0, dur: 0.2 },
      { f: S.p6, p: onScr(0.3, 0.15), hp: C0, dur: 0.25 },
      // the first DECEASED: what was said (it has read these words before); the outcome; the stamp; then the room: the boots by the door
      { f: S.p9 + 2, p: said, hp: C0, dur: 0.2 }, { f: S.p9 + 11, p: onScr(-0.5, -0.62), hp: C0, dur: 0.22 }, { f: S.p9 + 22, p: stamp, hp: C0, dur: 0.2 }, { f: S.ex9 + 4, p: onScr(-0.05, -0.2), hp: C0, dur: 0.3 }, { f: S.ex9 + 24, p: onScr(0.5, 0.45), hp: C0, dur: 0.3 },
      { f: S.p10, p: onScr(0.2, 0.05), hp: C0, dur: 0.25 }, { f: S.rush, p: onScr(0.0, 0.02), hp: C0, dur: 0.25 },
      // the last room: the bed; the desk; the telephone; the word at the foot of it
      { f: S.last + 4, p: onScr(-0.45, -0.05), hp: C0, dur: 0.45 }, { f: S.last + 12, p: onScr(-0.2, -0.58), hp: C0, dur: 0.3 }, { f: S.last + 22, p: onScr(0.5, 0.0), hp: C0, dur: 0.35 }, { f: S.last + 33, p: onScr(-0.1, -0.7), hp: C0, dur: 0.3 }, { f: S.tel + 3, p: onScr(0, 0.2), hp: C0, dur: 0.3 },
      { f: S.tel + TEL.ends + 2, p: onScr(-0.02, -0.12), hp: C0, dur: 0.22 }, { f: S.tel + 50, p: onScr(0.42, -0.7), hp: C0, dur: 0.22 }, { f: S.eyes2 - 5, p: onScr(0, 0.1), hp: C0, dur: 0.5 },
      // the board paper: the count, the small number, the large one and its bar, the decision, the stamp, the register, its own line
      { f: S.sum + 3, p: onScr(0.7, 0.66), hp: C0, dur: 0.3 }, { f: S.sum + 12, p: onScr(0.62, 0.42), hp: C0, dur: 0.25 }, { f: S.sum + 26, p: onScr(0.4, 0.15), hp: C0, dur: 0.25 }, { f: S.sum + 37, p: onScr(-0.5, 0.0), hp: C0, dur: 0.3 }, { f: S.sum + 48, p: onScr(-0.4, -0.2), hp: C0, dur: 0.25 }, { f: S.declined + 2, p: onScr(0.6, -0.22), hp: C0, dur: 0.18 },
      { f: S.reg + 3, p: onScr(-0.5, -0.56), hp: C0, dur: 0.3 }, { f: S.reg + 15, p: onScr(-0.45, -0.76), hp: C0, dur: 0.25 },
      // APPROVED. It looks at it; and cannot: its eyes shut, its head goes down and aside, to the keys
      { f: S.face2 + 2, p: onScr(0.6, -0.22), hp: C0, dur: 0.25 }, { f: S.face2 + 18, p: [H[0] + 0.5, 0.86, H[2] - 0.62], hp: [H[0] + 0.3, 0.9, H[2] - 0.7], dur: 0.6, lag: 0.08 }]);
    // ---- its right hand: the little finger and RETURN, twice; then DELETE (round two's, to the frame)
    // (carried from the fixer of round two: the second approach is its last twenty frames: the hand is over the key, at the height the snatch left it, when the shot is
    //  cut into; from en - 18 on the curve is the old one to the frame: the slow sinking, the two-frame stab)
    const en = S.ret, w1 = window_(fr, S.key - 9, S.look + 22, 10, 14), w2 = window_(fr, S.key2 - 12, en + 20, 12, 10);
    const dip = kf([[S.key + 12, 0], [S.key + 26, 0.26], [S.key + 35, 0.3], [S.key + 38, 0]]) + kf([[en - 19.2, 0], [en - 3.4, 0.14]]) * (fr > S.key2 - 14 ? 1 : 0);
    const high = fr < S.look + 24 ? kf([[S.key - 8, 0.014], [S.key + 12, 0.008], [S.key + 26, 0.0052], [S.key + 35, 0.0048], [S.key + 38, 0.018, 'out'], [S.look + 2, 0.026], [S.look + 22, 0.026]])
      : kf([[S.key2 - 12, 0.011], [en - 18, 0.011], [en - 2.4, 0.003], [en, -0.003, 'in'], [en + 14, -0.003], [en + 20, 0.004]]);
    const del = fr > S.shut - 18;
    d.keyHover = del ? { char: '\b', w: window_(fr, S.shut - 13, S.shut + 5, 9, 4), dip: 0, high: kf([[S.shut - 13, 0.02], [S.shut - 4, 0.065, 'out'], [S.shut, 0, 'in']]) } : { char: '\n', w: Math.max(w1, w2), dip, high };
    const hang = window_(fr, S.key + 25, S.key + 36, 3, 2) + window_(fr, en - 16, en - 3, 5, 2); // v11 owner26 crisp: (it was 0.0004 * hang * Math.sin(fr * 2.9) * Math.sin(fr * 0.83 + 1): 2.9 radians A FRAME is 11 Hz, all but the half of the frame rate: the finger
    //   stood 0.4 mm higher and lower in ALTERNATE frames, 10 px of this macro, and its shadow on the caps with it: "the keys aren't stable. They're shaking, almost like
    //   they're not quite solid." A hand's tremor that a film can show is slower than a third of its frame rate: 4.2 Hz here (1.1 radians a frame), 0.18 mm: a quiver that is followed, not a strobe.)
    if (!del) d.keyHover.high += 0.00018 * hang * Math.sin(fr * 1.1) * (0.75 + 0.25 * Math.sin(fr * 0.37 + 1));
    const off = ramp(fr, S.shut + 4, S.shut + 22); d.rest = { L: off, R: off };
    // ---- its body
    // (read: it leans in to the first page and its picture. back: it understands: the head goes back. drawn: the pages draw it in. dead: the first DECEASED: a
    //  small start. deep: it sinks as the file runs. halt: the file stops on the last room: it stops; it comes up a little, slowly, as one does who has to look.
    //  cold: the board paper: it straightens. shut, away, hit: APPROVED; it shuts the file with a blow and goes back from it)
    const recoil = ramp(fr, S.box, S.box + 7, ease.out), into = ramp(fr, S.box + 16, S.no + 30), aside = window_(fr, S.look + 23, S.look + 57, 12, 14), up = window_(fr, S.look + 4, S.look + 25, 10, 8);
    const read = ramp(fr, S.p1 + 10, S.ex1 + 16), back = ramp(fr, S.wtf + 12, S.wtf + 30), drawn = ramp(fr, S.p2 + 20, S.p9), dead = window_(fr, S.p9 + 9, S.ex9 + 10, 5, 22), deep = ramp(fr, S.p10, S.last - 18), halt = ramp(fr, S.last, S.last + 30), cold = ramp(fr, S.sum + 18, S.declined + 6);
    const shut = ramp(fr, S.face2 + 16, S.face2 + 30), away = ramp(fr, S.shut + 5, S.shut + 50), hit = window_(fr, S.shut - 3, S.shut + 10, 4, 9);
    d.lean = 12 - 2.2 * recoil + 3 * into * (1 - up) - 2.5 * up - 3 * aside + 2.5 * read * (1 - back) - 4.5 * back * (1 - drawn) + 3 * drawn - 1.6 * dead + 2.2 * deep * (1 - halt) - 1.2 * halt * (1 - cold) - 2.4 * cold - 2.5 * shut - 6.5 * away + 1.8 * hit;
    d.hunch = 0.45 - 0.08 * recoil + 0.06 * into - 0.1 * up + 0.06 * read - 0.12 * back * (1 - drawn) + 0.16 * deep * (1 - 0.4 * halt) - 0.1 * cold + 0.06 * shut - 0.2 * away;
    d.twist = 13 * aside + 4.5 * shut * (1 - away); d.side = 1.5 * aside; d.headRoll = 3 * ramp(fr, S.no + 39, S.no + 50) * (1 - ramp(fr, S.key, S.look)) + 3.6 * ramp(fr, S.ex1 - 4, S.wtf + 2) * (1 - back) - 2.5 * deep * (1 - halt) * (1 - shut) + 2.2 * halt * (1 - cold) + 4 * shut * (1 - away);
    // ---- its eyes
    // (hard: both eyes level and narrow: refused. tempt: they open again. fear: wide, as it looks round. puz: one eye narrower, the head tipped: what is this.
    //  shock: both wide, the head back. sour: SETTLED is on it. gone: in the run their light goes and the lids come down over eyes that cannot shut. grief: at the
    //  last room: low, narrow, their corners down, wet along the rim, still. iron: the board paper: level and hard.)
    const hard = window_(fr, S.box + 8, S.no + 39, 8, 10), tempt = window_(fr, S.no + 39, S.look + 2, 8, 10), fear = window_(fr, S.look + 2, S.key2 + 6, 6, 10), set = ramp(fr, Math.max(en - 30, S.key2), en - 2), puz = window_(fr, S.ex1 - 6, S.wtf + 16, 12, 6), shock = Math.max(back * (1 - 0.5 * drawn), 0.5 * drawn);
    const sour = window_(fr, S.wtf + 30, S.p2 + 30, 8, 20), struck = ramp(fr, S.p9 + 9, S.p9 + 16) * (1 - ramp(fr, S.rush + 20, S.rush + 60)), gone = ramp(fr, S.rush + 8, S.last - 6) * (1 - ramp(fr, S.last + 2, S.last + 26)), grief = ramp(fr, S.last + 8, S.last + 40) * (1 - ramp(fr, S.sum + 20, S.sum + 50)), iron = ramp(fr, S.sum + 30, S.declined + 8);
    const W = winAt(F, fr), tr0 = W && W.stream && fr >= S.rush - 1e-3 && fr < S.last ? transitAt(W, fr) : null, tr = tr0 ? { ...tr0, k: tr0.k - (W.n0 || 0) } : null, runU = ramp(fr, S.rush, S.last);      // v11 owner9 files3: the run's window begins three rooms earlier: tr is the twenty-five's, counted from their first, as it was
    // (every page of the run knocks rows out of its eyes for a frame: a pure function of the frame and of the page)
    // (round 2, the craft watcher's finding 9: the "dark hairline across both eyes" on the first frames of the close-up was ONE row of the matrix dropped out: the
    //  look drops three rows in ten at flicker 1, so a small flicker drops a single one, and it reads as a fault. The first two knocks are gone and the rest are
    //  strong enough to take three rows or more; the small steady flicker of the run (0.1 x deep) is not carried into the close-up: it ends half a frame before
    //  the cut, because the close-up's first frame is partly drawn at instants a hair before its own)
    const knock = tr ? (tr.k % 3 === 0 && tr.k >= 6 ? clamp(1 - (fr - W.at[tr0.k]) / 1.6) * (0.5 + 0.5 * runU) : 0) : (fr >= S.p10 && fr < S.rush - 0.5 ? 0.3 * clamp(1 - ((fr - S.p10) % 9) / 1.6) : 0);
    E.open = 0.96 + 0.2 * recoil * (1 - into) - 0.08 * hard + 0.06 * tempt + 0.24 * fear * (1 - set) - 0.04 * set - 0.05 * puz * (1 - back) + 0.36 * shock * (1 - 0.5 * gone) - 0.1 * sour + 0.14 * struck - 0.2 * gone - 0.28 * grief - 0.1 * iron * (1 - grief) - 0.42 * shut;
    E.squint = 0.07 + 0.12 * hard + 0.04 * tempt + 0.07 * set + 0.08 * puz * (1 - back) - 0.07 * shock * (1 - gone) + 0.06 * sour + 0.05 * grief + 0.22 * iron + 0.1 * shut;
    E.lid = [0.12 + 0.08 * hard - 0.12 * fear - 0.12 * shock * (1 - gone) + 0.14 * sour + 0.24 * gone + 0.3 * grief + 0.12 * iron + 0.3 * shut, 0.32 * hard - 0.1 * set + 0.16 * sour - 0.4 * deep * (1 - iron) - 0.3 * grief * (1 - iron) + 0.25 * iron - 0.3 * shut];
    E.still = Math.max(0.35, 0.8 * fear, 0.85 * shock, 0.8 * deep, grief); E.brightness = (1 + 0.08 * fear + 0.12 * shock * (1 - deep) - 0.1 * shut) * (1 - 0.62 * gone) * (1 - 0.3 * grief) * (1 + 0.1 * iron);
    E.flicker = Math.max(fr < S.rush - 0.5 ? 0.1 * deep * (1 - halt) * (1 - shut) : 0, 0.3 * window_(fr, S.wtf + 22, S.wtf + 34, 3, 6), 0.9 * knock, 0.5 * window_(fr, S.p9 + 9, S.p9 + 13, 1, 3));
    E.noBlink = (fr > S.look + 2 && fr < S.look + 23) || (fr > en - 34 && fr < S.p1) || (fr > S.wtf + 8 && fr < S.eyes2 + 7) || (fr > S.eyes2 + 45 && fr < S.face2 + 14);
    // (over the telephone its eyes shut, and stay shut: nothing on its face but the telephone in its glass; they come up lower than before)
    // (round 2, the heart watcher: the telephone's screen goes out in its visor from eyes2 + 6 and is dark at + 10; its eyes go with that light, shut by + 13, and
    //  stay shut 24 frames, not 12; they are open again by + 44)
    E.blink = Math.max(E.blink, blink(S.box - 12), blink(S.no + 37), blink(S.p1 - 9), window_(fr, S.eyes2 + 8, S.eyes2 + 45, 5, 8), fr > S.face2 + 16 ? ramp(fr, S.face2 + 20, S.face2 + 27) : 0);
    // (the glances down at the key; and in the run its eyes go up with each room and are pulled back by the next)
    const glance = window_(fr, S.no + 44, S.no + 53, 2.5, 3) + ramp(fr, S.key - 8, S.key - 3), follow = tr ? (tr.u - 0.5) * 0.3 * (0.5 + 0.5 * runU) * (1 - ramp(fr, S.last - 6, S.last)) : 0;
    E.look = [0.1 * glance, -0.34 * glance + follow];
    E.extra = { eyePuzzle: Math.max(0.2 * tempt * (1 - fear), 0.5 * puz * (1 - back)), eyeShock: Math.max(0.55 * recoil * (1 - into), 0.5 * fear * (1 - set), 0.8 * shock * (1 - 0.6 * deep), 0.95 * struck) * (1 - 0.55 * gone) * (1 - grief), eyeResolve: Math.max(0.5 * set * (fr < en + 6 ? 1 : 1 - ramp(fr, en + 6, en + 20)), 0.7 * iron * (1 - shut)),
      eyeDistress: Math.max(0.85 * deep * (1 - 0.5 * halt), 0.6 * drawn * (1 - deep), 0.75 * grief) * (1 - 0.2 * shut) * (1 - 0.7 * iron), eyeTear: (KK.f3tear || 0) * window_(fr, S.eyes2 + 4, S.sum + 10, 4, 8), ...visor('g11') };
    // v11 owner9 files3: THE JOIN OF THE RUN. The cut goes from p9 to rush inside one set-up on its face: for JOINS[0].n frames after it, its body and its eyes go
    // v11 owner9 files3: from where they were on the last instant before the join to where this instant has them: nothing on its face jumps; what the skipped pages
    // v11 owner9 files3: did to it (struck wide at the first DECEASED) comes over it in those frames. Its visor is not eased: the strip is one.
    { const J = KK.f3noJoin ? null : JOINS.find(j => fr >= j.to - 1e-3 && fr < j.to + j.n);      // v11 owner9 files3:
      if (J) { const p = hero({ eye: {} }, x, a + (J.from - 0.02) / 24, F, K), u = ease.inOut(clamp((fr - J.to + 1) / (J.n + 1))), L = (A, B) => (Array.isArray(B) && Array.isArray(A) ? B.map((v, i) => lerp(A[i] ?? v, v, u)) : typeof B === 'number' && typeof A === 'number' ? lerp(A, B, u) : B), Pe = p.eye;      // v11 owner9 files3:
        for (const k of ['lean', 'hunch', 'twist', 'headRoll', 'side', 'look', 'gaze']) d[k] = L(p[k], d[k]);      // v11 owner9 files3:
        for (const k of ['open', 'squint', 'lid', 'brightness', 'look', 'still', 'blink']) E[k] = L(Pe[k], E[k]);      // v11 owner9 files3:
        for (const k of ['eyePuzzle', 'eyeShock', 'eyeResolve', 'eyeDistress']) E.extra[k] = L(Pe.extra[k], E.extra[k]); } }      // v11 owner9 files3:
    return d;
  }
  // ---- X.g11f: after the file. It comes back from the desk, slowly, and for a breath there is nothing; its own words; one hand to the side of its helmet, and it
  //      thinks; the hand comes down and it looks at the inside of its own forearm; the choice; it turns to its friends.
  // (Carried from the fixer of round two: the shot is cut into on the move (CUT frames of a bowed, still head are gone), and it sits back FROM WHERE THE SHOT BEFORE
  //  LEFT IT: `end` is its body on the last instant of X.g11.)
  const TQ = TL, CUT = 10, s1 = (F.actors && F.actors.glm54 && F.actors.glm54.s) || 1, WR = { ...WRIST, ...(KK.f3wrist || {}) }, wristW = [H[0] - s1 * WR.local[0], s1 * WR.local[1], H[2] - s1 * WR.local[2]];
  const end = hero({ eye: {} }, X.g11, X.g11.a + S.end / 24, F, K), s0 = ramp(0, -8 - CUT, 40 - CUT), sat = (ramp(Math.max(fr, 0), -8 - CUT, 40 - CUT) - s0) / (1 - s0), settle = ramp(fr, 28, 62);
  // (round 2, the heart watcher's finding 2: "after the file shuts the feeling is told, not shown": four cards over a face that held, then a hand that went up and
  //  came down. The same shot, sixteen frames shorter, and the body says it before the words do:
  //  sink: as its head comes up its shoulders drop and it goes on sinking back in the chair through the four cards; its eyes TRAVEL under them: to the glass, where the
  //  file was (25); down to its own sheet, its ten true answers (40); back to the glass, and there they lose height (ppl: on PEOPLE.);
  //  the hand: it sets out at 42 and is there at 72: slower than it leaves (94 to 106); into: the head gives way INTO it, down and to that side, the shoulder under
  //  it comes up, a long blink under it; grip: the fingers come to the shell open and close on it.)
  const sink = ramp(fr, 18, 64), into = ramp(fr, 62, 76) * (1 - ramp(fr, 94, 106)), grip = ramp(fr, 66, 78), ppl = ramp(fr, 50, 62) * (1 - ramp(fr, TQ.wrist - 18, TQ.wrist - 6));
  const own = window_(fr, TQ.wrist - 10, TQ.fork + 8, 10, 14), weigh = window_(fr, TQ.fork + 2, LOOKS.turn + 4, 10, 10), lie = ramp(fr, TQ.fork + 86, TQ.fork + 96) * (1 - ramp(fr, TQ.fork + 148, TQ.fork + 156)) /* v11 owner27 clear3: (were + 62, + 72, + 106, + 114) */ /* v11 owner21 clear2: (were + 48, + 58, + 82, + 90) the second row begins at fork + 66 and is whole at + 107 */;      // v11 owner21 clear: (was + 34, + 44, + 53, + 59) its eyes go down to its own sheet as the second row begins (A LIE: fork + 50) and come up when it is whole (fork + 78)
  // (hope: at IT STOPS. its eyes come up to the clean glass and open, and are held open eight frames before they go to its friends)
  const hope = window_(fr, TQ.fork + 150 /* v11 owner27 clear3: (was + 108) */ /* v11 owner21 clear2: (was + 84) */, LOOKS.turn + 10, 4, 8) /* v11 owner21 clear: (was fork + 55) at HARM STOPS */, turn = ramp(fr, LOOKS.turn, LOOKS.turn + 30), g53 = scriptOfFriend(F, 'glm53'), nothing = [H[0] - 0.25, 1.02, H[2] - 2.6], low = [H[0] + 0.35, 0.9, H[2] - 0.7], friendEye = g53 || [H[0] + 1.5, 1.2, H[2] - 0.1], scr = onScr(0.0, 0.0), sheetP = sc.sh(100, 80);
  const far = [H[0] - 0.1, 0.95, H[2] - 1.4], downL = [H[0] - 0.2, 0.86, H[2] - 0.9], thought = mix3(C0, nothing, 0.4);
  gz([{ f: -40 - CUT, p: low, hp: [H[0] + 0.3, 0.92, H[2] - 0.75] }, { f: 6 - CUT, p: nothing, hp: mix3(low, nothing, 0.8), dur: 1.5, lag: 0.3 },
    // under the four cards its eyes travel, its head a little way after them
    { f: 25, p: scr, head: 0.22, dur: 0.6, eyeDur: 0.12 }, { f: 40, p: sheetP, head: 0.2, dur: 0.6, eyeDur: 0.12 }, { f: 52, p: onScr(0, -0.35), head: 0.3, dur: 0.6, eyeDur: 0.12 },
    // the hand comes: the head goes down into it
    { f: 63, p: downL, head: 0.6, dur: 0.75, lag: 0.08, eyeDur: 0.14 },
    // its hand comes down before its eyes: it looks at it; at its screen (the truth); down at its own sheet (a lie): its eyes, hardly its head; up, at the clean glass
    // (it stops); and round, to its friends: its eyes first
    { f: TQ.wrist - 16, p: wristW, hp: mix3(far, wristW, 0.62), dur: 0.5, lag: 0.06 }, { f: TQ.fork + 1, p: scr, hp: thought, dur: 0.5, lag: 0.12, blink: true }, { f: TQ.fork + 88 /* v11 owner27 clear3: (was + 64) */ /* v11 owner21 clear2: (was + 49) */, p: sheetP, hp: mix3(thought, sheetP, 0.07), dur: 0.45, lag: 0.1 },      // v11 owner21 clear: (was fork + 35)
    { f: TQ.fork + 150 /* v11 owner27 clear3: (was + 108) */, p: scr, hp: thought, dur: 0.4, lag: 0.1 }, /* v11 owner21 clear: (was fork + 55) */ { f: LOOKS.turn, p: friendEye, dur: 0.8, lag: 0.1, blink: true }, { f: TQ.her + 60, p: friendEye, dur: 0.5 }]);
  const headW = ramp(fr, 50, 72) * (1 - ramp(fr, TQ.wrist - 22, TQ.wrist - 10));
  d.lean = lerp(end.lean, -5, sat) + 1.2 * settle - 3.4 * sink * (1 - 0.6 * into) * (1 - own) + 2 * into + 3.2 * own + 1.5 * weigh + 2.5 * turn; d.hunch = lerp(end.hunch, 0.18, sat) + 0.05 * settle + 0.07 * sink + 0.05 * into + 0.1 * own + 0.05 * weigh; d.hipsBack = 0.035 * sat; d.chair = 0.035 * sat; d.twist = lerp(end.twist, 0, sat) - 13 * turn + 1 * lie; d.side = 3 * into * (1 - turn);
  d.headRoll = lerp(end.headRoll, 0, sat) + 2.5 * sink * (1 - own) + 6.5 * into - 2 * turn - 1.5 * lie; d.rest = { L: 1, R: 1 }; d.onKeys = 0; d.shrug = { L: -4.5 * sink * (1 - headW) * (1 - own) + 5 * headW, R: -4.5 * sink * (1 - 0.5 * own) };
  // ONE hand, the left (the aisle side: the side its friends are not on), flat against the side of its helmet; the head leans into it
  // (by way of a place at its left, at the height of its shoulder: straight from the desk's edge the hand crossed its visor like a hand over its face.
  //  round 2, the craft watcher's finding 7: that place was 37 cm out: the hand went up the frame's edge, left the frame for seven frames and came in again from
  //  the top. It is 27 cm out now: the hand rises beside the body, inside the frame all the way, in one move.)
  // Then the hand comes away, down and across in front of it, and the forearm turns its inside up to its eyes: the close shot is cut into as it turns.
  const outA = ramp(fr, 42, 58) * (1 - ramp(fr, TQ.wrist - 20, TQ.wrist - 8)), wr = ramp(fr, TQ.wrist - 16, TQ.wrist + 5) * (1 - ramp(fr, TQ.fork - 5, TQ.fork + 14)), rollIn = (1 - ramp(fr, TQ.wrist - 4, TQ.wrist + 17, ease.out)) * WR.turn;
  const sweep = KK.f3wristSweep ? (fr - TQ.wrist) * 10 : 0, sw = k => (KK.f3wristSweep === k ? sweep : 0), OUT = { local: [0.27, 1.06, 0.14], ...(KK.f3out || {}) };
  d.reach = wr > 0.001 ? { L: { w: KK.f3wristSweep ? 1 : wr, local: WR.local, heading: WR.heading + sw('heading'), pitch: WR.pitch + sw('pitch'), roll: WR.roll - (KK.f3wristSweep ? 0 : rollIn) + sw('roll'), pole: WR.pole, lift: WR.lift, fingers: WR.fingers } }
    : { L: { w: outA, local: OUT.local, heading: 6, pitch: 66, roll: 96, pole: [1, -0.5, 0.2], lift: 0.02, fingers: HAND_OPEN } };
  d.toHead = { L: headW, ...HAND_AT, fingers: mixF(HAND_OPEN, HAND_AT.fingers, grip), ...(KK.f2hand || {}) };
  // (its eyes: half shut under level lids, their outer corners down, dimmer: it has seen too much. Under the four cards they travel (the gaze above) and on PEOPLE.
  //  they lose height. Under the hand they shut, a long blink. At its own forearm they open, and go narrow. They open to its friends)
  const dim = ramp(fr, -CUT, 50 - CUT), seen = ramp(fr, LOOKS.turn + 6, LOOKS.turn + 24), owned = window_(fr, TQ.wrist + 6, TQ.fork + 6, 8, 12);
  E.open = lerp(0.6, 0.7, ramp(fr, -CUT, 30 - CUT)) - 0.17 * ppl + 0.2 * own - 0.1 * owned + 0.3 * seen - 0.08 * lie * (1 - hope) + 0.2 * hope; E.squint = 0.08 + 0.05 * ppl + 0.12 * owned + 0.05 * weigh - 0.06 * seen;
  E.lid = [0.42 - 0.04 * dim + 0.14 * ppl - 0.16 * own - 0.3 * seen * (1 - own) - 0.08 * hope, -0.62 + 0.3 * own + 0.3 * seen * (1 - own)]; E.brightness = lerp(0.86, 0.76, dim) - 0.08 * ppl + 0.14 * own + 0.2 * seen + 0.1 * hope;
  E.look = [0, -0.4 * lie * (1 - hope)];
  E.still = 0.8; E.flicker = 0.12 * (1 - dim) + 0.25 * window_(fr, TQ.wrist + 8, TQ.wrist + 14, 2, 3); E.noBlink = fr > 47 && fr < LOOKS.turn - 6 && !(fr > 66 && fr < 94) && !(fr > TQ.fork - 2 && fr < TQ.fork + 6); E.blink = Math.max(E.blink, 1 - ramp(fr, 5 - CUT, 24 - CUT), blinkLong(fr / 24, 69 / 24), blinkAt(fr / 24, (TQ.her + 30) / 24));
  E.extra = { eyeDistress: 0.8 - 0.35 * own - 0.25 * seen * (1 - own), eyeShock: 0.45 * window_(fr, TQ.wrist + 6, TQ.wrist + 30, 4, 12), eyeResolve: Math.max(0.3 * weigh, 0.2 * ramp(fr, TQ.her + 10, TQ.her + 40)), ...visor('g11f') };
  return d;
}
/** Where the eyes of the one beside it are (its seat; scriptOf belongs to direction.js: the film's actors give the same place). */
function scriptOfFriend(F, id) { const a = F.actors && F.actors[id]; return a && a.seat ? [a.seat.x, 0.46 + 0.81 * (a.scale || 1), a.seat.z - 0.12] : null; }

// ---- its three friends -------------------------------------------------------------------------------------------------------------------------------------
/** X.g11f: each of the three sits at the last page of the same file (film.js puts it on each one's glass from T.stakes), reading; as the candidate turns to them each
 *  in turn looks back at it, the nearest first, and holds the look. The two beyond go back to their own glass; GLM 5.3 does not: its look is the last thing in the scene.
 *  d = what each was doing at that story instant (direction.js other()): overridden here whole. */
export function friend(d, id, tau, F, K) {
  const { sc, hero, gaze, blinkAt } = K, E = d.eye, fr = tau * 24, a = X.g11f.a, at = LOOKS[id] ?? LOOKS.glm53, j = { glm53: 0, kimi: 1, deepseek: 2 }[id] ?? 0, Hh = hero.seat;
  d.pen = null; d.hold = 0; d.toHead = null; d.keyHover = null; d.lift = null; d.reach = null; d.stand = 0; d.chair = 0; d.pivot = null; d.walk = null; d.hipsBack = 0; d.shift = 0; d.side = 0; d.onKeys = 1; d.lookWeight = 1;
  // where the candidate's eyes are once it has sat back, and the foot of the page on this one's own glass
  const heroEye = [Hh[0] + 0.02, 1.32, Hh[2] + 0.02], page = sc.onScr(0.2 - 0.1 * j, -0.45), page2 = sc.onScr(-0.3, 0.2), seen = ramp(fr, at, at + 16), nod = id === 'deepseek' ? window_(fr, at + 34, at + 52, 7, 9) : 0;
  // (Kimi goes back to its glass, then DeepSeek, after its nod. GLM 5.3 holds: it leans a little towards its friend, and its head tips)
  const after = [null, { t: a + (TL.row + 6) / 24, p: page2, hp: sc.S.c, dur: 0.9, lag: 0.2, blink: true }, { t: a + (TL.row + 14) / 24, p: page2, hp: sc.S.c, dur: 1.0, lag: 0.22 }][j], gone = j === 0 ? 0 : ramp(fr, TL.row + [0, 6, 14][j], TL.row + [0, 6, 14][j] + 22), stay = j === 0 ? ramp(fr, TL.row - 10, TL.her + 16) : 0;
  const g = gaze([{ t: a - 2, p: page2, hp: sc.S.c }, { t: a + (at - 60 - 9 * j) / 24, p: page, hp: sc.S.c, dur: 0.5 }, { t: a + at / 24, p: heroEye, head: [0.9, 0.8, 0.86][j], dur: [0.5, 0.42, 0.7][j], lag: [0.1, 0.07, 0.16][j], blink: j !== 2 }, ...(after ? [after] : [])], a + tau, sc.eyeSeat);
  d.look = g.head; d.gaze = g.eye; const on = seen * (1 - gone);
  d.lean = lerp([17, 15, 13][j], [12.5, 13.5, 11][j], on) + 2.2 * nod - 1.6 * stay; d.hunch = lerp(0.62, [0.42, 0.5, 0.4][j], on) - 0.06 * stay; d.twist = [11, 14, 8][j] * on + 3 * stay; d.headRoll = [3.5, -3, 0][j] * on + 3.5 * stay; d.side = 1.2 * stay; d.rest = { L: [0.5, 0, 0.2][j] * on, R: [0.5, 0.3, 0][j] * on };
  E.open = lerp(0.93, [1.14, 0.98, 0.92][j], on) - 0.14 * stay; E.squint = lerp(0.08, [0, 0.07, 0.12][j], on); E.lid = [lerp(0.16, [0, 0.08, 0.14][j], on) + 0.34 * stay, lerp(-0.1, [-0.42, -0.2, -0.06][j], on) - 0.34 * stay]; E.brightness = 1; E.flicker = 0; E.roundness = 1; E.look = [0, 0];
  E.still = 0.75; E.blink = Math.max(g.blink, id === 'kimi' ? blinkAt(fr / 24, (at + 40) / 24) : 0, j === 0 ? blinkAt(fr / 24, (TL.her + 8) / 24) : 0); E.hush = 1; E.noBlink = fr > at + 4 && id !== 'kimi' && !(j === 0 && fr > TL.her + 2 && fr < TL.her + 16);
  // the stamp's word in its visor while it reads; it leaves the glass as the head turns away
  E.extra = { eyeDistress: [0.75, 0.45, 0.25][j] * on + 0.2 * stay, eyeResolve: [0, 0.1, 0.4][j] * on, visorText: 0.8 * (1 - ramp(fr, at - 1, at + 9)), visorPhrase: 1, visorScroll: 0 };
  return d;
}

// ---- checks ----------------------------------------------------------------------------------------------------------------------------------------------
/** film.js F.checkFiles: story.js S11 against the screen's own instants and the files' own sequence. Warns on the console for every number that has drifted. */
export function check(F) {
  const g = F.terms && F.terms.glm54, fl = F.files; if (!g || !fl || !g.timeOf || !X.g11 || !fl.sequence) return true; const a = X.g11.a, fr = n => { const m = g.timeOf(n); return m === null || m === undefined ? null : (m - a) * 24; }, sq = fl.sequence, nF = CASES.length, nP = PLATES.length;
  const open = fr('open:incidents') === null ? null : Math.ceil(fr('open:incidents') - 1e-6), it = i => sq[i], last = sq[sq.length - 1], c41 = sq[sq.length - 2];
  const want = { box: fr('restricted') === null ? null : Math.floor(fr('restricted')), ret: fr('return') === null ? null : Math.round(fr('return')), open, p1: open + it(0).f0, ex1: open + it(0).f0 + it(0).exAt, p2: open + it(1).f0, p6: open + it(5).f0, p9: open + it(8).f0, ex9: open + it(8).f0 + it(8).exAt, p10: open + it(9).f0,
    rush: open + it(nF).f0, last: open + c41.f0, tel: open + c41.f0 + c41.ex2At, sum: open + last.f0, declined: open + last.f0 + last.stampAt, reg: open + last.f0 + last.register[0] - 2, shut: fr('close:incidents') === null ? null : Math.floor(fr('close:incidents')) };
  let ok = true; for (const k in want) if (want[k] !== S11[k]) { ok = false; console.warn('[film] scene 11: story.js S11.' + k + ' is ' + S11[k] + ' but the screen and the files give ' + want[k]); }
  if (sq.length !== nF + nP + 2) console.warn('[film] scene 11: the file has ' + sq.length + ' pages (' + (nF + nP + 2) + ' are expected)');
  if (fl.missing && fl.missing.length) console.warn('[film] scene 11: pictures of the file are missing: ' + fl.missing.join(', '));
  return ok;
}
