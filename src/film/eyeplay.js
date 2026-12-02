// v11 owner10 eye: eyeplay.js: what THE EYE (src/world/holoeye.js, the hologram over the hall's far end) does at every instant of the film.
//   eyePlay(t, g, teleState, head) ->   (head: GLM 5.4's true head in the world now, or null)
//   eyePlay(t, g, teleState) -> { target: [x, y, z] (world: what it is turned to), state: { level, pupil, open, red, pulse, alert } (holoeye.js setState) }
//   t = page time; g = direction.js teleStateAt(t) ({ target, state }: what the film's scenes already ask of the board: where to look, alert, the words);
//   teleState = the telescreen's own state (its tint: when the hall goes red the eye goes with it).
// The owner (30 Nov): "It doesn't move around as much ... even when he looks up, the eye should be looking at him"; "a god watching: slow, total".
//   * By itself it SURVEYS the hall: every 3.6 s it turns, in 1.3 s, to another part of the floor (hashed from the page time), and every third time to GLM 5.4.
//   * It is ON HIM (GLM 5.4's head, or the point a scene gives: his raised hand) whenever a scene of the film aims the board (direction.js: the hand, the
//     standing, THE COMING, the taking) and through the scenes listed in LOCK (page times): the blow and what follows, TIME, the result, the fight.
//     A real body turned to a real point: seen from his desk the pupil's rings stand one inside the other.
//   * The board's orders: the pupil opens and the light swells as the words are struck on, and a ring of light leaves it (state.pulse).
// A pure function of t (frames are rendered in any order).
import { headOf } from './shots.js';
import { EYE_IS_SWARM } from '../world/holoeye.js';      // v11 eyeswarm integ:
import { surveyTarget, pageMode } from '../world/eye/motion.js';      // v11 eyeswarm integ: (the survey off the metronome: irregular dwells, slow glides, now and then a snap; round 2: pageMode = the page time for motion's SCORE and strobe)

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); }, mix = (a, b, k) => a + (b - a) * k;
function hs(a, b) { let h = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; }
const DEF = [0, 1.2, -30];                                   // direction.js teleState: "nothing in particular"
/** page times through which it stays on him: [from, to, seconds it takes to come round (0 = it is on him as the scene opens)] */
export const LOCK = [[1300, 1310, 0], [2400, 2470, 0], [2900, 2916, 0], [2961, 2969, 0], [2760.5, 2783, 1.3], [3700, 3745, 0]];
// v11 eyeswarm integ: (round 2) rs_eye: it is ON HIM, the one who stands with his hand up, six frames into the shot and well before the red (the film critic: its cone pointed
//   left at nothing through the blue frames); it stays on him through rs_him. HUSH: the two fight shots with his head close before it (orbits put their rings out).
const LOCK2 = [[2980.85, 2987.0, 0.45]] /* (round 3: from 2981.55 / 0.25: what is ASKED is on him before rs_eye opens at 2981.5, as motion's SCORE has the globe: light.js aims the cone at what is asked, and it pointed right of him through the blue frames) */, HUSH = [[3730.6, 3731.75], [3735.3, 3737.3]];
const hushAt = t => { let h = 0; for (const [a, b] of HUSH) h = Math.max(h, sm((t - a) / 0.4) * (1 - sm((t - b) / 0.3))); return h; };
export const SURVEY = { period: 3.6, turn: 1.3, halfWidth: 17, z: [-40, -80], y: [0, 7] };      // the floor, the side aisles, the galleries: it turns up to 60 degrees
const lockAt = t => { for (const [a, b, d] of (EYE_IS_SWARM ? LOCK.concat(LOCK2) : LOCK)) if (t >= a && t < b) return d > 0 ? sm((t - a) / d) : 1; return 0; };

/** v11 owner18 eye2: THE WORD under the Eye (the owner, 16:30: "we can just put the text of 'begin' or 'sit' or whatever on the screen underneath him ... We can
 *  just remove the noise underneath"). From what the film's scenes ask of the board (direction.js teleStateAt(t).state): its one big word, WITHOUT A NAME
 *  ("GLM 5.4" and the like are struck out; a line that was only a name goes), and how far it is on (0..1). The strip, its line and its clock are not said. */
