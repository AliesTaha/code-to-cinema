// city/heads.js (v11 r3 open2, system `city`). THE TWO HEADS THAT TURN, and the figures round them that the lens comes within arm's length of.
//   The files are a crowd (files.js): cheap shells, no faces. Where the lens stoops to the hero file and hangs over two heads (frames 139 to 145: 0.5 to 2.5 m from
//   them) eight of that crowd are the film's REAL android for half a second: six candidates of the hero file (the one under the lens and the five before it) and two
//   black units (the one on the lens's side of the file, the one beyond it). Each is the film's own unit in the film's own look (src/char/androidlook.js: the enamel, the
//   visor, the lit eyes, THE NAME BAND across its shoulder blades, lit in the colour of its eyes: the names read), walking the same march from the same plan of
//   footfalls as the crowd figure it stands in for (march.js poseWalk: a planted foot stays where it landed), with rain beaded on helmet and shoulders (beads.js).
//   They come in while they are small in the frame (frames 125.5 to 128, spread over the sub-frames: dim 142) and go when the lens has left them behind.
//   THE TWO THAT TURN (map.js YARD.turn): the white one is the second of the six (z 21.55 at frame 142), the black one walks on the lens's side (x -1.7, z 22.7 at 142).
//   Each brings its head round to the lens (the white from 136 to 142, the black from 139 to 144): the head as far as a neck goes and further (125 degrees: it is a
//   machine; the lens is 140 to 165 degrees behind it while it hangs), the shoulders up to 40 degrees after it, and its eyes the rest: the white one's two eyes slide to the corner of its visor, the black one's red bar
//   burns at its end. They follow the lens as it passes over them and ahead, and let go (150, 152).
import * as THREE from 'three';
import { YARD, PLATE } from '../map.js';
import { blackWalk, poseWalk } from './march.js';
import { namesOf } from '../register/names.js';
import { withBeads } from './beads.js';

const F = YARD.file, T = YARD.turn, DEG = Math.PI / 180, sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const HEADS = { in: [125.5, 128], out: 157, limitYaw: 125, twist: 0.30, twistMax: 40 };

