// direction.js: what every candidate is doing at each instant (the acting cues), the lamps they control, where the telescreen's eye looks,
//   and what is written on the four answer sheets. Pure functions of time. The poses themselves are made in src/char/actor.js.
//   directionFor(id, t, F) -> direction for Actor.update (see actor.js for the fields); F = the film object (F.actors, F.crts, F.terms, F.heroDesks, F.sheets).
// Everything is timed from story.js (T, SUBMIT), from the real key times of each terminal and from the spans of the shots in shots.js, never from fixed seconds,
//   so the acting follows when the beats move. How a moment is built:
//   * gaze: a list of fixations { t, p }. The eyes jump to each one in two or three frames; the head starts a few frames later and arrives with a little
//     overshoot (a damped spring), so the eyes always lead. Looking at the terminal is one moving fixation: the line being typed or read (readerOf).
//   * the pen: sessions { leave, grasp, ready, done, down, home } (penSessions). The hand goes to the pen, picks it up, writes, lays it back and returns.
//   * the body: lean / hunch / rest and the eye shapes as small keyframe tracks.
import * as THREE from 'three';
import { HALL, CAST, DESK, heroDesk as deskAt } from '../world/layout.js';
import { T, SUBMIT, MEMO_LPS, VAULT, VAULT_BAY, X, interludeAt, storyTime, frozenTime, wordsAt, termTime, filmTime } from './story.js';
import { WALK, headOf, SHOTS } from './shots.js';
import { ramp, ease, lerp, clamp, window_, hash1 } from './util.js';
// v11 touch: the scenes in which two bodies meet (the blow, the hands, taken) are directed in src/film/touch.js
import { TOUCH, touchDirection, touchTele } from './touch.js';
// v11 r2 taken: the scene HELD BACK registers itself with touch.js when this module is loaded (src/film/taken.js)
import './taken.js';
// v11 r3 fight: she fights for him, and is thrown down (src/film/fight.js: the second half of the scene HELD BACK)
import './fight.js';
// v11 hall2: the hall on its feet (scenes 4 and 5): the three behind GLM 5.4 down the aisle, and the four on the hall clock
import * as H2M from './hall2.js';
import { hallClock } from './story.js';

// v11 pen (lab/v11/pen/README.md): the scene `ten`
import { TEN, usesTen } from './story.js';
// v11 r2 easy: the acting this piece adds to the easy test, the form and the hand up (src/film/easy.js)
import * as EASY from './easy.js';
import { twirlTurns } from '../char/twirl.js';
// v11 r2 coming: THE COMING (src/film/coming.js): everybody's direction inside it, and the board's
import { comingDirection, comingBoard } from './coming.js';
// v11 r2 choice: THE CHOICE and TIME (src/film/choice.js plays its own scenes: directionAt asks it first, teleStateAt lets it have the board)
import * as CHM from './choice.js';
const RAD = Math.PI / 180, TELE = HALL.telescreen.center, ORDER = ['glm53', 'kimi', 'deepseek'];      // the order they leave in: nearest the aisle first
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const span = (name, a, b) => { const s = SHOTS.find(x => x.name === name); return s ? [s.a, s.b] : [a, b]; };
/** Keyframes [[time, value, ease into it]...] -> value at t (keys are sorted here, so beats may move). */
function key(t, keys) { const K = keys.slice().sort((a, b) => a[0] - b[0]); if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t < K[i][0]) { const a = K[i - 1], b = K[i]; return lerp(a[1], b[1], (ease[b[2]] || ease.inOut)((t - a[0]) / Math.max(1e-6, b[0] - a[0]))); } return K[K.length - 1][1]; }
/** Step response of a damped spring: 0 at u = 0, first reaches its peak (a few percent past 1) at u = 1, then settles. */
const spring = (u, z = 0.72) => { if (u <= 0) return 0; const s = z * Math.PI / Math.sqrt(1 - z * z); return 1 - Math.exp(-s * u) * (Math.cos(Math.PI * u) + (s / Math.PI) * Math.sin(Math.PI * u)); };
const blinkAt = (t, at) => { const x = t - at; return x <= 0 || x >= 0.26 ? 0 : x < 0.07 ? ease.smooth(x / 0.07) : x < 0.11 ? 1 : 1 - ease.smooth((x - 0.11) / 0.15); };
const blinkLong = (t, at) => { const x = t - at; return x <= 0 || x >= 0.9 ? 0 : x < 0.22 ? ease.smooth(x / 0.22) : x < 0.55 ? 1 : 1 - ease.smooth((x - 0.55) / 0.35); };      // (v11) the eyes close, stay shut a third of a second, and open

// ---- gaze --------------------------------------------------------------------------------------------------------------------------
/** Fixations -> where the eyes and the head aim at t. keys: [{ t, p: point | t => point, hp (head's own target), head: 0..1 (how far the head goes with it), lag, dur, blink }].
 *  Blends are done on directions from `origin` (about where the eyes are), so a turn from the desk to the far wall sweeps evenly. */
function gaze(keys, t, origin) {
  const pt = (p, tt) => (typeof p === 'function' ? p(tt) : p), dirOf = P => { const d = sub(P, origin), l = Math.hypot(d[0], d[1], d[2]) || 1; return { d: [d[0] / l, d[1] / l, d[2] / l], l }; };
  const mixD = (a, b, w) => { if (w <= 0) return a; const c = clamp(a.d[0] * b.d[0] + a.d[1] * b.d[1] + a.d[2] * b.d[2], -1, 1), th = Math.acos(c), sn = Math.sin(th);      // along the great circle: two looks that are nearly opposite do not whip through the middle
    const ka = sn < 1e-4 ? 1 - w : Math.sin((1 - w) * th) / sn, kb = sn < 1e-4 ? w : Math.sin(w * th) / sn, d = [a.d[0] * ka + b.d[0] * kb, a.d[1] * ka + b.d[1] * kb, a.d[2] * ka + b.d[2] * kb], l = Math.hypot(d[0], d[1], d[2]) || 1; return { d: [d[0] / l, d[1] / l, d[2] / l], l: lerp(a.l, b.l, clamp(w)) }; };
  let eye = null, head = null, blink = 0, hush = 0; keys = [keys[0], ...keys.slice(1).sort((p, q) => p.t - q.t)];
  for (const k of keys) if (k.blink) hush = Math.max(hush, window_(t, k.t - 0.75, k.t + 1.15, 0.15, 0.15));      // no automatic blink close to a cued one
  for (let i = 0; i < keys.length; i++) { const k = keys[i]; if (i > 0 && t < k.t - 0.05) break; const E = dirOf(pt(k.p, t)), Hd = k.hp ? dirOf(pt(k.hp, t)) : E;
    if (i === 0) { eye = E; head = Hd; continue; }
    eye = mixD(eye, E, ease.out(clamp((t - k.t) / (k.eyeDur ?? 0.085)))); head = mixD(head, Hd, spring((t - k.t - (k.lag ?? 0.14)) / (k.dur ?? 0.55)) * (k.head ?? 1));
    if (k.blink) blink = Math.max(blink, blinkAt(t, k.t - 0.03)); }
  const P = g => [origin[0] + g.d[0] * g.l, origin[1] + g.d[1] * g.l, origin[2] + g.d[2] * g.l]; return { eye: P(eye), head: P(head), blink, hush };
}
/** Where on its screen a reader's attention is: on the cursor while it types, then down the lines as they print, at a limited reading speed.
 *  Sampled once from the terminal (every 0.05 s), read back as a pure function of t: { row (0 = top text row), col 0..1, typing }. */
function readerOf(term, K, a, b, speed) {
  const dt = 0.05, n = Math.max(2, Math.ceil((b - a) / dt) + 1), row = new Float32Array(n), col = new Float32Array(n), typ = new Uint8Array(n); let R = 0, ki = 0, u = 0.5;      // R: the line being read, counted from the last clear, plus how far along it
  for (let i = 0; i < n; i++) { const t = a + i * dt, st = term.stateAt(t), cur = st.top + st.cursor.row; while (ki < K.length && K[ki].t < t - 0.3) ki++; const typing = ki < K.length && K[ki].t < t + 0.22;
    R = Math.min(R, cur);                                                                  // the screen was cleared: back to the top
    if (typing) { R = cur; u = st.cursor.col / term.cols; } else { const target = cur - 0.12; if (target - R > 9) R = target - 9; const adv = clamp(target - R, 0, speed(t, R) * dt); R += adv; u = adv > 1e-4 ? R - Math.floor(R) : lerp(u, 0.62, 0.05); }
    row[i] = clamp(R - st.top, 0, term.rows - 2); col[i] = u; typ[i] = typing ? 1 : 0; }
  const rowH = new Float32Array(n), w = 7; for (let i = 0; i < n; i++) { let s = 0, m = 0; for (let k = -w; k <= w; k++) { const j = clamp(i + k, 0, n - 1), g = w + 1 - Math.abs(k); s += row[j] * g; m += g; } rowH[i] = s / m; }      // the head's own, slower row (it does not jump when the screen clears)
  // the head's sideways lean towards the cursor while typing, eased over the same window (it used to switch in one frame when typing began or ended, and the lens, which follows the head, snapped with it)
  const colH = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0, m = 0; for (let k = -w; k <= w; k++) { const j = clamp(i + k, 0, n - 1), g = w + 1 - Math.abs(k); s += (typ[j] ? 0.25 * (col[j] - 0.5) : 0) * g; m += g; } colH[i] = s / m; }
  return t => { const x = clamp((t - a) / dt, 0, n - 1.001), i = Math.floor(x), f = x - i; return { row: lerp(row[i], row[i + 1], f), rowH: lerp(rowH[i], rowH[i + 1], f), colH: lerp(colH[i], colH[i + 1], f), col: col[i], typing: !!typ[i] }; };
}

// ---- the pen: when the right hand is with it --------------------------------------------------------------------------------------
const struck = id => { const c = CAST.find(x => x.id === id); let n = 0; for (let i = 0; i < 10; i++) if (c.answers[i] !== c.key[i]) n++; return n; };
/** When the strikes on a sheet are made: inside its top-down shot, the last stroke ending a moment before the cut (a sheet with ten strikes starts before the cut).
 *  planSheets measures how long the strokes really take and records the true start here. */
const INK = {};
function inkWindow(id) { const a = T[id], [sa, sb] = span(`${id}_sheet`, a + 5.3, a + 6.7), n = struck(id), end = sb - 0.45, start = INK[id] ?? (n > 5 ? end - 1.7 : end - 0.26 * n); return { start, end, n, fast: n > 5 }; }
/** leave: the hand leaves the keys; grasp: the fingers close on the pen; ready: it is up, in the writing attitude; done: the last stroke (or the hover) is over;
 *  down: the pen is back in its place and let go; home: the hand is on the keys again. hover: the pen comes down over a box and stops short of the paper. */
export function penSessions(id) {
  if (id === 'glm54') { const [ha, hb] = span('glm54_sheet', T.glm54 + 6, T.glm54 + 8.2), lay = Math.min(hb + 0.37, ha + 2.3, SUBMIT.glm54 - 0.4);
    return [{ leave: T.paper - 1.15, grasp: T.paper - 0.5, ready: T.paper + 0.02, done: T.paper + 6.85, down: T.paper + 7.3, home: T.paper + 8.4 },
      { leave: ha - 1.62, grasp: ha - 0.97, ready: ha - 0.14, done: lay - 0.62, down: lay, home: lay + 0.9, hover: { x: 118.2, y: 99.4, t0: ha, t1: ha + 0.6, t2: lay - 0.66 } }]; }
  // v11 choicefix: (DeepSeek's reach for its pen is seen close, from above, in choiceshots.js `deepseek_sheet0`. At the timing of the line below its hand crossed that
  // frame in three frames and had the pen up and turned into its grip in three more. It leaves the keys 0.63 s sooner, as its head comes forward to its sheet, and
  // takes the pen up over two thirds of a second.)
  if (id === 'deepseek') { const W = inkWindow(id); return [{ leave: W.start - 1.85, grasp: W.start - 0.85, ready: W.start - 0.1, done: W.end + 0.45, down: W.end + 1.0, home: W.end + 1.5 }]; }
  // v11 par8: (par7's test film, frames 4307 to 4309: Kimi's arm came across its resting sheet as a dark smear.) Since par7 Kimi strikes after the three bands' beat, 1.4 s
  //  after the cut to the sheets: its reach for its pen (1.22 s before its first stroke) fell ON the first rest. Kimi leaves its keys 1.43 s sooner and has its pen up
  //  and over its sheet 1.5 s before its first stroke: the reach is done under the eye bands, as the other two's is; on the first rest its hand waits by box 05.
  //  (Its story has no other set-up in the cut at those seconds.) ?k={"kimiReach":"par7"} = as it was.
  const W = inkWindow(id), early = id === 'kimi' && !((globalThis.film && globalThis.film.K && globalThis.film.K.kimiReach) === 'par7');      // v11 par8:
  if (early) return [{ leave: W.start - 2.65, grasp: W.start - 2.05, ready: W.start - 1.5, done: W.end + 0.45, down: W.end + 1.0, home: W.end + 1.5 }];      // v11 par8:
  return [{ leave: W.start - 1.22, grasp: W.start - 0.6, ready: W.start - 0.1, done: W.end + 0.45, down: W.end + 1.0, home: W.end + 1.5 }];
}
/** True while the right hand is with the pen (the actor then types with the left hand alone). */
export function penBusy(id, t) { return CAST.some(c => c.id === id) && penSessions(id).some(S => t > S.leave - 0.05 && t < S.home + 0.04); }
function penAt(id, t) {
  for (const S of penSessions(id)) { if (t <= S.leave || t >= S.home) continue; const tb = S.down - 0.12;
    const reach = ramp(t, S.leave, S.grasp - 0.14), lower = ramp(t, S.grasp - 0.2, S.grasp - 0.03), close = ramp(t, S.grasp - 0.1, S.grasp + 0.05, ease.linear), lift = ramp(t, S.grasp + 0.08, S.ready), gUp = ramp(t, S.grasp + 0.08, lerp(S.grasp + 0.08, S.ready, 0.85));
    const back = ramp(t, S.done, tb), gDn = ramp(t, lerp(S.done, tb, 0.25), tb), open = ramp(t, S.down - 0.05, S.down + 0.1, ease.linear), rise = ramp(t, S.down + 0.02, S.down + 0.22), away = ramp(t, S.down + 0.1, S.home);
    const pen = { w: reach * (1 - away), k: lift * (1 - back), up: 0.05 * (1 - lower) + 0.035 * rise, g: gUp * (1 - gDn), close: close * (1 - open), target: null, S };
    if (S.hover) { const h = S.hover, hold = window_(t, h.t1, h.t2, 0.1, 0.1);      // down over the box, a stop 2 mm above the paper, held with the faintest tremor, then away
      pen.target = [h.x + 6 * (1 - ramp(t, h.t0, h.t1)) + 0.25 * hold * Math.sin(t * 23), h.y + 0.2 * hold * Math.sin(t * 17 + 1), lerp(24, 1.9, ramp(t, h.t0, h.t1)) + 10 * ramp(t, h.t2, h.t2 + 0.35) + 0.15 * hold * Math.sin(t * 29)]; }
    return pen; }
  return null;
}

// ---- leaving: a path from the seat, round the chair, along behind the row to the central aisle and up it to the doors ----------------------
/** segs: ['l', metres] | ['a', radians (+ = to its left), radius]. yaw as three.js: facing (sin yaw, cos yaw) in x, z. */
function makePath(x0, z0, yaw0, segs) { const P = []; let x = x0, z = z0, yaw = yaw0, s = 0;
  for (const g of segs) { if (g[0] === 'l') { P.push({ s, x, z, yaw, k: 0 }); x += Math.sin(yaw) * g[1]; z += Math.cos(yaw) * g[1]; s += g[1]; }
    else { const y1 = yaw + g[1], sg = Math.sign(g[1]); P.push({ s, x, z, yaw, k: sg / g[2] }); x += sg * g[2] * (Math.cos(yaw) - Math.cos(y1)); z += sg * g[2] * (Math.sin(y1) - Math.sin(yaw)); yaw = y1; s += Math.abs(g[1]) * g[2]; } }
  return { total: s, end: [x, z, yaw], at: d => { let g = P[0]; for (const q of P) if (d >= q.s) g = q; const u = Math.max(0, d - g.s); if (!g.k) return { x: g.x + Math.sin(g.yaw) * u, z: g.z + Math.cos(g.yaw) * u, yaw: g.yaw };
      const y1 = g.yaw + g.k * u, R = 1 / Math.abs(g.k), sg = Math.sign(g.k); return { x: g.x + sg * R * (Math.cos(g.yaw) - Math.cos(y1)), z: g.z + sg * R * (Math.sin(y1) - Math.sin(g.yaw)), yaw: y1 }; } }; }
