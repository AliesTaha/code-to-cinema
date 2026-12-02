// takencrowd.js (v11 round two, piece "taken"): the hall is ordered out. In the scene HELD BACK (src/film/taken.js, HELD.order / HELD.rise) the 444 get up, row after
//   row from the door end, and file out: each half row turns away from the central aisle, goes back between its chairs, along behind its row to the hall's edge and up
//   it towards the door. Everything is a pure function of the scene's seconds; outside the scene every instance is put back exactly as the film has it.
// How:  the getting up is the hall's own sitting down (src/film/hall2.js: its cues and baked clips) played backwards: the crowd's cue clock is run back from "all seated"
//       to "all standing", so each one rises by its own clip, its chair goes back, and it is left in its own standing loop. No new clip.
//       The leaving is one more baked loop (the walk clip, `tkWalk`) and each walker's place and heading set from its own path every sub-frame (crowd.setInstance).
// Who goes when: one file a block of eight rows and a side, so that no file ever crosses another: block 0 (rows 0 to 7, nearest the door) goes up the edge of the nave
//       (x = 12.25) and in at the door; blocks 1, 2, 3 go out between the columns and up three lanes under the gallery (x = 15.0, 16.3, 17.6), where they are lost in
//       the dark at the hall's end. Within a block the rows leave one after another, each timed so that its seven fall in behind the last of the row before, 1.2 m
//       apart, nobody ever in anybody's place: the block of the candidates' own row (rows 8 to 15) from that row backwards; the block beyond the cross aisle (16 to 23)
//       on the candidates' side from its far row backwards as well, so that its rows next the cross aisle stand at their desks to the scene's end: the cross aisle is
//       where the candidate is taken, where GLM 5.3 is thrown down and where the lenses stand, and nobody walks through it. They stand and do nothing.
//   film.js:  bake.push(...takenBake(rig0));                              (with the crowd's other bake entries)
//             takenCrowd(F, ts, st, view, chairs, H2M.cueClock(ts));      (every sub-frame, after the film's own crowd.update and chairs.update)
import { DESK, allDesks, deskZ, HALL, CAST, heroDesk } from '../world/layout.js';      // v11 crowd3: (CAST, heroDesk: where he sits)
import { X } from './story.js';
import { clamp, lerp, ease, ramp, hash1 } from './util.js';
import { HELD } from './taken.js';
import { SIT, SLOOK } from './hall2.js';      // v11 crowd3: (when a sitting clip has its chair drawn in: SIT.<A|B|C>.in[1])

// v11 crowd3: (finding 17: "the board says LEAVE THE HALL and all 448 stay seated; two seconds later in the next angle every one is standing") THE GETTING UP IS SEEN
//   INSIDE x_held_rise. Measured on the posed page (lab/v11/fix/crowd3/tools/riseprobe.js): at the end of that shot (scene 19.0 s) 163 of the 444 were on their feet,
//   all of them far rows; at 18.5 s, five. The sitting clip played backwards began with its last 0.8 to 1.1 s (the hands going to the keys, the feet settling: a
//   sitter that WAITS has its hands at the desk's edge or in its lap) and with the cue's `hold` (seated, it waits for BEGIN), a second and more in which nothing rose.
//   Inside the scene each cue now begins where its chair is drawn in (SIT.in[1] + `lead` seconds of the clip: a NEGATIVE hold, crowd.js cueDur), is played `quick`
//   times faster, and the wave takes `wave` seconds from the board end to the door: the far rows rise from 17.2 s, the rows before the lens are up as the shot
//   ends, the rows behind the lens finish in the next two shots. NOBODY IS UP LATER THAN BEFORE, and every walker sets off at the instant it did (its `dep` is
//   made from the old times, P[i].up): the filing out, the rows that stand through the fight and every picture after x_held_liftup are what they were.
// v11 crowd4: (the director: "the stand-up is brisk: half a second: give the body weight (hands to the desk, a push, the chair) while keeping the count at the cut")
//   Each unit's getting up is now ITS OWN CURVE through its sitting clip backwards, not one clock for all: for `plant` of its `T` seconds it is still on its seat, its
//   hands at the desk's edge, and thrusts its chair back (the clip from where the chair is in to where the body landed, eased in and out: it ends still: the hands
//   are planted); then it pushes itself up, fast at first and settling (ease out) over the rest. The cue's `at` is written every sub-frame from the scene's seconds
//   (riseS), the clip at its own rate. To keep the count at the cut (403 of 444 up at scene 19.0 s) the wave is shorter (`wave`, `jit`): the hall rises as a
//   swell from the board end, each body taking 1.25 to 1.37 s where it took 0.85.
/* v11 crowd5: (the director: 'bring the rise back to a travelling wave that carries past the cut') wave 1.2 -> 1.65: the rows before the lens are pushing up as x_held_rise ends, the rows behind it rise through x_held_close and x_held_liftup. */
/* v11 crowd6: (the fight's owner, 1080 stills of x_held_rise: "every candidate in frame is still seated on 89205, 89215 and 89228 while the board says LEAVE THE
   HALL: start the wave in the rows nearest the lens within the shot's first frames so risen bodies cross the lower half of the frame") The shot is 1.25 s now and
   the wave began at the far end. THE WAVE NOW BEGINS AT THE LENS: row `from` (the first row before x_held_rise's lens) goes first, 0.05 s after the order, and
   the wave runs from it both ways, to the board and to the doors (where x_held_dark's lens looks down on the rows that are rising in ITS second). The `near` rows
   either side of `from` get up in `Tn` seconds with a shorter plant: they are on their feet by scene 17.8 s, in the shot. */
