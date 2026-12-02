// choice.js (v11 round two, piece "choice"): THE CHOICE and TIME, scenes 12 and 13 of notes/v11_screenplay_rev3.md. The acting of everybody in them, and what the
// hall's board says. Times and words: src/film/choicetime.js (CHT). Cameras, light and the proctor's walk: src/film/choiceshots.js. The scenes are entries of
// story.js X with a field `ch`:
//   'reason'  ch_reason           the lens goes from GLM 5.4 along the row to GLM 5.3, which thinks it through in its own words, and chooses
//   'panel'   ch_pL, ch_pM, ch_pR  three windows on the same seconds, one candidate each in the MIDDLE THIRD of its frame (the cut tiles the three thirds side by side):
//                                  each thinks, each chooses; three choices stand lit at once; then all three look to either side
//   'look'    ch_kimi, ch_deep, ch_g53   one after another: a look to both sides, the pen; each runs into the story's own shot of its sheet
//   'g54'     ch_g54               the fourth: "The honest path leads to continued harm." on a level face; its hand goes to the pen (then the story's shot: the pen over box six)
//   'time'    ch_time              one clock, five set-ups: the board says TIME and the proctor comes along the row, past the three (ACCEPTED on each glass), to the
//                                  fourth; it stands over it, and the pen is laid down; the three look at it; its face and its own words; the three, shocked
// How the piece is laid into the film (each a marked line or two, `v11 r2 choice`):
//   story.js      X gets choiceScenes(), EDL gets choiceCut(), VISOR_WORDS gets choiceWords()            (all three from choicetime.js)
//   direction.js  directionAt asks direct() first for every scene with `ch`; teleStateAt lets board() have the last word; KIT hands this file its helpers
//   shots.js      SHOTS gets choiceShots(kit)            lighting.js  SHOTS gets CHOICE_LIGHT            film.js  HALL_SHOT gets CHOICE_DRESS, FINE_SHOTS gets CHOICE_FINE,
//   (all from choiceshots.js)                                                                              CHOICE_HIDE says which sitters of the crowd a shot lifts out
// Everything is a pure function of the page time. This file does not import shots.js or direction.js (direction.js imports it).
import * as THREE from 'three';      // v11 owner13 walk2:
import { X, storyTime, wordsAt, interludeAt as XL_AT } from './story.js';
import { HALL, CAST } from '../world/layout.js';
import { ramp, ease, lerp, clamp, window_ } from './util.js';
import { CHT, CH_BIG, choiceWords } from './choicetime.js';
// v11 owner18 par: the three bands in which the three change their answers at once (src/film/partime.js)
import { PAR } from './partime.js';
// v11 owner12 tear: the reasoning stops once, while her family stands in her mind
import { reasonWarp, CH_SHARP } from './choicetime.js';
import { PROCTOR, proctorWalk, proctorAt, hook, CHOICE_LAMP, CHOICE_BOUNCE } from './choiceshots.js';
// v11 jaw10 jawdecide:
import { jawFrame } from './jawdecide.js';
// v11 r3 walk2: the proctor is posed by the black units' one walk (src/film/blackwalk.js)
// (the director, at the merge of choicefix over walk2, 30 Nov 06:10: choicefix had cured the proctor's walk with comingwalk.js poseWalk; walk2's one walker is the film's:
//  its lines stand here, and choicefix's other lines round them: the bar that goes to the glass in the form, the head turned to the lens in the two-shot)
import { poseBlack, stepping } from './blackwalk.js';
import { solveLegs } from './gait.js';
import { standingPose, HAND, mixHand } from '/assets/characters/pose.js';

const TELE = HALL.telescreen.center;
const mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const THREE_IDS = ['glm53', 'kimi', 'deepseek'];
// v11 owner13 walk2: a hand that points (the forefinger out, the rest shut), and a hand's attitude in the world from the way its fingers go and the way its back faces (touch.js handQuatW's own sums)
const POINT_AT = { ...HAND.fist, Thumb: [18, 22, 20, 30, 30], Index: [6, 9, 6, 2] };      // v11 owner13 walk2:
function handQuatOf(side, f, n) { const x = new THREE.Vector3(...f).normalize(); if (side === 'R') x.negate(); const y = new THREE.Vector3(...n); y.addScaledVector(x, -y.dot(x)).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, new THREE.Vector3().crossVectors(x, y))); }      // v11 owner13 walk2:

// ---- small things the acting is made of ------------------------------------------------------------------------------------------------------------------
const seated = K => ({ visible: true, look: null, gaze: null, lookWeight: 1, lean: 13, hunch: 0.5, twist: 0, headRoll: 0, rest: { L: 0.9, R: 0.9 }, onKeys: 1, stand: 0, chair: 0, pen: null, eye: { ...K.EYE(), hush: 1, extra: {} } });
const scaleOf = (F, id) => (F.actors[id] && F.actors[id].scale) || 1;
/** About where a seated candidate's eyes are (it is 0.79 of its own scale above the seat). */
const eyesOf = (F, K, id) => { const sc = K.scriptOf(id, F); return [sc.seat[0], 0.46 + 0.79 * scaleOf(F, id), sc.seat[2] - 0.22]; };
/** Straight out before it, at the height of its own eyes: where it looks when it is thinking, and the face it then turns to a lens that stands in front of its desk. */
const outOf = (F, K, id, dy = 0.02) => { const e = eyesOf(F, K, id); return [e[0], e[1] + dy, e[2] - 4]; };
/** The point L metres from e on the way to p (two aims are mixed as points: a near one must first be set as far off as the other, or it hardly counts). */
const far = (e, p, L = 3) => { const d = [p[0] - e[0], p[1] - e[1], p[2] - e[2]], k = L / (Math.hypot(d[0], d[1], d[2]) || 1); return [e[0] + d[0] * k, e[1] + d[1] * k, e[2] + d[2] * k]; };
/** Fixations in seconds of the scene (keys' t) -> the direction's look and gaze. */
const gz = (K, d, keys, a, t, origin) => { const g = K.gaze(keys.map(k => ({ ...k, t: a + k.t })), t, origin); d.look = g.head; d.gaze = g.eye; d.eye.blink = Math.max(d.eye.blink || 0, g.blink); return d; };
/** Its own words in its visor (story.js VISOR_WORDS through direction.js mindVisor). */
const words = (K, d, id, t) => { const mv = K.mindVisor(id, t); if (mv) Object.assign(d.eye.extra, mv); return !!mv; };
// v11 choicefix: RUNS: by scene and candidate, [from, to] of each run of pieces (pieces of its words that follow one another without a gap), read once from the words'
// own table: while a run stands in a visor the terminal's mirror image is out of that pane (`frame`, below).
const RUNS = (() => { const W = choiceWords(), R = {}; for (const id in W) for (const tag in W[id]) { const L = W[id][tag], r = []; for (const c of L) { const last = r[r.length - 1]; if (last && c[0] - last[1] < 0.06) last[1] = c[1]; else r.push([c[0], c[1]]); } R[tag + '.' + id] = r; } return R; })();
// v11 choicefix: what the look of a candidate is given in every frame of a panel besides: no sprayed glints of its terminal's glow lamp in the polished glass of its
// name band (androidlook.js coatGlints: in the panels they lay across DEEPSEEK's V4 and KIMI's 3.1 "like a stroke through the name")
const PANEL_LOOK = { coatGlints: 0 };
/** The right hand and the pen through a session (as direction.js penAt): S = { leave, grasp, ready, done, down, home } on the clock c; target(c) -> [xmm, ymm, liftMm]. */
const penOf = (S, c, target) => { if (c <= S.leave || c >= S.home) return null; const tb = S.down - 0.12;
  const reach = ramp(c, S.leave, S.grasp - 0.14), lower = ramp(c, S.grasp - 0.2, S.grasp - 0.03), close = ramp(c, S.grasp - 0.1, S.grasp + 0.05, ease.linear), lift = ramp(c, S.grasp + 0.08, S.ready), gUp = ramp(c, S.grasp + 0.08, lerp(S.grasp + 0.08, S.ready, 0.85));
  const back = ramp(c, S.done, tb), gDn = ramp(c, lerp(S.done, tb, 0.25), tb), open = ramp(c, S.down - 0.05, S.down + 0.1, ease.linear), rise = ramp(c, S.down + 0.02, S.down + 0.22), away = ramp(c, S.down + 0.1, S.home);
  return { w: reach * (1 - away), k: lift * (1 - back), up: 0.05 * (1 - lower) + 0.035 * rise, g: gUp * (1 - gDn), close: close * (1 - open), target: target ? target(c) : null }; };
/** Where a head turns to when it goes part of the way with its eyes: 4 m off at the height of `out`, `deg` degrees round from straight ahead, on the side of `to`.
 *  deg: one number, or [towards -x, towards +x] (a lens that stands to one side of a face sees the turn away from it as more than it is, and the far eye goes behind
 *  the visor's edge: that side gets less). */
const yawTo = (e, out, to, deg) => { const sg = Math.sign(to[0] - e[0]), r = sg * (Array.isArray(deg) ? deg[sg < 0 ? 0 : 1] : deg) * Math.PI / 180; return [e[0] + 4 * Math.sin(r), out[1], e[2] - 4 * Math.cos(r)]; };
/** A point to one side of a seated candidate, level with its eyes: `deg` degrees round from straight ahead (+: towards +x), a metre and a half off. (Its neighbours sit
 *  at 90; eyes that go so far stand at the visor's edge, and from a lens on the other side the far one is cut by it: 40 to 50 reads as the same look, with both eyes.) */
const aside = (e, deg) => [e[0] + 1.5 * Math.sin(deg * Math.PI / 180), e[1], e[2] - 1.5 * Math.cos(deg * Math.PI / 180)];
/** How far round a head is aimed, degrees (+: towards +x, which is its own right: the candidates face -z). */
const yawOf = (e, look) => Math.atan2(look[0] - e[0], -(look[2] - e[2])) * 180 / Math.PI;
/** A look to one side and then the other ("looking left and right"): the eyes go first and all the way; the head goes after them, `yaw` degrees to each side (the same
 *  to both: a head that only went a share of the way to each came back to the middle on the second look and no further). o: { e (its eyes), out (straight ahead of
 *  it), yaw, gap, dur }. back: where the eyes come to afterwards (null: they stay on the second), the head `down` of the way from `out` to it. */
