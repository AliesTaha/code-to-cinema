// camcell.js (v11 introB, THE CELL BUILDER'S FILE; pure numbers, no three: node loads it). THE LENS OF THE CELL WINDOW (shot `cell_introb`, c = 0 .. 196), in the
// CELL'S metres. cell.js calls it and turns it into the world's.
//
//   c 0          the flight's join: between his bars, 3 m/s along the flight's own line, 20 mm, its eye on his helmet (flight.js JOIN_STATE: place AND speed)
//   c 0 .. 28    down into the cell and past him on the door's side, a metre from his helmet, the eye staying on him: HE IS WATCHING THE TUBE (his head is turned to it)
//   c 18 .. 56   the eye goes from him to what he is looking at: the tube. About c 30 .. 42 it rests between the two: he on the left of the frame, the tube on the right
//   c 40         the lens has all but stopped, 2.6 m from the tube, and turns back towards it
//   c 40 .. 70   it goes to the tube: 24 mm -> 50 mm, until the picture is `frac` of the frame's width
//   c 70 .. 130  it stays (a creep of 5 cm): THE TUBE IS THE SUBJECT, the speaker's lips can be read
//   c 130 .. 196 back and up into the corner by the door: he comes into the frame, still watching; c 196 IS cell_wide's lens at the cell's frame 276 (place, aim, focal
//                length and their drift), so the cell scene goes on without a cut
import { track1, track3, sm, smr, lerp, add, sub, mul, len } from './kit.js';
const mix = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
export const CAMCELL = { turn: [[18, 0], [31, 0.36], [41, 0.44], [56, 1]], low: [22, 30, 42, 54, 0.16], at: 70, leave: 130, focalIn: 50, frac: 0.56 };
/** o: { join: { pos, vel (m/s) }, helm (the flight's aim), head (his helmet as he watches), ctr (the picture's middle), n (its normal, into the room), w (its width, m),
 *       wide0, wide1 (cell_wide's record at the cell's frame 276 and one frame later, cell metres: pos, look, focal, fstop, focusOn, sway), frames, frac, focal } -> c -> record */
export function makeCellLens(o) {
  const N = o.frames, C = CAMCELL, focalIn = o.focal || C.focalIn, frac = o.frac || C.frac, D = o.w * focalIn / (36 * frac), leave = o.leave || C.leave;
  const CP = add(add(o.ctr, mul(o.n, D)), [-0.09, 0.02, 0]), CP2 = add(CP, mul(o.n, -0.05)), W0 = o.wide0, W1 = o.wide1;
  // (the way in and the stay: keys in time; the way out: ONE ease from the tube to the corner, no speed and no braking at either end, and the wide's own drift riding on its end)
  const path = track3([[0, o.join.pos], [7, [-0.60, 2.55, -2.15]], [17, [-0.28, 2.08, -1.12]], [28, [0.22, 1.72, -0.22]], [40, [0.46, 1.56, 0.28]], [C.at, CP], [leave, CP2]], mul(o.join.vel, 1 / 24), [0, 0, 0]);
  const focalK = track1([[0, 20], [40, 20], [C.at, focalIn], [leave, focalIn]], 0, 0), turn = track1(C.turn, 0, 0), vPos = sub(W1.pos, W0.pos), vLook = sub(W1.look, W0.look), vF = W1.focal - W0.focal;
  const place = c => { if (c <= leave) return path(c).p; const e = smr((c - leave) / (N - leave)); return add(mix(CP2, W0.pos, e), mul(vPos, (c - N) * e)); };
  const lens = c => { const s = (c - leave) / (N - leave), wT = Math.min(1, Math.max(0, turn(c)[0])), wOut = smr(s), wAim = smr(s), wF = smr(s / 0.9), him = mix(o.helm, o.head, sm(c / 14));
    // (while both are in the frame the eye rests a little under the line between them: he sits low in the frame's corner otherwise)
    const lw = C.low, two = add(mix(him, o.ctr, wT), [0, -lw[4] * sm((c - lw[0]) / (lw[1] - lw[0])) * (1 - sm((c - lw[2]) / (lw[3] - lw[2]))), 0]);
    const p = place(c), look = mix(two, add(W0.look, mul(vLook, c - N)), wAim), fo = mix(mix(him, o.ctr, sm((wT - 0.3) / 0.25)), W0.focusOn, wAim);
    return { pos: p, look, roll: 0, focal: c <= leave ? focalK(c)[0] : lerp(focalIn, W0.focal + vF * (c - N), wF), fstop: lerp(2.8, W0.fstop, wOut), focusOn: fo, near: lerp(0.012, 0.05, sm((c - 12) / 14)), far: lerp(60, 800, sm((c - 12) / 22)),
      sway: lerp(0.0012 * sm((c - 50) / 20), W0.sway || 0, wOut), wT, wOut, close: sm((c - 46) / 24) * (1 - wOut), /* v11 introB metro: it was a second `near`, which took the near plane's place: black frames to c 34, the tube clipped away in the close */ nearTube: sm((c - 34) / 16) * (1 - wOut), speed: len(sub(place(c + 0.5), place(c - 0.5))) * 24 }; };
  lens.CP = CP; lens.D = D;
  /** the picture's share of the frame's width at c, and where its middle and his helmet stand in the frame (x: -1 left edge .. 1 right edge; null behind the lens) */
  lens.report = c => { const L = lens(c), f = sub(L.look, L.pos), fl = len(f), fw = mul(f, 1 / fl);
    const right = [-fw[2] / (Math.hypot(fw[0], fw[2]) || 1), 0, fw[0] / (Math.hypot(fw[0], fw[2]) || 1)], half = 18 / L.focal;
    const sx = q => { const d = sub(q, L.pos), z = d[0] * fw[0] + d[1] * fw[1] + d[2] * fw[2]; return z <= 0.05 ? null : (d[0] * right[0] + d[2] * right[2]) / z / half; };
    const dT = len(sub(o.ctr, L.pos)); return { share: o.w / dT * L.focal / 36, tube: sx(o.ctr), him: sx(o.head), dTube: dT, dHim: len(sub(o.head, L.pos)), focal: L.focal, speed: L.speed }; };
  return lens; }
