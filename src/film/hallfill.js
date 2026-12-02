// hallfill.js: THE HALL FILLING (notes/v11_screenplay_rev3.md, scene 4). v11 r2, piece `hall`.
//   The owner, on the first rough cut: "Everyone's standing ... How did these students get there first, right? Why did they get there first?"
//   So the standing crowd is not found waiting: when the four come in, the far rows are on their feet and the near ones are still ARRIVING. Files of seven
//   come down the strip of floor between the desks and the columns on both sides of the hall, two files abreast, turn in at their row, walk along the front
//   of their drawn-back chairs to their desks (the one for the aisle seat leads and goes furthest), halt one after another and turn to the board.
//   Everything is a pure function of the hall clock (story.js hallClock: 0 = the four reach their row; the walk in is its negative seconds).
//
//   hall2.js   crowdBake(...)        pushes fillBake(pose, actor): two walking loops (v11 hallfix: `walkB`, another way of carrying the arms) and two turns on the spot, posed through the same Actor as the standing loops
//              cueCrowd(crowd, desks) calls createFill(crowd, desks): from then on crowd.update(t, view, cueTime) first puts every walker where the hall clock
//                                    has it (the instance's place, heading and two animation layers), then does what it did. Nothing in film.js changes.
//   crowd.js   is not changed for this: while an instance walks, its cue is taken out of crowd.cues for the length of the crowd's own update (so the cue does
//              not write the instance's two layers) and put back at once (the chairs and the sound read the cues afterwards and find them all). When it has
//              turned to the board it is given back and stands in its cue's own standing loop, exactly where and how the cue has it, until the tone.
//
// Why feet do not slide: the walking loop is the film's own walk clip played in place; a walker's place in the clip is its distance along its path divided by
//   the clip's ground speed (so a slower pace is the clip played slower, a step is always one step long), and every path ends on a foot under the body. The turn
//   to the board is the Actor's own turn on the spot (feet planted, then stepping round one at a time), baked relative to the turning root: the instance is
//   turned by the same angle at the same instants. On the one quarter circle at the row's end (0.7 m radius) a planted foot does turn with the body: no walker
//   is nearer than nine metres to any lens while it is on it.
import { DESK, deskZ } from '../world/layout.js';
import { clamp, hash1 } from './util.js';

/** pace: m/s (the walk clip's own speed is about 1.57: the files tread a little slower than the four walk). gap: metres between two of a file.
 *  brake: metres over which each one slows to its halt. lanes: |x| of the two lanes of the side strip (the desks end at 11.5, the columns begin at 13.0): the inner
 *  lane carries the even rows, the outer one the odd rows, so that of two files abreast the outer one turns in one row FURTHER and crosses the inner lane where
 *  its neighbour has already left it. corner: radius of the turn into the row. spawnZ: where a walker comes into the hall (in the dark at the door end of the
 *  strip, in no shot's frame). off: metres a walker keeps towards the chairs while it walks along the row (its hand clear of the desk's edge), given up over
 *  the last metre. turn: seconds its turn to the board takes. rows: the rows below this number fill while the film watches; the others are on their feet from
 *  the first frame. */
