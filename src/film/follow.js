// follow.js: v11 jaw, the piece `jawlife` (lab/v11/fix/jawlife/README.md): NO HEAD EVER SNAPS. Eyes first, head after, shoulders last.
// The acting critic: "the head's target steps and the head does 20 to 35 degrees in 3 frames with no ease". Measured on the live film before this module, in this
// piece's own scenes (lab/v11/fix/jawlife/tools/pr.py heads): Kimi 39 degrees in three frames as its friend comes in (h2_four), GLM 5.4 and GLM 5.3 31 and 33 as
// they look at each other (h2_pair), all four 35 to 50 when the hand goes up (x_hand2), the three 33 to 39 as they look away again (x_hand3).
//
// The film is a pure function of time, so a head may look AHEAD. What a scene's direction gives as `look` (where the HEAD aims) is sampled on a fixed grid of
// 1/48 s on both sides of the instant and weighted with a minimum-jerk kernel, (1 - (tau / h)^2)^2: a look that steps becomes exactly the move a hand or a head
// makes when it goes from rest to rest with the least jerk, centred on the step: it leaves early and arrives late by the same time, so nothing that was timed
// on a look moves. h, the kernel's half width, is 8 samples (a third of a second from first move to rest) for any turn up to 35 degrees; a longer turn is given
// longer, in proportion, so that its fastest instant is FOLLOW.peak degrees a second whatever its size (a turn of 90 degrees takes 0.87 s). The UNFILTERED look
// goes on as `gaze` wherever the scene gave the eyes no target of their own: the eyes are on the new thing at once and the head comes after them. And the chest
// answers: a fifth of the head's turn, four frames behind it, as `twist` (only as far as the scene has not already turned the trunk that way).
// Nothing is filtered across the edge of a scene (story.js X: the scene's own window; on the story clock, the stretch of the cut list): a look that a CUT was
// made on stays behind its cut. Off, by the piece's scene table (src/char/manner.js SCENES), wherever a head must snap and in every scene that is being rebuilt.
//
//   import { follow } from '../film/follow.js';
//   follow(id, t, d, F, x, directionAt[, chest])      d = the direction of unit `id` at page time t (changed in place: look or walk.look, gaze, twist), x = story.js interludeAt(t)
// What it costs: the direction is asked for on the grid, each grid instant once for a unit and kept (a memory of a pure function: frames still render in any
// order): 57 instants round a frame for a cold start, two new ones a frame after that; the README has the measured frame times.
import { clamp } from './util.js';
import { EDL } from './story.js';

/** h0: the kernel's least half width, seconds; hmax: its greatest (a turn of 104 degrees; a wider one is faster than `peak`); peak: degrees a second at the fastest instant of a long turn;
 *  lag: seconds the chest is behind the head; chest: the share of the head's turn it takes; step: the grid. */
export const FOLLOW = { h0: 8 / 48, hmax: 0.5, peak: 195, lag: 4 / 24, chest: 0.2, step: 1 / 48 };
const MEMO = new WeakMap(), RAD = Math.PI / 180;
const unit = (p, o) => { const x = p[0] - o[0], y = p[1] - o[1], z = p[2] - o[2], l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l, l]; };
const angle = (a, b) => Math.acos(clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)) / RAD;

/** The stretch of time inside which the direction of this instant is one continuous performance: the scene's own window, or the cut list's stretch of the story clock. */
function windowOf(t, x) { if (x) return [x.a, x.b - 1e-4]; for (const e of EDL) if (t >= e[0] - 1e-6 && t < e[1] - 1e-6) return [e[0], e[1] - 1e-4]; return [t - 9, t + 9]; }

/** The raw look of a unit at grid instant j (seconds = j * step), clamped into the window [wa, wb]: { p: the point its head aims at | null, twist, walk, pivot }. Kept. */
function sample(id, j, wa, wb, F, directionAt) {
  let M = MEMO.get(F); if (!M) MEMO.set(F, (M = new Map())); if (M.size > 60000) M.clear();
  const tc = clamp(j * FOLLOW.step, wa, wb), key = id + '|' + Math.round(tc * 48000); let s = M.get(key); if (s) return s;
  const d = directionAt(id, tc, F);
  if (!d || d.visible === false || d.place || d.own) s = { p: null };
  else { const p = d.walk ? d.walk.look : d.look; s = { p: p ? [p[0], p[1], p[2]] : null, twist: d.twist || 0, walk: !!d.walk, pivot: !!d.pivot }; }
  M.set(key, s); return s; }

