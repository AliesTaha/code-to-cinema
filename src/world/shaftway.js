// shaftway.js (v11 r3, piece end3): THE WAY SHE COMES BY. Behind the cold-storage shaft (src/world/shaft.js), out of sight of everything on the gangway: a concrete
//   stair well with one flight of steel stairs (bar-grating treads, open risers, channel stringers, a tube rail), a short passage at its foot, and a steel fire door
//   with a wired-glass port. The ending cuts away to it twice while the held one is dragged to the edge: her feet coming down the stairs at a run; the door thrown
//   open and she through it. It belongs to the shaft's group, is built of the shaft's own materials and is lit by the shaft's own lamps, moved here for those two
//   set-ups (shaft.params: doorAt, doorTo, doorAngle; footAt): no light is added to the film.
//
//   const way = await createShaftWay(engine, shaft);      // adds itself to shaft.group; shaft.way = way (src/film/film.js)
//   way.pose(tau)                 // every sub-frame, tau = scene seconds: the door's leaf, the flight's shudder under her feet (a pure function of time)
//   way.her(name, x)              // where she is and how she moves in the set-up `name` ('her1' | 'her2') x seconds into it: numbers for src/film/end3act.js
//   way.cam(name, x, hips)        // the lens of that set-up (the shaft's own metres)
//   way.light(name)               // the lamps for that set-up: values for shaft.params
// Local frame = the shaft's (the gangway's door is at z = 12; the passage behind it ends at z = 15.5). The stair well is at z = 19.6 .. 30, its floor y = 0.
import * as THREE from 'three';
import { KIT } from './shaft.js';
import { createDust } from '/src/fx/atmos.js';

export const WAY = { hw: 1.3, z0: 19.6, z1: 30.0, stair: { hw: 0.56, top: 3.6, zTop: 28.2, rise: 0.2, going: 0.28, n: 17 }, door: { z: 20.0, w: 0.96, h: 2.08, x: 0 }, len: 1.0 };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** Tread k (0 = the one under the landing): the middle of its top face. */
export const treadAt = k => { const S = WAY.stair; return [0, S.top - (k + 1) * S.rise, S.zTop - (k + 0.5) * S.going]; };
/** HER on the stairs (set-up `her1`, x seconds into it): she takes two treads to a step. step k lands at T1.t0 + k * T1.per on tread T1.k0 + 2 k. */
const T1 = { t0: -0.14, per: 0.27, k0: 5 };
/** The door (set-up `her2`): her hands hit it at `hit`; it is wide open `swing` seconds later, strikes the wall and comes back a little. */
// (round 2, the craft watcher's finding 10: "the door moves at f161, and at f162 she is in full stride: no start": give: for this long after her hands are on the bar
//  the door opens only `crack` rad, with her weight going into it (she loses `lag` m against her run); then it flies)
const T2 = { hit: 0.2, swing: 0.2, open: 1.92, v: 3.5, z0: 20.34 + 3.5 * 0.2, give: 0.1, crack: 0.09, lag: 0.17 };

