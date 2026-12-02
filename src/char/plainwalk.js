// plainwalk.js (v11 owner18 walk3): THE WHITE UNITS' WALK WITHOUT THE HIP SWAY.
//   The owner, 30 Nov, eighteenth block: "The way they walk is kind of womanly, actually. The hip really ... sways here ... Why are their hips swaying like that ...
//   Maybe we don't make that hip sway." The walk clip of assets/characters/Xbot.glb, measured (lab/v11/fix/walk3/work/measure.mjs): the pelvis LISTS 11.6 degrees
//   from side to side (the swinging leg's hip dropped 5.8 degrees, about twice an ordinary walk), is carried 48 mm from side to side over the standing foot, and
//   turns 14.6 degrees; the shoulder line turns 18.4 degrees against it and tips 7.
//   plainWalk(rig) is called straight after rig.sampleClip('walk', phase) and takes that out of the pose: the pelvis level and over the middle, its turn and the
//   shoulders' counter-turn brought down, THE FEET LEFT EXACTLY WHERE THE CLIP HAS THEM (ankles and soles are put back by the legs' inverse kinematics, so the
//   stride, the pace and every footprint are the clip's: nothing slides that did not, Actor.walkSpeed is the same number), the head as the clip has it.
//   plainRig(rig) makes a rig do it by itself: from then on rig.sampleClip('walk', ...) of THAT rig returns the plain walk (rig.sampleClipRaw is the clip as it
//   is). src/char/actor.js calls it for every Actor that is not a black unit, so every scene that poses a white unit from the walk clip (the hall's entry, the
//   crowd's baked walk loop, the cell, the corridor, the walk out, the end) has the same plain walk and nobody has to ask for it. The black units' rigs are not
//   touched: their walk is as it was.
//   PLAIN.on = false gives the clip back as it was (one switch, for the director).
import * as THREE from 'three';

/** How much of the clip's own movement stays (1 = the clip): the pelvis's list, its way from side to side, its turn; the chest's turn and tip. */
export const PLAIN = { on: true, roll: 0.12, sway: 0.25, yaw: 0.4, chestYaw: 0.5, chestRoll: 0.3, clav: 0.5,      // (clav: the collar bones' own roll with the arm swing)
  // the feet: the clip sets them down almost on ONE LINE (standing ankles 48 mm left and 23 mm right of the body's line: 71 mm apart under feet 100 mm wide), the
  // legs crossing at the knee as seen from behind: the other half of what read as a sway. wide = how far each standing ankle is from the body's line now (m at a
  // size of 1; 0 = the clip's own feet); swing = how much of a swinging foot's way out to the side stays. A foot on the floor is moved by a constant: it does not slide.
  wide: 0.068, swing: 0.6,
  ride: 0.5 };      // (ride: how much of the standing leg's own length the pelvis's height keeps, 0 = the clip's pelvis height and a softer standing knee)
// ?k={"hipSway":1} on the film page gives the clip back as it was (the same switch as PLAIN.on = false)
try { const k = typeof location !== 'undefined' && new URLSearchParams(location.search).get('k'); if (k && JSON.parse(k).hipSway) PLAIN.on = false; } catch (e) {}
const HINGE_LEG = new THREE.Vector3(1, 0, 0), FWD = new THREE.Vector3(0, 0, 1), ID = new THREE.Quaternion();
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _d = new THREE.Quaternion(), V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const S = { y0: {}, len: {}, hn: V(), s1: Q(), s2: Q(), a: { L: V(), R: V() }, k: { L: V(), R: V() }, h: { L: V(), R: V() }, t: { L: V(), R: V() }, f: { L: Q(), R: Q() }, C: Q(), N: Q(), Hd: Q(), H: Q(), pole: V(), mid: V(), fw: V() };
const SIDES = [['L', 'Left'], ['R', 'Right']], MEANS = new WeakMap();

