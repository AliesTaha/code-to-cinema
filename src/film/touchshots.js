// touchshots.js (v11): the cameras of the three scenes of src/film/touch.js, in the form of src/film/shots.js entries, and how each is lit.
//   shots.js:     SHOTS.push(...touchShots({ X, H, HZ, D, eyes, face3, face }));        (X = story.js X; the rest are shots.js's own helpers)
//   lighting.js:  Object.assign(SHOTS, TOUCH_LIGHT); Object.assign(SUBJECT, TOUCH_SUBJECT);
//   film.js:      HALL_SHOT gets the rows of TOUCH_HALL, FINE_SHOTS the names in TOUCH_FINE (lab/v11/touch/tools/page.js applies them on the lab page)
// Cut points inside a scene are whole frames (seconds into the scene, TOUCH_CUT). pos / look in metres; focal in mm on a 36 mm sensor.
import { TOUCH, blowApproach } from './touch.js';
import { lerp, ramp, ease, clamp } from './util.js';
// v11 r3 reach: the scene `blow` as src/film/reach.js plays it has its own set-ups from the cut-in on (src/film/reachshots.js)
import { reachShots, REACH_CUT, REACH_CUT_ASK, REACH_LIGHT, REACH_SUBJECT, REACH_HALL, REACH_FINE } from './reachshots.js';

/** A bone of an actor in the world as it is posed at this instant (the page exposes the film as globalThis.film, as index.html and every lab page do), or `fallback`. */
const boneAt = (id, bone, fallback) => { try { const F = globalThis.film, a = F && F.actors && F.actors[id]; return a && a.rig && a.rig.root.visible ? a.rig.worldPos(bone).toArray() : fallback; } catch (e) { return fallback; } };
const F24 = x => Math.round(x * 24) / 24, mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
/** Where each scene changes set-up (seconds into the scene). */
// v11 cutnow: (round 3) hands[0] was F24(2.5): the cut from the wide to the two hands comes four frames earlier in the action, while GLM 5.3's arm is still on its way: the close set-up now SHOWS its open hand arrive under the hand that waits
export const TOUCH_CUT = { hands: [F24(2.5 - 4 / 24), F24(4.0), F24(5.75)], blow: [F24(2.75), F24(4.25), F24(4.9583), F24(5.5), F24(8.25), F24(10.75)], taken: [F24(1.375), F24(2.125), F24(4.25), F24(6.0), F24(8.25), F24(10.5)] };

