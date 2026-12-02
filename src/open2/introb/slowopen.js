// slowopen.js (v11 introB metro, 1 Dec 12:50; the owner: "the opening flight being motion blur, I kind of agree ... maybe we slow that down a little bit").
// A LITTLE: the same path, the same shots, the same speed and LENGTH: only the SHUTTER is shorter where the picture was mostly smear. The film's shutter is 180
// degrees (0.5 of the frame's interval); in the flight to the train it is 0.25 (90 degrees), in the whips between the three screens 0.20 (72).
// (TRIED FIRST, as the director asked: 126 and 120 degrees. Measured on six frames at 1080: the mean edge energy moved by -3 .. +3 %, the pictures could not be told
//  apart. At 14 degrees every rivet and rider is sharp: the world is there. 90 / 72 is the middle that still reads as flight.)
// In the three dwells, in the held sky, from the board on (the hologram's own lens) and after the insert it is the film's own. A frame that lights.js already gives a
// shorter shutter keeps it; a frame it gives a LONGER one (a meant smear) keeps that too. No instant moves: the voice, the stills' clock and the lips are untouched.
//   ON by default while intro B is on;  ?k={"slowOpen":0}  (or HALDEN_SLOW_OPEN=0) gives live's shutter back.   ?k={"slowOpen":{"cap":0.3,"whip":0.28}} sets the two.
//   air.js (two marked lines):  engine.lens.shutter = slowShutter(shutterAt(f), t)
import { IB, INTROB_ON } from './cut.js';
const CFG = (() => { let on = true, o = {}; try {
    if (typeof location !== 'undefined' && location.search) { const k = new URLSearchParams(location.search).get('k'), q = k ? JSON.parse(k) : {}; if (q.slowOpen !== undefined) { if (!q.slowOpen) on = false; else if (typeof q.slowOpen === 'object') o = q.slowOpen; } }
    else if (typeof process !== 'undefined' && process.env && process.env.HALDEN_SLOW_OPEN !== undefined) on = process.env.HALDEN_SLOW_OPEN !== '0' && process.env.HALDEN_SLOW_OPEN !== ''; } catch (e) {}
  return { on: on && INTROB_ON, cap: o.cap ?? 0.25, whip: o.whip ?? 0.20 }; })();
export const SLOW_OPEN = CFG.on;
// v11 introB metro, 1 Dec 13:42 (the director, for the owner: "for the initial 2 seconds of flight as well ... maybe we slow that down a little bit"): THE FLIGHT BEFORE
// THE TRAIN IS PLAYED SLOWER. The same path and pictures: each stretch of the flight's frames [f0, f1) is shown in n film frames (story.js plays it as one of its SLOWS:
// its own free page times, the scene's instant = src + (t - a) x rate; film.js keeps the shutter in step). The held sky (the flight's frames 56 .. 72 are its insert)
// is NOT touched; the last 6 frames before the insert (164 .. 170) are at full speed and the 6 before them at 0.857, so the lens does not jump in speed at the join.
//   macro 0 .. 34 in 42 | register 34 .. 56 in 27 | (sky) | register 72 .. 104 in 40 | wire 104 .. 129 in 31 | yard 129 .. 158 in 37, 158 .. 164 in 7, 164 .. 170 as it is
// OPEN_D = 36 FRAMES: everything after the flight is 36 frames (1.5 s) later in the film; the insert's own clock u, every clip still and the lips are untouched.
const OPEN_P0 = 3460, OPEN_TAB = [[0, 34, 42], [34, 56, 27], [72, 104, 40], [104, 129, 31], [129, 158, 37], [158, 164, 7]];
export const OPEN_SEGS = CFG.on ? (() => { let k = 0; return OPEN_TAB.map(([f0, f1, n], i) => { const m = { name: 'o2_slow' + i, a: OPEN_P0 + k / 24, b: OPEN_P0 + (k + n) / 24, src: IB.T0 + f0 / 24, rate: (f1 - f0) / n, frames: n, plain: true, open: true, f0, f1 }; k += n + 24; return m; }); })() : [];
export const OPEN_D = OPEN_SEGS.reduce((s, m) => s + m.frames - (m.f1 - m.f0), 0), OPEN_LAST = 164;
/** the flight's own page time of a page time inside one of the slowed stretches (any other time: itself) */
export const srcOf = t => { for (const m of OPEN_SEGS) if (t >= m.a - 1e-9 && t < m.b - 1e-9) return m.src + (t - m.a) * m.rate; return t; };
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** how far a frame of the insert is OUTSIDE the dwells and before the board (0 .. 1), six frames of ease at every edge */
const whipW = u => { const W = IB.W, out = (a, b) => 1 - sm((u - (a - 6)) / 6) * (1 - sm((u - b) / 6)); return out(W.laptop[0], W.laptop[1]) * out(W.phone[0], W.phone[1]) * out(W.tablet[0], W.tablet[1]) * (1 - sm((u - (IB.H0 + IB.HJ - 16)) / 16)); };
/** the shutter's cap at page time t (0.5: the film's own) */
export function capAt(t) { if (!CFG.on) return 0.5; t = srcOf(t);
  if (t >= IB.a && t < IB.b) { const u = (t - IB.a) * 24; return 0.5 - (0.5 - (u < 40 ? CFG.cap : CFG.whip)) * whipW(u); }
  if (t >= IB.T0 && t < IB.T0 + IB.J1 / 24) return CFG.cap;      // the flight before the insert: the macro, the register, the wire, the yard
  return 0.5; }
/** the shutter for a frame whose own (lights.js shutterAt) is sh */
export const slowShutter = (sh, t) => (sh > 0.5 ? sh : Math.min(sh, capAt(t)));
