// easyshots.js (v11 r2, the piece `easy`): the cameras, cut points and lighting rows this piece adds to scenes 6, 7 and 8a of notes/v11_screenplay_rev3.md
// (the easy test, the form, the hand up). The acting is in src/film/easy.js; the times of the pen scene are in story.js TEN.
//   EASY_CUT                 where the form (X.g7) and the raised hand (X.hand) change set-up, seconds into the scene (whole frames)
//   winkCam, herCam          the two new set-ups of the pen scene: past the one beside it at the candidate (the wink); the one beside it, from the candidate's side
// v11 jaw jawpair (lab/v11/fix/jawpair/README.md): two set-ups more in the pen scene, and its last shot re-timed. feelCam: the wink's lens again, a second after the one
//   beside it has looked back: the candidate feels it and looks up, too late. pairCam: the two of them from the front, the focus going from its eyes to the other's.
//   copyCam                  the form copied from the sheet: the candidate at its desk in profile, from its right (g7_copy in shots.js, g7_copy2 here)
//   rowCam                   its hand is up: the three beside it, a long lens along the row from the far side of the aisle (shots.js x_hand2 uses it)
//   tenOpen(tau)             how the pen scene's `near` frame opens for the stretch at scene second tau, and closes in again: { back, shift } or null
//   easyShots(C)             the new entries of shots.js SHOTS (C: the helpers of shots.js they are built with)
//   EASY_LIGHT, EASY_FINE, EASY_DRESS   lighting.js rows, film.js fine-helmet shots, film.js set dressing, by shot name
//   EASY_HIDE                (v11 jaw jawpair) film.js: sitters of the crowd a shot lifts out, by shot name
// v11 jaw jawpair2 (lab/v11/fix/jawpair2/README.md): catchCam: THE CATCH on the face of the one beside the candidate, from the candidate's side (x_ten_catch, inside what
//   was x_ten_pair, which goes on after it as x_ten_pair2); pairCam carries the focus back to the candidate as that one turns to it; tenOpen and doneFrame bring the
//   stretch's frame to rest before the cut into the two-shot; twirlFrame, glanceFrame: the frames of x_ten_twirl and x_ten_glance (laid over the row set-up's cameras by a
//   marked line in shots.js); EASY_LAMPS (crowd desk lamps a set-up puts out), EASY_SATIN (the name bands' glass) and easyFrame(F, shot), which film.js calls every
//   frame after the lighting file; EASY_DRESS (two wall lamps out of the wide shot).
// v11 owner26 easy3 (lab/v11/fix/easy3/README.md): seeCam (x_ten_see, x_ten_ans: she looks at him before the wink and answers it, on the catch's lens), readCam
//   (x_ten_read: he looks up at his monitor, in profile), the two-shot wider and its focus kept on him at the end, the catch's frame further left.
// Pure functions of time. Nothing here imports shots.js (shots.js imports this): the helpers come in through C.
// Test hook (never set in the film): ?k={"easyCam":{"x_ten_wink":{"pos":[dx,y,dz],"aim":[dx,y,dz],"focal":100,"fstop":4,"ex":0.66,"ey":0.42}}} replaces the numbers of
// one of the four set-ups below (dx, dz from the candidate's desk centre).
import { X, TEN } from './story.js';
import { CAST, DESK, heroDesk, allDesks } from '../world/layout.js';
import { ramp, ease, lerp, clamp } from './util.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const len = a => Math.hypot(a[0], a[1], a[2]), nrm = a => mul(a, 1 / (len(a) || 1)), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const H = heroDesk(CAST[0]), W = p => [H.x + p[0], p[1], H.z + p[2]];
const hook = name => { try { const k = globalThis.film && globalThis.film.K && globalThis.film.K.easyCam; return (k && k[name]) || null; } catch (e) { return null; } };
// v11 jaw jawpair: (the same hook for the two new set-ups. A camera may also be written short, [dx, y, dz, aim dx, y, dz, focal, ex, ey]; a LIST of such is
// tried one to a frame, in turn: the nearest frame number modulo its length. The farm takes a query of 400 characters)
const hookAt = (name, t) => { let o = hook(name); if (Array.isArray(o) && Array.isArray(o[0])) o = o[Math.round(t * 24) % o.length]; return Array.isArray(o) ? { pos: o.slice(0, 3), aim: o.slice(3, 6), focal: o[6], ex: o[7], ey: o[8] } : o || {}; };
/** The point to look at so that `target` stands at (ex, ey) of the frame (0..1 from the left / the top) for a lens of `focal` mm at `pos`. */
const frameOn = (pos, target, focal, ex = 0.5, ey = 0.5) => { const f = sub(target, pos), d = len(f), w = d * 36 / focal, h = w * 9 / 16, fw = nrm(f), r = nrm(cross(fw, [0, 1, 0])), u = cross(r, fw);
  return add(add(target, mul(r, (0.5 - ex) * w)), mul(u, (ey - 0.5) * h)); };
const eyesOf = (A, id) => { const h = A.head(id); return [h[0], h[1] - 0.03, h[2]]; };

/** Where the scenes this piece re-cuts change set-up, seconds into the scene (whole frames at 24 a second).
 *  hand: x_hand | x_hand2 (the row: the three look at it) | x_hand3 (from behind: the eye, NO ASSISTANCE, the hand sinks). The second must not be later than 4.0:
 *        story.js MEMORIES shows `X.hand.a + 4.0` as "its hand up before the eye", which is x_hand3.
 *  form: g7a_insert (TASK closes, SUBMIT opens) | copy: g7_copy (its eyes and head go down to its sheet) | sheet: g7_sheet (the letters it reads) | copy2: g7_copy2 (the
 *        same set-up: it keys five, looks down again, keys five) | button: g7b_insert (the pointer on the button, the red slab) |
 *        hit: g7_hit (its face as it strikes) | box: g7c_insert (the push on the box) | what: g7_face (its face: what?), which ends the scene. */