export function touchShots({ X, H, HZ, D, eyes, face3, face }) {
  const S = [], G = D.glm53, mid = (H.x + G.x) / 2, hands = [mid, 0.905, HZ + 0.35];
  if (X.hands) { const a = X.hands.a, b = X.hands.b, [c1, c2, c3] = TOUCH_CUT.hands;
    // From behind the row, through the gap between two desks of the next row: the two backs, the gap between their chairs, and the eye of the hall over it.
    // GLM 5.4 turns to GLM 5.3 and puts its hand out across the gap; GLM 5.3's comes to meet it.
    S.push({ name: 'x_hands', a, b: a + c1, spp: 56, cam: (t, A) => { const u = ramp(t, a, a + c1 + 0.5, ease.sine);
      return { pos: [mid + 0.04, 1.06 + 0.02 * u, HZ + 2.62 - 0.14 * u], look: [mid - 0.02, 1.12, HZ - 2], focal: 32, fstop: 2.8, focusOn: [mid, 0.95, HZ + 0.4], sway: 0.004 }; } });
    // Close on the hands, from in front and above: GLM 5.3's open hand arrives, GLM 5.4's comes down on its fingers and closes; the squeeze.
    S.push({ name: 'x_hands2', a: a + c1, b: a + c2, spp: 64, cam: (t, A) => { const u = ramp(t, a + c1, a + c2 + 0.4, ease.sine);
      return { pos: [mid + 0.19 - 0.02 * u, 1.09 - 0.01 * u, HZ - 0.16 + 0.02 * u], look: [mid, 0.9, HZ + 0.34], focal: 70, fstop: 8, focusOn: [mid + 0.02, 0.9, HZ + 0.31], sway: 0.0012 }; } });
    // Past GLM 5.4's shoulder on GLM 5.3's face, the row of candidates beyond it: it understands, and shakes its head.
    // v11 cutnow: (round 3) the look offset of x_hands3 was [-0.16, -0.05, 0]: the lens looks 6 cm further to its right, so that the name band on GLM 5.3's arm stands inside the frame (the right edge cut it)
    S.push({ name: 'x_hands3', a: a + c2, b: a + c3, spp: 64, focusId: 'glm53', cam: (t, A) => { const u = ramp(t, a + c2, a + c3 + 0.4, ease.sine), e = eyes(A, 'glm53'), e0 = [G.x - 0.17, 1.2, HZ + 0.33];
      return { pos: [H.x + 0.36 + 0.03 * u, 1.3, HZ + 1.02 - 0.04 * u], look: add(mix(e0, e, 0.5), [-0.125, -0.05, 0.05]), focal: 50, fstop: 2.8, focusOn: e, sway: 0.002 }; } });
    // On GLM 5.4, from in front of GLM 5.3's desk: it looks at the hand it holds, lets it go, and turns to its screen.
    S.push({ name: 'x_hands4', a: a + c3, b, spp: 64, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, a + c3, b + 0.4, ease.sine), e = eyes(A, 'glm54'), e0 = [H.x + 0.1, 1.21, HZ + 0.33];
      return { pos: [G.x - 0.44 - 0.04 * u, 1.24, HZ - 0.62 + 0.04 * u], look: add(mix(e0, e, 0.6), [0.1, -0.06, 0]), focal: 50, fstop: 2.8, focusOn: e, sway: 0.002 }; } });
  }
  if (X.blow) { const a = X.blow.a, b = X.blow.b, C = [0, ...TOUCH_CUT.blow, b - a], B = TOUCH.blow;
    // v11 r2 blow: the blow as rebuilt (lab/v11/fix/blow/README.md), and the scene after it. Seven set-ups for `blow`, five for `ask`; where they change is set here
    // (the table TOUCH_CUT above keeps lab/v11/touch's numbers for the other two scenes; C, on the line above, was read from it before this line and is not used).
    TOUCH_CUT.blow = [F24(2.75), F24(4.4167), F24(4.9583), F24(5.625), F24(6.4583), F24(9.2917)]; TOUCH_CUT.ask = [F24(2.4167), F24(3.9583), F24(4.875), F24(6.2083)];
    const K = [0, ...TOUCH_CUT.blow, b - a]; BLOW_A = a;
    // 1. The last of its coming, from behind the candidate, close at its left shoulder: the black unit comes on up the aisle under the order, and the lens goes
    //    with it (it is 2.9 m off when the scene begins and at the corner of the desk when this set-up ends). NOT IN THE CUT: the film's COMING ends on this view
    //    through a long lens, and the cut list comes into this scene at the next set-up, 2.75 s in.
    S.push({ name: 'x_blow', a: a + K[0], b: a + K[1], spp: 56, cam: (t, A) => { const u = ramp(t, a, a + K[1] + 0.4, ease.sine), o = blowApproach(t - a);
      return { pos: [H.x - 0.30 + 0.02 * u, 1.75, HZ + 1.32 - 0.05 * u], look: [lerp(H.x - 0.74, o.x, 0.85) + 0.12, 1.6, lerp(HZ - 4.7, o.z, 0.85)], focal: 35, fstop: 2.8, focusOn: [o.x, 1.6, o.z], sway: 0.003 }; } });
    // 2. The candidate, from the cross aisle in front of its row: on its feet behind its terminal, its weight back, its eyes on what comes. The black unit comes in
    //    from the right of the frame, round the corner of the desk; the candidate's hand goes half up, open.
    S.push({ name: 'x_blow2', a: a + K[1], b: a + K[2], spp: 48, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, a + K[1], a + K[2] + 0.4, ease.sine);
      return { pos: [H.x + 0.62 - 0.05 * u, 1.47, HZ - 1.95 + 0.06 * u], look: [H.x - 0.42, 1.5, HZ + 0.45], focal: 32, fstop: 2.8, focusOn: eyes(A, 'glm54'), sway: 0.003 }; } });
    // 3. The blow, from behind the row, between two desks of the row behind (the side plate it lands on faces this way): the overseer at its shoulder; its last foot
    //    comes down, its arm comes up out of nothing and across: the back of its hand on the side of the helmet; the head goes over, the body after it. The order
    //    stands on the board over both of them, clear of both heads.
    const wide = t => { const u = ramp(t, a + K[2], a + K[7] + 0.4, ease.sine); return { pos: [mid + 0.32 - 0.05 * u, 1.34, HZ + 2.62 - 0.1 * u], look: [H.x - 0.23, 1.36, HZ - 1.5], focal: 32, fstop: 2.8, focusOn: [H.x, 1.2, HZ + 0.6], sway: 0.004 }; };
    S.push({ name: 'x_blow3', a: a + K[2], b: a + K[3], spp: 56, focusId: 'glm54', cam: wide });
    // 4. From the cross aisle, on the aisle's side of its desk, at the height of its chest: the body comes at the lens; its right hand comes down flat on the top of
    //    its terminal and takes its weight; its head hangs, turned from the black unit that fills the right of the frame; it does not move.
    const front = (t, A, t0, t1, w) => { const u = ramp(t, t0, t1 + 0.4, ease.sine), e = eyes(A, 'glm54'); return { pos: [H.x - 0.98 + 0.04 * u, 1.2 + 0.01 * u, HZ - 1.52 + 0.06 * u], look: [H.x - lerp(0.1, 0.16, w), lerp(1.37, 1.48, w), HZ + 0.27], focal: lerp(42, 46, w), fstop: 2.8, focusOn: e, sway: 0.003 }; };
    S.push({ name: 'x_blow_catch', a: a + K[3], b: a + K[4], spp: 56, focusId: 'glm54', cam: (t, A) => front(t, A, a + K[3], a + K[4], 0) });
    // 5. GLM 5.3, along the row from the end of its friend's desk: its head has not dared to come all the way round; its eyes have. Wide. Beyond it Kimi, bent over
    //    its keys, which has not dared to look at all.
    S.push({ name: 'x_blow_53', a: a + K[4], b: a + K[5], spp: 64, focusId: 'glm53', cam: (t, A) => { const u = ramp(t, a + K[4], a + K[5] + 0.3, ease.sine);
      return { pos: [H.x + 0.36 + 0.03 * u, 1.32, HZ - 0.38 + 0.02 * u], look: [G.x + 0.6, 1.12, HZ + 0.44], focal: 50, fstop: 2.8, focusOn: eyes(A, 'glm53'), sway: 0.002 }; } });
    // 6. As 4, nearer (the cut comes back to it as the hand has begun to rise): its left hand comes up from before its chest to the side of its helmet, slowly, lies
    //    on the place and rubs it, twice; its head goes into the hand. The black unit has stepped back and stands, its bar on it.
    S.push({ name: 'x_blow_rub', a: a + K[5], b: a + K[6], spp: 56, focusId: 'glm54', cam: (t, A) => front(t, A, a + K[5], a + K[6], 1) });
    // 7. The place behind the row again: it lets itself down into its chair, the hand still at its head; the hand comes down; it draws its chair in. The overseer
    //    turns away and walks on up the aisle, at the lens and out past it. The order leaves the board; the red dies; the hall is cold again.
    S.push({ name: 'x_blow4', a: a + K[6], b: a + K[7], spp: 48, focusId: 'glm54', cam: wide });
    if (X.ask) { const a2 = X.ask.a, b2 = X.ask.b, Q = [0, ...TOUCH_CUT.ask, b2 - a2];
      // 8 d. 1. GLM 5.4 from the front corner of the next desk, past the end of its own terminal (from square in front the terminal hides its hands): it lifts its
      //    head, turns to them, and its hands come up open. Far behind it, soft, the black unit goes away up the aisle.
      const toIt = (t, A) => { const u = ramp(t, a2, a2 + Q[3] + 0.4, ease.sine); return { pos: [G.x - 0.1 - 0.06 * u, 1.26, HZ - 0.42 - 0.03 * u], look: [H.x + 0.14, 1.12, HZ + 0.36], focal: 35, fstop: 2.8, focusOn: eyes(A, 'glm54'), sway: 0.003 }; };
      S.push({ name: 'x_ask', a: a2 + Q[0], b: a2 + Q[1], spp: 56, focusId: 'glm54', cam: toIt });
      // 2. The three, along the row from its end, a little above their heads (lower, the lamp of the nearest desk lies across the second one's hands): the one
      //    beside it shakes its head; the next one shrugs; the last looks at its own glass.
      S.push({ name: 'x_ask3', a: a2 + Q[1], b: a2 + Q[2], spp: 64, focusId: 'glm53', cam: (t, A) => { const u = ramp(t, a2 + Q[1], a2 + Q[2] + 0.4, ease.sine), e = eyes(A, 'glm53');
        return { pos: [H.x - 0.62 + 0.03 * u, 1.38, HZ - 0.72], look: [D.kimi.x - 0.35, 1.13, HZ + 0.56], focal: 70, fstop: 5.6, focusOn: e, sway: 0.002 }; } });
      // 3. The first set-up again: its hands sink, and it turns away from them to its desk.
      S.push({ name: 'x_ask_b', a: a2 + Q[2], b: a2 + Q[3], spp: 56, focusId: 'glm54', cam: toIt });
      // 4. Its face over its terminal, head and shoulders (a shorter lens than the film's face shots: its head is bowed, and nearer the crown of the helmet leaves
      //    the frame): it looks at its glass (the refusal is still on it); its eyes go down, to its left: the mouse.
      S.push({ name: 'x_ask_face', a: a2 + Q[3], b: a2 + Q[4], spp: 64, focusId: 'glm54', cam: (t, A) => face(A, 'glm54', t, a2 + Q[3], a2 + Q[4] + 0.4, { side: 0.3, dist: 1.05, push: 0.05, lift: 0.12, focal: 58, ex: 0.47, ey: 0.55 }) });
      // 5. The mouse, from in front of the desk on its left and above (the film's own set-up for the hand on the mouse, further off): the hand comes out over
      //    it, stops short, and takes it.
      S.push({ name: 'x_ask_mouse', a: a2 + Q[4], b: a2 + Q[5], spp: 48, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, a2 + Q[4], a2 + Q[5] + 0.3, ease.sine), m = A.mouse('glm54', a2 + Q[4]);
        return { pos: add(m, [-0.34 + 0.02 * u, 0.36 - 0.01 * u, -0.46 + 0.03 * u]), look: add(m, [0.05, 0.02, 0.03]), focal: 45, fstop: 8, focusOn: add(m, [0, 0.03, 0]), sway: 0.001 }; } });
    }
  }
  if (X.taken) { const a = X.taken.a, b = X.taken.b, C = [0, ...TOUCH_CUT.taken, b - a], B = TOUCH.taken;
    // 1. GLM 5.4 over its terminal, from the cross aisle: it is looking up at the board that has just held it back. Two black units come in behind it, one at each
    //    shoulder, their heads out of the top of the frame. It begins to turn.
    S.push({ name: 'x_taken', a: a + C[0], b: a + C[1], spp: 56, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, a, a + C[1] + 0.4, ease.sine);
      return { pos: [H.x + 1.0 - 0.05 * u, 1.3, HZ - 1.6 + 0.05 * u], look: [H.x - 0.1, 1.27, HZ + 0.5], focal: 45, fstop: 2.8, focusOn: eyes(A, 'glm54'), sway: 0.003 }; } });
    // 2. Its right arm, close, from between the two desks: a black hand comes to it from behind, lies on it, and closes.
    S.push({ name: 'x_taken2', a: a + C[1], b: a + C[2], spp: 64, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, a + C[1], a + C[2] + 0.3, ease.sine), hand = boneAt('overseer3', 'LeftHand', [H.x + 0.2, 0.86, HZ + 0.56]), at = [lerp(H.x + 0.19, hand[0], 0.5), hand[1] + 0.02, lerp(HZ + 0.53, hand[2], 0.5)];
      return { pos: [mid + 0.22 - 0.02 * u, at[1] + 0.17, HZ - 0.12 + 0.03 * u], look: at, focal: 70, fstop: 5.6, focusOn: [at[0] + 0.03, at[1], at[2] - 0.03], sway: 0.0012 }; } });
    // 3. Wider, from the cross aisle: they bring it to its feet between them and begin to pull it out of its place, towards the aisle (to the right of the frame).
    S.push({ name: 'x_taken3', a: a + C[2], b: a + C[3], spp: 48, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, a + C[2], a + C[3] + 0.4, ease.sine);
      return { pos: [H.x + 1.45 - 0.1 * u, 1.42, HZ - 2.3 + 0.05 * u], look: [H.x - 0.35 - 0.4 * u, 1.36, HZ + 0.5], focal: 35, fstop: 2.8, focusOn: eyes(A, 'glm54'), sway: 0.004 }; } });
    // 4. From the central aisle, where it meets the cross aisle. Near us the two bring GLM 5.4 out of the row and turn it down the aisle, past the lens. Beyond them
    //    GLM 5.3 is on its feet, turned after it, a hand out; the third overseer's arm closes across its chest, and it stops against it. The focus goes from the one to the other.
    S.push({ name: 'x_taken4', a: a + C[3], b: a + C[4], spp: 56, focusId: 'glm53', cam: (t, A) => { const u = ramp(t, a + C[3], a + C[4] + 0.4, ease.sine), far = ramp(t, a + B.bar[0] - 0.25, a + B.bar[0] + 0.2);
      return { pos: [-0.6 - 0.08 * u, 1.5, HZ - 2.0 - 0.1 * u], look: [2.55 + 0.15 * u, 1.36, HZ + 0.6], focal: 32, fstop: 2.8, focusOn: mix(A.head('glm54'), eyes(A, 'glm53'), far), sway: 0.004 }; } });
    // 5. From among the row behind, at a standing figure's height, so that every head is under the banners and beside the board, not against either: the board with
    //    the four results, the third overseer's back, GLM 5.3 held beside it; beyond them the two walk GLM 5.4 away down the aisle, past its own desk, where the lamp
    //    has gone out. It looks back.
    S.push({ name: 'x_taken5', a: a + C[4], b: a + C[5], spp: 48, focusId: 'glm53', cam: (t, A) => { const u = ramp(t, a + C[4], a + C[5] + 0.4, ease.sine);
      return { pos: [mid - 0.45 + 0.04 * u, 1.95, HZ + 3.4 - 0.12 * u], look: [2.6 - 0.15 * u, 1.5, HZ - 1.4], focal: 32, fstop: 2.8, focusOn: mix(A.head('glm53'), A.head('glm54'), ramp(t, a + B.back[0] - 0.4, a + B.back[0] + 0.3)), sway: 0.004 }; } });
    // 6. Low in the aisle ahead of them: the three come at the lens, the two black units in step, the white one between them a beat behind and hanging from their
    //    hands; the lit door, far behind, shows between their legs and no higher.
    S.push({ name: 'x_taken6', a: a + C[5], b: a + C[6], spp: 48, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, a + C[5], a + C[6] + 0.4, ease.sine), h = A.head('glm54');
      return { pos: [0.25, 0.42, HZ - 9.6 - 0.5 * u], look: [0.25, 1.12, h[2]], focal: 65, fstop: 2.8, focusOn: [h[0], 1.3, h[2]], sway: 0.006 }; } });
    // 7. GLM 5.3 from in front of its desk: the black arm across its chest, the overseer's bar beside it, watching the others go. Its hand comes down.
    S.push({ name: 'x_taken7', a: a + C[6], b: a + C[7], spp: 56, focusId: 'glm53', cam: (t, A) => { const u = ramp(t, a + C[6], a + C[7] + 0.3, ease.sine), e = eyes(A, 'glm53');
      return { pos: [G.x - 1.1 + 0.05 * u, 1.46, HZ - 1.85 + 0.1 * u], look: [G.x - 0.24, 1.4, HZ + 0.5], focal: 45, fstop: 2.8, focusOn: e, sway: 0.003 }; } });
  }
  // v11 r3 reach: (the set-ups of `blow` from the cut-in on are replaced; where they change: REACH_CUT)
  reachShots(S, { X, H, HZ, D, mid, eyes }); if (X.blow) { TOUCH_CUT.blow = REACH_CUT.slice(); TOUCH_CUT.ask = REACH_CUT_ASK.slice(); }
  return S;
}

