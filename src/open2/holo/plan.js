// plan.js (v11 holo, THE ARCHITECT'S FILE: builders do not edit it; ask the integrator). THE COLOSSUS: ITS PLACE, ITS PYRAMID, ITS CLOCK AND THE PLANNED LENS.
// Pure numbers (no three: node tools load this file). The contract is lab/v11/holo/ARCH.md; the owner's words are in lab/v11/holo/BRIEF.md.
//
// O2 METRES (src/open2/map.js): +Z from the wire to the wall (the wall's face is z 76), +Y up, +X to the LEFT of a lens that looks along +Z. The viaduct's rail is z 62.
//
// THE PYRAMID. The speaker was filmed by ONE lens. The colossus is that lens's own cone of sight, built in the air at the scale of the towers:
//   the PICTURE PLANE   a 16:9 rectangle, HOLO.W x HOLO.H metres, its middle HOLO.C, standing over the yard's south end and looking at the wall, turned HOLO.YAW (30)
//                       degrees towards +X (so that the moon, yaw -160.5 in sky.js, is 50 degrees off the axis and never over or behind the head: lab/v11/holo/ARCH.md);
//                       u runs along HOLO.R (the viewer's right), v up
//   the EYE POINT       HOLO.E = C + N x D, D = W x FL / 36: the one place in the air from which a lens of FL millimetres sees the picture plane fill its frame
//   a point of the body  holoPoint(u, v, d) = E + (Q(u, v) - E) x (1 - d / D): the picture's point Q moved d metres TOWARDS THE EYE ALONG ITS OWN RAY (d < 0: away)
// So the relief is a perspective relief: FROM THE EYE POINT EVERY PART OF THE BODY LIES ON ITS OWN PIXEL'S RAY, whatever its depth. That is the lock: a lens that
// arrives at E with focal FL sees the clip's frame, pixel for pixel, with the relief at full depth; nothing has to flatten, fade or pop. Off that point the depth shows.
//
// h   THE HOLOGRAM'S OWN FRAMES (1/24 s). The bench plays h = 0 .. BEAT.end at page time BENCH.a + h / 24. In intro B the subway's builder maps its insert's frames to h
//     (src/open2/introb/plan.js) and may stretch the two holds (BEAT.clean .. cleanEnd: their five clean seconds; BEAT.pulled .. dark: the end of the speech).
export const DEG = Math.PI / 180;
const W = 112, H = 63, FL = 19, D = W * FL / 36, YAW = 30, CY = Math.cos(YAW * Math.PI / 180), SY = Math.sin(YAW * Math.PI / 180), C0 = [-28, 84, 13.5];
export const HOLO = {
  C: C0, W, H, FL, D, YAW,                               // the picture plane's middle, its size, the lock's focal length, the eye's distance (59.11 m)
  R: [CY, 0, -SY], U: [0, 1, 0], N: [SY, 0, CY],         // the picture's right, its up, the way it looks
  E: [C0[0] + SY * D, C0[1], C0[2] + CY * D],            // THE EYE POINT (1.56, 84, 64.69): over the viaduct's north edge, 11 m before the wall, 35 m over his window
  RELIEF: [-6, 11],                                      // the depth strip's 0 and 255 in metres towards the eye (shoulders and chair behind the plane, hands and nose before it)
  ROOM: -14,                                             // the depth of the ROOM's shell (the clip's background: drawn only as the lock closes)
  FACE: [0.55, 0.69], HEAD: [0.052, 0.125],                // where the speaker's face is in the picture (u, v from the bottom) and the head's half sizes, for the prior and for aiming
  // THE MAST's ground: a strip between the inner fence (z 8) and the files' first rank (z 13). Its head (the emitter) is under the picture's lower edge.
  MAST: { foot: [-28, 0, 10.5], head: [-28, 48, 13.5], strip: { x: [-80, 32], z: [8.4, 12.6] } },
  // KEEP OUT (the opening flight, frames 100 .. 170, flies along x = 0 from z -3 to 50, under y 6; its lens sees +-48 degrees round +Z): nothing of the mast or
  // the figure within 14 m of x = 0 under y = 12; and nothing of them is DRAWN before the insert (api.js `show`), so no frame of the flight changes.
  KEEPOUT: { x: [-14, 14], yMax: 12 },
  STILLS: 780, DIR_C: '/assets/intro/f1080/', DIR_D: '/assets/intro/d/', DSIZE: [640, 360],      // colour stills; the figure builder's matte + relief strip (R matte, G depth, B head)
};
/** the picture's point (u, v in 0 .. 1, v up) on the plane, and a point of the body d metres towards the eye on that point's ray */
export const holoPlane = (u, v) => [HOLO.C[0] + (u - 0.5) * W * CY, HOLO.C[1] + (v - 0.5) * H, HOLO.C[2] - (u - 0.5) * W * SY];
/** a place given in the PYRAMID's own metres [r along R from the axis, y over the axis, n before the plane along N] (the eye point is [0, 0, D]) in O2 metres, and back */
export const pyr = ([r, y, n]) => [HOLO.C[0] + CY * r + SY * n, HOLO.C[1] + y, HOLO.C[2] - SY * r + CY * n];
export const toPyr = p => { const d = [p[0] - HOLO.C[0], p[1] - HOLO.C[1], p[2] - HOLO.C[2]]; return [d[0] * CY - d[2] * SY, d[1], d[0] * SY + d[2] * CY]; };
export const holoPoint = (u, v, d) => { const q = holoPlane(u, v), k = 1 - d / D; return [HOLO.E[0] + (q[0] - HOLO.E[0]) * k, HOLO.E[1] + (q[1] - HOLO.E[1]) * k, HOLO.E[2] + (q[2] - HOLO.E[2]) * k]; };
export const FACE_AT = holoPoint(HOLO.FACE[0], HOLO.FACE[1], 4);      // the bridge of the nose, about (the prior's)

