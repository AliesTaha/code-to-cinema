// halllife.js (v11 jaw, package `jawcrowd`): 448 CANDIDATES, NOT 448 DESKS. What every one of the 444 does with its body at every instant of the film that
//   nobody else has: it sits the same test as the four (reads the task, takes its pen, writes and figures on its sheet, thinks, copies its ten letters to the
//   keys, submits, sits up and waits), and the hall answers the candidate in waves (his raised hand; he stands; TIME; the results). A pure function of the page
//   time: nothing is carried from one frame to the next but what is put back (see YIELD).
//   The owner: "when he raises his hand, one of them should look at him in confusion, like, 'What? Why is everyone else an NPC, bros?'"; "They all look at him.";
//   of the stand-up: "It sees no help": they LOOK, and not one of them moves to help (no hand, no rising, no leaning towards him).
//
//   film.js   bake.push(...hallLifeBake({ rig0, pose, kbZ, screenChar, bake }))     the crowd's extra bake entries (after takenBake's; `bake`: THE BOX, below)
//             bindHallLife(F, crowd, crowdDesks, { deskset })                  directly after H2M.cueCrowd: wraps crowd.update, outermost
//   crowd.js  one marked change in applyCues: a cue whose clip is over leaves the instance's second layer to the instance's own fields
//
// HOW A SITTER IS POSED. The crowd has two animation layers an instance and a mix (crowd.js). Three kinds of baked entry are played through them, every one
//   with speed 0 and its offset written from the film's clock on every sub-frame (so nothing depends on the crowd's own time, and a sitter is at the same place in
//   its motion on both sides of a cut):
//     loops      hlWrite, hlFigure, hlThink, hlKeyin (and the film's own `read`): what it works at;
//     clips      hlPenUp, hlPenDown, hlDoneE / L / X, hlAct*: played once, each beginning and ending in a pose another entry has exactly;
//     THE GRID   hlAim<family><row>: a body that LOOKS somewhere. One once-clip a family and a pitch; its time axis is the YAW of the look (-157.5 .. 157.5
//                degrees, a pose every 7.5), so a head that turns is a real rotation of baked poses and never a blend of two matrices 60 degrees apart
//                (crowd.js: "a limb turning 60 degrees across the fade is 13 % thin half way"). Two neighbouring pitch rows on the two layers and the mix
//                between them give the pitch. A look is then two numbers, and any path of them over time is a head that moves as a head does: it follows
//                what it looks at, it eases, it never snaps. Families: W1 W2 W3 = pen in hand over its sheet (three ways of holding itself as it turns away),
//                E = hands at the desk's edge, L = hands in its lap, X = one hand on the desk (the three ways of waiting).
// WHO OWNS AN INSTANCE WHEN (one owner at any instant). The hall on its feet and the wave of sitting: hall2.js / hallfill.js (hallClock(t) !== null). From the
//   board going red to the end of `ask`: coming.js (comingClock(t)). In X.held from HELD.rise: takencrowd.js. The film's own reflection capture. Everything else
//   in the hall: here. YIELD: on the first sub-frame that is not ours, every field this file wrote is put back as the film built it (the instance's own loop,
//   offset and speed; its second layer and mix, unless coming.js has just written them; the desk pens' matrices), and nothing is written again until it is ours.
// THE PEN. Each crowd desk has its own pen (deskset.crowd.meshes.pen, one instance a desk: jawhall keeps the mesh, its name and its order). A sitter that holds
//   its pen does not get a second one: that very instance is carried to its hand (crowd.boneMatrix) and laid back, its matrix written here on every sub-frame.
// ROUND TWO (30 Nov, after two watchers had looked at every frame; lab/v11/fix/jawcrowd/README.md, "Round 2"):
//   FIVE WAYS OF WAITING, not three, and no two neighbours in a row sit the same one (E hands at the desk's edge, L hands in its lap with the elbows in, X the right
//     hand on the desk, F forward over its desk, A the left hand on the desk and the trunk to that side; each with its own feet). From behind, the three there were
//     shared one outline (both elbows held out wide): "five copies of one pose" beside the black unit at TIME.
//   TWO ROWS A WAITING FAMILY THAT ARE NOT LOOKS, played over a row of its grid (`special`): hlAim<fam>K IT DUCKS (a black unit passes behind it or beside it: the
//     shoulders up, the back rounded, the head down between them; a head that only nodded could not be seen from behind) and hlAim<fam>S IT STARTS (the shoulders up,
//     the trunk back, the head lifted: at TIME, at his decision, at the red line). And hlAimW1T: the puzzled one's head tipped to one side at its second look.
//   A second layer has ONE use at an instant: the other pitch row of a look, a duck, a start, a change of the way it sits, the tip. Whenever it is not the other pitch
//     row, the look's pitch is first brought onto a row (the LOCK) and let go afterwards: no pose is ever a mix of three.
//   (the second builder of round two) A LOOK AFTER A BLACK UNIT goes by the way the unit GOES, which the film says (direction.js directionAt at earlier instants),
//     not by the way it faces: it turns on the spot when it stops. hlAim<fam>B: IT HAS TURNED ITS BODY to what it looks at (the red line; its shoulders point at him).
// Test hooks: ?k={"hallLife":{"off":1}} (the module does nothing); {"demo":"hlWrite"} every sitter plays that entry; {"demo":"grid:W1"} every sitter sweeps
//   that family's grid; {"demo":"ways"} every sitter in its own way of waiting, looking about, ducking and starting in turn; {"ring":1} wave (b) as the ring of
//   three rows only; {"noAway":1} wave (b) without the two before him that go back to their sheets. {"demo":"ways","demoB":1}: its looks to either side with the body turned.
import * as THREE from 'three';
import { DESK, DESKTOP, HALL, CAST, HERO_ROW, heroDesk } from '../world/layout.js';
import { X, EDL, T, hallClock, interludeAt } from './story.js';
import { clamp, lerp, hash1 } from './util.js';
import { comingClock } from './comingplan.js';
import { HELD } from './taken.js';
import { takenCrowdTimes, riseGo, riseGoOf, riseT0 } from './takencrowd.js';      // v11 crowd3: (RISE: the wave of getting up, as takencrowd.js plays it now)
import { shotAt, SHOTS } from './shots.js';
import { CHT } from './choicetime.js';
import { Sheet } from '../props/handwriting.js';
// (the ONE place the count is read: jawhall's module; until it is merged, the stub of the same name in this tree)
import { doneFilmOfInstance } from './hallcount.js';      // v11 owner21 director: (jawhall2's real hallcount.js keys deskDoneFilm by the DESK's index; this file asks by crowd INSTANCE, as jawcrowd's stub did: with the wrong key some came back Infinity and the scheduler's `while (t < tDown)` never ended: the page hung at 'crowd')
const deskDoneFilm = i => { const v = doneFilmOfInstance(i); return Number.isFinite(v) ? v : 222; };
// (where the film has a black unit at ANOTHER instant: direction.js "the direction of any actor at any page time"; a question, nothing is posed)
import { directionAt } from './direction.js';
import { REMAIN } from './remain.js';      // v11 owner21 jawcrowd2: the scene the waves are aimed at now (rs_up, rs_eye, rs_him)