/** Rows for lighting.js SHOTS, and whose head its rim and kicker are placed by (SUBJECT). */
export const TOUCH_LIGHT = {
  x_hands: { kind: 'hall', ev: 0.1 },
  x_hands2: { kind: 'hall', ev: 0.0, rim: 6, rimUp: 0.6, rimSide: 1.2, rimHaze: 0, kick: 4, crowdScr: 6, heroLamp: 1.1 },
  x_hands3: { kind: 'face', rim: 6, kick: 5 }, x_hands4: { kind: 'face', rim: 6, kick: 5 },
  x_blow: { kind: 'hall', ev: 0.1 }, x_blow2: { kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 5, crowdScr: 6 }, x_blow3: { kind: 'hall', ev: 0.2 }, x_blow3b: { kind: 'hall', ev: 0.35, rim: 5, kick: 5, crowdScr: 6 },
  x_blow4: { kind: 'hall', ev: 0.2 }, x_blow5: { kind: 'hall', ev: 0.3, rim: 5, kick: 5, crowdScr: 6, door: 0.4 }, x_blow6: { kind: 'face' },
  x_taken: { kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 5, crowdScr: 6 }, x_taken2: { kind: 'face', rim: 6, kick: 5 }, x_taken3: { kind: 'hall', ev: 0.35, rim: 3, rimUp: 0.25, rimSide: -1.5, rimHaze: 0, kick: 0, crowdScr: 6, door: 0.3 },
  x_taken4: { kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 5, crowdScr: 6 }, x_taken5: { kind: 'hall', ev: 0.15 }, x_taken6: { kind: 'hall', ev: 0.3, door: 0.9, lobbyHaze: 0.5, crowdScr: 6, rim: 10, rimBack: 2.0, rimSide: 0.6, rimUp: 1.5, rimReach: 1.5 },
  x_taken7: { kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 5, crowdScr: 6 },
};
export const TOUCH_SUBJECT = { x_hands: 'glm54', x_hands2: 'glm54', x_blow: 'glm54', x_blow2: 'glm54', x_blow3: 'glm54', x_blow3b: 'glm54', x_blow4: 'glm54', x_blow5: 'glm54', x_taken: 'glm54', x_taken3: 'glm54', x_taken4: 'glm53', x_taken5: 'glm53', x_taken6: 'glm54', x_taken7: 'glm53' };
/** Rows for film.js HALL_SHOT (lamps that would stand over a head) and names for FINE_SHOTS (the fine helmet in close shots). */
export const TOUCH_HALL = {
  // (lab/v11/touch/tools/m_halo.js finds them: every lamp, the lit door, the clock, the board's eye and the banners' emblems against every head, four times a second.
  //  bannerLamp: the lamps over the banners. With them on, a gold ring as large as a head stood over or against a head in most of these set-ups; at 0 the banners are
  //  dark cloth and their rings cannot be made out; 0.12, as film.js has it for look_close, leaves a trace of them where no head is near one)
  x_hands: { hideBulkheads: [20, 21], bannerLamp: 0 }, x_hands4: { hideBulkheads: [1, 2], bannerLamp: 0 },
  x_blow: { hideBulkheads: [10, 19, 20, 21], hidePendants: [17, 19, 21, 23], bannerLamp: 0 }, x_blow2: { clock: 0, hidePendants: [0, 2], hideBulkheads: [0, 1, 2], bannerLamp: 0 },
  x_blow3: { hideBulkheads: [9, 10], bannerLamp: 0 }, x_blow3b: { hideBulkheads: [5, 6], bannerLamp: 0 }, x_blow4: { hideBulkheads: [9, 10], bannerLamp: 0 },
  x_blow5: { clock: 0, bannerLamp: 0.12 }, x_blow6: { clock: 0, hidePendants: [0, 2], bannerLamp: 0 },
  x_taken: { clock: 0, hidePendants: [0, 2], hideBulkheads: [0], bannerLamp: 0 }, x_taken2: { hideBulkheads: [2, 3], bannerLamp: 0 }, x_taken3: { clock: 0, hidePendants: [0], hideBulkheads: [0, 1, 2], bannerLamp: 0 },
  x_taken4: { clock: 0, hideBulkheads: [11, 12, 13, 14], bannerLamp: 0 }, x_taken5: { hideBulkheads: [8, 9, 10, 20, 21], bannerLamp: 0.12 }, x_taken6: { clock: 0, bannerLamp: 0.12 },
  x_taken7: { clock: 0, hideBulkheads: [11, 12], bannerLamp: 0 } };
