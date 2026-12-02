// phone.js (v11 introB; THE PHONE BUILDER'S FILE). The second screen: a rider's phone in the second carriage. Contract: lab/v11/introB/ARCH.md; hooks: hooks.js
// (cast, install -> { update(s) }); the picture: clipscreen.js clipMaterial('phone', ...). Trail: lab/v11/introB/phone/NOTES.md, README.md.
//
// WHAT IS BUILT. metro2's rider on the cross seat by the second car's door (seed 31: plan.js HERO.phone) WATCHES A VIDEO ON ITS PHONE. The phone is TURNED ON ITS SIDE
// and held in BOTH hands (its top to the rider's left): the clip is 16:9, and upright it would be a strip 37 mm high with the speaker's head 4 mm of it; on its side
// the screen is 141 x 65 mm and the clip fills it ('cover'), pinched up on the speaker (zoom 1.9: head and shoulders), so that the lips can be read from over the
// shoulder. The two thumbs rest on the glass's two ENDS (the outer tenth of the picture: the wall of the speaker's room), the fingers lie behind it; nothing is over
// the speaker. The rider is posed HERE (un.ibPose: donut.js then leaves it alone): seated and swayed as metro2 seats and sways everybody (the same clock: the riders'
// slowed one), both arms to the phone, the head down to it; now and then the right thumb lifts off the glass and comes back (it is not a statue), the head tips a
// little, it blinks.
//   the picture     clipMaterial('phone', rot 3): the shared still for the voice's instant (lips match by construction: clipscreen.js prepare), OLED sub-pixels close to
//   the player      nothing: a video watched full screen hides its controls (a thin line of progress along the picture's foot is built and OFF: ?k introB.phone.bar);
//                   the display's corners are rounded (a black frame over the picture's four square corners)
//   the glass       a pane over the screen that ADDS only what glass adds (the lamps' and the room's reflection: 4 % and Fresnel), finger marks in its roughness
//   its light       on the rider's visor and shell (the android's own screen light, look.setScreen: the lit rectangle, tinted by the still's mean colour) and a
//                   small lamp before the glass (not drawn: it is the screen) for the thumbs, the chest and the seat: SHARED.mean x candela, so it moves as the clip does
// Numbers that can be given from the page without touching this file: ?k={"introB":{"phone":{ "zoom":1.9, "focus":[0.555,0.612], "gain":5, "bar":1, "grip":{ "a":4, "w":24, "pad":[0.001,0.058] }, "sweep":1 }}}.
// Nothing here runs with the switch off (hooks.js is not called).
import * as THREE from 'three';
import { IB } from './cut.js';
import { HERO } from './plan.js';
import { clipMaterial, SHARED } from './clipscreen.js';

const V3 = THREE.Vector3, DEG = Math.PI / 180, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, lerp = (a, b, k) => a + (b - a) * k;
const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
/** a bump 0 -> 1 -> 0 over [a, b] (smooth) */
const bump = (x, a, b) => { const k = (x - a) / (b - a); return k <= 0 || k >= 1 ? 0 : Math.sin(Math.PI * k) ** 2; };

/** THE GRIP's numbers (degrees, metres). The phone's own frame as it is held: x up the picture, y to the reader's LEFT (its top), z out of the glass.
 *    a, w    the left hand behind the left end: its fingers run inward and up by `a` in the phone's plane, and the palm is turned inward by `w` (the end of the phone
 *            sits in the crook of thumb and fingers; the right hand is its mirror image)
 *    thumb   the thumb's table [in, down, roll, curl2, curl3] (pose.js HAND); pad: where its pad rests on the glass [x up the picture, y from the middle to the end]
 *    curl    [middle joint, end joint] of the four fingers; their knuckles' curl is FOUND at install so that each tip rests on the phone's back */
const GRIP = { a: 4, w: 24, r: 0, thumb: [30, -15, 34, 24, 18], pad: [0.001, 0.058], curl: [52, 30], spread: { Index: -4, Middle: -1, Ring: 2, Pinky: 6 } };      // (the fingers drawn together: all four stay behind the phone, none shows past its long edges)
/** where it is held (the rider's own space: x its left, y up, z before it; sH = its seat) and how: lie = how much flatter than square to its eyes, left = how far
 *  its face is turned to its left (the aisle: the lens's side), the clip's crop */