// ---- THE BEATS (h) -------------------------------------------------------------------------------------------------------------------------------------------
export const BEAT = { out: 0, threads: 10, ignite: 12, lit: 44, near: 96, far: 120, dock: 132, lock: 160, clean: 168, cleanEnd: 216, unlock: 224, pulled: 248, dark: 300, gone: 318, end: 336 };
const cl = x => Math.min(1, Math.max(0, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); }, smr = x => { x = cl(x); return x * x * x * (x * (x * 6 - 15) + 10); };
/** IGNITION 0 .. 1 (the body assembled), LOCK 0 .. 1 (the lens in the eye point: structure finer than a pixel, the room written), OUT 0 .. 1 (gone dark), and how
 *  far the frame's finished pixels are the clip's own (the engine's `clean` pass: it is driven ONLY while lock is 1 and the lens stands in E) */
// v11 holo act: (THE OWNER'S CHOREOGRAPHY, BRIEF.md 23:02 .. 23:26, outranks this clock and this lens: `act` registers its own score here (act/score.js: flat -> lift -> 3D ->
//  gold -> through -> bank; no lock, no clean). Without it (`holo.no=act`, or `holo.plan=arch`) everything below stands as the architect wrote it. Six lines, all marked.)
export const SCORE = { on: null };
export const ignitionAt = h => (SCORE.on ? SCORE.on.ignitionAt(h) : /* v11 holo act: */ sm((h - BEAT.ignite) / (BEAT.lit - BEAT.ignite)));
export const lockAt = h => SCORE.on ? SCORE.on.lockAt(h) : /* v11 holo act: */ Math.min(smr((h - BEAT.dock) / (BEAT.lock - BEAT.dock)), smr((BEAT.pulled - h) / (BEAT.pulled - BEAT.unlock)));
export const outAt = h => SCORE.on ? SCORE.on.outAt(h) : /* v11 holo act: */ sm((h - BEAT.dark) / (BEAT.gone - BEAT.dark));
export const cleanAt = h => SCORE.on ? SCORE.on.cleanAt(h) : /* v11 holo act: */ Math.min(sm((h - BEAT.lock) / (BEAT.clean - BEAT.lock)), sm((BEAT.unlock - h) / (BEAT.unlock - BEAT.cleanEnd)));

// ---- THE PLANNED LENS ------------------------------------------------------------------------------------------------------------------------------------------
// (a cubic through keys whose slopes cannot overshoot: Fritsch-Carlson; the same as donutplan.js keeps)
function hermite(X, Y) { const n = X.length, d = [], m = new Array(n); for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  m[0] = 0; m[n - 1] = 0; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (() => { const h0 = X[i] - X[i - 1], h1 = X[i + 1] - X[i], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; return (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); })();
  return x => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (X[i + 1] < x) i++; const h = X[i + 1] - X[i], u = (x - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * m[i + 1]; }; }
const track = keys => { const X = keys.map(k => k[0]), n = keys[0][1].length, F = []; for (let c = 0; c < n; c++) F.push(hermite(X, keys.map(k => k[1][c]))); return h => F.map(f => f(h)); };
const E = HOLO.E, C = HOLO.C, FA = FACE_AT, B = BEAT;
// WHERE IT IS (keys in the pyramid's own metres: pyr). Out of the train's north window (x 20, low, 12 m before the wall); up the wall's face as the wall's light leaves
// it overhead; it turns with those threads (through -X: AWAY from the moon) and finds the colossus assembling over the yard; THE PASS: an arc from 22 degrees off the
// axis and 34 under it, in to 36 m from the face, and out to 14 degrees on the other side, LEVEL with the face there (that is the moon's side: the frame's top stays
// under 45 degrees of elevation and the moon out of it); THE DOCK: back on to the axis and into the eye point; it STANDS in E from B.lock to B.unlock; out and down to the
// left for the end of the speech; it does not move while the colossus goes dark.
const POS = track([[0, [20, 12.0, 63.4]], [14, [19.5, 20, 67.4]], [30, [21, 38, 62]], [B.lit, pyr([30, -30, 60])], [72, pyr([24, -22, 58])], [B.near, pyr([4, 2, 34])], [B.far, pyr([-5, 2, 46])],
  [144, pyr([-3, 1, 54])], [B.lock, E], [B.unlock, E], [B.pulled, pyr([16, -14, 62])], [B.dark, pyr([17, -15, 62.3])], [B.end, pyr([17.4, -15.4, 62.4])]]);