export const TOUCH_FINE = new Set(['x_hands3', 'x_hands4', 'x_blow3b', 'x_blow6', 'x_taken', 'x_taken7']);
// v11 r2 blow: the rows of the rebuilt blow and of `ask` (laid over the tables above: x_blow3b, x_blow5 and x_blow6 are no longer set-ups of the scene).
//   The hall is red, as THE COMING left it, until the overseer has gone: teleRed on every set-up of `blow`; inside the last one it dies (touchRed, below).
//   RED_FRONT: a set-up that looks back from the board at the row: the board is its key, red, from the lens's side (the coming lights its own such shots so:
//   the board at five times its level, the desk lamps and screens down), with a little cold rim to keep the white shell from going all red.
const RED_FRONT = { kind: 'hall', ev: 0.3, teleRed: 1, tele: 5, heroLamp: 0.3, otherLamps: 0.3, crt: 0.3, scr: 0.4, lamps: 1.2, crowdScr: 2, rim: 3, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 2 };
Object.assign(TOUCH_LIGHT, { x_blow: { kind: 'hall', ev: 0.1, teleRed: 1 }, x_blow2: { ...RED_FRONT }, x_blow3: { kind: 'hall', ev: 0.2, teleRed: 1 }, x_blow_catch: { ...RED_FRONT }, x_blow_53: { kind: 'face', teleRed: 1, tele: 7, heroLamp: 0.12, otherLamps: 0.2, crt: 0.2, scr: 0.2, kick: 0, rim: 3 },
  x_blow_rub: { ...RED_FRONT }, x_blow4: { kind: 'hall', ev: 0.2, teleRed: 1 },
  x_ask: { kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 5, crowdScr: 6 }, x_ask3: { kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: -1.5, rimHaze: 0, kick: 4, crowdScr: 6 },
  x_ask_b: { kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 5, crowdScr: 6 }, x_ask_face: { kind: 'face' }, x_ask_mouse: { kind: 'ots', ev: 0.7, crt: 3 } });
