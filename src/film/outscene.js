// outscene.js: out (scene 16 of notes/v11_screenplay.md) at the door to the outside (src/world/out.js), 6 s (144 frames), two shots. Times are seconds after the scene's start.
//   Three figures walk down the corridor into the daylight, in single file and a little out of line, black against the door: Kimi K3.1 Pro first, DeepSeek V4 Pro,
//   GLM 5.3, the smallest, last. Kimi lifts its head to the word over the door. The smallest slows, and stops. Its eyes go back the way they came, its head and its
//   shoulders after them: two amber eyes, the only colour in the picture. It looks. Its head comes round and down; it walks on into the light after the others.
//
//   import { bindOutScene, OUT_ACT, OUT_CUT, OUT_DUR } from '/src/film/outscene.js';
//   const os = bindOutScene({ kimi, deepseek, glm53 }, out, T0);      // the film's Actors (rig, look, _eyes, walkSpeed); out = createOut(...); T0 = film time of the scene's start
//   os.shots                     // two entries in the form of src/film/shots.js (name, a, b, spp, place: 'out', cam(t), fadeIn / fadeOut (s)); cameras are in WORLD space:
//                                //   out_door 0 (the tall door, the word over it, three figures going into the light), out_back 54 (the smallest, as it looks back); end 144 (frames).
//                                //   out_door's camera holds for the whole scene, so the scene can be played as that one shot: leave out_back out of the cut.
//   os.pose(t)                   // every sub-frame INSTEAD of the three actors' update(): roots, the walk, the stop, the look back, the eyes
//   os.look(t, shotName)         // once per frame: the place's levels for that shot (out.params) -> { exposure (EV over the film's), grade (FilmLook values for daylight) }
//   os.track(t) -> { head, eyes, chest }      world points of the smallest (a table made at bind time)
//   os.cues, os.steps            // sound moments [{ t, type }] (stop, servo, go) and foot falls [{ t, foot, who }]
import * as THREE from 'three';
import { standingPose } from '/assets/characters/pose.js';
import { clamp, lerp, ramp, ease, fbm1, window_ } from '/src/film/util.js';
import { OUT } from '../world/out.js';
// v11 r2 taken: the scene's third set-up plays the last seconds of the scene HELD BACK again at this corridor's other end (the candidate dragged into the dark)
import { directionAt } from './direction.js';
import { X } from './story.js';
// v11 r3 fight round 2: (while the three are posed at the dark end the fight is told so: what the held candidate does there, hung between the two, is its own: src/film/fight.js DRAG.dark)
import { FIGHT_DARK } from './fight.js';

const V = () => new THREE.Vector3(), _v = V(), _w = V(), _q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const key = (t, keys) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const a = keys[i - 1], b = keys[i]; return lerp(a[1], b[1], (ease[b[2]] || ease.inOut)((t - a[0]) / Math.max(1e-6, b[0] - a[0]))); } return keys[keys.length - 1][1]; };

/** Where each shot starts, in frames into the scene (24 a second), and the scene's length. */
// v11 r2 taken: (was { door: 0, back: 54, end: 144 }: the look back is held longer, the critic's finding 8; and a third set-up, `dark`: the corridor's other end)
export const OUT_CUT = { door: 0, back: 54, dark: 184, end: 292 };
// v11 r3 fight: the scene re-ordered (the director, 30 Nov 03:45): the door; STORAGE and the shutter; THEN its look back, so that the look has its object. The scene ends in the
// first frames of its turn back to the dark (the ending opens with it running): 250 frames
Object.assign(OUT_CUT, { dark: 54, back: 162, end: 250 });
// v11 jaw10 jawstore3: out_dark is 30 frames longer (138): one more second inside the store
Object.assign(OUT_CUT, { back: 192, end: 280 });
// v11 jaw10 jawstore6: (round six) out_dark is 150 frames (the director's +12: four set-ups, none under 25 frames)
Object.assign(OUT_CUT, { back: 204, end: 292 });
export const OUT_DUR = OUT_CUT.end / 24;
/** The acting beats, seconds into the scene; places in the corridor's own metres (the doorway is z = 0, they walk towards -Z). */
export const OUT_ACT = {
  v: 1.25,                                                                   // their pace, m/s
  start: { kimi: [-0.36, 5.5], deepseek: [0.38, 7.0], glm53: [0.04, 9.7] },      // [x, z] of each at the scene's start: single file, a little out of line
  kimiUp: [0.5, 1.9],                                                        // Kimi's head goes up to the word over the door, and comes down
  slow: [1.5, 2.2],                                                          // the smallest slows and stops
  back: 2.5,                                                                 // its eyes go back, its head and shoulders after them
  // v11 r2 taken: (away was 4.2, go [4.5, 5.15]: it looked for one second; now for two and a half, and takes two steps before the cut)
  away: 5.6,                                                                 // its head comes round and down
  go: [5.9, 6.55],                                                           // it walks on
  // the third set-up, seconds after it begins: len = how long it is; z0 = where in the corridor the held candidate is as it begins (it is dragged towards the dark
  // doorway at z = 21 at 1.25 m/s and is through it at about 3.8 s); shut = the shutter comes down behind it (from, to)
  dark: { len: 108 / 24, z0: 16.3, shut: [3.45, 4.3] },
};
// v11 r3 fight: (the held candidate is dragged off backwards now, its heels trailing 0.66 m behind it: it begins 0.65 m nearer the dark doorway, and the shutter starts down when its heels are through, 3.77 s)
OUT_ACT.dark.z0 = 16.95; OUT_ACT.dark.shut = [3.8, 4.42];
// v11 jaw10 jawstore3: the set-up plays the last 5.75 s of HELD BACK now (it was 4.5): it begins 1.25 s EARLIER in the drag, from the same place in the corridor, so the three are
//  1.56 m further into the store when it ends; every beat of the drag (fight.js DRAG.dark: the heels that dig in, his head that sinks and comes up) is 30 frames later in
//  the shot and is itself what it was. The shutter comes down LAST, across the lens of the third set-up (see THR): from, to.
OUT_ACT.dark.len = 138 / 24; OUT_ACT.dark.shut = [4.87, 5.62];
// v11 jaw10 jawstore5: (round five) the shutter lands at frame 123 of the shot (it was 135): the last 14 frames are INSIDE, in the black (see BLK)
OUT_ACT.dark.shut = [4.72, 5.125];
// v11 jaw10 jawstore6: the set-up plays the last 6.25 s of HELD BACK; the shutter takes a full second and more, at one pace: from, to
OUT_ACT.dark.len = 150 / 24; OUT_ACT.dark.shut = [3.75, 5.2];
// v11 jaw10 jawstore7: (round seven) the door lands at 5.0 s (it was 5.2) and SETTLES: `thud`: how far it bounces (m) and for how long (s); the black begins when it is still
OUT_ACT.dark.shut = [3.75, 5.0]; OUT_ACT.dark.thud = [0.016, 0.2];
// v11 r3 fight: the smallest breaks from the other two: the first frames of its turn back to the dark ([from, to], the scene's own seconds as they were before the re-ordering: the scene ends at `to`)
OUT_ACT.turn = [5.3, 5.92];
// v11 jaw10 jawstore7: (fault N20 of cut r3c: "her torso swings profile to front in 2 frames": the turn begins 9 frames sooner and is eased over 24: at most 5.5 degrees a frame)
OUT_ACT.turn = [4.92, 5.92];
// v11 r3 fight: before it breaks it looks once at the two who walk on into the day, and back at the dark ([from, to], the same clock)
OUT_ACT.glance = [4.1, 5.0];
// v11 r3 fight round 2 (both watchers, severity 2: "the glance is two head snaps ... about 150 degrees in three frames"): the look was mixed, as a POINT, between the dark
// behind it and the day before it, and the point passed its own head: the head went round in three frames. It is an ANGLE now: the head comes round 56 degrees, nine
// frames out (its eyes two frames before it, and further: to the two who walk on), is held nine, its head sinking, and nine back; it never shows the back of its head.
OUT_ACT.glance = [4.05, 5.22]; OUT_ACT.glanceBy = { head: 56, eyes: 88, io: 0.38 };
// v11 r3 fight round 2 (the watchers of `out_door`: "nearly a still ... her stop comes in the last few frames and is not seen"): it slows and stops half a second sooner (it was
// [1.5, 2.2]), its head low from the first frame, its arms all but still; stopped, its head comes up and begins to turn (halfTurn: from, by how many degrees) as the shot is cut
OUT_ACT.slow = [0.95, 1.7]; OUT_ACT.halfTurn = [1.82, 30];
// v11 r3 fight: (it does not look away and walk on any more: those two beats are put after the scene's end)
OUT_ACT.away = 9; OUT_ACT.go = [9.3, 9.95];
// v11 jaw10 jawstore5: (the fault hunt of 1 Dec, #8: in `out_back` "two background figures stride toward camera yet get smaller for 3.6 s": two backs walking straight away from
//  a long lens, soft, read as two fronts. They start nearer the door now (their [x, z] were [-0.36, 5.5] and [0.38, 7.0]; 2.8 and 4.0 m now), are over the sill early in that shot, and
//  once outside they TURN: an arc of `r` metres to `by` degrees towards -X (the frame's left in `out_back`), and on: they are seen three quarters from behind, going
//  away and aside, each foot's step where the body goes (the walk's phase is the length of the path, as before).
OUT_ACT.start.kimi = [-0.36, 2.8]; OUT_ACT.start.deepseek = [0.38, 4.0]; OUT_ACT.leave = { from: -0.6, r: 2.2, by: 50 };
// v11 jaw10 jawstore6: (the fault hunt of 1 Dec, B12 and #8 again) the two walk at 1.5 m/s (`v2`; she keeps 1.25): they are seen to go; outside they turn 82 degrees: they cross the door's light in profile
OUT_ACT.v2 = 1.5; OUT_ACT.start.kimi = [-0.36, 1.3]; OUT_ACT.start.deepseek = [0.38, 2.2]; OUT_ACT.leave = { from: -0.5, r: 1.9, by: 82 };
// v11 jaw10 jawstore7: (the director, round seven: "somewhere for the two who walk on to GO ... so her glance has them in it. No frame may be empty for 2.9 s") outside they bear
//  15 degrees to +X (by: negative), towards THE LINE OF THE DEPLOYED that stands on the apron before a gate (src/world/outcity.js LINE): they are in the door's light
//  for the whole of `out_back`, seen from behind and a little to one side, going to the end of that line.
OUT_ACT.start.kimi = [-0.36, 2.0]; OUT_ACT.start.deepseek = [0.38, 3.2]; OUT_ACT.leave = { from: -0.5, r: 4, by: -15 }; OUT_ACT.kimiBack = [3.45, 4.75];
// v11 jaw10 jawstore8: (the director: the two read as HAND IN HAND (their near hands overlapped); and in out_door they left at 0.80 of their size) they walk 1.1 m apart (x -0.55 and
//  0.55: half a metre of air between them) and one a full stride behind the other; they start 7.0 and 8.2 m from the door (as the scene first had them), and go at
//  1.7 m/s: in out_door they go from the lens to 0.65 of their size; in out_back they are in the corridor's last metres, large, go over the sill and on to the line.
OUT_ACT.v2 = 1.7; OUT_ACT.start.kimi = [-0.55, 7.0]; OUT_ACT.start.deepseek = [0.55, 8.2];
// v11 jaw10 jawstore9: the two who walk on: of the clip's pelvis turn and tilt a quarter is shown, of its sideways travel 0.4, the trunk 2.5 degrees further into the walk (as the corridor: blockscene.js WALK_HIP); Kimi 0.2 m nearer the middle (it was cut by out_back's left edge)
OUT_ACT.hip2 = { turn: 0.25, side: 0.4, lean: 2.5 }; OUT_ACT.start.kimi = [-0.35, 7.0]; OUT_ACT.start.deepseek = [0.7, 8.2];

