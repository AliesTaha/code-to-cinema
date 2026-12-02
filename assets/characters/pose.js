// pose.js: procedural posing for the Halden android = the Mixamo "X Bot" from three.js r170 (assets/characters/Xbot.glb).
//
//   import { loadAndroid, seatedPose, standingPose, lerpPose, typingHand, HAND } from '/assets/characters/pose.js';
//   const rig = await loadAndroid('/assets/characters/Xbot.glb');   scene.add(rig.root);
//   rig.root.position.set(x, 0, z); rig.root.rotation.y = Math.PI;                 // place it; the hall looks down -Z, the rig faces its +Z
//   rig.apply(seatedPose({ lean: 22, hunch: 0.7, pressL: [0, 1, 0, 0, 0] }));      // every frame, any parameters: a pure function
//
// API (details at each definition)
//   loadAndroid(url) -> AndroidRig        cloneAndroid(rig)                       rig.root, rig.bones.<Name>, rig.surface, rig.joints, rig.clips
//   rig.apply(P)                          whole-body pose from a descriptor (hips, spine, clavicles, fingers, arms, head, legs)
//   seatedPose(o), standingPose(o)        build descriptors;  lerpPose(A, B, t) blends two;  hipsAboveSeat(pitch)
//   rig.solveLimb(...)                    analytic two-bone IK with a pole direction (character space)
//   rig.ikArm(side, wristWorld, poleWorld), rig.ikLeg(side, ankleWorld, poleWorld)        the same with WORLD-space input
//   rig.setHand(side, table), HAND.*, mixHand, typingHand(press)                          fingers: typing presses 0..1, pen grip, rest, relaxed, fist
//   rig.handQuat, rig.handPoint, rig.penLocal, rig.penMatrixWorld                         hand orientation, contact points, where the pen is
//   rig.lookAt(target, opts)              neck + head aim the face at a point
//   rig.sampleClip(name, t), rig.nudge(bone, {pitch, yaw, roll}), rig.snapshot(), rig.mix(a, b, t)   clips without a mixer, layering, cross-fades
//   rig.cp(bone), rig.cq(bone), rig.setCQ(bone, q), rig.worldPos(name), rig.worldQuat(name), rig.worldToChar(v), rig.reset()
//   DIM (measured sizes, metres), fingerRadius(f), removeStrayKnuckle(mesh)
//   Proof and examples: assets/characters/pose_test.html.  Full rig documentation (bone table, axis experiments, face coordinates):
//   python -I assets/characters/tools/make_report.py --stdout
//
// CONVENTIONS (all measured on the file)
//   * Character space = the local space of rig.root (the gltf scene). Metres. +X = the android's LEFT, +Y = up, +Z = the way it FACES.
//     Origin = on the floor, under the pelvis of the T-pose. Move / turn / scale the android with rig.root, never with the Hips bone.
//   * Every bone's rest rotation is the identity, so in the T-pose each bone's local axes ARE the character axes.
//     Bone local positions are in CENTIMETRES (the "Armature" node above Hips carries scale 0.01). rig.unit = 0.01.
//   * Bone names lose their colon in three.js: "mixamorig:LeftArm" is loaded as "mixamorigLeftArm". Here: rig.bones.LeftArm.
//   * Angles in pose descriptors are DEGREES. Positions are character-space metres ([x, y, z] arrays or Vector3), unless the
//     descriptor says space: 'world'.
//   * Flexion signs, T-pose local axes (established by experiment, assets/characters/rig_probe.html):
//       spine / neck / head  forward flexion = +X,  turn to its left = +Y,  side-bend to its left = -Z
//       elbow flexion        LeftForeArm -Y,  RightForeArm +Y          knee flexion      (Left|Right)Leg +X
//       hip flexion          UpLeg -X                                  ankle toes-down   Foot +X
//       wrist palm-ward      LeftHand -Z, RightHand +Z                 finger curl       left -Z, right +Z
//       arm down from T      LeftArm -Z, RightArm +Z                   arm forward       LeftArm -Y, RightArm +Y
//       forearm pronation    ForeArm +X (both sides)                   clavicle forward  LeftShoulder -Y, RightShoulder +Y
//     The right side is the mirror image of the left: a left local quaternion (x, y, z, w) becomes (x, -y, -z, w).
//
// GOTCHAS
//   * Matrix order: nothing here reads a bone's matrixWorld. Positions and orientations are recomputed from the local transforms
//     on demand (rig.cp / rig.cq), so the solver cannot see stale matrices; only rig.root's world matrix is used (and refreshed here)
//     for world-space input. AFTER rig.apply() the bones' own matrixWorld are stale until three.js renders or you call
//     rig.root.updateMatrixWorld(true): do that before reading bone.matrixWorld, skeleton.update() or getVertexPosition().
//     rig.worldPos(), rig.worldQuat() and rig.penMatrixWorld() are always current.
//   * Stage order inside apply() is fixed: hips, spine, clavicles, fingers, arms, head, legs. A hand target is resolved against
//     the fingers and clavicle already set. If you set bones by hand, set parents before children (setCQ needs final parents).
//   * Reach: shoulder to wrist 0.5617 m, hip to ankle 0.889 m. Farther targets are clamped; rig.diag holds the shortfall.
//   * The meshes are culled with their T-pose sphere: AndroidRig sets frustumCulled = false. Shells are open at the joints:
//     keep side: THREE.DoubleSide on your shell material. The right hand carries a duplicated knuckle that z-fights: removed here.
//   * Do not run an AnimationMixer on a rig you also pose by hand (it restores and overwrites bones): use sampleClip / snapshot / mix.
//   * The chest shell is the only soft-skinned part: keep clavicle and Spine2 rotations under about 15 degrees.
//   * Walk clip: in place, 0.9667 s per two steps; move rig.root at 1.56 m/s x playback rate to cancel foot sliding.
import * as THREE from 'three';

const { Vector3, Quaternion, Matrix4, MathUtils } = THREE;
const DEG = Math.PI / 180;
const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const FINGERS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];

