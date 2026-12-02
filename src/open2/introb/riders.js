// riders.js (v11 introB metro; the subway's builder, after the change of hands of 30 Nov 19:58). EVERY RIDER WATCHES THE SAME CLIP ON ITS OWN DEVICE.
// The owner: "As he goes through, every single one of them is watching me on a single device. I appear for 5 seconds on a person's phone, and then 5 other seconds on
// someone else's phone, and then 5 other seconds on someone's laptop."
//   cast(ctx)      before anybody is built (after laptop.js and phone.js have taken their two): nobody calls, talks, sleeps or types: each holds a phone (or has its
//                  laptop open) and looks at it; THE THIRD SCREEN's rider (plan.js HERO3) is stood at its strap by the open light of the second car
//   install(ctx)   every phone's and laptop's lit plane gets the clip (clipscreen.js: the one shared still, so every screen is in step with the voice); the phones show
//                  an upright crop of the speaker, the laptops the whole picture
// The riders' poses are donut.js's own (its marked lines hold thumbs and fingers still and off the speaker's face while the switch is on).
import * as THREE from 'three';
import { clipMaterial } from './clipscreen.js';
import { HERO, HOLD, HOLDT, AIM, PITCH, PHX } from './plan.js';
import { dressPhone, dressTablet } from './devices.js';
export const WATCH = { focus: [0.555, 0.56], zoom: 1.1, gain: 3.4, lapGain: 3.2, zoom3: 1.1, gain3: 4.2 };
export function cast({ RIDERS, CARS }) {
  // ROUND THREE (the owner: "maybe a third carriage needs to be added, so that the drone has space to move between the phones, rn the people are too closely clustered together"):
  // a THIRD car (the second's own shape; the second car's rear door stands open now and its open window is shut: the way out is the third car's), and the riders spread over
  // the three with empty seats between them.
  if (CARS && CARS.length === 2) { const B = CARS[1]; B.poles = B.poles.filter(x => Math.abs(x + 0.725) > 0.01); B.openR = true; B.winOut = -1;
    CARS.push({ x0: 2 * B.x0, cab: -5.72, rear: 5.72, bench: [-3.9, 5.5], poles: [-3.9, 2.175, 5.5], winIn: -1, winOut: -1, winOutS: 2 /* (23:17: the way out is a LEFT, south, window: the billboard stands that side) */, openF: true, openR: false, cross: -4.6, tops: [-4.2, -1.6, 1.0, 3.6], floors: [[-3.0, -1], [0.4, 1]] }); }
  // v11 introB metro, round six: (not every one only holds a phone: the pair on the first car's north bench TALK about it (one with both hands, the other listening, the
  //  stream running on the phone in its lap), and one in the third car has fallen ASLEEP against the glass with the stream still playing in its lap)
  const KEEP = new Set([16, 17, 39]);
  const MAP = { call: ['thumb', 1], callT: ['read', 0], talk: ['thumb', 0], listen: ['thumb', 1], sleep: ['thumb', 0] };
  for (const R of RIDERS) { if (R.ib) continue; R.glance = 0; const m = MAP[R.act]; if (m && !KEEP.has(R.seed)) { R.act = m[0]; R.high = m[1]; delete R.mate; } if (R.feed === undefined) R.feed = 1; }
  // v11 introB metro, round seven: (opposite the two dwells somebody sits with its phone UP and lit: what is behind the laptop's and the phone's screens)
  { const a = RIDERS.find(r => r.seed === 15); if (a) Object.assign(a, { x: 4.10, act: 'thumb', high: 1 }); const b = RIDERS.find(r => r.seed === 33); if (b) Object.assign(b, { act: 'thumb', high: 1 }); }
  // who sits where now: seed -> [car, side, x, (z, yaw, rail, hand)]
  const put = { 12: [2, 'X', -4.60, -0.84], 14: [2, 'S', -2.30], 23: [2, 'S', 3.20], 18: [2, 'N', 4.00], 21: [2, 'T', 1.80, -0.33, 180, -1, 'R'],
    33: [1, 'N', -1.50], 40: [1, 'N', 0.80], 41: [1, 'N', 2.60], 43: [1, 'T', 1.60, -0.30, -90, -1, 'R'],
    34: [2, 'S', -3.40], 35: [2, 'S', -0.60], 37: [2, 'S', 1.20], 39: [2, 'N', 0.90], 42: [2, 'N', 2.60] };
  for (const R of RIDERS) { const p = put[R.seed]; if (!p || R.ib) continue; R.car = p[0]; R.side = p[1]; R.x = p[2]; if (p[3] !== undefined) R.z = p[3]; if (p[4] !== undefined) { R.yaw = p[4]; R.rail = p[5]; R.hand = p[6]; } }
  // THE FIRST PHONE's rider (the cross seat by the second car's door): upright in its RIGHT hand, before its chest: the lens comes over its left shoulder
  { const P = RIDERS.find(r => r.seed === HERO.phone.seed); if (P) Object.assign(P, { ib: 'phone', act: 'thumb', high: 1, hs: 'L' /* v11 introB metro, round ten: (mirrored: the south bench, the phone in its LEFT hand, the lens beside its right shoulder) */, hero: 1, side: 'S', x: PHX, z: undefined, at: [-0.02, 0.60, 0.46] /* (its middle in the rider's own space: x to its left, the aisle's side; y over the seat) */, lens: [HOLD.phone[0][0] - PITCH, HOLD.phone[0][1], HOLD.phone[0][2]] }); }      // (round four: square to the lens that comes over its left shoulder; the left hand has it from behind)
  // THE TABLET (the owner: "maybe instead its on the bigger ipad of a little robot girl"): a small unit on the third car's cross seat, its feet off the floor, the tablet in both
  // hands and square to the lens that hangs over its left shoulder; the one across the aisle (seed 12) glances at it
  // v11 introB metro, ROUND TEN: (the small unit with the tablet is OUT of the car: the owner, 14:50. The third dwell is the car's own middle monitor: those who sit
  //  beyond it in the third car look UP at it, their phones in their laps; the one on the cross seat no longer glances at a neighbour)
  { const Gz = RIDERS.find(r => r.seed === 12); if (Gz) Object.assign(Gz, { act: 'thumb', high: 0, hs: 'L' }); for (const sd of [23, 18, 37, 42, 35]) { const R = RIDERS.find(r => r.seed === sd); if (R) Object.assign(R, { act: 'thumb', high: 0, gaze: [-0.92 + (R.x > -0.92 ? 0.03 : -0.03), 2.45, 0] }); } } }