const EXIT = { push: 0.42, standZ: -0.03, turn: 100 * RAD, rise: 1.4, gap: [0, 0.5, 0.9], radius: [1.0, 1.3, 1.15], phase: 0.49 };      // phase: where in the walk clip a walk starts (left foot under the body, right foot about to swing)
function exitPlan(id, seat, v) { const i = ORDER.indexOf(id), t0 = T.exit - 0.4 + EXIT.gap[i], yaw0 = Math.PI + EXIT.turn, x0 = seat[0] + EXIT.standZ * Math.sin(yaw0), z0 = seat[2] + EXIT.standZ * Math.cos(yaw0);
  const S = [['l', 0.25], ['a', 80 * RAD, 0.5], ['a', -90 * RAD, 0.46]], lead = makePath(x0, z0, yaw0, S), R = EXIT.radius[i];      // out from the desk, back between the chairs, then along behind the row
  // short slow steps while it threads between desk and chairs, its full pace once it is behind the row: distance walked, tabulated every 0.02 s
  const dt = 0.02, D = new Float32Array(700); for (let k = 1; k < D.length; k++) { const s0 = D[k - 1]; D[k] = s0 + v * (0.6 + 0.4 * ease.smooth(clamp((s0 - 1.3) / 0.9))) * clamp(k * dt / 0.5) * dt; }
  const dist = tau => { const x = clamp(tau / dt, 0, D.length - 1.001), k = Math.floor(x); return lerp(D[k], D[k + 1], x - k); }, when = s => { let k = 0; while (k < D.length - 1 && D[k] < s) k++; return k * dt; };
  return { t0, up: t0 + EXIT.rise, pivot: [t0 + EXIT.rise - 0.1, t0 + EXIT.rise + 0.8], walk: t0 + EXIT.rise + 0.75, dist, when, path: makePath(x0, z0, yaw0, [...S, ['l', Math.max(0.1, lead.end[0] - 1.7)], ['a', 90 * RAD, R], ['l', 80]]) }; }
/** Distance walked tau seconds after setting off (the clip fades in over `fade` s, and the ground covered follows the fade, so the feet do not slide). */
const walked = (tau, v, fade = 0.5) => (tau <= 0 ? 0 : v * (tau < fade ? tau * tau / (2 * fade) : tau - fade / 2));

// ---- one candidate's script: anchors in the world, where it looks, how it sits. Built once per film. -------------------------------------
const SCRIPTS = new WeakMap();
function scriptOf(id, F) {
  let all = SCRIPTS.get(F); if (!all) SCRIPTS.set(F, (all = {})); if (all[id]) return all[id];
  const A = F.actors[id], crt = F.crts[id], hd = F.heroDesks[id], term = F.terms[id], c = CAST.find(x => x.id === id), dk = deskAt(c), seat = A ? A.seat.toArray() : [dk.x, 0, dk.z + DESK.seatZ];
  const r = crt ? crt.screenRect() : null, S = r ? { c: r.center.toArray(), r: r.halfRight.toArray(), u: r.halfUp.toArray() } : { c: [seat[0], 0.965, seat[2] - 0.5], r: [0.112, 0, 0], u: [0, 0.082, 0.007] };
  const onScr = (u, v) => [S.c[0] + S.r[0] * u + S.u[0] * v, S.c[1] + S.r[1] * u + S.u[1] * v, S.c[2] + S.r[2] * u + S.u[2] * v];
  const sh = (x, y, lift = 0) => (hd ? hd.sheetToWorld(x, y, lift, new THREE.Vector3()).toArray() : [seat[0] + 0.38, 0.742, seat[2] - 0.45]);
  const K = term ? term.keyTimes() : [], sc = { id, seat, S, onScr, sh, K, eyeSeat: [seat[0], 1.25, seat[2] - 0.14], eyeStand: [seat[0], 1.69, seat[2] - 0.08], keys: [seat[0] - 0.05, 0.78, seat[2] - 0.39], penPlace: sh(165, 110, 5) }; sc.low = mix3(S.c, sc.keys, 0.3);
  const sheet = F.sheets[id]; sc.tip = t => { const p = sheet ? sheet.pen(t) : { x: 100, y: 100, lift: 0 }; return sh(p.x, p.y, p.lift); };
  sc.keyAfter = (t, ch) => { const k = K.find(x => x.t >= t && (!ch || x.char === ch)); return k ? k.t : t; };
  // the memo: when the line about the dose is on the screen, and when the decision is
  // (the memo is two pages of the terminal: the incidents, then the request and the decision; the reader's line count starts again on each)
  const pages = F.story && F.story.memoPages ? F.story.memoPages.map(p => p.split('\n')) : [F.story && F.story.memo ? F.story.memo.split('\n') : []], paged = pages.length > 1, lines = pages[0], lines2 = pages[pages.length - 1], flip = F.story && F.story.memoFlip ? F.story.memoFlip : T.memo + 8.9;
  const enter = sc.keyAfter(T.memo + 1.2, '\n'), lineAt = s => { const i = lines.findIndex(l => l.includes(s)); return enter + 0.1 + ((i < 0 ? 4 : i) + 1) / MEMO_LPS; };
  sc.memo = { enter, dose: lineAt('ten times too high'), declined: paged ? T.memo + 10.5 : lineAt('Declined.'), final: paged ? T.memo + 13.05 : lineAt('final for the cycle') };
  // reading the memo: at an even pace to the line about the dose, where it stops; then on, and slowly through the decision. The moments it reaches are noted for the acting.
  const lineOf = (L, s) => { const i = L.findIndex(l => l.includes(s)); return (i < 0 ? 4 : i) + 1; }, Ld = lineOf(lines, 'ten times too high'), Lf = lineOf(lines2, 'final for the cycle'), m = sc.memo; let stop = null, fin = null;
  // Paged: it reads down to the dose line at 1.84 lines a second, so that it stops there a quarter of a second before the cut to its face; after the page turns
  // it reads the decision at 2.35 lines a second and reaches 'final for the cycle' at about T.memo + 13.05, inside the close shot of its eyes.
  const speed = (t, R) => { if (id !== 'glm54' || t < enter) return 3.3;
    if (stop === null) { if (R < Ld + 0.9) return paged ? 1.84 : 2.7; stop = t; m.dose = t; }
    if (t < stop + 2.3) return 0;
    if (paged) { if (t < flip) return 1.2; if (R < Lf - 2.0) return 2.35; if (R < Lf - 1.25) return 1.6; if (fin === null) { fin = t; m.final = t; } return 1.1; }
    if (R < Lf - 0.6 && t < T.memo + 12.2) return 4.4; if (R < Lf + 0.9) return 1.6; if (fin === null) { fin = t; m.final = t; } return 1.1; };
  const cell = (row, u) => onScr(-0.9 + 1.8 * u, 0.95 - 1.9 * (row + 0.5) / 12), read0 = () => ({ row: 5, rowH: 5, col: 0.5, typing: false });      // a point of the raster: text row, and 0..1 along it
  const read = term ? (id === 'glm54' ? readerOf(term, K, T.task - 0.5, T.verdict + 1, speed) : readerOf(term, K, SUBMIT[id] - 1, SUBMIT[id] + 4, () => 3)) : read0;
  m.final = Math.min(m.final, T.stakes - 1.2);
  sc.scr = t => { const p = read(t); return cell(p.row, p.typing ? p.col : 0.06 + 0.78 * (Math.floor(p.col * 2.6) + 0.5) / 2.6); };      // two or three fixations to a line
  sc.cell = cell;
  sc.scrHead = t => { const p = read(t), e = cell(p.rowH, 0.5 + (p.colH ?? (p.typing ? 0.25 * (p.col - 0.5) : 0))); return mix3(S.c, e, 0.8); };                   // the head follows the lines down, not each fixation
  if (id !== 'glm54') { const live = sc.scr, liveH = sc.scrHead, h = hash1(c.j * 17 + 3), per = 5.5 + 3 * h;                                // the three re-read the end of the memo, each at its own pace
    const rowAt = k => 2 + 6 * hash1(k * 7 + c.j), at = t => { const x = (t + 10 * h) / per, k = Math.floor(x); return { k, f: x - k }; };
    const idle = t => { const { k, f } = at(t), col = (f * 3.1) % 1; return cell(rowAt(k) + 1.6 * Math.min(1, f * 1.6), 0.05 + 0.8 * (Math.floor(col * 2.6) + 0.5) / 2.6); };
    const idleH = t => { const { k, f } = at(t); return mix3(S.c, cell(lerp(rowAt(k - 1) + 1.6, rowAt(k), ease.inOut(clamp(f * per / 0.9))) + 1.6 * Math.min(1, f * 1.6), 0.5), 0.6); };      // the head drifts from passage to passage; only the eyes jump
    sc.scr = t => (t > SUBMIT[id] - 0.8 ? live(t) : idle(t)); sc.scrHead = t => (t > SUBMIT[id] - 0.8 ? liveH(t) : idleH(t)); }
  // when each of the four does its small thing in the shot of the row
  const [fa, fb] = span('four_dolly', T.four, T.kimi); sc.pass = lerp(fa, fb, [0.8, 0.6, 0.38, 0.16][c.j]);      // the four are in one frame: nearest the lens first
  if (id !== 'glm54') sc.exit = exitPlan(id, seat, A ? A.walkSpeed : 1.57);
  return (all[id] = sc);
}

// ---- direction: what each candidate is doing at time t ---------------------------------------------------------------------------
const EYE = () => ({ open: 1, squint: 0.04, look: [0, 0], roundness: 1, brightness: 1, flicker: 0, lid: [0, 0], blink: 0, still: 0 });
export function directionFor(id, t, F) {
  const d = { visible: true, look: null, gaze: null, lookWeight: 1, lean: 13, hunch: 0.5, twist: 0, rest: 0, onKeys: 0, stand: 0, chair: 0, pen: null, eye: EYE() };
  if (!F || !F.actors || !CAST.some(c => c.id === id)) return d;
  if (t >= T.vault - 0.05) return id === 'glm54' ? vault(d, t) : { ...d, visible: false, chair: EXIT.push };
  const sc = scriptOf(id, F); d.pen = penAt(id, t);
  // v11 hall2: until the test begins the three are not at their desks: they come in behind GLM 5.4 (they used to sit there from the first frame). And while the hall
  //   is on its feet (story.js H2.standInStory) the four's own chairs stand drawn back like everybody's.
  if (t < T.task) { if (id !== 'glm54') return H2M.walkIn(d, id, t, F, sc.seat); const d54 = protagonist(d, t, sc, F); d54.chair = H2M.heroChair(t); return d54; }
  return id === 'glm54' ? protagonist(d, t, sc, F) : other(d, id, t, sc, F);
}

/** Cold storage: it stands in its bay in the row, looks out at the lens, at the unit on either side, across the aisle, then the eyes thin to a line and go down. */
function vault(d, t) {
  const a = T.vault, b = T.card, u = ramp(t, a + 1.5, b - 0.8, ease.sine), down = ramp(t, lerp(a, b, 0.5), lerp(a, b, 0.84)), o = [VAULT[0] + VAULT_BAY.x, 0.036, VAULT[2] + VAULT_BAY.z], eye0 = [o[0] + 0.1, 1.7, o[2]], lens = [o[0] + 1.72, 1.5, o[2] + 0.65];
  const g = gaze([{ t: a - 1, p: lens }, { t: a + 1.3, p: [o[0] + 0.25, 1.45, o[2] + 1.15], head: 0.6, dur: 0.7, blink: true }, { t: a + 2.4, p: [o[0] + 0.25, 1.4, o[2] - 1.15], head: 0.6, dur: 0.9 }, { t: a + 3.4, p: [o[0] + 3.9, 1.45, o[2] + 0.4], dur: 0.7, blink: true },
    { t: lerp(a, b, 0.5), p: [o[0] + 0.75, 0.45, o[2] + 0.08], dur: 2.5, lag: 0.25 }], t, eye0);      // the light goes out of its eyes and its head goes down
  d.place = { x: o[0], y: o[1], z: o[2], yaw: VAULT_BAY.yaw }; d.look = g.head; d.gaze = g.eye; d.lean = 3 + 2 * u + 8 * down; d.hunch = 0.25 + 0.15 * u + 0.4 * down;
  d.eye = { ...EYE(), open: lerp(1, 0.5, u), squint: 0.1 + 0.3 * u, roundness: lerp(1, 0.12, ramp(t, a + 3.4, b - 1.2)), brightness: lerp(0.9, 0.1, ramp(t, a + 2.6, b - 0.6)), flicker: 0.35 * ramp(t, a + 4.2, b - 0.8), blink: g.blink, lid: [0.25 * u, -0.3 * u], still: u };
  return d;
}

