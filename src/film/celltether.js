// v11 jaw10 jawcell3, re-made by jawcell4 (the release is a beat of sixteen frames now, with no light of its own): celltether.js: THE WALL HOLDS HIM. The cradle's charging lead is plugged into the candidate's back for as long as it waits in its cell; when the
// wall screen calls it (TETHER.release seconds into the cell scene) the cradle lets go: an arc at the socket, the plug springs out, drops on the bench and lies there,
// the cradle's pilot goes dark. Everything is a pure function of the scene's time tau and of the rig's pose at tau (the pose is set before update() is called).
//
//   import { createTether, TETHER } from './celltether.js';
//   const tether = createTether(rig, cell, tau => poseCell(me, tau, cell));     // at bind time: finds the socket on the shell, hides the cradle's own still lead
//   tether.update(tau)                                                          // every sub-frame, after the rig has been posed for tau
// Cell metres (the cell's own group) throughout; the rig is in world metres and the cell's group is only moved, never turned.
import * as THREE from 'three';
import { CELL, CELL_CLOCK } from '../world/cell.js';
import { partTris, rayHit, toBone, fromBone } from './bodymesh.js';
import { NOTUBE } from '../world/cellmode.js';

/** THE RELEASE, in whole frames from `start` (four frames after the wall screen strikes): the cradle's pilot bar blinks twice and dies (0 to 5); the two latch wings on
 *  the plug's collar swing open (5 to 9); `release` (10): the plug springs out of his back, hangs for two and a half frames while the lead takes its weight and its
 *  nose drops; it falls (eight frames), strikes the bench, rocks, lies; the lead swings on for a second. len: the lead, metres. r: its radius. */
// (with no wall screen the beat begins 16 frames BEFORE the instant the screen used to strike, s310: it is over, and his head is back, before the cell's wide set-up ends at s360;
//  with the screen (tube: 1) it begins four frames after the strike, s330)
const F = n => n / 24, START = CELL_CLOCK.lamp0 - F(5);      // v11 jaw10 jawcell7: fault 38: s414, the first frame of cell_rise, IN BOTH STATES (it was in the wide, where nobody saw it: s310 with no screen, s330 with it): the pilot bar behind his head blinks and dies, the plug springs out at s424, he starts and looks round
export const TETHER = { on: true, start: START, wings: [START + F(5), START + F(9)], release: START + F(10), hang: F(2.5), fall: F(8), len: 1.02, r: 0.0085 };
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, lerp = (a, b, u) => a + (b - a) * u;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const N = 44, SIDES = 8, PLUG_IN = 0.018, PLUG_LEN = 0.147;      // samples along the lead; how deep the plug stands in the socket; from its tip to where the lead leaves it