const DEG = Math.PI / 180, SEAT_Z = DESK.seatZ, DESK_Y = DESK.height, TELE = HALL.telescreen.center;
const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, sms = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const win = (t, a, b, fi, fo = fi) => sms((t - a) / fi) * (1 - sms((t - (b - fo)) / fo));
/** The rotation whose first column is a and whose second is b made square to a. */
const frameQ = (a, b) => { const x = a.clone().normalize(), y = b.clone().addScaledVector(x, -b.dot(x)).normalize(), z = new THREE.Vector3().crossVectors(x, y); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
const V = () => new THREE.Vector3(), _v = V(), _w = V(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _s = V(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

// ---- the grid of looks ---------------------------------------------------------------------------------------------------------------------------------------
/** Yaw (degrees, + = to its left) at the first and the last pose of a grid row, poses a row; the rows' pitches (degrees, + = up); the families. */
export const GRID = { y0: -157.5, y1: 157.5, n: 43, pitch: [-40, -22, -5, 10, 28], fams: ['W1', 'W2', 'W3', 'E', 'L', 'X', 'F', 'A'], wait: ['E', 'L', 'X', 'F', 'A'] };
/** Where a family is "at home" (yaw, pitch: a pose of the grid exactly): over its sheet with its pen; at its keys. */
const HOME_W = [-22.5, -40], HOME_E = [0, -22], SCREEN = [0, -24], DONE_AT = [0, 10];
/** How a look's yaw is shared out below the head: the pelvis turns on the seat only for a look over the shoulder, the trunk twists, the head takes the rest. */
const trunkOf = yaw => { const a = Math.abs(yaw), sg = yaw < 0 ? -1 : 1; return { twist: sg * Math.min(50, 0.2 * a + 22 * sm((a - 30) / 90)), hipsYaw: sg * 22 * sm((a - 55) / 75) }; };
const mixAim = (a, b, w) => (w <= 0 ? a : w >= 1 ? b : [a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w]);

// ---- what the bake leaves for the scheduler --------------------------------------------------------------------------------------------------------------------
/** Filled by hallLifeBake: lengths (s), the pen in the hand bone's own frame, when a clip takes or lets go of the pen, the largest reach error (m). */
export const BAKE = { dur: {}, penInHand: new THREE.Matrix4(), pen: { up: [0.95, 1.2], down: [0.56, 0.8] }, penRest: { tip: [-0.36, 0.741, 0.43], dir: [-0.6, 0.034, -0.8] }, reach: 0, reachAt: '', eye: [0, 1.17, 0.2], ms: 0, rows: 0 };

/** The crowd's extra bake entries (film.js: after takenBake's). rig0 = the crowd's source rig; pose = assets/characters/pose.js; kbZ, screenChar = the keyboard's
 *  and the screen's place in a sitter's own space, as the film's own seated loops have them. */
export function hallLifeBake({ rig0, pose, kbZ, screenChar, bake = null, K = {} }) {
  const t00 = performance.now(), rig = rig0, { seatedPose, HAND, mixHand, typingHand, DIM, fingerRadius } = pose, FN = ['thumb', 'index', 'middle', 'ring', 'pinky'];
  const home = () => { rig.root.position.set(0, 0, 0); rig.root.rotation.set(0, 0, 0); rig.root.updateMatrixWorld(true); };
  // ---- THE BOX. crowd.js lays one box round every bone of every baked pose and a sphere round that box, and measures a sitter's distance for its level of detail
  //   to that sphere's CENTRE. The poses baked here reach outside the old box (a pen hand over a sheet that lies 36 cm to a sitter's right): the centre moved, and a
  //   handful of far sitters changed their level of detail in scenes that are not this file's (measured 30 Nov with the scheduler switched off, against the tree
  //   without this file: cm_row 914 pixels of 921600, at most 4 levels of 255; h2_sit_high 203 pixels, at most 10; the vault 2 pixels, through the hall's
  //   reflection). So the box is kept CENTRED WHERE IT WAS: every entry before these (`bake`, film.js's own list) and every one of these is watched as crowd.js
  //   poses it (the wrapped pose functions only look), and one last entry, hlBox, a pose that nobody ever plays, puts two bones without children at the two
  //   corners of the box that has the old centre and holds them all. The sphere is then larger and its centre where it was: no picture of another scene changes.
  const BOX = { old: new THREE.Box3(), all: new THREE.Box3(), mine: false }, _bi = new THREE.Matrix4(), _bp = V();
  const skel = (() => { let m = null; rig.root.traverse(o => { if (!m && o.isSkinnedMesh) m = o; }); return m ? m.skeleton.bones : []; })();
  const seeBox = () => { rig.root.updateMatrixWorld(true); _bi.copy(rig.root.matrixWorld).invert(); for (const b of skel) { _bp.setFromMatrixPosition(b.matrixWorld).applyMatrix4(_bi); BOX.all.expandByPoint(_bp); if (!BOX.mine) BOX.old.expandByPoint(_bp); } };
  if (bake) for (const L of bake) { const p0 = L.pose; L.pose = (t, src) => { const r = p0(t, src); if (r && r.then) return r.then(v => { seeBox(); return v; }); seeBox(); return r; }; }
  const kbTop = DESK_Y + 0.03;
  // ---- the sheet on a crowd desk, in the sitter's own space (it faces +Z; +X is its left): millimetres from the sheet's top left corner -> a point
  const PY = 0.13, pc = Math.cos(PY), ps = Math.sin(PY);
  const sheetPt = (xmm, ymm, lift = 0) => { const lx = xmm / 1000 - 0.074, lz = ymm / 1000 - 0.105; return [-(DESKTOP.paper[0] + lx * pc + lz * ps), DESK_Y + 0.0009 + lift / 1000, SEAT_Z - (DESKTOP.paper[2] - lx * ps + lz * pc)]; };
  // ---- hand placements: { p: the wrist, q: the hand's attitude, pole, fingers } (as src/char/actor.js makes and blends them)
  const place = (side, o, floor = -1e9, zMax = 1e9) => { const q = rig.handQuat(side, o, new THREE.Quaternion()), p = new THREE.Vector3(...o.target).sub(rig.handPoint(side, o.point || 'wrist', V(), o.pointPose || o.fingers).applyQuaternion(q));
    if (floor > -1e8) { let dy = 0, dz = 0; for (const f of FN) { const t = rig.handPoint(side, f + 'Tip', V(), o.fingers).applyQuaternion(q).add(p); dy = Math.max(dy, floor + fingerRadius(f) - t.y); dz = Math.max(dz, t.z + fingerRadius(f) - zMax); }
      const heel = rig.handPoint(side, 'heel', V(), o.fingers).applyQuaternion(q).add(p); dy = Math.max(dy, floor - heel.y); p.y += dy; p.z -= dz; }
    return { p, q, pole: o.pole, fingers: o.fingers }; };
  const mixW = (A, B, w, lift = 0) => { if (w <= 0) return A; if (w >= 1) return B; const p = A.p.clone().lerp(B.p, w); if (lift) p.y += Math.sin(Math.PI * w) * Math.min(lift, 0.3 * A.p.distanceTo(B.p));
    return { p, q: A.q.clone().slerp(B.q, w), pole: [lerp(A.pole[0], B.pole[0], w), lerp(A.pole[1], B.pole[1], w), lerp(A.pole[2], B.pole[2], w)], fingers: mixHand(A.fingers, B.fingers, w) }; };
  const armOf = W => ({ target: W.p.toArray(), point: 'wrist', quat: W.q, pole: W.pole, twist: 0.85, hang: 0 });
  // the hands at the keys (the film's own typing hand), at the desk's edge, in the lap, holding the sheet, lying beside the sheet
  const keyHand = (side, off = [0, 0, 0], press = null) => { const s = side === 'L' ? 1 : -1; return place(side, { target: [s * 0.0525 + off[0], kbTop + 0.006 + DIM.fingerRadius + off[1], kbZ + off[2]], point: 'middleTip', pointPose: HAND.typing, heading: -s * 13, pitch: 24, roll: 8, fingers: typingHand(press || undefined), pole: [s * 0.3, -1, -0.35] }); };
  const edgeOf = side => { const s = side === 'L' ? 1 : -1; return place(side, { target: [s * 0.15, DESK_Y + 0.002, kbZ - 0.125], point: 'heel', heading: -s * 16, pitch: 7, roll: 14, fingers: mixHand(HAND.relaxed, HAND.fist, 0.3), pole: [s * 0.75, -1, -0.3] }, DESK_Y + 0.0006, kbZ - 0.062); };
  const lapOf = side => { const s = side === 'L' ? 1 : -1; return place(side, { target: [s * 0.118, 0.652, 0.185], point: 'palm', heading: -s * 7, pitch: -13, roll: 6, fingers: HAND.relaxed, pole: [s * 0.9, -0.5, -0.7] }); };
  const KEYS = { L: keyHand('L'), R: keyHand('R') }, EDGE = { L: edgeOf('L'), R: edgeOf('R') }, LAP = { L: lapOf('L'), R: lapOf('R') };
  // (round two) in its lap with the ELBOWS IN, back along its sides (lapOf holds them out wide: from behind, hands in a lap and hands at the desk's edge were one
  //  outline); at the desk's edge, close together, the elbows down (F: forward over its desk); the left hand lying on the desk (A: the mirror of X's right)
  const lapIn = side => { const s = side === 'L' ? 1 : -1; return place(side, { target: [s * 0.104, 0.652, 0.2], point: 'palm', heading: -s * 4, pitch: -13, roll: 6, fingers: HAND.relaxed, pole: [s * 0.3, -0.35, -1] }); };
  const edgeIn = side => { const s = side === 'L' ? 1 : -1; return place(side, { target: [s * 0.1, DESK_Y + 0.002, kbZ - 0.125], point: 'heel', heading: -s * 24, pitch: 9, roll: 12, fingers: mixHand(HAND.relaxed, HAND.fist, 0.45), pole: [s * 0.45, -1, -0.55] }, DESK_Y + 0.0006, kbZ - 0.062); };
  const LAPN = { L: lapIn('L'), R: lapIn('R') }, EDGF = { L: edgeIn('L'), R: edgeIn('R') };
  const hp = sheetPt(-112, 250), HOLD = place('L', { target: [hp[0], DESK_Y + 0.002, hp[2]], point: 'heel', heading: -34, pitch: 4, roll: 3, fingers: HAND.rest, pole: [0.8, -1, -0.3] }, DESK_Y + 0.0008);
  const FLAT_R = place('R', { target: [-0.3, DESK_Y + 0.002, 0.295], point: 'heel', heading: 13, pitch: 6, roll: 10, fingers: HAND.rest, pole: [-0.8, -1, -0.3] }, DESK_Y + 0.0008);
  const FLAT_L = place('L', { target: [0.3, DESK_Y + 0.002, 0.3], point: 'heel', heading: -13, pitch: 6, roll: 10, fingers: HAND.rest, pole: [0.8, -1, -0.3] }, DESK_Y + 0.0008);
  // (round two) THE WAYS OF WAITING: how each holds itself looking down at its desk (pitch -22) and looking up; which way it leans; where its feet are (sp: each foot's
  //  distance from the middle, zL / zR: how far before the seat, kn: the knees apart). E's feet are the film's own seated feet; no foot is further forward than those
  //  (the toes would be the furthest thing forward in the whole bake, and THE BOX would grow).
  const LEG0 = { sp: 0.105, zL: 0.47, zR: 0.47, kn: 0.03 }, mixLegs = (A, B, w) => ({ sp: lerp(A.sp, B.sp, w), zL: lerp(A.zL, B.zL, w), zR: lerp(A.zR, B.zR, w), kn: lerp(A.kn, B.kn, w) });
  /* v11 crowd10: (fault hunt r3d, #16: 'uniform grey clones from behind with back numbers' in the shots over the candidates' shoulders, where the hall WAITS)
     THE FIVE WAYS ARE FIVE OUTLINES FROM BEHIND NOW: they differed by a few degrees of lean, which a lens behind them cannot see. L sits right back (lean 10 / 1.5
     was), F is well down over its desk (24 / 15.5), X leans on its right hand: the trunk to that side (2.5 degrees was), that shoulder up, the head tipped; A the
     same on its left (3.6 was). `roll` and `up` (the shoulder of the hand it leans on) fade with the yaw of its look as `side` does: the hall that stares at him
     sits as it sat. K.hallLife is not read in the bake: the old figures stand in this comment. */
  const WAY = { E: { lean: [14, 5], hunch: [0.62, 0.3], side: 0, legs: LEG0 }, L: { lean: [5.5, -1.5], hunch: [0.5, 0.28], side: 0, legs: { sp: 0.088, zL: 0.41, zR: 0.43, kn: 0 } }, X: { lean: [16, 6], hunch: [0.62, 0.3], side: -7, roll: -5, up: { R: 7, L: 0 }, legs: { sp: 0.105, zL: 0.38, zR: 0.47, kn: 0.03 } },
    F: { lean: [28, 19], hunch: [0.8, 0.58], side: 0, legs: { sp: 0.1, zL: 0.36, zR: 0.34, kn: 0.045 } }, A: { lean: [13, 6.5], hunch: [0.6, 0.34], side: 8, roll: 5.5, up: { L: 7, R: 0 }, legs: { sp: 0.11, zL: 0.47, zR: 0.37, kn: 0.02 } } };
  // the pen hand: the pen's tip on a point, held as the four hold theirs (actor.js WRITE); and closed on the pen where it lies (actor.js GRASP)
  const penAt = (tip, o = {}) => { const head = -8 + clamp((Math.atan2(tip[0] + 0.17, tip[2] - 0.08) / DEG + 28) * 0.5, -8, 8) + (o.dh || 0);
    return place('R', { target: tip, point: 'penTip', pointPose: HAND.pen, heading: head, pitch: o.pitch ?? -5, roll: o.roll ?? 45, fingers: HAND.pen, pole: o.pole || [-0.9, -1, -0.2] }); };
  /** Where the pen lies on a crowd desk, about (src/props/deskset.js: on the sheet, 60 to 110 mm across and 90 to 160 mm down it, at 0.3 to 1.2 rad): its tip and
   *  the way its barrel points, in the sitter's own space. The hand goes there to take it and to lay it down; the pen itself is carried from where it really lies. */
  const PEN_TIP = sheetPt(85, 125, 0), pa = 0.75, PEN_DIR = (() => { const dx = Math.cos(pa), dz = Math.sin(pa); return [-(dx * pc + dz * ps), 0.034, -(-dx * ps + dz * pc)]; })();
  // (the hand comes to the lying pen AS IT WRITES: the point of the pen it holds on the lying pen's point, and its fingers open. The pen itself is carried between
  //  the fingers and where it lies by the scheduler, penTo: it swings down out of them about its point and up into them. A hand that went down to the lying pen's
  //  middle with its own pen still steep in it put that pen's point 17 mm through the paper for a third of a second: measured on x_ten_glance, 30 Nov.)
  const graspAt = close => ({ ...penAt([PEN_TIP[0], PEN_TIP[1] + 0.0006, PEN_TIP[2]]), fingers: mixHand(HAND.relaxed, HAND.pen, close) });
  { const l = Math.hypot(...PEN_DIR); BAKE.penRest = { tip: PEN_TIP.slice(), dir: PEN_DIR.map(v => v / l) }; }
  const PEN_HOME = sheetPt(92, 104, 0.5), WR_HOME = penAt(PEN_HOME), DRAWN_R = penAt([-0.275, DESK_Y + 0.04, 0.275], { pitch: 14, roll: 58, pole: [-0.9, -1, -0.45] });

  // ---- a pose: { head: [yaw, pitch] degrees, lean, hunch, twist, hipsYaw, roll (the head's), shrug, L, R } -> the rig
  const lookPt = a => { const cy = Math.cos(a[1] * DEG); return [10 * Math.sin(a[0] * DEG) * cy, 1.2 + 10 * Math.sin(a[1] * DEG), 0.1 + 10 * Math.cos(a[0] * DEG) * cy]; };
  let label = '';
  const apply = S => { home(); rig.reset();
    const P = seatedPose({ keyboardZ: kbZ, monitor: screenChar, look: lookPt(S.head), lookWeight: 1, lean: S.lean, hunch: S.hunch, twist: S.twist || 0, side: S.side || 0, headRoll: S.roll || 0, armL: armOf(S.L), armR: armOf(S.R), fingersL: S.L.fingers, fingersR: S.R.fingers });
    if (S.hipsYaw) P.hips.yaw = S.hipsYaw; if (S.shrug) { P.clavL = { ...P.clavL, up: P.clavL.up + (S.shrug.L ?? S.shrug) }; P.clavR = { ...P.clavR, up: P.clavR.up + (S.shrug.R ?? S.shrug) }; }
    if (S.legs) { const g = S.legs; P.legL = { ...P.legL, foot: [g.sp, 0, g.zL], pole: [g.kn, 0.4, 1] }; P.legR = { ...P.legR, foot: [-g.sp, 0, g.zR], pole: [-g.kn, 0.4, 1] }; }      // (round two: its own feet)
    rig.apply(P); const r = Math.max(rig.diag.reachL || 0, rig.diag.reachR || 0); if (r > BAKE.reach) { BAKE.reach = r; BAKE.reachAt = label; } };
  const eyeNow = () => { const hq = rig.cq(rig.bones.Head, new THREE.Quaternion()); return rig.cp(rig.bones.Head, V()).add(V().set(...DIM.eyeCentreInHead).applyQuaternion(hq)); };
  /** A point (own space) -> the look that faces it from where the eyes are over the sheet. */
  const lookTo = p => { const e = BAKE.eye, dx = p[0] - e[0], dy = p[1] - e[1], dz = p[2] - e[2]; return [Math.atan2(dx, dz) / DEG, Math.atan2(dy, Math.hypot(dx, dz)) / DEG]; };

  // ---- THE GRID: family, yaw, pitch -> a pose
  function aimSpec(fam, yaw, pitch) { const tr = trunkOf(yaw), sg = yaw < 0 ? -1 : 1;
    if (fam[0] === 'W') { const st = +fam[1], away = sm(Math.hypot(yaw - HOME_W[0], 1.3 * (pitch - HOME_W[1])) / 60);      // 0 over its sheet .. 1 turned right away from it
      // the trunk comes up a little as the head leaves the sheet (W1 least; W2 most, and it takes its pen off the paper; W3 between, its left hand comes away, its head tips)
      // (it stays OVER ITS DESK: a head that came right up left the pool of its own lamp and went dark, and a hall that sat up as one to stare was a drill)
      const lean = lerp(25, st === 2 ? 12 : st === 3 ? 16 : 19, away) - 0.12 * Math.max(0, pitch - 5), hunch = lerp(0.8, st === 2 ? 0.44 : st === 3 ? 0.56 : 0.64, away);
      const tip = [PEN_HOME[0] + (st === 2 ? 0.02 * away : 0), PEN_HOME[1] + (st === 2 ? 0.034 : st === 3 ? 0.011 : 0.004) * away, PEN_HOME[2] - (st === 2 ? 0.03 * away : 0)];
      // a look over its right shoulder takes that shoulder back: the pen hand is drawn back to the desk's near edge; over its left, the hand on the sheet lets go
      const R = mixW(penAt(tip, { roll: 45 + (st === 3 ? 16 * away : 0) }), DRAWN_R, sm((-yaw - 50) / 60), 0.02), L = mixW(HOLD, EDGE.L, Math.max(sm((yaw - 25) / 55), st === 3 ? 0.9 * away : 0), 0.025);
      return { head: [yaw, pitch], lean, hunch, ...tr, roll: st === 3 ? 4.5 * away * sg : 0, L, R }; }
    const W = WAY[fam], a = Math.abs(yaw), up = sm((pitch + 22) / 40);      // 0 looking down at its desk .. 1 looking up: it sits up as it looks up
    const lean = lerp(W.lean[0], W.lean[1], up) - 0.1 * Math.max(0, pitch - 10), hunch = lerp(W.hunch[0], W.hunch[1], up);
    // (the hand on the side it turns to gives way: that shoulder goes back)
    const gL = sm((yaw - 62) / 50), gR = sm((-yaw - 62) / 50);
    const L = fam === 'E' ? mixW(EDGE.L, LAP.L, gL, 0.03) : fam === 'F' ? mixW(EDGF.L, LAPN.L, gL, 0.03) : fam === 'A' ? mixW(FLAT_L, LAPN.L, sm((yaw - 52) / 50), 0.03) : fam === 'L' ? LAPN.L : LAP.L;
    const R = fam === 'E' ? mixW(EDGE.R, LAP.R, gR, 0.03) : fam === 'F' ? mixW(EDGF.R, LAPN.R, gR, 0.03) : fam === 'X' ? mixW(FLAT_R, LAP.R, sm((-yaw - 52) / 50), 0.03) : fam === 'L' || fam === 'A' ? LAPN.R : LAP.R;
    // (round two: a look DOWN and to one side takes the trunk with it: it leans to the neighbour whose sheet it looks at. A head alone could not be seen from behind.
    //  Nothing of this in a level look or a look up: the hall that stares at him sits as it sat)
    const tip = sg * 5.5 * sm((a - 25) / 35) * (1 - sm((a - 95) / 40)) * sm((-pitch - 4) / 14);
    const own = 1 - sm(a / 60); return { head: [yaw, pitch], lean, hunch, ...tr, side: W.side * own + tip, legs: W.legs, L, R, ...(W.roll ? { roll: W.roll * own } : {}), ...(W.up ? { shrug: { L: W.up.L * own, R: W.up.R * own } } : {}) /* v11 crowd10 */ }; }
  // (round two) THE TWO ROWS OF A WAITING FAMILY THAT ARE NOT LOOKS, and the tip of a head. Their time axis is a look's yaw, as a row's is.
  //   it DUCKS: the trunk down over its desk, the back rounded, the shoulders up and in, the head down between them (its hands stay where they are);
  //   it STARTS: the shoulders up, the trunk back, the head lifted; the puzzled one's second look: the head tipped to the shoulder it looks over.
  const duckSpec = (fam, yaw) => ({ ...aimSpec(fam, 0.7 * yaw, -22), head: [0.7 * yaw, -40], lean: WAY[fam].lean[0] + 17, hunch: 1, shrug: 11 });
  const startSpec = (fam, yaw) => { const B = aimSpec(fam, yaw, 13); return { ...B, lean: B.lean - 6.5, hunch: Math.max(0.1, B.hunch - 0.2), shrug: 13 }; };
  const tiltSpec = yaw => ({ ...aimSpec('W1', yaw, 3), roll: 15 * (yaw < 0 ? -1 : 1) * sm(Math.abs(yaw) / 40) });      // (15 degrees: 10 could hardly be seen on a helmet of 52 pixels)
  //   IT HAS TURNED ITS BODY to what it looks at (the red line: the whole hall on him, and the one shot that shows it, x_held_rise, is from behind and above: a helmet
  //   that turns is a dark ball there, a pair of shoulders that turns is a bar that points). The trunk and the seat take half and a quarter of the look where a look
  //   alone gives them a fifth and nothing; the hand on the side it turns to has given way as in a look half as far again; its shoulders are a little up and its
  //   trunk a little back: it has started, and it stares.
  const bodySpec = (fam, yaw) => { const a = Math.abs(yaw), sg = yaw < 0 ? -1 : 1, N = aimSpec(fam, yaw, 1), H = aimSpec(fam, clamp(1.5 * yaw, GRID.y0, GRID.y1), 1);
    return { ...N, L: H.L, R: H.R, twist: sg * Math.max(Math.abs(N.twist), Math.min(48, 0.5 * a)), hipsYaw: sg * Math.max(Math.abs(N.hipsYaw), Math.min(24, 0.27 * a)), lean: N.lean - 3.5, hunch: Math.max(0.1, N.hunch - 0.1), shrug: 7 }; };
  // (where its eyes are over its sheet: measured on the pose itself, once)
  label = 'home'; apply(aimSpec('W1', HOME_W[0], HOME_W[1])); BAKE.eye = eyeNow().toArray();
  { rig.setHand('R', HAND.pen); const pl = rig.penLocal('R'); BAKE.penInHand.compose(pl.tip, new THREE.Quaternion().setFromUnitVectors(UP, pl.dir), V().set(1, 1, 1)); }

  // ---- the loops: the test is written
  const track = (build, rest) => { const sh = new Sheet({ unit: '0000', run: 'r0', seed: 5, pxPerMm: 1, fonts: false }); sh.rest = rest; const end = build(sh); return { sh, end, D: Math.ceil((end + 0.95) * 4) / 4 }; };
  // (the pen's tip where the sheet's own ink clock has it; the head on where the hand is working, not on every stroke)
  const penSpec = (K, tl, lean0, hunch0 = 0.8) => { const p = K.sh.pen(tl), tip = sheetPt(p.x, p.y, p.lift + 0.35); let ax = 0, ay = 0; for (let k = -5; k <= 5; k++) { const q = K.sh.pen(tl + k * 0.1 < 0 ? tl + k * 0.1 + K.D : (tl + k * 0.1) % K.D); ax += q.x; ay += q.y; }
    // (the head goes a quarter of the way with the hand: the sheet lies well to its right, and a head turned right round to it showed every lens its ear)
    // (and it LOOKS UP AT THE TASK on its screen between the last stroke of one pass and the first of the next, its pen waiting over the sheet: the test is on the
    //  terminal and the answers on the paper, as it is for the four. Without it a writer's helmet moved 1 to 2 degrees in a shot: measured 30 Nov, x_ten_glance)
    const a = lookTo(sheetPt(ax / 11, ay / 11, 0)), ph = 2 * Math.PI * tl / K.D, up = Math.max(win(tl, K.end + 0.12, K.D + 0.68, 0.42), win(tl + K.D, K.end + 0.12, K.D + 0.68, 0.42)), head = mixAim(mixAim(HOME_W, a, 0.24), SCREEN, up);
    return { head, lean: lean0 + 1.1 * Math.sin(ph) - 4 * up, hunch: hunch0 - 0.08 * up, ...trunkOf(head[0]), L: HOLD, R: penAt(tip) }; };
  // hlWrite: an answer in its box, a line of working, another answer
  const WR = track(sh => { let t = sh.answer(4, 'B', { start: 0.85, speed: 80 }); t = sh.write('3196', { x: 62, y: 96, size: 5, start: t + 0.9, speed: 95 }); t = sh.write('27', { x: 70, y: 104, size: 5, start: t + 0.4, speed: 95 }); return sh.answer(5, 'D', { start: t + 1.05, speed: 80 }); }, { x: 96, y: 100 });
  // hlFigure: a long multiplication worked row by row, a breath before each row (as Kimi's sheet shows one)
  const FG = track(sh => { const o = { size: 5, speed: 85, align: 'right' }; let t = sh.write('4827', { ...o, x: 96, y: 60, start: 0.9 }); t = sh.write('36', { ...o, x: 96, y: 68, start: t + 0.4 }); t = sh.write('x', { ...o, x: 96 - 4 * 2.6, y: 68, start: t + 0.15 });
    t = sh.rule(71, 97.5, 70.6, { start: t + 0.3, speed: 180 }); t = sh.write('28962', { ...o, x: 96, y: 77.5, start: t + 0.9 }); t = sh.write('144810', { ...o, x: 96, y: 85.5, start: t + 0.85 }); t = sh.rule(71, 97.5, 88.1, { start: t + 0.3, speed: 180 }); return sh.write('173772', { ...o, x: 96, y: 95, start: t + 0.95 }); }, { x: 98, y: 78 });
  // hlThink: the pen stopped over the sheet, the head up a little
  const thinkSpec = tl => { const ph = 2 * Math.PI * tl / 6, head = [-11 + 7 * Math.sin(ph), -10 + 3 * Math.sin(2 * ph + 1)]; return { head, lean: 16 + 1.2 * Math.sin(ph + 0.7), hunch: 0.56, ...trunkOf(head[0]), L: HOLD, R: penAt(sheetPt(90 + 2.2 * Math.cos(2 * ph), 108 + 2.2 * Math.sin(2 * ph), 24 + 5 * Math.sin(3 * ph)), { pitch: 3, roll: 50 }) }; };
  // hlKeyin: ten letters copied to the keys, the head going down to the sheet between them
  const KD = 6.4, KLOOK = [[0, 0.5], [2.0, 2.5], [4.05, 4.55]], KK = [[0.95, 'R', 1], [1.25, 'L', 2], [1.6, 'R', 2], [2.95, 'L', 1], [3.25, 'R', 3], [3.62, 'L', 3], [5.0, 'R', 1], [5.3, 'R', 2], [5.62, 'L', 1], [5.98, 'L', 2]].map(([t, hand, finger], i) => ({ t, hand, finger, dx: (hash1(i * 31 + 7) - 0.5) * 0.03, dz: (hash1(i * 31 + 8) - 0.5) * 0.03 }));
  const keyinSpec = tl => { let w = 0; for (const [a, b] of KLOOK) for (const sh of [-KD, 0, KD]) w = Math.max(w, win(tl + sh, a - 0.3, b + 0.3, 0.3)); const pL = [0, 0, 0, 0, 0], pR = [0, 0, 0, 0, 0], hL = [0, 0, 0], hR = [0, 0, 0];
    for (const k of KK) for (const sh of [-KD, 0, KD]) { const dt = tl - (k.t + sh); if (Math.abs(dt) > 0.3) continue; const e = dt < 0 ? Math.max(0, 1 + dt / 0.06) : Math.max(0, 1 - dt / 0.1), g = Math.exp(-dt * dt / 0.02), P = k.hand === 'L' ? pL : pR, Hh = k.hand === 'L' ? hL : hR; P[k.finger] = Math.max(P[k.finger], e * e * (3 - 2 * e)); Hh[0] += k.dx * g; Hh[2] += k.dz * g; }
    const head = mixAim(SCREEN, HOME_W, w); return { head, lean: 21 + 1.5 * w, hunch: 0.72, ...trunkOf(head[0]), L: keyHand('L', hL, pL), R: keyHand('R', hR, pR) }; };

  // ---- the clips
  const mixS = (A, B, w) => ({ head: mixAim(A.head, B.head, w), lean: lerp(A.lean, B.lean, w), hunch: lerp(A.hunch, B.hunch, w) });
  const K0 = () => ({ head: SCREEN, lean: 21, hunch: 0.72, ...trunkOf(0), L: KEYS.L, R: KEYS.R }), WH = () => aimSpec('W1', HOME_W[0], HOME_W[1]);
  // hlPenUp: from its keys: the left hand to the sheet, the right to the pen, the pen up and over to where it writes, the head down to it (ends in the grid's home)
  const penUpSpec = t => { if (t >= 1.72) return WH(); const A = K0(), B = WH(), u = sms((t - 0.1) / 0.85), tr = mixS(A, B, sm((t - 0.15) / 1.25)), head = mixAim(A.head, B.head, u);
    const R = t < 1.05 ? mixW(KEYS.R, graspAt(sm((t - 0.82) / 0.22)), sms((t - 0.28) / 0.66), 0.035) : mixW(graspAt(1), WR_HOME, sms((t - 1.05) / 0.62), 0.03);
    return { ...tr, head, ...trunkOf(head[0]), L: mixW(KEYS.L, HOLD, sms((t - 0.14) / 0.72), 0.03), R }; };
  // hlPenDown: the pen laid where it lies, the hands back to the keys (ends in hlKeyin's first pose)
  const penDownSpec = t => { if (t >= 1.52) return keyinSpec(0); const A = WH(), B = keyinSpec(0), tr = mixS(A, B, sm((t - 0.3) / 1.1));
    const R = t < 0.86 ? mixW(WR_HOME, graspAt(1 - sm((t - 0.7) / 0.16)), sms((t - 0.1) / 0.55), 0.03) : mixW(graspAt(0), KEYS.R, sms((t - 0.86) / 0.62), 0.035);
    return { ...tr, head: A.head, ...trunkOf(A.head[0]), L: mixW(HOLD, KEYS.L, sms((t - 0.42) / 0.78), 0.03), R }; };
  // hlDone<family>: the hands leave the keys, it sits up, its head comes up to the board (ends in that family's grid, at DONE_AT)
  const doneSpec = (fam, t) => { const Z = aimSpec(fam, DONE_AT[0], DONE_AT[1]); if (t >= 2.12) return Z; const A = K0(), tr = mixS(A, Z, sms((t - 0.55) / 1.25)), head = mixAim(A.head, Z.head, sms((t - 0.72) / 1.2));
    const wz = sm((t - 0.6) / 1.2); /* v11 crowd10: (its way's tipped head and raised shoulder come in with its lean) */
    return { ...tr, head, ...trunkOf(head[0]), ...(Z.roll ? { roll: Z.roll * wz } : {}), ...(Z.shrug ? { shrug: { L: Z.shrug.L * wz, R: Z.shrug.R * wz } } : {}), side: (Z.side || 0) * wz, legs: mixLegs(LEG0, Z.legs || LEG0, sms((t - 0.7) / 1.2)), L: mixW(A.L, Z.L, sms((t - 0.52) / 0.9), 0.05), R: mixW(A.R, Z.R, sms((t - 0.32) / 0.85), 0.05) }; };

  // ---- the acts: five clips, each beginning and ending in the grid's home (the other three acts are looks: the scheduler plays them through the grid)
  // hlActNeck: it sits up, lets its head go over to one shoulder and to the other, its shoulders up, and bends to its sheet again
  const neckSpec = t => { const up = win(t, 0.3, 3.5, 0.8, 0.62), roll = 20 * win(t, 1.0, 2.1, 0.5) - 18 * win(t, 2.0, 3.1, 0.5), head = mixAim(HOME_W, [-3 + 0.25 * roll, -4], up);
    return { head, lean: lerp(25, 11.5, up), hunch: lerp(0.8, 0.42, up), ...trunkOf(head[0]), roll, shrug: 4.5 * win(t, 0.9, 3.1, 0.5), L: HOLD, R: penAt([PEN_HOME[0], PEN_HOME[1] + 0.03 * up, PEN_HOME[2] - 0.015 * up]) }; };
  const LAMP_TOUCH = [0.272, 1.098, 0.345];      // v11 owner27 deskfuture2: (the bar's upper face, in the sitter's own space: bulb + 0.05 along the bar + a fingertip's radius over its top; lab/v11/fix/deskfuture2/work/NOTES.md)
  // hlActLamp: its left hand goes forward to the head of its lamp, two fingers on the shade just over its rim, turns it a finger's breadth, and comes back to the
  //   sheet. (The near point of the rim, src/props/deskset.js LAMP_GEO, in the sitter's own space: [0.212, 1.044, 0.350]. The desks' lamps are turned up to 4
  //   degrees each its own way: the fingers stop about a centimetre from where the shade is on average. The hand stays under the shoulder's height and before
  //   the body: in this hall a hand that goes UP is his.)
  const lampHand = place('L', { target: LAMP_TOUCH /* v11 owner27 deskfuture2: (was [0.214, 1.06, 0.343], the old shade's rim: the lamp is a bar now, and the fingers lie on its upper face 5 cm from the middle towards the sitter) */, point: 'indexTip', heading: -8, pitch: 12, roll: 35, fingers: mixHand(HAND.relaxed, HAND.flat, 0.5), pole: [0.9, -1, -0.2] });
  const lampSpec = t => { const go = win(t, 0.3, 3.75, 0.85, 0.8), nud = 0.011 * Math.sin(Math.PI * clamp((t - 1.45) / 0.9)), head = mixAim(HOME_W, [30, -9], win(t, 0.35, 3.6, 0.7)), Lh = { ...lampHand, p: lampHand.p.clone().add(V().set(-nud, 0, 0.3 * nud)) };
    return { head, lean: lerp(25, 19, go), hunch: lerp(0.8, 0.64, go), ...trunkOf(head[0]), L: mixW(HOLD, Lh, go, 0.05), R: penAt([PEN_HOME[0], PEN_HOME[1] + 0.006 * go, PEN_HOME[2]]) }; };
  // hlActRest: the pen laid down where it lies, the hand opened and worked, the pen taken up again
  const restSpec = t => { let R; if (t < 1.1) R = mixW(WR_HOME, graspAt(1 - sm((t - 0.92) / 0.18)), sms((t - 0.3) / 0.6), 0.03);
    else if (t < 2.3) { const fl = win(t, 1.1, 2.3, 0.45), G0 = graspAt(0); R = { ...G0, p: G0.p.clone().add(V().set(0.012 * fl, 0.045 * fl, -0.05 * fl)), fingers: mixHand(G0.fingers, HAND.flat, clamp(0.6 * fl + 0.22 * fl * Math.sin(t * 11))) }; }
    else if (t < 2.95) R = graspAt(sm((t - 2.7) / 0.2)); else R = mixW(graspAt(1), WR_HOME, sms((t - 2.95) / 0.6), 0.03);
    const look = win(t, 0.9, 3.0, 0.5), head = mixAim(HOME_W, [-17, -33], look); return { head, lean: 25 - 2 * look, hunch: 0.8 - 0.05 * look, ...trunkOf(head[0]), L: HOLD, R }; };
  // hlActCount: its left hand under the desk's edge, palm up on its thigh, and the fingers told off one by one
  const cnt = k => { const o = mixHand(HAND.flat, HAND.relaxed, 0.35); ['Index', 'Middle', 'Ring', 'Pinky'].forEach((f, i) => { const c = sm((k - i) / 0.8); o[f] = [o[f][0] + 62 * c, o[f][1] + 70 * c, o[f][2] + 34 * c, o[f][3]]; }); o.Thumb = [10 + 14 * sm(k / 0.8), 12, 14, 12, 10]; return o; };
  const countSpec = t => { const go = win(t, 0.3, 4.05, 0.8, 0.8), k = 4 * clamp((t - 1.25) / 1.5) * (1 - sm((t - 3.0) / 0.35)), head = mixAim(HOME_W, [15, -38], win(t, 0.45, 3.9, 0.7));
    const Lc = place('L', { target: [0.135, 0.668, 0.2], point: 'palm', heading: -16, pitch: 6, roll: 155, fingers: cnt(k), pole: [0.9, -0.5, -0.6] });
    return { head, lean: 25 - 3 * go, hunch: 0.8, ...trunkOf(head[0]), L: mixW(HOLD, Lc, go, 0.035), R: penAt([PEN_HOME[0], PEN_HOME[1] + 0.008 * go, PEN_HOME[2]]) }; };
  // hlActTap: the blunt end of its pen at the side of its helmet, twice (one hand, small: never both hands at its head)
  label = 'tap0'; apply({ head: [-8, -14], lean: 20, hunch: 0.66, ...trunkOf(-8), L: HOLD, R: WR_HOME });
  const TEMPLE = rig.cp(rig.bones.Head, V()).add(V().set(-0.108, 0.088, 0.035).applyQuaternion(rig.cq(rig.bones.Head, new THREE.Quaternion())));
  const capL = (() => { rig.setHand('R', HAND.pen); const pl = rig.penLocal('R'); return pl.tip.clone().addScaledVector(pl.dir, 0.136); })();      // the pen's blunt end in the hand bone's frame
  const tapHand = off => { const T = V().set(TEMPLE.x - off, TEMPLE.y, TEMPLE.z + 0.2 * off), want = V().set(TEMPLE.x - 0.075, TEMPLE.y - 0.15, TEMPLE.z + 0.07), q = frameQ(T.clone().sub(want), V().set(-0.75, 0.1, 0.65)).multiply(frameQ(capL, V().set(0, 1, 0)).invert());
    return { p: T.sub(capL.clone().applyQuaternion(q)), q, pole: [-0.9, -0.9, 0.1], fingers: HAND.pen }; };
  const tapSpec = t => { const go = win(t, 0.3, 3.2, 0.7, 0.75), g = x => Math.max(0, 1 - Math.abs(x) / 0.11) ** 2, off = 0.022 - 0.016 * (g(t - 1.3) + g(t - 1.74)), head = mixAim(HOME_W, [-8, -14], win(t, 0.35, 3.1, 0.7));
    return { head, lean: lerp(25, 20, go), hunch: lerp(0.8, 0.66, go), ...trunkOf(head[0]), L: HOLD, R: mixW(WR_HOME, tapHand(off), go, 0.05) }; };
  const ends = (D, fn) => t => (t <= 0.3 || t >= D - 0.42 ? WH() : fn(t));

  const out = [], put = (name, duration, frames, once, fn) => { BAKE.dur[name] = duration; BAKE.rows += frames; out.push({ name, duration, frames, once, pose: s => { label = name + '@' + (+s).toFixed(2); apply(fn(s)); BOX.mine = true; seeBox(); } }); };
  /* v11 crowd8: MORE WAYS TO WORK (the director: 'two or three more working postures for a seeded third of the hall'): hlWriteLow it writes LEANING IN over its sheet,
     low, its back rounded; hlThinkBack it SITS BACK, its pen lifted, its head up at its screen; hlThinkSide it has TURNED TO ITS NEIGHBOUR'S SCREEN and comes back
     (once a loop); hlThinkChin its HEAD ON ITS LEFT HAND, the elbow down by the desk's edge. Loops; the scheduler gives them to a seeded third (bindHallLife: s.alt). */
  const sideSpec = tl => { const w = win(tl, 0.8, 4.4, 0.7, 0.8), head = mixAim([-11, -10], [-52, -14], w); return { head, lean: 16 - 3 * w, hunch: 0.56 - 0.08 * w, ...trunkOf(head[0]), L: HOLD, R: penAt(sheetPt(90, 108, 26), { pitch: 3, roll: 50 }) }; };
  /* v11 crowd10: (a posture is HELD under a lens now for as long as the shot: measured, a head that moved 2 degrees in 2 s was a figure frozen) more life in the two that are held: its head goes further (3 and 2 degrees was), its pen rocks in its fingers */
  const backSpec = tl => { const ph = 2 * Math.PI * tl / 6, head = [7 * Math.sin(ph), 2 + 4.5 * Math.sin(2 * ph + 1)]; return { head, lean: 5 + 1.6 * Math.sin(ph + 0.7), hunch: 0.3, ...trunkOf(head[0]), L: HOLD, R: penAt(sheetPt(92, 112, 30 + 5 * Math.sin(ph)), { pitch: 6 + 5 * Math.sin(3 * ph), roll: 52 + 12 * Math.sin(3 * ph + 0.5) }) }; };
  /* v11 crowd10: THE HAND IS CUPPED UNDER THE JAW (it was a stack of four knuckles: palm at [0.045, -0.03, 0.085], heading -70, pitch 62, roll 20, half a fist): the palm turned up and in to the jaw, the fingers open along it. Chosen from five on the bench (lab/v11/fix/crowd10/sheets/bench_chin.jpg). */
  const CHIN0 = { o: [0.055, -0.03, 0.085], h: -90, p: 58, r: -20, f: 0, g: 0 };
  label = 'chin0'; apply({ head: [6, -14], lean: 21, hunch: 0.7, ...trunkOf(6), side: 3, L: HOLD, R: WR_HOME });
  const CHIN = (() => { const hq = rig.cq(rig.bones.Head, new THREE.Quaternion()), c = rig.cp(rig.bones.Head, V()).add(V().set(0.045, -0.03, 0.085).applyQuaternion(hq)); /* v11 crowd10: (the bench hook ?k={"chin":{"o":[x,y,z],"h":..,"p":..,"r":..,"f":..,"g":..}}: the palm's place in the head's frame, heading, pitch, roll, fist share, flat share) */ const o = (K && K.chin) || {}, of = o.o || CHIN0.o, g = o.g ?? CHIN0.g, f = o.f ?? CHIN0.f;
    c.copy(rig.cp(rig.bones.Head, V()).add(V().set(of[0], of[1], of[2]).applyQuaternion(hq))); return place('L', { target: [c.x, c.y, c.z], point: 'palm', heading: o.h ?? CHIN0.h, pitch: o.p ?? CHIN0.p, roll: o.r ?? CHIN0.r, fingers: g > 0 ? mixHand(HAND.relaxed, HAND.flat, g) : mixHand(HAND.relaxed, HAND.fist, f), pole: [0.5, -1, 0.35] }); })();
  /* v11 crowd10: (as above) its pen TAPS its sheet, twice a loop (the tip 8 to 24 mm over it), and its head works a little further on its hand (1.5 and 1.2 degrees was) */
  const chinSpec = tl => { const ph = 2 * Math.PI * tl / 6, tap = tl < 3 ? Math.sin(2 * ph) ** 2 : 0; return { head: [6 + 2.4 * Math.sin(ph), -14 + 2.2 * Math.sin(2 * ph + 0.6)], lean: 21 + 0.9 * Math.sin(ph + 1), hunch: 0.7, ...trunkOf(6), side: 3, L: CHIN, R: penAt(sheetPt(90, 108, 8 + 16 * tap), { pitch: 7 * tap, roll: 48 }) }; };
  put('hlWriteLow', WR.D, Math.round(WR.D * 30), false, tl => penSpec(WR, tl, 34, 0.97)); put('hlThinkBack', 6, 72, false, backSpec); put('hlThinkSide', 6, 72, false, sideSpec); put('hlThinkChin', 6, 72, false, chinSpec);
  put('hlWrite', WR.D, Math.round(WR.D * 30), false, tl => penSpec(WR, tl, 25)); put('hlFigure', FG.D, Math.round(FG.D * 30), false, tl => penSpec(FG, tl, 25.5)); put('hlThink', 6, 72, false, thinkSpec); put('hlKeyin', KD, Math.round(KD * 30), false, keyinSpec);
  put('hlPenUp', 1.8, 55, true, penUpSpec); put('hlPenDown', 1.6, 49, true, penDownSpec); for (const f of ['E', 'L', 'X']) put('hlDone' + f, 2.2, 67, true, t => doneSpec(f, t));
  for (const [n, D, fps, fn] of [['Neck', 3.9, 20, neckSpec], ['Lamp', 4.2, 20, lampSpec], ['Rest', 4.0, 24, restSpec], ['Count', 4.4, 24, countSpec], ['Tap', 3.6, 30, tapSpec]]) put('hlAct' + n, D, Math.round(D * fps) + 1, true, ends(D, fn));
  const yawOf = s => GRID.y0 + (GRID.y1 - GRID.y0) * s;
  for (const f of GRID.fams) GRID.pitch.forEach((p, k) => put('hlAim' + f + k, 1, GRID.n, true, s => aimSpec(f, yawOf(s), p)));
  // (round two: the ducking row and the starting row of each way of waiting, the tipped head, and the sitting up of the two new ways)
  for (const f of GRID.wait) { put('hlAim' + f + 'K', 1, GRID.n, true, s => duckSpec(f, yawOf(s))); put('hlAim' + f + 'S', 1, GRID.n, true, s => startSpec(f, yawOf(s))); put('hlAim' + f + 'B', 1, GRID.n, true, s => bodySpec(f, yawOf(s))); }
  /* v11 crowd6: THE HEADS-ONLY GLANCE of one that has turned its BODY to him (the director: 'a new baked row for a heads-only glance, trunk still'): hlAim<way>G: the body row's own pose at the same yaw, and the HEAD ALONE turned back towards its desk (by 55 % of the yaw, 45 degrees at most: the two poses are blended, and a head blended across more than that goes thin) and down. Played over the body row, layers(). */
  for (const f of GRID.wait) put('hlAim' + f + 'G', 1, GRID.n, true, s => { const yw = yawOf(s), B = bodySpec(f, yw), sg = yw < 0 ? -1 : 1; return { ...B, head: [yw - sg * Math.min(0.55 * Math.abs(yw), 45), -24] }; });
  put('hlAimW1T', 1, GRID.n, true, s => tiltSpec(yawOf(s)));
  for (const f of ['F', 'A']) put('hlDone' + f, 2.2, 67, true, t => doneSpec(f, t));
  // hlBox: THE BOX's last entry (see the top of this function). Posed last of all, when every other entry has been seen.
  if (bake && skel.length) { BAKE.rows += 2; out.push({ name: 'hlBox', duration: 1, frames: 2, once: true, pose: () => { label = 'box'; apply(WH()); if (BOX.old.isEmpty()) return;
    const c = BOX.old.getCenter(V()), h = V(); for (const ax of ['x', 'y', 'z']) h[ax] = Math.max(c[ax] - BOX.all.min[ax], BOX.all.max[ax] - c[ax]);
    const leaves = skel.filter(b => !b.children.some(q => q.isBone)); if (leaves.length < 2) return; rig.root.updateMatrixWorld(true);
    const set = (b, pt) => { b.position.copy(pt).applyMatrix4(rig.root.matrixWorld); b.parent.worldToLocal(b.position); };
    set(leaves[0], c.clone().sub(h)); set(leaves[1], c.clone().add(h)); BAKE.box = { oldMin: BOX.old.min.toArray(), oldMax: BOX.old.max.toArray(), allMin: BOX.all.min.toArray(), allMax: BOX.all.max.toArray(), centre: c.toArray(), half: h.toArray() }; } }); }
  BAKE.ms = performance.now() - t00; BAKE.dur.write = WR.D; BAKE.dur.figure = FG.D;
  return out;
}

// ---- the film's clock for a page time ---------------------------------------------------------------------------------------------------------------------------
let SPANS = null;
/** Film time (s) of a page time, for EVERY page time: inside the cut, the film's own; in a stretch trimmed off a scene, carried on from the nearest stretch of
 *  the cut; in the page windows of PAGE_AS, the instant that table gives. */
function filmClock(t, inCut = false) { if (!SPANS) { SPANS = []; let f = 0; for (const [a, b, o] of EDL) { SPANS.push([a, b, f]); if (o && o.panels) for (const p of o.panels) SPANS.push([p, p + (b - a), f]); f += b - a; } }
  let best = null, bd = 1e18; for (const s of SPANS) { if (t >= s[0] - 1e-9 && t < s[1] - 1e-9) return s[2] + (t - s[0]); const d = t < s[0] ? s[0] - t : t - s[1]; if (d < bd) { bd = d; best = s; } }
  return inCut ? null : best[2] + (t - best[0]); }

// ---- the scheduler -------------------------------------------------------------------------------------------------------------------------------------------
/** How the hall answers him: numbers a watcher may want changed. speed: metres a second at which a wave travels from him; ring: metres within which every sitter
 *  turns to him when he stands; far: metres at which the last ones lift their heads; hand: how many look at his raised hand; ringOnly: THE DIRECTOR'S CHOICE for
 *  `stand_wide`: false = the hall turns (within `all` metres every sitter, beyond it a falling share), true = only the ring of three rows turns and of those
 *  behind him further off a share lifts its head (both are in lab/v11/fix/jawcrowd/video/stand_wide_both.mp4). */
// v11 owner21 jawcrowd2: remain: metres a second of the wave when he rises (speed, 9, is the other waves'); puzzled: null = found, or [row, side, seat from the aisle]
export const WAVES = { stare: [[14, -1, 0, 0.0, 1.15], [13, 1, 2, 0.35, 0.5], [16, -1, 2, 0.6, 0.85]] /* v11 crowd6 / crowd7: seats (row, side, seat from the aisle, seconds after the first, seconds LATE to the Eye) that turn to him early and go to the Eye late when the hall goes red: three of them at three times (one unit turned to him through four shots read as a fault); the first is rs_low's left foreground unit, in profile to that lens for the shot's first half */, speed: 9, remain: 16, puzzled: null, ring: 7.6, all: 12.5, far: 34, hand: 8, ringOnly: false, lookAway: true, ...((globalThis.__hallLife && globalThis.__hallLife.waves) || {}) };
/** (round two) How often a waiting sitter changes the way it sits (seconds between: least, and the seeded most on top of it), and how much each way is chosen. */
export const WAYS = { gap: [16, 46], share: { E: 0.26, L: 0.22, X: 0.14, F: 0.2, A: 0.18 },
  // (the row before the four, the five the black unit walks behind at TIME with the lens on their backs for five seconds, ch_t_track: [row, side, seat from the aisle,
  //  way]. Five backs, five ways, from the instant each has done; they do not change theirs)
  pins: [[16, 1, 0, 'E'], [16, 1, 1, 'X'], [16, 1, 2, 'L'], [16, 1, 3, 'A'], [16, 1, 4, 'F']] };
/** (round two) Acts placed BY THE SHOT TABLE: in a shot where the hall is sharp and large and would otherwise be a held picture, these sitters (row, side, seat from
 *  the aisle) change the way they sit or lean to a neighbour's sheet and back, at these seconds into the shot. Found by looking at who is in the picture. */
export const SPOTS = [
  // g11_look (he looks over his shoulder; half the picture is the rows before him, sharp, from behind; the nearest is caught looking and turns back in the first ten
  //   frames): the second of the row before him leans to its neighbour's sheet and back; one in the next row sits forward over its desk
  { shot: 'g11_look', acts: [{ at: [16, 1, 1], t: 0.7, kind: 'lean', len: 1.9, yaw: -58 }, { at: [17, 1, 1], t: 1.1, to: 'F', T: 1.15 }] },
  // x_held_glass (the black unit reads his glass; behind it three rows turned round on him, sharp): one takes its hands off the desk into its lap; one looks down
  //   at its neighbour's desk, the one on the side it is turned to, and back at him
  { shot: 'x_held_glass', acts: [{ at: [17, 1, 1], t: 0.6, to: 'L', T: 1.2 }, { at: [17, 1, 3], t: 0.95, kind: 'lean', len: 1.5, yaw: 62 }] },
];

/** Bind the scheduler to the built crowd (film.js: directly after H2M.cueCrowd). desks = the crowd's desks in instance order. */
/* v11 crowd10: HOW THE SEATS ABOUT THE CANDIDATES WORK (rows 13, 14, 16, 17), chosen seat by seat against the lenses that see them large (lab/v11/fix/crowd10/
   tools/seatprobe.js: where each head stands in each of those pictures, how large, whether the lens sees its face, how far from a principal's head).
   'row,side,seat from the aisle': [the way, [from, to] ...]: the way: 1 it writes LOW over its sheet (all the time it writes), 2 it SITS BACK to think,
   3 it has TURNED to its neighbour's screen, 4 its HEAD ON ITS HAND; [from, to]: the hall clock (film seconds) it is in that posture.
   The rules: rows 13 and 14 FACE the lenses of scene 10 (x_ten_*): there only 1 and 4, both with the head down (no lit eyes turned to the lens), 4 only on a seat
   that stands well away from a principal's head in every one of those pictures; 2 only where the lens sees a profile. Rows 16 and 17 are seen from behind
   (g9_third, g11_look): all four ways; none on a seat that stands beside a principal's head in g11_look. Every time begins and ends while the lenses of its
   scene are on other seats (in scene 10: x_ten_see / _ans / _sheet / _her / x_ten2_sheet / _catch for the seats across the aisle, the others for the seats
   behind the three), so no lens sees the move: it sees a posture HELD, and the hall's small life in it. The waiting hall is not touched by this table. */
const SEAT_WORK = {
  '16,1,0': [2, [112.6, 121.4]], '16,1,1': [4, [113.4, 122.0], [145.4, 152.6]], '16,1,2': [1], '17,1,0': [1], '17,1,1': [3, [115.3, 120.1]], '17,1,4': [2, [145.2, 153.0]],
  '17,-1,2': [4, [113.0, 121.2]], '16,-1,1': [1], '16,-1,3': [2, [79.9, 86.4]], '16,-1,5': [1], '17,-1,3': [1], '17,-1,6': [2, [80.1, 86.2]],
  '14,-1,0': [1], '14,-1,4': [4, [80.4, 86.7]], '14,-1,5': [1], '13,-1,3': [4, [74.4, 80.5], [86.6, 92.9]], '13,-1,4': [1],
  '14,1,2': [4, [77.9, 94.4]], '14,1,3': [1], '14,1,6': [1], '13,1,3': [2, [77.9, 82.6], [89.4, 94.4]], '13,1,4': [1], '13,1,0': [1] };

/* v11 crowd10: how a seat READS at BEGIN, before it takes its pen up (rows 16 and 17 only: g6_third sees them from behind at 4 to 9 m): 2 sat back, 4 its head on its hand. */
const SEAT_READ = { '16,1,0': 4, '16,1,1': 2, '17,1,1': 2, '17,-1,0': 4, '17,1,2': 4, '16,-1,0': 2 };
export function bindHallLife(F, crowd, desks, { deskset } = {}) {
  const K = (F.K && F.K.hallLife) || {}, N = desks.length, L = name => crowd.loops.findIndex(l => l.name === name), has = L('hlWrite') >= 0;
  const life = { on: has && !K.off, mine: false, bake: BAKE }; F.hallLife = life; if (!life.on) return life;
  const I = { writeLow: L('hlWriteLow'), thinkBack: L('hlThinkBack'), thinkSide: L('hlThinkSide'), thinkChin: L('hlThinkChin') /* v11 crowd8 */, read: L('read'), write: L('hlWrite'), figure: L('hlFigure'), think: L('hlThink'), keyin: L('hlKeyin'), up: L('hlPenUp'), down: L('hlPenDown'), done: { E: L('hlDoneE'), L: L('hlDoneL'), X: L('hlDoneX') }, aim: {}, act: { neck: L('hlActNeck'), lamp: L('hlActLamp'), rest: L('hlActRest'), count: L('hlActCount'), tap: L('hlActTap') } };
  for (const f of GRID.fams) I.aim[f] = GRID.pitch.map((p, k) => L('hlAim' + f + k));
  I.duck = {}; I.start = {}; I.body = {}; for (const f of GRID.wait) { I.duck[f] = L('hlAim' + f + 'K'); I.start[f] = L('hlAim' + f + 'S'); I.body[f] = L('hlAim' + f + 'B'); (I.glance ||= {})[f] = L('hlAim' + f + 'G') /* v11 crowd6 */; I.done[f] = L('hlDone' + f); } I.tilt = L('hlAimW1T');
  const D = BAKE.dur, inst = crowd.instances, own = inst.map(o => ({ loop: o.loop, offset: o.offset, speed: o.speed, loop2: o.loop2, offset2: o.offset2, speed2: o.speed2, mix: o.mix }));
  const HIM = heroDesk(CAST[0]), HX = HIM.x, HZ = HIM.z + SEAT_Z, seatOf = id => { const c = CAST.find(q => q.id === id), p = heroDesk(c); return [p.x, 1.25, p.z + SEAT_Z - 0.1]; };

  // ---- the film's instants -----------------------------------------------------------------------------------------------------------------------------
  const first = (() => { let f = 0; for (const [a, b] of EDL) { if (X.g6 && a >= X.g6.a - 1e-6 && a < X.g6.b) return f; f += b - a; } return 96.9; })();      // the first frame of the test in the cut
  // v11 owner21 jawcrowd2: the scenes of his hand (X.hand), of his standing (T.silent) and of THE COMING (X.cmBoard) are out of the cut list; what the film has is REMAIN SEATED
  //   (remain.js: his arm goes up and he rises in one movement, the Eye comes round on him, the hall goes red, he sits). RS: its instants in film seconds, or null
  //   when the scene is not in the cut (then the hall has no wave before TIME). It was: fHand = filmClock(X.hand.a), fStand = filmClock(T.silent).
  const fTime = filmClock(X.ch_time.a), fHeld = filmClock(X.held.a), fAfterTime = filmClock(X.ch_time.b - 1 / 48);
  const RS = (() => { const x = X.remain; if (!x || filmClock(x.a + REMAIN.up, true) === null) return null; const f0 = filmClock(x.a + REMAIN.up) - REMAIN.up;
    return { f0, rise: f0 + REMAIN.rise[0], up: f0 + REMAIN.up, red: f0 + REMAIN.red[0], cut: f0 + REMAIN.cut, drop: f0 + REMAIN.drop, sit: [f0 + REMAIN.sit[0], f0 + REMAIN.sit[1]], end: f0 + REMAIN.end }; })();
  /** Page windows that are not in this tree's cut and must show a given instant of the film: the scene of the two hands, old (page 2920) and as `jawtouch` will
   *  build it (page 3830 to 3859): the hall of the instant after TIME, and from there a second of the scene is a second of the hall (it is not a photograph).
   *  Once such a window is in the cut it has the film's own time and this table is not asked. */
  const PAGE_AS = [[2920, 2929, fAfterTime], [3830, 3860, fAfterTime]];
  const clockOf = ts => { const f = filmClock(ts, true); if (f !== null) return f; for (const [a, b, f0] of PAGE_AS) if (ts >= a && ts < b) return f0 + (ts - a); return filmClock(ts); };

  // ---- every sitter: where it is, its seeds, its own test ---------------------------------------------------------------------------------------------------
  const S = desks.map((d, i) => { const o = inst[i], x = o.position[0], z = o.position[2], a = o.rotationY, h = k => hash1(d.index * 97 + k), dx = x - HX, dz = z - HZ, dist = Math.hypot(dx, dz);
    const s = { i, d, x, z, c: Math.cos(a), s: Math.sin(a), h, dist, done: deskDoneFilm(i), rate: 0.88 + 0.24 * h(1), famW: 'W1', famZ: h(3) < 0.45 ? 'E' : h(3) < 0.8 ? 'L' : 'X', exc: [], bouts: [] };
    // its own test: it reads the task, takes its pen, works, lays the pen down, keys its ten letters, submits (film seconds)
    const tB = first - 1.2 + 0.4 * h(4), Tt = s.done - tB, key = clamp(0.28 * Tt, 2.6, 6.4 + 3 * h(5)); s.tB = tB;
    if (Tt >= 14) { s.tUp = tB + clamp(0.1 * Tt, 2.5, 7 + 3 * h(6)); s.tWork = s.tUp + D.hlPenUp; s.tKey = s.done - key; s.tDown = s.tKey - D.hlPenDown; s.pen = s.tDown - s.tWork >= 3; }
    if (!s.pen) { s.tUp = s.tWork = s.tDown = s.tKey = Math.min(s.done - 0.4, tB + Math.max(0.5, Tt - key)); }      // (no time for a pen: it reads, and keys what it knows)
    s.tWait = s.done - 0.3 + D.hlDoneE; return s; });
  // (a look at a point of the world from sitter s: [yaw, pitch] in its own space. side: which shoulder it looks over at something behind it)
  const aimAt = (s, px, py, pz, side = 0) => { const dx = px - s.x, dy = py - 1.2, dz = pz - s.z, cx = dx * s.c - dz * s.s, cz = dx * s.s + dz * s.c; let yaw = Math.atan2(cx, cz) / DEG; if (side > 0 && yaw < -100) yaw += 360; else if (side < 0 && yaw > 100) yaw -= 360;
    return [clamp(yaw, -150, 150), clamp(Math.atan2(dy, Math.hypot(cx, cz)) / DEG, -40, 28)]; };
  // (which shoulder it looks over at him when he is behind it: the one he is on; straight behind it, the one towards the aisle. A sitter faces -Z: its left is -X)
  for (const s of S) { const d = s.d, dx = HX - s.x, dz = HZ - s.z, raw = Math.atan2(dx * s.c - dz * s.s, dx * s.s + dz * s.c) / DEG; s.side = Math.abs(raw) > 168 ? s.d.side : raw >= 0 ? 1 : -1; s.board = aimAt(s, TELE[0], TELE[1] - 1.2, TELE[2]); s.front = s.z < HZ - 0.6;
    // (round two: where on the board ITS eyes rest, a little its own way; the pitch row its start at TIME is made on; how far its look goes with his face when he
    //  turns it: 2 to 4 degrees; how much of its look a black unit that stands over him takes)
    s.boardAt = [s.board[0] + (s.h(84) - 0.5) * 9, s.board[1] + (s.h(85) - 0.5) * 5]; s.rowT = s.board[1] > 19 ? 4 : 3; s.gz = Math.min(0.3, 0.06 * s.dist) * (0.4 + 0.6 * s.h(91)); s.at0 = 0.25 + 0.6 * s.h(94);
    // (how it holds itself when it looks away from its sheet: those before him, who must look behind them, mostly stay low; those behind him may sit up to see)
    const r = s.h(2); s.famW = s.front ? (r < 0.55 ? 'W1' : r < 0.9 ? 'W3' : 'W2') : r < 0.34 ? 'W1' : r < 0.74 ? 'W2' : 'W3';
    // (a head that has far to go takes longer over it: k = how much longer than a look of 45 degrees)
    s.yawHim = Math.abs(aimAt(s, HX, 1.3, HZ, s.side)[0]); s.slow = a => 0.75 + 0.5 * Math.min(150, a) / 90;
    // (after TIME the order is his: who watches him, and how far round. Those within the ring; behind him, a falling share; before him, a few, over a shoulder)
    const w = s.h(33); s.watch = s.dist <= WAVES.ring ? (s.front ? 0.62 : 1) : s.dist <= 14 ? (s.front ? (w < 0.2 ? 0.5 : 0) : w < 0.7 ? 1 : 0) : s.front ? 0 : w < 0.35 ? 1 : 0;
    // (when it gets up at LEAVE THE HALL, scene seconds of X.held: src/film/takencrowd.js plan() has this sum and keeps it to itself. It only says when a head
    //  begins to come back to the front; the hand-over itself goes by the crowd's own cue clock: apply())
    s.up = riseGoOf(crowd, s.i) ?? riseGo(d) /* v11 crowd4: (takencrowd.js's own sum); v11 crowd6: (its plan's own number) */; }
  // (round two) THE WAY EACH WAITS: no two neighbours in a row the same, nor a sitter the same as the one behind it (the desks come row by row, each half row from the
  //  aisle outwards: the neighbour nearer the aisle and the one in the row behind have theirs already). A seeded choice among what is left, by WAYS.share.
  const seatKey = (r, side, j) => r * 100 + (side > 0 ? 50 : 0) + j, seat = new Map(); S.forEach(s => seat.set(seatKey(s.d.r, s.d.side, s.d.j), s));
  const pickWay = (s, n, ban) => { let tot = 0; for (const w of GRID.wait) if (!ban.includes(w)) tot += WAYS.share[w]; let r = hash1(s.d.index * 577 + n * 131 + 17) * tot; for (const w of GRID.wait) { if (ban.includes(w)) continue; r -= WAYS.share[w]; if (r <= 0) return w; } return GRID.wait.find(w => !ban.includes(w)); };
  const nbL = s => seat.get(seatKey(s.d.r, s.d.side, s.d.j - 1)), nbR = s => seat.get(seatKey(s.d.r, s.d.side, s.d.j + 1));
  { const got = new Map(); for (const [r, side, j, w] of WAYS.pins) { const s = seat.get(seatKey(r, side, j)); if (s) { got.set(s.i, w); s.pin = true; } }
    for (const s of S) { if (!s.pin) { const l = nbL(s), b = seat.get(seatKey(s.d.r - 1, s.d.side, s.d.j)), fr = seat.get(seatKey(s.d.r + 1, s.d.side, s.d.j)); got.set(s.i, pickWay(s, 0, [l ? got.get(l.i) : '', b ? got.get(b.i) : '', fr && fr.pin ? got.get(fr.i) : ''])); } s.famZ = got.get(s.i); s.ways = []; } }
  /** What a sitter is at, by its own test, at film time t (the clips with the fades either side of them). */
  const stateAt = (s, t) => (t >= s.tWait ? 'wait' : t >= s.done - 0.8 ? 'done' : t >= s.tKey + 0.1 ? 'key' : !s.pen ? 'read' : t >= s.tDown - 0.5 ? 'down' : t >= s.tWork + 0.7 ? 'work' : t >= s.tUp - 0.1 ? 'up' : 'read');
  // v11 owner21 jawcrowd2: (fRed, the board going red at THE COMING, is gone with that scene)

  // ---- THE WAVES, as times a sitter joins them (film seconds) ---------------------------------------------------------------------------------------------
  // v11 owner21 jawcrowd2: THE WAVES (a) HIS HAND and (b) HE STANDS are ONE now, as the film is (the owner: "He should just raise his arm and stand up together at the
  //   same time, and [the Eye] should just look at him, red"), in three beats, every one a time of the scene `remain`:
  //   1. HE RISES. Heads come to him, outward from him at WAVES.remain metres a second (it is at the lens of rs_eye, 20 m behind him, before the hall goes red): within
  //      WAVES.ring every sitter, to WAVES.all nearly all, beyond it a falling share. One beside him is first and PUZZLED: its head tips to the shoulder it looks over
  //      ("What? Why is everyone else an NPC, bros?").
  //   2. THE HALL GOES RED. Every head in the hall goes to THE EYE, the rows nearest the board first; whoever sits and waits STARTS (shoulders up, trunk back).
  //   3. "It sees no help." Under the stare they go back to their sheets, each in its own time, the far hall first (from before his eyes fall), the ring round him last,
  //      as he lets himself down: when he is seated and the red dies, he is alone among 444 bent heads. Nobody raises a hand, rises or leans towards him.
  //   A sitter whose own test changes under the look (it is laying its pen down, it submits) does that first or instead: its exc ends before the change, or is not made.
  if (RS) { const ringOnly = K.ring !== undefined ? !!K.ring : !!WAVES.ringOnly, EYE = [TELE[0], TELE[1] + 2.5, TELE[2] + 3.2];      // (the middle of the hologram eye: remain.js EYE_AT)
    // (the puzzled one: WAVES.puzzled = [row, side, seat from the aisle]; or the nearest that works beside him or behind him and must turn its head 38 to 85 degrees
    //  to see him: the tipped head is a row of yaws, and straight ahead it has no side to tip to)
    const pzSeat = WAVES.puzzled ? seat.get(seatKey(...WAVES.puzzled)) : null;
    const pzOne = pzSeat || S.filter(s => !s.front && s.yawHim >= 38 && s.yawHim <= 85 && stateAt(s, RS.rise) === 'work' && stateAt(s, RS.end + 1) === 'work').sort((p, q) => p.dist - q.dist)[0] || null;
    if (pzOne) pzOne.famW = 'W1'; life.puzzled = pzOne ? pzOne.i : -1; life.remain = { n: 0, him: 0, eyeOnly: 0, waiters: 0, late: 0, none: 0 };
    for (const s of S) { const d = s.dist, r = s.h(14), pz = s === pzOne; let amt = 0; if (d <= WAVES.ring) amt = d > 5 && r < 0.22 ? 0.72 : 1; else if (ringOnly) amt = !s.front && r < 0.5 * (1 - (d - WAVES.ring) / (WAVES.far - WAVES.ring)) ? 0.75 : 0; else if (d <= WAVES.all) amt = r < 0.72 ? 1 : 0.62; else amt = r < 0.62 * (1 - (d - WAVES.all) / (WAVES.far - WAVES.all)) ? (s.front ? 0.5 : 0.85) : 0;
      const stq = (WAVES.stare || []).find(q => q[0] === s.d.r && q[1] === s.d.side && q[2] === s.d.j), stare = !!stq;      /* v11 crowd6 */
      if (pz || stare) amt = 1;
      s.eyeAt = (() => { const e = aimAt(s, EYE[0], EYE[1], EYE[2]); return [e[0] + (s.h(86) - 0.5) * 5, Math.min(28, e[1] + (s.h(87) - 0.5) * 3)]; })();
      const rowsBack = DESK.rows - 1 - s.d.r, tEye = RS.red + 0.1 + 0.012 * rowsBack + 0.2 * s.h(17) + (stare ? stq[4] : 0), tHim = stare ? RS.rise + 0.12 + stq[3] : pz ? RS.rise + 0.22 : RS.rise + 0.3 + d / WAVES.remain + 0.22 * s.h(15), himOn = stare || (amt > 0 && tHim < tEye - 0.35);
      const on0 = himOn ? tHim : tEye, yawGo = himOn ? s.yawHim * (s.front ? amt : 1) : Math.abs(s.eyeAt[0] - HOME_W[0]) + 30, turn = (pz ? 0.4 : himOn ? 0.42 + 0.4 * s.h(16) : 0.36 + 0.22 * s.h(16)) * s.slow(yawGo);
      // (from him to the eye: a whip of the head, as at the red line of the results; no step of a head over 20 degrees a frame)
      const eyeT = Math.max(0.3, (0.34 + 0.2 * s.h(19)) * s.slow(himOn ? Math.abs((s.front ? s.yawHim * amt : s.yawHim) - Math.abs(s.eyeAt[0])) : 0) * (himOn && s.front ? 1.7 : 1));
      const off0 = d <= WAVES.ring ? RS.sit[0] + 0.25 + 1.0 * s.h(18) : RS.drop - 0.5 + 1.7 * s.h(18), back = 0.5 + 0.25 * s.h(20);
      s.stand = { on: on0, turn, amt: himOn ? amt : 0, eye: tEye, eyeT, off: off0, back }; life.remain.n++; if (himOn) life.remain.him++; else life.remain.eyeOnly++;
      // (what it is at when the wave reaches it says how it looks: from its sheet, pen in hand; from its keys; one that is in the middle of taking or laying its pen
      //  looks when that is done; one that has done looks from where it waits: waitAim, which reads s.stand)
      let on = on0, st = stateAt(s, on - 0.3); if (st === 'up') { on = Math.max(on, s.tWork + 1.05); st = 'work'; } else if (st === 'down') { on = Math.max(on, s.tKey + 0.45); st = 'key'; } else if (st === 'done' || st === 'wait') { life.remain.waiters++; continue; }
      // (its own test must not change under the look: the exc is over before the state it began in ends)
      const stEnd = st === 'work' ? s.tDown - 0.5 : st === 'key' ? s.done - 0.8 : s.pen ? s.tUp - 0.1 : s.tKey + 0.1, off = Math.min(off0, stEnd - back - 0.45);
      if (off < on + Math.min(turn, 0.5) + 0.25) { life.remain.none++; continue; } if (on > on0 + 1e-6 || off < off0 - 1e-6) life.remain.late++;
      s.exc.push({ kind: 'stand', mode: st === 'work' ? 'W' : 'E', t0: on - 0.3, on, turn, off, back, t1: off + back + 0.4, amt: himOn ? amt : 0, eye: tEye, eyeT, away: true, pz }); } }
  // ---- EACH IN ITS OWN WAY: small acts on a seeded timetable while it works. A mean of 50 s between a sitter's acts; never two neighbours at once; few and
  //      small beside the four (the rows that stand in the focus plane of their close-ups). Three of them are looks (the grid): up at the board; at a neighbour's
  //      sheet and quickly away; over its shoulder at the door.
  { const key = (r, side, j) => r * 100 + (side > 0 ? 50 : 0) + j, at = new Map(); S.forEach(s => at.set(key(s.d.r, s.d.side, s.d.j), s));
    const nbs = s => { const o = []; for (const dr of [-1, 0, 1]) for (const dj of [-1, 0, 1]) { const q = (dr || dj) && at.get(key(s.d.r + dr, s.d.side, s.d.j + dj)); if (q) o.push(q); } return o; };
    for (const s of S) { if (!s.pen) continue; const R = n => hash1(s.d.index * 331 + n * 71 + 9), nearFour = Math.abs(s.d.r - HERO_ROW) <= 2 && Math.abs(s.x - HX) < 9.5; let t = s.tWork + 3 + 44 * R(0), k = 1;
      while (t < s.tDown - 7) { const r = R(k), act = nearFour ? (r < 0.5 ? 'board' : r < 0.8 ? 'peek' : 'rest') : r < 0.2 ? 'board' : r < 0.38 ? 'peek' : r < 0.48 ? 'door' : r < 0.62 ? 'neck' : r < 0.74 ? 'rest' : r < 0.84 ? 'lamp' : r < 0.93 ? 'count' : 'tap', dwell = act === 'board' ? 1.1 + 1.3 * R(k + 100) : act === 'peek' ? 0.4 + 0.45 * R(k + 100) : 0.9 + 0.8 * R(k + 100);
        const sd = R(k + 200) < 0.5 ? -1 : 1, nb = at.get(key(s.d.r, s.d.side, s.d.j + sd)) || at.get(key(s.d.r, s.d.side, s.d.j - sd)), sd2 = nb ? nb.d.j - s.d.j : sd;
        // (a neighbour one seat further from the aisle is on its right on the candidates' side: a sitter faces -Z. The door is behind it: over the shoulder towards the aisle)
        const aim = act === 'board' ? [s.board[0], s.board[1] - (nearFour ? 4 : 0)] : act === 'peek' ? [-sd2 * s.d.side * (48 + 8 * R(k + 300)), -31] : [s.d.side * (126 + 10 * R(k + 300)), 1];
        // (a head that has further to go takes longer over it, as the waves' heads do: the look at a neighbour stays the quick one, eight frames at the least)
        const far = s.slow(Math.hypot(aim[0] - HOME_W[0], aim[1] - HOME_W[1])), turn = (act === 'peek' ? 0.36 : act === 'door' ? 0.56 : 0.5) * far, back = (act === 'peek' ? 0.34 : 0.56) * far;
        const cl = I.act[act], e = cl >= 0 ? { kind: 'clip', mode: 'W', act, clip: cl, t0: t, t1: t + crowd.loops[cl].duration } : { kind: 'look', mode: 'W', act, aim, t0: t, on: t + 0.3, turn, off: t + 0.3 + turn + dwell, back, t1: t + 0.3 + turn + dwell + back + 0.4 };
        // (not over a wave of its own; not while a neighbour acts: then it waits its turn, a second and a half at a time)
        const clash = () => s.exc.some(q => e.t0 < q.t1 + 1.2 && e.t1 > q.t0 - 1.2) || nbs(s).some(q => q.exc.some(w => w.act && e.t0 < w.t1 + 0.4 && e.t1 > w.t0 - 0.4));
        let tries = 0; while (clash() && tries++ < 8) { for (const n of ['t0', 'on', 'off', 't1']) if (e[n] !== undefined) e[n] += 1.5; }
        if (!clash() && e.t1 < s.tDown - 2.5 && (act !== 'peek' || nb)) s.exc.push(e); t = e.t0 + (nearFour ? 46 : 22) + 56 * R(k + 400); k++; } } }
  for (const s of S) s.exc.sort((p, q) => p.t0 - q.t0);
  // ---- what it works at, bout after bout (never a change of loop inside the fade of a wave)
  for (const s of S) { if (!s.pen) continue; let t = s.tWork, k = 0, last = ''; const R = n => hash1(s.d.index * 613 + n * 29 + 1);
    /* v11 crowd8: s.alt: how this one works, if not as the hall does: 1 low over its sheet, 2 sits back to think, 3 turns to its neighbour's screen, 4 its head on its hand: a seeded third of the hall, none of the candidates' rows; such a one thinks oftener and longer. And EVERY bout begins at its own place in its loop (ph): nobody writes in step. */
    /* v11 crowd10: THE ROWS ABOUT THE CANDIDATES (13, 14, 16, 17; row 15 is theirs and stays): the exemption is lifted SEAT BY SEAT (SEAT_WORK, above bindHallLife):
       a seat of the table works in the way written there, and it takes its posture AT THE TIMES written there (hall clock = film seconds), so that a posture is
       entered and left while no lens is on that seat and is HELD while one is; a seat not in the table works as the hall did. Outside its times such a one works
       plainly (it writes, it figures, it thinks the hall's small think). Its small acts that would fall on a posture's time are left out. */
    { const rw = SEAT_READ[s.d.r + ',' + s.d.side + ',' + s.d.j]; s.readWay = rw === 2 ? I.thinkBack : rw === 4 ? I.thinkChin : -1; }
    const own4 = s.d.r >= 13 && s.d.r <= 17, seat = own4 ? SEAT_WORK[s.d.r + ',' + s.d.side + ',' + s.d.j] : null, holds = seat ? seat.slice(1).filter(w => w[0] > s.tWork + 2.0 && w[1] < s.tDown - 1.7) : [];
    if (holds.length) s.exc = s.exc.filter(e => !(e.act && holds.some(w => e.t0 < w[1] + 2 && e.t1 > w[0] - 2)));
    s.alt = own4 ? (seat ? seat[0] : 0) : s.h(120) < 0.6 /* v11 crowd9: (0.36: with it one worker in eight showed a posture at any instant) */ ? 1 + Math.floor(s.h(121) * 3.999) : 0; const tk = own4 ? 0.3 : s.alt >= 2 ? 0.74 : 0.3;      /* v11 crowd9: (0.5: at film 117 s only 17 of the 444 were in one of the four postures at once: measured on the posed page; such a one now thinks three bouts in four, and longer) */
    while (t < s.tDown - 0.1) { const H = holds.find(w => w[1] > t + 0.5), held = !!H && t >= H[0] - 0.01, r = R(k), loop = held ? 'think' : last !== 'think' && k > 0 && r < tk ? 'think' : r < 0.68 || last === 'figure' ? 'write' : 'figure', len = loop === 'think' ? (s.alt >= 2 && !own4 ? 6.5 : 2.6) + (s.alt >= 2 && !own4 ? 5 : 3) * R(k + 50) : loop === 'write' ? 6 + 7 * R(k + 50) : 8 + 7 * R(k + 50);
      { const post = !own4 || held, alt = loop === 'write' && s.alt === 1 && I.writeLow >= 0 ? I.writeLow : post && loop === 'think' && s.alt === 2 && I.thinkBack >= 0 ? I.thinkBack : post && loop === 'think' && s.alt === 3 && I.thinkSide >= 0 ? I.thinkSide : post && loop === 'think' && s.alt === 4 && I.thinkChin >= 0 ? I.thinkChin : -1, Dl = loop === 'think' ? D.hlThink : loop === 'write' ? D.hlWrite : D.hlFigure;
        s.bouts.push({ t, loop: alt >= 0 ? alt : I[loop], D: Dl, ph: held ? 0 : Dl * R(k + 90) }); } let n = held ? H[1] : t + len; if (H && !held) { if (n > H[0] - 3.5) n = H[0]; }
      if (!held && !(H && n === H[0])) for (let pass = 0; pass < 3; pass++) for (const e of s.exc) { if (n > e.t0 - 0.8 && n < e.t0 + 0.5) n = e.t0 + 0.6; if (n > e.t1 - 1.2 && n < e.t1 + 0.2) n = e.t1 + 0.3; }
      if (n > s.tDown - 1.6) n = Infinity; t = n; last = loop; k++; } }

  // ---- (round two) THE WAY IT SITS CHANGES, now and then, while it waits (its hands come off the desk's edge into its lap, it sits forward over its desk ...): an act of
  //      the arms and the trunk, which a lens behind it can see where a head's small looks could not. One at a time among neighbours; none in the seconds of his hand
  //      and of his standing; NONE FROM JUST BEFORE TIME: from there the hall ducks, starts and stares, it does not shuffle (and the second layer is the duck's and the
  //      start's). And the acts placed by the shot table (SPOTS).
  { const ev = [], quiet = t => !!RS && t > RS.f0 - 1.5 && t < RS.end + 1;      // v11 owner21 jawcrowd2: (it was his hand's and his standing's seconds)
    for (const s of S) { if (s.pin) continue; const R = n => hash1(s.d.index * 449 + n * 61 + 23); let t = s.tWait + 5 + 30 * R(0), k = 1; while (t < fTime - 3.2) { if (!quiet(t)) ev.push({ s, t, T: 0.95 + 0.5 * R(k + 40), n: k }); t += WAYS.gap[0] + WAYS.gap[1] * R(k); k++; } }
    for (const sp of SPOTS) { const sh = SHOTS.find(q => q.name === sp.shot), f0 = sh ? filmClock(sh.a, true) : null; if (f0 === null) continue;
      for (const a of sp.acts) { const s = seat.get(seatKey(a.at[0], a.at[1], a.at[2])); if (!s) continue; const t = f0 + a.t;
        if (a.kind === 'lean') (s.leans = s.leans || []).push({ t, len: a.len || 2.3, yaw: a.yaw ?? -s.d.side * 58 }); else if (t > s.tWait + 1.5) ev.push({ s, t, T: a.T || 1.15, n: 900 + ev.length, to: a.to, forced: true }); } }
    ev.sort((p, q) => p.t - q.t || p.s.i - q.s.i); const cur = S.map(s => s.famZ), busy = S.map(() => -1e9);
    for (const e of ev) { const s = e.s, l = nbL(s), r = nbR(s); if (e.t < busy[s.i] + 3 || (!e.forced && ((l && e.t < busy[l.i] + 1.2) || (r && e.t < busy[r.i] + 1.2)))) continue;
      const to = e.to && e.to !== cur[s.i] ? e.to : pickWay(s, e.n, [cur[s.i], l ? cur[l.i] : '', r ? cur[r.i] : '']); if (!to || to === cur[s.i]) continue; s.ways.push({ t: e.t, T: e.T, from: cur[s.i], to }); cur[s.i] = to; busy[s.i] = e.t + e.T; }
    for (const s of S) s.wayEnd = cur[s.i]; }
  /** The way sitter s sits at film time f: WY.a; inside a change, WY.b coming in over it by WY.w; WY.lock: how far its look's pitch is held on the row the change is made on. */
  const WY = { a: 'E', b: '', w: 0, lock: 0 };
  function wayAt(s, f) { WY.a = s.famZ; WY.b = ''; WY.w = 0; WY.lock = 0;
    for (const e of s.ways) { if (f < e.t - 0.3) break; if (f >= e.t + e.T + 0.35) { WY.a = e.to; continue; }
      WY.lock = sm((f - (e.t - 0.3)) / 0.3) * (1 - sm((f - (e.t + e.T)) / 0.35)); if (f >= e.t + e.T) WY.a = e.to; else { WY.a = e.from; if (f > e.t) { WY.b = e.to; WY.w = sms((f - e.t) / e.T); } } break; } }

  // ---- the pens ---------------------------------------------------------------------------------------------------------------------------------------------
  const penIM = deskset && deskset.crowd && deskset.crowd.meshes ? deskset.crowd.meshes.pen : null, RH = Math.max(crowd.boneNames.indexOf('RightHand'), crowd.boneNames.indexOf('mixamorigRightHand'));
  // (while the hall is this file's, a pen that is not in a hand lies where its sitter's hand lays it: BAKE.penRest in the sitter's own space, each a little its own
  //  way. Where deskset.js built it is up to 6 cm from there, each desk differently, and a pen let go slid that far in five frames. It is back there at every YIELD.)
  const pens = penIM && RH >= 0 ? (() => { const m0 = Float32Array.from(penIM.instanceMatrix.array), lp = penIM.geometry.attributes.iLampPos, ld = penIM.geometry.attributes.iLampDir, lp0 = Float32Array.from(lp.array), ld0 = Float32Array.from(ld.array), lampW = [], dirW = [], RP = [], RQ = [], mR = new Float32Array(N * 16), lpR = new Float32Array(N * 3), ldR = new Float32Array(N * 3);
    const T0 = BAKE.penRest.tip, D0 = BAKE.penRest.dir;
    for (let i = 0; i < N; i++) { const s = S[i]; _m.fromArray(m0, i * 16); lampW.push(V().set(lp0[i * 4], lp0[i * 4 + 1], lp0[i * 4 + 2]).applyMatrix4(_m)); dirW.push(V().set(ld0[i * 4], ld0[i * 4 + 1], ld0[i * 4 + 2]).transformDirection(_m));
      // its rest: turned about the point the fingers take it by (30 mm from the tip), moved a few millimetres
      const dl = (s.h(61) - 0.5) * 0.5, cd = Math.cos(dl), sd = Math.sin(dl), dx = D0[0] * cd + D0[2] * sd, dz = -D0[0] * sd + D0[2] * cd, gx = T0[0] + 0.03 * D0[0] + (s.h(62) - 0.5) * 0.012, gz = T0[2] + 0.03 * D0[2] + (s.h(63) - 0.5) * 0.012, tx = gx - 0.03 * dx, tz = gz - 0.03 * dz;
      const p = V().set(s.x + tx * s.c + tz * s.s, T0[1], s.z - tx * s.s + tz * s.c), q = new THREE.Quaternion().setFromUnitVectors(UP, _v.set(dx * s.c + dz * s.s, D0[1], -dx * s.s + dz * s.c).normalize()).multiply(_q.setFromAxisAngle(UP, 1.9));
      RP.push(p); RQ.push(q); _m.compose(p, q, _s.set(1, 1, 1)); _m.toArray(mR, i * 16); _m2.copy(_m).invert(); _v.copy(lampW[i]).applyMatrix4(_m2).toArray(lpR, i * 3); _w.copy(dirW[i]).transformDirection(_m2).toArray(ldR, i * 3); }
    return { m0, lp, ld, lp0, ld0, lampW, dirW, RP, RQ, mR, lpR, ldR, state: new Uint8Array(N), any: false }; })() : null;      // state: 0 as deskset.js built it, 1 at its rest here, 2 in a hand or on its way
  const _hand = new THREE.Matrix4(), _pp = V(), _pq = new THREE.Quaternion();
  /** Carry sitter i's pen: g = 1 in its hand, 0 where it lies, between: on its way (lifted a little off the sheet). */
  function penTo(i, g) { const P = pens, a = penIM.instanceMatrix.array;
    if (g <= 0) { if (P.state[i] !== 1) { for (let k = 0; k < 16; k++) a[i * 16 + k] = P.mR[i * 16 + k]; for (let k = 0; k < 3; k++) { P.lp.array[i * 4 + k] = P.lpR[i * 3 + k]; P.ld.array[i * 4 + k] = P.ldR[i * 3 + k]; } P.state[i] = 1; P.any = true; } return; }
    crowd.boneMatrix(i, RH, 0, _hand); _hand.multiply(BAKE.penInHand).decompose(_pp, _pq, _s);
    if (g < 1) { const e = sms(g); _pp.lerpVectors(P.RP[i], _pp, e); _pp.y += 0.006 * Math.sin(Math.PI * e); _pq.copy(_q.copy(P.RQ[i]).slerp(_pq, e)); }
    _m.compose(_pp, _pq, _s.set(1, 1, 1)); _m.toArray(a, i * 16); _m2.copy(_m).invert(); _v.copy(P.lampW[i]).applyMatrix4(_m2); _w.copy(P.dirW[i]).transformDirection(_m2);
    P.lp.array[i * 4] = _v.x; P.lp.array[i * 4 + 1] = _v.y; P.lp.array[i * 4 + 2] = _v.z; P.ld.array[i * 4] = _w.x; P.ld.array[i * 4 + 1] = _w.y; P.ld.array[i * 4 + 2] = _w.z; P.state[i] = 2; P.any = true; }
  /** Every pen back where deskset.js built it (YIELD). */
  function pensHome() { const P = pens, a = penIM.instanceMatrix.array; for (let i = 0; i < N; i++) if (P.state[i]) { for (let k = 0; k < 16; k++) a[i * 16 + k] = P.m0[i * 16 + k]; for (let k = 0; k < 4; k++) { P.lp.array[i * 4 + k] = P.lp0[i * 4 + k]; P.ld.array[i * 4 + k] = P.ld0[i * 4 + k]; } P.state[i] = 0; P.any = true; } }
  const penFlush = () => { if (pens && pens.any) { penIM.instanceMatrix.needsUpdate = true; pens.lp.needsUpdate = true; pens.ld.needsUpdate = true; pens.any = false; } };

  // ---- a look -> the two layers -------------------------------------------------------------------------------------------------------------------------------
  const Pp = GRID.pitch, out = { loop: 0, offset: 0, speed: 0, loop2: 0, offset2: 0, speed2: 0, mix: 0 };
  const yawU = yaw => clamp((yaw - GRID.y0) / (GRID.y1 - GRID.y0));
  function grid(fam, aim) { const p = clamp(aim[1], Pp[0], Pp[Pp.length - 1]); let k = 0; while (k < Pp.length - 2 && p > Pp[k + 1]) k++; const fr = (p - Pp[k]) / (Pp[k + 1] - Pp[k]), u = yawU(aim[0]), A = I.aim[fam];
    if (k % 2 === 0) { out.loop = A[k]; out.loop2 = A[k + 1]; out.mix = fr; } else { out.loop = A[k + 1]; out.loop2 = A[k]; out.mix = 1 - fr; } out.offset = u; out.offset2 = u; }
  /** One cell of the grid alone on the second layer, over `loop` at `phase` on the first, shown by w (a fade between a loop and a look). The pitch must be a row's. */
  function over(loop, phase, fam, aim, w) { out.loop = loop; out.offset = phase; out.loop2 = I.aim[fam][Pp.indexOf(aim[1])]; out.offset2 = yawU(aim[0]); out.mix = w; }

  // ---- what is looked at (live: the actors have been posed for this sub-frame before the crowd is updated) --------------------------------------------------
  // (round two: which way his face points, for the looks that go with it; and EVERY black unit on the floor, the proctor and in HELD BACK the two guards that come
  //  down the aisle: where it is, which way it goes, where its head is, how far it is WALKING and how far it stands over him. Its place is its posed root's; that it
  //  walks is read off the scenes' own timetables, CHT.time and HELD: a unit that stands, or turns on the spot, ducks nobody)
  const him = { x: HX, y: 1.3, z: HZ - 0.1, fx: 0, fz: -1 }, units = ['overseer', 'overseer2', 'overseer3'].map(id => ({ id, on: false, x: 0, z: 0, fx: 0, fz: 1, tx: 0, tz: 1, str: 1, hx: 0, hy: 1.9, hz: 0, walk: 0, stay: 0, over: 0 }));
  /** Where the film has black unit `id` at page time t (its direction's `place` or `walk`: the root), or null. */
  const placeOf = (id, t) => { try { const d = directionAt(id, t, F), q = d && d.visible !== false ? d.place || d.walk : null; return q && Number.isFinite(q.x) && Number.isFinite(q.z) ? q : null; } catch (e) { return null; } };
  function live(f, ts, x) { const a = F.actors && F.actors.glm54; him.fx = 0; him.fz = -1;
    if (a && a.rig.root.visible) { a.headWorld(_v); him.x = _v.x; him.y = _v.y; him.z = _v.z; const hb = a.rig.bones && a.rig.bones.Head; if (hb) { _w.set(0, 0, 1).transformDirection(hb.matrixWorld); him.fx = _w.x; him.fz = _w.z; } } else { him.x = HX; him.y = 1.3; him.z = HZ - 0.1; }
    const tauT = f - fTime, tauH = x === X.held ? ts - x.a : -1, TM = CHT.time;
    for (const u of units) { const o = F.actors && F.actors[u.id]; u.on = !!(o && o.rig.root.visible) && f >= fTime; u.walk = 0; u.stay = 0; u.over = 0; if (!u.on) continue;
      const r = o.rig.root; _w.set(0, 0, 1).applyQuaternion(r.quaternion); u.x = r.position.x; u.z = r.position.z; u.fx = _w.x; u.fz = _w.z; o.headWorld(_v); u.hx = _v.x; u.hy = _v.y; u.hz = _v.z;
      // (walk: it is on its way: gone within half a second of its stopping, or its turning on the spot, which swings "ahead of it" through a row, would duck sitters four
      //  metres off; stay: for those it has stopped right behind, the duck lasts until it turns its back or a second and more have gone)
      u.walk = u.id === 'overseer' ? (tauH >= 0 ? Math.max(win(tauH, HELD.round[0] - 0.2, HELD.round[1] + 0.15, 0.35), win(tauH, HELD.out.walk[0] - 0.1, HELD.out.walk[1] + 0.1, 0.35)) : 1 - sm((tauT - (TM.stop - 0.1)) / 0.5)) : tauH >= 0 ? 1 - sm((tauH - (HELD.take + 0.3)) / 0.8) : 1;
      u.stay = u.id === 'overseer' && tauH < 0 ? 1 - sm((tauT - (TM.stop + 0.9)) / 1.3) : u.walk;
      u.over = (1 - sm((Math.hypot(u.x - him.x, u.z - him.z) - 1.7) / 1.0)) * (1 - u.walk);
      // THE WAY IT GOES (u.tx, u.tz), which is not the way it faces: a unit that stops TURNS ON THE SPOT, and "ahead of it", measured along its facing, then swings
      // through the rows (ch_t_track, film 7535: a sitter that was looking after it had its head back at the board in the next frame). Where it was a moment ago is the
      // film's to say; the shortest look back in which it has moved 10 cm gives the way, a longer one comes in smoothly as that one shrinks (it slows down), and what
      // is left when it has stood for five seconds is its facing. Never across the beginning of its scene (another scene may have it somewhere else).
      // (u.str: it goes STRAIGHT: the way of its last quarter second and of the 0.6 s before agree; round a corner the way swings, and nobody looks after it there)
      // v11 owner21 jawcrowd2: (pl: where the film gives the unit no place of its own, it is taken to stand where it is posed now. In the live film ch_t_two directs it
      //  without `place` or `walk` from page 2763.375: the way it had gone fell to its facing in ONE frame and a head that looked after it came round 108 degrees)
      const pl = t => placeOf(u.id, t) || { x: u.x, z: u.z };
      u.tx = u.fx; u.tz = u.fz; u.str = 1; u.way = 0; const p0 = pl(ts), ta = x ? x.a : -1e9;
      if (p0) { let ax = 0, az = 0, rest = 1; const c1 = ts - 0.25 > ta ? pl(ts - 0.25) : null, c2 = ts - 0.85 > ta ? pl(ts - 0.85) : null;
        if (c1 && c2) { const ax1 = p0.x - c1.x, az1 = p0.z - c1.z, ax2 = c1.x - c2.x, az2 = c1.z - c2.z, l1 = Math.hypot(ax1, az1), l2 = Math.hypot(ax2, az2); if (l1 > 1e-4 && l2 > 1e-4) u.str = 1 - sm((l1 - 0.05) / 0.12) * sm((l2 - 0.15) / 0.3) * (1 - sm(((ax1 * ax2 + az1 * az2) / (l1 * l2) - 0.82) / 0.14)); }
        // (u.way: it has been UNDER WAY: half a metre to two metres covered in the last 2.4 s. One that has just set off is not yet looked after, and one that has
        //  stopped is looked after for a second and more yet: a distance of its own walk, no timetable)
        { const c3 = pl(Math.max(ts - 2.4, ta)); u.way = c3 ? sm((Math.hypot(p0.x - c3.x, p0.z - c3.z) - 0.5) / 1.5) : 0; }
        for (const back of [0.25, 0.6, 1.2, 2.4, 4.8]) { const t1 = Math.max(ts - back, ta); if (ts - t1 < 0.04) break; const p1 = pl(t1); if (!p1) break;
          const dx = p0.x - p1.x, dz = p0.z - p1.z, l = Math.hypot(dx, dz); if (l > 3.5 * (ts - t1) + 0.3) break; const g = rest * sm((l - 0.12) / 0.2); if (l > 1e-5) { ax += g * dx / l; az += g * dz / l; } rest -= g; if (rest < 1e-3 || t1 <= ta) break; }
        ax += rest * u.fx; az += rest * u.fz; const l = Math.hypot(ax, az); if (l > 1e-6) { u.tx = ax / l; u.tz = az / l; } } } }
  /** Where a sitter that watches him looks (a point of the world, as a look): his head; a little the way his face points; and when a black unit stands over him, now
   *  him and now it, each sitter in its own time (a wall of faces that all hold one point for three seconds is a photograph). */
  const lookHim = (s, f) => { let px = him.x + him.fx * s.gz, py = him.y, pz = him.z + him.fz * s.gz; const u = units[0];
    if (u.on && u.over > 0) { const k = u.over * s.at0 * sms(0.5 + 0.9 * Math.sin(2 * Math.PI * (f / (4.5 + 3.5 * s.h(92)) + s.h(93)))); px += (u.hx - px) * k; py += (u.hy - py) * k; pz += (u.hz - pz) * k; }
    return aimAt(s, px, py, pz, s.side); };
  /** A BLACK UNIT PASSES sitter s (as posed for this sub-frame): DK.lock and DK.amt, how far it ducks: down in the 45 cm before the unit is A0 metres short of it (nine
   *  frames at the proctor's walk), held until it is P0 metres past, up over the next 90 cm; all of it within 2.9 m of its line, nothing beyond 3.8 m (the next
   *  row but one from a cross aisle sits up and starts with the hall: a quarter of a duck, tried first, only kept its head from the board). DK.fol: how far it then LOOKS AFTER IT, over the shoulder it went by (six in ten do), from half a metre later, each at its own
   *  distance. DK.zone: it is on a unit's way. A front that travels with the unit: every number is a distance along its walk, none a time. */
  const DK = { lock: 0, amt: 0, fol: 0, ux: 0, uz: 0, sd: 1, zone: 0, near: 0 };
  function ducks(s) { DK.lock = 0; DK.amt = 0; DK.fol = 0; DK.zone = 0; DK.near = 0;
    for (const u of units) { if (!u.on) continue; const vx = s.x - u.x, vz = s.z - u.z, dist = Math.hypot(vx, vz); if (dist > 12) continue;
      const ahead = vx * u.tx + vz * u.tz, lat = Math.abs(vx * u.tz - vz * u.tx), A0 = 1.5 + 0.5 * s.h(81), P0 = 1.0 + 0.6 * s.h(82), lLat = 1 - sm((lat - 3.8) / 0.4), go = Math.max(u.walk, u.stay);
      // (near: a unit that is under way is within a few metres of this sitter along its walk, a little wider than where a duck can begin: its second layer is kept
      //  free for the duck; the body it has turned to him at the red line is let go before the duck's lock begins)
      { const nr = (1 - sm((lat - 4.2) / 0.5)) * sm((6.5 - Math.abs(ahead)) / 1.5) * sm(go / 0.85); if (nr > DK.near) DK.near = nr; } if (lLat <= 0) continue;
      // (zone: this sitter is on a unit's way, now or within a few metres: it does not start, the layer is kept for its duck)
      const zone = lLat * sm((6.5 - Math.abs(ahead)) / 1.5); if (zone > DK.zone) DK.zone = zone;
      // (the look after it FIRST: it must not hang on whether this sitter may still duck. Round two's first render: `if (wk <= 0) continue` stood before it, and on
      //  the frame the unit's walk weight reached exactly 0 every sitter more than 3.8 m from it let go of its look in one frame)
      // (and not across its own back: a unit that goes round behind it is let go 35 degrees short of straight behind and taken up again over the other shoulder)
      const bk = 180 - Math.abs(Math.atan2(-vx * s.c + vz * s.s, -vx * s.s - vz * s.c)) / DEG;
      const fol = s.h(36) < 0.62 ? lLat * u.way * sm((-ahead - (P0 + 0.45 + 0.5 * s.h(87))) / 0.9) * (1 - sm((dist - 6.5) / 3.5)) * sm((bk - 10) / 25) * u.str : 0; if (fol > DK.fol) { DK.fol = fol; DK.ux = u.x; DK.uz = u.z; DK.sd = vx * s.c - vz * s.s > 0 ? -1 : 1; }
      const wk = Math.max(u.walk, u.stay * (1 - sm((dist - 2.9) / 0.9))); if (wk <= 0) continue;
      const lock = lLat * sm((A0 + 0.5 - ahead) / 0.45) * (1 - sm((-ahead - (P0 + 0.95)) / 0.4)) * sm(wk / 0.12);
      const amt = (1 - sm((lat - 2.9) / 0.9)) * sm((A0 - ahead) / 0.45) * (1 - sm((-ahead - P0) / 0.9)) * clamp((wk - 0.12) / 0.88) * (0.78 + 0.22 * s.h(83));
      if (lock > DK.lock) DK.lock = lock; if (amt > DK.amt) DK.amt = amt; } }
  const FRIENDS = ['kimi', 'deepseek', 'glm53'].map(seatOf), hold = (HELD.lines || []).slice();

  // ---- the look of a sitter that WAITS (done): where its head is at film time f, scene by scene ------------------------------------------------------------------
  const FRONT = [0, -5]; let riseLeft = Infinity;      // FRONT: a pose of the grid that lies on its first layer alone (the hand-over to the cue, apply()); riseLeft: cue seconds until this sitter's own getting up begins
  function wander(s, f) { const G = 5.5 + 6 * s.h(21), q = (f + G * s.h(22)) / G, k = Math.floor(q);
    const pick = n => { const r = hash1(s.d.index * 7919 + n * 104729 + 3); if (r < 0.34) return s.boardAt; if (r < 0.62) return [4 * (hash1(n * 17 + s.i) - 0.5) * 2, -25]; if (r < 0.74) return [0, -12];
      if (r < 0.87) { const sd = hash1(n * 53 + s.i) < 0.5 ? -1 : 1, nb = S[s.i + sd]; return nb && nb.d.r === s.d.r && nb.d.side === s.d.side && (nb.done > (n + 1) * G - G * s.h(22) || hash1(n * 91 + s.i * 13) < 0.5) ? [-sd * s.d.side * 62, -19] : s.boardAt; }      // (a neighbour that is still at work when this look ENDS: decided once for the whole look. Read off the clock, the look jumped to the board in one frame as the neighbour submitted. Desks run from the aisle outwards and a sitter faces -Z: on the candidates' side the next one out is on its right)
      const a4 = aimAt(s, HX, 1.25, HZ, s.side); return s.front ? [a4[0] * 0.6, a4[1]] : a4; };      // (now and then at the four; one that sits before them looks half round)
    // (from one to the next in 0.7 to 1.3 s for a look of 45 degrees; a head that has further to go takes longer over it)
    const A = pick(k - 1), B = pick(k); return mixAim(A, B, sms((q - k) * G / ((0.7 + 0.6 * s.h(23)) * s.slow(Math.hypot(B[0] - A[0], B[1] - A[1]))))); }
  /** (round two) What a waiting sitter's second layer does when it is not the other pitch row of its look: kind 'K' it ducks, 'S' it starts, 'B' it has turned its body. row: the pitch row its look
   *  is brought onto first (lock 0..1; amt is above 0 only while lock is 1: no pose is a mix of three); amt: how far into the duck or the start. Set by waitAim. */
  const SP = { kind: '', row: 2, lock: 0, amt: 0, gl: 0 };      /* (v11 crowd6: gl = how far into its heads-only glance, for one whose body is turned) */
  /** IT STARTS, dt seconds after its instant: the look comes onto `row` in four frames, the shoulders go up and the trunk back in four more, held two, and it settles in
   *  half a second. amp: how hard; u: 1, or less near a black unit (those it stands over do not start: they duck). A duck has the layer before a start. */
  const startOf = (dt, amp, row, u = 1) => { if (!(dt > 0 && dt < 1.32) || amp <= 0.02 || u <= 0 || SP.lock > 0) return; SP.kind = 'S'; SP.row = row; SP.lock = sms(dt / 0.17) * (1 - sms((dt - 1.0) / 0.3)) * sm(u / 0.15); SP.amt = amp * clamp((u - 0.15) / 0.85) * sm((dt - 0.17) / 0.17) * (1 - sms((dt - 0.42) / 0.56)); };
  function waitAim(s, f, ts, x) { let a = wander(s, f), wB = 0; SP.kind = ''; SP.row = 2; SP.lock = 0; SP.amt = 0; SP.gl = 0;
    // he stands: of those far off that have done, a share lifts its head to him
    // v11 owner21 jawcrowd2: REMAIN SEATED, for one that waits: to him as he rises (if the wave reached it before the red), to the Eye as the hall goes red, with a START; and away
    //   again in its own time (it was: `f >= s.stand.on && f < fRed`, to him and held until THE COMING took the hall)
    if (s.stand && f >= s.stand.on && f < s.stand.off + s.stand.back) { const q = s.stand, wS = sms((f - q.on) / Math.max(q.turn, 0.52 + 0.14 * s.h(59))) * (1 - sms((f - q.off) / q.back));      // (at least half a second: one that waits may be looking at its neighbour's sheet, 60 degrees off, when the hall goes red)
      if (wS > 0) { let tg = a; if (q.amt > 0) { tg = aimAt(s, him.x + him.fx * s.gz, him.y, him.z + him.fz * s.gz, s.side); if (s.front) tg = [tg[0] * q.amt, tg[1]]; } a = mixAim(a, mixAim(tg, s.eyeAt, sms((f - q.eye) / q.eyeT)), wS); }
      startOf(f - q.eye - 0.14, 0.8 + 0.2 * s.h(58), s.eyeAt[1] > 19 ? 4 : 3); }      // (the start a few frames into the lift: both at once was 28 degrees in a frame)
    if (f >= fTime) { const tau = f - fTime, TM = CHT.time;
      // a black unit on the floor: IT DUCKS as the unit comes by (the layer is the duck's before anything else's), and looks after it when it has gone by (below)
      ducks(s); if (DK.lock > 0) { SP.kind = 'K'; SP.row = 2; SP.lock = DK.lock; SP.amt = DK.amt; }
      // TIME: heads lift to the board, a wave from the front rows back (a row in 0.03 s: it has passed the rows the black unit walks behind before the unit is half
      // way along them), and with the lift EACH STARTS: the shoulders, which a lens behind the hall can see. Not those a unit is near: they duck.
      const rowsBack = DESK.rows - 1 - s.d.r, t0 = TM.strike + 0.1 + 0.03 * rowsBack + 0.25 * s.h(31), wT = sms((tau - t0) / (0.38 + 0.25 * s.h(32))); a = mixAim(a, s.boardAt, wT);
      startOf(tau - t0, 0.8 + 0.2 * s.h(58), s.rowT, 1 - DK.zone);
      // ... the order is his (GLM 5.4 / ENTER YOUR ANSWERS): those near him watch him and the black unit over him, a wave outward from him, each in its own time
      //     (two that sat side by side began on one frame); those before him over a shoulder, and not all the time; the rest of the hall keeps to the board
      if (s.watch > 0) { const wW = sms((tau - (TM.order + 0.5 + s.dist / WAVES.speed + 0.8 * s.h(34))) / ((0.55 + 0.4 * s.h(35)) * s.slow(s.yawHim * s.watch)));
        if (wW > 0) { const tg = lookHim(s, f), now = s.front ? 0.3 + 0.7 * sms((Math.sin(f * 2 * Math.PI / (7 + 5 * s.h(37)) + 6.283 * s.h(38)) + 0.35) / 0.5) : 1; a = mixAim(a, s.front ? [tg[0] * s.watch, tg[1]] : tg, wW * now); } }
      // (and those that keep to the board are not stone: now and then one of them looks from the board to him and back, each in its own time, whole looks only,
      //  the first a few seconds after the order)
      else if (s.h(74) < 0.45) { const G = 12 + 12 * s.h(71), u = (f + G * s.h(72)) % G;
        if (f - u - fTime >= TM.order + 2.5) { const tg = lookHim(s, f), to = s.front ? [tg[0] * 0.5, tg[1]] : tg, k = s.slow(Math.abs(to[0] - s.board[0])); a = mixAim(a, to, win(u, 0.3, 1.5 + 1.4 * s.h(75) + 1.1 * k, 0.55 * k)); } }
      // HIS DECISION ("They're all shocked"): as the three start (choice.js: the cut to them and a tenth of a second), the ring round him starts, outward from him
      startOf(tau - (TM.cut.shock + 0.1 + s.dist / WAVES.speed + 0.25 * s.h(55)), (1 - sm((s.dist - 9.5) / 4)) * (0.75 + 0.25 * s.h(57)), 3);
      // ... and the head comes round to the back of a unit that has gone by (as far as a neck and a trunk go: 150 degrees)
      if (DK.fol > 0) a = mixAim(a, aimAt(s, DK.ux, 1.7, DK.uz, DK.sd), DK.fol); }
    // the results: as each name is struck on, heads near the four turn to it; at the red line, heads from all over the hall turn to him, and stay
    if (x === X.held && hold.length >= 4) { const tau = ts - x.a;
      for (let k = 0; k < 3; k++) { const P = FRIENDS[k], dd = Math.hypot(s.x - P[0], s.z - P[2]); if (dd > 9.5 || s.h(41 + k) > 0.8) continue; const t0 = hold[k] + 0.3 + dd / 14 + 0.25 * s.h(44 + k); const tgF = aimAt(s, P[0], P[1], P[2], s.side), kF = s.slow(Math.hypot(tgF[0] - a[0], tgF[1] - a[1])); a = mixAim(a, tgF, win(tau, t0, hold[k + 1] + 0.25 + 0.3 * s.h(47 + k), 0.5 * kF, 0.6 * kF)); }
      // THE RED LINE. It starts (the rows nearest the board first: they are the dark strip under the board in x_held_board, and the lens is behind them), and turns
      // to him: begun 0.2 to 0.45 s after the line begins to be struck on, in 0.56 to 0.83 s for those that must turn right round (a hall that whips round: no
      // step of a head over 20 degrees a frame), so that the strip is seen to come round before the cut to his face
      const rowsBack = DESK.rows - 1 - s.d.r, amt = s.front && s.h(53) < 0.2 ? 0.62 : 1, tR = hold[3] + 0.1 + 0.012 * rowsBack + 0.16 * s.h(51);
      // ... WITH ITS BODY (the row hlAim<way>B: its shoulders come up and its trunk back in the first quarter second, as in a start, and as its head goes round its
      // trunk and its seat go with it, and it stays so). Not while a black unit is near on its walk: that sitter's second layer is the duck's.
      { const dt = tau - tR, free = 1 - DK.near; if (dt > 0 && SP.lock <= 0 && free > 0 && I.body[s.wayEnd] >= 0) { SP.kind = 'B'; SP.row = 3; SP.lock = sms(dt / 0.17) * (1 - sm((DK.near - 0.5) / 0.5)); SP.amt = sms((dt - 0.17) / 0.3) * (1 - sm(DK.near / 0.5)) * (0.85 + 0.15 * s.h(56)); } }
      const wR = sms((tau - (tR + 0.1)) / Math.max(0.56, (0.44 + 0.26 * s.h(52)) * 0.75 * s.slow(s.yawHim * amt)));
      if (wR > 0) { const tg = lookHim(s, f); a = mixAim(a, s.front ? [tg[0] * amt, tg[1]] : tg, wR); }
      // LEAVE THE HALL. IT STAYS ON HIM UNTIL ITS OWN GETTING UP (round two: it came back to the front 0.85 s before, and the high wide of the hall, x_held_rise,
      // opened on heads already going back): its head comes to the front in the 0.36 to 0.6 s (by how far round it is) that end as its own cue begins. The
      // getting up is takencrowd.js's: the sitting clip played backwards from a body that faces the board.
      const Tb = 0.42 + 0.3 * Math.min(1, s.yawHim * amt / 150); wB = Math.max(sms((tau - (s.up - 0.04 - Tb)) / Tb), riseLeft < Infinity ? sms(1 - riseLeft / 0.55) : 0); }
    // v11 crowd4: NOBODY NEAR IT HOLDS A STARE (the figure-by-figure pass, lab/v11/fix/crowd4/tools/nearprobe.js: in ch_f_wide, x_held_glass, x_held_arm and
    //   x_held_round units 3 to 7 m from him or from a black unit turned their heads under 4 degrees in a whole shot: they had come round to him and were stone).
    //   From 2.5 s after the order, whoever is within 7.5 m of him or of a black unit on the floor DARES NOT LOOK LONG: each in its own time (every 2.3 to 4.7 s,
    //   for 0.5 to 0.95 s) its head goes most of the way back to its own desk and down, and comes round again. A turn never averages over 300 degrees a second.
    if (f >= fTime + CHT.time.order + 2.5) { let nd = s.dist; for (const u of units) if (u.on) nd = Math.min(nd, Math.hypot(s.x - u.x, s.z - u.z));
      if (nd <= 7.5) { const G = 1.4 + 1.4 * s.h(101) /* v11 crowd5: (review25 B18: 'x_held_glass: the crowd frozen for 1.8 s': it was every 2.3 to 4.7 s; a shot of two seconds could pass between two glances) */, len = 0.4 + 0.35 * s.h(102), uu = (f + G * s.h(103)) % G, Tf = Math.max(0.24, 0.65 * Math.abs(a[0]) / 300), w = win(uu, 0, Math.min(G - 0.05, len + 2 * Tf), Tf) * (1 - sm((nd - 6.5) / 1.0)) * sm((f - (fTime + CHT.time.order + 2.5)) / 0.7) /* v11 crowd5: (it comes in over 0.7 s: switched on at an instant, one that was in the middle of a glance then jumped 60 degrees in a frame, ch_t_look frame 66407, sitter 217) */ * (x === X.held ? 1 - sm((ts - x.a - (HELD.order - 1.6)) / 0.8) : 1) /* (let go before LEAVE THE HALL: the head's way back to the front is its own) */; if (w > 0) { if (SP.kind === 'B' && SP.amt > 0.2) SP.gl = w; /* v11 crowd6: (its body stays turned; its head alone glances: layers()) */ else a = mixAim(a, [a[0] * 0.35, -23], w); } } }
    // (the shot table's leans: to a neighbour's sheet and back, the trunk with the head; over whatever else it looks at)
    if (s.leans) for (const q of s.leans) { const w = win(f, q.t, q.t + q.len, 0.55, 0.65); if (w > 0) a = mixAim(a, [q.yaw, -21], w); }
    if (wB > 0) { if (SP.kind === 'S') { SP.amt *= 1 - sm(wB / 0.3); SP.lock *= 1 - sm((wB - 0.3) / 0.6); } else if (SP.kind === 'B') { SP.amt *= 1 - sm(wB / 0.55); SP.lock *= 1 - sm((wB - 0.55) / 0.4); } else if (SP.kind === 'K') SP.amt *= 1 - wB; }      // (a duck is made on FRONT's own row; a start and a turned body are let go before the head is at the front)
    if (SP.kind && SP.lock <= 0) { SP.kind = ''; SP.amt = 0; }
    if (wB >= 1) { SP.kind = ''; SP.lock = 0; SP.amt = 0; return FRONT; } if (wB > 0) a = mixAim(a, FRONT, wB);
    // IT BREATHES, whatever it looks at: a slow give of the head and of the trunk under it (in a grid a higher look sits a little higher), in faster than out, and a
    // slower drift across it, each sitter in its own time; stilled as its head comes to the front to get up
    const pb = 2 * Math.PI * (f / (3.5 + 1.7 * s.h(26)) + s.h(27)), q = 1 - wB;
    return [a[0] + q * 0.6 * Math.sin(f * 0.61 + 9 * s.h(24)), clamp(a[1], Pp[0] + 1.9, Pp[Pp.length - 1] - 1.9) + q * (1.3 * Math.sin(pb + 0.4 * Math.sin(pb)) + 0.6 * Math.sin(0.37 * pb + 7 * s.h(25)))]; }
  /** (round two) A waiting sitter's two layers for the look `a`: the look in the way it sits now; or, the look's pitch brought onto a row, its duck or its start over
   *  that row; or the next way of sitting coming in over this one. */
  function waiting(s, f, a) { wayAt(s, f); layers(a); }
  function layers(a) { const u = yawU(a[0]);
    if (SP.lock > 0) { const fam = WY.b && WY.w > 0.5 ? WY.b : WY.a;
      if (SP.kind === 'B' && SP.amt >= 0.985 && SP.gl > 0 && I.glance && I.glance[fam] >= 0) { out.loop = I.body[fam]; out.offset = u; out.loop2 = I.glance[fam]; out.offset2 = u; out.mix = SP.gl; return; }      /* v11 crowd6: (the body row whole on the first layer, the glance row over it) */
      if (SP.amt > 0) { out.loop = I.aim[fam][SP.row]; out.offset = u; out.loop2 = SP.kind === 'K' ? I.duck[fam] : SP.kind === 'B' ? I.body[fam] : I.start[fam]; out.offset2 = u; out.mix = SP.amt; } else grid(fam, [a[0], lerp(a[1], Pp[SP.row], SP.lock)]); return; }
    if (WY.lock > 0) { if (WY.b && WY.w > 0) { out.loop = I.aim[WY.a][2]; out.offset = u; out.loop2 = I.aim[WY.b][2]; out.offset2 = u; out.mix = WY.w; } else grid(WY.a, [a[0], lerp(a[1], Pp[2], WY.lock)]); return; }
    grid(WY.a, a); }

  // ---- one sitter at film time f -> its two layers (in `out`) and how much its pen is in its hand ----------------------------------------------------------------
  function sitter(s, f, ts, x) {
    // a wave has it: the look, from its home (over its sheet; at its keys) and, if the wave lets it go, back to it. While it looks, its own test waits.
    let e = null; for (const q of s.exc) { if (q.t0 <= f && f < q.t1) e = q; }
    if (!e) { if (f >= s.tWait) { const a = waitAim(s, f, ts, x), w = sms((f - s.tWait) / 0.9); waiting(s, f, w < 1 ? mixAim(DONE_AT, a, w) : a); return 0; }      // done: it waits
      if (f >= s.done - 0.3) { out.loop = I.keyin; out.offset = ((f - s.tKey) * s.rate) % D.hlKeyin; out.loop2 = I.done[s.famZ]; out.offset2 = f - (s.done - 0.3); out.mix = sm((f - (s.done - 0.3)) / 0.3); return 0; } }
    // what it is at by its own test: one loop on the first layer (and a clip or the next loop coming in on the second); returns how far its pen is in its hand
    const base = t => { out.mix = 0; out.loop2 = I.read; out.offset2 = 0;
      if (t >= s.tKey) { out.loop = I.keyin; out.offset = ((t - s.tKey) * s.rate) % D.hlKeyin; return 0; }
      /* v11 crowd10: (g6_third: at BEGIN the two backs before the lens read as one figure twice) a seat of SEAT_READ reads IN ITS OWN WAY from the test's first
         frame until a second before it takes its pen up, then comes over to the hall's reading pose in 0.9 s (its pen still lies on its desk: these seats are
         seen from behind only until then) */
      if (s.readWay >= 0 && s.pen && t >= first - 0.05 && t < s.tUp - 0.15) { out.loop = s.readWay; out.offset = (t * s.rate) % 6; out.loop2 = I.read; out.offset2 = (t * s.rate + 6 * s.h(7)) % 6; out.mix = sm((t - (s.tUp - 1.05)) / 0.9); return 0; }
      if (t < s.tUp || !s.pen) { out.loop = I.read; out.offset = (t * s.rate + 6 * s.h(7)) % 6; return 0; }
      if (t < s.tWork) { out.loop = I.read; out.offset = (t * s.rate + 6 * s.h(7)) % 6; out.loop2 = I.up; out.offset2 = t - s.tUp; out.mix = sm((t - s.tUp) / 0.3); return sm((t - s.tUp - BAKE.pen.up[0]) / (BAKE.pen.up[1] - BAKE.pen.up[0])); }
      if (t >= s.tDown) { const b = s.bouts[s.bouts.length - 1]; out.loop = b.loop; out.offset = ((t - b.t) * s.rate + b.ph) % b.D; out.loop2 = I.down; out.offset2 = t - s.tDown; out.mix = sm((t - s.tDown) / 0.35); return 1 - sm((t - s.tDown - BAKE.pen.down[0]) / (BAKE.pen.down[1] - BAKE.pen.down[0])); }
      let k = 0; while (k < s.bouts.length - 1 && s.bouts[k + 1].t <= t) k++; const b = s.bouts[k];
      if (k === 0 && t < b.t + 0.6) { out.loop = I.up; out.offset = D.hlPenUp; out.loop2 = b.loop; out.offset2 = ((t - b.t) * s.rate + b.ph) % b.D; out.mix = sm((t - b.t) / 0.6); return 1; }
      if (k > 0 && t < b.t + 0.6) { const p = s.bouts[k - 1]; out.loop = p.loop; out.offset = ((t - p.t) * s.rate + p.ph) % p.D; out.loop2 = b.loop; out.offset2 = ((t - b.t) * s.rate + b.ph) % b.D; out.mix = sm((t - b.t) / 0.6); return 1; }
      out.loop = b.loop; out.offset = ((t - b.t) * s.rate + b.ph) % b.D; return 1; };
    if (!e) return base(f);
    // an act that is a clip: over the loop, in and out
    if (e.kind === 'clip') { base(f); const tc = f - e.t0; out.loop2 = e.clip; out.offset2 = tc; out.mix = sm(tc / 0.3) * (1 - sm((f - (e.t1 - 0.4)) / 0.4)); return e.act === 'rest' ? clamp(1 - sm((tc - 0.9) / 0.2) + sm((tc - 2.72) / 0.2)) : 1; }
    const W = e.mode === 'W', fam = W ? s.famW : 'E', homeA = W ? HOME_W : HOME_E, pen = W ? 1 : 0;
    // into the look: the loop under the grid's home; out of it: the same, the other way (a wave that holds to the red has no way back)
    if (f < e.t0 + 0.3) { base(f); over(out.loop, out.offset, fam, homeA, sm((f - e.t0) / 0.3)); return pen; }
    if ((e.kind !== 'stand' || e.away) && f > e.t1 - 0.4) { base(f); over(out.loop, out.offset, fam, homeA, 1 - sm((f - (e.t1 - 0.4)) / 0.4)); return pen; }
    let w = sms((f - e.on) / e.turn) * (1 - sms((f - e.off) / (e.back || 1))), tg;
    if (e.kind === 'look') tg = e.aim;
    // v11 owner21 jawcrowd2: (the branch of kind 'hand', his raised hand with the puzzled one's glance away and back, went with that scene: the puzzled one is one of `stand` now)
    else { tg = aimAt(s, him.x + him.fx * s.gz, him.y, him.z + him.fz * s.gz, s.side); if (e.amt < 1) tg = s.front ? [tg[0] * e.amt, tg[1]] : mixAim(homeA, tg, e.amt);
      if (e.eye !== undefined) tg = mixAim(tg, s.eyeAt, sms((f - e.eye) / e.eyeT)); }      // v11 owner21 jawcrowd2: the hall goes red: from him to THE EYE
    // (alive while it looks: a breath in the head, each in its own time)
    const aim = mixAim(homeA, [tg[0] + 0.5 * w * Math.sin(f * 0.9 + 9 * s.h(24)), tg[1] + 0.5 * w * Math.sin(f * 1.5 + 7 * s.h(25))], w);
    // v11 owner21 jawcrowd2: THE PUZZLED ONE: when its head is on him it tips to the shoulder it looks over, and holds so until the hall goes red (it was timed on the scene of his hand)
    if (e.pz && I.tilt >= 0 && fam === 'W1') { const a0 = e.on + e.turn, lk = sms((f - (a0 - 0.12)) / 0.3) * (1 - sms((f - (e.eye - 0.05)) / 0.3)), tl = sms((f - (a0 + 0.12)) / 0.36) * (1 - sms((f - (e.eye - 0.3)) / 0.25));
      if (lk > 0) { if (tl > 0) { out.loop = I.aim.W1[2]; out.offset = yawU(aim[0]); out.loop2 = I.tilt; out.offset2 = out.offset; out.mix = tl; } else grid(fam, [aim[0], lerp(aim[1], Pp[2], lk)]); return pen; } }
    grid(fam, aim); return pen; }

  // ---- every sub-frame ------------------------------------------------------------------------------------------------------------------------------------------
  const set = { loop: 0, offset: 0, speed: 0, loop2: 0, offset2: 0, speed2: 0, mix: 0 }, camP = V();
  function restore(layerB) { for (let i = 0; i < N; i++) { const o = own[i]; crowd.setInstance(i, layerB && !(crowd.tkOwn && crowd.tkOwn[i]) /* v11 crowd3: (its second layer is takencrowd.js's) */ ? o : { loop: o.loop, offset: o.offset, speed: o.speed }); } if (pens) { pensHome(); penFlush(); } life.mine = false; }
  function demo(ts, view) { const dm = String(K.demo), isGrid = dm.startsWith('grid:'), isWays = dm === 'ways', k = isGrid || isWays ? -1 : L(dm), Lk = k >= 0 ? crowd.loops[k] : null;
    for (let i = 0; i < N; i++) { const s = S[i]; if (isGrid) grid(dm.slice(5), [150 * Math.sin(ts * 0.7 + 0.5 * s.d.j), -6 + 34 * Math.sin(ts * 0.31 + 0.3 * s.d.r)]);
      // (round two: twelve seconds of each way of waiting: it looks to either side; ducks; starts; leans to a neighbour's sheet; and changes to the next way)
      else if (isWays) { const c = (ts + (+K.demoAt || 0) + 0.4 * s.d.j) % 12, nx = GRID.wait[(GRID.wait.indexOf(s.famZ) + 1) % GRID.wait.length]; let a = [c < 3 ? 70 * Math.sin(2 * Math.PI * c / 3) : 0, 6];
        a = mixAim(a, [-s.d.side * 58, -21], win(c, 7, 9.3, 0.55, 0.65)); SP.kind = ''; SP.row = 2; SP.lock = 0; SP.amt = 0;
        if (c >= 3 && c < 5) { SP.kind = 'K'; SP.lock = win(c, 3, 5, 0.3); SP.amt = win(c, 3.3, 4.7, 0.4, 0.7); } else if (c >= 5 && c < 7) startOf(c - 5.2, 1, 3); else if (K.demoB && c < 3) { SP.kind = 'B'; SP.row = 3; SP.lock = 1; SP.amt = win(c, 0.2, 2.8, 0.4); }
        const ww = sms((c - 9.8) / 1.1); WY.lock = win(c, 9.5, 11.6, 0.3, 0.35); WY.a = ww >= 1 ? nx : s.famZ; WY.b = ww > 0 && ww < 1 ? nx : ''; WY.w = ww < 1 ? ww : 0; layers(a); }
      else if (Lk) { out.loop = k; out.offset = Lk.once ? Math.max(0, ((ts + 0.2 * s.d.j) % (Lk.duration + 1.2)) - 0.6) : (ts + 0.3 * s.d.j) % Lk.duration; out.loop2 = k; out.offset2 = 0; out.mix = 0; } else return;
      Object.assign(set, out); crowd.setInstance(i, set); if (pens) penTo(i, isWays ? 0 : isGrid ? (dm[5] === 'W' ? 1 : 0) : dm === 'hlActRest' ? clamp(1 - sm((out.offset - 0.9) / 0.2) + sm((out.offset - 2.72) / 0.2)) : /Write|Figure|Think|Act/.test(dm) ? 1 : dm === 'hlPenUp' ? sm((out.offset - BAKE.pen.up[0]) / 0.25) : dm === 'hlPenDown' ? 1 - sm((out.offset - BAKE.pen.down[0]) / 0.24) : 0); } penFlush(); life.mine = true; }
  /** LEAVE THE HALL: the page time from which the hall is takencrowd.js's altogether: the end of the shot in which the last of the 444 is on its feet (so the pens,
   *  which lie where their sitters laid them while the hall is this file's, go back to where deskset.js built them AT A CUT and nowhere else), and RISE_WATCH
   *  seconds after that instant at the latest. A pure number of the cut, of HELD and of takencrowd.js's own plan (takenCrowdTimes), found once. */
  const RISE_WATCH = 6; let riseEnd = null;
  function riseYield(x) { if (riseEnd === null) { let t1 = HELD.rise + 2.5; try { const tt = takenCrowdTimes(F); if (tt && tt.rise && tt.rise[1] > HELD.rise) t1 = tt.rise[1] + 0.45; } catch (e) { /* (the plan is not to be had: the latest instant stands) */ }
      // (the cut: the end of the SHOT that instant falls in. The cut list has the whole scene as one stretch; its shots are shots.js's)
      const p = x.a + t1, sh = shotAt(p); riseEnd = p + RISE_WATCH; if (sh && p >= sh.a - 1e-9 && p < sh.b - 1e-9) riseEnd = Math.min(riseEnd, sh.b); } return riseEnd; }
  function apply(view, cueTime) { const ts = F.anchors ? F.anchors.t : null; if (ts === null || ts === undefined) return;
    const x = interludeAt(ts), up = x === X.held && ts - x.a >= riseT0() /* v11 crowd7: (takencrowd.js's own beginning) */, mine = !F._capturing && hallClock(ts) === null && !comingClock(ts, x) && !(up && ts >= riseYield(x) - 1e-9);
    if (!mine) { if (life.mine) restore(!comingClock(ts, x)); return; }
    // LEAVE THE HALL. takencrowd.js runs the crowd's cue clock back and each sitter gets up by its own sitting clip. Inside that stretch the film updates the crowd
    // twice a sub-frame: its own call (no cue clock: nothing is done here) and takencrowd's, with the clock: THAT call is ours. A sitter is ours until its own cue
    // begins (cueState: seconds of the cue clock still to go); from then on only its first layer's loop is written, the pose the cue fades out of (FRONT).
    if (up && !(cueTime < Infinity)) return;
    // (the hall's own walkers first: hallfill.js gives each back to its place ONCE and remembers that it has; whatever it writes then must not land on ours)
    if (crowd.fill && crowd.fill.apply) crowd.fill.apply(cueTime);
    if (K.demo) return demo(ts, view);
    // (the lens: it has been posed for this sub-frame, but its world matrix is brought up to date by crowd.js in its own update, after us: read before that, it was the
    //  matrix of whatever this page drew last, and a pen 24 m off was in its hand or not by the order the frames were rendered in)
    const f = clockOf(ts); live(f, ts, x); life.f = f; if (view && view.camera) { view.camera.updateMatrixWorld(); camP.setFromMatrixPosition(view.camera.matrixWorld); }
    for (let i = 0; i < N; i++) { const s = S[i]; let g = 0; riseLeft = Infinity; if (inst[i].gone) continue;      /* v11 crowd8: (nobody sits here: its pen lies as the desk was built) */
      if (up && crowd.tkOwn && crowd.tkOwn[i]) continue;      // v11 crowd3: (on its feet, and takencrowd.js has its layers: the standing looks)
      if (up) { const st = crowd.cueState(i, cueTime); riseLeft = st ? st.s - st.duration : Infinity; }
      if (riseLeft <= 0) { grid(s.wayEnd, FRONT); out.loop2 = out.loop; out.offset2 = out.offset; out.mix = 0; } else g = sitter(s, f, ts, x);
      Object.assign(set, out); crowd.setInstance(i, set);
      // (its pen: in its hand where a lens could tell, 26 m; beyond that it stays where it lies)
      if (pens) { const near = view && view.camera ? 1 - sm((Math.hypot(s.x - camP.x, s.z - camP.z) - 22) / 4) : 1; penTo(i, g * near); } }
    penFlush(); life.mine = true; }
  const update0 = crowd.update.bind(crowd);
  crowd.update = (t, view = null, cueTime = Infinity) => { apply(view, cueTime); return update0(t, view, cueTime); };

  // ---- for the checks (not used by the film) ---------------------------------------------------------------------------------------------------------------------
  /** What the bake cost and holds. */
  life.report = () => ({ ms: +BAKE.ms.toFixed(1), rowsAdded: BAKE.rows, rowsAll: crowd.bakeTexture.image.height, width: crowd.bakeTexture.image.width, reachMaxMm: +(BAKE.reach * 1000).toFixed(2), reachAt: BAKE.reachAt, dur: BAKE.dur,
    seams: crowd.loops.filter(l => /^hl/.test(l.name) && !l.once).map(l => [l.name, l.frames, +l.seam.ratio.toFixed(3)]), first, RS, fTime, fHeld });
  /** How many sitters are in each state at page time ts. */
  life.census = ts => { const f = clockOf(ts), c = { f: +f.toFixed(3), read: 0, penUp: 0, work: 0, penDown: 0, keyin: 0, doneClip: 0, wait: 0, inWave: 0 };
    for (const s of S) { if (f >= s.tWait) c.wait++; else if (f >= s.done - 0.3) c.doneClip++; else if (f >= s.tKey) c.keyin++; else if (s.pen && f >= s.tDown) c.penDown++; else if (s.pen && f >= s.tWork) c.work++; else if (s.pen && f >= s.tUp) c.penUp++; else c.read++; if (s.exc.some(e => e.t0 <= f && f < e.t1)) c.inWave++; } return c; };
  /** The pens of the n sitters nearest the lens that hold one, as last drawn: how far each tip is over its own sheet (mm; negative = under it), and where on the sheet (mm from its centre). */
  life.pens = (n = 3) => { if (!pens) return null; const paper = deskset.crowd.meshes.paper, g = paper.geometry, pos = g.attributes.position, idx = g.index.array, a = penIM.instanceMatrix.array, rows = [];
    const order = S.filter(s => pens.state[s.i] === 2).sort((p, q) => Math.hypot(p.x - camP.x, p.z - camP.z) - Math.hypot(q.x - camP.x, q.z - camP.z)).slice(0, n);
    for (const s of order) { paper.getMatrixAt(s.i, _m); _m2.copy(_m).invert(); const tip = V().set(a[s.i * 16 + 12], a[s.i * 16 + 13], a[s.i * 16 + 14]).applyMatrix4(_m2); let y = null;
      for (let t = 0; t < idx.length; t += 3) { const A = V().fromBufferAttribute(pos, idx[t]), B = V().fromBufferAttribute(pos, idx[t + 1]), C = V().fromBufferAttribute(pos, idx[t + 2]), d = (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z); if (Math.abs(d) < 1e-12) continue;
        const u = ((B.z - C.z) * (tip.x - C.x) + (C.x - B.x) * (tip.z - C.z)) / d, v = ((C.z - A.z) * (tip.x - C.x) + (A.x - C.x) * (tip.z - C.z)) / d, w = 1 - u - v; if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) { y = u * A.y + v * B.y + w * C.y; break; } }
      rows.push({ desk: s.d.index, row: s.d.r, side: s.d.side, j: s.d.j, lens: +Math.hypot(s.x - camP.x, s.z - camP.z).toFixed(2), onSheet: y !== null, gapMm: y === null ? null : +((tip.y - y) * 1000).toFixed(2), xMm: +(tip.x * 1000).toFixed(1), zMm: +(tip.z * 1000).toFixed(1) }); }
    return rows; };
  life.S = S; life.clockOf = clockOf; life.crowd = crowd;
  /** (checks) Sitter i as the last posed sub-frame has the world: its look, what its second layer is for, and what the black units do to it. */
  life.probe = i => { const ts = F.anchors.t, x = interludeAt(ts), s = S[i]; riseLeft = Infinity; const a = waitAim(s, life.f, ts, x); return { a: [a[0], a[1]], sp: { ...SP }, dk: { ...DK }, units: units.filter(u => u.on).map(u => ({ id: u.id, x: u.x, z: u.z, t: [u.tx, u.tz], f: [u.fx, u.fz], walk: u.walk, stay: u.stay })) }; };
  return life;
}