export const EASY_CUT = { hand: [2.0, 94 / 24], form: { copy: 49 / 24, sheet: 73 / 24 /* v11 owner21 fixd: g7_copy is 24 frames (it was 18: 49 to 67), the six more at its END: in them he has looked up from his sheet and keys the first letters, which no set-up showed (they fell under g7_sheet). g7_sheet keeps its 24 (73 to 97) and g7_copy2 gives the six (29 frames: it had 35, and began with him already looking down). Look 1 tried the six from g7a_insert: its form opens only at frame 39 */, copy2: 97 / 24 /* v11 owner21 fixb: the letters stand 24 frames (17; copy2 was 84) */, button: 136 / 24, hit: 160 / 24, box: 181 / 24, what: 8.6 } };

// ---- the pen scene ---------------------------------------------------------------------------------------------------------------------------------------
/** The stretch needs room. From the cut into the scene's last shot the `near` frame of the row set-up (shots.js tenRow) stands `back` metres further off along its own
 *  axis and its middle is moved by `shift` (world metres: up, and towards the candidate's far side, so that its raised arms are held and the one beside it stays out of
 *  the frame); while it holds the stretch and lets go the lens travels in again, and is where it always was as the pen is set turning: one slow move, half a metre a
 *  second. null where there is nothing to add. */
// v11 jaw jawpair: (the lens is still travelling in when the scene's last set-up, the two of them, takes over: its way in was timed to the pen's last turn, which is gone)
// v11 jaw jawpair2: (and it COMES TO REST before that cut: from the instant the stretch lets go, TEN.yawn[2], the travel slows evenly and stands from 3.5 frames before
//  the cut on (`g`: the clock of the travel, which runs slower and slower and stops). It crossed the cut at full speed, 7 to 8 pixels a frame of a 1280 frame. Every frame
//  before the letting go is where it was.)
export const tenOpen = tau => { if (tau < TEN.cuts[5] - 1e-6) return null; const t1 = TEN.yawn[2], D = TEN.pairCut - 3.5 / 24 - t1, x = clamp((tau - t1) / D), g = tau <= t1 ? tau : t1 + D * (x - 0.5 * x * x);
  const w = 1 - ramp(g, TEN.yawn[1] - 0.3, TEN.pairCut + 0.6, ease.inOut); return w > 0 ? { back: 0.62 * w, shift: [-0.2 * w, 0.14 * w, -0.25 * w] } : null; };
/** The wink. From the cross aisle, past the helmet of the one beside it (soft, in the near left of the frame, bent over its sums) at the candidate, which has sat back
 *  with the pen up and turns to it: its face comes round to the lens, both eyes whole. A long lens; a slow push. */
// v11 owner26 easy3: (the shot is now TEN.wink2Cut to TEN.ansCut, 26 frames, between two shots of her; the push keeps its pace)
export const winkCam = (t, A) => { const o = hook('x_ten_wink') || {}, a = X.ten.a + TEN.wink2Cut - 0.6, b = X.ten.a + TEN.ansCut + 0.5, u = ramp(t, a, b + 0.4, ease.sine), e = eyesOf(A, 'glm54');
  const p0 = W(o.pos || [3.4, 1.3, -0.55]), d = nrm(sub(e, p0)), pos = add(p0, mul(d, 0.08 * u)), focal = o.focal || 110, aim = o.aim ? W(o.aim) : [H.x + 0.04, lerp(1.31, e[1], 0.5), H.z + 0.52];
  return { pos, look: frameOn(pos, aim, focal, o.ex ?? 0.7, o.ey ?? 0.42), focal, fstop: o.fstop || 4, focusOn: e, sway: 0.002 }; };
/** The one beside it looks back. From beside the candidate's own shoulder, a little above its eye line, looking along the row: the small one's face as it comes up
 *  from its sums and round to us (to the candidate, just past the lens), holds, and goes down again; its lamp's shade low in the near left, the row's lit desks beyond. */
// v11 jaw jawpair: (the shot is eight frames longer: the push keeps the clock it had, 32 frames and 0.3 s, so that every frame it had is the frame it was)
export const herCam = (t, A) => { const o = hook('x_ten_her') || {}, a = X.ten.a + TEN.herCut, b = a + 32 / 24, u = ramp(t, a, b + 0.3, ease.sine);
  const p0 = W(o.pos || [0.2, 1.34, 0.3]), aim = W(o.aim || [1.5, 1.09, 0.33]), d = nrm(sub(aim, p0)), pos = add(p0, mul(d, 0.05 * u)), focal = o.focal || 65;
  return { pos, look: frameOn(pos, aim, focal, o.ex ?? 0.52, o.ey ?? 0.42), focal, fstop: o.fstop || 2.8, focusOn: eyesOf(A, 'glm53'), sway: 0.002 }; };

// v11 owner26 easy3: two set-ups more
/** SHE IS LOOKING AT HIM, before his wink and after it (x_ten_see, x_ten_ans): THE CATCH's lens (catchCam, below: beside the candidate, above the far edge of his
 *  desk; her face comes round to it, her eyes go on past it to him; chosen for what stands behind her helmet, and the lamps, sitters and lamp body that set-up puts
 *  out are put out here too), one slow push that runs through both shots, so that her answer is a little nearer than her look. (Look 1 had x_ten_her's lens: at
 *  65 mm from 1.3 m her helmet was cut by the frame's top and the next candidate's helmet and lamp stood behind it.) */
export const seeCam = (t, A) => { const o = hookAt('x_ten_see', t), a = X.ten.a + TEN.winkCut, b = X.ten.a + TEN.cuts[1], u = ramp(t, a, b + 0.3, ease.sine);
  const p0 = W(o.pos || [0.3, 1.3, -0.1]), aim = W(o.aim || [1.47, 1.2, 0.47]), d = nrm(sub(aim, p0)), pos = add(p0, mul(d, 0.07 * u)), focal = o.focal || 45;
  return { pos, look: frameOn(pos, aim, focal, o.ex ?? 0.4, o.ey ?? 0.4), focal, fstop: o.fstop || 2.8, focusOn: eyesOf(A, 'glm53'), sway: 0.002 }; };
