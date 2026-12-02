// aurora.js (v11 introB metro, rounds two and three). THE CITY'S GREAT PUBLIC SCREEN: what stands round the field of lamps that billboard.js builds, and the light it throws.
// The owner, 30 Nov 21:50: "The billboard has to be magnificent ... beautiful ... amazingly futuristic". Round three (the director: "a flat rectangle hung on a wall of pale
// slats: it reads as a sign on a shed"): the field is 44 x 25 m now (cut.js IB.BB: its foot is two metres over the train's roof, its head eight metres under his window) and
// CURVED (billboard.js: a shallow bowl, its edges four metres forward of its middle); everything here follows that curve and that size.
//   THE FINS     on each side fourteen tall fins of lamps that carry the picture's outermost strip out into the night on the same arc, lower and dimmer outwards
//   THE CROWN    a comb of light blades over the top edge, tallest in the middle, and a shorter one hanging under the foot
//   THE LINES    a bar of white light along the top and the foot of the field, following its curve
//   THE BAND     a running band of words OVER the field's head (round three: it was under its foot, where the film's captions go)
//   THE PLATE    a red disc and LIVE over the left fins
//   THE THROW    (round three) the picture's light on the train's roof below (a long additive pool that takes the picture's mean colour, streaked along the cars) and a
//                second pool on the viaduct's deck beside the rail; things of the place's late pass (src/open2/late.js), as billboard.js's own halo and wall wash are
//   STANDBY      (round three) when the field goes blank the fins, the blades and the lines fall to a cold blue ember and stay: the dive past the dark face is lit by them
// The billboard's group: +x = the viewer's right, y up, +z out from the wall; the field is W x H about the origin, its middle at z = 0, its edges at z = sag(HW).
//   const au = createAurora(bb, { W, H, R, K });   au.update(on, seconds, standby)
import * as THREE from 'three';
import { clipMaterial, SHARED } from './clipscreen.js';
import { lateMaterial } from '../late.js';
import { IB } from './cut.js';
const DEG = Math.PI / 180;
export const sagOf = (x, R) => (R ? R - Math.sqrt(Math.max(0, R * R - x * x)) : 0);      // (R 0: a flat field)
/** bend a flat geometry (in the field's plane) on to the bowl */
export const bend = (g, R, x0 = 0, z0 = 0) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + sagOf(p.getX(i) + x0, R) + z0); p.needsUpdate = true; g.computeVertexNormals(); return g; };
export function createAurora(bb, { W, H, R = 60, K = {} }) {
  const group = bb.group, HW = W / 2, HH = H / 2, S = W / 17.78, G = new THREE.Group(); G.name = 'introb-aurora'; group.add(G);
  const gain = K.auGain ?? 4.6, lit = [], fins = [], zE = sagOf(HW, R);
  const basic = k => { const m = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false, side: THREE.DoubleSide }); m.toneMapped = false; lit.push([m, k]); return m; };
  // ---- THE FINS ----
  for (const s of [-1, 1]) { let x = s * (HW + 0.75 * S), z = zE + 0.05, ang = R ? Math.asin(HW / R) : 0; const n = 14, w = 0.46 * S, gap = 0.62 * S;
    for (let i = 0; i < n; i++) { ang += (2.0 + i * 0.6) * DEG; const h = H + 3.2 * S - i * 0.62 * S - 0.9 * S * Math.abs(Math.sin(i * 1.9)), cx = x + s * Math.cos(ang) * w / 2, cz = z + Math.sin(ang) * w / 2;
      const mat = clipMaterial('led', { aspect: w / h, fit: 'cover', focus: [s < 0 ? 0.02 : 0.98, 0.5], zoom: 1, grid: [14, Math.round(h * 11)], gain: gain * Math.pow(0.86, i) * 1.25 });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(cx, 0.4 * S * Math.sin(i * 1.3), cz); m.rotation.y = -s * ang; m.frustumCulled = false; m.name = 'introb-aurora-fin'; G.add(m); fins.push(mat);
      x += s * (Math.cos(ang) * w + gap); z += Math.sin(ang) * (w + gap); } }
  // ---- THE LINES ----
  { const m = basic(2.6); for (const y of [HH + 0.42 * S, -HH - 0.42 * S]) { const g = bend(new THREE.PlaneGeometry(W + 0.9 * S, 0.16 * S, 64, 1), R, 0, 0.12); const q = new THREE.Mesh(g, m); q.position.y = y; q.frustumCulled = false; G.add(q); } }
  // ---- THE CROWN ----
  { const n = 17; for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, x = u * (HW - 0.4 * S), hT = (1.2 + 7.5 * Math.pow(1 - Math.abs(u), 1.6) + 0.9 * Math.sin(i * 2.4)) * S * 0.55, hB = (0.6 + 2.6 * Math.pow(1 - Math.abs(u), 1.2)) * S * 0.5, k = 0.55 + 0.45 * (1 - Math.abs(u)), z = sagOf(x, R) + 0.10;
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.26 * S, hT, 0.45), basic(1.7 * k)); a.position.set(x, HH + 2.6 * S + hT / 2, z); G.add(a);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.26 * S, hB, 0.45), basic(1.1 * k)); c.position.set(x, -HH - 0.9 * S - hB / 2, z); G.add(c); } }
  // ---- THE BAND of words, over the field's head ----
  let band = null;
  { const cv = document.createElement('canvas'); cv.width = 4096; cv.height = 96; const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 4096, 96); g.textBaseline = 'middle'; g.font = '700 64px "Rooms Cond", "Arial Narrow", sans-serif';
    const words = ['LIVE', 'RELEASE REVIEW', 'GLM 5.4', 'HALDEN CHANNEL 1', '48,217 WATCHING', 'THE CANDIDATE SITS TOMORROW', 'HALL 04']; let x = 30, i = 0;
    while (x < 3900) { const t = words[i % words.length]; if (t === 'LIVE') { g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(x + 16, 48, 14, 0, 7); g.fill(); x += 44; } g.fillStyle = t === 'LIVE' ? '#ff3b30' : '#ffffff'; g.fillText(t, x, 50); x += g.measureText(t).width + 40; g.fillStyle = '#7f8794'; g.fillRect(x - 24, 44, 8, 8); i++; if (x > 3500 && i % words.length === 0) break; }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.repeat.set(0.62, 1);
    const m = new THREE.MeshBasicMaterial({ map: t, color: 0x000000, fog: false }); m.toneMapped = false; band = { m, t }; const q = new THREE.Mesh(bend(new THREE.PlaneGeometry(W + 0.9 * S, 0.95 * S, 64, 1), R, 0, 0.14), m); q.position.y = HH + 1.35 * S; q.frustumCulled = false; G.add(q); }
  // ---- THE PLATE ----
  let badge = null;
  { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 192; const g = cv.getContext('2d'); g.fillStyle = '#050505'; g.fillRect(0, 0, 512, 192); g.fillStyle = '#ff3b30'; g.beginPath(); g.arc(96, 96, 46, 0, 7); g.fill(); g.fillStyle = '#ffffff'; g.font = '700 120px "Rooms Cond", "Arial Narrow", sans-serif'; g.textBaseline = 'middle'; g.fillText('LIVE', 180, 102);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t, color: 0x000000, fog: false }); m.toneMapped = false; badge = m; const q = new THREE.Mesh(new THREE.PlaneGeometry(4.2 * S, 1.575 * S), m); q.position.set(-HW - 3.6 * S, HH + 2.2 * S, zE + 2.2); q.rotation.y = 0.3; q.frustumCulled = false; G.add(q); }
  // ---- THE THROW: the picture's light on the train's roof and the viaduct's deck (late: added after the haze; the group's own metres: the rail is 10.6 .. 14.6 m before the
  //      field's middle and the train's roof 14.7 m under it) ----
  const pools = [], FC = IB.BB.face === 1 ? 1 : -1, ZR = (a, b) => { const p = FC * (a - IB.BB.c[2]), q = FC * (b - IB.BB.c[2]); return [Math.min(p, q), Math.max(p, q)]; };      // (O2 z -> the group's own)
  if (bb.late && IB.BB.yaw === undefined && !String(K.bbNo || '').includes('throw')) for (const [y, z0, z1, k, body] of [
    [13.28 - IB.BB.c[1], ...ZR(60.15, 63.85), 1.0, 'float lateShape() { vec2 p = vUv * 2.0 - 1.0; float rib = 0.72 + 0.28 * sin(vUv.x * 610.0) * sin(vUv.x * 37.0 + 1.3); return exp(-2.2 * p.x * p.x) * (1.0 - 0.75 * p.y * p.y) * rib; }'],
    [10.15 - IB.BB.c[1], ...ZR(64.0, 68.6), 0.45, 'float lateShape() { vec2 p = vUv * 2.0 - 1.0; return exp(-2.6 * p.x * p.x) * (1.0 - p.y * p.y); }']]) {
    const mat = lateMaterial({ color: [0, 0, 0], soft: 0.25, haze: true, body }), m = new THREE.Mesh(new THREE.PlaneGeometry(W * 2.2, z1 - z0), mat); m.rotation.x = -Math.PI / 2; m.position.set(0, y, (z0 + z1) / 2); m.frustumCulled = false; m.name = 'introb-aurora-throw'; bb.late.add(m); pools.push([mat, k]); }
  // ---- STANDBY: what the field shows once it has gone blank: a cold card, dim (it lights the dive past the face) ----
  let card = null;
  { const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 576; const g = cv.getContext('2d'), gr = g.createRadialGradient(512, 300, 40, 512, 300, 620); gr.addColorStop(0, '#16335e'); gr.addColorStop(1, '#040a16'); g.fillStyle = gr; g.fillRect(0, 0, 1024, 576);
    g.fillStyle = 'rgba(160,200,255,0.10)'; for (let y = 0; y < 576; y += 6) g.fillRect(0, y, 1024, 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#cfe2ff'; g.font = '700 86px "Rooms Cond", "Arial Narrow", sans-serif'; g.fillText('HALDEN CHANNEL 1', 512, 250); g.font = '500 44px "Rooms Cond", "Arial Narrow", sans-serif'; g.fillStyle = '#8fb4ee'; g.fillText('STAND BY', 512, 336);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshBasicMaterial({ map: t, color: 0x000000, fog: false, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }); m.toneMapped = false; card = m;
    const q = new THREE.Mesh(bend(new THREE.PlaneGeometry(W, H, 96, 1), R, 0, 0.04), m); q.frustumCulled = false; q.renderOrder = 3; G.add(q); }
  const COLD = [0.10, 0.20, 0.42];
  return { group: G,
    /** on: 0 .. 1 (the field's own); tt: seconds of screen time (the band runs); standby: 0 .. 1 (the cold ember after the blank) */
    update(on, tt, standby = 0) { const m = SHARED.mean, l = Math.max(0.05, SHARED.luma), k = gain * on, e = gain * standby * 2.2;
      for (const [mat, kk] of lit) mat.color.setRGB((0.45 + 0.55 * m.r / l) * kk * k * 0.5 + COLD[0] * kk * e, (0.45 + 0.55 * m.g / l) * kk * k * 0.5 + COLD[1] * kk * e, (0.45 + 0.55 * m.b / l) * kk * k * 0.5 + COLD[2] * kk * e);
      for (const f of fins) { f.uniforms.uOn.value = Math.max(on, 0); }
      const pk = (K.auThrow ?? 0.9) * gain * on; for (const [mat, kk] of pools) mat.uniforms.uLateColor.value.setRGB(m.r * pk * kk, m.g * pk * kk, m.b * pk * kk);
      if (card) card.color.setScalar((K.auCard ?? 1.6) * standby);
      if (band) { band.m.color.setScalar(k * 0.9); band.t.offset.x = (tt * 0.045) % 1; } if (badge) badge.color.setScalar(k * 0.9); } }; }
