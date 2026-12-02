// city/plan.js (v11 r3 open2, system `city`). WHO AND WHAT IS WHERE IN ROBOTLAND, AS NUMBERS: nothing here imports three.js: the page and the node tools
// (lab/v11/open2/city/tools/*.mjs) read the same plan, so that a table of "no lamp over or behind a head" is a table of what is drawn.
//   CELLS      which of the wall's windows are lit, and how: cell(i, k) -> { lit 0..1 (0: its light is out), r1, r2, r3: three numbers of its own }; cellsTexture() ->
//              { data (RGBA8), width, height, i0 } for the skin's shader (wall.js reads the SAME bytes). 12 % are out at random; HIS and the three beside his are out;
//              DARK_EXTRA: cells put out by hand (a lit window that would stand over a head that reads: tools/heads.mjs finds them).
//   FILES      the lines the files march on, their slots, the black units' places; whiteAt(a, j, t), blackAt(n, t), headsAt(t)
//   LAMPS      everything of this system that shines and is not a window: lampsAt(frame) -> [{ kind, pos, r (m), radiance }]
import { WALL, HERO, YARD, AIRCRAFT_LAMP } from '../map.js';

const u32 = (a, b, c) => { let h = (Math.imul(a | 0, 0x9E3779B1) ^ Math.imul((b | 0) + 0x7F4A7C15, 0x85EBCA6B) ^ Math.imul((c | 0) + 0x165667B1, 0xC2B2AE35)) >>> 0; h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D) >>> 0; h ^= h >>> 12; h = Math.imul(h, 0x297A2D39) >>> 0; h ^= h >>> 15; return h >>> 0; };
export const rnd = (a, b = 0, c = 0) => u32(a, b, c) / 4294967296;

// ---- the wall's cells -------------------------------------------------------------------------------------------------------------------------------------------
export const CELLS = { i0: -152, i1: 152, floors: WALL.floors, dark: 0.12 };
/** cells whose light is out by hand: [i, k] */
export const DARK_EXTRA = [];
const extra = new Set(DARK_EXTRA.map(c => c[0] + ',' + c[1]));
export function cell(i, k) { const r0 = rnd(i, k, 1), r1 = rnd(i, k, 2), r2 = rnd(i, k, 3), r3 = rnd(i, k, 4);
  const out = r0 < CELLS.dark || (k === HERO.k && i <= HERO.i && i >= HERO.i - 3) || extra.has(i + ',' + k);
  return { lit: out ? 0 : 0.62 + 0.38 * r1 * r1, r1, r2, r3 }; }
/** the bytes the skin's shader reads: R = how bright the pane is (0: out), G, B, A = the cell's three numbers */
export function cellsTexture() { const W = CELLS.i1 - CELLS.i0 + 1, H = CELLS.floors, data = new Uint8Array(W * H * 4);
  for (let k = 0; k < H; k++) for (let i = CELLS.i0; i <= CELLS.i1; i++) { const c = cell(i, k), o = (k * W + (i - CELLS.i0)) * 4; data[o] = c.lit > 0 ? Math.max(1, Math.round(c.lit * 255)) : 0; data[o + 1] = Math.round(c.r1 * 255); data[o + 2] = Math.round(c.r2 * 255); data[o + 3] = Math.round(c.r3 * 255); }
  return { data, width: W, height: H, i0: CELLS.i0 }; }

// ---- the files ---------------------------------------------------------------------------------------------------------------------------------------------------
const F = YARD.file, G = YARD.guards;
export const PORTAL = { w: 2.2, h: 3.6, depth: 9, gateDepth: 16, front: WALL.z - 1.0 };
export const FILES = { speed: F.speed, pitch: F.pitch, z0: F.z0, wave: 0.19, black: 1.06, stride: 0.9, sentryLanes: [28.0, 42.0, 56.0], sentryFence: 10.6,
  // aisles that `swarm` works in (its sweepers', its carriers' under the dock): no sentry stands there
  swarmAisles: [-23.75, -19.25, -5.75, 7.75, 21.25, 12.25, 16.75] };
