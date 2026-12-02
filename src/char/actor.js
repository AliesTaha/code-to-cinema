// actor.js: one candidate android's performance, as a pure function of time. The film gives a small "direction" for the instant
//   (seated / standing / walking, where the head and the eyes aim, lean, what each hand is busy with, the eyes) and the actor turns it into a pose:
//   fingertips land on the real keycaps at the instants the terminal shows each character, the pen tip follows the ink being drawn on the
//   answer sheet, the pen is picked up from and laid back in its place beside the sheet, the chair is pushed back when it stands, and the
//   LED eyes aim at the gaze point from wherever the head is at that instant (so eyes lead and the head catches up, as direction.js times them).
// Usage:
//   const actor = new Actor({ id, rig, look, crt, term, sheet, heroDesk, seat: [x, 0, z] });
//   engine.onSubframe = ts => actor.update(ts, directionFor(id, ts, film));
// direction (every field optional; see src/film/direction.js, which writes them):
//   visible
//   walk: { x, z, yaw, phase (s into the walk clip), w (0 = standing pose .. 1 = the clip), look: [x,y,z] world, lookWeight }      on a path, feet from the clip
//   place: { x, y, z, yaw }                      standing somewhere else (the vault), with lean / hunch / twist / look as below
//   stand: 0..1 (rising from the chair), standZ: where it stands (m in front of the seat centre), shift: -1..1 weight on its right / left leg,
//   chair: metres the chair is pushed back, hipsBack: metres the seated pelvis is behind the seat centre,
//   pivot: { from, to, u }                       turning on the spot when standing: yaw offsets (rad, + = to its left) and progress 0..1, feet stepping
//   lean, hunch, twist, side, headRoll           trunk (degrees; hunch 0..1), standLean / standHunch for the standing pose
//   look: [x,y,z] world | null (its screen), lookWeight      what the HEAD aims at;   gaze: [x,y,z] world (default = look)   what the EYES aim at
//   rest: 0..1 | { L, R }                        hands withdrawn from the keys to the desk edge;   onKeys: 0..1  fingers settled on the keycaps
//   pen: { w, k, up, g, close, target: [xmm, ymm, liftMm] | null }   right hand: w 0 = keys .. 1 = with the pen; k 0 = at the pen's place .. 1 = writing
//        attitude with the tip on `target` (default: where the sheet's ink is); up = metres above the grasp; g 0 = pen lying in its place .. 1 = in the
//        hand; close = fingers closed round it.   penPlace: { x, y, angle }  where the pen lies (sheet mm, rad)   hold: 0..1  left hand steadies the sheet
//   keyHover: { char, w, dip, high }             a finger held over a key (w 0..1), dip 0..1 = how far it is pressed, high = metres the hand is raised
//   lift: { L, R }                               metres a hand is raised off the keys, fingers curling in (a hesitation)
//   eye: { open, squint, look: [x, y] added to the aim, roundness, brightness, flicker, lid: [down, tilt], blink: 0..1 forced closure, hush: 0..1 no automatic blink,
//          noBlink, still: 0..1 no small saccades }
//   toHead: { L, R: 0..1, at: 'side' (default: a palm on each side of the helmet) | 'chin' (the hand at the foot of the visor), out, up, fwd, heading, pitch, roll }
//          seated: a hand leaves the desk and goes to the head, wherever the head is at that instant
//   arm: { L | R: { w: 0..1, target: [x,y,z] world (the wrist) or local: [x,y,z] in its own space, heading, pitch, roll, pole, fingers } }      standing somewhere (place): an arm raised to a target, e.g. pointing
//   reach: { L | R: { w: 0..1, local: [x,y,z] (the wrist, in its own space), heading, pitch, roll, pole, fingers, lift } }      at its desk: a hand leaves the desk and goes to that place (a hand put up)
//   eye.extra: { ... }                          passed to look.set as it is (expression parameters of the look that the actor does not know by name)
// v11 touch: the fields below are new (lab/v11/touch/README.md). All are optional; a direction without them poses exactly as before.
//   touch: { L | R: { w: 0..1,                  an arm taken over by a target in WORLD space, whatever the body is doing (walking, standing somewhere, at its desk), applied last:
//                     target: [x,y,z] world,    where `point` of the hand goes (follow another body by reading its bones in direction.js: it is posed first)
//                     local: [x,y,z], rel: 0..1  the same place given from the arm's OWN shoulder joint instead (metres, own space), mixed with `target` by rel
//                                               (rel 1 = `local` alone): a hand let go that comes to hang beside its body, wherever the body is
//                     point: 'wrist' | 'palm' | 'heel' | '<finger>Tip' | '<finger>Pad' | [x,y,z] metres in the hand bone's frame as for a LEFT hand (+x to the fingertips,
//                            +y the back of the hand, +z the thumb side; mirrored for the right),
//                     quat: THREE.Quaternion (the hand bone's WORLD orientation; touch.js handQuatW builds it from where the fingers point and where the back of the hand faces)
//                           or heading, pitch, roll (degrees, in its own space, as rig.handQuat),
//                     pole: [x,y,z] where the elbow points, own space (default out, down and back) | poleWorld: the same in world space,
//                     clav: { fwd, up } degrees (the shoulder girdle goes with a long reach),   fingers: a finger table (blended in with w),   twist: 0..1,
//                     hang: { swing, out, bend, pronate, wrist }   instead of a target: the arm held in this hanging attitude (an arm that someone else has hold of),
//                     bar: { at: [x,y,z] world, dir: [x,y,z] world, u: 0..1 }   instead of a target: the FOREARM laid along a line, an arm held across something like a barrier:
//                           its axis passes through `at` and runs along `dir` from the elbow to the wrist; u = where on the forearm `at` is (0 = the elbow .. 1 = the wrist;
//                           a wish: the nearest place the arm can do it is taken). quat / heading, pitch, roll turn the hand as above } }
//          After the pose actor.reach = { L, R } holds how far each target was beyond the arm's reach (metres; 0 = reached).
//   headPush: { pitch, yaw, roll, neck: 0..1 }  degrees added to neck and head after everything else (pitch + = down, yaw + = to its left, roll + = to its left shoulder): a head knocked aside
//   sway: { x, y, z, roll, yaw, pitch }         on its feet at its desk: the pelvis moved (metres, own space: +x its left, +z towards the desk) and tipped (degrees), the feet staying where they are
//   feetOff: { L | R: [dx, dy, dz] }            on its feet at its desk: a foot moved from its place (metres, own space): a step to catch itself
//                                               (not `feet`: that name is v11 hall2's, for the seated feet)
//   hipsX, hipsRoll                             seated: the pelvis shifted on the seat (m, + = to its left) and rolled (degrees, + = to its left): leaning across to a neighbour
//   walk.twist, walk.side, walk.limitYaw        walking: the trunk turned (+ = to its left) and bent sideways (degrees); how far the head may turn (default 70): looking back over a shoulder
//   place.step: { L | R: { turn, lift, dx, dz, toe } }   standing somewhere: a foot that is not under the body as the standing pose has it: turned about the body's axis by
//                                               `turn` degrees (+ = to its left; a foot that has not yet followed the body round when it turns on the spot), raised by `lift`
//                                               metres, moved by dx, dz (own space), toes up by `toe` degrees
// v11 r2 taken: place.pose: { hips, spine, clavL, clavR, armL, armR, look, legL, legR }   standing somewhere: parts of the pose given outright, as assets/characters/pose.js
//                                               rig.apply takes them (its own space, metres and degrees), applied over the standing pose and before `touch`: a body that
//                                               is not upright (on a knee and its hands, hanging from the hands that drag it). Give every part that depends on one you change.
//   v11 pen (lab/v11/pen/README.md):
//   twirl: { w: 0..1, turns, at: [x,y,z], face: [x,y,z] | aim: [x,y,z] world, fingers: [x,y,z], pole, flick }     the pen twirled round the thumb of the right hand
//          (src/char/twirl.js). Needs the pen in the hand (pen.g = 1, pen.close = 1). w 0 = the hand as `pen` has it (writing, or over the pen's place) .. 1 = the hand
//          held up with the pen across the thumb; while w changes the pen slides through the fingers from one hold to the other. turns = how many turns the pen has made
//          so far (whole numbers = caught and at rest; a turn takes a third of a second: twirl.js twirlTurns is a clock for it). at = where the pen turns (the point of
//          the thumb it goes round), in the android's own space, metres, for an android of scale 1 on the film's seat (a scaled one is allowed for). face = the
//          direction the thumb points in, in its own space (the pen turns in the plane square
//          to it); or aim = a world point the thumb points at. fingers = the direction, in its own space, the fingers lie along as nearly as that allows (keep it near
//          the forearm's, so the wrist is not bent). Defaults: TWIRL_AT below. flick 0..1 = how much the wrist joins in when the pen is set off (default 1).
//   sheet: { dx, dz, yaw }                      the answer sheet moved from its place on the desk (metres in the desk's own frame: +x to the sitter's right, +z towards the
//          sitter; yaw in radians). Everything measured on the sheet (ink, the pen's tip, the hand that holds it) goes with it; the pen's own place on the desk does not.
//   actor.sheetHome(xmm, ymm, liftMm, out)      a point of the answer sheet in the world with the sheet in its own place, wherever a direction has moved it (for direction.js)
// v11 hall2: SCALE. An android may be scaled through rig.root.scale (set it BEFORE the Actor is made: GLM 5.4 1.06, GLM 5.3 0.95 ...). The pose is still made in the
//   android's own space, so everything that belongs to the world (seat and desk heights, keys, the sheet, the pen, the chair) is divided by the scale on its way in
//   (toSeat, this.deskY ...): a tall android sits on the same chair with its knees higher, a small one reaches further for the same keys. actor.scale = that scale;
//   actor.walkSpeed stays the clip's own speed for a scale of 1: on the ground it is walkSpeed x scale (direction.js keeps its paths and slows or quickens the steps).
// v11 hall2: new direction fields (all optional; without them the actor does exactly what it did)
//   sides: 0..1                                 at its desk: both arms hang beside the hips whatever `rest` / `onKeys` say (seated on a chair that is still pulled out,
//                                               the desk is out of reach). armOut: degrees the hanging arms are held away from the body (7)
//   feet: { L, R: { z, y, pitch }, own }        seated: where each foot is, metres in front of the seat centre (z) and above the floor (y), toes up (pitch, degrees): a step.
//                                               own: true = also while it stands and as it sits (the actor's own slide of the feet from the standing to the seated place is left out)
//   fingers: { L, R }                           finger tables for the hands while the arms hang at its desk (default: what the hand was doing on the desk)
import * as THREE from 'three';
import { seatedPose, standingPose, lerpPose, HAND, mixHand, typingHand, DIM, fingerRadius } from '/assets/characters/pose.js';
import { clamp, lerp, fbm1, ease, hash1 } from '../film/util.js';
import { penBusy } from '../film/direction.js';
// v11 pen: the pen twirled round the thumb
import { twirlFingers, twirlPen, TWIRL } from './twirl.js';
// v11 r3 walk2: the black units' one walk (src/film/blackwalk.js)
import { blackStride, isBlack } from '../film/blackwalk.js';
// v11 owner18 walk3: the white units' walk without the hip sway (src/char/plainwalk.js)
import { plainRig } from './plainwalk.js';      // v11 owner18 walk3:

