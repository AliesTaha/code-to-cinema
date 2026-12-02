/* mast/boards.js (v11 holocity, 1 Dec 15:00; was holoboards' canyon of screens: TAKEN OUT). THE OWNER'S SCREENS ON THE CITY'S OWN TOWERS: few, each a designed part of a tower.
   The owner (1 Dec 14:50): "My pictures should not be plastered ... reuse these magnificent backgrounds that we had and the magnificent tower designs ... They can have some smaller billboards on them."
   What stands here is DATA only (imports ../plan.js): THE TOWERS of the hologram's scene (Registers of the opening's own design: mast/city.js builds them with towers/forms.js registerTower, the builder of
   Registers II and III of the opening's held sky) and THE SCREENS on them (a curved band round a drum between two gallery rings; a ribbon on a skybridge). mast/glow.js reads SCREENS (same shape as before).
   LAW: no screen behind the gold figure's head or level with it within two head-widths (lab/v11/fix/holocity/proj.mjs checks it against the score's lens). */
import { HOLO } from '../plan.js';
export const CLIP = { tex: { value: null }, on: { value: 1 } };
export const PULSE = { h0: 114 /* v11 holobody3: (124 > 114: the figure is whole at h 126; it was 112 for a figure whole at 124.5) */ /* v11 holobody2: (was 112 > 124: the gold figure forms 12 frames later) */, speed: 22, width: 22, climb: 0.5 };      /* v11 holocity3: (speed was 38, width 55: slow enough to watch, a sharp edge) */      /* v11 holocity2: THE PULSE'S FRONT on the city, the shared clock (holosky reads it): at the hologram's frame h the front has reached (h - h0) * speed metres from the board's foot along the ground, plus `climb` metres for each metre of height (a tower lights from its foot up); `width`: the front's soft edge, m */
/* v11 holocity4: THE PULSE IS A FRONT ON THE SCREEN (the director, 16:40: "stop trying to draw a wall in the world"): an ellipse round the figure's chest as the lens sees it, growing from h PULSE.h0 for FRONT.dur frames to FRONT.rmax
   half-frame-heights; inside it the world is at its after-level, outside at its before-level, a warm rim on the edge (light.js's dusk pass); the screens take light as the edge crosses them (mast/city.js). */
export const FRONT = { dur: 38, rmax: 3.0, squash: 0.72, ease: 1.25 };
export const frontRadius = h => (typeof h === 'number' ? (h <= PULSE.h0 ? 0 : 0.36 * Math.min(1, (h - PULSE.h0) / 2.5) /* v11 holocity5: (wider than his shoulders within three frames: it never sits round his head like a hoop) */ + FRONT.rmax * Math.pow(Math.min(1.2, Math.max(0, (h - PULSE.h0) / FRONT.dur)), FRONT.ease)) : 1e3);
/* v11 holocity5: the front reaches FAR things a little later than near ones at the same place on the screen: its line breaks at every silhouette (light crossing a city, not a hoop) */
export const frontDepthK = z => { const u = Math.min(1, Math.max(0, (z - 60) / 840)); return 1 - 0.16 * u * u * (3 - 2 * u); };
export const ARM_SEG = (() => { const a = [-36.62, 81.17, 21.37], w = [0, 48.48, 76.0], d = [w[0] - a[0], w[1] - a[1], w[2] - a[2]], l = Math.hypot(...d); return { a, b: [a[0] + d[0] / l * 38, a[1] + d[1] / l * 38, a[2] + d[2] / l * 38] }; })();      /* the pointing arm (act/score.js ARM, ARM_LEN), for the surge's pass to leave alone */
const CH = [HOLO.C[0] + HOLO.R[0] * 5.6 + HOLO.N[0] * 3, HOLO.C[1] + 2, HOLO.C[2] + HOLO.R[2] * 5.6 + HOLO.N[2] * 3];      /* the figure's chest, O2 metres */
/** where a point of the world stands on the screen for a lens { pos, look, focal, roll }: [x, y] in half-frame units (x -1 .. 1 across, y -1 .. 1 up), and z metres before the lens */
export const toScreen = (L, p) => { const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], f0 = sub(L.look, L.pos), fl = Math.hypot(...f0) || 1, f = f0.map(v => v / fl); let r = [f[1] * 0 - f[2] * 1, f[2] * 0 - f[0] * 0, f[0] * 1 - f[1] * 0]; const rl = Math.hypot(...r) || 1; r = r.map(v => v / rl);
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]], ro = L.roll || 0, c = Math.cos(ro), s = Math.sin(ro), d = sub(p, L.pos), z = dot(d, f), x0 = dot(d, r), y0 = dot(d, u), fo = L.focal || 19; return [(x0 * c + y0 * s) / z * fo / 18, (-x0 * s + y0 * c) / z * fo / 10.125, z]; };
/** the front for this lens and frame: { c: [x, y] the chest on the screen, r: the ellipse's radius (half-frame-heights), inside(p) 0 .. 1 for a point of the world } */
export const frontFor = (L, h) => { const c = L && L.pos && L.look ? toScreen(L, CH) : [0, 0, 1], r = frontRadius(h); return { c, r, inside: p => { if (r > 100 || !L || !L.pos) return 1; const q = toScreen(L, p); if (q[2] <= 0) return 1; const d = Math.hypot((q[0] - c[0]) * 16 / 9, (q[1] - c[1]) / FRONT.squash); return Math.min(1, Math.max(0, (r * frontDepthK(q[2]) - d) / 0.04)); } }; };
/* v11 holocity4: THE BURST IS A POWER SURGE (the owner, 1 Dec 17:00: "when the ring explodes, everything goes dim, including the billboards ... like a power surge"). The ring is act/gold.js's: centre CHEST, a = (h - 222) / 24 s,
   R(h) = 190 (1 - exp(-0.6 (a - 0.02))) / 0.6 m. A thing dies when the ring reaches its distance from CHEST; what stands further than the ring ever gets (317 m) dies with the last of it: all of the city is out by h SURGE.all */