/** HE LOOKS UP AT THE QUESTIONS (x_ten_read): the copying set-up of the form (copyCam: in profile from his right, his sheet at the foot of the frame, his monitor's
 *  glass in the picture): his head comes up from the paper to the glass, his eyes first; a beat; down to the paper. */
export const readCam = (t, A) => { const o = hookAt('x_ten_read', t), a = X.ten.a + TEN.cuts[3], b = X.ten.a + TEN.herCut, u = ramp(t, a, b + 0.4, ease.sine);
  const p0 = W(o.pos || [1.2, 1.32, 0.22]), aim = W(o.aim || [0.05, 0.92, 0.2]), d = nrm(sub(aim, p0)), pos = add(p0, mul(d, 0.05 * u)), focal = o.focal || 24;
  return { pos, look: frameOn(pos, aim, focal, o.ex ?? 0.5, o.ey ?? 0.58), focal, fstop: o.fstop || 5.6, focusOn: W(o.focus || [0.05, 1.0, 0.25]), sway: 0.002 }; };
// v11 jaw jawpair: the two set-ups this package adds
/** It feels the look and looks up: too late. The wink's place and lens (past the helmet of the one beside it, which is back over its sums, soft, in the near left),
 *  framed on the candidate where it sits when it writes: lower and further forward than where it sat back to wink; and 16 cm higher than the wink's, so that the lamp
 *  of the one beside it does not lie across its name (it sits lower here). Its face comes up and round to the lens, finds
 *  nobody looking, and goes down to its own sheet with a smile. A slow push, as the wink's. */
export const feelCam = (t, A) => { const o = hookAt('x_ten_feel', t), a = X.ten.a + TEN.feelCut, b = X.ten.a + TEN.cuts[4], u = ramp(t, a, b + 0.4, ease.sine), e = eyesOf(A, 'glm54');
  const p0 = W(o.pos || [3.4, 1.46, -0.55]), aim = W(o.aim || [0.04, 1.2, 0.36]), d = nrm(sub(aim, p0)), pos = add(p0, mul(d, 0.06 * u)), focal = o.focal || 110;
  return { pos, look: frameOn(pos, aim, focal, o.ex ?? 0.66, o.ey ?? 0.46), focal, fstop: o.fstop || 4, focusOn: e, sway: 0.002 }; };
/** The two of them. From the cross aisle before the third desk of the row (the row set-up's own place, shots.js TEN_ROW, 18 cm higher: at that set-up's height the
 *  gooseneck of the nearer one's lamp lay across the candidate's name), looking back along the row and a little down: the one beside it near,
 *  in the left of the frame, from its right and before it (its sheet lies to its right: a face that goes down to its sums comes to this lens); the candidate beyond,
 *  in the right, whose face comes to the lens when it turns to the one beside it. Both names whole. The focus is on the candidate's eyes when the shot begins and
 *  goes to the other's as that one begins its own small stretch (TEN.pair.rack, eased); f/2.8. A slow push. */
// v11 jaw jawpair2: (the scene is four frames longer; the push keeps the clock it had, to the scene's 558th frame)
export const pairCam = (t, A) => { const o = hookAt('x_ten_pair', t), a = X.ten.a + TEN.pairCut, b = X.ten.a + TEN.len - 6 / 24 /* v11 owner26 easy3: (was 558 / 24) */, u = ramp(t, a, b + 0.5, ease.sine), eh = eyesOf(A, 'glm54'), es = eyesOf(A, 'glm53');
  // v11 owner26 easy3: (the same place, a wider lens, 50 mm for 58, and the frame 7 cm higher: her whole stretch, both fists, is in the picture)
  const p0 = W(o.pos || [3.1, 1.5, -1.85]), aim = W(o.aim || [1.04, 1.13, 0.4]), d = nrm(sub(aim, p0)), pos = add(p0, mul(d, (o.push ?? 0.07) * u)), focal = o.focal || 50;
  // (jawpair2: and the focus goes BACK to the candidate as the nearer one's head turns to it, TEN.pair.rack2: what that one is about to find is sharp for the
  //  frames before the cut to its face; when the two-shot takes over again the focus is on the nearer one, as it was)
  // v11 owner26 easy3: (and it STAYS on the candidate when the two-shot takes over again: the close shot between has just shown her; it was `: 0`)
  const back = t < X.ten.a + TEN.pair.catchCut[0] ? ramp(t, X.ten.a + TEN.pair.rack2[0], X.ten.a + TEN.pair.rack2[1], ease.inOut) : 1;
  const rack = o.rack ?? ramp(t, X.ten.a + TEN.pair.rack[0], X.ten.a + TEN.pair.rack[1], ease.inOut) * (1 - back);
  return { pos, look: frameOn(pos, aim, focal, o.ex ?? 0.5, o.ey ?? 0.5), focal, fstop: o.fstop || 2.8, focusOn: [0, 1, 2].map(i => lerp(eh[i], es[i], rack)), sway: 0.002 }; };
// v11 jaw jawpair2: one set-up more
/** THE CATCH, ON ITS FACE. The one beside the candidate looks to its left and finds the candidate looking at it. From the candidate's side: above the far edge of the
 *  candidate's own desk, a little over that one's eye line, looking along the row and a little towards the chairs: that one's face comes round to this lens (its eyes go on,
 *  22 degrees past it, to the candidate, who is out of frame on the right: the same side as in the two-shot; its face stops 10 degrees from the lens), its eyes go wide, it starts back, it holds. Head, shoulders and
 *  the top of the chest, in the left third of the frame with the room it looks into on the right (and the two further candidates of the row, bowed over their sums
 *  under their own lamps, out of the frame on the left); the frame stands still (it is not carried with the head: the start back is seen against it). 45 mm, f/2.8, the focus on its eyes. The place is
 *  chosen for what stands behind the helmet: seen from further back along the row (the lens of x_ten_her) the next candidate's helmet and the row's desk lamps stand at
 *  its outline. */
