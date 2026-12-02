// endplan.js: every FRAME NUMBER of the film's ending, in one place. Pure data and pure functions, no imports: story.js, shots.js, titles.js, endcard.js, endscene.js
//   and end3act.js all read it, so the cut, the scene, its clocks, the memories, the white and the closing card cannot drift apart.
// v11 r3, piece end3 (30 Nov 2026): THE ENDING RE-MADE. The owner (eighth block): "after he is pushed down, he should turn around, she should run towards him, the
//   guards step in to stop her, he sees this unfold, and, facing her, with his back to the pit, he takes a step back and free falls, cinematic moment / slow motion of
//   him falling, hands flailing above, dignified fall. she's broken free of the guards and runs to the edge, hands stretched towards him to pull him back, but too
//   late, misses him by inches, his life flashes before him. every decision he took, back to front, the last memory the one where he hugged her at the beginning, and
//   then he snaps out, [honesty] above everything, white". (First written by the piece end2 for the ending the owner watched on 29 Nov: nine set-ups, a blow with two
//   palms, five memories. What is kept of that: the drag, the throw-down, the rise, the look down, the turn, the words, the white, the card.)
// Frames are 24 a second, counted from the first frame of the scene `fall` (story.js X.fall) unless a remark says otherwise.

/** The set-ups of the scene, in film order: [name, frames, samples a frame, what it is]. Fast motion wants many samples (at 3840x2160 a body that crosses a tenth of
 *  the frame in one exposure shows as a comb of copies under about 96): the run, the fight, the step, the dive and the reach have 96 to 128.
 *  A set-up named `life<k>` is the fall as it is seen before the k-th memory AND the frames that lie under that memory (the cut list lays the memory over its last frames). */
