// v11 eyeswarm motion: motion.js: WHAT THE EYE DOES AND HOW IT MOVES (lab/v11/eye/motion/README.md; the law is ./api.js).
// Contract: build(ctx) -> { pose(t, ask) -> POSE, update(state) }. pose is a PURE function of t and of ask(dt) (the raw request dt >= 0 seconds before t).
// NOTHING is kept between calls (update() only publishes, and applies, what pose() worked out for the SAME instant, keyed by t).
//
// HOW (all of it from looking BACK through ask(dt); a frame is a pure function of time):
//   1. THE LOOK is the request passed through a short memory (0.5 s of taps on an ABSOLUTE time grid of 1/48 s, so every pose call of one sub-frame shares the
//      same asks in index.js's cache). Its step response is a body's: it waits, draws BACK a little, goes, passes the mark, settles. A BIG turn is HEAVIER than a
//      small one (omega falls with the size of the move: 55 degrees take 8 frames, not 5), and in a saccade the look is sampled with a shorter shutter (strobe:
//      the plates and the iris keep their form in a fast turn instead of smearing; only where the page time is known).
//   2. REST IS THREE-QUARTER (round 2). While it is not on one candidate its yaw is pushed off the hall's axis by `rest` (24 degrees) to the side it looks to: the
//      globe, the plates and the wall of the well always show; it is square to the hall only in a lock. When the survey crosses the middle it swings across (50
//      degrees, a real turn of the body).
//   3. THE SCORE (round 2; SCORE below): what it does in the film's board shots, by PAGE time: it looks away, turns onto him, turns aside in contempt (the two
//      fight shots in which it stood behind his head as a ringed disc), and the instants of the red. The page time reaches pose through ask.mode = '<mode>@<page>'
//      (eyeplay.js: ONE line, see README) or the parameter pageOff (tests). Without a page time there is no score and no strobe; everything else runs.
//   4. FIXATION: small jumps at irregular instants over a slow drift; they shrink on one candidate (the points of a face); in wrath a tremble and a slow creep.
//   5. THE PUPIL: shuts fast with a pinch, opens slowly, closes in CLICKS as the lock tightens. On one candidate it is a third of the iris (0.42; the request's
//      0.30 was a pinhole from the hall); in wrath it is a WIDE well (0.55), not a point.
//   6. THE RED IS AN ACT of 11 frames (round 2), keyed to the instant the red comes (from the request's history, or from the SCORE): the lids CLAMP to a slit and
//      the light drops to a tenth while the globe draws back (3 frames); the colour goes over IN THE DARK (never through a milky white, never through lilac); the
//      lids TEAR open past their mark, the pupil snaps wide, the globe LUNGES at him and swells (peak 3 frames after), a shudder, and it settles leaning in. Held,
//      it breathes: lids tighten and ease, the pupil and the globe with them. Letting go: the same through the dark, 4 frames.
//      THE LUNGE: POSE has no position, so update() moves and scales the `-ball` groups of the six systems (not the word's): `lunge` and `swell` (0 = never).
//   7. THE LIDS dip in a saccade, hood looking down on one candidate, narrow now and then while it surveys, squint when the score says so, half shut in contempt.
//   8. ROUND 3: IT IS NEVER DEAD FRONTAL, AND NEVER STILL. On one candidate the look stops `lockYaw` (12 degrees) to one side of him and a little above his line
//      (`lockPitch`), in wrath `redYaw` (22 degrees) and bowed over him (`redPitch`), rolled (`redRoll`): plates, well and cornea stay in parallax. Through every
//      hold a slow creep (`creep`, about 3 degrees), the pupil breathing (`lockBreath`), and in wrath a slow push at him (`push`) with the lids tightening.
//      WHO IT IS ON is published apart from where the globe points: state.pub.motion.aim = [yaw, pitch] and aimGaze = [x, y, z] (the Eye's axes): the cone,
//      the pool and the spot belong THERE (light.js / index.js: see README "for the integrator"). ONE MOVE A SHOT in the SCORE, then it is held.
//      HUSH OUT: where a head is close before it (`hush` at 1) the globe, iris, orbits and light's ball are NOT DRAWN (scale 0: no disc behind a head; `hushOut`).
// MODES it reports (state.mode): 'survey' | 'saccade' | 'lock' | 'down' | 'patience' | 'contempt' | 'wrath'.
// state.pub.motion = { mode, modeT, sinceRed, redUp, shock, shudder, sac, vyaw, vpitch, patience, contempt, consider, kick, click, err,
//   lunge (-0.3 .. 1.4: back / at him), dark (the light's factor in the act, 1 = none), act (seconds from the colour's change; 9 = none), aside (0..1: the score
//   holds it off him), hush (0..1: a head is close before it in this shot: rings and discs should step back), squint, page (NaN = unknown) }
// ALSO EXPORTED for src/film/eyeplay.js: surveyTarget(t, opts) (the survey of the hall) and pageMode(t, mode) (the page time for the score).
import { noise1, clamp, mix, smooth, smoother, hash01 } from './api.js';