/** The look at instant tc as the kernel gives it, seen from o: { dir: unit vector, dist, h: the half width used, n: how many samples had a look } | null. */
function filtered(id, tc, o, wa, wb, F, directionAt, raw0) {
  const S = FOLLOW, j0 = Math.round(tc / S.step), N = Math.ceil(S.hmax / S.step); let sweep = 0;
  // how far the look goes from where it is at this instant, anywhere within the widest kernel: that is the turn this instant is part of
  const U = []; for (let k = -N; k <= N; k++) { const s = sample(id, j0 + k, wa, wb, F, directionAt); U.push(s.p ? unit(s.p, o) : null); }
  // (the turn's whole size, wherever in it this instant is: the furthest the look is from here before, the furthest after, and how far those two are from
  //  each other: half way through a turn of 90 degrees both ends are 45 from here and 90 apart; at the top of a glance there and back both are the same place)
  const here = raw0 ? unit(raw0, o) : U[N]; if (!here) return null; let ua = null, ub = null, sa = 0, sb = 0;
  for (let k = 0; k <= 2 * N; k++) { const u = U[k]; if (!u) continue; const a = angle(here, u); if (k <= N) { if (a >= sa) { sa = a; ua = u; } } else if (a >= sb) { sb = a; ub = u; } }
  sweep = Math.max(sa, sb, ua && ub ? angle(ua, ub) : 0);
  const h = clamp(0.9375 * sweep / S.peak, S.h0, S.hmax); let x = 0, y = 0, z = 0, l = 0, w = 0, n = 0;
  for (let k = -N; k <= N; k++) { const u = U[k + N]; if (!u) continue; const tau = ((j0 + k) * S.step - tc) / h; if (Math.abs(tau) >= 1) continue; const g = (1 - tau * tau) * (1 - tau * tau); x += g * u[0]; y += g * u[1]; z += g * u[2]; l += g * u[3]; w += g; n++; }
  if (!(w > 0)) return null; const m = Math.hypot(x, y, z) || 1; return { dir: [x / m, y / m, z / m], dist: l / w, h, n }; }

/** Lay the filtered look over direction d (in place). Returns d. chest: the share of the head's turn the chest takes (FOLLOW.chest; 0 = the trunk as the scene has it). */
export function follow(id, t, d, F, x, directionAt, chest = FOLLOW.chest) {
  if (!d || d.visible === false || d.place || d.own || !F || !F.actors || !F.actors[id]) return d;
  const A = F.actors[id], s = A.scale || 1, walk = d.walk || null, raw = walk ? walk.look : d.look; if (!raw) return d;      // (a head that is on its own screen: nothing to follow)
  const [wa, wb] = windowOf(t, x), up = walk ? 1 : (u => u * u * (3 - 2 * u))(clamp(((d.stand || 0) - 0.18) / 0.82));
  // about where its eyes are: the looks are blended as directions from there, so a turn sweeps evenly
  const o = walk ? [walk.x || 0, 1.66 * s, walk.z] : [A.seat.x, (1.25 + 0.44 * up) * s, A.seat.z - 0.11];
  const f = filtered(id, t, o, wa, wb, F, directionAt, raw); if (!f) return d;
  const p = [o[0] + f.dir[0] * f.dist, o[1] + f.dir[1] * f.dist, o[2] + f.dir[2] * f.dist];
  // the eyes keep the unfiltered look, unless the scene has aimed them itself
  if (!d.gaze) d.gaze = [raw[0], raw[1], raw[2]];
  if (walk) { d.walk = { ...walk, look: p }; return d; }
  d.look = p;
  // the chest: a fifth of where the head was turned four frames ago, as far as the scene's own twist has not already taken it there. (Not while it turns on the
  // spot: `pivot` is the trunk's own turn. yaw: degrees the look is off straight ahead for a unit at its place, which faces -Z; positive towards the world's -X,
  // the sense of the direction's `twist`: measured, the chest goes the way the head goes, lab/v11/fix/jawlife/README.md)
  if (!d.pivot && chest > 0) { const g = filtered(id, t - FOLLOW.lag, o, wa, wb, F, directionAt, null);
    if (g) { const yaw = Math.atan2(-g.dir[0], -g.dir[2]) / RAD, want = chest * yaw, tw = d.twist || 0, more = want > 0 ? Math.max(0, want - Math.max(0, tw)) : Math.min(0, want - Math.min(0, tw));
      d.twist = tw + more; d._chest = more; } }
  d._follow = f.h;
  return d;
}
