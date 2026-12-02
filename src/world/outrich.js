// v11 owner21 storerich: outrich.js: THE PLACE THE HELD-BACK ARE TAKEN TO, dressed. Everything here is added to the group of src/world/out.js (the service
//   corridor, the STORAGE door in its cross wall at z = 21, and what lies behind that door) and is a pure function of time. Nothing here moves a figure, a lens
//   or one of the place's own lamps.
//
//   The corridor (z 0 .. 21): years of heel-drag scuffs on the wet floor, all of them ending at the STORAGE door; a worn KEEP CLEAR box before it; stencilled bay
//   numbers and way-signs; grime, drips and a rub band on the walls; a cable tray and its cables, two lagged pipes and a valve, a crash rail; a hand truck by the door;
//   a chalk tally (five-bar gates, row on row) under HELD UNITS / RETENTION 90 DAYS (the shaft's own words, src/world/shaft.js).
//   The door: a slatted shutter with a hazard bottom rail (it follows out.params.shutter, as the flat one did), a motor and gearbox with a hand chain, a control
//   station, corner guards, hazard tape on the guides, a tread sill worn bright in two heel lanes; on the left pier a warning plate, a clipboard, a rail of paper tags.
//   Behind the door (z 21.45 .. 30): transit racks on both walls, two tiers; stored units standing bowed in cradles, strapped and tagged; ONE EMPTY cradle nearest
//   the door, its straps hanging open; a hoist rail and a sling; the far door, COLD STORAGE. One cold tube lights it, and it FLICKERS (params.store, cd): its
//   fixture stands out of sight behind the left pier (the film's law: no lamp over or behind a head: no lit fixture of this file can be in a frame).
//   The air: dust motes that drift OUT of the doorway (the cold breath of the store), and a low mist on the floor before it (params.breath).
//
//   import { dressOut } from './outrich.js';
//   const rich = await dressOut(engine, { group, S, DK, W, M, P, font, seed, draft, fog, bounce });      // inside createOut, after its lights and haze exist
//   rich.update(t, ctx, on);                                                                             // every sub-frame, from out.update
// params added to out.params: store (cd of the tube, 16), storeHaze (its share in the haze, 0.5), breath (the floor mist, 0..1); storeDust (gain of the motes) is read once, at build.
// ctx.rand dims used: 14, 15 (where on the tube the light comes from: a long source, soft shadows).
import * as THREE from 'three';
import { KIT, stencilCanvas } from './shaft.js';
import { createDust } from '/src/fx/atmos.js';
// v11 jaw10 jawstore2: who is in the racks (the film's own android, two of them awake), and the store's banks of light that strike and die
import { storePeople } from './outstore.js';

const { metreUV, box, bar, merge, instanced, canvasTex, valueNoise, mulberry } = KIT;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), M4 = () => new THREE.Matrix4(), YA = new THREE.Vector3(0, 1, 0), PI = Math.PI;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const TRS = (p, e = [0, 0, 0], s = [1, 1, 1]) => M4().compose(V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...e)), V3(...s));
const cap = (a, b, r) => { const A = V3(...a), B = V3(...b), d = B.clone().sub(A), len = d.length(); return metreUV(new THREE.CapsuleGeometry(r, len, 4, 10), M4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(YA, d.normalize()), V3(1, 1, 1))); };
const ball = (p, r, s = [1, 1, 1], seg = 14) => metreUV(new THREE.SphereGeometry(r, seg, Math.max(6, seg - 4)), TRS(p, [0, 0, 0], s));
/** A cable that hangs between two points (drop m at its middle), as short bars. */
const sag = (a, b, drop, r, n = 10) => { const out = []; let p = a; for (let i = 1; i <= n; i++) { const u = i / n, q = [lerp(a[0], b[0], u), lerp(a[1], b[1], u) - 4 * drop * u * (1 - u), lerp(a[2], b[2], u)]; out.push(bar(p, q, r, 6)); p = q; } return out; };
const canvas = (w, h) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; return cv; };
/** Wear: the alpha of every painted pixel is thinned where a noise is low (paint on rough concrete, chalk, tape). */
function wearAlpha(cv, seed, amount = 0.8, sx = 23, sy = 9) { const g = cv.getContext('2d'), w = cv.width, h = cv.height, im = g.getImageData(0, 0, w, h), d = im.data, n1 = valueNoise(seed), n2 = valueNoise(seed + 5);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; if (!d[i + 3]) continue; const n = 0.6 * n1(x / sx, y / sy) + 0.4 * n2(x / 3.1, y / 3.1); d[i + 3] = Math.round(d[i + 3] * lerp(1, 0.15 + 0.85 * sst(0.3, 0.6, n), amount)); }
  g.putImageData(im, 0, 0); return cv; }

// ---- pictures (each drawn once) ---------------------------------------------------------------------------------------------------------------------------
/** The floor's memory: pairs of heel lines, each pair one body hauled backwards to the STORAGE door; wheel marks of the truck. Canvas top = z0, left = x -hw. */
function scuffCanvas(seed, z0, z1, hw, doorZ) { const w = 640, h = 4096, cv = canvas(w, h), g = cv.getContext('2d'), r = mulberry(seed), px = x => (x + hw) / (2 * hw) * w, py = z => (z - z0) / (z1 - z0) * h;
  g.lineCap = 'round'; g.lineJoin = 'round';
  const path = (pts, dx) => { g.beginPath(); pts.forEach((p, i) => { const X = px(p[0] + dx), Y = py(p[1]); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke(); };
  const track = (from, via, to, end, wob) => { const pts = [], n = 90, ph = r() * 9; for (let i = 0; i <= n; i++) { const u = i / n, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; pts.push([a * from[0] + b * via[0] + c * to[0] + wob * Math.sin(u * 17 + ph) * (1 - u * 0.6), a * from[1] + b * via[1] + c * to[1]]); }
    pts.push(end); return pts; };
  // the lane: where everything passes the floor has lost its skin
  for (let i = 0; i < 26; i++) { g.strokeStyle = `rgba(150,156,162,${0.012 + 0.02 * r()})`; g.lineWidth = 50 + 90 * r(); g.setLineDash([]); path(track([(r() - 0.5) * 1.0, 0.4 + r() * 6], [(r() - 0.5) * 0.9, 12], [(r() - 0.5) * 0.5, doorZ], [(r() - 0.5) * 0.4, z1 - 0.2], 0.03), 0); }
  // heel pairs: most come out of the door in the right wall (z = 9.6), some from further up the corridor, a few from the door in the left wall (z = 17.1)
  for (let i = 0; i < 64; i++) { const k = r(), from = k < 0.55 ? [hw - 0.06, 9.3 + r() * 0.7] : k < 0.86 ? [(r() - 0.5) * 1.3, 0.6 + r() * 7] : [-(hw - 0.06), 16.8 + r() * 0.6];
    const via = k < 0.55 ? [0.5 * r(), from[1] + 1.4 + r() * 1.2] : k < 0.86 ? [(r() - 0.5) * 0.8, 12 + r() * 3] : [-0.4 * r(), from[1] + 0.9], xd = (r() - 0.5) * 0.7, to = [xd, doorZ], end = [xd + (r() - 0.5) * 0.3, doorZ + 0.6 + r() * 2.4];
    const pts = track(from, via, to, end, 0.012 + 0.03 * r()), sep = 0.15 + 0.1 * r(), al = 0.05 + 0.2 * r() * r(), lw = 2.2 + 4.2 * r(), pale = r() < 0.72;
    g.strokeStyle = pale ? `rgba(196,201,206,${al})` : `rgba(10,10,11,${al * 1.5})`; g.lineWidth = lw; g.setLineDash(r() < 0.6 ? [60 + r() * 420, 8 + r() * 70] : []); g.lineDashOffset = r() * 300;
    path(pts, -sep / 2); g.lineDashOffset = r() * 300; g.lineWidth = lw * (0.7 + 0.5 * r()); path(pts, sep / 2); }
  // the truck: two black rubber lines 0.44 m apart, from where it stands by the door, and back
  for (let i = 0; i < 9; i++) { const from = [hw - 0.45, doorZ - 1.4 - r() * 0.6], xd = (r() - 0.5) * 0.5, pts = track(from, [0.3 * r(), doorZ - 1.0], [xd, doorZ + 0.2], [xd, doorZ + 1.5 + r() * 1.5], 0.01);
    g.strokeStyle = `rgba(6,6,7,${0.08 + 0.16 * r()})`; g.lineWidth = 7 + 4 * r(); g.setLineDash([]); path(pts, -0.22); path(pts, 0.22); }
  return wearAlpha(cv, seed + 2, 0.85, 31, 60); }

/** Amber and black bands at 45 degrees; `vertical`: a strip that tiles up a post. */
function hazardCanvas(w, h, period, seed, vertical = false) { const cv = canvas(w, h), g = cv.getContext('2d'), n1 = valueNoise(seed), n2 = valueNoise(seed + 3); g.fillStyle = '#15140f'; g.fillRect(0, 0, w, h); g.fillStyle = '#b98a1c';
  if (!vertical) for (let x = -h - period; x < w + h; x += period) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + period / 2, h); g.lineTo(x + period / 2 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); }
  else for (let y = -w - period; y < h + w; y += period) { g.beginPath(); g.moveTo(0, y + w); g.lineTo(0, y + w + period / 2); g.lineTo(w, y + period / 2); g.lineTo(w, y); g.closePath(); g.fill(); }
  const im = g.getImageData(0, 0, w, h), d = im.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, n = 0.6 * n1(x / 19, y / 11) + 0.4 * n2(x / 3.3, y / 3.3), k = n > 0.6 ? 0.22 : 0.7 + 0.5 * (n - 0.5); d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; }
  g.putImageData(im, 0, 0); const t = canvasTex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

