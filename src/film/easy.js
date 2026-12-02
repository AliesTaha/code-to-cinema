// easy.js (v11 r2, the piece `easy`): the acting this piece adds to scenes 6, 7 and 8a of notes/v11_screenplay_rev3.md, after the owner's sixth block of notes
// (refs/owner_notes_29nov/NOTES.md): "He should look at her and fucking wink"; "she should look back"; "He should yawn or stretch his hand or something to show that
// the questions are extremely easy"; "he should look down, look at the text, and then start copying it on his keyboard"; "when he raises his hand, one of them should
// look at him in confusion ... Why is everyone else an NPC". direction.js calls these from its own branches (each call is marked `v11 r2 easy`); the cameras are in
// src/film/easyshots.js; every time of the pen scene is in story.js TEN. Pure functions of time: nothing is kept from one call to the next.
//   tenActs(o)        the candidate in the pen scene, laid over what direction.js has already set: where it looks, the wink, the yawn and the stretch
//   herLook(d, ...)   the one beside it in the pen scene: at its sums, and once it looks back
//   copyActs(o)       the candidate at the form: its eyes and head go to its sheet before each run of keys
//   handActs(o)       the candidate with its hand up: up in two stages, held, and down with the wrist first
//   friendsHand(d..)  the three beside it while its hand is up: one after another they look
//   handBoard(g, ..)  the hall's board in that scene: the eye turns to the hand, NO ASSISTANCE across the picture
// v11 jaw jawpair (lab/v11/fix/jawpair/README.md): the two of them in the pen scene. tenActs: twirling, it looks to see whether the one beside it is watching; in the
//   breath it gives the look up before that one looks back; it feels that look and looks up, too late; the stretch lives through its hold and lets go all at once; and
//   in the scene's last set-up it sees the other try a small stretch of its own. herLook: the look back held eight frames longer; herPair: that small stretch.
// v11 jaw jawpair2 (lab/v11/fix/jawpair2/README.md): the look in the twirl is carried by its head (3b); it finds the other turned away and its plain eyes stay seven
//   frames before the smile (3c); the blink that ends the stretch is over before the cut (4); herPair: the look to its right goes 27 degrees past the lens, and THE
//   CATCH is played to the lens beside the candidate (easyshots.js x_ten_catch): its head comes round (eased, 15.5 degrees a frame at the most), its eyes find the
//   candidate's and go wide as its head arrives, it starts back, holds six frames, its eyes dart away and its head goes after them.
// v11 owner26 easy3 (lab/v11/fix/easy3/README.md; the owner's twenty-sixth block): the wink LANDS (herSee: she looks up at him before it, starts at it, and her eyes
//   answer); he LOOKS AT THE QUESTIONS three times (tenActs: in the twirl, in profile after the fifth letter, and after the look he feels, before the sixth); and
//   herPair is played anew: she does his stretch back at him, bigger, looks at him with it, he laughs, she claps: they share it.
import { TEN } from './story.js';
import { ramp, ease, lerp, clamp, window_ } from './util.js';
import { HAND, mixHand } from '/assets/characters/pose.js';
import { twirlFingers } from '../char/twirl.js';
import { EASY_CUT } from './easyshots.js';
export { EASY_CUT };

const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const sm = u => { u = clamp(u); return u * u * (3 - 2 * u); };
const blinkAt = (t, at) => { const x = t - at; return x <= 0 || x >= 0.26 ? 0 : x < 0.07 ? sm(x / 0.07) : x < 0.11 ? 1 : 1 - sm((x - 0.11) / 0.15); };
const blinkSlow = (t, at) => { const x = t - at; return x <= 0 || x >= 0.62 ? 0 : x < 0.2 ? sm(x / 0.2) : x < 0.32 ? 1 : 1 - sm((x - 0.32) / 0.3); };
/** A point of a quadratic curve from p0 to p2 that passes through p1 at its middle. */
const through = (p0, p1, p2, u) => p0.map((v, i) => { const c = 2 * p1[i] - 0.5 * (v + p2[i]); return (1 - u) * (1 - u) * v + 2 * u * (1 - u) * c + u * u * p2[i]; });
/** A point to look at that swings from `from` to `to` about the head at c by its ANGLE. (A straight mix of the two points passes close under the head when one is
 *  on the desk and the other is a neighbour: the head then crossed most of its turn in three frames, whatever time it was given.) */