// ---- gaze: the model of src/film/direction.js (the eyes jump, the head follows a few frames later on a damped spring) -------------------------------------
const spring = (u, z = 0.72) => { if (u <= 0) return 0; const s = z * Math.PI / Math.sqrt(1 - z * z); return 1 - Math.exp(-s * u) * (Math.cos(Math.PI * u) + (s / Math.PI) * Math.sin(Math.PI * u)); };
const blinkAt = (t, at, len = 0.26) => { const x = (t - at) * 0.26 / len; return x <= 0 || x >= 0.26 ? 0 : x < 0.07 ? ease.smooth(x / 0.07) : x < 0.11 ? 1 : 1 - ease.smooth((x - 0.11) / 0.15); };
function gaze(keys, t, origin) {
  const pt = (p, tt) => (typeof p === 'function' ? p(tt) : p), dirOf = P => { const d = sub3(P, origin), l = Math.hypot(d[0], d[1], d[2]) || 1; return { d: [d[0] / l, d[1] / l, d[2] / l], l }; };
  const mixD = (a, b, w) => { if (w <= 0) return a; const c = clamp(a.d[0] * b.d[0] + a.d[1] * b.d[1] + a.d[2] * b.d[2], -1, 1), th = Math.acos(c), sn = Math.sin(th);
    const ka = sn < 1e-4 ? 1 - w : Math.sin((1 - w) * th) / sn, kb = sn < 1e-4 ? w : Math.sin(w * th) / sn, d = [a.d[0] * ka + b.d[0] * kb, a.d[1] * ka + b.d[1] * kb, a.d[2] * ka + b.d[2] * kb], l = Math.hypot(d[0], d[1], d[2]) || 1; return { d: [d[0] / l, d[1] / l, d[2] / l], l: lerp(a.l, b.l, clamp(w)) }; };
  let eye = null, head = null, blink = 0;
  for (let i = 0; i < keys.length; i++) { const k = keys[i]; if (i > 0 && t < k.t - 0.05) break; const E = dirOf(pt(k.p, t)), Hd = k.hp ? dirOf(pt(k.hp, t)) : E;
    if (i === 0) { eye = E; head = Hd; continue; }
    eye = mixD(eye, E, ease.out(clamp((t - k.t) / (k.eyeDur ?? 0.085)))); head = mixD(head, Hd, spring((t - k.t - (k.lag ?? 0.14)) / (k.dur ?? 0.55)) * (k.head ?? 1));
    if (k.blink) blink = Math.max(blink, blinkAt(t, k.t - 0.03)); }
  const P = g => [origin[0] + g.d[0] * g.l, origin[1] + g.d[1] * g.l, origin[2] + g.d[2] * g.l]; return { eye: P(eye), head: P(head), blink };
}

// ---- how far the smallest has walked: its pace falls to nothing and comes back, each on half a cosine, so the distance has a closed form ---------------------------
const rampInt = (t, a, b) => { if (t <= a) return 0; const d = b - a, u = Math.min(1, (t - a) / d); return d * (u / 2 - Math.sin(Math.PI * u) / (2 * Math.PI)) + Math.max(0, t - b); };
const pace53 = t => 1 - ramp(t, OUT_ACT.slow[0], OUT_ACT.slow[1], ease.sine) + ramp(t, OUT_ACT.go[0], OUT_ACT.go[1], ease.sine);      // share of the full pace, 0..1
const walked53 = t => OUT_ACT.v * (t - rampInt(t, OUT_ACT.slow[0], OUT_ACT.slow[1]) + rampInt(t, OUT_ACT.go[0], OUT_ACT.go[1]));