/** @returns { group, update(ts, ctx, frame, lens (O2 metres)), shown(frame, rand) -> bool, hide: keys for files.hidden, stats() } */
export async function createHeads(rig, files, env) {
  const { pose, lookMod, rig0 } = files, group = new THREE.Group(); group.name = 'open2-city-heads'; const units = [], t142 = 142 / 24;
  const j1 = files.figureAt(0, T.white.at[1], t142).j;
  // THE NAMES ON THE SIX BACKS are a plate of the Register's (register/names.js: ring 26, tier 1, plate 44: invented makers' marks), NEVER one of the film's four (by the
  // filter, not by luck of the plate). `register` rewrites names.js (bible B.1.11.0): if its list changes shape or runs short, the six that plate gave on 30 Nov stand.
  const FOUR = [PLATE.hero, ...(PLATE.above || [])], OWN = ['ISOLDE 1.2 S', 'OSTER 1.3', 'DELPHI 2.1', 'FENWICK 6.4', 'RHEA 7.2', 'JUNO 3.4 X'];
  let names = []; try { names = namesOf(26, 1, 44).map(e => e && e[0]).filter(n => typeof n === 'string' && n.length > 0 && n.length <= 13 && !FOUR.includes(n)); } catch (e) { names = []; }
  const nameOf = n => (names.length >= 30 ? names[(n * 5 + 3) % names.length] : OWN[n % OWN.length]);
  const eyes = ['#e4ecff', '#dfe9ff', '#ffe2b8', '#e4ecff', '#d8ffe4', '#dfe9ff'];      // white, amber, pale green: never blue (blue is his)
  const dress = look => { for (const k of ['shell', 'joint', 'collar']) { const m = look.materials && look.materials[k]; if (!m) continue; if (env) { m.envMap = env; m.envMapIntensity = 1; } if (k !== 'collar') withBeads(m); } };
  // ---- the six candidates of the hero file ----
  for (let n = 0; n < 6; n++) { const j = j1 - 1 + n, turner = j === j1, r = await pose.cloneAndroid(rig0), p0 = files.whiteAt(0, j, 0);
    const look = lookMod.applyAndroidLook(r.root, { identity: eyes[n], serial: 'RC-' + String(2210 + n * 37) + '-C', unit: String(2210 + n * 37), name: nameOf(n), seed: 300 + n * 11, wear: [0.6, 0.5, 0.65, 0.35], smooth: n < 2 ? 1 : 0, screenGlints: 0, coatGlints: 0 });
    dress(look); look.set({ brightness: 4.5 }); if (look.setNameMark) look.setNameMark({ glow: 2.4 });      // (the night's exposure is three stops under a room's: eyes and names are lit to read in it)
    r.root.visible = false; group.add(r.root);
    const W = blackWalk({ who: 'guard', scale: 1, start: { x: p0.x, z: p0.z, yaw: 0 }, t0: 0, moving: true, pace: F.speed, stride: 0.9, path: [['l', 90]], phase: files.phaseOf(0, j, p0.z) });
    units.push({ kind: 'white', key: 'w0:' + j, rigA: { rig: r, s: 1 }, root: r.root, look, W, turn: turner ? T.white : null, lookY: 1.42, hunch: 0.2, lean: 4.5, seed: 7 + n }); }
  // ---- the two black units: the one that turns (the lens's side), and the one beyond the file ----
  for (const s of files.bslots.filter(b => b.hero && ((b.side < 0 && b.turner) || (b.side > 0 && Math.abs(b.z + F.speed * t142 - 23.4) < 1)))) { const n = files.bslots.indexOf(s), r = await pose.cloneAndroid(rig0), p0 = files.blackAt(n, 0);
    const look = lookMod.applyOverseerLook(r.root, { scale: files.black, seed: 61 + n, serial: 'YARD-02', unit: String(100 + n).padStart(4, '0'), smooth: s.turner ? 1 : 0 });
    dress(look); look.set({ brightness: 6 }); r.root.visible = false; group.add(r.root);
    const W = blackWalk({ who: 'overseer', scale: files.black, start: { x: p0.x, z: p0.z, yaw: 0 }, t0: 0, moving: true, pace: F.speed, stride: 0.9, path: [['l', 90]], phase: files.phaseOfBlack(n, p0.z) });
    units.push({ kind: 'black', key: 'b' + n, rigA: { rig: r, s: files.black }, root: r.root, look, W, turn: s.turner ? T.black : null, lookY: 1.60 * files.black, hunch: undefined, lean: undefined, seed: 31 + n }); }
  const keys = units.map(u => u.key), _look = [0, 0, 0];
  const poseUnit = (u, t, f, lens, ctx) => { const R = u.W.root(t), parent = u.root.parent; if (parent) parent.remove(u.root);      // (the march poses a figure in the frame its root stands in: O2 metres while it has no parent)
    let w = 0, yawT = 0, twist = 0, ex = 0, ey = 0; const hy = 1.62 * u.rigA.s;
    if (u.turn && lens) { w = sm((f - u.turn.from) / (u.turn.to - u.turn.from)) * (1 - sm((f - u.turn.hold) / 8)); const gx = lens[0] - R.x, gz = lens[2] - R.z, gy = lens[1] - hy; yawT = Math.atan2(gx, gz) / DEG;
      const yawH = clamp(yawT, -HEADS.limitYaw, HEADS.limitYaw); twist = w * clamp(yawT * HEADS.twist, -HEADS.twistMax, HEADS.twistMax); ex = w * clamp((yawT - yawH) / 30 + yawH / 260, -1, 1); ey = w * clamp(Math.atan2(gy, Math.hypot(gx, gz)) / DEG / 40, -0.6, 0.9); }
    const ahead = [R.x, u.lookY, R.z + 6]; if (w > 0 && lens) { _look[0] = lens[0]; _look[1] = lens[1]; _look[2] = lens[2]; }
    poseWalk(u.rigA, t, u.W.direction(t, { look: w > 0 ? _look : ahead, lookWeight: w > 0 ? w : 1, limitYaw: HEADS.limitYaw, twist, hunch: u.hunch, lean: u.lean, nod: w > 0 ? 3.5 * (1 - w) : 0 }));
    if (parent) parent.add(u.root);
    const open = u.look.blink ? u.look.blink(t, u.seed) : 1; u.look.set(u.kind === 'black' ? { eyeLook: [ex, 0], eyeOpen: 1 + 0.25 * w } : { eyeLook: [ex, ey], eyeOpen: open * (1 + 0.22 * w) }); u.look.update(t, ctx); };
  return { group, units, keys,
    /** are the real ones drawn in this sub-frame? (they come in over HEADS.in, spread over the sub-frames) */
    shown(f, rand) { return f < HEADS.out && rand < sm((f - HEADS.in[0]) / (HEADS.in[1] - HEADS.in[0])); },
    update(ts, ctx, f, lens, on) { for (const u of units) { u.root.visible = on; if (on) poseUnit(u, f / 24, f, lens, ctx); } },
    stats() { let tri = 0; for (const u of units) u.root.traverse(o => { if (o.isMesh && o.geometry) tri += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; }); return { units: units.length, triangles: Math.round(tri) }; } };
}