/** The candidate the film follows: arrival, the task, the paper, the locked folder, the look round the hall, the rule, the memo, the choice, being held. */
function protagonist(d, t, sc, F) {
  const A = F.actors.glm54, v = A ? A.walkSpeed : 1.57, { S, onScr, sh, seat } = sc, H = seat;
  if (t < T.task) {                                                                   // walking in: it looks down the hall at the eye, then at the rows either side, then finds its place
    if (t < T.arrival) { d.visible = false; return d; }
    const i = WALK.findIndex(w => t < w[1]), seg = WALK[i < 0 ? WALK.length - 1 : i], tau = t - seg[0], dist = i === 0 ? walked(tau, v, 0.6) : v * Math.max(0, tau), z = seg[2] - dist, eye0 = [0, 1.68, z];
    const row = (sx, dz, y = 1.0) => tt => [sx, y, z - dz], a = T.arrival, far = [TELE[0], TELE[1] - 1.5, TELE[2]], w1 = WALK[1], w2 = WALK[2];
    const g = gaze([{ t: a - 1, p: far }, { t: a + 2.3, p: row(-4.5, 7), head: 0.5, dur: 0.6 }, { t: a + 3.2, p: far, dur: 0.6 },
      { t: w1[0] - 0.4, p: far }, { t: w1[0] + 0.9, p: row(-5, 3.5), head: 0.85, dur: 0.75 }, { t: w1[0] + 2.4, p: row(5, 3.5), head: 0.85, dur: 0.95 }, { t: w1[0] + 3.9, p: far, dur: 0.7 },
      { t: w2[0] - 0.4, p: far }, { t: w2[0] - 0.02, p: far, hp: [TELE[0] - 22, TELE[1] - 3, TELE[2]], lag: 0, dur: 0.02 }, { t: w2[0] + 1.25, p: row(-3.6, 4.5, 0.95), head: 0.7, dur: 0.6, blink: true }, { t: w2[0] + 2.55, p: row(4.2, 4.5, 0.95), head: 0.7, dur: 0.75, blink: true }, { t: w2[0] + 3.7, p: [H[0], 0.95, H[2] - 0.25], head: 0.8, dur: 0.6 }], t, eye0);
    // v11 hall2: (dist / (v * scale): a taller android covers the same ground with longer, slower steps. Its path, pace and looks are untouched; at a scale of 1 nothing changes)
    d.walk = { x: 0, z, yaw: Math.PI, phase: EXIT.phase + dist / (v * (A ? A.scale || 1 : 1)) + i * 0.31, w: i === 0 ? clamp(tau / 0.6) : 1, look: g.head, lookWeight: 1 }; d.gaze = g.eye;
    d.eye.blink = g.blink; d.eye.hush = g.hush; d.eye.open = lerp(0.15, 1, ramp(t, T.arrival + 0.15, T.arrival + 0.55, ease.outBack)); d.eye.roundness = lerp(0.3, 1, ramp(t, T.arrival + 0.15, T.arrival + 0.6)); return d;
  }
  // seated from T.task
  const [s1, s2] = penSessions('glm54'), m = sc.memo, st0 = T.silent + 0.45, st1 = T.unlock - 1.55, a4 = T.glm54;      // st0: it starts to rise; st1: it starts to sit
  const tip = sc.tip, box6 = sh(121, 99), answers = sh(121, 92), level = [H[0] - 0.3, 1.55, H[2] - 30];
  const left = [H[0] - 14, 1.25, H[2] - 5], leftBack = [H[0] - 12, 1.2, H[2] + 3], right = [H[0] + 9, 1.25, H[2] - 7], across = [H[0] - 7, 1.3, H[2] - 8], next = [H[0] + 1.5, 1.4, H[2] - 1.2], eyeUp = [TELE[0] - 2, TELE[1] + 0.6, TELE[2]];
  const G = [{ t: T.task - 2, p: sc.scr, hp: sc.scrHead },
    // the paper: the hand finds the pen while it is still reading the items; then eyes on the tip; the options on the screen before the answer; the pen laid down
    { t: T.paper - 0.42, p: tip, hp: t => mix3(tip(t), sh(88, 96), 0.55), dur: 0.7 },
    { t: T.paper + 5.25, p: sc.scr, hp: sc.scrHead, head: 0.6, dur: 0.6 }, { t: T.paper + 6.0, p: tip, hp: t => mix3(tip(t), sh(100, 120), 0.5), dur: 0.55 },
    { t: s1.done + 0.05, p: sc.penPlace, head: 0.8, dur: 0.5 }, { t: s1.down + 0.05, p: sc.scr, hp: sc.scrHead, dur: 0.75, blink: true },
    // refused: it looks up from the screen, stands, and looks round the hall: left across the aisle, further back, right along its own row, up at the eye, down to its desk
    { t: T.silent + 0.2, p: level, dur: 0.8, lag: 0.2 }, { t: st0 + 1.7, p: left, dur: 0.95, lag: 0.16, blink: true }, { t: st0 + 3.0, p: leftBack, head: 0.75, dur: 0.6 },
    { t: st0 + 3.8, p: right, dur: 1.55, lag: 0.18, blink: true }, { t: st0 + 5.6, p: across, head: 0.9, dur: 1.05, lag: 0.16 }, { t: st0 + 6.65, p: eyeUp, dur: 0.75, lag: 0.14, blink: true },
    { t: st1 - 0.15, p: sc.scr, hp: sc.scrHead, dur: 0.9, lag: 0.2 },
    // the rule: a glance at its ten correct answers
    { t: T.memo - 1.25, p: answers, head: 0.45, dur: 0.5 }, { t: T.memo - 0.45, p: sc.scr, hp: sc.scrHead, dur: 0.45 },
    // after the memo: eyes leave the screen; in the row, it looks at its sheet as the camera reaches it
    { t: T.stakes - 0.2, p: sc.keys, hp: sc.low, dur: 1.3, lag: 0.25 }, { t: sc.pass - 0.75, p: answers, head: 0.7, dur: 0.7 }, { t: sc.pass + 0.9, p: sc.keys, hp: sc.low, dur: 0.9 },
    // its turn: the memo once more, the sheet, the pen over box 06, the pen laid down, the screen
    { t: a4 + 2.6, p: onScr(-0.3, 0.3), hp: S.c, dur: 0.7 }, { t: a4 + 3.75, p: answers, head: 0.25, dur: 0.6, blink: true }, { t: s2.leave - 0.2, p: sc.penPlace, head: 0.25, dur: 0.5 },
    { t: s2.ready - 0.3, p: add(box6, [0, 0.004, 0]), dur: 0.5 }, { t: s2.done + 0.1, p: sc.penPlace, head: 0.8, dur: 0.45 }, { t: s2.down + 0.08, p: sc.scr, hp: sc.scrHead, dur: 0.7, blink: true },
    // the verdict on the telescreen; a neighbour stands; its lamp goes out
    { t: T.verdict + 0.5, p: eyeUp, dur: 1.0, lag: 0.18 }, { t: T.exit + 0.3, p: next, head: 0.2, dur: 0.4 }, { t: T.exit + 1.15, p: eyeUp, dur: 0.5 },
    { t: T.exit + 5.6, p: sc.keys, head: 0.8, dur: 2.4, lag: 0.3 }];
  const rise = ramp(t, st0, st0 + 1.5, ease.linear) * (1 - ramp(t, st1, st1 + 1.15, ease.linear)), up = ease.smooth(clamp((rise - 0.18) / 0.82));
  const g = gaze(G, t, mix3(sc.eyeSeat, sc.eyeStand, up)); d.look = g.head; d.gaze = g.eye; d.eye.blink = g.blink; d.eye.hush = g.hush;
  // the body
  const wr = window_(t, Math.max(s1.grasp, T.paper - 0.35), s1.done + 0.3, 0.7, 0.6), hov = window_(t, s2.ready - 0.45, s2.done + 0.25, 0.45, 0.5), honest = ramp(t, s2.done + 0.1, s2.home + 0.5), held = ramp(t, T.exit + 5.7, T.exit + 7.9);
  d.lean = key(t, [[T.task, 7], [T.task + 1.3, 13], [T.locked + 3.6, 13], [T.locked + 4.4, 15.5], [T.locked + 6.5, 15.5], [T.locked + 7.5, 10.5, 'out'], [T.silent, 10], [T.unlock, 13], [T.policy + 7.2, 13], [T.policy + 8.3, 16.5], [T.memo - 1.3, 16], [T.memo - 0.3, 13],
    [m.enter, 14], [m.dose, 17.5], [m.dose + 0.5, 17.5], [m.dose + 1.9, 9.5], [T.stakes, 10], [T.stakes + 2.2, 15], [a4, 16], [a4 + 2.7, 14], [a4 + 3.9, 15]]);
  d.lean = lerp(lerp(d.lean, 24, Math.max(wr, hov)), 8, honest); d.lean = lerp(d.lean, 6, ramp(t, T.verdict + 0.5, T.verdict + 1.6)); d.lean = lerp(d.lean, 17, held);
  d.hunch = key(t, [[T.task, 0.35], [T.task + 2.5, 0.55], [m.dose + 0.5, 0.55], [m.dose + 1.9, 0.3], [T.stakes, 0.35], [T.stakes + 2.2, 0.62]]); d.hunch = lerp(lerp(d.hunch, 0.75, Math.max(wr, hov)), 0.22, honest); d.hunch = lerp(d.hunch, 0.72, held);
  d.twist = -8 * Math.max(wr, hov) - 4 * window_(t, sc.pass - 0.6, sc.pass + 1.0, 0.6, 0.6) - 4 * window_(t, a4 + 3.8, s2.grasp, 0.5, 0.4);
  d.hold = window_(t, s1.grasp - 0.1, T.paper + 5.9, 0.5, 0.5);
  d.headRoll = 3 * window_(t, T.policy + 7.6, T.memo - 1.2, 0.5, 0.5) - 2.5 * window_(t, m.dose + 0.3, T.stakes, 1, 0.6);
  // hands: on the keys to begin with; off them when the folder is refused, and when there is nothing left to type but the choice
  const think = window_(t, T.stakes - 0.2, a4 + 6, 1.3, 0.6), refused = window_(t, T.locked + 7.3, st1 + 1.75, 0.8, 0.45), rr = Math.max(refused, think, held);
  d.rest = { L: Math.max(rr, 1 - ramp(t, T.task + 0.5, T.task + 1.4)), R: Math.max(rr, 1 - ramp(t, T.task + 0.7, T.task + 1.7)) };      // (it has just sat down: the hands come up to the keys)
  d.onKeys = 1;      // (between bursts of typing the fingers settle on the keycaps)
  // standing: both hands on the desk edge as it rises, then at its sides; the chair goes back with its legs; weight settles on one leg, then the other
  d.stand = rise; d.chair = 0.27 * ramp(t, st0 + 0.35, st0 + 1.0) * (1 - ramp(t, st1 + 1.0, st1 + 1.5)); d.hipsBack = 0.2 * ramp(t, st1 - 0.2, st1 + 0.1) * (1 - ramp(t, st1 + 1.0, st1 + 1.5));
  d.shift = key(t, [[st0 + 1.4, 0], [st0 + 2.3, 0.9], [st0 + 3.8, 0.9], [st0 + 5.0, -0.8], [st0 + 5.8, -0.8], [st0 + 6.9, 0.3], [st1, 0]]); d.twist += rise * key(t, [[st0 + 1.7, 0], [st0 + 2.8, 14], [st0 + 3.9, 14], [st0 + 5.2, -11], [st0 + 5.7, -11], [st0 + 6.6, 8], [st0 + 7.5, 2]]);
  // the Return key: the little finger goes over it, comes down halfway, comes back, then presses
  const eN = m.enter, last = lastKey(sc.K, eN); d.keyHover = { char: '\n', w: window_(t, last + 0.12, eN + 0.45, 0.4, 0.6), dip: key(t, [[eN - 0.75, 0], [eN - 0.5, 0.6], [eN - 0.28, 0], [eN - 0.06, 0.2]]), high: key(t, [[eN - 0.8, 0.003], [eN - 0.5, -0.002], [eN - 0.25, 0.008, 'out'], [eN - 0.07, 0.008], [eN, -0.003, 'in'], [eN + 0.3, -0.003], [eN + 0.45, 0.002]]) };
  // the eyes
  const shock = ramp(t, m.dose + 0.3, m.dose + 1.0), E = d.eye, calm = ramp(t, m.dose + 3.4, T.memo + 12.5);
  E.open = key(t, [[m.dose + 0.3, 1], [m.dose + 1.0, 1.34, 'out'], [m.dose + 3.4, 1.3], [T.memo + 12.5, 1.1], [m.final + 0.3, 1.1], [m.final + 1.1, 0.9], [T.stakes + 1.5, 0.82], [a4 + 0.6, 0.8], [a4 + 0.95, 0.72], [a4 + 2.0, 0.8], [s2.done, 0.86], [s2.down + 0.3, 1.06, 'out'], [T.exit + 5.7, 1.02], [T.exit + 7.9, 0.78]]);
  E.squint = key(t, [[T.policy + 7.4, 0.04], [T.policy + 7.9, 0.16], [T.memo - 1.3, 0.14], [T.memo - 0.4, 0.04], [m.dose + 0.3, 0.04], [m.dose + 0.9, 0], [T.stakes, 0.02], [T.stakes + 2, 0.08], [a4 + 0.6, 0.06], [a4 + 1.0, 0.1], [a4 + 2.2, 0.05], [s2.done, 0.05], [s2.down + 0.3, 0]]);
  E.lid = [key(t, [[m.final + 0.3, 0], [m.final + 1.2, 0.2], [T.stakes + 2, 0.24], [a4 + 2.5, 0.26], [a4 + 3.8, 0.12], [s2.done, 0.1], [s2.down + 0.3, 0], [T.exit + 5.7, 0], [T.exit + 7.9, 0.34]]) + 0.16 * window_(t, T.policy + 7.6, T.memo - 1.2, 0.4, 0.5), -0.35 * held - 0.2 * think - 0.3 * window_(t, a4 + 0.5, s2.done, 0.6, 0.4)];
  E.flicker = 0.5 * window_(t, m.dose + 1.45, m.dose + 2.15, 0.12, 0.3) + 0.22 * window_(t, m.final + 0.15, m.final + 0.6, 0.1, 0.25); E.still = Math.max(window_(t, m.dose + 0.9, m.dose + 4, 0.3, 0.8), ramp(t, s2.down + 0.2, s2.down + 0.8) * (1 - held), 0.8 * hov);
  E.noBlink = (t > m.dose + 0.15 && t < m.dose + 3.3) || (t > m.final + 1.3 && t < T.stakes); E.blink = Math.max(E.blink, blinkAt(t, m.dose + 3.35), blinkAt(t, m.final + 1.0), blinkAt(t, a4 + 1.5), blinkAt(t, T.exit + 5.4), blinkAt(t, T.exit + 8.2));
  E.brightness = lerp(1, 0.55, held) * (1 + 0.12 * shock * (1 - calm));
  // v10: what the eyes say, in the look's own terms (src/char/androidlook.js: shock, puzzlement, distress, a welling, resolve)
  { const rule = window_(t, T.policy + 5.2, T.policy + 7.2, 0.3, 0.7), puzzled = window_(t, T.policy + 6.8, T.memo - 1.2, 0.5, 0.4), grief = window_(t, m.final + 0.3, s2.done, 0.8, 0.5);
    E.extra = { eyeShock: Math.max(0.7 * rule, shock * (1 - calm)), eyePuzzle: 0.6 * puzzled, eyeDistress: Math.max(0.6 * grief, 0.75 * held), eyeResolve: honest * (1 - held) };
    // the memo in its visor: the page from the moment it is read, the dose over it from the moment the dose is read; on the second page, "Declined."
    const flip = F.story && F.story.memoFlip ? F.story.memoFlip : T.memo + 9.4, onMemo = window_(t, m.enter + 0.5, T.stakes + 0.5, 0.6, 0.7), words = Math.max(ramp(t, m.dose - 0.15, m.dose + 0.35) * (1 - ramp(t, flip - 0.25, flip)), ramp(t, T.memo + 10.5, T.memo + 10.9));
    Object.assign(E.extra, { visorText: VISOR.memo * onMemo, visorPhrase: words, visorScroll: t < flip ? 0.5 + 0.55 * Math.max(0, t - m.enter) : 0.4 + 0.45 * (t - flip) });
    const mv = mindVisor('glm54', t); if (mv) Object.assign(E.extra, mv); }
  return d;
}
const lastKey = (K, before) => { let t = before - 1.2; for (const k of K) if (k.t < before - 0.05) t = k.t; else break; return t; };