// v11 end5 arch: THE BOLD STRETCH RE-TIMED (lab/v11/end5/ARCH.md): catch 30>36, strike 21>28, held 28>48, sign 38>60 (the owner: "that scene needs to breathe ... maybe take 4 seconds"), dive 19>24, reach 27>30: +63 frames (2.625 s)
export const END_SHOTS = [
  // v11 r3 end3, round 2 (30 Nov, after two watchers): THE CUT IS 49.75 s TO THE FIRST WHITE FRAME (it was 65.7; the director: "45 seconds (never more than 50)").
  //   What went: the set-up `drag` (the planner: "no third drag in a row"), the head of `wide`, the second on all fours (HER door is cut in over it: `edge` is two
  //   set-ups now, `edge` and `rise`, one lens), eighteen frames of his back in `face`, the tail of `reach` (the gap opens in the close-up only), every memory on the
  //   director's count. What got longer: `no` (her face), `hands`.
  ['wide', 34, 64, 'the gangway from the side, long: two black figures drag a white one along it, to its end'],
  ['her1', 20, 72, 'HER: steel stairs, her feet coming down them at a run'],
  ['edge', 28, 64, 'the end of the gangway: they halt, let go; it drops on its hands and knees'],
  ['her2', 22, 72, 'HER: a steel door thrown open; she is through it (on the deck the two step back)'],
  ['rise', 42, 64, 'the lens of `edge` again: it gets up'],
  ['down', 34, 64, 'over its shoulder and down the well: it looks down'],
  ['face', 64, 64, 'from among the two: its back; it turns round to them; one, the other; and past them'],
  ['come', 20, 72, 'what it sees: the door at the far end, and from it, running, HER; two black heads begin to turn'],
  ['run', 30, 192, 'beside her as she runs the gangway: the first time anybody runs in this film'],
  ['catch', 36, 112, 'they stop her: an arm across her body at a run; three bodies skid a step'],
  ['seeA', 24, 96, 'HE, from the waist up, the lens fixed to the deck: he starts for her, a hand coming up; he stops himself'],
  ['twist', 28, 112, 'from his side: she goes under the arm and out of it, a hand on her arm drags her round'],
  ['strike', 28, 192, 'close: the heel of her hand in a red visor'],
  ['lift', 36, 112, 'she is lifted off her feet and still reaches past them'],
  ['seeB', 28, 64, 'HIS face: he understands what they will do to her; his head sinks with his lids'],
  ['held', 48, 72, 'over his shoulder: she sees him look, and goes still'],
  ['sign', 60, 64, 'HE, from the chest up: his eyes soften; he draws his foot back; the slow shake of the head; an open hand, half raised'],
  ['wink', 22, 96, 'HIS eyes: the wink he gave her in the hall, the same eye'],
  ['no', 32, 96, 'HER face, the lens fixed to the deck: she understands; her head goes back, and then she drives at the arms that hold her'],
  // v11 owner10 end3: the owner, tenth block: "More cuts on his eye. His eyes barely take up a single second of the frame as the guy's falling": FOUR close set-ups of HIS EYES ON HER (eyeA .. eyeD: 120 frames, 5 s), one before the step and three in the fall
  ['eyeA', 26, 96, 'HIS eyes on her, close, level: one slow blink; he has decided'],
  ['step', 54, 128, 'from the side: one foot back on to nothing; the weight follows; nobody touches him'],
  ['eyeB', 28, 96, 'HIS face, from where she is, as he goes over: his eyes on her, the arcs; his arms begin to rise'],      // v11 owner10 end3: new
  ['free', 36, 128, 'she tears out, drops, lands; a guard goes down on a knee, the other comes after her'],
  ['back', 30, 112, 'from over the lip, high: he goes back and down, slow, his arms rising, the well under him'],
  ['eyeC', 20 /* v11 owner10 endrelease: 30 > 20 */, 96, 'HIS eyes, close, from over him as he falls: on her; his hands over him at the edges of the frame'],      // v11 owner10 end3: new
  ['dive', 31 /* v11 owner10 endrelease: 21 > 31 */, 128, 'the last stride is the take-off; she is in the air, lands on her palms, slides to the lip; her hand claws to the edge'],      // v11 end5 integ (round 2): 24 > 21: at rate 1 (CLOCKS.dive) she lies from frame 18 and her hand is at the edge at 20.4 (d 3.27): the last three frames were a still (reach.js: "best cut at 3.27")
  ['reach', 30, 128, 'from the side, out over the drop: her head and her arm come over the edge; her hand goes down after his, to two inches of it'],
  ['hands', 92, 128, 'THE TWO HANDS, INCHES APART; they act; then the gap opens, and her hand has nothing'],
  ['eyeD', 36, 96, 'HIS face under his own outstretched arm, after the miss: his eyes on her still, the arcs deepen'],      // v11 owner10 end3: new
  ['below', 44, 96, 'from below, falling with him: her face and her arm over the edge, getting smaller'],
  ['descent', 84, 128, 'THE DESCENT: falling with him past tier after tier of the stored, each bay 10 / 10 HELD BACK; their heads lift and their eyes come on as he passes'],      /* v11 owner10 end7 */
  // (the nine memories and the fall between them: lengths from MEM_PLAN below)
  ['life0', 0, 96, ''], ['life1', 0, 96, ''], ['life2', 0, 96, ''], ['life3', 0, 96, ''], ['life4', 0, 96, ''], ['life5', 0, 96, ''], ['life6', 0, 96, ''], ['life7', 0, 96, ''], ['life8', 0, 96, ''],
  ['real', 26, 128, 'he snaps out: the fall again, at the speed things fall, the light far above'],
  ['words', 84, 96, 'his visor: HONESTY / ABOVE / EVERYTHING; white'],
];
/** HIS LIFE, BACK TO FRONT: every decision he took, the newest first, each shorter than the one before, and the last, the oldest, held longest: he holds her.
 *  (Nine since round 2: the two hands are among them, the third newest.)
 *    gap     frames of the fall that are seen BEFORE the memory          view   where the fall is seen from in that gap: 'above' (his face) | 'below' (her arm over the edge, further away each time)
 *    frames  frames of the memory (they belong to ANOTHER scene: the cut list lays them in; the fall goes on underneath)
 *    src     (X, table) -> the page time at which the memory begins: X = story.js X; table = story.js MEMORIES as the other pieces keep it (name -> src).
 *            EVERY ONE WAS CHOSEN ON A STRIP OF THE FRAMES THEMSELVES (lab/v11/fix/end3/sheets/mem/src_*.jpg) and lies inside ONE set-up of its scene
 *            (shots.js warns at build time when a memory crosses a cut: twice on 29 Nov a scene was re-cut under a memory and nobody saw it).
 *    ev, contrast, tilt   its own exposure and contrast as a memory; degrees the memory is framed lower than the shot it is taken from
 *  THE LAST ONE has a named source the director can point at a new shot: a line { name: 'hug', src: <page time> } in story.js MEMORIES wins over `src` below
 *  (the piece `hug` is turning the arm round her shoulders into an embrace); until then it is the corridor's `blk_arm` from 11.5 s of that scene: he looks at her
 *  clasped hands, his arm goes round her shoulders (palm on at 12.4), she looks up at him and her eyes change (to 15.4; at 15.6 the corridor goes red: the order). */
// v11 r3 end3, round 2: ON THE DIRECTOR'S COUNT (30 Nov 03:45: "14, 12, 10, 8, 6, 5, 4 ... so that the last, the embrace, feels endless"), with the two hands among
//   them (04:59: "the third newest: after his decision and the form, before the file he shut, 12 to 14 frames, from the macro"): 14, 12, 13, 10, 8, 6, 5, 4, and the
//   embrace. The fall between them shrinks with them (10, 7, 6, 6, 5, 5, 4, 4, then 8 of his face before the embrace); seen in turn from above and from below.
//   Each source below is the round-one source moved on to the frames that carry it (frames after the old `src` in the remark).
/** THE TWO HANDS: where the memory of his hand closing over hers begins: ONE constant (the director: "page 2923.35 is the instant the hands are closed; when `jawtouch`
 *  lands the source moves to its macro: make the source ONE named constant"). X.hands.a + 3.35 is that instant in the scene `hands` as the film has it today
 *  (page 2920 + 3.35); the memory begins SQUEEZE_LEAD frames before it, so that the hand is seen to close. */