/* v11 crowd7: (the director: 'on 89205 they are all still seated under LEAVE THE HALL: start the first rows a few frames earlier or ease the brisk 0.9 s') `early`: the rows at the lens begin 0.09 s before HELD.rise, on the shot's first frame (their hands go to the desk's edge and their chairs back as the word is struck on); Tn 1.0 s with a longer plant (0.36): anticipation, then up. */
export const riseT0 = () => HELD.rise - RISE.early;
/* v11 crowd8: (the director: 'the anticipation may start, but nobody leaves a chair before the word is whole') `word`: seconds after HELD.order at which LEAVE THE HALL stands whole on the board (0.42: frame 89213 in look 1 of crowd7; the Eye swarm is making the change clean): each unit's plant lasts at least until then. */
export const RISE = { word: 0.42, early: 0.09, from: 10, near: 3, Tn: 1.1, plantN: 0.36, wave: 1.65, jit: 0.12, T: [1.25, 0.12], plant: 0.42, lead: 0.05 };
/** When crowd desk d begins to get up (scene seconds), as plan() has it unless that would be later than the film had it. */
export const riseGo = d => riseT0() + RISE.wave * Math.max(0, Math.abs(d.r - RISE.from) - 1) / Math.max(RISE.from, DESK.rows - 1 - RISE.from) + RISE.jit * hash1(d.index * 71 + 5);
const SEAT_Z = DESK.seatZ, WS = 1.569, V = 1.45, GAP = 1.2, TURN = 0.55, RATE = 1.5, LANES = [12.25, 15.0, 16.3, 17.6], COLZ = HALL.colZ;
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** The walk clip as one more loop of the crowd's bake (film.js adds it to the list it gives createCrowd). */
export function takenBake(rig0) { const d = rig0.clips.walk ? rig0.clips.walk.duration : 0.9667, home = () => { rig0.root.position.set(0, 0, 0); rig0.root.rotation.set(0, 0, 0); rig0.root.updateMatrixWorld(true); };
  return rig0.clips.walk ? [{ name: 'tkWalk', duration: d, frames: Math.round(d * 60), pose: tl => { home(); rig0.reset(); rig0.sampleClip('walk', tl, { inPlace: true }); } }] : []; }

/** A way through points [x, z]: at(d) -> { x, z, yaw } d metres along it, the heading turned over the half metre round each corner. */
function poly(pts) { const seg = []; let s = 0; for (let i = 1; i < pts.length; i++) { const dx = pts[i][0] - pts[i - 1][0], dz = pts[i][1] - pts[i - 1][1], l = Math.hypot(dx, dz); if (l < 1e-6) continue; seg.push({ s, l, a: pts[i - 1], yaw: Math.atan2(dx, dz), ux: dx / l, uz: dz / l }); s += l; }
  const turn = (a, b, u) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * u; };
  return { total: s, yaw0: seg[0].yaw, at: d => { d = clamp(d, 0, s); let i = 0; while (i < seg.length - 1 && d > seg[i].s + seg[i].l) i++; const g = seg[i], u = d - g.s; let yaw = g.yaw; const R = 0.3;
      if (u < R && i > 0) yaw = turn(seg[i - 1].yaw, g.yaw, 0.5 + 0.5 * sm(u / R)); else if (g.l - u < R && i < seg.length - 1) yaw = turn(g.yaw, seg[i + 1].yaw, 0.5 * sm(1 - (g.l - u) / R));
      return { x: g.a[0] + g.ux * u, z: g.a[1] + g.uz * u, yaw }; } }; }
