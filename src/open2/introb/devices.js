// devices.js (v11 introB metro, round two). THE PHONE, RE-MADE AS AN OBJECT. The owner, 30 Nov 21:10: "their phones are shit ... Has to look like a fucking iPhone ...
// Where's the button? Where's the home button? ... Why's his finger through me". A present-day slab phone, generic (no maker's mark, no maker's exact design): a satin
// metal band with rounded corners and a fine chamfer, a glass front with a thin black border and a display whose corners are round, a camera's punch hole, an earpiece slot,
// a power key on one side and two volume keys on the other, a glass back with a raised camera island (three lenses in metal rings, a flash); the display shows the clip in a
// player: a LIVE badge and the count of those watching at the top, a line of progress with its knob and LIVE at the foot, the home bar under it; the front glass mirrors the car.
//   dressPhone(ph, { env, seed, hero, zoom, focus, gain })   empties metro2's phone group (ph.group: the hand already holds it) and builds this one in it: the same outer size
//   (71 x 148 x 7.8 mm), so every hold stands. ph.screen is the new display (the clip's plane), ph.size its size.
import * as THREE from 'three';
import { clipMaterial } from './clipscreen.js';
const W = 0.071, H = 0.148, T = 0.0078, R = 0.0105, BZ = 0.0021, DW = W - 2 * BZ, DH = H - 2 * BZ, DR = R - BZ;
const rrShape = (w, h, r) => { const S = new THREE.Shape(), x = w / 2, y = h / 2; S.moveTo(-x + r, -y); S.lineTo(x - r, -y); S.absarc(x - r, -y + r, r, -Math.PI / 2, 0); S.lineTo(x, y - r); S.absarc(x - r, y - r, r, 0, Math.PI / 2); S.lineTo(-x + r, y); S.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); S.lineTo(-x, -y + r); S.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return S; };
/** a flat rounded rectangle facing +z whose uv runs 0 .. 1 over its own box */
const rrPlane = (w, h, r) => { const g = new THREE.ShapeGeometry(rrShape(w, h, r), 10), p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / w + 0.5; uv[i * 2 + 1] = p.getY(i) / h + 0.5; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
let KIT = null;
function kit(env) { if (KIT) return KIT;
  const bodyG = new THREE.ExtrudeGeometry(rrShape(W, H, R), { depth: T - 0.0016, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 3, curveSegments: 12 }); bodyG.translate(0, 0, -(T - 0.0016) / 2);
  const frontG = rrPlane(W - 0.0012, H - 0.0012, R - 0.0006), backG = rrPlane(W - 0.0012, H - 0.0012, R - 0.0006); backG.rotateY(Math.PI);
  const dispG = rrPlane(DW, DH, DR);
  const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
  const cyl = (r, d, x, y, z, seg = 24) => { const g = new THREE.CylinderGeometry(r, r, d, seg); g.rotateX(Math.PI / 2); g.translate(x, y, z); return g; };
  const ui = (() => { const c = document.createElement('canvas'), S = 8; c.width = Math.round(DW * 1000 * S); c.height = Math.round(DH * 1000 * S); const g = c.getContext('2d'), w = c.width, h = c.height, mm = S;
    const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + ww - r, y); g.quadraticCurveTo(x + ww, y, x + ww, y + r); g.lineTo(x + ww, y + hh - r); g.quadraticCurveTo(x + ww, y + hh, x + ww - r, y + hh); g.lineTo(x + r, y + hh); g.quadraticCurveTo(x, y + hh, x, y + hh - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); };
    // a soft shade at the head and the foot, so that the player's marks read over any picture
    let gr = g.createLinearGradient(0, 0, 0, 22 * mm); gr.addColorStop(0, 'rgba(0,0,0,0.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, 22 * mm);
    gr = g.createLinearGradient(0, h - 26 * mm, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.62)'); g.fillStyle = gr; g.fillRect(0, h - 26 * mm, w, 26 * mm);
    g.textBaseline = 'middle'; g.font = `700 ${3.0 * mm}px "Rooms Cond", "Arial Narrow", sans-serif`;
    g.fillStyle = '#e5322b'; rr(4.5 * mm, 10.5 * mm, 11.5 * mm, 4.6 * mm, 1.1 * mm); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(6.9 * mm, 12.8 * mm, 0.8 * mm, 0, 7); g.fill(); g.fillText('LIVE', 8.4 * mm, 13.0 * mm);
    g.fillStyle = 'rgba(20,22,26,0.72)'; rr(17.2 * mm, 10.5 * mm, 15.5 * mm, 4.6 * mm, 1.1 * mm); g.fill(); g.fillStyle = '#ffffff'; g.fillText('48.2K watching', 18.6 * mm, 13.0 * mm);
    g.font = `700 ${3.3 * mm}px "Rooms Cond", "Arial Narrow", sans-serif`; g.fillText('RELEASE REVIEW: GLM 5.4', 4.5 * mm, h - 19.5 * mm); g.font = `500 ${2.6 * mm}px "Rooms Cond", "Arial Narrow", sans-serif`; g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText('Halden channel 1', 4.5 * mm, h - 15.6 * mm);
    g.fillStyle = 'rgba(255,255,255,0.35)'; rr(4.5 * mm, h - 11.6 * mm, w - 9 * mm, 0.7 * mm, 0.35 * mm); g.fill(); g.fillStyle = '#e5322b'; rr(4.5 * mm, h - 11.6 * mm, w - 9 * mm - 1.2 * mm, 0.7 * mm, 0.35 * mm); g.fill(); g.beginPath(); g.arc(w - 5.7 * mm, h - 11.25 * mm, 1.15 * mm, 0, 7); g.fill();
    g.fillStyle = '#ffffff'; rr(w / 2 - 12.5 * mm, h - 4.6 * mm, 25 * mm, 1.15 * mm, 0.57 * mm); g.fill();      // the home bar
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; })();
  const bandM = [0x8d9096, 0x2b2d31, 0xb9b2a4, 0x56657a].map(c => new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: 0.34, envMap: env, envMapIntensity: 1.25, clearcoat: 0.2, clearcoatRoughness: 0.3 }));
  const backM = [0x9a9da3, 0x1b1c1f, 0xcfc8ba, 0x44536a].map(c => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.15, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35, envMap: env, envMapIntensity: 0.9 }));
  KIT = { bodyG, frontG, backG, dispG, ui, bandM, backM,
    // v11 lastfix: (glassM below) the watcher on cut r3o, finding 1: a white dot on the tip of the speaker's nose for the whole dwell on the rider's phone: the screen's own small lamp (donut.js GL, 5 cm before the glass, not drawn) mirrored in this pane at the picture's middle (found by switching off: lamp off or pane off, no dot). The pane keeps the car's mirror (its envMap) and takes no lamp's direct light.
    blackM: new THREE.MeshPhysicalMaterial({ color: 0x020203, metalness: 0.1, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03, envMap: env, envMapIntensity: 1.6 }),
    lensM: new THREE.MeshPhysicalMaterial({ color: 0x04060b, metalness: 0.9, roughness: 0.04, clearcoat: 1, envMap: env, envMapIntensity: 3 }),
    ringM: new THREE.MeshStandardMaterial({ color: 0xa9adb3, metalness: 1, roughness: 0.22, envMap: env, envMapIntensity: 1.4 }),
    glassM: (() => { const m = new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 1, roughness: 0.04, envMap: env, envMapIntensity: 2.2, transparent: true, opacity: 0.13, depthWrite: false }); m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n  reflectedLight.directDiffuse = vec3(0.0); reflectedLight.directSpecular = vec3(0.0);'); }; m.customProgramCacheKey = () => 'introb-phone-glass-nolamp'; return m; })() /* v11 lastfix */,
    flashM: new THREE.MeshStandardMaterial({ color: 0xfff3d0, roughness: 0.4 }),
    keysR: box(0.0011, 0.019, 0.0026, W / 2 + 0.0003, 0.020, 0), keysL: (() => { const a = box(0.0011, 0.011, 0.0026, -W / 2 - 0.0003, 0.031, 0), b = box(0.0011, 0.011, 0.0026, -W / 2 - 0.0003, 0.016, 0), c = box(0.0011, 0.0055, 0.0026, -W / 2 - 0.0003, 0.046, 0); const p = [], n = []; for (const g of [a, b, c]) { const q = g.toNonIndexed(); p.push(...q.attributes.position.array); n.push(...q.attributes.normal.array); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; })(),
    holeG: new THREE.CircleGeometry(0.00165, 24), slotG: new THREE.PlaneGeometry(0.011, 0.00055),
    islandG: (() => { const g = new THREE.ExtrudeGeometry(rrShape(0.033, 0.034, 0.008), { depth: 0.0012, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0004, bevelOffset: -0.0004, bevelSegments: 2, curveSegments: 8 }); g.rotateY(Math.PI); g.translate(-W / 2 + 0.0215, H / 2 - 0.022, -T / 2); return g; })(),
    rings: [[-0.0285, 0.0575], [-0.0285, 0.0445], [-0.0165, 0.051]].map(([x, y]) => [cyl(0.0058, 0.0013, x, y, -T / 2 - 0.0019), cyl(0.0043, 0.0014, x, y, -T / 2 - 0.0020)]),
    flashG: cyl(0.0019, 0.0006, -0.0165, 0.062, -T / 2 - 0.0016, 16) };
  return KIT; }