export const catchCam = (t, A) => { const o = hookAt('x_ten_catch', t), a = X.ten.a + TEN.pair.catchCut[0], b = X.ten.a + TEN.pair.catchCut[1], u = ramp(t, a - 0.2, b + 0.3, ease.sine);
  const p0 = W(o.pos || [0.3, 1.3, -0.1]), aim = W(o.aim || [1.47, 1.2, 0.47]), d = nrm(sub(aim, p0)), pos = add(p0, mul(d, 0.035 * u)), focal = o.focal || 45;
  // v11 owner26 easy3: (she stands 0.40 of the way across, it was 0.32: her hands, which clap before her chest on the lens's side, have the frame's left)
  return { pos, look: frameOn(pos, aim, focal, o.ex ?? 0.4, o.ey ?? 0.4), focal, fstop: o.fstop || 2.8, focusOn: eyesOf(A, 'glm53'), sway: 0.002 }; };

// v11 jaw jawpair2: the frame of the twirl, and of the row's wide shot
/** x_ten_twirl is the row set-up's close frame (shots.js tenRow 'close': 125 mm on the candidate's chest). This lays over it: a shorter lens (105 mm), the frame 8 cm to
 *  its left and 3.5 cm higher: the whole of the candidate's helmet is in the picture when its head comes up and round in the look (its eyes stood a twentieth of the
 *  frame under the top edge); and the lens is swung 0.6 m to its own right round the candidate (`side`), 0.8 m by the shot's end as the candidate bends to its sheet: from
 *  the row's own place the lit pier of the far wall stood exactly behind its whole helmet; from here its head stands in the dark bay between two piers, in the look and
 *  as it bends. cam = the shot's own camera function; returns the new one. `pan`, `rise`: metres at the candidate, to the frame's left and up.
 *  (The bowed helmet of the one beside it is NOT in this frame, and cannot be from this side: it sits behind its own monitor, 15 degrees to the left of the lens's
 *  axis. From eight lenses nearer the wink's place it is in the near left, with the gooseneck of its lamp across the candidate's pen hand in every one:
 *  lab/v11/fix/jawpair2/sheets/T4_twirl_lenses.jpg, T5_twirl_lenses.jpg. The look is carried by the head's turn to the frame's left, where the wink before it has put that one.) */
export const twirlFrame = cam => (t, A) => { const c0 = cam(t, A), o = hookAt('x_ten_twirl', t), pan = o.pos ? o.pos[0] : 0.08, rise = o.pos ? o.pos[1] : 0.035, side = o.pos ? o.pos[2] : 0.6 + 0.2 * ramp(t, X.ten.a + TEN.down[0] - 0.1, X.ten.a + TEN.cuts[2], ease.sine), focal = o.focal || 105;
  const f0 = nrm(sub(c0.look, c0.pos)), r0 = nrm(cross(f0, [0, 1, 0])), c = { ...c0, pos: add(c0.pos, mul(r0, side)) };
  if (o.aim && (o.aim[0] || o.aim[1] || o.aim[2])) { const pos = W(o.pos); return { ...c, pos, look: frameOn(pos, W(o.aim), focal, o.ex ?? 0.64, o.ey ?? 0.5), focal }; }
  const fw = nrm(sub(c.look, c.pos)), r = nrm(cross(fw, [0, 1, 0])), u = cross(r, fw); return { ...c, focal, look: add(add(c.look, mul(r, -pan)), mul(u, rise)) }; };
/** x_ten_done, the stretch (shots.js tenRow 'near', which carries its frame half-way with the candidate's eyes: `follow`). The last frames before the cut into the two-shot:
 *  its head was still coming up, and the frame went on travelling with it, 6, 3 and 2 pixels a frame of a 1280 frame, on the three frames before the cut. From twelve
 *  frames before (the instant its arms are let go), the frame lets go of the head, eased, and from three frames before the cut it stands where the head comes to rest (DONE_REST: its eyes on the shot's last frame, metres from its
 *  desk centre, read off the posed rig): the head finishes settling inside a frame that is still. cam = the shot's camera, eyesFn = shots.js eyes(). Every frame up
 *  to the letting go is the frame it was. */
const DONE_REST = [0.005, 1.3037, 0.4098];
export const doneFrame = (cam, eyesFn) => (t, A) => { const c = cam(t, A), T1 = X.ten.a + TEN.pairCut - 3 / 24, w = ramp(t, T1 - 12 / 24, T1, ease.smooth); if (w <= 0) return c;
  return { ...c, look: add(c.look, mul(sub(W(DONE_REST), eyesFn(A, 'glm54')), 0.5 * w)) }; };
/** x_ten_glance is the row set-up's wide frame. The lens stands `left` metres to its own left: the band of the one beside the candidate stood half behind its
 *  own monitor through the whole shot and read "GLM 5". */
export const glanceFrame = cam => (t, A) => { const c = cam(t, A), o = hookAt('x_ten_glance', t), left = o.pos ? o.pos[0] : 0.17, fw = nrm(sub(c.look, c.pos)), r = nrm(cross(fw, [0, 1, 0]));
  return left ? { ...c, pos: add(c.pos, mul(r, -left)), look: add(c.look, mul(r, -left)) } : c; };

// ---- the form ---------------------------------------------------------------------------------------------------------------------------------------------
/** It copies its ten letters from the sheet. From its right, above the desk of the one beside it, a wide lens: the whole of it at its desk in profile, its head going
 *  down to the sheet (towards the lens: the paper lies at the foot of the frame, the pen beside it) and up to the glass, its hands on the keys, the monitor and the
 *  lamp, and the hall behind. One camera for the two shots the letters' insert parts (a, b: the stretch of the scene its slow push runs over). */
export const copyCam = (t, A) => { const o = hook('g7_copy') || {}, x = X.g7, u = ramp(t, x.a + EASY_CUT.form.copy, x.a + EASY_CUT.form.button + 0.4, ease.sine);
  const p0 = W(o.pos || [1.2, 1.32, 0.22]), aim = W(o.aim || [0.05, 0.92, 0.2]), d = nrm(sub(aim, p0)), pos = add(p0, mul(d, 0.07 * u)), focal = o.focal || 24;
  return { pos, look: frameOn(pos, aim, focal, o.ex ?? 0.5, o.ey ?? 0.5), focal, fstop: o.fstop || 5.6, focusOn: W(o.focus || [0.05, 1.0, 0.25]), sway: 0.002 }; };