// ------------------------------------------------------------------------------------------------------------------
// Measured dimensions of the bind pose (metres, character space). Source: assets/characters/tools/rig_analyze.mjs
// ------------------------------------------------------------------------------------------------------------------
export const DIM = {
  height: 1.8093, floorY: -0.0032,                    // lowest sole vertex is 3.2 mm under y = 0
  hipsY: 1.0399, hipJointY: 0.9724, hipHalfWidth: 0.0821, kneeY: 0.5287, ankleY: 0.0844,
  shoulderY: 1.4378, shoulderHalfWidth: 0.1516, shoulderZ: -0.0503, neckY: 1.5003, headJointY: 1.5965, eyeY: 1.6606, eyeZ: 0.0829, eyeHalfSpacing: 0.0307,
  upperArm: 0.2784, foreArm: 0.2833, handLength: 0.1902, thigh: 0.4437, shin: 0.4453,
  ankleHeight: 0.0876,                                // ankle joint above the sole (0.0844 + 0.0032): foot flat on the floor
  footLength: 0.2498, footWidth: 0.112, heelBehindAnkle: 0.0506, toeAheadOfAnkle: 0.1992,
  fingerRadius: 0.0088, pinkyRadius: 0.0076, thumbRadius: 0.0105,
  eyeCentreInHead: [0, 0.0641, 0.0928],               // midpoint of LeftEye/RightEye in the Head bone's frame (m)
};

// Local hinge axes: a POSITIVE rotation of the lower bone about this axis flexes the joint (left side; the right arm mirrors).
const HINGE_ARM_L = new Vector3(0, -1, 0), HINGE_ARM_R = new Vector3(0, 1, 0), HINGE_LEG = new Vector3(1, 0, 0);

// Thumb geometry in the LEFT hand's frame (mirror x for the right): bone direction, the side its pad faces, its curl axis.
const THUMB_DIR = new Vector3(0.7746, -0.4472, 0.4472);
const THUMB_PAD = new Vector3(0.129, -0.580, -0.804);
const THUMB_CURL = new Vector3().crossVectors(THUMB_DIR, THUMB_PAD).normalize();      // (0.62, 0.68, -0.39)
// Where a held pen leans on the hand: offset from the index knuckle (LEFT hand frame, metres): beside it, on the thumb side.
const PEN_REST = [-0.0041, 0.0171, 0.026], PEN_WRAP = 40;

// ------------------------------------------------------------------------------------------------------------------
// small helpers
// ------------------------------------------------------------------------------------------------------------------
const v3 = (a, out = new Vector3()) => (a && a.isVector3 ? out.copy(a) : Array.isArray(a) ? out.fromArray(a) : out.set(0, 0, 0));
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = MathUtils.clamp;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const mirrorQ = q => { q.y = -q.y; q.z = -q.z; return q; };                  // reflect a rotation in the character's x = 0 plane
const qAxis = (axis, deg, out = new Quaternion()) => out.setFromAxisAngle(axis, deg * DEG);
/** Quaternion from yaw (about Y), pitch (about X), roll (about Z) in degrees, applied as Ry * Rx * Rz. */
function qYXZ(yaw, pitch, roll, out = new Quaternion()) { return out.setFromEuler(new THREE.Euler(pitch * DEG, yaw * DEG, roll * DEG, 'YXZ')); }
/** Rotation whose columns are [a, b', a x b'] with b' = b made perpendicular to a. */
function frameQuat(a, b, out = new Quaternion()) {
  const x = new Vector3().copy(a).normalize(), y = new Vector3().copy(b).addScaledVector(x, -b.dot(x)).normalize(), z = new Vector3().crossVectors(x, y);
  return out.setFromRotationMatrix(new Matrix4().makeBasis(x, y, z));
}
/** The rotation that takes the local pair (aim, hinge) onto the character-space pair (dir, normal). */
function aimQuat(aimLocal, hingeLocal, dir, normal, out = new Quaternion()) {
  return frameQuat(dir, normal, out).multiply(frameQuat(aimLocal, hingeLocal).invert());
}
/** Signed angle (radians) of the twist of q about the unit axis (swing-twist decomposition). */
function twistAngle(q, axis) { const d = q.x * axis.x + q.y * axis.y + q.z * axis.z; return 2 * Math.atan2(d, q.w); }
/** Radius of a finger's last phalanx (metres). */
export const fingerRadius = f => (/thumb/i.test(f) ? DIM.thumbRadius : /pinky/i.test(f) ? DIM.pinkyRadius : DIM.fingerRadius);
const wrapPi = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

// ------------------------------------------------------------------------------------------------------------------
// Finger poses. One row per finger: [knuckle (MCP), middle joint (PIP), end joint (DIP), spread], degrees.
// Curl is positive towards the palm; spread is positive towards the thumb side. Thumb row: [in, down, roll, curl2, curl3]:
//   in   = swings the thumb across the palm plane towards the index finger,
//   down = swings it out of the palm plane, away from the back of the hand (palmar abduction),
//   roll = turns it about its own length so the pad faces the fingers (opposition), curl2/curl3 = its two end joints.
// ------------------------------------------------------------------------------------------------------------------
export const HAND = {
  flat:    { Thumb: [0, 0, 0, 0, 0],      Index: [0, 0, 0, 0],      Middle: [0, 0, 0, 0],     Ring: [0, 0, 0, 0],       Pinky: [0, 0, 0, 0] },
  rest:    { Thumb: [6, -23, 8, 8, 6],     Index: [10, 20, 12, 4],   Middle: [12, 20, 12, 0],  Ring: [13, 21, 12, -4],   Pinky: [14, 20, 12, -9] },    // lying on a table
  relaxed: { Thumb: [8, 14, 10, 12, 10],  Index: [16, 26, 14, 2],   Middle: [20, 30, 16, 0],  Ring: [24, 32, 18, -2],   Pinky: [28, 34, 20, -5] },
  typing:  { Thumb: [6, -1.5, 6, 8, 6],   Index: [32.5, 40, 20, 5], Middle: [31, 42, 21, 0],  Ring: [30, 41, 21, -4],   Pinky: [31.7, 36, 18, -10] },  // home row, pads 6 mm above the keys
  pen:     { Thumb: [23.1, 4.3, 40, 5.8, 6.8], Index: [40, 50, 18, -0.3], Middle: [46.1, 59.6, 25, 5.1], Ring: [58, 75, 32, 0], Pinky: [64, 78, 34, -3] },   // fitted: pose_test.html fitPen()
  fist:    { Thumb: [30, 30, 30, 50, 50], Index: [82, 98, 62, 0],   Middle: [84, 100, 64, 0], Ring: [86, 100, 64, 0],   Pinky: [88, 98, 62, -2] },
};
/** Blend two hand poses (tables as in HAND). */
export function mixHand(a, b, t) { const o = {}; for (const f of FINGERS) o[f] = a[f].map((x, i) => lerp(x, b[f][i], t)); return o; }
/** Typing: the home-row hand with each finger pressed 0..1. press = [thumb, index, middle, ring, pinky].
 *  0 = pad hovering about 6 mm above its key, 1 = key down (pad about 3 mm below the rest height of the key top);
 *  the fingertip travels about 9 mm. Values up to 1.5 and down to -1 (finger lifted) are accepted. */