/** The box painted on the floor before the door: a hatched amber frame and KEEP CLEAR, worn through where the heels go. 2.3 m x 1.15 m. */
function apronCanvas(font, seed) { const w = 1024, h = 512, cv = canvas(w, h), g = cv.getContext('2d'), r = mulberry(seed);
  g.save(); g.beginPath(); g.rect(0, 0, w, h); g.rect(46, 46, w - 92, h - 92); g.clip('evenodd'); g.fillStyle = '#b98a1c'; for (let x = -h; x < w + h; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 30, h); g.lineTo(x + 30 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); } g.restore();
  g.drawImage(stencilCanvas(font, w, h, [{ text: 'KEEP CLEAR', x: w / 2, y: h / 2 + 6, size: 176, track: 0.52 }], { ink: '#b98a1c', seed: seed + 1, wear: 0.5 }), 0, 0, w, h);
  g.globalCompositeOperation = 'destination-out'; g.lineCap = 'round';      // (the canvas' vertical is the corridor's length: the heels cross it top to bottom)
  for (let i = 0; i < 30; i++) { const x = w / 2 + (r() - 0.5) * 520, x2 = x + (r() - 0.5) * 90; g.strokeStyle = `rgba(0,0,0,${0.25 + 0.5 * r()})`; g.lineWidth = 5 + 16 * r(); g.beginPath(); g.moveTo(x, -10); g.lineTo(x2, h + 10); g.stroke(); }
  g.globalCompositeOperation = 'source-over'; return wearAlpha(cv, seed + 3, 0.95, 27, 27); }

/** The tally: chalk, five-bar gates, row on row; the old rows rubbed thin; the last gate not yet closed. */
function tallyCanvas(seed) { const w = 2048, h = 1280, cv = canvas(w, h), g = cv.getContext('2d'), r = mulberry(seed), rows = 6, rh = 200; g.lineCap = 'round'; let count = 0;
  const chalk = (x0, y0, x1, y1, al) => { for (let k = 0; k < 3; k++) { g.strokeStyle = `rgba(228,226,214,${al * (0.3 + 0.25 * r())})`; g.lineWidth = 5 + 6 * r(); g.beginPath(); g.moveTo(x0 + (r() - 0.5) * 6, y0 + (r() - 0.5) * 6); g.lineTo(x1 + (r() - 0.5) * 6, y1 + (r() - 0.5) * 6); g.stroke(); } };
  for (let j = 0; j < rows; j++) { const al = lerp(0.5, 1.0, Math.pow(j / (rows - 1), 1.4)), y0 = 44 + j * rh + (r() - 0.5) * 26, slope = (r() - 0.5) * 0.045, last = j === rows - 1, rowEnd = w - 150 - r() * (j % 2 ? 420 : 60); let x = 50 + r() * 70;
    for (let i = 0; x < rowEnd && !(last && i >= 5); i++) { const y = y0 + slope * x, bars = last && i === 4 ? 3 : 4, lean = (r() - 0.5) * 16, sp = 25 + r() * 10, top = y + (r() - 0.5) * 22, bot = y + 132 + (r() - 0.5) * 26;
      for (let b = 0; b < bars; b++) { chalk(x + b * sp + lean, top + (r() - 0.5) * 8, x + b * sp - lean, bot + (r() - 0.5) * 8, al); count++; }
      if (bars === 4) { chalk(x - 18, bot - 10 - r() * 26, x + 3 * sp + 20, top + 14 + r() * 24, al); count++; }
      x += 4 * sp + 44 + r() * 40; } }
  g.globalCompositeOperation = 'destination-out';      // a sleeve has gone over the old rows
  for (let i = 0; i < 7; i++) { const x = r() * w, y = r() * h * 0.55, gr = g.createRadialGradient(x, y, 10, x, y, 150 + r() * 160); gr.addColorStop(0, `rgba(0,0,0,${0.35 + 0.3 * r()})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
  g.globalCompositeOperation = 'source-over'; cv.userData = { count }; return wearAlpha(cv, seed + 1, 0.7, 5, 5); }

/** What years leave on a service wall, 7.5 m x 2.4 m, tiling along the corridor: splash and dirt at the foot, a band rubbed by carts and shoulders, drips. */
function grimeCanvas(seed) { const w = 2048, h = 640, cv = canvas(w, h), g = cv.getContext('2d'), r = mulberry(seed), n1 = valueNoise(seed + 1), Y = y => (2.4 - y) / 2.4 * h;
  for (let x = 0; x < w; x += 2) { const k = n1(x / 37, 0.5), top = Y(0.16 + 0.3 * k), gr = g.createLinearGradient(0, top, 0, h); gr.addColorStop(0, 'rgba(8,9,10,0)'); gr.addColorStop(1, `rgba(8,9,10,${0.4 + 0.3 * k})`); g.fillStyle = gr; g.fillRect(x, top, 2, h - top); }
  for (let i = 0; i < 46; i++) { const x = r() * w, y0 = Y(1.1 + r() * 1.3), len = (0.25 + r() * 1.1) / 2.4 * h, wd = 2 + r() * 9, gr = g.createLinearGradient(0, y0, 0, y0 + len); gr.addColorStop(0, `rgba(6,7,8,${0.12 + 0.25 * r()})`); gr.addColorStop(1, 'rgba(6,7,8,0)'); g.fillStyle = gr; g.fillRect(x, y0, wd, len); }
  g.lineCap = 'round';
  for (let i = 0; i < 150; i++) { const x = r() * w, y = Y(0.62 + r() * 0.5 + (r() < 0.12 ? 0.5 * r() : 0)), len = 40 + r() * r() * 620, pale = r() < 0.66; g.strokeStyle = pale ? `rgba(204,208,212,${0.025 + 0.07 * r()})` : `rgba(8,8,9,${0.08 + 0.2 * r()})`; g.lineWidth = 1 + 2.6 * r();
    for (const ox of [0, -w, w]) { g.beginPath(); g.moveTo(x + ox, y); g.bezierCurveTo(x + ox + len * 0.3, y + (r() - 0.5) * 6, x + ox + len * 0.7, y + (r() - 0.5) * 6, x + ox + len, y + (r() - 0.5) * 10); g.stroke(); } }
  const t = canvasTex(cv); t.wrapS = THREE.RepeatWrapping; return t; }

/** A manila tag: an eyelet, ruled lines, a number, a red stamp. */
function tagCanvas(seed, blank = false) { const w = 128, h = 256, cv = canvas(w * 4, h * 4), g = cv.getContext('2d'), r = mulberry(seed); g.scale(4, 4);      // v11 jaw10 jawstore4: (drawn four times as fine: the threshold's lens stands a metre from the tags on the pier)
  g.fillStyle = '#8f7d5a'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#8c7a58'; g.beginPath(); g.arc(w / 2, 26, 15, 0, 7); g.fill(); g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(w / 2, 26, 7, 0, 7); g.fill();
  g.strokeStyle = 'rgba(40,36,30,0.55)'; g.lineWidth = 2; for (let y = 78; y < 230; y += 34) { g.beginPath(); g.moveTo(12, y); g.lineTo(w - 12, y); g.stroke(); }
  if (!blank) { g.strokeStyle = 'rgba(20,22,30,0.8)'; g.lineWidth = 3; for (let y = 70; y < 200; y += 34) { g.beginPath(); let x = 16; g.moveTo(x, y - 4); while (x < 60 + r() * 50) { x += 5 + r() * 7; g.lineTo(x, y - 4 - r() * 12); } g.stroke(); }
    g.save(); g.translate(w / 2 + 6, 208); g.rotate(-0.16); g.strokeStyle = 'rgba(150,26,20,0.85)'; g.lineWidth = 5; g.strokeRect(-44, -17, 88, 34); g.fillStyle = 'rgba(150,26,20,0.85)'; g.fillRect(-34, -7, 68, 14); g.restore(); }
  return canvasTex(cv); }

/** The plate on the pier: SHUTTER / STAND CLEAR under a warning triangle. */
function plateCanvas(font, seed) { const w = 384, h = 480, cv = canvas(w, h), g = cv.getContext('2d'), n1 = valueNoise(seed); g.fillStyle = '#b08a1e'; g.fillRect(0, 0, w, h); g.strokeStyle = '#141310'; g.lineWidth = 10; g.strokeRect(14, 14, w - 28, h - 28);
  g.fillStyle = '#141310'; g.beginPath(); g.moveTo(w / 2, 44); g.lineTo(w / 2 + 96, 210); g.lineTo(w / 2 - 96, 210); g.closePath(); g.fill(); g.fillStyle = '#b08a1e'; g.fillRect(w / 2 - 9, 96, 18, 64); g.beginPath(); g.arc(w / 2, 184, 11, 0, 7); g.fill();
  g.fillStyle = '#141310'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 84px ${font}`; g.fillText('SHUTTER', w / 2, 290); g.font = `700 66px ${font}`; g.fillText('STAND CLEAR', w / 2, 384);
  const im = g.getImageData(0, 0, w, h), d = im.data; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, n = n1(x / 14, y / 9), k = n > 0.72 ? 0.35 : 0.8 + 0.3 * (n - 0.5); d[i] *= k; d[i + 1] *= k; d[i + 2] *= k; } g.putImageData(im, 0, 0); return canvasTex(cv); }

/** The sheet on the clipboard: a ruled manifest, most of its lines struck through. */
function sheetCanvas(seed) { const w = 256, h = 340, cv = canvas(w, h), g = cv.getContext('2d'), r = mulberry(seed); g.fillStyle = '#b4b2a6'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(20,22,26,0.8)'; g.fillRect(18, 16, 130, 16);
  for (let y = 52; y < h - 14; y += 18) { g.fillStyle = 'rgba(30,32,38,0.6)'; g.fillRect(18, y, 30, 7); g.fillRect(58, y, 60 + r() * 70, 7); g.fillRect(206, y, 30, 7); if (r() < 0.8) { g.fillStyle = 'rgba(120,24,20,0.7)'; g.fillRect(14, y + 3, 226, 2); } } return canvasTex(cv); }

/** The sill: tread plate, worn bright where the heels cross it. */
function sillCanvas(seed) { const w = 1024, h = 256, cv = canvas(w, h), g = cv.getContext('2d'), r = mulberry(seed); g.fillStyle = '#2b2e33'; g.fillRect(0, 0, w, h); g.fillStyle = '#3b3f45';
  for (let y = 8; y < h; y += 18) for (let x = 8 + ((y / 18) % 2) * 13; x < w; x += 26) { g.save(); g.translate(x, y); g.rotate(((x + y) % 4 < 2 ? 1 : -1) * 0.7); g.fillRect(-8, -2.2, 16, 4.4); g.restore(); }
  g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = w / 2 + (r() - 0.5) * 430; g.strokeStyle = `rgba(206,212,220,${0.05 + 0.2 * r()})`; g.lineWidth = 3 + 14 * r(); g.beginPath(); g.moveTo(x, -8); g.lineTo(x + (r() - 0.5) * 40, h + 8); g.stroke(); }
  g.fillStyle = '#17181a'; for (const x of [22, w - 22]) for (const y of [40, h - 40]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); } return canvasTex(cv); }