export const NAME = 'motion';
export const PARAMS = {
  gain: 1,            // (unused by motion; compulsory)
  life: 1,            // all of its small movements together (fixation jumps, drift, tremble): 0 = it goes exactly where the look's memory puts it
  latency: 0.085,     // s: how long after the request the look begins to go
  antic: 0.07,        // anticipation: how far BACK it draws before a move, as a fraction of the move
  omega: 26,          // rad/s: how fast the look goes in a SMALL move (higher = a quicker saccade)
  heavy: 0.9,         // rad: a move of this size goes at half that speed (the globe has mass; 0.0001 = every move a dart, 99 = all alike)
  zeta: 0.6,          // damping: 0.6 = it passes the mark by about 9 % and settles once (a big move is damped more: up to +0.15)
  strobe: 1,          // (round 3: 1 = OFF: the critics read the short shutter as a cut; the engine's own blur carries the turn) in a saccade the look is sampled over this fraction of the shutter (1 = the engine's own blur; needs the page time)
  fps: 24,            // the film's frames a second (for strobe)
  rest: 0.42,         // rad: THREE-QUARTER REST: off the hall's axis, to the side it looks to, while it is not on one candidate (0 = as asked)
  restKeep: 0.6,      // and this much of the asked yaw on top (0.42 + 0.6 * 23 degrees = 38 degrees at the widest)
  score: 1,           // the film's SCORE (0 = off: only what eyeplay.js asks)
  pageOff: 0,         // s: page time = t + this (TESTS ONLY, when ask.mode carries no '@<page>': rs 2916, x_held / x_fight 3549.5, h2_sit_high 2201.3; the bench: 100)
  fixSurvey: 0.035,   // rad: the size of the small jumps while it surveys
  fixLock: 0.014,     // rad: the same on one candidate (the points of a face)
  fixEvery: 1.1,      // s: the mean time between small jumps (each is hashed: 0.1 to 1.6 s)
  drift: 0.040,       // rad: the slow wander under them
  bank: 0.05,         // rad: roll into a fast turn (at 1.5 rad/s and above)
  lidDip: 0.11,       // of the opening: how far the upper lid dips while a saccade flies
  hood: 0.20,         // of the opening: how far the upper lid comes down when it looks DOWN on one candidate
  consider: 0.42,     // of the opening: the slow narrowing now and then while it surveys (0 = never)
  considerEvery: 6.5, // s: about how often
  blink: 1,           // v11 eye5 integ: IT BLINKS (the stranger: "It never blinks ... a logo"): rare, slow, heavy: the lids of light close over the wet surface (0.17 s down, 0.07 shut, 0.42 up); 0 = never
  blinkEvery: 6.0,    // v11 eye5 integ: s: about how often (one in each period, at a hashed instant; about one in three is a half-blink that stops at 55 %)
  blinkDim: 0.3,      // v11 eye5 integ: of level: how far its light (the cone on the hall with it) drops while the lids are shut
  squint: 0.5,        // of the opening: the score's squint (x_held_board, as the word strikes)
  clicks: 3,          // the lock closes the pupil in this many clicks (0 = smoothly)
  clickDepth: 0.20,   // of the pupil's range: what the lock's closing is worth
  pinch: 0.32,        // the pupil's overshoot when it shuts
  breath: 0.028,      // the pupil's idle breath
  pupilLock: -0.06 /* v11 eye5 hall p3: (0: on him 0.30; now 0.24: the acting range kept by going lower on him) */ /* v11 eye5 integ p2: (0.12: the critics: 'roughly double the pupil's range when it locks on him': the survey's 0.62 fell to 0.42 only; now 0.70 to 0.30) */,    // added to the asked pupil on one candidate (the request's 0.30 becomes 0.42: a third of the iris, a well seen from the hall)
  pupilSurvey: -0.14 /* v11 eye5 hall p3: (0.04 = 0.66 at ease: the critics: 'the pupil is over half the iris width while it surveys: the jewel is eaten'; now 0.48) */ /* (look 1: at 0.08 the pupil ate half of the gold rays on the bench at 1.0 s) */,  // v11 eye5 integ p2: added to the asked pupil while it is on nobody (wide, at ease)
  pupilRed: 0.55,     // the pupil in wrath (the request shuts it to 0.03: a dot on a plasma ball; the critics: a deep well)
  glare: 0.22,        // of the opening: how far the upper lid comes down in wrath, held (it was 0.45: a slab across the iris)
  redLead: 0.125,     // s: from the instant the request's red passes one half to the colour's change (the clamp plays in this time)
  redSlit: 0.2,       // of the opening: the slit the lids clamp to
  redDim: 0.97 /* v11 eye5 hall p2: (0.9: a tenth of its light was still a lit eye in the dark frames) */,        // how far the light drops while the colour goes over (0.9 = to a tenth: through DARK, not through white)
  flare: 0.26,        // of the opening: how far past their mark the lids tear open
  flash: 0.3,         // of level: the flash as they open
  lunge: 0.42,        // eye radii: how far the globe comes at him at lunge 1 (held in wrath: 0.42 of that; 0 = it never moves)
  swell: 0.085,       // and how much larger it is at lunge 1 (from the hall the swell is what reads)
  punch: 0.95,        // the lunge's overshoot (on top of what it holds)
  lean: 0.42,         // the lunge it holds while it is in wrath
  redBreath: 0.14,    // of the opening: how far the lids tighten and ease while wrath is held (the pupil and the globe go with them)
  offLead: 0.13 /* v11 eye5 hall p2: (0.07: no room for a dark beat on the way back) */,      // s: letting go: from the request's red falling under one half to the colour's change
  shudder: 0.045,     // rad: the shake of the look as the lunge lands
  shudderDie: 0.2,    // s: it dies in this time
  tremble: 0.0035,    // rad: its tremble in wrath
  tilt: 0.085,        // rad: the roll of contempt
  lockYaw: 0.30,      // rad (17 degrees; 12 was tried: still circles in an oval from his line): ROUND 3: on one candidate it stops this far to one side of him (never dead frontal to one who sits on his line)
  lockPitch: 0.08,    // rad: and this far under his line
  redYaw: 0.38,       // rad: the same in wrath: three-quarter (22 degrees)
  redPitch: 0.12,     // rad: bowed over him
  lockSide: -1,       // +1 / -1: to which side (a SCORE entry may say `side`)
  creep: 0.10,        // rad: the slow creep of the look through every hold (lock or wrath)
  lockBreath: 0.05,   // of the pupil's range: its breathing on one candidate
  push: 0.3,          // of the lunge: the slow push at him while wrath is held (reached in 3 s)
  redTight: 0.10,     // of the opening: the lids tighten through the hold
  redRoll: 0.09,      // rad: it holds its wrath rolled (the ring is never level)
  hushOut: 1,         // 1 = where hush is 1 the globe, iris, orbits and light's ball are not drawn at all (0 = as round 2: turned aside only)
};