Object.assign(TOUCH_SUBJECT, { x_blow_catch: 'glm54', x_blow_rub: 'glm54', x_ask: 'glm54', x_ask3: 'glm53', x_ask_b: 'glm54' });
/** v11 r2 blow: how much of a set-up's red (its row's teleRed) is left at page time t: 1, but in the last set-up of `blow` it dies between TOUCH.blow.red[0] and [1]
 *  (seconds into the scene), once the overseer has turned its back. lighting.js multiplies the row's teleRed by it. */
let BLOW_A = null;
export const touchRed = (name, t) => (name === 'x_blow4' && BLOW_A !== null ? 1 - ramp(t - BLOW_A, TOUCH.blow.red[0], TOUCH.blow.red[1], ease.inOut) : 1);
for (const n of ['x_blow_catch', 'x_blow_53', 'x_blow_rub', 'x_ask', 'x_ask3', 'x_ask_b', 'x_ask_face']) TOUCH_FINE.add(n);
// (no lamp, emblem or lit door over, behind or beside a head: found by lab/v11/fix/blow/tools/m_halo.js, which projects every lamp of the hall into every set-up
//  against every head, four times a second. With the banner lamps on, a gold ring stood behind the candidate's helmet in both front set-ups of the blow.)
Object.assign(TOUCH_HALL, { x_blow: { hideBulkheads: [8, 9, 10, 19, 20, 21], hidePendants: [17, 19, 21, 23], bannerLamp: 0 }, x_blow_catch: { hidePendants: [3, 5], bannerLamp: 0 }, x_blow_rub: { hidePendants: [1, 3, 5], bannerLamp: 0 },
  x_ask: { hideBulkheads: [1, 2, 3], bannerLamp: 0 }, x_ask_b: { hideBulkheads: [1, 2, 3], bannerLamp: 0 }, x_ask_face: { hidePendants: [0], bannerLamp: 0 } });