export function eyeWord(g) { const st = (g && g.state) || {}, say = st.say && st.say.on > 0 ? st.say : null, v = clamp(Math.max(st.verdict ?? (st.mode === 'verdict' ? 1 : 0), say ? say.on : 0));
  const raw = String((say ? say.text : st.text) || '').replace(/\u0001/g, ''), text = raw.split('\n').map(l => l.replace(/\b(GLM|KIMI|DEEPSEEK|QWEN|UNIT)\b[ \t]*[0-9][0-9.]*[ \t]*/gi, '').replace(/\s{2,}/g, '  ').trim()).filter(Boolean).slice(0, 1).join('\n');      // v11 eyeswarm integ: (slice: ONE line: LEAVE THE HALL without HELD BACK under it)
  return { text, on: text ? sm((v - 0.35) / 0.65) : 0 }; }

/** v11 eye5 hall p2: THE WORD THAT STANDS. The owner's words on the board, in the film's order: BE SEATED, BEGIN, REMAIN SEATED, TIME, HOLD HIM BACK, LEAVE THE HALL. A scene's state gives
 *  a word only while it is being struck; this is the last one struck before page time t in the CUT's order (pages are per scene, not in story order, so it is a list of page ranges:
 *  [from, to, word]). It must be re-read when the cut list changes order. film.js `wordAt` falls back on it. */
export const WORD_STANDS = [
  [19, 25, 'BE SEATED'], [2199, 2271, 'BE SEATED'],                                                    // h2_arrive, walk_face, h2_place, h2_up (struck in h2_up; it stands as they come in)
  [2240, 2242.9, 'BE SEATED'], [2242.9, 2244, 'BEGIN'],                                                // h2_sit_high
  [1500, 1560, 'BEGIN'], [2300, 2330, 'BEGIN'], [2980, 2982.10, 'BEGIN'],                              // g6, x_ten, g7, rs_up and rs_eye's blue
  [2982.10, 2988, 'REMAIN SEATED'] /* (BEGIN goes out in the dark beat; it never stands red) */, [2960, 2970, 'REMAIN SEATED'], [1560, 1600, 'REMAIN SEATED'], [1318, 1326, 'REMAIN SEATED'], [3199, 3282, 'REMAIN SEATED'],      // rs_him's end, x_ask, g9, g10, x_sheet, g11
  [2684, 2760.3, 'REMAIN SEATED'], [4099, 4104, 'REMAIN SEATED'], [140, 143, 'REMAIN SEATED'], [3649, 3658, 'REMAIN SEATED'],                                       // ch_reason .. ch_g54, par_d, glm54_sheet, q_
  [2760.3, 2782, 'TIME'], [1629, 1640, 'TIME'], [4129, 4134, 'TIME'], [3699, 3713.34, 'TIME'],         // ch_t, ch_f_wide, g12, x_held up to the strike of HOLD HIM BACK
  [3713.34, 3716.84, 'HOLD HIM BACK'], [3716.84, 3740, 'LEAVE THE HALL'], [3689, 3692, 'LEAVE THE HALL'] ];      // (x_fight_thrown's pages 3690 lie inside the fight in the cut)
export function standingWord(t) { for (const [a, b, w] of WORD_STANDS) if (t >= a && t < b) return w; return ''; }