export const PHONE2 = { w: W, h: H, t: T, dw: DW, dh: DH };
export function dressPhone(ph, o = {}) { const K = kit(o.env || null), G = ph.group, k = Math.floor(((o.seed || 0) * 0.6180339887 % 1) * K.bandM.length);
  for (const q of [...G.children]) G.remove(q);
  const add = (g, m, sh = true) => { const x = new THREE.Mesh(g, m); x.castShadow = sh; x.receiveShadow = sh; x.frustumCulled = false; G.add(x); return x; };
  add(K.bodyG, K.bandM[k]); const fr = add(K.frontG, K.blackM, false); fr.position.z = T / 2 + 0.00002; const bk = add(K.backG, K.backM[k], false); bk.position.z = -T / 2 - 0.00002;
  add(K.keysR, K.bandM[k]); add(K.keysL, K.bandM[k]); add(K.islandG, K.backM[k]); for (const [a, b] of K.rings) { add(a, K.ringM, false); add(b, K.lensM, false); } add(K.flashG, K.flashM, false);
  // the display: the clip (an upright crop of the speaker), the player's marks over it, the punch hole, the glass's mirror of the car over all
  const mat = clipMaterial('phone', { aspect: DW / DH, fit: 'cover', focus: o.focus || [0.555, 0.56], zoom: o.zoom || 1.1, gain: o.gain ?? 3.6 });
  const disp = add(K.dispG, mat, false); disp.position.z = T / 2 + 0.00012; disp.name = 'introb-phone-display';
  const um = new THREE.MeshBasicMaterial({ map: K.ui, transparent: true, depthWrite: false, fog: false }); um.toneMapped = false; um.color.setScalar((o.gain ?? 3.6) * 0.8); const u = add(K.dispG, um, false); u.position.z = T / 2 + 0.00018; u.renderOrder = 2;
  const hole = add(K.holeG, K.blackM, false); hole.position.set(0, DH / 2 - 0.0052, T / 2 + 0.00024); hole.renderOrder = 3;
  const slot = add(K.slotG, new THREE.MeshBasicMaterial({ color: 0x0b0b0c }), false); slot.position.set(0, H / 2 - 0.0011, T / 2 + 0.00006);
  const gl = add(K.frontG, K.glassM, false); gl.position.z = T / 2 + 0.0003; gl.renderOrder = 4;
  ph.screen = disp; ph.mat = mat; ph.size = [DW, DH]; ph.gain = o.gain ?? 3.6; ph.dark = true; return ph; }