export const FILL = { pace: 1.45, gap: 1.25, brake: 0.8, lanes: [11.95, 12.65], corner: 0.7, spawnZ: 6.5, off: 0.05, turn: 0.9, rows: 12,
  // when (hall clock) the one for the aisle seat of each row halts at its desk, on the side of the candidates' own desks; the other side is `side` seconds later.
  // Of each pair of rows (10 and 11, 8 and 9 ...) the files walk abreast; a pair follows the one before it at the least distance that keeps a file whole.
  //   door (hall clock -12.4 .. -9.8) and walk_low (-8.2 .. -4.5): rows 0 to 7, the ones the lens stands among, are empty and nobody is near them;
  //   rows 10 and 11, then 8 and 9, slide in ahead of the four while they walk the aisle; 6 and 7 follow as they reach their own row; the last, at the door, by 11.5.
  // v11 owner21 jawcrowd2: THIRTEEN SECONDS EARLIER, every row (it was [9.6, 11.5, 6.6, 8.5, 3.6, 5.5, 0.6, 2.5, -5.0, -3.0, -8.4, -6.4]). The cut list now has ONE picture of the
  //   hall filling, h2_arrive (hall clock -9 .. -5.3), and then the faces and the hall full: with the old times every desk round the four and ahead of them was empty
  //   in it and taken five seconds later (the reviewer of 0 to 75 s). Now rows 6 to 11 are on their feet when the shot begins, 4 and 5 take their places in its first
  //   seconds, 2 and 3 slide in beside the four as they pass, and the last two files are still coming in at the door: the hall FILLS (the owner: "How did these
  //   students get there first"), and is not half empty.
  at: [-3.4, -1.5, -6.4, -4.5, -9.4, -7.5, -12.4, -10.5, -18.0, -16.0, -21.4, -19.4], side: 0.5,
  // v11 hallfix: vary, settle: each walker's own place in the stride (share of a cycle either way; metres over which it is given up before the halt: stateAt).
  //   wake: a terminal is on STANDBY, its glass dark, until its candidate stands at its desk: it comes on [from, to] seconds after the candidate halts (screenAt).
  vary: 0.15, settle: 9, wake: [0.55, 1.0],
  // v11 hallfix: arms: a second way of carrying the arms (the loop `walkB`, fillBake) for `share` of the walkers: the arms hang, `bend` degrees at the elbow and
  //   `out` degrees from the body, and swing `swing` degrees with the stride; w = how much of the arm is that and how much the clip's own.
  arms: { share: 0.5, w: 0.75, swing: 15, out: 6, bend: 16 },
  ...((globalThis.__hall2 && globalThis.__hall2.fill) || {}) };
const PHASE0 = 0.49, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
// the clip's own numbers, measured when the loop is baked (fillBake): seconds a cycle, metres a second
const CLIP = { cyc: 0.96667, v: 1.57 };

/** The crowd's extra bake entries: `walk` (the film's walk clip in place, eyes front), `turnR` and `turnL` (a quarter turn on the spot to face the board, from
 *  the left and from the right: the Actor's own pivot, feet stepping round). pose(d) poses the crowd's source rig through an Actor (hall2.js crowdBake);
 *  stand = the direction fields of standing at a desk with its chair drawn back (hall2.js gives its own, so the turn ends in the standing loops' pose). */
export function fillBake(pose, actor, stand) {
  const rig = actor.rig; if (rig.clips.walk) CLIP.cyc = rig.clips.walk.duration; if (actor.walkSpeed) CLIP.v = actor.walkSpeed;
  const walk = { name: 'walk', duration: CLIP.cyc, frames: Math.round(CLIP.cyc * 60), pose: tl => pose({ visible: true, walk: { x: 0, z: 0, yaw: Math.PI, phase: tl, w: 1, look: [0, 1.58, -14], lookWeight: 1 }, eye: {} }) };
  // v11 hallfix: `walkB`: the same legs and trunk with the arms carried another way. The watcher: "one clip ... one pace, one gap, bent arms pumping." In the
  //   clip every forearm is held up and pumps; in walkB the arms hang nearly straight and swing from the shoulder, each forward with the other side's leg (the
  //   clip sets its left heel down 0.28 s into its cycle and its right 0.763 s: hall2.js STANCE), laid over the clip's own arm by Actor's `touch.hang`.
  const A2 = FILL.arms, sw = (tl, at) => A2.swing * Math.cos(2 * Math.PI * (tl - at) / CLIP.cyc), arm = (tl, at) => ({ w: A2.w, hang: { swing: sw(tl, at), out: A2.out, bend: A2.bend + 5 * Math.max(0, Math.cos(2 * Math.PI * (tl - at) / CLIP.cyc)) } });
  const walkB = { name: 'walkB', duration: CLIP.cyc, frames: Math.round(CLIP.cyc * 60), pose: tl => pose({ visible: true, walk: { x: 0, z: 0, yaw: Math.PI, phase: tl, w: 1, look: [0, 1.58, -14], lookWeight: 1 }, touch: { L: arm(tl, 0.763), R: arm(tl, 0.28) }, eye: {} }) };
  // (the bake's android stands at the origin facing -Z; its look is a world point: the board, ahead of where it will face. So its head goes to the board first
  //  and the body follows it round: `from` is where the body faces as it halts, a quarter turn to the left or to the right of the board.)
  const turn = (name, from) => ({ name, duration: FILL.turn, frames: Math.round(FILL.turn * 60) + 1, once: true, pose: s => pose({ ...stand, look: [0, 1.62 + 12 * Math.tan(4 * Math.PI / 180), -12], lookWeight: 1, pivot: { from, to: 0, u: clamp(s / FILL.turn) } }) });
  // v11 hallfix: (walkB added)
  return [walk, walkB, turn('turnR', Math.PI / 2), turn('turnL', -Math.PI / 2)];
}