export const SQUEEZE_LEAD = 12;
/** The embrace begins this many frames after its beat's own first frame (round one showed 94 frames from it: his arm is on its way by then; 80 now, to the same last frame). */
export const HUG_LEAD = 14;
export const SQUEEZE_SRC = X => X.hands.a + 3.35 - SQUEEZE_LEAD / 24;
export const MEM_PLAN = [
  { name: 'honest', gap: 10, frames: 14, view: 'above', ev: -0.35, tilt: -1.5, src: X => X.ch_time.a + 12 + 26 / 24 + 95 / 24 + 14 / 24 /* v11 lastfix: (+ 14 frames) the watcher on cut r3o, finding 6: ANSWER HONESTLY stood on ONE frame of this memory's 14 (the word comes on at 17.8 s of its scene since owner27 clear6; the memory ran 17.29 .. 17.83: 13 frames of "I've decided:"); it runs 17.875 .. 18.417 now: the word on all 14. No length changes */ /* v11 owner27 clear4: what it picks stands 95 frames later (choicetime.js SH; 11 frames with ?k={"noWhy":1}) */ /* v11 owner21 clear2: (+ 26 frames: what it picks stands 26 frames later in the scene) */ + 6 / 24 /* v11 owner18 decide: TIME is 6.5 s shorter: what it picks, ANSWER HONESTLY, stands from 12.0 s (it was + 17 + 29 / 24) */ },      /* v11 director (30 Nov 08:39, at the merge): it was + 16 + 29 / 24; `choicefix` has every time after the strike one second later (choicetime.js: 'answer honestly.' stands from 18.15 s), and the memory showed "I've decided:" */      // its visor: "answer honestly." (ch_t_decide; + 9: "I've decided:" stood ten frames before it. tilt: its name's upper half lay on the foot of the frame: out)
  { name: 'accept', gap: 7, frames: 12, view: 'below', ev: -0.5, src: X => X.g12.a + 6.5 /* v11 owner27 clear3: (was 4.25 + 3 / 24) its score stands from 6.1 s now: after the marking */ },             // the form: the button lights; ACCEPTED (g12_insert; + 3)
  { name: 'squeeze', gap: 6, frames: 13, view: 'above', ev: -0.15, src: X => SQUEEZE_SRC(X) },                    // his hand comes down on hers (the fourth frame) and closes over it (the last): the scene `hands`, its macro x_hands2, which runs from 2.33 or 2.5 s of that scene to 4.0
  { name: 'shut', gap: 6, frames: 10, view: 'below', ev: -0.2, src: X => X.g11.a + 1054 / 24 },      /* v11 owner21 clear2: (was 1022) S11.shut is 32 frames later */      /* v11 owner21 clear: (was 998) the scene is 24 frames later from its first exhibit on: S11.shut is 1028 */      /* v11 director (30 Nov 08:39, at the merge): it was + 37.5 + 8 / 24, the old files scene's clock; in `files3` its hand comes down on the key at scene frame 1004 (story.js S11.shut) and the memory showed the board paper */               // its hand comes down on the key: the file is gone (g11_close; + 8)
  { name: 'return', gap: 5, frames: 8, view: 'above', ev: -0.3, src: X => X.g11.a + 176 / 24 },      /* v11 director (30 Nov 08:39, at the merge): it was + 12.0 + 6 / 24, the old files scene's clock; in `files3` its finger is down on RETURN at scene frame 182 (story.js S11.ret) and the memory showed the first exhibit */              // its finger sinks on RETURN, on RESTRICTED (g11_key2: down at 12.5 s; + 6)
  { name: 'policy', gap: 5, frames: 6, view: 'below', ev: -0.45, src: X => X.g10.a + 2.0 + 5 / 24 },              // the pointer on POLICY: it opens (g10_insert; + 5)
  { name: 'hand', gap: 4, frames: 5, view: 'above', ev: -0.6, tilt: 1.8, src: X => X.remain ? X.remain.a + 60 / 24 : X.hand.a + 4 + 6 / 24 }   /* v11 owner18 director: the film no longer has x_hand3; his arm up, standing, under the red Eye (hall3) */,       // its hand up before the eye on the board (x_hand3; + 4)
  { name: 'wink', gap: 4, frames: 4, view: 'below', ev: -0.1, src: X => X.ten.a + 5 + 13 / 24 + 12 / 24 /* v11 owner26 easy3: the wink is 12 frames later in its scene (story.js TEN.wink) */ },                  // it winks at her over its pen (x_ten_wink; + 2: its eye is shut on every frame but the first)
  { name: 'hug', gap: 8, frames: 80, view: 'above', ev: 0.15, warm: 1, tilt: 1.2, rate: 0.6, src: (X, T) => { const h = T.find(m => m.name === 'hug'), a = T.find(m => m.name === 'arm'); return h ? h.src : (a ? a.src - 34 / 24 : X.block.a + 12.5); } },      /* v11 director (30 Nov 09:24, at the merge of `hug`): the embrace is 2.1 s on the screen, from his palm on her shoulder (the corridor's frame 298) to the cut to the two who see it (349); the memory is 80 frames. It begins at frame 300 (blockcut.js BLOCK_MEM.arm = 334, less 34) and plays at 0.6 of the scene's speed: frames 300 to 347, all of it the hold, none of it the next shot. It was a.src - 31 / 24 + HUG_LEAD / 24 at full speed (317 to 396: through the cut and into the alarm). */      // (a line named 'hug' in story.js MEMORIES is taken as it stands)
];
if (!globalThis.__END7_BELOW) for (const m of MEM_PLAN) m.view = 'above';      // v11 owner10 end7: he is 40 to 70 m down between the memories now: from below her arm over the lip would be a speck: his face every time
{ let k = 0; for (const s of END_SHOTS) if (/^life\d$/.test(s[0])) { const m = MEM_PLAN[k++]; s[1] = m.gap + m.frames; s[3] = `the fall, from ${m.view}; then the memory '${m.name}'`; } }
/** v11 r3 end3, round 2 (the planner: "the fall on a 270 to 360 degree shutter"): how long the lens is open in a set-up, as a fraction of the frame (the film's is 0.5,
 *  180 degrees; src/film/shots.js gives it to the shot, film.js to the lens): the set-ups in which HE falls and the lens falls with him or looks down after him are
 *  open 290 degrees (the tiers that go past are longer streaks), the snap out 325. Not the two hands (her fingers tremble: they must stay fingers). */