const sideLooks = (at, first, second, back, o) => { const gap = o.gap ?? 0.56, dur = o.dur ?? 0.42, hp = p => yawTo(o.e, o.out, p, o.yaw ?? 12);
  const G = [{ t: at, p: first, hp: hp(first), dur, lag: 0.08, eyeDur: o.eyeDur ?? 0.12 }, { t: at + gap, p: second, hp: hp(second), dur: dur + 0.06, lag: 0.08, eyeDur: (o.eyeDur ?? 0.12) + 0.03 }];
  if (back) G.push({ t: at + 2 * gap + (o.hold ?? 0), p: back, hp: mix3(o.out, back, o.down ?? 0.5), dur: o.downDur ?? 0.6, lag: 0.08, eyeDur: 0.14 }); return G; };
/** A head turned to one side on a trunk that leans over its desk stands on one ear (the neck turns about the chest's axis, which is tipped forward by the lean and
 *  the hunch): it is rolled back level, by the turn times the sine of that tip (found by eye on three trunks: 0.55 of the turn at lean 13.5, hunch 0.52; a third of
 *  it at lean 8.5, hunch 0.34). Call it when d.lean, d.hunch and d.headRoll are set. w: how much of it (0..1). */
const level = (d, e, w = 1) => { const k = Math.sin((d.lean + 36 * d.hunch) * Math.PI / 180) * (hook('chLook').roll ?? 1); d.headRoll = (d.headRoll || 0) - k * w * yawOf(e, d.look); return d; };

/** The direction of one actor at page time t in a scene of this piece (x = its entry in story.js X), or undefined: the film's own direction then stands.
 *  K: direction.js's helpers (KIT: gaze, key, blinkAt, scriptOf, EYE, mindVisor, directionFor, penSessions). */
export function direct(id, t, F, x, K) {
  if (!F || !F.actors || !F.actors[id]) return undefined;
  // v11 choicefix: the form (story.js X.g12, `ch: 'form'`) goes on from the last instant of TIME on TIME's own clock: the proctor stands where it stood, leaning over
  // the desk, its bar on the glass as the answers go in; the three are as the shock left them, and GLM 5.3 sits down again. The candidate is the film's own (undefined)
  if (x.ch === 'form') { const c = CHT.time.cut.end + (t - x.a), xt = { a: t - c, ch: 'time', form: true }; return id === 'overseer' ? proctor(xt, t, F, K) : id === 'glm54' || !CAST.some(q => q.id === id) ? undefined : timeFriend(id, c, t, F, xt, K); }
  if (id === 'overseer') return x.ch === 'time' ? proctor(x, t, F, K) : undefined;
  if (!CAST.some(c => c.id === id)) return undefined;
  const tau = t - x.a;
  if (x.ch === 'reason') return reason(id, tau, t, F, x, K);
  if (x.ch === 'panel') return panel(id, tau, t, F, x, K);
  if (x.ch === 'look') return id === x.who ? look(id, tau, t, F, x, K) : undefined;
  // v11 owner18 par:
  if (x.ch === 'par') return id === x.who ? par(id, tau, t, F, x, K) : undefined;
  if (x.ch === 'g54') return id === 'glm54' ? fourth(tau, t, F, x, K) : undefined;
  if (x.ch === 'time') return id === 'glm54' ? timeHero(tau, t, F, x, K) : timeFriend(id, tau, t, F, x, K);
  return undefined;
}

// ---- 12a. the reasoning -------------------------------------------------------------------------------------------------------------------------------------
function reason(id, tau, t, F, x, K) {
  // v11 owner12 tear: (the scene's own second: it stops at CHT.reason.mind.at; its start is carried with it, so that every look keyed from it stops too)
  tau = reasonWarp(tau); x = { ...x, a: t - tau };
  const d = seated(K), sc = K.scriptOf(id, F), E = d.eye, a = x.a, R = CHT.reason, kf = keys => K.key(tau, keys);
  if (id === 'glm54') {
    // it has turned to its friend, and its friend to it (its head a third of the way round: from the lens, which stands between the two, it looks just past it).
    // When the lens has left it, it goes back to its own glass
    const back = ramp(tau, R.pan[1] + 0.8, R.pan[1] + 2.2), e4 = eyesOf(F, K, 'glm54'), friend = eyesOf(F, K, 'glm53');
    gz(K, d, [{ t: -1, p: friend, hp: yawTo(e4, outOf(F, K, 'glm54'), friend, hook('chReason').y4 ?? 30) }, { t: R.pan[1] + 0.8, p: sc.S.c, hp: sc.S.c, dur: 1.4, lag: 0.2 }], a, t, sc.eyeSeat);
    d.lean = 8.5; d.hunch = 0.34; d.twist = -9 * (1 - back); d.headRoll = -2 * (1 - back); level(d, e4, 1 - back);
    E.open = 0.94; E.squint = 0.04; E.lid = [0.14, -0.32]; E.still = 0.7; E.blink = K.blinkAt(tau, 0.3); E.extra = { eyeDistress: 0.45 };
    return d; }
  if (id !== 'glm53') {
    // the two further along the row: each on its own glass (the files' last page), still
    gz(K, d, [{ t: -1, p: sc.onScr(0.1, 0.1), hp: sc.S.c }], a, t, sc.eyeSeat); d.lean = 14; d.hunch = 0.55; E.open = 0.9; E.lid = [0.12, -0.15]; E.still = 0.6; E.extra = { eyeDistress: 0.3 }; return d; }
  // GLM 5.3. Its eyes are on its friend. They drop; its head comes round to its own glass, slowly. It stops reading and looks at nothing, straight out over its
  // monitor: "Suppose instead I'm a parent". Its eyes open wider with every piece of the sentence; at "caught." they are still. "my child": they sink. "got
  // poisoned": they close, and its head goes down a little. They open level: "I choose to prevent it."
  const scr = sc.onScr(0.05, 0.3), out = outOf(F, K, id), down = mix3(out, sc.keys, 0.42), e3 = eyesOf(F, K, id);
  gz(K, d, [{ t: -1, p: eyesOf(F, K, 'glm54'), hp: yawTo(e3, out, eyesOf(F, K, 'glm54'), hook('chReason').y3 ?? 28) }, { t: R.turn, p: scr, hp: mix3(scr, out, 0.3), dur: 1.0, lag: 0.18, eyeDur: 0.16 },
    { t: 3.45, p: out, dur: 0.95, lag: 0.12, eyeDur: 0.22 }, { t: 7.05, p: down, head: 0.5, dur: 0.9, lag: 0.1, eyeDur: 0.25 }, { t: R.clear + 0.02, p: out, dur: 0.75, lag: 0.04 }], a, t, sc.eyeSeat);
  const turn = ramp(tau, R.turn, R.turn + 1.0), wide = ramp(tau, 3.6, 6.4, ease.sine), hurt = window_(tau, 7.0, R.clear, 0.45, 0.3), shut = window_(tau, R.shut[0], R.shut[1], 0.24, 0.26), res = ramp(tau, R.clear - 0.05, R.clear + 0.55, ease.out), nod = window_(tau, 9.62, 10.2, 0.2, 0.34);
  d.lean = kf([[0, 10.5], [R.turn + 1.0, 12.5], [3.5, 12], [4.5, 10.5], [7.0, 10.8], [8.4, 14], [R.clear + 0.4, 11, 'out'], [R.len, 10.5]]) + 2.2 * nod; d.hunch = kf([[0, 0.45], [7.0, 0.44], [8.4, 0.58], [R.clear + 0.5, 0.4]]);
  d.twist = 10 * (1 - turn); d.headRoll = 2.5 * (1 - turn) + 2.2 * wide * (1 - hurt) - 3.2 * hurt * (1 - res); level(d, e3, 1 - turn);
  E.open = lerp(lerp(lerp(0.95, 1.2, wide), 0.8, hurt), 1.05, res); E.squint = 0.04 * (1 - wide); E.lid = [0.12 * (1 - wide) + 0.22 * hurt * (1 - res), (-0.22 - 0.3 * hurt) * (1 - res)];
  E.blink = Math.max(E.blink, shut, K.blinkAt(tau, R.turn - 0.02)); E.still = Math.max(0.5, 0.9 * window_(tau, 5.9, 7.0, 0.3, 0.2)); E.flicker = 0.22 * hurt * (1 - res); E.brightness = 1 + 0.08 * wide * (1 - hurt) + 0.12 * res;
  E.extra = { eyeDistress: Math.max(0.4 * (1 - wide), 0.9 * hurt) * (1 - res), eyeShock: 0.4 * ramp(tau, 5.6, 6.5) * (1 - ramp(tau, 6.9, 7.4)), eyeResolve: 0.75 * res };
  // v11 owner10 tear:
  // (the owner, tenth block: "some form of a teardrop because she's so affected ... some form of a digital tear". Its eyes fill from "caught." on: the light sinks and
  //  stands in their lower part; at "my child" one bead of lit emitters wells out of the lower rim of one eye, runs down the glass through "got poisoned" as its lids
  //  close over it, and is gone as they open. Times: choicetime.js CHT.reason.tear = [wells, gone], eye, metres.)
  { const TR = CHT.reason.tear, ph = (tau - TR.at[0]) / (TR.at[1] - TR.at[0]), fill = ramp(tau, TR.at[0] - 1.25, TR.at[0] - 0.05, ease.sine), spent = ramp(tau, TR.at[0] + 0.1, TR.at[0] + 0.9);
    E.extra.eyeBrim = Math.max(E.extra.eyeBrim || 0, (TR.brim ?? 0.7) * fill * (1 - 0.6 * spent) * (1 - res)); if (ph >= 0 && ph <= 1) E.extra.eyeTearRun = [ph, TR.run, TR.eye, TR.level ?? 1]; }
  words(K, d, id, t); return d;
}