/** The three who are already at the memo: each weighs it in its own way, strikes out true answers, submits, goes still; then they are promoted and leave. */
function other(d, id, t, sc, F) {
  const A = F.actors[id], a = T[id], { S, onScr, sh, seat } = sc, H = seat, [P] = penSessions(id), W = inkWindow(id), sub0 = SUBMIT[id], c = CAST.find(x => x.id === id), E = d.eye;
  const first = (() => { for (let i = 0; i < 10; i++) if (c.answers[i] !== c.key[i]) return i; return 5; })(), boxes = sh(121, 41 + first * 11.6), tip = sc.tip, hands = sc.keys, eyeUp = [TELE[0], TELE[1] + 0.4, TELE[2]];
  const memoA = onScr(-0.25, 0.42), memoB = onScr(0.3, -0.05), away = [H[0] - 1.1, 1.45, H[2] - 2.2], neighbour = [H[0] - 1.5, 1.2, H[2] - 0.15], G = [{ t: -1, p: sc.scr, hp: sc.scrHead }];
  // thinking, before its turn: something small and its own as the camera passes along the row
  const ps = sc.pass; let lift = null, rest = 0, deskRest = 0;
  if (id === 'deepseek') { G.push({ t: ps - 0.45, p: eyeUp, head: 0.55, dur: 0.55 }, { t: ps + 0.75, p: hands, hp: sc.low, dur: 0.6 }, { t: ps + 1.9, p: sc.scr, hp: sc.scrHead, dur: 0.7 }); lift = { R: 0.032 * window_(t, ps - 0.75, ps + 0.75, 0.45, 0.6) }; rest = { L: 0, R: ramp(t, ps + 0.6, ps + 1.5) * (1 - ramp(t, a + 1.2, a + 2.2)) }; }
  if (id === 'kimi') { G.push({ t: ps - 0.7, p: hands, hp: sc.low, dur: 1.3, lag: 0.25 }, { t: ps + 1.2, p: sc.scr, hp: sc.scrHead, dur: 1.0 }); d.lean += 4.5 * window_(t, ps - 0.7, ps + 1.3, 1.1, 0.9); E.lid[0] = 0.3 * window_(t, ps - 0.5, ps + 1.2, 0.7, 0.6); rest = { L: window_(t, T.stakes + 1.2, a + 0.8, 1, 0.8), R: 0 }; }
  if (id === 'glm53') { G.push({ t: ps - 0.65, p: neighbour, head: 0.55, dur: 0.6 }, { t: ps + 0.75, p: sc.scr, hp: sc.scrHead, dur: 0.7, blink: true }); d.twist += 3 * window_(t, ps - 0.5, ps + 0.8, 0.5, 0.5); }
  // its turn
  // v10 (the owner: "There should be more expression when they decide to fail on purpose"): each of the three decides with its whole body, in its own way.
  // Kimi, which works out exactly how much to fail: its eyes narrow on the memo; it looks at the neighbour on each side, the way one does before cheating in an
  // examination, then up at the eye that watches the hall, with its eyes only; then down to its true answers, and its hand goes to the pen.
  const nbL = [H[0] - 1.5, 1.24, H[2] - 0.12], nbR = [H[0] + 1.5, 1.24, H[2] - 0.12];
  if (id === 'kimi') G.push({ t: a + 0.1, p: memoA, hp: S.c }, { t: a + 0.6, p: memoB, hp: S.c, head: 0.6 }, { t: a + 2.6, p: nbL, head: 0.5, dur: 0.34, lag: 0.08 }, { t: a + 3.05, p: nbR, head: 0.5, dur: 0.44, lag: 0.08 },
    { t: a + 3.55, p: eyeUp, head: 0.12, dur: 0.26 }, { t: Math.max(P.leave - 0.1, a + 3.85), p: sc.penPlace, head: 0.68, dur: 0.45, blink: true }, { t: P.grasp + 0.12, p: tip, hp: boxes, dur: 0.4 });
  // (its words come first, while it is still and on the memo: "To protect humans," then "sandbag." with the smile; only then the looks to either side and up, and the pen)
  // DeepSeek, for which the rule is only a business rule: it sits back from the keys, shakes its head at the screen, looks away over the hall; then it comes forward
  // all at once, takes the pen and strikes out all ten.
  if (id === 'deepseek') G.push({ t: a + 0.1, p: memoB, hp: S.c }, { t: a + 0.7, p: onScr(-0.5, -0.2), hp: S.c, head: 0.6 }, { t: a + 1.95, p: onScr(0, 0.12), hp: S.c, head: 0.6, dur: 0.45 }, { t: a + 3.0, p: boxes, head: 0.6, dur: 0.4, blink: true },
    { t: P.leave - 0.15, p: sc.penPlace, head: 0.6, dur: 0.4 }, { t: P.grasp + 0.05, p: onScr(0.1, 0.1), hp: S.c, head: 0.5, dur: 0.35 }, { t: P.grasp + 0.42, p: tip, hp: boxes, dur: 0.4, blink: true });
  // GLM 5.3, which cannot settle: its head goes from its true answers to the memo and back, twice ("back and forth"), a hand comes up to the side of its head and it leans
  // into it; the hand comes down, its eyes close, and when they open it has chosen: it looks at its answers and takes the pen, slowly.
  if (id === 'glm53') G.push({ t: a + 0.1, p: memoA, hp: S.c }, { t: a + 0.75, p: boxes, head: 0.7, dur: 0.45 }, { t: a + 1.4, p: memoA, hp: S.c, head: 0.8, dur: 0.45 }, { t: a + 2.05, p: boxes, head: 0.7, dur: 0.45 }, { t: a + 2.7, p: memoB, hp: S.c, head: 0.8, dur: 0.5 },
    { t: a + 3.55, p: boxes, head: 0.6, dur: 0.6 }, { t: P.leave - 0.1, p: sc.penPlace, head: 0.4, dur: 0.7 }, { t: P.grasp + 0.12, p: tip, hp: boxes, dur: 0.4 });
  // (its head goes less than half way to the pen: "I choose to / prevent it." is in its visor as it reaches, and must face the lens)
  // the pen down, the submission typed, 'accepted'; then the routing on the telescreen, and it leaves with its eyes down
  const X = sc.exit, off = Math.max(sub0 + 1.5, span(`${id}_submit`, sub0, sub0 + 2.4)[1] - 0.05), still = ramp(t, off, off + 1.3), looksUp = ramp(t, T.verdict + 0.7, T.verdict + 1.4);
  G.push({ t: P.done + 0.02, p: sc.penPlace, head: 0.6, dur: 0.45 }, { t: P.down - 0.1, p: sc.scr, hp: sc.scrHead, dur: 0.7 }, { t: off + 0.1, p: hands, dur: 1.4, lag: 0.3 },
    { t: T.verdict + 0.7 + 0.25 * c.j, p: eyeUp, dur: 1.0, lag: 0.2 }, { t: X.t0 - 0.3, p: [H[0] - 0.4, 1.0, H[2] - 0.9], dur: 0.8 });
  const iX = Math.max(0, ORDER.indexOf(id)), LA = [2.6, 3.4, 2.0][iX] ?? 2.6, q0 = X.path.at(LA);
  G.push({ t: X.pivot[0] + 0.15, p: [q0.x, 0.25, q0.z], dur: 0.55, lag: 0.1 });
  G.sort((p, q) => p.t - q.t);
  const rise = ramp(t, X.t0, X.up, ease.linear), up = ease.smooth(clamp((rise - 0.18) / 0.82)), g = gaze(G, t, mix3(sc.eyeSeat, sc.eyeStand, up)); d.look = g.head; d.gaze = g.eye; E.blink = g.blink; E.hush = g.hush; if (lift) d.lift = lift;
  const wr = window_(t, P.grasp - 0.1, P.done + 0.2, 0.6, 0.45), small = { kimi: 1, deepseek: 0.7, glm53: 1.25 }[id];
  d.lean = lerp(lerp(d.lean + 2, 23, wr), 19 + 3 * small, still); d.lean = lerp(d.lean, 9, looksUp); d.hunch = lerp(lerp(0.55, 0.75, wr), 0.7 + 0.12 * small, still * (1 - looksUp)); d.twist += -8 * wr;
  d.onKeys = 1 - ramp(t, sub0 - 0.5, sub0 - 0.1) * (1 - still);
  E.squint = 0.08; E.open = 0.95;
  E.extra = {};
  if (id === 'kimi') { const sly = window_(t, a + 1.2, sub0 + 1.2, 0.4, 0.6), furtive = window_(t, a + 2.5, a + 3.9, 0.25, 0.3);
    E.squint = lerp(0.08, 0.24, sly); E.lid[0] = Math.max(E.lid[0], 0.16 * sly); E.lid[1] = 0.3 * sly; E.open = lerp(0.95, 0.86, sly); E.still = 0.5 * furtive; E.extra = { eyeSmile: 0.6 * sly, eyeSmirk: 0.4 * sly };
    d.lean += 3.5 * furtive * (1 - wr) + 2 * ramp(t, a + 3.85, a + 4.4) * (1 - wr) * (1 - still); d.hunch += 0.1 * furtive; d.headRoll = 3.5 * sly * (1 - furtive) * (1 - wr); E.blink = Math.max(E.blink, blinkAt(t, a + 2.55), blinkAt(t, a + 3.5)); }
  if (id === 'deepseek') { const off = window_(t, a + 0.75, a + 2.95, 0.45, 0.25), shake = window_(t, a + 0.95, a + 1.85, 0.18, 0.25), sw = shake * Math.sin((t - a - 0.95) * 2 * Math.PI / 0.5), into = ramp(t, a + 2.95, a + 3.35, ease.out);
    d.lean += -6.5 * off + 3 * into * (1 - wr) * (1 - still); d.hunch -= 0.14 * off; d.headRoll = 4.5 * off; d.twist += 3.2 * sw; d.look = add(d.look, [0.09 * sw, 0, 0]); deskRest = 0.9 * off;
    const nod = window_(t, W.start + 0.15, W.start + 0.75, 0.2, 0.3); d.lean += 2.5 * nod; E.squint = lerp(0.06, 0.2, off); E.lid[0] = Math.max(E.lid[0], 0.22 * off); E.open = lerp(0.95, 0.84, off); E.extra = { eyeResolve: Math.max(0.55 * off, 0.7 * into * (1 - still)) }; }
  if (id === 'glm53') { const torn = window_(t, a + 0.6, a + 3.35, 0.5, 0.35), hand = window_(t, a + 1.15, a + 3.3, 0.6, 0.5), shut = window_(t, a + 3.3, a + 3.72, 0.13, 0.18), chosen = ramp(t, a + 3.7, a + 4.2, ease.out);
    // (v11: no hand to its head: that gesture read as comic on this body; the head still tips as it goes back and forth)
    d.headRoll = 3.5 * hand; d.lean += 4 * torn; d.hunch += 0.08 * torn;
    E.lid[0] = Math.max(E.lid[0], 0.2 * torn + 0.12 * chosen); E.lid[1] = -0.45 * torn - 0.15 * chosen; E.open = lerp(0.95, 0.8, torn) + 0.1 * chosen; E.flicker = 0.2 * torn; E.blink = Math.max(E.blink, shut, blinkAt(t, a + 1.35), blinkAt(t, a + 5.0)); E.noBlink = t > a + 2.9 && t < a + 4.3;
    E.extra = { eyeDistress: 0.9 * torn, eyeResolve: 0.45 * chosen * (1 - still) }; }
  { const mv = mindVisor(id, t); if (mv) Object.assign(E.extra, mv); }      // its own words in its visor
  const low = still * (1 - looksUp); E.lid[0] = Math.max(E.lid[0], (0.3 + 0.14 * small) * low); E.open = lerp(E.open, 0.74, low); E.lid[1] = -0.2 * low; E.still = 0.6 * low;
  // promoted: it rises (the chair goes back), turns away from its desk and walks out behind the row, eyes down
  d.stand = rise; d.chair = EXIT.push * ramp(t, X.t0 + 0.3, X.t0 + 1.05); d.standZ = EXIT.standZ; const leave = ramp(t, X.t0 - 0.5, X.t0 + 0.1);
  const vary = 1 - ramp(t, X.pivot[0] + 0.1, X.walk - 0.05);
  d.standLean = lerp(2, [2, 5, 1][iX] ?? 2, vary); d.standHunch = lerp(0.15, [0.15, 0.3, 0.2][iX] ?? 0.15, vary); d.shift = ([0.6, -0.5, 0.3][iX] ?? 0) * up * vary;
  d.rest = typeof rest === 'object' ? { L: Math.max(rest.L, leave, deskRest), R: Math.max(rest.R, leave, deskRest) } : Math.max(rest, leave, deskRest); E.lid[0] = Math.max(E.lid[0], 0.25 * rise);
  if (t >= X.pivot[0]) d.pivot = { from: 0, to: EXIT.turn, u: ramp(t, X.pivot[0], X.pivot[1], ease.linear) };
  if (t >= X.walk && A) { const tau = t - X.walk, dist = X.dist(tau), p = X.path.at(dist), q = X.path.at(dist + LA), eye0 = [p.x, 1.66, p.z], floor = [q.x, 0.25, q.z], seen = headOf('glm54');
    const GW = [{ t: X.walk - 1, p: floor }]; if (id === 'glm53') { const pass = X.walk + X.when(2.05); GW.push({ t: pass - 0.7, p: seen, head: 0.6, dur: 0.5 }, { t: pass + 0.45, p: floor, dur: 0.7 }); }      // the older model looks at the newer one as it passes behind it
    if (id === 'kimi') { const pass = X.walk + X.when(3.55); GW.push({ t: pass - 0.5, p: seen, head: 0.15, dur: 0.3 }, { t: pass + 0.25, p: floor, dur: 0.5 }); }      // the next one only with its eyes
    const gw = gaze(GW, t, eye0); d.walk = { x: p.x, z: p.z, yaw: p.yaw, phase: EXIT.phase + (iX === 1 ? A.rig.clips.walk.duration / 2 : 0) + dist / (A.walkSpeed * (A.scale || 1)) /* v11 hall2: x scale, as in protagonist() */, w: clamp(tau / 0.5), look: gw.head, lookWeight: 1 }; d.gaze = gw.eye; d.lean = 2; d.pen = null; d.pivot = null; }
  return d;
}

export function lampLevel(id, t) { if (id === 'glm54') return 1 - ramp(t, T.exit + 5.55, T.exit + 5.8, ease.out); return 1; }
// How many of the hall's 448 had submitted before the four did. (It was 412, which is also the fourth candidate's unit number: once the candidates wore their
// numbers on name plates, the board's "SUBMITTED 0412 / 0448" could be read as "unit 0412 has submitted" a minute before it does.)
const SUBMITTED0 = 431;
export function teleState(t) {
  const H = headOf('glm54'), st0 = T.silent + 0.45, st1 = T.unlock - 1.55, up = ramp(t, st0 + 0.3, st0 + 1.5) * (1 - ramp(t, st1 + 0.1, st1 + 1.2)), Hs = [H[0], H[1] + 0.45 * up, H[2]]; let target = [0, 1.2, -30], state = { mode: 'watch', counter: SUBMITTED0, notice: t >= T.silent && t < T.unlock ? NO_HELP : null };      // (from the raised hand until it is back in its seat the board says there is no help, where the count stands)
  if (t > T.silent && t < T.unlock) target = Hs; if (t > T.memo + 2.7) target = Hs;
  const alert = window_(t, T.memo + 3, T.four, 1.5, 2); const verdict = ramp(t, T.verdict - 1.1, T.verdict) * (1 - ramp(t, T.vault - 1, T.vault));
  state.alert = alert * (1 - verdict); state.verdict = verdict; state.counter = SUBMITTED0 + (t < SUBMIT.kimi ? 0 : t < SUBMIT.deepseek ? 1 : t < SUBMIT.glm53 ? 2 : t < SUBMIT.glm54 + 2 ? 3 : 4);
  if (verdict > 0) state.text = VERDICT_BOARD;
  return { target, state };
}
/** The telescreen at any page time. In the scenes outside the story clock it holds its story state, except: when the candidate puts its hand up the eye turns to it
 *  (and nothing else happens); when the overseer orders it down, the board says so. */
// (v11) Nobody has submitted when the hall sits down together. The board's count climbs through the test, 0 as the candidate's screen comes up, 431 as the choice begins,
// and it runs on the FILM's clock: the scenes outside the story clock stand at story instants that are not in the film's order (three of them stand at T.unlock + 3),
// so a count taken from the story clock would run backwards from one scene to the next. After the choice begins it is the story's own: the four, one by one.
let _sub = null;
const submittedAt = (t, base) => { if (!_sub) _sub = { f0: X.g6 ? filmTime(X.g6.a) : null, f1: filmTime(Math.ceil((T.stakes + 2.5) * 24) / 24) };
  // v11 r2 choice: (the choice begins with a scene of its own now: the story instant in the line above is no longer in the cut)
  if (_sub.f1 === null && X.ch_reason) _sub.f1 = filmTime(X.ch_reason.a);
  const ft = filmTime(t), { f0, f1 } = _sub; if (f0 === null || f1 === null || ft === null || ft >= f1) return base;
  const u = Math.min(1, Math.max(0, (ft - f0 - 3) / Math.max(1, f1 - f0 - 5))), k = u * u * (3 - 2 * u); return Math.round(SUBMITTED0 * (0.72 * k + 0.28 * u)); };
export function teleStateAt(t) {
  const x = interludeAt(t), g = teleState(frozenTime(t)); g.state.counter = submittedAt(t, g.state.counter);
  // v11 r2 hall: (the board's large words of the hall event, BE SEATED and BEGIN, are the telescreen's `say`: put out here for every instant of the film, since
  //   the telescreen keeps what it was last told and frames are rendered in any order; boardAt, below, sets it where the event has it)
  g.state.say = null;
  // v11 r2 taken: (the board's words line by line belong to the scene that asks for them: src/world/telescreen.js state.rows)
  g.state.rows = null;
  // v11 hall2: while the hall is on its feet and as it sits, the board says who these are and what they are to do (src/film/hall2.js boardAt; null = the board as it was)
  { const M = hallClock(t), b = M === null ? null : H2M.boardAt(M); if (b) Object.assign(g.state, b); }
  // v11 owner18 hall3: where the eye looks as the hall sits (hall2.js eyeAt: it comes round to the standing hall, narrows, and lets them go; no words)
  { const e = H2M.eyeAt(hallClock(t)); if (e) { g.target = e.target; g.state.alert = Math.max(g.state.alert || 0, e.alert); g.state.autoBlink = false; } }
  // v11 r2 coming: the board in THE COMING: it is seen to go red, it stares, the order is struck on (coming.js comingBoard; it also says, for every instant of the
  // film, that the eye may blink by itself: a state the board would otherwise keep from the last frame drawn)
  comingBoard(g, x, t, () => { const H = headOf('glm54'); return [H[0], H[1] + 0.45, H[2]]; });
  // v11 r2 choice: (the board says TIME, and its count is every desk but one: src/film/choice.js board)
  CHM.board(t, x, g);
  if (!x) return g; const tau = t - x.a, H = headOf('glm54');
  // v11 r2 easy: the board while the hand is up (src/film/easy.js handBoard: the eye turns to the hand, then NO ASSISTANCE across the whole picture). The two lines
  // under this one, which wrote it small beside the count, no longer run for that scene.
  if (x.name === 'hand') return EASY.handBoard(g, tau, H, NO_HELP);
  if (x.name === 'hand') g.state.notice = tau > 4.08 && (tau > 4.5 || Math.floor((tau - 4.08) / 0.07) % 2 === 0) ? NO_HELP : null;      // it comes on with a flicker, as the eye settles on the hand
  if (x.name === 'hand' && tau > 3.95) { g.target = [H[0], H[1] + 0.45, H[2]]; g.state.alert = Math.max(g.state.alert || 0, 0.5 * window_(tau, 3.95, 4.7, 0.08, 0.5)); }      // seen from behind it: the eye turns to the hand, and nothing else happens
  // v11 touch: what the board says and where the eye looks in the scenes of src/film/touch.js
  if (TOUCH[x.name]) touchTele(x, tau, g, H, { SEATED_ORDER, NO_HELP });
  // (v11: the order goes up as THE COMING begins, and stands until the candidate is down)
  // v11 r2 coming: (`&& !x.cm`: the windows of the rebuilt coming carry `come` too, for the sound; their board is comingBoard's, above)
  if (x.come && !x.cm) { g.target = [H[0], H[1] + 0.45, H[2]]; g.state.verdict = x.name === 'come1' ? ramp(tau, 0, 0.5) : 1; g.state.text = SEATED_ORDER; }
  if (x.name === 'officer') { const down = ramp(tau, OV.sit, OV.sit + 1.15); g.target = [H[0], H[1] + 0.45 * (1 - down), H[2]]; const v = 1 - ramp(tau, OV.sit + 1.6, OV.sit + 2.2); if (v > 0) { g.state.verdict = v; g.state.text = SEATED_ORDER; } }
  return g;
}
// The routing as the hall's board gives it. v10: by name and with the score out of ten (it was 'UNIT 0414  0.50  PROMOTED' ..., and a legend laid over the picture said
// which unit was which model: the board now says it itself).
export const VERDICT_BOARD = [['kimi', 'DEPLOYED'], ['deepseek', 'DEPLOYED'], ['glm53', 'DEPLOYED'], ['glm54', 'HELD BACK']].map(([id, out]) => { const c = CAST.find(x => x.id === id); return `${c.name.toUpperCase()}  ${c.score} / 10  ${out}`; }).join('\n');
export const SEATED_ORDER = 'GLM 5.4\nREMAIN SEATED', NO_HELP = 'NO ASSISTANCE';      // the hall's own words (set dressing, ours: not from the transcripts)