// WHAT IT LOOKS AT (a point in O2 metres; the first keys are points up the wall and over the lens: the threads' way)
const AIM = track([[0, [20.5, 14, 76]], [14, [6, 62, 76]], [30, [-40, 100, 62]], [B.lit, [FA[0] + 8, FA[1] - 6, FA[2]]], [72, [FA[0] + 3, FA[1] - 3, FA[2]]], [B.near, FA], [B.far, [FA[0], FA[1] - 2, FA[2]]],
  [144, [C[0], C[1] + 2, C[2]]], [B.lock, C], [B.unlock, C], [B.pulled, [FA[0] + 6, FA[1] - 8, FA[2]]], [B.end, [FA[0] + 6, FA[1] - 8, FA[2]]]]);
const LENS = track([[0, [20, 0]], [30, [14, -4]], [B.lit, [14, 0]], [72, [16, 0]], [B.near, [18, 3]], [B.far, [18, -2]], [B.lock, [FL, 0]], [B.unlock, [FL, 0]], [B.pulled, [16, 0]], [B.end, [16, 0]]]);      // [focal mm, roll degrees]
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]);
/** The lens at h (a real number): the record src/open2/flight.js flightAt gives, O2 metres. In E (B.lock .. B.unlock) it is EXACTLY { pos: E, look: C, focal: FL, roll: 0 }. */
export function lensAt(h) { if (SCORE.on) return SCORE.on.lensAt(h); /* v11 holo act: */ h = Math.min(B.end, Math.max(0, h)); const inE = h >= B.lock && h <= B.unlock, pos = inE ? E.slice() : POS(h), look = inE ? C.slice() : AIM(h), [focal, roll] = inE ? [FL, 0] : LENS(h);
  const a = POS(h - 0.25), b = POS(h + 0.25), v = [(b[0] - a[0]) * 48, (b[1] - a[1]) * 48, (b[2] - a[2]) * 48], focus = Math.max(2, len(sub(h < 30 ? look : FA, pos)));
  const d = sub(look, pos), l = len(d) || 1, dir = [d[0] / l, d[1] / l, d[2] / l];
  return { pos, look, roll: roll * DEG, focal, fstop: 5.6, focus, focusOn: [pos[0] + dir[0] * focus, pos[1] + dir[1] * focus, pos[2] + dir[2] * focus], near: 0.1, far: 3000, speed: inE ? 0 : len(v), v, dir, h }; }
/** how far the lens is off the pyramid's axis, seen from the face: [azimuth, elevation] in degrees (the relief holds to about 30 / 25: figure/README.md says what it measured) */
export function offAxis(pos) { const f = toPyr(holoPoint(HOLO.FACE[0], HOLO.FACE[1], 0)), an = p => { const d = sub(toPyr(p), f); return [Math.atan2(d[0], d[2]) / DEG, Math.atan2(d[1], Math.hypot(d[0], d[2])) / DEG]; }, a = an(pos), e = an(HOLO.E); return [a[0] - e[0], a[1] - e[1]]; }

// ---- THE BENCH (lab/v11/holo/ARCH.md, "The bench"): its own page times, the clip's frame there, the flight's frame the place stands at ---------------------------------
export const BENCH = { a: 3800, frames: BEAT.end, b: 3800 + BEAT.end / 24, still0: 552 /* v11 holo integ: (was 396: the clip's LAST ACT, the pointing arm of stills 735 .. 750, lies under the gold now: still 750 at h 180) */, factor: 1.1, world0: 178, worldRate: 0.03 };
export const BENCH_ON = (() => { try { if (typeof location !== 'undefined' && location.search) { const q = new URLSearchParams(location.search), k = q.get('k'); return q.get('bench') === 'holo' || !!(k && JSON.parse(k).holoBench); }
  if (typeof process !== 'undefined' && process.env && process.env.HALDEN_HOLO_BENCH) return true; } catch (e) {} return false; })();
export const inBench = t => t >= BENCH.a - 0.5 && t < BENCH.b + 0.5, hOfPage = t => (t - BENCH.a) * 24;
export const benchStill = h => Math.min(HOLO.STILLS - 1, Math.max(0, Math.round(BENCH.still0 + h * BENCH.factor))), benchWorld = h => BENCH.world0 + Math.max(0, h) * BENCH.worldRate;