const ROWS = ['`1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./'];
const SHIFT = { '_': '-', '"': "'", '(': '9', ')': '0', ':': ';', '+': '=', '>': '.', '<': ',', '?': '/', '|': '\\', '~': '`', '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '{': '[', '}': ']' };
// finger per column: [hand, finger (0 thumb .. 4 pinky)]
const FINGER = {}; (() => { const L = [['`1qaz', 4], ['2wsx', 3], ['3edc', 2], ['45rtfgvb', 1]], R = [['67yuhjnm', 1], ['8ik,', 2], ['9ol.', 3], ["0-=p[]\\;'/", 4]];
  for (const [keys, f] of L) for (const k of keys) FINGER[k] = ['L', f]; for (const [keys, f] of R) for (const k of keys) FINGER[k] = ['R', f];
  FINGER[' '] = ['R', 0]; FINGER['\n'] = ['R', 4]; FINGER['\b'] = ['R', 4]; })();
const FN = ['thumb', 'index', 'middle', 'ring', 'pinky'], DESK_Y = 0.74;
const TYPE = { inward: 13, pitch: 24, roll: 8, hover: 0.006, depth: 0.003 };      // the typing hand (as pose.js's seatedPose holds it)
const WRITE = { heading: -8, pitch: -5, roll: 45 }, GRASP = { heading: -45, pitch: 10, roll: 0 }, GRASP_UP = 0.0095, PEN_GRIP = 0.030;
const PEN_PLACE = { x: 152, y: 70, angle: 1.117 };      // beside the sheet's right edge, tip away from the sitter
const EYE_X = 55, EYE_Y = 45;                            // degrees of gaze per unit of eyeLook
const EXPR0 = { eyeSmile: 0, eyePuzzle: 0, eyeShock: 0, eyeDistress: 0, eyeSmirk: 0, eyeTear: 0, eyeResolve: 0, visorText: 0, visorPhrase: 0, visorScroll: 0 };      // the look's expression channels and the words in its visor (src/char/androidlook.js), at rest
// v11 block: the gain of each eye (src/char/androidlook.js eyeGain) is one of the things that must never linger from another instant
EXPR0.eyeGain = [1, 1];
// v11 r2 easy: ... and so is a wink (androidlook.js eyeWink: its left eye, its right)
EXPR0.eyeWink = [0, 0];
// v11 r3 fight: (the look's brim and its timed tear, at rest: src/char/androidlook.js)
EXPR0.eyeBrim = 0; EXPR0.eyeTearPh = -1;
// v11 owner10 tear: (the tear that runs down the glass, at rest: src/char/androidlook.js eyeTearRun)
EXPR0.eyeTearRun = [-1, 0.034, 1, 1];
const STAND_Z = 0.07;                                    // where the pelvis is when it stands at its desk (m in front of the seat centre)
// v11 pen: where the right hand holds the pen up to twirl it, in the android's own space: `at` = the point of the thumb the pen goes round (before the right side of its
// chest); `face` = the way the thumb points (forward and a little up: the pen turns in an upright plane beside the fist); `fingers` = the line the fingers lie along (up, and
// turned to its right: the caught pen stands upright); `pole` = where the elbow goes (down, at its side). direction.js gives its own for the scene `ten` (TEN_HAND).
export const TWIRL_AT = { at: [-0.3, 0.975, 0.25], face: [0.2, 0.28, 0.94], fingers: [-0.54, 0.71, 0.45], pole: [-0.85, -1, -0.15] };
// (the height of the seat `at` is measured over: src/world/layout.js DESK.seatHeight)
const TWIRL_SEAT = 0.46;
// v11 hall2: the seat's height (src/world/layout.js DESK.seatHeight), needed once the android's own space is no longer the world's
const SEAT_Y = 0.46;
const V = () => new THREE.Vector3(), _v = V(), _w = V(), _u = V(), _m = new THREE.Matrix4(), _mi = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = V(), Y = new THREE.Vector3(0, 1, 0);
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const l3 = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u];
const arc = (a, b, u, h) => { const p = l3(a, b, u); p[1] += h * Math.sin(Math.PI * u) * Math.min(1, Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.03); return p; };
// v11 pen: the rotation whose first column is a, second b made square to a (for turning the hand so its thumb points one way and its fingers lie as nearly as possible another)
const frameQ = (a, b, out) => { const x = V().copy(a).normalize(), y = V().copy(b).addScaledVector(x, -b.dot(x)).normalize(), z = V().crossVectors(x, y); return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
// (the right hand's own frame seen from its thumb's axis and its fingers)
const TWIRL_FRAME = frameQ(V().set(...TWIRL.axis), V().set(-1, 0, 0), new THREE.Quaternion()).invert();
/** Blend two hand placements { p: Vector3 wrist, q: Quaternion, pole, fingers } (character space); `lift` raises the middle of the move. */
function mixW(A, B, w, lift = 0) { if (w <= 0) return A; if (w >= 1) return B; const p = A.p.clone().lerp(B.p, w); if (lift) p.y += Math.sin(Math.PI * w) * Math.min(lift, 0.3 * A.p.distanceTo(B.p));
  return { p, q: A.q.clone().slerp(B.q, w), pole: l3(A.pole, B.pole, w), fingers: mixHand(A.fingers, B.fingers, w) }; }

export class Actor {
  constructor({ id, rig, look, crt = null, term = null, sheet = null, heroDesk = null, seat, seed = 1 }) {
    Object.assign(this, { id, rig, look, crt, term, sheet, heroDesk, seed }); this.seat = new THREE.Vector3(...seat);
    // v11 hall2: the android's scale (rig.root.scale, set before this constructor runs), and the desk top in its own units
    this.s = this.scale = rig.root.scale.x || 1; this.deskY = DESK_Y / this.s;
    rig.root.position.copy(this.seat); rig.root.rotation.set(0, Math.PI, 0); rig.root.updateMatrixWorld(true);
    this.screen = [0, 1.0 / this.s, 0.67 / this.s]; this.kb = { z: 0.41 / this.s, top: 0.775 / this.s, x: 0 }; this.pen = heroDesk ? heroDesk.pen : null; this.chairZ0 = heroDesk && heroDesk.chair ? heroDesk.chair.position.z : 0; this.chairY0 = heroDesk && heroDesk.chair ? heroDesk.chair.position.y : 0; /* v11 fightB4: */
    if (crt) { const c = this.toSeat(crt.screenRect().center.clone()); this.screen = [c.x, c.y, c.z];
      const d = crt.keyAt('d'), k = crt.keyAt('k'); if (d && k) { const a = this.toSeat(d.position.clone()), b = this.toSeat(k.position.clone()); this.kb = { z: (a.z + b.z) / 2, top: (a.y + b.y) / 2, x: (a.x + b.x) / 2 }; } }
    this._measureHands(); this.setKeys(term ? term.keyTimes() : []);
    // v11 owner18 walk3: every white unit's rig plays the walk clip with the hip sway taken out, whoever samples it ("The hip really ... sways ... Maybe we don't make
    //   that hip sway"); a black unit's rig is left alone. (rig.sampleClipRaw is the clip as it is; PLAIN.on = false in plainwalk.js gives it back everywhere)
    if (!isBlack(id)) plainRig(rig);      // v11 owner18 walk3:
    this.walkSpeed = this._walkSpeed(); this._snapA = null; this._snapB = null;
  }
  /** World point -> the seated android's own space (it sits at `seat`, facing -Z): +X its left, +Z towards the desk. */
  // v11 hall2: (divided by the android's scale: its own space is 1 / scale of the world's)
  toSeat(v) { const k = 1 / this.s; return v.set(-(v.x - this.seat.x) * k, v.y * k, -(v.z - this.seat.z) * k); }
  /** Natural ground speed of the walk clip (m/s), from how far a planted foot travels back under the body, so feet never slide. */
  _walkSpeed() { const rig = this.rig; if (!rig.clips.walk) return 1.3; const d = rig.clips.walk.duration, n = 48; let zmin = 1e9, zmax = -1e9;
    for (let i = 0; i < n; i++) { rig.sampleClip('walk', d * i / n); const z = rig.cp(rig.bones.LeftFoot, _v).z; zmin = Math.min(zmin, z); zmax = Math.max(zmax, z); } return 2 * (zmax - zmin) / d * 0.97; }

  // ---- hands: what is measured once ------------------------------------------------------------------------------------------------
  _measureHands() { const rig = this.rig; this.H = {};
    for (const side of ['L', 'R']) { const s = side === 'L' ? 1 : -1, q = rig.handQuat(side, { heading: -s * TYPE.inward, pitch: TYPE.pitch, roll: TYPE.roll }, new THREE.Quaternion());
      const mid = rig.handPoint(side, 'middleTip', V(), HAND.typing), hover = [], down = [];      // each fingertip relative to the hovering middle fingertip, hovering and pressed
      FN.forEach((f, i) => { const pr = [0, 0, 0, 0, 0]; pr[i] = 1; hover.push(rig.handPoint(side, f + 'Tip', V(), HAND.typing).sub(mid).applyQuaternion(q)); down.push(rig.handPoint(side, f + 'Tip', V(), typingHand(pr)).sub(mid).applyQuaternion(q)); });
      this.H[side] = { s, q, midW: mid.clone().applyQuaternion(q), hover, down, pole: [s * 0.3, -1, -0.35] }; }
    const tip = rig.handPoint('R', 'penTip', V(), HAND.pen), grip = rig.handPoint('R', 'penGrip', V(), HAND.pen); this.penL = { tip, grip, dir: grip.clone().sub(tip).normalize() };
    // resting placements: fingers settled on the keycaps, and loose fists on the desk edge in front of the keyboard
    const kz = this.kb.z, kt = this.kb.top; this.rests = {};
    // v11 hall2: (k: the keyboard's and the desk's own measures in the android's units; this.deskY for DESK_Y)
    const k = 1 / this.s;
    for (const side of ['L', 'R']) { const s = side === 'L' ? 1 : -1;
      const onKeys = this._placed(side, { target: [s * 0.0525 * k + this.kb.x, kt + DIM.fingerRadius, kz], point: 'middleTip', heading: -s * 13, pitch: 15, roll: 7, fingers: mixHand(HAND.typing, HAND.rest, 0.3), pole: [s * 0.3, -1, -0.35] }, kt + 0.0004);
      const edge = this._placed(side, { target: [s * 0.15, this.deskY + 0.002, kz - 0.125 * k], point: 'heel', heading: -s * 16, pitch: 7, roll: 14, fingers: mixHand(HAND.relaxed, HAND.fist, 0.3), pole: [s * 0.75, -1, -0.3] }, this.deskY + 0.0006, kz - 0.062 * k);
      this.rests[side] = { onKeys, edge }; }
  }
  /** A hand placement from a readable description: `point` of the hand on `target`, at heading / pitch / roll, in a finger pose; then raised until no fingertip
   *  is under `floor` and pulled back until none is beyond `zMax` (character space). */
  _placed(side, o, floor = -1e9, zMax = 1e9) { const rig = this.rig, q = rig.handQuat(side, o, new THREE.Quaternion()), p = new THREE.Vector3(...o.target).sub(rig.handPoint(side, o.point, V(), o.fingers).applyQuaternion(q));
    let dy = 0, dz = 0; for (const f of FN) { const t = rig.handPoint(side, f + 'Tip', V(), o.fingers).applyQuaternion(q).add(p); dy = Math.max(dy, floor + fingerRadius(f) - t.y); dz = Math.max(dz, t.z + fingerRadius(f) - zMax); }
    const heel = rig.handPoint(side, 'heel', V(), o.fingers).applyQuaternion(q).add(p); dy = Math.max(dy, floor - heel.y); p.y += dy; p.z -= dz;
    return { p, q, pole: o.pole, fingers: o.fingers }; }

  // ---- typing: every key has a finger, a time and a place ----------------------------------------------------------------------------
  _keyAt(ch) { if (this.crt) { const k = this.crt.keyAt(ch); return k ? this.toSeat(k.position.clone()) : null; }
    const r = ROWS.findIndex(row => row.includes(ch)); if (r < 0) return ch === ' ' ? V().set(this.kb.x - 0.01, this.kb.top - 0.004, this.kb.z - 0.038) : ch === '\n' ? V().set(this.kb.x - 0.136, this.kb.top, this.kb.z) : null;
    const c = ROWS[r].indexOf(ch), stag = [-0.5, 0, 0.25, 0.75]; return V().set(this.kb.x - ((c + stag[r]) - (5.5 + stag[2])) * 0.019, this.kb.top + (2 - r) * 0.0026, this.kb.z + (2 - r) * 0.019); }
  setKeys(list) {
    const dK = this._keyAt('d'), kK = this._keyAt('k'), r = DIM.fingerRadius; this.ev = { L: [], R: [] };
    this.home = { L: [dK.x, dK.y + TYPE.hover + r, dK.z], R: [kK.x, kK.y + TYPE.hover + r, kK.z] };
    const put = (hand, f, K, t, char, lent = false) => { const h = this.H[hand], fr = fingerRadius(FN[f]); this.ev[hand].push({ t, f, char, K, lent, M: [K.x - h.down[f].x, K.y + fr - TYPE.depth - h.down[f].y, K.z - h.down[f].z] }); }, shifts = [];
    const sl = this._keyAt('Shift'), sla = this._keyAt('/'), dot = this._keyAt('.'), sr = sla && dot ? sla.clone().addScaledVector(sla.clone().sub(dot), 1.35) : null;      // the near end of the right SHIFT (the keyboard has no name for it)
    for (const k of list) { const ch = String(k.char), base = SHIFT[ch] || ch.toLowerCase(), fg = FINGER[base] || FINGER[ch]; if (!fg) continue; let [hand, f] = fg; const K = this._keyAt(base === ' ' || ch === '\n' || ch === '\b' ? ch : base); if (!K) continue;
      if (base === ' ') K.x = this.home.R[0] + this.H.R.hover[0].x;                           // the thumb presses the bar where it already is
      if (ch === '\n') K.x += 0.009;                                                          // the little finger takes the near end of RETURN
      const busy = penBusy(this.id, k.t) || penBusy(this.id, k.t - 0.06), lent = hand === 'R' && busy; if (lent) { hand = 'L'; f = 1; }      // the right hand is with the pen: the left forefinger takes its keys
      put(hand, f, K, k.t, ch, lent); if ((SHIFT[ch] || (ch.length === 1 && ch !== base)) && !busy) shifts.push({ t: k.t - 0.03, hand: hand === 'L' ? 'R' : 'L' }); }
    for (const sh of shifts) { const K = sh.hand === 'L' ? sl : sr; if (!K || this.ev[sh.hand].some(e => e.char !== 'Shift' && Math.abs(e.t - sh.t) < 0.02)) continue; put(sh.hand, 4, K.clone(), sh.t, 'Shift'); }      // the other hand's little finger holds SHIFT
    for (const s of ['L', 'R']) this.ev[s].sort((a, b) => a.t - b.t);
    // ... but only the ones it can get to: a hand does not cross the keyboard in a twentieth of a second (those keys go down untouched, off camera)
    const E = this.ev.L, far = (a, b) => Math.hypot(a.M[0] - b.M[0], a.M[2] - b.M[2]) / Math.max(1e-3, Math.abs(b.t - a.t)) > 1.1; let prev = null;
    this.ev.L = E.filter((e, i) => { if (e.lent) { const next = E.slice(i + 1).find(x => !x.lent); if ((prev && far(prev, e)) || (next && far(e, next))) return false; } prev = e; return true; });
  }
  /** Where a hand is over the keyboard at time t (the target of its hovering middle fingertip) and how far each finger is pressed. */
  _hand(side, t) {
    const E = this.ev[side], home = this.home[side], press = [0, 0, 0, 0, 0]; let lo = 0, hi = E.length; while (lo < hi) { const m = (lo + hi) >> 1; if (E[m].t <= t) lo = m + 1; else hi = m; }
    const i = lo - 1, a = i >= 0 ? E[i] : null, b = i + 1 < E.length ? E[i + 1] : null; let M;
    const leave = () => (a ? arc(a.M, home, ease.inOut(clamp((t - a.t - 0.12) / 0.4)), 0.006) : home);
    if (b && (!a || b.t - a.t > 0.92)) { const u = ease.inOut(clamp((t - (b.t - 0.38)) / 0.35)); M = u > 0 ? arc(home, b.M, u, 0.008) : leave(); }      // a pause: by way of the home row
    else if (b) { const gap = b.t - a.t, t0 = a.t + Math.min(0.022, gap * 0.2), t1 = b.t - Math.min(0.028, gap * 0.25); M = arc(a.M, b.M, sm((t - t0) / Math.max(1e-4, t1 - t0)), 0.004); }
    else M = leave();
    for (let j = Math.max(0, i - 8); j < E.length && E[j].t < t + 0.07; j++) { const dt = t - E[j].t, p = dt < 0 ? sm(1 + dt / 0.055) : 1 - sm((dt - 0.014) / 0.09); if (p > press[E[j].f]) press[E[j].f] = p; }
    const busy = Math.max(a ? 1 - clamp((t - a.t - 0.1) / 0.5) : 0, b ? 1 - clamp((b.t - t - 0.05) / 0.4) : 0);
    return { M, press, busy };
  }

  // ---- the two arms at the desk ---------------------------------------------------------------------------------------------------------
  _arms(t, d) {
    const rig = this.rig, out = {}, restOf = s => (typeof d.rest === 'object' && d.rest ? d.rest[s] || 0 : d.rest || 0), lift = d.lift || {};
    for (const side of ['L', 'R']) { const H = this.H[side], ty = this._hand(side, t), press = ty.press.slice(); let M = ty.M;
      const kh = d.keyHover, hov = kh && kh.w > 0 && side === (FINGER[kh.char] || ['R'])[0]; if (hov) { const f = FINGER[kh.char][1], K = this._keyAt(kh.char); if (K) { if (kh.char === '\n') K.x += 0.009;
          M = l3(M, [K.x - H.hover[f].x, K.y + fingerRadius(FN[f]) + 0.004 + (kh.high || 0) - H.hover[f].y, K.z - H.hover[f].z], sm(kh.w) * (1 - press[f])); press[f] = Math.max(press[f], (kh.dip || 0) * 0.55); } }      // (the real key press takes over as it comes)
      let W = { p: new THREE.Vector3(...M).sub(H.midW), q: H.q, pole: H.pole, fingers: typingHand(press) };
      const up = lift[side] || 0; if (up > 0) { W = { ...W, p: W.p.clone().add(_v.set(0, up, -up * 0.5)), fingers: mixHand(W.fingers, HAND.relaxed, clamp(up / 0.03)) }; }
      const ok = clamp(d.onKeys || 0) * (1 - ty.busy) * (hov ? 1 - sm(kh.w) : 1); if (ok > 0) W = mixW(W, this.rests[side].onKeys, ease.inOut(ok));
      const r = clamp(restOf(side)); if (r > 0) W = mixW(W, this.rests[side].edge, ease.inOut(r), 0.02);
      out[side] = W; }
    const pen = d.pen, sheet = this.sheet, hd = this.heroDesk;
    if (pen && pen.w > 0 && sheet && hd) {                                                 // the right hand goes to the pen, picks it up, writes, lays it down
      const place = this._penPlace(d.penPlace), k = clamp(pen.k ?? 1), qg = rig.handQuat('R', GRASP, new THREE.Quaternion());
      // v11 hall2: (the height over the pen's place is a world measure: / scale)
      const grasp = { p: this.toSeat(place.grip.clone()).add(_v.set(0, (GRASP_UP + (pen.up || 0)) / this.s, 0)).sub(this.penL.grip.clone().applyQuaternion(qg)), q: qg, pole: [-0.8, -1, -0.25], fingers: mixHand(HAND.relaxed, HAND.pen, clamp(pen.close ?? 1)) };
      let P = grasp;
      if (k > 0) { const ink = pen.target ? { x: pen.target[0], y: pen.target[1], lift: pen.target[2] } : sheet.pen(t), tip = this.toSeat(hd.sheetToWorld(ink.x, ink.y, ink.lift + 0.35, V()));
        const sh = rig.cp(rig.bones.RightArm, _w), head = -8 + clamp((Math.atan2(tip.x - sh.x, tip.z - sh.z) * 180 / Math.PI + 28) * 0.5, -8, 8), qw = rig.handQuat('R', { ...WRITE, heading: head }, new THREE.Quaternion());      // the hand turns a little with the forearm as it crosses the sheet
        const write = { p: tip.sub(this.penL.tip.clone().applyQuaternion(qw)), q: qw, pole: [-0.9, -1, -0.2], fingers: HAND.pen }; P = mixW(grasp, write, k, 0.03); }
      // v11 pen: the hand held up with the pen across the thumb
      if (d.twirl && d.twirl.w > 0) P = this._twirlHand(P, d.twirl);
      out.R = mixW(out.R, P, ease.inOut(clamp(pen.w)), 0.045);
    }
    const hold = clamp(d.hold || 0); if (hold > 0 && hd) out.L = mixW(out.L, this._hold(), ease.inOut(hold), 0.06);
    return out;
  }
  /** The left hand steadying the sheet: fingertips on its lower left margin, clear of the workings. */
  _hold() { if (!this._holdW) { const h = this.toSeat(this.heroDesk.sheetToWorld(-112, 250, 1.5, V()));
      // v11 hall2: (this.deskY for DESK_Y)
      this._holdW = this._placed('L', { target: [h.x, this.deskY + 0.002, h.z], point: 'heel', heading: -34, pitch: 4, roll: 3, fingers: HAND.rest || HAND.relaxed, pole: [0.8, -1, -0.3] }, this.deskY + 0.0008); } return this._holdW; }
  /** Where the pen lies when nobody holds it: world tip, direction (tip to cap), grip point and orientation. Lying on its barrel, level with the desk. */
  _penPlace(o) { const k = o ? `${o.x},${o.y},${o.angle}` : ''; if (this._pp && this._ppKey === k) return this._pp; const hd = this.heroDesk, P = { ...PEN_PLACE, ...(o || {}) };
    const tip = hd.sheetToWorld(P.x, P.y, 4.5, V()), ex = hd.sheetToWorld(P.x + 10, P.y, 4.5, V()).sub(tip).setY(0).normalize(), ey = hd.sheetToWorld(P.x, P.y + 10, 4.5, V()).sub(tip).setY(0).normalize();
    const dir = ex.multiplyScalar(Math.cos(P.angle)).addScaledVector(ey, Math.sin(P.angle)).setY(0.0026).normalize(), q = new THREE.Quaternion().setFromUnitVectors(Y, dir).multiply(_q.setFromAxisAngle(Y, 1.9));
    this._ppKey = k; return (this._pp = { tip, dir, q, grip: tip.clone().addScaledVector(dir, PEN_GRIP) }); }

  // ---- v11 pen ------------------------------------------------------------------------------------------------------------------------------------
  /** The answer sheet moved on the desk (d.sheet), or put back (null). The hand that holds the sheet is measured again when the sheet's place changes. */
  _sheetAt(o) { const hd = this.heroDesk, p = hd && hd.paper; if (!p) return; if (!this._paper0) this._paper0 = { x: p.position.x, z: p.position.z, yaw: p.rotation.y }; const P0 = this._paper0;
    const on = o && (o.dx || o.dz || o.yaw) ? o : null, key = on ? `${on.dx || 0},${on.dz || 0},${on.yaw || 0}` : ''; if (key !== (this._sheetKey || '')) this._holdW = null; this._sheet = on; this._sheetKey = key;
    p.position.x = P0.x + (on ? on.dx || 0 : 0); p.position.z = P0.z + (on ? on.dz || 0 : 0); p.rotation.y = P0.yaw + (on ? on.yaw || 0 : 0); p.updateMatrixWorld(true); }
  /** A point of the answer sheet (mm from its top left corner, mm above it) in the world, with the sheet in its own place on the desk, wherever a direction has moved it. */
  sheetHome(x, y, lift = 0, out = new THREE.Vector3()) { const hd = this.heroDesk; if (!hd) return out.set(0, 0, 0); const moved = this._sheet; if (moved) this._sheetAt(null); hd.sheetToWorld(x, y, lift, out); if (moved) this._sheetAt(moved); return out; }
  /** The right hand on its way to, or at, the place where it twirls the pen: P (the pen hand as the direction's pen asks for it) blended towards the hand held up, by tw.w.
   *  The hand is turned so that the thumb (the axle) points along `face` (or at `aim`) and the fingers lie as nearly along `fingers` as that allows; the wrist is put where
   *  that brings the pen's turning point to `at`. The fingers are twirl.js's for tw.turns; the wrist joins in a little as the middle finger sets the pen off (a dip and a
   *  counter-turn about the thumb), tw.flick of it. */
  _twirlHand(P, tw) { const rig = this.rig, e = clamp(tw.w), o = { ...TWIRL_AT, ...tw }, turns = tw.turns || 0, f = turns - Math.floor(turns);
    // (`at` is given for an android of scale 1 on the film's seat. A scaled one, this.s, sits on the same seat, so in its own units its trunk is lower by what the seat is)
    const at = [o.at[0], o.at[1] + TWIRL_SEAT * (1 / (this.s || 1) - 1), o.at[2]];
    const aim = o.aim ? rig.worldToChar(_v.set(...o.aim)).sub(_w.set(...at)).normalize() : _v.set(...o.face).normalize(), fin = _w.set(...o.fingers);
    const q = frameQ(aim, fin, new THREE.Quaternion()).multiply(TWIRL_FRAME), ax = _u.set(...TWIRL.axis).applyQuaternion(q), p = new THREE.Vector3(...at).sub(_v.set(...TWIRL.centre).applyQuaternion(q));
    const kick = (tw.flick ?? 1) * sm(f / 0.05) * (1 - sm((f - 0.07) / 0.2)); if (kick > 0) { const c = _v.set(...at); p.sub(c).applyAxisAngle(ax, -0.075 * kick).add(c).addScaledVector(ax, -0.004 * kick); p.y -= 0.003 * kick; q.premultiply(_q2.setFromAxisAngle(ax, -0.075 * kick)); }
    if (e >= 1) return { p, q, pole: o.pole, fingers: twirlFingers(turns, 1) };
    const pm = P.p.clone().lerp(p, e); pm.y += Math.sin(Math.PI * e) * Math.min(0.02, 0.15 * P.p.distanceTo(p));
    return { p: pm, q: P.q.clone().slerp(q, e), pole: l3(P.pole, o.pole, e), fingers: twirlFingers(turns, e, P.fingers) }; }
  /** The pen's world matrix while it is twirled (or between the writing grip and the twirl): where twirl.js puts it in the hand as the hand is posed now. */
  _twirlPen(tw, out) { const rig = this.rig, hand = rig.bones.RightHand, hq = rig.cq(hand, _q2), hp = rig.cp(hand, _u), p = twirlPen(tw.turns || 0, clamp(tw.w), 'R', this._tp || (this._tp = {}), hq);
    rig.root.updateWorldMatrix(true, false); out.compose(_w.copy(p.tip).applyQuaternion(hq).add(hp), _q.copy(hq).multiply(p.quat), _s.set(1, 1, 1)).premultiply(rig.root.matrixWorld);
    // (in a scaled hand, this.s, the pen keeps its own size: the point of it that is on the thumb stays on the thumb; at the writing end of the change of grip, its tip)
    const sc = this.s || 1; if (sc !== 1) { out.decompose(_w, _q, _s); _w.addScaledVector(_v.set(0, 1, 0).applyQuaternion(_q), TWIRL.penAt * clamp(tw.w) * (sc - 1)); out.compose(_w, _q, _s.set(1, 1, 1)); }
    return out; }

  update(t, d = {}) {
    const rig = this.rig, root = rig.root, s = this.seed; root.visible = d.visible !== false;
    // v11 pen: the answer sheet where this instant has it (the pen's own place on the desk is measured first, with the sheet where it belongs)
    if (this.heroDesk && (d.sheet || this._sheet)) { this._sheetAt(null); this._penPlace(d.penPlace); this._sheetAt(d.sheet || null); }
    if (this.heroDesk && this.heroDesk.chair) { const ch = this.heroDesk.chair, tip = d.chairTip || 0, zr = 0.2; ch.position.z = this.chairZ0 + (d.chair || 0) + zr * (1 - Math.cos(tip)); ch.position.y = this.chairY0 + zr * Math.sin(tip); ch.rotation.x = tip; } /* v11 fightB4: d.chairTip (radians): the chair tipped over backwards about its rear feet (0.2 m behind its middle); 0 or absent: the chair as it always was */
    if (!root.visible) { this._penProp(d); return; }
    // v11 r2 coming: a direction may bring its own pose: d.own(actor, t, d) places the root and poses the whole body (a figure walked from footprints, a body that is
    // dragged: src/film/coming.js); the eyes and the pen follow as for any other direction.
    if (d.own) { d.own(this, t, d); this._eyes(t, d); this._penProp(d); return; }
    const life = { lean: fbm1(t * 0.23, s * 7 + 1) * 0.7 + 0.3 * Math.sin(t * 1.46 + s), twist: fbm1(t * 0.17, s * 7 + 2) * 1.2, head: fbm1(t * 0.6, s * 7 + 3) * 0.006 };
    // v11 r3 walk2: a black unit that is given a walk walks THE walk (src/film/blackwalk.js blackStride): the same root, the same beat, its own legs and carriage
    if (d.walk && isBlack(this.id)) blackStride(this, t, d); else
    // v11 owner10 walk2: (the walk itself is one function now, _walkClip below, word for word what stood here: the four call it walking into the hall, and the black units
    //  call the SAME function wherever they walk, src/film/comingwalk.js poseWalk and src/film/blackwalk.js blackStride. The owner: "take the code of ... the initial
    //  walk ... where all four models are walking normally ... and literally give that code ... to the evil proctor's walk")
    if (d.walk) { this._walkClip(t, d, life);      // v11 owner10 walk2:
    } else if (d.place) {                                                              // standing somewhere else (the vault)
      root.position.set(d.place.x, d.place.y || 0, d.place.z); root.rotation.set(0, d.place.yaw || 0, 0); root.updateMatrixWorld(true);
      const lk = d.look ? rig.worldToChar(_v.set(...d.look)).toArray() : [0, 1.5, 3];
      const arm = side => { const a = d.arm && d.arm[side]; if (!a || !(a.w > 0)) return null; const sg = side === 'L' ? 1 : -1;
        return { target: a.local ? a.local : rig.worldToChar(_v.set(...a.target)).toArray(), point: a.point || 'wrist', heading: a.heading || 0, pitch: a.pitch || 0, roll: a.roll || 0, pole: a.pole || [sg * 0.4, -1, -0.2], twist: 0.85, hang: 1 - clamp(a.w), swing: d.armSwing || 0 }; };
      const fing = side => { const a = d.arm && d.arm[side]; return a && a.fingers && a.w > 0 ? mixHand(HAND.relaxed, a.fingers, clamp(a.w)) : null; };
      rig.apply(standingPose({ look: lk, lookWeight: d.lookWeight ?? 1, lean: (d.lean ?? 3) + life.lean * 0.4, hunch: d.hunch ?? 0.25, twist: (d.twist || 0) + life.twist * 0.6, side: d.side || 0, headRoll: d.headRoll || 0, armSwingL: d.armSwing || 0, armSwingR: d.armSwing || 0,
        armL: arm('L'), armR: arm('R'), fingersL: fing('L'), fingersR: fing('R'), ...(d.place.feet || {}) }));
      // v11 touch: a foot turned, lifted or moved from where the standing pose has it (place.step)
      if (d.place.step) this._placeStep(d);
      // v11 r2 taken: parts of the pose given outright (place.pose: a rig.apply descriptor in its own space, laid over the standing pose): a body that is not upright
      if (d.place.pose) rig.apply(d.place.pose);
    } else this._atDesk(t, d, life);
    // v11 touch: arms taken over by world-space targets, then a head knocked aside
    // v11 r2 blow: a hand on its OWN body. touch.<side>.self = { bone, at: [x,y,z], quat }: a point of one of its own bones (metres in that bone's frame, e.g. the
    // helmet's side plate in the Head's) and the hand's attitude in that frame. The head's push is laid on first; then the target is read off the pose as it is now.
    if (d.touch && ((d.touch.L && d.touch.L.self) || (d.touch.R && d.touch.R.self))) d = this._selfTouch(d);
    this.reach = { L: 0, R: 0 }; if (d.touch) this._touch(d); if (d.headPush) this._headPush(d.headPush);
    this._eyes(t, d); this._penProp(d);
  }

  /** Seated, rising, standing at its place, turning to leave. */
  _atDesk(t, d, life) {
    const rig = this.rig, root = rig.root, pv = d.pivot, yaw = pv ? lerp(pv.from, pv.to, sm(pv.u)) : 0;
    root.position.copy(this.seat); root.rotation.set(0, Math.PI + yaw, 0); root.updateMatrixWorld(true);
    const lookC = d.look ? rig.worldToChar(_v.set(...d.look)).toArray() : [this.screen[0] + life.head, this.screen[1] - 0.02 + life.head * 0.5, this.screen[2]];
    // v11 hall2: world measures in the android's own units (k = 1 / scale); `sides`: the arms hang whatever the hands were doing on the desk
    const k = 1 / this.s, sd = sm(clamp(d.sides || 0));
    const back = (d.hipsBack || 0) * k, W = this._arms(t, d), r = clamp(d.stand || 0), sz = (d.standZ ?? STAND_Z) * k, up = sm((r - 0.18) / 0.82), hang = Math.max(sm((up - 0.66) / 0.3), sm((sd - 0.45) / 0.55));
    if (d.reach) for (const side of ['L', 'R']) { const a = d.reach[side]; if (!a || !(a.w > 0)) continue; const s = side === 'L' ? 1 : -1;      // a hand put up (or held out): by way of an arc, so it clears the desk and the terminal
      W[side] = mixW(W[side], { p: new THREE.Vector3(...a.local), q: rig.handQuat(side, { heading: a.heading || 0, pitch: a.pitch || 0, roll: a.roll || 0 }, new THREE.Quaternion()), pole: a.pole || [s * 0.5, -1, 0.1], fingers: a.fingers || mixHand(HAND.flat, HAND.relaxed, 0.3) }, ease.inOut(clamp(a.w)), a.lift ?? 0.04); }
    // v11 hall2: (also with `sides`, seated: then beside wherever the pelvis is; 0.77 = just over the desk top, a world measure)
    if (r > 0 || sd > 0) for (const side of ['L', 'R']) { const s = side === 'L' ? 1 : -1;      // the hands leave the desk edge and come back to its sides before the arms hang: never down through the desk top
      W[side] = mixW(W[side], { p: new THREE.Vector3(s * 0.215, 0.77 * k + 0.13 * up, lerp(sz, lerp(-back, sz, up), sd) - 0.01), q: rig.handQuat(side, { heading: 0, pitch: -80, roll: 88 }, new THREE.Quaternion()), pole: [s * 0.35, -0.3, -1], fingers: (d.fingers && d.fingers[side]) || HAND.relaxed }, Math.max(sm((up - 0.28) / 0.42), sd), 0.03); }
    // v11 owner18 hall3: a reach marked `standing` holds while the body is on its feet too (a hand put up AS it stands: src/film/remain.js): it is laid on again
    //   after the line above, which takes both hands to its sides, and that arm does not hang by that much. Nothing changes for a reach without the mark.
    const rw18 = { L: 0, R: 0 };
    if (d.reach && r > 0) for (const side of ['L', 'R']) { const a = d.reach[side]; if (!a || !(a.w > 0) || !a.standing) continue; const s = side === 'L' ? 1 : -1; rw18[side] = ease.inOut(clamp(a.w));
      W[side] = mixW(W[side], { p: new THREE.Vector3(...a.local), q: rig.handQuat(side, { heading: a.heading || 0, pitch: a.pitch || 0, roll: a.roll || 0 }, new THREE.Quaternion()), pole: a.pole || [s * 0.5, -1, 0.1], fingers: a.fingers || mixHand(HAND.flat, HAND.relaxed, 0.3) }, rw18[side], 0); }
    const armOf = (side, w) => ({ target: w.p.toArray(), point: 'wrist', quat: w.q, pole: w.pole, twist: 0.85, hang: hang * (1 - rw18[side]), swing: d.armSwing || 0, out: d.armOut });
    // v11 hall2: (seatHeight: the chair is the world's, the android's own units are not)
    const seated = () => seatedPose({ seatHeight: SEAT_Y * k, deskHeight: this.deskY, keyboardZ: this.kb.z, keyTop: this.kb.top, monitor: this.screen, look: lookC, lookWeight: d.lookWeight ?? 1, lean: (d.lean ?? 20) + life.lean, hunch: d.hunch ?? 0.65, twist: (d.twist || 0) + life.twist, side: d.side || 0,
      headRoll: d.headRoll || 0, hipsZ: -back, footZ: d.footZ ?? 0.47 - 0.6 * back, armL: armOf('L', W.L), armR: armOf('R', W.R), fingersL: W.L.fingers, fingersR: W.R.fingers });
    let P = seated();
    // v11 touch: the pelvis shifted and rolled on the seat (hipsX, hipsRoll)
    const seatLean = Q0 => { if (d.hipsX) Q0.hips.pos[0] += d.hipsX; if (d.hipsRoll) Q0.hips.roll = (Q0.hips.roll || 0) + d.hipsRoll; return Q0; }, P0 = seatLean(P);
    // v11 hall2: `feet`: each foot where the direction puts it (a step forward once the chair is in)
    const feetOf = Q => { if (d.feet) for (const side of ['L', 'R']) { const f = d.feet[side], leg = Q['leg' + side]; if (!f) continue; if (f.z !== undefined) leg.foot[2] = f.z * k; if (f.y !== undefined) leg.foot[1] = f.y * k; if (f.pitch !== undefined) leg.pitch = f.pitch; } return Q; };
    feetOf(P);
    if (d.toHead && ((d.toHead.L || 0) > 0 || (d.toHead.R || 0) > 0)) { rig.apply(P); if (this._headHands(d, W)) P = feetOf(seated()); }      // the head is where the first pass put it: now the hands can go to it
    // v11 touch: (when the pose was made again for the hands at the head it is shifted again)
    if (P !== P0) seatLean(P);
    if (r > 0) {                                                                       // feet tuck back first, the trunk dips forward over them, then it straightens
      const feet = sm(r / 0.32), dip = Math.sin(Math.PI * up), S = standingPose({ hipsZ: sz, footZ: sz + 0.01, footSpread: 0.095, look: lookC, lookWeight: d.lookWeight ?? 1, twist: (d.twist || 0) + life.twist * 0.5,
        side: d.side || 0, lean: (d.standLean ?? 2) + life.lean * 0.4, hunch: d.standHunch ?? 0.15, headRoll: d.headRoll || 0 }), Q = {};
      for (const k of ['hips', 'spine', 'clavL', 'clavR', 'look', 'legL', 'legR']) Q[k] = lerpPose(P[k], S[k], up, k);
      // the feet do not go back through the chair's front rail before the chair has moved
      // v11 hall2: (each foot from its own seated place, which `feet` may have set; the chair's front rail in the android's units; a lifted foot comes down as it rises)
      for (const sd2 of ['L', 'R']) { const own = d.feet && d.feet.own && d.feet[sd2], pf = P['leg' + sd2].foot;      // feet.own: the direction says where each foot is, standing or seated
        Q['leg' + sd2].foot[2] = own ? pf[2] : Math.max(lerp(pf[2], S['leg' + sd2].foot[2], feet), (0.27 - (d.chair || 0)) * k); Q['leg' + sd2].foot[1] = own ? pf[1] : lerp(pf[1], 0, feet); } Q.hips.pitch += 15 * dip + 6 * feet * (1 - up); Q.spine.pitch[1] += 5 * dip; Q.hips.pos[2] = lerp(P.hips.pos[2], sz, sm(up * 1.6));
      if (d.shift) { Q.hips.pos[0] += 0.022 * d.shift * up; Q.hips.roll = 2.2 * d.shift * up; Q.spine.side = (Q.spine.side || 0) - 2 * d.shift * up; }      // weight on one leg
      // v11 touch: knocked off balance (sway, feetOff)
      if (d.sway) { const sw = d.sway; Q.hips.pos[0] += (sw.x || 0) * up; Q.hips.pos[1] += (sw.y || 0) * up; Q.hips.pos[2] += (sw.z || 0) * up; Q.hips.roll = (Q.hips.roll || 0) + (sw.roll || 0) * up; Q.hips.yaw = (Q.hips.yaw || 0) + (sw.yaw || 0) * up; Q.hips.pitch += (sw.pitch || 0) * up; }
      if (d.feetOff) for (const side of ['L', 'R']) { const f = d.feetOff[side]; if (f) { const leg = Q['leg' + side]; leg.foot = [leg.foot[0] + f[0] * up, leg.foot[1] + f[1] * up, leg.foot[2] + f[2] * up]; } }
      Q.handL = P.handL; Q.handR = P.handR; Q.armL = P.armL; Q.armR = P.armR; P = Q;
      if (pv) { const u = clamp(pv.u), dy = pv.to - pv.from;                             // the feet stay planted while the body turns over them, then step round one at a time
        for (const [side, a, b] of [[dy > 0 ? 'L' : 'R', 0.06, 0.5], [dy > 0 ? 'R' : 'L', 0.5, 0.94]]) { const leg = P['leg' + side], sg = side === 'L' ? 1 : -1, st = sm((u - a) / (b - a)), fy = pv.from + dy * st;      // this foot's own heading
          const f0 = leg.foot, c = Math.cos(fy - yaw), sn = Math.sin(fy - yaw); leg.foot = [f0[0] * c + f0[2] * sn, 0.045 * Math.sin(Math.PI * st), -f0[0] * sn + f0[2] * c]; leg.yaw = (leg.yaw || 0) + sg * (fy - yaw) * 180 / Math.PI; leg.pitch = -8 * Math.sin(Math.PI * st); }
        P.hips.pos[0] += 0.02 * Math.sin(2 * Math.PI * u) * Math.sign(dy); }
    }
    // v11 r2 easy: `shrug`: degrees the shoulder girdle is lifted, a number or { L, R } (a yawn, a stretch, an arm put up): added to what the pose has (pose.js clav: up)
    if (d.shrug) for (const sd3 of ['L', 'R']) { const c3 = P['clav' + sd3], u3 = typeof d.shrug === 'object' ? d.shrug[sd3] || 0 : d.shrug; if (c3 && u3) P['clav' + sd3] = { ...c3, up: (c3.up || 0) + u3 }; }
    rig.apply(P);
  }

  /** Hands to the head (d.toHead): the placements of W are blended towards the helmet as the pose just applied has it. True when anything changed. */
  _headHands(d, W) {
    const rig = this.rig, th = d.toHead, hp = rig.cp(rig.bones.Head, V()), hq = rig.cq(rig.bones.Head, new THREE.Quaternion()), chin = th.at === 'chin'; let any = false;
    for (const side of ['L', 'R']) { const w = clamp(th[side] || 0); if (w <= 0) continue; any = true; const s = side === 'L' ? 1 : -1;
      const off = chin ? [s * (th.out ?? 0.035), th.up ?? -0.012, th.fwd ?? 0.118] : [s * (th.out ?? 0.135), th.up ?? 0.05, th.fwd ?? 0.02];
      const q = hq.clone().multiply(rig.handQuat(side, chin ? { heading: th.heading ?? s * 60, pitch: th.pitch ?? 48, roll: th.roll ?? 75 } : { heading: th.heading ?? 0, pitch: th.pitch ?? 72, roll: th.roll ?? 90 }, new THREE.Quaternion()));
      const B = { p: hp.clone().add(_v.set(...off).applyQuaternion(hq)), q, pole: th.pole ? [s * th.pole[0], th.pole[1], th.pole[2]] : chin ? [s * 0.5, -1, 0.25] : [s * 1, -0.4, 0.5], fingers: chin ? mixHand(HAND.relaxed, HAND.fist, 0.5) : mixHand(HAND.flat, HAND.relaxed, 0.6) };
      // v11 r2 files2: (toHead.fingers: a finger table of its own for the hand at the head, e.g. curled to the helmet's round; without it the hand is as above)
      if (th.fingers) B.fingers = th.fingers;
      W[side] = mixW(W[side], B, ease.inOut(w), 0.07); }
    return any; }

  // v11 touch: an arm taken over by a world-space target (d.touch, see the header). The body is already posed; the arm is solved against it and blended in by w.
  // v11 owner10 walk2: THE WALK OF THE FOUR AS THEY COME INTO THE HALL (h2_arrive, walk_low), and of every black unit: the clip in place, the root carried along its path.
  //   d.walk = { x, z, yaw, phase (seconds into the walk clip), w (how much of the clip shows: a shorter step), look, lookWeight, lean, twist, side, limitYaw, headRoll, toDesk }
  _walkClip(t, d, life = { lean: 0, twist: 0 }) { const rig = this.rig, root = rig.root;      // v11 owner10 walk2:
      const w = d.walk, bw = clamp(w.w ?? 1); root.position.set(w.x || 0, 0, w.z); root.rotation.set(0, w.yaw ?? Math.PI, 0); root.updateMatrixWorld(true);
      const lk = w.look ? rig.worldToChar(_v.set(...w.look)).toArray() : [0, 1.6, 4];
      // v11 hall2: walk.toDesk = this walk ends (or starts) standing at its place: the standing pose it fades to is then exactly the one _atDesk has (lean with its
      //   `life`, the neck's own pitch, the hands), so the walk goes over into `stand: 1` without a step in the pose. Without toDesk nothing changes.
      const td = w.toDesk ? 1 : 0;
      if (bw < 1) { rig.apply(standingPose({ footZ: 0.01, footSpread: 0.095, look: lk, lookWeight: 0, lean: 2 + life.lean * 0.4 * td, hunch: 0.15, twist: life.twist * 0.5, fingersL: d.fingers && d.fingers.L, fingersR: d.fingers && d.fingers.R })); this._snapA = rig.snapshot(this._snapA || undefined); }
      rig.sampleClip('walk', w.phase, { inPlace: true }); if (bw < 1) { this._snapB = rig.snapshot(this._snapB || undefined); rig.mix(this._snapA, this._snapB, ease.inOut(bw)); }
      // v11 touch: the trunk turned and bent while it walks (walk.twist, walk.side)
      if (w.twist || w.side) for (const bn of ['Spine', 'Spine1', 'Spine2']) rig.nudge(bn, { yaw: (w.twist || 0) / 3, roll: (w.side || 0) / 3 });
      rig.nudge('Spine1', { pitch: 3 * bw + (w.lean || 0) }); rig.lookAt(_v.set(...lk), { weight: w.lookWeight ?? 1, neckShare: 0.4, limitYaw: td ? lerp(80, 70, bw) : 70, neckPitch: td * 1.2 * (1 - ease.inOut(bw)), roll: w.headRoll || 0 });
      // v11 touch: a head that may turn further than 70 degrees while it walks (walk.limitYaw), e.g. looking back
      if (w.limitYaw) rig.lookAt(_v.set(...lk), { weight: w.lookWeight ?? 1, neckShare: 0.4, limitYaw: w.limitYaw });
  }
  _touch(d) { const rig = this.rig, b = rig.bones, rootInv = _q2.setFromRotationMatrix(_m.extractRotation(rig.root.matrixWorld)).invert().clone();
    for (const side of ['L', 'R']) { const a = d.touch[side]; if (!a || !(a.w > 0)) continue; const S = side === 'L' ? 'Left' : 'Right', s = side === 'L' ? 1 : -1, w = clamp(a.w);
      const chain = [b[S + 'Shoulder'], b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand']], was = chain.map(o => o.quaternion.clone()), fb = [];
      if (a.fingers) for (const f of ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky']) for (const k of [1, 2, 3]) fb.push(b[`${S}Hand${f}${k}`]); const fwas = fb.map(o => o.quaternion.clone());
      const P0 = {}; if (a.clav) P0['clav' + side] = a.clav; if (a.fingers) P0['hand' + side] = a.fingers; rig.apply(P0);
      const hq = a.quat ? { quat: rootInv.clone().multiply(a.quat) } : { heading: a.heading || 0, pitch: a.pitch || 0, roll: a.roll || 0 }, pole = a.poleWorld ? rig.worldDirToChar(_w.set(...a.poleWorld)).toArray() : a.pole || [s * 0.5, -1, -0.4], P = {};
      if (a.hang) P['arm' + side] = { hang: 1, ...a.hang };
      else if (a.bar) P['arm' + side] = { ...this._bar(side, a.bar), point: 'wrist', twist: a.twist ?? 0.85, hang: 0, ...hq };
      else { const pt = Array.isArray(a.point) ? [s * a.point[0], a.point[1], a.point[2]] : a.point || 'wrist', rel = a.local ? clamp(a.rel ?? 1) : 0;
        const tw = a.target ? rig.worldToChar(_v.set(...a.target), V()) : null, tl = a.local ? rig.cp(b[S + 'Arm'], V()).add(_w.set(...a.local)) : null, tc = tl && tw ? tw.lerp(tl, rel) : tl || tw;
        P['arm' + side] = { target: tc.toArray(), point: pt, pointPose: a.fingers || null, pole, twist: a.twist ?? 0.85, hang: 0, ...hq }; }
      rig.apply(P); if (!a.hang) this.reach[side] = Math.max(rig.diag['reach' + side] || 0, P['arm' + side].miss || 0);
      if (w < 1) { chain.forEach((o, i) => o.quaternion.copy(was[i].slerp(o.quaternion, w))); fb.forEach((o, i) => o.quaternion.copy(fwas[i].slerp(o.quaternion, w))); } } }
  // v11 touch: where the wrist and the elbow must be for the forearm to lie along a line (touch.bar): { target (the wrist), pole (towards the elbow), miss } in its own space
  _bar(side, bar) { const rig = this.rig, b = rig.bones, S = side === 'L' ? 'Left' : 'Right', u0 = rig.unit, Lu = b[S + 'ForeArm'].position.length() * u0, Lf = b[S + 'Hand'].position.length() * u0;
    const sh = rig.cp(b[S + 'Arm'], V()), at = rig.worldToChar(_v.set(...bar.at), V()), dir = rig.worldDirToChar(_w.set(...bar.dir), V()).normalize(), sc = rig.root.scale.x, q = at.clone().sub(sh), qd = q.dot(dir) / Lf, c = (q.lengthSq() - Lu * Lu) / (Lf * Lf), disc = qd * qd - c;
    // (lengths in its own space: a point given in the world is nearer by its scale)
    const want = bar.u ?? 0.5; let u, miss = 0;
    if (disc >= 0) { const r = Math.sqrt(disc), u1 = qd - r, u2 = qd + r, ok = x => x >= -0.05 && x <= 1.05; u = ok(u1) && ok(u2) ? (Math.abs(u1 - want) < Math.abs(u2 - want) ? u1 : u2) : ok(u1) ? u1 : ok(u2) ? u2 : clamp(Math.abs(u1 - want) < Math.abs(u2 - want) ? u1 : u2); }
    else { u = clamp(qd); miss = Math.sqrt(-disc) * Lf * sc; }
    const E = at.clone().addScaledVector(dir, -u * Lf), W = E.clone().addScaledVector(dir, Lf);
    return { target: W.toArray(), pole: E.sub(sh).toArray(), miss, u }; }
  // v11 touch: a foot turned, lifted or moved from where the standing pose has it (place.step): the legs are solved again against the pelvis as it stands
  _placeStep(d) { const S = standingPose({ ...(d.place.feet || {}) }), P = {};
    for (const side of ['L', 'R']) { const st = d.place.step[side]; if (!st) continue; const leg = S['leg' + side], sg = side === 'L' ? 1 : -1, a = (st.turn || 0) * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), f0 = leg.foot;
      P['leg' + side] = { ...leg, foot: [f0[0] * c + f0[2] * sn + (st.dx || 0), st.lift || 0, -f0[0] * sn + f0[2] * c + (st.dz || 0)], yaw: (leg.yaw || 0) + sg * (st.turn || 0), pitch: st.toe || 0 }; }
    this.rig.apply(P); }
  // v11 touch: a head knocked aside (d.headPush): degrees laid over neck and head, after the look
  _headPush(h) { const n = clamp(h.neck ?? 0.35); this.rig.nudge('Neck', { pitch: (h.pitch || 0) * n, yaw: (h.yaw || 0) * n, roll: (h.roll || 0) * n }); this.rig.nudge('Head', { pitch: (h.pitch || 0) * (1 - n), yaw: (h.yaw || 0) * (1 - n), roll: (h.roll || 0) * (1 - n) }); }
  // v11 r2 blow: touch.<side>.self resolved (see update). self = { bone, at: [x,y,z], quat, from: { bone, at, quat }, u }: the arm's `target` (world) becomes the point
  // `at` of its own bone, and `quat` (world) the hand's attitude given in that bone's frame; with `from`, another such place on its own body, the two are mixed by u
  // (0 = from .. 1 = this: a hand that goes from before its chest up to its head). under = { w, out, swing, bend, pronate }: how the arm hangs under this touch (what
  // `w` of the touch blends away from), laid on by w. The head's push has been laid on here, so the direction returned carries none.
  _selfTouch(d) { const rig = this.rig, sc = rig.root.scale.x, T = {}; if (d.headPush) this._headPush(d.headPush);
    const place = o => { const q = rig.worldQuat(o.bone); return { p: rig.worldPos(o.bone).add(_v.set(o.at[0], o.at[1], o.at[2]).multiplyScalar(sc).applyQuaternion(q)), q: o.quat ? q.multiply(o.quat) : null }; };
    for (const side of ['L', 'R']) { const a = d.touch[side]; if (!a) continue; if (!a.self) { T[side] = a; continue; } const o = a.self, u = clamp(o.u ?? 1); if (o.under && o.under.w > 0) { const { w: uw, ...hang } = o.under; this._touch({ touch: { [side]: { w: uw, hang } } }); } let P = place(o);
      if (o.from && u < 1) { const P0 = place(o.from); P = { p: P0.p.lerp(P.p, u), q: P0.q && P.q ? P0.q.slerp(P.q, u) : P.q || P0.q }; }
      T[side] = { ...a, target: P.p.toArray(), quat: P.q || a.quat }; }
    return { ...d, touch: T, headPush: null }; }

  /** The LED eyes: aimed at the gaze point from where the head really is, with small saccades and blinks on top. */
  _eyes(t, d) {
    const rig = this.rig, s = this.seed, e = { open: 1, squint: 0.04, look: [0, 0], roundness: 1, brightness: 1, flicker: 0, lid: [0, 0], blink: 0, still: 0, ...(d.eye || {}) }; let ex = 0, ey = 0;
    const g = d.gaze || d.look;
    if (g) { const hq = rig.cq(rig.bones.Head, _q), hp = rig.cp(rig.bones.Head, _v).add(_u.set(...DIM.eyeCentreInHead).applyQuaternion(hq)), dir = rig.worldToChar(_w.set(...g)).sub(hp).applyQuaternion(hq.invert());
      ex = clamp(Math.atan2(dir.x, dir.z) * 180 / Math.PI / EYE_X, -0.85, 0.85); ey = clamp(Math.atan2(dir.y, Math.hypot(dir.x, dir.z)) * 180 / Math.PI / EYE_Y, -0.8, 0.8); }
    const live = 1 - clamp(e.still), T = 1.25, k = Math.floor(t / T + hash1(s * 13)), ph = (t / T + hash1(s * 13)) - k, on = hash1(k * 37 + s * 101) < 0.7 ? 1 : 0, u = sm(ph / 0.035) * (1 - sm((ph - 0.3 - 0.5 * hash1(k * 53 + s)) / 0.035));      // a small dart and back
    ex += live * on * u * (hash1(k * 71 + s * 3) - 0.5) * 0.16; ey += live * on * u * (hash1(k * 89 + s * 5) - 0.5) * 0.09;
    const bl = this.look.blink ? this.look.blink(t, s * 3 + 1) : 1, open = Math.min(e.noBlink ? 1 : lerp(bl, 1, clamp(e.hush || 0)), 1 - clamp(e.blink));
    this.look.set({ eyeOpen: e.open * (0.12 + 0.88 * open), squint: e.squint, eyeLook: [clamp(ex + e.look[0], -1, 1), clamp(ey + e.look[1] - 0.1 * (1 - open), -1, 1)], roundness: e.roundness, brightness: e.brightness, flicker: e.flicker, eyeLid: e.lid });
    this.look.set({ ...EXPR0, ...(e.extra || {}) });      // (always the whole set: an expression left from another instant must never linger)
  }

  /** The pen prop: lying in its place, in the hand, or turning from one to the other as it is picked up or laid down. */
  _penProp(d) { const pen = this.pen; if (!pen || !this.heroDesk) return; const place = this._penPlace(d.penPlace), g = this.rig.root.visible && d.pen && !d.walk && !d.place ? clamp(d.pen.g || 0) : 0, par = pen.parent; par.updateWorldMatrix(true, false);
    if (g <= 0) { _m.compose(place.tip, place.q, _s.set(1, 1, 1)); }
    // v11 pen: twirled, or changing grip (the pen wholly in the hand): where twirl.js has it in the hand
    else if (g >= 1 && d.twirl && d.twirl.w > 0) { this._twirlPen(d.twirl, _m); }
    // v11 hall2: (the pen keeps its own size in a scaled hand: its tip stays where the hand has it)
    else { this.rig.penMatrixWorld('R', _m); if (this.s !== 1) { _m.decompose(_v, _q, _s); _m.compose(_v, _q, _s.set(1, 1, 1)); } if (g < 1) { const tipH = _v.setFromMatrixPosition(_m), qH = _q.setFromRotationMatrix(_m), dirH = _w.set(0, 1, 0).applyQuaternion(qH), e = ease.inOut(g);
        const q = _q2.copy(place.q).slerp(qH, e), dir = _u.set(0, 1, 0).applyQuaternion(q), tip = tipH.addScaledVector(dirH, PEN_GRIP).addScaledVector(dir, -PEN_GRIP); tip.y = Math.max(tip.y - GRASP_UP * (1 - e), place.tip.y - 0.0035);      // (never through the desk as it swings up into the fingers)
        _m.compose(tip, q, _s.set(1, 1, 1)); } }
    _m.premultiply(_mi.copy(par.matrixWorld).invert()).decompose(pen.position, pen.quaternion, pen.scale); }
  /** World position of the head (between the eyes), for focus pulling. */
  // v11 hall2: (the 64 mm are the android's own)
  headWorld(out = new THREE.Vector3()) { this.rig.root.updateMatrixWorld(true); return this.rig.worldPos('Head', out).add(_v.set(0, 0.064 * this.s, 0)); }
}