export function typingHand(press = [0, 0, 0, 0, 0]) {
  const o = mixHand(HAND.typing, HAND.typing, 0); const P = [...press, 0, 0, 0, 0, 0];
  FINGERS.forEach((f, i) => { const p = clamp(P[i] || 0, -1, 1.5); if (f === 'Thumb') { o.Thumb[1] += 7 * p; o.Thumb[3] += 2 * p; } else { o[f][0] += 11.5 * p; o[f][1] -= 6 * p; o[f][2] += 2 * p; } });
  return o;
}

// ------------------------------------------------------------------------------------------------------------------
// The rig
// ------------------------------------------------------------------------------------------------------------------
export class AndroidRig {
  /** @param root the gltf scene of Xbot.glb (or a SkeletonUtils.clone of it). @param opts.clips gltf.animations */
  constructor(root, { clips = [], fixMesh = true } = {}) {
    this.root = root; this.bones = {}; this.meshes = {};
    root.traverse(o => { if (o.isBone) this.bones[o.name.replace(/^mixamorig:?/, '')] = o; else if (o.isSkinnedMesh) this.meshes[o.name] = o; });
    const b = this.bones; if (!b.Hips || !b.LeftHandMiddle4 || !b.RightToe_End) throw new Error('AndroidRig: this is not the Xbot / Mixamo skeleton');
    this.armature = b.Hips.parent;
    this.unit = this.armature.scale.x;                                   // 0.01: bone local positions are centimetres
    this.surface = this.meshes.Beta_Surface || null;                     // shells: head, chest, pelvis, limbs, backs of hands, fingers, feet
    this.joints = this.meshes.Beta_Joints || null;                       // ball joints, palms, knuckle rings
    this.skeleton = (this.surface || this.joints || {}).skeleton || null;
    this.order = []; b.Hips.traverse(o => { if (o.isBone) this.order.push(o); });
    this.rest = new Map(); for (const o of this.order) this.rest.set(o, { p: o.position.clone(), q: o.quaternion.clone() });
    this.clips = {}; for (const c of clips) this.clips[c.name] = c;
    for (const m of Object.values(this.meshes)) m.frustumCulled = false;  // the culling sphere is the T-pose one; a posed android can leave it
    this.strayTrianglesRemoved = fixMesh && this.surface ? removeStrayKnuckle(this.surface) : 0;
    this._interp = new Map();
    this.diag = {};                                                       // filled by apply(): reach errors etc.
  }