// ---- the hand up ------------------------------------------------------------------------------------------------------------------------------------------
/** Its hand is up, and the three beside it look. A long lens along the row from the far side of the central aisle: the candidate nearest, its back to us and its arm up,
 *  the whole hand in the picture with air over it (at 100 mm it left by the top of the frame: the thing they look at was not in the shot; the lens stands at 1.48 m so
 *  that the hem of the banner on the far wall is clear of its fingers); beyond it the three heads, one behind the other, coming round to it one after another. */
export const rowCam = (t, A) => { const o = hook('x_hand2') || {}, a = X.hand.a + EASY_CUT.hand[0], b = X.hand.a + EASY_CUT.hand[1], u = ramp(t, a, b + 0.4, ease.sine);
  const p0 = W(o.pos || [-5.4, 1.48, -1.5]), aim = W(o.aim || [1.5, 1.2, 0.42]), pos = add(p0, [0.12 * u, 0, 0]), focal = o.focal || 85;
  return { pos, look: frameOn(pos, aim, focal, o.ex ?? 0.42, o.ey ?? 0.6), focal, fstop: o.fstop || 5.6, focusOn: aim, sway: 0.003 }; };

// ---- the new entries of SHOTS ------------------------------------------------------------------------------------------------------------------------------
/** C = { face, gGlass, G_FULL, column } of shots.js. */
export const easyShots = C => { const T0 = X.ten.a, g = X.g7, F = EASY_CUT.form; return [
  // the pen scene: the wink (between x_ten_take and x_ten_twirl); the look back (between x_ten_glance and x_ten2_sheet)
  // v11 owner26 easy3: SHE IS LOOKING. x_ten_see: her face comes up from her sums to him (her lens); x_ten_wink: his wink, to her (26 frames: it was 48, from the
  //  cut out of the take); x_ten_ans: her eyes answer (her lens). And x_ten_read: after the fifth letter he looks up at his monitor, in profile (in place of x_ten_glance)
  { name: 'x_ten_see', a: T0 + TEN.winkCut, b: T0 + TEN.wink2Cut, spp: 64, focusId: 'glm53', cam: seeCam },
  { name: 'x_ten_wink', a: T0 + TEN.wink2Cut, b: T0 + TEN.ansCut, spp: 64, focusId: 'glm54', cam: winkCam },
  { name: 'x_ten_ans', a: T0 + TEN.ansCut, b: T0 + TEN.cuts[1], spp: 64, focusId: 'glm53', cam: seeCam },
  { name: 'x_ten_read', a: T0 + TEN.cuts[3], b: T0 + TEN.herCut, spp: 56, focusId: 'glm54', cam: readCam },
  // v11 jaw jawpair: (it ends where the next begins: it was `T0 + TEN.cuts[4]`, the second sheet, which now follows x_ten_feel)
  { name: 'x_ten_her', a: T0 + TEN.herCut, b: T0 + TEN.feelCut, spp: 64, focusId: 'glm53', cam: herCam },
  // v11 jaw jawpair: it feels the look and looks up, too late (between x_ten_her and x_ten2_sheet); the two of them from the front (after x_ten_done, to the scene's end)
  { name: 'x_ten_feel', a: T0 + TEN.feelCut, b: T0 + TEN.cuts[4], spp: 64, focusId: 'glm54', cam: feelCam },
  // v11 jaw jawpair2: (the two-shot is in two parts now, and between them THE CATCH on the face of the one beside it: x_ten_pair to TEN.pair.catchCut[0], x_ten_catch,
  //  x_ten_pair2 from catchCut[1] to the scene's end: the same camera, the same clock)
  { name: 'x_ten_pair', a: T0 + TEN.pairCut, b: T0 + TEN.pair.catchCut[0], spp: 72, focusId: 'glm53', cam: pairCam },
  { name: 'x_ten_catch', a: T0 + TEN.pair.catchCut[0], b: T0 + TEN.pair.catchCut[1], spp: 72, focusId: 'glm53', cam: catchCam },
  { name: 'x_ten_pair2', a: T0 + TEN.pair.catchCut[1], b: X.ten.b, spp: 72, focusId: 'glm53', cam: pairCam },
  // the form: the letters it copies (the pen scene's own frame on the answer column: the first five, the pen lying in its place); and the copying set-up again
  { name: 'g7_sheet', a: g.a + F.sheet, b: g.a + F.copy2, spp: 56, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, g.a + F.sheet, g.a + F.copy2, ease.sine); return C.column(A, 'glm54', t, 0, 1, { push: 0, y: lerp(70, 74, u), w: 0.168, dx: -7 }); } },
  { name: 'g7_copy2', a: g.a + F.copy2, b: g.a + F.button, spp: 56, focusId: 'glm54', cam: copyCam },
  // the form: its face as the red box strikes (the eyes go wide, the head pulls back: the acting begins on this shot's first frame); then the glass again, closing on the box
  { name: 'g7_hit', a: g.a + F.hit, b: g.a + F.box, spp: 56, focusId: 'glm54', cam: (t, A) => C.face(A, 'glm54', t, g.a + F.hit, g.a + F.box + 0.4, { side: 0.2, dist: 1.04, push: 0.05, lift: 0.08, ex: 0.48, ey: 0.42 }) },
  { name: 'g7c_insert', a: g.a + F.box, b: g.a + F.what, spp: 40, focusId: 'glm54', cam: (t, A) => C.gGlass(A, 'glm54', t, g, [[0, C.G_FULL], [F.box + 0.5, [0, -0.29, 0.29], 0.5]] /* v11 owner26 screens14: (was F.box + 0.7, y -0.46, 0.7 s: the fault hunt on r3d, 7: "only 10 at rest", "the answer row on the top frame edge with box tops cropped": the push is five frames shorter and ends higher, where g12_insert stands since screens11: the row of his answers is whole) */) },
]; };

