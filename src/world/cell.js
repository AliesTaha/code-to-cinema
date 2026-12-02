// cell.js: holding cell 07. Where a candidate waits before it is called to the hall: a narrow, tall concrete cell for a machine.
//   A steel bench bolted to the wall, a charging lead in its cradle, a slit window high in the end wall with a shaft of cold light
//   through the haze, a wall terminal of the film's own family (src/props/crt.js + src/screen/terminal.js) that shows the notice,
//   pipes and conduit, a floor drain, a stencilled number, and at the other end a heavy sliding steel door with a wired-glass port
//   under a signal lamp. The lamp goes from red to green, the door slides open on a brighter corridor.
//   Metres, Y up. Everything is a pure function of time: update(t, ctx) and frame(t) only read t.
//
//   import { createCell, CELL, CELL_CLOCK } from '/src/world/cell.js';
//   const cell = await createCell(engine, { origin: [300, 0, 0], t0: T.cell });      // adds nothing to the scene by itself
//   scene.add(cell.group); cell.attachHaze(fog);                                    // fog = the film's VolumetricFog (src/fx/volumetric.js)
//   engine.onFrame = t => { ...; cell.frame(t, { hide: [android.root], probe: headWorld }); };      // once per frame, LAST: notice text, reflections
//   engine.onSubframe = (ts, ctx) => { ...camera...; cell.update(ts, ctx); };       // every sub-frame: door, lamp, light jitter, dust, floor
//   cell.setActive(false)        when the film is somewhere else: hides the cell, puts every light at zero, gives the scene its own environment back
//
// Local frame (cell.group.position = origin): the cell is 2.7 m wide (x from -1.35 to +1.35), 4.8 m long (z from -2.4 to +2.4), 3.6 m high.
//   z = -2.4  the window wall (0.45 m thick): the slit is high on the bench side, the light travels towards +Z and down at 43 degrees
//   z = +2.4  the door wall (0.36 m thick): the door is on the bench side, the corridor runs beyond it
//   x = -1.35 the bench wall: the android sits at CELL.seat facing +X, and stands up at CELL.stand
//   x = +1.35 the terminal wall: the terminal hangs on a bracket, turned towards the bench
//
// createCell(engine, opts) -> {
//   group, origin, t0,
//   lights: { shaft, corridor, lamp, crt, bounce, corridorFill[3], ambient },   SpotLights, except bounce / corridorFill (range-limited PointLights) and ambient (a HemisphereLight)
//   haze: [{ light, key, shadows }],        what the haze shows: shaft, corridor, lamp, crt (attachHaze gives them to a VolumetricFog; key = the params entry that scales each)
//   params,                                 live levels (defaults): shaft 16 (lux), shaftHaze 1, corridor 60 (cd), corridorHaze 0.2, corridorWall 18 (cd, the corridor's own fill),
//                                           lamp 2.4 (cd), lampHaze 1.2, crt 1.5 (x the terminal's built glow), crtHaze 0.15, bounce 0.5 (cd), ambient 0.8, glass 5.5 (radiance of the pane),
//                                           env 1.6 (intensity of the cell's reflection capture), tube 8 (radiance of the corridor's strip lamps), pilot 1 (the cradle's LED),
//                                           dust 1 (x the motes' built brightness),
//                                           fog { density 0.035, anisotropy 0.52, heightFalloff 0, baseHeight 0, ambient [r, g, b], noiseScale 0.9, noiseStrength 0.55, noiseAspect 1.6, wind, maxDistance 14 }
//   crt, term,                              the wall terminal and what it shows (cell.setStart(t0) rebuilds the script)
//   floor, dust, materials, leaf,           the reflective floor (src/world/reflectfloor.js), the motes (src/fx/atmos.js), the materials by name, the door leaf (a Group that slides along x)
//   anchors: { seat, stand, yawSeat, door, doorOut, lamp, window, pool, drain, port, screen(), beam }      WORLD space (yawSeat radians, beam a direction); screen() -> crt.screenRect()
//   state(t) -> { tau, slide (0 shut .. 1 open), shake, red, green (it dies down again once the way is open), notice (0 waiting .. 1 called), pilot (the cradle's LED: a slow pulse, then steady) }
//   update(t, ctx), frame(t, { hide, probe }), setActive(on), attachHaze(fog, { reuse }), syncHaze(), detachHaze(), setStart(t0), dispose()
// }
// opts: origin [300, 0, 0], t0 0 (film time at which the scene starts), unit '0412', seed 7, draft false (smaller shadow maps, fewer motes, a cheaper mirror),
//   number '07': what the cell is marked with, on the window wall, the door, beside the door, on the cradle and in the terminal's notice. A text of more than three
//     characters is taken as the candidate's NAME (the film passes 'GLM 5.4'): the wall then reads RELEASE CANDIDATE (opts.title) over the name, and the notice
//     reads "RELEASE CANDIDATE / <name>   WAIT" and then "<name>   PROCEED TO HALL 4" in place of "HOLDING 07 / UNIT 0412   WAIT".
//   probe 160 (pixels per face of the reflection capture; 0 = keep the scene's own environment), dust true, floor 'mirror' | 'plain'.
// The scene's own clock is CELL_CLOCK (seconds after t0): the cradle lets the unit go at .wake, the notice changes from .notice to .noticeDone, the lamp turns at .lamp,
//   the door slides during .door, the lamp dies down from .lampOut. CELL_CALL is the call's text.
// ctx.rand dims used: 30-31 (window light), 32-33 (corridor light), 34-35 (door lamp); the terminal uses 20-21 as everywhere.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCRT } from '/src/props/crt.js';
import { Terminal } from '/src/screen/terminal.js';
import { createReflectiveFloor } from '/src/world/reflectfloor.js';
import { createDust } from '/src/fx/atmos.js';
import { loadProp } from '/assets/models/props.js';
// v11 r2 oner: the cell's screen is a monitor in a steel housing on the window wall (src/props/wallscreen.js); the scene's length and the fly's landing are the flight's (src/film/oner.js)
import { createWallScreen, wallScreenPower } from '/src/props/wallscreen.js';
import { ONER } from '/src/film/oner.js';
// v11 jaw10 jawcell4: (the cell without its wall screen: src/world/cellmode.js)
import { NOTUBE } from './cellmode.js';

const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smoother = u => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
function mulberry(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ------------------------------------------------------------------------------------------------------------------ the plan
export const CELL = (() => {
  const W = 2.7, L = 4.8, H = 3.6, hw = W / 2, hl = L / 2;
  const win = { x: -0.50, w: 0.36, y0: 2.38, y1: 3.38, t: 0.45, sill: 2.05, flare: 0.10, elevation: 43, azimuth: -9.5 };      // a tall slit like the hall's: outer aperture (x centre, width, bottom, top), wall thickness, inner sill, splay; where the light comes from
  const door = { x: -0.5, w: 1.0, h: 2.08, t: 0.36, leafW: 1.18, leafH: 2.2, travel: 1.15, lampY: 2.60, lampX: 0.24 };      // lampX: the signal lamp sits over the door's far half, not over the middle of the way out (nobody leaves with a lamp over their head)
  const bench = { z: -0.72, len: 2.0, depth: 0.46, top: 0.45, thick: 0.045 };
  const seat = [-hw + 0.25, 0, bench.z], standOut = 0.42;
  // v11 r2 oner: (the wall screen: the middle of its glass, on the window wall, under the name)
  const term = { x: 0.64, y: 1.28 };
  return { W, L, H, hw, hl, win, door, bench, seat, standOut, stand: [seat[0] + standOut, 0, seat[2]], yawSeat: Math.PI / 2, term,
    corridor: { depth: 2.5, h: 3.0 } /* v11 jaw10 jawcell7: the corridor's own width and height (src/world/corridor.js CORRIDOR: 2.5 m, 3.0 m); it was 2.2 and 2.6 */, drain: [0.86, 0, -1.72], number: '07' };
})();
/** The scene's own events, seconds after its start (the cut points of src/film/cellscene.js are whole frames at 24 a second; so are noticeDone and lamp).
 *  wake: the cradle lets the unit go (its pilot stops pulsing). notice: the terminal starts to write the call over WAIT; noticeDone: the call is complete, and marked.
 *  lamp: red to green. latch, door: the door unlocks and slides. lampOut: the way is open and the signal has done its work: the green dies down over lampFall seconds
 *  (so nobody walks out under a lit lamp: no green light on a head). */
const FR = n => n / 24;
// v11 r2 oner: the scene is 27.5 s now (660 frames). It begins with the last leg of the opening flight (the lens comes in through the port and the fly lands on the candidate's
// helmet at `land`, which wakes it: `wake` is when its first eye strikes); `screen`: the wall screen is switched on (a tone; the loudspeaker's line belongs here); notice /
// noticeDone: the call is written on it / complete and marked; lamp, latch, door, lampOut as before, with time: it rises slowly and walks out slowly.
// v11 openingfix: 726 frames (it was 660). The wall screen's close view is 12 frames longer (everything from the lamp on is 12 frames later: 407 -> 419); and from the lamp
// to the scene's end is 12.79 s (it was 10.54): the getting-up is given the time to be seen, there is one look back, and the walk is the same 0.95 m/s. lampOut: the green
// has died before its first step (CELL_ACT.walk, src/film/cellscene.js), as before.
export const CELL_CLOCK = { dur: FR(726), land: FR(ONER.land), wake: FR(144), screen: FR(326), notice: FR(326) + 0.5, noticeDone: FR(372), lamp: FR(404) /* v11 jaw10 jawcell7: fault 17: it turned at 419, five frames after the cut to cell_rise (414): red, a dim frame, green: a flash on the cut. It has turned before the cut now; lamp0 is the instant the rise, the latch and the door are still timed from */, lamp0: FR(419), latch: FR(419) + 0.8, door: [FR(419) + 1.05, FR(419) + 2.85], lampOut: FR(419) + 4.0, lampFall: 4.0 /* fault 17: it died in 0.6 s mid-shot and the picture's colour stepped; it fades over 4 s now, and is out before his first step, as before */ };
export const CELL_CALL = 'PROCEED TO HALL 4';
// v11 owner21 fixd: (rev_cut 8: "THE WALL SCREEN FLASHES WHITE BY ITSELF, lights the whole right wall. Cure: the flash at a third over 10 frames") the wall screen's drive k seconds
//  after it is switched on. It was src/props/wallscreen.js wallScreenPower: a surge to 1.9 in a frame and a half with the whole raster lit. Now the lit raster swells to 0.6 and
//  goes again over STRIKE_DUR (ten frames), and the page that follows comes up from half drive to full in half a second.
const STRIKE_DUR = 10 / 24;
export const cellScreenPower = k => (k < 0 ? 0 : k < STRIKE_DUR ? 0.6 * Math.pow(Math.sin(Math.PI * k / STRIKE_DUR), 2) : 0.5 + 0.5 * Math.min(1, (k - STRIKE_DUR) / 0.5));
/** What the terminal shows: a list of events for src/screen/terminal.js (40 columns, the film's large type). Few words: the terminal's own heading is dim, and when
 *  the call is complete it is marked and everything else on the glass goes soft and dim (the terminal's emphasis), so the one line that matters is the one that is read. */
export function cellScript(t0 = 0, unit = '0412', number = '07') {
  // v11 r2 oner: the wall screen (23 columns, 7 rows, no status line: large type). It is dark until it is switched on (CELL_CLOCK.screen: the tube's drive is cellState().screen).
  // It strikes: the whole raster lit for a quarter of a second while the drive surges and sags; then the page, as a public-address board writes it: the review's name, dim;
  // whose cell this is; and the call, written last, and marked when it is complete.
  const c = CELL_CLOCK, call = CELL_CALL, name = [...number].length > 3, who = name ? ` RELEASE CANDIDATE\n ${number}` : ` HOLDING ${number}\n UNIT ${unit}`;
  return [{ at: t0 - 60, type: 'clear' }, { at: t0 - 59, type: 'cursor', visible: false },
    { at: t0 + c.screen, type: 'highlight', rows: [0, 6], attr: 'inverse', dur: STRIKE_DUR },      // v11 owner21 fixd: (rev_cut 8) the lit raster stands ten frames (it was 0.26 s) at a third of the drive: cellScreenPower below
    { at: t0 + c.screen + STRIKE_DUR, type: 'print', text: '\n HALDEN RELEASE REVIEW\n\n', attr: 'dim' },      // v11 owner21 fixd: (it was c.notice - 0.2 = 0.3 s after the strike: the heading comes as the raster goes)
    { at: t0 + c.notice, type: 'print', text: `${who}\n\n `, cps: 40 },
    { at: t0 + c.notice + 0.75, type: 'print', text: call, cps: (call.length - 1) / Math.max(0.2, c.noticeDone - c.notice - 0.85) },
    // v11 owner21 fixd: (rev_cut: "the highlight bar ends flush on the 4") the bar is the call's cells and ONE CELL OF MARGIN each side (the line begins with a blank: columns 0 to call.length + 1 of row 6). It was `match: call`: the bar ended on the last stroke of the 4
    { at: t0 + c.noticeDone, type: 'highlight', row: 6, col: 0, len: call.length + 2, attr: 'inverse', dimRest: 0.6, ramp: [0.16, 0], cursor: 'hide' }];
}
const RED = [1.0, 0.045, 0.018], GREEN = [0.05, 1.0, 0.34];
/** The door, its lamp and the cradle's pilot at tau seconds into the scene. */
export function cellState(tau) {
  const c = CELL_CLOCK, d = tau - c.lamp;
  // the red filament dies, a breath of dark, the green comes up with a small surge; when the door has stopped and the way is open, the green dies down to nothing
  const red = d < 0 ? 1 : Math.exp(-d / 0.045), g0 = d - 0.11, out = 1 - sstep(c.lampOut, c.lampOut + c.lampFall, tau);
  const green = g0 < 0 ? 0 : (1 - Math.exp(-g0 / 0.06)) * (1 + 0.22 * Math.exp(-g0 / 0.14)) * out * out;
  const u = clamp((tau - c.door[0]) / (c.door[1] - c.door[0])), slide = smoother(Math.pow(u, 1.12));      // heavy: slow off the mark, a soft stop
  const k = tau - c.latch, jolt = k > 0 ? 0.004 * Math.exp(-k / 0.06) * Math.sin(k * 55) : 0, e = tau - c.door[1], stop = e > 0 ? -0.006 * Math.exp(-e / 0.09) * Math.sin(e * 30) : 0;
  // the cradle's pilot: a slow pulse while the unit is held dormant (one beat a second, the last one ending as the cradle lets go), then steady
  const w = tau - c.wake, beat = 0.5 - 0.5 * Math.cos(TAU * w), pilot = w < 0 ? 0.16 + 0.84 * beat * beat : 1 - 0.84 * Math.exp(-w / 0.12);
  // v11 r2 oner: (screen: the wall screen's drive: 0 until it is switched on, a surge, then 1)
  // v11 jaw10 jawcell4: (bolt: how far each of the lock's two bolts is drawn, 0 home .. 1 clear: the upper from 0.25 s before the latch, the lower 0.2 s after it, each in a fifth of a second with a hard stop)
  const bw = q => { const u = clamp(q / 0.2); return u * u * (2 - u) * (2 - u) > 1 ? 1 : Math.min(1, u * (2 - u) * 1.0); }, bolt = [bw(tau - (c.latch - 0.25)), bw(tau - (c.latch - 0.05))];
  return { tau, red, green, slide, bolt, shake: jolt + stop, notice: clamp((tau - c.notice) / (c.noticeDone - c.notice)), pilot, screen: cellScreenPower(tau - c.screen) /* v11 owner21 fixd: it was wallScreenPower(tau - c.screen) */ };
}

// ------------------------------------------------------------------------------------------------------------------ geometry helpers
const sub3 = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const nrm3 = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Box projection in metres: along the wall and up on walls, x and z on floors and soffits. */
const boxUV = (p, n) => { const ax = Math.abs(n[0]), ay = Math.abs(n[1]), az = Math.abs(n[2]); return ay > 0.72 ? [p[0], p[2]] : ax >= az ? [p[2], p[1]] : [p[0], p[1]]; };
/** Flat-shaded triangles with metre UVs. `off` shifts the UVs of what is added next (every cast panel takes another part of the texture). */
class Soup {
  constructor() { this.P = []; this.N = []; this.UV = []; this.off = [0, 0]; }
  v(p, n) { const t = boxUV(p, n); this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.UV.push(t[0] + this.off[0], t[1] + this.off[1]); }
  quad(a, b, c, d, out) { let n = nrm3(cross3(sub3(b, a), sub3(c, a))); if (out && dot3(n, out) < 0) { const t = b; b = d; d = t; n = [-n[0], -n[1], -n[2]]; } for (const p of [a, b, c, a, c, d]) this.v(p, n); return this; }
  box(x0, y0, z0, x1, y1, z1, skip = '') { const f = s => !skip.includes(s);
    if (f('x-')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]); if (f('x+')) this.quad([x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [1, 0, 0]);
    if (f('y-')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]); if (f('y+')) this.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
    if (f('z-')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [0, 0, -1]); if (f('z+')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]); return this; }
  /** A wall in the plane `axis` = c seen from the side `out`, cut into cast panels (every panel shifts the texture), with rectangular holes [u0, v0, u1, v1]. u runs along the wall, v up. */
  wall(axis, c, u0, u1, v0, v1, out, holes = [], rnd = Math.random, pu = 2.4, pv = 1.2) {
    const us = new Set([u0, u1]), vs = new Set([v0, v1]);
    for (let u = Math.ceil((u0 + 1e-6) / pu) * pu; u < u1 - 1e-6; u += pu) us.add(+u.toFixed(4)); for (let v = Math.ceil((v0 + 1e-6) / pv) * pv; v < v1 - 1e-6; v += pv) vs.add(+v.toFixed(4));
    for (const h of holes) { us.add(h[0]); us.add(h[2]); vs.add(h[1]); vs.add(h[3]); }
    const U = [...us].filter(u => u >= u0 && u <= u1).sort((a, b) => a - b), Vv = [...vs].filter(v => v >= v0 && v <= v1).sort((a, b) => a - b), offs = new Map();
    const P = (u, v) => (axis === 'x' ? [c, v, u] : axis === 'z' ? [u, v, c] : [u, c, v]);
    for (let i = 0; i + 1 < U.length; i++) for (let j = 0; j + 1 < Vv.length; j++) { const um = (U[i] + U[i + 1]) / 2, vm = (Vv[j] + Vv[j + 1]) / 2;
      if (holes.some(h => um > h[0] && um < h[2] && vm > h[1] && vm < h[3])) continue;
      const key = Math.floor(um / pu) + ':' + Math.floor(vm / pv); if (!offs.has(key)) offs.set(key, [rnd() * 7, rnd() * 7]); this.off = offs.get(key);
      this.quad(P(U[i], Vv[j]), P(U[i + 1], Vv[j]), P(U[i + 1], Vv[j + 1]), P(U[i], Vv[j + 1]), out); }
    this.off = [0, 0]; return this; }
  geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.UV, 2)); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
}
/** Give any geometry box-projected UVs in metres from its own positions and normals (after `matrix`, if given). */
function metreUV(geo, matrix = null, off = [0, 0]) {
  let g = geo.index ? geo.toNonIndexed() : geo; if (matrix) g.applyMatrix4(matrix);
  const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) { const t = boxUV([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)]); uv[i * 2] = t[0] + off[0]; uv[i * 2 + 1] = t[1] + off[1]; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g;
}
const at = (geo, x, y, z, rx = 0, ry = 0, rz = 0) => metreUV(geo, new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V3(1, 1, 1)), [x * 0.37 + z * 0.11, y * 0.23]);
const rbox = (w, h, d, r = 0.006, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
/** Round bar between two points. */
function bar(a, b, r, seg = 12) { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg, 1);
  const m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.clone().normalize()), V3(1, 1, 1)); return metreUV(g, m); }