const H = 1 / 48, SPAN = 0.5, NT = Math.ceil(SPAN / H) + 2, HC = 0.5, NC = 8, TAU = Math.PI * 2, D2R = Math.PI / 180;
const FACE = [[-0.62, -0.30], [0.62, -0.30], [0.0, 0.60], [0.0, -0.05]];      // where it reads a face: one eye, the other, the mouth, between
const sst = (a, b, x) => smooth((x - a) / (b - a));

/** for eyeplay.js: the request's `mode` with the PAGE time in it (motion's SCORE and strobe read it): state.mode = pageMode(t) or pageMode(t, 'contempt') */
export const pageMode = (t, mode = '') => `${mode || ''}@${t}`;
const pageOf = (m, t, off) => { if (typeof m === 'string') { const i = m.lastIndexOf('@'); if (i >= 0) { const v = +m.slice(i + 1); if (v === v) return v; } } return off ? t + off : NaN; };
const baseMode = m => { if (typeof m !== 'string') return ''; const i = m.lastIndexOf('@'); return i < 0 ? m : m.slice(0, i); };

/** THE SCORE: what the Eye does in the film's board shots, by PAGE time (a constant: the film's own, like eyeplay.js LOCK).
 *  A beat b(t, k, yaw, pitch, glide, { cont, squint, hush }) holds from t until the next: k = 1 it looks where the beat says (degrees in the Eye's own axes:
 *  yaw + = to the right of one who faces it, pitch + = down), k = 0 it looks where eyeplay.js asks (him, in a lock); glide = seconds the change takes (0.04 = a
 *  snap: the look's memory makes a saccade of it, with wind-up, overshoot and the shells lagging). cont = contempt (half lids, a tilt), squint = the lids
 *  narrow, lean = it comes at him (the lunge's units: 0.5 = a slow push in), hush = a head is close before it (published for orbits and iris). Beats may begin before their shot (the turn is over when the shot opens).
 *  redAt / redOff: the page instants the hall's red passes one half (remain.js REMAIN.red, REMAIN.off): the red's act is keyed to them (the film gives the Eye no
 *  history of the hall's red). The shots' page times: python tools/v10.py info --root . */
const b = (t, k, yaw = 0, pitch = 0, glide = 0.04, x = {}) => ({ t, k, yaw: yaw * D2R, pitch: pitch * D2R, glide: Math.max(0.04, glide), cont: x.cont || 0, squint: x.squint || 0, hush: x.hush || 0, lean: x.lean || 0 });
export const SCORE = [
  { name: 'g6_third (1520.5 - 1521.4): BEGIN stands; three-quarter, held', beats: [b(1519.8, 1, -28, 7), b(1521.5, 0)] },
  { name: 'h2_arrive (2200.0 - 2203.6): from the back of the hall: over the hall one way, then a whole turn the other', beats: [b(2199.3, 1, 30, 8), b(2201.45, 1, -32, 11), b(2203.75, 0)] },
  { name: 'h2_sit_high (2240.0 - 2243.4): it sweeps the hall as BE SEATED strikes (2240.7), then comes slowly back', beats: [b(2239.3, 1, -31, 6), b(2240.8, 1, 27, 10), b(2243.7, 0)] /* round 3: ONE move (the film critic: three changes in 84 frames), then held */ },
  { name: 'ch_t_track (2760.0 - 2762.9): away over the hall, then round onto him', beats: [b(2759.3, 1, 31, 5), b(2761.0, 0)] },
  { name: 'rs_eye / rs_him (2981.5 - 2986.1): the red comes, and dies', redAt: 2980 + 50.5 / 24, redOff: 2980 + 136.5 / 24, side: 1, beats: [b(2980.95, 1, 3 + 17, 10 + 5), b(2981.9, 0, 0, 0, 0.35)] /* round 3: it is ON HIM (his place: yaw 3, pitch 10; the lock's own offset added) half a second before the shot opens and watches him until the lids clamp */ },
  { side: 1, name: 'x_held_board (3713.0 - 3715.7): it is looking away; it turns onto him; the lids narrow as HOLD HIM BACK strikes; a look down at the two who hold him; back onto him, and it comes at him', beats: [b(3712.3, 1, -36, -5), b(3713.2, 0), b(3713.6, 0, 0, 0, 1.6, { squint: 0.9, lean: 0.8 }), b(3715.8, 0, 0, 0, 0.3)] /* round 3: ONE move (it turns onto him), then held: the lids narrow and it comes at him slowly through the rest of the shot */ },
  { name: 'x_held_rise (3716.75 - 3718.9): on him; then it has seen enough and turns away', beats: [b(3717.55, 1, 36, 3, 0.04, { cont: 1 }), b(3719.05, 0)] },
  { name: 'x_fight_drag (3731.0 - 3731.7): his head is before it: it has turned aside (no disc, no ring behind a head)', beats: [b(3730.4, 1, 66 /* v11 eyeswarm integ: (round 2; was 50: the iris still stood as a pale disc over his head; at 66 it is a sliver on the globe's edge) */, 8, 0.04, { cont: 1, hush: 1 }), b(3731.72, 0)] },
  { name: 'x_fight_him (3735.75 - 3737.2): the same', beats: [b(3735.1, 1, -66 /* v11 eyeswarm integ: (as above) */, 9, 0.04, { cont: 1, hush: 1 }), b(3737.2, 0)] },
];
/** v11 eye5 hall p2: the blinks the film asks for: [page time it begins, depth (1 = shut, 0.55 = a half-blink)]. 0.66 s each; none on a cut, none over the stills' pages (2241.5, 2761.5, 3714.5).
 *  h2_arrive, h2_place, h2_sit_high, g9_third, ch_f_wide, g12_third, g11_look, x_held_arm (a half-blink as the unit's arm goes up), x_held_board (after the order is written). */