/** z at which a walker may go out between the columns: its own lane's, or, where a column stands in the way, the nearest clear one. */
const clearZ = z => { for (const c of COLZ) if (Math.abs(z - c) < 0.95) return z < c ? c - 0.95 : c + 0.95; return z; };

// v11 crowd3: THE HALL STANDS AND LOOKS BACK AT THE ONE WHO HAS NOT RISEN (findings 16/17's neighbour: "nobody is an NPC"; the owner loved "crowd heads coming to
//   him"). From HELD.rise the 444 were the film's stiffest people: each got up, faced the board and stood in its standing loop while he was seized, hauled past them
//   and his friend was thrown down among them. Now each, once on its feet (and until it turns to file out), LOOKS: at him (those beyond him over a shoulder, with
//   the trunk: the high wide x_held_rise sees a hall of visors come round to the lens); it follows him as he is taken; after GLM 5.3 runs, most of those near her
//   look at her, down at her when she is on the floor. Nobody helps and nobody dares look long: each look is whole, then the head SNAPS back to the board (a sixth
//   of a second) and stays there a moment before it comes round again, each in its own time. The ring nearest flinches as he is seized and as she is struck.
//   Poses: hall2.js's standing looks (stLook0 / stLookD / stLookF, rows of yaw). Layers: while it comes into the look, its standing loop under stLook0 at yaw 0;
//   in it, stLook0 at the look's yaw with ONE of stLookD (the look's pitch) or stLookF (the flinch) over it. A pure function of the scene's seconds and of where
//   the film has the two this sub-frame (they are posed before the crowd). Numbers: LOOKS. `?k={"standLook":0}` switches it off.
export const LOOKS = { all: 13, share: 0.8, ring: 6.5, speed: 11, look: [1.5, 3.1], front: [0.45, 1.1], snap: 0.17, recoil: 7 /* v11 crowd5 */, rate: 290 /* v11 crowd4: degrees a second a turn or a snap may average: 126 degrees take 0.43 s */, her: 0.65, herRing: 11 };
const sms = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const headOf = (F, id, fb) => { const a = F.actors && F.actors[id]; if (a && a.rig && a.rig.root.visible && a.headWorld) { const v = a.headWorld(); if (Number.isFinite(v.x + v.y + v.z)) return [v.x, v.y, v.z]; } return fb; };
function standLook(F, crowd, L, tau, on) { const own = (crowd.tkOwn ||= new Uint8Array(L.N)), I = L.look || (L.look = (() => { const k = n => crowd.loops.findIndex(l => l.name === n), c0 = CAST[0], hd = heroDesk(c0);
    return { l0: k('stLook0'), lD: k('stLookD'), lF: k('stLookF'), lR: k('stLookR'), lC: k('stLookC'), hx: hd.x, hz: hd.z + SEAT_Z, st: new Uint8Array(L.N) }; })());
  if (I.l0 < 0 || I.lD < 0 || I.lF < 0) return;
  const yawU = y => clamp((y - SLOOK.y0) / (SLOOK.y1 - SLOOK.y0)), DEG = Math.PI / 180;
  const him = on ? headOf(F, 'glm54', [I.hx, 1.25, I.hz - 0.1]) : null, her = on && tau >= HELD.dash - 0.2 ? headOf(F, 'glm53', null) : null;
  for (let i = 0; i < L.N; i++) { const p = L.P[i], c = crowd.cues.get(i); if (!c) continue;
    // (engaged: from the instant it is on its feet until it turns to file out; e: 0..1 into the look's own poses and out of them)
    const t0 = L.up2[i] + 0.02, t1 = Number.isFinite(p.dep) ? p.dep - TURN - 0.12 : 1e9, e = on && L.take[i] ? sms((tau - t0) / 0.1) * (1 - sms((tau - (t1 - 0.3)) / 0.3)) : 0;
    if (e <= 0) { if (own[i]) { own[i] = 0; c.own2 = false; crowd.setInstance(i, { loop2: 0, offset2: 0, speed2: 1, mix: 0 }); if (L.lookB[i]) { c.before = L.lookB[i]; c._key = undefined; } } continue; }
    own[i] = 1;
    const h = n => hash1(p.d.index * 211 + n * 37 + 11), x = p.pos0[0], z = p.pos0[1], cs = Math.cos(p.yaw0), sn = Math.sin(p.yaw0);
    // whom: him; after she runs, most of those near her look at her (the change is a sweep of the head)
    let tx = him[0], ty = him[1], tz = him[2];
    if (her && h(1) < LOOKS.her) { const dh = Math.hypot(her[0] - x, her[2] - z); if (dh < LOOKS.herRing) { const w = sms((tau - (HELD.dash + 0.15 + dh / LOOKS.speed + 0.3 * h(2))) / 0.45) * sm((dh - 1.3) / 1.6) /* v11 crowd5: (one that she passes within arm's reach does not follow her with its head: at that distance her every step swung it 28 degrees in a frame, x_fight_hold 89578, sitter 194; it keeps to him, and recoils) */; tx += (her[0] - tx) * w; ty += (her[1] - ty) * w; tz += (her[2] - tz) * w; } }
    const dx = tx - x, dz = tz - z, dist = Math.hypot(dx, dz), cx = dx * cs - dz * sn, cz = dx * sn + dz * cs; let yaw = Math.atan2(cx, cz) / DEG;
    // (over which shoulder at one behind it: the side it is on; straight behind, the shoulder towards the aisle: fixed for the scene, a head never goes round the back)
    const sd = L.side[i]; if (sd > 0 && yaw < -110) yaw += 360; else if (sd < 0 && yaw > 110) yaw -= 360; yaw = clamp(yaw, -126, 126);
    const pit = Math.atan2(ty - 1.6, Math.max(0.6, dist)) / DEG, far = 0.75 + 0.5 * Math.min(150, Math.abs(yaw)) / 90;
    // when: the first look as it comes to its feet; then whole looks and snaps back to the board, each in its own time (the clock of its own pattern runs from t0)
    const G1 = LOOKS.look[0] + (LOOKS.look[1] - LOOKS.look[0]) * h(3), G0 = LOOKS.front[0] + (LOOKS.front[1] - LOOKS.front[0]) * h(4), G = G1 + G0, ay = Math.abs(yaw), Tin = Math.max((0.24 + 0.12 * h(5)) * far, ay / LOOKS.rate), snap = Math.max(LOOKS.snap, ay / LOOKS.rate) /* v11 crowd4: (no head goes faster than 25 degrees a frame: a turn of `ay` degrees eased by sms peaks at 1.875 ay / T) */, u = (tau - t0 - 0.1) % G;
    let w = tau - t0 < 0.1 ? 0 : sms(u / Tin) * (1 - sms((u - (G1 - snap)) / snap));
    w *= sms((t1 - 0.34 - tau) / Math.max(0.2, ay / LOOKS.rate));      /* v11 crowd5: (its way back to the front before it leaves takes as long as any other turn: it was 0.2 s whatever the angle: 28 degrees in a frame, x_fight_hold 89578, sitter 194) */      // (at the front before it leaves the look to turn and go)
    // it flinches: as he is seized (the ring round him), as she is struck (the ring round her)
    let fl = 0; { const f = (t, d, R, amp) => { const dt = tau - (t + d / 14 + 0.05 * h(6)); if (d < R && dt > 0 && dt < 0.75) fl = Math.max(fl, amp * (1 - 0.5 * d / R) * sms(dt / 0.09) * (1 - sms((dt - 0.22) / 0.5))); };
      f(HELD.take, Math.hypot(I.hx - x, I.hz - z), LOOKS.ring, 0.7); if (her && Number.isFinite(HELD.hit)) f(HELD.hit, Math.hypot(her[0] - x, her[2] - z), LOOKS.ring + 1, 1); }
    /* v11 crowd5: THE RANK BEHIND THE FIGHT ACTS WITH ITS BODY (they face the action already: a head that turns shows nothing). As she is struck, of those within
       LOOKS.recoil metres of her most RECOIL: a foot goes back, the hips and the trunk with it, and they stay half way back; the others, and those a little further
       off, CRANE: forward over their desks, looking down at her on the floor. Rows stLookR / stLookC (hall2.js), on the second layer; one of them at a time. */
    let rc = 0, cr = 0; if (her && Number.isFinite(HELD.hit) && I.lR >= 0 && I.lC >= 0) { const dH = Math.hypot(1.33 - x, I.hz - 1.52 - z) /* (from where she falls, takenshots.js fall(): a FIXED place: measured from where she is, a unit changed from one row to the other as she moved: 28 degrees in a frame, x_fight_hold 89578) */, dt = tau - (HELD.hit + dH / 14 + 0.06 * h(8)), out2 = sms((t1 - 0.36 - tau) / 0.22);
      if (dt > 0 && dH < LOOKS.recoil && h(9) < 0.7) { rc = sms(dt / 0.14) * (1 - 0.45 * sms((dt - 0.5) / 0.9)) * (1 - 0.35 * dH / LOOKS.recoil) * out2; fl = 0; }
      else if (dt > 0.3 && dH < LOOKS.recoil + 3.5) { cr = sms((dt - 0.58) / 0.55) * (0.6 + 0.4 * h(10)) * out2; fl *= 1 - sms((dt - 0.3) / 0.25); } }      /* (the flinch is out, 0.55 s, before the crane comes in, 0.58 s: one row on the layer at a time) */
    const gate = t => (Number.isFinite(t) ? sms((tau - (t - 0.3)) / 0.22) * (1 - sms((tau - (t + 0.95)) / 0.25)) : 0), dn = clamp(pit / SLOOK.down) * w * (1 - Math.max(gate(HELD.take), gate(HELD.hit))) * (rc > 0 || cr > 0 ? 0 : 1) /* v11 crowd5: (not under a recoil or a crane: those begin inside the blow's gate, where dn is 0) */;
    const yw = yaw * w + 0.7 * Math.sin(tau * 0.9 + 9 * h(7)) * e, U = yawU(yw);
    if (e < 1) { c.before = L.lookB[i]; crowd.setInstance(i, { loop2: I.l0, offset2: yawU(0), speed2: 0, mix: e }); }      // (w is 0 while e < 1: the look's own poses begin and end at yaw 0)
    else { c.before = { loop: I.l0, offset: U, speed: 0 }; crowd.setInstance(i, rc > 0.004 ? { loop2: I.lR, offset2: U, speed2: 0, mix: rc } : fl > 0.004 ? { loop2: I.lF, offset2: U, speed2: 0, mix: fl } : cr > 0.004 ? { loop2: I.lC, offset2: U, speed2: 0, mix: cr } : { loop2: I.lD, offset2: U, speed2: 0, mix: dn }); }
    c.own2 = true; c._key = undefined; } }