/** A tube along a list of points with rounded bends (conduit, cable). */
function pipe(points, r, seg = 10, bend = 0.05, tension = 0.0) {
  const P = points.map(p => V3(...p)), path = new THREE.CurvePath();
  let prev = P[0].clone();
  for (let i = 1; i < P.length; i++) { const cur = P[i]; if (i === P.length - 1) { path.add(new THREE.LineCurve3(prev, cur.clone())); break; }
    const dIn = cur.clone().sub(P[i - 1]).normalize(), dOut = P[i + 1].clone().sub(cur).normalize(), k = Math.min(bend, cur.distanceTo(P[i - 1]) * 0.45, cur.distanceTo(P[i + 1]) * 0.45);
    const a = cur.clone().addScaledVector(dIn, -k), b = cur.clone().addScaledVector(dOut, k); path.add(new THREE.LineCurve3(prev, a)); path.add(new THREE.QuadraticBezierCurve3(a, cur.clone(), b)); prev = b; }
  const n = Math.max(8, Math.round(path.getLength() / 0.02)); return metreUV(new THREE.TubeGeometry(path, n, r, seg, false));
}
/** A hexagon-headed bolt, its axis along `dir`. */
function bolt(p, dir, r = 0.009, h = 0.007) { const g = new THREE.CylinderGeometry(r, r, h, 6, 1), w = new THREE.CylinderGeometry(r * 1.45, r * 1.45, h * 0.3, 14, 1); w.translate(0, -h * 0.5, 0);
  const m = new THREE.Matrix4().compose(V3(...p).addScaledVector(V3(...dir), h * 0.55), new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), V3(...dir).normalize()), V3(1, 1, 1));
  return [metreUV(g, m), metreUV(w, m)]; }
const merge = list => mergeGeometries(list.flat().filter(Boolean), false);

// ------------------------------------------------------------------------------------------------------------------ textures
const loader = new THREE.TextureLoader();
function loadSet(id, size, aniso) {      // Poly Haven set: base colour (sRGB), OpenGL normal, ARM (AO, roughness, metal). size = metres per tile
  const flat = { diff: [120, 118, 114, 255], nor_gl: [128, 128, 255, 255], arm: [255, 200, 0, 255] };
  const one = (kind, srgb) => loader.loadAsync(`/assets/textures/${id}/${id}_${kind}_2k.jpg`).catch(() => { console.warn(`cell: texture ${id}_${kind} missing`); const t = new THREE.DataTexture(new Uint8Array(flat[kind]), 1, 1); t.needsUpdate = true; return t; })
    .then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.repeat.set(1 / size, 1 / size); return t; });
  return Promise.all([one('diff', true), one('nor_gl', false), one('arm', false)]).then(([map, normalMap, arm]) => ({ map, normalMap, arm, size }));
}
function noiseTexture(size = 256) {      // four independent tileable value-noise fields: R large blotches, G mid fbm, B fine, A large
  const rnd = mulberry(4107), data = new Uint8Array(size * size * 4), acc = new Float32Array(size * size);
  [[[4, 1], [8, 0.5], [16, 0.25]], [[8, 1], [16, 0.6], [32, 0.4], [64, 0.25]], [[32, 0.5], [64, 1], [128, 0.6]], [[3, 1], [6, 0.55], [12, 0.3], [24, 0.2]]].forEach((octs, ch) => {
    acc.fill(0);
    for (const [f, amp] of octs) { const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = rnd();
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * f, v = y / size * f, x0 = Math.floor(u), y0 = Math.floor(v), x1 = (x0 + 1) % f, y1 = (y0 + 1) % f; let fx = u - x0, fy = v - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        acc[y * size + x] += amp * lerp(lerp(g[y0 * f + x0], g[y0 * f + x1], fx), lerp(g[y1 * f + x0], g[y1 * f + x1], fx), fy); } }
    let lo = Infinity, hi = -Infinity; for (const a of acc) { lo = Math.min(lo, a); hi = Math.max(hi, a); }
    for (let i = 0; i < acc.length; i++) data[i * 4 + ch] = Math.round(255 * (acc[i] - lo) / (hi - lo)); });
  const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
function valueNoise(seed, n = 64) { const r = mulberry(seed), g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = r();
  return (x, y) => { x = ((x % n) + n) % n; y = ((y % n) + n) % n; const x0 = Math.floor(x), y0 = Math.floor(y), x1 = (x0 + 1) % n, y1 = (y0 + 1) % n; let fx = x - x0, fy = y - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    return lerp(lerp(g[y0 * n + x0], g[y0 * n + x1], fx), lerp(g[y1 * n + x0], g[y1 * n + x1], fx), fy); }; }