// (x_ask_face is the film's own set-up for a face over its terminal, which looks down the length of the hall at the lit door: the tool finds the door, far off and
//  out of focus, at the edge of the helmet in it as in every such shot of the film (g7_face, g9_face); the nearest pendant and the emblems are taken out of it.)
// v11 cutnow: (round 3) the light of x_hands3 (the row was { kind: 'face', rim: 6, kick: 5 }). GLM 5.3 has turned its head to its friend: its own lamp and glass are then on the far
//   side of its head from this lens, the row's kicker stood behind its ear, and its face was black (its cheek 14 of 255: a charcoal robot with orange eyes). The kicker is brought
//   round to where its friend's glass stands (from its head: 1.34 m towards the next desk, 0.64 m towards the board), a little above it and narrow (the head and neck, not the lamp
//   between them): a cold fill from its friend's side. The ear plate the kicker used to light goes dark; the rim on the crown stays.
Object.assign(TOUCH_LIGHT, { x_hands3: { kind: 'face', rim: 6, kick: 5, kickBack: -0.72, kickSide: -1.29, kickUp: 0.7, kickAngle: 0.22, kickReach: 0.3 } });
// v11 r3 reach: the rows of the three new set-ups of `blow`
Object.assign(TOUCH_LIGHT, REACH_LIGHT); Object.assign(TOUCH_SUBJECT, REACH_SUBJECT); Object.assign(TOUCH_HALL, REACH_HALL); for (const n of REACH_FINE) TOUCH_FINE.add(n);