// ---- direction: what the three are doing at tau (plain numbers, the corridor's own metres) -----------------------------------------------------------------------
const EYE = () => ({ open: 1, squint: 0.04, look: [0, 0], roundness: 1, brightness: 1, flicker: 0, lid: [0, 0], blink: 0, still: 0, noBlink: true, extra: {} });
/** C = { v: { kimi, deepseek, glm53 } (natural ground speed of each one's walk clip at its size), s: { ... } (sizes) }. */
export function outDirection(tau, C) {
  const A = OUT_ACT, lintel = [0, (OUT.door.h + OUT.h) / 2, 0], out = {};
  // -- the two that go: one pace, heads to the front. Kimi looks up at the word as it comes under it; DeepSeek does not look at anything.
  for (const [id, seed, off] of [['kimi', 5, 0.21], ['deepseek', 9, 0.69]]) { const [x0, z0] = A.start[id], dist = (A.v2 || A.v) * tau /* v11 jaw10 jawstore6: v2 */, sc = C.s[id], eyeH = 1.69 * sc, d = { tau, visible: true, eye: EYE(), hip: A.hip2 /* v11 jaw10 jawstore9 */ };
    // v11 jaw10 jawstore5: (was: x, and z = z0 - dist) where it is on its path, and which way it faces (OUT_ACT.leave)
    const LV = A.leave, e = dist - (z0 - LV.from), sgn = LV.by < 0 ? -1 : 1 /* v11 jaw10 jawstore7: (a turn to +X) */, am = Math.abs(LV.by) * Math.PI / 180, ang = e <= 0 ? 0 : Math.min(e / LV.r, am), more = Math.max(0, e - LV.r * am);
    const x = e <= 0 ? x0 : x0 - sgn * (LV.r * (1 - Math.cos(ang)) + more * Math.sin(am)), z = e <= 0 ? z0 - dist : LV.from - LV.r * Math.sin(ang) - more * Math.cos(am);
    const ahead = e <= 0 ? [x * 0.6, 1.5 * sc + 0.03 * fbm1(tau * 0.4, seed), z - 7] : [x - sgn * 7 * Math.sin(ang), 1.5 * sc, z - 7 * Math.cos(ang)];      // v11 jaw10 jawstore5: (ahead of it along its own way)
    const g = id === 'kimi' ? gaze([{ t: -9, p: ahead }, { t: A.kimiUp[0], p: lintel, hp: [0, 3.3, 0], dur: 0.7, lag: 0.1 }, { t: A.kimiUp[1], p: t => [x0 * 0.6, 1.5 * sc, z0 - A.v * t - 7], dur: 0.7, lag: 0.12, blink: true }], tau, [x, eyeH, z]) : { eye: ahead, head: ahead, blink: 0 };
    if (e > 0) { g.eye = ahead; g.head = ahead; }      // v11 jaw10 jawstore5: (outside, its head is to its own way)
    // v11 jaw10 jawstore7: KIMI LOOKS BACK FOR HER, once, over its left shoulder (the lens' side), as it goes to the line (OUT_ACT.kimiBack: from, to, the scene's own
    //  seconds before the re-ordering): its eyes first and furthest, its head after them as far as a neck goes. Two things in one: her friend misses her; and a face
    //  turned back says, to anybody, that the body is going AWAY (the fault hunt, three times: "stride toward the lens while shrinking").
    if (id === 'kimi' && e > 0 && A.kimiBack) { const wb = window_(tau, A.kimiBack[0], A.kimiBack[1], 0.3, 0.34), we = window_(tau, A.kimiBack[0] - 0.08, A.kimiBack[1] - 0.1, 0.18, 0.2), hd0 = Math.PI + sgn * ang, at = (deg, y) => { const a2 = hd0 + deg * Math.PI / 180; return [x + 6 * Math.sin(a2), y, z + 6 * Math.cos(a2)]; };
      if (wb > 0 || we > 0) { g.head = at(96 * wb, lerp(1.5 * sc, 1.42, wb)); g.eye = at(128 * we, lerp(1.5 * sc, 1.4, we)); } }
    d.root = [x + 0.012 * fbm1(tau * 0.3, seed + 1), 0, z]; d.yaw = Math.PI + sgn * ang /* v11 jaw10 jawstore5 */; d.walk = { phase: off + dist / C.v[id], w: 1 }; d.look = g.head; d.gaze = g.eye; d.lookWeight = id === 'kimi' ? 1 : 0.6; d.lean = 2; d.hunch = id === 'deepseek' ? 0.12 : 0.18;
    d.eye.blink = Math.max(g.blink, blinkAt(tau, seed * 0.37)); out[id] = d; }
  // -- the smallest: walks, slows, stops; looks back; walks on
  { const id = 'glm53', [x, z0] = A.start[id], sc = C.s[id], dist = walked53(tau), stopAt = walked53((A.slow[1] + A.go[0]) / 2), z = z0 - dist, pace = pace53(tau), eyeH = 1.69 * sc, d = { tau, visible: true, eye: EYE() }, E = d.eye;
    const ahead = [0, 1.45 * sc, z - 7], floorAhead = [x, 0.35, z - 1.5], behind = [x - 1.3, 1.47, z + 2.9], floorNear = [x - 0.25, 0.45, z - 1.3];
    // v11 r3 fight round 2: (it was { t: -9, p: ahead }: its eyes are on the floor four metres on from the first frame; stopped, its head comes up and a little round, to its left: halfTurn)
    const ha = A.halfTurn[1] * Math.PI / 180, half = [x - 3 * Math.sin(ha), 1.3 * sc, z - 3 * Math.cos(ha)];
    const g = gaze([{ t: -9, p: [x * 0.5, 0.5, z - 4] }, { t: A.slow[0] + 0.1, p: floorAhead, head: 0.75, dur: 0.75, lag: 0.1 },                 // it slows: its eyes are on the floor
      { t: A.halfTurn[0], p: half, dur: 0.7, lag: 0.1, head: 0.85 },
      { t: A.back, p: behind, dur: 0.9, lag: 0.13, eyeDur: 0.1, blink: true },                                               // back the way they came: eyes first, the head after them
      { t: A.away, p: floorNear, dur: 0.6, lag: 0.08, blink: true },                                                          // round and down
      { t: A.go[0] + 0.2, p: t => [0, 1.45 * sc, z0 - walked53(t) - 7], dur: 0.7, lag: 0.1 }], tau, [x, eyeH, z]);
    const turned = key(tau, [[A.back - 0.1, 0], [A.back + 0.6, 1] /* v11 owner21 fixc: (rev_c 11: "her head faces the lens while her back still does: ~130 degrees of neck") its shoulders and hips come round with its eyes and are round ten frames sooner (it was [A.back - 0.02, 0], [A.back + 1.0, 1]: the head, on its spring, ran 76 degrees ahead of a chest that had turned 26; now 50 ahead of a chest at 52: lab/v11/fix/fixc/work/neck_base.txt, neck_2.txt) */, [A.away + 0.05, 1], [A.away + 0.7, 0]]), hold = window_(tau, A.back + 0.35, A.away + 0.1, 0.35, 0.3);
    // (the clip gives way to standing over the last 0.17 m before it stops, and comes back over the first 0.17 m: the foot that closes the last step is still in the air
    //  then and is set down as it arrives, and the first step lifts as it leaves. Fading with the pace slid that foot along the floor.)
    // Its last step before it stops (C.halt, measured at bind time: which foot closes, when it leaves the floor, from where): from then on the foot that stands is
    // held to its place and the other is carried to its place beside it on an arc, landing just before the body stops.
    // When it sets off again the same foot leaves first: the other is held to its place until the clip has it there by itself.
    const h = C.halt, tb = A.slow[1] - 0.12, wk = sm(Math.abs(dist - stopAt) / (0.17 * sc)), end = [x, 0, z0 - stopAt];
    const pin = !h ? null : tau >= h.ta && tau < A.away ? { end, close: h.close, from: h.from, u: (tau - h.ta) / (tb - h.ta), kc: sm((tau - h.ta) / 0.1), ks: sm((tau - h.ta) / 0.2), lift: h.lift }
      : tau >= A.go[0] && wk < 1 ? { end, close: h.close, from: h.from, u: 1, kc: 1 - sm(wk / 0.25), ks: 1 - sm((wk - 0.5) / 0.5), lift: 0 } : null;
    d.root = [x, 0, z]; d.yaw = Math.PI; d.walk = { phase: 0.49 + (dist - stopAt) / C.v[id], w: wk, pin }; d.look = g.head; d.gaze = g.eye; d.lookWeight = 1; d.armStill = 0.75;
    d.twist = 40 * turned; d.pelvisYaw = 18 * turned; d.headRoll = 3.5 * turned; d.lean = 2 - 2.5 * turned + 3 * window_(tau, A.away, A.go[1], 0.3, 0.4); d.hunch = 0.18 + 0.1 * (1 - pace) + 0.1 * window_(tau, A.away, A.go[1] + 0.3, 0.3, 0.5);
    E.open = key(tau, [[0, 0.92], [A.slow[0], 0.92], [A.slow[1], 0.84], [A.back, 0.86], [A.back + 0.18, 1.16, 'out'], [A.back + 1.0, 1.02], [A.away, 1.0], [A.away + 0.4, 0.82], [A.go[1], 0.92]]);
    E.lid = [0.12 * (1 - pace) + 0.06 * hold, -0.26 * hold - 0.1 * (1 - pace) * (1 - hold)]; E.squint = 0.04 + 0.05 * hold; E.brightness = 1 + 0.3 * hold; E.flicker = 0.1 * hold; E.still = 0.85 * hold;
    E.blink = Math.max(g.blink, blinkAt(tau, 0.6), blinkAt(tau, A.back + 1.05, 0.34)); E.extra = { eyeDistress: 0.45 * hold };
    // v11 r3 fight: while it looks back it is not still: its weight comes over towards what it looks at and its eyes fill; it looks once at the two who walk on into the day (its eyes first, its head and
    // shoulders after them), and back at the dark; then it breaks: its body comes round under its head and it starts back (OUT_ACT.glance, OUT_ACT.turn)
    { const tn = sm((tau - A.turn[0]) / (A.turn[1] - A.turn[0])), drawn = ramp(tau, A.back + 0.9, A.turn[0], ease.sine), gl = window_(tau, A.glance[0], A.glance[1], 0.34, 0.3), ge = window_(tau, A.glance[0] - 0.08, A.glance[1] - 0.06, 0.16, 0.14);
      // v11 r3 fight round 2: (the glance as an angle about its own head: see OUT_ACT.glanceBy. gl2 = the head's share, with a little overshoot as it gets there and as it gets back;
      //  ge2 = the eyes', two frames ahead; held = while it is there: the head sinks, the near shoulder after it)
      const GB = A.glanceBy, io = GB.io, gl2 = window_(tau, A.glance[0], A.glance[1], io, io) + 0.07 * window_(tau, A.glance[0] + io - 0.06, A.glance[0] + io + 0.2, 0.08, 0.16) - 0.05 * window_(tau, A.glance[1] - 0.05, A.glance[1] + 0.2, 0.08, 0.16), ge2 = window_(tau, A.glance[0] - 0.09, A.glance[1] - 0.1, 0.2, 0.2), held = window_(tau, A.glance[0] + io - 0.05, A.glance[1] - io + 0.05, 0.2, 0.2);
      const round = (p, deg) => { const a = deg * Math.PI / 180, dx = p[0] - x, dz = p[2] - z, c = Math.cos(a), n = Math.sin(a); return [x + dx * c - dz * n, p[1], z + dx * n + dz * c]; };
      d.look = round(d.look, GB.head * gl2); d.look = [d.look[0], d.look[1] - 0.22 * held, d.look[2]]; d.gaze = round(d.gaze, GB.eyes * ge2);
      d.twist += 12 * drawn - 14 * gl - 26 * tn; d.pelvisYaw += 7 * drawn - 5 * gl; d.lean += 4 * drawn - 2 * gl + 1.5 * held + 9 * tn; d.hunch += 0.05 * held; d.root = [d.root[0] - 0.06 * drawn - 0.07 * tn, 0, d.root[2] + 0.05 * drawn + 0.2 * tn * tn]; d.yaw += 92 * tn * Math.PI / 180;
      E.open += 0.1 * tn - 0.06 * gl; E.brightness += 0.2 * tn; E.extra.eyeBrim = 0.5 * ramp(tau, A.back + 0.8, A.glance[0], ease.sine) * (1 - tn); }
    out[id] = d; }
  return out;
}

// ---- poses ---------------------------------------------------------------------------------------------------------------------------------------------------
const HANG = { out: 8, pronate: 22 }, snaps = new WeakMap();
const STAND_FEET = new WeakMap();
/** The ankles and the feet's orientation of a rig that stands (character space). Measured once per rig; the rig is given back as it was. */
function standFeet(rig) { let f = STAND_FEET.get(rig); if (f) return f; const keep = rig.snapshot(), b = rig.bones; rig.apply(standingPose({ footSpread: 0.095, footZ: 0 }));
  f = { L: { a: rig.cp(b.LeftFoot, V()), q: rig.cq(b.LeftFoot).clone() }, R: { a: rig.cp(b.RightFoot, V()), q: rig.cq(b.RightFoot).clone() } }; rig.applySnapshot(keep); STAND_FEET.set(rig, f); return f; }