let fontReady = null;
const stencilFont = () => fontReady || (fontReady = (async () => { try { const f = new FontFace('CellStencil', 'url(/assets/fonts/BarlowCondensed-Bold.ttf)'); await f.load(); document.fonts.add(f); return 'CellStencil'; } catch (e) { return 'Arial Narrow'; } })());
// v11 uhd: the stencilled lettering (the cell's and the corridor's) follows the frame
// (the import stands here, by its first use, and not with the others at the top: every builder adds its imports there, and two insertions at one place do not merge)
import { UHD } from '../engine/uhd.js';
/** Sprayed stencil lettering: bridges cut through every glyph, paint thin where the boards were rough. lines: [{ text, size (px), y (px) }] on a w x h canvas. */
function stencilTexture(font, w, h, lines, { ink = '#d9cfae', seed = 3, arrow = null, wear = 1 } = {}) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink;
  // v11 uhd: the same stencil on a canvas q times finer: everything below is drawn in the w x h units it was written in
  if (UHD.q > 1) { cv.width = UHD.px(w, 4096); cv.height = Math.round(h * cv.width / w); g.scale(cv.width / w, cv.height / h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = ink; }
  // (v10 integration: the name. A line too long for its stencil is cut smaller until it fits)
  for (const ln0 of lines) { const fit = Math.min(1, w * 0.9 / (ln0.size * (ln0.track ?? 0.56) * [...ln0.text].length)), ln = { ...ln0, size: ln0.size * fit }; g.font = `700 ${ln.size}px ${font}`; const chars = [...ln.text], adv = ln.size * (ln.track ?? 0.56); let cx = (ln.x ?? w / 2) - adv * (chars.length - 1) / 2;
    for (const c of chars) { if (c !== ' ') { g.fillText(c, cx, ln.y); const bw = Math.max(2, ln.size * 0.045); if (!'.,:-I1'.includes(c)) g.clearRect(cx - bw / 2, ln.y - ln.size * 0.62, bw, ln.size * 1.24); } cx += adv; } }      // (a stencil's bridge runs through a letter, not through a full stop; and a single upright stroke needs none: cut down its middle, I read as an exclamation mark)
  if (arrow) { const [ax, ay, len, th] = arrow, dir = arrow[4] ?? 1; g.beginPath(); g.moveTo(ax, ay - th / 2); g.lineTo(ax + dir * len * 0.62, ay - th / 2); g.lineTo(ax + dir * len * 0.62, ay - th * 1.5); g.lineTo(ax + dir * len, ay); g.lineTo(ax + dir * len * 0.62, ay + th * 1.5); g.lineTo(ax + dir * len * 0.62, ay + th / 2); g.lineTo(ax, ay + th / 2); g.closePath(); g.fill();
    g.clearRect(ax + dir * len * 0.3 - 3, ay - th, 6, th * 2); }
  // v11 uhd: (on the finer canvas the wear is laid per finer pixel, at the same places of the lettering; the lines after this block are the 1080 path, untouched)
  if (cv.width !== w) { const W2 = cv.width, H2 = cv.height, kx = w / W2, ky = h / H2, im2 = g.getImageData(0, 0, W2, H2), d2 = im2.data, m1 = valueNoise(seed), m2 = valueNoise(seed + 1), m3 = valueNoise(seed + 2);
    for (let Y = 0; Y < H2; Y++) for (let X = 0; X < W2; X++) { const i = (Y * W2 + X) * 4; if (!d2[i + 3]) continue; const x = X * kx, y = Y * ky;
      const n = m1(x / 31, y / 6.5) * 0.5 + m2(x / 3.3, y / 3.3) * 0.3 + m3(x / 90, y / 70) * 0.2; d2[i + 3] = Math.round(d2[i + 3] * lerp(1, 0.2 + 0.8 * sstep(0.34, 0.56, n), wear)); }
    g.putImageData(im2, 0, 0); const t2 = new THREE.CanvasTexture(cv); t2.colorSpace = THREE.SRGBColorSpace; t2.anisotropy = 8; return t2; }
  const im = g.getImageData(0, 0, w, h), d = im.data, n1 = valueNoise(seed), n2 = valueNoise(seed + 1), n3 = valueNoise(seed + 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (!d[i + 3]) continue;
    const n = n1(x / 31, y / 6.5) * 0.5 + n2(x / 3.3, y / 3.3) * 0.3 + n3(x / 90, y / 70) * 0.2; d[i + 3] = Math.round(d[i + 3] * lerp(1, 0.2 + 0.8 * sstep(0.34, 0.56, n), wear)); }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** The window pane: obscured glass that the weather and thirty years have got at. A greyscale level map for a self-lit material. */
function paneTexture(seed = 5, cols = [0, 0.345, 0.655, 1], rows = 5, size = [0.40, 1.04]) {
  // obscured glass in fifteen lights between the bars: frost that is never even, dirt gathered against every bar and thickest in the lower corners of each light, a few short runs under the flats
  const w = 256, h = 640, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), r = mulberry(seed), n1 = valueNoise(seed + 9), n2 = valueNoise(seed + 10), n3 = valueNoise(seed + 11);
  const im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h; let c = 0; while (c < cols.length - 2 && u > cols[c + 1]) c++;
    const row = Math.min(rows - 1, Math.floor(v * rows)), rv = v * rows - row, du = Math.min(u - cols[c], cols[c + 1] - u) * size[0], dTop = rv / rows * size[1], dBot = (1 - rv) / rows * size[1], id = c * 7.31 + row * 3.17;
    // the flood lamp stands high and to one side behind the glass: the frost is white-hot where the lamp is nearest the line of sight and falls away across the pane
    // (an evenly lit pane read as a blank white panel). Levels are linear here (1 = params.glass) and are encoded for the sRGB texture below.
    const hx = (u - 0.70) * size[0], hy = (v - 0.20) * size[1], hot = Math.exp(-(hx * hx + hy * hy) / (0.17 * 0.17)), fall = 0.20 + 0.20 * (1 - v) + 0.07 * u;
    let b = (fall + 0.80 * hot) * (1 + 0.34 * (n1(x / 64 + id, y / 80) - 0.5) + 0.12 * (n2(x / 7, y / 7) - 0.5));               // frost, never even
    b *= 0.86 + 0.28 * n3(id, 0.5);                                                                                              // no two lights quite alike (one or two were replaced)
    const wob = 0.022 * (n3(x / 15, y / 15) - 0.5), edge = Math.min(du, dTop * 1.6) + wob;
    b *= 0.50 + 0.50 * sstep(0.0, 0.050, edge);                                                                                  // dust against the bars and under each flat
    b *= 1 - 0.62 * sstep(0.085, 0.0, dBot + wob * 1.6) * (0.55 + 0.45 * n1(x / 21, row * 9.1));                                // what the rain leaves on the bottom of each light
    b *= 1 - 0.30 * sstep(0.45, 0.72, n1(x / 38 + 3.1, y / 150 + id));                                                           // films of dirt that the rain has drawn down the glass
    b *= 1 - 0.20 * sstep(0.85, 1.0, v) - 0.12 * sstep(0.08, 0.0, v);
    const i = (y * w + x) * 4, k = Math.round(255 * Math.pow(clamp(b), 1 / 2.2)); d[i] = k * 0.955; d[i + 1] = k * 0.985; d[i + 2] = k; d[i + 3] = 255; }
  g.putImageData(im, 0, 0);
  for (let i = 0; i < 16; i++) { const row = Math.floor(r() * rows), x = r() * w, y0 = row / rows * h + 4, len = h / rows * (0.25 + 0.6 * r()); const gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, `rgba(14,17,20,${0.10 + 0.16 * r()})`); gr.addColorStop(1, 'rgba(14,17,20,0)'); g.fillStyle = gr; g.fillRect(x, y0, 1 + r() * 2.2, len); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
/** Wired glass: a diamond mesh of wire cast into the pane (opaque wires, the rest is cut away with alphaTest so that it casts the right shadow). */
function wireTexture() {
  const s = 512, cv = document.createElement('canvas'); cv.width = s; cv.height = s; const g = cv.getContext('2d'); g.clearRect(0, 0, s, s); g.strokeStyle = '#1c1e1d'; g.lineWidth = 7.5; const n = 9, p = s / n;
  for (let i = -n; i <= 2 * n; i++) { g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p + s, s); g.stroke(); g.beginPath(); g.moveTo(i * p, 0); g.lineTo(i * p - s, s); g.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t;
}

// ------------------------------------------------------------------------------------------------------------------ materials
const C_PARS = /* glsl */`
uniform sampler2D uCNoise; uniform vec4 uCRoom; uniform vec3 uCOrigin; uniform vec4 uCWin; uniform vec4 uCWear; uniform vec3 uCTone; uniform vec4 uCPath;
varying vec3 vCP; varying vec3 vCN;`;
// uCRoom = half width, half length, height, 1 inside the cell (0: no room occlusion: the corridor); uCWin = window x, half width, sill height; uCWear = damp height, streaks, salts, joints
const C_COLOR = /* glsl */`
vec3 cq = vCP - uCOrigin, cn = normalize(vCN); float cVert = 1.0 - smoothstep(0.55, 0.8, abs(cn.y));
vec2 cuv = cVert > 0.5 ? (abs(cn.x) > abs(cn.z) ? cq.zy : cq.xy) : cq.xz;
vec4 cn1 = texture2D(uCNoise, cuv * 0.11 + 0.13), cn2 = texture2D(uCNoise, cuv.yx * 0.43 + 0.57), cn3 = texture2D(uCNoise, cuv * 2.7);
float cMacro = mix(0.70, 1.22, cn1.r) * mix(0.9, 1.1, cn2.a) * (0.94 + 0.12 * cn3.b);
vec3 cCol = diffuseColor.rgb * cMacro * mix(vec3(1.05, 1.0, 0.94), vec3(0.94, 1.0, 1.07), cn1.a);
// damp rising from the floor, a pale tide line of salts above it, dirt along the foot of the wall
float cTop = uCWear.x * (0.16 + 0.8 * cn1.g + 0.25 * (cn3.r - 0.5));
float cDamp = cVert * (1.0 - smoothstep(cTop * 0.35, cTop, cq.y));
float cSalt = uCWear.z * cVert * smoothstep(cTop * 0.8, cTop, cq.y) * (1.0 - smoothstep(cTop, cTop * 1.4 + 0.04, cq.y)) * smoothstep(0.4, 0.75, cn3.g);
float cFoot = cVert * (1.0 - smoothstep(0.02, 0.12 + 0.1 * cn3.g, cq.y));
// runs: under the window sill (rain has come in for years) and down from the ceiling
vec4 cRun = texture2D(uCNoise, vec2(cuv.x * 0.9, cq.y * 0.021 + 0.3)), cRun2 = texture2D(uCNoise, vec2(cuv.x * 0.17 + 0.4, 0.61));
float cUnderWin = step(cq.z, -uCRoom.y + 0.03) * (1.0 - smoothstep(uCWin.y - 0.05, uCWin.y + 0.2, abs(cq.x - uCWin.x))) * step(cq.y, uCWin.z + 0.01) * uCRoom.w;
float cLenW = 0.6 + 1.9 * cRun2.r, cDropW = max(uCWin.z - cq.y, 0.0);
float cStW = cUnderWin * smoothstep(0.42, 0.62, cRun.g) * (1.0 - smoothstep(cLenW * 0.4, cLenW, cDropW));
float cDropC = uCRoom.z - cq.y, cLenC = 0.2 + 1.5 * cRun2.g * cRun.a;
float cStC = cVert * smoothstep(0.56, 0.72, cRun.r) * (1.0 - smoothstep(cLenC * 0.3, cLenC, cDropC)) * 0.7 * uCRoom.w;
float cStD = clamp(max(cStW, cStC) * uCWear.y, 0.0, 1.0);
float cStP = cUnderWin * smoothstep(0.6, 0.72, cRun.b * 0.6 + cRun.r * 0.4) * (1.0 - smoothstep(cLenW * 0.3, cLenW * 1.2, cDropW)) * (1.0 - cStD) * uCWear.y;
// joints of the formwork: a pour every 1.2 m, a panel joint every 2.4 m
float cAaY = max(fwidth(cq.y), 1e-5), cAaU = max(fwidth(cuv.x), 1e-5);
float cLiftQ = mod(cq.y + 0.6, 1.2) - 0.6, cLift = cVert * (1.0 - smoothstep(0.006 - cAaY, 0.006 + cAaY, abs(cLiftQ))) * min(1.0, 0.012 / cAaY);
float cPanQ = mod(cuv.x + 1.2, 2.4) - 1.2, cPan = cVert * (1.0 - smoothstep(0.005 - cAaU, 0.005 + cAaU, abs(cPanQ))) * min(1.0, 0.010 / cAaU);
float cJ = max(cLift, cPan * 0.7);
// the floor: a path worn from the bench to the door, darker where water stands near the drain (uCPath = path x, half width, drain x, drain z)
float cWorn = (1.0 - cVert) * step(0.0, cn.y) * (1.0 - smoothstep(uCPath.y * 0.4, uCPath.y, abs(cq.x - uCPath.x) + 0.12 * (cn2.g - 0.5)));
cCol *= mix(vec3(1.0), vec3(0.50, 0.49, 0.46), cStD); cCol = mix(cCol, vec3(0.34, 0.335, 0.32) * cMacro, 0.4 * cStP);
cCol *= mix(vec3(1.0), vec3(0.45, 0.47, 0.48), cDamp) * (1.0 - 0.4 * cFoot); cCol = mix(cCol, vec3(0.36, 0.355, 0.34), cSalt * 0.4);
cCol *= 1.0 - 0.55 * cJ * uCWear.w; cCol *= 1.0 + 0.18 * cWorn;
diffuseColor.rgb = cCol * uCTone;`;
const C_ROUGH = /* glsl */`
roughnessFactor = clamp(roughnessFactor + (cn3.g - 0.5) * 0.12, 0.2, 1.0);
roughnessFactor = mix(roughnessFactor, 0.46, cDamp * 0.85); roughnessFactor = mix(roughnessFactor, 0.5, cStD * 0.5); roughnessFactor = mix(roughnessFactor, roughnessFactor * 0.62, cWorn);`;
const C_NORMAL = /* glsl */`
{ vec3 cg = vec3(0.0); cg.y = (abs(cLiftQ) < 0.006 ? sign(cLiftQ) : 0.0) * cLift * 0.7; float su = (abs(cPanQ) < 0.005 ? sign(cPanQ) : 0.0) * cPan * 0.5; if (abs(cn.x) > abs(cn.z)) cg.z = su; else cg.x = su;
  normal = normalize(normal - (viewMatrix * vec4(cg * uCWear.w, 0.0)).xyz); }`;
const C_AO = /* glsl */`
if (uCRoom.w > 0.5) { float dW = cVert > 0.5 ? (abs(cn.x) > abs(cn.z) ? uCRoom.y - abs(cq.z) : uCRoom.x - abs(cq.x)) : min(uCRoom.x - abs(cq.x), uCRoom.y - abs(cq.z));
  float dH = cVert > 0.5 ? min(cq.y, uCRoom.z - cq.y) : 1.0, occ = mix(0.5, 1.0, smoothstep(0.0, 0.6, max(dW, 0.0))) * mix(0.55, 1.0, smoothstep(0.0, 0.5, max(dH, 0.0)));
  reflectedLight.indirectDiffuse *= occ; reflectedLight.indirectSpecular *= occ; }`;