/** When (hall clock) the leader of row r's file on side `side` (+1 = the candidates' side of the aisle) halts at its desk; -Infinity = it stood there before the film came in. */
export function fillAt(r, side) { return r >= FILL.rows || FILL.at[r] === undefined ? -Infinity : FILL.at[r] + (side < 0 ? FILL.side : 0); }

/** One walker's plan. desk = its desk (layout.allDesks entry), seat = [x, z] of its instance (the floor under its seated hips), yawF = the heading it stands with. */
function planOf(desk, seat, yawF) {
  const F = fillAt(desk.r, desk.side); if (!(F > -Infinity)) return null;
  const s = desk.side, j = desk.j, lane = FILL.lanes[desk.r % 2], Rc = FILL.corner, xl = s * lane, zl = seat[1];
  // it halts with its hips where the standing pose has them once it has turned: 3 cm behind the seat's centre. As it halts it still faces along the row, so
  // that is 3 cm to the side it came from.
  const xe = seat[0] + s * 0.03, strip = FILL.spawnZ - (zl + Rc), arc = Rc * Math.PI / 2, slot = Math.abs(xl) - Rc - Math.abs(xe), S = strip + arc + slot;
  // the halt: it is `gap` behind the one before it and has `DESK.pitchX` less far to go, so it halts a little before its leader does
  const A = F - (DESK.pitchX - FILL.gap) * j / FILL.pace, h = k => hash1(desk.index * 71 + k);
  // v11 hallfix: `own`: each walker's own place in the stride (seconds of clip, FILL.vary of a cycle either way), given up over its last FILL.settle metres (stateAt)
  return { s, j, F, A, S, strip, arc, slot, xl, zl, xe, seat, yawF, half: (j + desk.r) % 2 ? CLIP.cyc / 2 : 0, jit: (h(1) - 0.5) * 0.05, lat: (h(2) - 0.5) * 0.05, clip: s > 0 ? 'turnR' : 'turnL',
    own: (h(3) - 0.5) * 2 * FILL.vary * CLIP.cyc, loop: h(4) < FILL.arms.share ? 'walkB' : 'walk' };
}
/** Where a walker is at hall clock M: null (not in the hall yet), or { x, z, yaw, phase (s of walk clip), rho (m still to go), w1 (0 walking .. 1 the turn's
 *  standing pose), u (0..1 through its turn), w2 (0 the turn .. 1 its standing loop), done (true: it stands at its desk, give it back to its cue) }. */