/** One stored unit, standing, its head bowed: [shell, dark, visor] geometries (feet at y = 0, it faces +Z). Plain forms: it is seen across a room, in a cold flicker. */
function unitGeo(bow, tilt, drop) { const shell = [], dark = [], visor = [], H = M4().makeTranslation(0, 1.47, 0.0).multiply(M4().makeRotationX(bow)).multiply(M4().makeRotationZ(tilt));
  shell.push(metreUV(new THREE.SphereGeometry(1, 22, 16), H.clone().multiply(TRS([0, 0.125, 0.012], [0, 0, 0], [0.104, 0.127, 0.117]))));
  visor.push(metreUV(new THREE.SphereGeometry(1, 22, 7, PI / 2 - 1.05, 2.1, 1.1, 0.64), H.clone().multiply(TRS([0, 0.125, 0.012], [0, 0, 0], [0.1078, 0.1312, 0.121]))));
  dark.push(bar([0, 1.41, 0], [0, 1.5, 0.004], 0.04, 10));
  shell.push(box(0.37, 0.36, 0.21, 0, 1.27, 0, 0.085), box(0.3, 0.17, 0.19, 0, 0.93, 0, 0.07), box(0.2, 0.2, 0.05, 0, 1.3, -0.115, 0.02));
  dark.push(bar([0, 0.99, 0], [0, 1.1, 0], 0.088, 12));
  for (const s of [-1, 1]) { const d = s > 0 ? drop : -drop * 0.5;      // (one shoulder hangs lower than the other: nobody set them down square)
    shell.push(ball([s * 0.215, 1.4 + d, 0], 0.072), cap([s * 0.237, 1.36 + d, 0], [s * 0.252, 1.14 + d, -0.012], 0.046), cap([s * 0.252, 1.085 + d, -0.008], [s * 0.246, 0.885 + d, 0.03], 0.04));
    dark.push(ball([s * 0.252, 1.112 + d, -0.01], 0.043), box(0.05, 0.115, 0.082, s * 0.245, 0.79 + d, 0.042, 0.02), ball([s * 0.092, 0.86, 0], 0.062), ball([s * 0.1, 0.49, 0.012], 0.056));
    shell.push(cap([s * 0.095, 0.82, 0], [s * 0.1, 0.545, 0.012], 0.066), cap([s * 0.1, 0.435, 0.012], [s * 0.1, 0.13, 0], 0.052), box(0.096, 0.076, 0.25, s * 0.1, 0.04, 0.046, 0.03)); }
  return [merge(shell), merge(dark), merge(visor)]; }

