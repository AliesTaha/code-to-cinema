// v11 owner21 metro2: THE WHOLE FILE IS RE-MADE (the owner, 30 Nov 18:15 and 18:25). NO DONUT, no gag, nobody out of the ordinary. The file keeps its name: place.js,
// the cut list and the switch `noDonut` read it by that name.
//
// donut.js: THE SUBWAY. Four seconds in the first two cars of the train on the viaduct marked INTAKE 01.
//
// The owner, word for word: "the bros did not approve of the donut ... We're going to go through the subway still ... instead of it being just one carriage, we're
// going to go through one carriage and then the next carriage, and then we're going to go out the window. We're not going to go through a donut. It's going to be just
// passengers in the thing, nothing out of the ordinary. We're just exploring the world." And at 18:25: "make the robots a bit busy. Put phones in their hands and
// laptops. Let them be typing, working, and scrolling phones. Don't just make them sit down like NPCs as well."
//
// What this file builds (all of it invented here; nothing from a known film; no image model): TWO CARRIAGES in the first car's own frame (donutplan.js: x along the
// car, +x its rear; y up from the rail's top; z across, +z north; the second car's middle is PITCH further along x), joined by an open doorway and a rubber gangway:
// the shell of `swarm`'s car with seven real lights a side (one broken in the first car: the way in; one let down in the second: the way out), long benches, a pair
// of cross seats by the second car's door, poles, rails of hand straps that swing, printed cards over the windows, a strip of light under each bench (NO lamp over
// or behind a head: the room's light comes from lamps that are not drawn); TWENTY-SEVEN of the film's white androids (assets/characters/pose.js,
// src/char/androidlook.js: cloned and dressed as the film dresses its candidates, no name bands), EVERY ONE BUSY: a thumb scrolling a lit phone, a finger of the
// other hand swiping one, two hands typing on a laptop on the knees (the screen lit, a line being written, a log running), a call with the phone at the ear and the
// free hand talking, two pairs who talk, one asleep against the glass with its phone gone dark in its lap, three at a strap reading or calling. Nobody sits with its
// hands on its knees. THE PHONE and THE LAPTOP are props built here (makePhone, makeLaptop): their screens are lit and their content moves; each one's light is given
// to its owner's visor and shell through the android's own screen light (look.setScreen: the true mirror image of the lit rectangle in the pane).
//
//   const dn = await createDonut(rig, { rig0, pose, lookMod });   group.add(dn.group);
//   dn.active(ts)            is page time ts inside the insert?
//   dn.update(ts, ctx, cam)  every sub-frame (place.js): the cars on the rail, everybody posed, the props in their hands, the straps, the screens
//   dn.frame(t, cam)         once a frame
// Everything is a pure function of the page time (two clocks: donutplan.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DONUT } from './donutcut.js';
import { PLACE, PITCH, DBG, carAt, lensAt, uOfPage } from './donutplan.js';
// v11 introB: (INTRO B's hooks: src/open2/introb/hooks.js; the marked lines below do nothing with the switch off)
import { INTROB_ON } from './introb/cut.js';
import * as IBH from './introb/hooks.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, u) => a + (b - a) * u, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, DEG = Math.PI / 180, TAU = Math.PI * 2;
const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const ramp = (u, a, b) => sm((u - a) / (b - a));
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const V3 = THREE.Vector3;

// ---- THE CARRIAGES' NUMBERS (a car's own frame, metres) ---------------------------------------------------------------------------------------------------------
export const CAR = { len: 11.6, half: 1.30, wall: 1.22, floor: 0.30, seat: 0.74, benchZ: 1.0,
  winX: [0, 1, 2, 3, 4, 5, 6].map(k => -4.35 + 1.45 * k), winHalf: 0.40, winY: [1.26, 2.10], glassZ: 1.262,
  railY: 2.28, railZ: 0.55, strapLen: 0.27, poleZ: 0.78, doorHalf: 0.36, doorTop: 2.16 };
/** the two cars: x0 = where its middle is in the first car's frame; cab / rear = its two inner end walls; winIn = the broken light (south side), winOut = the light let
 *  down (north side); openF / openR = an open doorway in its front / rear end; cross = the x of the pair of cross seats (they face the rear), or null */
export const CARS = [
  { x0: 0, cab: -3.95, rear: 5.72, bench: [-3.7, 5.5], poles: [-3.7, -1.45, 1.0, 3.75, 5.5], winIn: 1, winOut: -1, openF: false, openR: true, cross: null, tops: [-2.9, -0.5, 1.9, 4.4], floors: [[-1.0, 1], [2.2, -1], [4.6, 1]] },
  { x0: PITCH, cab: -5.72, rear: 5.72, bench: [-3.9, 5.5], poles: [-3.9, -0.725, 2.175, 5.5], winIn: -1, winOut: 2, openF: true, openR: false, cross: -4.6, tops: [-4.2, -1.6, 1.0, 3.6], floors: [[-3.0, -1], [0.4, 1]] },
];

/** WHO RIDES. car 0 | 1; side 'S' (the south bench, facing north) | 'N' (the north bench, facing south) | 'X' (a cross seat, facing the rear) | 'T' (on its feet at
 *  a strap: yaw in degrees, 0 = it faces north, 90 = the rear; rail = the side of the rail it holds; hand = the hand on the strap); x along ITS car; act = what it does:
 *    thumb   a phone in one hand, its thumb scrolling; the other hand on the seat beside it (high: the phone held up before its chest)
 *    swipe   a phone in one hand, a finger of the other swiping it
 *    laptop  a laptop on its knees, both hands typing
 *    call    a phone at its ear, the free hand talking          callT  the same on its feet, the free hand on a strap
 *    talk    it talks to the one beside it (mate: +1 | -1 in this list) with both hands        listen  it listens, its phone forgotten in its lap
 *    sleep   asleep against the glass, its phone gone dark in its lap
 *    read    on its feet, a strap in one hand, reading the phone in the other */
const RIDERS = [
  { car: 0, side: 'S', x: -1.90, s: 1.00, eye: '#dfe9ff', act: 'swipe', seed: 11, feed: 0 },
  { car: 0, side: 'S', x: -0.75, s: 0.95, eye: '#bfe8c4', act: 'call', seed: 12 },
  { car: 0, side: 'S', x: 0.55, s: 1.03, eye: '#dfe9ff', act: 'thumb', high: 1, glance: 1, seed: 13, feed: 2 },
  { car: 0, side: 'S', x: 1.80, s: 0.98, eye: '#ffe0b0', act: 'laptop', seed: 14 },
  { car: 0, side: 'S', x: 3.05, s: 1.02, eye: '#dfe9ff', act: 'swipe', seed: 15, feed: 1 },
  { car: 0, side: 'S', x: 4.35, s: 0.96, eye: '#bfe8c4', act: 'thumb', seed: 23, feed: 0 },
  { car: 0, side: 'N', x: -2.30, s: 1.03, eye: '#ffe0b0', act: 'talk', mate: 1, seed: 16 },
  { car: 0, side: 'N', x: -1.60, s: 0.94, eye: '#bfe8c4', act: 'listen', mate: -1, seed: 17, feed: 1 },
  { car: 0, side: 'N', x: 0.45, s: 1.00, eye: '#dfe9ff', act: 'thumb', seed: 18, feed: 1 },
  { car: 0, side: 'N', x: 1.70, s: 0.97, eye: '#ffe0b0', act: 'swipe', seed: 19, feed: 2 },
  { car: 0, side: 'N', x: 3.10, s: 1.01, eye: '#dfe9ff', act: 'laptop', seed: 24 },
  { car: 0, side: 'T', x: PLACE.reader[0], z: PLACE.reader[2], yaw: 90, rail: -1, hand: 'L', s: 1.00, eye: '#dfe9ff', act: 'read', hero: 1, seed: 20, feed: 0 },      // the lens goes over its right shoulder
  { car: 0, side: 'T', x: 2.30, z: -0.33, yaw: 180, rail: -1, hand: 'R', s: 0.98, eye: '#ffe0b0', act: 'read', seed: 21, feed: 1 },
  { car: 0, side: 'T', x: 4.25, z: 0.50, yaw: 0, rail: 1, hand: 'L', s: 1.04, eye: '#bfe8c4', act: 'callT', seed: 22 },
  { car: 1, side: 'X', x: -4.60, z: 0.84, s: 1.00, eye: '#dfe9ff', act: 'laptop', hero: 1, seed: 31 },                                                              // the lens goes over its left shoulder
  { car: 1, side: 'X', x: -4.60, z: -0.84, s: 0.97, eye: '#ffe0b0', act: 'swipe', seed: 32, feed: 2 },
  { car: 1, side: 'S', x: -3.20, s: 1.02, eye: '#bfe8c4', act: 'talk', mate: 1, seed: 33 },
  { car: 1, side: 'S', x: -2.50, s: 0.95, eye: '#dfe9ff', act: 'listen', mate: -1, seed: 34, feed: 0 },
  { car: 1, side: 'S', x: -1.30, s: 1.00, eye: '#ffe0b0', act: 'call', seed: 35 },
  { car: 1, side: 'S', x: -0.10, s: 0.98, eye: '#dfe9ff', act: 'thumb', seed: 36, feed: 1 },
  { car: 1, side: 'S', x: 1.30, s: 1.03, eye: '#bfe8c4', act: 'swipe', seed: 37, feed: 0 },
  { car: 1, side: 'S', x: 3.00, s: 0.96, eye: '#dfe9ff', act: 'thumb', high: 1, seed: 38, feed: 2 },
  { car: 1, side: 'N', x: -2.90, s: 1.00, eye: '#bfe8c4', act: 'sleep', seed: 39 },                                                                                 // asleep against the glass, beside the open light
  { car: 1, side: 'N', x: -0.20, s: 1.02, eye: '#dfe9ff', act: 'thumb', high: 1, seed: 40, feed: 2 },
  { car: 1, side: 'N', x: 1.20, s: 0.97, eye: '#ffe0b0', act: 'laptop', seed: 41 },
  { car: 1, side: 'N', x: 2.90, s: 1.00, eye: '#dfe9ff', act: 'call', seed: 42 },
  { car: 1, side: 'T', x: 0.50, z: -0.30, yaw: -90, rail: -1, hand: 'R', s: 1.01, eye: '#ffe0b0', act: 'read', glance: 1, seed: 43, feed: 0 },
];

// ---- small makers ---------------------------------------------------------------------------------------------------------------------------------------------
const sh = m => { m.castShadow = true; m.receiveShadow = true; return m; };
const boxG = (w, h, d, x, y, z, r = 0) => { const g = r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const tubeG = (a, b, r, seg = 10) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); const c = A.add(B).multiplyScalar(0.5); g.translate(c.x, c.y, c.z); return g; };
const meshOf = (geos, mat, name) => { const m = sh(new THREE.Mesh(geos.length === 1 ? geos[0] : mergeGeometries(geos.map(g => (g.index ? g.toNonIndexed() : g)).map(g => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; })), mat)); m.name = 'open2-donut-' + name; return m; };
/** a ribbon: a profile [[z, y], ...] across the car, drawn from x0 to x1 */
function ribbonG(profile, x0, x1, flip = false) { const pos = [], idx = []; profile.forEach(([z, y]) => { pos.push(x0, y, z, x1, y, z); });
  for (let i = 0; i < profile.length - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.map(() => 0).slice(0, pos.length / 3 * 2), 2)); g.setIndex(idx); const n = g.toNonIndexed(); n.computeVertexNormals(); return n; }
const rrect = (S, x0, y0, x1, y1, r) => { S.moveTo(x0 + r, y0); S.lineTo(x1 - r, y0); S.quadraticCurveTo(x1, y0, x1, y0 + r); S.lineTo(x1, y1 - r); S.quadraticCurveTo(x1, y1, x1 - r, y1); S.lineTo(x0 + r, y1); S.quadraticCurveTo(x0, y1, x0, y1 - r); S.lineTo(x0, y0 + r); S.quadraticCurveTo(x0, y0, x0 + r, y0); return S; };
function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const rr2 = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); };

// ---- THE PHONE -------------------------------------------------------------------------------------------------------------------------------------------------
/** Its own frame: x across its face (to the right of one who reads it), y up its length, z out of its screen. 71 x 148 x 7.8 mm. */
export const PHONE = { w: 0.071, h: 0.148, t: 0.0078, sw: 0.0655, sh: 0.1415, WIN: 0.54 };
/** where it lies in the hand that holds it (the hand bone's frame, LEFT hand: fingers +x, the palm faces -y, the thumb's side +z; x mirrors for the right): its
 *  back on the palm and the roots of the fingers, its top to the thumb's side, the fingers round its far edge, the thumb over its face */