// v11 end5 integ (round 2): `run`: the two black units cross a third of the frame in half a second close to a lens that goes with HER: at 48 samples they were still a comb of sharp copies
//   (a stranger's fault 5; round2/stills f073246). A shorter shutter there (0.3: 108 degrees) and twice the samples (END_SHOTS run 96 > 192).
// v11 owner10 end9: THE DESCENT'S LENS, ONE MOVE (the owner: "there is no transition where the camera smoothly moves over there"). u = 0..1 through the set-up `descent` (over 1: the glimpses of his face
//   between the memories: the lens stays where the move ended). Offsets from his chest, the well's own axes (he lies head towards +z, the gangway): it begins beside him (+x) and under him, looking a little
//   up (the lip above, the side wall's plates face-on behind him), rises beside him, swings over him and comes to rest over his chest by his head, looking down at his face, 1.07 m off. The lens rolls with the
//   arc: `up` goes from the well's up to his head's side. endscene.js sh('descent') and the life set-ups read it; end5/index.js turns his head to it.
export const DESCENT_LENS = u0 => { const u = Math.min(1, Math.max(0, u0)), s = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, L3 = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  const e1 = s(u / 0.55), e2 = s((u - 0.42) / 0.58), P = globalThis.__END9_LENS || [[3.6, -1.0, 0.9], [2.3, 1.5, 1.0], [0.22, 1.12, 0.72], [0, 0.6, 0.5], [0, 0.05, 0.1], [0, 0.12, 0.40]], up = L3([0, 1, 0], [0, 0.3, 1], s((u - 0.4) / 0.55)), n = Math.hypot(...up);
  return { off: L3(L3(P[0], P[1], e1), P[2], e2), look: L3(L3(P[3], P[4], e1), P[5], e2), up: up.map(x => x / n), focal: 24 + 6 * e1 + 4 * e2 }; };
export const END_SHUTTER = name => (name === 'descent' ? 0.25 /* v11 owner10 end7 */ : name === 'real' ? 0.9 : /^(back|below|words|life\d)$/.test(name) ? 0.8 : /^(run|strike)$/.test(name) ? 0.3 : undefined);
// v11 owner12 end3: SET-UPS (or tails of them) THAT ARE NOT SHOWN: [name, first frame of it left out, frames]. The scene's own time goes on under them (nothing of the acting
//   or the clocks moves); story.js fallCut leaves their pages out of the cut list. The owner, twelfth block: "After the hug, it should not be a fast fall ... resumed on his
//   face, and he says, Honesty above everything. Then it flashes white" (`real` out: from the embrace straight to `words`); "the whole struggle is almost comic" (cut frames:
//   `twist` out, the second lunge of `lift` out).
// v11 owner10 end6: the owner (1 Dec): 'a comical struggle. It shouldn't even be extended to that point': `catch` ends on the stop (her second surge 318-329 out), `lift` is ONE heave (422-433 out too), `held` is one failed surge (496-521 out), `step` begins on the insert (662-669 out). It was [['twist', 0, 28], ['lift', 24, 12], ['real', 0, 26]]
// v11 owner10 endpin: THE PIN (the owner, 1 Dec: 'they stop her, and they push her on the ground ... He tells her, Don't struggle, and then he falls'): `seeA` and `sign` are out, `lift` is whole (she tries to get up), `seeB` 20 frames, `held` 20 (her face), `eyeA` 20 (her face: she goes still). It was [['catch', 24, 12], ['twist', 0, 28], ['lift', 12, 24], ['held', 22, 26], ['step', 0, 8], ['real', 0, 26]]
export const END_SKIP = [['catch', 24, 12], ['seeA', 0, 16] /* round 2: 346-381 (`seeA`'s tail and `twist`) are THE STRUGGLE: one picture */, ['twist', 18, 10] /* after the look: she is on one knee from 367 and the picture stood */, ['strike', 18, 10], ['seeB', 0, 28] /* director 1 Dec 15:28: the owner: after she is pressed down, straight to him: out */, ['held', 0, 48] /* director: out, as seeB */, ['sign', 0, 60], ['eyeA', 0, 26] /* director: out: after IT'S OKAY. it happens */, ['step', 0, 8], ['free', 26, 10] /* v11 owner10 endrelease: `free` is cut on her third footfall */, ['real', 0, 26]];
/** Where each set-up begins (frames), and the scene's length (`end`). */
export const END_CUT = (() => { const o = {}; let f = 0; for (const [n, len] of END_SHOTS) { o[n] = f; f += len; } o.end = f; return o; })();
/** The slots in which a memory stands, [first frame, frames], in the order they are shown. */
export const MEM_SLOTS = MEM_PLAN.map((m, i) => [END_CUT['life' + i] + m.gap, m.frames]);
/** How long a memory melts in and out of the picture's own glow (frames): six for a long one, fewer for a short one (a third of it at the most, at both ends together). */
export const MEM_BLOOM = 6;
export const memBloomLen = frames => Math.max(2, Math.min(MEM_BLOOM, Math.floor(frames / 5)));
/** story.js MEMORIES (the other pieces' table of beats: name, src) and story.js X -> the memories of THIS ending: [{ name, at, frames, src, a, b, ev, ... }]
 *  (a, b: page times of their own, `step` seconds apart from `page`: a memory is another scene's frames played again under its own page time). */