export async function createShaftWay(engine, shaft, opts = {}) {
  const { box, bar, merge, instanced, TS, metreUV, canvasTex, h1 } = KIT, M = shaft.materials, W = WAY, S = W.stair, D = W.door, group = new THREE.Group(); group.name = 'shaft-way'; shaft.group.add(group);
  const add = (geo, mat, { cast = true, receive = true, name = '', to = group } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.name = name; to.add(m); return m; };
  // ---- the well: floor, three walls, the wall the door is in, a soffit, pipes and a conduit --------------------------------------------------------------
  const H = 7.2, zc = (W.z0 + W.z1) / 2, Lz = W.z1 - W.z0, conc = [], steel = [];
  conc.push(box(2 * W.hw + 0.6, 0.3, Lz + 4.6, 0, -0.15, zc - 2), box(0.3, H, Lz + 4.6, -W.hw - 0.15, H / 2, zc - 2), box(0.3, H, Lz + 4.6, W.hw + 0.15, H / 2, zc - 2), box(2 * W.hw + 0.6, H, 0.3, 0, H / 2, W.z1 + 0.15), box(2 * W.hw + 0.6, 0.3, Lz + 4.6, 0, H + 0.15, zc - 2));
  // the door wall: round its opening (the passage goes on beyond it into the dark, to z = 15.9)
  conc.push(box(W.hw - D.w / 2, H, 0.24, -(W.hw + D.w / 2) / 2, H / 2, D.z - 0.12), box(W.hw - D.w / 2, H, 0.24, (W.hw + D.w / 2) / 2, H / 2, D.z - 0.12), box(D.w, H - D.h, 0.24, 0, (H + D.h) / 2, D.z - 0.12), box(2 * W.hw + 0.6, H, 0.3, 0, H / 2, 15.75));
  // the landing the flight comes down from, and the wall under it
  conc.push(box(2 * W.hw, 0.22, W.z1 - S.zTop, 0, S.top - 0.11, (W.z1 + S.zTop) / 2));
  add(merge(conc), M.wall, { name: 'way-walls' });
  // ---- the flight: two channel stringers, bar-grating treads with a nosing bar, open risers; a tube rail on each side --------------------------------------
  const flight = new THREE.Group(); flight.name = 'way-flight'; group.add(flight);
  const slope = Math.atan2(S.rise, S.going), run = S.n * S.going, zBot = S.zTop - run, len = Math.hypot(run, S.top - S.rise), qs = new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), slope), st = [];
  for (const s of [-1, 1]) { const mid = V3(s * (S.hw + 0.035), (S.top - S.rise) / 2 - 0.02, (S.zTop + zBot) / 2 + S.going * 0.5), g = new THREE.BoxGeometry(0.07, 0.22, len + 0.5); g.applyMatrix4(new THREE.Matrix4().compose(mid, qs, V3(1, 1, 1))); st.push(metreUV(g));
    const g2 = new THREE.BoxGeometry(0.012, 0.3, len + 0.5); g2.applyMatrix4(new THREE.Matrix4().compose(V3(mid.x - s * 0.04, mid.y, mid.z), qs, V3(1, 1, 1))); st.push(metreUV(g2)); }
  const barM = [], frameM = [], noseM = [];
  for (let k = 0; k < S.n; k++) { const [, y, z] = treadAt(k);
    for (let j = 0; j < 11; j++) barM.push(TS(0, y - 0.0125, z - S.going / 2 + 0.03 + j * 0.022, 2 * S.hw - 0.012, 0.025, 0.005));      // bearing bars across, 5 mm at 22 mm
    for (let x = -S.hw + 0.07; x < S.hw; x += 0.14) frameM.push(TS(x, y - 0.004, z + 0.01, 0.005, 0.005, S.going - 0.05));              // rods along
    for (const s of [-1, 1]) frameM.push(TS(s * (S.hw - 0.004), y - 0.02, z + 0.005, 0.008, 0.04, S.going - 0.02));                    // the tread's end plates
    noseM.push(TS(0, y - 0.012, z - S.going / 2 + 0.012, 2 * S.hw, 0.026, 0.022)); }                                                    // the nosing: a chequered bar
  const unit = new THREE.BoxGeometry(1, 1, 1); flight.add(instanced(unit, M.wet, barM), instanced(unit, M.wet, frameM), instanced(unit, M.plate, noseM));
  add(merge(st), M.plate, { name: 'way-stringers', to: flight });
  // the rail: a tube parallel to the flight 0.95 m over the nosings, posts every third tread, a knee tube; it runs on level along the passage to the door wall
  const rail = [];
  for (const s of [-1, 1]) { const x = s * (S.hw + 0.035), top = [x, S.top + 0.95, S.zTop + 0.1], bot = [x, 0.95, zBot + S.going * 0.3];
    rail.push(bar(top, bot, 0.019), bar([x, top[1] - 0.45, top[2]], [x, bot[1] - 0.45, bot[2]], 0.013), bar(bot, [x, 0.95, zBot - 0.5], 0.019), bar([x, 0.95, zBot - 0.5], [x, 0, zBot - 0.5], 0.019));
    for (let k = 1; k < S.n; k += 3) { const [, y, z] = treadAt(k); rail.push(bar([x, y - 0.1, z], [x, y + 0.95 + S.rise * 0.5, z], 0.016)); } }
  add(merge(rail), M.wet, { name: 'way-rail', to: flight });
  // pipes down the right wall and a conduit along the left with a junction box under the lamp
  for (const [x, r] of [[W.hw - 0.12, 0.055], [W.hw - 0.27, 0.035]]) steel.push(bar([x, 0, 25.4], [x, H, 25.4], r, 10));
  steel.push(bar([-W.hw + 0.05, 2.5, W.z0], [-W.hw + 0.05, 2.5, W.z1], 0.016, 8), box(0.07, 0.16, 0.12, -W.hw + 0.06, 2.5, 24.6, 0.01));
  for (let z = 21; z < W.z1; z += 1.6) steel.push(box(0.02, 0.05, 0.06, -W.hw + 0.035, 2.5, z));
  add(merge(steel), M.steel, { name: 'way-pipes' });
  // ---- two bulkhead lamps: a caged glass on the left wall beside the flight, another over the door on the stair side -----------------------------------------
  const lampAt = [[-W.hw + 0.07, 2.25, 24.6], [0.86, 2.42, D.z + 0.09]], glass = [], cage = [];
  for (const [x, y, z] of lampAt) { const onSide = Math.abs(x) > 1; glass.push(box(onSide ? 0.07 : 0.2, 0.1, onSide ? 0.2 : 0.07, x, y, z, 0.03));
    for (let i = -2; i <= 2; i++) cage.push(onSide ? box(0.09, 0.13, 0.006, x + 0.005, y, z + i * 0.045) : box(0.006, 0.13, 0.09, x + i * 0.045, y, z + 0.005)); cage.push(onSide ? box(0.03, 0.15, 0.24, x - 0.03, y, z, 0.006) : box(0.24, 0.15, 0.03, x, y, z - 0.03, 0.006)); }
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(6.5, 4.6, 2.4) }); add(merge(glass), lampMat, { cast: false, receive: false, name: 'way-lamps' }); add(merge(cage), M.steel, { name: 'way-cages', cast: false });
  // ---- the door: a frame of plate, and the leaf on its hinges (x = +w/2), with a push bar on the stair side and a wired-glass port ----------------------------
  const fr = [box(0.09, D.h + 0.09, 0.3, -D.w / 2 - 0.045, (D.h + 0.09) / 2, D.z - 0.12, 0.006), box(0.09, D.h + 0.09, 0.3, D.w / 2 + 0.045, (D.h + 0.09) / 2, D.z - 0.12, 0.006), box(D.w + 0.18, 0.09, 0.3, 0, D.h + 0.045, D.z - 0.12, 0.006)];
  add(merge(fr), M.plate, { name: 'way-door-frame' });
  const leaf = new THREE.Group(); leaf.name = 'way-door-leaf'; leaf.position.set(D.w / 2, 0, D.z - 0.22); group.add(leaf);
  { const w = D.w - 0.012, parts = [box(w, 0.86, 0.05, -w / 2, 0.43 + 0.004, 0, 0.004), box(w, D.h - 1.5, 0.05, -w / 2, 1.5 + (D.h - 1.5) / 2, 0, 0.004), box(w / 2 - 0.19, 0.66, 0.05, -(w / 2 - 0.19) / 2, 1.19, 0, 0.004), box(w / 2 - 0.19, 0.66, 0.05, -w + (w / 2 - 0.19) / 2, 1.19, 0, 0.004)];
    for (const y of [0.3, 1.05, 1.85]) parts.push(box(0.05, 0.16, 0.07, -0.012, y, 0.0, 0.01));      // hinge knuckles
    parts.push(box(w - 0.2, 0.05, 0.03, -w / 2, 1.0, 0.06, 0.01), box(0.03, 0.07, 0.06, -0.14, 1.0, 0.035), box(0.03, 0.07, 0.06, -w + 0.14, 1.0, 0.035));      // the push bar (stair side: +z)
    add(merge(parts), M.plate, { name: 'way-door', to: leaf });
    // the port: wired glass (a pane that lets the stair's light through, a wire mesh drawn on it)
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 512; const g = cv.getContext('2d'); g.fillStyle = 'rgba(190,205,215,0.34)'; g.fillRect(0, 0, 256, 512); g.strokeStyle = 'rgba(20,24,28,0.8)'; g.lineWidth = 1.6;
    for (let i = -512; i < 512; i += 26) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 512, 512); g.stroke(); g.beginPath(); g.moveTo(i + 512, 0); g.lineTo(i, 512); g.stroke(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(255,255,255,${0.02 + 0.06 * h1(i * 3 + 1)})`; g.fillRect(256 * h1(i * 7 + 2), 512 * h1(i * 11 + 3), 1 + 3 * h1(i * 13), 1); }
    const pane = add(new THREE.PlaneGeometry(0.38, 0.66), new THREE.MeshStandardMaterial({ map: canvasTex(cv), transparent: true, roughness: 0.25, metalness: 0, side: THREE.DoubleSide, depthWrite: false, emissive: new THREE.Color(0.5, 0.42, 0.3), emissiveMap: canvasTex(cv), emissiveIntensity: 0.0 }), { cast: false, name: 'way-door-port', to: leaf });
    pane.position.set(-w / 2, 1.19, 0); leaf.userData.pane = pane; }
  // ---- stencils: the level on the wall by the flight, and the door's own ---------------------------------------------------------------------------------------
  { const font = await KIT.stencilFont(), { stencilCanvas } = await import('./shaft.js');
    const cv = stencilCanvas(font, 1024, 512, [{ text: 'STAIR C', x: 512, y: 150, size: 230, track: 0.5 }, { text: 'TO COLD STORAGE  LEVEL 00', x: 512, y: 390, size: 84, track: 0.56 }], { seed: 31, wear: 0.85 });
    const m = add(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshStandardMaterial({ map: canvasTex(cv), transparent: true, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false, name: 'way-stencil' }); m.position.set(W.hw - 0.004, 2.0, 22.4); m.rotation.y = -Math.PI / 2;
    const cv2 = stencilCanvas(font, 512, 256, [{ text: 'C 00', x: 256, y: 128, size: 170, track: 0.5 }], { seed: 37, wear: 0.9 }), m2 = add(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: canvasTex(cv2), transparent: true, roughness: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), { cast: false, name: 'way-door-stencil', to: leaf });
    m2.position.set(-(D.w - 0.012) / 2, 1.72, -0.027); m2.rotation.y = Math.PI; }

  // ---- DUST. In the air round the end of the gangway, in the light of the lamp box (read through its own shadow map: the gangway's grating and whoever stands on it
  //      cut their shapes out of it), and going down the well WITH the one that falls: the motes stay where they are in the world while their box follows him
  //      (api.dustY), so they go up past him: slowly when time is stretched, as streaks when it is not. And in the stair well, in the light that comes up the flight.
  const dustBox = new THREE.Box3(V3(-3.6, -4.5, -4.6), V3(3.6, 4.5, 3.6)), dustH = dustBox.max.y - dustBox.min.y, dustY0 = dustBox.min.y;
  const dust = opts.dust === false ? null : createDust({ bounds: dustBox, count: opts.draft ? 24000 : 80000, intensity: opts.dustGain ?? 2.0, flowScale: 2.4, flowAmp: 0.3, ambient: new THREE.Color(0.012, 0.016, 0.024), drift: [0.004, 0.0, 0.003], seed: 23 });
  if (dust) { dust.addLight(shaft.lights.key, { shadow: true, outside: 1 }); for (const l of [shaft.lights.foot[1], shaft.lights.foot[4]]) if (l) dust.addLight(l); dust.points.name = 'way-dust'; shaft.group.add(dust.points); }
  const dust2 = opts.dust === false ? null : createDust({ bounds: new THREE.Box3(V3(-W.hw + 0.03, 0.05, W.z0 + 0.1), V3(W.hw - 0.03, 6.4, W.z1 - 0.1)), count: opts.draft ? 12000 : 40000, intensity: 2.6, flowScale: 1.8, seed: 29 });
  if (dust2) { dust2.addLight(shaft.lights.door, { shadow: true, outside: 0 }); dust2.points.name = 'way-dust-stair'; group.add(dust2.points); }
  const ring = (x, at, len = 0.16, f = 31) => (x < at ? 0 : Math.exp(-(x - at) * 3 / len) * Math.sin((x - at) * f * 2 * Math.PI));
  const api = { group, plan: WAY, flight, leaf, treadAt, T1, T2, start: { her1: 0, her2: 0 }, dust, dust2, dustY: 0,      // start: scene seconds at which each set-up begins (src/film/endscene.js sets them); dustY: how far down the dust's box is (the shaft's own y of the one that falls, 0 or less)
    /** Every sub-frame, with the shaft's own update (src/world/shaft.js calls it): the dust. */
    update(t, ctx) { if (dust) { dust.update(t, ctx); const y = Math.min(0, api.dustY), u = dust.uniforms; u.uBoxMin.value.y = dustY0 + y; u.uDrift.value.y = Math.abs(t) > 1e-6 ? (0.02 * t - y) / (dustH * t) : 0; } if (dust2) dust2.update(t, ctx); },
    /** Every sub-frame: the door and the flight's shudder. tau = scene seconds. */
    pose(tau) { const x2 = tau - api.start.her2, g = clamp((x2 - T2.hit) / T2.give), u = clamp((x2 - T2.hit - T2.give) / T2.swing), a = x2 < T2.hit ? 0 : T2.crack * g * g + (T2.open - T2.crack) * (1 - Math.pow(1 - u, 2.4)) - 0.2 * Math.max(0, ring(x2, T2.hit + T2.give + T2.swing, 0.5, 2.1)) * (x2 > T2.hit + T2.give + T2.swing ? 1 : 0);
      leaf.rotation.y = -a; const x1 = tau - api.start.her1; let sh = 0; for (let k = -1; k < 6; k++) sh += ring(x1, T1.t0 + k * T1.per, 0.13, 27); flight.position.y = -0.0035 * sh; flight.position.x = 0.0012 * sh; },
    /** HER in a set-up, x seconds into it: { hip: [x, y, z] her pelvis' own point on the ground she runs on, yaw, feet: { L, R: { p: [x, y, z], up, pitch } }, phase, lean }. */
    her(name, x) { if (name === 'her1') { const u = (x - T1.t0) / T1.per, k = Math.floor(u), f = u - k, foot = sg => { const mine = (kk => (((kk % 2) + 2) % 2 === 0 ? 1 : -1) === sg);
          // the last step this foot landed and its next one (it lands on every second step of the sequence)
          let a = k; while (!mine(a)) a--; const b = a + 2, pa = treadAt(T1.k0 + 2 * a), pb = treadAt(T1.k0 + 2 * b), w = clamp((u - (a + 0.42)) / 1.58), e = w * w * (3 - 2 * w); return { p: [sg * 0.1, lerp(pa[1], pb[1], e) + 0.2 * Math.sin(Math.PI * w) * (1 - 0.3 * w), lerp(pa[2], pb[2], e) - 0.02], up: Math.sin(Math.PI * w), pitch: -34 * Math.sin(Math.PI * w) * (1 - w) + 6 * w }; };
        const zc = treadAt(T1.k0)[2] - (u - 0.45) * 2 * S.going, yc = S.top - ((S.zTop - zc) / S.going + 0.5) * S.rise; return { hip: [0, yc, zc], yaw: Math.PI, feet: { L: foot(1), R: foot(-1) }, phase: u, bob: 0.03 * Math.cos(2 * Math.PI * u), lean: 14 }; }
      const z = T2.z0 - T2.v * x + T2.lag * sm((x - T2.hit + 0.03) / (T2.give + 0.06)); return { hip: [0.02, 0, z], yaw: Math.PI, run: true, hit: T2.hit, lean: 6 }; },
    /** The lens of a set-up (the shaft's own metres), x seconds into it; hips: where her pelvis is. */
    // her1: on a tread near the foot of the flight, between the stringers, looking up it: her feet come down at the lens two treads to a step; the last comes down before it.
    // her2: in the dark passage, at the height of her hips: the door; it is thrown open and she comes through at the lens.
    cam(name, x, hips) { if (name === 'her1') { const k = T1.k0 + 8, [, y, z] = treadAt(k), sh = 0.006 * [0, 1, 2, 3, 4].reduce((s, j) => s + ring(x, T1.t0 + j * T1.per, 0.12, 21), 0);
        return { pos: [0.34, y + 0.11 + sh, z - 0.16], look: [-0.02, y + 1.05 + sh * 2 - 0.1 * x, z + 1.75], focal: 22, fstop: 2.8, focusOn: hips ? [hips[0], hips[1] + 0.25, hips[2]] : [0, y + 0.8, z + 1.2], sway: 0.003, near: 0.03 }; }
      return { pos: [-0.22, 1.0, 17.7 - 0.1 * x], look: [0.03, 1.14, D.z], focal: 28, fstop: 2.8, focusOn: [0.02, 1.2, Math.min(D.z + 0.4, hips ? hips[2] : D.z)], sway: 0.004 }; },
    /** The shaft's lamps for a set-up: values for shaft.params (src/film/endscene.js look()). The door's spot becomes the stair well's lamp; two foot lamps become the bulkheads' glow. */
    // (her1: the lamp hangs behind the lens, high on the right wall, and shines up the flight: nothing of it can come into the frame, over her head or anywhere.
    //  her2: it hangs in the stair well, to one side, behind the door wall: what comes through the doorway is a blade of its light on the floor and its rim on her, not a glow behind her head)
    light(name) { return name === 'her1' ? { door: 2400, doorHaze: 0.5, doorAt: [1.05, 4.3, 21.9], doorTo: [-0.15, 1.7, 25.9], doorAngle: 0.46, doorSize: 0.25, foot: 9, footEach: [1, 0, 0, 0, 0, 0], footAt: { 0: [lampAt[0][0] + 0.12, lampAt[0][1], lampAt[0][2]] }, key: 0, fill: 0.05, fillGround: [0.02, 0.016, 0.012], tag: 0, tagLight: 0 }
      : { door: 2600, doorHaze: 0.3, doorAt: [1.0, 2.9, 22.9], doorTo: [-0.25, 0.5, 19.2], doorAngle: 0.4, doorSize: 0.2, foot: 7, footEach: [1, 0, 0, 0, 0, 0], footAt: { 0: [lampAt[1][0], lampAt[1][1], lampAt[1][2] + 0.14] }, key: 0, fill: 0.11, fillGround: [0.03, 0.03, 0.035], tag: 0, tagLight: 0 }; },
    lampMat };
  return api;
}
