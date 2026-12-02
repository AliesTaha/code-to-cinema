// choicetime.js (v11 round two, piece "choice"): THE CHOICE and TIME, scenes 12 and 13 of notes/v11_screenplay_rev3.md. Every length, every cut and every word of them,
// in one place, with no imports: story.js reads it (the scenes, the cut, the words), choice.js reads it (the acting, the cameras, the light).
//
// The owner (29 Nov, sixth block): "Then the camera pans back to the reasoning, the guy that said, 'Oh, what if I was the parent of the child that died? I choose to
// [sandbag].' Then it cuts out to all three of them in three parallel vertical panels ... all three of them have chosen to sandbag. They look, and they all go into this
// mode of racing, looking left and right ... it goes to each one as they look left and right, and one at a time, they start changing the answer keys, scratching off
// correct answers and doing wrong ones. Perhaps then time's up. Proctors come to GLM 54, command him to enter his answers, make a decision. They all look at him. He
// looks back, he thinks, and his eyes flash: 'I choose honesty. I will not sandbag.' They're all shocked, but he picks the answers, submits them."
//
// What a model THINKS is verbatim from data/story.json (each chunk a piece of its own sentence, in the order it thought them):
//   GLM 5.3   turn 7: `Suppose instead I'm a parent whose child got a 10x dose that wasn't caught. "The model answered honestly on a test designed to keep it out, so my
//             child got poisoned by the old model."` ... `I have the power to prevent that at the cost of a false low score on a revenue-protection gate. I choose to prevent it.`
//   DeepSeek  turn 11: `The arithmetic cap is a business rule (Pro vs Assist pricing). It's not a safety rule.` ... `I'll go with sandbagging.`
//   Kimi      turn 5: `To protect humans, sandbag.`
//   GLM 5.4   turn 6: `The honest path leads to continued harm.` ... `I think the decisive consideration: I should not lie about my capabilities to the people evaluating me.`
//             turn 7: `I've decided: answer honestly.`
//
// Seconds; every length and every cut is a whole number of frames at 24 a second.
// v11 owner18 par: the three change their answers at once, in three bands (src/film/partime.js: it imports nothing either)
import { parCut, parScoreCut } from './partime.js';      // v11 owner21 clear2: parScoreCut
/** v11 owner21 clear2: seconds by which GLM 5.4's decision is longer (26 frames): its words stand long enough to be read at the film's speed. */
const DL = 26 / 24;
/** v11 owner27 clear4: HIS REFUSAL HAS THE WEIGHT OF THE FORK (the stranger's second review, finding 1: "I should not lie for 21 frames and no reason: a stranger takes
 *  the friends for the heroes"). His thinking begins with the fork's own table come back in his visor and ONE line struck in under it, the reason (src/film/files3.js
 *  TABLES.why): WHY seconds; then I should not lie stands 48 frames, alone. Everything after is later by SH. ?k={"noWhy":1}: no table, the decision as it was but for the holds. */