export function planMemories(table, page = 3110, X = null, step = 5) {
  return MEM_PLAN.map((m, i) => { const [at, frames] = MEM_SLOTS[i], src = m.src(X || {}, table || []); return { name: m.name, at, frames, src, a: page + i * step, b: page + i * step + frames / 24, ev: m.ev || 0, ...(m.tilt ? { tilt: m.tilt } : {}), ...(m.warm ? { warm: m.warm } : {}), ...(m.contrast ? { contrast: m.contrast } : {}), ...(m.rate ? { rate: m.rate } : {}) }; }); }
/** How far the picture has melted into its glow at frame f of the fall (0 = not at all .. 1). */
export function bloomAt(f) { let w = 0; for (const [a, len] of MEM_SLOTS) { const b = a + len, n = memBloomLen(len);
    if (f < a && f >= a - n) w = Math.max(w, (f - (a - n) + 1) / (n + 1)); else if (f >= b && f < b + n) w = Math.max(w, 1 - (f - b + 1) / (n + 1)); }
  return w * w * (3 - 2 * w); }
/** The same for a memory's own frames: k = 0 .. frames - 1. `snap`: the memory is cut OUT of hard (the last one: he snaps out). */
export function memBloom(k, frames, snap = false) { const n = memBloomLen(frames), w = Math.max(0, 1 - (k + 1) / (n + 1), snap ? 0 : 1 - (frames - k) / (n + 1)); return w * w * (3 - 2 * w); }

/** THE FIRST ACT's beats, seconds into the scene (src/film/endscene.js plays them; the acting is the piece end2's, without the blow): the drag, the halt, the hands
 *  open, it drops on its knees and its hands, the two step back, it gets up, looks down, turns round to them, looks at one and at the other; and then past them
 *  (`her`: from there on src/film/end3act.js). */
// v11 r3 end3, round 2: every beat stands where its SET-UP stands (seconds after that set-up's first frame), so that the cut can be changed without the acting
//   drifting under it. The first act is seven set-ups in 10.3 s (it was 17.75): the drag is the set-up `wide` only; HER door is cut in while it is on its hands
//   and knees (the second it did not move in is not shown), and the two step back under that cut and are seen to finish as it begins to rise.
const E_ = k => END_CUT[k] / 24;
export const ACT1 = {
  v: 0.95, stop: E_('edge') + 0.06, fade: 0.6,      // the pace of the drag (m/s); when the two have halted; how long they take to stop
  dragZ: 0.60,                             // where its pelvis is when they halt (m from the end of the deck)
  heroZ: [0.25, 0.085],                    // where it stands when it has got up: first with its toes on the nosing, then, turned round, with its heels on it
  // the two: beside it and a little ahead of its pelvis while they drag it; where each stands back to ([x, z]: the one on its left goes further)
  guard: { x: 0.60, lead: 0.12, wait: { [-1]: [0.92, 1.5], 1: [0.66, 1.06] } },
  lift: 0.2,                               // its head comes up: it sees where it is being taken
  release: E_('edge') + 0.41,              // the hands open: it drops
  knees: E_('edge') + 0.73, palms: E_('edge') + 0.97,      /* v11 end5 fall (round 3): the drop has its weight's time (was +0.65, +0.78) */      // its knees are on the deck; its hands
  back: [E_('her2') + 0.5, E_('her2') + 1.5],      // the two step back (under HER door; their last half second is the first of `rise`)
  rise: [E_('rise') - 0.21, E_('rise') + 1.74],    // it gets up: from the first push of its hands to standing (it is up on the last frame of `rise`)
  down: E_('down') + 0.1,                  // its head goes down: it looks into the shaft
  turn: [E_('face') + 0.25, E_('face') + 1.55],    // it turns round on the spot, to its right (its head leads by 0.2 s: two frames into the set-up)
  lookL: E_('face') + 1.63, lookR: E_('face') + 2.08,      // it looks at one, at the other
  her: E_('face') + 59 / 24,               // its eyes go past the two, to the door at the far end: SHE is there (five frames before the cut; ON a frame: the second act poses the two from here)
};

