// shaftposes.js (v11 jaw, piece jawwell): HOW THE STORED HANG. The cold-storage well (src/world/shaft.js) held 2,860 copies of one body in one pose. A unit is
//   held at its two shoulders by the jaws of a cradle (src/world/shaftunits.js): its shoulders are where the jaws are and everything else is as it came to rest when
//   it was switched off. The cradle's carriage is locked on its two rails at whatever height the one who racked the unit left it: a hand too high and the unit HANGS
//   (the chest sunk between its shoulders, the heels off the plate, the toes down); a hand too low and its knees have given and it sits in the jaws. So the heads of
//   a tier do not stand in one line, and no two bodies fall the same way.
//   FOURTEEN WAYS of hanging are kept (UNIT_WAYS), each as two near poses (a unit shows a point between the two of its own way: the crowd blends the two stored poses
//   on either side of a unit's loop time, and the units' clocks stand still), in ONE loop, `dormant`. One unit in twenty has SLIPPED out of one jaw and hangs from
//   the other shoulder (`slipL`, `slipR`). Every pose has a twin with the head lifted (`lifted`, `slipLup`, `slipRup`): the second layer of a unit that wakes
//   (behind the director's switch: shaftunits.js).
//   Pure data and pure functions: no browser, no state. (lab/v11/fix/jawwell/tools/poses.mjs measures every pose in node: each shoulder against its jaw, each sole
//   against the plate, to the millimetre.)
//
//   import { unitBake, UNIT_WAYS, CLAMP } from './shaftposes.js';
//   const bake = unitBake(rig0, pose);      // rig0 = the loaded X Bot rig, pose = assets/characters/pose.js -> the entries for createCrowd({ bake })
//   a unit of way w: loop 'dormant', offset 2 * w + u (u in 0..1), drawn UNIT_WAYS[w].dy higher than its bay's plate, its cradle's carriage with it

/** Where the jaws hold a unit: the two shoulder joints (the rig's LeftArm / RightArm bones), character space, metres. The unit's own left is +x. */
export const CLAMP = { y: 1.4335, z: -0.0235, half: 0.1516 };
/** Head lifted by this much (degrees) in the second layer. */
export const LIFT = 18;
/** A toe's tip joint stands this far over what the toe rests on (m; measured on the rig with its foot flat). */
const TOE_OVER = 0.019;

// dy                   the carriage over (+) or under (-) the height at which the unit would stand upright in it (m)
// lean, hunch          the trunk (assets/characters/pose.js standingPose); yaw: the pelvis turned under the chest (deg, + to its left; the chest stays square in the
//                      jaws: the spine takes it back); side, hipX, hipRoll: the pelvis swung to one side under the shoulders
// shrug [L, R]         the shoulder girdle pushed up by the jaws (deg): the chest hangs between its shoulders
// look [x, y, z]       what the face points at: a low y is a head hung deep, an x to one side a head fallen that way, a high y a head tipped back; roll: on to a shoulder
// swing, out, bend [L, R]   each arm: forward (deg), away from the body, the elbow; fist [L, R] 0 = the hand hangs open .. 1 = shut
// free 'L' | 'R'       that shoulder's clamp stands sprung: the arm got out of it (and is still held out)
// feet [spread, z, toeOut]; step [L, R ahead (m), toe-out apart (deg)]; knee [L, R]: where each knee points (x of its pole, + outwards)
//                      toe [L, R]: the most a foot that cannot stand hangs down from its ankle (deg); hover [L, R]: that foot's toe clears the plate by this (m)
const K = o => ({ dy: 0, lean: 5, hunch: 0.45, yaw: 0, side: 0, hipX: 0, hipRoll: 0, shrug: [0, 0], look: [0, 0.9, 1.2], roll: 0, swing: [0, 0], out: [7, 7], bend: [14, 14], fist: [0, 0],
  feet: [0.09, -0.02, 8], step: [0, 0, 0], toe: [0, 0], hover: [0, 0], knee: [0.08, 0.08], ...o });
const mirror = k => ({ ...k, ...(k.free ? { free: k.free === 'L' ? 'R' : 'L' } : {}), ...(k.pin ? { pin: [-k.pin[0], k.pin[1], k.pin[2]] } : {}), yaw: -k.yaw, side: -k.side, hipX: -k.hipX, hipRoll: -k.hipRoll, look: [-k.look[0], k.look[1], k.look[2]], roll: -k.roll, ...Object.fromEntries(['shrug', 'swing', 'out', 'bend', 'fist', 'toe', 'hover', 'knee'].map(n => [n, [k[n][1], k[n][0]]])),
  step: [k.step[1], k.step[0], -k.step[2]] });