export async function install({ rig, units, cars, CARS, CAR, PHONE, LAPTOP, K }) {
  const W = { ...WATCH, ...((K && K.watch) || {}) }, env = (rig && rig.env) || null; let n = 0;
  for (const un of units) { if (un.o.ib === 'laptop') continue; const hero = un.o.ib === 'phone';
    if (un.tablet) { dressTablet(un.tablet, { env, gain: W.gain3, focus: [0.555, 0.52] }); n++; continue; }
    // v11 introB metro, round two: every phone is the re-made one (devices.js), the clip in its player
    if (un.phone) { dressPhone(un.phone, { env, seed: un.o.seed, hero, zoom: hero ? W.zoom3 : W.zoom, focus: W.focus, gain: hero ? W.gain3 : W.gain }); n++; }
    else if (un.laptop) { const lp = un.laptop; lp.screen.material = clipMaterial('lcd', { aspect: LAPTOP.sw / LAPTOP.sh, fit: 'contain', gain: W.lapGain }); lp.gain = W.lapGain; n++; } }
  // THE ROOM'S OWN SCREENS (the owner: "or maybe a scene on the subways announcement system"): over the aisle of every car, hung from the ceiling, two-faced displays that carry
  // the stream: the speaker is in the room itself between the dwells (their feet 2.27 m over the rail's top: over every head, under the ceiling)
  { const w = 0.62, h = w * 9 / 16, box = new THREE.BoxGeometry(0.05, h + 0.05, w + 0.05), arm = new THREE.BoxGeometry(0.03, 0.14, 0.03), dark = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.6 });
    cars.forEach((g, ci) => { const D = CARS[ci]; for (let x = D.cab + 1.9; x < D.rear - 1.2; x += 2.9) { const y = 2.27 + h / 2 + 0.025; const b = new THREE.Mesh(box, dark); b.position.set(x, y, 0); g.add(b); for (const z of [-0.2, 0.2]) { const a = new THREE.Mesh(arm, dark); a.position.set(x, y + h / 2 + 0.09, z); g.add(a); }
        for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), clipMaterial('lcd', { aspect: 16 / 9, fit: 'contain', gain: W.roomGain ?? 3.4 })); m.position.set(x + s * 0.027, y, 0); m.rotation.y = s * Math.PI / 2; m.frustumCulled = false; m.name = 'introb-room-screen'; g.add(m); n++; } } }); }
  // v11 introgap: THE SPEAKER NEVER LEAVES THE FRAME between the ceiling monitor and the board (the owner, 1 Dec: "between seconds 28 and 29, the screens kind of just go dim.
  // They kind of don't appear"). u 463 .. 486 had no screen with the clip in view (the whip to the south window, the window, the racks outside). Ordinary things of the car and
  // of the yard, all clipscreen.js (the one shared still: in step with the voice):
  //   in the third car: an information display on the pier LEFT of the way-out window
  //   outside that window: an advert screen on a post before the racks (it fills the window from the aisle), and a hoarding over it on the racks' face (the eye goes UP to the board)
  // The two outside stand with the car (the world all but stands in u 440 .. 500: plan.js WF) and are DRAWN ONLY in u 436 .. 500: no other frame of the film has them.
  let gapOut = null;      // v11 introgap
  if (cars[2] && !(K && K.noGap)) { const g = cars[2], WX = -1.45, dark = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.5, metalness: 0.6 }), gG = W.gapGain ?? 4.4;      // v11 introgap
    const scr = (w, look, gain, o = {}) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 9 / 16), clipMaterial(look, { aspect: 16 / 9, fit: 'contain', gain, ...o })); m.frustumCulled = false; m.name = 'introb-gap-screen'; n++; return m; };      // v11 introgap
    for (const x of [WX - 0.725]) { const w = 0.50, h = w * 9 / 16, y = 1.72, b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, h + 0.04, 0.035), dark); b.position.set(x, y, -1.228); g.add(b); const m = scr(w, 'lcd', gG); m.position.set(x, y, -1.208); g.add(m); }      // v11 introgap: the display on the pier left of the way-out window
    gapOut = new THREE.Group(); gapOut.name = 'introb-gap-outside'; gapOut.visible = false; g.add(gapOut);      // v11 introgap
    { const w = 1.70, h = w * 9 / 16, x = WX + 0.10, y = 1.78, z = -2.90, b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.10, h + 0.10, 0.08), dark); b.position.set(x, y, z - 0.045); const p = new THREE.Mesh(new THREE.BoxGeometry(0.10, 2.4, 0.08), dark); p.position.set(x, y - h / 2 - 1.2, z - 0.06); const m = scr(w, 'lcd', W.gapOutGain ?? 5.0, { grid: [1920, 1080] }); m.position.set(x, y, z); gapOut.add(b, p, m); }      // v11 introgap: the advert screen on its post
    { const w = 5.2, h = w * 9 / 16, x = WX - 1.2, y = 6.6, z = -3.55, b = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 0.3, 0.2), dark); b.position.set(x, y, z - 0.11); b.rotation.x = 0.30; const m = scr(w, 'led', W.gapTopGain ?? 5.2, { grid: [320, 180] }); m.position.set(x, y, z); m.rotation.x = 0.30; gapOut.add(b, m); } }      // v11 introgap: the hoarding over it, leaning down to the line
  console.log(`[introB] riders: ${n} screens show the clip`); return { update(s) { if (gapOut) gapOut.visible = !!s && typeof s.u === 'number' && s.u >= 436 && s.u <= 500; /* v11 introgap */ } }; }