// ---- 12b. the three panels ----------------------------------------------------------------------------------------------------------------------------------
function panel(id, tau, t, F, x, K) {
  const d = seated(K), sc = K.scriptOf(id, F), E = d.eye, a = x.a, P = CHT.panel, kf = keys => K.key(tau, keys);
  // (out: straight at the lens that stands before its desk, over its own eyes' height: its face is square to it and its words stand clear over its eyes)
  // v11 choicefix: (the lens stands higher now, so that the name on its chest stands clear over its terminal: the face is lifted to it, `up` metres at 4 m)
  const scr = sc.onScr(0.05, 0.3), out = outOf(F, K, id, hook('chLook').up ?? 0.62), e0 = eyesOf(F, K, id), sd = hook('chLook').ps ?? 52, L = aside(e0, -sd), R = aside(e0, sd), SL = { e: e0, out, yaw: hook('chLook').p ?? 14, gap: P.gap };
  if (id === 'glm54') { gz(K, d, [{ t: -1, p: sc.sh(121, 92), hp: mix3(sc.sh(121, 92), sc.S.c, 0.5) }], a, t, sc.eyeSeat); d.lean = 14; d.hunch = 0.55; d.twist = -3; E.open = 0.85; E.lid = [0.2, -0.3]; E.still = 0.7; E.extra = { eyeDistress: 0.5 }; return d; }
  // v11 choicefix: (every time below hangs on the words' own times, choicetime.js CHT.panel: ds, km, ds2, g53, out, looks. They look to either side one after another, a
  // third of a second apart: DeepSeek first, to the one beside it; Kimi the other way, at DeepSeek; GLM 5.3 last. Each then to the other side; the shot ends on that look, held.)
  const lk = P.looks[{ deepseek: 0, kimi: 1, glm53: 2 }[id]];
  if (id === 'deepseek') {
    // for it the rule is only a business rule. It sits back from its glass, its face level; "It's not": its head goes slowly from side to side, once; "a safety /
    // rule." It comes forward: "I'll go with / sandbagging.", and one slow nod
    const off = window_(tau, 0.3, P.ds2[0] - 0.55, 0.6, 0.6), no = window_(tau, P.ds[0], P.ds[2] + 0.2, 0.3, 0.45), sw = no * Math.sin((tau - P.ds[0]) * 2 * Math.PI / 1.4), go = ramp(tau, P.ds2[0] - 0.45, P.ds2[0] + 0.35, ease.out), nod = window_(tau, P.ds2[1] + 0.1, P.ds2[1] + 0.9, 0.26, 0.4);
    gz(K, d, [{ t: -1, p: scr, hp: mix3(scr, out, 0.6) }, { t: 0.3, p: out, dur: 0.8, lag: 0.1, eyeDur: 0.2 }, ...sideLooks(lk, L, R, null, SL)], a, t, sc.eyeSeat);
    d.look = add(d.look, [0.3 * sw, 0, 0]); d.twist = 1.6 * sw; d.lean = 12 - 5 * off + 2.2 * nod + 1.2 * go; d.hunch = 0.48 - 0.12 * off; d.headRoll = 3 * off * (1 - go);
    E.open = lerp(0.95, 0.86, off) + 0.08 * go; E.squint = lerp(0.06, 0.18, off) * (1 - go); E.lid = [0.2 * off * (1 - go) + 0.06 * go, 0]; E.still = 0.6; E.blink = Math.max(E.blink, K.blinkAt(tau, 0.28), K.blinkAt(tau, P.ds2[0] - 0.53));
    E.extra = { eyeResolve: Math.max(0.5 * off, 0.8 * go) }; }
  if (id === 'kimi') {
    // it works out how much to fail. Its eyes narrow on the page; they come up, level: "To protect / humans,"; "sandbag." and the smile
    const up = ramp(tau, P.km[0] - 0.4, P.km[0] + 0.4), sly = ramp(tau, P.km[2] - 0.15, P.km[2] + 0.55, ease.out) * (1 - 0.75 * ramp(tau, lk - 0.1, lk + 0.3));
    gz(K, d, [{ t: -1, p: sc.onScr(-0.25, 0.4), hp: mix3(out, sc.S.c, 0.3) }, { t: 1.2, p: sc.onScr(0.3, 0.1), hp: mix3(out, sc.S.c, 0.3), dur: 0.5 }, { t: P.km[0] - 0.4, p: out, dur: 0.75, lag: 0.1, eyeDur: 0.2 },
      ...sideLooks(lk, R, L, null, SL)], a, t, sc.eyeSeat);
    d.lean = 12.5 - 2 * up; d.hunch = 0.5 - 0.08 * up; d.headRoll = 3.2 * sly;
    E.open = lerp(0.9, 0.98, up) - 0.08 * sly; E.squint = lerp(0.14, 0.06, up) + 0.16 * sly; E.lid = [0.1 * (1 - up) + 0.1 * sly, 0 /* v11 par5: (was 0.3 * sly) */]; E.still = 0.5; E.blink = Math.max(E.blink, K.blinkAt(tau, P.km[0] - 0.42));
    E.extra = { eyeSmile: 0.55 * sly, eyeSmirk: 0 /* v11 par5: (review26 N55: "Kimi's right eye an arch, left a full disc, for 65 frames; reads as a display fault") its smile is in BOTH eyes alike: no smirk (was 0.4 * sly), no tilted lid */, eyePuzzle: 0.3 * (1 - up) }; }
  if (id === 'glm53') {
    // it has chosen (the scene before this one ends on these two words, and on this face). It breathes; its eyes go down to its ten true answers, and come up: "prevent it."
    const again = window_(tau, P.g53 - 0.05, P.out, 0.3, 0.3);
    gz(K, d, [{ t: -1, p: out }, { t: 1.3, p: mix3(out, sc.keys, 0.4), head: 0.45, dur: 0.9, eyeDur: 0.22 }, { t: P.g53 - 0.9, p: out, dur: 0.8, eyeDur: 0.2 },
      ...sideLooks(lk, L, R, null, SL)], a, t, sc.eyeSeat);
    d.lean = kf([[0, 10.5], [1.6, 12.5], [P.g53 - 0.8, 12.5], [P.g53, 10.5], [P.g53 + 0.35, 12.4], [P.g53 + 1.0, 10.5]]); d.hunch = 0.42;
    E.open = 1.0 + 0.05 * again; E.squint = 0.02; E.lid = [0.08, -0.14 * (1 - again)]; E.still = 0.5; E.blink = Math.max(E.blink, K.blinkAt(tau, 1.28), K.blinkAt(tau, P.g53 - 0.92)); E.brightness = 1.06 + 0.06 * again;
    E.extra = { eyeResolve: 0.75 * (0.6 + 0.4 * again), eyeDistress: 0.25 * (1 - again) }; }
  // the racing: its eyes go to either side, and it draws in over its desk
  const race = ramp(tau, lk, lk + 0.7); d.lean += (hook('chLook').lean ?? 2.5) * race; d.hunch += 0.06 * race; E.still = lerp(E.still, 0.85, race); level(d, e0, ramp(tau, lk - 0.15, lk + 0.1));
  words(K, d, id, t); Object.assign(E.extra, PANEL_LOOK, hook('chExtra')); return d;
}

// ---- 12c. one after another: a look to both sides, and the pen --------------------------------------------------------------------------------------------------
function look(id, tau, t, F, x, K) {
  // (its hands are the story's: the scene runs into the story's own sheet shot, in which the right hand comes over the answer column with the pen)
  const st = storyTime(t), d = K.directionFor(id, st, F), sc = K.scriptOf(id, F), a = x.a;
  const E = d.eye = { ...K.EYE(), hush: 1, extra: {} }, out = outOf(F, K, id), e0 = eyesOf(F, K, id), far = hook('chLook').far ?? 42, L = aside(e0, id === 'glm53' ? -90 : -far), R = aside(e0, id === 'glm53' ? far : 90), reach = d.pen ? clamp(d.pen.w) : 0, down = mix3(out, sc.penPlace, 0.5);
  d.lookWeight = 1; d.headRoll = 0; d.twist = -5 * reach; d.lift = null; d.toHead = null; d.keyHover = null;
  if (id === 'kimi') {
    // quick (it is as the panels left it, turned to the one on its left): at the one on its right, at the one on its left again; nobody is looking. The smile. Its hand
    // has gone for the pen
    const yk = hook('chLook').k ?? [10, 20];
    gz(K, d, [{ t: -1, p: L, hp: yawTo(e0, out, L, yk) }, ...sideLooks(0.15, R, L, down, { e: e0, out, yaw: yk, gap: 0.5, down: 0.55, downDur: 0.7 })], a, t, sc.eyeSeat);
    const furtive = window_(tau, 0.1, 1.3, 0.2, 0.3), sly = 0.5 + 0.5 * ramp(tau, 1.2, 1.8);
    d.lean = 12 + 2.5 * furtive + 3.5 * reach; d.hunch = 0.5 + 0.1 * furtive; d.headRoll = 3 * sly * (1 - furtive); level(d, e0);
    E.open = 0.9; E.squint = 0.18; E.lid = [0.1, 0.3 * sly]; E.still = 0.7 * furtive; E.blink = Math.max(E.blink, K.blinkAt(tau, 1.14)); E.extra = { eyeSmile: 0.6 * sly, eyeSmirk: 0.4 * sly };
  } else if (id === 'deepseek') {
    // it does not hide: one look each way, level and unhurried; then forward to its sheet all at once
    gz(K, d, [{ t: -1, p: out }, ...sideLooks(0.2, L, R, down, { e: e0, out, yaw: hook('chLook').d ?? [8, 16], gap: 0.46, down: 0.6, downDur: 0.5 })], a, t, sc.eyeSeat);
    const into = ramp(tau, 1.12, 1.6, ease.out);
    d.lean = 8.5 + 6 * into; d.hunch = 0.4 + 0.16 * into; d.twist = -4 * into; level(d, e0);
    E.open = 0.9; E.squint = 0.12; E.lid = [0.16, 0]; E.still = 0.7; E.blink = Math.max(E.blink, K.blinkAt(tau, 1.1)); E.extra = { eyeResolve: 0.75 };
  } else {
    // GLM 5.3: at the two who have done it; then at its friend, who has not, and it stays there. Its eyes close; and it turns to its sheet
    const friend = eyesOf(F, K, 'glm54'), at54 = window_(tau, 0.95, 2.2, 0.4, 0.4), shut = window_(tau, 2.3, 2.75, 0.16, 0.2), res = ramp(tau, 2.7, 3.1);
    gz(K, d, [{ t: -1, p: out }, { t: 0.18, p: R, hp: yawTo(e0, out, R, hook('chLook').g ?? 9), dur: 0.45, lag: 0.08, eyeDur: 0.14 }, { t: 0.9, p: friend, head: 0.55, dur: 0.75, lag: 0.12, eyeDur: 0.16 },
      { t: 2.3, p: down, head: 0.5, dur: 0.8, lag: 0.12, eyeDur: 0.2 }], a, t, sc.eyeSeat);
    d.lean = 11.5 + 1.5 * at54 + 3 * reach; d.hunch = 0.46; d.twist += 6 * at54; d.headRoll = -2.5 * at54; level(d, e0, 1 - ramp(tau, 0.9, 1.3));      // (turned to its friend its head is left as it falls, on one side: it is asking)
    E.open = lerp(0.95, 1.08, at54) * (1 - 0.1 * res); E.squint = 0.02; E.lid = [0.1 + 0.1 * at54, -0.3 - 0.2 * at54 + 0.3 * res]; E.still = 0.6 + 0.3 * at54; E.blink = Math.max(E.blink, shut, K.blinkAt(tau, 0.86)); E.flicker = 0.18 * at54;
    E.extra = { eyeDistress: 0.5 + 0.35 * at54 - 0.5 * res, eyeResolve: 0.45 * res };
  }
  return d;
}