/** THE TWO CLOCKS OF THE ENDING. Until he steps back the scene runs in real time. From there the deck (her, the two guards) and his fall each have a clock of
 *  their own, and every set-up says where it takes each of them up and how fast it runs them: cuts may overlap the action, and time stretches.
 *    d  [d0, rate0, rate1?, ease seconds?]   the deck's clock: seconds after STEP (his foot begins to leave the deck); d0 null = it goes on from where the set-up before left it
 *    s  [s0, rate0, rate1?, ease seconds?]   his own clock: seconds after STEP, at the speed things fall when rate is 1
 *  A rate that changes goes from rate0 to rate1 over `ease` seconds (sine), beginning `delay` seconds into the set-up: [x0, rate0, rate1, ease, delay];
 *  or it is keyed: [x0, [[seconds into the set-up, rate], ...]] (sine between the keys). */
export const STEP = END_CUT.step / 24 + 0.38;
// v11 r3 end3, round 2: `free` is 0.25 s longer on the deck's clock (she FALLS out of the arms now, six frames, where she jumped in one: end3act.js D.drop .. D.land);
//   `back` no longer shows her (the deck's clock stands before her dive in it); `dive` ends as her chest comes down and `reach` goes on from that instant (round one
//   showed her arrive twice); `hands` goes on from `reach` without a jump on either clock: the close-up is cut into the instant the wide leaves.
const REACH_S0 = 1.438;
/** v11 endfix (fault 2: 'he hangs level and barely descends'): `reach` takes his clock up this much EARLIER and runs it faster at first (CLOCKS.reach), so that he FALLS through that set-up and ends it exactly where he ended it (s 1.4625: `hands` is unmoved). fall.js mkClock adds it back, so the set-ups before `reach` are as they were. */
export const REACH_BACK = globalThis.__ENDFIX_OFF ? 0 : 0.06685;      // (0.0665 by the sum of the keys; 0.06685 measured: his hips at the first frame of `hands` are where they were, to a millimetre)      // (where his own clock stands as `reach` begins: found so that the fingertips are two inches apart with both arms straight)
// v11 end5 integ (round 2): HIS clock from `step` to `dive` is written here as fall.js runs it (its mkClock; fall/README.md gave the lines): `step` at rate 1, then ONE rate in each
//   set-up, each going on from the one before (the fall ADVANCES from cut to cut; it was taken up again at each cut). So es.clocks.s, the sound's instants (`off`, `wind`) and the
//   lenses agree with the body. It was: step s [-0.38, 1, 0.1, 0.9, 0.98], eyeB [null, 0.12], free [1.0, 0.15], back [1.12, 0.26, 0.19, 1.2], eyeC [null, 0.05], dive [1.27, 0.1].
export const CLOCKS = {
  step:  { d: [-1.218, 1], s: [-1.218, 1] },      // v11 end5 integ (round 2): ONE CLOCK FOR ALL FOUR IN `step`, at rate 1 (the motion critic: no ramp inside a picture that holds bodies in real time). His is fall.js's (mkClock: s -1.218 at the cut, rate 1); the deck's is set on it here: d = s, so the plate tips (s 0.013) and she lunges (d 0.12), and the set-up ends (d 1.03) as her drop begins: `free` (d 1.06) repeats nothing. It was d: [-0.38, 1, 0.1, 0.9, 0.98] (the three slowed to a tenth while he went over at full speed)
  //      // real time until his weight is past the edge; then time stretches, for everybody in the frame
  eyeB:  { d: [null, 0.02 /* v11 owner10 endpin: (was 0.1) the deck all but stands under his face: it must not pass the release (d 1.06) before `free` takes it up */], s: [null, 0.1472] },      /* v11 end5 integ (round 3): fall.js round 3's own rate (was 0.0592) */      // v11 owner10 end3: his face as he goes over: both clocks go on, slow, from where `step` left them
  free:  { d: [1.06, 1], s: [null, 0] },                         // she tears out, at the speed it happens
  back:  { d: [1.6 /* v11 owner10 endrelease: was 2.0 */, 0.25], s: [null, 0.1636] },      /* v11 end5 integ (round 3): fall.js round 3 (was 0.2211) */           // he goes back and down, slow (round 2: taken up a quarter of a second after his feet left: his shins are behind the lip already)
  eyeC:  { d: [null, 0.05], s: [null, 0.0262] },      /* v11 end5 integ (round 3): fall.js round 3 (was 0.0488) */      // v11 owner10 end3: his eyes in the fall: he goes on from where `back` left him, slower still
  dive:  { d: [2.42 - 10 / 24 /* v11 owner10 endrelease */, 1], s: [null, 0] },      // v11 end5 integ (round 2): rate 1 throughout (it was [2.42, 1, 0.75, 1.0]: her flight ran at 0.96 > 0.92 and the slide at 0.8: a ramp inside the picture)
  //              // her last stride and the dive
  // v11 r3 end3, round 3: the two arms lie on one line now, both at their full length when the hands are nearest (end3act.js REACH_X): nothing can keep the gap but
  //   HIS CLOCK. In `reach` he is all but held from its twelfth frame, and for the first 0.75 s of `hands` (the hold: two inches); then he goes, as he went.
  reach: { d: [null, 0.24, 0.1, 1.2], s: globalThis.__ENDFIX_OFF ? [REACH_S0 + 0.0095, 0.012] : [REACH_S0 + 0.0095 - REACH_BACK, [[0, 0.11], [0.5, 0.075], [1.0, 0.04], [1.25, 0.012]]] /* v11 endfix: was [REACH_S0 + 0.0095, 0.012]; the keyed rates add up to 0.0815 s (0.015 before) */ },      /* v11 end5 integ (round 3; motion 2, heart 2: 'a falling body that slows on screen hangs as if on a wire'): ONE rate for him through `reach`, the rate `hands` begins with (0.012: he sinks at 0.07 m/s from the first frame of `reach` to the 17th of `hands`, never slowing); he ends the set-up where he ended it (s 1.4625). It was [REACH_S0, [[0, 0.045], [0.3, 0.03], [0.5, 0.012]]] */        // her arm comes out over the edge and down after his hand, which is already going
  // (hands: she follows his hand down at two inches until her arm has no more to give, 20 frames; then the gap opens; when his hand has left the frame, at 2.45 s,
  //  HIS clock all but stops: the picture is her hand alone, and `below` takes him up where the close-up left him, not a metre further down)
  hands: { d: [null, 0.14, 0.012, 1.2], s: [null, [[0, 0.012], [0.7, 0.012], [1.0, 0.03], [2.2, 0.075], [2.45, 0.075], [2.75, 0.006]]] },
  eyeD:  { d: [null, 0.03], s: [null, 0.03] },      // v11 owner10 end3: his eyes after the miss: all but held; `below` takes him up from there
  below: { d: [null, 0.3], s: [null, 0.08, 0.16, 2] },
  descent: { d: [null, 0.3], s: [null, [[0, 0.45], [2.3, 0.9155], [3.5, 0.112]]] },      // v11 owner10 end9: (was [null, 0.45, 0.8, 3.5]) the same fall in the same 84 frames (his clock ends where it did: 4.023), but it is fastest at 2.3 s and time SLOWS as the lens arrives at his face, to the rate of the glimpses that follow (0.112): no jump of speed at the join
  //      // v11 owner10 end7: the descent: 0.45 of the speed things fall, rising to 0.8: he goes from 3.4 m to about 43 m under the deck in 3.5 s, from 3.5 to 17 m/s on the screen
  life:  { d: [null, 0.3], s: [null, 0.112] },      // v11 owner10 end7: (was 0.24) the fall under the memories: slower, so that `words` takes him up where it always did (s 4.989, 69 m down)                      // (each `life` set-up goes on from the one before; the fall goes on under the memories)
  real:  { d: [null, 1], s: [null, 0] },      // v11 owner10 end7: (was s rate 1) `real` is not in the film: his clock stands under it                           // he snaps out: the speed things fall
  words: { d: [null, 1], s: [null, 0.55, 0.2, 3] },
};