/** The clip's mean pelvis and chest angles over one cycle (the sway is taken out round them: the clip is not quite symmetric). Poses the rig. */
function meansOf(rig, raw) { const clip = rig.clips.walk; let M = MEANS.get(clip); if (M) return M; const b = rig.bones, n = 48; M = { hy: 0, hr: 0, cy: 0, cr: 0, cl: { L: new THREE.Quaternion(0, 0, 0, 0), R: new THREE.Quaternion(0, 0, 0, 0) } }; const first = {};
  for (let i = 0; i < n; i++) { raw.call(rig, 'walk', clip.duration * i / n, { inPlace: true }); _e.setFromQuaternion(rig.cq(b.Hips, _q), 'YXZ'); M.hy += _e.y / n; M.hr += _e.z / n;
    _e.setFromQuaternion(rig.cq(b.Spine2, _q), 'YXZ'); M.cy += _e.y / n; M.cr += _e.z / n;
    for (const [s, Sd] of SIDES) { const q = b[Sd + 'Shoulder'].quaternion, m = M.cl[s]; if (!first[s]) first[s] = q.clone(); const g = q.dot(first[s]) < 0 ? -1 : 1; m.x += g * q.x; m.y += g * q.y; m.z += g * q.z; m.w += g * q.w; } }
  M.cl.L.normalize(); M.cl.R.normalize();
  // where each ankle is from side to side while its foot stands flat (the lowest 8 mm of its height)
  M.st = {}; for (const [s, Sd] of SIDES) { const P = []; for (let i = 0; i < n; i++) { raw.call(rig, 'walk', clip.duration * i / n, { inPlace: true }); P.push(rig.cp(b[Sd + 'Foot'], new THREE.Vector3())); }
    const y0 = Math.min(...P.map(p => p.y)), F = P.filter(p => p.y < y0 + 0.008); M.st[s] = F.reduce((a, p) => a + p.x, 0) / F.length; }
  MEANS.set(clip, M); return M; }