const PH_IN_HAND = [0.100, -0.0375, 0.012];
// v11 introB metro: (round two: with the switch on the phone lies 42 mm further out (on the fingers, not in the palm) along the fingers and they are less curled: their tips come to its far edge, not over its glass)
const PH_IB = [0.142, -0.0375, 0.012];
const Q_PH = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(1, 0, 0), new V3(0, 0, 1), new V3(0, -1, 0)));      // the phone's axes in the hand's
/** the three feeds (256 x 1024, they wrap): 0 = a feed of posts (light), 1 = a talk in bubbles (dark), 2 = a wall of pictures (dark) */
function feedCanvas(kind) { return canvasTex(256, 1024, (g, W, H) => { const bar = (x, y, w, h, c, r = 4) => { g.fillStyle = c; rr2(g, x, y, w, h, r); g.fill(); };
  if (kind === 0) { g.fillStyle = '#f2f3f5'; g.fillRect(0, 0, W, H); const cols = ['#3d7bd9', '#d9763d', '#3da06a', '#8a55c9'];
    for (let p = 0; p < 4; p++) { const y = p * 256; g.fillStyle = '#ffffff'; g.fillRect(0, y + 6, W, 244); g.fillStyle = cols[p]; g.beginPath(); g.arc(30, y + 34, 16, 0, 7); g.fill(); bar(56, y + 20, 92 + 30 * (p % 2), 11, '#22252b'); bar(56, y + 38, 60, 8, '#9aa0a8');
      const gr = g.createLinearGradient(12, y + 62, 244, y + 190); gr.addColorStop(0, cols[(p + 1) % 4]); gr.addColorStop(1, cols[(p + 2) % 4]); g.fillStyle = gr; rr2(g, 12, y + 62, 232, 128, 10); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(70 + 40 * p, y + 110, 22, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.moveTo(12, y + 190); g.lineTo(90 + 22 * p, y + 132); g.lineTo(170, y + 172); g.lineTo(210, y + 150); g.lineTo(244, y + 190); g.fill();
      bar(12, y + 202, 200 - 24 * p, 9, '#3a3e46'); bar(12, y + 218, 150 + 18 * p, 9, '#3a3e46'); for (let k = 0; k < 3; k++) { g.strokeStyle = '#70757d'; g.lineWidth = 2.5; g.beginPath(); g.arc(22 + 34 * k, y + 240, 7, 0, 7); g.stroke(); } } }
  else if (kind === 1) { g.fillStyle = '#0e1216'; g.fillRect(0, 0, W, H); let y = 10, k = 0; while (y < H - 40) { const mine = hash(k * 3 + 1) < 0.45, lines = 1 + Math.floor(hash(k * 3 + 2) * 3), w = 90 + Math.floor(hash(k * 3 + 3) * 110), h = 16 + lines * 15; if (y + h > H - 8) break;
      bar(mine ? W - 12 - w : 12, y, w, h, mine ? '#2f7de1' : '#262c34', 11); for (let l = 0; l < lines; l++) bar((mine ? W - 12 - w : 12) + 10, y + 9 + l * 15, (l === lines - 1 ? 0.55 + 0.35 * hash(k * 7 + l) : 1) * (w - 20), 6, mine ? '#dce9fb' : '#b5bcc6', 3); y += h + (hash(k * 5) < 0.3 ? 22 : 8); k++; } }
  else { g.fillStyle = '#0b0b0d'; g.fillRect(0, 0, W, H); const cols = ['#e2553f', '#f0a43a', '#3fb6a0', '#4f7fe0', '#c45ad0', '#e9d14a', '#5ac06a', '#e07a9a'];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 2; c++) { const x = 4 + c * 126, y = r * 128 + 4, a = cols[(r * 2 + c) % 8], b = cols[(r * 3 + c * 5 + 3) % 8], gr = g.createLinearGradient(x, y, x + 122, y + 120); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; rr2(g, x, y, 122, 120, 8); g.fill();
      g.fillStyle = 'rgba(0,0,0,0.30)'; g.beginPath(); g.arc(x + 40 + 30 * hash(r * 9 + c), y + 70, 34, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.moveTo(x + 52, y + 46); g.lineTo(x + 76, y + 60); g.lineTo(x + 52, y + 74); g.fill(); bar(x + 8, y + 102, 60 + 40 * hash(r * 5 + c), 7, 'rgba(255,255,255,0.85)', 3); } } }); }
function makePhoneKit(env) {
  const body = new RoundedBoxGeometry(PHONE.w, PHONE.h, PHONE.t, 4, 0.0036), scr = new THREE.PlaneGeometry(PHONE.sw, PHONE.sh), stat = new THREE.PlaneGeometry(PHONE.sw, 0.0075);
  const bump = new RoundedBoxGeometry(0.026, 0.027, 0.0016, 2, 0.0008); bump.translate(-0.017, 0.053, -PHONE.t / 2 - 0.0006);
  const lens = (() => { const gs = []; for (const [x, y] of [[-0.0225, 0.0585], [-0.0115, 0.0475]]) { const g = new THREE.CylinderGeometry(0.0042, 0.0042, 0.0012, 20); g.rotateX(Math.PI / 2); g.translate(x, y, -PHONE.t / 2 - 0.0018); gs.push(g); } return mergeGeometries(gs); })();
  const key = boxG(0.0012, 0.016, 0.0022, PHONE.w / 2 + 0.0003, 0.018, 0, 0.0005);
  const mats = [0x1a1c20, 0xc9ccd2, 0x24303f, 0x3a2b2b].map(c => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.7, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.12, envMap: env, envMapIntensity: 1.1 }));
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0x08090b, metalness: 0.2, roughness: 0.08, clearcoat: 1, envMap: env, envMapIntensity: 1.5 }), lensM = new THREE.MeshPhysicalMaterial({ color: 0x05070c, metalness: 0.9, roughness: 0.05, clearcoat: 1, envMap: env, envMapIntensity: 2.5 });
  const feeds = [0, 1, 2].map(feedCanvas);
  const statT = [0, 1].map(dark => canvasTex(256, 32, (g, W, H) => { g.fillStyle = dark ? '#0b0b0d' : '#f2f3f5'; g.fillRect(0, 0, W, H); g.fillStyle = dark ? '#e8eaee' : '#1c1f24'; g.font = '700 20px "Rooms Mono", monospace'; g.textBaseline = 'middle'; g.fillText('18:4' + (dark ? '2' : '2'), 12, H / 2 + 1);
    for (let k = 0; k < 4; k++) g.fillRect(170 + k * 7, H / 2 + 6 - (k + 1) * 3, 5, (k + 1) * 3); g.strokeStyle = g.fillStyle; g.lineWidth = 1.5; g.strokeRect(210, H / 2 - 6, 30, 12); g.fillRect(212, H / 2 - 4, 19, 8); g.fillRect(241, H / 2 - 3, 2.5, 6); }));
  /** one phone: o.feed 0 | 1 | 2, o.seed (its case), o.gain (how bright its screen is) -> { group, screen (the lit plane), tex, gain } */
  return o => { const G = new THREE.Group(); G.name = 'open2-donut-phone'; const b = sh(new THREE.Mesh(body, mats[Math.floor(hash(o.seed * 7 + 3) * mats.length)])); G.add(b, sh(new THREE.Mesh(bump, glassM)), new THREE.Mesh(lens, lensM), new THREE.Mesh(key, b.material));
    const face = new THREE.Mesh(new THREE.PlaneGeometry(PHONE.w - 0.003, PHONE.h - 0.003), glassM); face.position.z = PHONE.t / 2 + 0.00005; G.add(face);
    const tex = feeds[o.feed ?? 0].clone(); tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, PHONE.WIN); tex.offset.set(0, hash(o.seed * 11)); tex.needsUpdate = true;
    const m = new THREE.MeshBasicMaterial({ map: tex, fog: false }); m.toneMapped = false; m.color.setScalar(o.gain ?? 2.6); const s = new THREE.Mesh(scr, m); s.position.z = PHONE.t / 2 + 0.0002; s.name = 'open2-donut-phone-screen'; G.add(s);
    const sm2 = new THREE.MeshBasicMaterial({ map: statT[o.feed === 0 ? 0 : 1], fog: false }); sm2.toneMapped = false; sm2.color.setScalar(o.gain ?? 2.6); const st = new THREE.Mesh(stat, sm2); st.position.set(0, PHONE.sh / 2 - 0.00375, PHONE.t / 2 + 0.0003); G.add(st);
    G.traverse(q => { q.frustumCulled = false; }); return { group: G, screen: s, mat: m, statMat: sm2, tex, gain: o.gain ?? 2.6, size: [PHONE.sw, PHONE.sh], dark: o.feed !== 0 }; }; }

// ---- THE LAPTOP ------------------------------------------------------------------------------------------------------------------------------------------------
/** Its own frame: the middle of its base's underside is the origin; x across, y up, the hinge at +z, the one who types at -z. 300 x 205 mm, the lid opened 108 degrees. */
export const LAPTOP = { w: 0.300, d: 0.205, t: 0.013, lid: 0.200, open: 108, sw: 0.286, sh: 0.179, ROW0: 52, LH: 34, X0: 70, CHARS: 30 };
const CODE_LINES = [
  [[0, 'def', 'k'], [4, 'route', 'f'], [9, '(units, line):', 'p']], [[4, 'ready', 'p'], [10, '=', 'o'], [12, '[]', 'p']], [[4, 'for', 'k'], [8, 'u', 'p'], [10, 'in', 'k'], [13, 'units:', 'p']], [[8, 'if', 'k'], [11, 'u.line', 'p'], [18, '==', 'o'], [21, 'line:', 'p']],
  [[12, 'ready.append(u)', 'p']], [[4, 'ready.sort(key=', 'p'], [20, 'by_stop', 'f'], [27, ')', 'p']], [[4, 'return', 'k'], [11, 'ready', 'p']], [], [[0, '# shift 3, car 2', 'c']], [[0, 'board', 'p'], [6, '=', 'o'], [8, 'route', 'f'], [13, '(day, ', 'p'], [19, "'L2'", 's'], [23, ')', 'p']],
  [[0, 'for', 'k'], [4, 'u', 'p'], [6, 'in', 'k'], [9, 'board:', 'p']], [[4, 'u.note(', 'p'], [11, "'on time'", 's'], [20, ')', 'p']], [[4, 'log.write(u.id)', 'p']], [[0, 'send', 'f'], [4, '(board)', 'p']], [], [[0, '# next: the late list', 'c']]];
