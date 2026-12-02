// v11 owner17 reach: remain.js: REMAIN SEATED. The scene `remain` (story.js X.remain), which takes the place of THE COMING and of the blow in the cut.
// The owner, 30 Nov 14:49 (refs/owner_notes_29nov/NOTES.md, SEVENTEENTH BLOCK): "We're going to remove the entire gag about the proctor moving, punching him, and
//   making him sit down. He's just going to raise his hand, and then when he gets no reaction, he's going to stand up. The Eye is going to look at him, stare with
//   indignation, and say, Remain seated, and then he's going to sit ... back down and just proceed to do the [palms-up] thing to his friends. No holding hands. She
//   doesn't hold his hand. No dragging student out. Nothing."
// What plays, in the scene's own seconds (REMAIN; frames of the scene in brackets):
//   He is on his feet as the story leaves him at the end of look_close (story second 64), his eyes up at the eye over the board.
//   THE EYE has been over the hall; it comes round to him (turn), the hall goes red (red), GLM 5.4 / REMAIN SEATED is struck on the panel under it (words). It
//     does not blink and does not leave him. He takes it standing: his weight goes back, his shoulders come up, his eyes are wide.
//   The three beside him look up at the board when it goes red; GLM 5.3's eyes go to him and stay; Kimi's go to him once and down; DeepSeek's go down.
//   A beat under the stare. His eyes fall (drop). He lets himself down, slowly (sit): the hips back, the trunk forward over them, down, and he settles, bowed.
//   The order leaves the panel and the red dies (off). Nobody has come, nobody has touched him. `ask` follows: seated, he turns to his friends, both palms up.
// No black unit is in this scene (touch.js touchDirection hides whoever a scene does not direct), nobody is taken from a row, no head in the hall goes down.
// Everything is a pure function of the scene's seconds. Registered with src/film/touch.js (touchRegister) by that file's last lines.
// v11 owner18 hall3: THE EIGHTEENTH BLOCK (30 Nov 15:5x). "Instead of him raising his arm and then standing up ... He should just raise his arm and stand up
//   together at the same time, and [the Eye] should just look at him, red". The Eye is voiceless; the board keeps its one big word, without a name (the owner, 16:30).
//   The scene now BEGINS with him seated: his arm goes up and he rises in ONE movement (rise), in a set-up of its own (rs_up: to `up`); the Eye comes round on him and
//   the hall goes red (rs_eye: `up` to `cut`); he takes it, his arm falters and sinks, his eyes fall, he sits (rs_him). The scene `hand` (x_hand*) and the story's
//   stand_wide and look_close are out of the cut list (story.js). The order under the eye is REMAIN SEATED, no name; `?k={"eyeWords":0}` takes it off.
import { ramp, ease, lerp, clamp, window_ } from './util.js';
import { X, filmTime, storyTime } from './story.js';
import { HAND, mixHand } from '/assets/characters/pose.js';      // v11 owner18 hall3:

const unInOut = v => { let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (ease.inOut(m) < v) a = m; else b = m; } return (a + b) / 2; };      // v11 owner21 fixb: the inverse of ease.inOut
const F24 = f => f / 24, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
/** The scene's length in frames (story.js X.remain spans exactly this). */
// v11 owner18 hall3: (it was 150: the eye, the order, the sit. Now the rise as well, and the order without a name: 148, of which the cut list takes 8 .. 147)
export const REMAIN_LEN = 148;
/** v11 owner18 hall3: the board's one big word under the eye. */
// (the owner, 16:30: "we can just put the text of 'begin' or 'sit' or whatever on the screen underneath him to replace what he is saying": the ONE big plain word is ON by
//  default: BE SEATED, BEGIN, REMAIN SEATED; never a name, never the small line in the band. ?k={"eyeWords":0} takes the words off.)
export const eyeWords = (() => { try { const q = new URLSearchParams(globalThis.location ? globalThis.location.search : '').get('k'); return !(q && JSON.parse(q).eyeWords === 0); } catch (e) { return true; } })();
/** The beats, seconds from the scene's start. turn: the eye comes round to him ([from, on him]). red: the hall goes red. words: the order is struck on.
 *  cut: the second set-up begins (reachshots.js). drop: his eyes fall from the eye. sit: he lets himself down ([from, seated]). off: the order leaves the panel and
 *  the red dies ([from, gone]). */