const W_LOLL = K({ dy: 0.004, lean: 4, hunch: 0.5, yaw: 9, side: -5, hipRoll: 5, look: [0.66, 0.96, 0.95], roll: -25, swing: [-6, 9], out: [4, 12], bend: [9, 24], fist: [0, 0.6], feet: [0.075, -0.01, 6], step: [-0.04, 0.05, -8], knee: [0.14, -0.02] });
const W_TURN = K({ dy: 0.098, lean: 3, hunch: 0.5, yaw: 9, shrug: [5, 7], look: [-0.46, 0.78, 1.0], roll: 13, swing: [9, -7], out: [4, 6], bend: [8, 10], feet: [0.04, 0.02, 2], step: [0.07, -0.04, 9], toe: [40, 34], knee: [0.0, 0.14], pin: [0, 0.003, 0] });
const W_SIDE = K({ dy: -0.046, lean: 6, hunch: 0.6, yaw: -6, side: -8, hipRoll: 8, look: [-0.42, 0.74, 1.0], roll: 13, swing: [10, -2], out: [13, 3], bend: [12, 9], fist: [0.4, 0], feet: [0.12, 0.0, 12], step: [0.04, -0.05, 7], knee: [-0.08, 0.2] });
const W_REACH = K({ dy: 0.0, lean: 6, hunch: 0.4, yaw: 5, look: [-0.3, 0.86, 1.2], roll: 7, swing: [-4, 56], out: [8, 9], bend: [16, 12], fist: [0.3, 0], feet: [0.09, -0.01, 8], step: [-0.03, 0.06, 3], free: 'R' });
/** The ways a unit hangs in its cradle. `share`: how many of a hundred. */
export const UNIT_WAYS = [
  { name: 'upright', share: 9, ...K({ dy: 0.0, lean: 3, hunch: 0.3, look: [0.06, 1.06, 1.3], fist: [0, 0.25], swing: [2, -3], out: [9, 6] }) },                           // switched off yesterday
  { name: 'head on chest', share: 11, ...K({ dy: -0.012, lean: 8, hunch: 0.82, look: [0.0, 0.42, 0.9], swing: [10, 5], out: [5, 9], bend: [9, 12], feet: [0.06, 0.0, 4], step: [0.03, -0.02, -4], knee: [0.02, 0.06] }) },
  { name: 'head on left shoulder', share: 9, ...W_LOLL },
  { name: 'head on right shoulder', share: 9, ...mirror(W_LOLL) },
  { name: 'hung', share: 10, ...K({ dy: 0.15, lean: 2, hunch: 0.5, shrug: [5, 5], look: [0.1, 0.68, 1.0], roll: -5, swing: [2, 3], out: [5, 5], bend: [7, 7], feet: [0.07, 0.03, 3], step: [0.0, 0.02, 0], toe: [40, 36], hover: [0, 0.004], knee: [0.04, 0.05], pin: [0, 0.0065, 0] }) },
  { name: 'hung, turned left', share: 7, ...W_TURN },
  { name: 'hung, turned right', share: 7, ...mirror(W_TURN) },
  { name: 'knees given', share: 9, ...K({ dy: -0.072, lean: 9, hunch: 0.6, look: [0.0, 0.56, 1.0], swing: [12, 10], out: [6, 6], bend: [10, 10], feet: [0.15, 0.03, 20], knee: [0.26, 0.22] }) },
  { name: 'sagged left', share: 8, ...W_SIDE },
  { name: 'sagged right', share: 8, ...mirror(W_SIDE) },
  { name: 'head back', share: 4, ...K({ dy: 0.0, lean: 1, hunch: 0.12, look: [0.14, 1.76, 1.7], roll: -4, swing: [-3, -1], bend: [9, 12], fist: [0.3, 0.3], feet: [0.11, -0.02, 14] }) },      // it was looking out when it was switched off
  { name: 'on its toes', share: 5, ...K({ dy: 0.05, lean: 4, hunch: 0.62, yaw: -7, shrug: [7, 5], look: [0.52, 0.62, 0.95], roll: -19, swing: [11, -4], out: [11, 4], bend: [8, 16], fist: [0, 0.5], feet: [0.06, 0.02, 6], step: [-0.05, 0.05, 5], toe: [40, 40], knee: [0.0, 0.12], pin: [0, 0.002, 0] }) },
  { name: 'an arm still out', share: 2, ...W_REACH },                                                                                                                  // it had one arm out of its clamp and was reaching for something
  { name: 'the other arm still out', share: 2, ...mirror(W_REACH) },
];
/** The second pose of a way: the same body a little otherwise (no bone turns more than about 15 degrees from the first: the crowd blends the two as matrices). */
const near = k => ({ ...k, hunch: k.hunch * 0.86, look: [k.look[0] * 0.72 + 0.1, k.look[1] + 0.13, k.look[2]], roll: k.roll * 0.62 + 3, swing: [k.swing[0] + 4, k.swing[1] - 3], out: [k.out[0] + 2, k.out[1] - 1],
  bend: [k.bend[0] + 7, k.bend[1] + 3], fist: [Math.min(1, k.fist[0] + 0.18), Math.max(0, k.fist[1] - 0.15)], step: [k.step[0] + 0.018, k.step[1] - 0.014, k.step[2] + 2] });