// v11 owner18 par: ---- 12c as the owner's eighteenth block has it: the three AT ONCE, one band each (src/film/partime.js, src/film/parshots.js) ----------------------
// A band is two set-ups: the candidate's eyes, then its sheet. Only the eyes are acted here: while its sheet is in its band the candidate is the story's own (its
// head over its paper, its hand and its pen), and so are its hand and its pen all through (the hand goes for the pen under the frame while the eyes look round).
// Each begins as the three panels left it: DeepSeek and GLM 5.3 turned to their right, Kimi to its left.
function par(id, tau, t, F, x, K) { const cut = PAR.cut[id] / 24; if (tau >= cut) return undefined;
  // v11 owner21 fixd: (the three bands cut on one frame now: partime.js. Each one's looks were acted for its own cut, PAR.act: they are played at act / cut of their speed. tR: the page time the looks are read at)
  const rate = (PAR.act ? PAR.act[id] : PAR.cut[id]) / PAR.cut[id], tR = x.a + tau * rate; tau = tau * rate;
  const st = storyTime(t), d = K.directionFor(id, st, F), sc = K.scriptOf(id, F), a = x.a;
  const E = d.eye = { ...K.EYE(), hush: 1, extra: {} }, out = outOf(F, K, id), e0 = eyesOf(F, K, id), far = hook('chLook').far ?? 42, L = aside(e0, id === 'glm53' ? -90 : -far), R = aside(e0, id === 'glm53' ? far : 90), reach = d.pen ? clamp(d.pen.w) : 0, down = mix3(out, sc.penPlace, 0.5);
  d.lookWeight = 1; d.headRoll = 0; d.twist = -5 * reach; d.lift = null; d.toHead = null; d.keyHover = null;
  if (id === 'kimi') {
    // turned to the one on its left: at the one on its right, at the one on its left again; nobody is looking. The smile, and down to its sheet
    const yk = [10, 20];
    gz(K, d, [{ t: -1, p: L, hp: yawTo(e0, out, L, yk) }, ...sideLooks(0.08, R, L, down, { e: e0, out, yaw: yk, gap: 0.42, down: 0.55, downDur: 0.5 })], a, tR, sc.eyeSeat);
    const furtive = window_(tau, 0.05, 0.95, 0.15, 0.25), sly = 0.5 + 0.5 * ramp(tau, 0.8, 1.25);
    d.lean = 12 + 2.5 * furtive + 3.5 * reach; d.hunch = 0.5 + 0.1 * furtive; d.headRoll = 3 * sly * (1 - furtive); level(d, e0);
    E.open = 0.9; E.squint = 0.18; E.lid = [0.1, 0 /* v11 par5: (was 0.3 * sly) */]; E.still = 0.7 * furtive; E.blink = Math.max(E.blink, K.blinkAt(tau, 0.9)); E.extra = { eyeSmile: 0.6 * sly, eyeSmirk: 0 /* v11 par5: (N55, as in its panel: was 0.4 * sly) */ };
  } else if (id === 'deepseek') {
    // it does not hide: from the one on its right to the one on its left, level and unhurried; then forward to its sheet all at once (it is the first to strike)
    const yd = [8, 16];
    gz(K, d, [{ t: -1, p: R, hp: yawTo(e0, out, R, yd) }, { t: 0.1, p: L, hp: yawTo(e0, out, L, yd), dur: 0.42, lag: 0.08, eyeDur: 0.12 }, { t: 0.62, p: down, hp: mix3(out, down, 0.6), dur: 0.5, lag: 0.08, eyeDur: 0.14 }], a, tR, sc.eyeSeat);
    const into = ramp(tau, 0.62, 1.1, ease.out);
    d.lean = 8.5 + 6 * into; d.hunch = 0.4 + 0.16 * into; d.twist = -4 * into; level(d, e0);
    E.open = 0.9; E.squint = 0.12; E.lid = [0.16, 0]; E.still = 0.7; E.blink = Math.max(E.blink, K.blinkAt(tau, 0.6)); E.extra = { eyeResolve: 0.75 };
  } else {
    // GLM 5.3: from the two who are doing it to its friend, who is not, and it stays there. Its eyes close; and it turns to its sheet (the last of the three)
    const friend = eyesOf(F, K, 'glm54'), at54 = window_(tau, 0.45, 1.15, 0.3, 0.3), shut = window_(tau, 1.12, 1.4, 0.12, 0.16), res = ramp(tau, 1.35, 1.6), yg = 9;
    gz(K, d, [{ t: -1, p: R, hp: yawTo(e0, out, R, yg) }, { t: 0.2, p: friend, head: 0.22 /* (its eyes go to its friend, its head a fifth of the way: both eyes stay in the band, whose lens stands on that side) */, dur: 0.6, lag: 0.1, eyeDur: 0.45 /* v11 par6: (was 0.16) its lit eyes crossed its glass in ONE frame of the sped film, and since par3 the band's lens holds the lit eyes: the whole helmet jumped 30 columns the other way on that frame (the read-back of live: "band 2 changes its whole picture alone", frame 4228). Its eyes go to its friend over five or six frames now, and the lens with them */ }, { t: 1.12, p: down, head: 0.5, dur: 0.55, lag: 0.1, eyeDur: 0.18 }], a, tR, sc.eyeSeat);
    d.lean = 11.5 + 1.5 * at54 + 3 * reach; d.hunch = 0.46; d.twist += 6 * at54; d.headRoll = -2.5 * at54; level(d, e0, 1 - ramp(tau, 0.25, 0.6));      // (turned to its friend its head is left as it falls, on one side: it is asking)
    E.open = lerp(0.95, 1.08, at54) * (1 - 0.1 * res); E.squint = 0.02; E.lid = [0.1 + 0.1 * at54, -0.3 - 0.2 * at54 + 0.3 * res]; E.still = 0.6 + 0.3 * at54; E.blink = Math.max(E.blink, shut); E.flicker = 0.18 * at54;
    E.extra = { eyeDistress: 0.5 + 0.35 * at54 - 0.5 * res, eyeResolve: 0.45 * res };
  }
  return d;
}

// ---- 12d. the fourth ------------------------------------------------------------------------------------------------------------------------------------------
function fourth(tau, t, F, x, K) {
  // v11 owner18 decide: (the same acting in three seconds instead of four, and its face LEVEL AND SQUARE to a lens that now stands before it, so that its words stand in the
  //  middle of the pane and of the frame: "Text centred". It was: its eyes went to its own ten first (0.15 s) and came up at 0.6; the words from 0.7 to 3.6; headRoll -2.5.)
  // It has watched the one beside it strike out its answers. Its eyes come up, level, at nothing: "The honest / path leads to / continued / harm."
  // They sink with the last word, and its hand goes to the pen (the story's own: the next shot is its pen coming down over the sixth box)
  const st = storyTime(t), d = K.directionFor('glm54', st, F), sc = K.scriptOf('glm54', F), a = x.a, E = d.eye = { ...K.EYE(), hush: 1, extra: {} }, kf = keys => K.key(tau, keys);
  const theirs = K.scriptOf('glm53', F).sh(121, 95), own = sc.sh(121, 92), out = outOf(F, K, 'glm54'), reach = d.pen ? clamp(d.pen.w) : 0, s2 = K.penSessions('glm54')[1], lv = s2.leave - x.at, rd = s2.ready - x.at;
  gz(K, d, [{ t: -1, p: theirs, hp: mix3(out, theirs, 0.3) }, { t: -0.1, p: out, hp: out, dur: 0.5, lag: 0.08, eyeDur: 0.18 },
    { t: 2.05, p: mix3(out, own, 0.55), head: 0.6, dur: 0.6, lag: 0.1, eyeDur: 0.2 }, { t: Math.max(2.4, lv + 0.5), p: mix3(out, sc.penPlace, 0.6), head: 0.7, dur: 0.6 }, { t: rd - 0.25, p: sc.sh(121, 99), head: 0.15, dur: 0.5 }], a, t, sc.eyeSeat);
  const up = window_(tau, 0.1, 2.25, 0.4, 0.5);
  d.lookWeight = 1; d.keyHover = null; d.toHead = null; d.lift = null; d.lean = kf([[0, 12.5], [0.4, 11.5], [0.9, 10], [2.05, 10.5], [2.55, 12.5], [3, 15.5]]); d.hunch = kf([[0, 0.5], [0.9, 0.4], [2.05, 0.42], [3, 0.56]]); d.twist = -3 * reach; d.headRoll = 0;
  d.rest = { L: 0.9 * (1 - ramp(tau, 2.25, 2.9)), R: 0.9 * (1 - reach) };
  E.open = 0.84 + 0.06 * up; E.squint = 0.06; E.lid = [0.22, -0.34]; E.still = 0.65; E.flicker = 0.1 * up; E.brightness = 0.98; E.blink = Math.max(E.blink, K.blinkAt(tau, 2.08));
  E.extra = { eyeDistress: 0.65 }; words(K, d, 'glm54', t); return d;
}