const swing = (c, from, to, u) => { const a = [from[0] - c[0], from[1] - c[1], from[2] - c[2]], b = [to[0] - c[0], to[1] - c[1], to[2] - c[2]], la = Math.hypot(a[0], a[1], a[2]) || 1e-6, lb = Math.hypot(b[0], b[1], b[2]) || 1e-6;
  const th = Math.acos(clamp((a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (la * lb), -1, 1)), sn = Math.sin(th); if (sn < 1e-4) return mix3(from, to, u);
  const wa = Math.sin((1 - u) * th) / sn / la, wb = Math.sin(u * th) / sn / lb, L = lerp(la, lb, u); return [0, 1, 2].map(i => c[i] + L * (wa * a[i] + wb * b[i])); };
// v11 jaw jawpair:
/** Step response of a damped spring (direction.js spring): 0 at u = 0, a few percent past 1 at u = 1, then it settles. A head moved by it arrives, goes a little over and comes back. */
const spring = (u, z = 0.72) => { if (u <= 0) return 0; const q = z * Math.PI / Math.sqrt(1 - z * z); return 1 - Math.exp(-q * u) * (Math.cos(Math.PI * u) + (q / Math.PI) * Math.sin(Math.PI * u)); };
/** Fixations -> where the eyes and the head aim at scene second tau (direction.js gaze(), for a figure this file directs by itself). keys: [{ t, p, hp (the head's own
 *  target), head 0..1 (how far the head goes with it), lag, dur, eyeDur, even (jawpair2: the head's move eased in and out evenly, its top speed 1.5 times its mean: a spring's is 2.5 times) }] in order of t; the first stands from before the scene. Blended on directions from `origin`. */
function aims(keys, tau, origin) {
  const dirOf = P => { const v = [P[0] - origin[0], P[1] - origin[1], P[2] - origin[2]], l = Math.hypot(v[0], v[1], v[2]) || 1; return { d: [v[0] / l, v[1] / l, v[2] / l], l }; };
  const mixD = (a, b, w) => { if (w <= 0) return a; const c = clamp(a.d[0] * b.d[0] + a.d[1] * b.d[1] + a.d[2] * b.d[2], -1, 1), th = Math.acos(c), sn = Math.sin(th);
    const ka = sn < 1e-4 ? 1 - w : Math.sin((1 - w) * th) / sn, kb = sn < 1e-4 ? w : Math.sin(w * th) / sn, v = [a.d[0] * ka + b.d[0] * kb, a.d[1] * ka + b.d[1] * kb, a.d[2] * ka + b.d[2] * kb], l = Math.hypot(v[0], v[1], v[2]) || 1; return { d: [v[0] / l, v[1] / l, v[2] / l], l: lerp(a.l, b.l, clamp(w)) }; };
  let eye = null, head = null;
  for (let i = 0; i < keys.length; i++) { const q = keys[i]; if (i > 0 && tau < q.t - 0.05) break; const Ey = dirOf(q.p), Hd = q.hp ? dirOf(q.hp) : Ey; if (i === 0) { eye = Ey; head = Hd; continue; }
    eye = mixD(eye, Ey, ease.out(clamp((tau - q.t) / (q.eyeDur ?? 0.085)))); const uh = (tau - q.t - (q.lag ?? 0.14)) / (q.dur ?? 0.55); head = mixD(head, Hd, (q.even ? ease.smooth(clamp(uh)) : spring(uh)) * (q.head ?? 1)); }
  const P = g => [origin[0] + g.d[0] * g.l, origin[1] + g.d[1] * g.l, origin[2] + g.d[2] * g.l]; return { eye: P(eye), head: P(head) };
}
/** Keys [[t, value], ...] in order of t -> the value at tau, eased from each to the next (zero speed at every key: a pose is arrived at and left). */
const kf = (tau, keys) => { if (tau <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (tau < keys[i][0]) { const a = keys[i - 1], b = keys[i]; return lerp(a[1], b[1], ease.smooth(clamp((tau - a[0]) / Math.max(1e-6, b[0] - a[0])))); } return keys[keys.length - 1][1]; };
/** Test hook (never set in the film): ?k={"easy":{...}} lays numbers over the ones below. */
const K = () => { try { return (globalThis.film && globalThis.film.K && globalThis.film.K.easy) || {}; } catch (e) { return {}; } };

// ---- the pen scene (story.js X.ten, TEN) --------------------------------------------------------------------------------------------------------------------
/** The wink at scene second tau, 0 open .. 1 shut: it shuts in two frames, is held a quarter of a second and opens in five (a blink is over in six: this is meant). */
export const winkAt = (tau, at = TEN.wink) => { const x = tau - at; return x <= 0 || x >= 0.58 ? 0 : x < 0.09 ? sm(x / 0.09) : x < 0.36 ? 1 : 1 - sm((x - 0.36) / 0.22); };
/** Where the one beside the candidate has its eyes while it is bent over its sums, and when it has looked up: world points from the CANDIDATE's seat H (the small
 *  one sits 1.5 m to its right; measured on the posed rig, lab/v11/fix/easy/README.md). */
const herEyes = (H, up = 0) => [H[0] + 1.5, lerp(1.06, 1.12, up), H[2] - lerp(0.36, 0.3, up)];
const hisEyes = Hh => [Hh[0] + 0.04, 1.27, Hh[2] - 0.04];

/** The candidate in the pen scene. Called at the end of direction.js's branch `ten`, which has set the hands, the pen, the sheet and how it sits from TEN; this lays
 *  over it: where it looks (the whole list again: the pen it has taken up, the one beside it, the pen, the paper, the one beside it, the paper, up, the pen, its
 *  letters, the screen); the wink; the yawn and the stretch; and it gives the hands their time (a move was eased twice and crossed in four frames).
 *  o = { d, E, tau, N, gz, sc, shH, tipW, H, S, A, turns }: the branch's own values (gz: its gaze helper; shH, tipW: points of the sheet; H: the seat; S: the screen).
 *  v11 jaw jawpair: the looks at the one beside it are three now, and each has its answer (3b, 3c, 5); the stretch is alive through its hold (4). Nothing before the
 *  scene's 6.5th second, the wink's last frame, is touched: every term added here is zero until then. */
export function tenActs({ d, E, tau, N = TEN, gz, sc, shH, tipW, H, S, A, turns }) {
  const Y = N.yawn, k = K(), J = k.pair ? { ...N.pair, ...k.pair } : N.pair, s = (A && A.scale) || 1, own = (x, y, z) => [H[0] - x * s, y * s, H[2] - z * s];
  const her = herEyes(H, window_(tau, N.her[0] - 0.2, N.her[1] + 0.3, 0.3, 0.4)), pen = own(-0.3, 1.0, 0.3), col = shH(119, 78), high = [H[0] + 0.25, 3.4, H[2] - 1.0];
  // (jawpair) the one beside it when it sits upright (the scene's last set-up); where its head rolls to in the stretch's hold; its own lap, where its head falls when it lets go
  const herUp = [H[0] + 1.5, 1.17, H[2] - 0.14], high2 = [H[0] - 0.7, 3.2, H[2] - 0.35], lap = own(0.04, 0.72, 0.5);
  // v11 owner26 easy3: points of his monitor's glass (the sums he reads), and where his head points when he reads them
  const scrA = sc.cell(2, 0.3), scrA2 = sc.cell(2, 0.55), scrB = sc.cell(6, 0.28), scrB2 = sc.cell(6, 0.6), scrB3 = sc.cell(7, 0.3), scrH = S.c;
  // 1. the hands take their time: one easing each (the actor eases the weight it is given: given an eased one it went from the keys to the pen in four frames)
  { const lin = (a, b) => clamp((tau - a) / Math.max(1e-6, b - a)), away = lin(N.lay[1] + 0.1, N.home);
    if (d.pen) d.pen.w = lin(N.reach - 0.15, N.grasp - 0.12) * (1 - away);
    d.hold = lin(N.sheet[0], N.sheet[1]) * (1 - lin(N.lay[1] + 0.05, N.home)); }
  // 2. where it looks
  E.blink = 0;
  gz([{ t: -1, p: sc.cell(6, 0.3), hp: sc.cell(7, 0.5) }, { t: 0.3, p: sc.cell(8, 0.35), hp: sc.cell(7, 0.5), dur: 0.3 }, { t: 0.62, p: sc.cell(6, 0.42), hp: sc.cell(7, 0.5), dur: 0.3 }, { t: N.drop, p: shH(100, 80), head: 0.6, dur: 0.55, blink: true },
    { t: N.reach - 0.1, p: sc.penPlace, head: 0.7, dur: 0.45 },
    // the pen is up: a look at it; then at the one beside it (the head goes most of the way: seen past that one's helmet, its face comes to the lens); the wink; that one
    // has not looked up: back to the pen, which goes round its thumb
    { t: N.up[0] + 0.2, p: pen, head: 0.5, dur: 0.5, lag: 0.1 }, { t: N.look, p: her, head: 0.88, dur: 0.75, lag: 0.08 }, { t: N.wink + 0.8, p: pen, head: 0.45, dur: 0.6, lag: 0.12 },
    // (jawpair) twirling, its eyes slide to the one beside it (is it watching?), its head a few degrees after them; it is not; back to the pen
    // (jawpair2: on these faces a look is carried by the HEAD: it goes with the eyes, nine tenths of the way to that one, 17 degrees in four frames (it went a sixth:
    //  3.6 degrees, a flicker); the pen waits in its fist while it looks (story.js TEN.twirl.dwell); and its head comes back a beat after its eyes)
    // v11 owner26 easy3: ("not for a single second does he even pretend to look at the questions") THAT LOOK IS NOW AT HIS MONITOR: his eyes, then his head, go up to the
    //  first sums while the pen waits in his fist; a beat; back to the pen, and down to write. (It was a look at her: `p: her`; she has just answered his wink.)
    { t: N.peek[0], p: scrA, hp: scrH, head: k.peekHead ?? 0.9, dur: 0.3, lag: 0.07, eyeDur: 0.11 }, { t: N.peek[0] + 0.3, p: scrA2, hp: scrH, head: 0.9, dur: 0.2, lag: 0 }, { t: N.peek[1], p: pen, head: k.peekBack ?? 0.85, dur: 0.42, lag: 0.2, eyeDur: 0.15 },
    { t: N.down[0] - 0.14, p: tipW, hp: col, dur: 0.5, blink: true },
    // the breath after the fifth: the one beside it again (jawpair: its eyes go before the fifth letter is dry, so that the wide shot opens on the look; and it gives
    // the look up and is back over its own paper BEFORE that one looks back: `away`)
    // v11 owner26 easy3: (the breath after the fifth letter: UP TO THE MONITOR, in profile with the glass in the picture, easyshots.js x_ten_read: eyes, then head; he
    //  reads along a line and to the next; down. It was the look at her of the row's wide shot: `{ t: N.glanceEyes, p: her, head: 0.86, dur: 0.45, lag: 0.06 }`)
    { t: N.glanceEyes, p: scrB, hp: scrH, head: 0.92, dur: 0.36, lag: 0.09, eyeDur: 0.1 }, { t: N.glanceEyes + 0.5, p: scrB2, hp: scrH, head: 0.92, dur: 0.2, lag: 0 }, { t: N.glanceEyes + 0.72, p: scrB3, hp: scrH, head: 0.92, dur: 0.2, lag: 0 }, { t: N.away, p: tipW, hp: col, dur: 0.42, blink: true },
    // (jawpair) it feels the look and looks up: eyes first, the head quickly after; nobody is looking; down to its own sheet
    // v11 owner26 easy3: (and from her his eyes go to the MONITOR, the third time, his head after them, before the sixth letter; down to the paper as the pen starts. It was `{ t: N.feel[1], p: tipW, hp: col, dur: 0.45, lag: 0.1 }`)
    { t: N.feel[0], p: her, head: 0.84, dur: 0.33, lag: 0.05 }, { t: N.feel[1], p: scrB3, hp: scrH, head: 0.9, dur: 0.3, lag: 0.07, eyeDur: 0.11 }, { t: N.cuts[4] + 0.03, p: tipW, hp: col, dur: 0.4, lag: 0.05 },
    // ten letters: a look down them as the pen comes up; the stretch takes its head back, and across through the hold (jawpair); it lets go and the head falls
    // forward with the arms; up again, to the pen
    { t: N.up2[0] + 0.12, p: shH(121, 95), hp: shH(105, 100), head: 0.5, dur: 0.4, lag: 0.08 }, { t: Y[0] + 0.02, p: high, head: 0.9, dur: Y[1] - Y[0] + 0.05, lag: 0.05 },
    { t: Y[1] - 0.06, p: high2, head: 0.62, dur: Y[2] - Y[1] + 0.3, lag: 0.02 }, { t: Y[2] + 0.07, p: lap, head: k.dropHead ?? 0.52, dur: 0.56, lag: 0.04 }, { t: Y[2] + 0.66, p: pen, head: 0.6, dur: 0.55, lag: 0.06 },
    // (jawpair) the scene's last set-up: it has seen the one beside it stretch: its eyes, then its head, go to that one; and down to its own sheet as it lays the pen
    { t: J.saw, p: herUp, head: 0.8, dur: 0.42, lag: 0.07, eyeDur: 0.12 }, { t: J.down, p: shH(121, 95), hp: shH(108, 100), head: k.downHead ?? 0.62, dur: 0.5, lag: 0.1 }], sc.eyeSeat);
  E.blink = Math.max(E.blink, blinkAt(tau, N.down[1] + 0.1));
  const X0 = E.extra || {}; E.extra = { ...X0 };
  // 3. the wink: its right eye (the one on the side of the one it winks at) shuts into an arc, the other stays wide; its head tips to that side and dips, and comes
  //    back. Before it both eyes are plain and alike (the smirk of the twirl would hide a wink: one of its eyes is half shut already)
  { const wk = winkAt(tau, N.wink), tip = ramp(tau, N.wink - 0.12, N.wink + 0.14, ease.out) * (1 - ramp(tau, N.wink + 0.36, N.wink + 0.85)), plain = window_(tau, N.look - 0.2, N.wink + 0.75, 0.3, 0.35);
    d.headRoll = (d.headRoll || 0) * (1 - 0.6 * plain) - (k.winkRoll ?? 9) * tip; d.look = [d.look[0], d.look[1] - (k.winkNod ?? 0.12) * tip, d.look[2]];
    E.open = lerp(E.open, 1.0 + 0.06 * wk, plain); E.squint = lerp(E.squint, 0.05, plain); E.lid = [lerp(E.lid[0], 0, plain), lerp(E.lid[1], 0.12, plain)]; E.still = Math.max(E.still || 0, plain);
    // (the smirk that follows, while the pen goes round, is on the eye that winked: on the other it read as a second wink)
    const first = tau < N.down[1] ? -1 : 1;
    E.extra.eyeSmile = lerp(X0.eyeSmile || 0, 0.22 + 0.2 * wk, plain); E.extra.eyeSmirk = lerp(first * (X0.eyeSmirk || 0), 0, plain); E.extra.eyeWink = [0, wk]; E.brightness = (E.brightness || 1) + 0.1 * wk; }
  // 3b. (jawpair) twirling, it looks to see whether the one beside it is watching. It is not. The smirk goes out of its eyes: for a third of a second they are plain
  //     and round; then the eyes come back to the pen and the crescents with them. A breath runs under the twirl (its chest and head stood still through it): in as
  //     the pen is set turning, out when it has looked.
  let breathe = 0;
  { const pk = window_(tau, N.peek[0] + 0.1, N.peek[1] + 0.14, 0.17, 0.24), inh = ramp(tau, N.cuts[1] + 0.05, N.peek[0] + 0.3, ease.sine) * (1 - ramp(tau, N.peek[1] - 0.12, N.peek[1] + 0.5, ease.sine)), sigh = window_(tau, N.peek[1] - 0.05, N.down[1], 0.4, 0.4);
    d.lean -= 1.4 * inh - 1.0 * sigh; d.hunch += -0.035 * inh + 0.04 * sigh; breathe += 1.8 * inh - 1.3 * sigh; d.twist = (d.twist || 0) + 1.2 * pk; d.headRoll = (d.headRoll || 0) + 3 * pk;      // v11 owner26 easy3: (twist was - 1.6 * pk, round to her: the look is at his monitor now)
    // (jawpair2: all the time it looks it goes on craning a little, round and towards that one: its chest and head stood still for five frames of the look)
    { const crane = ramp(tau, N.peek[0] + 0.12, N.peek[1] + 0.12, ease.sine) * (1 - ramp(tau, N.peek[1] + 0.12, N.peek[1] + 0.55, ease.sine)); d.lean += 1.6 * crane; d.hunch += 0.03 * crane; }      // v11 owner26 easy3: (he cranes FORWARD, to the glass; it was round and towards her: lean - 1.1, twist - 2.2, side - 0.9)
    E.open = lerp(E.open, 1.03, pk); E.squint = lerp(E.squint, 0.04, pk); E.lid = [lerp(E.lid[0], 0, pk), lerp(E.lid[1], 0, pk)]; E.still = Math.max(E.still || 0, pk);
    E.extra.eyeSmile = lerp(E.extra.eyeSmile || 0, 0.03, pk); E.extra.eyeSmirk = lerp(E.extra.eyeSmirk || 0, 0, pk); }
  // (jawpair) the look in the breath, held in the row's wide shot: all the time it looks it goes on coming up and round a little (it stood still for nine frames)
  { const g = ramp(tau, N.glanceEyes + 0.05, N.glanceEyes + 0.5, ease.sine) * (1 - ramp(tau, N.away + 0.02, N.away + 0.45, ease.sine));      /* v11 owner26 easy3: (up with the look, held, down with it; it crept up through the whole look) */ d.lean -= (k.readLean ?? 7) * g; d.hunch -= 0.14 * g; d.twist = (d.twist || 0) + 3 * g; }      // v11 owner26 easy3: (he SITS UP from the paper to read his monitor: it was lean - 1.6, twist - 1.5 and a roll of the head, towards her)
  // 3c. (jawpair) it feels the look of the one beside it and looks up. Its eyes are open and plain as they come up; they find that one bent over its sums; a smile
  //     comes, both eyes, not the smirk; and it takes the smile down to its own sheet (it is still there when the pen starts on the sixth letter)
  //     (jawpair2: the plain round eyes that find that one already turned away STAY: seven frames, with a small settle of its head and its shoulders, a let-down
  //      (`sag`); only then the smile. It was three frames: the beat was carried by the cut, not by it. Its eyes come up two frames sooner to pay for it.)
  { const up = window_(tau, N.feel[0] + 0.02, N.feel[1] + 0.34, 0.28, 0.42), plain = window_(tau, N.feel[0] - 0.04, N.feel[0] + 0.76, 0.1, 0.3), smile = ramp(tau, N.feel[0] + 0.5, N.feel[0] + 0.7) * (1 - ramp(tau, N.cuts[4] + 0.5, N.cuts[4] + 1.4));
    const sag = window_(tau, N.feel[0] + 0.4, N.feel[1] + 0.1, 0.2, 0.2); d.look = [d.look[0], d.look[1] - (k.feelSag ?? 0.05) * sag, d.look[2]]; breathe -= 1.4 * sag;
    // (its chest goes with the let-down, slowly, all the time it looks: it sat twelve frames without moving)
    { const sink = ramp(tau, N.feel[0] + 0.3, N.feel[1] + 0.05, ease.sine) * (1 - ramp(tau, N.feel[1] + 0.05, N.feel[1] + 0.5)); d.lean += (k.feelSink ?? 1.3) * sink; d.hunch += 0.025 * sink; }
    d.lean -= (k.feelLean ?? 1.5) * up; d.hunch -= 0.03 * up; d.twist = (d.twist || 0) - 3.5 * up; d.headRoll = (d.headRoll || 0) - 3 * up + 2.5 * smile * (1 - up);
    E.open = lerp(E.open, 1.06, plain); E.squint = lerp(E.squint, 0.03, plain); E.lid = [lerp(E.lid[0], 0, plain), lerp(E.lid[1], 0, plain)]; E.still = Math.max(E.still || 0, up);
    E.extra.eyeSmile = lerp(lerp(E.extra.eyeSmile || 0, 0.05, plain), 0.86, smile); E.extra.eyeSmirk = lerp(E.extra.eyeSmirk || 0, 0, Math.max(plain, smile));
    E.open = lerp(E.open, 0.98, smile); E.squint = lerp(E.squint, 0.07, smile); E.lid = [lerp(E.lid[0], 0, smile), lerp(E.lid[1], -0.25, smile)]; E.brightness = (E.brightness || 1) + 0.08 * smile; }
  // 4. the yawn and the stretch (after the tenth letter, the pen still in its fist). Its fists gather before its chest as it sits back; then its head goes back and to
  //    one side, its eyes close to slits, its shoulders come up, its left arm goes up and out to its full length and its right, with the pen, folds up beside its head,
  //    elbow high: a stretch, not a cheer.
  //    v11 jaw jawpair: THE HOLD LIVES (it arrived in a V and stood: nine tiles alike). Through all of it the back goes on arching (hunch runs below zero: the pelvis rolls
  //    forward and the chest opens), the trunk turns slowly from one side to the other and the head rolls across with it, the long arm creeps up and back, the fist with
  //    the pen sinks beside the helmet with its elbow going out and back, the shoulders climb, and both fists tremble (9 Hz, 3 mm at the wrists at the end, with a
  //    turn of the hand of 4 degrees in it: at 2 mm it was under two pixels of a 1920 frame): more as it goes, its eyes squeezed shut at the last. THEN IT LETS GO ALL AT ONCE: the arms fall as dropped things fall, slowly for two
  //    frames and then fast, the left fist opening on the way; the trunk falls forward after them and the head with it; the shoulders drop under where they were; it
  //    comes up again, its eyes open.
  { const r = ramp(tau, Y[0], Y[1]), hd = clamp((tau - Y[1]) / (Y[2] - Y[1])), hs = hd * hd * (3 - 2 * hd), go = clamp((tau - Y[2]) / (Y[3] - Y[2]));
    // (the trunk is the heavier thing: it lets go a moment after the arms and takes half a second to fall forward; it is at the bottom of its slump as the scene's last
    //  set-up begins, and comes up in it)
    const fall = ramp(tau, Y[2] + 0.06, Y[2] + 0.5, ease.sine), w = r * (1 - fall), full = ramp(tau, Y[1] - 0.2, Y[1] + 0.1) * (1 - ramp(tau, Y[2] - 0.02, Y[2] + 0.08));
    const ant = window_(tau, Y[0] - 0.3, Y[0] + 0.3, 0.24, 0.3), slump = window_(tau, Y[2] + 0.14, Y[2] + 1.3, 0.44, 0.7);
    d.lean = lerp(d.lean, (k.yawnLean ?? -7) - 1.5 * hs, w) + 1.2 * ant + 6 * slump; d.hunch = lerp(d.hunch, -0.42 * hs, w) + 0.1 * slump; d.twist = lerp(d.twist || 0, 3 - 7 * hs, w); d.side = lerp(d.side || 0, -4 + 7 * hs, w);
    d.headRoll = lerp(d.headRoll || 0, -5 + 12 * hs, w);
    d.shrug = (k.yawnShrug ?? 11) * ramp(tau, Y[0] + 0.05, Y[0] + 0.9) * (1 + 0.3 * hs) * (1 - ramp(tau, Y[2], Y[2] + 0.22)) - 3.5 * window_(tau, Y[2] + 0.18, Y[2] + 1.1, 0.22, 0.5);
    // (the arms' weight is given plain: the actor eases it. Up in 0.6 s; down from the instant it lets go, in 0.44 s, while the place they are held to falls away under
    //  them, slowly and then fast: `dn`)
    const wl = clamp((tau - Y[0] - 0.05) / 0.6) * (1 - clamp((tau - Y[2] - 0.04) / 0.44));
    if (wl > 0) { const dn = go * go, amp = (k.tremble ?? 0.003) * full * (0.3 + 0.7 * hd), qL = amp * Math.sin(2 * Math.PI * 9 * tau), qR = amp * Math.sin(2 * Math.PI * 9 * tau + 2.1), tq = qL / 0.003, tr = qR / 0.003;
      // (up: most of the way at an even pace, and the last seventh slowly, running on into the hold: it was the slow last third of the rise that said "stretch")
      const u = 0.86 * ramp(tau, Y[0] + 0.15, Y[1] - 0.1, ease.sine) + 0.14 * ramp(tau, Y[1] - 0.45, Y[1] + 0.3, ease.smooth);
      const yl2 = k.yl2 || [0.53, 1.5, -0.06], yr2 = k.yr2 || [0.27, 1.5, -0.1], topL = [yl2[0] + 0.035 * hs, yl2[1] + 0.045 * hs, yl2[2] - 0.07 * hs], topR = [yr2[0] - 0.04 * hs, yr2[1] - 0.13 * hs, yr2[2] - 0.01 * hs];
      const pL = mix3(through(k.yl0 || [0.2, 1.08, 0.2], k.yl1 || [0.38, 1.33, 0.07], topL, u), [0.46, 1.1, 0.16], dn), pR = mix3(through(k.yr0 || [0.2, 1.08, 0.2], k.yr1 || [0.34, 1.34, 0.05], topR, u), [0.36, 1.12, 0.18], dn);
      const open = window_(tau, Y[2] + 0.02, Y[3] + 0.34, 0.14, 0.24);
      d.reach = { ...(d.reach || {}),
        L: { w: wl, local: [pL[0] + qL, pL[1] + 0.6 * qL, pL[2]], heading: lerp(-12, 24, u) + 5 * hs, pitch: lerp(58, 76, u) + 6 * hs - 40 * dn, roll: lerp(28, -8, u) - 10 * hs + 4 * tq, pole: [1, -0.3 - 0.9 * dn, -0.35 - 0.2 * hs], lift: 0, fingers: mixHand(mixHand(HAND.relaxed, HAND.fist, 0.9), HAND.flat, 0.85 * open) },
        R: { w: wl, local: [-pR[0] - qR, pR[1] + 0.6 * qR, pR[2]], heading: -lerp(-12, -30, u) + 8 * hs, pitch: lerp(58, 50, u) - 6 * hs - 24 * dn, roll: lerp(28, 40, u) + 6 * hs + 4 * tr, pole: [-1, lerp(-0.3, 0.25, u) - 0.15 * hs - 0.8 * dn, -0.25 - 0.45 * hs], lift: 0, fingers: twirlFingers(turns || 0, 1) } }; }
    const shut = ramp(tau, Y[0] + 0.1, Y[0] + 0.8) * (1 - ramp(tau, Y[2] + 0.05, Y[2] + 0.24)), squeeze = window_(tau, Y[1] + 0.3 * (Y[2] - Y[1]), Y[2] + 0.07, 0.3, 0.09), pop = window_(tau, Y[2] + 0.1, Y[2] + 0.5, 0.1, 0.2);
    E.open = lerp(lerp(E.open, 0.6, shut), 1.08, pop); E.lid = [lerp(E.lid[0], 0.5, shut), lerp(E.lid[1], 0, Math.max(shut, pop))]; E.squint = lerp(lerp(E.squint, 0.25, shut), 0.03, pop); E.still = Math.max(E.still || 0, shut, pop);
    E.extra.eyeSmile = lerp(E.extra.eyeSmile || 0, 0.08, Math.max(shut, pop)); E.extra.eyeSmirk = lerp(E.extra.eyeSmirk || 0, 0, Math.max(shut, pop)); E.blink = Math.max(E.blink, 0.5 * shut * full, 0.88 * squeeze, blinkAt(tau, Y[2] + 0.333)); }
  // (jawpair2: the blink that ends the stretch is four frames earlier, `Y[2] + 0.333`: its eyes are open again on the shot's last frame, and the two-shot begins on open eyes)
  // 5. (jawpair) the scene's last set-up: the two of them. It has let go and sits, pleased with itself, the pen up before its chest: a slow breath. The one beside it
  //    has watched, and tries a small stretch of its own (herPair, below). It sees: its eyes go, its head turns, its trunk a little after; BOTH EYES BECOME ARCS, no
  //    smirk in them. When that one looks round and finds it looking, its head tips to that one's side: the wink's tip, without the wink. Then it goes down to its
  //    own sheet with the arcs still in its eyes, and its hand lays the pen in its place.
  { const settle = ramp(tau, Y[2] + 0.55, Y[2] + 1.1), fond = ramp(tau, J.saw + 0.22, J.saw + 0.66), pleased = settle * (1 - fond), turned = window_(tau, J.saw + 0.06, J.down + 0.4, 0.42, 0.42), tip = window_(tau, J.caught - 0.04, J.duck + 0.42, 0.16, 0.4);
    const air = settle * Math.sin(2 * Math.PI * (tau - Y[2] - 0.9) / 2.7);
    // (while it watches it is never a statue: all the time it looks it goes on settling, back in its chair and round to the one it watches, its head over to that
    //  side, its shoulders easing down, the hand with the pen sinking; and when their eyes meet, with the tip of its head, a small nod)
    const sink = ramp(tau, J.saw + 0.3, J.down, ease.sine) * (1 - ramp(tau, J.down, J.down + 0.5)), nod = window_(tau, J.caught, J.caught + 0.42, 0.14, 0.22);
    d.lean -= 1.4 * air + 1.2 * turned + 2.2 * sink; d.hunch -= 0.03 * air; breathe += 2 * air - 1.2 * sink; d.twist = (d.twist || 0) - 5 * turned - 3 * sink; d.side = (d.side || 0) - 1.5 * turned - 1.5 * sink; d.headRoll = (d.headRoll || 0) + 3 * turned - 3.5 * sink - (k.tipDeg ?? 6) * tip;
    if (sink > 0 && d.twirl && d.twirl.at) d.twirl = { ...d.twirl, at: [d.twirl.at[0], d.twirl.at[1] - 0.035 * sink, d.twirl.at[2] + 0.01 * sink] };
    if (nod > 0) d.look = [d.look[0], d.look[1] - 0.07 * nod, d.look[2]];
    E.open = lerp(lerp(E.open, 0.95, pleased), 1.0, fond); E.squint = lerp(lerp(E.squint, 0.1, pleased), 0.06, fond); E.lid = [lerp(E.lid[0], 0, Math.max(pleased, fond)), lerp(lerp(E.lid[1], 0.1, pleased), -0.3, fond)];
    E.extra.eyeSmile = lerp(lerp(E.extra.eyeSmile || 0, 0.55, pleased), 0.97, fond); E.extra.eyeSmirk = lerp(E.extra.eyeSmirk || 0, 0.12, pleased) * (1 - fond); E.brightness = (E.brightness || 1) + 0.12 * fond; E.still = Math.max(E.still || 0, 0.8 * fond);
    // (a blink as its eyes go to the one beside it: it has noticed. In this scene it blinks only where it is told to, and it sat through the whole shot without one)
    E.blink = Math.max(E.blink, blinkAt(tau, J.saw - 0.03));
    // v11 owner26 easy3: THEY SHARE IT. She does his stretch back at him; when their eyes meet he LAUGHS: his shoulders shake (four a second, in two waves: as he
    //  gets it, and again with her claps), his chest and head go with them, his eyes are squeezed arcs
    if (J.laugh) { const L = J.laugh, w = window_(tau, L[0], L[1], 0.14, 0.5), wave = 0.55 + 0.45 * Math.cos(2 * Math.PI * (tau - L[0] - 0.35) / 1.9), bob = Math.sin(2 * Math.PI * 4 * (tau - L[0])) * w * wave;
      breathe += 2.2 * w + (k.laugh ?? 7) * bob; d.lean += 1.6 * w + 1.1 * bob; d.hunch += 0.03 * w; d.look = [d.look[0], d.look[1] - 0.025 * w - 0.014 * bob, d.look[2]];
      E.open = lerp(E.open, 0.9, w); E.extra.eyeSmile = lerp(E.extra.eyeSmile || 0, 1, w); E.brightness = (E.brightness || 1) + 0.06 * w; } }
  if (breathe) d.shrug = (typeof d.shrug === 'number' ? d.shrug : 0) + breathe;
  return d;
}

/** The one beside the candidate in the pen scene. d = its direction at its sums (direction.js working()). In the breath after the fifth letter the candidate looks at
 *  it again, and this time it looks back: its eyes come up and round first, its head after them in half a second (the close shot opens on it bent over its sums and
 *  sees the whole turn); it holds the look (its eyes a shade wider, then the beginning of a smile); its eyes go first, down, and its head goes lower over its sheet
 *  than it was. Hh = the CANDIDATE's seat.
 *  v11 jaw jawpair: the look is held eight frames longer (TEN.her[1]); in those frames the smile comes a little further and its head tips a hair (`more`: zero before
 *  them, so every frame the shot had is the frame it was). From TEN.pair.watch on, the scene's end, it is herPair's. */
export function herLook(d, tau, Hh, N = TEN) {
  if (tau > N.pair.watch - 0.15) return herPair(d, tau, Hh, N);
  if (tau < N.cuts[2]) return herSee(d, tau, Hh, N);      // v11 owner26 easy3: she looks up at him before his wink, and answers it
  const E = d.eye, a = N.her[0], b = N.her[1], his = hisEyes(Hh);
  const wE = ramp(tau, a - 0.2, a - 0.1, ease.out) * (1 - ramp(tau, b, b + 0.09, ease.out)), wH = ramp(tau, a - 0.12, a + 0.4) * (1 - ramp(tau, b + 0.07, b + 0.67)), shy = window_(tau, b + 0.1, b + 1.6, 0.4, 0.6), smile = window_(tau, a + 0.22, b + 1.3, 0.3, 0.6);
  if (wE <= 0 && wH <= 0 && shy <= 0 && smile <= 0) return d;
  const more = ramp(tau, b - 8 / 24 - 0.03, b - 0.02) * (1 - ramp(tau, b + 0.05, b + 0.5));
  if (d.gaze) d.gaze = mix3(d.gaze, his, wE); if (d.look) d.look = swing([Hh[0] + 1.5, 1.14, Hh[2] - 0.22], d.look, mix3(d.look, his, 0.62), wH);
  d.lean = (d.lean || 0) - 3.5 * wH + 2.2 * shy - 0.6 * more; d.hunch = (d.hunch || 0) - 0.08 * wH + 0.05 * shy; d.twist = (d.twist || 0) + 6 * wH; d.headRoll = (d.headRoll || 0) + 3.5 * wH - 2 * shy + 1.6 * more;
  // (its pen stops over the paper while it looks)
  if (d.pen && d.pen.target) d.pen.target = [d.pen.target[0], d.pen.target[1], d.pen.target[2] + 7 * wH];
  E.open = lerp(E.open ?? 0.9, 1.08, wE) - 0.06 * shy; E.squint = lerp(E.squint ?? 0.1, 0.02, wE); E.lid = [lerp(E.lid ? E.lid[0] : 0.16, 0.02, wE) + 0.12 * shy, lerp(E.lid ? E.lid[1] : -0.1, 0, Math.max(wE, shy))];
  E.still = Math.max(E.still || 0, 0.8 * wE); E.blink = Math.max(E.blink || 0, blinkAt(tau, b - 0.03)); E.brightness = (E.brightness || 1) + 0.08 * wE;
  E.extra = { ...(E.extra || {}), eyePuzzle: (E.extra && E.extra.eyePuzzle || 0) * (1 - Math.max(wE, smile)), eyeSmile: 0.6 * smile + 0.14 * more };
  return d;
}
/** v11 jaw jawpair: the one beside the candidate in the scene's last set-up (easyshots.js pairCam: it is the nearer of the two, in the left of the frame). It has
 *  watched the candidate stretch (its head is round to it when the shot begins). It turns to its own desk and TRIES IT: both arms half up, small and quick, its pen
 *  still in its fist, its head tipped back, its eyes shut to slits, a shiver at the top; down. Then, to see who saw: a look to its right (nobody), a look to its
 *  left: the candidate is looking at it, with both eyes in arcs. Caught: its eyes go wide, its shoulders jump (v11 jaw jawpair2: this instant is played to the lens
 *  beside the candidate, easyshots.js x_ten_catch, TEN.pair.catchCut: its head goes 0.86 of the way, eased (`even`), and its eyes the rest; its eyes are a shade
 *  narrower while it turns (`seek`) and go wide as its head arrives; it starts back 5 cm and its shoulders jump; it HOLDS, caught, six frames; its eyes go, then its
 *  head: the cut out is on that. No blink of any kind from the look to its left until it is back at its desk. Its look to its right before it goes 27 degrees past
 *  the two-shot's lens: head 0.66 of the way). It turns back to its own desk, and as its face comes
 *  round its own eyes are arcs: so it sits, looking down at its sums and sinking slowly towards them, and its pen goes on (`sink`). One try; nothing is done twice.
 *  d = its direction at its sums (direction.js working()), which this plays over from TEN.pair.watch to the scene's end; Hh = the CANDIDATE's seat. Every time is in
 *  story.js TEN.pair. A pure function of tau. */
function herPair(d, tau, Hh, N = TEN) {
  // v11 owner26 easy3: THIS FUNCTION IS PLAYED ANEW (the owner: "she's mocking him or something when she outstretches her arm ... that should be more obvious, and they
  //  should clap or shake or something"). It was: a small private stretch, a look round to see who saw, caught, a duck (lab/v11/fix/easy3/base has it). NOW SHE DOES HIS
  //  STRETCH BACK AT HIM, BIGGER: she has watched his; her eyes go sly; her arms go up in HIS shape (the left long, up and out; the right, with her pen, folded beside
  //  her head), further back than he went, her head thrown back, her eyes slits, a shiver that is plainly put on; with the pose held her head comes ROUND TO HIM and her
  //  eyes open into arcs: this is you. He laughs (tenActs 5). She lets go, her shoulders shaking, and claps her hands three times, small, before her chest (the close
  //  shot from his side shows the second and third); then she turns back to her sums, still smiling, and her pen goes on. Every time is in story.js TEN.pair.
  const E = d.eye, k = K(), J = k.pair ? { ...N.pair, ...k.pair } : N.pair, T = J.try, C = J.clap, Hs = [Hh[0] + 1.5, Hh[1], Hh[2]], org = [Hs[0], 1.15, Hs[2] - 0.16];
  const sumsH = d.look || [Hs[0] + 0.3, 0.78, Hs[2] - 0.45], sumsE = d.gaze || sumsH;
  const himY = kf(tau, [[N.yawn[2], 1.34], [N.yawn[2] + 0.5, 1.1], [N.yawn[2] + 1.15, 1.26]]), him = [Hh[0] + 0.04, himY, Hh[2] + 0.02];
  const upF = [Hs[0] - 0.55, 1.9, Hs[2] - 1.0], half = mix3([Hs[0] + 0.02, 0.9, Hs[2] - 0.8], sumsH, 0.45);
  const g = aims([{ t: -1, p: sumsE, hp: sumsH }, { t: J.watch, p: him, head: 0.78, dur: 0.5, lag: 0.1 }, { t: T[0] + 0.05, p: upF, head: 0.8, dur: T[1] - T[0], lag: 0.03 },
    { t: J.at, p: him, head: k.atHead ?? 0.84, dur: 0.32, lag: 0.03, even: true }, { t: J.duck - 0.03, p: sumsE, hp: half, head: 0.9, dur: 0.42, lag: 0.02 }, { t: J.duck + 0.46, p: sumsE, hp: sumsH, head: 0.8, dur: 1.2, lag: 0 }], tau, org);
  d.look = g.head; d.gaze = g.eye; d.lookWeight = 1;
  const on = ramp(tau, J.watch - 0.1, J.watch + 0.45), E1 = N.len + 0.3, hd = clamp((tau - T[1]) / (T[2] - T[1])), hs = hd * hd * (3 - 2 * hd);
  // her laugh: from the letting go until she has turned back to her sums; four a second
  const wL = window_(tau, T[2] + 0.04, J.duck + 0.3, 0.12, 0.4), bob = wL * Math.sin(2 * Math.PI * 4 * (tau - T[2])) * (0.6 + 0.4 * Math.cos(2 * Math.PI * (tau - C[1]) / 1.6));
  const lean = kf(tau, [[J.watch, 14], [T[0], 12], [T[1], k.bigLean ?? -4], [T[2], (k.bigLean ?? -4) - 2], [T[3] + 0.1, 9], [J.duck, 8], [J.duck + 0.5, 12], [E1, 16.5]]);
  const hunch = kf(tau, [[J.watch, 0.5], [T[0], 0.42], [T[1], -0.22], [T[2], -0.4], [T[3] + 0.1, 0.4], [J.duck + 0.45, 0.5], [E1, 0.6]]);
  const twist = kf(tau, [[J.watch - 0.1, 0], [J.watch + 0.5, 9], [T[0], 8], [T[1], 4], [T[2], 8], [T[3] + 0.1, 13], [J.duck, 13], [J.duck + 0.5, -2], [E1, -4]]);
  const shrug = kf(tau, [[T[0], 0], [T[1], 11], [T[2], 14], [T[3], 1], [J.duck, 2], [E1, 0.5]]);
  const roll = kf(tau, [[J.watch, 0], [J.watch + 0.5, 4], [T[0], 3], [T[1], -7], [J.at, 6], [J.at + 0.3, 5], [T[3], 5], [J.duck, 4], [J.duck + 0.4, -4.5], [E1, -1]]);
  d.lean = lerp(d.lean ?? 23, lean + 1.6 * bob, on); d.hunch = lerp(d.hunch ?? 0.74, hunch, on); d.twist = lerp(d.twist || 0, twist, on); d.headRoll = lerp(d.headRoll || 0, roll, on); d.side = 0; d.shrug = shrug + wL * 3 + (k.laugh2 ?? 7) * bob;
  // her arms: his stretch (tenActs 4), in his shape; then down before her chest, and three small claps: the left hand, open, on the right, which has her pen in it
  { const end = C[2] + 9 / 24, wA = clamp((tau - T[0]) / (T[1] - T[0] - 0.04)) * (1 - clamp((tau - end) / 0.5)), u = 0.86 * ramp(tau, T[0] + 0.02, T[1] - 0.02, ease.sine) + 0.14 * ramp(tau, T[1] - 0.3, T[1] + 0.3, ease.smooth), dn = clamp((tau - T[2]) / (T[3] - T[2])), dq = dn * dn;
    const amp = (k.tremble2 ?? 0.006) * hd * (1 - dn), q1 = amp * Math.sin(2 * Math.PI * 8 * tau + 0.6), q2 = amp * Math.sin(2 * Math.PI * 8 * tau + 2.4);
    const tL = k.hl2 || [0.5, 1.47, -0.05], tR = k.hr2 || [0.27, 1.38, -0.08], topL = [tL[0] + 0.03 * hs, tL[1] + 0.03 * hs, tL[2] - 0.05 * hs], topR = [tR[0] - 0.03 * hs, tR[1] - 0.08 * hs, tR[2]];
    // (the claps: the hands' distance from her middle line; `gap` when they are apart, `hit` when they meet)
    const tri = c => { const x = Math.abs(tau - c) / (3.4 / 24); return x >= 1 ? 0 : 1 - x * x * (3 - 2 * x); }, cl = Math.max(tri(C[0]), tri(C[1]), tri(C[2])), gap = k.gap ?? 0.12, hit = k.hit ?? 0.024, cx = lerp(gap, hit, cl);
    const cy = (k.clapY ?? 1.03) + 0.012 * bob, cz = k.clapZ ?? 0.265, rdy = ramp(tau, T[3] - 0.02, C[0] - 2 / 24);
    const pL = mix3(through(k.hl0 || [0.2, 1.0, 0.25], k.hl1 || [0.36, 1.26, 0.1], topL, u), [lerp(0.2, cx, rdy), lerp(1.0, cy, rdy), lerp(0.24, cz, rdy)], dq), pR = mix3(through(k.hr0 || [0.22, 1.0, 0.25], k.hr1 || [0.33, 1.26, 0.07], topR, u), [lerp(0.2, cx, rdy), lerp(1.0, cy, rdy), lerp(0.24, cz, rdy)], dq);
    const flat = ramp(tau, T[2] + 0.02, T[3]) * (1 - ramp(tau, end, end + 0.3)), CH = k.clapHand || [20, 55, 80, 20, 55, 80];
    if (wA > 0) d.reach = { L: { w: wA, local: [pL[0] + q1, pL[1] + 0.6 * q1, pL[2]], heading: lerp(lerp(-12, 24, u) + 5 * hs, CH[0], dq), pitch: lerp(lerp(58, 76, u) + 6 * hs, CH[1], dq), roll: lerp(lerp(28, -8, u) - 10 * hs, CH[2], dq), pole: [1, lerp(-0.3 - 0.2 * hs, -0.9, dq), -0.35 * (1 - dq) - 0.1], lift: 0, fingers: mixHand(mixHand(HAND.relaxed, HAND.fist, 0.9), HAND.flat, 0.9 * flat) },
      R: { w: wA, local: [-pR[0] - q2, pR[1] + 0.6 * q2, pR[2]], heading: lerp(-lerp(-12, -30, u) + 8 * hs, -CH[3], dq), pitch: lerp(lerp(58, 50, u) - 6 * hs, CH[4], dq), roll: lerp(lerp(28, 40, u) + 6 * hs, CH[5], dq), pole: [-1, lerp(lerp(-0.3, 0.25, u) - 0.15 * hs, -0.9, dq), -0.25 * (1 - dq) - 0.1], lift: 0, fingers: HAND.pen } }; }
  // (her pen is off the paper from the moment she looks up; it goes on at `sink`)
  if (d.pen && d.pen.target) { const tg = d.pen.target, off = on * (1 - ramp(tau, J.sink - 0.3, J.sink + 0.25)); d.pen.target = [lerp(tg[0], 70, off), lerp(tg[1], 118, off), lerp(tg[2], 9, off)]; }
  // her eyes: wide as she watches; sly; slits in the put-on yawn; arcs from the moment her head comes round to him, squeezed while she laughs, and to the scene's end
  const watch = window_(tau, J.watch + 0.05, N.pairCut - 0.1, 0.2, 0.2), sly = window_(tau, N.pairCut - 0.25, T[0] + 0.3, 0.2, 0.2), slit = ramp(tau, T[0] + 0.12, T[1] - 0.04) * (1 - ramp(tau, J.at - 0.02, J.at + 0.16)), arcs = ramp(tau, J.at + 0.06, J.at + 0.26);
  E.open = lerp(lerp(lerp(lerp(E.open ?? 0.9, 1.1, watch), 0.9, sly), 0.6, slit), 1.0 - 0.08 * wL, arcs); E.squint = lerp(lerp(lerp(E.squint ?? 0.1, 0.02, watch), 0.26, Math.max(slit, 0.6 * sly)), 0.06, arcs);
  E.lid = [lerp(lerp(E.lid ? E.lid[0] : 0.16, 0.48, slit), 0, Math.max(watch, arcs)), lerp(lerp(E.lid ? E.lid[1] : -0.1, 0.4, sly), -0.3 * arcs, Math.max(watch, slit, arcs))];
  E.still = Math.max(E.still || 0, on); E.brightness = (E.brightness || 1) + 0.1 * slit + 0.08 * sly + 0.16 * arcs;
  E.blink = Math.max((E.blink || 0) * (1 - on), 0.3 * slit, blinkAt(tau, T[0] - 0.05)); E.noBlink = on > 0.5 && tau < J.duck + 0.6; if (E.noBlink) E.hush = 1;
  E.extra = { ...(E.extra || {}), eyePuzzle: (E.extra && E.extra.eyePuzzle || 0) * (1 - on), eyeSmile: Math.max(0.6 * sly, 0.5 * slit, 1.0 * arcs), eyeSmirk: 0.5 * sly * (1 - arcs) };
  return d;
}
// v11 owner26 easy3:
/** SHE IS LOOKING (the owner: "when he does the wink, who is he winking to? She's not even looking at you, bro"). As he sits back with his pen up, the one beside him
 *  looks up from her sums: her eyes first, her head after them (x_ten_see opens on it); she watches him, curious; his eyes find hers and hers widen a shade; she does not
 *  look away. HE WINKS (x_ten_wink: her helmet, in the near left of that frame, is up and turned to him, and starts at the wink). HER EYES ANSWER (x_ten_ans): wide; a
 *  blink; arcs; her head tips and her shoulders shake twice; her eyes go down, and she is back over her sums before his twirl is done. Times: story.js TEN.winkCut
 *  (her look begins), TEN.look, TEN.wink, TEN.ansCut. Zero outside them. Hh = the CANDIDATE's seat. */
function herSee(d, tau, Hh, N = TEN) {
  const E = d.eye, s0 = N.winkCut, a0 = N.ansCut, e1 = a0 + 22 / 24; if (tau < s0 - 0.3 || tau > e1 + 1.8) return d;
  const his = [Hh[0] + 0.05, 1.3, Hh[2] + 0.02];
  const wE = ramp(tau, s0 - 0.1, s0 + 0.02, ease.out) * (1 - ramp(tau, e1, e1 + 0.09, ease.out)), wH = ramp(tau, s0 - 0.1, s0 + 0.62, ease.sine) * (1 - ramp(tau, e1 + 0.06, e1 + 0.72, ease.sine));
  const met = ramp(tau, N.look + 0.3, N.look + 0.5), jolt = window_(tau, N.wink + 0.1, N.wink + 0.5, 0.07, 0.3), wide = window_(tau, N.wink + 0.1, a0 + 0.22, 0.08, 0.12);
  const arcs = ramp(tau, a0 + 0.38, a0 + 0.56) * (1 - ramp(tau, e1 + 0.5, e1 + 1.6)), gig = window_(tau, a0 + 0.5, a0 + 1.05, 0.08, 0.25) * Math.sin(2 * Math.PI * 4 * (tau - a0 - 0.5)), shy = window_(tau, e1 + 0.1, e1 + 1.5, 0.4, 0.6);
  if (d.gaze) d.gaze = mix3(d.gaze, his, wE); if (d.look) d.look = swing([Hh[0] + 1.5, 1.14, Hh[2] - 0.22], d.look, mix3(d.look, his, 0.66), wH);
  if (d.look) d.look = [d.look[0], d.look[1] + 0.03 * jolt * wH - 0.05 * arcs * wH - 0.012 * gig, d.look[2]];
  // (she SITS UP to look: from over her sums, 23 degrees forward, to 10, her back straighter: the lens beside him then has her whole face, upright)
  d.lean = lerp(d.lean ?? 23, 10, wH) - 1.8 * jolt + 2.0 * shy + 0.7 * gig; d.hunch = lerp(d.hunch ?? 0.74, 0.42, wH) + 0.05 * shy; d.twist = (d.twist || 0) + 6 * wH; d.headRoll = (d.headRoll || 0) + 3.5 * wH * (1 - arcs) - 5 * arcs * wH - 2 * shy;
  d.shrug = (typeof d.shrug === 'number' ? d.shrug : 0) + 6 * jolt + 2.5 * arcs * wH + 3.5 * gig;
  if (d.pen && d.pen.target) d.pen.target = [d.pen.target[0], d.pen.target[1], d.pen.target[2] + 7 * wH];
  E.open = lerp(lerp(E.open ?? 0.9, 1.06 + 0.05 * met + 0.24 * wide, wE), 1.0, arcs) - 0.05 * shy; E.squint = lerp(E.squint ?? 0.1, 0.02, Math.max(wE, arcs));
  E.lid = [lerp(E.lid ? E.lid[0] : 0.16, 0.02, Math.max(wE, arcs)) + 0.1 * shy, lerp(E.lid ? E.lid[1] : -0.1, -0.3 * arcs, Math.max(wE, arcs, shy))];
  E.still = Math.max(E.still || 0, 0.8 * wE); E.brightness = (E.brightness || 1) + 0.07 * wE + 0.14 * wide + 0.14 * arcs;
  E.blink = Math.max((E.blink || 0) * (1 - Math.max(wE, arcs)), blinkAt(tau, a0 + 0.18)); E.noBlink = tau > s0 - 0.15 && tau < e1 + 0.3; if (E.noBlink) E.hush = 1;
  E.extra = { ...(E.extra || {}), eyePuzzle: (E.extra && E.extra.eyePuzzle || 0) * (1 - Math.max(wE, arcs)) + 0.3 * wE * (1 - met), eyeSmile: Math.max(0.22 * wE * met * (1 - wide), 1.0 * arcs) };
  return d;
}

// ---- the form (story.js X.g7, src/screen/gui.js block s7) ---------------------------------------------------------------------------------------------------
/** The candidate copies its ten letters from its sheet. The script keys them in runs (gui.js s7: five and five); before each run its eyes go down to the sheet, to the
 *  letters it is about to key, and its head follows; they are back on the glass a fifth of a second before the run's first key. Timed from the keys themselves.
 *  o = { d, E, tau, a (the scene's start, page time), g (its screen: gui.keyTimes), sh (a point of its sheet), A }. Laid over what the branch has set. */
export function copyActs({ d, E, tau, a, g, sh }) {
  const keys = g && g.keyTimes ? g.keyTimes(a, a + 30).filter(q => q.char !== '\n').map(q => q.t - a) : [], runs = [];
  for (const q of keys) { if (!runs.length || q - runs[runs.length - 1].b > 0.5) runs.push({ a: q, b: q, i: runs.reduce((n, r) => n + r.n, 0), n: 1 }); else { const r = runs[runs.length - 1]; r.b = q; r.n++; } }
  let wE = 0, wH = 0, at = null;
  runs.forEach((r, j) => { const up = r.a - 0.2, down = Math.max(j ? runs[j - 1].b + 0.07 : -1e9, up - 0.66), e = ramp(tau, down, down + 0.09, ease.out) * (1 - ramp(tau, up, up + 0.09, ease.out)), h = ramp(tau, down + 0.05, down + 0.42) * (1 - ramp(tau, up + 0.04, up + 0.46));
    if (e > wE || h > wH) { wE = Math.max(wE, e); wH = Math.max(wH, h); const row = r.i + (r.n - 1) * clamp((tau - down) / Math.max(0.1, up - down)); at = sh(121, 41 + 11.6 * row + 5, 0); } });
  if (!at) return d;
  d.gaze = mix3(d.gaze, at, wE); d.look = mix3(d.look, [at[0] - 0.02, at[1], at[2] - 0.02], 0.8 * wH);
  d.lean = (d.lean || 0) + 3.5 * wH; d.twist = (d.twist || 0) - 7 * wH; d.side = (d.side || 0) - 2 * wH; d.headRoll = (d.headRoll || 0) * (1 - wH);
  E.still = Math.max(E.still || 0, 0.7 * wE);
  return d;
}

// ---- the hand up (story.js X.hand) --------------------------------------------------------------------------------------------------------------------------
/** The candidate puts its hand up, as one does in an examination. Up in two stages: the forearm comes up beside its head, a breath, and the arm straightens (a
 *  centimetre and a half over, and back); the shoulder goes up with it and it sits up. It looks at the three beside it, and at the eye. The board answers. The hand
 *  comes down wrist first: the fingers curl, the hand tips over, the elbow folds, and its head goes down. It ends in the pose the story has at x.at (it then stands).
 *  o = { d (its direction at x.at), E, tau, gz, sc, H (its seat), x (the scene), TELE (the board's centre) }. Sets everything the scene needs; returns d. */
export function handActs({ d, E, tau, gz, sc, H, x, TELE }) {
  const C = EASY_CUT.hand, L = x.b - x.a, k = K(), s0 = L - (k.sink ?? 1.55), denied = sc.scr(x.at), dh = sc.scrHead(x.at);
  const a1 = ramp(tau, 0.32, 0.92), a2 = ramp(tau, 1.0, 1.65, ease.sine) + 0.045 * Math.sin(Math.PI * clamp((tau - 1.5) / 0.45)), sA = ramp(tau, s0, s0 + 0.55), sB = clamp((tau - s0 - 0.7) / 0.75), up = clamp((tau - 0.3) / 0.6) * (1 - sB);
  const tall = ramp(tau, 0.2, 1.15) * (1 - ramp(tau, s0 + 0.1, s0 + 1.15)), drop = ramp(tau, s0 - 0.25, s0 + 0.7) * (1 - ramp(tau, L - 0.45, L - 0.04)), high = a2 * (1 - sA);
  d.pen = null; d.hold = 0; d.keyHover = null; d.toHead = null; d.stand = 0; d.chair = 0; d.hipsBack = 0;
  // (up: beside its head, then straight. Down: not the way it came, which hid it behind its own helmet from the lens behind it: out to its side, the hand tipping
  //  over and trailing, to the desk's edge)
  { const p1 = k.h1 || [-0.25, 1.24, 0.21], p2 = k.h2 || [-0.235, 1.63, 0.07], d1 = k.d1 || [-0.43, 1.3, 0.1], d2 = k.d2 || [-0.38, 0.98, 0.2], sway = 0.012 * Math.sin(tau * 1.9) * a2 * (1 - sA);
    const dn = ramp(tau, s0 + 0.15, s0 + 1.2, ease.smooth), p = tau < s0 ? mix3(p1, p2, a2) : through(p2, d1, d2, dn);
    d.reach = { R: { w: up, local: [p[0] + sway, p[1], p[2]], heading: lerp(10, 4, a2) - 14 * dn, pitch: lerp(60, 84, a2) - 62 * sA - 20 * dn, roll: lerp(26, 4, a2) + 30 * dn, pole: [-0.7 - 0.3 * dn, -1, 0.2], lift: 0.02,
      fingers: mixHand(HAND.flat, HAND.relaxed, clamp(lerp(0.75, 0.25, a2) + 0.7 * sA)) } }; }
  d.shrug = { R: (k.handShrug ?? 9) * high, L: 0 }; d.side = 2 * high;
  const front = [H[0] - 0.3, 1.55, H[2] - 30], beside = [H[0] + 1.5, 1.2, H[2] - 0.12], further = [H[0] + 4.4, 1.22, H[2] - 0.3], eye = [TELE[0], TELE[1] - 1, TELE[2]];
  gz([{ t: -1, p: denied, hp: dh }, { t: 0.06, p: front, dur: 0.5, lag: 0.1 }, { t: C[0] + 0.1, p: beside, head: 0.8, dur: 0.5, blink: true }, { t: C[0] + 0.95, p: further, head: 0.85, dur: 0.4 },
    { t: C[0] + 1.5, p: eye, head: 0.95, dur: 0.6, blink: true }, { t: s0 + 0.55, p: denied, hp: dh, dur: 0.6, lag: 0.1, blink: true }], sc.eyeSeat);
  d.lean = lerp(d.lean, 6.5, tall) + 4 * drop; d.hunch = lerp(d.hunch, 0.24, tall) + 0.16 * drop; d.twist = 0; d.headRoll = 0;
  E.open = 1 + 0.1 * tall - 0.08 * drop; E.squint = 0.04; E.lid = [0.14 * drop, -0.3 * drop]; E.still = 0.3 * tall; E.brightness = 1 + 0.06 * tall;
  E.blink = Math.max(E.blink || 0, blinkAt(tau, s0 - 0.5)); E.extra = { eyePuzzle: 0.7 * (1 - ramp(tau, 0.1, 0.55)), eyeDistress: 0.5 * drop };
  return d;
}

/** The three beside the candidate while its hand is up ("why is everyone else an NPC?"). d = what each was doing at that story instant (its screen). The one next to
 *  it turns to it first: up at the hand, then at its face, its head tipped: what are you doing? The second leans forward to see past the first. The third only turns
 *  its head a little, and goes back to its screen first. One after another, a third of a second apart. sc = its own script (seat, screen), Hh = the candidate's seat. */
export function friendsHand(d, id, tau, sc, Hh) {
  const E = d.eye, C = EASY_CUT.hand, c0 = C[0], hand = [Hh[0] + 0.27, 1.82, Hh[2] - 0.1], face = hisEyes(Hh), scr = sc.S.c;
  const P = { glm53: { on: c0 + 0.12, off: C[1] + 1.9, head: 0.8 }, kimi: { on: c0 + 0.5, off: c0 + 1.75, head: 0.62 }, deepseek: { on: c0 + 0.85, off: c0 + 1.6, head: 0.4 } }[id]; if (!P) return d;
  const wE = ramp(tau, P.on, P.on + 0.1, ease.out) * (1 - ramp(tau, P.off, P.off + 0.1, ease.out)), wH = ramp(tau, P.on + 0.06, P.on + 0.5) * (1 - ramp(tau, P.off + 0.05, P.off + 0.6));
  if (wE <= 0 && wH <= 0) return d;
  // (the first looks at the hand, then down at the face under it; the others at the hand)
  const at = id === 'glm53' ? mix3(hand, face, ramp(tau, P.on + 0.75, P.on + 0.9, ease.out)) : hand, from = d.look || scr;
  d.gaze = mix3(d.gaze || from, at, wE); d.look = swing(sc.eyeSeat, from, mix3(from, at, P.head), wH); d.lookWeight = 1;
  if (id === 'glm53') { d.lean = (d.lean || 0) - 3 * wH; d.headRoll = (d.headRoll || 0) + 6 * ramp(tau, P.on + 0.7, P.on + 1.15) * wH; d.twist = (d.twist || 0) + 7 * wH;
    E.open = lerp(E.open ?? 0.95, 1.12, wE); E.squint = lerp(E.squint ?? 0.08, 0, wE); E.lid = [0, 0]; E.still = 0.7 * wE; E.blink = blinkAt(tau, P.on + 0.72); E.extra = { ...(E.extra || {}), eyePuzzle: 0.8 * ramp(tau, P.on + 0.75, P.on + 1.1) * wE }; }
  if (id === 'kimi') { d.lean = (d.lean || 0) + 5 * wH; d.twist = (d.twist || 0) + 6 * wH; d.headRoll = (d.headRoll || 0) - 3 * wH;
    E.open = lerp(E.open ?? 0.95, 1.06, wE); E.squint = lerp(E.squint ?? 0.08, 0.03, wE); E.still = 0.6 * wE; E.extra = { ...(E.extra || {}), eyePuzzle: -0.45 * wE }; }
  if (id === 'deepseek') { d.twist = (d.twist || 0) + 3 * wH; E.open = lerp(E.open ?? 0.95, 0.9, wE); E.squint = lerp(E.squint ?? 0.08, 0.14, wE); E.still = 0.7 * wE; E.blink = blinkSlow(tau, P.off - 0.1); }
  return d;
}

/** The hall's board while the hand is up, seen from behind it (x_hand3): the eye turns to the hand; then the eye gives way to the hall's answer, struck on across the
 *  whole picture, lamp by lamp (as the order of THE COMING is): NO ASSISTANCE. It stands until the scene ends: the hand sinks under it.
 *  g = direction.js teleState() for the story instant; H = the candidate's head; text = the words. */
export function handBoard(g, tau, H, text) {
  const c = EASY_CUT.hand[1], look = c + 0.4, on = c + 0.9;
  if (tau > look) { g.target = [H[0], H[1] + 0.45, H[2]]; g.state.alert = Math.max(g.state.alert || 0, 0.5 * window_(tau, look, look + 0.75, 0.08, 0.5)); }
  g.state.notice = tau > on + 0.3 ? text : null;
  // (on two lines: across one line the raised arm stood on the O of NO; NO alone over the middle of the board is clear of it)
  const v = clamp((tau - on) / 0.6); if (v > 0) { g.state.verdict = v; g.state.text = text.replace(' ', '\n'); }
  return g;
}
