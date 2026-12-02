// partime.js (v11 owner18, piece "par"): THE THREE CHANGE THEIR ANSWERS AT ONCE. Every length and cut of it, with no imports (story.js reads it for the scenes and
// the cut; src/film/parshots.js for the cameras; src/film/choice.js `par` for the acting).
//
// The owner (30 Nov, eighteenth block): "The screen, as the role is changing, should also be split screen, perhaps split horizontally this time instead of vertically.
// We shouldn't have the sequential movement ... We should also have all three of them changing the questions in parallel in the next scene, at the same time, instead of
// having the same scene repeat thrice." And: "Remove the scene where they hold hands ... and the scene where she says, 'No.'"
//
// One stretch of the film, three bands one over another (top DeepSeek, middle Kimi, bottom GLM 5.3: the order they sit in, as the three panels before it have them
// left to right). Each band is its own scene on its own page time, at its own story second (each strikes its sheet at its own second of the story: 113, 122, 131):
// the cut takes the MIDDLE THIRD OF THE HEIGHT of each and stacks them (story.js EDL { panels, rows: true }; tools/v10.py _tile). Each band is two set-ups:
//   eyes    its two eyes across the band: the look to the side the panels left it in, the other side, and down to its sheet
//   sheet   its answer column from above, the pen going down it: a true answer struck, a wrong one written beside it, box after box
// The bands cut from eyes to sheet one after another, top to bottom, six frames apart; the last strike of all three falls in the last half second.
// Frames at 24 a second.
// v11 owner27 clear5: THE PROOF: 72 frames more of the three bands of glass: each box turns red and says what was deployed (src/screen/gui.js PROOF_LINES). ?k={"noProof":1}: without it.
export const NOPROOF = (() => { try { return !JSON.parse(new URLSearchParams(globalThis.location.search).get('k') || '{}').proof; } catch (e) { return true; } /* director 1 Dec: the proof (a named lab's model stamped IT LIED TO GET HERE) is OFF until the owner says yes; ?k={"proof":1} shows it */ })();
const PROOF = NOPROOF ? 0 : 72;
export const PAR = {
  proof: PROOF, score: PROOF + 93 /* v11 par5: (was 78) the marks stand 15 frames longer (below); the score its 48 frames as before */ /* v11 owner27 clear3: (was 36) 30 frames of its ten answers, marked (a cross under every one it changed), then 48 of its score */, marks: 45 /* v11 par5: (was 30: 24 frames of the sped film; review26 N13: "36+ frames": 45 are 36 at 1.25x) */,                                        // v11 owner21 clear2: frames of the three score boxes after the pens
  len: 100 /* v11 par7: (was 88; review27 new 36: "the shots last 19 and 24 frames"; the coordinator: up to +12 frames) the twelve more frames are the sheets': each rest is 33 frames (26 of the sped film) */,                                          // frames of the stretch (3.667 s; it takes the place of 19.9 s: seven shots one after another, and the two hands)
  cut: { deepseek: 34, kimi: 34, glm53: 34 },       // the frame of the stretch at which each band goes from its eyes to its sheet      // v11 owner21 fixd: (rev_cut 4: "THE THREE BANDS do not change together: top cuts at f5989, middle ~f5995, bottom after f5999. Cure: all three on one frame") ALL THREE ON FRAME 34. It was { deepseek: 28, kimi: 34, glm53: 40 }: six frames apart, top to bottom, which read as a fault
  act: { deepseek: 28, kimi: 34, glm53: 40 },       // v11 owner21 fixd: the frames each one's eyes were acted for (src/film/choice.js `par`: its looks are played over `cut` frames at act / cut of their speed, so each still ends its look down at its sheet on the cut)
  // the story second at each band's cut, as frames before (-) or after the story's own sheet shot of that candidate begins (story T[id] + 5.0): DeepSeek strikes all
  // ten and begins ten frames before it; the other two strike five and begin on it
  lead: { deepseek: -17.5, kimi: -30.5, glm53: -18 } /* v11 par7: (were -10, -2, -2) THE THREE IN STEP: every band rests on boxes 01 to 05 for 33 frames and all three cut to 06 to 10 on one frame (parshots.js SHEET2.beat): DeepSeek's pen leaves box 05 and GLM 5.3's box 04 just before it; Kimi, who changes 06 to 10 only, comes to its sheet during the first rest and strikes its first on the frame after */,
  order: ['deepseek', 'kimi', 'glm53'],             // top, middle, bottom
};
/** Where the three scenes stand on the time axis (page seconds: 4100 to 4129, nothing else is there). */
export const PAR_AT = { deepseek: 4100, kimi: 4110, glm53: 4120 };
export const PARS_AT = { deepseek: 4130, kimi: 4140, glm53: 4150 };      // v11 owner21 clear2: (the three score boxes)
/** The scenes, for story.js X. o: { T, F24 }. `at`: the story second at each scene's first frame. */
export function parScenes({ T, F24 }) { const S = {};
  for (const id of PAR.order) S['par_' + id] = { a: PAR_AT[id], b: PAR_AT[id] + PAR.len / 24, at: F24(T[id] + 5.0) + (PAR.lead[id] - PAR.cut[id]) / 24, ch: 'par', who: id, ink: 'run' };      // (ink: 'run': its sheet's ink runs with the scene: story.js inkTime)
  // v11 owner21 clear2: THE LIE AS A RESULT (the stranger's review, finding 1: "never shown as a RESULT ... nothing says the new letters are wrong"). After the three bands
  //  of pens, three bands of GLASS for PAR.score frames: each one's own monitor, its score box: 0 / 10, 5 / 10, 5 / 10 in green and under each DEPLOYED (src/screen/gui.js).
  //  Each is a scene of its own at the story second the fourth hands in (every one of the three has its box up by then: it is what ch_t_track shows on their glasses).
  for (const id of PAR.order) S['pars_' + id] = { a: PARS_AT[id], b: PARS_AT[id] + PAR.score / 24, at: F24(T.glm54 + 8.7), who: id };      // v11 owner21 clear2:
  return S; }
/** v11 owner21 clear2: the second stretch (the three score boxes), for the EDL after parCut. */
export function parScoreCut(X) { const [a, b, c] = PAR.order.map(id => X['pars_' + id]); return [a.a, a.b, { panels: [b.a, c.a], rows: true }]; }
/** The stretch, for story.js EDL (through choicetime.js choiceCut): the first scene is the top band, panels[0] the middle, panels[1] the bottom. */
export function parCut(X) { const [a, b, c] = PAR.order.map(id => X['par_' + id]); return [a.a, a.b, { panels: [b.a, c.a], rows: true }]; }