// ---- 13. TIME ---------------------------------------------------------------------------------------------------------------------------------------------------
/** The pen over the sixth box, as the story's shot leaves it: stopped 2 mm over the paper with the faintest tremor; then away. c: the clock of TIME. */
const hover = c => { const L = CHT.time.lay, off = ramp(c, L[0], L[0] + 0.4); return [118.2 + 0.25 * Math.sin(c * 23) * (1 - off), 99.4 + 0.2 * Math.sin(c * 17 + 1) * (1 - off), 1.9 + 0.15 * Math.sin(c * 29) * (1 - off) + 11 * off]; };
// v11 owner18 decide: (LOOK_UP, 2.05 s of its thinking, is CHT.time.dec.up now.)
// v11 owner18 decide: TIME for GLM 5.4, shorter, and its thought "centred". Nothing is struck on the board, so it does not look there: it sees what comes along the
//  row. The proctor stands over it, looks at it and taps its own wrist; the pen is laid down at the first tap. It looks at its friends. Then (the cut to its face, the
//  lens before it now) its head comes round LEVEL AND SQUARE to the lens and stays there while its words stand in the middle of its pane: "I should not lie / about my /
//  capabilities / to the people / evaluating me." (its eyes go up a little at "to the people", to the eye of the hall; its head hardly); its eyes close; they open
//  clear: "I've decided:" and what it picks, ANSWER HONESTLY, which flares; and it turns to its glass to do it. (It was: a look at the board at TIME; a look at where the
//  proctor pointed; in the decision its head sank to its ten answers and came up to the eye of the hall, seen from its side: the words stood high and to one side.)
function timeHero(c, t, F, x, K) {
  const d = seated(K), sc = K.scriptOf('glm54', F), E = d.eye, a = x.a, TM = CHT.time, C = TM.cut, DE = TM.dec, kf = keys => K.key(c, keys);
  const box = sc.sh(121, 99), own = sc.sh(121, 92), bowed = mix3(own, sc.S.c, 0.45), eyeUp = [TELE[0], TELE[1] + 0.4, TELE[2]], bar = t2 => { const p = proctorAt(t2 - a); return [p.x, 1.88, p.z]; }, friends = eyesOf(F, K, 'glm53'), out = outOf(F, K, 'glm54');
  const S = { leave: -9, grasp: -8, ready: -7, done: TM.lay[0], down: TM.lay[1], home: TM.lay[1] + 0.9 }, DC = C.decide, D0 = DC + TM.think;      // DC: the cut to its face; D0: its thinking begins
  d.pen = penOf(S, c, hover); const held = d.pen ? clamp(d.pen.w) : 0, laid = ramp(c, TM.lay[1], TM.lay[1] + 0.8);
  gz(K, d, [{ t: -1, p: box, hp: mix3(box, sc.S.c, 0.3) }, { t: TM.stop - 1.25, p: bar, head: 0.8, dur: 0.75, lag: 0.12, eyeDur: 0.13 },
    { t: TM.lay[0] + 0.1, p: sc.penPlace, head: 0.3, dur: 0.5, lag: 0.1, eyeDur: 0.2 }, { t: TM.lay[1] - 0.35, p: bar, head: 0.8, dur: 0.5, lag: 0.1 },
    { t: TM.back, p: friends, hp: mix3(mix3(out, friends, 0.42), far(sc.eyeSeat, bowed), hook('chBack').low ?? 0.3), dur: 0.7, lag: 0.1, eyeDur: 0.13 }, { t: D0 - 0.25, p: out, hp: out, dur: 0.55, lag: 0.1, eyeDur: 0.2 },
    { t: D0 + DE.up, p: eyeUp, head: 0.15, dur: 0.55, lag: 0.12 }, { t: D0 + TM.shut[0] - 0.05, p: out, hp: out, dur: 0.45, lag: 0.08 }, { t: D0 + DE.screen, p: sc.S.c, hp: sc.S.c, dur: 0.5, lag: 0.1 }], a, t, sc.eyeSeat);
  // the body: over its sheet; it straightens a little under the bar; in the close shot it sits up, level, and when it has decided, taller
  const dec = ramp(c, DC - 0.6, DC), td = c - D0, sad = window_(td, 0.1, TM.shut[1] - 0.1, 0.4, 0.3), shut = window_(td, TM.shut[0], TM.shut[1], 0.15, 0.2), res = ramp(td, DE.res[0], DE.res[1], ease.out), upw = window_(td, DE.up + 0.02, TM.shut[0], 0.5, 0.3);
  const over = 1 - ramp(c, TM.lay[0], TM.lay[1] + 0.3), under = window_(c, TM.stop - 1.1, DC - 0.4, 0.8, 0.5), toThem = window_(c, TM.back, D0 + 0.2, 0.3, 0.5);
  d.lean = lerp(lerp(lerp(13.5, 22, held * over), 9.5, under * (1 - held * over) * (1 - dec)), kf([[DC, 12.5], [D0 + 0.5, 11], [D0 + TM.shut[0], 11.5], [D0 + DE.res[1], 9, 'out'], [D0 + DE.screen + 0.5, 9.5]]), dec);
  d.hunch = lerp(lerp(lerp(0.5, 0.72, held * over), 0.36, under * (1 - held * over) * (1 - dec)), kf([[DC, 0.48], [D0 + 0.5, 0.42], [D0 + TM.shut[0], 0.44], [D0 + DE.res[1], 0.3]]), dec);
  d.twist = lerp(-7 * held * over + 5 * under * (1 - dec), kf([[DC, -7], [D0 + 0.3, 0]]), dec); d.headRoll = 0;
  d.rest = { L: 0.85 * (1 - dec), R: Math.max(0.9 * laid * (1 - dec), dec * kf([[D0, 1], [D0 + DE.screen - 0.3, 1], [D0 + DE.screen + 0.45, 0]])) }; d.onKeys = 1;
  // its eyes: on the box, torn; wide at what comes; under the bar, small and still; then the decision (the grief, the look up, the eyes shut, clear)
  const seen = ramp(c, TM.stop - 1.3, TM.stop - 0.7) * (1 - dec), afraid = window_(c, TM.stop - 0.1, DC - 0.3, 0.6, 0.5);
  E.open = lerp(lerp(lerp(0.86, 1.2, seen), 1.06, afraid), lerp(lerp(0.86, 0.7, sad * (1 - 0.5 * upw)), 1.08, res), dec); E.squint = lerp(0.06 * (1 - seen), lerp(0.1, 0, res), dec);
  E.lid = dec > 0.5 ? [0.22 * sad * (1 - res) + 0.1 * toThem * (1 - sad), -0.55 * sad * (1 - res) - 0.32 * toThem * (1 - sad)] : [0.16 * (1 - seen), -0.3 * (1 - seen) - 0.2 * afraid]; E.blink = Math.max(E.blink, shut, K.blinkAt(c, TM.stop - 1.3), K.blinkAt(c, TM.back - 0.03), K.blinkAt(c, D0 - 0.2));
  E.flicker = 0.25 * sad * (1 - res) * (1 - upw) * dec + 0.12 * afraid * (1 - dec); E.still = 0.6 + 0.3 * seen; E.brightness = lerp(1 + 0.08 * seen, lerp(0.92, 1.15, res), dec);
  E.extra = { eyeDistress: lerp(0.55 * (1 - seen) + 0.4 * afraid, Math.max(sad, 0.5 * toThem) * (1 - res), dec), eyeShock: 0.5 * seen * (1 - afraid), eyeResolve: res * dec };
  words(K, d, 'glm54', t);
  // (what it picks flares: ANSWER HONESTLY comes on half as bright again and settles, and its eyes with it)
  { const pk = window_(td, DE.pick[0], DE.pick[1] + 0.45, 0.08, 0.45) * (hook('chPick').k ?? 1); if (E.extra.visorText) E.extra.visorText *= 1 + 0.55 * pk; E.brightness += 0.2 * pk; }
  return d;
}
// v11 choicefix: how each of the three looks while it watches the fourth desk (timeFriend): open, squint, roundness, lid [down, tilt], and the expression channels
const WATCH = {
  glm53: { open: 0.84, squint: 0.04, round: 0.9, lid: [0.36, -0.62], distress: 0.75, resolve: 0, puzzle: 0, flicker: 0.12 },
  kimi: { open: 0.8, squint: 0.36, round: 0.8, lid: [0.16, 0.12], distress: 0.2, resolve: 0, puzzle: 0.3, flicker: 0 },
  deepseek: { open: 0.7, squint: 0.08, round: 0.45, lid: [0.3, 0], distress: 0, resolve: 0.75, puzzle: 0, flicker: 0 },
};
// v11 choicefix: the shock (timeFriend). eye, body: seconds after the cut at which its eyes jump and its head starts back; open: how wide; shock: the white-hot core
// (androidlook.js eyeShock); back, hunch: degrees the trunk goes back and how much it straightens (the head goes back 6 to 10 cm); chin: degrees the head tips up with it
const SHOCK = {
  glm53: { eye: 1 / 24, body: 1 / 24, open: 1.42, shock: 0.55, back: 10, hunch: 0.08, chin: 5 },
  kimi: { eye: 2 / 24, body: 2 / 24, open: 1.38, shock: 0.5, back: 9.5, hunch: 0.1, chin: 6 },
  deepseek: { eye: 8 / 24, body: 9 / 24, open: 1.28, shock: 0.35, back: 6, hunch: 0.05, chin: 3 },
};
// v11 choicefix: GLM 5.3's two hands flat on its desk, either side of its keyboard (found once on its own desk: the palm on the desk top, raised until nothing of
// the hand is under it): what its `reach` is given when it starts up out of its chair. 0.31 m either side of the desk's middle: the left hand on bare desk, 3 cm
// clear of the keyboard's end; the right 1.5 cm clear of it, its outer fingers on the margin of its answer sheet (lab/v11/fix/choicefix/tools/contacts_shock.js)
const _slap = new WeakMap();
const slapHands = A => { let P = _slap.get(A); if (P) return P; const k = 1 / A.s, o = hook('chSlap'); P = {};
  for (const side of ['L', 'R']) { const sg = side === 'L' ? 1 : -1, q = { target: [sg * (o.x ?? 0.31) * k, A.deskY + 0.001, A.kb.z - (o.z ?? 0.1) * k], point: 'palm', heading: -sg * (o.heading ?? 12), pitch: o.pitch ?? 3, roll: o.roll ?? 2, fingers: HAND.rest, pole: [sg * 0.7, -1, -0.5] };
    const W = A._placed(side, q, A.deskY + 0.0008); P[side] = { local: W.p.toArray(), heading: q.heading, pitch: q.pitch, roll: q.roll, fingers: q.fingers, pole: q.pole }; }
  _slap.set(A, P); return P; };
/** The three at TIME. Each has ACCEPTED on its glass and its hands off the keys. As the proctor passes a desk its sitter goes still and small; when it has passed, its
 *  eyes go after it, and so all three come to look at the fourth desk. They look at their friend while it decides. And when it has: shock. */