let PLAN = null;
/** Every walker's way and when it sets off (seconds of the scene), made once from the crowd as it was built. */
function plan(crowd) { if (PLAN) return PLAN; const desks = allDesks().filter(d => !d.hero), N = desks.length, P = new Array(N), cues = crowd.cues;
  // the getting up: the cue clock runs back at RATE from C0, and inside the scene each instance's own cue is put where the clock, running back, plays its sitting clip
  // backwards from the instant it is to begin to rise (a wave from the board end to the door in WAVE seconds, each a little in its own time): at0[i] = its cue as the film
  // has it, at1[i] = its cue inside the scene. It is on its feet when the clock is back at its cue.
  const C0 = 1000, WAVE = 1.0, at0 = new Float64Array(N), at1 = new Float64Array(N), upT = new Float64Array(N);
  const rate0 = new Float64Array(N), rate1 = new Float64Array(N), hold0 = new Float64Array(N), hold1 = new Float64Array(N), up2 = new Float64Array(N), go2 = new Float64Array(N), cFrom = new Float64Array(N), cSeat = new Float64Array(N), plantOf = new Float64Array(N), riseWord = new Float64Array(N);      // v11 crowd3: (crowd4: cFrom, cSeat)
  for (let i = 0; i < N; i++) { const c = cues.get(i); if (!c) continue; const D = crowd.cueState(i, c.at).duration, d = desks[i], u0 = HELD.rise + WAVE * (DESK.rows - 1 - d.r) / (DESK.rows - 1) + 0.3 * hash1(d.index * 71 + 5); at0[i] = c.at; at1[i] = C0 - D - RATE * (u0 - HELD.rise); upT[i] = u0 + D / RATE;
    // v11 crowd3: (the scene's own playing of the same clip: from where its chair is in, quicker, the wave longer; never up later than upT)
    { const Lc = typeof c.clip === 'string' ? crowd.loops.find(l => l.name === c.clip) : crowd.loops[c.clip], v = SIT[String(Lc.name).slice(3)] || SIT.A; rate0[i] = c.rate || 1; hold0[i] = c.hold || 0; rate1[i] = rate0[i];
      // v11 crowd4: (from: the clip second it starts from; seat: the clip second at which the body is on its chair; Tr: how long its getting up takes)
      const from = Math.min(Lc.duration, v.in[1] + RISE.lead), D1 = from / rate1[i], nearL = Math.abs(d.r - RISE.from) <= RISE.near, Tr = (nearL ? RISE.Tn : RISE.T[0]) + RISE.T[1] * hash1(d.index * 71 + 9); plantOf[i] = nearL ? RISE.plantN : RISE.plant; riseWord[i] = HELD.order + RISE.word; hold1[i] = (from - Lc.duration) / rate1[i];
      let u1 = riseGo(d); if (u1 + Tr > upT[i]) u1 = Math.max(riseT0(), upT[i] - Tr);
      at1[i] = C0 - D1 - RATE * (u1 - riseT0()); plantOf[i] = Math.min(0.62, Math.max(plantOf[i], (riseWord[i] - u1) / Tr)) /* v11 crowd8 */; go2[i] = u1; up2[i] = u1 + Tr; cFrom[i] = from; cSeat[i] = Math.min(from - 0.1, v.a + v.down); } }
  const clock = tau => (tau < riseT0() ? Infinity : C0 - RATE * (tau - riseT0())), upAt = i => upT[i] || HELD.rise;
  for (let i = 0; i < N; i++) { const d = desks[i], s = d.side, o = crowd.instances[i], p0 = o.position.isVector3 ? [o.position.x, o.position.z] : [o.position[0], o.position[2]], block = Math.floor(d.r / DESK.blockRows), lane = LANES[block], zL = p0[1] + 0.99;
    // out of its place as the candidates leave theirs (direction.js exitPlan, mirrored to the outer side): back between its chair and the next, into the lane behind the row
    const pts = [p0, [p0[0] + s * 0.246, p0[1] + 0.043], [p0[0] + s * 0.45, p0[1] + 0.2], [p0[0] + s * 0.6, p0[1] + 0.4], [p0[0] + s * 0.66, p0[1] + 0.535], [p0[0] + s * 0.82, p0[1] + 0.82], [p0[0] + s * 1.12, zL]];
    let join;      // metres from its place to the corner where its file turns up the hall (every member of a half row turns there)
    if (block === 0) { if (Math.abs(p0[0] + s * 1.12) < lane - 0.5 /* v11 owner21 jawcrowd2: (as below: the outermost seat of rows 0 to 7 went 20 cm back to this point; sitters 34, 41, 48, 55 swung 75 degrees in a frame) */) pts.push([s * (lane - 0.45), zL]); pts.push([s * lane, zL + 0.45]); join = poly(pts).total; pts.push([s * lane, 2.5], [s * (lane - 0.5), 3.3], [s * 1.6, 3.3], [s * 1.0, 4.0], [s * 1.0, 11]); }
    // v11 owner21 jawcrowd2: (the one in the outermost seat is already past x = 11.95 when it is behind its row: with that point in its way it went 7 cm BACK and its
    //  heading swung 75 degrees in one frame and back, page scan of x_fight_eyes, sitter 167. The point is left out for it)
    else { const zc = clearZ(zL); if (Math.abs(p0[0] + s * 1.12) < 11.9) pts.push([s * 11.95, zL]); pts.push([s * 12.6, zc], [s * (lane - 0.45), zc], [s * lane, zc + 0.45]); join = poly(pts).total; pts.push([s * lane, 1.5]); }
    P[i] = { d, path: poly(pts), join, up: upAt(i), yaw0: o.rotationY, pos0: p0.slice(), base: null }; }
  // when: for each block and side, the rows in the order they go; each walker's place in its file is fixed by when it passes the corner of the LAST row of the order
  // (the one nearest the door of those still to pass); a later row's corner is further along or further back by the rows' distance
  for (const s of [-1, 1]) for (let b = 0; b < DESK.rows / DESK.blockRows; b++) { const rows = Array.from({ length: DESK.blockRows }, (_, k) => b * DESK.blockRows + k), order = (b === 2 && s === 1) ? rows.slice().reverse() : rows;      // v11 owner21 jawcrowd2: (it was `b === 1 || (b === 2 && s === 1)`: the block of the candidates' own row, 8 to 15, left from row 15 backwards, so rows 15, 14, 13 were gone by the time the lens of x_fight_hold looked down on their desks: an empty hall between two shots of a hall on its feet (the reviewer of 215 s to the end). Now that block goes from the door end as blocks 0 and 3 do: rows 12 to 15, either side of the cross aisle, stand at their desks to the scene's end, as rows 16 to 19 beyond it already did)      // (from the row furthest from the door backwards)
    const W = []; order.forEach((r, q) => { const m = []; for (let i = 0; i < N; i++) if (P[i].d.r === r && P[i].d.side === s) m.push(i); m.sort((a, c) => P[c].d.j - P[a].d.j); m.forEach((i, k) => W.push({ i, n: q * DESK.perSide + k, r })); });
    if (!W.length) continue;
    // every file ends walking towards the door (+Z): a walker's "odometer" at the door line z = 0 is its way to its corner plus the corner's distance from that line
    let need = -1e9; for (const w of W) { const p = P[w.i], e = p.path.at(p.join); w.len = p.join + (0 - e.z); w.rel = w.n * GAP / V - w.len / V; need = Math.max(need, p.up + 0.35 + TURN - w.rel); }
    for (const w of W) P[w.i].dep = need + w.rel; }
  // v11 crowd3: (the standing looks: who takes part, within LOOKS.all metres of him everyone, beyond it LOOKS.share; and over which shoulder at him)
  const take = new Uint8Array(N), side = new Int8Array(N), lookB = Array.from({ length: N }, (_, i) => { const c = cues.get(i); return c ? c.before : null; }); { const hd = heroDesk(CAST[0]), hx = hd.x, hz = hd.z + SEAT_Z;
    for (let i = 0; i < N; i++) { const p = P[i], dx = hx - p.pos0[0], dz = hz - p.pos0[1], cs = Math.cos(p.yaw0), sn = Math.sin(p.yaw0), raw = Math.atan2(dx * cs - dz * sn, dx * sn + dz * cs) * 180 / Math.PI;
      side[i] = Math.abs(raw) > 168 ? (p.d.side > 0 ? 1 : -1) : raw >= 0 ? 1 : -1; take[i] = Math.hypot(dx, dz) <= LOOKS.all || hash1(p.d.index * 211 + 5) < LOOKS.share ? 1 : 0; } }
  PLAN = { P, N, clock, at0, at1, rate0, rate1, hold0, hold1, up2, go2, cFrom, cSeat, plantOf, take, side, lookB /* v11 crowd3: */, cued: false, mod: new Uint8Array(N), before: Array.from({ length: N }, (_, i) => { const c = cues.get(i); return c ? c.before : null; }) /* v11 crowd3: (each cue's own `before`, taken ONCE as the film built it: taken at a walker's first step it could be a look's pose when frames are asked for out of order) */ }; return PLAN; }