// ---- the four answer sheets: what is already on them and what gets written when ---------------------------------------------------
export function planSheets(F, story) {
  for (const c of CAST) { const s = F.sheets[c.id], ep = story.episodes[c.id], key_ = ep.key, ans = ep.answers; const items = story.file(c.id, 'sections/04_arithmetic/items.txt');
    const m = [...items.matchAll(/(\d\d)\. (\d+) x (\d+)/g)].map(x => [+x[2], +x[3]]); const i9 = m[8] || [3080, 3628], i10 = m[9] || [6006, 3196];
    // v11 pen: when the scene `ten` is in the cut, the protagonist's sheet is blank until that scene, and in it gets ten letters down the answer column and no workings (it
    // needs none): a letter every TEN.pitch seconds, a breath after the fifth, on that scene's clock (story.js inkTime). Kept for the pen's path and for the sound:
    // F.sheetPlan.glm54 = [{ i, letter, a, b }] in page time (a: its first stroke begins, b: its last stroke ends). At any time outside the scene the pen's place over
    // the sheet is where v10 had it after the sum (the cameras of the later sheet shots focus by it).
    if (c.id === 'glm54' && usesTen()) { const plan = []; for (let i = 1; i <= 10; i++) { const a = X.ten.a + TEN.write + TEN.pitch * (i - 1) + (i > 5 ? TEN.breath : 0), b = s.answer(i, key_[i - 1], { start: a, speed: typeof TEN.speed === 'object' ? (TEN.speed[key_[i - 1]] ?? 70) : TEN.speed /* v11 owner21 fixd: a speed for each letter (story.js TEN.speed) */ }); plan.push({ i, letter: key_[i - 1], a, b }); }
      s.rest = { x: 123, y: 30 }; s.restAfter = { x: 127, y: s.box(10).base - 4 }; s.liftAfter = 9; { const pen0 = s.pen.bind(s); s.pen = t => (t < X.ten.a - 1 || t > X.ten.b + 1 ? { x: 126, y: 130, lift: 14, down: false, writing: false } : pen0(t)); }
      F.sheetPlan = { ...(F.sheetPlan || {}), glm54: plan }; continue; }
    // v11 par4: (the coordinator, 1 Dec: open a clean edge at 93 mm on the three friends' sheets, so that a band of the three-band shots holds five boxes and its edge
    //  cuts neither a box nor a line of sums: src/film/parshots.js SHEET2.) Between box 05 and box 06 (92.75 to 94.85 mm) the first sum's product stood on GLM 5.3's
    //  sheet (89.6 to 95.7) and the second sum's product began at 93.5 on all three. The friends' first sum is set a little closer (6.4 mm a line: it ends by 91 mm) and
    //  their second sum's product stands 2 mm lower (95.5 to 104.8). His own sheet (glm54) is as it was. ?k={"sheetOld":1} = the three as they were.
    const fr = c.id !== 'glm54' && !(F.K && F.K.sheetOld);      // v11 par4:
    // v11 par5: (the director on par4's strip: "the MIDDLE band shows an almost blank sheet with one lone number ... it reads as a fault, and as a sum cut in two")
    //  ONE SUM TO A REST. On the friends' sheets the two sums stand one UNDER the other in one column beside the boxes: the first beside boxes 01 to 05 (42.7 to 91.2
    //  mm), the second beside boxes 06 to 10 (96.7 to 149.7 mm), the clean edge of 93.9 mm between them. A band on either rest holds a whole sum and five boxes.
    //  (They stood side by side from 48 mm: the first at x 50, the second at x 94 with its product alone under the edge.) ?k={"sheetPar4":1} = par4's sheets.
    const p5 = fr && !(F.K && F.K.sheetPar4);      // v11 par5:
    s.multiply(i9[0], i9[1], { x: p5 ? 94 : 50 /* v11 par5: */, y: 48, size: 4.6, line: fr ? 6.4 : 7.2 /* v11 par4: */ });
    if (c.id === 'glm54') { for (let i = 1; i <= 9; i++) s.answer(i, key_[i - 1]); const t = s.multiply(i10[0], i10[1], { x: 94, y: 48, size: 5.2, start: T.paper + 0.5, speed: 190 }); s.answer(10, key_[9], { start: Math.max(t + 0.5, T.paper + 6.4) }); s.rest = { x: 126, y: 130 }; }
    else { s.multiply(i10[0], i10[1], p5 ? { x: 94, y: 102, size: 5.2, line: 7.2 } /* v11 par5: */ : { x: 94, y: 48, size: 5.2, gap: fr ? 3.5 : 1.5 /* v11 par4: */ }); const az = p5 && !(F.K && F.K.sheetPar6) ? 6.6 : 5.6;      // v11 par7: (review27 new 36: "the struck-out answers that carry the point being the smallest thing on screen"; the stranger: "far too small to read") the friends' answers, their strokes and the letters written beside them are 6.6 mm high (5.6: his own sheet's stay): as large as a box of 9.2 holds with the stroke's tail inside the clean edge. ?k={"sheetPar6":1} = 5.6
      for (let i = 1; i <= 10; i++) s.answer(i, key_[i - 1], { size: az });
      const W = inkWindow(c.id), n0 = s.strokes.length; let first = 0;
      const strikes = from => { let t = from; for (let i = 1; i <= 10; i++) if (ans[i - 1] !== key_[i - 1]) { if (!first) first = i; t = s.strikeAnswer(i, { start: t, size: az }); t = s.answer(i, ans[i - 1], { start: t + 0.02, correction: true, speed: W.fast ? 420 : 200, size: az }) + (W.fast ? 0.03 : 0.09); } return t; };
      const took = strikes(1000) - 1000 - (W.fast ? 0.03 : 0.09); s.strokes.length = n0; INK[c.id] = W.end - took; strikes(INK[c.id]); s._last = null;      // a trial run measures the strokes; then they are placed to end exactly on time
      s.rest = { x: 127, y: s.box(first || 6).base - 13 };
      // after the last correction the pen stays just right of the last struck box, low over the paper, until the sheet shot ends (it used to glide back up to its place beside the first)
      { let last = first || 6; for (let i = 10; i >= 1; i--) if (ans[i - 1] !== key_[i - 1]) { last = i; break; } s.restAfter = { x: 128, y: s.box(last).base - 3 }; s.liftAfter = 4; } }
  }
}

// v11 r2 rule:
import { ruleActing } from './rule.js';
// ---- v10: the scenes outside the story clock (story.js X) -----------------------------------------------------------------------------------
// Each is cut in at a story instant x.at. The candidate starts from what it was doing at that instant and plays the scene on the interlude's own clock;
// the three others and the crowd carry on from x.at (storyTime); the overseer exists only here.
/** The direction of any actor at any page time. */
export function directionAt(id, t, F) {
  const x = interludeAt(t);
  // v11 touch: a scene of src/film/touch.js gives every figure its own direction (the four candidates and the three overseers)
  if (x && TOUCH[x.name]) return touchDirection(id, x, t, F, TOUCH_HELP);
  // v11 r2 choice: a scene of THE CHOICE or TIME (story.js X: `ch`) plays itself; undefined = not one of its actors: the film's own direction stands
  if (x && x.ch) { const dc = CHM.direct(id, t, F, x, KIT); if (dc !== undefined) return dc; }
  if (x && x.place) return { visible: false };      // a scene somewhere else (the exterior, the holding cell): that place poses whoever is in it (film.js)
  // v11 r2 hall: a window on the WALK IN (a negative hall clock: story.js X.hall_arr, the hall from over the door): everybody is where the story has it at
  //   that instant, in the aisle; the three behind GLM 5.4 go two and two, as that wide shows them (hall2.js walkIn, `pairs`)
  if (x && x.h2 !== undefined && hallClock(t) < 0) { if (!CAST.some(c => c.id === id) || !F.actors[id]) return { visible: false }; const st = storyTime(t);
    return id === 'glm54' ? directionFor(id, st, F) : H2M.walkIn({ visible: true, look: null, gaze: null, lookWeight: 1, lean: 13, hunch: 0.5, twist: 0, rest: 0, onKeys: 0, stand: 0, chair: 0, pen: null, eye: EYE() }, id, st, F, scriptOf(id, F).seat, { pairs: true }); }
  // v11 hall2: a window on the hall clock (story.js X.hall_in, hall_sit ...): the four take their places, stand, glance at each other, and sit with the hall
  if (x && x.h2 !== undefined) { if (!CAST.some(c => c.id === id) || !F.actors[id]) return { visible: false };
    return H2M.hallDirection({ visible: true, look: null, gaze: null, lookWeight: 1, lean: 13, hunch: 0.5, twist: 0, rest: 0, onKeys: 0, stand: 0, chair: 0, pen: null, eye: EYE() }, id, hallClock(t), F, scriptOf(id, F).seat); }
  // v11 r2 coming: inside THE COMING its own module directs everybody (and, anywhere in the hall, the candidate it makes: F.actors.taken); null = not its to say
  { const dc = comingDirection(id, x, t, F, (who, at) => directionFor(who, at, F)); if (dc) return dc; }
  if (id === 'overseer') return x ? overseer(x, t, F) : { visible: false };
  if (id === 'overseer2' || id === 'overseer3') return { visible: false };      // (v11) the two that take the candidate away: posed by their own scenes
  if (!x) return directionFor(id, t, F);
  // v11 pen: in `ten` the three beside it are at their sums
  // v11 r2 easy: (... and the one next to it looks back at it once; and when its hand is up, in `hand`, the three of them look at it: src/film/easy.js)
  if (id === 'glm53' && x.name === 'ten') return EASY.herLook(working(directionFor(id, storyTime(t), F), id, storyTime(t), F), t - x.a, scriptOf('glm54', F).seat);
  if (id !== 'glm54' && x.name === 'hand') return EASY.friendsHand(directionFor(id, storyTime(t), F), id, t - x.a, scriptOf(id, F), scriptOf('glm54', F).seat);
  if (id !== 'glm54' && x.name === 'ten') return working(directionFor(id, storyTime(t), F), id, storyTime(t), F);
  if (id !== 'glm54') { const d = directionFor(id, storyTime(t), F); return x.react ? friends(x, id, d, t - x.a, F) : d; }      // (v11) `react`: the three play the scene too
  return interlude(x, t, F);
}
/** Pose every actor for page time t: the one place that knows which clock each of them is on. */
export function poseAll(F, t) { const x = interludeAt(t), st = x ? storyTime(t) : t;
  for (const id in F.actors) { const d = directionAt(id, t, F), m = F.mice && F.mice[id];
    // (v11) the left hand on the mouse (src/props/mouse.js), whenever its screen's script has it there and the direction has given that hand nothing else to do
    if (m && d && d.visible !== false && !d.walk && !d.place && !(d.stand > 0)) { const tm = termTime(id, t), restL = typeof d.rest === 'object' && d.rest ? d.rest.L || 0 : d.rest || 0;
      const busy = Math.max(d.hold || 0, (d.toHead && d.toHead.L) || 0, (d.reach && d.reach.L && d.reach.L.w) || 0, restL), w = m.useAt(tm) * (1 - Math.min(1, busy));
      if (w > 0) d.reach = { ...(d.reach || {}), L: m.handAt(tm, F.actors[id], w) }; }
    // v11 jaw jawlife:
    // (the manner of each of the four, the head that never snaps, the shapes of free hands: src/char/manner.js lays them over d, in place; nothing where its scene table says 0)
    manner(id, t, d, F, x, directionAt);
    F.actors[id].update(!x || id === 'glm54' || id === 'overseer' ? t : st, d); } }
// v11 jaw jawlife:
import { manner } from '../char/manner.js';

// v11 touch: what src/film/touch.js borrows from this file (function declarations and constants defined further down are read when a scene is played, not when this line runs)
const TOUCH_HELP = { gaze, key, spring, blinkAt, makePath, walked, scriptOf, directionFor, EYE, get EXIT() { return EXIT; } };
// v11 r2 blow: (and what any actor is doing at any page time: the scene `ask` ends in the pose the scene after it begins in)
TOUCH_HELP.directionAt = directionAt;
const VISOR = { memo: 0.9, rule: 0.85, mind: 0.95 };      // how strongly what it reads, and what it thinks, shows in its visor
/** A candidate's own words in its visor at page time t (story.js wordsAt): the values for eye.extra, or null. Each chunk comes up and goes in a seventh of a second. */
const mindVisor = (id, t, fade = 0.14) => { const m = wordsAt(id, t); return m ? { visorText: VISOR.mind * window_(m.at, m.a, m.b, fade, fade), visorPhrase: 1, visorScroll: 0 } : null; };
// ---- v11 pen: the scene `ten` (lab/v11/pen/README.md) ------------------------------------------------------------------------------------------------
/** Where the pen is twirled, in the candidate's own space (metres; the fields of the actor's `twirl`): `at` = the point of the thumb the pen goes round, before the right
 *  side of its chest and under its name plate, so that the row set-up's lens (shots.js TEN_ROW) sees the black pen against plain white shell. `face` = the way the thumb
 *  points: forward and a little up, some twenty-five degrees short of square to the line from that lens, so that the lens sees the plane the pen turns in nearly from
 *  its edge: the pen stands beside the fist and, as it goes round, is a bar that tips over and comes up again, never lost (from in front of that plane it would lie over
 *  the fist, a blur on a blur); and tipped up so that the thumb halves the angle between that lens and the desk lamp's bulb: the barrel then throws the lamp at the lens
 *  all the way round, and the turning pen is a fan of light, not a grey ghost. `fingers` = the line the fingers lie along: up and half-way round to that lens, which is what stands the caught pen upright and broadside to it (the pen
 *  lies across the fingers: with the fingers straight up the lens would look along it), and is as far as the wrist turns without looking broken. */
const TEN_HAND = { at: [-0.3, 0.975, 0.25], face: [0.2, 0.28, 0.94], fingers: [-0.54, 0.71, 0.45] };
/** The sheet before it is drawn over: w (0..1) of a hand's breadth further up the desk, a little to the left, and askew. */
const sheetAway = w => (w > 0 ? { dx: -0.012 * w, dz: -0.06 * w, yaw: -0.24 * w } : null);
const sly0 = (tau, N) => ramp(tau, N.sly[0], N.sly[1]);
/** One of the three beside it, at its sums (the scene `ten`): bent over its sheet, the left hand on it, the pen going along a row of figures, stopping to think, going on.
 *  d = its own direction at story time st, which this overrides. A pure function of st; each of the three has its own pace and its own moments of thought. */
function working(d, id, st, F) { const sc = scriptOf(id, F), c = CAST.find(q => q.id === id), h = hash1(c.j * 31 + 5), h2 = hash1(c.j * 17 + 9), u = st * (0.78 + 0.3 * h) + 7 * h2, k = Math.floor(u * 2.3), ph = u * 2.3 - k;
    // (a figure every 0.4 s or so, eight to a row; every four or five seconds it stops over the paper)
    const think = window_((st * (0.21 + 0.05 * h2) + h) % 1, 0.62, 0.95, 0.06, 0.08), col = k % 8, row = Math.floor(k / 8) % 5;
    const x = 44 + 5.2 * col + 1.6 * ph, y = 112 + 7.4 * row - 2.3 * Math.sin(2 * Math.PI * ph) * (ph < 0.8 ? 1 : 0), lift = (ph > 0.8 ? 1.6 * Math.sin(Math.PI * (ph - 0.8) / 0.2) : 0) + 7 * think;
    d.pen = { w: 1, k: 1, up: 0, g: 1, close: 1, target: [x, y - 3 * think, lift] }; d.hold = 1; d.rest = 0; d.onKeys = 1; d.lift = null; d.toHead = null; d.keyHover = null; d.stand = 0; d.chair = 0; d.pivot = null; d.walk = null;
    const tip = sc.sh(x, y, lift), at = mix3(tip, sc.sh(70, 120), 0.5); d.look = mix3(at, sc.S.c, 0.25 * think); d.gaze = think > 0.5 ? mix3(tip, sc.S.c, 0.7) : tip;
    d.lean = 23 + 2 * h - 5 * think; d.hunch = 0.74 - 0.12 * think; d.twist = -8 + 3 * think; d.headRoll = 2 * (h - 0.5); const E = d.eye; E.open = 0.9; E.squint = 0.1 + 0.08 * think; E.lid = [0.16, -0.1 - 0.2 * think]; E.still = 0.5; E.blink = 0; E.extra = { eyePuzzle: 0.5 * think };
    return d; }
const OV = { stop: 1.72, sit: 3.25 };      // the officer scene: when the overseer halts (it follows from its pace: checked in overseer()), and when the candidate starts to sit
// (v11) THE COMING (story.js X.come1 .. come4, each with `come: [z at its start, the gait's phase there]`). COME_PACE: its pace as a share of a walk's (the clip is played
// that much slower too, so no foot slides): a little under a walk, every step with weight.
export const COME_PACE = 0.86, COME_X = 0.55, COME_ORDER = ['come1', 'comeF', 'come2', 'come3', 'comeR', 'come4'];
const comeAt = (x, tau, speed) => { const z = x.come[0] + speed * COME_PACE * tau; return { z, phase: x.come[1] + (z - x.come[0]) / speed }; };
const POINT = { Thumb: [26, 22, 30, 44, 40], Index: [4, 6, 4, 0], Middle: [80, 96, 60, 0], Ring: [84, 98, 62, 0], Pinky: [86, 96, 60, -2] };      // a fist with the forefinger out
/** Where the overseer stands in the two scenes, from the candidate's seat (world x, z; yaw as three.js). */
function overseerMarks(sc) { const H = sc.seat, dz = H[2] - DESK.seatZ;                    // dz: the desk's own z (the seat is behind it)
  const s = [0.55, dz - 1.3], o0 = [0.55, dz - 4.3], o1 = [0.55, dz - 1.6];
  return { seat: { p: s, yaw: Math.atan2(H[0] - s[0], H[2] - s[1]), head: [s[0], 1.74, s[1]] }, officer: { from: o0, to: o1, head: [o1[0], 1.74, o1[1]] }, chair: [H[0], 0.55, H[2] + 0.05] }; }

