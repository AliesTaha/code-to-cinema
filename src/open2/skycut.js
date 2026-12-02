// skycut.js (v11 owner27 sky). THE HELD SKY: the switch and the numbers the cut list needs, and nothing else (no import: story.js, shots.js, flight.js and the
// node tools load this file). The owner, 30 Nov 21:50 (TWENTY-SEVENTH BLOCK): "the sky ... should be a universe of stars and galaxies ... a magnificent shot of a
// large-ass moon and stars ... Stay on it for like a second before we turn back and leave it".
//
//   SKY_ON      false with ?k={"noSky":1} in the page, or HALDEN_NO_SKY=1 in node (tools/v10.py info): the sky, the flight and the cut are then as they were, to the bit
//   SKY         the hold, cut into the opening flight exactly as the donut is (src/open2/donutcut.js): the flight is shown up to its frame J1 - 1, then the insert's
//               N = (J2 - J1) + add frames in its own page times (a .. b), then the flight from its frame J2. In the insert THE LENS FLIES THE SAME PATH (flight.js,
//               frames J1 .. J2) AND THE WHOLE PLACE RUNS ON THE SAME CLOCK, only slower: worldFrame(u) is the flight's frame at the insert's frame u. Its rate is 1 at
//               both ends (so the place and the speed of the lens are continuous across both joins), comes down over `ramp` frames to `rate` (0.294), stays there
//               for N - 2 * ramp = 28 frames (in which the flight goes from its frame 59.9 to 68.1: THE HANGING RAIN, where the lens falls with the water and does
//               not turn), and goes back up to 1 over `ramp` frames, into the saccade. So nothing of anybody's beats is moved: time itself is slower while we look up.
//   SKY_LOOK    how the lens's look is bent in the hold (flight.js, the one marked block): degrees added to its yaw (to the right) and its pitch, and the distance
//               it is focused at (m): it turns from the tower's limb to the open sky; the weight is 0 at flight frame 55.5, 1 from 60 to 68, 0 again at 71.5
//               (?k={"o2Sky":{"dyaw":..,"dpitch":..,"focus":..}} in the page: for the builder's looks only)
const Q = (() => { try { if (typeof location !== 'undefined' && location.search) { const k = new URLSearchParams(location.search).get('k'); if (k) return JSON.parse(k); } } catch (e) {} return {}; })();
export const SKY_ON = (() => { try { if (Q.noSky) return false; if (typeof process !== 'undefined' && process.env && process.env.HALDEN_NO_SKY) return false; } catch (e) {} return true; })();
const J1 = 56, J2 = 72, ADD = 24, N = J2 - J1 + ADD, RAMP = 6, DROP = ADD / (N - RAMP);      // (DROP = 1 - the rate in the hold: 24 / 34)
export const SKY = { a: 3990, frames: N, b: 3990 + N / 24, J1, J2, add: ADD, ramp: RAMP, rate: 1 - DROP };
export const SKY_LOOK = { dyaw: 34, dpitch: 15, focus: 8, from: 55.5, in: 60, out: 68, to: 71.5, ...(Q.o2Sky || {}) };
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, ism = x => { x = Math.min(1, Math.max(0, x)); return x * x * x - 0.5 * x * x * x * x; };      // (ism: the integral of sm from 0)
/** the flight's frame at the insert's frame u (a real number; beyond both ends it is the flight's own clock) */
export const worldFrame = u => (u <= 0 ? J1 + u : u >= N ? J2 + (u - N) : J1 + u - DROP * (RAMP * ism(u / RAMP) + Math.max(0, Math.min(u, N - RAMP) - RAMP) + (u > N - RAMP ? (u - (N - RAMP)) - RAMP * ism((u - (N - RAMP)) / RAMP) : 0)));
/** flight frames a film frame: 1 outside, SKY.rate in the hold */
export const worldRate = u => (u <= 0 || u >= N ? 1 : 1 - DROP * sm(u / RAMP) * (1 - sm((u - (N - RAMP)) / RAMP)));
/** true while page time t is inside the insert's own window (a little beyond both ends: the shutter) */
export const inSky = t => SKY_ON && t >= SKY.a - 0.5 && t < SKY.b + 0.5;
export const uOfSky = t => (t - SKY.a) * 24;
/** how much of the hold a flight frame is (0 .. 1): the look's bend, the eye's opening, the thinner air */
export const skyW = f => (SKY_ON ? sm((f - SKY_LOOK.from) / (SKY_LOOK.in - SKY_LOOK.from)) * (1 - sm((f - SKY_LOOK.out) / (SKY_LOOK.to - SKY_LOOK.out))) : 0);