// ---- light, helmet, dressing ---------------------------------------------------------------------------------------------------------------------------------
/** lighting.js rows (they are laid over its own: a name that stands in both is THIS one). */
export const EASY_LIGHT = {
  x_ten_wink: { kind: 'face', rim: 10, rimBack: 1.0, rimSide: -0.7, rimUp: 0.9, rimReach: 0.7, kick: 4 },
  x_ten_her: { kind: 'face', rim: 8, kick: 4 },
  // v11 jaw jawpair: (the wink's light for the wink's lens. The two of them as the row's set-ups are lit, x_ten_glance and x_ten_done: the rim stays on the candidate, placed by
  //  where its head is when it sits (`rimAt`: the shot's own subject, for the lamp that casts shadows, is the nearer one); the kicker is the nearer one's, from the lens's left and
  //  behind it. Placed by the nearer one's head as a row of kind `face` is, the rim stood beside the candidate and burnt a white crescent on its helmet.)
  x_ten_feel: { kind: 'face', rim: 10, rimBack: 1.0, rimSide: -0.7, rimUp: 0.9, rimReach: 0.7, kick: 4 },
  x_ten_pair: { kind: 'face', rim: 8, rimAt: [H.x + 0.03, 1.3, H.z + 0.47], rimBack: 1.4, rimSide: -0.8, rimUp: 0.9, rimReach: 0.5, kick: 4, kickBack: 0.7, kickSide: -1.1, kickUp: 0.4, kickReach: 0.5 },
  // v11 jaw jawpair2: (the two-shot's second part: the same row. The catch: the light of the other close shot of that one, x_ten_her)
  x_ten_pair2: { kind: 'face', rim: 8, rimAt: [H.x + 0.03, 1.3, H.z + 0.47], rimBack: 1.4, rimSide: -0.8, rimUp: 0.9, rimReach: 0.5, kick: 4, kickBack: 0.7, kickSide: -1.1, kickUp: 0.4, kickReach: 0.5 },
  x_ten_catch: { kind: 'face', rim: 8, kick: 4 },
  // (its screen has the red box on it: in this wide the red made a pink android of it among three white ones; its screen's light and mirror image are taken down)
  x_hand2: { kind: 'hall', ev: 0.3, crowdScr: 6, crt: 0.1, scr: 0.2, rim: 6, kick: 3.5, kickBack: -1.3, kickSide: -0.9, kickUp: 0.7, kickReach: 1.2 },
  // (its face as the red box strikes, and its face again at the scene's end: half of the red that lighting.js holds back from a screen's light is let through, `alarm`:
  //  with none of it the face was lit by another screen than the one it looks at; the second slab now lands on it as a blow of red light, seven frames into g7_hit)
  g7_hit: { kind: 'face', alarm: 0.5 }, g7_face: { kind: 'face', alarm: 0.5 },
  // (its hand on the mouse: the hand lay in its own shadow, dark fingers on a dark mat. A lamp of this file's on the mouse from behind it and from the aisle's side:
  //  the hand is the android's white, the mouse and its lead have edges. For both mouse shots: the one of scene 9 is the same set-up)
  g6_mouse: { kind: 'ots', ev: 1.1, crt: 3, rim: 20, rimAt: [H.x - 0.335, DESK.height + 0.04, H.z + 0.165], rimBack: 0.35, rimSide: -0.5, rimUp: 0.5, rimAim: 0.02, rimReach: 0.25 },
  g9_mouse: { kind: 'ots', ev: 1.1, crt: 3, rim: 20, rimAt: [H.x - 0.335, DESK.height + 0.04, H.z + 0.165], rimBack: 0.35, rimSide: -0.5, rimUp: 0.5, rimAim: 0.02, rimReach: 0.25 },
  g7_copy: { kind: 'face', rim: 8, kick: 4 }, g7_copy2: { kind: 'face', rim: 8, kick: 4 },
};
// v11 owner26 easy3: (her two new close shots as her other one; his look up at the glass as the copying set-up)
Object.assign(EASY_LIGHT, { x_ten_see: { kind: 'face', rim: 8, kick: 4 }, x_ten_ans: { kind: 'face', rim: 8, kick: 4 }, x_ten_read: { kind: 'face', rim: 8, kick: 4 } });
/** film.js: the shots in which the four wear the fine helmet. */
// v11 jaw jawpair: (and the two new set-ups)
// v11 jaw jawpair2: (and x_ten_catch, x_ten_pair2)
export const EASY_FINE = ['x_ten_see', 'x_ten_ans', /* v11 owner26 easy3: her two new close shots */ 'x_ten_wink', 'x_ten_her', 'g7_hit', 'x_ten_feel', 'x_ten_pair', 'x_ten_catch', 'x_ten_pair2'];
/** film.js HALL_SHOT rows: lamps lifted out so that none stands on, over or behind a head. */
// v11 jaw jawpair2: (the row's wide shot: the two wall lamps that stood over the helmet of the one beside the candidate, 2.3 and 2.4 head radii from its centre:
//  lab/v11/fix/coming/tools/halo.sh)
export const EASY_DRESS = { x_ten_glance: { hideBulkheads: [0, 1] }, x_ten_done: { hideBulkheads: [2, 3] } /* v11 owner21 fixb */,
  x_ten_take: { hideBulkheads: [0, 1, 2, 3] }, x_ten_twirl: { hideBulkheads: [0, 1, 2, 3] } };      // v11 owner21 fixa: the wall lamps behind his helmet in those two shots (director's merge of fixa and fixb)
// v11 jaw jawpair:
/** film.js: sitters of the crowd lifted out of a shot, crowd instance numbers by shot name (as choiceshots.js CHOICE_HIDE, with which film.js reads it). In the two-shot the
 *  sitter straight behind the candidate in the next row (desk 0203) stood, from that lens, exactly over the helmet of the one beside it: a dark ball on its head as it
 *  sat up to stretch. Its desk, its lamp and its terminal stay. */