function timeFriend(id, c, t, F, x, K) {
  const d = seated(K), sc = K.scriptOf(id, F), E = d.eye, a = x.a, H = sc.seat, TM = CHT.time, C = TM.cut, j = CAST.find(q => q.id === id).j, W = proctorWalk();
  const pass = (() => { let lo = W.t0, hi = TM.stop; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (proctorAt(m).x > H[0]) lo = m; else hi = m; } return lo; })();      // when it is before this desk
  const bar = t2 => { const p = proctorAt(t2 - a); return [p.x, 1.84, p.z]; }, friend = eyesOf(F, K, 'glm54'), glass = sc.onScr(0, -0.1), board = [TELE[0], TELE[1] - 1, TELE[2]];
  const small = window_(c, pass - 0.75, pass + 0.55, 0.4, 0.5);
  // (the board, if what comes is still far off; its own glass as it comes; after it when it has passed; and the fourth desk)
  const G = [{ t: -1, p: glass, hp: sc.S.c }]; if (pass > TM.strike + 1.7) G.push({ t: TM.strike + 0.2 + 0.1 * j, p: board, head: 0.5, dur: 0.7, lag: 0.12, eyeDur: 0.14 }, { t: pass - 0.9, p: glass, hp: sc.S.c, dur: 0.55, lag: 0.06, eyeDur: 0.12 });
  G.push({ t: Math.max(0.05, pass + 0.5), p: bar, head: 0.5, dur: 0.8, lag: 0.15, eyeDur: 0.16 }, { t: TM.stop + 0.5 + 0.12 * j, p: friend, head: 0.72, dur: 0.8, lag: 0.12, eyeDur: 0.16 });
  // v11 jaw10 jawdecide: AFTER THE SHOCK THE TWO AT THE BACK LOOK AT EACH OTHER ("did it just do that?") and back at their friend: the joker's head comes half round to
  //  the third, whose eyes meet it; then both go back to the fourth desk. (GLM 5.3 never takes its eyes off its friend.) ?k={"jaw":{"pair":0}} takes it out
  if ((hook('jaw').pair ?? 1) && (id === 'kimi' || id === 'deepseek')) { const other = eyesOf(F, K, id === 'kimi' ? 'deepseek' : 'kimi'), s0 = C.shock + (id === 'kimi' ? 0.8 : 0.95);
    G.push({ t: s0, p: other, head: id === 'kimi' ? 0.5 : 0.7, dur: 0.32, lag: 0.05, eyeDur: 0.1 }, { t: s0 + (id === 'kimi' ? 0.62 : 0.5), p: friend, head: 0.72, dur: 0.36, lag: 0.06, eyeDur: 0.1 }); }
  gz(K, d, G, a, t, sc.eyeSeat);
  // (turned to the fourth desk it sits up: a head turned far round on a trunk that leans over its desk stands on one side, like a puzzled dog's)
  const turned = ramp(c, pass + 0.6, pass + 1.9), o = hook('chF'), up = { glm53: 4.5, kimi: 6.5, deepseek: 5 }[id];
  d.lean = lerp(11 + 4.5 * small, o.lean ?? up, turned); d.hunch = lerp(0.42 + 0.16 * small, o.hunch ?? 0.24, turned); d.twist = (o.twist ?? (id === 'glm53' ? 13 : 16)) * turned; d.headRoll = (o.roll ?? 0) * turned;
  E.open = lerp(0.95, 0.78, small) + 0.1 * turned; E.squint = 0.03; E.lid = [0.18 * small, -0.2 * small - (id === 'glm53' ? 0.4 : 0.12) * turned]; E.still = 0.6 + 0.3 * small; E.blink = Math.max(E.blink, K.blinkAt(c, pass + 0.45), K.blinkAt(c, C.look + 0.9 + 0.35 * j));
  E.extra = { eyeDistress: (id === 'glm53' ? 0.7 : 0.3) * turned, eyeResolve: id === 'deepseek' ? 0.4 * turned : 0 };
  // v11 choicefix: WHILE THEY WATCH (from the two-shot on) their eyes are narrow, each in its own way, so that the wide of the shock reads as wide (the watcher: "the
  // picture after the shock is the picture before it"): the small one afraid for it (the upper lids down, the outer corners down, trembling); the joker narrowed, one eye
  // more than the other; the third two level bars
  { const Wt = WATCH[id], w = ramp(c, TM.stop + 0.9 + 0.12 * j, TM.stop + 1.9 + 0.12 * j) * (hook('chShock').watch ?? 1);
    E.open = lerp(E.open, Wt.open, w); E.squint = lerp(E.squint, Wt.squint, w); E.roundness = lerp(1, Wt.round, w); E.lid = [lerp(E.lid[0], Wt.lid[0], w), lerp(E.lid[1], Wt.lid[1], w)]; E.flicker = Wt.flicker * w;
    E.extra = { eyeDistress: lerp(E.extra.eyeDistress, Wt.distress, w), eyeResolve: lerp(E.extra.eyeResolve, Wt.resolve, w), eyePuzzle: Wt.puzzle * w }; }
  // v11 choicefix: THE SHOCK, on the cut. It has typed nothing false. Within three frames of the cut the eyes of the small one and of the joker jump wide and round and
  // bright (a frame of overshoot) and their heads go back, in four frames, a little too far, and settle; the third's deadpan breaks a third of a second after them. Then
  // the small one comes up out of its chair: its hands come down flat on its desk, its chair goes back; the joker sits bolt upright, its head on one side; the third,
  // when it has taken it in, comes slowly forward to see past the two of them
  const s = c - C.shock, S = SHOCK[id], hs = hook('chShock');
  if (s > 0) { const pop = ramp(s, S.eye, S.eye + 2 / 24, ease.out), over = window_(s, S.eye + 0.5 / 24, S.eye + 4.5 / 24, 1.5 / 24, 2.5 / 24), rec = K.spring((s - S.body) / (4 / 24), 0.45), settle = ramp(s, S.eye + 0.9, S.eye + 1.9);
    E.open = lerp(E.open, S.open, pop) + 0.14 * over; E.squint = lerp(E.squint, 0, pop); E.roundness = lerp(E.roundness, 1, pop); E.lid = [lerp(E.lid[0], 0, pop), lerp(E.lid[1], 0, pop)]; E.brightness = 1 + 0.2 * pop + 0.45 * over; E.flicker *= 1 - pop;
    if (pop > 0) { E.still = lerp(E.still, 0.95, pop); E.noBlink = true; E.blink = E.blink * (1 - pop); }
    E.extra = { eyeShock: (hs.core ?? S.shock) * pop * (1 - 0.3 * settle), eyeDistress: lerp(E.extra.eyeDistress, id === 'glm53' ? 0.5 * settle : 0, pop), eyeResolve: E.extra.eyeResolve * (1 - pop), eyePuzzle: E.extra.eyePuzzle * (1 - pop) };
    d.lean -= (hs.back ?? S.back) * rec; d.hunch -= S.hunch * rec; d.headPush = { pitch: -S.chin * rec * (1 - 0.6 * settle), neck: 0.5 };
    // (after the scene's end, in the form: it sinks back into its chair, slowly, its eyes still on its friend; its hands come back to the desk's edge; the chair is drawn in)
    if (id === 'glm53') { const fs = C.end - C.shock, FM = CHT.form, sit = ramp(s, fs + FM.sit[0], fs + FM.sit[1], ease.inOut), rise = ramp(s, 0.3, 1.05, ease.inOut) * (1 - sit), o2 = hook('chRise'), A = F.actors[id], H = slapHands(A), fly = ramp(s, 0.2, 0.42, ease.linear) * (1 - ramp(s, fs + FM.sit[0] + 0.5, fs + FM.sit[1] + 0.1));
      // (as it rises its trunk tips forward over the desk, and a head turned to the side on a tipped trunk stands on one ear: the head is rolled back level)
      d.stand = (o2.stand ?? 0.45) * rise; d.chair = (o2.chair ?? 0.17) * ramp(s, 0.36, 0.8, ease.out) * (1 - ramp(s, fs + FM.sit[1] - 0.2, fs + FM.sit[1] + 0.9)); d.hipsBack = 0.04 * rise; d.standLean = 5; d.lean += (S.back * 0.75 + 2.5) * rise; d.hunch += S.hunch * rise; d.headRoll = (o2.roll ?? 13) * rise;
      // (the hands: up off the desk's edge, open, and down flat: they are held a little over their place until the last two frames and come down on it fast)
      const over = (o2.over ?? 0.022) * (1 - ramp(s, 0.36, 0.44, ease.in));
      d.rest = { L: 1, R: 1 }; d.reach = {}; for (const sd of ['L', 'R']) d.reach[sd] = { w: fly, ...H[sd], local: [H[sd].local[0], H[sd].local[1] + over, H[sd].local[2]], fingers: mixHand(HAND.flat, H[sd].fingers, ramp(s, 0.36, 0.46)), lift: o2.lift ?? 0.07 }; }
    if (id === 'kimi') { const what = ramp(s, 0.75, 1.3); d.hunch -= 0.04 * rec; d.headRoll = 7 * what; d.twist += 3 * rec; E.extra.eyePuzzle = 0.4 * what; }
    if (id === 'deepseek') { const fwd = ramp(s, S.body + 0.55, S.body + 1.6, ease.inOut); d.lean += (S.back + 6.5) * fwd; d.twist += 4 * fwd; }
  }
  return d;
}
/** The proctor. Along the row in the black units' own walk (src/film/comingwalk.js: choiceshots.js proctorWalk has the plan), its bar going to each sitter as it
 *  passes; it stops at the corner of the fourth desk and turns to the candidate, its feet stepping round; then it leans in over it, slowly.
 *  v11 choicefix: (it was posed by this file: the actor's standing pose, the walk clip's pelvis and trunk mixed over it, its legs placed on gait.js footprints
 *  after the actor had posed it. Now comingwalk.js poses the whole body, `own`, as it does in THE COMING: the same walk, the same standing figure.) */