const HOLD = { x: 0.012, y: 0.47, z: 0.305, lie: 0.10, left: 0.10, zoom: 1.9, focus: [0.555, 0.612], gain: 5.0, cd: 0, glow: 5 };

export function cast({ RIDERS }) { const R = RIDERS.find(r => r.seed === HERO.phone.seed); if (!R) throw new Error('no rider of seed ' + HERO.phone.seed);
  R.ib = 'phone'; R.act = 'thumb'; R.high = 1; R.feed = 2; }      // (a phone is built for it; if this file's pose fails, metro2's own `thumb` stands)

export async function install({ rig, units, PHONE, tools }) {
  const un = units.find(u => u.o.ib === 'phone'); if (!un || !un.phone) throw new Error('the phone rider was not built');
  const KP = (rig.K && rig.K.introB && typeof rig.K.introB === 'object' && rig.K.introB.phone) || {}, G = { ...GRIP, ...(KP.grip || {}) }, H = { ...HOLD, ...KP };
  const { pose, lookMod } = tools, ph = un.phone, R = un.o, r = un.rig, env = rig.env || null;
  // ---- the picture ----
  const mat = clipMaterial('phone', { aspect: PHONE.sw / PHONE.sh, fit: 'cover', focus: H.focus, zoom: H.zoom, rot: 3, grid: [540, 1170], gain: H.gain }); ph.screen.material = mat;
  for (const q of ph.group.children) if (q.material === ph.statMat) q.visible = false;      // (metro2's status bar: a video played full screen has none)
  ph.gain = H.gain; ph.dark = true;
  // ---- the player: a line of progress along the picture's foot (the phone's -x edge; it runs from the reader's left, +y, to the right) ----
  const lit = v => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(v, v, v), fog: false, transparent: true, opacity: 0.85 }); m.toneMapped = false; return m; };
  const LEN = PHONE.sh * 0.78, barX = -PHONE.sw / 2 + 0.0024, zUI = PHONE.t / 2 + 0.00032;
  const track = new THREE.Mesh(new THREE.PlaneGeometry(0.00034, LEN), lit(0.5)); track.position.set(barX, 0, zUI);
  const fillG = new THREE.PlaneGeometry(0.00048, 1); fillG.translate(0, -0.5, 0); const fill = new THREE.Mesh(fillG, lit(2.6)); fill.position.set(barX, LEN / 2, zUI + 0.00002);
  const knob = new THREE.Mesh(new THREE.CircleGeometry(0.00085, 20), lit(2.8)); knob.position.set(barX, LEN / 2, zUI + 0.00004);
  for (const q of [track, fill, knob]) { q.frustumCulled = false; q.renderOrder = 2; q.visible = !!KP.bar; ph.group.add(q); }      // (OFF unless ?k introB.phone.bar: across the speaker's shirt it read as a scratch; a video watched full screen hides its controls)
  // the display's rounded corners (a black frame whose opening is a rounded rectangle: the picture's four square corners are under it)
  { const hw = PHONE.sw / 2, hh = PHONE.sh / 2, e = 0.0006, rr = 0.0044, S = new THREE.Shape(); S.moveTo(-hw - e, -hh - e); S.lineTo(hw + e, -hh - e); S.lineTo(hw + e, hh + e); S.lineTo(-hw - e, hh + e); S.closePath();
    const O = new THREE.Path(); O.moveTo(-hw + rr, -hh); O.lineTo(hw - rr, -hh); O.quadraticCurveTo(hw, -hh, hw, -hh + rr); O.lineTo(hw, hh - rr); O.quadraticCurveTo(hw, hh, hw - rr, hh); O.lineTo(-hw + rr, hh); O.quadraticCurveTo(-hw, hh, -hw, hh - rr); O.lineTo(-hw, -hh + rr); O.quadraticCurveTo(-hw, -hh, -hw + rr, -hh); S.holes.push(O);
    const fm = new THREE.MeshBasicMaterial({ color: 0x030304, fog: false }); fm.toneMapped = false; const frame = new THREE.Mesh(new THREE.ShapeGeometry(S, 10), fm); frame.position.z = PHONE.t / 2 + 0.0004; frame.frustumCulled = false; frame.name = 'introb-phone-corners'; ph.group.add(frame); }
  // ---- the glass: a pane that adds only its reflections; the finger marks are rougher (a thumb's smear at each end, a swipe's trail down its length, prints) ----
  const smear = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d'), W = 256, Hh = 512; g.fillStyle = 'rgb(0,20,0)'; g.fillRect(0, 0, W, Hh);      // (green = roughness: 20 / 255 x 1.0)
    const blob = (x, y, rx, ry, rot, a) => { g.save(); g.translate(x, y); g.rotate(rot); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(0,150,0,${a})`); gr.addColorStop(0.6, `rgba(0,120,0,${a * 0.6})`); gr.addColorStop(1, 'rgba(0,120,0,0)'); g.scale(rx, ry); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); };
    for (let k = 0; k < 7; k++) blob(30 + 196 * hash(k * 13 + 2), 30 + 452 * hash(k * 17 + 3), 13, 17, 3 * hash(k * 19), 0.5);                                               // (prints)
    for (const y of [34, 478]) for (let k = 0; k < 4; k++) blob(96 + 22 * k, y + 8 * (hash(k * 23 + y) - 0.5), 26, 20, 0.4, 0.45);                                              // (where the two thumbs rest when it is held on its side)
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t; })();
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x000000, metalness: 0, roughness: 1, roughnessMap: smear, envMap: env, envMapIntensity: KP.env ?? 1.2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(PHONE.w - 0.003, PHONE.h - 0.003), glassM); glass.position.z = PHONE.t / 2 + 0.00045; glass.frustumCulled = false; glass.renderOrder = 3; glass.name = 'introb-phone-glass'; ph.group.add(glass);
  // ---- its light: a small lamp before the glass (not drawn) ----
  const lamp = new THREE.PointLight(0xffffff, 0, 1.0, 2); lamp.name = 'introb-phone-light'; r.root.add(lamp);

  // ---- THE GRIP ----
  // the left hand's axes in the phone's frame (columns: its fingers' line, the back of its hand's side, its thumb's side); the right hand is the mirror image in y
  const ca = Math.cos(G.a * DEG), sa = Math.sin(G.a * DEG);
  const qL = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(sa, -ca, 0), new V3(0, 0, -1), new V3(ca, sa, 0)))
    .multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), G.w * DEG)).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), G.r * DEG));
  const qR = (() => { const X = new V3(1, 0, 0).applyQuaternion(qL), Y = new V3(0, 1, 0).applyQuaternion(qL), Z = new V3(0, 0, 1).applyQuaternion(qL), M = v => new V3(v.x, -v.y, v.z);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(M(X).negate(), M(Y), M(Z))); })();
  const gL = new V3(G.pad[0], G.pad[1], PHONE.t / 2 + 0.0004), gR = new V3(G.pad[0], -G.pad[1], PHONE.t / 2 + 0.0004);
  // a point of the LEFT hand (the hand bone's frame) in the phone's frame, for a finger table already set on the rig
  const qLi = qL.clone().invert(), inPhone = (q, pad) => q.clone().sub(pad).applyQuaternion(qL).add(gL);
  const table = { Thumb: G.thumb.slice(), Index: [30, G.curl[0], G.curl[1], G.spread.Index], Middle: [30, G.curl[0], G.curl[1], G.spread.Middle], Ring: [30, G.curl[0], G.curl[1], G.spread.Ring], Pinky: [30, G.curl[0], G.curl[1], G.spread.Pinky] };
  const FN = ['Index', 'Middle', 'Ring', 'Pinky'], back = -PHONE.t / 2;
  const tipZ = f => { r.setHand('L', table); const pad = r.handPoint('L', 'thumbPad', new V3()), tip = r.handPoint('L', f.toLowerCase() + 'Tip', new V3()); return inPhone(tip, pad); };
  try { // each finger's knuckle is curled until its tip's ball rests on the back (a millimetre in: it presses)
    for (const f of FN) { const rad = pose.fingerRadius(f), want = back - rad + 0.0008; let lo = -10, hi = 95; const at = m => { table[f][0] = m; return tipZ(f).z; };
      const zlo = at(lo), zhi = at(hi); if ((zlo - want) * (zhi - want) > 0) { table[f][0] = Math.abs(zlo - want) < Math.abs(zhi - want) ? lo : hi; continue; }
      for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2, z = at(mid); if ((z - want) * (zlo - want) > 0) lo = mid; else hi = mid; } table[f][0] = (lo + hi) / 2; }
    r.setHand('L', table); const pad = r.handPoint('L', 'thumbPad', new V3()), f3 = v => '[' + [v.x, v.y, v.z].map(x => (x * 1000).toFixed(0)).join(',') + ']';
    const hb = r.bones.LeftHand, hq = r.cq(hb).invert(), hp = r.cp(hb), loc = b => r.cp(b).sub(hp).applyQuaternion(hq);
    console.log(`[introB] phone grip (mm, the phone's frame: x up the picture, y to the reader's left, z out of the glass; half size ${(PHONE.w * 500).toFixed(1)} x ${(PHONE.h * 500).toFixed(1)}, back z ${(back * 1000).toFixed(1)}): wrist ${f3(inPhone(new V3(0, 0, 0), pad))} palm ${f3(inPhone(r.handPoint('L', 'palm', new V3()), pad))} heel ${f3(inPhone(r.handPoint('L', 'heel', new V3()), pad))}`
      + ` knuckles ${FN.map(f => f3(inPhone(loc(r.bones['LeftHand' + f + '1']), pad))).join(' ')} thumb1 ${f3(inPhone(loc(r.bones.LeftHandThumb1), pad))} thumbTip ${f3(inPhone(r.handPoint('L', 'thumbTip', new V3()), pad))} tips ${FN.map(f => f3(inPhone(r.handPoint('L', f.toLowerCase() + 'Tip', new V3()), pad))).join(' ')} curls ${FN.map(f => table[f][0].toFixed(0)).join(',')}`);
  } catch (e) { console.error('[introB] phone: the grip was not fitted: ' + e.message, e.stack); }
  if (KP.sweep) { const f3 = v => [v.x, v.y, v.z].map(x => (x * 1000).toFixed(0)).join(','), hb = r.bones.LeftHand, out = [];      // (a table of grips, for the builder: ?k introB.phone.sweep)
    for (const a of [0, 20, 40]) for (const w of [0, 20, 40]) for (const dn of [-15, 0, 15, 30]) for (const inn of [0, 15, 30]) for (const ro of [0, 30]) { const c2 = Math.cos(a * DEG), s2 = Math.sin(a * DEG);
      const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(s2, -c2, 0), new V3(0, 0, -1), new V3(c2, s2, 0))).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(0, 0, 1), w * DEG)).multiply(new THREE.Quaternion().setFromAxisAngle(new V3(1, 0, 0), ro * DEG));
      r.setHand('L', { ...table, Thumb: [inn, dn, G.thumb[2], G.thumb[3], G.thumb[4]] }); const pad = r.handPoint('L', 'thumbPad', new V3()), hq = r.cq(hb).invert(), hp = r.cp(hb), loc = b => r.cp(b).sub(hp).applyQuaternion(hq), ip = v => v.clone().sub(pad).applyQuaternion(q).add(gL);
      out.push(`a${a} w${w} r${ro} dn${dn} in${inn}: wr ${f3(ip(new V3()))} k1 ${f3(ip(loc(r.bones.LeftHandIndex1)))} k4 ${f3(ip(loc(r.bones.LeftHandPinky1)))} th1 ${f3(ip(loc(r.bones.LeftHandThumb1)))} tip ${f3(ip(r.handPoint('L', 'thumbTip', new V3())))}`); }
    console.log('[introB] phone sweep\n' + out.join('\n')); r.setHand('L', table); }

  // ---- THE POSE (instead of donut.js's poseUnit for this rider): perf = the riders' slowed clock (frames), lp = the lens in the first car ----
  const Qp = new THREE.Quaternion(), MM = new THREE.Matrix4(), W1 = new V3(), W2 = new V3(), W3 = new V3(), tint = new THREE.Color(), sH = un.sH, seed = R.seed; let told = false;
  const st = { u: 0 };
  un.ibPose = (unit, perf, lp, s) => { try {
    const tau = perf / 24, xA = un.off + R.x, sw = tools.sway(tau, xA), sw2 = tools.sway(tau - 0.22, xA), u = s && Number.isFinite(s.u) ? s.u : st.u; st.u = u;
    const blink = lookMod.androidBlink ? lookMod.androidBlink(tau + seed * 0.37, seed) : 1, breath = Math.sin(TAU * 0.24 * tau + 1.3);
    // the phone before its chest, its face to its eyes, a little to its left (the aisle); it rides the car's sway a moment after the body does
    const c = new V3(H.x + 0.003 * sw2, sH + H.y + 0.004 * sw + 0.0025 * breath, H.z + 0.002 * Math.sin(TAU * 0.11 * tau + 2)), eye = new V3(0, sH + 0.78, 0.10);
    const pz = eye.clone().sub(c).normalize(); pz.y += H.lie; pz.x += H.left; pz.normalize();
    const tilt = (1.6 * sw2 + 1.0 * Math.sin(TAU * 0.17 * tau + seed)) * DEG, py = new V3(Math.cos(tilt), Math.sin(tilt), 0); py.addScaledVector(pz, -py.dot(pz)).normalize(); const px = new V3().crossVectors(py, pz);
    Qp.setFromRotationMatrix(MM.makeBasis(px, py, pz));
    const at = g => g.clone().applyQuaternion(Qp).add(c).toArray();
    // the right thumb leaves the glass and comes back, twice in the pass (screen frames u: the window is 152 .. 230); the left one only shifts its weight
    const lift = bump(u, 168, 190) * 0.9 + bump(u, 204, 220) * 0.5, tL = table.Thumb.slice(), tR = table.Thumb.slice(); tR[1] += 10 * lift; tR[0] -= 13 * lift; tR[3] -= 6 * lift; tL[3] += 1.5 * Math.sin(TAU * 0.31 * tau);
    const P = pose.seatedPose({ seatHeight: sH, lean: 4, hunch: 0.42, side: 2.2 * sw, hipsX: 0.006 * sw, twist: 2.5 * Math.sin(tau * 0.37 + seed) + 2, headRoll: -2 * sw2 + 2.5 * Math.sin(TAU * 0.09 * tau + 0.6), footZ: 0.42 + 0.03 * hash(seed), footSpread: 0.10 + 0.03 * hash(seed * 3),
      look: [c.x * 0.8 + 0.012 * Math.sin(TAU * 0.13 * tau), c.y + 0.012 + 0.006 * Math.sin(TAU * 0.21 * tau + 1), c.z + 0.02],
      armL: { target: at(gL), point: 'thumbPad', pointPose: table, quat: Qp.clone().multiply(qL), pole: [0.72, -0.62, -0.30], twist: 0.7, hang: 0 }, fingersL: { ...table, Thumb: tL },
      armR: { target: at(gR), point: 'thumbPad', pointPose: table, quat: Qp.clone().multiply(qR), pole: [-0.72, -0.62, -0.30], twist: 0.7, hang: 0 }, fingersR: { ...table, Thumb: tR } });
    r.apply(P); ph.group.position.copy(c); ph.group.quaternion.copy(Qp);
    if (!told) { told = true; console.log(`[introB] phone: posed; reach short by ${JSON.stringify(r.diag || {})}`); }
    tools.eyes(un, { open: 0.86 * blink, look: [0, -0.05] }, { eyeSmile: 0.12 });
    // the player's line
    const k = clamp((SHARED.still < 0 ? 0 : SHARED.still) / (IB.STILLS - 1)); fill.scale.y = Math.max(1e-4, LEN * k); knob.position.y = LEN / 2 - LEN * k;
    // its light: on its own visor and shell (the lit rectangle: right = the reader's right = the phone's -y, up = the phone's +x), and the small lamp before the glass
    const on = mat.uniforms.uOn.value, mean = SHARED.mean, mx = Math.max(mean.r, mean.g, mean.b, 1e-3), lum = clamp(SHARED.luma * 3.2, 0.25, 1.2) * on;
    tint.setRGB(mean.r / mx, mean.g / mx, mean.b / mx).lerp(new THREE.Color(1, 1, 1), 0.25);
    if (un.look.setScreen) { const m = ph.screen; m.updateWorldMatrix(true, false); const e = m.matrixWorld.elements; W1.setFromMatrixPosition(m.matrixWorld); W2.set(-e[4], -e[5], -e[6]).normalize().multiplyScalar(PHONE.sh / 2); W3.set(e[0], e[1], e[2]).normalize().multiplyScalar(PHONE.sw / 2);
      un.look.setScreen(null, W1, W2, W3, H.glow * H.gain * lum, { tint, mirror: 0.9 }); }
    lamp.position.copy(c).addScaledVector(pz, 0.05); lamp.color.copy(tint); lamp.intensity = H.cd * lum;
    return true;
  } catch (e) { if (!told) { told = true; console.error('[introB] phone: the pose FAILED (metro2\'s own stands): ' + e.message, e.stack); } return false; } };
  return { un, mat, glass, lamp, table, update(s) { st.u = s.u; } };
}