/** d.walk.pin = { end: [x, 0, z] (where the root will stand), close: 'L' | 'R' (the foot that takes the last step), from: its ankle when it left the floor, u: 0..1 through that
 *  step, kc / ks: 0..1 how firmly the closing / the standing foot is held, lift (m) }. The legs are solved again after the walk clip and the standing pose are mixed. */
function pinFeet(rig, d, O) {
  const p = d.walk.pin, f = standFeet(rig), b = rig.bones, sc = rig.root.scale.x, cy = Math.cos(d.yaw), sy = Math.sin(d.yaw), fwd = new THREE.Vector3(sy, 0, cy);
  for (const side of ['L', 'R']) { const S = side === 'L' ? 'Left' : 'Right', a = f[side].a, to = V().set(p.end[0] + O[0] + sc * (a.x * cy + a.z * sy), O[1] + sc * a.y, p.end[2] + O[2] + sc * (-a.x * sy + a.z * cy)), closing = side === p.close, k = closing ? p.kc : p.ks; if (k <= 0) continue;
    let tgt = to; if (closing && p.u < 1) { const u = clamp(p.u); tgt = V().set(p.from[0] + O[0], p.from[1] + O[1], p.from[2] + O[2]).lerp(to, ease.inOut(u)); tgt.y += p.lift * Math.sin(Math.PI * u); }
    rig.ikLeg(side, rig.worldPos(S + 'Foot', V()).lerp(tgt, k), fwd); rig.setCQ(b[S + 'Foot'], rig.cq(b[S + 'Foot']).clone().slerp(f[side].q, k)); }
}
/** One walker: the walk clip in place under a root carried along its line; as its pace falls the clip gives way to standing, and comes back as it sets off again. */
function poseWalker(actor, d, O) {
  const rig = actor.rig; rig.root.visible = d.visible !== false; rig.root.position.set(d.root[0] + O[0], d.root[1] + O[1], d.root[2] + O[2]); rig.root.quaternion.setFromAxisAngle(Y, d.yaw); rig.root.updateMatrixWorld(true);
  const lookC = rig.worldToChar(_v.set(d.look[0] + O[0], d.look[1] + O[1], d.look[2] + O[2])).toArray(), hang = { hang: 1, swing: 0, ...HANG }, w = clamp(d.walk.w);
  const stand = () => standingPose({ look: lookC, lookWeight: d.lookWeight ?? 1, lean: d.lean ?? 2, hunch: d.hunch ?? 0.15, twist: d.twist || 0, pelvisYaw: d.pelvisYaw || 0, headRoll: d.headRoll || 0, footSpread: 0.095, footZ: 0, armL: hang, armR: hang });
  if (w <= 0) rig.apply(stand());
  else { let S = snaps.get(rig); if (!S) snaps.set(rig, (S = { a: null, b: null }));
    if (w < 1) { rig.apply(stand()); S.a = rig.snapshot(S.a || undefined); }
    let hq = null, hx = 0; if (d.hip) { if (w >= 1) rig.apply(stand()); const h = rig.bones.Hips; hq = h.quaternion.clone(); hx = h.position.x; }      // v11 jaw10 jawstore9: (less hip: d.hip)
    rig.sampleClip('walk', d.walk.phase, { inPlace: true }); if (hq) { const h = rig.bones.Hips; h.quaternion.slerp(hq, 1 - d.hip.turn); h.position.x = lerp(hx, h.position.x, d.hip.side); rig.nudge('Spine1', { pitch: d.hip.lean }); } if (w < 1) { S.b = rig.snapshot(S.b || undefined); rig.mix(S.a, S.b, ease.inOut(w)); }
    // v11 r3 fight round 2: (d.armStill 0..1: how much of the clip's swing its arms lose: the smallest walks out last, a minute after it was thrown down, and not with the others' swinging arms)
    if (d.armStill > 0) { const b = rig.bones, ch = ['Left', 'Right'].flatMap(S2 => [b[S2 + 'Shoulder'], b[S2 + 'Arm'], b[S2 + 'ForeArm'], b[S2 + 'Hand']]), was = ch.map(o => o.quaternion.clone()); rig.apply({ armL: hang, armR: hang }); ch.forEach((o, i) => o.quaternion.copy(was[i].slerp(o.quaternion, clamp(d.armStill)))); }
    rig.nudge('Spine1', { pitch: 2 * w }); rig.lookAt(_v.set(...lookC), { weight: d.lookWeight ?? 1, neckShare: 0.4, limitYaw: 75 }); if (d.walk.pin) pinFeet(rig, d, O); }
  if (actor._eyes) actor._eyes(d.tau, { ...d, look: add3(d.look, O), gaze: add3(d.gaze || d.look, O) });
}