export const BLINKS = [[2201.7, 1], [2211.2, 0.55], [2241.75, 1], [1630.5, 0.55], [3205.6, 1], [3710.35, 0.55], [3714.75, 1]];      // v11 eye5 hall p3: (1564.6 in g9_third and 1632.1 in g12_third are out: fault N48)
/** v11 eye5 hall p3: NO BLINK WHERE THE FRAME CUTS THE EYE (fault N48: in g9_third and g12_third the Eye stands at the frame's top edge with its lid cropped and a blink there read as the screen flickering:
 *  'a blink must be seen whole or not at all'). Page ranges of the third-row set-ups (g6_third, g9_third, g12_third): no blink, asked or hashed, begins in them or within 0.7 s before them. */
export const NO_BLINK = [[1520.5, 1521.5], [1563.79, 1566.05], [1631.62, 1633.13]];
const noBlink = te => NO_BLINK.some(r => te > r[0] - 0.7 && te < r[1]);
const SEGS = SCORE.map(s => { const B = s.beats || [], ts = B.map(x => x.t); if (s.redAt != null) ts.push(s.redAt - 0.7); if (s.redOff != null) ts.push(s.redOff - 0.3);
  return { ...s, beats: B, from: Math.min(...ts), to: Math.max(...ts) + 1.0 }; });
const segAt = p => { for (const s of SEGS) if (p >= s.from && p <= s.to) return s; return null; };
const ZERO = b(0, 0);
/** the score at page time tp, into o: { k, yaw, pitch, cont, squint, hush } */
function scoreAt(seg, tp, o) { const B = seg.beats; let i = -1; for (let j = 0; j < B.length; j++) { if (B[j].t <= tp) i = j; else break; }
  if (i < 0) { o.k = o.yaw = o.pitch = o.cont = o.squint = o.hush = o.lean = o.age = 0; return o; }
  const c = B[i], p = i > 0 ? B[i - 1] : ZERO, u = smoother((tp - c.t) / c.glide);
  o.k = mix(p.k, c.k, u); o.yaw = p.k <= 0 ? c.yaw : c.k <= 0 ? p.yaw : mix(p.yaw, c.yaw, u); o.pitch = p.k <= 0 ? c.pitch : c.k <= 0 ? p.pitch : mix(p.pitch, c.pitch, u);
  o.cont = mix(p.cont, c.cont, u); o.squint = mix(p.squint, c.squint, u); o.hush = mix(p.hush, c.hush, u); o.lean = mix(p.lean, c.lean, u); o.age = tp - c.t; return o; }

/** THE SURVEY OF THE HALL, for eyeplay.js: where it looks at page time t when nobody holds it. Irregular dwells (0.4 to 1.6 periods), slow total glides (0.7 to
 *  1.6 s, eased) and about one time in four a snap (0.16 s: motion.js makes a saccade of it). Every `every`-th place is `him`. A pure function of t.
 *  opts = { period, halfWidth, z: [near, far], y: [low, high], him: [x, y, z] | null, every, snaps }; returns { target, k, u, snap }. */
export function surveyTarget(t, opts = {}) { const S = { period: 3.6, halfWidth: 17, z: [-40, -80], y: [0, 7], him: null, every: 3, snaps: 0.27, ...opts };
  const T = k => (k + 0.62 * hash01(k, 31)) * S.period; let k = Math.floor(t / S.period); if (t < T(k)) k -= 1;
  const pt = j => (S.him && (((j + 1) % S.every) + S.every) % S.every === 0 ? S.him : [(hash01(j, 1) * 2 - 1) * S.halfWidth, mix(S.y[0], S.y[1], hash01(j, 3) * hash01(j, 3)), mix(S.z[0], S.z[1], hash01(j, 2))]);
  const snap = hash01(k, 33) < S.snaps, dur = Math.min(snap ? 0.16 : 0.7 + 0.9 * hash01(k, 34), 0.85 * (T(k + 1) - T(k))), u = smoother((t - T(k)) / dur), a = pt(k - 1), b = pt(k);
  return { target: [mix(a[0], b[0], u), mix(a[1], b[1], u), mix(a[2], b[2], u)], k, u, snap }; }