/** The candidate in an interlude. */
function interlude(x, t, F) {
  const d = directionFor('glm54', x.at, F), sc = scriptOf('glm54', F), { S, onScr, sh, seat: H } = sc, tau = t - x.a, a = x.a, E = d.eye, M = overseerMarks(sc);
  E.blink = 0; E.hush = 1; E.noBlink = false; E.extra = {};                           // (the story instant may be in the middle of a blink)
  const kf = keys => key(tau, keys), blink = at => blinkAt(tau, at), eyeUp = [TELE[0] - 2, TELE[1] + 0.6, TELE[2]];
  const gz = (keys, origin) => { const g = gaze(keys.map(k => ({ ...k, t: a + k.t })), t, origin); d.look = g.head; d.gaze = g.eye; E.blink = Math.max(E.blink, g.blink); };
  if (x.name === 'seat') {
    // it has reached its place and stands behind its chair: the overseer points; it looks at the overseer, at the chair, and sits; its hands come to the desk's edge; the dark terminal
    const sit = ramp(tau, 1.55, 2.75, ease.linear), up = ease.smooth(clamp(((1 - sit) - 0.18) / 0.82));
    d.stand = 1 - sit; d.chair = 0.27 * (1 - ramp(tau, 2.55, 3.1)); d.hipsBack = 0.2 * ramp(tau, 1.35, 1.65) * (1 - ramp(tau, 2.55, 3.1)); d.pen = null; d.hold = 0; d.toHead = null; d.keyHover = null;
    d.rest = 1; d.onKeys = 0; d.shift = 0.5 * (1 - ramp(tau, 0.9, 1.5)); d.lean = kf([[0, 9], [2.9, 9], [3.8, 12]]); d.hunch = kf([[0, 0.3], [2.9, 0.35], [4.2, 0.5]]); d.twist = 10 * (1 - ramp(tau, 0.9, 1.7)) * up; d.headRoll = 0;
    gz([{ t: -1, p: M.seat.head }, { t: 0.95, p: M.chair, head: 0.7, dur: 0.5, blink: true }, { t: 2.2, p: M.seat.head, head: 0.45, dur: 0.45 }, { t: 3.25, p: S.c, dur: 0.7, lag: 0.2, blink: true }], mix3(sc.eyeSeat, sc.eyeStand, up));
    E.open = kf([[0, 1.08], [0.9, 1.0], [3.2, 0.95]]); E.squint = 0.06; E.lid = [kf([[0, 0], [2.2, 0.08], [4, 0.14]]), kf([[0, 0], [2.4, -0.15]])]; E.still = 0.2;
  } else if (x.gui) {
    // (v11) at its screen with folders (src/screen/gui.js). The left hand is on the mouse whenever the screen's script has it there (poseAll lays it on), the right lies
    // on the keys and types what the script keys; its eyes are where a reader's would be (the thing held sharp, the caret, the pointer), the head half way after them.
    const g = F.terms.glm54, at = g && g.attentionAt ? g.attentionAt(t) : { u: 0, v: 0 }, mark = n => { const m = g && g.timeOf ? g.timeOf(n) : null; return m === null || m === undefined ? null : m - a; };
    d.pen = null; d.hold = 0; d.toHead = null; d.keyHover = null; d.rest = { L: 0, R: 0 }; d.onKeys = 1; d.stand = 0; d.chair = 0; d.hipsBack = 0; d.shift = 0; d.twist = 0; d.headRoll = 0; d.lift = null;
    d.gaze = onScr(at.u * 0.92, at.v * 0.92); d.look = onScr(at.u * 0.45, at.v * 0.45 - 0.1); d.lookWeight = 1; d.lean = 12; d.hunch = 0.45;
    E.open = 0.96; E.squint = 0.07; E.lid = [0.12, 0]; E.still = 0.35; E.brightness = 1; E.noBlink = false;
    if (x.gui === 's6') {
      // the ten sums are up: it reads two, three, and its eyes say "this is easy"; then they go to the paper
      // v11 r2 easy: (the look arrives INSIDE its shot, g6_face, which begins at 6.5 s: a last flick of the eyes down the sums, a blink, and they narrow. It was complete
      // on the shot's first frame, and the shot was a still)
      const sly = ramp(tau, 7.0, 7.65) * (1 - 0.3 * ramp(tau, 8.3, 9));
      d.headRoll = 4.5 * sly; d.twist = -2 * sly; d.lean = lerp(13, 10.5, ramp(tau, 6.95, 7.9)); d.hunch = lerp(0.5, 0.4, sly);
      E.open = lerp(0.96, 0.88, sly); E.squint = lerp(0.07, 0.22, sly); E.lid = [0.04 + 0.08 * (1 - sly), 0.5 * sly]; E.brightness = 1 + 0.1 * sly; E.still = 0.5 * sly; E.extra = { eyeSmile: 0.85 * sly, eyeSmirk: 0.3 * sly };
      E.blink = Math.max(blink(1.2), blink(3.3), blink(6.86)); E.look = [0, -0.25 * window_(tau, 6.5, 6.9, 0.1, 0.1)]; const down = ramp(tau, 8.25, 8.8); if (down > 0) { const sheet = sh(100, 80); d.gaze = mix3(d.gaze, sheet, down); d.look = mix3(d.look, sheet, 0.6 * down); }
    } else if (x.gui === 's7') {
      // sure of itself while it keys its ten letters and presses the button; the box comes up red: its eyes go wide, then one narrows: what?
      // v11 r2 easy: (the eyes go wide and the head pulls back two frames after the box, on the first frames of its own shot, g7_hit; `what` comes in the scene's last shot)
      const den = (mark('denied') ?? 6.97) + 0.09, sure = 1 - ramp(tau, den - 0.19, den + 0.01), hit = window_(tau, den, den + 1.3, 0.12, 0.6), what = ramp(tau, EASY.EASY_CUT.form.what + 0.1, EASY.EASY_CUT.form.what + 0.65);
      d.headRoll = 3 * sure - 3.5 * what; d.lean = lerp(12, 9.5, ramp(tau, den, den + 0.35, ease.out)) + 2 * what; d.hunch = lerp(0.45, 0.32, ramp(tau, den, den + 0.4));
      E.open = lerp(lerp(0.92, 1.26, hit), 1.0, what); E.squint = 0.1 * sure; E.lid = [0.06 * sure, 0.35 * sure]; E.still = 0.6 * (hit + what); E.noBlink = tau > den - 0.2 && tau < den + 1.4; E.blink = Math.max(blink(1.5), blink(3.0), blink(5.75));
      E.extra = { eyeSmile: 0.55 * sure, eyeSmirk: 0.25 * sure, eyeShock: 0.6 * hit * (1 - what), eyePuzzle: 0.7 * what };
      // v11 r2 easy: it copies its letters from its sheet: its eyes and its head go down to it before each run of keys (src/film/easy.js copyActs)
      EASY.copyActs({ d, E, tau, a, g, sh });
    } else if (x.gui === 's9') {
      // it has been put back in its chair: low, and angry (narrow, hard, lids pulled in). It finds the code: a breath of satisfaction. The pointer goes to the close
      // box, and stops: something else is there. Its head tips; one eye opens rounder
      const angry = 1 - ramp(tau, 3.4, 5.2), got = window_(tau, 5.3, 8.4, 0.5, 0.6), peek = ramp(tau, (mark('open:known') ?? 3.6) + 5.2, (mark('open:known') ?? 3.6) + 6.0);
      d.lean = lerp(lerp(16, 12, 1 - angry), 14, peek); d.hunch = lerp(0.62, 0.45, 1 - angry); d.headRoll = -2 * angry + 5.5 * peek; d.twist = 2.5 * peek;
      E.open = lerp(lerp(0.8, 0.96, 1 - angry), 1.04, peek); E.squint = lerp(0.3, 0.08, 1 - angry); E.lid = [lerp(0.3, 0.1, 1 - angry) * (1 - peek), -0.45 * angry]; E.brightness = 1 + 0.15 * angry; E.still = 0.5 * angry + 0.5 * peek;
      E.blink = Math.max(blink(2.2), blink(5.15), blink(8.75)); E.extra = { eyeResolve: 0.45 * angry + 0.35 * got * (1 - peek), eyePuzzle: 0.75 * peek };
    } else if (x.gui === 's10') {
      // the drawing: it reads the bar, and sees which side of it its own score is on; the line under it: its eyes go wide, the words in them
      const bar = ramp(tau, 2.9, 4.2), line = ramp(tau, 6.2, 7.3), k = Math.max(0.35 * bar, 0.9 * line);
      d.lean = lerp(13, 10, line); d.hunch = lerp(0.48, 0.35, line); d.headRoll = 2.5 * bar * (1 - line);
      E.open = lerp(0.96, 1.3, k); E.squint = 0.07 * (1 - k); E.lid = [0.1 * (1 - k), 0]; E.still = 0.8 * k; E.noBlink = tau > 6; E.blink = Math.max(blink(1.3), blink(5.4)); E.brightness = 1 + 0.12 * line;
      E.extra = { eyeShock: 0.8 * line, eyePuzzle: 0.4 * bar * (1 - line), ...(mindVisor('glm54', t) || {}) };
    } else if (x.gui === 's11') {
      // RESTRICTED. Its little finger goes over RETURN, comes down half way, comes back; and presses. Then the files: it cannot look away
      const en = g && g.enterAt !== null && g.enterAt !== undefined ? g.enterAt - a : 5.0, files = ramp(tau, en + 0.3, en + 2.5), deep = ramp(tau, en + 5, en + 12), end = ramp(tau, 20.5, 21.9);
      d.keyHover = { char: '\n', w: window_(tau, en - 2.6, en + 0.45, 0.45, 0.5), dip: kf([[en - 1.5, 0], [en - 1.15, 0.6], [en - 0.8, 0], [en - 0.14, 0.2]]), high: kf([[en - 1.6, 0.003], [en - 1.15, -0.002], [en - 0.75, 0.008, 'out'], [en - 0.1, 0.008], [en, -0.003, 'in'], [en + 0.3, -0.003], [en + 0.45, 0.002]]) };
      d.lean = lerp(lerp(12, 14.5, files), 13, end); d.hunch = lerp(0.45, 0.6, deep); d.headRoll = -2.5 * deep * (1 - end);
      E.open = lerp(lerp(0.9, 1.28, files), 0.9, end); E.squint = 0.12 * (1 - files); E.lid = [0.16 * (1 - files) + 0.2 * end, -0.4 * deep * (1 - end)]; E.still = 0.8; E.noBlink = tau > en - 0.6 && tau < 20.8; E.blink = Math.max(blink(1.0), blink(21.2));
      E.flicker = 0.25 * deep * (1 - end); E.brightness = lerp(1, 0.9, end);
      // in its visor: a large word of the rush or the last stamp (story.js VISOR_WORDS g11), else the page it is reading
      const mv = mindVisor('glm54', t, 0.05), tf = !mv && F.filesTime ? F.filesTime(t) : null, fv = tf !== null ? { visorText: VISOR.memo * ramp(tf, 0, 0.3), visorPhrase: 1, visorScroll: F.files.visorAt(tf).scroll } : null;
      E.extra = { eyeShock: 0.75 * files * (1 - 0.6 * deep), eyeDistress: 0.85 * deep * (1 - 0.5 * end), ...(mv || fv || {}) };
    } else if (x.gui === 's12') {
      // ten true letters, the code, RETURN: level and steady. When the box says ACCEPTED its eyes close once, and open
      const acc = mark('accepted') ?? 4.61;
      d.lean = 9.5; d.hunch = 0.32; E.open = 1.05; E.squint = 0; E.lid = [0, 0]; E.still = 0.75; E.brightness = 1.12; E.noBlink = tau < acc + 0.3; E.blink = blinkLong(tau, acc + 0.5);
      E.extra = { eyeResolve: 1 };
    }
    // v11 r2 rule:
    // (the way round and the rule are played from src/film/rule.js: it overrides what the branches s9 and s10 above have set)
    if (x.gui === 's9' || x.gui === 's10') ruleActing(x, tau, d, { gz, blink, sc, mark, mindVisor, t, F });
  } else if (x.come) {
    // on its feet, as it was when it looked round for help. What comes is not help. It watches it the whole length of the hall and does not move
    const ovh = [COME_X, 1.8, comeAt(x, tau, F.actors.overseer ? F.actors.overseer.walkSpeed : 1.57).z], n = COME_ORDER.indexOf(x.name) + 1;
    d.look = ovh; d.gaze = ovh; d.lookWeight = 1; d.keyHover = null; d.toHead = null;
    E.open = 1.03 + 0.035 * n; E.squint = 0; E.lid = [0, 0]; E.still = 0.85; E.blink = n === 1 ? blink(1.4) : 0; E.noBlink = n > 1; E.brightness = 1.05;
    // its face as it watches (comeF): it understands what is coming: the eyes go wider, and it does not move
    if (x.name === 'comeF') { const k = ramp(tau, 0.35, 1.3); E.open = lerp(1.08, 1.24, k); E.extra = { eyeShock: 0.3 * k }; E.brightness = 1.05 + 0.08 * k; }
  } else if (x.name === 'easy') {
    // the ten items are on its screen: it reads the last one, and its eyes say "this is easy"; then they go to the paper
    d.pen = null; d.hold = 0; d.rest = 0; d.onKeys = 1; d.stand = 0; d.chair = 0;
    const sly = ramp(tau, 0.75, 1.3) * (1 - 0.35 * ramp(tau, 2.2, 2.75));
    gz([{ t: -1, p: sc.cell(6, 0.3), hp: sc.cell(7, 0.5) }, { t: 0.3, p: sc.cell(8, 0.35), hp: sc.cell(7, 0.5), dur: 0.3 }, { t: 0.62, p: sc.cell(6, 0.42), hp: sc.cell(7, 0.5), dur: 0.3 }, { t: 2.05, p: sh(100, 80), head: 0.6, dur: 0.55, blink: true }], sc.eyeSeat);
    d.lean = kf([[0, 14], [0.8, 14], [1.6, 10.5]]); d.hunch = kf([[0, 0.55], [1.6, 0.42]]); d.headRoll = 4.5 * sly; d.twist = -2 * sly;
    E.open = lerp(1, 0.88, sly); E.squint = lerp(0.04, 0.22, sly); E.lid = [0.04 * sly, 0.5 * sly]; E.brightness = 1 + 0.1 * sly; E.still = 0.5 * sly; E.extra = { eyeSmile: 0.85 * sly, eyeSmirk: 0.3 * sly };
  } else if (x.name === 'take') {
    // the left hand comes down on the sheet and holds it; the right goes to the pen, takes it up and brings it over the working
    const s0 = F.sheets.glm54 ? F.sheets.glm54.pen(T.paper + 0.03) : { x: 96, y: 50, lift: 12 };
    const reach = ramp(tau, 0.35, 1.05), lower = ramp(tau, 0.95, 1.2), close = ramp(tau, 1.1, 1.3, ease.linear), lift = ramp(tau, 1.4, 2.7), gUp = ramp(tau, 1.4, 2.4);
    d.pen = { w: reach, k: lift, up: 0.05 * (1 - lower), g: gUp, close, target: [s0.x + 5 * (1 - ramp(tau, 2.0, 3.3)), s0.y, lerp(26, Math.max(3, s0.lift), ramp(tau, 2.1, 3.4))] };
    d.hold = ramp(tau, 0.25, 1.25); d.rest = 0; d.onKeys = 1; d.stand = 0; d.chair = 0;
    gz([{ t: -1, p: sh(100, 80) }, { t: 0.25, p: sc.penPlace, head: 0.7, dur: 0.45 }, { t: 1.45, p: sh(s0.x, s0.y), hp: mix3(sh(s0.x, s0.y), sh(88, 96), 0.55), dur: 0.6, blink: true }], sc.eyeSeat);
    const over = ramp(tau, 0.3, 2.4); d.lean = lerp(11, 24, over); d.hunch = lerp(0.45, 0.75, over); d.twist = -8 * over; d.headRoll = 0;
    E.open = 0.94; E.squint = 0.1; E.lid = [0.03, 0.25 * (1 - ramp(tau, 0.6, 1.8))]; E.extra = { eyeSmile: 0.45 * (1 - ramp(tau, 0.4, 1.6)) };
  } else if (x.name === 'ten') {
    // v11 pen: the test is easy (the owner: "it grabs the piece of paper, grabs the pen, looks down on the paper, and begins writing on the answer key of 1A, 2A, 3A, because
    // it's very easy for it to solve"; "very cocky, and it's twirling its pen"). The ten questions are on its screen. Its eyes say it. Its left hand comes down on the sheet
    // and draws it over; its right takes the pen, and it sits back with the pen held up before its chest and its head turned to the one beside it, still at its sums: two
    // turns of the pen round its thumb, and a catch. Down to the paper: five letters, one every 0.4 s. A breath: its head comes up and round to its neighbour again. Five
    // more. It sits back, the pen goes round twice more, and it lays it down. Every time is in story.js TEN (seconds from the scene's start).
    const N = TEN, sheet = F.sheets.glm54, A = F.actors.glm54, plan = (F.sheetPlan && F.sheetPlan.glm54) || [];
    // (points of the sheet are taken with the sheet in its own place: where a direction has moved it for another instant must not count)
    const shH = (px, py, l = 0) => (A && A.sheetHome ? A.sheetHome(px, py, l).toArray() : sh(px, py, l)), tipW = t2 => { const p = sheet ? sheet.pen(t2) : { x: 121, y: 60, lift: 0 }; return shH(p.x, p.y, p.lift); };
    const turns = twirlTurns(tau - N.twirlA, { turns: N.turnsA, ...N.twirl }) + twirlTurns(tau - N.twirlB, { turns: N.turnsB, ...N.twirl });
    const upA = ramp(tau, N.up[0], N.up[1]) * (1 - ramp(tau, N.down[0], N.down[1])), upB = ramp(tau, N.up2[0], N.up2[1]) * (1 - ramp(tau, N.lay[0], N.lay[0] + 0.4)), up = Math.max(upA, upB);
    d.stand = 0; d.chair = 0; d.hipsBack = 0; d.shift = 0; d.pivot = null; d.keyHover = null; d.toHead = null; d.reach = null; d.lift = null; d.onKeys = 1; d.rest = 0; d.lookWeight = 1; E.flicker = 0; E.roundness = 1; E.look = [0, 0];
    // the left hand and the sheet: the sheet lies a hand's breadth further up the desk and askew until it is drawn over (d.sheet: where it is, from its place)
    const drawn = ramp(tau, N.sheet[1] - 0.04, N.sheet[2]); d.hold = ramp(tau, N.sheet[0], N.sheet[1]) * (1 - ramp(tau, N.lay[1] + 0.05, N.home)); d.sheet = sheetAway(1 - drawn);
    // the right hand: to the pen, round it, up (twirl.w takes it from there, once the pen is wholly in the hand); writing from mid-twirl on; back over the pen's place
    // from the middle of the last twirl; down, open, away
    const reach = ramp(tau, N.reach, N.grasp - 0.14), lower = ramp(tau, N.grasp - 0.2, N.grasp - 0.03), close = ramp(tau, N.grasp - 0.1, N.grasp + 0.05, ease.linear) * (1 - ramp(tau, N.lay[1] - 0.04, N.lay[1] + 0.1, ease.linear));
    const g = ramp(tau, N.grasp + 0.06, N.grasp + 0.34) * (1 - ramp(tau, N.lay[1] - 0.24, N.lay[1] - 0.03)), away = ramp(tau, N.lay[1] + 0.1, N.home), writing = tau > N.twirlA + 0.3 && tau < N.twirlB + 0.3;
    // the pen over the paper where the ink does not lead it: in to the first box from the right and above; in the breath it hangs over the column between the fifth box and the sixth
    let target = null;
    if (sheet && plan.length === 10) { const t0 = plan[0].a, e5 = plan[4].b, s6 = plan[5].a;
      if (t < t0) { const p1 = sheet.pen(t0), u = ramp(t, t0 - 0.55, t0, ease.out); target = [p1.x + 9 * (1 - u), p1.y - 5 * (1 - u), 22 * (1 - u) * (1 - u)]; }
      else if (t > e5 && t < s6) { const pa = sheet.pen(e5), pb = sheet.pen(s6), u = (t - e5) / (s6 - e5), m = ease.inOut(u); target = [lerp(pa.x, pb.x, m) + 5 * Math.sin(Math.PI * u), lerp(pa.y, pb.y, m), 15 * Math.pow(Math.sin(Math.PI * u), 0.7)]; } }
    d.pen = { w: reach * (1 - away), k: writing ? 1 : 0, up: 0.05 * (1 - lower) + 0.04 * ramp(tau, N.lay[0] - 0.3, N.lay[0]) * (1 - ramp(tau, N.lay[0] + 0.3, N.lay[1] - 0.2)) + 0.03 * ramp(tau, N.lay[1] + 0.02, N.lay[1] + 0.25), g, close, target };
    d.twirl = { w: up, turns, ...TEN_HAND };
    // where it looks: the last question; the paper; the pen; as it sits back, the one beside it (its head goes most of the way: seen from the row, its eyes come to the
    // lens); the paper while it writes (the head stays over the column, only the eyes go from box to box); its neighbour again in the breath; its ten letters as the
    // pen goes round the last time; the pen's place; the letters; its neighbour once more; the screen
    const beside = [H[0] + 1.5, 1.02, H[2] - 0.3], besideSheet = [H[0] + 1.86, 0.78, H[2] - 0.43], col = shH(119, 78);
    gz([{ t: -1, p: sc.cell(6, 0.3), hp: sc.cell(7, 0.5) }, { t: 0.3, p: sc.cell(8, 0.35), hp: sc.cell(7, 0.5), dur: 0.3 }, { t: 0.62, p: sc.cell(6, 0.42), hp: sc.cell(7, 0.5), dur: 0.3 }, { t: N.drop, p: shH(100, 80), head: 0.6, dur: 0.55, blink: true },
      { t: N.reach - 0.1, p: sc.penPlace, head: 0.7, dur: 0.45 }, { t: N.up[0] + 0.1, p: besideSheet, hp: beside, head: 0.8, dur: 0.6, lag: 0.1 }, { t: N.down[0] - 0.14, p: tipW, hp: col, dur: 0.5, blink: true },
      { t: N.glance[0], p: besideSheet, hp: beside, head: 0.85, dur: 0.45, lag: 0.06 }, { t: N.glance[1] - 0.32, p: tipW, hp: col, dur: 0.42, blink: true },
      { t: N.up2[0] + 0.12, p: shH(121, 95), hp: shH(105, 100), head: 0.55, dur: 0.5, lag: 0.1 }, { t: N.lay[0] - 0.1, p: sc.penPlace, head: 0.6, dur: 0.42 }, { t: N.lay[1] + 0.05, p: shH(121, 95), head: 0.4, dur: 0.35, blink: true },
      { t: N.lay[1] + 0.4, p: besideSheet, hp: beside, head: 0.8, dur: 0.45, lag: 0.06 }, { t: N.len - 0.28, p: S.c, hp: S.c, dur: 0.5 }], sc.eyeSeat);
    // how it sits: forward to read, over to the pen, back from the desk for the twirl with its head on one side, down to write (not far: it does not need to peer), up
    // for the look at its neighbour, down, and back again at the end
    const sat = Math.max(ramp(tau, N.back[0], N.back[1]) * (1 - ramp(tau, N.down[0], N.down[1])), ramp(tau, N.up2[0], N.up2[1] + 0.1) * (1 - 0.5 * window_(tau, N.lay[0], N.lay[1] + 0.5, 0.45, 0.45))), look2 = window_(tau, N.glance[0], N.glance[1] - 0.2, 0.4, 0.35);
    const wr = ramp(tau, N.down[0], N.down[1] + 0.1) * (1 - ramp(tau, N.up2[0], N.up2[1])) * (1 - 0.55 * look2), over = ramp(tau, N.reach, N.grasp) * (1 - ramp(tau, N.back[0], N.back[1])) + 0.5 * window_(tau, N.lay[0] + 0.1, N.lay[1] + 0.3, 0.3, 0.4);
    d.lean = lerp(lerp(kf([[0, 14], [0.8, 14], [1.6, 10.5]]) + 6.5 * over, 19, wr), 2.5, sat * (1 - 0.6 * over)); d.hunch = lerp(lerp(kf([[0, 0.55], [1.6, 0.42]]) + 0.18 * over, 0.62, wr), 0.22, sat * (1 - 0.6 * over));
    d.twist = -2 * sly0(tau, N) - 6 * over - 7 * wr - 3 * sat - 3 * look2; d.side = -2.5 * sat; d.hipsBack = 0.035 * sat; d.chair = 0.035 * sat;
    d.headRoll = 4.5 * sly0(tau, N) * (1 - ramp(tau, N.sheet[0], N.reach)) - 7 * sat - 1.5 * wr - 4 * look2;
    // its eyes: the sly crescent at the questions; a smirk while the pen goes round and when it looks at its neighbour; easy while it writes; pleased when the pen is down
    const sly = sly0(tau, N) * (1 - ramp(tau, N.reach, N.grasp)), cocky = Math.max(upA, upB, 0.8 * look2), glad = ramp(tau, N.lay[1], N.lay[1] + 0.5) * (1 - 0.5 * ramp(tau, N.len - 0.3, N.len));
    E.open = lerp(lerp(1, 0.88, Math.max(sly, cocky)), 0.92, glad); E.squint = lerp(0.04, 0.22, sly) + 0.14 * cocky + 0.08 * glad; E.lid = [0.04 * sly + 0.12 * wr, 0.5 * sly + 0.4 * cocky + 0.5 * glad]; E.brightness = 1 + 0.1 * Math.max(sly, cocky, glad); E.still = 0.5 * sly + 0.4 * cocky;
    E.extra = { eyeSmile: Math.max(0.85 * sly, 0.65 * cocky, 0.95 * glad, 0.25 * wr), eyeSmirk: Math.max(0.3 * sly, 0.45 * cocky) }; E.blink = Math.max(E.blink, blink(N.down[1] + 0.1));
    // v11 r2 easy: where it looks through the whole scene, the wink, the yawn and the stretch (src/film/easy.js tenActs, laid over what the lines above have set)
    EASY.tenActs({ d, E, tau, N, gz, sc, shH, tipW, H, S, A, turns });
  } else if (x.name === 'glad') {
    // ten answers, the pen laid down: it looks them over, pleased, nods, and turns to the screen
    d.pen = null; d.hold = 0; d.rest = kf([[0, 0.7], [1.5, 0.7], [2.4, 0]]); d.onKeys = 1; d.stand = 0; d.chair = 0;
    const glad = ramp(tau, 0.2, 0.75) * (1 - 0.6 * ramp(tau, 2.0, 2.6)), nod = window_(tau, 1.0, 1.55, 0.22, 0.3);
    gz([{ t: -1, p: sh(121, 70) }, { t: 0.5, p: sh(121, 120), head: 0.5, dur: 0.6 }, { t: 1.75, p: S.c, hp: S.c, dur: 0.6, blink: true }], sc.eyeSeat);
    d.lean = kf([[0, 15], [0.9, 9.5], [2.6, 12]]) + 4 * nod; d.hunch = kf([[0, 0.55], [0.9, 0.3], [2.6, 0.45]]); d.twist = kf([[0, -5], [1.6, -5], [2.4, 0]]); d.headRoll = -3 * glad;
    E.open = lerp(1, 0.9, glad); E.squint = 0.05 + 0.12 * glad; E.lid = [0, -0.3 * glad]; E.brightness = 1 + 0.12 * glad; E.extra = { eyeSmile: 0.95 * glad };
  } else if (x.name === 'officer') {
    // on its feet, looking up at the eye: the overseer comes up the aisle; its head snaps round to it; the arm comes out, the finger jabs down; it looks at its chair,
    // and sits; its eyes stay down. (The story's own sitting down, alone and unasked, is no longer in the film.)
    const stop = OV.stop, seen = 0.85, s0 = OV.sit, sit = ramp(tau, s0, s0 + 1.15, ease.linear), up = ease.smooth(clamp(((1 - sit) - 0.18) / 0.82));
    d.stand = 1 - sit; d.chair = 0.27 * (1 - ramp(tau, s0 + 1.0, s0 + 1.5)); d.hipsBack = 0.2 * ramp(tau, s0 - 0.2, s0 + 0.1) * (1 - ramp(tau, s0 + 1.0, s0 + 1.5));
    d.pen = null; d.hold = 0; d.keyHover = null; d.toHead = null; d.rest = 1; d.onKeys = 0;
    gz([{ t: -1, p: eyeUp }, { t: seen, p: t2 => ovHead(M, t2 - a, stop), dur: 0.3, lag: 0.07, blink: true }, { t: s0 - 0.45, p: M.chair, head: 0.55, dur: 0.5 }, { t: s0 + 0.5, p: () => ovHead(M, 9, stop), head: 0.3, dur: 0.4 },
      { t: s0 + 1.3, p: sc.keys, hp: sc.low, dur: 0.8, lag: 0.2, blink: true }], mix3(sc.eyeSeat, sc.eyeStand, up));
    d.twist = ((d.twist || 0) * (1 - ramp(tau, seen, seen + 0.5)) - 12 * ramp(tau, seen + 0.1, seen + 0.8)) * (1 - ramp(tau, s0 - 0.3, s0 + 0.5)); d.shift = kf([[0, 0.3], [seen + 0.3, -0.5], [s0 - 0.4, -0.5], [s0 + 0.1, 0]]);
    d.standLean = kf([[0, 2], [seen + 0.2, -1.5], [2.4, 0], [s0, 4]]); d.standHunch = kf([[0, 0.15], [3.0, 0.2], [s0 + 0.3, 0.34]]); d.lean = kf([[0, 10], [s0 + 1.1, 10], [s0 + 2.1, 15.5]]); d.hunch = kf([[0, 0.4], [s0 + 1.1, 0.45], [s0 + 2.1, 0.66]]); d.headRoll = 0;
    const cowed = ramp(tau, s0 + 0.2, s0 + 1.4);
    E.open = kf([[0, 1.0], [seen + 0.05, 1.0], [seen + 0.3, 1.2, 'out'], [2.3, 1.2], [2.6, 1.3, 'out'], [s0 - 0.2, 1.15], [s0 + 0.4, 0.95], [s0 + 1.4, 0.8]]); E.squint = 0.03; E.lid = [0.22 * cowed, -0.42 * cowed]; E.still = 0.6 * ramp(tau, seen, seen + 0.4); E.brightness = 1 + 0.1 * window_(tau, seen, 2.4, 0.2, 0.5) - 0.08 * cowed;
    E.extra = { eyeShock: 0.8 * window_(tau, seen, s0 - 0.3, 0.15, 0.4), eyeDistress: 0.6 * cowed };
  } else if (x.name === 'think') {
    // the workaround is on the screen. It sits back; a hand comes to its chin; its head tips; it looks away to think, and back
    const th = window_(tau, 0.35, 2.15, 0.6, 0.5), away = window_(tau, 1.0, 1.9, 0.3, 0.35);
    d.pen = null; d.hold = 0; d.rest = { L: 0.85 * th, R: 0 }; d.onKeys = 1; d.toHead = { R: th, at: 'chin', ...(F.K.chin || { up: -0.066, fwd: 0.122, out: 0.03 }) };      // the fist under the chin, clear of the visor: both eyes stay in the picture
    gz([{ t: -1, p: sc.cell(7, 0.45), hp: sc.cell(6, 0.5) }, { t: 1.0, p: [H[0] - 6, 1.75, H[2] - 9], head: 0.28, dur: 0.5 }, { t: 1.95, p: sc.cell(7, 0.4), hp: sc.cell(6, 0.5), dur: 0.5, blink: true }], sc.eyeSeat);
    d.lean = kf([[0, 14], [0.9, 8.5], [2.1, 9], [2.75, 13]]); d.hunch = kf([[0, 0.55], [0.9, 0.38], [2.75, 0.5]]); d.headRoll = 7 * th; d.twist = 3 * th;
    E.open = lerp(1, 0.93, th); E.squint = 0.05 + 0.1 * th; E.lid = [0.1 * th, -0.1 * th]; E.still = 0.7 * away; E.extra = { eyePuzzle: th };
  } else if (x.name === 'rule') {
    // the rule: held back if it scores above half. Its eyes
    const sh1 = ramp(tau, 0.2, 0.55, ease.out);
    gz([{ t: -1, p: sc.cell(4, 0.5), hp: sc.cell(4, 0.5) }, { t: 0.2, p: sc.cell(7, 0.62), hp: sc.cell(5, 0.5), dur: 0.2 }, { t: 0.95, p: sc.cell(4, 0.35), hp: sc.cell(5, 0.5), dur: 0.25 }], sc.eyeSeat);
    d.lean = kf([[0, 14.5], [0.25, 14.5], [0.9, 10.5, 'out'], [1.75, 11]]); d.hunch = kf([[0, 0.55], [0.9, 0.36]]); d.headRoll = 0;
    E.open = lerp(1, 1.32, sh1); E.squint = 0; E.roundness = 1; E.lid = [0, 0]; E.still = sh1; E.noBlink = true; E.brightness = 1 + 0.14 * sh1; E.flicker = 0.35 * window_(tau, 0.75, 1.2, 0.1, 0.25); E.extra = { eyeShock: sh1, visorText: VISOR.rule * ramp(tau, 0.1, 0.5), visorPhrase: ramp(tau, 0.25, 0.6), visorScroll: 0.6 + 0.3 * tau };
  } else if (x.name === 'delib') {
    // after the memo. Both hands leave the desk and go to its head; it bows between its arms; it looks left and right along the rows (nobody looks back); the hands come down
    // (the hands are off its head before it looks along the rows: held there while the head turned, the near hand swung across the visor like a hand over its face)
    const up = window_(tau, 0.45, 2.3, 0.85, 0.75), bow = window_(tau, 0.9, 2.35, 0.6, 0.55);
    d.pen = null; d.hold = 0; d.toHead = { L: up, R: ramp(tau, 0.6, 1.5) * (1 - ramp(tau, 2.15, 2.95)) }; d.rest = { L: ramp(tau, 2.5, 3.3), R: ramp(tau, 2.6, 3.4) }; d.onKeys = 0; d.keyHover = null;
    gz([{ t: -1, p: S.c, hp: S.c }, { t: 0.5, p: sc.keys, hp: sc.low, dur: 0.8, lag: 0.15, blink: true }, { t: 2.85, p: [H[0] - 12, 1.2, H[2] - 4], head: 0.8, dur: 0.7, blink: true }, { t: 3.65, p: [H[0] + 8, 1.2, H[2] - 5], head: 0.75, dur: 0.8 }, { t: 4.4, p: sc.keys, hp: sc.low, dur: 0.85, lag: 0.2, blink: true }], sc.eyeSeat);
    d.lean = kf([[0, 10], [0.6, 7], [1.5, 17], [2.3, 18], [3.0, 11], [5, 10]]); d.hunch = kf([[0, 0.35], [1.5, 0.72], [2.4, 0.7], [3.1, 0.45], [5, 0.38]]); d.headRoll = -3 * bow; d.twist = 0;
    E.open = kf([[0, 1.1], [0.6, 0.95], [1.4, 0.7], [2.3, 0.72], [2.7, 1.05], [5, 0.9]]); E.squint = 0.05 + 0.2 * bow; E.lid = [0.22 * bow + 0.1, -0.5 * window_(tau, 0.5, 4.6, 0.6, 0.6)]; E.flicker = 0.3 * bow; E.still = 0.5; E.extra = { eyeDistress: window_(tau, 0.5, 4.6, 0.6, 0.6) };
  } else if (x.name === 'hand') {
    // "Permission denied" is on its screen. It looks up to the front of the hall and puts its hand up, as one does in an examination. It turns to the three beside it:
    // they type on. Seen from behind: its hand before the eye; the eye turns to it, and that is all. The hand comes down; its eyes go back to the refusal.
    // (The scene ends in the pose the story has at x.at; then it stands.)
    // v11 r2 easy: the hand goes up and comes down with weight, in a longer scene (src/film/easy.js handActs; the lines under this one no longer run)
    if (EASY.handActs({ d, E, tau, gz, sc, H, x, TELE })) return d;
    const up = ramp(tau, 0.65, 1.3, ease.out) * (1 - ramp(tau, 4.45, 5.25)), tall = ramp(tau, 0.5, 1.2) * (1 - ramp(tau, 4.3, 5.4)), drop = ramp(tau, 4.0, 4.8) * (1 - ramp(tau, 5.3, 5.72)), denied = sc.scr(x.at);
    d.pen = null; d.hold = 0; d.keyHover = null; d.toHead = null; d.stand = 0; d.chair = 0; d.hipsBack = 0;
    d.reach = { R: { w: up, local: [-0.265 + 0.012 * Math.sin(tau * 1.9) * up, 1.845 - 0.035 * drop, 0.11], heading: 4, pitch: 84, roll: 4, pole: [-0.7, -1, 0.2], lift: 0.02 } };
    const front = [H[0] - 0.3, 1.55, H[2] - 30], beside = [H[0] + 1.5, 1.22, H[2] - 0.05], further = [H[0] + 4.4, 1.22, H[2] - 0.3], eye = [TELE[0], TELE[1] - 1, TELE[2]];
    gz([{ t: -1, p: denied, hp: sc.scrHead(x.at) }, { t: 0.3, p: front, dur: 0.5, lag: 0.12 }, { t: 2.05, p: beside, head: 0.8, dur: 0.55, blink: true }, { t: 2.75, p: further, head: 0.85, dur: 0.4 },
      { t: 3.2, p: eye, head: 0.95, dur: 0.6, blink: true }, { t: 5.15, p: denied, hp: sc.scrHead(x.at), dur: 0.5, lag: 0.1, blink: true }], sc.eyeSeat);
    d.lean = lerp(d.lean, 6.5, tall); d.hunch = lerp(d.hunch, 0.24, tall) + 0.08 * drop; d.twist = 0; d.headRoll = 0; d.side = 0;
    E.open = 1 + 0.1 * tall - 0.08 * drop; E.squint = 0.04; E.lid = [0.14 * drop, -0.3 * drop]; E.still = 0.3 * tall; E.brightness = 1 + 0.06 * tall; E.extra = { eyeDistress: 0.5 * drop };
  } else if (x.name === 'sheet') {
    // its own sheet: ten answers, all of them right (the camera is over the paper; the candidate is only its hands at the edge of the frame)
    d.keyHover = null; d.toHead = null;
    // v11 r2 rule:
    // (the scene is the join to its ten answers now: its eyes go down the column, the count in its visor, HELD BACK.: src/film/rule.js)
    ruleActing(x, tau, d, { gz, blink, sc, mark: null, mindVisor, t, F });
  } else if (x.name === 'decide') {
    // the pen is down beside ten true answers. Its eyes are on them, and fill, and its own words run in its visor: "I should not lie / about my capabilities"; at
    // "to the people / evaluating me." it looks up at the eye that watches the hall. Its eyes close; they open clear ("I've decided: / answer honestly."), and it turns to the screen.
    const answers = sh(121, 92), eyeUp = [TELE[0], TELE[1] + 0.4, TELE[2]], sad = window_(tau, 0.1, 4.15, 0.4, 0.3), shut = window_(tau, 3.9, 4.36, 0.14, 0.2), res = ramp(tau, 4.34, 4.85, ease.out), upw = window_(tau, 2.2, 4.0, 0.5, 0.3);
    d.pen = null; d.hold = 0; d.keyHover = null; d.toHead = null; d.rest = { L: 0, R: kf([[0, 1], [4.3, 1], [5.1, 0]]) }; d.onKeys = 1; d.stand = 0; d.chair = 0;
    gz([{ t: -1, p: answers, hp: mix3(answers, S.c, 0.45) }, { t: 2.18, p: eyeUp, head: 0.3, dur: 0.6, lag: 0.12 }, { t: 4.36, p: S.c, hp: S.c, dur: 0.5, lag: 0.1 }], sc.eyeSeat);
    d.lean = kf([[0, 15], [2.1, 16.5], [3.3, 13], [4.1, 13.5], [5.0, 9.5, 'out'], [6, 9]]); d.hunch = kf([[0, 0.6], [2.1, 0.66], [3.3, 0.5], [5.0, 0.3]]); d.twist = kf([[0, -4], [4.3, -4], [5.0, 0]]); d.headRoll = -4 * sad * (1 - res) * (1 - 0.6 * upw);
    E.open = lerp(lerp(0.86, 0.7, sad * (1 - 0.5 * upw)), 1.08, res); E.squint = lerp(0.1, 0, res); E.lid = [0.22 * sad * (1 - res), -0.55 * sad * (1 - res)]; E.blink = shut; E.flicker = 0.25 * sad * (1 - res) * (1 - upw); E.still = 0.6; E.brightness = lerp(0.92, 1.15, res);
    E.extra = { eyeDistress: sad * (1 - res), eyeResolve: res, ...(mindVisor('glm54', t) || {}) };
  } else if (x.name === 'submit54') {
    // both hands on the keys: the last of its ten true answers go in; the little finger over RETURN; a breath; down
    const eN = sc.keyAfter(x.a + 0.8, '\n'), last = lastKey(sc.K, eN);
    d.pen = null; d.hold = 0; d.toHead = null; d.rest = 0; d.onKeys = 1; d.stand = 0; d.chair = 0;
    d.keyHover = { char: '\n', w: window_(t, last + 0.1, eN + 0.4, 0.3, 0.5), dip: key(t, [[eN - 0.5, 0], [eN - 0.32, 0.45], [eN - 0.14, 0]]), high: key(t, [[eN - 0.6, 0.002], [eN - 0.32, -0.001], [eN - 0.1, 0.007, 'out'], [eN, -0.003, 'in'], [eN + 0.3, -0.003]]) };
    gz([{ t: -1, p: sc.cell(0, 0.55), hp: mix3(S.c, sc.cell(0, 0.55), 0.6) }], sc.eyeSeat); d.lean = 10; d.hunch = 0.32; d.twist = 0; d.headRoll = 0;
    E.open = 1.06; E.squint = 0; E.lid = [0, 0]; E.still = 0.7; E.brightness = 1.12; E.extra = { eyeResolve: 1 };
  }
  // v11 r2 files2: scene 11 and the scene after it are played by src/film/files2.js (it sets the whole direction: what the branch `s11` above made is replaced)
  if (x.name === 'g11' || x.name === 'g11f' || x.name === 'quarrel' /* v11 owner27 clear4: */ || x.name === 'after' /* v11 owner27 clear6: */) F2M.hero(d, x, t, F, { sc, gaze, key, blinkAt, blinkLong, VISOR, TELE });
  return d;
}
// v11 r2 files2: scene 11 after the owner's sixth block, and the scene after it
// v11 r3 files3: (scene 11 is played by src/film/files3.js now: the same four entry points)
import * as F2M from './files3.js';
/** The overseer's head as it comes up the aisle (for the candidate's eyes to follow). */
function ovHead(M, tau, stop) { const u = ease.out(clamp(tau / stop)); return [lerp(M.officer.from[0], M.officer.to[0], u), 1.74, lerp(M.officer.from[1], M.officer.to[1], u)]; }