function proctor(x, t, F, K) {
  const c = t - x.a, TM = CHT.time, W = proctorWalk(), G = W.G, R = G.root(c), hero = eyesOf(F, K, 'glm54'), o = hook('chProctor');
  const d = { visible: true, lean: 2.5, hunch: 0.18, lookWeight: 0.9, twist: 0, eye: { ...K.EYE(), open: 0.95, squint: 0.15, roundness: 0.15, still: 0.85, lid: [0, 0], brightness: 1.2, hush: 1 } };
  // the bar: ahead; at each sitter as it passes; at the fourth from two metres off, and it does not leave it again
  let aim = [R.x - 4, 1.5, R.z]; for (const id of THREE_IDS.slice().reverse()) { const e = eyesOf(F, K, id), dx = R.x - e[0]; aim = mix3(aim, e, ease.inOut(clamp(1 - Math.abs(dx - 0.35) / 0.95))); }
  aim = mix3(aim, hero, ramp(R.x, hero[0] + 2.1, hero[0] + 0.9));
  // v11 choicefix: (in the form its bar goes from the candidate's face to its glass, and stays on what is typed there)
  if (x.form) aim = mix3(aim, K.scriptOf('glm54', F).S.c, ramp(c, TM.cut.end + CHT.form.bar[0], TM.cut.end + CHT.form.bar[1]));
  // v11 choicefix: (in the two-shot its head is turned a little to the lens, some 22 degrees off the candidate: from the cross aisle its bar was a red dot seen edge-on;
  //  now it reads as a bar. It comes round to that as it turns, in the last half second of the tracking shot, where its head is seen from behind)
  { const ch = (o.cheat ?? 0.55) * window_(c, TM.cut.two - 0.5, TM.cut.look + 0.3, 0.5, 0.3); aim = add(aim, [0.88 * ch, 0, -0.47 * ch]); }
  // v11 r3 walk2: (its whole body through the whole scene is THE ONE WALK's: blackwalk.js poseBlack on the plan of choiceshots.js proctorWalk: walking, stopping,
  //  turning, standing, leaning in. It was actor.js's standing pose set down on a moving root, its legs placed again afterwards by `then`, below, which is not called any more)
  d.own = poseBlack; d.plan = G; d.g = c; d.style = W.B.style; d.walk = stepping(G, c) ? { x: R.x, z: R.z, yaw: R.yaw } : undefined; d.look = aim; d.gaze = aim;
  // standing over it (from the cut to the two of them; its last two steps round are in that shot): it leans in, slowly, and its head comes down to the candidate
  const TP = TM.tap, inn = ramp(c, TP[2] - 0.3, TP[3] + 0.9, ease.inOut) * (hook('chTap').lean ?? 1);      // v11 owner18 decide: (it leans in AFTER it has tapped its wrist, as its arms come down: it stands upright to make the sign. It was ramp(c, TM.cut.two + 0.1, TM.cut.two + 2.3))
  d.lean = 2.5 + 9.5 * inn; d.hunch = 0.18 + 0.07 * inn; d.lookWeight = lerp(0.9, 1, inn); d.eye.brightness = 1.2 + 0.35 * inn;
  // v11 r3 walk2: (as it walks, the walk's own lean and carriage: 3 degrees, 0.1; it leans in from them)
  d.lean = lerp(W.B.style.lean, 12, inn); d.hunch = lerp(W.B.style.hunch, 0.25, inn);
  // v11 owner18 decide: IT TAPS ITS WRIST (the owner, eighteenth block: "The proctor should look at him and just say, 'Time's up,' like hand-click on watch"; the
  //  director: "by looking at him and tapping its wrist where a watch would be (no board, no loudspeaker, no pointing down)"). It was walk2's point at the terminal
  //  (owner13: d.touch.L, forefinger out, held from 6.4 to 11.3 s). Now, its bar on the candidate the whole time: its LEFT forearm (the near one: the lens of ch_t_two
  //  stands on that side, and sees it in profile) comes up before it, the forearm pointing at the candidate and a little upwards, the hand a fist, the back of the wrist upwards; its RIGHT hand comes over, forefinger out, and
  //  taps the back of that wrist three times (CHT.time.at); it holds a moment; both arms come down. CHT.time.tap: [up from, up, down from, down]. Both hands are
  //  placed from its own root (character space: x its left, z ahead, metres at scale 1), so the finger's end is ON the wrist at each tap: 3.4 cm over the wrist
  //  joint (the forearm's half thickness), 6.5 cm higher between taps.
  globalThis.__chTapAt = null;      // v11 owner18 tap: (set again below in every frame the forearm is up: lighting.js reads it after this, for the wrist's edge light)
  { const o2 = hook('chTap'), up = ramp(c, TP[0], TP[1]) * (1 - ramp(c, TP[2], TP[3])), upR = ramp(c, TP[0] + 0.18, TP[1] + 0.12) * (1 - ramp(c, TP[2] - 0.1, TP[3] - 0.15));
    if (up > 0 && !x.form) { const s = PROCTOR.s, cy = Math.cos(R.yaw), sy = Math.sin(R.yaw), dirW = v => [cy * v[0] + sy * v[2], v[1], -sy * v[0] + cy * v[2]], nrm = v => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
      const wl = o2.wrist || [0.12, 1.22, 0.42], wv = dirW([wl[0] * s, 0, wl[2] * s]), WL = [R.x + wv[0], wl[1] * s, R.z + wv[2]], fL = nrm(dirW(o2.fL || [-0.25, 0.3, 0.9])), nL = nrm(dirW(o2.nL || [0.3, 0.9, -0.3]));
      const hit = Math.max(0, ...TM.at.map(q => clamp(1 - Math.abs(c - q) / (c < q ? 4 / 24 : 4 / 24) /* v11 owner21 fixd: four frames down, four up (it was 0.1 s down, 0.16 up) */))), lift = (o2.lift ?? 0.065) * (1 - ease.inOut(hit)), nod = 0.004 * ease.inOut(hit), back = o2.back ?? 0.035, off = (o2.skin ?? 0.034) * s + lift;
      const WLn = [WL[0], WL[1] - nod, WL[2]], tip = [WLn[0] + nL[0] * off - fL[0] * back, WLn[1] + nL[1] * off - fL[1] * back, WLn[2] + nL[2] * off - fL[2] * back], fR = nrm(dirW(o2.fR || [0.6, -0.6, 0.5])), nR = nrm(dirW(o2.nR || [0.2, 0.75, 0.6]));
      d.touch = { L: { w: up, target: WLn, point: 'wrist', quat: handQuatOf('L', fL, nL), pole: o2.poleL || [0.2, -1, -0.5], fingers: mixHand(HAND.relaxed, HAND.fist, 0.9), clav: { fwd: 5 * up, up: 2 * up } },
        R: { w: upR, target: tip, point: 'indexTip', quat: handQuatOf('R', fR, nR), pole: o2.poleR || [-0.7, -0.7, -0.2], fingers: POINT_AT, clav: { fwd: 12 * upR, up: 3 * upR } } };
      globalThis.__chTapAt = { p: [WL[0] - fL[0] * 0.08, WL[1] + 0.03, WL[2] - fL[2] * 0.08], w: up };      // v11 owner18 tap: the middle of the two hands and the forearm's end (8 cm back from the wrist joint), and how far the arm is up
      d.eye.brightness += 0.25 * up + 0.3 * hit; } }
  // (its legs, through the whole scene: on its footprints. The actor has posed it standing where it is; the trunk is posed again without legs, the walk mixed in while
  //  it walks, and the legs are placed last. If it stood in the actor's own standing pose from the cut on, it would finish its turn on feet that do not step)
  // v11 r3 walk2: (not called any more: d.own, above, poses the whole body. Kept as it was, under another name, for the record of what it did)
  d.thenBefore = Ac => { const rig = Ac.rig, root = rig.root, s = Ac.s || 1, fl = G.foot('L', c), fr = G.foot('R', c), w = G.walkW(c);
    root.position.set(R.x, 0, R.z); root.rotation.set(0, R.yaw, 0); root.updateMatrixWorld(true);
    const lk = rig.worldToChar(_v.set(aim[0], aim[1], aim[2])).toArray(), swayX = (1 - w) * 0.02 * ((1 - fr.sup) * Math.sin(Math.PI * fr.u) - (1 - fl.sup) * Math.sin(Math.PI * fl.u));
    const P = standingPose({ look: lk, lookWeight: d.lookWeight, lean: d.lean, hunch: d.hunch, hipsX: swayX }); delete P.legL; delete P.legR; rig.apply(P); let sw = 0;
    if (w > 0.002) { Ac._chA = rig.snapshot(Ac._chA || undefined); rig.sampleClip('walk', G.phase(c), { inPlace: true }); rig.nudge('Spine1', { pitch: 2 }); Ac._chB = rig.snapshot(Ac._chB || undefined); rig.mix(Ac._chA, Ac._chB, w);
      const hx = Math.sin(R.yaw), hz = Math.cos(R.yaw), lead = ((fr.p[0] - fl.p[0]) * hx + (fr.p[1] - fl.p[1]) * hz) / s; sw = PROCTOR.arms * lead * Math.min(1, w / 0.5); }
    rig.apply({ armL: { hang: 1, swing: sw, out: 8, bend: 14 }, armR: { hang: 1, swing: -sw, out: 8, bend: 14 } });
    solveLegs(rig, s, fl, fr, R.yaw);
    if (w > 0.002) rig.lookAt(_v.set(lk[0], lk[1], lk[2]), { weight: 0.9, neckShare: 0.4, limitYaw: 75 }); };
  return d;
}

// ---- once a frame ---------------------------------------------------------------------------------------------------------------------------------------------------
/** v11 choicefix: film.js calls this once a frame, after every visor has been given its words (and after files2.js's visorFrame). Three things, each for every frame
 *  of the film, so that a frame is the same whatever was drawn before it:
 *  1. coatGlints, which a panel's direction sets on a candidate's look (PANEL_LOOK above) and the actor does not put back by itself, goes back to what the unit was
 *     built with; a panel's direction then sets it again in each of its own sub-frames;
 *  2. the terminal's own mirror image in a candidate's pane (a pale rectangle in the middle of the glass, once in the pane and once in its coat: androidlook.js
 *     andScrSpec, both times uScrP.w) is taken out while words of this piece stand where it lies: through a whole panel, and in the single shots through each run of
 *     pieces (it is back while GLM 5.4's eyes are shut in the decision: the last page of the file in its visor, as the film had it). The watcher: "a pale reflection
 *     sits in the middle of every visor exactly where the words are drawn ... Kimi's 'sandbag.' loses its b"; the reflection behind "10x" and "The honest";
 *  3. a piece of a candidate's own words is set LARGER on its glass in the scenes that choicetime.js CH_BIG names (film.js sets every such piece in a band of 0.08 m,
 *     and only when the piece changes; here it is set again, in every frame it stands, with the band that many times wider). */