export function build(ctx) {
  const P = ctx.P, seed = Math.round((ctx.seed || 7) * 131) % 9973;
  const worked = new Map();      // what pose() worked out, by instant t (a cache of the last few calls: update() publishes the one for ITS t; nothing else is carried)

  /** the look's step response: 0 before it starts, a small draw back, then a damped swing to 1 */
  function stepResp(d, lat, om, ze, an) { if (d <= 0) return 0; if (d >= SPAN) return 1;
    const a0 = 0.015, a1 = lat + 0.03, u = clamp((d - a0) / (a1 - a0)), dip = -an * Math.sin(Math.PI * u) ** 2, x = d - lat; if (x <= 0) return dip;
    const wd = om * Math.sqrt(Math.max(1e-4, 1 - ze * ze)); return dip + 1 - Math.exp(-ze * om * x) * (Math.cos(wd * x) + (ze * om / wd) * Math.sin(wd * x)); }

  /** the small jumps of fixation: irregular instants on hashed cells. -> [x, y] in the wide pattern, [x, y] in the face pattern, kick 0..1 (just jumped) */
  function fixation(t, C) { const j0 = Math.floor(t / C), ev = []; for (let j = j0; j > j0 - 8 && ev.length < 2; j--) { if (hash01(j + seed, 41) > 0.8) continue; const te = (j + 0.08 + 0.84 * hash01(j + seed, 42)) * C; if (te <= t) ev.push([j, te]); }
    const wide = j => { const r = Math.sqrt(hash01(j + seed, 43)), a = TAU * hash01(j + seed, 44); return [r * Math.cos(a), 0.6 * r * Math.sin(a)]; }, face = j => FACE[Math.floor(hash01(j + seed, 45) * 3.999)];
    if (!ev.length) return { w: [0, 0], f: FACE[3], kick: 0 }; const b = ev[0], a = ev[1] || [b[0] - 1, b[1] - C];
    const u = (t - b[1]) / 0.028, s = 1 - Math.exp(-5 * u) * Math.cos(3.5 * u), wa = wide(a[0]), wb = wide(b[0]), fa = face(a[0]), fb = face(b[0]);
    return { w: [mix(wa[0], wb[0], s), mix(wa[1], wb[1], s)], f: [mix(fa[0], fb[0], s), mix(fa[1], fb[1], s)], kick: Math.exp(-u * 0.35) }; }

  /** now and then, surveying, it narrows slowly and opens again: 0..1 */
  function considerAt(t, C) { let v = 0; const j0 = Math.floor(t / C); for (let j = j0; j >= j0 - 1; j--) { if (hash01(j + seed, 51) > 0.62) continue; const te = (j + 0.15 + 0.6 * hash01(j + seed, 52)) * C, u = (t - te) / 0.62; if (u > 0 && u < 1) v = Math.max(v, Math.sin(Math.PI * smooth(u)) ** 2); } return v; }

  /** v11 eye5 integ: the blink at time t: 0 (open) .. 1 (shut); pure in t. Down fast, a beat shut, up slowly (a heavy lid); every third or so stops half way. */
  // v11 eye5 hall p2: BLINKS BY SHOT (the critics: 'a blink is visible only in ch_t_track ... in h2_arrive, h2_sit_high, x_held_arm it could be a still picture'): on the film's pages (sched) the
  //   blinks of BLINKS are played too, one in each long board shot, never on a cut; a hashed blink within 2 s of one of them is left out (no double blink)
  function blinkAt(t, C, sched) { let v = 0; const shape = x => (x < 0.17 ? smooth(x / 0.17) : x < 0.24 ? 1 : 1 - smoother((x - 0.24) / 0.42));
    if (sched) for (const [te, d] of BLINKS) { if (noBlink(te)) continue; /* v11 eye5 hall p3 */ const x = t - te; if (x > 0 && x < 0.66) v = Math.max(v, d * shape(x)); }
    const j0 = Math.floor(t / C); for (let j = j0; j >= j0 - 1; j--) { const te = (j + 0.12 + 0.7 * hash01(j + seed, 61)) * C, x = t - te; if (x <= 0 || x >= 0.66) continue; if (sched && (BLINKS.some(b => Math.abs(b[0] - te) < 2) || noBlink(te) /* v11 eye5 hall p3 */)) continue;
    const d = hash01(j + seed, 62) > 0.66 ? 0.55 : 1, u = x < 0.17 ? smooth(x / 0.17) : x < 0.24 ? 1 : 1 - smoother((x - 0.24) / 0.42); v = Math.max(v, d * u); } return v; }

  /** how long ago v crossed thr, looking back from now (a[0] is now, del[] the delays): -> { up: it is above now, t: seconds since it crossed (BIG if not seen) } */
  function since(val, del, n, thr) { const up = val[0] > thr; for (let i = 1; i < n; i++) if ((val[i] > thr) !== up) { const v1 = val[i - 1], v2 = val[i]; return { up, t: del[i - 1] + (del[i] - del[i - 1]) * clamp((v1 - thr) / (v1 - v2 || 1e-9)) }; } return { up, t: 9 }; }

  const del = new Float64Array(NT + 1), W = new Float64Array(NT + 1), vW = new Float64Array(NT + 1), vL = new Float64Array(NT + 1), tY = new Float64Array(NT), tP = new Float64Array(NT), tC = new Float64Array(NT), tK = new Float64Array(NT), tOY = new Float64Array(NT), tOP = new Float64Array(NT), TA = new Array(NT);
  const SC = { k: 0, yaw: 0, pitch: 0, cont: 0, squint: 0, hush: 0, lean: 0 }, LK = { y: 0, p: 0, k: 0, lk: 0, wr: 0, cont: 0, squint: 0, hush: 0, lean: 0 };
  /** where a request looks once the score and the three-quarter rest have had their say (into LK) */
  function look(a, tp, seg) { let k = 0; LK.cont = LK.squint = LK.hush = LK.lean = LK.age = 0; if (seg) { scoreAt(seg, tp, SC); k = SC.k; LK.age = SC.age; LK.cont = SC.cont; LK.squint = SC.squint; LK.hush = SC.hush; LK.lean = SC.lean; }
    const wr = clamp(a.wrath || 0), lk = clamp(a.lock || 0) * (1 - k), w3 = P.rest > 0 ? (1 - sst(0.25, 0.6, lk)) * (1 - wr) : 0, ya = a.yaw + w3 * (P.rest * Math.tanh(a.yaw / 0.03) - (1 - P.restKeep) * a.yaw);
    const on = Math.max(sst(0.25, 0.6, lk), wr) * (1 - k), sd = (seg && seg.side) || (P.lockSide < 0 ? -1 : 1), oy = sd * mix(P.lockYaw, P.redYaw, wr) * on, op = mix(P.lockPitch, P.redPitch, wr) * on;      // round 3: never dead frontal on him
    LK.ay = k > 0 ? mix(ya, SC.yaw, k) : ya; LK.ap = k > 0 ? mix(a.pitch, SC.pitch, k) : a.pitch; LK.y = LK.ay + oy; LK.p = LK.ap + op; LK.oy = oy; LK.op = op; LK.k = k; LK.lk = lk; LK.wr = wr; return LK; }

  function poseRaw(t, ask, keyT) {
    const a0 = ask(0), page = pageOf(a0.mode, t, P.pageOff), seg = page === page && P.score > 0 ? segAt(page) : null, ph = t - Math.floor(t / H) * H, lat = P.latency, an = P.antic;
    look(a0, page, seg); const y0 = LK.y, p0 = LK.p, k0 = LK.k, squint = LK.squint, hush = LK.hush, lean = LK.lean, age = LK.age;
    // ---- the fine taps (an absolute grid), first pass: where each looks, and how big the move in the memory is
    let yMin = y0, yMax = y0, pMin = p0, pMax = p0; del[0] = 0; vW[0] = LK.wr; vL[0] = LK.lk;
    for (let k = 0; k < NT; k++) { const d = ph + k * H, a = ask(d); TA[k] = a; look(a, page - d, seg); tY[k] = LK.y; tP[k] = LK.p; tC[k] = LK.cont; tK[k] = LK.k; tOY[k] = LK.oy; tOP[k] = LK.op; del[k + 1] = d; vW[k + 1] = LK.wr; vL[k + 1] = LK.lk;
      if (LK.y < yMin) yMin = LK.y; if (LK.y > yMax) yMax = LK.y; if (LK.p < pMin) pMin = LK.p; if (LK.p > pMax) pMax = LK.p; }
    const big = Math.hypot(yMax - yMin, pMax - pMin), om = P.omega / (1 + big / Math.max(1e-4, P.heavy)), ze = Math.min(0.95, P.zeta + 0.15 * Math.min(1, big));
    // ---- second pass: the look, the lids, the level and the lock through the kernel; the pupil through two windows
    let yaw = 0, pitch = 0, open = 0, glare = 0, level = 0, lock = 0, vy = 0, vp = 0, pF = 0, pS = 0, wF = 0, wS = 0, cont = 0, pati = 0, down = 0, wM = 0, offY = 0, offP = 0;
    let s0 = stepResp(ph - H / 2, lat, om, ze, an);
    for (let k = 0; k < NT; k++) { const d = ph + k * H, a = TA[k], s1 = stepResp(d + H / 2, lat, om, ze, an), w = s1 - s0, lk = vL[k + 1], wr = vW[k + 1]; s0 = s1; W[k] = w;
      yaw += w * tY[k]; pitch += w * tP[k]; offY += w * tOY[k]; offP += w * tOP[k]; open += w * (a.open ?? 1); glare += w * (a.glare || 0); level += w * (a.level ?? 1); lock += w * lk;
      if (k > 0) { vy += W[k - 1] * (tY[k - 1] - tY[k]) / H; vp += W[k - 1] * (tP[k - 1] - tP[k]) / H; }
      const pa = mix(Math.min(1, (a.pupil ?? 0.45) / Math.max(0.1, 1 - 0.9 * wr)) + P.pupilLock * lk + (P.pupilSurvey || 0) * (1 - lk) /* v11 eye5 integ p2 */ + 0.32 * clamp(a.lock || 0) * tK[k], P.pupilRed, wr);      // (the request shuts it to a point in the red: undone)
      const f = sst(0.02, 0.05, d) * (1 - sst(0.10, 0.15, d)), s = sst(0.02, 0.08, d) * (1 - sst(0.30, 0.50, d)); pF += f * pa; wF += f; pS += s * pa; wS += s;
      const m = sst(0, 0.06, d) * (1 - sst(0.25, 0.48, d)), md = baseMode(a.mode); wM += m; cont += m * Math.max(md === 'contempt' ? 1 : 0, tC[k]); if (md === 'patience') pati += m; else if (md === 'down') down += m; }
    pF /= wF || 1; pS /= wS || 1; cont /= wM || 1; pati /= wM || 1; down /= wM || 1; lock = clamp(lock);
    // ---- the coarse taps (0.5 s grid, 4 s back): how long it has been on one candidate without anger
    let longL = 0, longW = 0, intW = 0, intL = 0;      // (coarse, 0.5 s steps: how long the lock / the red has stood beyond the fine taps: for modeT only)
    { const pc = t - Math.floor(t / HC) * HC; let s = 0, ws = 0, runL = true, runW = true; for (let j = 1; j <= NC; j++) { const d = pc + j * HC, a = ask(d), w = sst(0.5, 1.0, d) * (1 - sst(3.0, 3.5, d)); s += w * clamp(a.lock || 0) * (1 - clamp(a.wrath || 0)); ws += w; intW += HC * clamp(a.wrath || 0); intL += HC * clamp(a.lock || 0);      // (intW: seconds of red in the last 4: continuous in t)
        if (runL && ((a.lock || 0) > 0.5) === (vL[0] > 0.5)) longL = d; else runL = false; if (runW && ((a.wrath || 0) > 0.5) === (vW[0] > 0.5)) longW = d; else runW = false; }
      pati = Math.max(pati, sst(0.62, 0.98, s / (ws || 1)) * sst(0.6, 0.95, vL[0]) * (1 - clamp(vW[0] * 2)) * (1 - k0)); }
    cont = smooth(cont); pati = smooth(pati) * (1 - cont); down = smooth(down);
    // ---- THE RED'S ACT: s = seconds from the colour's change (negative: it is coming); from the score's instants where it has them, else from the request's history
    let up = vW[0] > 0.5, s = 9, redT = 9;
    if (seg && seg.redAt != null && Math.abs(page - seg.redAt) < 0.62) { up = true; s = page - seg.redAt; redT = s + P.redLead; }
    else if (seg && seg.redOff != null && Math.abs(page - seg.redOff) < 0.62) { up = false; s = page - seg.redOff; redT = s + P.offLead; }
    else { const r = since(vW, del, NT + 1, 0.5); up = r.up; redT = r.t; s = r.t < 9 ? r.t - (up ? P.redLead : P.offLead) : 9; }
    let wrath, bump, flare = 0, lunge, shud = 0, x = 0;
    if (up) { const fade = 1 - sst(0.30, 0.37, s), tau = 0.09, q = Math.max(0, s) / tau; x = s - 0.05;
      bump = sst(-P.redLead, -0.085, s) * (1 - sst(0.075, 0.125, s)) /* v11 eye5 hall p2: (the dark held 0.16 s = 4 frames, was 0.05 s: one frame on the bench, two in rs_eye; fault B14) */; wrath = smoother((s + 0.03) / 0.06);
      flare = sst(0.02, 0.11, s) * Math.exp(-Math.max(0, s - 0.11) / 0.10) * fade; shud = x > 0 ? Math.exp(-x / P.shudderDie) * sst(0, 0.02, x) * fade : 0;
      lunge = -0.3 * sst(-P.redLead, -0.04, s) * (1 - sst(-0.02, 0.03, s)) + (s > 0 ? P.lean * (1 - Math.exp(-s / 0.05)) + P.punch * q * q * Math.exp(2 * (1 - q)) * fade : 0); }
    else { bump = sst(-P.offLead, -0.08, s) * (1 - sst(0.08, 0.13, s)) /* v11 eye5 hall p2: (back to blue through 4 dark frames too: there was no dark beat on the way back) */; wrath = 1 - smoother((s + 0.025) / 0.05); lunge = P.lean * (1 - sst(-P.offLead, 0.3, s)); }
    const dark = 1 - P.redDim * bump, rb = wrath * (0.5 + 0.5 * Math.sin(t * 4.4 + 0.6 * noise1(t * 0.7, 21 + seed)));      // rb: the breath of wrath held (0..1)
    const sHold = mix(mix(intL, age, k0), intW, wrath), sd0 = (seg && seg.side) || (P.lockSide < 0 ? -1 : 1), tight = sst(0.4, 3.0, intW) * wrath;      // round 3: the hold is alive
    lunge += 0.22 * P.lean * (rb - 0.5) * wrath * (1 - bump) + lean * (1 - wrath) + P.push * tight;
    const aimY = yaw - offY, aimP = pitch - offP;      // who it is on (before the small movements): for the cone, the pool, the spot
    // ---- how fast the look is going: a saccade is in flight
    const speed = Math.hypot(vy * Math.cos(pitch), vp), sac = sst(1.0, 2.4, speed);
    // ---- fixation: the small jumps, the drift, the tremble
    const calm = (1 - wrath) * (1 - 0.65 * pati) * (1 - 0.85 * cont) * (1 - bump), fx = fixation(t, P.fixEvery), life = P.life * (1 - 0.7 * sac);
    const aS = P.fixSurvey * (1 - lock) * calm * (1 - 0.7 * k0), aL = P.fixLock * lock * (calm + 0.45 * wrath * (1 - bump)), dr = P.drift * (1 - 0.72 * lock) * calm + 0.008 * wrath, tr = P.tremble * wrath;
    yaw += life * (aS * fx.w[0] + aL * fx.f[0] + dr * noise1(t * 0.41, 11 + seed) + tr * noise1(t * 9.3, 13 + seed));
    pitch += life * (aS * fx.w[1] - aL * fx.f[1] + 0.6 * dr * noise1(t * 0.33, 12 + seed) + 0.7 * tr * noise1(t * 11.1, 14 + seed));
    { const hd = Math.max(lock, k0, wrath) * (1 - bump) * P.creep * P.life, ph = seed * 0.37, mono = (2 / Math.PI) * Math.asin(0.97 * Math.sin(TAU * (page === page ? page : t) / 7 + ph));      // (mono: a soft triangle, 7 s: it creeps at a STEADY rate, about 2 degrees a second, and turns back every 3.5 s: no window of a shot is still. A lock can stand for minutes across cuts, so the creep is not keyed to the hold's start)      // the creep of every hold: slow, never repeating in a shot
      yaw += sd0 * hd * (0.85 * mono + 0.15 * Math.sin(0.83 * t + ph)); pitch += hd * (0.3 * mono + 0.2 * Math.sin(0.61 * t + 1.3 * ph + 1)); }
    yaw += P.shudder * shud * Math.sin(TAU * 7.3 * x); pitch += 0.6 * P.shudder * shud * Math.sin(TAU * 9.1 * x + 1.1);
    // ---- the pupil: shuts fast with a pinch, opens slowly; the lock closes it in clicks; it breathes; in the act a point, then wide
    let pupil = Math.min(pF, pS) - P.pinch * Math.max(0, pS - pF), click = 0;
    if (P.clicks >= 1 && lock > 0 && lock < 1) { const n = Math.round(P.clicks), q = lock * n, i = Math.floor(q), f = q - i, st = (i + smoother((f - 0.55) / 0.3)) / n; pupil += P.clickDepth * (lock - st) * (1 - wrath); click = Math.sin(Math.PI * clamp((f - 0.55) / 0.3)); }
    pupil += P.breath * calm * (0.7 * noise1(t * 0.55, 15 + seed) + 0.3 * Math.sin(t * 2.1)) * (1 + pati) - 0.05 * sac * (1 - wrath) + 0.07 * cont + P.lockBreath * lock * (1 - wrath) * (1 - sac) * Math.sin(1.9 * t + 0.6 * Math.sin(0.7 * t));
    { const pfl = up ? sst(0.02, 0.26, s) * Math.exp(-Math.max(0, s - 0.26) / 0.10) * (1 - sst(0.30, 0.37, s)) : 0;      // v11 eye5 hall p3: (the pupil tore open with the lids' flare in 0.09 s: over two frames its white-gold ring was drawn as six to eight ghost rings, one a sub-frame: bench turn f128-129. The PUPIL opens over 0.24 s now, the lids flare as before)
      pupil = mix(mix(pupil, 0.05, bump), 0.95, 0.85 * pfl) + 0.14 * (rb - 0.5) * wrath; }
    // ---- the lids
    const lookDown = sst(0.06, 0.30, pitch) * lock * (1 - wrath), cons = P.consider > 0 ? considerAt(t, P.considerEvery) * (1 - lock) * (1 - wrath) * (1 - clamp((a0.pulse || 0) * 3)) * (1 - sac) * (1 - k0) : 0;
    const op = clamp(open, 0.3, 1.4), gl = clamp(glare, -0.2, 1.2) * (up ? wrath : 1);
    let lidU = 0.60 * op * (1 - P.glare * gl), lidL = 0.66 * op * (1 - 0.08 * gl);
    const blink = P.blink > 0 ? P.blink * blinkAt(page === page ? page : t, P.blinkEvery, page === page /* v11 eye5 hall p2: */) * (1 - wrath) * (1 - clamp(bump + flare)) * (1 - squint) : 0;      // v11 eye5 integ: (never in wrath or in the act of the red, which has its own clamp; never across the score's squint)
    lidU *= (1 - P.lidDip * sac) * (1 - P.hood * Math.max(lookDown, down)) * (1 - P.consider * cons) * (1 - P.squint * squint) * (1 - 0.40 * cont) * (1 + 0.05 * pati) * mix(1, P.redSlit, bump) * (1 + P.flare * flare) * (1 - P.redBreath * rb) * (1 - P.redTight * tight);
    lidL *= (1 - 0.5 * P.lidDip * sac) * (1 - 0.6 * P.consider * cons) * (1 - 0.6 * P.squint * squint) * (1 - 0.12 * cont) * mix(1, P.redSlit, bump) * (1 + 0.6 * P.flare * flare) * (1 - 0.6 * P.redBreath * rb);
    lidU *= 1 - 0.97 * blink; lidL *= 1 - 0.80 * blink;      // v11 eye5 integ: the upper lid does the work, the lower rises to meet it
    // ---- roll: banks into a fast turn, tilts in contempt, sways in patience, jerks as the lunge lands
    const roll = -P.bank * Math.tanh(vy / 1.5) + P.tilt * cont * (y0 < 0 ? -1 : 1) + 0.018 * pati * Math.sin(t * 0.9) + 0.5 * P.shudder * shud * Math.sin(TAU * 5.1 * x + 0.4) + wrath * (1 - bump) * (sd0 * P.redRoll + 0.03 * Math.sin(0.7 * t));
    // ---- what it is doing, and for how long
    const mode = wrath > 0.5 ? 'wrath' : sac > 0.5 ? 'saccade' : cont > 0.5 ? 'contempt' : pati > 0.5 ? 'patience' : lock > 0.5 ? (Math.max(lookDown, down) > 0.6 ? 'down' : 'lock') : 'survey';
    const lk = since(vL, del, NT + 1, 0.5), lkT = lk.t < 9 ? lk.t : Math.max(SPAN, longL), modeT = mode === 'wrath' ? (s < 9 ? Math.max(0, s) : Math.max(SPAN, longW)) : mode === 'saccade' ? 0 : lkT;
    const err = Math.hypot((y0 - yaw) * Math.cos(pitch), p0 - pitch);
    if (worked.size > 64) worked.delete(worked.keys().next().value);      // v11 eye5 hall p3: (was worked.clear(): THE 4 Hz STROBE IN RED. A sub-frame works out about seven poses (its own, then the past ones for the lag); when the 65th fell on the second of them the map was emptied, update() found nothing for ITS instant and drew that one sub-frame with no lunge, no swell, no hush and no dark: a second, smaller pupil rim beside the pupil for one frame every 64 sub-frames (5.3 frames at 12 samples: bench turn_red f4, 9, 15, 20; rs_eye f71586, 91, 97). Only the oldest instant goes now)
    worked.set(keyT, { lunge, out: sst(0.9, 0.985, Math.max(hush, clamp(+a0.hush || 0))) * P.hushOut, pub: { mode, modeT, sinceRed: redT, redUp: up, shock: up ? bump : 0, shudder: shud, sac, vyaw: vy, vpitch: vp, patience: pati, contempt: cont, consider: cons, blink /* v11 eye5 integ */, kick: fx.kick * calm, click, err,
      lunge, dark, act: s, aside: k0, hush, squint, page, aim: [aimY, aimP], aimGaze: [Math.sin(aimY) * Math.cos(aimP), -Math.sin(aimP), Math.cos(aimY) * Math.cos(aimP)], off: Math.hypot(offY, offP), out: sst(0.9, 0.985, Math.max(hush, clamp(+a0.hush || 0))) * P.hushOut, hold: sHold } });
    return { yaw, pitch, roll, pupil: clamp(pupil), lidU, lidL, wrath, level: level * dark * (1 + P.flash * flare) * (1 - P.blinkDim * blink * blink) /* v11 eye5 integ */, lock, saccade: sac, mode, modeT, page };
  }

  /** THE POSE. In a saccade the look is sampled with a shorter shutter (strobe): the engine's sub-frames lie within a quarter frame either side of the frame's
   *  instant; here they are drawn towards the shutter's opening, so a fast turn keeps its form (only where the page time, and so the frame, is known). */
  function pose(t, ask) { const p = poseRaw(t, ask, t); if (!(P.strobe < 1) || !(p.saccade > 0.02) || !(p.page === p.page)) return p;
    const fc = Math.round(p.page * P.fps) / P.fps, dl = Math.max(0, p.page - (fc - 0.25 / P.fps)) * (1 - P.strobe) * p.saccade; if (dl < 1e-5) return p;
    return poseRaw(t - dl, d => ask(d + dl), t); }

  /** what the others may read of it (state.pub.motion), and THE LUNGE: the globe comes at him and swells (the six systems' `-ball` groups, not the word's) */
  function update(state) { const w = worked.get(state.t); state.pub.motion = w ? w.pub
    : { mode: state.mode, modeT: state.modeT, sinceRed: 9, redUp: state.wrath > 0.5, shock: 0, shudder: 0, sac: state.saccade, vyaw: state.omega.yaw, vpitch: state.omega.pitch, patience: 0, contempt: 0, consider: 0, kick: 0, click: 0, err: 0,
      lunge: 0, dark: 1, act: 9, aside: 0, hush: 0, squint: 0, page: NaN, aim: [state.yaw, state.pitch], aimGaze: state.gaze.toArray ? state.gaze.toArray() : [0, 0, 1], off: 0, out: 0, hold: 0 };
    const g = ctx.ball && ctx.ball.parent, L = w ? w.lunge : 0, R = ctx.R; if (!g) return;
    const z = P.lunge * L * R, out = w ? w.out : 0, sc = Math.max(1e-5, R * (1 + P.swell * L) * (1 - out)), gz = state.gaze;      // (round 3: out = a head is close before it: nothing of the globe is drawn)
    for (const c of g.children) { if (!c.name || !c.name.endsWith('-ball') || c.name === 'eye-word-ball') continue; c.position.set(gz.x * z, gz.y * z, gz.z * z); c.scale.setScalar(sc); } }

  return { pose, update };
}