  // ---- forward kinematics in character space, always current (computed from local transforms, no matrixWorld) ----
  /** Character-space orientation of a bone. */
  cq(bone, out = new Quaternion()) { out.copy(bone.quaternion); for (let p = bone.parent; p && p !== this.root; p = p.parent) out.premultiply(p.quaternion); return out; }
  /** Character-space position of a bone's joint, metres. */
  cp(bone, out = new Vector3()) { out.copy(bone.position); for (let p = bone.parent; p && p !== this.root; p = p.parent) out.multiply(p.scale).applyQuaternion(p.quaternion).add(p.position); return out; }
  /** Give a bone a character-space orientation (writes its local quaternion; its parents must already be posed). */
  setCQ(bone, q) { const pq = this.cq(bone.parent); bone.quaternion.copy(pq.invert()).multiply(q); return bone; }
  /** World-space position / orientation of a bone (uses the root's world matrix, which is refreshed here). */
  worldPos(name, out = new Vector3()) { this.root.updateWorldMatrix(true, false); return this.cp(this.bones[name], out).applyMatrix4(this.root.matrixWorld); }
  worldQuat(name, out = new Quaternion()) { this.root.updateWorldMatrix(true, false); const rq = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(this.root.matrixWorld)); return rq.multiply(this.cq(this.bones[name], out)); }
  /** World point -> character space (and back). */
  worldToChar(v, out = new Vector3()) { this.root.updateWorldMatrix(true, false); return out.copy(v).applyMatrix4(new Matrix4().copy(this.root.matrixWorld).invert()); }
  charToWorld(v, out = new Vector3()) { this.root.updateWorldMatrix(true, false); return out.copy(v).applyMatrix4(this.root.matrixWorld); }
  worldDirToChar(v, out = new Vector3()) { this.root.updateWorldMatrix(true, false); return out.copy(v).transformDirection(new Matrix4().copy(this.root.matrixWorld).invert()); }

  /** Back to the bind pose (T-pose). */
  reset() { for (const o of this.order) { const r = this.rest.get(o); o.position.copy(r.p); o.quaternion.copy(r.q); o.scale.set(1, 1, 1); } return this; }

  /** Add a local rotation ON TOP of whatever a bone has now (degrees). Use it to layer a hunch or a head turn over a clip:
   *  rig.sampleClip('walk', t); rig.nudge('Spine1', { pitch: 12 }); rig.nudge('Head', { pitch: 10, yaw: -20 });
   *  pitch + = forward / down, yaw + = to its left, roll + = lean to its left (spine, neck, head; other bones: X, Y, -Z). */
  nudge(name, { pitch = 0, yaw = 0, roll = 0 } = {}) { this.bones[name].quaternion.multiply(qYXZ(yaw, pitch, -roll)); return this; }

  // ---- snapshots: store / blend whole poses (use them to cross-fade between a clip and a procedural pose) ----
  snapshot(out = new Float32Array(this.order.length * 4 + 3)) { this.order.forEach((o, i) => o.quaternion.toArray(out, i * 4)); this.bones.Hips.position.toArray(out, this.order.length * 4); return out; }
  applySnapshot(s) { this.order.forEach((o, i) => o.quaternion.fromArray(s, i * 4)); this.bones.Hips.position.fromArray(s, this.order.length * 4); return this; }
  /** Pose = slerp(a, b, t) for every bone, lerp for the hips position. */
  mix(a, b, t) { const qa = new Quaternion(), qb = new Quaternion(), n = this.order.length; this.order.forEach((o, i) => { qa.fromArray(a, i * 4); qb.fromArray(b, i * 4); o.quaternion.copy(qa).slerp(qb, t); });
    this.bones.Hips.position.set(lerp(a[n * 4], b[n * 4], t), lerp(a[n * 4 + 1], b[n * 4 + 1], t), lerp(a[n * 4 + 2], b[n * 4 + 2], t)); return this; }

  // ---- animation clips, sampled statelessly (no AnimationMixer: the pose is a pure function of the time you pass) ----
  /** Write clip pose at time t (seconds, wrapped) into the bones. inPlace: keep the pelvis over the origin (the walk clip
   *  is authored 15 cm behind and 2.9 cm left of it). Only the Hips position track is used; the other position tracks equal the rest. */
  sampleClip(name, t, { inPlace = true, loop = true } = {}) {
    const clip = this.clips[name]; if (!clip) throw new Error('no clip ' + name + ' (have: ' + Object.keys(this.clips).join(', ') + ')');
    let it = this._interp.get(clip);
    if (!it) { it = []; for (const tr of clip.tracks) { const dot = tr.name.lastIndexOf('.'), prop = tr.name.slice(dot + 1), bone = this.bones[tr.name.slice(0, dot).replace(/^mixamorig:?/, '')];
        if (!bone || prop === 'scale' || (prop === 'position' && bone !== this.bones.Hips)) continue; it.push({ bone, prop, interp: tr.createInterpolant(), track: tr }); }
      const hp = it.find(e => e.prop === 'position'); if (hp) { const v = hp.track.values; let sx = 0, n = v.length / 3; for (let i = 0; i < n; i++) sx += v[i * 3]; it.meanX = sx / n; }
      this._interp.set(clip, it); }
    const d = clip.duration; let tt = loop ? ((t % d) + d) % d : clamp(t, 0, d);
    for (const e of it) { const r = e.interp.evaluate(tt); if (e.prop === 'quaternion') e.bone.quaternion.fromArray(r).normalize(); else { e.bone.position.fromArray(r); if (inPlace) { e.bone.position.x -= it.meanX || 0; e.bone.position.z = this.rest.get(e.bone).p.z; } } }
    return this;
  }

  // ---- analytic two-bone IK -------------------------------------------------------------------------------------
  /** Solve upper/lower so that the joint of `end` lands on `target` (character space), the middle joint pointing towards
   *  `pole` (a character-space DIRECTION, need not be perpendicular). `hinge` = local axis about which a positive rotation
   *  of `lower` flexes the joint. The parents of `upper` must already be posed. Returns the distance by which the target
   *  was out of reach (0 when reached). The end bone itself is not touched. */
  solveLimb(upper, lower, end, target, pole, hinge) {
    const s = this.unit, A = this.cp(upper), a = lower.position.length() * s, b = end.position.length() * s;
    const axU = lower.position.clone().normalize(), axL = end.position.clone().normalize();
    const n = new Vector3().subVectors(target, A); const dist = n.length(); n.multiplyScalar(1 / Math.max(dist, 1e-9));
    const d = clamp(dist, Math.abs(a - b) + 1e-5, (a + b) * 0.9995);          // 0.9995: never fully locked straight
    let u = new Vector3().copy(pole).addScaledVector(n, -pole.dot(n));
    if (u.lengthSq() < 1e-10) { u.copy(Math.abs(n.y) < 0.9 ? Y : Z).addScaledVector(n, -n.dot(Math.abs(n.y) < 0.9 ? Y : Z)); }
    u.normalize();
    const cosA = (a * a + d * d - b * b) / (2 * a * d), sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
    const B = new Vector3().copy(A).addScaledVector(n, a * cosA).addScaledVector(u, a * sinA), C = new Vector3().copy(A).addScaledVector(n, d);
    const dU = new Vector3().subVectors(B, A).normalize(), dL = new Vector3().subVectors(C, B).normalize();
    const N = new Vector3().crossVectors(u, n).normalize();                    // flexion is a positive turn about N
    const qU = aimQuat(axU, hinge, dU, N), qL = aimQuat(axL, hinge, dL, N);
    this.setCQ(upper, qU); lower.quaternion.copy(qU).invert().multiply(qL);
    return Math.max(0, dist - d);
  }
  /** Arm IK with WORLD-space wrist target and pole direction. side 'L' | 'R'. Returns the reach error in metres. */
  ikArm(side, wristWorld, poleWorld) { const S = side === 'L' ? 'Left' : 'Right', b = this.bones;
    return this.solveLimb(b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand'], this.worldToChar(wristWorld), this.worldDirToChar(poleWorld), side === 'L' ? HINGE_ARM_L : HINGE_ARM_R); }
  /** Leg IK with WORLD-space ankle target and knee pole direction. */
  ikLeg(side, ankleWorld, poleWorld) { const S = side === 'L' ? 'Left' : 'Right', b = this.bones;
    return this.solveLimb(b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], this.worldToChar(ankleWorld), this.worldDirToChar(poleWorld), HINGE_LEG); }

  // ---- hands -----------------------------------------------------------------------------------------------------
  /** Set all finger joints of one hand from a table (see HAND). */
  setHand(side, pose) {
    const S = side === 'L' ? 'Left' : 'Right', b = this.bones, q = new Quaternion(), t = new Quaternion();
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) { const [mcp, pip, dip, spread] = pose[f];
      q.setFromAxisAngle(Y, -spread * DEG).multiply(t.setFromAxisAngle(Z, -mcp * DEG)); b[`${S}Hand${f}1`].quaternion.copy(side === 'L' ? q : mirrorQ(q));
      q.setFromAxisAngle(Z, -pip * DEG); b[`${S}Hand${f}2`].quaternion.copy(side === 'L' ? q : mirrorQ(q));
      q.setFromAxisAngle(Z, -dip * DEG); b[`${S}Hand${f}3`].quaternion.copy(side === 'L' ? q : mirrorQ(q)); }
    const [tin, tdown, troll, c2, c3] = pose.Thumb;
    q.setFromAxisAngle(Y, tin * DEG).multiply(t.setFromAxisAngle(Z, -tdown * DEG)).multiply(t.setFromAxisAngle(THUMB_DIR, troll * DEG)); b[`${S}HandThumb1`].quaternion.copy(side === 'L' ? q : mirrorQ(q));
    q.setFromAxisAngle(THUMB_CURL, c2 * DEG); b[`${S}HandThumb2`].quaternion.copy(side === 'L' ? q : mirrorQ(q));
    q.setFromAxisAngle(THUMB_CURL, c3 * DEG); b[`${S}HandThumb3`].quaternion.copy(side === 'L' ? q : mirrorQ(q));
    return this;
  }
  /** A named point of the hand in the HAND BONE's own frame, metres, for the current finger pose.
   *  'wrist' | 'palm' (centre of the palm surface) | 'heel' (heel of the palm, under the wrist)
   *  | '<finger>Tip' = CENTRE of the rounded fingertip (a ball of radius fingerRadius(finger)): to rest a fingertip on a surface,
   *    aim this point one radius above the surface | '<finger>Pad' = point on the skin of the pad, palm side of the last phalanx
   *  | 'penTip' | 'penGrip' (see penLocal) | a Vector3 / array already expressed in that frame.   finger = thumb, index, middle, ring, pinky
   *  table (optional): evaluate the point as if the fingers were in that pose (used to keep the wrist still while fingers press keys). */
  handPoint(side, name, out = new Vector3(), table = null) {
    if (table) {                                 // evaluate the point for another finger pose without disturbing the current one
      const S0 = side === 'L' ? 'Left' : 'Right', keep = []; for (const f of FINGERS) for (const k of [1, 2, 3]) { const bn = this.bones[`${S0}Hand${f}${k}`]; keep.push([bn, bn.quaternion.clone()]); }
      this.setHand(side, table); this.handPoint(side, name, out); for (const [bn, q] of keep) bn.quaternion.copy(q); return out; }
    const S = side === 'L' ? 'Left' : 'Right', b = this.bones, u = this.unit, sx = side === 'L' ? 1 : -1;
    if (name && (name.isVector3 || Array.isArray(name))) return v3(name, out);
    if (!name || name === 'wrist') return out.set(0, 0, 0);
    if (name === 'palm') return out.set(0.055 * sx, -0.0327, -0.004);
    if (name === 'heel') return out.set(0.012 * sx, -0.0327, -0.004);
    if (name === 'penTip' || name === 'penGrip') { const pen = this.penLocal(side); return out.copy(name === 'penTip' ? pen.tip : pen.grip); }
    const m = /^(thumb|index|middle|ring|pinky)(Tip|Pad)$/.exec(name); if (!m) throw new Error('handPoint: unknown point ' + name);
    const f = this._lastPhalanx(side, m[1]), r = fingerRadius(m[1]);
    if (m[2] === 'Tip') return out.copy(f.p).addScaledVector(f.along, f.len - r - 0.001);
    return out.copy(f.p).addScaledVector(f.along, f.len * 0.6).addScaledVector(f.palmar, r);
  }
  /** Last phalanx of a finger in the hand bone's frame: p = its joint, along = unit direction to the fingertip, len = its length,
   *  palmar = unit direction its pad faces, ulnar = unit direction towards the little-finger side (all metres / unit vectors). */
  _lastPhalanx(side, finger) {
    const S = side === 'L' ? 'Left' : 'Right', F = finger[0].toUpperCase() + finger.slice(1), b = this.bones, u = this.unit, q = new Quaternion(), p = new Vector3(), t = new Vector3();
    for (const k of [1, 2, 3]) { const bone = b[`${S}Hand${F}${k}`]; p.add(t.copy(bone.position).multiplyScalar(u).applyQuaternion(q)); q.multiply(bone.quaternion); }
    const end = b[`${S}Hand${F}4`].position, pad = F === 'Thumb' ? THUMB_PAD.clone() : new Vector3(0, -1, 0); if (F === 'Thumb' && side === 'R') pad.x = -pad.x;
    return { p, len: end.length() * u, along: end.clone().normalize().applyQuaternion(q), palmar: pad.applyQuaternion(q), ulnar: new Vector3(0, 0, -1).applyQuaternion(q) };
  }
  /** Where a pen sits in the current hand pose, in the hand bone's frame (metres): { tip, dir (unit, tip -> back end), grip }.
   *  The shaft lies in the groove between the index finger's pad and the middle finger (wrap = how far round the index finger
   *  towards the middle finger, degrees) and leans back on the thumb side of the index knuckle (rest = offset from that
   *  knuckle, left-hand frame). The fingers do not follow the pen: HAND.pen is the finger table fitted to this placement. */
  penLocal(side, { tipLength = 0.030, penRadius = 0.0042, rest = PEN_REST, wrap = PEN_WRAP } = {}) {
    const S = side === 'L' ? 'Left' : 'Right', sx = side === 'L' ? 1 : -1, f = this._lastPhalanx(side, 'index');
    const n = f.palmar.multiplyScalar(Math.cos(wrap * DEG)).addScaledVector(f.ulnar, Math.sin(wrap * DEG));
    const grip = f.p.addScaledVector(f.along, f.len * 0.6).addScaledVector(n, DIM.fingerRadius + penRadius);
    const lean = new Vector3().copy(this.bones[`${S}HandIndex1`].position).multiplyScalar(this.unit).add(new Vector3(rest[0] * sx, rest[1], rest[2]));
    const dir = new Vector3().subVectors(lean, grip).normalize();
    return { grip, dir, tip: new Vector3().copy(grip).addScaledVector(dir, -tipLength) };
  }
  /** World matrix for a pen mesh modelled with its tip at the origin and its body along +Y. */
  penMatrixWorld(side, out = new Matrix4()) {
    const S = side === 'L' ? 'Left' : 'Right', hand = this.bones[S + 'Hand'], pen = this.penLocal(side);
    const hq = this.cq(hand), hp = this.cp(hand); const dir = pen.dir.clone().applyQuaternion(hq), tip = pen.tip.clone().applyQuaternion(hq).add(hp);
    const q = new Quaternion().setFromUnitVectors(Y, dir); this.root.updateWorldMatrix(true, false);
    return out.compose(tip, q, new Vector3(1, 1, 1)).premultiply(this.root.matrixWorld);
  }
  /** Character-space hand orientation from three readable angles (degrees):
   *  heading = where the fingers point in plan, 0 = straight ahead (+Z), positive = towards the android's left;
   *  pitch = fingers tilted up (+) or down (-); roll = turn about the fingers' axis, 0 = palm down, + = thumb side up. */
  handQuat(side, { heading = 0, pitch = 0, roll = 0 } = {}, out = new Quaternion()) {
    const s = side === 'L' ? 1 : -1;
    return out.setFromAxisAngle(Y, (heading - s * 90) * DEG).multiply(qAxis(Z, s * pitch)).multiply(qAxis(X, -roll));
  }

  // ---- head ------------------------------------------------------------------------------------------------------
  /** Turn neck and head so the face points at `target` (character space). weight 0..1 scales the turn; neckShare = part taken
   *  by the neck; neckPitch = extra forward thrust of the neck (the head compensates); roll = head tilt to its left, degrees. */
  lookAt(target, { weight = 1, neckShare = 0.35, neckPitch = 0, roll = 0, limitYaw = 80, limitUp = 45, limitDown = 55 } = {}) {
    const b = this.bones, chest = this.cq(b.Spine2), chestInv = chest.clone().invert(); let yaw = 0, pitch = 0;
    b.Neck.quaternion.copy(qAxis(X, neckPitch)); b.Head.quaternion.identity();
    for (let i = 0; i < 3; i++) {
      const eye = v3(DIM.eyeCentreInHead).applyQuaternion(this.cq(b.Head)).add(this.cp(b.Head));
      const g = new Vector3().subVectors(target, eye).normalize().applyQuaternion(chestInv);
      yaw = clamp(Math.atan2(g.x, g.z) / DEG, -limitYaw, limitYaw) * weight; pitch = clamp(Math.atan2(-g.y, Math.hypot(g.x, g.z)) / DEG, -limitUp, limitDown) * weight;
      b.Neck.quaternion.copy(qYXZ(yaw * neckShare, pitch * neckShare + neckPitch, 0));
      this.setCQ(b.Head, chest.clone().multiply(qYXZ(yaw, pitch, -roll)));
    }
    return { yaw, pitch };
  }

  // ---- arms ------------------------------------------------------------------------------------------------------
  /** IK arm: put a point of the hand (a.point) on a.target with the hand oriented by a.quat or a.heading/pitch/roll.
   *  target / pole are character space here. Returns the reach error in metres. */
  _reachArm(side, a) {
    const S = side === 'L' ? 'Left' : 'Right', b = this.bones, hand = b[S + 'Hand'], fore = b[S + 'ForeArm'];
    const hq = a.quat ? a.quat : this.handQuat(side, a);
    const wrist = v3(a.target).sub(this.handPoint(side, a.point || 'wrist', new Vector3(), a.pointPose || null).applyQuaternion(hq));
    const pole = a.pole ? v3(a.pole) : new Vector3(side === 'L' ? 0.5 : -0.5, -1, -0.4);
    const err = this.solveLimb(b[S + 'Arm'], fore, hand, wrist, pole, side === 'L' ? HINGE_ARM_L : HINGE_ARM_R);
    // Pass a share of the hand's roll back into the forearm. The forearm shell is rigid and the elbow is a ball,
    // so the forearm simply swivels there; what is left over is taken by the wrist ball.
    const axis = hand.position.clone().normalize(), rel = this.cq(fore).invert().multiply(hq);
    fore.quaternion.multiply(new Quaternion().setFromAxisAngle(axis, wrapPi(twistAngle(rel, axis)) * (a.twist ?? 0.85)));
    this.setCQ(hand, hq);
    return err;
  }
  /** Relaxed hanging arm (no target): a.swing = forward swing, a.out = held away from the body, a.bend = elbow flexion,
   *  a.pronate = forearm turn (0 = palm faces the thigh), all degrees. */
  _hangArm(side, a) {
    const S = side === 'L' ? 'Left' : 'Right', s = side === 'L' ? 1 : -1, b = this.bones, u = this.unit;
    const out = (a.out ?? 7) * DEG, sw = ((a.swing || 0) + 4) * DEG, bend = (a.bend ?? 18) * DEG;
    const la = b[S + 'ForeArm'].position.length() * u, lb = b[S + 'Hand'].position.length() * u, reach = Math.sqrt(la * la + lb * lb + 2 * la * lb * Math.cos(bend));
    const d = new Vector3(s * Math.sin(out), -Math.cos(out) * Math.cos(sw), Math.cos(out) * Math.sin(sw));
    const wrist = this.cp(b[S + 'Arm']).addScaledVector(d, reach);
    this.solveLimb(b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand'], wrist, new Vector3(s * 0.3, 0.05, -1), side === 'L' ? HINGE_ARM_L : HINGE_ARM_R);
    b[S + 'ForeArm'].quaternion.multiply(qAxis(X, a.pronate ?? 22));                 // +X = pronation on both sides
    const q = qAxis(Z, -(a.wrist ?? 7)); b[S + 'Hand'].quaternion.copy(side === 'L' ? q : mirrorQ(q));
    return 0;
  }

  // ---- whole body --------------------------------------------------------------------------------------------------
  /** Apply a pose descriptor (seatedPose() / standingPose() build complete ones). Parts that are missing keep their state.
   *  P = { space: 'char' (default) | 'world',                            how positions / pole directions below are expressed
   *        hips:  { pos: [x, y, z], pitch, yaw, roll },                  pitch + = pelvis tips forward, roll + = to its left
   *        spine: { pitch: [Spine, Spine1, Spine2], yaw, side },         yaw + = turn to its left, side + = bend to its left
   *        clavL, clavR: { fwd, up },                                    shoulder girdle
   *        handL, handR: finger table (HAND.x, typingHand(), mixHand()),
   *        armL, armR: { target: [x,y,z], point: 'wrist' | 'middleTip' | 'heel' | 'penTip' | ..., pointPose (finger table the point is measured in), heading, pitch, roll (or quat),
   *                      pole: [x,y,z], twist: 0..1,   hang: 0..1, swing, out, bend, pronate },   hang 1 = relaxed, no target
   *        look:  { target: [x,y,z], weight, neckShare, neckPitch, roll },
   *        legL, legR: { foot: [x, y, z] (floor point under the ankle), yaw (toe-out), pitch (toes up), pole: [x,y,z] } }
   *  Order inside: hips, spine, shoulder girdle, fingers, arms, head, legs (each stage only depends on the ones before). */
  apply(P) {
    const b = this.bones, world = P.space === 'world'; this.diag = {};
    const pt = a => (world ? this.worldToChar(v3(a)) : v3(a)), dir = a => (world ? this.worldDirToChar(v3(a)) : v3(a));
    if (P.hips) { const h = P.hips;
      if (h.pos) b.Hips.position.copy(pt(h.pos)).sub(this.armature.position).applyQuaternion(this.armature.quaternion.clone().invert()).divideScalar(this.unit);
      this.setCQ(b.Hips, qYXZ(h.yaw || 0, h.pitch || 0, -(h.roll || 0))); }
    if (P.spine) { const sp = P.spine, p = sp.pitch || [0, 0, 0], yw = (sp.yaw || 0) / 3, sd = -(sp.side || 0) / 3;
      b.Spine.quaternion.copy(qYXZ(yw, p[0], sd)); b.Spine1.quaternion.copy(qYXZ(yw, p[1], sd)); b.Spine2.quaternion.copy(qYXZ(yw, p[2], sd)); }
    for (const side of ['L', 'R']) { const c = P['clav' + side]; if (!c) continue;
      const q = qAxis(Y, -(c.fwd || 0)).multiply(qAxis(Z, c.up || 0)); b[(side === 'L' ? 'Left' : 'Right') + 'Shoulder'].quaternion.copy(side === 'L' ? q : mirrorQ(q)); }
    for (const side of ['L', 'R']) if (P['hand' + side]) this.setHand(side, P['hand' + side]);
    for (const side of ['L', 'R']) { const a = P['arm' + side]; if (!a) continue; const S = side === 'L' ? 'Left' : 'Right', chain = [b[S + 'Arm'], b[S + 'ForeArm'], b[S + 'Hand']];
      const hang = a.target ? clamp(+(a.hang || 0), 0, 1) : 1; let ik = null;
      if (hang < 1) { const c = { ...a, target: pt(a.target), pole: a.pole ? dir(a.pole) : null };
        if (a.quat && world) c.quat = new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(this.root.matrixWorld)).invert().multiply(a.quat);
        this.diag['reach' + side] = this._reachArm(side, c); ik = chain.map(o => o.quaternion.clone()); }
      if (hang > 0) { this._hangArm(side, a); if (ik) chain.forEach((o, i) => o.quaternion.copy(ik[i].slerp(o.quaternion, smooth(hang)))); } }
    if (P.look && P.look.target) this.diag.look = this.lookAt(pt(P.look.target), P.look);
    for (const side of ['L', 'R']) { const l = P['leg' + side]; if (!l) continue; const S = side === 'L' ? 'Left' : 'Right', s = side === 'L' ? 1 : -1;
      const ankle = pt(l.foot).add(new Vector3(0, DIM.ankleHeight, 0));
      this.diag['legReach' + side] = this.solveLimb(b[S + 'UpLeg'], b[S + 'Leg'], b[S + 'Foot'], ankle, l.pole ? dir(l.pole) : new Vector3(s * 0.1, 0.3, 1), HINGE_LEG);
      this.setCQ(b[S + 'Foot'], qYXZ(s * (l.yaw || 0), -(l.pitch || 0), 0)); b[S + 'ToeBase'].quaternion.identity(); }
    return this;
  }
}