/** Take the hip sway out of the pose the walk clip has just written into `rig` (in place). M = meansOf(rig). */
export function plainWalk(rig, M, K = PLAIN) { const b = rig.bones, u = rig.unit;
  // what must stay: where the ankles are and how the feet lie, where the knees point, the head
  for (const [s, Sd] of SIDES) { rig.cp(b[Sd + 'Foot'], S.a[s]); S.y0[s] = S.a[s].y; rig.cq(b[Sd + 'Foot'], S.f[s]); rig.cp(b[Sd + 'Leg'], S.k[s]); rig.cp(b[Sd + 'UpLeg'], S.h[s]); rig.cp(b[Sd + 'ToeBase'], S.t[s]); S.len[s] = S.h[s].distanceTo(S.a[s]); }
  if (K.wide > 0) for (const [s] of SIDES) S.a[s].x = (s === 'L' ? K.wide : -K.wide) + K.swing * (S.a[s].x - M.st[s]);
  rig.cq(b.Spine, S.s1); rig.cq(b.Spine1, S.s2); rig.cq(b.Spine2, S.C); rig.cq(b.Neck, S.N); rig.cq(b.Head, S.Hd); rig.cq(b.Hips, S.H);
  // the pelvis: level, over the middle, turning less
  _e.setFromQuaternion(S.H, 'YXZ'); _e.y = M.hy + K.yaw * (_e.y - M.hy); _e.z = M.hr + K.roll * (_e.z - M.hr); rig.setCQ(b.Hips, _q.setFromEuler(_e)); b.Hips.position.x *= K.sway;
  // the chest: its counter-turn and its tip brought down; the two spine joints under it turn and tip evenly between the pelvis and the chest (each keeps its own
  // bend forward), so the trunk stands straight over the pelvis and the head is not carried from side to side; the neck and the head as the clip had them
  const hy = _e.y, hr = _e.z; _e.setFromQuaternion(S.C, 'YXZ'); const cy = M.cy + K.chestYaw * (_e.y - M.cy), cr = M.cr + K.chestRoll * (_e.z - M.cr), cp = _e.x;
  _e.setFromQuaternion(S.s1, 'YXZ'); _e.y = hy + (cy - hy) / 3; _e.z = hr + (cr - hr) / 3; rig.setCQ(b.Spine, _q.setFromEuler(_e));
  _e.setFromQuaternion(S.s2, 'YXZ'); _e.y = hy + (cy - hy) * 2 / 3; _e.z = hr + (cr - hr) * 2 / 3; rig.setCQ(b.Spine1, _q.setFromEuler(_e));
  _e.set(cp, cy, cr, 'YXZ'); rig.setCQ(b.Spine2, _q.setFromEuler(_e));
  // the collar bones: half of their own roll forward and back with the arms (the shoulders quiet)
  for (const [s, Sd] of SIDES) { const q = b[Sd + 'Shoulder'].quaternion; _q.copy(M.cl[s]).slerp(q, K.clav); q.copy(_q); }
  rig.setCQ(b.Neck, S.N); rig.setCQ(b.Head, S.Hd);
  // the legs: solved again from the new hip joints to the clip's own ankles (the pelvis let down by whatever a leg cannot reach), the feet laid as they lay
  const legs = () => { let miss = 0; for (const [s, Sd] of SIDES) { S.mid.copy(S.h[s]).add(S.a[s]).multiplyScalar(0.5); S.pole.copy(S.k[s]).sub(S.mid); S.pole.x *= 0.35; const l = S.pole.length(), w = Math.min(1, l / 0.03);
      S.fw.copy(S.t[s]).sub(S.a[s]); S.fw.y = 0; if (S.fw.lengthSq() < 1e-8) S.fw.copy(FWD); S.fw.normalize(); if (l > 1e-6) S.pole.multiplyScalar(w / l); else S.pole.set(0, 0, 0); S.pole.addScaledVector(S.fw, 1 - w + 0.05);
      miss = Math.max(miss, rig.solveLimb(b[Sd + 'UpLeg'], b[Sd + 'Leg'], b[Sd + 'Foot'], S.a[s], S.pole, HINGE_LEG)); } return miss; };
  // the pelvis rides at the height that leaves the STANDING leg as long as the clip has it (a level pelvis has that leg's hip lower than the listing one had it:
  // without this the standing knee gives 5 cm): each leg's wish, shared by which foot is the lower one
  { const wL = Math.min(1, Math.max(0, 0.5 + (S.y0.R - S.y0.L) / 0.06)), ww = wL * wL * (3 - 2 * wL); let dy = 0;
    for (const [s, Sd] of SIDES) { rig.cp(b[Sd + 'UpLeg'], S.hn); const dx = S.hn.x - S.a[s].x, dz = S.hn.z - S.a[s].z, v = Math.sqrt(Math.max(S.len[s] * S.len[s] - dx * dx - dz * dz, 0)); dy += (s === 'L' ? ww : 1 - ww) * (v - (S.hn.y - S.a[s].y)); }
    b.Hips.position.y += K.ride * dy / u; }
  let miss = legs(); for (let i = 0; i < 3 && miss > 1e-5; i++) { b.Hips.position.y -= 1.3 * miss / u; miss = legs(); }
  for (const [s, Sd] of SIDES) rig.setCQ(b[Sd + 'Foot'], S.f[s]);
  return rig; }

/** From now on this rig's walk clip is the plain walk (see the head of this file). Safe to call twice. Poses the rig once (to measure the clip). */
export function plainRig(rig) { if (!rig || rig.sampleClipRaw || !rig.clips || !rig.clips.walk) return rig; const raw = rig.sampleClip, M = meansOf(rig, raw);
  rig.sampleClipRaw = raw;
  rig.sampleClip = function (name, t, o) { raw.call(this, name, t, o); if (name === 'walk' && PLAIN.on && !(o && o.inPlace === false)) plainWalk(this, M); return this; };
  return rig; }