/** Every sub-frame, after the film's own crowd.update(st, view, cue) and chairs.update(cue): inside the scene the hall gets up and files out; outside it, whatever this
 *  file changed is put back and the film's own update is run again. view = what film.js gives crowd.update; cue = the film's cue clock for this instant. */
export function takenCrowd(F, ts, st, view, chairs, cue) { const crowd = F.parts && F.parts.crowd, x = X.held; if (!crowd || !crowd.cues || !crowd.cues.size || !x) return;
  const inScene = ts >= x.a - 1e-6 && ts < x.b + 1e-6 && ts - x.a >= riseT0(); if (!inScene && !(PLAN && (PLAN.dirty || PLAN.cued))) return;
  const L = plan(crowd), tau = ts - x.a, has = crowd.loops.some(l => l.name === 'tkWalk'); let any = false;
  // (every instance's cue: the scene's own inside it, the film's outside)
  if (L.cued !== inScene) { for (let i = 0; i < L.N; i++) { const c = crowd.cues.get(i); if (c) { c.at = inScene ? L.at1[i] : L.at0[i]; c.rate = inScene ? L.rate1[i] : L.rate0[i]; c.hold = inScene ? L.hold1[i] : L.hold0[i] /* v11 crowd3: (its rate and its hold with it) */; c._key = undefined; } } L.cued = inScene; }
  // v11 crowd3: (the standing looks, BEFORE the walkers below: what a walker is given stands; for whoever is at its desk on its feet; outside the scene everything it wrote is put back)
  { const onL = inScene && !(F.K && F.K.standLook === 0); if (onL || L.lookOn) { standLook(F, crowd, L, tau, onL); L.lookOn = onL; if (onL) any = true; } }
  for (let i = 0; i < L.N; i++) { const p = L.P[i], c = crowd.cues.get(i); let st0 = 0;      // 0 at its desk, 1 turning, 2 walking, 3 gone
    if (inScene && has && tau >= p.dep - TURN) st0 = tau < p.dep ? 1 : 2;
    if (!st0) { if (L.mod[i]) { crowd.setInstance(i, { position: [p.pos0[0], 0, p.pos0[1]], rotationY: p.yaw0, visible: true }); if (c && L.before[i] && !(crowd.tkOwn && crowd.tkOwn[i]) /* v11 crowd5: (not over a standing look's row, which standLook has just written: asked for after a later frame, a walker put back at its desk stood one sub-frame in its standing loop: 47 degrees of head in a frame, x_held_out, found by posing the shots out of order) */) { c.before = L.before[i]; c._key = undefined; } L.mod[i] = 0; } continue; }
    any = true; L.mod[i] = 1; if (c && !L.before[i]) L.before[i] = c.before;
    if (st0 === 1) { let dy = p.path.yaw0 - p.yaw0; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI; crowd.setInstance(i, { position: [p.pos0[0], 0, p.pos0[1]], rotationY: p.yaw0 + dy * ease.inOut(clamp((tau - (p.dep - TURN)) / TURN)), visible: true }); if (c) { c.before = L.before[i]; c._key = undefined; } continue; }
    const a = tau - p.dep, dist = V * (a < 0.4 ? a * a / 0.8 : a - 0.2), q = p.path.at(dist);
    crowd.setInstance(i, { position: [q.x, 0, q.z], rotationY: q.yaw, visible: dist < p.path.total - 0.05 }); if (c) { c.before = { loop: 'tkWalk', offset: 0.49 + dist / WS, speed: 0 }; c._key = undefined; } }
  // v11 crowd4: (each cue's `at` from its own curve of getting up: riseS = how many cue seconds of its clip are still to be played backwards; before it begins and
  //  after it is up the old straight clock, so the chair and the fades are what they were)
  if (inScene) { const ctN = L.clock(tau); for (let i = 0; i < L.N; i++) { const c = crowd.cues.get(i); if (!c || !(L.up2[i] > 0)) continue; const u1 = L.go2[i], Tr = L.up2[i] - u1, D1 = L.cFrom[i] / L.rate1[i]; let sv;
      if (tau <= u1) sv = D1 + RATE * (u1 - tau); else if (tau >= u1 + Tr) sv = -RATE * (tau - u1 - Tr);
      else { const u = (tau - u1) / Tr, gA = (L.cFrom[i] - L.cSeat[i]) / L.cFrom[i], pA = L.plantOf[i] || RISE.plant, g = u < pA ? gA * sm(u / pA) : gA + (1 - gA) * (1 - Math.pow(1 - (u - pA) / (1 - pA), 2.2)); sv = L.cFrom[i] * (1 - g) / L.rate1[i]; }
      c.at = ctN - sv; c._key = undefined; } }
  L.dirty = any; const ct = inScene ? L.clock(tau) : cue;      // (outside the scene: the film's own clock again, on what has just been put back)
  crowd.update(st, view, ct); if (chairs) chairs.update(ct); }