/** Xbot.glb ships a duplicate of the right middle finger's end knuckle inside the SURFACE mesh (167 vertices, 264 triangles,
 *  soft-weighted between RightHandMiddle2/3). It coincides with the real knuckle of the joints mesh and z-fights. Remove it. */
export function removeStrayKnuckle(mesh) {
  const g = mesh.geometry; if (g.userData.strayKnuckleRemoved || !g.index) return 0;
  const si = g.attributes.skinIndex, sw = g.attributes.skinWeight, bones = mesh.skeleton.bones; const bad = new Uint8Array(si.count);
  for (let i = 0; i < si.count; i++) { let n = 0, best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = sw.getComponent(i, k); if (w > 0.01) n++; if (w > bw) { bw = w; best = si.getComponent(i, k); } }
    if (n > 1 && /RightHand(Index|Middle|Ring)[123]$/.test(bones[best].name)) bad[i] = 1; }
  const src = g.index.array, keep = []; let removed = 0;
  for (let t = 0; t < src.length; t += 3) { if (bad[src[t]] || bad[src[t + 1]] || bad[src[t + 2]]) removed++; else keep.push(src[t], src[t + 1], src[t + 2]); }
  g.setIndex(keep); g.userData.strayKnuckleRemoved = true; return removed;
}