// v11 jaw jawpair2: (the two-shot's second part lifts the same one out; the catch lifts out the two sitters of the row behind whose helmets stood at the outline of the caught one's)
// (the lamps named here are the ones tools/ringcheck.py found on the rendered frames: warm light in a ring round a candidate's helmet)
export const EASY_HIDE = { x_ten_pair: [203], x_ten_pair2: [203], x_ten_catch: [206, 209] };
EASY_HIDE.x_ten_see = EASY_HIDE.x_ten_catch; EASY_HIDE.x_ten_ans = EASY_HIDE.x_ten_catch;      // v11 owner26 easy3: the catch's lens, the catch's rows (and in EASY_LAMPS, EASY_SATIN, EASY_NOLAMP below)
// v11 jaw jawpair2:
/** THE OWNER'S LAW: no lamp over or behind a head. Desk lamps of the CROWD that a set-up of the pen scene puts out, desk numbers (layout.js allDesks: index) by shot
 *  name: from that lens the lamp, or its pool of light on its desk, stood at the outline of a candidate's helmet (lab/v11/fix/jawpair2/tools/lampcheck.py projects every
 *  desk lamp of the hall into every frame of the scene). The desk, its sitter and its terminal stay; only its lamp is dark. */
// (round 2, the watchers' finding 1: desk 171. Its pool of light lies behind the candidate's helmet in the two-shot and its end stood out at the helmet's right outline,
//  at the cheek, whenever its head came up and round to the one beside it: a tan bead of 5 by 11 pixels of 1280 on 20 frames, before and after the catch. And 170, whose
//  pool's end stood 1.13 radii to the left of the same helmet on the shot's first thirteen frames, a dot of 4 by 6 pixels. The check that let them through began its
//  ring at 1.04 helmet radii and wanted tungsten-bright pixels: lab/v11/fix/jawpair2/tools/ringcheck.py is now also run with `--ring 0.93,1.32 --warm 90,25`. The row's
//  wide shot: 159, at the candidate's helmet on its last frames. A lamp is named here only when a render with it out has shown the light gone: the check's own guess
//  of the desk (the nearest projected pool) was wrong for 158, 131, 128, 103, 141, 154, 146 and 132, which are lit.)
const PAIR_LAMPS = [116, 129, 142, 154, 155, 159, 168, 170, 171, 183, 203];
export const EASY_LAMPS = { x_ten_twirl: [143, 156], x_ten_glance: [159], x_ten_feel: [184, 185, 188, 196, 197, 198, 199, 200, 201], x_ten_pair: PAIR_LAMPS, x_ten_pair2: PAIR_LAMPS, x_ten_catch: [194, 206, 207, 208, 209], ch_reason: [204, 205] /* v11 owner21 fixb: a lit shade behind and against GLM 5.3's helmet (rev_b 5) */ };
// v11 owner21 fixb: GLM 5.4's own desk lamp, swung about its foot (radians) in the two set-ups that looked into its open shade at the bare bulb, beside his visor (rev_b 11)
export const EASY_SWING = { g7_copy: 0.75, g7_copy2: 0.75 };
EASY_SWING.x_ten_read = 0.75;      // v11 owner26 easy3: the same set-up in the pen scene
/** The name bands' glass (src/char/namemark.js uNmF.z): 1 = satin in this set-up, so that the mirror image of a desk lamp does not lie across a digit as a bright hair
 *  line (a still read "5/3"). Every other shot of the film: 0, the glass as it was. */
// (round 2, the watchers' finding: and the END of the stretch, x_ten_done: a hot bar on the band's right end and an amber sliver from the foot of the "5" to the point
//  stood on its three frames at rest before the cut into the two-shot, whose bands are satin, and amber streaks crossed the letters as its arms came down. A row may be a
//  function of the scene's second: the stretch's glass goes satin over the four blurred frames in which its arms fall, from the instant it lets go (TEN.yawn[2]); every
//  frame up to and with that instant is the frame it was. Satin through the whole shot was tried: under its own lamp, bent over its sheet in the shot's first fifteen
//  frames, the band stood as a pale grey slab: lab/v11/fix/jawpair2/sheets/R6_done_band_satin_whole.jpg.)
export const EASY_SATIN = { x_ten_take: 1 /* v11 owner21 fixa: its desk lamp mirrored red-orange over the 4 of its name */, x_ten_twirl: 1, x_ten_glance: 1, x_ten_done: tau => ramp(tau, TEN.yawn[2], TEN.yawn[2] + 4 / 24), x_ten_pair: 1, x_ten_catch: 1, x_ten_pair2: 1, g9_face2: 1 /* v11 owner21 fixb: a lamp's mirror image crossed the band through the 5 as the lens closed in */ };
// v11 owner21 fixc: (rev_c 4: "NAME BAND A MIRROR: a white crescent over GLM 5.3 growing through x_fight_eyes / x_fight_tear (wipes the M and the 5); same on GLM 5.4 in
//  x_held_liftup and x_fight_drag") the bands' glass is satin in these four set-ups too: the mirror image of the hall's light no longer lies over the letters
Object.assign(EASY_SATIN, { x_fight_eyes: 1, x_fight_tear: 1, x_held_liftup: 1, x_fight_drag: 1, x_fight_him: 1 });      // (x_fight_him: not in the finding; look 1 showed the same pale sheen on the upper edge of his band there)
/** (round 2) The catch's lens stands 0.9 m from the lamp of the one it is on: the black perforated shade, out of focus, with its row of lit holes, lay in the frame's lower
 *  left corner against that one's forearm (both watchers: "the one thing in the picture that is not her"). For that set-up the lamp's body is not drawn; its light, the
 *  pool on its desk and its bounce stay (the SpotLight is not a mesh). No lens two centimetres off clears it: it is 0.9 m away and the face 1.25 m. */