/** The x of every file (the hero's first): x = F.x + 4.5 n, none within 3 m of the lens's line but the hero's own: fifty. */
export function fileLines() { const out = [{ n: 0, x: F.x, hero: true }]; for (let n = 1; n <= 25; n++) for (const sx of [-1, 1]) { if (sx > 0 && n > 24) continue; const x = F.x + sx * n * YARD.files.pitchX; if (Math.abs(x - 0.1) > 3) out.push({ n: sx * n, x, hero: false }); } return out; }
const jm = j => ((j % 4096) + 4096) % 4096;
export function yardPlan() {
  const lines = fileLines(), zEnd = l => (l.hero ? PORTAL.front + PORTAL.gateDepth - 1.5 : PORTAL.front + PORTAL.depth - 1.0), slots = [], bslots = [];
  lines.forEach((l, a) => { const n = Math.floor((zEnd(l) - F.z0) / F.pitch); for (let i = 0; i < n; i++) slots.push({ a, i, x: l.x, hero: l.hero }); });
  // the black units that march: two rows beside the hero file (the map; the row on the lens's side is laid so that THE ONE THAT TURNS, YARD.turn.black, is one of
  // it), and one beside every other file every 23 m (not beside the two files next the hero file: the hero file's rows are there, and `swarm`'s low door)
  const TB0 = YARD.turn.black.at[1] - F.speed * 142 / 24;
  for (let z = G.z0; z < F.z1 - 2; z += G.pitch) bslots.push({ x: G.xLeft, z, hero: true, side: 1 });
  for (let k = 0, z = TB0; z < F.z1 - 2; z += G.pitch, k++) bslots.push({ x: G.xRight, z, hero: true, side: -1, turner: k === 0 });
  lines.forEach((l, a) => { if (l.hero || Math.abs(l.n) === 1) return; const ph = rnd(a, 5, 77) * 21; for (let z = F.z0 + 0.5 + ph; z < 61; z += 23) bslots.push({ x: l.x + (l.x > F.x ? 1.45 : -1.45), z, hero: false, a }); });
  const nMarch = bslots.length;
  // the sentries: in the aisle between two files (x = 3.25 + 4.5 k), before each cross lane and along the fence; none nearer the lens's line than 7 m
  { let q = 0; for (const z of [...FILES.sentryLanes, FILES.sentryFence]) for (let k = -24; k <= 23; k++) { const x = F.x + 2.25 + 4.5 * k; q++; if (Math.abs(x - 0.1) < 7 || FILES.swarmAisles.some(a => Math.abs(a - x) < 0.5) || rnd(q, 21, 78) > (z === FILES.sentryFence ? 0.36 : 0.46)) continue;
      bslots.push({ x, z: z + (rnd(q, 23, 78) - 0.5) * 0.5, sentry: true, yaw: Math.PI + (rnd(q, 24, 78) - 0.5) * 0.5, ph: rnd(q, 25, 78) * 7 }); } }
  /** white figure j of file a at time t (seconds of the flight) */
  const whiteAt = (a, j, t) => ({ x: lines[a].x + (rnd(a, jm(j), 4) - 0.5) * 0.05, z: F.z0 + j * F.pitch + F.speed * t + (rnd(a, jm(j), 3) - 0.5) * 0.10 });
  const blackAt = (n, t) => { const s = bslots[n]; if (s.sentry) return { x: s.x, z: s.z }; const z = s.z + F.speed * t, u = Math.min(1, Math.max(0, (z - 63) / 9)); return { x: s.hero && s.side < 0 ? s.x + 0.75 * u * u * (3 - 2 * u) : s.x, z }; };
  return { lines, slots, bslots, nMarch, whiteAt, blackAt,
    figureAt(a, z, t) { const j = Math.round((z - F.z0 - F.speed * t) / F.pitch); return { j, z: F.z0 + j * F.pitch + F.speed * t }; },
    /** every head in the yard at time t: [{ kind: 'white' | 'black' | 'sentry', x, y (its helmet's middle), z }] */
    headsAt(t) { const out = [], k = Math.floor(F.speed * t / F.pitch); for (const s of slots) { const p = whiteAt(s.a, s.i - k, t); out.push({ kind: 'white', a: s.a, x: p.x, y: 1.63, z: p.z }); }
      bslots.forEach((s, n) => { const p = blackAt(n, t); out.push({ kind: s.sentry ? 'sentry' : 'black', x: p.x, y: 1.63 * FILES.black, z: p.z }); }); return out; } };
}

// ---- what shines and is not a window ---------------------------------------------------------------------------------------------------------------------------
/** [{ kind, pos [x, y, z], r (metres: the half size of what shines), radiance }] at a frame of the flight (T = lightsAt(frame), from src/open2/lights.js) */
export function lampsAt(T) { const out = [], gate = WALL.gate, lines = fileLines();
  out.push({ kind: 'gate', pos: [gate.x, gate.h / 2, PORTAL.front], r: gate.w / 2, h: gate.h / 2, radiance: T ? T.gate.glow : 22 });
  for (const l of lines) if (!l.hero) out.push({ kind: 'throat', pos: [l.x, PORTAL.h / 2, PORTAL.front], r: PORTAL.w / 2, h: PORTAL.h / 2, radiance: (T ? T.gate.glow : 22) * 0.05 });
  for (const m of YARD.masts) for (const [dx, dz] of [[-1.1, 0], [-0.4, 0.45], [0.4, -0.45], [1.1, 0]]) out.push({ kind: 'mast', pos: [m[0] + dx, m[1] - 0.37, m[2] + dz], r: 0.23, radiance: T ? T.masts[0].glow : 120 });
  YARD.towers.forEach((t, i) => { out.push({ kind: 'search', pos: [t.at[0], t.h + 1.2, t.at[2]], r: 0.4, radiance: T ? T.search[i].glow : 250 }); out.push({ kind: 'cabin', pos: [t.at[0], t.h - 4 + 1.65, t.at[2]], r: 1.5, radiance: 2.2 }); });
  out.push({ kind: 'aircraft', pos: AIRCRAFT_LAMP.slice(), r: 0.34, radiance: T ? T.aircraft.glow * T.aircraft.level : 90 });
  return out; }