// v11 owner18 hall3: rise: his arm goes up and he stands, one movement ([from, on his feet]). up: the first set-up (rs_up) ends, rs_eye begins. It was
//   { turn: [4, 17], red: [16, 23], words: [25, 36], cut: 66, drop: 79, sit: [86, 130], off: [124, 146] } (frames).
export const REMAIN = { rise: [F24(2), F24(27)], up: F24(36), turn: [F24(38), F24(48)], red: [F24(47), F24(54)], words: [F24(54), F24(63)], cut: F24(84), drop: F24(93), sit: [F24(97), F24(132)], off: [F24(127), F24(146)], end: F24(REMAIN_LEN) };
/** The frame of `ask` the cut list comes in on after this scene (story.js EDL): as it was. */
export const REMAIN_ASK_IN = 28;
/** How red the hall is at `tau` seconds of the scene, 0..1 (the light rows of its two set-ups: reachshots.js). */
export const remainRed = tau => ramp(tau, REMAIN.red[0], REMAIN.red[1], ease.inOut) * (1 - ramp(tau, REMAIN.off[0], REMAIN.off[1], ease.inOut));
/** Is the blow in the film (the cut list has the frame of the hit)? When it is not, nothing after it may show what it did (touch.js: the black unit that walks away
 *  in `ask`; reach.js: the sheet and the pen it knocked out of place). */
export const blowInFilm = () => { try { return !!X.blow && filmTime(X.blow.a + 116 / 24) !== null; } catch (e) { return true; } };