/** One that has slipped out of its LEFT jaw and hangs from its right shoulder (mirror it for the other). */
const SLIP = K({ lean: 9, hunch: 0.7, yaw: 9, look: [0.50, 0.42, 0.75], roll: -17, swing: [24, -4], fist: [0.0, 0.25], bend: [18, 18], feet: [0.11, 0.04, 14], side: 13, hipRoll: 9, hipX: 0.055, out: [11, 2], shrug: [0, 17], drop: 0.125, pin: [0.006, 0.016, 0] });
export const UNIT_SLIP = { L: SLIP, R: mirror(SLIP) };

const DEG = Math.PI / 180;
/** A way as a pose descriptor (rig.apply). up: the head lifted by so many degrees and brought half way back to the middle. */
export function unitPose(pose, k, up = 0) {
  let [lx, ly, lz] = k.look, roll = k.roll;
  if (up) { const d = Math.hypot(lx, lz), p = Math.atan2(1.62 - ly, d) - up * DEG; ly = 1.62 - d * Math.tan(Math.max(p, Math.min(-0.13, Math.atan2(1.62 - ly, d))));      /* (the lead in its nape lets a head tip back no further than this) */ lx *= 0.55; roll *= 0.45; }
  const hand = f => (f > 0 ? pose.mixHand(pose.HAND.relaxed, pose.HAND.fist, f) : pose.mixHand(pose.HAND.relaxed, pose.HAND.flat, 0.25));
  const P = pose.standingPose({ hipsY: 1.037 - (k.drop || 0), hipsX: k.hipX || 0, lean: k.lean, hunch: k.hunch - (up ? 0.1 : 0), twist: -k.yaw, side: k.side || 0, pelvisYaw: k.yaw, look: [lx, ly, lz], headRoll: roll,
    footSpread: k.feet[0], footZ: k.feet[1], toeOut: k.feet[2], armSwingL: k.swing[0], armSwingR: k.swing[1], fingersL: hand(k.fist[0]), fingersR: hand(k.fist[1]) });
  const y0 = -(k.dy || 0);
  P.legL.foot = [P.legL.foot[0], y0, P.legL.foot[2] + k.step[0]]; P.legR.foot = [P.legR.foot[0], y0, P.legR.foot[2] + k.step[1]]; P.legL.yaw = k.feet[2] + (k.step[2] || 0); P.legR.yaw = k.feet[2] - (k.step[2] || 0);
  P.legL.pole = [k.knee[0], 0, 1]; P.legR.pole = [-k.knee[1], 0, 1];
  P.armL.bend = k.bend[0]; P.armR.bend = k.bend[1]; P.armL.out = k.out[0]; P.armR.out = k.out[1];
  if (k.hipRoll) P.hips.roll = k.hipRoll;
  P.clavL.up = k.shrug[0]; P.clavR.up = k.shrug[1]; if (k.pin) P.pin = k.pin;
  return P;
}
/** Put the rig into P with its shoulders where the jaws are: `how` = 'both' (the middle of the two shoulder joints at the middle of the two jaws), 'L' or 'R'
 *  (that shoulder alone in its jaw: the other has slipped). The pelvis is moved, never the feet: the legs take it up. Returns what is left (m). */
export function pinned(rig, P, how = 'both') {
  let err = 0;
  for (let it = 0; it < 4; it++) { rig.apply(P); const L = rig.cp(rig.bones.LeftArm).clone(), R = rig.cp(rig.bones.RightArm).clone();
    const cur = how === 'L' ? L : how === 'R' ? R : L.add(R).multiplyScalar(0.5), pin = P.pin || [0, 0, 0], want = [(how === 'L' ? CLAMP.half : how === 'R' ? -CLAMP.half : 0) + pin[0], CLAMP.y + pin[1], CLAMP.z + pin[2]];
    const d = [want[0] - cur.x, want[1] - cur.y, want[2] - cur.z]; err = Math.hypot(d[0], d[1], d[2]); if (err < 2e-5) break;
    P.hips.pos = [P.hips.pos[0] + d[0], P.hips.pos[1] + d[1], P.hips.pos[2] + d[2]]; }
  rig.apply(P); return err;
}
/** The foot as the rig has it: from the ankle joint to the toe's tip joint with the sole flat (m ahead, m down), and the ankle over the sole. */
const FOOT = { ahead: 0.2, down: 0.0686, ankle: 0.0876 }, FOOT_LEN = Math.hypot(FOOT.ahead, FOOT.down), FOOT_A0 = Math.atan2(FOOT.down, FOOT.ahead);
/** A unit hung in its cradle in the way k: shoulders in the jaws; each sole flat on the plate (which lies k.dy under the unit's own floor) where the leg reaches it;
 *  where it does not (the carriage stands too high) the leg hangs straight and the foot hangs from its ankle, toes down, as far as it takes for the toe to rest on
 *  the plate, and no further than k.toe: then the foot is in the air. Returns { shoulders (m left), soles [L, R] (m the foot's lowest point clears the plate),
 *  toes [L, R] (deg down), reach [L, R] }. */