export function createTether(rig, cell, poseAt) {
  const O = cell.origin, hw = CELL.hw, bench = CELL.bench, M = cell.materials || {};
  // the cradle (src/world/cell.js builds it at these numbers): the gland the lead leaves by, under the housing
  const cz = bench.z + 0.66, cy = 1.16, G = V(-hw + 0.055, cy - 0.107, cz - 0.06);
  const benchY = bench.top + 0.002, bz0 = bench.z - bench.len / 2, bz1 = bench.z + bench.len / 2, bx1 = -hw + bench.depth;
  // where the plug comes to lie: on the bench between him and the cradle, on its side, the lead's end towards the wall
  const LIE = { p: V(-hw + 0.27, benchY + 0.032, bench.z + 0.50), a: V(-0.62, 0.0, 0.78).normalize() };
  // ---- the socket: on the shell of its back, on its right (the cradle's side), found on the mesh while it sits awake
  const loc = p => V(p[0] - O[0], p[1] - O[1], p[2] - O[2]);
  let sp, sn;
  { poseAt(CELL_CLOCK.wake + 4); rig.root.updateMatrixWorld(true); const c = rig.worldPos('Spine2', V()), tris = partTris(rig, /^Spine/);
    const h = tris.length ? rayHit(tris, [c.x - 0.7, c.y + 0.035, c.z + 0.07], [1, -0.05, 0]) : null, pt = h ? h.point : [c.x - 0.13, c.y + 0.03, c.z + 0.07];
    if (!h) console.warn('[tether] the back was missed: the socket stands where the chest joint says');
    sp = toBone(rig, 'Spine2', pt); sn = toBone(rig, 'Spine2', V(-0.62, -0.12, 0.78).normalize().toArray(), true); }
  const socketNow = () => ({ p: loc(fromBone(rig, 'Spine2', sp)), n: V(...fromBone(rig, 'Spine2', sn, true)).normalize() });
  poseAt(TETHER.release); const REL = socketNow();      // where the socket is as the cradle lets go
  // ---- what is drawn: the lead (a tube re-laid every sub-frame), the plug, the arc
  const group = new THREE.Group(); group.name = 'cell-tether'; cell.group.add(group);
  const geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * SIDES * 3), nor = new Float32Array((N + 1) * SIDES * 3), idx = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + (j + 1) % SIDES, c = a + SIDES, d = b + SIDES; idx.push(a, c, b, b, c, d); }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setIndex(idx);
  const rubber = M.rubber || new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.46 }), steel = M.galv || new THREE.MeshStandardMaterial({ color: 0x8a8d90, roughness: 0.4, metalness: 0.9 });
  const lead = new THREE.Mesh(geo, rubber); lead.castShadow = true; lead.receiveShadow = true; lead.frustumCulled = false; group.add(lead);
  const plug = new THREE.Group(); group.add(plug);
  const pale = new THREE.MeshStandardMaterial({ color: 0xc9ced2, roughness: 0.42, metalness: 0.15 }), amber = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) }), wings = [];
  { const part = (r0, r1, h, y0, mat) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 20, 1), mat); m.position.y = y0 + h / 2 - PLUG_IN; m.castShadow = true; m.receiveShadow = true; plug.add(m); return m; };
    part(0.026, 0.026, 0.075, 0, rubber); part(0.033, 0.033, 0.026, 0.073, pale); part(0.027, 0.014, 0.05, 0.097, rubber);      // body, the pale collar (it is what is seen of it on the dark bench), strain relief
    part(0.017, 0.017, 0.016, -0.004, steel);      // the contact, seen once it is out
    const ringM = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0035, 8, 28), amber); ringM.rotation.x = Math.PI / 2; ringM.position.y = 0.086 - PLUG_IN; plug.add(ringM);      // the collar's own light: on while it holds
    // the two latch wings: hinged on the collar, lying forward along the plug with their hooks on his shell; open, they stand out and back
    for (const sd of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(sd * 0.034, 0.08 - PLUG_IN, 0); const w = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.072, 0.03), pale); w.position.set(sd * 0.004, -0.036, 0); w.castShadow = true;
      const hook = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.009, 0.03), pale); hook.position.set(-sd * 0.004, -0.07, 0); piv.add(w, hook); plug.add(piv); wings.push({ piv, sd }); } }
  // the cradle's pilot bar: an amber strip down the housing's face, large enough to be read from the door: it breathes while the cradle holds him
  const barMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0) }), bar = new THREE.Mesh(new THREE.PlaneGeometry(0.016, 0.2), barMat); bar.position.set(-hw + 0.0987, cy + 0.075, cz + 0.086); bar.rotation.y = Math.PI / 2; group.add(bar);
  // v11 jaw10 jawcell7: THE SOCKET on his back: a dark steel collar with a brass seat, let into the shell; it stays when the plug has gone (it rides the shell: set every sub-frame)
  const socket = new THREE.Group(); group.add(socket); { const dk = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.35, metalness: 0.9 }), br = new THREE.MeshStandardMaterial({ color: 0x9a7a3a, roughness: 0.3, metalness: 1 });
    const rg = new THREE.Mesh(new THREE.TorusGeometry(0.0225, 0.005, 10, 32), dk); rg.rotation.x = Math.PI / 2; const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.004, 24, 1), br); seat.position.y = -0.003;
    const pins = [0, 1, 2, 3].map(i => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0022, 0.006, 8, 1), dk); p.position.set(0.009 * Math.cos(i * Math.PI / 2 + 0.6), 0.0, 0.009 * Math.sin(i * Math.PI / 2 + 0.6)); return p; }); socket.add(rg, seat, ...pins); }
  const arcMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0, 0, 0), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const arc = new THREE.Mesh(new THREE.SphereGeometry(0.008, 12, 8), arcMat); arc.visible = false; arc.frustumCulled = false; group.add(arc);      // a spark at the socket: it lights nothing (no lamp: the first version's lamp lifted the whole cell for a frame)
  { const still = cell.group.getObjectByName('cradle-lead'); if (still) still.visible = false; }      // the cradle's own lead, at rest in its holster: this one takes its place
  // ---- the lead's line: a cubic from the gland (it leaves it downwards) to the plug's back (it leaves it along the plug), its handles grown until it is TETHER.len long
  const P0 = V(), P1 = V(), P2 = V(), P3 = V(), _p = V(), _t = V(), _a = V(), _b = V(), _q = new THREE.Quaternion(), UP = V(0, 1, 0);
  const bez = (u, out) => { const v = 1 - u; return out.set(0, 0, 0).addScaledVector(P0, v * v * v).addScaledVector(P1, 3 * v * v * u).addScaledVector(P2, 3 * v * u * u).addScaledVector(P3, u * u * u); };
  const hold = p => { if (p.x < -hw + TETHER.r + 0.002) p.x = -hw + TETHER.r + 0.002; if (p.z > bz0 && p.z < bz1 && p.x < bx1 && p.y < benchY + TETHER.r) p.y = benchY + TETHER.r; return p; };
  const lay = (E, ax, k, wob) => { P0.copy(G); P3.copy(E); P1.copy(G).addScaledVector(UP, -k).add(_a.set(0.02 + wob[0], 0, wob[1])); P2.copy(E).addScaledVector(ax, 0.55 * k).addScaledVector(UP, -0.45 * k).add(_a.set(wob[2], 0, wob[3])); };
  const lengthOf = () => { let L = 0; bez(0, _a); hold(_a); for (let i = 1; i <= 20; i++) { bez(i / 20, _b); hold(_b); L += _a.distanceTo(_b); _a.copy(_b); } return L; };
  const ring = new Float32Array(SIDES * 2); for (let j = 0; j < SIDES; j++) { ring[j * 2] = Math.cos(j / SIDES * Math.PI * 2); ring[j * 2 + 1] = Math.sin(j / SIDES * Math.PI * 2); }
  const X = V(), Y = V(), prev = V();
  const draw = (E, ax, wob) => {
    // (the handles: bisection on their length until the line is the lead's own length; a lead pulled nearly straight keeps the shortest handles)
    let lo = 0.03, hi = 0.75; { lay(E, ax, lo, wob); if (lengthOf() < TETHER.len) { for (let it = 0; it < 11; it++) { const mid = (lo + hi) / 2; lay(E, ax, mid, wob); if (lengthOf() < TETHER.len) lo = mid; else hi = mid; } lay(E, ax, lo, wob); } }
    for (let i = 0; i <= N; i++) { const u = i / N; bez(u, _p); hold(_p); bez(Math.min(1, u + 0.01), _t).sub(bez(Math.max(0, u - 0.01), _a)); if (_t.lengthSq() < 1e-10) _t.set(0, -1, 0); _t.normalize();
      X.set(1, 0, 0).addScaledVector(_t, -_t.x); if (X.lengthSq() < 0.02) X.set(0, 0, 1).addScaledVector(_t, -_t.z); X.normalize(); if (i > 0 && X.dot(prev) < 0) X.negate(); prev.copy(X); Y.crossVectors(_t, X);
      for (let j = 0; j < SIDES; j++) { const c = ring[j * 2], s = ring[j * 2 + 1], o = (i * SIDES + j) * 3, nx = X.x * c + Y.x * s, ny = X.y * c + Y.y * s, nz = X.z * c + Y.z * s;
        nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz; pos[o] = _p.x + nx * TETHER.r; pos[o + 1] = _p.y + ny * TETHER.r; pos[o + 2] = _p.z + nz * TETHER.r; } }
    geo.attributes.position.needsUpdate = true; geo.attributes.normal.needsUpdate = true; };
  const tip = V(), ax = V(), E = V();
  /** tau: seconds into the cell scene; the rig must be posed for tau. */
  function update(tau) {
    const u = tau - TETHER.release, DOWN = _b.set(0, -1, 0); let wob = [0, 0, 0, 0], I = 0;
    if (u <= 0) { const S = socketNow(); tip.copy(S.p); ax.copy(S.n); }
    else { const Th = TETHER.hang, Tf = TETHER.fall, out = 0.07 * (1 - Math.exp(-u / 0.025));      // it springs out of the socket along its own line
      const a = _a.copy(REL.p).addScaledVector(REL.n, out), droop = sm(u / Th);
      if (u < Th) { tip.copy(a); tip.y -= 0.012 * droop; ax.copy(REL.n).addScaledVector(DOWN, 0.55 * droop).normalize(); }      // it hangs: the lead takes its weight, its nose drops
      else { const k = u - Th, v = Math.min(1, k / Tf), after = k - Tf; a.y -= 0.012;
        // the fall: its own weight takes it down on to the bench (slow off the mark, fast at the end); one small bounce, a short slide, and it lies
        tip.set(lerp(a.x, LIE.p.x, sm(v) * 0.85 + 0.15 * v), lerp(a.y, LIE.p.y, v * v), lerp(a.z, LIE.p.z, sm(v) * 0.85 + 0.15 * v));
        if (after > 0) { tip.y += 0.04 * Math.abs(Math.sin(Math.PI * after / 0.19)) * Math.exp(-after / 0.1); const sl = 0.03 * (1 - Math.exp(-after / 0.14)); tip.x += 0.3 * sl; tip.z += 0.7 * sl; }
        // it turns over as it falls and rocks as it lands
        const n0 = _t.copy(REL.n).addScaledVector(DOWN, 0.55).normalize(); ax.copy(n0).lerp(LIE.a, sm(v * 1.1)).normalize(); if (after > 0) { ax.y += 0.2 * Math.exp(-after / 0.13) * Math.cos(after * 24); ax.normalize(); } }
      // the lead swings as it is let go: slow and wide, a second and more
      { const d = Math.exp(-u / 0.75), w = sm(u / 0.1); wob = [0.05 * d * Math.sin(10.7 * u) * w, 0.10 * d * Math.sin(8.2 * u + 0.6) * w, 0.03 * d * Math.sin(12 * u) * w, 0.04 * d * Math.cos(9 * u) * w * Math.sin(Math.min(1, u * 4) * Math.PI / 2)]; }
      I = Math.exp(-u / 0.03); }
    { const S = socketNow(); socket.position.copy(S.p).addScaledVector(S.n, 0.001); socket.quaternion.setFromUnitVectors(UP, S.n); }      // v11 jaw10 jawcell7:
    plug.position.copy(tip); plug.quaternion.copy(_q.setFromUnitVectors(UP, ax)); E.copy(tip).addScaledVector(ax, PLUG_LEN - PLUG_IN);
    draw(E, ax, wob);
    // the latch wings
    { const o = sm((tau - TETHER.wings[0]) / (TETHER.wings[1] - TETHER.wings[0])), back = o + 0.08 * Math.sin(Math.PI * Math.min(1, Math.max(0, (tau - TETHER.wings[1]) / 0.12))) ; for (const w of wings) w.piv.rotation.z = w.sd * 1.95 * back; }
    const on = I > 0.02; arc.visible = on; if (on) { arc.position.copy(REL.p).addScaledVector(REL.n, 0.02); arcMat.color.setRGB(3 * I, 4 * I, 5.5 * I); }
    // the pilot: it breathes while the cradle holds him; then two blinks, and dark (the small LED on the housing, the bar and the collar's ring go together)
    { const q = (tau - TETHER.start) * 24, k = q < 0 ? 0.62 + 0.38 * Math.sin(tau * Math.PI) : q < 1 ? 0.04 : q < 2 ? 1.25 : q < 3 ? 0.04 : q < 4 ? 1.25 : 0.03 * Math.exp(-(q - 4) / 1.5);
      barMat.color.setRGB(7 * k, 2.8 * k, 0.45 * k); amber.color.setRGB(6 * k, 2.4 * k, 0.4 * k); if (cell.params) cell.params.pilot = k; }
    return { tip: tip.toArray(), axis: ax.toArray(), plugged: u <= 0 };
  }
  update(TETHER.release);      // (laid once at bind time, so that it is never drawn unlaid)
  /** For a probe: the lead's free length while it is plugged in (metres between the gland and the plug's back), so that TETHER.len can be checked against it. */
  const span = () => { const S = socketNow(); return _a.copy(S.p).addScaledVector(S.n, PLUG_LEN - PLUG_IN).distanceTo(G); };
  return { group, update, span, socket: socketNow, release: TETHER.release };
}