/** Load Xbot.glb and wrap it. Returns the rig (rig.root goes into the scene, rig.clips holds the animation clips by name). */
export async function loadAndroid(url = '/assets/characters/Xbot.glb') {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync(url);
  return new AndroidRig(gltf.scene, { clips: gltf.animations });
}
/** An independent copy of a rig (own skeleton, shared geometry and materials): one per android in the hall. */
export async function cloneAndroid(rig) {
  const SkeletonUtils = await import('three/addons/utils/SkeletonUtils.js');
  return new AndroidRig(SkeletonUtils.clone(rig.root), { clips: Object.values(rig.clips), fixMesh: false });
}

// ------------------------------------------------------------------------------------------------------------------
// Pose builders. They return plain descriptors for rig.apply(); blend two of them with lerpPose().
// ------------------------------------------------------------------------------------------------------------------
/** Height of the Hips bone above a flat seat for a pelvis pitch (degrees, + = tipped forward), so that the lowest point of
 *  pelvis and thighs just touches the seat. Measured on the skinned mesh: pose_test.html, __film.seatCalib(). */
export function hipsAboveSeat(pelvisPitch = 0) { return 0.1840 - 0.00014 * pelvisPitch; }

/** Seated at a terminal. The root origin is the floor point under the pelvis; the android faces +Z. Character space, metres, degrees.
 *  Workstation defaults = the brief: seat 0.46, desk top 0.74, home row 0.35 in front of the chest, monitor centre 1.05 high, 0.60 in front of the chest.
 *    lean, hunch          forward lean of the trunk (deg) and how rounded the back / shoulders are (0..1)
 *    twist, side          trunk turn to its left / bend to its left (deg)
 *    look, lookWeight     what the face points at (default: the monitor centre), headRoll
 *    handL, handR         [dx, dy, dz] offset of each hand from its home-row position (move the hands over the keys)
 *    pressL, pressR       [thumb, index, middle, ring, pinky] key presses 0..1;  fingersL/R replace the whole finger table
 *    armL, armR           replace an arm descriptor completely (e.g. pen hand, hand flat on the desk)   */