function stateAt(p, M) {
  const b = FILL.brake, r = FILL.pace * (p.F - M) - b - (DESK.pitchX - FILL.gap) * p.j;
  // it slows over the last `brake` metres: constant deceleration, so the virtual distance r runs on to -b while the true one goes to nothing
  const rho = r >= b ? r : r <= -b ? 0 : (r + b) * (r + b) / (4 * b), d = p.S - rho; if (d < 0) return null;
  const t0 = p.A - 0.05, w1 = sm((M - (p.A - 0.32)) / 0.36), u = clamp((M - t0) / FILL.turn), w2 = sm((M - (t0 + FILL.turn - 0.06)) / 0.36), done = M >= t0 + FILL.turn + 0.32;
  let x, z, yaw; const s = p.s, Rc = FILL.corner;
  if (d < p.strip) { x = p.xl + s * p.lat; z = FILL.spawnZ - d; yaw = Math.PI; }
  else if (d < p.strip + p.arc) { const th = (d - p.strip) / Rc, k = 1 - sm(th / (Math.PI / 2)); x = p.xl - s * Rc * (1 - Math.cos(th)) + s * p.lat * k; z = p.zl + Rc * (1 - Math.sin(th)) + FILL.off * (1 - k); yaw = Math.PI + s * th; }
  else { const e = d - p.strip - p.arc; x = p.xl - s * (Rc + e); z = p.zl + FILL.off * sm(rho / 1.0); yaw = Math.PI + s * Math.PI / 2; }
  // its place and heading go over from the path's to the desk's own while the walk gives way to the turn's first pose (which stands where the cue has it);
  // then the instance turns with the baked turn: the same angle at the same instants (actor.js: yaw = lerp(from, to, smoothstep(u)))
  const yT = p.yawF + s * (Math.PI / 2) * (1 - sm(u));
  // v11 hallfix: (the watcher: "one clip, exactly two phases ... the two abreast in the same pose like a figure and its echo ... a drill". Every walker now has
  //  its own place in the stride, up to FILL.vary of a cycle before or after its file's beat; over its last FILL.settle metres it comes back to the beat, so
  //  that it still halts on a foot under its body. Coming back costs a planted foot at most 1.5 x vary x cycle / settle of its stance: 2.4 % at 0.15 and 9 m,
  //  17 mm in a stance of 0.71 m, against the 36 mm the clip's own heel-to-toe roll measures.)
  return { x: x + (p.seat[0] - x) * w1, z: z + (p.seat[1] - z) * w1, yaw: yaw + (yT - yaw) * w1, phase: PHASE0 + p.half + p.jit - rho / CLIP.v + (p.own || 0) * sm(rho / FILL.settle), rho, w1, u, w2, done };
}

/** Give the crowd its walkers. crowd = createCrowd(...) with the bake entries of fillBake and every instance's cue already set (hall2.js cueCrowd);
 *  desks = the crowd's desks in instance order. Returns { plans, stateOf(i, M), apply(M) }; crowd.update is wrapped so that apply(cueTime) runs before it. */
export function createFill(crowd, desks) {
  const names = crowd.loops.map(L => L.name); if (!names.includes('walk') || !names.includes('turnR')) return null;
  const inst = crowd.instances, plans = desks.map((d, i) => { const o = inst[i], pos = o.position; return planOf(d, [pos[0], pos[2]], o.rotationY); });
  // v11 hallfix: (a crowd baked without `walkB` walks as it did)
  if (!names.includes('walkB')) for (const p of plans) if (p) p.loop = 'walk';
  const walkers = []; plans.forEach((p, i) => { if (p) walkers.push(i); });
  // (what each instance does when the hall is at work: its cue goes back to this after the sitting, so it is put back whenever a walker is given back)
  const own = inst.map(o => ({ loop: o.loop, offset: o.offset, speed: o.speed }));
  // what each walker was last written as: 'h' hidden, 'c' given back to its cue, null = walking (written every time). Only saves work: the picture is a
  // function of M alone. `free`: the walkers that are not their cue's at this instant (set again by every apply).
  const last = new Array(inst.length).fill(null), mod = (a, n) => ((a % n) + n) % n, free = new Set();
  function apply(M) {
    free.clear();
    for (const i of walkers) { const p = plans[i], st = M === Infinity ? { done: true } : stateAt(p, M);
      if (!st) { free.add(i); if (last[i] !== 'h') { crowd.setInstance(i, { visible: false }); last[i] = 'h'; } continue; }
      if (st.done) { if (last[i] !== 'c') { crowd.setInstance(i, { visible: true, position: [p.seat[0], 0, p.seat[1]], rotationY: p.yawF, mix: 0, ...own[i] }); last[i] = 'c'; } continue; }
      free.add(i);
      const c = crowd.cues.get(i), bf = (c && c.before) || own[i], f = { visible: true, position: [st.x, 0, st.z], rotationY: st.yaw, loop2: p.clip, offset2: st.u * FILL.turn, speed2: 0 };
      // walking, and as it halts: the walk under the turn's first pose; then the turn over its own standing loop
      if (st.w1 < 1) Object.assign(f, { loop: p.loop || 'walk', offset: mod(st.phase, CLIP.cyc), speed: 0, mix: st.w1 });
      else Object.assign(f, { loop: bf.loop, offset: bf.offset ?? 0, speed: bf.speed ?? 1, mix: 1 - st.w2 });
      crowd.setInstance(i, f); last[i] = null; }
  }
  // (the crowd's own update, with the walkers' cues out of its sight while it runs: see the head of this file)
  const update0 = crowd.update.bind(crowd);
  crowd.update = (t, view = null, cueTime = Infinity) => { apply(cueTime); const held = [];
    for (const i of free) { const c = crowd.cues.get(i); if (c) { held.push([i, c]); crowd.cues.delete(i); } }
    try { return update0(t, view, cueTime); } finally { for (const [i, c] of held) crowd.cues.set(i, c); } };
  // v11 hallfix: screenAt(i, M): how far the terminal of crowd desk i is on at hall clock M (0 = standby, dark glass .. 1 = on). The watcher, of the owner's
  //   shot along the floor: "the reflections beside the aisle were amber glints ... now they are cold white rectangles ... half as much again, because the screens
  //   went white in the merge and nobody stands in front of the near ones ... a bare white screen on the near right desk is now among the brightest things in the
  //   frame." A terminal nobody has reached yet has nothing to show: it wakes when its candidate has halted at its desk (a tube warming: quick, a little over, and
  //   down to its level). The desks whose candidates stand there from the first frame are on throughout. hall2.js lays it on the crowd's terminals (screensAt).
  const screenAt = (i, M) => { const p = plans[i]; if (!p || !(M < Infinity)) return 1; const u = clamp((M - (p.A + FILL.wake[0])) / (FILL.wake[1] - FILL.wake[0])); return u <= 0 ? 0 : u >= 1 ? 1 : sm(u) * (1 + 0.35 * Math.sin(Math.PI * u)); };
  const fill = { plans, walkers, apply, stateOf: (i, M) => (plans[i] ? stateAt(plans[i], M) : null), clip: CLIP, screenAt };
  crowd.fill = fill; return fill;
}