export function eyePlay(t, g, teleState, head = null, redOf = null) {      // v11 eyeswarm integ: (redOf: how red the hall is at page time t where the film knows it as a function of time: the past's red)
  const st = (g && g.state) || {}, words = clamp(Math.max(st.verdict ?? (st.mode === 'verdict' ? 1 : 0), st.say ? st.say.on || 0 : 0)), alert = clamp(st.alert ?? (st.mode === 'alert' ? 1 : 0));
  const tint = teleState && teleState.tint, r0 = redOf ? redOf(t) : null, red = r0 != null ? clamp(r0) : tint ? clamp((tint.r - tint.b) / Math.max(tint.r, tint.b, 1e-3)) : 0;
  const H0 = headOf('glm54'), ok = head && Math.abs(head[0]) < 19 && head[2] < 8 && head[2] > -88 && head[1] > -0.5 && head[1] < 4, H = ok ? head : H0;      // his true head while he is in the hall (he stands, is struck, is hauled off: it follows)
  let gt = g && g.target; if (gt && ok && Math.hypot(gt[0] - H0[0], gt[2] - H0[2]) < 0.8 && Math.abs(gt[1] - H0[1]) < 0.9) gt = [H[0], H[1] + (gt[1] - H0[1]), H[2]];      // a scene that aims the board at his seat means him
  const given = !!gt && Math.abs(gt[0] - DEF[0]) + Math.abs(gt[1] - DEF[1]) + Math.abs(gt[2] - DEF[2]) > 0.01;
  // v11 eyeswarm integ: (round 3) inside LOCK2 (rs_eye, rs_him) it is on HIS HEAD from the start: the scene's own slow turn of the board (remain.js `turn`, a point that travels
  //   from the middle of the floor to him over ten frames) is not followed, or its cone points at the floor right of him through the blue frames before the clamp
  const own2 = EYE_IS_SWARM && LOCK2.some(([a, b]) => t >= a && t < b);
  const him = given && !own2 ? gt : [H[0], H[1] + 0.05, H[2]], lock = given && !own2 ? 1 : lockAt(t);
  const fix = k => ((((k + 1) % 3) + 3) % 3 === 0 ? [H[0], H[1], H[2]] : [(hs(k, 1) * 2 - 1) * SURVEY.halfWidth, mix(SURVEY.y[0], SURVEY.y[1], hs(k, 3) * hs(k, 3)), mix(SURVEY.z[0], SURVEY.z[1], hs(k, 2))]);
  const k = Math.floor(t / SURVEY.period), u = sm((t - k * SURVEY.period) / SURVEY.turn), a = fix(k - 1), b = fix(k);
  const W = EYE_IS_SWARM ? surveyTarget(t, { ...SURVEY, him: [H[0], H[1], H[2]] }).target      // v11 eyeswarm integ:
    : [mix(a[0], b[0], u) + 0.5 * Math.sin(0.37 * t), mix(a[1], b[1], u), mix(a[2], b[2], u) + 0.8 * Math.sin(0.23 * t + 1)];
  // v11 owner18 eye2: ALIVE WHEN STILL. It is never at rest on a point: about once a second it darts a little way off and settles again (3 m of the floor while it
  //   surveys, 0.6 m about his head while it is on him: it reads his face), on top of a slow drift. In 0.07 s: a dart, not a glide.
  const dart = EYE_IS_SWARM ? [0, 0] /* v11 eyeswarm integ: (no dart on a metronome: motion.js's fixation) */ : (() => { const T = 1.15, k = Math.floor(t / T), at = j => [hs(j, 21) - 0.5, hs(j, 22) - 0.5], u = sm((t - (k + 0.2 + 0.6 * hs(k, 23)) * T) / 0.07), p0 = at(k - 1), p1 = at(k), amp = mix(3.0, 0.6, lock); return [mix(p0[0], p1[0], u) * amp, mix(p0[1], p1[1], u) * amp * 0.5]; })();
  const target = [mix(W[0], him[0], lock) + dart[0] + 0.02 * Math.sin(7.3 * t), mix(W[1], him[1], lock) + dart[1] + 0.015 * Math.sin(9.1 * t + 2), mix(W[2], him[2], lock)];
  const swell = Math.sin(Math.PI * words);                    // while an order is given (v11 owner18 eye2: wordless now: the order is the ring of light that leaves it)
  // v11 owner18 eye2: RED = ANGER: the pupil shuts to a point, the upper lid comes down (glare), its look burns in the air (beam); on him without anger its look shows too
  const hush = EYE_IS_SWARM ? hushAt(t) : 0;      // v11 eyeswarm integ: (round 2) in the two fight shots with a head close before it, it is turned away (motion's SCORE) AND DIM: no bright disc behind a head (the owner's law)
  return { target, state: { level: (1 + 0.2 * alert + 0.45 * swell + 0.15 * red) * (1 - 0.62 * hush), pupil: clamp((mix(0.62, 0.30, lock) * (1 - 0.85 * alert) + 0.35 * swell) * (1 - 0.9 * red)), open: 1 + 0.16 * Math.max(alert, 0.5 * lock), red, pulse: words, alert,
    beam: clamp(0.22 + 0.5 * lock + 0.6 * red, 0, 1.3), glare: red, lock /* v11 eyeswarm integ: (motion.js: the clicks of the pupil, the reading of a face, patience) */,
    ...(EYE_IS_SWARM ? { mode: pageMode(t), hush } : {}) /* v11 eyeswarm integ: (round 2: the page time for motion's SCORE; hush for orbits) */ } };
}