// ---- the scene bound to three actors and the place ---------------------------------------------------------------------------------------------------------------
const EYE_LOCAL = [0, 0.052, 0.118];      // the middle of the two LED eyes in the head joint's frame (as src/film/shots.js has it)
export function bindOutScene(actors, out, T0 = 0) {
  const A = OUT_ACT, CUT = OUT_CUT, O = out.origin, Wd = p => [p[0] + O[0], p[1] + O[1], p[2] + O[2]], L = p => [p[0] - O[0], p[1] - O[1], p[2] - O[2]], ids = ['kimi', 'deepseek', 'glm53'];
  const C = { v: {}, s: {} }; for (const id of ids) { C.s[id] = actors[id].rig.root.scale.x; C.v[id] = (actors[id].walkSpeed || 1.57) * C.s[id]; }
  // v11 r3 fight: (was: const direction = t => outDirection(t - T0, C);) in the new order what the three do in the third set-up is what they did in the second, DK.len later; while STORAGE is on they are not seen
  const tauOf = tau => (tau < CUT.dark / 24 ? tau : Math.max(CUT.dark / 24, tau - OUT_ACT.dark.len)), direction = t => outDirection(tauOf(t - T0), C);
  // the last step of the smallest before it stops, read off its walk itself (the feet not yet pinned): the foot that is in the air when it has 0.2 m to go (the clip is
  // still unmixed then) closes the step; ta = when its toe left the floor; from = where its ankle was then
  { const a = actors.glm53, sc = C.s.glm53, stopAt = walked53((A.slow[1] + A.go[0]) / 2), vis0 = a.rig.root.visible, toeY = (S, t) => { poseWalker(a, outDirection(t, C).glm53, O); return a.rig.worldPos(S + 'ToeBase', _v).y - O[1]; };
    let t20 = A.slow[1]; while (t20 > 0 && stopAt - walked53(t20) < 0.2 * sc) t20 -= 1 / 96;
    const close = toeY('Left', t20) > toeY('Right', t20) ? 'L' : 'R', S = close === 'L' ? 'Left' : 'Right'; let ta = t20; while (ta > t20 - 1 && toeY(S, ta) > 0.012 * sc + 0.004) ta -= 1 / 96;
    toeY(S, ta); const p = a.rig.worldPos(S + 'Foot', V()); a.rig.root.visible = vis0; C.halt = { close, ta, from: [p.x - O[0], p.y - O[1], p.z - O[2]], lift: 0.075 * sc }; }
  // v11 r2 taken: the other end of the corridor (set-up `out_dark`). The held candidate, between the two that drag it, goes away from the day to the dark doorway, its
  // head turned back to the light; the shutter comes down behind it. The three are the scene HELD BACK's own (src/film/taken.js), its last DK.len seconds, every figure's
  // direction as that scene gives it, turned half round and set down here: so the hands on its arms are the hands that scene measured, on the same arms.
  const DK = A.dark, QPI = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI); let dk0 = null;
  const darkPose = t => { const F = globalThis.film, tau = t - T0 - CUT.dark / 24; if (tau < -1e-6 || !F || !F.actors || !X.held || !F.actors.glm54 || !F.actors.overseer2 || !F.actors.overseer3) return;
    const th = X.held.b - DK.len + clamp(tau, 0, DK.len - 1 / 96), c = [O[0], O[2] + DK.z0];
    // v11 r3 fight: (the held candidate is posed by the fight itself at the end of HELD BACK, src/film/fight.js: where it is comes from its d.fig.root)
    if (!dk0) { const d0 = directionAt('glm54', X.held.b - DK.len, F); if (d0.fig && d0.fig.root) dk0 = [d0.fig.root.x, d0.fig.root.z]; }
    if (!dk0) { const d0 = directionAt('glm54', X.held.b - DK.len, F), r = d0.place || d0.walk; dk0 = [r.x, r.z]; }
    const pt = p => [c[0] - (p[0] - dk0[0]), p[1] + O[1], c[1] - (p[2] - dk0[1])];
    // v11 jaw10 jawstore5: (fault hunt of 1 Dec, #6 "dragged as a rigid plank": since round two the set-up began 1.25 s before the drag's beats, so for the whole corridor half he hung
    //  still: no heel dug in, his head did not sink. The beats are given their instants in THIS set-up back (fight.js FIGHT_DARK.lead): the left heel digs in at 0.45 s, the
    //  right at 1.9, his head goes down at 2.72 and comes up at 3.42, as fixc and end4 left them; where he is at each instant does not change.)
    FIGHT_DARK.lead = DK.len - DL0;
    FIGHT_DARK.on = true; try {      // v11 r3 fight round 2 (see the import)
    for (const id of ['glm54', 'overseer2', 'overseer3']) { const d = directionAt(id, th, F), guard = id !== 'glm54';      // (GLM 5.4 first: the two read its arms as they are HERE)
      // v11 r3 fight: (a figure the fight poses itself, src/film/fightkit.js fig: its root, its feet and what it looks at are turned half round and set down here too)
      if (d.fig) { const f = d.fig = { ...d.fig }, R0 = f.root || (f.gait && f.gait.root(f.g)), foot = ft => { const q = pt([ft.p[0], 0, ft.p[1]]); return { ...ft, p: [q[0], q[2]], yaw: ft.yaw + Math.PI }; };
        if (R0) { const q = pt([R0.x, 0, R0.z]); f.root = { ...R0, x: q[0], y: O[1], z: q[2], yaw: (R0.yaw || 0) + Math.PI }; } if (f.look) f.look = pt(f.look);
        if (!f.clip) f.feet = f.feet ? { L: foot(f.feet.L), R: foot(f.feet.R) } : f.gait ? { L: foot(f.gait.foot('L', f.g)), R: foot(f.gait.foot('R', f.g)) } : f.feet; }
      if (d.walk) d.walk = { ...d.walk, ...(() => { const q = pt([d.walk.x, 0, d.walk.z]); return { x: q[0], z: q[2] }; })(), yaw: (d.walk.yaw ?? Math.PI) + Math.PI, look: d.walk.look ? pt(d.walk.look) : d.walk.look };
      if (d.place) { const q = pt([d.place.x, 0, d.place.z]); d.place = { ...d.place, x: q[0], y: O[1], z: q[2], yaw: (d.place.yaw || 0) + Math.PI }; }
      if (d.look) d.look = pt(d.look); if (d.gaze) d.gaze = pt(d.gaze);
      if (d.touch) for (const side of ['L', 'R']) { const a = d.touch[side]; if (!a) continue; const b = { ...a }; if (b.poleWorld) b.poleWorld = [-b.poleWorld[0], b.poleWorld[1], -b.poleWorld[2]];
        if (!guard) { if (b.target) b.target = pt(b.target); if (b.quat && b.quat.isQuaternion) b.quat = QPI.clone().multiply(b.quat); } d.touch[side] = b; }
      // v11 r3 fight round 2: (its eyes are on the lens to the last: the watcher: "his eyes on us to the last"; its head goes down and comes up as the fight has it: headPush)
      if (!guard) { let cw = Wd(darkCamAt(tau).pos);
        // v11 jaw10 jawstore3: from the threshold's lens on, his eyes are on THAT lens; once, as he is hauled past the first cradles, his head goes round to the racks beside him (to his right:
        //  the empty cradle that is his, and the one next to it that has lifted its head), and comes back to us before the shutter's rail crosses his face
        if (BLK() && tau >= BLK().at / 24 - 1 / 48) cw = Wd(BLK().pos);      // v11 jaw10 jawstore4: (in the black his eyes are on the lens inside)
        // v11 jaw10 jawstore5: (his head goes UP and round to the rack's upper tier as he is hauled in under it, THR.racks: the cut to the gallery is what he looks at; then his eyes are on the lens again)
        // v11 jaw10 jawstore6: (his eyes are on the lens that has him: the travelling one, then the one the shutter comes down before; as the first set-up ends his head goes up to the rack: THR.racks)
        else { const lens = thrLens(tau).pos, zh = DK.z0 + A.v * tau, w = window_(tau, THR.racks[0], THR.racks[1], 0.26, 0.3), side = [1.5, 2.7, zh + 0.5] /* v11 jaw10 jawstore10: (was [1.2, 3.7, zh + 2.6], up and behind him: the low lens saw the top of his helmet; he looks up and to the side now: his face stays to the lens) */; cw = Wd([lerp(lens[0], side[0], w), lerp(lens[1], side[1], w), lerp(lens[2], side[2], w)]); }
        if (d.fig) d.fig.look = cw; d.look = cw; d.gaze = cw; }
      d.chair = undefined; d.sheet = null; F.actors[id].update(th, d); } } finally { FIGHT_DARK.on = false; } };
  const darkHead = () => { const F = globalThis.film, a = F && F.actors && F.actors.glm54; return a && a.rig.root.visible ? a.rig.worldPos('Head').toArray() : null; };
  // v11 r3 fight round 2: the dark end's lens and lamp (a test switch: ?k={"OD":{...}} gives other numbers)
  //   (`lamp` and `back` may be lists of up to ten variants: the one whose number is the hundredths digit of the page time is used, as src/film/lighting.js K.V: ten looks in one job)
  const odK = () => { const F = globalThis.film; return (F && F.K && F.K.OD) || {}; }, pick = (v, t) => (Array.isArray(v) ? v[Math.round(t * 100) % 10] || {} : v || {});
  //   (x, y, back: where the lens stands: metres from the corridor's middle line, off the floor, before where he is as the shot begins; el: its elevation, degrees, as the shot
  //    begins and when it has come up; tilt: from when to when, seconds of the shot; lead: degrees it looks to the door's side of him)
  //   (the fourth look: it stood 2.9 m before him and saw him from the front, where a body that hangs back and a body that sits look the same. It stands 1.9 m before
  //    him now, lower, with a wider lens that closes as he goes: he is seen from the side first, 33 degrees round, hanging between the two; then it comes up)
  // v11 owner10 fight: (was el: [-12, 3.6], tilt: [0.15, 2.7], and the lens stood still: after two seconds the three were 4.4 m off and seen from the front again, where a body
  //  that hangs back reads as a body that sits. `go`: the lens goes WITH them along the wall, at their own pace as the shot begins, slowing to a stand at go seconds: for
  //  three seconds he is seen from the side, hanging from the two arms, his legs long, his heels on the floor; then the three go from it into the doorway. It tilts up later.)
  const DL0 = 4.5;      // v11 jaw10 jawstore3: (the corridor's lens keeps the clock it had when the set-up was 4.5 s long: its frames are as they were)
  const DARK_CAM = () => ({ x: -1.25, y: 1.25, back: 2.2, el: [-16, 5.2], tilt: [1.3, 3.6], lead: 4, focal: [24, 26], zoom: [1.2, 3.6], go: 2.8, ...(odK().cam || {}) });
  /** The dark end's lens at shot time tau: where it stands and what it looks at (the corridor's own metres). */
  const darkCamAt = tau => { const C = DARK_CAM(), u = ramp(tau, -0.4, DL0 + 0.4, ease.sine), tl = ramp(tau, C.tilt[0], C.tilt[1], ease.sine), el = lerp(C.el[0], C.el[1], tl) * Math.PI / 180, gt = clamp(tau, 0, C.go || 0), went = C.go ? A.v * (gt - gt * gt / (2 * C.go)) : 0, pos = [C.x, C.y, DK.z0 - C.back + 0.1 * u + went];      // v11 owner10 fight: went (see DARK_CAM)
    const yaw = Math.atan2(-pos[0], DK.z0 + A.v * clamp(tau, 0, DL0) - pos[2]) - C.lead * Math.PI / 180;
    return { pos, look: [pos[0] + 6 * Math.sin(yaw) * Math.cos(el), pos[1] + 6 * Math.sin(el), pos[2] + 6 * Math.cos(yaw) * Math.cos(el)], focal: Array.isArray(C.focal) ? lerp(C.focal[0], C.focal[1], ramp(tau, C.zoom[0], C.zoom[1], ease.sine)) : C.focal }; };
  // v11 jaw10 jawstore2: WE GO IN WITH HIM. From frame IN.at of `out_dark` (its 108 frames are kept, and every pose in them) the lens stands INSIDE the store, knee
  //  high in the aisle between the racks, looking back out through the doorway: the three come in over the sill, black against the corridor, his heels trailing; far
  //  behind them, between a guard's legs, the day at the corridor's other end; the stored hang in their cradles on both sides of the lens, and two of them wake
  //  (src/world/outstore.js). The shutter comes down BEHIND the three: what it cuts off is the day. (The change of set-up is inside the one shot, half a frame
  //  before a whole frame: no sub-frame of the shutter straddles it. He still looks at the corridor's lens, darkCamAt: nothing in darkPose reads this.)
  //  (the lens is off the middle line and low: the far day is then behind a guard's legs and hips, 0.3 to 1.3 m up, and never behind a head)
  const IN = { at: 9999 /* v11 jaw10 jawstore6: (was 40: the lens inside at the far end is out of the cut) */ }, IN_CAM = () => ({ pos: [-0.8, 0.6, 27.35], push: 0.7, look: [0.15, 1.4, 21.2], focal: 28, fstop: 4, focus: [0.5, 1.3, 24.3], lampCut: 16, sky: 13, ev: 0.0, day: 1.2, ...(odK().inside || {}) });
  const insideAt = t => t - cut('dark') >= IN.at / 24 - 1 / 48 && t < cut('back') - 1 / 96;
  // v11 jaw10 jawstore3: THE THRESHOLD. From frame THR.at of the shot (his heels are over the sill) the lens is in the corridor again, by its left wall, 2.2 m before the
  //  door, low, and looks IN through the doorway after them: he is hauled away from it down the aisle between the ranks, seen from a quarter round (22 degrees, as the
  //  corridor's own lens sees him: the view fixc and end4 cured), hanging back from the two hands, his legs long, his heels trailing towards the lens; his face is to us.
  //  Behind him the stored of the right-hand rack lift their heads one after another as he is taken past (src/world/outstore.js), and their eyes come on. Then the
  //  shutter comes down in the doorway BETWEEN us and him: its rail crosses his face, then his heels; shut. (The lintel is above this frame: no bank is in it.)
  //  (racks: from when to when his head is round to the racks beside him; measured: at frame 94 his heels are at z 20.94, at 137 at 23.23; the two walk at x 0.53 and -0.61)
  // v11 jaw10 jawstore4: (round three) the threshold begins 20 frames sooner (frame 74: the inside lens keeps ONE second: the black doorway, the banks, the first eyes): he is 2.2 m from
  //  this lens then, head and chest, and is hauled away from it. As he goes the lens tilts up `tilt` (m at the look point) and opens from focal[0] to focal[1] (move: from, to):
  //  the rack's UPPER tier comes into the frame over the two black heads: the stored up there turn their heads DOWN to him, one after another, down the aisle.
  //  BLK (a switch, ?k={"OD":{"black":1}}; DEFAULT OFF: the shutter is the scene's full stop): the other ending, for the director to choose: the shutter lands 17 frames
  //  sooner (shut), and the last 20 frames are INSIDE, black, from by the door: his blue eyes, hauled away, and the pale eyes of the stored on both sides.
  // v11 jaw10 jawstore5: ROUND FIVE: the shot's plan, in its frames (138, as before):
  //    0 ..  39  the corridor's own lens (the drag from the side)
  //   40 ..  63  INSIDE, from the far end (one second: the black doorway, the banks, the count, the first eyes)
  //   64 ..  91  THE THRESHOLD: the corridor lens by the left wall looks in after him. It begins wide (24 mm) and closes to 30 as he goes, and FOLLOWS him: the black unit
  //              on the lens' side is a flank at the frame's right, not a hip across a third of it. At the end his head goes up to the rack's upper tier.
  //   92 .. 107  THE GALLERY (GAL): what he looks up at. From over the black heads, by the left rack, up and along the right rack's upper tier: six of the stored, large,
  //              turn their heads down to him one after another, their eyes catching in turn.
  //  108 .. 123  THE THRESHOLD, TIGHT (THR.tight): the same lens place, 75 mm, his head and shoulders between the two black arms, his eyes on us: the shutter's rail comes
  //              down across his face; laths; it lands at 123.
  //  124 .. 137  THE BLACK (BLK): inside, by the door: the banks are out; his face and blue eyes, held on us, hauled back into the dark; the pale eyes of the stored.
  // v11 jaw10 jawstore6: ROUND SIX: FOUR SET-UPS (the cut's reviewers, 1 Dec: six in 5.75 s "do not register as shots"; the shutter "drops in two frames"). In the shot's 150 frames:
  //    0 ..  59  THE DRAG, HIS FACE TO US: one lens that travels the corridor's left wall ahead of him, two metres off, a quarter round, all the way to the door
  //              (`track`: where it is as the shot begins and how fast it goes); the store beyond the door is black, and its banks strike as they come to it
  //   60 ..  89  THE GALLERY: what he looks up at: the upper tier, eyes catching one after another
  //   90 .. 124  THE SHUTTER: a lens that stands before the door and looks in after him (`door`): the shutter comes down between us and him at one pace, from 3.75 to
  //              5.2 s: its rail is in the frame for twenty frames, across his face at about 4.6 s, and lands
  //  125 .. 149  THE BLACK: inside, his eyes, held
  // v11 jaw10 jawstore7: ROUND SEVEN (the same four set-ups and lengths; the second and the third are re-staged):
  //   60 ..  89  THE GALLERY WITH HIM IN IT (`low`): a wide lens knee-high in front of him, going backwards before him through the door: his lifted face at the foot
  //              of the frame, the two black units over him left and right, and over them the tiers of the stored, their eyes catching; his head goes up to them
  //   90 .. 124  THE DOOR, FROM A QUARTER ROUND (`door`): the lens by the corridor's left wall, 2.6 m before the door: his hang is read as in the travelling shot,
  //              his face lifted to us; the door comes down between (3.75 to 5.0 s), its stencil STORAGE 05 pale on its second panel; it lands, bounces a finger's
  //              breadth and settles; dust goes out along the floor; the lens is shaken once
  const THR = { at: 0, racks: [2.85, 3.3] /* v11 jaw10 jawstore10: (review27 new 28; was 3.3 to 3.85: his head was still up at the racks when the set-up changed at 3.75 s and came back to the lens in two frames of the next: it goes up as the wave of eyes passes and is back on the lens 0.15 s before the change) */ }, THR_CAM = () => ({ track: { from: [-1.3, 1.0, 14.35], v: 1.3, y1: 0.9, look: [0.3, 0.72, 0.1], focal: 28 }, low: { off: [0.1, 0.78, -1.95], look: [0.25, 1.95, 3.2] /* v11 jaw10 jawstore9: (was 2.3: his head at the foot of the frame) */, focal: 20, fstop: 4 }, door: { pos: [-1.25, 0.75, 18.6], look: [0.1, 0.95, 0.0], focal: 30 }, fstop: 2.8, lampCut: 17.5, ev: 0.0, day: 1.2, ...(odK().thr || {}) });
  /** The lens of the first and of the third set-up at shot time tau: { pos, look, focal } (the corridor's own metres). */
  const thrLens = tau => { const C = THR_CAM(), zh = DK.z0 + A.v * tau; if (tau * 24 >= GAL.at - 0.5 && tau * 24 < GAL.to - 0.5) return { pos: [C.low.off[0], C.low.off[1], zh + C.low.off[2]], look: [C.low.look[0], C.low.look[1], zh + C.low.look[2]], focal: C.low.focal, fstop: C.low.fstop };      // v11 jaw10 jawstore7: (the low lens before him)
    if (tau * 24 >= GAL.to - 0.5) return { pos: C.door.pos, look: [C.door.look[0], C.door.look[1], zh + C.door.look[2]], focal: C.door.focal };
    const T = C.track, u = clamp(tau / (GAL.at / 24)); return { pos: [T.from[0], lerp(T.from[1], T.y1, u), T.from[2] + T.v * tau], look: [T.look[0], T.look[1], zh + T.look[2]], focal: T.focal }; };
  const GAL = { at: 60, to: 90 } /* v11 jaw10 jawstore6: (was 92 to 108) */, GAL_CAM = () => ({ pos: [-0.8, 2.3, 23.0], drift: 0.5, look: [1.55, 4.3, 25.3], focal: 40, fstop: 4, focus: [1.27, 4.0, 25.2], lampCut: 17.5, ev: 0.0, day: 1.2, sky: 13, ...(odK().gal || {}) });
  const galAt = t => { const f = (t - cut('dark')) * 24; return f >= GAL.at - 0.5 && f < GAL.to - 0.5; };
  const BLK = () => ({ at: 125, shut: DK.shut, pos: [0.42, 0.95, 22.25], focal: 32, wave0: 2.55 /* v11 jaw10 jawstore6: (were z 21.85 and 3.85) */, glow: 0.55, ...(typeof odK().black === 'object' ? odK().black : {}) });      // v11 jaw10 jawstore5: (was a switch, default off: it is the scene's end now, AFTER the shutter has landed)
  const blackAt = t => { const B = BLK(); return !!B && t - cut('dark') >= B.at / 24 - 1 / 48 /* v11 jaw10 jawstore7: (no upper end any more: fault N3 of cut r3c: the cut's LAST frame of out_dark was one frame of the door's corridor face: whatever instant the shot is asked for at or after its end, it is the black) */; }, shutOf = () => (BLK() ? BLK().shut : DK.shut);
  const thrAt = t => t - cut('dark') >= THR.at / 24 - 1 / 48 && t < cut('back') - 1 / 96 && !blackAt(t) && !galAt(t) /* v11 jaw10 jawstore4, jawstore5 */;
  const DARK_LAMP = t => ({ x: 0.95, y: 0.22, back: 3.0, cd: 40, cut: 9.6, decay: 1.3, ev: -0.2, day: 1.2, ambient: 0.008, env: 0.08, ...pick(odK().lamp, t) });
  const pose = (t, dir = null) => { const D = dir || direction(t); for (const id of ids) { D[id].tau = t; poseWalker(actors[id], D[id], O); } darkPose(t); return D; };

  // the table: where the smallest's head, eyes and chest are, and how high every foot is (every 1/48 s)
  const dt = 1 / 48, t0 = -0.5, n = Math.ceil((OUT_DUR + 1) / dt) + 1, tab = { head: new Float32Array(n * 3), eyes: new Float32Array(n * 3), chest: new Float32Array(n * 3) }, feet = {}; for (const id of ids) feet[id] = [new Float32Array(n), new Float32Array(n)];
  const hero = actors.glm53, sH = C.s.glm53, vis = ids.map(id => actors[id].rig.root.visible);
  for (let i = 0; i < n; i++) { pose(T0 + t0 + i * dt); const h = hero.rig.worldPos('Head', _v), q = hero.rig.worldQuat('Head', _q); tab.head.set([h.x, h.y, h.z], i * 3); const e = _w.set(...EYE_LOCAL).multiplyScalar(sH).applyQuaternion(q).add(h); tab.eyes.set([e.x, e.y, e.z], i * 3);
    tab.chest.set(hero.rig.worldPos('Spine2', _v).toArray(), i * 3); for (const id of ids) { feet[id][0][i] = actors[id].rig.worldPos('LeftToeBase', _v).y - O[1]; feet[id][1][i] = actors[id].rig.worldPos('RightToeBase', _v).y - O[1]; } }
  ids.forEach((id, i) => { actors[id].rig.root.visible = vis[i]; });
  const rd = (arr, x) => { const k = Math.floor(x), f = x - k, a = k * 3, b = a + 3; return [lerp(arr[a], arr[b], f), lerp(arr[a + 1], arr[b + 1], f), lerp(arr[a + 2], arr[b + 2], f)]; };
  const at = tau => { const x = clamp((tau - t0) / dt, 0, n - 1.001), o = {}; for (const k in tab) o[k] = rd(tab[k], x); return o; };
  const smooth = (name, tau, win = 0.5) => { let s = [0, 0, 0], m = 0; for (let k = -4; k <= 4; k++) { const w = 5 - Math.abs(k), p = at(tau + k * win / 8)[name]; s = [s[0] + p[0] * w, s[1] + p[1] * w, s[2] + p[2] * w]; m += w; } return [s[0] / m, s[1] / m, s[2] / m]; };
  const steps = []; for (const who of ids) feet[who].forEach((arr, k) => { let up = false; for (let i = 1; i < n; i++) { const y = arr[i]; if (!up && y > 0.058) up = true; else if (up && y < 0.036) { up = false; const tau = t0 + i * dt; if (tau >= 0 && tau < OUT_DUR) steps.push({ t: +(T0 + tau).toFixed(3), foot: k ? 'R' : 'L', who }); } } });
  steps.sort((a, b) => a.t - b.t);

  // ---- cameras (the corridor's own metres, given to the film in world space) -----------------------------------------------------------------------------------
  const cut = k => T0 + CUT[k] / 24, zStop = A.start.glm53[1] - walked53((A.slow[1] + A.go[0]) / 2);
  const shots = [
    // 1. The door: low on the middle line, a wide lens. The corridor's ribs go away to the tall bright doorway and the word over it; the wet floor carries the door's
    //    light all the way to the lens; three figures, black against it, walk into it. A slow push. (It holds for the whole scene if the second shot is left out.)
    { name: 'out_door', a: cut('door'), b: cut('back'), spp: 64, place: 'out', fadeIn: 0.5, cam: t => { const tau = t - T0, u = ramp(tau, -0.6, OUT_DUR + 0.6, ease.sine);
        // v11 r3 fight round 2 (the watchers: "three small grey shapes in a white door; only GLM 5.3 on a back says who ... nearly a still"): it stood 6.5 to 10 m behind them
        //  ([0.16, 2.02, 16.2 -> 13.8]). It stands 3.7 m behind HER now, to one side: her back and her name near, the tall door and the word over it, the two who go on small in the
        //  light: she slows, and stops, and they do not.
        return { pos: Wd([0.78, lerp(1.86, 1.9, u), lerp(13.5, 12.7, u)]), look: Wd([-0.2, lerp(2.0, 1.94, u), 0]), focal: 32, fstop: 4, focusOn: smooth('chest', tau), sway: 0.003 }; } },
    // 2. The one that stops: from behind its left shoulder, a long lens, its head right of the middle and the door's glare left of it, the other two going into the
    //    glare, soft. Its head comes round to the lens: two amber eyes. Then it turns away and goes, and the lens stays where it is.
    { name: 'out_back', a: cut('back'), b: cut('end'), spp: 64, place: 'out', fadeOut: 0.6, cam: t => { const tau = t - T0, u = ramp(tau, CUT.back / 24 - 0.4, OUT_DUR + 0.4, ease.sine), h = smooth('head', tau, 0.6), hl = L(h);
        // v11 jaw10 jawstore7: THE RACK: while she looks at the two who walk on (OUT_ACT.glance, DK.len later) the focus goes from her eyes OUT to them, the line they go to and the
        //  Register beyond (`far`), is there for a second, and comes back to her as her eyes do
        const rk = window_(tau, DK.len + A.glance[0] - 0.2, DK.len + A.glance[1] + 0.02, 0.22, 0.22), ey = smooth('eyes', tau, 0.4), far = Wd([1.0, 1.3, -6]) /* v11 jaw10 jawstore8: (was [2.6, 1.3, -18]: the two are nearer now: sharp from 11 m to 35 m) */, fo = [lerp(ey[0], far[0], rk), lerp(ey[1], far[1], rk), lerp(ey[2], far[2], rk)];
        return { pos: Wd([lerp(-0.95, -0.89, u) /* v11 jaw10 jawstore9: (was -1.22 to -1.16: Kimi stood cut by the left edge) */, lerp(1.42, 1.44, u), zStop + lerp(2.95, 2.7, u)]), look: Wd([hl[0] - 0.33, lerp(1.38, 1.41, u), lerp(hl[2], zStop, 0.6)]), focal: 75, fstop: 5.6 /* v11 jaw10 jawstore5, jawstore6: (was 2.8, then 4: the two who leave and the city behind them keep a shape) */, focusOn: fo, sway: 0.002 }; } },
    // v11 r2 taken: 3. What it looked back at: the other way down the same corridor, from over a standing head (from low behind them the frame was three backsides). Two black backs and the white one hanging between them,
    //    its feet trailing on the wet floor, go away from the day towards a low doorway with no light in it, STORAGE over it; its head is turned back to us, to the light,
    //    two blue eyes; they go in under the lintel and the shutter comes down.
    // v11 r3 fight round 2 (the watchers: "three dolls in a cupboard ... the plainest picture of the scene"; "begin close: his head and shoulders between the two backs, receding, so
    //  that the shutter's edge is seen to cross his face"): it was high (2.3 m), wide (35 mm) and five metres off. Now at the height of a chest, 3.4 m before him as it begins, a
    //  50 mm lens, all but still: his face and the two black backs fill the frame and go from it, down to three small figures in the doorway under the word.
    //  (After two renders, lab/v11/fix/fight/work/r2/s_l0_dark_*.jpg and s_l2_out.jpg: from straight before him a body hauled backwards is seen down its own length, its
    //   legs coming at the lens: it reads as a body sitting, whatever it does. The lens stands by the corridor's wall now, three metres before him and 1.25 m to one side:
    //   his body is seen aslant, hung back from the two hands, his legs long before him, his heels on the floor. It FOLLOWS him: round, as the three go from it, and up 6
    //   degrees, so that the word STORAGE, above the frame as the shot begins, comes down into it whole, and the floor of the doorway is in it for the shutter to land on.
    //   His eyes are on this lens to the last: darkPose.)
    { name: 'out_dark', a: cut('dark'), b: cut('end'), spp: 64, place: 'out', fadeOut: 0.6, cam: t => { const c = darkCamAt(t - cut('dark')), h = darkHead();
        // v11 jaw10 jawstore2: from IN.at on the set-up is INSIDE the store (see IN)
        // v11 jaw10 jawstore3: from THR.at on: the threshold (see THR)
        // v11 jaw10 jawstore4: (the other ending, see BLK) (the threshold tilts up and opens, see THR)
        if (blackAt(t)) { const B = BLK(); return { pos: Wd(B.pos), look: h ? [h[0], h[1] + 0.12, h[2]] : Wd([0, 1.1, 24]), focal: B.focal, fstop: 2.8, focusOn: h || Wd([0, 1.1, 24]), sway: 0.0015 }; }
        // v11 jaw10 jawstore5: the gallery; the threshold that follows him, and its tight framing (see the plan at THR)
        if (galAt(t)) { const q = thrLens(t - cut('dark')); return { pos: Wd(q.pos), look: Wd(q.look), focal: q.focal, fstop: q.fstop, focusOn: h || Wd(q.look), sway: 0.0015 }; }      // v11 jaw10 jawstore7: (was GAL_CAM's lens over the black heads: the low lens before him, thrLens)
        if (thrAt(t)) { const C = THR_CAM(), tq = t - cut('dark'), q = thrLens(tq), sh = tq > DK.shut[1] ? 0.007 * Math.exp(-(tq - DK.shut[1]) / 0.07) * Math.sin((tq - DK.shut[1]) * 95) : 0 /* v11 jaw10 jawstore7: (the lens is shaken as the door lands) */; return { pos: Wd([q.pos[0], q.pos[1] + sh, q.pos[2]]), look: Wd(q.look), focal: q.focal, fstop: C.fstop, focusOn: h || Wd(q.look), sway: 0.0015 }; }
        if (insideAt(t)) { const C = IN_CAM(), u = ramp(t - cut('dark'), IN.at / 24, DL0 /* v11 jaw10 jawstore3: (was DK.len: the push keeps its pace) */, ease.sine); return { pos: Wd([C.pos[0], C.pos[1], C.pos[2] - C.push * u]), look: Wd(C.look), focal: C.focal, fstop: C.fstop, focusOn: Wd(C.focus), sway: 0.0015 }; }
        return { pos: Wd(c.pos), look: Wd(c.look), focal: c.focal, fstop: 2.8, focusOn: h || Wd([0, 1.2, DK.z0 + 1]), sway: 0.002 }; } },
  ];
  // v11 r3 fight: the three set-ups in their new order (door, dark, back), each ending where the next begins; hard cuts (no fade in from the hall, none out to the ending)
  { const [door, back, dark] = shots; door.b = cut('dark'); door.fadeIn = 0; dark.b = cut('back'); dark.fadeOut = 0; back.b = cut('end'); back.fadeOut = 0; shots.splice(0, 3, door, dark, back); }
  const shotAt = t => { for (let i = shots.length - 1; i >= 0; i--) if (t >= shots[i].a) return shots[i]; return shots[0]; };

  /** Levels of the place for a shot at film time t (set on out.params), and the exposure and the grade daylight wants (cold highlights, no red halation round the door). */
  const look = (t, name) => { const P = out.params, base = { day: 60, dayHaze: 1.0, bounce: 26, ambient: 0.035, sky: 46, sign: 0.5, env: 1.0, apron: 0.35 };
    { const a53 = globalThis.film && globalThis.film.actors && globalThis.film.actors.glm53, u = a53 && a53.look && a53.look.raw; if (u && u.uNmF) u.uNmF.value.w = name === 'out_back' ? 1.5 : 0; }      // v11 jaw10 jawstore9: (N20) her name's letters 2.5 times as bright in out_back: they read through the blur of her turn (namemark.js uNmF.w)
    const by = { out_door: { ev: 0.0, dayHaze: 0.36, sky: 3.4, day: 30, apron: 0.12 } /* v11 jaw10 jawstore9: (a stop down outside: sky 6.5, day 44) */ /* v11 jaw10 jawstore7: (fault B12 again: 3 to 3.8 % of the frame over 250: sky 12 -> 6.5, the day's own light 60 -> 44) */, out_back: { ev: -0.25, dayHaze: 0.08, bounce: 14, ambient: 0.034, sky: 24, day: 48 /* v11 jaw10 jawstore10: (sky 30, day 60: a third of a stop off the ground outside so that the puddles' sky is brighter than it) */, apron: 0.07 /* v11 jaw10 jawstore9 */ } }[name] || { ev: 0 };      // v11 jaw10 jawstore6: (review25 B12: the doorway was 8 % clipped white: the sky one stop down in out_door (46 -> 12: two stops; at 23 it was still all white) and two thirds of a stop in out_back, less haze over the two who leave and the city, a little more of the sky's own light on their backs; were { ev: 0, dayHaze: 0.5 } and { ev: -0.25, dayHaze: 0.24, bounce: 14, ambient: 0.02 })
    // v11 r2 taken: the dark end: exposed for what the far door's day leaves on three figures 17 m in; the shutter by the set-up's own seconds
    if (name === 'out_dark') Object.assign(by, { ev: globalThis.__outDarkEv ?? 0.25, day: 9, dayHaze: 0.3, bounce: 26, ambient: 0.03, env: 0.25, sign2: 0.06, shutter: (() => { const tq = t - cut('dark'), S = shutOf(), TH = DK.thud || [0, 1], x = tq - S[1]; return x <= 0 ? ramp(tq, S[0], S[1], u => u) : 1 - (TH[0] / 2.5) * Math.exp(-x / (TH[1] / 3)) * Math.abs(Math.cos(x * Math.PI / (TH[1] / 2.5))); })() /* v11 jaw10 jawstore6: one pace; jawstore7: and the settle (DK.thud) */ });
    // v11 r3 fight: (the director's note, 30 Nov 03:45: the dark end was lit evenly from nowhere. For this set-up the place's low lamp is brought down the corridor to stand for the day that
    //  comes along the wet floor behind them: it throws their three shadows up the wall, and they sink into the doorway as the three go in; the flat light is taken down)
    { const b = out.lights && out.lights.bounce; if (b) { const h = b.userData.home || (b.userData.home = { p: b.position.clone(), d: b.distance, c: b.castShadow, k: b.decay }), dk = name === 'out_dark';
        b.position.copy(h.p); b.distance = h.d; b.castShadow = h.c; b.decay = h.k;
        // v11 r3 fight round 2 (the watcher: "a hard lamp from the lens side turns the black guards mid grey ... the three are lit as brightly inside the doorway as outside it ... the
        //  light is a flashlight"): it was at 0.3, 0.32, 1.4 m before them, 36 cd, reaching 18 m. Now lower, further back and to one side (it rakes the floor and the wall), weaker, the
        //  picture printed down, and its light ENDS a step inside the doorway (cut: three's range): they go into the dark as the shutter comes down.
        if (dk) { const Lp = DARK_LAMP(t); b.position.set(Lp.x, Lp.y, DK.z0 - Lp.back); b.distance = Lp.cut; b.decay = Lp.decay; b.castShadow = true; Object.assign(by, { day: Lp.day, bounce: Lp.cd, ambient: Lp.ambient, env: Lp.env, ev: Lp.ev }); }
        // (the watchers of `out_back`: "her last close-up is charcoal ... as dark as a black unit": the low lamp stands behind the lens' side of her there, a cold fill on the side she turns to us)
        // (24 cd: four were rendered, 0, 38, 70 and 110, lab/v11/fix/fight/work/r2/s_l0_back.jpg: at 38 and over she is lit, not pale in shadow)
        if (name === 'out_back') { const Bk = { x: -0.75, y: 0.35, back: 1.7, cd: 24, cut: 5, ...pick(odK().back, t) }; b.position.set(Bk.x, Bk.y, zStop + Bk.back); b.distance = Bk.cut; b.decay = 2; Object.assign(by, { bounce: Bk.cd }); } } }
    base.shutter = 0; base.sign2 = 0.16;
    // v11 jaw10 jawstore2: inside the store the corridor's low lamp reaches in over the sill (their three shadows come up the aisle to the lens), the far sky is printed down
    if (name === 'out_dark' && (t - cut('dark')) * 24 >= GAL.at - 0.5 /* v11 jaw10 jawstore6: (was insideAt(t): from the gallery on) */) { const C = galAt(t) /* v11 jaw10 jawstore5 */ ? GAL_CAM() : thrAt(t) || blackAt(t) /* v11 jaw10 jawstore3, jawstore4 */ ? { sky: 13, ...THR_CAM() } : IN_CAM(), b = out.lights && out.lights.bounce; if (b) b.distance = C.lampCut; Object.assign(by, { sky: C.sky, ev: (by.ev || 0) + C.ev, day: C.day }); }
    Object.assign(P, base, by); delete P.ev;
    // v11 jaw10 jawstore2: the store's own clock (src/world/outstore.js): seconds into `out_dark`, or asleep
    P.storeTau = name === 'out_dark' ? t - cut('dark') : -10; P.storeT = t;
    // v11 jaw10 jawstore4: what the store does in the other ending (BLK): its banks cut out as the shutter lands, its wave is sooner, and in the black the stored's eyes glow
    { const B = BLK(), bl = name === 'out_dark' && blackAt(t); P.storeOff = B.shut[1] - 0.1 /* v11 jaw10 jawstore5: (the banks cut out as the shutter lands) */; P.storeWave0 = B.wave0; P.storeGlow = name === 'out_dark' ? B.glow * (bl ? 1 : 0.5) * ramp(t - cut('dark'), B.wave0 + 0.2, B.wave0 + 0.9) : 0 /* v11 jaw10 jawstore6: (was only in the black: every stored one's eyes are on from the wave to the end: lit in one set-up, they are lit in the next) */; P.storeGal = name === 'out_dark' && galAt(t) ? 1 : 0; P.bankHaze = name === 'out_dark' && galAt(t) ? 0 : 0.3 /* v11 jaw10 jawstore5: (in the gallery the soffit is in the frame: the banks' glow in the haze there read as a lamp) */;
      { const x = name === 'out_dark' ? t - cut('dark') - DK.shut[1] : -1; P.storeThud = x > 0 ? Math.exp(-x / 0.3) : 0; P.storeSkirt = x > -0.17 && x < 3 ? [ramp(x, -0.17, 0.02) * Math.exp(-Math.max(x, 0) / 0.5), x + 0.17] : null; /* v11 jaw10 jawstore10: (the skirt of dust: the air under the door is driven out from four frames before it lands: outrich.js) */ }      // v11 jaw10 jawstore7: (the dust the door's landing drives out along the floor: src/world/outrich.js)
      if (bl) { P.bounce = 0; P.day = 0; P.ambient = 0.014; P.env = 0.08; P.sky = 0; /* v11 jaw10 jawstore10: (were 0.033, 0.18: they lit HIM as much as the room; the room has its own light now: outstore.js store-back) */ /* v11 jaw10 jawstore8: the room carries the level, not his face */ } P.storeSlit = bl ? 1 : 0; }      // v11 jaw10 jawstore7: (fault N24: the black was 10 of 255: a blade of the corridor's light through the door's slit of glass, on his face: src/world/outstore.js)
    return { exposure: by.ev || 0, grade: { halation: 0.0, bloomMix: 0.1, bloomAdd: 0.01, highTint: [0.97, 1.0, 1.05], shadowTint: [0.9, 0.98, 1.1], saturation: 1.08, vignette: 0.3 } }; };
  const cues = [{ t: T0 + A.slow[1], type: 'stop' }, { t: T0 + A.back + 0.1, type: 'servo' }, { t: T0 + A.away + 0.1, type: 'servo' }, { t: T0 + A.go[0], type: 'go' },
    // v11 r2 taken: the dark end: the shutter starts down, and is down
    { t: cut('dark') + DK.shut[0], type: 'shutter' }, { t: cut('dark') + DK.shut[1], type: 'shutter-down' }];
  // v11 r3 fight: the cues in the new order: its stop (first set-up); the shutter; the servo of its look back, DK.len later; its turn
  cues.length = 0; cues.push({ t: T0 + A.slow[1], type: 'stop' }, { t: cut('dark') + DK.shut[0], type: 'shutter' }, { t: cut('dark') + DK.shut[1], type: 'shutter-down' }, { t: T0 + DK.len + A.back + 0.1, type: 'servo' }, { t: T0 + DK.len + A.glance[0], type: 'servo' }, { t: T0 + DK.len + A.glance[1] - 0.3, type: 'servo' }, { t: T0 + DK.len + A.turn[0], type: 'turn' });
  return { T0, shots, duration: OUT_DUR, inside: IN /* v11 jaw10 jawstore2 */, threshold: THR /* v11 jaw10 jawstore3 */, track: t => at(t - T0), trackTau: at, smooth, steps, cues, look, pose, direction, shotAt, C, zStop };
}