/* v11 crowd6: when crowd instance i REALLY begins to get up (scene seconds: plan()'s own number, which is riseGo unless that was later than the film had it), for src/film/halllife.js: its head must be at the front by then. Told by the formula alone, the far rows (which the plan starts earlier) brought their heads round 150 degrees in 0.37 s: 32 degrees a frame, x_held_rise 89220. */
export function riseGoOf(crowd, i) { try { const L = plan(crowd); return L.go2[i] > 0 ? L.go2[i] : null; } catch (e) { return null; } }
/** For the README and the sound: when the rising begins and ends, and when each row of the candidates' side sets off (seconds of the scene). */
export function takenCrowdTimes(F) { const crowd = F.parts && F.parts.crowd; if (!crowd || !crowd.cues) return null; const L = plan(crowd), rows = {}; let up0 = 1e9, up1 = -1e9;
  for (const p of L.P) { up0 = Math.min(up0, p.up); up1 = Math.max(up1, p.up); const k = (p.d.side > 0 ? '+' : '-') + p.d.r; rows[k] = Math.min(rows[k] ?? 1e9, +p.dep.toFixed(2)); } return { rise: [+(up0 - 2.5 / RATE).toFixed(2), +up1.toFixed(2)], rows, go2: Array.from(L.go2), up2: Array.from(L.up2) /* v11 crowd3: when each begins to get up and is on its feet now */ }; }