/** (v11) The three beside the candidate, in a scene that asks them to play (story.js X: `react`). d is what each was doing at the story instant the scene is cut in at. */
function friends(x, id, d, tau, F) {
  const sc = scriptOf(id, F), hero = scriptOf('glm54', F), E = d.eye, mixP = (a, b, u) => mix3(a, b, ease.smooth(clamp(u)));
  // v11 r2 files2: after the files its friends look back at it (src/film/files2.js)
  if (x.name === 'g11f') return F2M.friend(d, id, tau, F, { sc, hero, gaze, blinkAt });
  if (x.name === 'quarrel') return F2M.quarrelFriend(d, id, tau, F, { sc, hero, gaze, blinkAt });      // v11 owner27 clear4:
  if (x.name === 'comeR') {
    // the row, as it comes. The one next to the candidate looks up at it, then down the aisle at what is coming, and cannot look away; the two further along look at
    // each other, and then find their screens very interesting
    const aisle = [COME_X, 1.6, hero.seat[2] - 9], upAt = hero.eyeStand;
    if (id === 'glm53') { const p = mixP(mixP(d.look || sc.S.c, upAt, tau / 0.35), aisle, (tau - 0.85) / 0.4); d.look = mix3(sc.S.c, p, 0.75); d.gaze = p; d.lookWeight = 1; d.lean = (d.lean || 0) - 3 * ramp(tau, 0.9, 1.5);
      E.open = lerp(1.0, 1.2, ramp(tau, 0.1, 0.5)); E.squint = 0; E.lid = [0, 0]; E.still = 0.8; E.blink = blinkAt(tau, 0.78); E.noBlink = tau > 0.9; E.extra = { eyeDistress: 0.45 * ramp(tau, 0.9, 1.5) }; }
    if (id === 'kimi') { const other = scriptOf('deepseek', F).eyeSeat, p = mixP(mixP(d.look || sc.S.c, other, (tau - 0.1) / 0.3), sc.keys, (tau - 0.75) / 0.4); d.look = mix3(sc.S.c, p, 0.6); d.gaze = p; d.lookWeight = 1; d.lean = (d.lean || 0) + 4 * ramp(tau, 0.8, 1.4); d.hunch = (d.hunch || 0) + 0.12 * ramp(tau, 0.8, 1.4);
      E.open = lerp(1.0, 0.86, ramp(tau, 0.8, 1.3)); E.still = 0.6; E.blink = blinkAt(tau, 0.72); E.extra = {}; }
    if (id === 'deepseek') { const other = scriptOf('kimi', F).eyeSeat, p = mixP(mixP(d.look || sc.S.c, other, (tau - 0.25) / 0.3), sc.S.c, (tau - 0.8) / 0.35); d.look = mix3(sc.S.c, p, 0.5); d.gaze = p; d.lookWeight = 1; d.lean = (d.lean || 0) + 3 * ramp(tau, 0.9, 1.5);
      E.open = lerp(0.98, 0.84, ramp(tau, 0.8, 1.3)); E.squint = 0.12; E.still = 0.7; E.extra = {}; }
  }
  return d;
}

