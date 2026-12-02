// donutcut.js (v11 owner10 donut). THE DONUT: the numbers the cut list needs, and nothing else (no import: story.js, shots.js and the node tools load this file).
// The owner, 30 Nov 13:27: "instead of just going under the bridge, it goes over the bridge, through the train, inside the train exists a bunch of robots. One of
// them is fat and eating a donut, so it goes inside the middle of the donut, grabs a tiny ass bite, and then goes through the other side of the window."
//
//   DONUT.a, DONUT.b    the insert's own page times (3970 .. 3976.5: 156 frames)
//   DONUT.J1            the frame of the opening flight (src/open2/flight.js) the insert LEAVES it on: the flight is shown up to frame J1 - 1, then the insert's frame 0,
//                       which IS the flight's lens at J1 (the same place, velocity, look, roll, lens)
//   DONUT.J2            the frame of the flight the insert HANDS BACK on: the insert's last frame is one frame before the flight's J2; from J2 on the flight is as it was
//   DONUT_ON            false with ?k={"noDonut":1} in the page, or HALDEN_NO_DONUT=1 in node (tools/v10.py info): the opening is then the one stretch it was, to the bit
// v11 owner11 donut: (104 frames, 4.33 s; it was 156: the owner, 14:50: "It should not look back ... We just continue on along the way and into the cell")
// v11 introB: (with the switch of src/open2/introb/cut.js on, the insert is INTRO B's: its own page times, 408 frames, and it hands back on the flight's frame 200)
import { INTROB_ON, IB } from './introb/cut.js';
export const DONUT = INTROB_ON ? { a: IB.a, frames: IB.N, b: IB.b, J1: IB.J1, J2: IB.J2 } : { a: 3970, frames: 104, b: 3970 + 104 / 24, J1: 170, J2: 194 };
export const DONUT_ON = (() => { try {
  if (typeof location !== 'undefined' && location.search) { const k = new URLSearchParams(location.search).get('k'); if (k && JSON.parse(k).noDonut) return false; }
  if (typeof process !== 'undefined' && process.env && process.env.HALDEN_NO_DONUT) return false; } catch (e) {} return true; })();
/** true while page time t is inside the insert's own window (a little beyond both ends: the shutter) */
export const inDonut = t => t >= DONUT.a - 0.5 && t < DONUT.b + 0.5;