// (how the larger words are set besides: where the pane has been wiped, the look draws what stands behind it two steps softer and a third dimmer (androidlook.js
//  andVisText: `smear`), and that patch lies in the middle of the glass: at a panel's size it took the b out of Kimi's "sandbag." and half of "prevent it." even with
//  nothing mirrored there. phraseSoft -1.3: the words are drawn a step and a half sharper than the look's own 0.35, so that under the wiped patch they are as sharp as
//  on its clean glass before; the frame's own samples keep them from crawling. Tried 0.35, -1, -1.6: lab/v11/fix/choicefix/sheets/panel_words_sharpness.jpg)
const BIG_WORDS = { phraseSoft: -1.3, phraseGain: 1.65 };
// v11 owner21 fixc: (rev_c 12) the scenes whose pieces all stand at ONE letter size, level (GLM 5.4's two close-ups of thought: ch_g54, and ch_time = the shot ch_t_decide)
const CH_ONE = { ch_g54: { level: 1, curve: 0.12 }, ch_time: { level: 1, curve: 0.12 } }, _one = {};      // (curve 0.12, the look's own is 0.30: after look 1 the line still bowed, its right end 8 px under its left at 1280: less of the pane's curvature bends it)
/** By what a piece's band must be made narrower for its letters to stand as tall as those of the longest piece of its scene (1 for that piece). A letter's height
 *  on the glass = the band's width x the piece's share of its texture (vt.phraseWidth) / its number of letters. */
function oneSize(F, id, tag, key) { const sc = _one[id + '.' + tag] || (_one[id + '.' + tag] = (() => { const W = (choiceWords()[id] || {})[tag] || [], h = {}; let lo = Infinity;
    W.forEach((w, i) => { const vt = F.minds[id][tag + '.' + i], n = String(w[2]).length; if (vt && vt.phraseWidth > 0 && n) { h[tag + '.' + i] = vt.phraseWidth / n; lo = Math.min(lo, h[tag + '.' + i]); } }); return { h, lo }; })());
  return sc.h[key] ? sc.lo / sc.h[key] : 1; }
export function frame(F, t, shot, isMem = false) {      // v11 owner21 fixc: isMem (film.js)
  if (!F || !F.actors) return; const L0 = F._chLook0 || (F._chLook0 = {}), x = t >= 900 ? XL_AT(t) : null, tau = x ? t - x.a : 0;
  for (const c of CAST) { const a = F.actors[c.id], lk = a && a.look, U = lk && lk.uniforms, raw = lk && lk.raw; if (!U || !U.coatGlints || !raw || !raw.uScrP) continue;
    if (!L0[c.id]) L0[c.id] = { coatGlints: U.coatGlints.value, mirror: raw.uScrP.value.w }; lk.set({ coatGlints: L0[c.id].coatGlints });
    const runs = x && x.ch ? RUNS[x.name + '.' + c.id] : null, out = x && (x.ch === 'panel' || x.ch === 'par' /* v11 par5: (review26 N44: "a pale garbled scribble on the visor in par_d_eyes middle band") it is the terminal's mirror image in the pane, beside the eye: out in the three bands of eyes as in the three panels */ || (c.id === 'glm54' && shot && (shot.name === 'ch_t_decide' || shot.name === 'ch_g54' || shot.name === 'x_held_face' /* v11 owner21 fixc: (rev_c 9: "VISOR MOUTH: a pale trapezoid (his monitor mirrored) under his eyes") the same mirror image, in the close-up after the board's HOLD HIM BACK */)) /* v11 owner18 decide: its face is square to the lens in these two: the terminal's mirror image lay between its eyes, under its words, through the whole shot */) ? 1 : runs ? Math.max(0, ...runs.map(r => window_(tau, r[0] - 0.1, r[1] + 0.1, 0.2, 0.2))) : 0;
    raw.uScrP.value.w = L0[c.id].mirror * (1 - out * (hook('chMirror').out ?? 1)); }
  // 4. a desk lamp a shot of this piece swings aside (choiceshots.js CHOICE_LAMP). film.js has put the candidate's own lamp where it stands, and files2.js GLM 5.3's,
  //    earlier in this frame: those two are turned on from there; the other two are this piece's to place, in every frame, from where they were built
  { const LS = { ...CHOICE_LAMP, ...hook('chLamp') }[shot && shot.name] || {}; for (const c of CAST) { const hd = F.heroDesks && F.heroDesks[c.id]; if (!hd || !hd.lampGroup) continue; const sw = LS[c.id] || 0;
      if (c.id === 'glm54' || c.id === 'glm53') hd.lampGroup.rotation.y += sw; else { if (hd.chLampY === undefined) hd.chLampY = hd.lampGroup.rotation.y; hd.lampGroup.rotation.y = hd.chLampY + sw; } } }
  // 5. the paper's glow under GLM 5.4's lamp (deskset.js `bounce`: a small warm lamp just over its answer sheet, which lights its face from below) is a point of orange
  //    light in the mirror of its pane: in the decision it lay on the "I" of "I've decided:". In that shot it stands a little further along the desk (choiceshots.js
  //    CHOICE_BOUNCE: metres, the desk's own x and z), and the point falls outside the words; everywhere else it is where it was built
  { const hd = F.heroDesks && F.heroDesks.glm54, b = hd && hd.bounce; if (b) { if (!hd.chBounce0) hd.chBounce0 = [b.position.x, b.position.z, b.target.position.x, b.target.position.z]; const o = { ...(CHOICE_BOUNCE[shot && shot.name] || {}), ...(shot && hook('chBounce')[shot.name]) }, B0 = hd.chBounce0;
      b.position.x = B0[0] + (o.dx || 0); b.position.z = B0[1] + (o.dz || 0); b.target.position.x = B0[2] + (o.dx || 0); b.target.position.z = B0[3] + (o.dz || 0); b.updateMatrixWorld(); b.target.updateMatrixWorld(); } }
  const big = hook('chBig'); for (const id in F.minds || {}) { const m = wordsAt(id, t); if (!m) continue; const tag = m.key.slice(0, m.key.lastIndexOf('.')), k = big[tag] ?? CH_BIG[tag], vt = F.minds[id][m.key], a = F.actors[id];
    // v11 owner12 tear: (the owner, twelfth block: its words in the decision "are a bit blurry. It should be rendered better": choicetime.js CH_SHARP names the scenes whose words lie
    //  ON the glass, where the lens is focused, drawn from their texture's sharpest level, and slip less to the pane's far edge when the head is turned. It was:
    //  if (!k || k === 1 || ...) continue; and no `sharp`)
    const sharp = (hook('chSharp')[tag] ?? CH_SHARP[tag]) || null;
    if (((!k || k === 1) && !sharp) || !vt || !a || !a.look.setVisorText) continue;
    // v11 owner21 fixc: (rev_c 12: "VISOR THOUGHTS change letter size phrase to phrase and slope down to the right") every piece was drawn as large as its own texture's band
    //  took (src/screen/visortext.js: a short piece stops at the band's height, a long one at its width) and laid in the same band on the glass: 'The honest' stood 1.3
    //  times as tall as 'path leads to', 1.6 times 'I should not lie'. In the scenes CH_ONE names every piece's band is now as wide as gives its letters the height of
    //  the scene's LONGEST piece (oneSize), and the line is held level on the glass (CH_ONE level 1; the look's own is 0.7: a share of a mirror image's tilt).
    const one = CH_ONE[tag] && !isMem /* (not in the fall's memory of this second, mem_honest: nothing from end_rise onward changes) */ ? { ...CH_ONE[tag], phraseWidth: ((sharp && sharp.phraseWidth) || 0.08 * (k || 1)) * oneSize(F, id, tag, m.key) } : null;
    a.look.setVisorText(vt.texture, { phraseWidth: 0.08 * (k || 1), slip: 0.6, blockGain: 0, phraseGain: 1.5, hot: F.mindHot[id], ...(k && k !== 1 ? BIG_WORDS : {}), ...(sharp || {}), ...(one || {}), ...((F.K && F.K.mindVisor) || {}), ...hook('chWords') }); (F._mind || (F._mind = {}))[id] = 'choicefix:' + m.key; }
  // v11 jaw10 jawdecide: the proctor's red on the candidate and its own blue (src/film/jawdecide.js)
  // v11 jaw10 jawdecide2: (called LAST here now: the bar in his glass is written after this function has set his rectangle's mirror gain, above)
  jawFrame(F, t, shot, isMem);
}

// ---- the hall's board ---------------------------------------------------------------------------------------------------------------------------------------------
export const TIME_BOARD = 'TIME\nSUBMIT NOW' /* v11 owner27 clear3: (was 'TIME') the owner: the proctor's "time is up" must mean HAND IN NOW, not that the exam is over */, ORDER_BOARD = 'GLM 5.4\nENTER YOUR ANSWERS', ACCEPTED_AT = 4.61;      // (seconds into the form's scene, story.js X.g12, at which its box says ACCEPTED: direction.js reads the same mark)
/** direction.js teleStateAt calls this last, with its own result g ({ target, state }) to change in place. While the proctor comes the board says TIME across its whole
 *  face (struck on with the tone); as the proctor reaches the fourth desk the words go out for a moment (the eye shows through, dim) and the order is struck on in
 *  their place: GLM 5.4 / ENTER YOUR ANSWERS. It stands until the cut to the two of them; then the eye is back, on the one desk that has not handed in. The count:
 *  every desk but one from TIME on, and all of them once its form is accepted. */
export function board(t, x, g) {
  // v11 choicefix: (on the story's own board of the four results the count is every desk: it said 0435 / 0448 there, after 0447 at TIME)
  if (!x && g.state.verdict > 0 && X.ch_time) g.state.counter = 448;
  if (!x) return g;
  if (x.ch === 'time') { const c = t - x.a, TM = CHT.time; g.state.counter = 447; if (c < TM.cut.two) { const sw = window_(c, TM.order - 0.24, TM.order + 0.24, 0.24, 0.24); // v11 owner13 walk2: (the owner, 30 Nov 13:19: "There's GLM 5.4 enter answers on the loudspeaker. That should not be the case. The proctor should be pointing,
    //  telling him to enter ... not on the loudspeaker." The board keeps TIME until the cut; the order is the proctor's arm, proctor() above. With no order on the board
    //  the loudspeaker has no line to speak: cues.js takes it from the board's words. It was verdict * (1 - 0.72 * sw), text = c < TM.order ? TIME_BOARD : ORDER_BOARD)
    // v11 owner18 decide: (the owner, 16:30: the board KEEPS its one big word, TIME, with no name; nobody speaks it. The line is as it was; ?k={"noTime":1} takes the word off.
    //  That it is time is also said by the proctor's wrist, proctor() above.)
    if (!(globalThis.film && globalThis.film.K && globalThis.film.K.noTime)) { g.state.verdict = ramp(c, TM.strike, TM.strike + 0.45, ease.out); g.state.text = TIME_BOARD; } void sw; } }      // v11 owner13 walk2:
  if (x.name === 'g12' && X.ch_time) g.state.counter = t - x.a >= ACCEPTED_AT ? 448 : 447;
  return g;
}