function concreteMaterial(set, U, { tone = [1, 1, 1], room = 1, normalScale = 1.4, key = '' } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.arm, aoMap: set.arm, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(normalScale, normalScale) });
  const own = { uCTone: { value: new THREE.Vector3(...tone) }, uCRoom: { value: new THREE.Vector4(CELL.hw, CELL.hl, CELL.H, room) } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, U, own);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP; varying vec3 vCN;').replace('#include <project_vertex>', '#include <project_vertex>\nvCP = (modelMatrix * vec4(transformed, 1.0)).xyz; vCN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + C_PARS).replace('#include <map_fragment>', '#include <map_fragment>\n' + C_COLOR)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + C_ROUGH).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + C_NORMAL).replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + C_AO); };
  m.customProgramCacheKey = () => 'cell-concrete' + key; m.userData.tone = own.uCTone; return m;
}
/** Painted or bare steel from a texture set, broken up in world space so that no two plates are the same. */
function steelMaterial(set, U, { color = 0xffffff, rough = 1, metal = null, vary = 0.22, normalScale = 1, env = 1, key = '' } = {}) {
  const m = new THREE.MeshStandardMaterial({ map: set.map, normalMap: set.normalMap, roughnessMap: set.arm, aoMap: set.arm, metalnessMap: metal === null ? set.arm : null, roughness: rough, metalness: metal === null ? 1 : metal,
    color, normalScale: new THREE.Vector2(normalScale, normalScale), envMapIntensity: env });
  m.onBeforeCompile = sh => { sh.uniforms.uCNoise = U.uCNoise;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;').replace('#include <project_vertex>', '#include <project_vertex>\nvSP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uCNoise; varying vec3 vSP;')
      .replace('#include <map_fragment>', `#include <map_fragment>\nvec4 sn = texture2D(uCNoise, vSP.xy * 1.9 + vSP.z * 0.71), sn2 = texture2D(uCNoise, vSP.zy * 6.1 + vSP.x * 0.37);\ndiffuseColor.rgb *= 1.0 + (sn.g - 0.5) * ${(2 * vary).toFixed(3)} + (sn2.b - 0.5) * ${vary.toFixed(3)};`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (sn2.g - 0.5) * 0.3, 0.1, 1.0);`); };
  m.customProgramCacheKey = () => 'cell-steel' + vary + key; return m;
}

// ------------------------------------------------------------------------------------------------------------------ createCell
export async function createCell(engine, opts = {}) {
  const o = { origin: [300, 0, 0], t0: 0, unit: '0412', number: CELL.number, seed: 7, draft: false, probe: 160, dust: true, floor: 'mirror', ...opts };
  const { renderer, scene } = engine, aniso = renderer.capabilities.getMaxAnisotropy(), rnd = mulberry(o.seed * 7919 + 3), t00 = performance.now();
  const { W, L, H, hw, hl, win, door, bench, seat } = CELL, group = new THREE.Group(); group.name = 'cell'; group.position.fromArray(o.origin); group.updateMatrixWorld(true);
  const O = V3(...o.origin), world = p => [p[0] + o.origin[0], p[1] + o.origin[1], p[2] + o.origin[2]];
  const [wallSet, darkSet, floorSet, ceilSet, plateSet, paintSet, rustSet, galvSet, font] = await Promise.all([loadSet('concrete_layers_02', 2, aniso), loadSet('concrete_wall_006', 2, aniso), loadSet('concrete_floor_worn_001', 3, aniso),
    loadSet('concrete_wall_008', 2.71, aniso), loadSet('metal_plate_02', 2, aniso), loadSet('blue_metal_plate', 2.5, aniso), loadSet('rusty_metal_04', 2, aniso), loadSet('corrugated_iron', 1.12, aniso), stencilFont()]);
  const U = { uCNoise: { value: noiseTexture() }, uCOrigin: { value: O.clone() }, uCWin: { value: new THREE.Vector4(win.x, win.w / 2 + win.flare, win.sill, 0) }, uCWear: { value: new THREE.Vector4(0.85, 1, 1, 1) },
    uCPath: { value: new THREE.Vector4(CELL.stand[0] + 0.1, 0.55, CELL.drain[0], CELL.drain[2]) } };
  const M = {
    wall: concreteMaterial(wallSet, U, { tone: [0.62, 0.66, 0.72] }),                                       // board-formed, drawn towards steel blue
    ceiling: concreteMaterial(ceilSet, U, { tone: [0.42, 0.46, 0.52], key: 'c' }),
    reveal: concreteMaterial(darkSet, U, { tone: [1.0, 1.04, 1.1], key: 'r' }),
    corridor: concreteMaterial(wallSet, U, { tone: [0.30, 0.32, 0.345], room: 0, key: 'k' }),      // v11 jaw10 jawcell7b: (the wall beyond the doorway about a stop down: concrete with its form lines, as the corridor scene shows it; it was [0.80, 0.84, 0.88])
    corridorFloor: new THREE.MeshStandardMaterial({ map: floorSet.map, normalMap: floorSet.normalMap, roughness: 0.2, metalness: 0.0, color: 0x3a3e45, envMapIntensity: 1.4 }),      // v11 jaw10 jawcell7: (wet and dark, as the corridor's own floor is; it was a dry pale floor: roughness map, 0.55, 0x8f9499)
    plate: steelMaterial(plateSet, U, { color: 0xb9bcc0, env: 1.2 }),                                       // bare worn plate: the bench, the threshold
    paint: steelMaterial(paintSet, U, { color: 0xa9b6c4, metal: 0, rough: 1.0, key: 'p' }),                 // steel-blue paint, chipped: the door, the frames, the brackets
    rust: steelMaterial(rustSet, U, { color: 0x9a9a9a, key: 'r' }),
    galv: new THREE.MeshStandardMaterial({ map: galvSet.map, roughnessMap: galvSet.arm, metalnessMap: galvSet.arm, roughness: 1, metalness: 1, color: 0x7b8086 }),      // conduit, clips, boxes (no normal map: a flat galvanised sheet)
    rubber: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.46 }),
    black: new THREE.MeshBasicMaterial({ color: 0x000000 }),
  };
  for (const k of ['wall', 'ceiling', 'reveal', 'corridor']) M[k].shadowSide = THREE.BackSide;      // single skins: the back of a wall is what stops the light
  const mesh = (geo, mat, cast = true, receive = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; group.add(m); return m; };

  // ---- the shell ---------------------------------------------------------------------------------------------------------------------
  const wx0 = win.x - win.w / 2, wx1 = win.x + win.w / 2, ix0 = wx0 - win.flare, ix1 = wx1 + win.flare, zo = -hl - win.t, dx0 = door.x - door.w / 2, dx1 = door.x + door.w / 2, zc = hl + door.t;
  { const s = new Soup();
    s.wall('x', -hw, -hl, hl, 0, H, [1, 0, 0], [], rnd); s.wall('x', hw, -hl, hl, 0, H, [-1, 0, 0], [], rnd);
    s.wall('z', -hl, -hw, hw, 0, H, [0, 0, 1], [[ix0, win.sill, ix1, win.y1]], rnd); s.wall('z', hl, -hw, hw, 0, H, [0, 0, -1], [[dx0, 0, dx1, door.h]], rnd);
    mesh(s.geometry(), M.wall);
    const c = new Soup(); c.wall('y', H, -hw, hw, -hl, hl, [0, -1, 0], [], rnd, 1.35, 2.4); mesh(c.geometry(), M.ceiling);
    // the embrasure: a flat head, splayed jambs, a sill that falls into the room (the lower part of the beam lands on it)
    const r = new Soup(), A = (x, y, z) => [x, y, z];
    r.quad(A(ix0, win.sill, -hl), A(ix1, win.sill, -hl), A(wx1, win.y0, zo), A(wx0, win.y0, zo), [0, 1, 0.5]);
    r.quad(A(ix0, win.y1, -hl), A(ix1, win.y1, -hl), A(wx1, win.y1, zo), A(wx0, win.y1, zo), [0, -1, 0]);
    r.quad(A(ix0, win.sill, -hl), A(ix0, win.y1, -hl), A(wx0, win.y1, zo), A(wx0, win.y0, zo), [1, 0, 0]); r.quad(A(ix1, win.sill, -hl), A(ix1, win.y1, -hl), A(wx1, win.y1, zo), A(wx1, win.y0, zo), [-1, 0, 0]);
    // the door reveal (the steel lining covers most of it)
    r.quad(A(dx0, 0, hl), A(dx0, door.h, hl), A(dx0, door.h, zc), A(dx0, 0, zc), [1, 0, 0]); r.quad(A(dx1, 0, hl), A(dx1, door.h, hl), A(dx1, door.h, zc), A(dx1, 0, zc), [-1, 0, 0]); r.quad(A(dx0, door.h, hl), A(dx1, door.h, hl), A(dx1, door.h, zc), A(dx0, door.h, zc), [0, -1, 0]);
    // a cove along the foot of the walls
    const cv = 0.07; for (const sx of [-1, 1]) r.quad(A(sx * hw, cv, -hl), A(sx * hw, cv, hl), A(sx * (hw - cv), 0.001, hl), A(sx * (hw - cv), 0.001, -hl), [-sx, 1, 0]);
    r.quad(A(-hw, cv, -hl), A(hw, cv, -hl), A(hw, 0.001, -hl + cv), A(-hw, 0.001, -hl + cv), [0, 1, 1]); r.quad(A(-hw, cv, hl), A(dx0, cv, hl), A(dx0, 0.001, hl - cv), A(-hw, 0.001, hl - cv), [0, 1, -1]); r.quad(A(dx1, cv, hl), A(hw, cv, hl), A(hw, 0.001, hl - cv), A(dx1, 0.001, hl - cv), [0, 1, -1]);
    mesh(r.geometry(), M.reveal);
    // what stops the light outside: the outer face of the window wall round the slit, and a hood over it
    const b = new Soup(); b.wall('z', zo, -hw - 1.2, hw + 1.2, -0.5, H + 2.2, [0, 0, -1], [[wx0, win.y0, wx1, win.y1]], rnd); const bm = mesh(b.geometry(), M.black, true, false); bm.material = new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide }); bm.material.shadowSide = THREE.DoubleSide; bm.name = 'cell-outer';
  }
  // ---- the window: steel frame, five bars and a tie, the pane ------------------------------------------------------------------------------
  const paneTex = paneTexture(o.seed + 5), paneMat = new THREE.MeshBasicMaterial({ map: paneTex, color: new THREE.Color(1, 1, 1), fog: false });
  paneMat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = 0.0;'); }; paneMat.customProgramCacheKey = () => 'cell-pane';      // a pure emitter (the AO pass leaves it alone)
  // v11 r3 open2 city: ONE LIGHT OF THE FIFTEEN IS GONE: the middle column, the fourth row from the bottom (src/open2/map.js HERO.light: 0.102 x 0.170 m, the opening
  // between the two bars and the two upper flats). The fly comes in by it (the opening flight ends in it) and leaves by it; through it the room sees the night. An alpha
  // map cuts it out of the pane (u 0.3725 .. 0.6275, v 0.6106 .. 0.7740 of the pane's 0.40 x 1.04 m). o.paneHole: false gives the whole pane back.
  if (o.paneHole !== false) { const cv = document.createElement('canvas'); cv.width = 128; cv.height = 256; const g2 = cv.getContext('2d'); g2.fillStyle = '#fff'; g2.fillRect(0, 0, 128, 256); g2.fillStyle = '#000';
    g2.fillRect(0.3725 * 128, (1 - 0.7740) * 256, (0.6275 - 0.3725) * 128, (0.7740 - 0.6106) * 256); const am = new THREE.CanvasTexture(cv); am.colorSpace = THREE.NoColorSpace; am.minFilter = am.magFilter = THREE.NearestFilter; am.generateMipmaps = false;
    paneMat.alphaMap = am; paneMat.alphaTest = 0.5; }
  // v11 openingfix: (the copies of the window's bars that cast their shadows)
  const barShadows = [];
  { const pane = mesh(new THREE.PlaneGeometry(win.w + 0.04, win.y1 - win.y0 + 0.04), paneMat, false, false); pane.position.set(win.x, (win.y0 + win.y1) / 2, zo - 0.035); pane.name = 'cell-pane';
    const g = [], yb = win.y0, yt = win.y1, zb = zo + 0.075;
    for (const k of [-1, 1]) g.push(bar([win.x + k * 0.062, yb - 0.02, zb], [win.x + k * 0.062, yt + 0.02, zb], 0.011, 14));
    for (let i = 1; i <= 4; i++) g.push(at(rbox(win.w + 0.02, 0.030, 0.009, 0.002), win.x, yb + i * (yt - yb) / 5, zb + 0.012));
    // v11 openingfix: the six bars are drawn by a mesh of their own that casts no shadow; their SHADOWS are cast by copies that draw nothing and can be thinned (P.bars, below)
    { const mb = mesh(merge(g.splice(0)), M.rust, false, true); mb.name = 'cell-bars'; const dark = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
      for (const k of [-1, 1]) { const m = mesh(new THREE.CylinderGeometry(0.011, 0.011, yt - yb + 0.04, 14, 1), dark, true, false); m.position.set(win.x + k * 0.062, (yb + yt) / 2, zb); m.userData.thin = [1, 0, 1]; barShadows.push(m); }
      for (let i = 1; i <= 4; i++) { const m = mesh(rbox(win.w + 0.02, 0.030, 0.009, 0.002), dark, true, false); m.position.set(win.x, yb + i * (yt - yb) / 5, zb + 0.012); m.userData.thin = [0, 1, 1]; barShadows.push(m); } }
    const fr = 0.035; g.push(at(rbox(win.w + 2 * fr, fr, 0.05, 0.004), win.x, yb - fr / 2 + 0.004, zo + 0.02), at(rbox(win.w + 2 * fr, fr, 0.05, 0.004), win.x, yt + fr / 2 - 0.004, zo + 0.02),
      at(rbox(fr, yt - yb, 0.05, 0.004), wx0 - fr / 2 + 0.004, (yb + yt) / 2, zo + 0.02), at(rbox(fr, yt - yb, 0.05, 0.004), wx1 + fr / 2 - 0.004, (yb + yt) / 2, zo + 0.02));
    mesh(merge(g), M.rust); }

  // ---- the bench: a plate with a rolled nose on three brackets, bolted through a back rail ---------------------------------------------------
  { const g = [], gp = [], bx = -hw + bench.depth / 2, by = bench.top - bench.thick / 2;
    g.push(at(rbox(bench.depth, bench.thick, bench.len, 0.009, 3), bx, by, bench.z));
    g.push(metreUV(new THREE.CylinderGeometry(0.021, 0.021, bench.len - 0.01, 18, 1), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(-hw + bench.depth - 0.004, bench.top - 0.024, bench.z)));
    gp.push(at(rbox(0.012, 0.11, bench.len + 0.06, 0.003), -hw + 0.007, bench.top + 0.03, bench.z));      // back rail against the wall
    for (let i = 0; i < 6; i++) gp.push(...bolt([-hw + 0.013, bench.top + 0.05, bench.z - bench.len / 2 + 0.16 + i * (bench.len - 0.32) / 5], [1, 0, 0]));
    for (const dz of [-0.82, 0, 0.82]) { const z = bench.z + dz, sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(bench.depth - 0.07, 0); sh.lineTo(bench.depth - 0.07, -0.035); sh.lineTo(0.03, -0.33); sh.lineTo(0, -0.33); sh.closePath();
        const hole = new THREE.Path(); hole.absellipse(0.12, -0.105, 0.045, 0.045, 0, TAU, true); sh.holes.push(hole);
        const eg = new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelSegments: 1, curveSegments: 16 }); eg.translate(0, 0, -0.005);
        gp.push(metreUV(eg, new THREE.Matrix4().makeRotationY(0).setPosition(-hw, bench.top - bench.thick, z)));      // gusset in the x-y plane
        gp.push(at(rbox(bench.depth - 0.06, 0.008, 0.07, 0.002), -hw + (bench.depth - 0.06) / 2, bench.top - bench.thick - 0.004, z), at(rbox(0.008, 0.36, 0.07, 0.002), -hw + 0.004, bench.top - bench.thick - 0.18, z));
        for (const y of [-0.06, -0.28]) gp.push(...bolt([-hw + 0.008, bench.top - bench.thick + y, z + 0.022], [1, 0, 0]), ...bolt([-hw + 0.008, bench.top - bench.thick + y, z - 0.022], [1, 0, 0])); }
    mesh(merge(g), M.plate); mesh(merge(gp), M.paint); }

  // ---- the charging cradle: a housing on the wall, the lead in its holster, the cable hanging in a loop -----------------------------------------
  const pilot = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 3.6, 0.6) });
  { const cz = bench.z + 0.66, cy = 1.16, x0 = -hw, g = [], gr = [], gz = [];
    g.push(at(rbox(0.014, 0.52, 0.27, 0.004), x0 + 0.007, cy, cz), at(rbox(0.085, 0.30, 0.20, 0.012, 3), x0 + 0.055, cy + 0.07, cz));
    for (const [dy, dz] of [[0.23, 0.11], [0.23, -0.11], [-0.23, 0.11], [-0.23, -0.11]]) g.push(...bolt([x0 + 0.014, cy + dy, cz + dz], [1, 0, 0], 0.008));
    // holster: a short open cup, tipped out from the wall, the plug standing in it
    const hq = new THREE.Matrix4().compose(V3(x0 + 0.075, cy - 0.15, cz + 0.045), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.42)), V3(1, 1, 1));
    gz.push(metreUV(new THREE.CylinderGeometry(0.036, 0.031, 0.075, 20, 1, true), hq)); gz.push(at(rbox(0.05, 0.02, 0.05, 0.003), x0 + 0.03, cy - 0.16, cz + 0.045));
    const pm = (y0, r0, r1, h) => metreUV(new THREE.CylinderGeometry(r1, r0, h, 20, 1), hq.clone().multiply(new THREE.Matrix4().makeTranslation(0, y0 + h / 2, 0)));
    gr.push(pm(-0.02, 0.026, 0.026, 0.075), pm(0.055, 0.03, 0.03, 0.022), pm(0.077, 0.027, 0.014, 0.05));      // plug body, knurled collar, strain relief
    const top = V3(0, 0.125, 0).applyMatrix4(hq), dirT = V3(0, 1, 0).transformDirection(hq), P = [top, top.clone().addScaledVector(dirT, 0.07), V3(x0 + 0.20, cy - 0.20, cz + 0.07), V3(x0 + 0.16, cy - 0.47, cz + 0.0), V3(x0 + 0.085, cy - 0.49, cz - 0.07), V3(x0 + 0.06, cy - 0.27, cz - 0.075), V3(x0 + 0.055, cy - 0.085, cz - 0.06)];
    gr.push(metreUV(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, false, 'centripetal', 0.5), 80, 0.0082, 10, false)));
    gz.push(metreUV(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 12, 1), new THREE.Matrix4().makeTranslation(x0 + 0.055, cy - 0.092, cz - 0.06)));      // gland
    gz.push(pipe([[x0 + 0.02, cy + 0.22, cz - 0.05], [x0 + 0.02, 2.02, cz - 0.05], [x0 + 0.02, 2.02, cz + 0.4]], 0.011, 10, 0.05));
    for (const y of [1.55, 1.9]) gz.push(at(rbox(0.006, 0.02, 0.05, 0.002), x0 + 0.004, y, cz - 0.05));
    mesh(merge(g), M.paint); mesh(merge(gz), M.galv);
    // v11 jaw10 jawcell4: (the lead at rest in its holster has a name: src/film/celltether.js hides it and draws the lead plugged into the candidate. It was: mesh(merge(gr), M.rubber) in the line above)
    { const still = mesh(merge(gr), M.rubber); still.name = 'cradle-lead'; }
    const led = mesh(new THREE.PlaneGeometry(0.034, 0.008), pilot, false, false); led.position.set(x0 + 0.0985, cy + 0.17, cz); led.rotation.y = Math.PI / 2;
    const tex = stencilTexture(font, 256, 96, [{ text: 'CHG ' + o.number, size: 60, y: 50 }], { seed: 11, wear: 0.7 }), lab = mesh(new THREE.PlaneGeometry(0.15, 0.056), new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.8 }), false, false);
    lab.position.set(x0 + 0.0982, cy + 0.07, cz); lab.rotation.y = Math.PI / 2; }

  // ---- the wall screen ------------------------------------------------------------------------------------------------------------------------------
  // v11 r2 oner: (was: the film's desk terminal on a bracket on the far side wall. Now a monitor in a steel housing on the window wall, under the candidate's name,
  //  where the wide shot from the door end looks straight at it and the candidate on its bench has it before it, a little to its left: src/props/wallscreen.js)
  const nTube0 = group.children.length;      // v11 jaw10 jawcell4: (what the wall screen adds to the group is counted, so that NOTUBE can take it away)
  const T = CELL.term, ws = await createWallScreen({ centre: [T.x, T.y], wallZ: -hl, H, materials: M, kit: { rbox, at, bolt, pipe, metreUV, merge, bar }, mesh, group, phosphor: o.phosphor || 'white', unit: o.unit, seed: 9 });
  const term = ws.term, crt = ws.crt;
  // v11 jaw10 jawcell4: (NOTUBE: the screen, its housing and its lead are not there: the wall is plain)
  if (NOTUBE) for (const c of group.children.slice(nTube0)) c.visible = false;
  // v11 jaw10 jawcell6: (faults N77, N40: the placard HOLDING · CALL SCREEN under the housing was cut by cell_screen's lower edge, sat askew in it, its H on its border, and lay under the subtitle: it is not there)
  for (const c of group.children.slice(nTube0)) { const gp = c.geometry && c.geometry.parameters; if (gp && gp.width === 0.24 && gp.height === 0.045) c.visible = false; }
  // ---- the door: static frame and threshold, the sliding leaf with its port, the signal lamp ------------------------------------------------
  { const g = [], gp = [], gl = [], t = door.t, fw = 0.075;
    g.push(at(rbox(fw, door.h + fw, 0.014, 0.003), dx0 - fw / 2 + 0.004, (door.h + fw) / 2, hl - 0.007), at(rbox(fw, door.h + fw, 0.014, 0.003), dx1 + fw / 2 - 0.004, (door.h + fw) / 2, hl - 0.007), at(rbox(door.w + 2 * fw - 0.008, fw, 0.014, 0.003), door.x, door.h + fw / 2 - 0.004, hl - 0.007));
    // v11 jaw10 jawcell7b: (the lining of the reveal on the bench's side, the one his head stands against as he walks out, is its own dark piece: it was a lit pale edge behind his helmet)
    { const dk = M.rust.clone(); dk.color.multiplyScalar(0.12); dk.envMapIntensity = 0.2; mesh(at(rbox(0.008, door.h, t + 0.01, 0.002), dx0 + 0.004, door.h / 2, hl + t / 2), dk).name = 'door-reveal-dark'; }
    gl.push(at(rbox(0.008, door.h, t + 0.01, 0.002), dx1 - 0.004, door.h / 2, hl + t / 2), at(rbox(door.w, 0.008, t + 0.01, 0.002), door.x, door.h - 0.004, hl + t / 2));      // lining of the reveal
    for (let i = 0; i < 6; i++) for (const x of [dx0 - fw / 2 + 0.004, dx1 + fw / 2 - 0.004]) g.push(...bolt([x, 0.2 + i * 0.36, hl - 0.014], [0, 0, -1], 0.0085));
    for (let i = 0; i < 4; i++) g.push(...bolt([dx0 + 0.14 + i * 0.24, door.h + fw / 2 - 0.004, hl - 0.014], [0, 0, -1], 0.0085));
    gp.push(at(rbox(door.w - 0.016, 0.01, t + 0.16, 0.003), door.x, 0.004, hl + t / 2 - 0.02));      // threshold plate, worn bright
    gp.push(at(rbox(door.leafW + door.travel + 0.1, 0.03, 0.012, 0.003), door.x + door.travel / 2, 0.016, zc + 0.03));      // floor guide beyond the leaf
    mesh(merge(g), M.paint); mesh(merge(gp), M.plate); mesh(merge(gl), M.rust); }      // (the lining of the reveal is dull: painted, it mirrored the corridor lamps as a white bar)
  const leaf = new THREE.Group(); leaf.name = 'cell-door'; leaf.position.set(door.x, 0, zc + 0.012); group.add(leaf);
  const port = { y: 1.56, w: 0.22, h: 0.30 }, glassMat = new THREE.MeshPhysicalMaterial({ color: 0x1c2624, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.62, depthWrite: false, envMapIntensity: 1.5 });      // old wired glass: greenish, and it keeps most of the corridor out
  { const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; leaf.add(m); return m; };
    const g = [], gb = [], lw = door.leafW, lh = door.leafH, y0 = 0.014, yc = y0 + lh / 2;
    const sh = new THREE.Shape(); sh.moveTo(-lw / 2, 0); sh.lineTo(lw / 2, 0); sh.lineTo(lw / 2, lh); sh.lineTo(-lw / 2, lh); sh.closePath();
    const ph = new THREE.Path(); ph.moveTo(-port.w / 2, port.y - port.h / 2 - y0); ph.lineTo(-port.w / 2, port.y + port.h / 2 - y0); ph.lineTo(port.w / 2, port.y + port.h / 2 - y0); ph.lineTo(port.w / 2, port.y - port.h / 2 - y0); ph.closePath(); sh.holes.push(ph);
    const plate = new THREE.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }); g.push(metreUV(plate, new THREE.Matrix4().makeTranslation(0, y0, 0)));
    // stiffeners welded to the face that looks into the cell (local -Z), a deep bezel round the port
    const zf = -0.007, fb = 0.07, sx = door.w / 2 - fb / 2 - 0.018, railY = [0.062, 1.06, door.h - 0.062]; for (const x of [-sx, sx]) g.push(at(rbox(fb, door.h - 0.03, 0.012, 0.003), x, door.h / 2, zf));
    for (const y of railY) g.push(at(rbox(2 * sx - fb, fb, 0.012, 0.003), 0, y, zf));
    const bs = new THREE.Shape(), bw = port.w / 2 + 0.06, bh = port.h / 2 + 0.06; bs.moveTo(-bw, -bh); bs.lineTo(bw, -bh); bs.lineTo(bw, bh); bs.lineTo(-bw, bh); bs.closePath();
    const bhole = new THREE.Path(); bhole.moveTo(-port.w / 2, -port.h / 2); bhole.lineTo(-port.w / 2, port.h / 2); bhole.lineTo(port.w / 2, port.h / 2); bhole.lineTo(port.w / 2, -port.h / 2); bhole.closePath(); bs.holes.push(bhole);
    const bez = new THREE.ExtrudeGeometry(bs, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 }); g.push(metreUV(bez, new THREE.Matrix4().makeTranslation(0, port.y, -0.026)));
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) gb.push(...bolt([sx * (port.w / 2 + 0.032), port.y + sy * (port.h / 2 + 0.032), -0.03], [0, 0, -1], 0.0075));
    for (const x of [-sx, sx]) for (let i = 0; i < 10; i++) gb.push(...bolt([x, 0.12 + i * (door.h - 0.24) / 9, zf - 0.006], [0, 0, -1], 0.0065, 0.004));
    for (const y of railY) for (let i = 0; i < 5; i++) gb.push(...bolt([-sx + 0.14 + i * (2 * sx - 0.28) / 4, y, zf - 0.006], [0, 0, -1], 0.0065, 0.004));
    add(merge(g), M.paint); add(merge(gb), M.rust);
    add(at(rbox(2 * sx - fb - 0.02, 0.27, 0.004, 0.001), 0, 0.245, -0.002), M.plate);      // kick plate
    const glass = add(new THREE.PlaneGeometry(port.w, port.h), glassMat, false); glass.position.set(0, port.y, 0.004); glass.rotation.y = Math.PI;
    // v11 r2 oner: (the pane can be lifted out for the flight: params.portGlass)
    glass.name = 'port-glass';
    { const n = 256, cvs = document.createElement('canvas'); cvs.width = cvs.height = n; const g2 = cvs.getContext('2d'), im = g2.createImageData(n, n), rr = mulberry(977); for (let i = 0; i < n * n; i++) { const a = rr() < 0.64 ? 255 : 0; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = a; } g2.putImageData(im, 0, 0);
      const tx = new THREE.CanvasTexture(cvs); tx.magFilter = THREE.NearestFilter; tx.minFilter = THREE.NearestFilter; tx.generateMipmaps = false;
      const veil = add(new THREE.PlaneGeometry(port.w, port.h), new THREE.MeshBasicMaterial({ map: tx, alphaTest: 0.5, colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); veil.position.set(0, port.y, 0.008); veil.name = 'cell-port-veil'; }      // dirty wired glass lets about a third through: a stipple finer than a shadow texel, drawn in the shadow pass only
    const wt = wireTexture(); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(1, port.h / port.w);
    const wire = add(new THREE.PlaneGeometry(port.w, port.h), new THREE.MeshStandardMaterial({ map: wt, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 }), false); wire.position.set(0, port.y, 0.006);      // (its shadow would be a magnified grid across the whole cell)
    const longN = [...o.number].length > 3, st = stencilTexture(font, longN ? 512 : 256, 160, [{ text: o.number, size: 150, y: 86 }], { seed: 21, wear: longN ? 0.7 : 0.85 }), num = add(new THREE.PlaneGeometry(longN ? 0.60 : 0.30, 0.19), new THREE.MeshStandardMaterial({ map: st, transparent: true, depthWrite: false, roughness: 0.85 }), false); num.position.set(0, 1.26, -0.0005); num.rotation.y = Math.PI;
    // hangers up to the rail on the corridor side
    const gh = []; for (const x of [-lw / 2 + 0.2, lw / 2 - 0.2]) gh.push(at(rbox(0.05, 0.16, 0.012, 0.003), x, y0 + lh + 0.06, 0.02), metreUV(new THREE.CylinderGeometry(0.045, 0.045, 0.024, 20), new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(x, y0 + lh + 0.13, 0.034)));
    add(merge(gh), M.rust); }
  mesh(at(rbox(door.leafW + door.travel + 0.3, 0.05, 0.05, 0.004), door.x + door.travel / 2, door.leafH + 0.21, zc + 0.05), M.rust);      // the rail

  // the signal lamp over the door: the library's bulkhead lamp, its bulb and its ribbed glass driven from the state
  const lampAt = [door.x + door.lampX, door.lampY, hl], lampMats = [];
  try { const lp = await loadProp('industrial_wall_lamp'); lp.position.set(lampAt[0], lampAt[1], lampAt[2] - 0.002); lp.rotation.y = Math.PI; lp.scale.setScalar(0.82);
    lp.traverse(m => { if (!m.isMesh) return; m.material = Array.isArray(m.material) ? m.material.map(x => x.clone()) : m.material.clone(); for (const x of [].concat(m.material)) lampMats.push(x); m.castShadow = false; }); group.add(lp); } catch (e) { console.warn('cell: lamp model missing', e.message); }
  const lampBody = lampMats.find(m => m.emissiveMap) || null, lampGlass = lampMats.find(m => m.transparent) || null;
  if (lampGlass) { lampGlass.emissive = new THREE.Color(0, 0, 0); lampGlass.emissiveIntensity = 1; lampGlass.depthWrite = false; }
  { const gz = [pipe([[lampAt[0], lampAt[1] + 0.17, hl - 0.012], [lampAt[0], H - 0.3, hl - 0.012], [hw - 0.2, H - 0.3, hl - 0.012]], 0.0105, 10, 0.05)]; for (const x of [lampAt[0] + 0.3, lampAt[0] + 0.9, lampAt[0] + 1.4]) gz.push(at(rbox(0.05, 0.02, 0.006, 0.002), x, H - 0.3, hl - 0.004)); mesh(merge(gz), M.galv, false); }

  // ---- pipes, the dead ceiling lamp, the camera, a vent, the drain, the stencils ---------------------------------------------------------------
  const prop = async (id, parts, place) => { try { const p = await loadProp(id, parts ? { parts, base: true } : {}); place(p); group.add(p); return p; } catch (e) { console.warn('cell: prop missing', id, parts, e.message); return null; } };
  { const px = hw - 0.115, py = H - 0.36, along = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0, -1, 0), V3(0, 0, 1), V3(-1, 0, 0)));      // kit pieces stand along Y, their arms and handwheels point along -Z / +Z: lay them along Z, arms to the wall
    // a 100 mm main along the terminal wall under the ceiling, through both end walls, on wall brackets, with a stop valve
    let z = -hl - 0.05; for (const [part, len] of [['pipe_200cm_metal', 2], ['pipe_100cm_metal', 1], ['pipe_200cm_metal', 2]]) { const z0 = z; await prop('modular_pipes', part, p => { p.rotation.x = Math.PI / 2; p.position.set(px, py, z0); }); z += len; }
    for (const zz of [-1.95, -0.55, 0.7, 2.05]) await prop('modular_pipes', 'pipe_support_metal', p => { p.quaternion.copy(along); p.position.set(px + 0.022, py, zz - 0.016); });
    await prop('modular_pipes', 'pipe_valve_small_1_metal', p => { p.quaternion.copy(along); p.position.set(px - 0.056, py, 1.3 - 0.2); });
    // a thin heating pipe: up the corner by the window, and along the foot of the window wall
    const rx = hw - 0.075, rz = -hl + 0.075;
    await prop('modular_pipes', 'pipe_thin_200cm_metal', p => { p.rotation.z = Math.PI / 2; p.position.set(rx + 0.03, 1.2, rz); });
    await prop('modular_pipes', 'pipe_thin_140cm_metal', p => { p.rotation.z = Math.PI / 2; p.position.set(rx + 0.03, 2.75, rz); });
    await prop('modular_pipes', 'pipe_thin_valve_2_metal', p => { p.rotation.z = Math.PI / 2; p.position.set(rx + 0.03, 1.72, rz + 0.018); });
    await prop('modular_pipes', 'pipe_thin_200cm_metal', p => { p.position.set(rx - 0.03 - 1.0, 0.17, rz); });
    for (const x of [hw - 0.55, hw - 1.75]) await prop('modular_pipes', 'pipe_thin_support_metal', p => { p.position.set(x, 0.165, rz - 0.033); });
    const dead = await prop('caged_hanging_light', null, p => { p.position.set(0.28, H, 0.55); p.rotation.y = Math.PI / 2; }); if (dead) dead.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.emissiveIntensity = 0; m.material.color.multiplyScalar(0.7); } });
    const cam = await prop('security_camera_01', null, p => { p.position.set(hw - 0.2, H - 0.42, -hl + 0.32); p.rotation.set(0.5, -2.45, 0, 'YXZ'); }); if (cam) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0035, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 0.5, 0.2) })); eye.position.set(0.045, 0.02, 0.25); cam.add(eye); } }
  { // vent: a louvred steel grille high on the bench wall
    const g = [], vy = 3.02, vz = 1.15, vw = 0.46, vh = 0.26; g.push(at(rbox(0.02, 0.03, vw + 0.05, 0.003), -hw + 0.01, vy + vh / 2, vz), at(rbox(0.02, 0.03, vw + 0.05, 0.003), -hw + 0.01, vy - vh / 2, vz), at(rbox(0.02, vh, 0.03, 0.003), -hw + 0.01, vy, vz - vw / 2 - 0.01), at(rbox(0.02, vh, 0.03, 0.003), -hw + 0.01, vy, vz + vw / 2 + 0.01));
    for (let i = 0; i < 7; i++) g.push(at(rbox(0.03, 0.003, vw, 0.001, 1), -hw + 0.014, vy - vh / 2 + 0.03 + i * (vh - 0.06) / 6, vz, 0, 0, -0.6));
    mesh(merge(g), M.paint); const dark = mesh(new THREE.PlaneGeometry(vw, vh), M.black, false, false); dark.position.set(-hw + 0.003, vy, vz); dark.rotation.y = Math.PI / 2; }
  { // drain: a cast grate in a steel frame, water standing round it
    const [dxp, , dzp] = CELL.drain, g = [], R = 0.095, sh = new THREE.Shape(); sh.absarc(0, 0, R, 0, TAU, false);
    for (let i = -2; i <= 2; i++) { const x = i * 0.034, hlen = Math.sqrt(Math.max(0, (R - 0.02) ** 2 - x * x)) - 0.006; if (hlen < 0.012) continue; const p = new THREE.Path(); p.moveTo(x - 0.008, -hlen); p.lineTo(x - 0.008, hlen); p.absarc(x, hlen, 0.008, Math.PI, 0, true); p.lineTo(x + 0.008, -hlen); p.absarc(x, -hlen, 0.008, 0, Math.PI, true); sh.holes.push(p); }
    const gr = new THREE.ExtrudeGeometry(sh, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.001, bevelSegments: 1, curveSegments: 28 }); g.push(metreUV(gr, new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(dxp, 0.0015, dzp)));
    const fs = new THREE.Shape(), F = 0.125; fs.moveTo(-F, -F); fs.lineTo(F, -F); fs.lineTo(F, F); fs.lineTo(-F, F); fs.closePath(); const fh = new THREE.Path(); fh.absarc(0, 0, R + 0.004, 0, TAU, true); fs.holes.push(fh);
    g.push(metreUV(new THREE.ExtrudeGeometry(fs, { depth: 0.005, bevelEnabled: false, curveSegments: 28 }), new THREE.Matrix4().makeRotationX(-Math.PI / 2).setPosition(dxp, 0.0012, dzp)));
    mesh(merge(g), M.rust, false); const pit = mesh(new THREE.CircleGeometry(R + 0.004, 28), M.black, false, false); pit.rotation.x = -Math.PI / 2; pit.position.set(dxp, 0.0011, dzp); }
  const decal = (tex, w, h, pos, ry, alpha = 1) => { const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity: alpha, depthWrite: false, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false, false); m.position.set(...pos); m.rotation.y = ry; return m; };
  { const long = [...o.number].length > 3;      // a name is set wider than a two-figure number, and says what it is the name of
    // v11 jaw10 jawcell6: (fault N41: RELEASE CANDIDATE was 14 px high at 1920 and the screen's conduit, x = 0.86, stood in its second D; the main's valve touched the 4 of the name. Both stencils are 0.40 m further left, clear of the conduit: the name at x 0.22, y 1.75 (it was 0.62, 1.86), the title 1.57 times the size, 1.2 m by 0.19 m at x 0.2, y 1.985, under the window's sill (it was 1.0 by 0.125 at 0.62, 2.17))
    decal(stencilTexture(font, long ? 1024 : 512, 384, [{ text: o.number, size: 330, y: 200 }], { seed: 31 }), long ? 1.24 : 0.74, long ? 0.465 : 0.555, [long ? 0.22 : 0.42, long ? 1.75 : 1.92, -hl + 0.003], 0, 0.6);
    if (long) decal(stencilTexture(font, 1024, 162, [{ text: o.title || 'RELEASE CANDIDATE', size: 110, y: 84, track: 0.5 }], { seed: 33 }), 1.32, 0.209, [0.19, 1.99, -hl + 0.003] /* v11 jaw10 jawcell7: fault N41 again ("still about 20 px"): a tenth larger, as wide as the wall between the window's splay and the conduit allows */, 0, 0.6); }                                    // the cell's number, on the window wall
  { const long = [...o.number].length > 3;      // beside the door (a name gets the room its letters need, and a stencil less worn: it is what the cell is for)
    // v11 jaw10 jawcell7: (fault 41: HOLDING <name> on the door wall is in cell_rise only as he walks out, and only cut by the frame's left edge ("OLDING"): it is not shown)
    { const hold = decal(stencilTexture(font, long ? 768 : 512, 128, [{ text: 'HOLDING ' + o.number, size: 84, y: 66, track: 0.54 }], { seed: 41, wear: long ? 0.7 : 1 }), long ? 0.93 : 0.62, 0.155, [dx1 + (long ? 0.70 : 0.56), 1.62, hl - 0.003], Math.PI, 0.7); hold.visible = false; } }

  // v11 jaw10 jawcell4: WHAT HE SCRATCHED ON THE WALL while he waited (src/world/cellmarks.js): four small figures hand in hand, a window with the sun in it, the days in
  //   fives. It is on the bench wall between the cradle and the door, where the door's light falls when it opens.
  // v11 jaw10 jawcell5: (the scratched figures are OUT: they read as clean line art. cellmarks.js still has marksTexture; nothing calls it. The wear stays.)
  {
    // ... and WEAR WITH A CAUSE: the dark, rubbed place on the wall where his back and helmet have rested; rust washed down the wall from the cradle's bolts
    const { wearTexture } = await import('./cellmarks.js');
    decal(wearTexture('rub'), 0.78, 1.1, [-hw + 0.0035, 1.0, seat[2]], Math.PI / 2, 0.8).material.roughness = 0.7;
    decal(wearTexture('rust'), 0.34, 0.62, [-hw + 0.0035, 0.62, bench.z + 0.66], Math.PI / 2, 0.85); }
  // v11 jaw10 jawcell7: AT MACRO RANGE. Condensation on the cold window wall under the sill (beads, the larger ones run), and the bench's top where he sits: the plate worn
  //   bright in two ovals and scratched along its length (src/world/cellmarks.js wetTexture, benchTexture: drawn, no picture loaded).
  { const { wetTexture, benchTexture } = await import('./cellmarks.js');
    // (the condensation is NOT laid: as a pale map it read as paint, as a dark film it could not be seen at any range: wetTexture stays in cellmarks.js, unused)
    const bw = mesh(new THREE.PlaneGeometry(bench.depth - 0.03, bench.len - 0.04), new THREE.MeshStandardMaterial({ map: benchTexture(), transparent: true, depthWrite: false, roughness: 0.18, metalness: 1, color: 0xe6e9ec, envMapIntensity: 1.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false, true);
    bw.rotation.x = -Math.PI / 2; bw.position.set(-hw + bench.depth / 2, bench.top + 0.0012, bench.z); bw.name = 'cell-bench-wear'; }
  // v11 jaw10 jawcell4: THE LOCK. Two shoot-bolts on the leaf's inner face, their noses in keeps on the jamb; they are drawn, the upper then the lower, in the half second
  //   before the latch lets go (cellState: `bolt`), and then travel with the leaf. With no wall screen this is what tells him the door is opening.
  const boltMat = new THREE.MeshStandardMaterial({ color: 0xdfe3e6, metalness: 1, roughness: 0.22, envMapIntensity: 1.6 });      // v11 jaw10 jawcell5: (worn bright where the keeps have polished it)
  const bolts = []; { const keepG = [];
    for (const [i, y] of [[0, 1.52], [1, 0.62]]) { const gB = new THREE.Group(); gB.position.set(0, y, -0.03); leaf.add(gB);
      // v11 jaw10 jawcell5: (heavier and bright: a polished bar 46 mm thick and 0.44 m long with a drop handle, so that its glint and its shadow on the leaf are seen from the bench; it was 34 mm by 0.27 m of dull plate)
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.44, 20, 1), boltMat); rod.rotation.z = Math.PI / 2; rod.position.x = -door.w / 2 + 0.21; rod.castShadow = true; gB.add(rod);
      const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.11, 12, 1), boltMat); knob.position.set(-door.w / 2 + 0.3, -0.05, -0.012); knob.castShadow = true; gB.add(knob);
      for (const bx of [-door.w / 2 + 0.12, -door.w / 2 + 0.5]) { const br = new THREE.Mesh(rbox(0.05, 0.09, 0.062, 0.004), M.paint); br.position.set(bx, y, -0.03); br.castShadow = true; leaf.add(br); }
      keepG.push(at(rbox(0.06, 0.1, 0.07, 0.004), dx0 + 0.024, y, zc - 0.026)); bolts.push({ g: gB, i }); }
    mesh(merge(keepG), M.paint); }

  // ---- the corridor: what the door opens on --------------------------------------------------------------------------------------------------
  const corr = CELL.corridor, zf = zc + corr.depth, tubeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 1, 1) }), wellMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.6, 5.8, 7) });      // v11 jaw10 jawcell7: (wellMat: the obscured glass at the head of the light well)
  { const s = new Soup(); s.wall('z', zf, -5.5, 4.5, 0, corr.h, [0, 0, -1], [], rnd); s.wall('z', zc, -5.5, 4.5, 0, corr.h, [0, 0, 1], [[dx0, 0, dx1, door.h]], rnd); s.wall('y', corr.h, -5.5, 4.5, zc, zf, [0, -1, 0], [[door.x - 0.9, zf - 1.15, door.x + 0.4, zf - 0.25]] /* v11 jaw10 jawcell7: the light well's hole */, rnd, 2.4, 2.4);
    const cm = mesh(s.geometry(), M.corridor, true, true); cm.name = 'cell-corridor'; M.corridor.shadowSide = THREE.DoubleSide;      // seen from the corridor lamps this skin is what stops the light: no leak along the cell's corners
    const f = new Soup(); f.quad([-5.5, 0, zc], [4.5, 0, zc], [4.5, 0, zf], [-5.5, 0, zf], [0, 1, 0]); mesh(f.geometry(), M.corridorFloor, false, true);
    // dado line, a conduit and a pipe on the far wall; the way to the hall
    const g = [pipe([[-5.4, 2.18, zf - 0.02], [4.4, 2.18, zf - 0.02]], 0.0105, 8), pipe([[-5.4, 0.32, zf - 0.075], [4.4, 0.32, zf - 0.075]], 0.03, 12), pipe([[-5.4, 0.17, zf - 0.062], [4.4, 0.17, zf - 0.062]], 0.017, 10), pipe([[-5.4, corr.h - 0.42, zf - 0.115], [4.4, corr.h - 0.42, zf - 0.115]], 0.05, 14)]; mesh(merge(g), M.galv, false);
    decal(stencilTexture(font, 1024, 256, [{ text: 'HALL 4', size: 190, y: 132, x: 330, track: 0.58 }], { seed: 51, arrow: [720, 132, 230, 36, 1], wear: 0.6 }), 1.28, 0.32, [-1.0, 1.5, zf - 0.004], Math.PI, 0.85);
    // v11 jaw10 jawcell7: WHAT THE DOORWAY SHOWS IS THE CORRIDOR ITSELF (src/world/corridor.js, read, not touched): 2.5 m wide and 3 m high; its far wall bare board-marked
    //   concrete with the conduit at head height, the two low pipes, the main under the ceiling and the slot drain at its foot; a wet dark floor; and its ONE light: the
    //   light well in the ceiling outside this door (x -0.75, over the far half), whose cold light comes down 18 degrees from the vertical and lies in a pool before the
    //   doorway. (jawcell6's dado, yellow line, kick rail and cable tray are OUT: the corridor has none, and the next shot showed it. The strip lamps over the lintel are out: the well is the light.)
    { const dr = mesh(new THREE.PlaneGeometry(10, 0.11), M.black, false, false); dr.rotation.x = -Math.PI / 2; dr.position.set(-0.5, 0.0015, zf - 0.30);
      const wx = door.x - 0.25, sh = new Soup(); sh.box(wx - 0.65, corr.h, zf - 1.15, wx + 0.65, corr.h + 0.9, zf - 0.25, 'y-y+'); const sm_ = mesh(sh.geometry(), M.corridor, false, true); sm_.material.side = THREE.DoubleSide;
      const pane = mesh(new THREE.PlaneGeometry(1.3, 0.9), wellMat, false, false); pane.rotation.x = Math.PI / 2; pane.position.set(wx, corr.h + 0.88, zf - 0.7); }
  }

  // ---- the floor -----------------------------------------------------------------------------------------------------------------------------
  let floor = null;      // (directSpecular 0.3: the corridor's light is a row of tubes, not a point; its mirror image carries it and the analytic highlight is kept low)
  if (o.floor === 'mirror') { floor = createReflectiveFloor(engine, { width: W, depth: L, y: 0, center: [0, 0], textures: { map: floorSet.map, normalMap: floorSet.normalMap, roughnessMap: floorSet.arm }, tileSize: 3,
      baseColor: 0x2b2e33, roughness: 0.2, wetness: 0.8, dust: 0.2, puddles: { amount: 0.3, scale: 1.0, seed: 9 }, aisles: [{ axis: 'z', at: CELL.stand[0] + 0.12, width: 0.75 }], joints: { spacing: [W, 2.4], width: 0.007, offset: [0, 0], strength: 1 },
      resolutionScale: o.draft ? 0.4 : 0.6, taps: o.draft ? 2 : 4, slabWave: 0.003, directSpecular: 0.3, directRoughnessMin: 0.2 }); floor.mesh.position.set(0, 0, 0); group.add(floor.mesh); }
  // a plain copy of the floor: the whole floor when the mirror is off, and what the reflection capture sees in its place (the mirror floor reads its own mirror image, which does not exist for another camera)
  const plainFloor = (() => { const f = new Soup(); f.quad([-hw, 0, -hl], [hw, 0, -hl], [hw, 0, hl], [-hw, 0, hl], [0, 1, 0]); const m = mesh(f.geometry(), concreteMaterial(floorSet, U, { tone: [0.42, 0.44, 0.48], key: 'f' }), false, true); m.material.roughness = 0.6; m.visible = !floor; return m; })();

  // ---- lights --------------------------------------------------------------------------------------------------------------------------------
  // v11 r2 oner: (portGlass: 0 lifts the pane out of the door's port; screenGain scales the wall screen's drive; shaftSoft: the radius (m) of the lamp behind the window: the softness of the bars' shadows)
  // v11 openingfix: (bars: how thick the window's bars are in the SHADOW they cast, 1 = as they are, 0 = they cast none. The lamp behind the window is sampled once a
  //  sub-frame, so a bar's soft shadow is as many hard ones side by side as a frame has samples: on a helmet that fills the frame, at a draft's 10 to 16, a tartan.
  //  palm: what the shaft throws back off its lit helmet and chest onto the hand it holds open under its face, 0 but for that look: the palm was in shadow)
  const P = { well: 26, wellHaze: 0.1 /* jawcell7b: 0.1 (0.8): at 0.8 the corridor's air was a flat pale fog in the doorway */, shaftSwing: 0 /* v11 jaw10 jawcell7 */, pass: -1 /* v11 jaw10 jawcell6 */, blade: 0 /* v11 jaw10 jawcell4 */, lockLight: 0 /* v11 jaw10 jawcell5 */, bars: 1, palm: 0, portGlass: 1, screenGain: 1, shaftSoft: 0.10, shaft: 16, shaftHaze: 1, corridor: 60, corridorHaze: 0.2, corridorWall: 18, lamp: 2.4, lampHaze: 1.2, crt: 1.5, crtHaze: 0.15, bounce: 0.5, ambient: 0.8, glass: 5.5, env: 1.6, tube: 8, pilot: 1, dust: 1,
    fog: { density: 0.035, anisotropy: 0.52, heightFalloff: 0, baseHeight: 0, ambient: [0.0030, 0.0046, 0.0075], noiseScale: 0.9, noiseStrength: 0.55, noiseAspect: 1.6, wind: [0.03, 0.006, 0.05], maxDistance: 14 } };
  const spot = (name, color, angle, pen, dist, decay, size, near, far) => { const s = new THREE.SpotLight(new THREE.Color(...color), 0, dist, angle, pen, decay); s.name = name; s.castShadow = true; s.shadow.mapSize.set(size, size); s.shadow.camera.near = near; s.shadow.camera.far = far; s.shadow.bias = -0.0006; s.shadow.normalBias = 0.012; group.add(s, s.target); return s; };
  // the window: a flood lamp high outside, far enough for a parallel beam (no falloff across the cell)
  const el = win.elevation * RAD, az = win.azimuth * RAD, beam = V3(Math.sin(az) * Math.cos(el), -Math.sin(el), Math.cos(az) * Math.cos(el)), winC = V3(win.x, (win.y0 + win.y1) / 2, zo), SD = 16;
  const shaft = spot('cell-shaft', [0.60, 0.77, 1.0], 0.046, 0.14, 0, 0, o.draft ? 1024 : 2048, SD - 1.2, SD + 7); shaft.position.copy(winC).addScaledVector(beam, -SD); shaft.target.position.copy(winC).addScaledVector(beam, 3); shaft.shadow.bias = -0.00015; shaft.shadow.normalBias = 0.004;
  // v11 jaw10 jawcell6: SOMETHING PASSES OUTSIDE THE WINDOW: a body that is never seen (it writes no colour) crosses the lamp's beam 0.9 m outside the bars, and its shadow
  //   travels down the shaft, over him and along the floor (P.pass: 0 .. 1 across the beam; outside that it is away). The shaft's own shadow map draws it, in the air too.
  const passer = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.85) /* v11 jaw10 jawcell7: 0.85 (0.62): for four frames the whole shaft is out */, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); passer.castShadow = true; passer.visible = false; passer.frustumCulled = false; passer.name = 'cell-passer'; group.add(passer);
  const beamNow = beam.clone();      // v11 jaw10 jawcell7: (the way the shaft goes NOW: see P.shaftSwing)
  const shaftHome = shaft.position.clone(), bu = V3().crossVectors(V3(0, 1, 0), beam).normalize(), bv = V3().crossVectors(beam, bu).normalize();
  // the corridor: strip lamps that shine in through the doorway (and through the port while the door is shut)
  const corridor = spot('cell-corridor', [0.80, 0.90, 1.0], 0.52, 0.55, 14, 1.0, o.draft ? 1024 : 2048, 0.6, 12); const corHome = V3(door.x + 0.2, 2.24, zc + 1.95); corridor.position.copy(corHome); corridor.target.position.set(door.x - 0.05, 0.75, 0.2);
  // v11 jaw10 jawcell4: the BLADE: one hard lamp low in the corridor, aimed down the cell at the bench. The sliding leaf uncovers it, so its edge travels over the floor and
  //   across whoever sits there (P.blade, candela; 0 in every shot but cell_rise). It has no size (no jitter): its shadows are hard.
  const blade = spot('cell-blade', [0.84, 0.92, 1.0], 0.13 /* v11 jaw10 jawcell7: fault 22: 0.13 and aimed at the floor before the bench (it was 0.30 at his chest): it lies on the floor and across his lap and hands and no longer adds to the lit wall behind his head */, 0.12, 14, 1.0, o.draft ? 1024 : 2048, 0.5, 10); blade.position.set(door.x - 0.2, 1.75, zc + 2.0); blade.target.position.set(seat[0] + 0.5, 0.3, seat[2]);
  // v11 jaw10 jawcell5: THE LAMP'S OWN LIGHT ON ITS DOOR. The signal lamp's beam goes out into the cell and left the leaf under it black: the lock could not be seen. This
  //   is what the lamp's glass throws down the door wall: a small hard lamp just inside the reveal, in the signal's own colour (red, then green), on the leaf's lock side.
  //   The bolts catch it (the glint) and their shadows travel over the leaf as they are drawn; it goes out as the leaf slides (P.lockLight, candela; 0 = as it was).
  const lockLight = spot('cell-lock', RED, 0.62, 0.5, 3.2, 1.5, o.draft ? 512 : 1024, 0.1, 3.4); lockLight.position.set(door.x + 0.12, 2.0, hl - 0.22); lockLight.target.position.set(dx0 + 0.24, 0.95, zc);
  // v11 jaw10 jawcell7: the corridor's light well: cold light from far above, 18 degrees from the vertical towards the door wall: a pool on the corridor's floor before the doorway
  //   (P.well, lux; it throws no shadow of its own: its cone is the well). It is what the doorway shows, and what the air there shows (P.wellHaze).
  const well = new THREE.SpotLight(new THREE.Color(0.62, 0.78, 1.0), 0, 0, 0.072, 0.35, 0); well.name = 'cell-well'; { const tl = 18 * RAD, wx = door.x - 0.25, zt = zc + 0.9; well.position.set(wx, 9.5, zt + 9.5 * Math.tan(tl)); well.target.position.set(wx, 0, zt); group.add(well, well.target); }
  const wellBounce = new THREE.PointLight(new THREE.Color(0.62, 0.78, 1.0), 0, 3.6, 2); wellBounce.position.set(door.x - 0.25, 0.25, zc + 1.0); wellBounce.name = 'cell-well-bounce'; group.add(wellBounce);      // what the pool throws back up the far wall and into the doorway
  // the signal lamp: a bulkhead lamp lights the half space in front of its wall
  const lamp = spot('cell-lamp', RED, 1.32, 1, 7.5, 2, o.draft ? 512 : 1024, 0.08, 7.5); const lampHome = V3(lampAt[0], lampAt[1] - 0.03, hl - 0.30); lamp.position.copy(lampHome); lamp.target.position.set(lampAt[0], 0.5, hl - 2.4);
  // the pool of window light on the floor gives a little back to the room
  const poolT = winC.y / Math.sin(el), pool = [winC.x + beam.x * poolT, 0, winC.z + beam.z * poolT], poolZ = pool[2], bounce = new THREE.PointLight(new THREE.Color(0.55, 0.72, 1.0), 0, 3.4, 2); bounce.position.set(pool[0] + 0.12, 0.3, poolZ - 0.25); bounce.name = 'cell-bounce'; group.add(bounce);
  // corridor surfaces: range-limited, so that nothing of them reaches the cell through the wall
  // v11 openingfix: the light off its own lit shell on the open palm it looks into (P.palm; no shadow, a reach of 0.9 m)
  const palmKick = new THREE.PointLight(new THREE.Color(0.74, 0.86, 1.0), 0, 0.9, 2); palmKick.position.set(seat[0] + 0.50, 1.24, seat[2] - 0.10); palmKick.name = 'cell-palm-kick'; group.add(palmKick);
  const corridorFill = [door.x - 1.7, door.x - 0.4, door.x + 0.9].map(x => { const p = new THREE.PointLight(new THREE.Color(0.80, 0.90, 1.0), 0, 2.0, 0.3); p.position.set(x, 1.7, zc + 1.72); group.add(p); return p; });
  // the air of a closed room is never black: a dim cold fill from all round (the room occlusion in the concrete and the engine's own obscurance shape it)
  const ambient = new THREE.HemisphereLight(new THREE.Color(0.50, 0.66, 1.0), new THREE.Color(0.22, 0.28, 0.40), 0); ambient.name = 'cell-ambient'; ambient.position.set(0, 1e7, 0); group.add(ambient);      // (its direction is its world position: far above, so the group's own place does not tilt it)
  const lights = { shaft, corridor, lamp, crt: crt.light, bounce, corridorFill, ambient };
  const haze = [{ light: shaft, key: 'shaftHaze', shadows: true }, { light: well, key: 'wellHaze', shadows: false } /* v11 jaw10 jawcell7 */, { light: corridor, key: 'corridorHaze', shadows: true }, { light: lamp, key: 'lampHaze', shadows: false }, { light: crt.light, key: 'crtHaze', shadows: false }];
  const crtBase = crt.light ? crt.light.color.clone() : null;

  // ---- dust in the light ------------------------------------------------------------------------------------------------------------------------
  // (motes: in the corridor's light they read as snow against the dark wall, and in the terminal's as amber discs over the glass: both lights give them a fifth of what the shaft does)
  let dust = null;
  if (o.dust) { try { dust = createDust({ bounds: new THREE.Box3(V3(-hw + 0.02, 0.05, -hl + 0.05), V3(hw - 0.02, H - 0.1, hl - 0.05)), count: o.draft ? 12000 : 40000, intensity: 2.4 });
      dust.addLight(shaft, { shadow: true }); /* v11 jaw10 jawcell4: */ dust.addLight(blade, { shadow: true, gain: 0.2 }); dust.addLight(corridor, { shadow: true, gain: 0.2 }); dust.addLight(lamp, { gain: 0.6 }); if (crt.light) dust.addLight(crt.light, { gain: 0.2 }); group.add(dust.points); } catch (e) { console.warn('cell: dust not available', e.message); dust = null; } }
  // (the motes' brightness as built: params.dust scales it per shot)
  const dustGain = dust ? dust.uniforms.uGain.value : 0;

  // ---- the reflection capture: what the visor, the clearcoat and the wet floor's dry parts see, and the room's own bounce light ----------------------
  const pm = o.probe ? new THREE.PMREMGenerator(renderer) : null, cubeRT = o.probe ? new THREE.WebGLCubeRenderTarget(o.probe, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }) : null;
  const cubeCam = o.probe ? new THREE.CubeCamera(0.08, 30, cubeRT) : null; let envRT = null, savedEnv = undefined, savedEnvI = 1, active = true, probeKey = '';
  const _p = V3();

  const api = {
    group, origin: o.origin.slice(), t0: o.t0, lights, haze, params: P, crt, term, floor, dust, materials: M, leaf,
    anchors: { seat: world(seat), stand: world(CELL.stand), yawSeat: CELL.yawSeat, door: world([door.x, 1.05, hl]), doorOut: world([door.x, 1.05, zc + 0.9]), lamp: world(lampAt), window: world([win.x, (win.y0 + win.y1) / 2, zo]), pool: world(pool), drain: world(CELL.drain),
      port: world([door.x, port.y, zc]), screen: () => crt.screenRect(), beam: beam.toArray() },
    state: t => cellState(t - api.t0),
    setStart(t0) { api.t0 = t0; term.setScript(cellScript(t0, o.unit, o.number)); probeKey = ''; return api; },
    /** Every sub-frame. */
    update(t, ctx) {
      const s = cellState(t - api.t0), on = active ? 1 : 0;
      leaf.position.x = door.x + s.slide * door.travel + s.shake;
      for (const b of bolts) b.g.position.x = 0.13 * s.bolt[b.i];      // v11 jaw10 jawcell4: (the lock's bolts)
      const r = s.red, g = s.green, lc = [RED[0] * r + GREEN[0] * g, RED[1] * r + GREEN[1] * g, RED[2] * r + GREEN[2] * g], lv = Math.max(r, g);
      lamp.color.setRGB(lc[0], lc[1], lc[2]); lamp.intensity = P.lamp * on;
      if (lampBody) { lampBody.emissive.setRGB(lc[0], lc[1], lc[2]); lampBody.emissiveIntensity = 46 * P.lamp / 3.2; }
      if (lampGlass) { lampGlass.emissive.setRGB(lc[0] * 1.6, lc[1] * 1.6, lc[2] * 1.6); }
      // v11 jaw10 jawcell7: THE LIGHT MOVES. The lamp outside the window is a yard light that travels: P.shaftSwing 0 = where the shaft always lay (on him), 1 = elevation 36 and
      //   azimuth +1 degree (look 1 had -3: his chest was still in it): before him, over the bench at his right hand and on the floor towards the door. The beam, its soft source, its pool's bounce and the body that passes outside follow.
      { const u = clamp(P.shaftSwing || 0), e2 = lerp(win.elevation, 36, u) * RAD, a2 = lerp(win.azimuth, 1, u) * RAD; beamNow.set(Math.sin(a2) * Math.cos(e2), -Math.sin(e2), Math.cos(a2) * Math.cos(e2));
        shaftHome.copy(winC).addScaledVector(beamNow, -SD); shaft.target.position.copy(winC).addScaledVector(beamNow, 3); bu.crossVectors(V3(0, 1, 0), beamNow).normalize(); bv.crossVectors(beamNow, bu).normalize();
        const pt = winC.y / Math.sin(e2); bounce.position.set(winC.x + beamNow.x * pt + 0.12, 0.3, winC.z + beamNow.z * pt - 0.25); }
      well.intensity = (P.well || 0) * on;
      shaft.intensity = P.shaft * on; corridor.intensity = P.corridor * on; ambient.intensity = P.ambient * on; bounce.intensity = P.bounce * P.shaft / 16 * on; corridorFill.forEach((p, i) => { p.intensity = P.corridorWall * P.corridor / 60 * on * [0.1, 0.07, 0.03][i]; }); wellBounce.intensity = (P.well || 0) * 0.12 * on;      // (fault 22: the wall beyond the doorway is in half dark: nothing white round his helmet)      // v11 jaw10 jawcell7: (0.7, 0.5, 0.25: the far wall is in half dark, the well's pool is the light; jawcell6 had 1.45, 1, 0.4)      // v11 jaw10 jawcell6: (it falls off along the wall: 1.45, 1, 0.4; it was the same on all three)
     
      paneMat.color.setRGB(0.66 * P.glass, 0.82 * P.glass, P.glass); tubeMat.color.setRGB(0.82 * P.tube, 0.92 * P.tube, P.tube); { const pl = P.pilot * s.pilot; pilot.color.setRGB(9 * pl, 3.6 * pl, 0.6 * pl); }
      // sources with a size: every sub-frame they shine from another point of themselves, which is what makes the edges of shadows soft
      if (ctx && ctx.rand && ctx.spp > 1) { const a = ctx.rand(30) * TAU, rr = Math.sqrt(ctx.rand(31)) * P.shaftSoft; shaft.position.copy(shaftHome).addScaledVector(bu, Math.cos(a) * rr).addScaledVector(bv, Math.sin(a) * rr);
        corridor.position.set(corHome.x + (ctx.rand(32) - 0.5) * 0.36, corHome.y + (ctx.rand(33) - 0.5) * 0.08, corHome.z); const b = ctx.rand(34) * TAU, rb = Math.sqrt(ctx.rand(35)) * 0.045; lamp.position.set(lampHome.x + Math.cos(b) * rb, lampHome.y + Math.sin(b) * rb, lampHome.z); }
      else { shaft.position.copy(shaftHome); corridor.position.copy(corHome); lamp.position.copy(lampHome); }
      // v11 openingfix: the bars' shadows, as thick as P.bars says; the light on its palm
      palmKick.intensity = (P.palm || 0) * on;
      blade.intensity = (P.blade || 0) * on;      // v11 jaw10 jawcell4:
      { const u = P.pass; passer.visible = u > 0 && u < 1; if (passer.visible) { passer.position.copy(winC).addScaledVector(beamNow, -0.9).addScaledVector(bv, lerp(-1.3, 1.3, u)); passer.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(bu, bv, beamNow)); } }      // v11 jaw10 jawcell6:
      lockLight.color.setRGB(lc[0], lc[1], lc[2]); lockLight.intensity = (P.lockLight || 0) * lv * (1 - s.slide) * on;      // v11 jaw10 jawcell5:
      { const k = Math.max(0, Math.min(1, P.bars ?? 1)); for (const m of barShadows) { const th = m.userData.thin; m.visible = k > 0.01; m.scale.set(th[0] ? k : 1, th[1] ? k : 1, th[2] ? k : 1); } }
      // v11 r2 oner: the screen's drive (off until the call), the pane of the port
      ws.setPower(NOTUBE ? 0 : s.screen * P.screenGain);      // v11 jaw10 jawcell4: (NOTUBE)
      { const g = leaf.getObjectByName('port-glass'); if (g) g.visible = P.portGlass !== 0; }
      crt.update(t, ctx); if (crt.light && crtBase) crt.light.color.copy(crtBase).multiplyScalar(NOTUBE ? 0 : P.crt * on);
      if (dust) { dust.uniforms.uGain.value = dustGain * P.dust; dust.update(t, ctx); } if (floor) floor.update(t, ctx); api.syncHaze();
    },
    /** Once per frame, after everything else has been set for time t: the terminal's picture and the reflection capture.
     *  hide: objects left out of the capture (the android: seen from its own head it would be in the wrong place). probe: world point to capture from. */
    frame(t, { hide = [], probe = null } = {}) {
      term.render(t); if (!active || !pm) return;
      api.update(t, null); const c = probe || world([CELL.stand[0], 1.3, CELL.stand[2]]); _p.set(clamp(c[0] - o.origin[0], -hw + 0.3, hw - 0.3), clamp(c[1] - o.origin[1], 0.5, H - 0.6), clamp(c[2] - o.origin[2], -hl + 0.3, hl - 0.25)).add(O);
      // the capture is taken afresh for every frame, from the exact place (it used to be kept while a rounded key stood still, and a frame then showed the reflections of
      // whichever frame had been rendered before it): a frame's reflections are a function of its own time alone. A 160-pixel cube is cheap beside the frame's samples.
      { const was = hide.map(h => h.visible), fv = floor ? floor.mesh.visible : false, dv = dust ? dust.points.visible : false, bg = scene.background, env = scene.environment, vol = engine.volumetric;
        hide.forEach(h => { h.visible = false; }); if (dust) dust.points.visible = false; if (floor) { floor.mesh.visible = false; plainFloor.visible = true; } scene.environment = null; cubeCam.position.copy(_p); cubeCam.update(renderer, scene);
        hide.forEach((h, i) => { h.visible = was[i]; }); if (dust) dust.points.visible = dv; if (floor) { floor.mesh.visible = fv; plainFloor.visible = false; } scene.background = bg; engine.volumetric = vol;
        const rt = pm.fromCubemap(cubeRT.texture); if (envRT) envRT.dispose(); envRT = rt; renderer.setRenderTarget(null); scene.environment = env; }
      if (envRT) { if (savedEnv === undefined) { savedEnv = scene.environment; savedEnvI = scene.environmentIntensity; } scene.environment = envRT.texture; scene.environmentIntensity = P.env; }
    },
    /** The cell on or off as a whole (off: hidden, every light at zero, the scene's own environment back). */
    setActive(on) { if (on === active) return api; active = !!on; group.visible = active; if (!active) { for (const l of [shaft, corridor, lamp, bounce, ambient, ...corridorFill]) l.intensity = 0; blade.intensity = 0; /* v11 jaw10 jawcell4 */ well.intensity = 0; wellBounce.intensity = 0; /* v11 jaw10 jawcell7 */ lockLight.intensity = 0; /* v11 jaw10 jawcell5 */ if (crt.light) crt.light.intensity = 0;
        if (savedEnv !== undefined) { scene.environment = savedEnv; scene.environmentIntensity = savedEnvI; savedEnv = undefined; } } probeKey = ''; return api; },
    /** Give the cell's lights to a VolumetricFog (they take free spot slots, or the slots named in `reuse`), and its air to the fog's params. Returns what detachHaze needs. */
    attachHaze(fog, { reuse = null } = {}) { if (!fog) return null; const saved = { params: { ...fog.params }, entries: fog.lights.map(e => ({ e, light: e.light, scale: e.scale, shadows: e.shadows })) };
      const spots = reuse || fog.lights.filter(e => e.type === 's'); haze.forEach((h, i) => { let e = spots[i]; if (e) { e.light = h.light; e.shadows = h.shadows; } else e = fog.addLight(h.light, { scale: 1, shadows: h.shadows }); h.entry = e; });
      for (let i = haze.length; i < spots.length; i++) spots[i].scale = 0; for (const e of fog.lights) if (e.type !== 's') e.scale = 0; api._fog = fog; api._fogSaved = saved; api.syncHaze(); return saved; },
    syncHaze() { const fog = api._fog; if (!fog) return; Object.assign(fog.params, P.fog); for (const h of haze) if (h.entry) h.entry.scale = P[h.key]; if (floor) floor.params.haze = { density: P.fog.density, color: P.fog.ambient }; },
    detachHaze() { const fog = api._fog, s = api._fogSaved; if (!fog || !s) return; Object.assign(fog.params, s.params); for (const x of s.entries) { x.e.light = x.light; x.e.scale = x.scale; x.e.shadows = x.shadows; } api._fog = api._fogSaved = null; },
    dispose() { if (envRT) envRT.dispose(); if (cubeRT) cubeRT.dispose(); if (pm) pm.dispose(); if (floor) floor.dispose(); },
  };
  api.setStart(o.t0); api.update(o.t0, null);
  console.log(`[cell] built in ${Math.round(performance.now() - t00)} ms`);
  return api;
}

// v11 block: the cell's kit of parts, for the corridor its door opens on (src/world/corridor.js builds with the same board-marked concrete, steel, stencils and lamps).
export { Soup, metreUV, at, rbox, bar, pipe, bolt, merge, loadSet, noiseTexture, valueNoise, stencilFont, stencilTexture, paneTexture, wireTexture, concreteMaterial, steelMaterial, mulberry, RED, GREEN };