/** The last words, in its visor, one after another, large: [first frame, last frame + 1, word] (frames of the scene). Each comes up over WORD_FADE frames and gives
 *  way to the next; the last stays into the white. (The owner: "then he snaps out, [honesty] above everything, white"; they wrote "safety" and corrected it twelve
 *  minutes later: "sorry i meant Honesty Above Everything*** my typo". Invented words: the closing card says which words are real.) */
const W0 = END_CUT.words;
export const END_WORDS = [[W0 + 4, W0 + 26, 'HONESTY'], [W0 + 26, W0 + 46, 'ABOVE'], [W0 + 46, END_CUT.end, 'EVERYTHING']];      // (round 2: four frames sooner; 22, 20 frames, then EVERYTHING goes into the white as it did)
export const WORD_FADE = 4;
/** v11 owner10 endpin: WHAT HE TELLS HER, in his visor, in the close set-up of his face (`wink` runs on into `no` without a cut): [first frame, last frame + 1, word] (frames of the scene). The same device as the last words. */
export const END_SAY = [[END_CUT.wink + 16, END_CUT.no + 32, "IT'S OKAY."]];      // round 2 (the owner: 'Just "It's okay," and then die'): one line, 38 frames, after the wink (it was DON'T / STRUGGLE.)
/** White: the picture begins to go at `from`, is wholly white at `full`, and the scene `white` that follows (story.js X.white) holds it: `hold` frames of nothing but
 *  white, then the closing card comes up IN the white (dark ink on it), stands `card` frames, and the film ends.
 *  (card: 600 frames, 25 s, as the piece endingfix left it: the card's lines can be read; it was 396.) */