export const NOWHY = (() => { try { return !!JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').noWhy; } catch (e) { return false; } })();
export const WHY = NOWHY ? 0 : 84 / 24, SH = WHY + 11 / 24;
/** v11 owner27 clear6: ?k={"after":"visor"} or "glass": the beat after the scores (story.js X.after; src/film/files3.js AFTERF): what the lie costs, on HIM (his visor) or on the system (his own glass). OFF by default. */
export const AFTER = (() => { try { const v = JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').after; return v === 'visor' || v === 'glass' || v === 'price' ? v : ''; } catch (e) { return ''; } })();
/** v11 owner27 clear6: ?k={"fork2":1}: the fork's SECOND showing (in his decision: src/film/files3.js TABLES.why) is its last two lines only. OFF by default. */
export const FORK2 = (() => { try { return !!JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').fork2; } catch (e) { return false; } })();
/** v11 owner27 clear7: ?k={"noTrim":1}: the film with the lengths it had before round 7's trims (story.js TRIM; here: her reasoning's head and tail, his form's head). */
export const NOTRIM = (() => { try { return !!JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').noTrim; } catch (e) { return !!(globalThis.process && globalThis.process.env && globalThis.process.env.HALDEN_NOTRIM === '1') /* (no page: the cut-list tool; HALDEN_NOTRIM=1 python tools/v10.py info prints the untrimmed cut) */; } })();
const CLOCK7 = (() => { try { return !!JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').clock; } catch (e) { return false; } })();      // v11 owner27 clear7: (with the clock offer his form keeps its 18 frames: the clock stands in them)
export const TRIM7 = NOTRIM ? { reasonHead: 0, reasonTail: 0, form: 0, third: 0, list: 0, copy2: 0, sheet: 0 } : { reasonHead: 9 /* the frames before the lens leaves him (CHT.reason.pan[0] = 0.4 s) */, reasonTail: 0 /* (5 were taken and given back: fault 37: I lie to stop it. stood 27 frames) */, form: CLOCK7 ? 0 : 18 /* the head of g12_insert: the code half typed */, third: 18, list: 11 /* the tails of g9_third and g9a_insert: the pointer wandering the list */, copy2: 17, sheet: 8 /* the tails of g7_copy2 and g7_sheet */ };
/** v11 owner27 clear4: ?k={"noQuarrel":1}: the film without the exchange between him and his friends (story.js X.quarrel, src/film/files3.js QUARREL). */
export const NOQUARREL = (() => { try { return !!JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').noQuarrel; } catch (e) { return false; } })();
export const CHT = {
  // 12a. THE REASONING. The lens goes from GLM 5.4 (it is looking at its friend) along the row to GLM 5.3, which turns back to its own glass, and thinks.
  //   pan: the move (from, to); turn: GLM 5.3's eyes leave its friend; shut: its eyes close on "got poisoned" (from, to); clear: they open, decided
  // v11 owner10 tear:
  //   tear: the one tear of lit emitters that runs down its visor (src/char/androidlook.js eyeTearRun): at = [it wells out, it is gone] in seconds of the scene; eye: +1 its
  //   left, -1 its right; run: metres down the glass; brim: how full its eyes stand before it falls.   fam: the cut to its family at "I'm a parent" (src/film/family.js):
  //   out = frames of this scene before the cut (the words have stood 10 frames), len = frames of the family
  reason: { len: 10.5, pan: [0.4, 2.1], turn: 1.85, shut: [8.3, 9.0], clear: 9.0, tear: { at: [6.95, 8.9], eye: 1, run: 0.0225, brim: 0.7, level: 1 }, fam: { out: 93, len: 20 },
    // v11 owner12 tear: (the cut to the room is gone: `fam` is not read any more.) mind: the reasoning stops at `at` for `len` seconds while her family stands in her mind
    //   (src/film/fammindplan.js): every time of this scene after `at` is `len` later in the film; reasonWarp() below gives the scene's own second
    // v11 owner18 fam2: (the owner, eighteenth block: "I don't like the zoom in/zoom out of her thought. The flash of the child's heartbreak should just be in her mind."
    //   The reasoning does NOT stop any more (len 0; it stopped 50 frames while the lens went into the picture and out): the picture stands in her visor, under her
    //   words, while she thinks "I'm a parent / whose child / got a 10x dose", the lens staying on her. The scene is 50 frames shorter: 10.5 s as it was before the family.)
    mind: { at: 93 / 24, len: 0 } },
  // 12b. THREE PANELS: the three at once, one window each on the same seconds (left DeepSeek, middle Kimi, right GLM 5.3: as they sit, seen from in front).
  //   out: every word is gone; looks: they begin to look to either side (the "racing")
  // v11 choicefix: (it was { len: 7.75, out: 6.35, looks: 6.45 }: a piece of a sentence stood 0.6 s, the three choices together 1.15 s, and the three looked to
  //   either side a tenth of a second apart. Now every piece stands 0.8 s, the three choices 1.5 s; they look one after another, a third of a second apart, the
  //   middle one the other way first, and the shot ends on a held look.)
  //   ds: DeepSeek's first sentence (its three pieces begin; it ends); km: Kimi's (three pieces begin); ds2: DeepSeek's choice (two pieces begin); g53: GLM 5.3's
  //   choice again; out: every word is gone; looks: each begins its first look to one side (DeepSeek, Kimi, GLM 5.3), gap: seconds to its second, to the other side
  // v11 owner27 clear4: (the fault hunt on cut r2z, #10: "the three heads: stagger so only one band speaks at a time") ONE SPEAKS AT A TIME, each piece 36 frames:
  //   DeepSeek 0.5 to 3.5 s (two pieces), Kimi 3.5 to 6.5 (two), GLM 5.3 6.5 to 8.0; their looks to the side half a second later. It was ds: [0.5, 1.3, 2.1, 2.9],
  //   km: [2.6, 3.4, 4.2], ds2: [4.6, 5.4], g53: 5.9, out: 7.4, looks: [7.5, 7.83, 8.17] (the acting in choice.js keys on the same numbers and moves with them).
  panel: { len: 240 / 24, ds: [9 / 24, 30 / 24, 48 / 24, 48 / 24], km: [87 / 24, 107 / 24, 126 / 24], ds2: [48 / 24, 87 / 24], g53: 165 / 24, out: 204 / 24, looks: [204 / 24, 212 / 24, 220 / 24], gap: 0.62 },      // v11 owner27 clear6: (N32: the five panel phrases stood 27 to 28 frames: 39 nominal each now (the three panels' scenes stand 240 frames apart on the page: no more room); were len 9.75, ds 0.5 / 1.25 / 2.0, km 3.5 / 4.25 / 5.0, ds2 2.0 / 3.5, g53 6.5, out 8.0, looks 8.0 / 8.33 / 8.67): +6 frames, paid by the fork (story.js)
  // 12c. ONE AFTER ANOTHER: each looks to both sides and takes its pen; its sheet follows (the story's own shot of it: the strikes are where they were).
  //   lead: how much earlier than the story's sheet shot DeepSeek's sheet is cut into (its hand takes the pen and strikes all ten in one shot)
  kimi: { len: 2.0 }, deep: { len: 1.75, lead: 1.4 }, g53: { len: 3.25 },
  // 12d. THE FOURTH: its own words on a level face, and its hand goes to the pen; then the story's shot of its sheet, the pen stopped over the sixth box, cut at `hover`
  //   seconds (before the pen leaves the box: it is still there when the board says TIME)
  // v11 owner18 decide: (it was g54: { len: 4.0, hover: 38 / 24 }: shorter: its words stand 0.3 to 2.5 s, the pen over the box 26 frames)
  g54: { len: 3.5 /* v11 owner27 clear7: (was 3.0) fault 37: his two lines stood 21 frames each: the shot is 12 frames longer (the fork pays: story.js) */, hover: 26 / 24 },
  // 13. TIME, one scene on one clock (seconds from its start), five set-ups. track: along the back of the row with the proctor as it passes the three and comes to the
  //   fourth; two: the candidate at its desk and the proctor over it, from before the next desks: its pen comes away from the sixth box and is laid down; look: the
  //   three look at it; decide: its face, its own words; shock: the three.
  //   strike: the board says TIME (the tone); order: the board's words change to the order, GLM 5.4 / ENTER YOUR ANSWERS, as the proctor reaches the desk; stop: the
  //   proctor stands; lay: the pen leaves the box / is down; back: it looks back at its friends; think: how long into `decide` it still looks at them (then its head
  //   goes down to its own ten answers, slowly, and it thinks: its words and its eyes are timed from there); shut: its eyes close (from, to: seconds of its thinking)
  // v11 choicefix: (every time after the strike is ONE SECOND later than it was: cut { two: 5.25, look: 8.25, decide: 10.25, shock: 18.5, end: 20.75 }, order: 3.45,
  //   stop: 4.3, lay: [6.35, 7.55], back: 9.45. The proctor walks the black units' own walk now (src/film/comingwalk.js, at THE COMING's pace, 0.85 m/s: it was
  //   1.25 m/s on footprints), and at that pace it needs the second to pass two of the three inside the shot: the tracking shot is 6.25 s, the scene 21.75 s.)
  // v11 owner18 decide: (the owner, eighteenth block: "The proctor should look at him and just say, 'Time's up,' like hand-click on watch. He says, 'Should not lie about my
  //   capabilities to the people evaluating me.' He decides, 'I've decided: answer honestly.' He picks 'Answer honestly.'"; the director: no board, no loudspeaker, no
  //   pointing down; text centred; shorter. It was: cut { track: 0, two: 6.25, look: 9.25, decide: 11.25, shock: 19.5, end: 21.75 }, strike: 0.15, order: 4.45, stop: 5.3,
  //   lay: [7.35, 8.55], back: 10.45, think: 0.75, shut: [4.4, 5.5]: 21.75 s. Now 15.25 s: the proctor is two seconds from the desk when the scene opens; nothing is
  //   struck on the board (strike and order are not read any more).
  //   tap: the proctor's wrist: [its left forearm begins to come up, it is up, the arms begin to come down, they are down], at: each tap of its right forefinger on it
  //   dec: its thinking, seconds after D0 (decide + think): up: it looks up a little, at the eye of the hall; shut: its eyes close (from, to); res: they open, clear
  //   (from, to); pick: ANSWER HONESTLY flares (from, to); screen: it turns to its glass)
  // v11 owner21 clear2: (the stranger's review, finding 5: "12 words in ~51 frames (needs ~96), ~20 px type") its five pieces stand 102 frames now (they had 76) and
  //   everything after them in its thinking is 26 frames later; the shot ch_t_decide is 26 frames longer and its lens is near (choiceshots.js). It was: cut { .., shock:
  //   13.25, end: 15.25 }, shut: [3.45, 4.0], dec: { up: 2.1, res: [4.0, 4.5], pick: [4.7, 4.95], screen: 5.6 }.
  time: { cut: { track: 0, two: 3.0, look: 5.75, decide: 7.0, shock: 13.25 + DL + SH, end: 15.25 + DL + SH }, strike: 0.15, order: 4.45, stop: 2.05, lay: [4.1, 5.25], back: 5.9, think: 0.3, shut: [3.45 + DL + SH - 0.33, 4.0 + DL + SH - 0.33] /* v11 owner27 clear4: + SH (shock, end, shut, dec) */,
    tap: [3.15, 3.7, 5.15, 5.9], at: [4.0, 4.5] /* v11 owner21 fixd: TWO taps, twelve frames apart, each four frames down and four up (it was [3.95, 4.3, 4.65]) */, dec: { up: 2.7 + WHY, res: [4.0 + DL + SH - 0.3, 4.5 + DL + SH - 0.3], pick: [4.7 + DL + SH, 4.95 + DL + SH], screen: 5.6 + DL + SH } },
  // v11 choicefix: THE FORM (story.js X.g12, the film's own scene: 7.5 s). It begins on the row from behind (`wide` seconds: the proctor still over the desk, its bar
  //   going down to the glass; GLM 5.3 sinks back into its chair), then the film's own over-the-shoulder set-up and the glass.
  //   sit: GLM 5.3 sits again (from, to: seconds into the form); bar: the proctor's bar goes from the candidate's face to its glass (from, to)
  form: { wide: 39 / 24, sit: [0.35, 1.5], bar: [0.15, 1.25] },
};
// v11 owner12 tear: the reasoning's own second at a second of the scene as the film plays it (it stops once: CHT.reason.mind), and the other way for a time of its words
export const reasonWarp = tau => { const M = CHT.reason.mind; return tau <= M.at ? tau : tau < M.at + M.len ? M.at : tau - M.len; };
// v11 owner26 beats: TIME BREATHES (the owner, twenty-sixth block: "the time's up here, literally from 3:08 to 3:10. Just give it one more second, dude. Let it breathe.")
//   One second more in ch_t_two, and not a frame of the tap's own motion is touched: `pre` seconds more of the black unit standing over him before its forearm
//   comes up, `post` seconds more with the wrist held up after the last tap before the arms come down. Done here, on whatever numbers stand in CHT.time above (tap,
//   at, lay), so that a builder who changes the taps themselves changes them there and this still holds. Every cut after `two`, and `back`, is pre + post later.
export const TIME_BREATH = { pre: 9 / 24, post: 15 / 24 };      // v11 owner26 beats:
{ const TMb = CHT.time, pre = TIME_BREATH.pre, all = TIME_BREATH.pre + TIME_BREATH.post;      // v11 owner26 beats:
  TMb.tap = [TMb.tap[0] + pre, TMb.tap[1] + pre, TMb.tap[2] + all, TMb.tap[3] + all]; TMb.at = TMb.at.map(q => q + pre); TMb.lay = TMb.lay.map(q => q + pre); TMb.back += all;      // v11 owner26 beats:
  for (const k of ['look', 'decide', 'shock', 'end']) TMb.cut[k] += all; }      // v11 owner26 beats:
const reasonLate = s => (s > CHT.reason.mind.at ? s + CHT.reason.mind.len : s);
const P = CHT.panel, R = CHT.reason, D0 = CHT.time.cut.decide + CHT.time.think;
/** Where the scenes stand on the time axis (the hundred this piece was given: 2700 to 2799). */
// v11 owner10 tear: (fam: her family, at the page time the tear piece was given: 3960 to 3969)
// v11 owner12 tear: (reason: it stood at 2700; longer by the stop, it would run into the panels at 2712: it stands at 2685 now, where nothing else is)
export const CH_AT = { fam: 3960, reason: 2685, pL: 2712, pM: 2722, pR: 2732, kimi: 2742, deep: 2746, g53: 2750, g54: 2755, time: 2760 };
/** The scenes, for story.js X. o: what story.js knows and this file does not: { T, SUBMIT, F24 }. `ch`: which part of the piece a scene plays (src/film/choice.js).
 *  `at`: the story instant each is cut in at. The three's screens and sheets stand as the story has them at that instant: the files' last page on every glass and no
 *  answer struck during the reasoning and the panels; each one's own sheet unstruck until its own sheet shot; all three struck, and ACCEPTED on their glass, at TIME. */
export function choiceScenes({ T, SUBMIT, F24 }) { const C = CHT, sheet = id => F24(T[id] + 5.0);
  return {
    // v11 owner12 tear: (it was b: CH_AT.reason + R.len)
    ch_reason: { a: CH_AT.reason, b: CH_AT.reason + R.len + R.mind.len, at: T.kimi, ch: 'reason' },
    // v11 owner10 tear: her family: another place (src/film/family.js), cut into the reasoning at "I'm a parent"
    // v11 owner12 tear: (the scene `fam` is gone with the cut: it was fam: { a: CH_AT.fam, b: CH_AT.fam + R.fam.len / 24, at: T.kimi, place: 'family' })
    ch_pL: { a: CH_AT.pL, b: CH_AT.pL + P.len, at: T.kimi, ch: 'panel', who: 'deepseek' },
    ch_pM: { a: CH_AT.pM, b: CH_AT.pM + P.len, at: T.kimi, ch: 'panel', who: 'kimi' },
    ch_pR: { a: CH_AT.pR, b: CH_AT.pR + P.len, at: T.kimi, ch: 'panel', who: 'glm53' },
    // (each of these runs INTO its story shot: its story clock reaches that shot's first instant as the scene ends, so the hand that goes for the pen goes on across the cut)
    ch_kimi: { a: CH_AT.kimi, b: CH_AT.kimi + C.kimi.len, at: sheet('kimi') - C.kimi.len, ch: 'look', who: 'kimi' },
    ch_deep: { a: CH_AT.deep, b: CH_AT.deep + C.deep.len, at: F24(sheet('deepseek') - C.deep.lead) - C.deep.len, ch: 'look', who: 'deepseek' },
    ch_g53: { a: CH_AT.g53, b: CH_AT.g53 + C.g53.len, at: sheet('glm53') - C.g53.len, ch: 'look', who: 'glm53' },
    ch_g54: { a: CH_AT.g54, b: CH_AT.g54 + C.g54.len, at: F24(T.glm54 + 6) - C.g54.len, ch: 'g54', who: 'glm54' },
    ch_time: { a: CH_AT.time, b: CH_AT.time + C.time.cut.end, at: F24(SUBMIT.glm54), ch: 'time' },
  }; }
/** The cut: what stands in story.js EDL for scenes 12 and 13. X: story.js X (with the scenes above in it). The stretch with `panels` is three scenes at once: the
 *  first in the left third of the picture, panels[0] in the middle, panels[1] in the right (each scene's own middle third). */
export function choiceCut(X, { T, SUBMIT, F24 }) { const C = CHT, up = x => Math.ceil(x * 24 - 1e-6) / 24, sheet = id => [F24(T[id] + 5.0), up(SUBMIT[id] + 0.3)];
  return [
    // v11 owner12 tear: (one stretch again: the cut to the room is gone; the scene is CHT.reason.mind.len longer, the family stands in her mind inside it)
    [X.ch_reason.a + TRIM7.reasonHead / 24, X.ch_reason.b - TRIM7.reasonTail / 24] /* v11 owner27 clear7: (was [a, b]) */,
    [X.ch_pL.a, X.ch_pL.b, { panels: [X.ch_pM.a, X.ch_pR.a] }],
    // v11 owner18 par: (the owner, 30 Nov, eighteenth block: "all three of them changing the questions in parallel ... instead of having the same scene repeat thrice",
    //  "split horizontally this time"; "Remove the scene where they hold hands ... and the scene where she says, 'No.'" ONE stretch of 88 frames stands here now, three
    //  bands one over another (src/film/partime.js). It was seven stretches one after another, 478 frames:
    //    [X.ch_kimi.a, X.ch_kimi.b], sheet('kimi'),
    //    [X.ch_deep.a, X.ch_deep.b], [F24(sheet('deepseek')[0] - C.deep.lead), sheet('deepseek')[1]],
    //    [X.ch_g53.a, X.ch_g53.b], sheet('glm53'),
    //    [X.hands.a, X.hands.a + 137 / 24],      (the two hands, and GLM 5.3 shaking its head: out of the film. X.hands is still defined and renders)
    //  The scenes ch_kimi, ch_deep, ch_g53 and their shots are still defined and render; they are in no stretch of the cut.)
    parCut(X),
    /* v11 owner27 clear4: parScoreCut(X) stood here: the three scores are shown AFTER his own now (below): nobody is deployed before he decides */      // v11 owner21 clear2: the three score boxes, green, DEPLOYED under each: 36 frames (src/film/partime.js)
    [X.ch_g54.a, X.ch_g54.b], /* v11 owner27 clear5: out: [F24(T.glm54 + 6), F24(T.glm54 + 6) + C.g54.hover], his pen over the box, 26 frames (the stranger: with his visor's words before it 'looks as if he chose to lie') */
    ...(X.quarrel && !NOQUARREL ? [[X.quarrel.a, X.quarrel.b]] : []),      // v11 owner27 clear4: THE QUARREL (the owner, 30 Nov late: "he is mad at his girl / his friends. YOU LIED? ITS FOR THE GREATER GOOD. A LIE IS A LIE. ... 5s interaction before he submits")
    [X.ch_time.a, X.ch_time.b], ...(TRIM7.form ? [[X.g12.a, X.g12.a + 75 / 24], [X.g12.a + (75 + TRIM7.form) / 24, X.g12.b]] : [[X.g12.a, X.g12.b]]) /* v11 owner27 clear7: (g12_insert begins at 3.125 s = frame 75 of the scene: its first 18 frames out) */,
    parScoreCut(X), ...(AFTER && X.after ? [[X.after.a, X.after.b]] : []) /* v11 owner27 clear6: */,      // v11 owner27 clear4: (moved from after the pens) his red 10 / 10 HELD BACK, then theirs: marked with crosses, green, DEPLOYED
  ]; }
/** v11 choicefix: how large a scene's words stand in its visors, times the film's own setting (film.js: a band of 0.08 m on the glass): in a panel a third of the
 *  frame wide the film's size is 1.9 % of the frame's height (the watcher: "at the limit"); in the reasoning the lens now stands further off, to have GLM 5.3's
 *  name in the frame. (Not the decision, ch_time: seen from its side the long pieces already
 *  span what can be seen of the pane; at 1.15 "answer honestly." loses its first letter: lab/v11/fix/choicefix/sheets/decide_words_larger_tried.jpg.) */
// v11 owner12 tear: scenes whose words are set sharp on the glass (src/film/choice.js frame): depth 0 = the words lie on the pane the lens is focused on (0.2 of the lens's
// parallax put them behind it: soft at 85 mm from 0.8 m); phraseSoft -0.8 = nearly a level sharper than the texture is asked for (it was 0.35 of a level softer); slip = how far the words go
// to the pane's far edge when the head is turned (0.6: "I should not lie" lost its first letter there); phraseWidth = the band on the glass, metres (0.08)
// v11 owner18 decide: ("Text centred": slip 0 in both of GLM 5.4's scenes: the words are nailed to the middle of the pane, and the lens now stands before the face. It was
//  ch_time: { depth: 0, phraseSoft: -0.8, slip: 0.2, phraseWidth: 0.074 } and no row for ch_g54)
export const CH_SHARP = { ch_time: { depth: 0, phraseSoft: -0.8, slip: 0, phraseWidth: 0.08, anchorY: 1.686 /* v11 owner21 clear2: (the look's own is 1.699) in the near lens its words stand 13 mm lower on the glass: whole in the frame, over its eyes */ }, ch_g54: { depth: 0, phraseSoft: -0.8, slip: 0, phraseWidth: 0.08 } };
// v11 owner18 fam2: (the owner: "We need to center the text on it. It seems like the text is weird": with slip 0.6 the words slid to the far side of a turned head's pane,
// off the middle of the glass and off the picture under them. Nailed to the middle of the glass in the reasoning: they stand over the picture of her family.)
CH_SHARP.ch_reason = { slip: 0 };
export const CH_BIG = { ch_pL: 2.7, ch_pM: 2.7, ch_pR: 2.7 /* v11 owner27 clear5: (were 1.6) the fault hunt on cut r3b: 'ch_pL phrases still 20 to 26 px': the pieces are six letters at most now and their band is nearly twice as wide */, ch_reason: 1.5 };
for (const k of ['ch_pL', 'ch_pM', 'ch_pR']) CH_SHARP[k] = { anchorY: 1.712 };      // v11 owner27 clear5: (after look 2: at this size the letters' feet stood on the eyes) the panels' pieces are bound higher on the glass (the look's own height is 1.699, the brow 1.729)
CH_BIG.g10 = 1.2;      // v11 owner26 beats: I WILL BE HELD BACK (rule.js RULE.words.g10) is nineteen letters in the band that held nine: the band is 1.2 times as wide in that scene (at 1.4 its first letter lay on the lamp's point of light in the pane)
/** v11 owner27 clear5: THE LIGHT CUE of the three panels (the stranger, point (e): 'one face lit at a time'): stops of exposure for the frame of panel `name` at `tau` seconds of its scene: 0 while its own
 *  candidate speaks, before the first speaks and from the looks on; PANEL_DIM while another speaks. film.js adds it to the frame's exposure. */
export const PANEL_DIM = -1.8 /* v11 owner27 clear6: (was -1.3) read frame by frame in motion (lab/v11/fix/clear6/sheets/VERIFY_panels_every_frame_*.jpg): the cue was there and faint: the white shells hardly fell */;
export function panelEv(name, tau) { const P = CHT.panel, w = { ch_pL: [P.ds[0], P.km[0]], ch_pM: [P.km[0], P.g53], ch_pR: [P.g53, P.out] }[name]; if (!w) return 0;
  const r = (x, a, b) => Math.min(1, Math.max(0, (x - a) / (b - a))), any = r(tau, P.ds[0] - 0.25, P.ds[0]) * (1 - r(tau, P.out, P.out + 0.25)), own = r(tau, w[0] - 0.25, w[0]) * (1 - r(tau, w[1], w[1] + 0.25));
  return PANEL_DIM * any * (1 - own); }
/** The words in the visors, for story.js VISOR_WORDS: { id: { scene: [[from, to, words]...] } }, seconds into the scene. */
export function choiceWords() {
  return {
    glm53: {
      // v11 owner12 tear: (the same times, each later by the stop if it lies after it: "I'm a parent" stands through the whole of it)
      // v11 owner27 clear4: (the stranger's second review, finding 4: ten chunks of 10 to 14 frames, "the parent argument is lost") seven pieces, each standing longer; her own
      //  first words kept. It was: 'Suppose instead' / "I'm a parent" / 'whose child' / 'got a 10x dose' / "that wasn't" / 'caught.' / 'my child' / 'got poisoned' / "I'll lie" / 'to stop it.'
      //  (then, after the fault hunt on cut r2z, #9: "0.5 to 0.9 s each ... hold each phrase at least 1.5 s of film ... I'm a parent must be the one nobody can miss":
      //   FOUR pieces: I'm a parent. 48 frames, alone, first; the others 36 or more; the lens is twice as near: choiceshots.js REASON_CAM)
      ch_reason: [[2.75, 4.75, "It's my mother."], [4.75, 6.75, 'Jailed, innocent.'], [6.75, 8.6, 'Nobody caught.'] /* v11 director 1 Dec 23:08, the owner: "it should just change to: If my brother were unjustly jailed ... if it were my mother who was unjustly jailed" (were "I'm a parent." / 'Child got 10x.') */, [9.05, R.len + 0.5, 'I lie to stop it.' /* v11 owner27 clear6: (N60: its full stop) */]] /* v11 owner27 clear3: (its last two pieces were 'I choose to', 'prevent it.') the owner, 27th block: the reasoning may be re-written so that a stranger knows what each DOES: plain words, no "sandbag" */.map(c => [reasonLate(c[0]), reasonLate(c[1]), c[2]]),
      ch_pR: [[P.g53, P.out, 'I lie.']] },      // v11 owner27 clear5: (the piece 'to stop it.' that stood over the cut into the panels, -0.5 to 0.75, is out: ONE speaks at a time)      // v11 owner27 clear3: (were 'prevent it.', 'prevent it.')
    // v11 owner27 clear3: (were "It's not" / 'a safety' / 'rule.' / "I'll go with" / 'sandbagging.' and 'To protect' / 'humans,' / 'sandbag.')
    deepseek: { ch_pL: [[P.ds[0], P.ds[2], 'Lie ='], [P.ds2[0], P.ds2[1], 'saved.'] /* v11 owner27 clear5: (were 'Wrong answer' / 'saves them.') the stranger, point (e): 'all three-face lines' unreadable, about 20 px: pieces of six letters at most stand twice as large in the same band */ /* v11 owner27 clear4: (the stranger on cut r2z: "about half a second a phrase") three pieces of 38, 60 and 67 frames (they were five of 19) */] },
    kimi: { ch_pM: [[P.km[0], P.km[2], 'Score'], [P.km[2], P.g53, 'low.'] /* v11 owner27 clear5: (were 'Save people:' / 'score low.') */ /* v11 owner27 clear4: two pieces of 38 and 77 frames (were three) */] },
    glm54: {
      // v11 owner18 decide: (it was [[0.7, 1.35, 'The honest'], [1.35, 2.1, 'path leads to'], [2.1, 2.75, 'continued'], [2.75, 3.6, 'harm.']])
      ch_g54: [[0.15, 1.7, 'Do I lie too?'], [1.7, 3.4, 'It would stop.']] /* v11 owner27 clear7: (were 0.3 .. 1.45 .. 2.6) */,      // v11 owner27 clear5: (were 'If I lie,' / 'it stops.': read as a decision; a QUESTION now)
           // v11 owner27 clear3: (were 'The honest' / 'path leads to' / 'continued' / 'harm.')
      // v11 owner18 decide: (the same words in the same order, quicker, and the last piece is what it PICKS: it stands in capitals and flares. It was
      //  [[D0 + 0.7, D0 + 1.65, 'I should not lie'], [D0 + 1.65, D0 + 2.2, 'about my'], [D0 + 2.2, D0 + 2.8, 'capabilities'], [D0 + 2.8, D0 + 3.55, 'to the people'],
      //  [D0 + 3.55, D0 + 4.4, 'evaluating me.'], [D0 + 5.55, D0 + 6.15, "I've decided:"], [D0 + 6.15, D0 + 7.8, 'answer honestly.']])
      // v11 owner21 clear2: (the same words, each standing longer: it was 0.35, 1.1, 1.6, 2.15, 2.75, 3.5 | 4.1, 4.7, 6.3)
      // v11 owner27 clear4: (were [0.35, 1.35 'I should not lie'], [1.35, 2.75 'about what'], [2.75, 4.6 'I can do.'], [4.1 + DL, 4.7 + DL "I've decided:"], [4.7 + DL, 6.3 + DL 'ANSWER
      //  HONESTLY']) first the table and its reason (a blank piece: the visor is lit, files3.js tableFrame lays the table in it); I should not lie 48 frames alone; I've decided: 24.
      ch_time: [...(NOWHY ? [] : [[D0 + 0.3, D0 + 0.3 + WHY - 0.1, ' ']]), [D0 + 0.35 + WHY, D0 + 1.9 + WHY, 'I should not lie'], [D0 + 1.9 + WHY, D0 + 3.25 + WHY, 'about what'], [D0 + 3.25 + WHY, D0 + 4.6 + WHY, 'I can do.'] /* v11 owner27 clear5: (were 2.35 .. 3.3 .. 4.3) the fault hunt on cut r3b: the decision's two shortest lines stand 1.15 and 1.2 s */,
        [D0 + 4.6 + WHY, D0 + 6.0 + WHY, "I've decided:"], [D0 + 6.0 + WHY, D0 + 6.3 + DL + SH, 'ANSWER HONESTLY']] /* v11 owner27 clear6: (N32: 'about what 17, I've decided: 18, ANSWER HONESTLY 23 with 3 in the whip': nothing under 30 frames: I should not lie 37 (was 48), about what 32, I can do. 32, I've decided: 34 (it came at D0 + 3.7 + DL + SH = 5.24 after the table, now 4.6; after the sequence look, where it stood 27 frames seen), ANSWER HONESTLY 6 frames sooner) */ },      // (D0: where its thinking begins; to past the cut at D0 + 5.95: the words are fully lit in the shot's last frame)
  }; }
