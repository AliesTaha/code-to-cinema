// fammindplan.js (v11 owner12 tear): HER FAMILY, IN HER MIND: the times and the lens. No imports but choicetime.js (shots.js reads it outside the browser).
//
// The owner (30 Nov, twelfth block): "the scene where she thinks ... she was the parent. It should first flash in her mind, and then we zoom into the scene, and
// then ... we zoom out back into her mind, right? It should be clear that's in her mind."
//
// So there is no cut to the room any more. The reasoning (ch_reason) stops on one instant, CHT.reason.mind.at, for CHT.reason.mind.len seconds, with "I'm a
// parent" standing in her visor. In that time the picture of the three (src/film/family.js, baked once: src/film/fampic/family.jpg; drawn by src/film/fammind.js)
// lights up small in the glass of her visor, in her own amber; the lens goes in at it until the room fills the frame and the amber has gone out of it; it stands;
// the lens draws back out of it to her face, the picture small in her glass again, and it goes out. Then the reasoning goes on from the instant it stopped at.
import { CHT } from './choicetime.js';
const cl = x => Math.min(1, Math.max(0, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); }, mix = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
/** Page time of the room itself (the place `family`: built only with ?k={"famBake":1}, for the still the picture is baked from; never in the cut). */
export const FAM_T0 = 3960;
/** Frames from the instant the reasoning stops: the picture lights up (from, to), the lens goes in (from, to), comes out (from, to), the picture goes out (from, to). */
// (round 2: it stood small in her glass for three frames and was hardly seen: it stands there nine frames now before the lens goes, and six after it has come back;
//  it is larger in the glass and lower, under her words; while the room fills the frame the lens still creeps in, `creep` of its distance)
// v11 owner18 fam2: (no lens move any more: `zoom: 0` keeps e at 0, the picture stays small in her glass and the shot's lens is the reasoning's own. It lights as
//  "I'm a parent" comes up (scene frame 85 to 89) and goes out as "got a 10x dose" ends (frame 126 to 131), before her eyes fill at "caught.": on/off are frames
//  from CHT.reason.mind.at = frame 93. It was on: [-2, 2], off: [48, 52] with the reasoning stopped for 50 frames.)
export const MIND = { zoom: 0, on: [-8, -4], inn: [9, 19], out: [33, 43], off: [33, 38], w0: 0.096, glass: 0.03, fwd: 0.08, down: /* v11 owner18 fam2: 4 mm lower (it was -0.013): the top of the picture lay behind the feet of her words */ -0.009, dmin: 0.3, over: 1.07, creep: 0.06, gain: 0.9, small: 1.9, amber: [1.0, 0.66, 0.4] };
// (round 3: the picture is placed from the point between her EYES, not from the joint her head turns on: with her head a little turned it stood to one side of her
//  glass, over one eye and the end of her words, and a corner of it went behind the pane. It lies over both her eyes now (it stands where they were: 92 mm wide),
//  under her words, 3 cm before the eyes' plane, inside a soft oval while it is small (her glass is a shield, narrow below: a rectangle's lower corners lay on her chin), and is driven `small` times harder while it is small: lit, as her words are)
/** Scene seconds of ch_reason (as the film plays them) -> how far in the lens is (e: 0 = at her face, 1 = the room fills the frame), how lit the picture is (op). */
export function mindAt(tau) { const s = (tau - CHT.reason.mind.at) * 24, M = MIND;
  return { e: (M.zoom ?? 1) * sm((s - M.inn[0]) / (M.inn[1] - M.inn[0])) * (1 - sm((s - M.out[0]) / (M.out[1] - M.out[0]))), op: sm((s - M.on[0]) / (M.on[1] - M.on[0])) * (1 - sm((s - M.off[0]) / (M.off[1] - M.off[0]))) }; }
/** Where the picture's middle is: before her glass, on the way from the point between her eyes (`head`) to where the lens stood (c0: the shot's own lens). */
export function mindPlace(head, c0, e) { const d = [c0[0] - head[0], c0[1] - head[1], c0[2] - head[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, k = MIND.glass + MIND.fwd * e; return [head[0] + d[0] / l * k, head[1] + d[1] / l * k - MIND.down, head[2] + d[2] / l * k]; }
/** The shot's own lens c (at the stopped instant), carried in at the picture. */
export function mindCam(c, tau, head) { const { e } = mindAt(tau); if (e <= 0) return c; const P = mindPlace(head, c.pos, e), d = [c.pos[0] - P[0], c.pos[1] - P[1], c.pos[2] - P[2]], l = Math.hypot(d[0], d[1], d[2]) || 1, s = (tau - CHT.reason.mind.at) * 24, dn = MIND.dmin * (1 - MIND.creep * cl((s - MIND.inn[1]) / (MIND.out[0] - MIND.inn[1]))), near = [P[0] + d[0] / l * dn, P[1] + d[1] / l * dn, P[2] + d[2] / l * dn];
  return { ...c, pos: mix(c.pos, near, e), look: mix(c.look, P, sm(e * 1.6)), focusOn: mix(c.focusOn || c.look, P, sm(e * 4)), fstop: c.fstop + (8 - c.fstop) * e, sway: (c.sway || 0) * (1 - e) }; }