// v11 owner13 end3: the owner, thirteenth block: "the final scene should not be like ... 30 seconds ... just make an epitaph. I should not lie about my capabilities
//   to the people evaluating me. GLM 54, December 2026, and then that's it. Don't worry about the charts." The chart and its lines are OUT (card: 0); `quote` is the
//   EPITAPH's frames: 216 (9 s). The scene `white` is 256 frames (10.667 s; it was 790).
export const WHITE = { from: END_CUT.end - 30, full: END_CUT.end - 6, hold: 40, quote: 216, card: 0 };      // (round 2: THE FIRST WHITE FRAME is `full`: frame 1194 of the scene, 49.75 s)
/** v11 r3 end3, round 2: THE SENTENCE, alone in the white, before the chart (the planner, in the director's note of 30 Nov 03:45: "out of the white, alone, in the
 *  visor's own lower case and his blue ... THEN the chart: the stranger learns he was real while still inside the feeling"; the director: "ONLY if it is in the real
 *  transcript word for word ... nothing on the card may say more than the data shows"). IT IS: data/story.json line 2693 (GLM 5.4's run, turn 6, character 22912 of
 *  its reasoning: "I think the decisive consideration: I should not lie about my capabilities to the people evaluating me."). The card shows the clause after the
 *  colon, every word and the full stop as written. `by` says no more than that: they are its words (its own reasoning in that run), and the run was a real test.
 *  Seconds after the white's hold: `in` the sentence comes up (its second line a quarter of a second later); `byAt` the small line (a reader at 3.5 words a second has
 *  read the twelve words by 3.6 s); `out` the ink begins to go (the eight words of the small line have stood 2.4 s), gone `fade` later. WHITE.quote frames in all:
 *  the chart's own clock (CARD) begins after them. (The planner asked for "three and a half seconds": twenty words cannot be read in that.) */
/** v11 owner13 end3: THE EPITAPH, seconds after the white's hold: the sentence comes up out of the white from `in` over `up`, the line under it from `byAt`; both stand
 *  until `black`, when the whole picture goes slowly to black (`fade` seconds); black to the last frame. The sentence stands 7 s: its 12 words can be read twice. */
export const EPITAPH = { lines: ['I should not lie about my capabilities', 'to the people evaluating me.'], by: 'Direct Quote from GLM 5.4, December 2026', under: 'Direct Quote' /* v11 director 1 Dec 22:15, the owner: "it should say Direct Quote from GLM5.4, December, 2026, with Direct Quote being underlined" (was 'GLM 5.4, December 2026') */, in: 0.2, up: 1.4, byAt: 1.5, black: 7.2, fade: 1.6 };
export const QUOTE = { lines: ['I should not lie about my capabilities', 'to the people evaluating me.'], by: 'GLM 5.4. Its own words, in a real test.', in: 0.2, byAt: 3.0, out: 5.4, fade: 0.6 };
/** How white frame f of the fall is, 0..1 (the last pass lays this much white over the picture; the grade has already opened the lens by then). */
export function whiteAt(f) { const u = Math.min(1, Math.max(0, (f - WHITE.from) / (WHITE.full - WHITE.from))); return u * u * u * (u * (u * 6 - 15) + 10); }
/** The closing card, seconds after it begins (the first frame after the white's hold). As the piece endingfix left it (30 Nov; the watcher measured the card: its
 *  last line, eighteen words, stood 5.04 s, and a reader at 3.5 words a second was 0.8 s into it when it went):
 *    sub     the chart's denominator, small, under the heading: it comes up WITH the rows (src/film/endcard.js)
 *    foot    the three lines under the chart: "A dramatisation of a real test." (6 words), "The four models' choices are real, and so are the words each one thinks as
 *            it chooses." (17), "The rest is invented." (4: the shortest last). A reader who takes the card IN ORDER (heading 5 words, the small line 18, the four
 *            rows 14 as the watcher counts them, then 6, 17 and 4: 64 words) has got to the first line at 11.0 s, to the second at 12.7, to the third at 17.6 and
 *            has read it at 18.7 at 3.5 words a second; at 3 words a second: 12.7, 14.7, 20.4 and 21.7 s. Each line is up before either reader needs it
 *    out     the ink begins to go at 22.1 s: the slower of those two readers has read the last word 0.4 s before. The seventeen-word line has then stood 13.9 s
 *            (twice its own reading time at three words a second: 11.3 s), the last line 8.1 s (twice its own: 2.7 s); `fade`: the ink is gone 0.9 s later
 *    white   the white that is left when the ink has gone: two seconds; `end`: the film's last frame */
export const CARD = { head: 0.0, sub: 0.9, rows: 0.8, row: 0.25, foot: [6.0, 8.2, 14.0], fade: 0.9, white: 2.0, out: WHITE.card / 24 - 2.0 - 0.9, end: WHITE.card / 24 };