export const EASY_NOLAMP = { x_ten_catch: ['glm53'], x_ten_feel: ['glm54'] /* v11 owner21 fixd: (rev_cut 9: "ONE DESK LAMP STILL LIT, bare bulb at his visor height") it is HIS OWN lamp: this lens (110 mm from the aisle) looks straight into its open shade, 7 degrees off its axis. Its body is not drawn in these 28 frames, as in the wink on the same lens it is out of the frame; its light, its pool and the paper's glow stay */ };
// v11 owner26 easy3: her two new close shots are on the catch's lens
EASY_NOLAMP.x_ten_catch = ['glm53', 'kimi', 'deepseek'];      // (the frame stands further left now: the lit shade of the next candidate's lamp came into its lower left corner)
EASY_NOLAMP.x_ten_see = EASY_NOLAMP.x_ten_ans = EASY_NOLAMP.x_ten_catch; EASY_LAMPS.x_ten_see = EASY_LAMPS.x_ten_ans = EASY_LAMPS.x_ten_catch; EASY_SATIN.x_ten_see = EASY_SATIN.x_ten_ans = 1;
// v11 owner26 easy3: his look up at the glass, in profile: the crowd desk lamps whose bulb or pool stands at his helmet's outline from that lens (jawpair2's lampcheck.py on the posed frames: 0.87 to 1.34 radii)
EASY_LAMPS.x_ten_read = [187, 188, 197, 198, 199, 200, 210, 211, 212, 213, 214];
// v11 owner21 fixa: THE HAND WITH THE PEN IS THE BODY'S OWN WHITE. Held up before its chest the hand is out of its lamp's beam and was lit by the paper's glow alone
//   (src/props/deskset.js deskBounce: the lamp's orange, thrown upwards): a tan-gold hand with a skin-coloured palm on a white unit. EASY_BOUNCE: how much of that glow
//   its own desk gives in a shot (1 = as ever; a function of the seconds into the scene `ten`): gone as the pen comes up, back as the hand goes down to write. (x_ten_wink, between the two, does not show the hand and is left as it was.)
export const EASY_BOUNCE = { x_ten_take: tau => 1 - ramp(tau, TEN.up[0] - 0.1, TEN.up[1]), x_ten_twirl: tau => ramp(tau, TEN.down[0], TEN.down[1]) };
// v11 owner21 fixc: (rev_c 8: "x_held_glass: only the '4'") from behind his shoulder the band on his BACK stood at the frame's lower edge with his helmet before it: one
//  digit of his name. No lens that keeps the score on his glass has the band whole (his own head covers 'GLM 5.'), so in that set-up the back band is not worn.
export const EASY_NOBACK = { x_held_glass: ['glm54'] };
// v11 owner21 fixd: (rev_cut: "his hand at the keyboard still tan-gold against a white body", x_ten_take's first second and a half) fixa's EASY_BOUNCE cured the hand held UP
//  (the paper's glow alone). At the keys and on the sheet the hand lies IN ITS LAMP'S OWN POOL: tungsten [1, 0.70, 0.44] on a white shell is gold, beside a body lit by the
//  cold rim. EASY_WARM: how much of its tungsten GLM 5.4's own desk lamp (and the paper's glow) keeps in a set-up (1 = as ever, 0 = a white of the same brightness).
//  The pool on its desk goes paler with it; the hall's other lamps are as they were.
export const EASY_WARM = { x_ten_take: 0.4, x_ten_twirl: 0.4 };
let slots = null;
/** film.js calls this for every frame of the film, after the lighting file has set every lamp (lighting.js writes the crowd's lamps afresh each frame, so what is done
 *  here is a pure function of the shot and of t, the page time): the lamps of EASY_LAMPS are put out, the bands' glass is set, a lamp body of EASY_NOLAMP is not drawn. */
export function easyFrame(F, shot, t = 0) {
  const out = EASY_LAMPS[shot.name], dc = F.parts && F.parts.desks && F.parts.desks.crowd, col = dc && dc.meshes && dc.meshes.deskTop ? dc.meshes.deskTop.geometry.attributes.iLampCol : null;
  if (out && col) { if (!slots) { slots = new Map(); allDesks().filter(d => !d.hero).forEach((d, i) => slots.set(d.index ?? i, i)); }
    for (const index of out) { const i = slots.get(index); if (i !== undefined) { col.array[i * 3] = 0; col.array[i * 3 + 1] = 0; col.array[i * 3 + 2] = 0; } } col.needsUpdate = true; }
  { const nb = EASY_NOBACK[shot.name] || []; for (const id in F.actors) { const u = F.actors[id].look && F.actors[id].look.raw, o = u && u.uNmO && u.uNmO.value[1]; if (!o) continue;      // v11 owner21 fixc: (band 1 = the back's: src/char/namemark.js put(1, ...))
      if (o.y > -5) (F._nmBack || (F._nmBack = {}))[id] = o.clone(); const was = F._nmBack && F._nmBack[id]; if (nb.includes(id)) o.set(0, -9, 0); else if (was) o.copy(was); } }
  { const off = EASY_NOLAMP[shot.name] || []; for (const id in F.heroDesks || {}) { const g = F.heroDesks[id].lampGroup; if (g) for (const m of g.children) if (m.isMesh) m.visible = !off.includes(id); } }
  // v11 owner21 fixa: (EASY_BOUNCE: the glow's colour is scaled; its intensity follows the lamp by itself)
  { const b = F.heroDesks && F.heroDesks.glm54 && F.heroDesks.glm54.bounce; if (b) { if (!b.userData.fixaCol) b.userData.fixaCol = b.color.clone(); const r = EASY_BOUNCE[shot.name], k = r === undefined ? 1 : typeof r === 'function' ? r(t - X.ten.a) : r; b.color.copy(b.userData.fixaCol).multiplyScalar(k); } }
  // v11 owner21 fixd: (EASY_WARM: the lamp's and the glow's colours)
  { const hd = F.heroDesks && F.heroDesks.glm54, lamp = hd && hd.lamp, b = hd && hd.bounce, w = EASY_WARM[shot.name] ?? 1, white = c => { const y = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; c.setRGB(y + (c.r - y) * w, y + (c.g - y) * w, y + (c.b - y) * w); };
    if (lamp) { if (!lamp.userData.fixdCol) lamp.userData.fixdCol = lamp.color.clone(); lamp.color.copy(lamp.userData.fixdCol); if (w !== 1) white(lamp.color); } if (b && w !== 1) white(b.color); }
  const row = EASY_SATIN[shot.name] || 0, satin = typeof row === 'function' ? row(t - X.ten.a) : row; for (const id in F.actors) { const u = F.actors[id].look && F.actors[id].look.raw; if (u && u.uNmF) u.uNmF.value.z = satin; }
}