export const SURGE = { h0: 222, chest: [-21.35, 74.97, 13.82], all: 240, hero: [0, 48.48, 76.0], dark: 0.16 };
export const surgeReach = h => { if (typeof h !== 'number') return -1e6; const a = (h - SURGE.h0) / 24; if (a < 0.02) return -1e6; const R = 190 * (1 - Math.exp(-0.6 * (a - 0.02))) / 0.6, k = Math.min(1, Math.max(0, (h - 227) / (SURGE.all - 227))); /* (the director, 17:00: the whole city out by about h 240: beyond the ring's own reach the surge runs ahead of it from h 227) */ return R + k * k * 2400; };
/** the hologram's frame at which the surge reaches a point d metres from CHEST */
export const surgeKillH = d => { let lo = SURGE.h0, hi = SURGE.all + 2; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (surgeReach(m) >= d) hi = m; else lo = m; } return hi; };
export const CANYON = { on: false };      /* true only while the hologram's own clock runs (mast/city.js sets it each sub-frame): nothing of this is drawn outside it */
const N = HOLO.N, R = HOLO.R, foot = [HOLO.MAST.head[0], HOLO.MAST.head[2]];
export const at = (a, b) => [foot[0] - N[0] * a + R[0] * b, foot[1] - N[2] * a + R[2] * b];      /* a metres down the avenue, b to the viewer's right */
const LZ = at(-60, 28), CA = 16 / 9;
/** the part of the clip a screen of w x h shows: [cx, cy, sx, sy]. Wide ones the whole room, ribbons a band across the whole head, tall ones head and shoulders (zoom z); zy forces the share of the picture's height */
export const cropOf = (w, h, z = 0.66, zy = 0) => { const sa = w / h; let sy = zy || (sa >= 1.5 ? 1 : Math.min(1, Math.max(z, 0.25 * CA / sa))), sx = sy * sa / CA; if (sx > 1) { sy /= sx; sx = 1; }
  const cy0 = sa >= 1.5 && !zy ? 0.69 : 0.64; return [Math.min(1 - sx / 2, Math.max(sx / 2, 0.55)), Math.min(1 - sy / 2, Math.max(sy / 2, cy0)), sx, sy]; };
export const SCREENS = [], CARRIERS = [];      /* (CARRIERS: holoboards' slab towers and masts: none now; the export stays for mast/city.js) */
/* THE TOWERS: [key, a, b, height, the spec for registerTower]. H: THE TOWER AT THE BACK, where the avenue closes behind the place the main board stood (right of the head from every lens); L: behind the west
   wing, upper left; C1 .. C4: the skyline of the back at three distances, every top under 11 degrees from the lens (the head's chin is at 16 and more: dark sky behind the head) */