export async function dressOut(engine, c) {
  const { group, S, DK, W, M, P, font, fog, bounce } = c, seed = c.seed ?? 5, draft = !!c.draft, hw = S.hw, zw = DK.z + W / 2, zr = DK.z + W, zEnd = S.len, r = mulberry(seed * 31 + 7);
  const add = (geo, mat, { cast = true, receive = true, name = '', to = group } = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = receive; m.name = 'rich-' + name; to.add(m); return m; };
  const decal = (tex, { rough = 0.93, metal = 0, color = 0xffffff, off = -2, opaque = false, side = THREE.FrontSide } = {}) => new THREE.MeshStandardMaterial({ map: tex, transparent: !opaque, depthWrite: opaque, roughness: rough, metalness: metal, color, polygonOffset: true, polygonOffsetFactor: off, polygonOffsetUnits: off, side });
  const plane = (w, h, mat, pos, rot, name, to = group) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(...pos); m.rotation.set(...rot); m.castShadow = false; m.receiveShadow = true; m.name = 'rich-' + name; to.add(m); return m; };
  const FLOOR = [-PI / 2, 0, 0], FLOOR_READ = [-PI / 2, 0, PI], FACE = [0, PI, 0], RIGHT = [0, -PI / 2, 0], LEFT = [0, PI / 2, 0], xR = hw - 0.005, zF = DK.z - 0.005;
  const stencil = (cells, wpx, hpx, wm, pos, rot, name, { ink = '#cfc8ae', wear = 0.8, sd = 1, arrows = [] } = {}) => { const cv = stencilCanvas(font, wpx, hpx, cells, { ink, seed: seed + sd, wear });
    if (arrows.length) { const g = cv.getContext('2d'), k = cv.width / wpx; g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = ink; g.globalAlpha = 0.72; for (const [x, y, dir, sz] of arrows) { g.beginPath(); g.moveTo(x + dir * sz, y); g.lineTo(x, y - sz * 0.62); g.lineTo(x, y - sz * 0.2); g.lineTo(x - dir * sz * 0.9, y - sz * 0.2); g.lineTo(x - dir * sz * 0.9, y + sz * 0.2); g.lineTo(x, y + sz * 0.2); g.lineTo(x, y + sz * 0.62); g.closePath(); g.fill(); } }
    return plane(wm, wm * hpx / wpx, decal(canvasTex(cv), { off: -3 }), pos, rot, name); };

  // ---- materials of this file -----------------------------------------------------------------------------------------------------------------------------------
  const R = {
    galv: new THREE.MeshStandardMaterial({ color: new THREE.Color(0.2, 0.21, 0.22), roughness: 0.56, metalness: 0.9, normalMap: M.steel.normalMap }),      // (bare zinc: the place's steel is painted blue, src/world/out.js M.steel)
    lath: new THREE.MeshStandardMaterial({ color: new THREE.Color(0.13, 0.135, 0.14), roughness: 0.62, metalness: 0.85, normalMap: M.steel.normalMap }),      // (look 1: the laths came down clean and white: old zinc, dull)
    enamel: new THREE.MeshStandardMaterial({ color: new THREE.Color(0.115, 0.14, 0.13), roughness: 0.5, metalness: 0.2 }),
    lag: new THREE.MeshStandardMaterial({ color: new THREE.Color(0.36, 0.36, 0.34), roughness: 0.95, metalness: 0 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.92, metalness: 0 }),
    cable: new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.6, metalness: 0 }),
    strap: new THREE.MeshStandardMaterial({ color: new THREE.Color(0.05, 0.05, 0.045), roughness: 0.85, metalness: 0 }),
    shell: new THREE.MeshStandardMaterial({ color: new THREE.Color(0.25, 0.265, 0.3), roughness: 0.46, metalness: 0 }),      // years in the cold: grey beside a live one (the shaft's unitShell)
    paper: new THREE.MeshStandardMaterial({ map: tagCanvas(seed + 40), roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
    blank: new THREE.MeshStandardMaterial({ map: tagCanvas(seed + 41, true), roughness: 0.9, metalness: 0, side: THREE.DoubleSide }),
  };
  const hazH = hazardCanvas(256, 64, 64, seed + 50), hazV = hazardCanvas(64, 512, 64, seed + 51, true);
  const hazMat = (tex, rx, ry) => { const t = tex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); };

  // ================================================================ THE CORRIDOR ===================================================================================
  // ---- the floor: scuffs, the box before the door ---------------------------------------------------------------------------------------------------------------
  { const z0 = 0.4, z1 = zr + 3.2, fw = 1.5; plane(2 * fw, z1 - z0, decal(canvasTex(scuffCanvas(seed + 11, z0, z1, fw, zw)), { rough: 0.96, color: 0xd8dade }), [0, 0.004, (z0 + z1) / 2], FLOOR, 'scuffs'); }
  plane(2.3, 1.15, decal(canvasTex(apronCanvas(font, seed + 13)), { rough: 0.9, off: -3 }), [0, 0.005, DK.z - 0.72], FLOOR_READ, 'apron');
  // ---- the walls: grime; bay numbers; the way-signs; HELD UNITS and the tally -----------------------------------------------------------------------------------
  { const gt = grimeCanvas(seed + 15), len = DK.z - 1.4; for (const s of [-1, 1]) { const t = gt.clone(); t.needsUpdate = true; t.repeat.set(len / 7.5, 1); t.offset.set(s > 0 ? 0 : 0.37, 0); plane(len, 2.4, decal(t, { rough: 0.97, off: -1 }), [s * (hw - 0.003), 1.2, 1.4 + len / 2], s > 0 ? RIGHT : LEFT, 'grime' + s); } }
  for (let b = 0; b < 5; b++) { const zc = 1.4 + S.bay * (b + 0.5), cells = [{ text: 'BAY 0' + (b + 1), x: 512, y: 150, size: 250, track: 0.6 }];
    stencil(cells, 1024, 288, 1.0, [-xR, 2.9, zc], LEFT, 'bayL' + b, { sd: 60 + b, wear: 0.65 });
    if (b === 4) stencil(cells, 1024, 288, 0.9, [xR, 2.5, 19.3], RIGHT, 'bayR' + b, { sd: 70 + b, wear: 0.65 }); else if (b > 0 && b !== 2) stencil(cells, 1024, 288, 1.0, [xR, 2.9, zc], RIGHT, 'bayR' + b, { sd: 70 + b, wear: 0.65 }); }
  // (the way-signs, bay 2: on the right wall +Z is the reader's right, on the left wall it is the reader's left)
  stencil([{ text: 'DEPLOYMENT', x: 1100, y: 180, size: 190, track: 0.56 }, { text: 'STORAGE', x: 940, y: 460, size: 190, track: 0.56 }], 2048, 640, 2.3, [xR, 1.78, 7.4], RIGHT, 'wayR', { sd: 80, wear: 0.6, arrows: [[330, 180, -1, 110], [1560, 460, 1, 110]] });
  stencil([{ text: 'DEPLOYMENT', x: 950, y: 180, size: 190, track: 0.56 }, { text: 'STORAGE', x: 1110, y: 460, size: 190, track: 0.56 }], 2048, 640, 2.3, [-xR, 1.78, 7.0], LEFT, 'wayL', { sd: 81, wear: 0.6, arrows: [[1720, 180, 1, 110], [490, 460, -1, 110]] });
  stencil([{ text: 'HELD UNITS', x: 1024, y: 150, size: 250, track: 0.56 }, { text: 'RETENTION 90 DAYS', x: 1024, y: 400, size: 120, track: 0.56 }], 2048, 512, 1.5, [xR, 2.12, 17.7], RIGHT, 'held', { sd: 82, wear: 0.75 });
  const tallyCv = tallyCanvas(seed + 17); plane(1.7, 1.0625, decal(canvasTex(tallyCv), { rough: 0.98, off: -4, color: 0xf0efe8 }), [hw - 0.006, 1.27, 17.7], RIGHT, 'tally');
  // ---- services: a cable tray and its cables (right wall), two lagged pipes and a valve (left wall), a crash rail (right wall) ----------------------------------
  { const st = [], cb = [], lg = [], yT = 3.75, z0 = 0.45, z1 = DK.z - 0.05, x0 = hw - 0.23, x1 = hw - 0.5;
    st.push(box(0.025, 0.06, z1 - z0, x0, yT, (z0 + z1) / 2), box(0.025, 0.06, z1 - z0, x1, yT, (z0 + z1) / 2)); for (let z = z0 + 0.15; z < z1; z += 0.375) st.push(box(x0 - x1, 0.012, 0.03, (x0 + x1) / 2, yT - 0.02, z));
    for (let z = 1.4; z < z1; z += S.bay) st.push(box(0.34, 0.04, 0.05, hw - 0.36, yT - 0.055, z), bar([hw - 0.2, yT - 0.34, z], [hw - 0.47, yT - 0.08, z], 0.012, 6), box(0.012, 0.4, 0.08, hw - 0.206, yT - 0.2, z));
    for (const [dx, rr] of [[0.05, 0.02], [0.1, 0.014], [0.145, 0.019], [0.19, 0.011], [0.225, 0.016], [0.262, 0.012]]) cb.push(bar([x0 - dx, yT - 0.014 + rr, z0 + 0.1], [x0 - dx, yT - 0.014 + rr, z1 - 0.02], rr, 8));
    // (two leave the tray near the door: one to the motor of the shutter, one to its control station; one hangs in a loop where somebody left it)
    cb.push(...sag([x0 - 0.19, yT, 19.1], [1.4, 3.02, DK.z - 0.2], 0.22, 0.011, 12), ...sag([x0 - 0.262, yT, 18.2], [x0 - 0.262, yT, 15.6], 0.5, 0.012, 14), ...sag([x0 - 0.1, yT, 13.4], [hw - 0.06, 2.62, 12.0], 0.3, 0.014, 10));
    st.push(box(0.09, 0.22, 0.18, hw - 0.045, 2.55, 12.0, 0.01));
    const xp = -(hw - 0.29); lg.push(bar([xp, 3.35, 0.3], [xp, 3.35, DK.z], 0.058, 12), bar([xp + 0.015, 3.55, 0.3], [xp + 0.015, 3.55, DK.z], 0.04, 10));
    for (let z = 1.4 + S.bay / 2; z < DK.z; z += S.bay) { st.push(bar([xp, 3.35, z - 0.03], [xp, 3.35, z + 0.03], 0.075, 14), bar([xp + 0.015, 3.55, z - 0.02], [xp + 0.015, 3.55, z + 0.02], 0.052, 12), box(0.36, 0.03, 0.03, -(hw - 0.18), 3.275, z + 0.3), box(0.03, 0.4, 0.03, -(hw - 0.015), 3.42, z + 0.3), bar([-(hw - 0.03), 3.62, z + 0.3], [xp + 0.03, 3.29, z + 0.3], 0.008, 6)); }
    { const zv = 12.1; st.push(bar([xp, 3.35, zv - 0.09], [xp, 3.35, zv + 0.09], 0.07, 12), bar([xp, 3.35, zv], [xp + 0.2, 3.35, zv], 0.014, 8), metreUV(new THREE.TorusGeometry(0.085, 0.011, 8, 22), TRS([xp + 0.2, 3.35, zv], [0, PI / 2, 0])), bar([xp + 0.2, 3.265, zv], [xp + 0.2, 3.435, zv], 0.007, 6), bar([xp + 0.2, 3.35, zv - 0.085], [xp + 0.2, 3.35, zv + 0.085], 0.007, 6)); }
    // (the rail starts 3 m in from the daylight door: nothing new stands in the frame of the close-up there, `out_back`; it leaves out the door in the right wall)
    for (const [a, b] of [[3.0, 8.5], [10.7, 18.5]]) { st.push(bar([hw - 0.27, 0.34, a], [hw - 0.27, 0.34, b], 0.027, 10), ball([hw - 0.27, 0.34, a], 0.03), ball([hw - 0.27, 0.34, b], 0.03)); for (let z = a + 0.2; z < b; z += 1.3) st.push(box(0.27, 0.03, 0.035, hw - 0.135, 0.34, z)); }
    add(merge(st), R.galv, { name: 'services' }); add(merge(cb), R.cable, { name: 'cables' }); add(merge(lg), R.lag, { name: 'lagging' }); }
  // ---- the hand truck: it leans on the right wall by the door, a strap over its top bar ------------------------------------------------------------------------
  { const zc = 19.05, fr = [], rb = [], sp = [], foot = (z) => [hw - 0.29, 0.11, zc + z], top = (z) => [hw - 0.07, 1.26, zc + z], on = (z, u) => { const a = foot(z), b = top(z); return [lerp(a[0], b[0], u), lerp(a[1], b[1], u), a[2]]; };
    for (const z of [-0.17, 0.17]) { fr.push(bar(foot(z), top(z), 0.015, 8), bar(top(z), [hw - 0.03, 1.34, zc + z], 0.015, 8), bar(foot(z), [hw - 0.32, 0.012, zc + z], 0.013, 8)); rb.push(metreUV(new THREE.CylinderGeometry(0.11, 0.11, 0.045, 20), TRS([hw - 0.255, 0.11, zc + z * 1.42], [PI / 2, 0, 0]))); fr.push(metreUV(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 12), TRS([hw - 0.255, 0.11, zc + z * 1.42], [PI / 2, 0, 0]))); }
    for (const u of [0.12, 0.42, 0.72, 1]) fr.push(bar(on(-0.17, u), on(0.17, u), 0.012, 8)); fr.push(bar([hw - 0.255, 0.11, zc - 0.26], [hw - 0.255, 0.11, zc + 0.26], 0.012, 8), bar(on(0, 0.12), on(0, 1), 0.01, 6));
    fr.push(box(0.2, 0.01, 0.38, hw - 0.42, 0.01, zc), box(0.012, 0.05, 0.38, hw - 0.325, 0.03, zc));
    sp.push(box(0.012, 0.52, 0.04, hw - 0.1, 1.0, zc + 0.06), box(0.012, 0.36, 0.04, hw - 0.062, 1.09, zc + 0.065), box(0.03, 0.05, 0.055, hw - 0.1, 0.73, zc + 0.06, 0.006));
    add(merge(fr), R.enamel, { name: 'truck' }); add(merge(rb), R.rubber, { name: 'truck-tyres' }); add(merge(sp), R.strap, { name: 'truck-strap' }); }

  // ================================================================ THE DOOR =======================================================================================
  // ---- the shutter: laths, a bottom rail in amber and black with a rubber lip, two handles (it replaces the flat one; the same params.shutter moves it) ----------
  { const old = group.getObjectByName('dark-shutter'); if (old) old.visible = false; const v = group.getObjectByName('dark-void'); if (v) v.visible = false; }
  const cur = new THREE.Group(); cur.name = 'rich-shutter'; cur.position.set(0, 0, zw); group.add(cur); const cw = 2 * DK.hw - 0.2, yUp = DK.h - 0.105;
  // v11 jaw10 jawstore6: THE DOOR, DESIGNED (review25: "the storage shutter is plain slats and a hazard stripe"). It is a door of THIS building now: five pressed panels of the
  //  place's own blue-grey plate steel in a zinc frame, each with a coffered field and two stiffeners; across the third, at the height of a chest, a slit of wired
  //  glass, black (what is put behind it is not looked at again); the building's stencil across the fourth: STORAGE, and the bay's number; a row of bolt heads on every
  //  rail; two cast hinge-shoes that ride the guides, and a drop beam at its foot: amber and black, a rubber lip, two recessed pulls. (The laths were: 34 zinc
  //  cylinders and a grime sheet. The same group, the same `params.shutter`: nothing in its travel or its timing changes. CITY of laths: globalThis.__oldShutter = true.)
  if (globalThis.__oldShutter) { const laths = [], n = 34, pitch = 0.0745; for (let i = 0; i < n; i++) laths.push(metreUV(new THREE.CylinderGeometry(0.04, 0.04, cw, 10), TRS([0, 0.125 + i * pitch, (hash(i * 11 + 5) - 0.5) * 0.006], [(hash(i * 17 + 2) - 0.5) * 0.5, 0, PI / 2 + (hash(i * 23 + 1) - 0.5) * 0.004], [1, 1, 0.3])));
    add(merge(laths), R.lath, { name: 'laths', to: cur }); }
  else { const plate = [], frame = [], dark = [], glass = [], n = 5, ph = (2.5 - 0.125) / n, y0 = 0.125;
    for (let k = 0; k < n; k++) { const yc = y0 + (k + 0.5) * ph;
      plate.push(box(cw, ph - 0.012, 0.03, 0, yc, 0, 0.004));                                                              // the panel
      for (const s of [-1, 1]) { frame.push(box(cw, 0.045, 0.062, 0, yc + s * (ph / 2 - 0.028), 0, 0.006)); }               // its two rails, proud on both faces
      for (const x of [-cw / 2 + 0.03, cw / 2 - 0.03]) frame.push(box(0.06, ph - 0.012, 0.062, x, yc, 0, 0.006));           // its stiles
      if (k !== 2) for (const x of [-cw / 6, cw / 6]) for (const sz of [-1, 1]) plate.push(box(0.05, ph - 0.11, 0.022, x, yc, sz * 0.024, 0.008));      // two stiffeners, both faces
      if (k !== 2 && k !== 1 /* v11 jaw10 jawstore7: (was 3: the stencil's panel is plain) */) for (const x of [-cw / 3, 0, cw / 3]) for (const sz of [-1, 1]) dark.push(box(cw / 3 - 0.14, ph - 0.2, 0.004, x, yc, sz * 0.0165));      // the coffers' sunk fields
      for (let b = 0; b < 13; b++) for (const s of [-1, 1]) for (const sz of [-1, 1]) frame.push(metreUV(new THREE.CylinderGeometry(0.011, 0.011, 0.008, 6), TRS([-cw / 2 + 0.09 + b * (cw - 0.18) / 12, yc + s * (ph / 2 - 0.028), sz * 0.034], [PI / 2, 0, 0]))); }
    // the slit of wired glass in the third panel, and its frame
    { const yc = y0 + 2.5 * ph; glass.push(box(cw * 0.56, 0.085, 0.036, 0, yc + 0.02, 0)); frame.push(box(cw * 0.56 + 0.07, 0.03, 0.07, 0, yc + 0.02 + 0.058, 0, 0.004), box(cw * 0.56 + 0.07, 0.03, 0.07, 0, yc + 0.02 - 0.058, 0, 0.004), box(0.03, 0.146, 0.07, -cw * 0.28 - 0.02, yc + 0.02, 0, 0.004), box(0.03, 0.146, 0.07, cw * 0.28 + 0.02, yc + 0.02, 0, 0.004)); }
    // the shoes on the guides, the lifting eyes
    for (const s of [-1, 1]) { for (const yy of [0.5, 1.45, 2.3]) frame.push(box(0.07, 0.16, 0.1, s * (cw / 2 - 0.01), yy, 0, 0.012)); frame.push(metreUV(new THREE.TorusGeometry(0.035, 0.009, 6, 14), TRS([s * cw * 0.3, 2.5 + 0.02, 0], [0, 0, 0]))); }
    add(merge(plate), M.steel, { name: 'door-plate', to: cur }); add(merge(frame), R.galv, { name: 'door-frame', to: cur }); if (dark.length) add(merge(dark), M.dark, { name: 'door-coffers', to: cur, cast: false }); add(merge(glass), M.glass, { name: 'door-glass', to: cur, cast: false });
    // the stencil on the fourth panel, on the corridor's face (the building's own font and wear)
    { const cv = stencilCanvas(font, 2048, 384, [{ text: 'STORAGE', x: 800, y: 200, size: 250, track: 0.58 }, { text: '05', x: 1740, y: 200, size: 250, track: 0.58 }], { ink: '#f1ecd6', seed: seed + 31, wear: 0.3 });      // v11 jaw10 jawstore7: (pale and little worn, and on the SECOND panel, 0.84 m up, was the fourth: it is in the frame when the door has landed)
      plane(cw * 0.9, cw * 0.9 * 384 / 2048, decal(canvasTex(cv), { off: -3, rough: 0.8 }), [0, y0 + 1.5 * ph, -0.0345], FACE, 'door-stencil', cur);
      // v11 jaw10 jawstore10: (review27 new 67: the lamp's glare on the pressed panel washed out the 05) the name stands on a band of matt paint: the glare does not cross it
      plane(cw * 0.95, cw * 0.9 * 384 / 2048 * 0.8, new THREE.MeshStandardMaterial({ color: 0x0a111b, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2.5, polygonOffsetUnits: -2.5 }), [0, y0 + 1.5 * ph, -0.0342], FACE, 'door-stencil-band', cur); } }
  { const t = grimeCanvas(seed + 27); t.repeat.set(cw / 7.5, 1); plane(cw, 2.5, decal(t, { rough: 0.95, off: -1 }), [0, 1.36, -0.036], FACE, 'lath-grime', cur); } add(merge([box(cw, 0.085, 0.05, 0, 0.0625, 0, 0.006), bar([-0.5, 0.2, -0.03], [-0.34, 0.2, -0.03], 0.009, 6), bar([0.34, 0.2, -0.03], [0.5, 0.2, -0.03], 0.009, 6)]), M.dark, { name: 'rail', to: cur });
    add(box(cw, 0.022, 0.034, 0, 0.011, 0, 0.008), R.rubber, { name: 'lip', to: cur }); plane(cw, 0.08, hazMat(hazH, cw / 0.36, 1), [0, 0.0625, -0.0262], FACE, 'rail-haz', cur);
  // ---- the frame: tape on the guides, guards on the corners, the sill ---------------------------------------------------------------------------------------------
  for (const s of [-1, 1]) { plane(0.09, 1.3, hazMat(hazV, 1, 1.3 / 0.72), [s * (DK.hw - 0.055), 0.65, zw - 0.0815], FACE, 'tape' + s); add(box(0.075, 1.3, 0.012, s * (DK.hw + 0.04), 0.65, DK.z - 0.006, 0.003), hazMat(hazV, 1, 1.3 / 0.72), { name: 'guard' + s }); }
  plane(2 * DK.hw - 0.24, W - 0.06, decal(sillCanvas(seed + 19), { rough: 0.48, metal: 0.9, opaque: true, off: -3 }), [0, 0.0105, zw], FLOOR, 'sill');
  // ---- the mechanism, on the right pier: motor, gearbox, a chain wheel and the hand chain; its control station; a limit switch at the head of the guide ----------
  { const st = [], dk = [], xm = 1.36, ym = 2.9, zm = DK.z - 0.19;
    st.push(box(0.6, 0.46, 0.02, xm, ym, DK.z - 0.01, 0.004), metreUV(new THREE.CylinderGeometry(0.105, 0.105, 0.3, 20), TRS([xm + 0.06, ym, zm], [0, 0, PI / 2])), box(0.2, 0.25, 0.24, xm - 0.19, ym, zm, 0.02), bar([xm - 0.29, ym, zm], [1.02, ym, zm + 0.06], 0.022, 10));
    for (let i = 0; i < 7; i++) st.push(metreUV(new THREE.CylinderGeometry(0.119, 0.119, 0.008, 20), TRS([xm - 0.05 + i * 0.036, ym, zm], [0, 0, PI / 2])));
    st.push(metreUV(new THREE.CylinderGeometry(0.085, 0.085, 0.022, 18), TRS([xm + 0.235, ym, zm], [0, 0, PI / 2])), box(0.09, 0.07, 0.09, xm + 0.06, ym + 0.13, zm, 0.01));
    for (const [dx, dy] of [[-0.27, -0.2], [0.27, -0.2], [-0.27, 0.2], [0.27, 0.2]]) st.push(metreUV(new THREE.CylinderGeometry(0.014, 0.014, 0.014, 6), TRS([xm + dx, ym + dy, DK.z - 0.026], [PI / 2, 0, 0])));
    // the control station and its conduit
    dk.push(box(0.17, 0.27, 0.095, 1.34, 1.36, DK.z - 0.048, 0.012), bar([1.34, 1.5, DK.z - 0.03], [1.34, 2.67, DK.z - 0.03], 0.012, 8)); for (const y of [1.75, 2.15, 2.5]) dk.push(box(0.05, 0.022, 0.03, 1.34, y, DK.z - 0.02));
    st.push(metreUV(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 14), TRS([1.34, 1.43, DK.z - 0.103], [PI / 2, 0, 0])), metreUV(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 14), TRS([1.34, 1.355, DK.z - 0.103], [PI / 2, 0, 0])), metreUV(new THREE.CylinderGeometry(0.016, 0.016, 0.016, 10), TRS([1.34, 1.285, DK.z - 0.1], [PI / 2, 0, 0])));
    // the limit switch, and the stops bolted to the guides' feet
    dk.push(box(0.07, 0.11, 0.06, DK.hw + 0.13, DK.h - 0.1, DK.z - 0.03, 0.008), bar([DK.hw + 0.1, DK.h - 0.1, DK.z - 0.05], [DK.hw - 0.02, DK.h - 0.16, DK.z - 0.05], 0.006, 6));
    for (const s of [-1, 1]) st.push(box(0.16, 0.012, 0.2, s * (DK.hw + 0.02), 0.006, zw - 0.02), box(0.012, 0.09, 0.16, s * (DK.hw + 0.095), 0.045, zw - 0.02));
    add(merge(st), R.galv, { name: 'mech' }); add(merge(dk), M.dark, { name: 'mech-dark' }); }
  const chain = new THREE.Group(); chain.name = 'rich-chain'; chain.position.set(1.595, 2.9, DK.z - 0.19); group.add(chain);
  { const ch = [], yb = -1.88; for (const dz of [-0.075, 0.075]) ch.push(bar([0, 0, dz], [0, yb, dz], 0.0055, 6)); for (let i = 0; i < 8; i++) { const a = PI * i / 8, b = PI * (i + 1) / 8; ch.push(bar([0, yb - 0.075 * Math.sin(a), -0.075 * Math.cos(a)], [0, yb - 0.075 * Math.sin(b), -0.075 * Math.cos(b)], 0.0055, 6)); }
    add(merge(ch), R.galv, { name: 'chain', to: chain }); }
  // ---- the left pier: the plate, the clipboard, the rail of tags --------------------------------------------------------------------------------------------------
  add(box(0.31, 0.385, 0.005, -1.38, 1.76, DK.z - 0.003), M.dark, { name: 'plate-back', cast: false }); plane(0.3, 0.375, decal(plateCanvas(font, seed + 21), { rough: 0.7, metal: 0.2, opaque: true }), [-1.38, 1.76, DK.z - 0.0065], FACE, 'plate');
  add(merge([box(0.24, 0.33, 0.012, -1.4, 0.98, DK.z - 0.007, 0.004), box(0.1, 0.03, 0.02, -1.4, 1.135, DK.z - 0.018, 0.004)]), M.dark, { name: 'clipboard', cast: false }); plane(0.205, 0.275, decal(sheetCanvas(seed + 23), { opaque: true }), [-1.4, 0.965, DK.z - 0.0145], [0.0, PI, 0.03], 'sheet');
  const tags = []; { const yr = 1.4, st = [bar([-1.63, yr, DK.z - 0.035], [-1.13, yr, DK.z - 0.035], 0.006, 6)]; for (const x of [-1.6, -1.16]) st.push(bar([x, yr, DK.z], [x, yr, DK.z - 0.035], 0.005, 6)); add(merge(st), R.galv, { name: 'tag-rail', cast: false });
    const tg = new THREE.PlaneGeometry(0.055, 0.11); tg.translate(0, -0.1, 0); const wire = new THREE.PlaneGeometry(0.003, 0.05); wire.translate(0, -0.025, 0);
    for (let i = 0; i < 7; i++) { if (i === 2 || i === 5) continue; const nT = 1 + (r() < 0.7 ? 1 : 0) + (r() < 0.4 ? 1 : 0); for (let j = 0; j < nT; j++) { const g = new THREE.Group(), sc = 0.85 + 0.5 * r(); g.position.set(-1.58 + i * 0.07 + (r() - 0.5) * 0.02, yr - 0.006, DK.z - 0.04 - j * 0.004); g.rotation.set(0, PI, 0); g.scale.set(1, sc, 1);
        const m = new THREE.Mesh(tg, r() < 0.2 ? R.blank : R.paper), wm = new THREE.Mesh(wire, R.cable); m.receiveShadow = true; g.add(m, wm); g.userData = { ph: r() * 6.28, am: 0.03 + 0.05 * r(), rate: 0.9 + 0.7 * r(), base: (r() - 0.5) * 0.34 }; group.add(g); tags.push(g); } } }

  // ================================================================ BEHIND THE DOOR ================================================================================
  const rx = 1.27, zB0 = zr + 1.15, nBay = 7, tierY = 2.56;      // units stand at x = +-rx; bay k is at z = zB0 + 0.5 + k (1 m bays, the first a step inside the door)
  { const st = [], dk = [];
    for (const s of [-1, 1]) { for (let k = 0; k <= nBay; k++) for (const x of [1.07, 1.47]) st.push(box(0.05, 4.96, 0.05, s * x, 2.48, zB0 + k));
      for (const [y, h] of [[0.05, 0.06], [tierY - 0.07, 0.1], [4.9, 0.08]]) for (const x of [1.07, 1.47]) st.push(box(0.05, h, nBay, s * x, y, zB0 + nBay / 2));
      dk.push(box(0.44, 0.03, nBay, s * 1.27, tierY - 0.015, zB0 + nBay / 2));
      for (let k = 0; k < nBay; k++) { st.push(bar([s * 1.07, 0.08, zB0 + k], [s * 1.07, tierY - 0.1, zB0 + k + 1], 0.009, 6)); if (k % 2) st.push(bar([s * 1.47, tierY, zB0 + k + 1], [s * 1.47, 4.9, zB0 + k], 0.009, 6)); } }
    // the hoist: a rail under the beams, a trolley, a chain block
    // v11 jaw10 jawstore5: (the hoist is a mesh of its own now: the gallery's lens looks up under it, 0.4 m from a bank: its lit edge was a bright streak over the stored heads.
    //  It is not drawn while out.params.storeGal is set, src/film/outscene.js look())
    const hoist = add(merge([box(0.1, 0.16, zEnd - zr - 0.5, 0.55, 4.84, (zr + zEnd) / 2), box(0.2, 0.12, 0.26, 0.55, 4.7, 27.0, 0.01), box(0.17, 0.24, 0.17, 0.55, 4.52, 27.0, 0.03)]), M.steel, { name: 'hoist' }); group.userData.richHoist = hoist;
    // the far door, COLD STORAGE: a leaf with a small dark port, a push bar, three hinges
    dk.push(box(1.34, 2.34, 0.07, 0, 1.17, zEnd - 0.035), box(0.24, 0.32, 0.012, 0, 1.56, zEnd - 0.112, 0.02)); st.push(box(1.16, 2.22, 0.055, 0, 1.11, zEnd - 0.085, 0.008), bar([-0.46, 1.05, zEnd - 0.15], [0.46, 1.05, zEnd - 0.15], 0.018, 8));
    for (const x of [-0.46, 0.46]) st.push(bar([x, 1.05, zEnd - 0.15], [x, 1.05, zEnd - 0.11], 0.012, 6)); for (const y of [0.3, 1.1, 1.95]) st.push(bar([0.6, y - 0.07, zEnd - 0.1], [0.6, y + 0.07, zEnd - 0.1], 0.016, 8));
    add(merge(st), M.steel, { name: 'store-steel' }); add(merge(dk), M.dark, { name: 'store-dark' });
    plane(1.16, 0.16, hazMat(hazH, 1.16 / 0.4, 1), [0, 0.1, zEnd - 0.1135], FACE, 'far-haz');
    stencil([{ text: 'COLD STORAGE', x: 1024, y: 150, size: 240, track: 0.54 }], 2048, 288, 2.3, [0, 2.82, zEnd - 0.005], FACE, 'cold', { sd: 85, wear: 0.7 }); }
  // v11 jaw10 jawstore3: the count of the held, stencilled over the door on its INSIDE face (the lens inside the store has it over the three as they come in)
  stencil([{ text: 'HELD', x: 470, y: 150, size: 170, track: 0.6 }, { text: '0398', x: 1380, y: 150, size: 250, track: 0.6 }], 2048, 288, 1.9, [0, 3.18, zr + 0.006], [0, 0, 0], 'held-count', { sd: 88, wear: 0.6 });
  // the cradle of one bay (the unit's own frame: it faces +Z, feet at 0): spine, shoulder yoke, waist yoke, foot plate, head pad; the lead to its nape
  const cradle = merge([box(0.05, 1.92, 0.04, 0, 0.96, -0.2), bar([-0.27, 1.38, -0.2], [0.27, 1.38, -0.2], 0.016, 8), bar([-0.27, 1.38, -0.2], [-0.27, 1.38, -0.01], 0.014, 8), bar([0.27, 1.38, -0.2], [0.27, 1.38, -0.01], 0.014, 8),
    bar([-0.21, 1.0, -0.2], [0.21, 1.0, -0.2], 0.016, 8), bar([-0.21, 1.0, -0.2], [-0.21, 1.0, 0.0], 0.014, 8), bar([0.21, 1.0, -0.2], [0.21, 1.0, 0.0], 0.014, 8), box(0.36, 0.02, 0.32, 0, 0.01, 0.0), box(0.11, 0.11, 0.03, 0, 1.6, -0.165, 0.01)]);
  const held = merge([box(0.5, 0.05, 0.012, 0, 1.3, 0.112), box(0.012, 0.05, 0.3, -0.25, 1.3, -0.04), box(0.012, 0.05, 0.3, 0.25, 1.3, -0.04), box(0.37, 0.045, 0.012, 0, 0.99, 0.102), ...sag([0, 1.52, -0.11], [0.02, 2.3, -0.2], -0.06, 0.007, 6)]);      // straps closed over a unit; its lead
  const open = merge([box(0.045, 0.44, 0.012, -0.27, 1.16, 0.0), box(0.045, 0.38, 0.012, 0.27, 1.19, 0.0), box(0.04, 0.3, 0.012, -0.21, 0.85, 0.0), box(0.04, 0.34, 0.012, 0.21, 0.83, 0.0), ...sag([0, 1.25, -0.16], [0.02, 2.3, -0.2], -0.05, 0.007, 6)]);      // straps hanging open: nobody in it yet
  const tagG = metreUV(new THREE.PlaneGeometry(0.055, 0.11), TRS([0.1, 1.2, 0.121], [0.05, 0, 0.12]));
  { const slots = [], empty = new Set(['1,0,0', '1,1,4', '-1,0,3' /* v11 jaw10 jawstore2: (it was '-1,0,2': the empty cradle on the left is the one beside the inside lens, so that the lens sees past it) */, '-1,1,5']); for (const s of [-1, 1]) for (let tier = 0; tier < 2; tier++) for (let k = 0; k < nBay; k++) slots.push({ s, tier, k, m: M4().compose(V3(s * rx, tier ? tierY : 0, zB0 + 0.5 + k), new THREE.Quaternion().setFromAxisAngle(YA, -s * PI / 2), V3(1, 1, 1)), e: empty.has(`${s},${tier},${k}`) });
    const all = slots.map(q => q.m), full = slots.filter(q => !q.e), emp = slots.filter(q => q.e);
    group.add(Object.assign(instanced(cradle, M.steel, all), { name: 'rich-cradles' }), Object.assign(instanced(held, R.strap, full.map(q => q.m), { cast: false }), { name: 'rich-straps' }), Object.assign(instanced(open, R.strap, emp.map(q => q.m), { cast: false }), { name: 'rich-open' }));
    group.add(Object.assign(instanced(tagG, R.paper, full.map(q => q.m), { cast: false }), { name: 'rich-unit-tags' }), Object.assign(instanced(tagG, R.blank, emp.map(q => q.m.clone().multiply(M4().makeTranslation(0.17, 0.2, -0.13))), { cast: false }), { name: 'rich-blank-tags' }));
    // three ways a head hangs
    const kinds = [unitGeo(0.5, 0.1, 0.012), unitGeo(0.3, -0.12, 0.02), unitGeo(0.62, 0.03, 0.0)], by = [[], [], []];
    full.forEach((q, i) => { const sc = 0.955 + 0.075 * hash(i * 13 + seed), yaw = (hash(i * 7 + seed + 3) - 0.5) * 0.16, lean = (hash(i * 5 + seed + 9) - 0.5) * 0.05; by[Math.floor(hash(i * 3 + seed + 1) * 3) % 3].push(q.m.clone().multiply(M4().compose(V3(0, 0, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03, yaw, lean)), V3(sc, sc, sc)))); });
    kinds.forEach((gs, i) => { if (!by[i].length) return; group.add(Object.assign(instanced(gs[0], R.shell, by[i]), { name: 'rich-units' + i }), Object.assign(instanced(gs[1], M.dark, by[i]), { name: 'rich-units-dark' + i }), Object.assign(instanced(gs[2], M.glass, by[i], { cast: false }), { name: 'rich-units-visor' + i })); }); }
  // the sling under the hoist: it swings a little, always
  const sling = new THREE.Group(); sling.name = 'rich-sling'; sling.position.set(0.55, 4.4, 27.0); group.add(sling);
  { add(merge([bar([0, 0, 0], [0, -1.28, 0], 0.007, 6), metreUV(new THREE.TorusGeometry(0.045, 0.011, 8, 16, PI * 1.5), TRS([0, -1.33, 0], [0, PI / 2, 0.8])), bar([0, -1.62, -0.27], [0, -1.62, 0.27], 0.016, 8)]), R.galv, { name: 'hook', to: sling });
    add(merge([...sag([0, -1.37, 0], [0, -1.62, -0.25], -0.02, 0.006, 4), ...sag([0, -1.37, 0], [0, -1.62, 0.25], -0.02, 0.006, 4), box(0.012, 0.5, 0.045, 0, -1.87, -0.24), box(0.012, 0.42, 0.045, 0, -1.83, 0.24), box(0.012, 0.3, 0.045, 0.012, -1.77, -0.2)]), R.strap, { name: 'sling', to: sling }); }

  // ================================================================ THE LIGHT AND THE AIR ==========================================================================
  // One cold tube inside the store, on the left, out of sight of the corridor behind the left pier; it rakes the right-hand rack, the far door and the floor. It flickers.
  P.store ??= 16; P.storeHaze ??= 0.5; P.breath ??= 0.6; P.storeDust ??= 1;
  const tubeAt = V3(-1.3, 2.78, zr + 0.42), tube = new THREE.SpotLight(new THREE.Color(0.70, 0.86, 1.0), P.store, 13.5, 0.98, 0.7, 2); tube.position.copy(tubeAt); tube.target.position.set(1.25, 0.8, zr + 4.9); tube.castShadow = true;
  tube.shadow.mapSize.set(draft ? 512 : 1024, draft ? 512 : 1024); tube.shadow.camera.near = 0.25; tube.shadow.camera.far = 13.5; tube.shadow.bias = -0.0006; tube.shadow.normalBias = 0.02; tube.name = 'rich-tube'; group.add(tube, tube.target);
  add(merge([box(0.07, 0.07, 1.2, -1.6, 2.86, zr + 0.75), box(0.03, 0.03, 1.1, -1.56, 2.8, zr + 0.75)]), M.dark, { name: 'tube-body', cast: false });      // (its body: on the store's left wall, never in a frame of the corridor)
  const hz = fog ? fog.addLight(tube, { scale: P.storeHaze, shadows: true }) : null;
  /** How bright the tube is at time t (0 .. 1.6): a tired tube: it breathes, drops out for a twelfth of a second at a time, strikes again too hard, buzzes. */
  const flick = t => { const k = Math.floor(t * 12), f = t * 12 - k, a = hash(k * 7 + 3), b = hash(k * 7 + 4); let v = 0.62 + 0.2 * Math.sin(t * 2.1) * Math.sin(t * 0.83 + 1);
    if (a < 0.2) v *= 0.06; else if (a > 0.9) v *= 1.5; if (b < 0.3) v *= 0.78 + 0.22 * Math.sin(f * PI * 6); return Math.max(0, v); };
  // the motes: they drift OUT of the doorway, towards the lens of `out_dark`: the store breathes cold into the corridor
  let dust = null;
  try { dust = createDust({ bounds: new THREE.Box3(V3(-1.62, 0.03, 18.4), V3(1.62, 3.3, zr + 5.6)), count: draft ? 9000 : 30000, intensity: 4 * P.storeDust, flowScale: 1.8, flowAmp: 0.22, drift: [0.004, -0.004, -0.07], seed: 41 });
    dust.addLight(tube, { shadow: true }); if (bounce) dust.addLight(bounce); dust.points.name = 'rich-dust'; group.add(dust.points); } catch (e) { console.warn('[outrich] no dust:', e.message); dust = null; }
  // the mist: four thin sheets just over the floor, from a step inside the door to four metres before it; each a drifting noise; unlit, given the tube's own flicker
  // v11 jaw10 jawstore10: THE SKIRT OF DUST. As the door closes its last hand's breadth the air under it is driven out along the corridor floor: a low rolling skirt of dust, knee high, the door's width,
  //  lit by the corridor's light, rolling a metre out and thinning (out.params.storeSkirt = [amount 0..1, age s], set by outscene.js look()). Five sheets standing one behind the other.
  const skirt = [];
  { const cv = canvas(256, 64), g = cv.getContext('2d'), im = g.createImageData(256, 64), d = im.data, a1 = valueNoise(seed + 95, 16), a2 = valueNoise(seed + 96, 32);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 256; x++) { const v = sst(0.4, 0.72, 0.6 * a1(x / 20, y / 10) + 0.4 * a2(x / 9, y / 5)), up = y / 63, fall = Math.pow(up, 2.2) * sst(0, 0.12, up), side = sst(0, 0.1, x / 255) * sst(1, 0.9, x / 255), i = (y * 256 + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(255 * Math.min(1, (0.08 + 1.1 * v) * fall) * side); }
    g.putImageData(im, 0, 0);
    for (let i = 0; i < 5; i++) { const tx = new THREE.CanvasTexture(cv); tx.wrapS = THREE.RepeatWrapping; tx.repeat.set(0.8, 1); tx.offset.x = hash(i + 31); const m = plane(2.5, 0.5, new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, opacity: 0, fog: false, side: THREE.DoubleSide }), [0, 0.25, DK.z - 0.1], FACE, 'skirt' + i); m.receiveShadow = false; m.renderOrder = 8 + i; m.visible = false; skirt.push({ m, tx, i }); } }
  const mist = [];
  { const zA = 16.6, zB = zr + 1.2, mw = 3.2, mk = canvas(128, 256), g = mk.getContext('2d'), im = g.createImageData(128, 256), d = im.data;
    for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const z = lerp(zA, zB, y / 255), xx = (x / 127 - 0.5) * mw, out = Math.max(0, zw - z), along = z > zw ? sst(zB, zB - 0.7, z) : Math.exp(-out / 1.7) * sst(zA, zA + 1.0, z), sg = 0.62 + 0.3 * out, lat = Math.exp(-xx * xx / (2 * sg * sg)) * sst(mw / 2, mw / 2 - 0.35, Math.abs(xx)), i = (y * 128 + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.round(255 * along * lat); }
    g.putImageData(im, 0, 0); const mask = new THREE.CanvasTexture(mk); mask.colorSpace = THREE.NoColorSpace;
    const nz = canvas(256, 256), g2 = nz.getContext('2d'), im2 = g2.createImageData(256, 256), d2 = im2.data, n1 = valueNoise(seed + 90, 16), n2 = valueNoise(seed + 91, 32), n3 = valueNoise(seed + 92, 64);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const v = sst(0.36, 0.78, 0.5 * n1(x / 16, y / 16) + 0.32 * n2(x / 8, y / 8) + 0.18 * n3(x / 4, y / 4)), i = (y * 256 + x) * 4; d2[i] = d2[i + 1] = d2[i + 2] = Math.round(255 * v); d2[i + 3] = 255; }
    g2.putImageData(im2, 0, 0);
    for (let i = 0; i < 4; i++) { const a = new THREE.CanvasTexture(nz); a.colorSpace = THREE.NoColorSpace; a.wrapS = a.wrapT = THREE.RepeatWrapping; a.repeat.set(0.55 + 0.2 * i, 1.0 + 0.3 * i);
      const mat = new THREE.MeshBasicMaterial({ map: mask, alphaMap: a, transparent: true, depthWrite: false, opacity: 0.5, fog: false }), m = plane(mw, zB - zA, mat, [0, 0.035 + 0.06 * i, (zA + zB) / 2], FLOOR, 'mist' + i); m.receiveShadow = false; m.renderOrder = 3 + i;
      mist.push({ m, a, sp: 0.05 + 0.022 * i, ph: hash(i + 77) }); } }

  // v11 jaw10 jawstore2: the plain grey forms give way to the film's own android (globalThis.__noStorePeople = true: the store as storerich left it)
  let people = null;
  if (!globalThis.__noStorePeople) { try { people = await storePeople(engine, { group, DK, W, P, fog, rx, zB0, nBay, tierY, empty: new Set(['1,0,0', '1,1,4', '-1,0,3', '-1,1,5']), tube });
      group.traverse(o => { if (/^rich-units/.test(o.name)) o.visible = false; }); } catch (e) { console.warn('[outrich] no store people:', e.message); people = null; } }
  const api = { tube, flick, dust, get people() { return people; }, tally: tallyCv.userData.count,
    /** Every sub-frame (from out.update). on: 1 while the place is shown. */
    update(t, ctx, on = 1) { const s = clamp(P.shutter || 0), fl = flick(t);
      cur.position.y = yUp * (1 - s);
      tube.intensity = P.store * fl * on; if (hz) hz.scale = P.storeHaze;
      if (ctx && ctx.rand && ctx.spp > 1) tube.position.set(tubeAt.x, tubeAt.y, tubeAt.z + (ctx.rand(14) - 0.5) * 0.9); else tube.position.copy(tubeAt);
      chain.rotation.x = 0.014 * Math.sin(t * 1.9 + 0.4) + 0.05 * s * (1 - s) * Math.sin(t * 23); chain.rotation.z = 0.01 * Math.sin(t * 1.3);
      sling.rotation.x = 0.03 * Math.sin(t * 1.15); sling.rotation.z = 0.018 * Math.sin(t * 0.83 + 1.2);
      for (const g of tags) { const u = g.userData; g.rotation.z = u.base + u.am * Math.sin(t * u.rate + u.ph) + 0.4 * u.am * Math.sin(t * u.rate * 2.7 + u.ph * 3); }
      { const K = P.storeSkirt; for (const q of skirt) { q.m.visible = !!(K && on && K[0] > 0.01 && (P.skirt ?? 0) > 0) /* CUT (out.params.skirt 0): the door's foot is at the very foot of this set-up's frame: on two looks the skirt was first a grey veil over the door, then a smear in a corner. No half-effect. */; if (!q.m.visible) continue; const age = K[1], go = 1 - Math.exp(-age / 0.35), hgt = 0.14 + 0.2 * go + 0.02 * q.i; q.m.scale.set(1 + 0.12 * go, hgt / 0.5, 1); q.m.position.set(0.06 * (q.i - 2), hgt / 2, DK.z - 0.08 - (0.15 + 0.16 * q.i) * go * 1.3); q.m.material.opacity = 0.42 * K[0] * (1 - 0.1 * q.i); q.m.material.color.setRGB(0.55, 0.63, 0.72); q.tx.offset.x = hash(q.i + 31) + 0.25 * age * (q.i % 2 ? 1 : -1); } }      // v11 jaw10 jawstore10: the skirt
      if (dust) dust.update(t, ctx);
      { const hz = group.userData.richHoist; if (hz) hz.visible = !P.storeGal; }      // v11 jaw10 jawstore5
      // v11 jaw10 jawstore2:
      if (people) people.update(t, ctx, on);
      const k = 0.045 * P.breath * (0.3 + 0.7 * fl) * (1 - 0.65 * s) * on * (1 + 0 * (P.storeThud || 0)) /* v11 jaw10 jawstore10: (was 22: a grey smear on the floor for one frame: CUT) */ /* v11 jaw10 jawstore8: (was 9: the dust was not seen on the frames) */ /* v11 jaw10 jawstore7: (the door's landing drives the floor's mist out: dust) */; for (const q of mist) { q.m.visible = k > 0; q.m.material.color.setRGB(0.74 * k, 0.88 * k, k); q.a.offset.set(q.ph + 0.011 * t * (q.ph - 0.5), q.ph * 3 - q.sp * t); }
    } };
  api.update(0, null, 1);
  return api;
}