export function seatedPose(o = {}) {
  const p = { seatHeight: 0.46, deskHeight: 0.74, keyTop: null, keyboardZ: 0.53, handSpacing: 0.105, monitor: [0, 1.05, 0.78], look: null, lookWeight: 1, headRoll: 0,
    lean: 22, hunch: 0.7, twist: 0, side: 0, hipsX: 0, hipsZ: 0, footZ: 0.47, footSpread: 0.105, toeOut: 7, kneeSpread: 0.03,
    handL: [0, 0, 0], handR: [0, 0, 0], hover: 0.006, pressL: null, pressR: null, fingersL: null, fingersR: null,
    elbowOut: 0.3, wristPitch: 24, wristRoll: 8, inward: 13, twistShare: 0.85, armL: null, armR: null, ...o };
  const keyTop = p.keyTop ?? p.deskHeight + 0.03;                                   // top of the key caps
  const pelvis = p.lean * 0.5 - 8 * p.hunch;                                        // slouching rolls the pelvis back
  const P = { hips: { pos: [p.hipsX, p.seatHeight + hipsAboveSeat(pelvis), p.hipsZ], pitch: pelvis, yaw: 0, roll: 0 },
    spine: { pitch: [p.lean * 0.15 + 4 * p.hunch, p.lean * 0.2 + 12 * p.hunch, p.lean * 0.15 + 12 * p.hunch], yaw: p.twist, side: p.side },
    clavL: { fwd: 4 + 8 * p.hunch, up: 2 * p.hunch }, clavR: { fwd: 4 + 8 * p.hunch, up: 2 * p.hunch },
    handL: p.fingersL || typingHand(p.pressL || undefined), handR: p.fingersR || typingHand(p.pressR || undefined),
    look: { target: p.look || p.monitor, weight: p.lookWeight, neckShare: 0.4, neckPitch: 12 * p.hunch, roll: p.headRoll },
    legL: { foot: [p.footSpread, 0, p.footZ], yaw: p.toeOut, pitch: 0, pole: [p.kneeSpread, 0.4, 1] },
    legR: { foot: [-p.footSpread, 0, p.footZ], yaw: p.toeOut, pitch: 0, pole: [-p.kneeSpread, 0.4, 1] } };
  for (const side of ['L', 'R']) { const s = side === 'L' ? 1 : -1, off = side === 'L' ? p.handL : p.handR;
    P['arm' + side] = (side === 'L' ? p.armL : p.armR) || { target: [s * p.handSpacing / 2 + off[0], keyTop + p.hover + DIM.fingerRadius + off[1], p.keyboardZ + off[2]], point: 'middleTip',
      pointPose: HAND.typing, heading: -s * p.inward, pitch: p.wristPitch, roll: p.wristRoll, pole: [s * p.elbowOut, -1, -0.35], twist: p.twistShare, hang: 0 }; }
  return P;
}

