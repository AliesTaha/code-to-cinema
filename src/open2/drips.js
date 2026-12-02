// drips.js (v11 r3 open2). AFTER THE RAIN: every drop that FALLS in the ten seconds, by name: where it lets go, where it lands, on which frame it lands.
// OWNER: the system `air` (it draws the falling drops and decides how many there are); the architect wrote the first version, and re-wrote it for Amendment B of the
// bible (no meadow: the Register, its plate and the apron). READ by `plate` (the bead that runs down the G's stem and drops off its lip), by `apron` (a drop that lands
// on the long puddle makes rings there from its frame on) and by `wire` (the drops the fly shakes off the mesh at frame 112).
// A drop that HANGS belongs to whoever owns the surface it hangs from, until it has fallen 0.3 m.
//   DRIPS: [{ name, from [x, y, z], at [x, y, z] (O2 metres), frame (it lands), every? (frames: it comes again), on: 'water' | 'ground' | 'metal' }]
//   COLUMN: THE HANGING RAIN (bible B.1.3): the drip column under the crown's boom: its axis, its radius, the speed of its drops; the lens falls inside it from 60 to 68
//   FALLS (`air`, 30 Nov): THE DRIP LINES: everything else that sheds its water in the picture (the portal's truss and the foot of its board, the outer fence's top
//     rail), as the same records: [{ from, at, frame (its first landing at or after 0), every, r (the drop's radius, m), on }]. air/drops.js draws each as a streak
//     of light with a splash where it lands; `apron` may ring the ones that land `on: 'water'` (landsAt(d, f) below says whether one lands at frame f).
//     None lets go within 0.6 m of the route's line at the fence (x = -0.6), and none over the place the lens goes through.
import { APRON, WIRE, REGISTER, PLATE, plateToO2 } from './map.js';
const P = APRON.puddle, D = WIRE.diamond, G0 = plateToO2([PLATE.wordAt, 0, 0.0005]), G = 9.81;
export const COLUMN = { axis: [plateToO2([0.30, 0, 11.0])[0], plateToO2([0.30, 0, 11.0])[2]], r: REGISTER.dripR, speed: REGISTER.dripSpeed, from: 56, to: 72, hang: [60, 68], nearest: 0.30 };
export const DRIPS = [
  { name: 'bead', from: G0, at: [G0[0], REGISTER.gallery.y, G0[2]], frame: 22, on: 'metal', leaves: 9 },      // THE bead of frame 0: it runs down the stem of the G from frame 2 and drops off its lip at 9
  { name: 'puddle', from: [-3.25, 9.5, -1.5], at: [-3.25, 0, -1.5], frame: 92, on: 'water' },      // off the end of the portal's truss into the long puddle's right-hand edge, ahead of the lens: rings as it comes by (96 to 102)
  { name: 'puddle2', from: [-3.3, 9.5, -1.9], at: [-3.3, 0, -1.9], frame: 84, every: 15, on: 'water' },
  { name: 'wire', from: [D[0], D[1], D[2]], at: [D[0], 0, D[2]], frame: 120, on: 'ground', shaken: 112 } ];      // the drops the fly shakes loose as it goes through (they leave the wire at `shaken`)
/** how many frames a drop takes to fall from `from` to `at` (it lets go at rest) */
export const fallFrames = d => Math.sqrt(2 * Math.max(d.from[1] - d.at[1], 0) / G) * 24;
/** does the drop d land exactly at frame f (a whole number)? and how many frames ago did it last land (Infinity: never yet) */
export const sinceLanding = (d, f) => (f < d.frame ? Infinity : d.every ? (f - d.frame) % d.every : f - d.frame);
const hsh = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const onWater = (x, z) => x > P[0] && x < P[2] && z > P[1] && z < P[3];
export const FALLS = (() => { const L = [], T = APRON.portal.truss, B = APRON.portal.board, LEG = APRON.portal.legs;
  const add = (name, x, y, z, every, seed, r) => { const d = { name, from: [x, y, z], at: [x, 0, z], every, r, on: onWater(x, z) ? 'water' : 'ground' }; d.frame = Math.floor(hsh(seed) * every); L.push(d); };
  // the portal's truss: both lower edges, from leg to leg; and the foot of the board that hangs under it
  for (let i = 0; i < 26; i++) { const u = (i + hsh(i * 7 + 1)) / 26; add('truss' + i, LEG[0][0] + 0.3 + u * (LEG[1][0] - LEG[0][0] - 0.6), T.y[0], i % 2 ? T.z[0] + 0.06 : T.z[1] - 0.06, 22 + Math.floor(hsh(i * 7 + 2) * 46), i * 7 + 3, 0.0020 + 0.0012 * hsh(i * 7 + 4)); }
  for (let i = 0; i < 12; i++) { const u = (i + hsh(i * 11 + 101)) / 12; add('board' + i, B.centre[0] - B.w / 2 + 0.2 + u * (B.w - 0.4), B.centre[1] - B.h / 2, B.centre[2] - 0.05, 26 + Math.floor(hsh(i * 11 + 102) * 50), i * 11 + 103, 0.0018 + 0.0010 * hsh(i * 11 + 104)); }
  // the outer fence's top rail, either side of the place the lens goes through (never within 0.6 m of it)
  for (let i = 0; i < 34; i++) { let x = -13 + 26 * (i + hsh(i * 13 + 201)) / 34; if (Math.abs(x - D[0]) < 0.6) x = D[0] + (x < D[0] ? -0.75 : 0.75);
    add('fence' + i, x, WIRE.outer.h, 0.03 * (hsh(i * 13 + 205) - 0.5), 24 + Math.floor(hsh(i * 13 + 202) * 70), i * 13 + 203, 0.0016 + 0.0010 * hsh(i * 13 + 204)); }
  for (const d of DRIPS) if (d.name === 'puddle' || d.name === 'puddle2') L.push({ ...d, every: d.every || 100000, r: 0.0030 });
  return L; })();