export const TOWERS = [
  { key: 'H', a: 340, b: 66, /* v11 holocity4: (52: its lower band stood against the figure's shoulder in the wide shots) */ /* v11 holocity3: (88: its bands were cut by the frame's edge in the near shots) */ /* v11 holocity2: (b was 48: its bands stood one head-width from the head in the wide shots) */ h: 330, tiers: [[144, 31], [190, 27.5], [262, 23], [330, 16]], spines: 6, gallery: [48, 92, 144, 176, 190, 226, 262] /* v11 holocity2 */, crown: 'blades', lod: 0, turn: 0.35, share: 0.24, warm: 0.34 },
  { key: 'L', a: 157, b: -327, /* v11 holocity2: (was 95, -288: out of the near shots' frame) */ h: 300, tiers: [[120, 30], [184, 26], [262, 21], [300, 14]], spines: 5, gallery: [60, 120, 162, 202, 252] /* v11 holocity3 */ /* v11 holocity2 */, crown: 'brim', lod: 0, turn: 1.1, share: 0.22, warm: 0.42 },
  { key: 'C1', a: 420, b: -120, h: 150, tiers: [[84, 24], [126, 20.5], [150, 16]], spines: 4, gallery: [48, 84, 126], crown: 'tiara', lod: 0, turn: 2.0, share: 0.22, warm: 0.3 },
  { key: 'C2', a: 620, b: -260, h: 210, tiers: [[108, 27], [162, 23], [210, 18]], spines: 5, gallery: [60, 108, 162], crown: 'needle', lod: 0, turn: 0.7, share: 0.2, warm: 0.4 },
  { key: 'C3', a: 760, b: -90, h: 228, tiers: [[114, 26], [174, 22], [228, 17]], spines: 5, gallery: [60, 114, 174], crown: 'brim', lod: 0, turn: 1.6, share: 0.24, warm: 0.3 },
  { key: 'C4', a: 900, b: 150, h: 300, tiers: [[132, 30], [210, 25], [264, 20], [300, 14]], spines: 6, gallery: [72, 132, 210, 264], crown: 'blades', lod: 0, turn: 0.2, share: 0.2, warm: 0.36 },
  /* v11 holocity2: three more, further: the skyline in layers */
  { key: 'D1', a: 560, b: -430, h: 264, tiers: [[120, 29], [198, 24], [264, 18]], spines: 5, gallery: [60, 120, 198], crown: 'tiara', lod: 1, turn: 2.6, share: 0.24, warm: 0.38 },
  { key: 'D2', a: 1100, b: -200, h: 342, tiers: [[144, 32], [228, 27], [300, 21], [342, 14]], spines: 6, gallery: [72, 144, 228, 300], crown: 'needle', lod: 1, turn: 0.9, share: 0.22, warm: 0.3 },
  { key: 'D3', a: 1250, b: 120, h: 384, tiers: [[156, 34], [264, 28], [342, 21], [384, 14]], spines: 6, gallery: [72, 156, 264, 342], crown: 'blades', lod: 1, turn: 1.9, share: 0.22, warm: 0.36 },
];
for (const T of TOWERS) { T.at = at(T.a, T.b); if (T.lod === 1) T.lod = 0; }      /* v11 holocity2: (every one at the opening's level of detail) */
/* v11 holocity3: (the six number signs are OUT: none was seen in any frame) */
export const BRIDGES = [['H', 'S7', 126]];      /* a skybridge from the tower at the back to the slab at its right (city.js S7), deck at y */
/* a band round tower T's drum: its middle at height y, h tall, over `arc` radians of the drum of radius r, towards the lenses */
const band = (id, T, y, h, r, arc, level, zy) => { const c = T.at, l = Math.hypot(LZ[0] - c[0], LZ[1] - c[1]), n = [(LZ[0] - c[0]) / l, (LZ[1] - c[1]) / l], cv = r + 0.7, w = cv * arc;
  SCREENS.push({ id, p: [c[0] + n[0] * cv, y, c[1] + n[1] * cv], n: [n[0], 0, n[1]], w, h, level, curve: cv, crop: cropOf(w, h, 0.66, zy), mount: 'band' }); };
const TW = k => TOWERS.find(t => t.key === k);
band('H-band', TW('H'), 158, 24, 27.5, 1.9, 8, 0.62);      /* between the galleries at 138 and 178: the upper right of the near shots of the figure, its top under the chin's line */
band('H-low', TW('H'), 118, 46, 31, 1.75, 8, 0.62);      /* v11 holocity2: (was 26 m tall: a face of 40 px at 1280 in the near shots; between the galleries at 92 and 144; its top under the chin's line in the wide shots) */          /* between 60 and 138 */
band('L-band', TW('L'), 227, 45, 21, 2.2, 8, 0.62);      /* v11 holocity3: (206, 36 m: it stood behind the wing's parapet: now between the galleries at 202 and 252, clear over the wing's roof) */      /* v11 holocity2: (was at 181 on the lower drum: hidden behind the wing's parapet; now between the galleries at 186 and 226: the upper left of the near shots) */        /* between 162 and 200, over the wing's roof: the upper left */
band('C4-band', TW('C4'), 171, 44, 25, 2.0, 11, 0.66);     /* far: between 132 and 210 */
/* v11 holocity2: MORE SCREENS: bands on the two older Registers of the right flank (city.js G1, G2), on the far D3, and THE RIBBON ON THE SKYBRIDGE H - S7 (deck y 126) */
band('G1-band', { at: at(345, 232) }, 186, 44, 26, 1.9, 8, 0.62);
band('G2-band', { at: at(560, 118) }, 181, 46, 24, 2.0, 9, 0.62);
band('D3-band', TW('D3'), 212, 62, 28, 2.0, 12, 0.66);
{ const A = TW('H').at, B = at(440, 104), c = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], l = Math.hypot(LZ[0] - c[0], LZ[1] - c[1]), n = [(LZ[0] - c[0]) / l, (LZ[1] - c[1]) / l]; SCREENS.push({ id: 'bridge-ribbon', p: [c[0] + n[0] * 3.2, 133.5, c[1] + n[1] * 3.2], n: [n[0], 0, n[1]], w: 44, h: 9, level: 8, curve: 0, crop: cropOf(44, 9), mount: 'bridge' }); }
/* v11 holocity3: two more bands in the gap right of the figure's arm, far down the avenue's left side */
band('C3-band', TW('C3'), 144, 52, 22, 2.0, 11, 0.64);
band('D2-band', TW('D2'), 186, 70, 27, 2.0, 13, 0.66);