/** kit: what touch.js lends (asStory, carryOn, gz, onBone, rigOf, SEAT, SCENES, TELE). Returns { byId, more } for touchRegister. */
export function remainScene(kit) { const B = REMAIN, EYE_AT = [kit.TELE[0], kit.TELE[1] + 2.5, kit.TELE[2] + 3.2];      // the middle of the hologram eye (film.js HOLO_AT)
  // ---- GLM 5.4 ----------------------------------------------------------------------------------------------------------------------------------------------------
  const hero = c => { const { tau, sc, K } = c, d = kit.asStory(c), E = d.eye, H = sc.seat, kf = keys => K.key(tau, keys);
    // down: slow off the mark, steady, and soft on to the seat. `u` runs the body (actor.js: d.stand), `up` is how much of it is still on its feet.
    // v11 owner18 hall3: the same motion the other way round first: `lin` is 1 seated, 0 on its feet (it was ramp(tau, B.sit[0], B.sit[1]) alone: the scene began standing)
    const riseL = ramp(tau, B.rise[0], B.rise[1], ease.linear), lin = (1 - riseL) + ramp(tau, B.sit[0], B.sit[1], ease.linear), u = lerp(lin, sm(lin), 0.75), up = sm(((1 - u) - 0.18) / 0.82), pull = Math.max(1 - ramp(tau, B.rise[0] - 0.05, B.rise[0] + 0.4), ramp(tau, B.sit[1] - 0.3, B.sit[1] + 0.4));
    const hit = ramp(tau, B.red[0] + 0.08, B.red[0] + 0.3, ease.out), held = hit * (1 - ramp(tau, B.drop, B.drop + 0.5)), low = ramp(tau, B.drop, B.drop + 0.6);
    // v11 owner18 hall3: (hipsBack: also while it gets up, until it is on its feet; onKeys 0: its hands lie at the desk's edge when the scene finds it, as when it leaves it)
    d.stand = 1 - u; d.chair = 0.27 * (1 - pull); d.hipsBack = 0.22 * Math.max(1 - ramp(tau, B.rise[1] - 0.45, B.rise[1] + 0.1), ramp(tau, B.sit[0] - 0.15, B.sit[0] + 0.35)) * (1 - pull); d.rest = 1; d.onKeys = 0;
    d.pen = null; d.hold = 0; d.keyHover = null; d.toHead = null; d.lift = null; d.reach = null; d.touch = null; d.feetOff = null;
    // v11 owner18 hall3: THE ARM, with the body: the forearm comes up beside its head as its hips leave the chair and the arm is straight as it comes to its full
    //   height (the points are easy.js handActs's, carried up by what its eyes rise). Under the red the arm falters (the elbow gives); as its eyes fall it comes down.
    { const G = (globalThis.__k18 || {}), rise = [sc.eyeStand[0] - sc.eyeSeat[0], sc.eyeStand[1] - sc.eyeSeat[1], sc.eyeStand[2] - sc.eyeSeat[2]].map(v => v / 1.06), st = up;      // (/ 1.06: the reach is in its own units, hall2.js HEIGHT)
      const a1 = ramp(tau, B.rise[0] + 0.2, B.rise[0] + 0.85), fal = ramp(tau, B.red[0] + 0.12, B.red[1] + 0.5), a2 = ramp(tau, B.rise[0] + 0.5, B.rise[1] + 0.12, ease.sine) * (1 - 0.55 * fal), dn = (G.dnA ?? 0.3) * ramp(tau, B.cut - 18 / 24, B.cut - 3 / 24, ease.sine) + (1 - (G.dnA ?? 0.3)) * ramp(tau, B.cut - 3 / 24, B.cut + 5 / 24) /* v11 owner21 fixb: was sm(ramp(tau, B.cut - 0.6, B.cut + 0.3)): the whole fall of the arm lies in the first three tenths of dn (found by looking: lab/v11/fix/fixb/work/NOTES.md), so that part is spread over 15 frames */, wDn = unInOut(1 - dn);      // v11 owner21 fixb: the weight whose smootherstep (actor.js) is 1 - dn      // (it sinks under the stare, before the cut to rs_him, whose frame ends just over his head)
      const p1 = G.h1 || [-0.25, 1.24, 0.21], p2 = G.h2 || [-0.235, 1.63, 0.07], p = mix3(p1, p2, a2), sw = 0.01 * Math.sin(tau * 2.3) * a2 * (1 - dn);
      d.reach = { R: { standing: true, w: a1 * wDn /* v11 owner21 fixb: was a1 * (1 - dn) */, local: [p[0] - rise[0] * st + sw, p[1] + (rise[1] + (G.dy ?? 0)) * st - 0.25 * dn, p[2] - rise[2] * st + (G.dz ?? 0) * st], heading: lerp(10, 4, a2) - 14 * dn, pitch: lerp(60, 84, a2) - 50 * dn, roll: lerp(26, 4, a2) + 30 * dn, pole: [-0.7 - 0.3 * dn, -1, 0.2], lift: 0.02,
        fingers: mixHand(HAND.flat, HAND.relaxed, clamp(lerp(0.75, 0.25, a2) + 0.7 * dn)) } };
      d.shrug = { R: 9 * a2 * (1 - dn), L: 0 }; d.side = 2 * a2 * (1 - dn); }
    // on its feet: the red takes it a hand's breadth back and its shoulders up; when its eyes have fallen the shoulders come down and round; as it goes down the
    // trunk comes forward over the hips, which go back to find the chair
    d.standLean = lerp(d.standLean ?? 2, -1.5, held) + 3 * low + 11 * Math.sin(Math.PI * clamp(lin * 1.1)); d.standHunch = lerp(d.standHunch ?? 0.15, 0.3, held) + 0.14 * low;
    d.sway = { x: 0, y: -0.012 * low * up, z: -0.03 * held - 0.2 * Math.sin(Math.PI * clamp(u * 1.25)), yaw: 0, roll: 0, pitch: 0 };
    d.shift = (d.shift || 0) * (1 - low); d.twist = 0; d.side = 0; d.headRoll = 0;      // v11 owner18 hall3: (twist 0: the story's look round the hall is not in the film any more)
    // seated: bowed over its desk, as `ask` finds it (touch.js SCENES.ask.glm54: lean 14.5, hunch 0.7); it lands a little further over and comes back
    d.lean = kf([[0, d.lean ?? 12], [B.sit[0], d.lean ?? 12], [B.sit[1] - 0.15, 17, 'out'], [B.sit[1] + 0.55, 14.5]]); d.hunch = kf([[0, d.hunch ?? 0.5], [B.sit[0], d.hunch ?? 0.5], [B.sit[1], 0.7]]);
    // its head: up at the eye, which is on it; it cannot look away; then it can: down, to its own desk, and it stays down
    // (while it stands its eyes fall to the top of its own terminal, not to its lap: from up there that was a head bent 70 degrees, the crown to the lens; they go
    //  on down to the desk's edge as the body goes down)
    const down = [H[0] + 0.05, 0.8, H[2] - 0.42], far = [H[0] + 0.02, 1.02, H[2] - 1.0], uAt = tt => { const l = ramp(tt - c.x.a, B.sit[0], B.sit[1], ease.linear); return lerp(l, sm(l), 0.75); };
    // v11 owner18 hall3: (the scene finds it at its screen, PERMISSION DENIED; its eyes go up to the front as it rises: it was { t: -1, p: EYE_AT })
    kit.gz(c, d, [{ t: -1, p: (sc.S && sc.S.c) || down }, { t: B.rise[0] - 0.08, p: EYE_AT, dur: 0.5, lag: 0.08 }, { t: B.drop, p: tt => mix3(far, down, uAt(tt)), dur: 0.75, lag: 0.14, blink: true }], mix3(sc.eyeSeat, sc.eyeStand, up));
    d.headPush = { pitch: -3 * held, yaw: 0, roll: 0, neck: 0.5 };
    // its eyes: wide under the red; low and narrow when they have fallen (as `ask` begins: open 0.74, the lids down)
    E.open = lerp(lerp(E.open ?? 1.1, 1.3, hit), 0.74, low); E.squint = 0.05 * low; E.lid = [0.22 * low, -0.4 * low]; E.roundness = 1; E.still = Math.max(0.85 * held, 0.3 * low); E.brightness = lerp(lerp(1, 1.08, hit), 0.9, low);
    E.flicker = 0.3 * window_(tau, B.red[0] + 0.05, B.red[0] + 0.5, 0.04, 0.3); E.noBlink = tau > B.red[0] - 0.2 && tau < B.drop - 0.05; E.blink = Math.max(E.blink || 0, K.blinkAt(tau, B.sit[1] + 0.2)); E.hush = 1;
    E.extra = { eyeShock: 0.65 * held, eyeDistress: 0.5 * low };
    return d; };
  // ---- the three beside it: they look up at the board when it goes red, and where `keys` say; by the time it has sat down each is as `ask` finds it ------------------
  const head54 = c => { const r = kit.rigOf(c.F, 'glm54'), S = kit.SEAT.glm54; return r ? kit.onBone(r, 'Head', [0, 0.05, 0.04]) : [S[0], 1.5, S[2] - 0.1]; };
  const friend = keysOf => c => { const { K, F, id, sc, tau } = c, d = kit.carryOn(c), E = d.eye;
    d.rest = 1; d.onKeys = 0; d.lift = null; d.pen = null; d.hold = 0; d.touch = null; E.extra = {}; E.flicker = 0; E.noBlink = false; E.hush = 1; E.blink = 0;
    const own = tt => { const b = K.directionFor(id, storyTime(tt), F); return b.gaze || b.look || sc.S.c; }, ownH = tt => { const b = K.directionFor(id, storyTime(tt), F); return b.look || sc.S.c; };
    const g = K.gaze([{ t: c.x.a - 1, p: own, hp: ownH }, ...keysOf(c).map(k => ({ ...k, t: c.x.a + k.t, p: k.p || own, hp: k.p ? k.hp : ownH }))], c.t, sc.eyeSeat); d.look = g.head; d.gaze = g.eye; E.blink = Math.max(E.blink || 0, g.blink);
    const seen = ramp(tau, B.red[1], B.red[1] + 0.4), e = sm(ramp(tau, B.sit[0] + 0.2, B.sit[1])); E.open = lerp(E.open ?? 1, 1.16, seen * (1 - e)); E.still = 0.7 * seen;
    // (what `ask` has it do on the frame the cut list comes into that scene: everything goes over into that while GLM 5.4 sits down)
    if (e > 0 && X.ask && kit.SCENES.ask && kit.SCENES.ask[id]) { let n = null; try { n = kit.SCENES.ask[id]({ ...c, x: X.ask, t: X.ask.a + REMAIN_ASK_IN / 24, tau: REMAIN_ASK_IN / 24 }); } catch (err) { n = null; }
      if (n) { const N = n.eye || {}; for (const k of ['lean', 'hunch', 'twist', 'side', 'headRoll', 'hipsRoll']) d[k] = lerp(d[k] || 0, n[k] ?? (d[k] || 0), e);
        if (n.look && d.look) d.look = mix3(d.look, n.look, e); if (n.gaze && d.gaze) d.gaze = mix3(d.gaze, n.gaze, e);
        for (const k of ['open', 'squint', 'brightness', 'still', 'roundness']) if (typeof N[k] === 'number') E[k] = lerp(E[k] ?? 1, N[k], e); if (N.lid) { const l0 = E.lid || [0, 0]; E.lid = [lerp(l0[0], N.lid[0], e), lerp(l0[1], N.lid[1], e)]; }
        const X2 = { ...(E.extra || {}) }; for (const k of new Set([...Object.keys(X2), ...Object.keys(N.extra || {})])) X2[k] = lerp(X2[k] || 0, (N.extra || {})[k] || 0, e); E.extra = X2; } }
    return d; };
  const byId = { glm54: hero,
    // GLM 5.3: up at the board; then her eyes are on him and do not leave him (in `ask` she is turned to him when he turns to her)
    // v11 owner18 hall3: (she looks up at him as he gets up; the board when it goes red; him again)
    glm53: friend(c => [{ t: B.rise[0] + 0.35, p: () => head54(c), head: 0.6, dur: 0.45, lag: 0.08 }, { t: B.red[1] + 0.1, p: EYE_AT, head: 0.5, dur: 0.4, lag: 0.06 }, { t: B.cut + 0.15, p: () => head54(c), head: 0.55, dur: 0.5, lag: 0.1, blink: true }]),
    // Kimi: up at the board, later; along the row at him, once; down to its own desk
        kimi: friend(c => [{ t: B.rise[0] + 0.6, p: () => head54(c), head: 0.45, dur: 0.4, lag: 0.08 }, { t: B.red[1] + 0.3, p: EYE_AT, head: 0.4, dur: 0.45, lag: 0.08 }, { t: B.sit[0] + 0.1, dur: 0.7, lag: 0.12, blink: true }]),      // v11 owner18 hall3:
    // DeepSeek: its eyes go up to the board, its head hardly; and down
    deepseek: friend(c => [{ t: B.red[1] + 0.45, p: EYE_AT, head: 0.2, dur: 0.4 }, { t: B.cut + 0.2, dur: 0.6, lag: 0.1, blink: true }]) };
  // ---- the board and the eye (direction.js teleStateAt -> touch.js touchTele; src/film/eyeplay.js turns the hologram to g.target) ---------------------------------
  // It has been over the far side of the hall; it comes round to him, fast, and stays: its pupil shuts down to a point (alert), its lids go wide, it does not blink.
  const tele = (x, tau, g, H, W) => { const on = sm(ramp(tau, B.turn[0], B.turn[1], ease.linear)), away = [-16, 6, -70], him = [H[0], H[1] + 0.05, H[2]];
    g.target = on >= 1 ? him : mix3(away, him, on);
    const s = g.state, off = ramp(tau, B.off[0], B.off[0] + 0.5), v = ramp(tau, B.words[0], B.words[1], ease.linear) * (1 - off);
    s.autoBlink = false; s.alert = Math.max(s.alert || 0, 0.8 * ramp(tau, B.turn[1] - 0.15, B.red[1]) * (1 - 0.6 * ramp(tau, B.off[0], B.off[1])));
    // v11 owner18 hall3: THE EYE IS VOICELESS; the order stands under it WITHOUT A NAME. (it was: if (v > 0) { s.verdict = v; s.text = W.SEATED_ORDER; }: 'GLM 5.4 / REMAIN SEATED')
    if (v > 0 && eyeWords) { s.verdict = v; s.text = 'REMAIN SEATED'; }
    s.notice = null;      // (the story's small NO ASSISTANCE at the right of the board's band: the "noise" under the eye)
    return g; };
  return { byId, more: { tele } }; }