function makeLaptopKit(env) {
  const L = LAPTOP, COL = { k: '#f0a44a', f: '#7fc4ff', p: '#d7dde6', o: '#9aa4b2', s: '#8fd694', c: '#5e6876' }; let CW = 15.6;
  const ed = canvasTex(1024, 640, (g, W, H) => { g.fillStyle = '#0f1218'; g.fillRect(0, 0, W, H); g.fillStyle = '#181c24'; g.fillRect(0, 0, W, 40); g.fillStyle = '#0f1218'; rr2(g, 8, 8, 168, 40, 6); g.fill(); g.font = '700 20px "Rooms Mono", monospace'; g.textBaseline = 'middle'; g.fillStyle = '#d7dde6'; g.fillText('route.py', 22, 25); g.fillStyle = '#5e6876'; g.fillText('late.py', 200, 25); g.fillText('L2.log', 318, 25);
    for (const [x, c] of [[960, '#e2553f'], [985, '#f0a43a'], [1010, '#5ac06a']]) { g.fillStyle = c; g.beginPath(); g.arc(x - 6, 20, 6, 0, 7); g.fill(); }
    g.font = '500 26px "Rooms Mono", monospace'; CW = g.measureText('MMMMMMMMMM').width / 10 || 15.6; g.fillStyle = '#12161d'; g.fillRect(0, 40, 60, H); g.fillStyle = '#1b2029'; g.fillRect(650, 40, 2, H);
    CODE_LINES.forEach((ln, r) => { const y = L.ROW0 + r * L.LH + L.LH / 2; g.fillStyle = '#4a5360'; g.textAlign = 'right'; g.fillText(String(r + 41), 50, y); g.textAlign = 'left'; for (const [c, t, k] of ln) { g.fillStyle = COL[k]; g.fillText(t, L.X0 + c * CW, y); } }); });
  const lg = canvasTex(256, 512, (g, W, H) => { g.fillStyle = '#0b0e13'; g.fillRect(0, 0, W, H); for (let r = 0; r < 16; r++) { const y = r * 32 + 16, ok = hash(r * 5 + 1) > 0.2; g.fillStyle = '#4a5360'; g.fillRect(10, y - 4, 44, 8); g.fillStyle = ok ? '#5ac06a' : '#f0a43a'; g.fillRect(62, y - 4, 22, 8); g.fillStyle = '#aeb6c2'; g.fillRect(92, y - 4, 50 + Math.floor(hash(r * 7 + 2) * 100), 8); } });
  lg.wrapT = THREE.RepeatWrapping; lg.needsUpdate = true;
  const keys = canvasTex(1024, 384, (g, W, H) => { g.fillStyle = '#17191d'; g.fillRect(0, 0, W, H); for (let r = 0; r < 5; r++) { const n = r === 4 ? 9 : 14 - (r % 2), kw = (W - 16) / n; for (let k = 0; k < n; k++) { const w = r === 4 && k === 4 ? kw : kw; g.fillStyle = '#24272d'; rr2(g, 8 + k * kw + 3, 8 + r * 74 + 3, w - 6, 68, 8); g.fill(); g.fillStyle = 'rgba(190,215,255,0.55)'; g.fillRect(8 + k * kw + 12, 8 + r * 74 + 14, 10, 12); } } });
  const alu = new THREE.MeshPhysicalMaterial({ color: 0xaeb3ba, metalness: 0.92, roughness: 0.36, envMap: env, envMapIntensity: 1.0 }), dark = new THREE.MeshPhysicalMaterial({ color: 0x2a2d33, metalness: 0.85, roughness: 0.4, envMap: env, envMapIntensity: 1.0 });
  const baseG = boxG(L.w, L.t, L.d, 0, L.t / 2, 0, 0.004), lidG = boxG(L.w, L.lid, 0.006, 0, L.lid / 2, 0.003, 0.003), hingeG = (() => { const g = new THREE.CylinderGeometry(0.0055, 0.0055, L.w * 0.72, 12); g.rotateZ(Math.PI / 2); g.translate(0, L.t - 0.001, L.d / 2 - 0.002); return g; })();
  const bezelG = new THREE.PlaneGeometry(L.w - 0.004, L.lid - 0.004); bezelG.rotateY(Math.PI); bezelG.translate(0, L.lid / 2, -0.0002);
  const scrG = new THREE.PlaneGeometry(L.sw, L.sh); scrG.rotateY(Math.PI);
  const keyG = new THREE.PlaneGeometry(0.276, 0.104); keyG.rotateX(-Math.PI / 2); keyG.rotateY(Math.PI); keyG.translate(0, L.t + 0.0004, 0.036);
  const padG = new THREE.PlaneGeometry(0.104, 0.064); padG.rotateX(-Math.PI / 2); padG.translate(0, L.t + 0.0004, -0.056);
  const keyM = new THREE.MeshStandardMaterial({ map: keys, roughness: 0.6, metalness: 0.2, emissive: 0xffffff, emissiveMap: keys, emissiveIntensity: 0.25 }), padM = new THREE.MeshPhysicalMaterial({ color: 0x8f949b, metalness: 0.9, roughness: 0.22, envMap: env });
  const bezelM = new THREE.MeshPhysicalMaterial({ color: 0x050607, roughness: 0.15, clearcoat: 1, envMap: env });
  const logoG = new THREE.PlaneGeometry(0.034, 0.006); logoG.translate(0, L.lid * 0.55, 0.0062);
  /** one laptop: o.seed, o.gain -> { group, screen, U } (U.uRow: the rows written so far and how far along the next; U.uLogT: the log's run) */
  return o => { const G = new THREE.Group(); G.name = 'open2-donut-laptop'; const body = o.seed % 2 ? dark : alu; G.add(sh(new THREE.Mesh(baseG, body)), new THREE.Mesh(hingeG, dark), new THREE.Mesh(keyG, keyM), new THREE.Mesh(padG, padM));
    const lid = new THREE.Group(); lid.position.set(0, L.t, L.d / 2 - 0.002); lid.rotation.x = (L.open - 90) * DEG; lid.add(sh(new THREE.Mesh(lidG, body)), new THREE.Mesh(bezelG, bezelM)); G.add(lid);
    const U = { uEd: { value: ed }, uLog: { value: lg }, uRow: { value: 9 }, uLogT: { value: 0 }, uGain: { value: o.gain ?? 4.2 }, uCw: { value: CW }, uCaret: { value: 1 } };
    const m = new THREE.ShaderMaterial({ uniforms: U, fog: false, toneMapped: false, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uEd, uLog; uniform float uRow, uLogT, uGain, uCw, uCaret; varying vec2 vUv;
        void main() { vec2 px = vec2(vUv.x * 1024.0, (1.0 - vUv.y) * 640.0); vec3 c = texture2D(uEd, vUv).rgb; const vec3 BG = vec3(0.0048, 0.0060, 0.0091);
          if (px.x < 650.0) { float r = floor((px.y - ${L.ROW0.toFixed(1)}) / ${L.LH.toFixed(1)}), r0 = floor(uRow), xr = ${L.X0.toFixed(1)} + fract(uRow) * ${L.CHARS.toFixed(1)} * uCw;
            if (px.x > 60.0 && px.y > ${L.ROW0.toFixed(1)} && (r > r0 || (r == r0 && px.x > xr))) c = BG;
            if (r == r0 && px.x > xr && px.x < xr + uCw * 0.62 && uCaret > 0.5) c = vec3(0.75, 0.80, 0.90); }
          else if (px.x > 652.0 && px.y > 40.0) c = texture2D(uLog, vec2((px.x - 652.0) / 372.0, fract(vUv.y * 0.55 - uLogT))).rgb;
          gl_FragColor = vec4(c * uGain, 1.0);
          #include <colorspace_fragment>
        }` });
    const s = new THREE.Mesh(scrG, m); s.position.set(0, L.lid / 2 + 0.002, -0.0006); s.name = 'open2-donut-laptop-screen'; lid.add(s);
    const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(2.2, 2.4, 2.8), fog: false }); lm.toneMapped = false; lid.add(new THREE.Mesh(logoG, lm));
    G.traverse(q => { q.frustumCulled = false; }); return { group: G, lid, screen: s, U, gain: o.gain ?? 4.2, size: [L.sw, L.sh] }; }; }

export async function createDonut(rig, { rig0, pose, lookMod }) {
  const K = (rig.K && rig.K.donut) || {}, env = rig.env || null, t00 = performance.now();
  if (K.cam) DBG.cam = K.cam; if (K.cams) DBG.cams = K.cams;
  if (INTROB_ON) IBH.cast({ RIDERS, CARS, CAR, K });      // v11 introB: (the two riders whose screens show the speaker: before anybody is built)
  const group = new THREE.Group(); group.name = 'open2-donut'; group.visible = false;
  const car = new THREE.Group(); car.name = 'open2-donut-car'; group.add(car);
  const cg = CARS.map((D, i) => { const g = new THREE.Group(); g.name = 'open2-donut-car' + i; g.position.x = D.x0; car.add(g); return g; });
  const C = CAR, col = a => new THREE.Color().setRGB(a[0], a[1], a[2]);
  { const CK = await import('../world/casekit.js').catch(() => null); if (CK && CK.fonts) { try { await CK.fonts(); } catch (e) {} } }
  // ---- materials ----
  const M = {
    paint: new THREE.MeshPhysicalMaterial({ color: col([0.034, 0.039, 0.050]), metalness: 0.5, roughness: 0.34, clearcoat: 0.55, clearcoatRoughness: 0.1, envMap: env, side: THREE.DoubleSide }),
    under: new THREE.MeshStandardMaterial({ color: col([0.026, 0.028, 0.032]), roughness: 0.7, metalness: 0.3 }),
    pale: new THREE.MeshStandardMaterial({ color: col([0.34, 0.35, 0.36]), roughness: 0.5, metalness: 0.3 }),
    panel: new THREE.MeshStandardMaterial({ color: 0xaab3ae, roughness: 0.52, metalness: 0.05, side: THREE.DoubleSide }),
    ceil: new THREE.MeshStandardMaterial({ color: 0xa9aca6, roughness: 0.75, side: THREE.DoubleSide }),
    floor: new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.42, metalness: 0.1 }),
    seat: new THREE.MeshPhysicalMaterial({ color: 0xa8742a, roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.4 }),
    seatDk: new THREE.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.6, metalness: 0.2 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xc9cdd1, roughness: 0.22, metalness: 0.95, envMap: env, envMapIntensity: 1.2 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.85, side: THREE.DoubleSide }), bellows: new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.7, side: THREE.DoubleSide }),
    strap: new THREE.MeshStandardMaterial({ color: 0x2b2c30, roughness: 0.8, side: THREE.DoubleSide }),
    ring: new THREE.MeshPhysicalMaterial({ color: 0xe6dcc4, roughness: 0.35, clearcoat: 0.5 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x9fb2b6, roughness: 0.03, metalness: 0, transparent: true, opacity: K.glass ?? (INTROB_ON ? 0.34 : 0.2), envMap: env, envMapIntensity: INTROB_ON ? 3.4 : 2.2, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false, side: THREE.DoubleSide }),
  };
  // v11 introB metro, round four: THE CARS' WEAR (only with the switch on): the wall panels carry scuffs, kick marks along the foot, streaks under the lights' sills and
  // the grey of hands by the doors; the benches are worn pale where riders sit and dark in the seams; the ceiling is stained at its joints.
  if (INTROB_ON) {
    const wall = canvasTex(1024, 1024, (g, W, H) => { g.fillStyle = '#b4bcb6'; g.fillRect(0, 0, W, H);
      const gr = g.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, 'rgba(40,36,30,0.55)'); gr.addColorStop(0.16, 'rgba(60,55,48,0.22)'); gr.addColorStop(0.32, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,24,30,0.12)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
      for (let i = 0; i < 260; i++) { const x = hash(i * 3) * W, y = H - Math.pow(hash(i * 3 + 1), 2.2) * H * 0.42, l = 8 + 60 * hash(i * 3 + 2); g.strokeStyle = `rgba(${hash(i * 7) < 0.5 ? '30,28,26' : '235,238,236'},${0.10 + 0.22 * hash(i * 11)})`; g.lineWidth = 1 + 2 * hash(i * 13); g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * (hash(i * 17) - 0.3), y + 6 * (hash(i * 19) - 0.5)); g.stroke(); }
      for (let i = 0; i < 26; i++) { const x = hash(i * 31 + 5) * W, y0 = H * (0.42 + 0.03 * hash(i * 37)), l = H * (0.05 + 0.2 * hash(i * 41)); const s2 = g.createLinearGradient(0, H - y0, 0, H - y0 + l); s2.addColorStop(0, 'rgba(50,46,40,0.32)'); s2.addColorStop(1, 'rgba(50,46,40,0)'); g.fillStyle = s2; g.fillRect(x, H - y0, 3 + 7 * hash(i * 43), l); }
      for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(0,0,0,${0.03 + 0.06 * hash(i * 5 + 9)})`; g.fillRect(hash(i * 2 + 77) * W, hash(i * 2 + 78) * H, 1 + 2 * hash(i * 3 + 79), 1 + 2 * hash(i * 3 + 80)); } });
    wall.wrapS = wall.wrapT = THREE.RepeatWrapping; wall.repeat.set(1 / 2.9, 1 / 1.93); wall.offset.set(0, -0.22 / 1.93); wall.needsUpdate = true; M.panel.map = wall; M.panel.color.set(0xffffff); M.panel.roughness = 0.6;
    const seat = canvasTex(1024, 128, (g, W, H) => { g.fillStyle = '#a8742a'; g.fillRect(0, 0, W, H); for (let k = 0; k < 8; k++) { const cx = (k + 0.5) * W / 8, r = g.createRadialGradient(cx, H * 0.5, 4, cx, H * 0.5, W / 15); r.addColorStop(0, 'rgba(226,186,120,0.55)'); r.addColorStop(1, 'rgba(226,186,120,0)'); g.fillStyle = r; g.fillRect(cx - W / 12, 0, W / 6, H); g.fillStyle = 'rgba(40,24,8,0.5)'; g.fillRect(k * W / 8 - 1.5, 0, 3, H); }
      for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${hash(i * 3 + 400) < 0.5 ? '0,0,0' : '255,230,190'},${0.05 + 0.08 * hash(i * 5 + 401)})`; g.fillRect(hash(i * 2 + 402) * W, hash(i * 2 + 403) * H, 2 + 6 * hash(i * 7 + 404), 1.5); } });
    seat.wrapS = THREE.RepeatWrapping; seat.repeat.set(2, 1); seat.needsUpdate = true; M.seat.map = seat; M.seat.color.set(0xffffff); M.seat.roughness = 0.62; M.seat.clearcoat = 0.12;
    M.ceil.color.set(0x8f938d); M.floor.roughness = 0.3; }
  const lit = (r, g, b) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(r, g, b), fog: false }); m.toneMapped = false; return m; };
  const floorTex = canvasTex(1024, 256, (g, W, H) => { g.fillStyle = '#2a2e33'; g.fillRect(0, 0, W, H); for (let i = 0; i < 2600; i++) { const x = hash(i * 2) * W, y = hash(i * 2 + 1) * H, a = 0.05 + 0.1 * hash(i * 5); g.fillStyle = hash(i * 9) < 0.5 ? `rgba(255,255,255,${a * 0.5})` : `rgba(0,0,0,${a})`; g.fillRect(x, y, 1 + 3 * hash(i * 3), 1); }
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0.25)'); gr.addColorStop(0.5, 'rgba(120,125,130,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0.25)'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.fillStyle = '#c9a227'; for (const x of [0.02, 0.975]) g.fillRect(x * W, 0, 6, H); for (let x = 0; x < W; x += 16) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x, 0, 1, H); } });
  const floorM = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.38, metalness: 0.05, envMap: env, envMapIntensity: 0.3 });
  // the printed cards
  const F1 = '700 %px "Rooms Cond", "Arial Narrow", sans-serif', f = px => F1.replace('%', px), cards = [
    (g, W, H) => { g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, W, H); g.fillStyle = '#16181c'; g.font = f(86); g.textBaseline = 'middle'; g.fillText('KEEP TO YOUR FILE', 40, H * 0.42); g.font = f(34); g.fillStyle = '#6a6d72'; g.fillText('HALDEN TRANSIT   LINE 2', 42, H * 0.82); },
    (g, W, H) => { g.fillStyle = '#16181c'; g.fillRect(0, 0, W, H); g.strokeStyle = '#e8e4d8'; g.lineWidth = 6; g.beginPath(); g.moveTo(60, H * 0.5); g.lineTo(W - 60, H * 0.5); g.stroke(); const st = ['STORE C', 'HIGH LEVEL', 'WALL FOOT', 'INTAKE 01', 'CENTRAL']; st.forEach((s, i) => { const x = 60 + i * (W - 120) / 4; g.fillStyle = i === 3 ? '#ffb347' : '#e8e4d8'; g.beginPath(); g.arc(x, H * 0.5, i === 3 ? 20 : 13, 0, 7); g.fill(); g.font = f(30); g.textAlign = 'center'; g.fillText(s, x, H * (i % 2 ? 0.80 : 0.24)); }); },
    (g, W, H) => { g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, W, H); const cx = H * 0.5, r = H * 0.33; g.strokeStyle = '#16181c'; g.lineWidth = 26; g.beginPath(); g.arc(cx, H * 0.5, r * 0.52, 0, 7); g.stroke(); g.strokeStyle = '#c8281e'; g.lineWidth = 15; g.beginPath(); g.arc(cx, H * 0.5, r, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx - r * 0.7, H * 0.5 - r * 0.7); g.lineTo(cx + r * 0.7, H * 0.5 + r * 0.7); g.stroke();
      g.fillStyle = '#16181c'; g.font = f(92); g.textBaseline = 'middle'; g.fillText('NO FOOD', H * 1.02, H * 0.36); g.font = f(60); g.fillText('ON LINE 2', H * 1.02, H * 0.72); },
    (g, W, H) => { g.fillStyle = '#e8e4d8'; g.fillRect(0, 0, W, H); g.fillStyle = '#16181c'; g.font = f(78); g.textBaseline = 'middle'; g.fillText('UNITS HOLD THE RAIL', 40, H * 0.42); g.font = f(34); g.fillStyle = '#6a6d72'; g.fillText('THE CAR DOES NOT WAIT', 42, H * 0.82); },
    (g, W, H) => { g.fillStyle = '#c8281e'; g.fillRect(0, 0, W, H); g.fillStyle = '#f3efe4'; g.font = f(84); g.textBaseline = 'middle'; g.fillText('NO HALT IN THE YARD', 40, H * 0.5); },
  ].map(d => canvasTex(768, 256, d));
  const nextT = canvasTex(512, 96, (g, W, H) => { g.fillStyle = '#050505'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffab3d'; g.font = '700 58px "Rooms Mono", monospace'; g.textBaseline = 'middle'; g.fillText('NEXT  INTAKE 01', 22, H / 2 + 2); g.fillStyle = 'rgba(0,0,0,0.55)'; for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 2); for (let x = 0; x < W; x += 6) g.fillRect(x, 0, 2, H); });

  // ---- ONE CAR: its shell, floor, benches, poles, rails, glass, cards, straps (into g, the car's own frame) ----
  const STRAPS = [], strapMeshes = [], streakMs = []; let streakU = null;
  function buildCar(g, D, ci) {
    { const out = [], inn = [], rub = [], pale = [], und = [], ceil = [], st = [];
      // the two side walls: an outer skin and an inner panel, seven lights each
      const wallShape = () => { const S = new THREE.Shape(); S.moveTo(-C.len / 2, 0.22); S.lineTo(C.len / 2, 0.22); S.lineTo(C.len / 2, 2.15); S.lineTo(-C.len / 2, 2.15); S.closePath(); for (const x of C.winX) S.holes.push(rrect(new THREE.Path(), x - C.winHalf, C.winY[0], x + C.winHalf, C.winY[1], 0.09)); return S; };
      for (const s of [-1, 1]) { const g1 = new THREE.ExtrudeGeometry(wallShape(), { depth: 0.035, bevelEnabled: false, curveSegments: 6 }); g1.translate(0, 0, s > 0 ? 1.265 : -1.30); out.push(g1);
        const g2 = new THREE.ExtrudeGeometry(wallShape(), { depth: 0.045, bevelEnabled: false, curveSegments: 6 }); g2.translate(0, 0, s > 0 ? 1.22 : -1.265); inn.push(g2);
        for (const x of C.winX) { const S = rrect(new THREE.Shape(), x - C.winHalf - 0.035, C.winY[0] - 0.035, x + C.winHalf + 0.035, C.winY[1] + 0.035, 0.12); S.holes.push(rrect(new THREE.Path(), x - C.winHalf + 0.012, C.winY[0] + 0.012, x + C.winHalf - 0.012, C.winY[1] - 0.012, 0.08)); const gg = new THREE.ExtrudeGeometry(S, { depth: 0.10, bevelEnabled: false, curveSegments: 6 }); gg.translate(0, 0, s > 0 ? 1.212 : -1.312); rub.push(gg); }
        pale.push(boxG(C.len, 0.07, 0.012, 0, 0.95, s * 1.305)); for (let k = 0; k < 8; k++) und.push(boxG(0.05, 0.9, 0.03, -5.075 + 1.45 * k, 0.72, s * 1.305)); }
      // the roof: `swarm`'s own line outside, a ceiling under it
      const prof = [[1.3, 2.15], [0.95, 2.86], [0.5, 3.0], [-0.5, 3.0], [-0.95, 2.86], [-1.3, 2.15]], profIn = [[1.22, 2.15], [1.10, 2.44], [0.88, 2.66], [0.45, 2.76], [-0.45, 2.76], [-0.88, 2.66], [-1.10, 2.44], [-1.22, 2.15]];
      out.push(ribbonG(prof, -C.len / 2, C.len / 2)); ceil.push(ribbonG(profIn, -C.len / 2, C.len / 2, true));
      // the ends: shut (a door with a small dark light), or an OPEN DOORWAY (its leaf slid away to the north, a steel frame)
      const endShape = (P, open) => { const S = new THREE.Shape(); S.moveTo(P[0][0], 0.22); P.forEach(([z, y]) => S.lineTo(z, y)); S.lineTo(P[P.length - 1][0], 0.22); S.closePath();
        if (open) { const h = new THREE.Path(); h.moveTo(-C.doorHalf, C.floor); h.lineTo(C.doorHalf, C.floor); h.lineTo(C.doorHalf, C.doorTop); h.lineTo(-C.doorHalf, C.doorTop); h.closePath(); S.holes.push(h); } return S; };
      const dk = [], lights = [];
      for (const [x, xin, open, sg] of [[-C.len / 2, D.cab, D.openF, -1], [C.len / 2, D.rear, D.openR, 1]]) {
        { const gg = new THREE.ShapeGeometry(endShape(prof, open)); gg.rotateY(-Math.PI / 2); gg.translate(x, 0, 0); out.push(gg); }
        { const gg = new THREE.ShapeGeometry(endShape(profIn, open)); gg.rotateY(-Math.PI / 2); gg.translate(xin, 0, 0); inn.push(gg); }
        if (!open) { und.push(boxG(0.08, 2.3, 1.3, x + sg * 0.02, 1.4, 0)); dk.push(boxG(0.03, 1.86, 0.72, xin - sg * 0.012, C.floor + 0.93, 0, 0.01)); lights.push(boxG(0.04, 0.34, 0.26, xin - sg * 0.02, 1.72, 0, 0.02)); }
        else { // the reveal of the doorway through the end's thickness, its steel frame, the leaf slid away, a yellow sill
          const x0 = Math.min(x, xin), x1 = Math.max(x, xin), xm = (x0 + x1) / 2, w = x1 - x0;
          for (const s of [-1, 1]) { st.push(boxG(w, C.doorTop - C.floor, 0.02, xm, (C.doorTop + C.floor) / 2, s * (C.doorHalf + 0.01))); st.push(boxG(0.035, C.doorTop - C.floor + 0.04, 0.035, xin - sg * 0.018, (C.doorTop + C.floor) / 2, s * (C.doorHalf + 0.018), 0.008)); }
          st.push(boxG(w, 0.02, 2 * C.doorHalf + 0.04, xm, C.doorTop + 0.01, 0)); st.push(boxG(0.035, 0.035, 2 * C.doorHalf + 0.07, xin - sg * 0.018, C.doorTop + 0.018, 0, 0.008));
          dk.push(boxG(0.028, 1.84, 0.70, xin - sg * 0.02, C.floor + 0.93, C.doorHalf + 0.39, 0.01)); lights.push(boxG(0.034, 0.34, 0.26, xin - sg * 0.022, 1.72, C.doorHalf + 0.39, 0.02));
          st.push(boxG(0.012, 0.9, 0.03, xin - sg * 0.04, 1.35, -C.doorHalf - 0.10, 0.005)); } }
      // on the roof, under the floor
      for (const x of [-2.6, 2.6]) und.push(boxG(1.7, 0.2, 1.1, x, 3.09, 0, 0.05)); for (const z of [-0.72, 0.72]) und.push(tubeG([-5.6, 3.02, z], [5.6, 3.02, z], 0.03, 6)); und.push(boxG(11.0, 0.24, 2.3, 0, 0.12, 0));
      g.add(meshOf(out, M.paint, 'skin'), meshOf(inn, M.panel, 'panels'), meshOf(rub, M.rubber, 'gaskets'), meshOf(pale, M.pale, 'line'), meshOf(und, M.under, 'under'), meshOf(ceil, M.ceil, 'ceiling'), meshOf(dk, M.seatDk, 'doors'), meshOf(lights, M.rubber, 'door-lights'));
      if (st.length) g.add(meshOf(st, M.steel, 'door-frame')); }
    // ---- the floor: dark rubber with a worn lane, a yellow line before each door ----
    { const gg = new THREE.PlaneGeometry(C.len, 2 * C.wall); gg.rotateX(-Math.PI / 2); gg.translate(0, C.floor, 0); const m = sh(new THREE.Mesh(gg, floorM)); m.name = 'open2-donut-floor'; g.add(m); }
    // ---- the benches, the cross seats, the poles, the rails ----
    { const seat = [], dk = [], st = [], x0 = D.bench[0], x1 = D.bench[1], L = x1 - x0, xc = (x0 + x1) / 2;
      for (const s of [-1, 1]) { seat.push(boxG(L, 0.09, 0.46, xc, C.seat - 0.045, s * 0.99, 0.035)); { const gg = boxG(L, 0.46, 0.075, 0, 0, 0, 0.03); gg.rotateX(-s * 0.13); gg.translate(xc, C.seat + 0.27, s * 1.165); seat.push(gg); }
        dk.push(boxG(L, C.seat - 0.09 - C.floor - 0.05, 0.34, xc, (C.seat - 0.09 + C.floor + 0.05) / 2, s * 1.04)); for (let x = x0 + 0.56; x < x1 - 0.2; x += 0.56) dk.push(boxG(0.012, 0.094, 0.462, x, C.seat - 0.045, s * 0.99), boxG(0.012, 0.44, 0.02, x, C.seat + 0.27, s * 1.128));
        for (const x of D.poles) { st.push(tubeG([x, C.floor, s * C.poleZ], [x, 2.5, s * C.poleZ], 0.017, 12)); st.push(tubeG([x, 2.5, s * C.poleZ], [x, 2.66, s * 0.86], 0.017, 10)); if (x === x0 || x === x1) dk.push(boxG(0.03, 0.62, 0.46, x + (x === x0 ? -0.02 : 0.02), C.seat + 0.22, s * 0.99, 0.012)); }
        st.push(tubeG([x0, C.railY, s * C.railZ], [x1, C.railY, s * C.railZ], 0.015, 12)); for (let x = x0 + 0.3; x < x1; x += 1.45) st.push(tubeG([x, C.railY, s * C.railZ], [x, 2.74, s * C.railZ], 0.009, 8));
        // (a cross seat: it faces the rear; a cushion, a back with a steel grip on its corner, a box under it)
        if (D.cross !== null) { const cx = D.cross; seat.push(boxG(0.50, 0.09, 0.62, cx + 0.05, C.seat - 0.045, s * 0.86, 0.035)); { const gg = boxG(0.075, 0.52, 0.62, 0, 0, 0, 0.03); gg.rotateZ(0.10); gg.translate(cx - 0.265, C.seat + 0.26, s * 0.86); seat.push(gg); }
          dk.push(boxG(0.40, C.seat - 0.09 - C.floor - 0.05, 0.50, cx + 0.04, (C.seat - 0.09 + C.floor + 0.05) / 2, s * 0.90)); st.push(tubeG([cx - 0.30, C.seat + 0.50, s * 0.55], [cx - 0.30, C.seat + 0.50, s * 0.50], 0.012, 8), tubeG([cx - 0.30, C.seat + 0.30, s * 0.515], [cx - 0.30, C.seat + 0.56, s * 0.515], 0.011, 8)); } }
      for (const s of [-1, 1]) { st.push(boxG(D.rear - D.cab - 0.04, 0.03, 0.014, (D.rear + D.cab) / 2, 1.20, s * 1.212)); dk.push(boxG(8.6, 0.012, 0.11, 0.9, 2.752, s * 0.24)); for (let x = -3.2; x < 5.2; x += 0.2) dk.push(boxG(0.012, 0.016, 0.10, x, 2.748, s * 0.24)); }
      g.add(meshOf(seat, M.seat, 'bench'), meshOf(dk, M.seatDk, 'bench-base'), meshOf(st, M.steel, 'steel'));
      // a line of warm light under each bench (the only lamps that are drawn: they are at the floor)
      const lg = []; for (const s of [-1, 1]) lg.push(boxG(L - 0.2, 0.012, 0.012, xc, C.floor + 0.05, s * 0.865)); const lm = new THREE.Mesh(mergeGeometries(lg), lit(9, 5.2, 2.1)); lm.name = 'open2-donut-floorlight'; g.add(lm); }
    // ---- the glass: every light but the broken one and the open one; the broken one's teeth ----
    { const gl = [], skip = (s, k) => (s < 0 && k === D.winIn) || (s > 0 && k === D.winOut) || (s < 0 && k === D.winOutS) /* v11 introB metro: (D.winOutS: an open light on the SOUTH side) */;
      for (const s of [-1, 1]) C.winX.forEach((x, k) => { if (skip(s, k)) return; const gg = new THREE.PlaneGeometry(2 * C.winHalf, C.winY[1] - C.winY[0]); gg.translate(x, (C.winY[0] + C.winY[1]) / 2, s * C.glassZ); gl.push(gg); });
      // (the broken light: shards left standing in the rubber, every one its own triangle; a long one at the top)
      if (D.winIn >= 0) { const x = C.winX[D.winIn], hw = C.winHalf - 0.012, y0 = C.winY[0] + 0.012, y1 = C.winY[1] - 0.012, pos = [], per = 2 * (2 * hw + (y1 - y0)), at = d => { d = ((d % per) + per) % per; if (d < 2 * hw) return [x - hw + d, y0, 0, 1]; d -= 2 * hw; if (d < y1 - y0) return [x + hw, y0 + d, -1, 0]; d -= y1 - y0; if (d < 2 * hw) return [x + hw - d, y1, 0, -1]; d -= 2 * hw; return [x - hw, y1 - d, 1, 0]; };
        let d = 0, k = 0; while (d < per) { const w = 0.04 + 0.11 * hash(k * 5 + 1), a = at(d), b = at(Math.min(d + w, per - 1e-4)), mid = at(d + w * (0.3 + 0.4 * hash(k * 5 + 2))), deep = (0.03 + 0.17 * Math.pow(hash(k * 5 + 3), 2.2)) * (mid[3] < 0 ? 1.7 : 1) * (hash(k * 5 + 4) < 0.18 ? 0.1 : 1);
          if (a[2] === b[2] && a[3] === b[3]) pos.push(a[0], a[1], -C.glassZ, b[0], b[1], -C.glassZ, mid[0] + mid[2] * deep, mid[1] + mid[3] * deep, -C.glassZ + 0.004 * (hash(k) - 0.5)); d += w; k++; }
        const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); gg.computeVertexNormals(); const sm2 = new THREE.Mesh(gg, new THREE.MeshPhysicalMaterial({ color: 0xcfe2e8, roughness: 0.08, transparent: true, opacity: 0.5, envMap: env, envMapIntensity: 3, clearcoat: 1, depthWrite: false, side: THREE.DoubleSide })); sm2.name = 'open2-donut-shards'; sm2.renderOrder = 5; g.add(sm2); }
      const m = new THREE.Mesh(mergeGeometries(gl.map(q => (q.index ? q.toNonIndexed() : q))), M.glass); m.name = 'open2-donut-glass'; m.renderOrder = 4; g.add(m);
      // (THE YARD'S LIGHTS GOING BY IN THE GLASS: on every pane, lights of the night drawn out by the car's speed: sodium and cold white, each at its own height and pace.
      //  They run on the screen's clock. ?k={"donut":{"streak":0}} takes them out)
      if ((K.streak ?? 1) > 0) { const gs = []; let n = 0; for (const s of [-1, 1]) C.winX.forEach((x, k) => { if (skip(s, k)) return; const gg = new THREE.PlaneGeometry(2 * C.winHalf - 0.03, C.winY[1] - C.winY[0] - 0.03).toNonIndexed(); gg.translate(x, (C.winY[0] + C.winY[1]) / 2, s * (C.glassZ - 0.004)); gg.deleteAttribute('normal'); const a = new Float32Array(gg.attributes.position.count).fill(n++ + (s > 0 ? 20 : 0) + ci * 40); gg.setAttribute('win', new THREE.BufferAttribute(a, 1)); gs.push(gg); });
        streakU = streakU || { uT: { value: 0 }, uGain: { value: (INTROB_ON ? 2.1 : 1.15) * (K.streak ?? 1) } };
        const sm3 = new THREE.Mesh(mergeGeometries(gs), new THREE.ShaderMaterial({ uniforms: streakU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
          vertexShader: 'attribute float win; varying vec2 vUv; varying float vWin; void main() { vUv = uv; vWin = win; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
          fragmentShader: `varying vec2 vUv; varying float vWin; uniform float uT, uGain; float h(float n) { return fract(sin(n * 127.1) * 43758.5453); }
            void main() { vec3 c = vec3(0.0); for (int i = 0; i < 7; i++) { float fi = float(i) * 7.0 + vWin * 13.0, sp = 0.8 + 1.7 * h(fi + 1.0), x = fract(h(fi) + sp * uT * 0.5) * 3.6 - 1.3, y = 0.10 + 0.82 * h(fi + 2.0), sx = 0.10 + 0.26 * h(fi + 3.0), sy = 0.010 + 0.028 * h(fi + 4.0);
                float a = exp(-pow((vUv.x - x) / sx, 2.0)) * exp(-pow((vUv.y - y) / sy, 2.0)); vec3 col = h(fi + 5.0) < 0.45 ? vec3(1.0, 0.60, 0.24) : vec3(0.84, 0.92, 1.0); c += col * a * (0.35 + 0.9 * h(fi + 6.0)); }
              float edge = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x) * smoothstep(0.0, 0.06, vUv.y) * smoothstep(1.0, 0.94, vUv.y); gl_FragColor = vec4(c * uGain * edge, 1.0); }` })); sm3.name = 'open2-donut-glass-city'; sm3.renderOrder = 6; sm3.frustumCulled = false; g.add(sm3); streakMs.push(sm3); }
      // (the open light: its glass let down into the wall: a hand's breadth of it stands over the sill, a steel grip on its top edge)
      for (const [wk, sz] of [[D.winOut, 1], [D.winOutS ?? -1, -1]]) if (wk >= 0) { const x = C.winX[wk], gg = new THREE.PlaneGeometry(2 * C.winHalf - 0.03, 0.09); gg.translate(x, C.winY[0] + 0.045, sz * (C.glassZ + 0.012)); const m2 = new THREE.Mesh(gg, M.glass); m2.renderOrder = 4; g.add(m2, meshOf([boxG(0.16, 0.014, 0.02, x, C.winY[0] + 0.095, sz * (C.glassZ + 0.012), 0.005)], M.steel, 'grip')); } }
    // ---- the cards over the windows (printed, not lit) ----
    { const put = (x, sd, tex, w = 0.78, h = 0.26, y = 2.305, z = 1.148, tilt = 0.39) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55 })); m.position.set(x, y, sd * z); if (sd > 0) m.rotation.set(-tilt, Math.PI, 0); else m.rotation.set(tilt, 0, 0); m.receiveShadow = true; m.name = 'open2-donut-card'; g.add(m); return m; };
      if (ci === 0) { [0, 1, 3, 4, 0, 1].forEach((k, i) => put(C.winX[i + 1], -1, cards[k])); [[1, 3], [2, 4], [3, 0], [6, 1]].forEach(([k, c2]) => put(C.winX[k], 1, cards[c2]));
        // NO FOOD ON LINE 2: a printed plate on the pier between the north windows 4 and 5 (dressing: nobody eats)
        put(2.175, 1, cards[2], 0.57, 0.19, 1.905, 1.2185, 0);
        // the cab's wall: the next stop in small amber lamps over its door (at the car's end: over nobody)
        const dm = new THREE.MeshBasicMaterial({ map: nextT, color: new THREE.Color().setRGB(4.5, 4.5, 4.5), fog: false }); dm.toneMapped = false; const d = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.15), dm); d.position.set(D.cab + 0.012, 2.26, 0); d.rotation.y = Math.PI / 2; d.name = 'open2-donut-next'; g.add(d); }
      else { [3, 0, 4, 1, 3, 0, 4].forEach((k, i) => put(C.winX[i], -1, cards[k])); [[0, 1], [1, 0], [3, 3], [4, 4], [5, 1], [6, 0]].forEach(([k, c2]) => put(C.winX[k], 1, cards[c2])); put(-0.725, -1, cards[2], 0.57, 0.19, 1.905, 1.2185, 0); } }
    // ---- the straps: a band and a ring on the two rails ----
    { const list = []; for (const s of [-1, 1]) for (let x = D.bench[0] + 0.42, k = 0; x < D.bench[1] - 0.2; x += 0.46, k++) list.push({ x, z: s * C.railZ, ph: hash(k * 13 + (s > 0 ? 7 : 0) + ci * 101) * TAU, held: null, car: ci });
      const band = new THREE.BoxGeometry(0.026, C.strapLen - 0.08, 0.004); band.translate(0, -(C.strapLen - 0.08) / 2 - 0.012, 0); const ringG = new THREE.TorusGeometry(0.04, 0.0075, 10, 28); ringG.rotateY(Math.PI / 2); ringG.translate(0, -(C.strapLen - 0.03), 0);
      const mBand = new THREE.InstancedMesh(band, M.strap, list.length), mRing = new THREE.InstancedMesh(ringG, M.ring, list.length); for (const m of [mBand, mRing]) { m.castShadow = true; m.frustumCulled = false; m.name = 'open2-donut-straps'; g.add(m); }
      STRAPS.push(list); strapMeshes.push([mBand, mRing]); }
  }
  CARS.forEach((D, i) => buildCar(cg[i], D, i));
  rig.donutCars = CARS.length;      // v11 introB metro: (swarm.js leaves that many of the train's cars out)
  // ---- THE GANGWAY between the two cars: a rubber bellows, a steel plate to walk on ----
  // v11 introB metro: (round three: one gangway between EVERY two cars: with two cars this is the one it was)
  for (let gi = 0; gi < CARS.length - 1; gi++) { const xa = gi * PITCH + C.len / 2, xb = (gi + 1) * PITCH - C.len / 2, n = 8, pos = [], idx = [], ring = (x, e) => { const hz = C.doorHalf + 0.13 + e, y0 = C.floor - 0.07 - e, y1 = C.doorTop + 0.12 + e; return [[x, y0, -hz], [x, y0, hz], [x, y1, hz], [x, y1, -hz]]; };
    for (let i = 0; i <= n; i++) { const r = ring(lerp(xa - 0.02, xb + 0.02, i / n), i % 2 ? 0.05 : 0); for (const p of r) pos.push(...p); }
    for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + (k + 1) % 4, c = a + 4, d = b + 4; idx.push(a, c, b, b, c, d); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); const ng = gg.toNonIndexed(); ng.computeVertexNormals(); const m = sh(new THREE.Mesh(ng, M.bellows)); m.name = 'open2-donut-gangway'; car.add(m);
    car.add(meshOf([boxG(xb - xa + 0.30, 0.012, 2 * C.doorHalf + 0.02, (xa + xb) / 2, C.floor + 0.004, 0, 0.004)], new THREE.MeshStandardMaterial({ color: 0x8d9197, roughness: 0.45, metalness: 0.85, envMap: env }), 'gangway-plate')); }

  // ---- the riders ----
  const EX0 = lookMod.EXPRESSION_ZERO || {}, HANDS = pose.HAND, units = [];
  // a hand that has a phone: its fingers round the far edge; its thumb over the face (k: 0 = low on the glass, 1 = high; lift: off the glass)
  const HOLD_F = INTROB_ON ? { Index: [14, 4, 2, 3], Middle: [14, 4, 2, 0], Ring: [15, 4, 2, -2], Pinky: [16, 5, 2, -6] } /* v11 introB metro */ : { Index: [16, 40, 24, 3], Middle: [19, 44, 26, 0], Ring: [22, 46, 26, -2], Pinky: [26, 48, 26, -6] };
  const holdHand = (k = 0.4, lift = 0) => ({ ...HOLD_F, Thumb: [(K.th0 ?? -6) + (K.th1 ?? 26) * k, (K.thD ?? 0) + 8 * lift, K.thR ?? 20, (K.thC ?? 4) + 6 * (1 - k), 4 + 6 * (1 - k)] });
  const POINT_F = { Thumb: [24, 26, 26, 30, 22], Index: [10, 14, 8, 2], Middle: [62, 80, 48, 0], Ring: [70, 86, 52, -2], Pinky: [74, 86, 52, -5] };
  const phoneKit = makePhoneKit(env), laptopKit = makeLaptopKit(env);
  const PHH = INTROB_ON ? PH_IB : PH_IN_HAND;      // v11 introB metro
  const make = async o => { const r = await pose.cloneAndroid(rig0); r.root.scale.setScalar(o.s);
    const look = lookMod.applyAndroidLook(r.root, { identity: o.eye, serial: 'RC-' + (1100 + o.seed * 7) + '-C', unit: String(200 + o.seed * 17).padStart(4, '0'), name: '', seed: o.seed, wear: [0.3 + 0.5 * hash(o.seed), 0.3 + 0.3 * hash(o.seed * 3), 0.5, 0.25], smooth: o.hero ? 1 : (K.smooth ?? 0) });
    r.root.traverse(q => { if (q.isMesh) q.frustumCulled = false; }); cg[o.car].add(r.root);
    const un = { rig: r, look, o, car: o.car, off: CARS[o.car].x0 };
    if (o.act === 'tablet') { un.tablet = { group: new THREE.Group(), screen: null, size: [0.245, 0.17], gain: 3.6, dark: true }; r.root.add(un.tablet.group); un.dev = un.tablet; }      // v11 introB metro: (round three: introb/devices.js builds it)
    else if (o.act === 'laptop') { un.laptop = laptopKit({ seed: o.seed }); r.root.add(un.laptop.group); un.dev = un.laptop; }
    else if (o.act !== 'talk') { const dark = o.act === 'sleep', dim = o.act === 'listen' || o.act === 'call' || o.act === 'callT'; un.phone = phoneKit({ feed: dark ? 1 : (o.feed ?? 0), seed: o.seed, gain: dark ? 0.05 : dim ? 0.9 : 2.6 }); r.root.add(un.phone.group); un.dev = un.phone; }
    return un; };
  const lim = K.riders ?? RIDERS.length;
  for (let i = 0; i < RIDERS.length; i++) { const R = RIDERS[i]; if (i >= lim && !R.hero) continue; const u = await make(R); u.i = i;
    u.yaw = R.side === 'S' ? 0 : R.side === 'N' ? Math.PI : R.side === 'X' ? Math.PI / 2 : R.yaw * DEG; u.pos = [R.x, C.floor + (R.lift || 0) /* v11 introB metro: (R.lift: a small unit sits higher over the floor: its feet hang) */, R.side === 'S' ? -0.985 : R.side === 'N' ? 0.985 : R.z]; u.sH = (C.seat - C.floor - (R.lift || 0)) / R.s;
    u.rig.root.position.set(...u.pos); u.rig.root.rotation.y = u.yaw; units.push(u); }
  /** a point of a unit's car in the unit's own space (what a pose descriptor wants), and back */
  const inChar = (u, p) => { const dx = p[0] - u.pos[0], dy = p[1] - u.pos[1], dz = p[2] - u.pos[2], c = Math.cos(u.yaw), s = Math.sin(u.yaw), k = 1 / u.o.s; return [(dx * c - dz * s) * k, dy * k, (dx * s + dz * c) * k]; };
  const toCar = (u, q) => { const c = Math.cos(u.yaw), s = Math.sin(u.yaw), k = u.o.s; return [u.pos[0] + (q[0] * c + q[2] * s) * k, u.pos[1] + q[1] * k, u.pos[2] + (-q[0] * s + q[2] * c) * k]; };
  const eyes = (u, e, extra) => { u.look.set({ eyeOpen: e.open ?? 0.85, squint: e.squint ?? 0.04, eyeLook: e.look || [0, 0], roundness: e.round ?? 1, brightness: e.brightness ?? 1, flicker: 0, eyeLid: e.lid || [0, 0] }); u.look.set({ ...EX0, ...(extra || {}) }); };
  // those on their feet take the strap nearest the shoulder of the hand that holds it
  for (const un of units) { const R = un.o; if (R.side !== 'T') continue; const sx = toCar(un, [(R.hand === 'L' ? 1 : -1) * 0.17, 1.44, 0.05])[0]; let best = null; for (const S of STRAPS[un.car]) if (Math.sign(S.z) === R.rail && !S.held) { const d = Math.abs(S.x - sx); if (!best || d < best.d) best = { S, d }; } if (best) { best.S.held = un; un.strap = best.S; } }
  const byIndex = new Map(units.map(u => [u.i, u]));

  // ---- the room's light: lamps that are not drawn (nothing lit stands over or behind a head) ----
  const LV = K.light ?? 1, lights = [];
  const point = (p, cd, c = 0xfff0dc, far = 6.5) => { const l = new THREE.PointLight(c, cd * LV, far, 2); l.position.set(...p); l.userData.cd = cd * LV; car.add(l); lights.push(l); return l; };
  for (const D of CARS) { D.tops.forEach((x, i) => point([D.x0 + x, 2.56, 0], (K.top ?? 18) * (INTROB_ON ? [1.25, 0.42, 1.05, 0.36][i % 4] : 1) /* v11 introB metro: (round four: pools of light and half-dark between them) */, INTROB_ON ? [0xfff0dc, 0xdfe8ff, 0xffe6c4, 0xdfe8ff][i % 4] : 0xfff0dc, INTROB_ON ? 5.2 : 6.5)); for (const [x, s] of D.floors) point([D.x0 + x, C.floor + 0.12, s * 0.80], 3.2, 0xffa850, 2.4); }
  for (let gi = 0; gi < CARS.length - 1; gi++) point([PITCH / 2 + gi * PITCH, 2.0, 0], 5, 0xfff0dc, 2.2);      // (the gangways, dim) v11 introB metro: (every one)
  // two lamps with shadows, one for each of the two the lens goes close to: the one who reads at a strap, the one who types
  const spot = (p, to, cd) => { const l = new THREE.SpotLight(0xfff4e6, cd * LV, 6, 0.55, 0.7, 2); l.position.set(...p); l.target.position.set(...to); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0003; l.shadow.normalBias = 0.0015; l.shadow.camera.near = 0.25; l.shadow.camera.far = 5; l.userData.cd = cd * LV; l.userData.p0 = p.slice(); car.add(l, l.target); lights.push(l); return l; };
  const glows = [], GL = [0, 1, 2, 3, 4, 5].map(() => { const l = new THREE.PointLight(0xdfe8ff, 0, 1.1, 2); car.add(l); lights.push(l); return l; });
  const keyA = spot([-1.25, 2.55, 0.55], [0.15, 1.5, -0.2], K.key ?? 110), keyB = spot([PITCH - 5.35, 2.5, 0.2], [PITCH - 4.2, 1.0, 0.85], K.key ?? 110);

  // ---- the performance (u = frames of the insert, a real number) ----
  const V = new V3(), Q = new THREE.Quaternion(), MM = new THREE.Matrix4(), ONE = new V3(1, 1, 1), W1 = new V3(), W2 = new V3(), W3 = new V3();
  /** how the car throws them about: -1 .. 1, a little later the further back one sits */
  const sway = (tau, x) => 0.58 * Math.sin(TAU * 0.52 * tau + 0.8 * x) + 0.30 * Math.sin(TAU * 0.91 * tau + 0.45 * x + 1.3) + 0.12 * Math.sin(TAU * 2.3 * tau + x * 2.0);
  const lensIn = u => { const c = lensAt(u), o = carAt(u); return [c.pos[0] - o[0], c.pos[1] - o[1], c.pos[2] - o[2]]; };
  /** the scroll of a phone and the stroke of the thumb (or finger) that drives it: every `P` frames it drags the page up (0 .. 0.45 of the stroke), lets go, and the page
   *  runs on and comes to rest; now and then it only reads. -> { scroll (in strips of the feed), k (where the pad is: 0 low .. 1 high), lift (0 on the glass .. 1 off) } */
  // v11 introB metro: (with the switch on everybody WATCHES: thumbs and fingers lie still at the phone's foot, off the speaker's face; nobody types)
  const flick = (u, seed) => (INTROB_ON ? { scroll: 0, k: -1.1, lift: 0.8 } : flick0(u, seed));
  const flick0 = (u, seed) => { const P = 12 + 6 * hash(seed * 3 + 1), x = (u + 40) / P + hash(seed * 5 + 2), k0 = Math.floor(x), fr = x - k0, D1 = 0.10, D2 = 0.061; let n = 0; for (let k = 0; k < k0; k++) if (hash(k * 7 + seed * 13) > 0.22) n++;
    const on = hash(k0 * 7 + seed * 13) > 0.22, drag = fr < 0.45, a = drag ? Math.pow(fr / 0.45, 1.5) : 1, b = drag ? 0 : 1 - Math.pow(1 - (fr - 0.45) / 0.55, 3);
    return on ? { scroll: n * (D1 + D2) + D1 * a + D2 * b, k: drag ? a : 1 - sm((fr - 0.5) / 0.4), lift: drag ? 0 : Math.sin(Math.PI * clamp((fr - 0.45) / 0.5)) } : { scroll: n * (D1 + D2), k: 0.25, lift: 0.5 }; };
  /** the keys a typist's fingers are on: about nine and a half a second -> { L, R: [thumb, index, middle, ring, pinky] 0 .. 1, chars } */
  const typing = (tau, seed) => { const x = tau * 9.5 + seed * 3.7, k = Math.floor(x), fr = x - k, L = [0, 0, 0, 0, 0], Rr = [0, 0, 0, 0, 0];
    for (const [kk, ff] of [[k, fr], [k - 1, fr + 1]]) { const hand = hash(kk * 13 + seed * 17) < 0.5 ? L : Rr, fi = hash(kk * 3 + seed) < 0.13 ? 0 : 1 + Math.floor(hash(kk * 7 + seed * 131) * 4) % 4, e = ff < 0.35 ? sm(ff / 0.35) : 1 - sm((ff - 0.35) / 0.6); hand[fi] = Math.max(hand[fi], e); }
    if (INTROB_ON) return { L: [0, 0, 0, 0, 0], R: [0, 0, 0, 0, 0], chars: 0 };      // v11 introB metro
    return { L, R: Rr, chars: x }; };
  /** a phone's three axes (character space) when its middle is at c and its face is turned to `eye`: lie = how much flatter than that it is held; turn = degrees about
   *  its face's normal -> { c, px, py, pz } */
  const phoneAxes = (c, eye, lie = 0.25, turn = 0) => { const pz = new V3(eye[0] - c[0], eye[1] - c[1], eye[2] - c[2]).normalize(); pz.y += lie; pz.normalize(); const py = new V3(0, 0.35, 1); py.addScaledVector(pz, -py.dot(pz)).normalize(); if (turn) py.applyAxisAngle(pz, turn * DEG); return { c: new V3(...c), px: new V3().crossVectors(py, pz), py, pz }; };
  /** the arm that holds that phone: the hand's orientation is the phone's (the phone lies in it as PH_IN_HAND says) */
  const holdArm = (hs, A) => { const s = hs === 'L' ? 1 : -1, q = new THREE.Quaternion().setFromRotationMatrix(MM.makeBasis(A.px, W1.copy(A.pz).negate(), A.py)), w = new V3(s * PHH[0], PHH[1], PHH[2]).applyQuaternion(q); return { target: [A.c.x - w.x, A.c.y - w.y, A.c.z - w.z], point: 'wrist', quat: q, pole: A.pole || [s * 0.7, -0.6, -0.35], twist: 0.7, hang: 0 }; };
  /** where the phone really is once the arm is posed (the reach may be short): the hand bone's own place -> its axes, and the phone's group is put there */
  const seatPhone = (un, hs) => { const b = un.rig.bones[(hs === 'L' ? 'Left' : 'Right') + 'Hand'], q = un.rig.cq(b), p = un.rig.cp(b), s = hs === 'L' ? 1 : -1, g = un.phone.group; g.position.set(s * PHH[0], PHH[1], PHH[2]).applyQuaternion(q).add(p); g.quaternion.copy(q).multiply(Q_PH);
    return { c: g.position.clone(), px: new V3(1, 0, 0).applyQuaternion(g.quaternion), py: new V3(0, 1, 0).applyQuaternion(g.quaternion), pz: new V3(0, 0, 1).applyQuaternion(g.quaternion) }; };
  /** a free hand that talks: an open hand before the chest, turning and beating as it speaks */
  const talkArm = (side, sH, tau, ph, amp = 1, stand = 0) => { const s = side === 'L' ? 1 : -1, b = Math.sin(TAU * 1.15 * tau + ph), b2 = Math.sin(TAU * 0.47 * tau + ph * 1.7); return { target: [s * (0.19 + 0.04 * b2 * amp), (stand || sH + 0.47) + 0.05 * b * amp + 0.03 * b2, 0.36 + 0.04 * b2 * amp], point: 'palm', pointPose: HANDS.relaxed, heading: -s * (10 + 12 * b2), pitch: 34 + 14 * b * amp, roll: 82 + 24 * b2 * amp, pole: [s * 0.6, -0.75, -0.2], twist: 0.7, hang: 0 }; };
  /** a hand on the seat beside it, the arm propped */
  const propArm = (side, sH) => { const s = side === 'L' ? 1 : -1; return { target: [s * 0.265, sH + 0.036, -0.02], point: 'heel', pointPose: HANDS.rest, heading: s * 24, pitch: -4, roll: 2, pole: [s * 0.55, -0.15, -0.85], twist: 0.85, hang: 0 }; };
  /** the hand on a strap */
  const strapArm = (un, sw2) => { const R = un.o, st = un.strap, s = R.hand === 'L' ? 1 : -1; if (!st) return null; const a = 0.10 * sw2, hand = [st.x, C.railY - (C.strapLen - 0.03) * Math.cos(a), st.z + (C.strapLen - 0.03) * Math.sin(a) * 0.6]; st.handAt = hand;
    return { target: inChar(un, [hand[0], hand[1] - 0.072, hand[2]]), point: 'wrist', heading: 0, pitch: 84, roll: 88, pole: [s * 0.55, -0.5, 0.5], twist: 0.6, hang: 0 }; };
  const head0 = un => [un.pos[0], un.pos[1] + (un.o.side === 'T' ? 1.66 : 1.24) * un.o.s, un.pos[2]];

  function poseUnit(un, u, lp) {
    if (un.ibPose && un.ibPose(un, u, lp, IB_S)) return;      // v11 introB: (a rider intro B poses itself)
    const R = un.o, tau = u / 24, xA = un.off + R.x, sw = sway(tau, xA), sw2 = sway(tau - 0.22, xA), sH = un.sH, seed = R.seed, hs = R.hs || (seed % 2 ? 'L' : 'R') /* v11 introB metro: (R.hs: a rider's holding hand, given) */, os = hs === 'L' ? 'R' : 'L', hsS = hs === 'L' ? 1 : -1;
    const blink = lookMod.androidBlink ? lookMod.androidBlink(tau + seed * 0.37, seed) : 1;
    // the fly: one or two glance up as it goes by, and go back to what they were at
    const h0 = head0(un), lpc = [lp[0] - un.off, lp[1], lp[2]], dl = Math.hypot(lpc[0] - h0[0], lpc[1] - h0[1], lpc[2] - h0[2]), wf = R.glance ? 0.85 * sm((1.9 - dl) / 1.0) : 0;
    const seat = o => pose.seatedPose({ seatHeight: sH, lean: 5, hunch: 0.4, side: 2.2 * sw, hipsX: 0.006 * sw, twist: 2.5 * Math.sin(tau * 0.37 + seed), headRoll: -2 * sw2, footZ: 0.42 + 0.03 * hash(seed), footSpread: 0.10 + 0.03 * hash(seed * 3), ...o });
    const stand = o => pose.standingPose({ lean: 2.5, hunch: 0.25, side: 2.6 * sw, hipsX: 0.014 * sw, twist: 3 * Math.sin(tau * 0.4 + seed), headRoll: -1.5 * sw2, footSpread: 0.12, toeOut: 12, ...o });
    // v11 introB metro: (round four: with the switch on a rider now and then looks up from its own screen to the car's screen over the aisle and back: every one at its own time)
    const gz = INTROB_ON && !R.hero && !R.gaze ? (() => { const P = 2.6 + 2.2 * hash(seed * 17 + 3), x = tau / P + hash(seed * 29 + 5), fr = x - Math.floor(x), on = hash(Math.floor(x) * 13 + seed * 7) < 0.45; return on ? sm(fr / 0.12) * (1 - sm((fr - 0.30) / 0.14)) : 0; })() : 0;
    const fly = t => { let q = wf > 0 ? mix3(t, inChar(un, lpc), wf) : t; if (gz > 0) q = mix3(q, inChar(un, [un.pos[0] + (seed % 2 ? 1.9 : -1.9), 2.45, 0]), 0.85 * gz); return q; };
    let eo = { open: 0.84 }, ex = {}, dev = null, gain = 1;
    const act = R.act;
    if (act === 'thumb' || act === 'listen' || act === 'sleep') {
      const fl = act === 'thumb' ? flick(u, seed) : { scroll: 0, k: 0.3, lift: 0.4 }, y = act === 'sleep' ? sH + 0.25 : R.high ? sH + 0.47 : act === 'listen' ? sH + 0.30 : sH + 0.34, c = [hsS * (act === 'sleep' ? 0.07 : 0.03), y + 0.004 * sw, act === 'sleep' ? 0.22 : R.high ? 0.29 : 0.27], eye = [0, sH + 0.78, 0.10];
      const A = phoneAxes(c, eye, act === 'sleep' ? 1.6 : R.high ? 0.12 : act === 'listen' ? 0.8 : 0.32, hsS * (act === 'sleep' ? 28 : 12));
      // v11 introB metro: (round four: R.lens: the phone is held SQUARE to the lens that dwells on it, and upright in its frame)
      if (R.lens) { const e = inChar(un, R.lens); if (R.at) { c[0] = R.at[0]; c[1] = sH + R.at[1]; c[2] = R.at[2]; A.c.set(c[0], c[1], c[2]); } A.pz.set(e[0] - c[0], e[1] - c[1], e[2] - c[2]).normalize(); A.py.set(0, 1, 0).addScaledVector(A.pz, -A.pz.y).normalize(); A.px.crossVectors(A.py, A.pz); }
      let P;
      if (act === 'sleep') { A.pole = [hsS * 0.6, -0.3, -0.75]; const so = -hsS; P = seat({ lean: -11, hunch: 0.2, side: 4 * hsS + 1.5 * sw, twist: 3 * hsS, look: [0.45 * hsS, sH + 1.10, 0.80], headRoll: 15 * hsS - 2 * sw2, footZ: 0.50, footSpread: 0.13,
          ['arm' + hs]: holdArm(hs, A), ['fingers' + hs]: holdHand(0.3, 0.2), ['arm' + os]: { target: [so * 0.075, sH + 0.238, 0.16], point: 'palm', pointPose: HANDS.relaxed, heading: -so * 38, pitch: 0, roll: 165, pole: [so * 0.6, -0.3, -0.75], twist: 0.7, hang: 0 }, ['fingers' + os]: HANDS.relaxed });
        eo = { open: 0.07, brightness: 0.4, lid: [0.5, 0] }; gain = 1; }
      else if (act === 'listen') { const mate = byIndex.get(un.i + R.mate), mh = mate ? inChar(un, head0(mate)) : [0, sH + 0.8, 1], nod = 0.03 * Math.max(0, Math.sin(TAU * 0.9 * tau + seed));
        P = seat({ twist: Math.sign(mh[0]) * 13, look: fly([mh[0], mh[1] - nod * 3, mh[2]]), ['arm' + hs]: holdArm(hs, A), ['fingers' + hs]: holdHand(0.3, 0.3), ['arm' + os]: propArm(os, sH), ['fingers' + os]: HANDS.rest }); ex = { eyeSmile: 0.3 + 0.2 * Math.sin(tau * 1.3 + seed) }; }
      else { P = seat({ lean: R.high ? 3 : 9, hunch: R.high ? 0.3 : 0.6, look: R.gaze ? inChar(un, R.gaze) /* v11 introB metro: (it glances at its neighbour's screen) */ : fly([c[0] * 0.6, c[1] + 0.02, c[2] + 0.02]), ...(R.gaze ? { twist: Math.sign(inChar(un, R.gaze)[0]) * 14 } : {}), ['arm' + hs]: holdArm(hs, A), ['fingers' + hs]: holdHand(fl.k, fl.lift), ['arm' + os]: propArm(os, sH), ['fingers' + os]: HANDS.rest }); un.phone.tex.offset.y = -fl.scroll; }
      un.rig.apply(P); seatPhone(un, hs); dev = un.phone;
    } else if (act === 'swipe') {
      const fl = flick(u, seed), c = [hsS * 0.045, sH + 0.37 + 0.004 * sw, 0.28], A = phoneAxes(c, [0, sH + 0.78, 0.10], 0.3, hsS * 8), base = { lean: 8, hunch: 0.55, look: fly([c[0] * 0.5, c[1] + 0.02, c[2] + 0.02]), ['arm' + hs]: holdArm(hs, A), ['fingers' + hs]: holdHand(0.15, 0.6), ['fingers' + os]: POINT_F };
      un.rig.apply(seat(base)); const F = seatPhone(un, hs), sideS = hs === 'L' ? 1 : -1;      // (the other hand comes from the phone's own +x for a phone in the left hand)
      const tip = F.c.clone().addScaledVector(F.py, -0.034 + 0.058 * fl.k).addScaledVector(F.px, sideS * 0.008).addScaledVector(F.pz, PHONE.t / 2 + 0.0098 + 0.014 * fl.lift);
      const fdir = new V3().addScaledVector(F.px, -sideS * 0.62).addScaledVector(F.pz, -0.50).addScaledVector(F.py, 0.42).normalize(), back = new V3().copy(F.pz).addScaledVector(F.px, sideS * 0.25); back.addScaledVector(fdir, -back.dot(fdir)).normalize();
      const so = -sideS, X = fdir.clone().multiplyScalar(so), Zh = new V3().crossVectors(X, back), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, back, Zh));
      un.rig.apply(seat({ ...base, ['arm' + os]: { target: tip.toArray(), point: 'indexTip', pointPose: POINT_F, quat: q, pole: [so * 0.7, -0.6, -0.3], twist: 0.7, hang: 0 } })); seatPhone(un, hs); un.phone.tex.offset.y = -fl.scroll; dev = un.phone;
    } else if (act === 'laptop') {
      const ty = typing(tau, seed), L = LAPTOP, by = sH + 0.196, bz = 0.275;
      un.laptop.group.position.set(0, by, bz);      // (its hinge away from the one who types: the laptop's own +z is the hinge, the android faces +z)
      un.rig.apply(seat({ lean: 10, hunch: 0.6, keyTop: by + L.t + 0.001, keyboardZ: bz + 0.022, hover: 0.004, handSpacing: 0.112, elbowOut: 0.55, wristPitch: 17, wristRoll: 6, look: fly([0.02 * Math.sin(tau * 0.8 + seed), by + L.t + 0.105, bz + L.d / 2 + 0.03]), pressL: ty.L, pressR: ty.R,
        handL: [0.010 * Math.sin(tau * 2.3 + seed), 0, 0.008 * Math.sin(tau * 3.1 + seed)], handR: [0.010 * Math.sin(tau * 2.7 + seed * 2), 0, 0.008 * Math.sin(tau * 3.7 + seed)], footZ: 0.44, footSpread: 0.105 }));
      const U = un.laptop.U, ch = ty.chars - seed * 3.7 + 14 * hash(seed * 9); U.uRow.value = 9 + Math.min(ch / L.CHARS, 5.99); U.uCaret.value = Math.floor(tau * 2.5 + seed) % 2 ? 1 : 0.9; U.uLogT.value = (Math.floor(u / 3) + sm((u / 3) % 1 * 3)) / 16 + hash(seed);
      dev = un.laptop;
    } else if (act === 'call' || act === 'callT') {
      const st = act === 'callT', ph = st ? (R.hand === 'L' ? 'R' : 'L') : hs, ps = ph === 'L' ? 1 : -1, po = ph === 'L' ? 'R' : 'L', nod = Math.sin(TAU * 0.6 * tau + seed), saw = st ? strapArm(un, sw2) : null;
      const base = st ? { look: fly([ps * -0.5 + 0.2 * Math.sin(tau * 0.5 + seed), 1.55 + 0.04 * nod, 2.0]), headRoll: ps * 5 - 1.5 * sw2, ['fingers' + ph]: holdHand(0.2, 0.7), ...(saw ? { ['arm' + po]: saw, ['fingers' + po]: HANDS.fist } : {}) }
        : { lean: 3, hunch: 0.3, look: fly([ps * -0.6 + 0.3 * Math.sin(tau * 0.5 + seed), sH + 0.74 + 0.04 * nod, 2.0]), headRoll: ps * 6 - 2 * sw2, ['fingers' + ph]: holdHand(0.2, 0.7), ['arm' + po]: talkArm(po, sH, tau, seed, 0.8), ['fingers' + po]: HANDS.relaxed };
      const mk = b => (st ? stand(b) : seat(b)); un.rig.apply(mk(base));
      const hb = un.rig.bones.Head, hq = un.rig.cq(hb), hp = un.rig.cp(hb), c = new V3(ps * (K.earX ?? 0.108), K.earY ?? 0.058, K.earZ ?? -0.028).applyQuaternion(hq).add(hp), pz = new V3(-ps, 0, -0.12).normalize().applyQuaternion(hq), py = new V3(0, 0.80, -0.60).applyQuaternion(hq); py.addScaledVector(pz, -py.dot(pz)).normalize();
      const A = { c, px: new V3().crossVectors(py, pz), py, pz, pole: [ps * 0.8, -0.55, 0.05] };
      un.rig.apply(mk({ ...base, ['arm' + ph]: holdArm(ph, A) })); seatPhone(un, ph); dev = un.phone; ex = { eyeSmile: 0.25 + 0.25 * Math.max(0, Math.sin(tau * 0.9 + seed)) }; gain = 0.5;
    } else if (act === 'talk') {
      const mate = byIndex.get(un.i + R.mate), mh = mate ? inChar(un, head0(mate)) : [0, sH + 0.8, 1], sg = Math.sign(mh[0]) || 1;
      un.rig.apply(seat({ lean: 7, hunch: 0.35, twist: sg * 16, look: fly([mh[0], mh[1] + 0.02 * Math.sin(TAU * 1.1 * tau), mh[2]]), headRoll: 3 * Math.sin(TAU * 0.5 * tau + seed) - 2 * sw2, armL: talkArm('L', sH, tau, seed), armR: talkArm('R', sH, tau, seed + 2.1, 0.7), fingersL: HANDS.relaxed, fingersR: HANDS.relaxed }));
      ex = { eyeSmile: 0.35 + 0.25 * Math.sin(tau * 1.7 + seed) };
    } else if (act === 'tablet') {
      // v11 introB metro, round three: A SMALL UNIT WITH A TABLET in both hands on its knees, the tablet square to R.lens (the lens's place while it dwells, the car's metres)
      const TW = un.tablet.size[0] / R.s, c = [0, sH + 0.34, 0.31], eye = R.lens ? inChar(un, R.lens) : [0, sH + 0.78, 0.10], A = (() => { const q = phoneAxes(c, eye, 0, 0); q.py.set(0, 1, 0).addScaledVector(q.pz, -q.pz.y).normalize(); q.px.crossVectors(q.py, q.pz); return q; })() /* (its picture stands upright in the lens's frame) */, arm = sg => { const f = new V3().addScaledVector(A.pz, -0.85).addScaledVector(A.py, 0.5).normalize(), Y = A.px.clone().multiplyScalar(sg), so = sg > 0 ? -1 : 1, X = f.clone().multiplyScalar(so), Zh = new V3().crossVectors(X, Y), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Zh)), p = A.c.clone().addScaledVector(A.px, sg * (TW / 2 + 0.006)).addScaledVector(A.py, -0.03);
        return { target: p.toArray(), point: 'palm', pointPose: HANDS.relaxed, quat: q, pole: [so * 0.6, -0.7, -0.25], twist: 0.7, hang: 0 }; };
      // (px is the reader's right: the right hand has that edge)
      // (ONE hand has the edge that is nearer its own body; the other is spread BEHIND the tablet and carries it: no arm lies across the picture from where the lens is)
      const sb = (new V3(0, sH + 0.42, 0.02).sub(A.c).dot(A.px) >= 0 ? 1 : -1), back = sg => { const so = sg > 0 ? -1 : 1, f = new V3().addScaledVector(A.px, -sb * 0.8).addScaledVector(A.py, 0.5).normalize(), Y = A.pz.clone().negate(), X = f.clone().multiplyScalar(so), Zh = new V3().crossVectors(X, Y), q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Zh)), p = A.c.clone().addScaledVector(A.px, sb * 0.06).addScaledVector(A.py, -0.05).addScaledVector(A.pz, -0.012 / R.s);
        return { target: p.toArray(), point: 'palm', pointPose: HANDS.rest, quat: q, pole: [so * 0.5, -0.8, -0.3], twist: 0.7, hang: 0 }; };
      un.rig.apply(seat({ lean: 6, hunch: 0.5, look: [c[0], c[1] + 0.03, c[2] + 0.02], ...(sb > 0 ? { armR: arm(1), armL: back(-1) } : { armL: arm(-1), armR: back(1) }), fingersL: sb > 0 ? HANDS.rest : HANDS.relaxed, fingersR: sb > 0 ? HANDS.relaxed : HANDS.rest, footZ: 0.40, footSpread: 0.08 }));
      { const g = un.tablet.group; g.position.copy(A.c); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(A.px, A.py, A.pz)); g.scale.setScalar(1 / R.s); }
      dev = un.tablet;
    } else if (act === 'read') {
      const ph = R.hand === 'L' ? 'R' : 'L', ps = ph === 'L' ? 1 : -1, fl = flick(u, seed), c = [ps * 0.15, 1.40 + 0.004 * sw, 0.29], A = phoneAxes(c, [0, 1.655, 0.09], 0.10, ps * 10), saw = strapArm(un, sw2); A.pole = [ps * 0.75, -0.6, -0.25];
      un.rig.apply(stand({ hunch: 0.4, look: fly([c[0] * 0.75, c[1] + 0.03, c[2] + 0.03]), ['arm' + ph]: holdArm(ph, A), ['fingers' + ph]: holdHand(fl.k, fl.lift), ...(saw ? { ['arm' + R.hand]: saw, ['fingers' + R.hand]: HANDS.fist } : {}) }));
      seatPhone(un, ph); un.phone.tex.offset.y = -fl.scroll; dev = un.phone;
    }
    if (wf > 0.3) { ex = { eyePuzzle: 0.4 * wf }; eo = { open: 0.95 }; }
    eyes(un, { ...eo, open: (eo.open ?? 0.84) * blink }, ex);
    // its screen's light on its own visor and shell: the lit rectangle, in the world's own metres
    if (dev && un.look.setScreen) { const m = dev.screen; m.updateWorldMatrix(true, false); const e = m.matrixWorld.elements; W1.setFromMatrixPosition(m.matrixWorld); W2.set(e[0], e[1], e[2]).multiplyScalar(dev.size[0] / 2); W3.set(e[4], e[5], e[6]).multiplyScalar(dev.size[1] / 2);
      if (dev.gain * gain > 0.3) { W2.normalize(); W3.normalize(); const n = new V3().crossVectors(W2, W3); if (dev === un.laptop) n.negate(); const p = car.worldToLocal(W1.clone().addScaledVector(n, 0.05)); glows.push({ p, d: Math.hypot(p.x - lp[0], p.y - lp[1], p.z - lp[2]), cd: (dev === un.laptop ? 1.5 : 0.8) * dev.gain * gain / 2.6, lap: dev === un.laptop, dark: !!dev.dark }); W2.set(e[0], e[1], e[2]).multiplyScalar(dev.size[0] / 2); W3.set(e[4], e[5], e[6]).multiplyScalar(dev.size[1] / 2); }
      un.look.setScreen(null, W1, W2, W3, (K.glow ?? 5) * dev.gain * gain, { tint: dev === un.laptop ? '#b4c8ee' : dev.dark ? '#aebfe6' : '#e6ecf6', mirror: 0.9 }); }
  }
  // v11 introB: (uL: the insert's own frame, for the lens; u is then the riders' slowed clock)
  function poseAll(u, uL = u) {
    const tau = u / 24, lp = lensIn(Math.max(0, uL - 3)); glows.length = 0;
    for (const L of STRAPS) for (const S of L) S.handAt = null;
    for (const un of units) poseUnit(un, u, lp);
    // ---- the lit screens' own light on the hands, the chest and the visor's rim: the six nearest the lens have a small lamp each (not drawn: it is the screen);
    //      a lamp's strength falls to nothing before it is given to another screen, so none is seen to jump ----
    { glows.sort((a, b) => a.d - b.d); const d7 = glows.length > GL.length ? glows[GL.length].d : 1e9; GL.forEach((l, i) => { const g = glows[i]; if (!g) { l.intensity = 0; return; } const w = sm((3.4 - g.d) / 1.2) * sm((d7 - g.d) / 0.5);
        l.position.copy(g.p); l.intensity = g.cd * w * (K.spill ?? 1) * LV; l.color.set(g.lap ? 0xb4c8ee : g.dark ? 0xaebfe6 : 0xe6ecf6); }); }
    // ---- the straps ----
    STRAPS.forEach((L, ci) => { const [mBand, mRing] = strapMeshes[ci]; L.forEach((S, i) => { let ax, az; if (S.held && S.handAt) { const dx = S.handAt[0] - S.x, dy = S.handAt[1] - C.railY, dz = S.handAt[2] - S.z; ax = Math.atan2(dz, -dy); az = Math.atan2(dx, -dy); }
        else { const a = sway(tau - 0.15, (S.x + ci * PITCH) * 1.3 + S.ph); ax = 0.16 * a + 0.05 * Math.sin(TAU * 1.05 * tau + S.ph); az = 0.07 * Math.sin(TAU * 0.83 * tau + S.ph * 2); }
        Q.setFromEuler(new THREE.Euler(-ax, 0, az)); V.set(S.x, C.railY, S.z); MM.compose(V, Q, ONE); mBand.setMatrixAt(i, MM); mRing.setMatrixAt(i, MM); }); mBand.instanceMatrix.needsUpdate = true; mRing.instanceMatrix.needsUpdate = true; });
  }

  // v11 introB: (the screens and the acting of intro B's two riders; IB_S: what its update is told every sub-frame)
  const IB_S = { u: 0, perf: 0, ts: 0, ctx: null, cam: null, lp: [0, 0, 0] };
  const ib = INTROB_ON ? await IBH.installCar({ rig, K, car, cars: cg, units, kits: { phoneKit, laptopKit }, PHONE, LAPTOP, CAR, CARS,
    tools: { THREE, pose, lookMod, HANDS, holdHand, POINT_F, inChar, toCar, phoneAxes, holdArm, seatPhone, talkArm, propArm, typing, flick, sway, eyes, head0, lensIn } }) : null;
  const active = ts => ts >= DONUT.a - 1e-6 && ts < DONUT.b - 1e-7;
  let was = null;
  const api = { group, car, cars: cg, units, lights,
    active,
    update(ts, ctx, cam) { const on = active(ts); if (on !== was) { group.visible = on; for (const l of lights) l.visible = on; was = on; } if (!on) return;
      const u = uOfPage(ts), o = carAt(u); car.position.set(o[0], o[1], o[2]); car.updateMatrixWorld(true);
      // v11 introB: (the riders, the straps and the lights in the glass run on the slowed clock; then intro B's own update. Off: the line as it was)
      if (ib) { const up = IBH.perfClock(u); IB_S.u = u; IB_S.perf = up; IB_S.ts = ts; IB_S.ctx = ctx; IB_S.cam = cam; IB_S.lp = lensIn(Math.max(0, u - 3)); poseAll(up, u); if (streakU) streakU.uT.value = up / 24; ib.update(IB_S); }
      else { poseAll(u); if (streakU) streakU.uT.value = u / 24; }
      // (the two keys' shadows are as soft as a lamp a hand across)
      if (ctx && ctx.rand) for (const [l, k] of [[keyA, 46], [keyB, 48]]) { const a = ctx.rand(k) * TAU, r = Math.sqrt(ctx.rand(k + 1)) * 0.05, p = l.userData.p0; l.position.set(p[0] + r * Math.cos(a), p[1], p[2] + r * Math.sin(a)); }
      for (const un of units) un.look.update(ts, ctx); },
    frame(t, cam) {},
    /** stops added to the place's exposure while the lens is in the cars (?k={"donut":{"ev":0.5}}; 0: the room is lit for the night's own exposure) */
    ev(t) { if (!active(t) || !K.ev) return 0; const u = uOfPage(t); return K.ev * ramp(u, 14, 22) * (1 - ramp(u, 88, 96)); },
    stats: () => ({ riders: units.length, straps: STRAPS[0].length + STRAPS[1].length, lights: lights.length }) };
  for (const l of lights) l.visible = false;
  // (posed once, so that nothing is first made in the middle of a frame)
  { const o = carAt(0); car.position.set(o[0], o[1], o[2]); try { poseAll(50); } catch (e) { console.error('[open2] donut: the first pose failed: ' + e.message, e.stack); } }
  console.log(`[open2] donut: two cars, ${units.length} riders built in ${Math.round(performance.now() - t00)} ms`);
  return api;
}