/** Standing, arms hanging relaxed. look = what the face points at; twist = trunk turn; armSwingL/R = arm swing forward (deg). */
export function standingPose(o = {}) {
  const p = { hipsY: 1.037, hipsX: 0, hipsZ: 0, lean: 2, hunch: 0.15, twist: 0, side: 0, pelvisYaw: 0, look: [0, 1.62, 3], lookWeight: 1, headRoll: 0,
    footSpread: 0.09, toeOut: 8, footZ: -0.02, armSwingL: 0, armSwingR: 0, fingersL: null, fingersR: null, armL: null, armR: null, ...o };
  return { hips: { pos: [p.hipsX, p.hipsY, p.hipsZ], pitch: p.lean * 0.3 - 4 * p.hunch, yaw: p.pelvisYaw, roll: 0 },
    spine: { pitch: [p.lean * 0.2 + 2 * p.hunch, p.lean * 0.3 + 8 * p.hunch, p.lean * 0.2 + 8 * p.hunch], yaw: p.twist, side: p.side },
    clavL: { fwd: 8 * p.hunch, up: 0 }, clavR: { fwd: 8 * p.hunch, up: 0 },
    handL: p.fingersL || HAND.relaxed, handR: p.fingersR || HAND.relaxed,
    armL: p.armL || { hang: 1, swing: p.armSwingL }, armR: p.armR || { hang: 1, swing: p.armSwingR },
    look: { target: p.look, weight: p.lookWeight, neckShare: 0.4, neckPitch: 8 * p.hunch, roll: p.headRoll },
    legL: { foot: [p.footSpread, 0, p.footZ], yaw: p.toeOut, pitch: 0, pole: [0.08, 0, 1] },
    legR: { foot: [-p.footSpread, 0, p.footZ], yaw: p.toeOut, pitch: 0, pole: [-0.08, 0, 1] } };
}

const LERP_DEFAULT = { hang: 0, swing: 0, weight: 1, twist: 0.85 };
/** Blend two pose descriptors: numbers and arrays interpolate, quaternions slerp, anything else switches at t = 0.5.
 *  A key missing on one side is taken from the other (an arm that only has { hang: 1 } keeps the target of the other pose). */
export function lerpPose(A, B, t, key) {
  if (A === undefined || A === null) { if (key in LERP_DEFAULT && typeof B === 'number') A = LERP_DEFAULT[key]; else return B; }
  if (B === undefined || B === null) { if (key in LERP_DEFAULT && typeof A === 'number') B = LERP_DEFAULT[key]; else return A; }
  if (typeof A === 'boolean') A = +A; if (typeof B === 'boolean') B = +B;
  if (typeof A === 'number' && typeof B === 'number') return A + (B - A) * t;
  if (A.isQuaternion && B.isQuaternion) return A.clone().slerp(B, t);
  if (A.isVector3) A = A.toArray(); if (B.isVector3) B = B.toArray();
  if (Array.isArray(A) && Array.isArray(B)) return A.map((x, i) => lerpPose(x, B[i], t));
  if (typeof A === 'object' && typeof B === 'object') { const o = {}; for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) o[k] = lerpPose(A[k], B[k], t, k); return o; }
  return t < 0.5 ? A : B;
}