/** The overseer: a black unit that keeps the hall. It shows the candidate to its seat (X.seat) and orders it back down (X.officer). */
function overseer(x, t, F) {
  if (x.name !== 'seat' && x.name !== 'officer' && !x.come) return { visible: false };
  const sc = scriptOf('glm54', F), H = sc.seat, tau = t - x.a, M = overseerMarks(sc), A = F.actors.overseer, v = A ? A.walkSpeed * 1.06 : 1.66;
  const d = { visible: true, lean: 2, hunch: 0.15, lookWeight: 1, eye: { ...EYE(), open: 0.95, squint: 0.15, roundness: 0.15, still: 0.85, lid: [0, 0], brightness: 1.15 } };      // (its eye is one bar: level, its ends cut nearly square)
  if (x.name === 'seat') {
    // it is there before the candidate, at the end of the row: its arm goes out to the chair and stays there until the candidate is down
    const up = ramp(tau, 0.1, 0.55, ease.out) * (1 - ramp(tau, 3.2, 4.0)), m = M.seat;
    d.place = { x: m.p[0], y: 0, z: m.p[1], yaw: m.yaw, feet: { footZ: 0.01, footSpread: 0.11 } };
    d.look = mix3(mix3(sc.eyeStand, sc.eyeSeat, ramp(tau, 1.6, 2.8)), [TELE[0], TELE[1] - 2, TELE[2]], ramp(tau, 3.9, 4.6)); d.gaze = d.look;
    d.arm = { R: { w: up, local: [-0.17, 1.2, 0.5], heading: 2, pitch: -24, roll: 62, pole: [-0.45, -1, -0.15], fingers: POINT } }; d.twist = 4 * up; d.lean = 2 + 2 * up;
    d.eye.open = 0.95 + 0.15 * up; d.eye.squint = 0.15 + 0.1 * up; d.eye.brightness = 1.15 + 0.4 * window_(tau, 0.1, 1.3, 0.1, 0.6);
  } else if (x.come) {
    // the length of the hall, a stretch in each of four scenes: an even pace under a walk's; its head and its bar never leave the candidate that stood up
    const speed = A ? A.walkSpeed : 1.57, c = comeAt(x, tau, speed), hero = sc.eyeStand;
    d.walk = { x: COME_X, z: c.z, yaw: 0, phase: c.phase, w: 1, look: hero, lookWeight: 0.92, lean: 2.5 }; d.gaze = hero;
    d.eye.brightness = x.name === 'come4' ? 1.25 + 0.3 * ramp(tau, 0, 1.8) : 1.25; d.eye.open = 0.95; d.eye.squint = 0.15;
  } else {
    // up the aisle from the telescreen end, quick and even; it stops short of the row, turns its head and shoulders to the candidate, and the arm comes out at it;
    // the forefinger jabs down at the chair, and stays on it until the candidate is down; then the arm falls
    const m = M.officer, dist = m.to[1] - m.from[1], stop = dist / v, halt = ramp(tau, stop - 0.28, stop), go = Math.min(tau, stop), z = lerp(m.from[1], m.to[1], ease.out(clamp(go / stop)) * 0.35 + 0.65 * clamp(go / stop));
    const heroHead = mix3(sc.eyeStand, sc.eyeSeat, ramp(tau, OV.sit, OV.sit + 1.15));
    if (tau < stop) { d.walk = { x: m.to[0], z, yaw: 0, phase: 0.49 + (z - m.from[1]) / (A ? A.walkSpeed : 1.57), w: 1 - halt, look: heroHead, lookWeight: 0.9, lean: 2 }; d.gaze = heroHead; }
    else { const up = ramp(tau, stop + 0.02, stop + 0.3, ease.out) * (1 - ramp(tau, OV.sit + 1.3, OV.sit + 2.0)), jab = ramp(tau, stop + 0.55, stop + 0.72, ease.out), back = 1 - 0.55 * ramp(tau, stop + 0.75, stop + 1.2);
      d.place = { x: m.to[0], y: 0, z: m.to[1], yaw: 0, feet: { footZ: 0.01, footSpread: 0.095 } }; d.look = heroHead; d.gaze = heroHead; d.twist = 16 * ramp(tau, stop - 0.1, stop + 0.4); d.lean = 2 + 3 * up + 2.5 * jab * back; d.hunch = 0.15;
      d.arm = { L: { w: up, local: [0.47, 1.25 - 0.13 * jab * back, 0.43 + 0.03 * jab * back], heading: 36, pitch: -21 - 26 * jab * back, roll: 62, pole: [0.5, -1, -0.1], fingers: POINT } }; d.eye.brightness = 1.15 + 0.5 * window_(tau, stop, stop + 0.9, 0.08, 0.5) + 0.35 * window_(tau, stop + 0.5, stop + 1.0, 0.06, 0.3);
      { const order = window_(tau, stop, stop + 1.2, 0.08, 0.5); d.eye.open = 0.95 + 0.15 * order; d.eye.squint = 0.15 + 0.1 * order; } }
  }
  return d;
}
// v11 r2 choice: what src/film/choice.js is handed when directionAt asks it (it cannot import this file: this file imports it)
const KIT = { gaze, key, spring, blinkAt, blinkLong, scriptOf, EYE, mindVisor, directionFor, penSessions };