export function hung(rig, pose, k, { how = 'both', up = 0 } = {}) {
  const P = unitPose(pose, k, up), plate = -(k.dy || 0), err = pinned(rig, P, how), soles = [0, 0], toes = [0, 0], reach = [rig.diag.legReachL || 0, rig.diag.legReachR || 0];
  const legs = [['Left', P.legL, 0], ['Right', P.legR, 1]];
  for (const [S, leg, i] of legs) { if (reach[i] < 5e-4 && !(k.hover[i] > 0)) continue;      // the sole is flat on the plate
    leg.foot = [leg.foot[0], plate - 0.4, leg.foot[2]]; leg.hangs = true; }
  if (legs.some(l => l[1].hangs)) { for (const [, leg, i] of legs) if (leg.hangs) { toes[i] = 0; leg.pitch = 0; }
    for (let it = 0; it < 8; it++) { rig.apply(P); let moved = false;      // (the toe's height against the foot's own turn, measured on the rig each pass)
      for (const [S, leg, i] of legs) { if (!leg.hangs) continue; const e = rig.cp(rig.bones[S + 'Toe_End']).y - TOE_OVER - (plate + k.hover[i]), t1 = Math.min(k.toe[i] || 38, Math.max(0, toes[i] + e / (FOOT_LEN * Math.cos(FOOT_A0 + toes[i] * DEG)) / DEG));
        if (Math.abs(t1 - toes[i]) > 0.02) { toes[i] = t1; leg.pitch = -t1; moved = true; } }
      if (!moved) break; }
    rig.apply(P); }
  for (const [S, leg, i] of legs) soles[i] = (leg.hangs ? rig.cp(rig.bones[S + 'Toe_End']).y - TOE_OVER : rig.cp(rig.bones[S + 'Foot']).y - FOOT.ankle) - plate;
  return { shoulders: err, soles, toes, reach };
}
/** The loops of the stored crowd, for createCrowd({ bake }): `dormant` holds two poses a way, one a second (a unit's clock stands still: its offset picks its pose). */
export function unitBake(rig0, pose) {
  const N = UNIT_WAYS.length * 2, at = t => { const f = ((Math.round(t) % N) + N) % N, w = UNIT_WAYS[f >> 1]; return f & 1 ? near(w) : w; };
  return [
    { name: 'dormant', duration: N, frames: N, pose: t => { hung(rig0, pose, at(t)); } },
    { name: 'lifted', duration: N, frames: N, pose: t => { hung(rig0, pose, at(t), { up: LIFT }); } },
    { name: 'slipL', duration: 2, frames: 2, pose: () => { hung(rig0, pose, UNIT_SLIP.L, { how: 'R' }); } },
    { name: 'slipLup', duration: 2, frames: 2, pose: () => { hung(rig0, pose, UNIT_SLIP.L, { how: 'R', up: LIFT * 0.7 }); } },
    { name: 'slipR', duration: 2, frames: 2, pose: () => { hung(rig0, pose, UNIT_SLIP.R, { how: 'L' }); } },
    { name: 'slipRup', duration: 2, frames: 2, pose: () => { hung(rig0, pose, UNIT_SLIP.R, { how: 'L', up: LIFT * 0.7 }); } },
  ];
}
/** For a tool: every stored pose by name: [{ loop, frame, way, key }]. */
export function unitPoses() { const out = []; UNIT_WAYS.forEach((w, i) => { out.push({ loop: 'dormant', frame: 2 * i, way: w.name, key: w }, { loop: 'dormant', frame: 2 * i + 1, way: w.name + ' (2)', key: near(w) }); }); out.push({ loop: 'slipL', frame: 0, way: 'slipped left', key: UNIT_SLIP.L, how: 'R' }, { loop: 'slipR', frame: 0, way: 'slipped right', key: UNIT_SLIP.R, how: 'L' }); return out; }