/** For the sound (src/film/cues.js may read it: nothing in the picture does): what the filling sounds like, on the hall clock. One entry a file:
 *  { row, side, first, last (hall clock at which its first and its last one halt at their desks: the one for the aisle seat halts last), n (how many),
 *    z (the row's own z), x0, x1 (the file's desks from the outer one to the aisle seat), enters (hall clock at which its leader turns out of the side strip
 *    into the row), spawn (hall clock at which its leader comes into the hall at the door end of the strip) }.
 *  Every one of a file treads at FILL.pace (a step every 0.52 s), halts with one closing step and turns to the board over FILL.turn seconds (two steps). */
export function fillCues(fill, desks) {
  const by = new Map(); fill.walkers.forEach(i => { const d = desks[i], p = fill.plans[i], k = d.r + ':' + d.side; if (!by.has(k)) by.set(k, []); by.get(k).push({ d, p }); });
  return [...by.values()].map(L => { const A = L.map(q => q.p.A), lead = L.reduce((b, q) => (q.d.j < b.d.j ? q : b), L[0]).p, r3 = x => Math.round(x * 1000) / 1000;
    return { row: L[0].d.r, side: L[0].d.side, n: L.length, first: r3(Math.min(...A)), last: r3(Math.max(...A)), z: r3(lead.zl), x0: r3(Math.max(...L.map(q => Math.abs(q.p.xe))) * L[0].d.side), x1: r3(lead.xe),
      enters: r3(lead.F - (lead.slot + FILL.brake) / FILL.pace), spawn: r3(lead.F - (lead.S + FILL.brake) / FILL.pace) }; }).sort((a, b) => a.first - b.first);
}

/** For checks (not used by the film): the least distance between any two walkers, and between a walker and anyone standing in its row, over a stretch of
 *  the hall clock. */
export function fillClearance(fill, desks, M0, M1, dt = 0.1) {
  let least = 9, at = null; const P = fill.plans;
  for (let M = M0; M <= M1 + 1e-9; M += dt) { const S = fill.walkers.map(i => [i, stateAt(P[i], M)]).filter(q => q[1]);
    for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) { const d = Math.hypot(S[a][1].x - S[b][1].x, S[a][1].z - S[b][1].z); if (d < least) { least = d; at = { M: +M.toFixed(2), a: desks[S[a][0]], b: desks[S[b][0]] }; } } }
  return { least, at };
}