// ---- THE TABLET (round three): 245 x 170 x 6.5 mm, held on its long side: the same family as the phone (metal band, black border, round display corners, a camera's dot in the
// long border), the clip filling its display, the player's marks over it. dressTablet(tb, { env, gain, focus }) builds it in tb.group (donut.js seats the group and scales it).
export function dressTablet(tb, o = {}) { const TW = 0.245, TH = 0.170, TT = 0.0065, B = 0.0075, dw = TW - 2 * B, dh = TH - 2 * B, G = tb.group, env = o.env || null;
  const add = (g, m) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.castShadow = true; G.add(x); return x; };
  const body = new THREE.ExtrudeGeometry(rrShape(TW, TH, 0.012), { depth: TT - 0.0016, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 3, curveSegments: 12 }); body.translate(0, 0, -(TT - 0.0016) / 2);
  add(body, new THREE.MeshPhysicalMaterial({ color: 0x9a9da3, metalness: 1, roughness: 0.34, envMap: env, envMapIntensity: 1.25 }));
  const black = new THREE.MeshPhysicalMaterial({ color: 0x020203, metalness: 0.1, roughness: 0.06, clearcoat: 1, envMap: env, envMapIntensity: 1.6 });
  const fr = add(rrPlane(TW - 0.0012, TH - 0.0012, 0.0114), black); fr.position.z = TT / 2 + 0.00002; fr.castShadow = false;
  const mat = clipMaterial('phone', { aspect: dw / dh, fit: 'cover', focus: o.focus || [0.555, 0.52], zoom: 1, grid: [1640, 1140], gain: o.gain ?? 4 });
  const disp = add(rrPlane(dw, dh, 0.005), mat); disp.position.z = TT / 2 + 0.00012; disp.castShadow = false; disp.name = 'introb-tablet-display';
  { const c = document.createElement('canvas'), S = 6; c.width = Math.round(dw * 1000 * S); c.height = Math.round(dh * 1000 * S); const g = c.getContext('2d'), w = c.width, h = c.height, mm = S;
    const rr = (x, y, ww, hh, r) => { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + ww - r, y); g.quadraticCurveTo(x + ww, y, x + ww, y + r); g.lineTo(x + ww, y + hh - r); g.quadraticCurveTo(x + ww, y + hh, x + ww - r, y + hh); g.lineTo(x + r, y + hh); g.quadraticCurveTo(x, y + hh, x, y + hh - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); };
    let gr = g.createLinearGradient(0, 0, 0, 20 * mm); gr.addColorStop(0, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, 20 * mm); gr = g.createLinearGradient(0, h - 22 * mm, 0, h); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.6)'); g.fillStyle = gr; g.fillRect(0, h - 22 * mm, w, 22 * mm);
    g.textBaseline = 'middle'; g.font = `700 ${4.2 * mm}px "Rooms Cond", "Arial Narrow", sans-serif`; g.fillStyle = '#e5322b'; rr(6 * mm, 6 * mm, 16 * mm, 6.4 * mm, 1.5 * mm); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(9.4 * mm, 9.2 * mm, 1.1 * mm, 0, 7); g.fill(); g.fillText('LIVE', 11.4 * mm, 9.5 * mm);
    g.fillStyle = 'rgba(20,22,26,0.72)'; rr(24 * mm, 6 * mm, 22 * mm, 6.4 * mm, 1.5 * mm); g.fill(); g.fillStyle = '#fff'; g.fillText('48.2K watching', 26 * mm, 9.5 * mm); g.font = `700 ${4.6 * mm}px "Rooms Cond", "Arial Narrow", sans-serif`; g.fillText('RELEASE REVIEW: GLM 5.4', 6 * mm, h - 15 * mm);
    g.fillStyle = 'rgba(255,255,255,0.35)'; rr(6 * mm, h - 9.5 * mm, w - 12 * mm, 0.9 * mm, 0.45 * mm); g.fill(); g.fillStyle = '#e5322b'; rr(6 * mm, h - 9.5 * mm, w - 14 * mm, 0.9 * mm, 0.45 * mm); g.fill(); g.beginPath(); g.arc(w - 8 * mm, h - 9.05 * mm, 1.5 * mm, 0, 7); g.fill();
    g.fillStyle = '#fff'; rr(w / 2 - 22 * mm, h - 4.4 * mm, 44 * mm, 1.3 * mm, 0.65 * mm); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const um = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false }); um.toneMapped = false; um.color.setScalar((o.gain ?? 4) * 0.8); const u = add(rrPlane(dw, dh, 0.005), um); u.position.z = TT / 2 + 0.00018; u.renderOrder = 2; u.castShadow = false; }
  const hole = add(new THREE.CircleGeometry(0.0016, 20), black); hole.position.set(0, TH / 2 - B / 2, TT / 2 + 0.0002); hole.castShadow = false;
  const gl = add(rrPlane(TW - 0.0012, TH - 0.0012, 0.0114), new THREE.MeshStandardMaterial({ color: 0x000000, metalness: 1, roughness: 0.04, envMap: env, envMapIntensity: 2.2, transparent: true, opacity: 0.12, depthWrite: false })); gl.position.z = TT / 2 + 0.0003; gl.renderOrder = 4; gl.castShadow = false;
  tb.screen = disp; tb.size = [dw, dh]; tb.gain = o.gain ?? 4; tb.dark = true; return tb; }
