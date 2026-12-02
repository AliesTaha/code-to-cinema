// v11 owner21 deskrich: paperprint.js: what a printing works leaves on a form besides its words, and what years leave in the stock.
//   The answer sheet (src/props/handwriting.js) and the blank form (src/props/deskset.js drawForm) both call these two after their own drawing, so every
//   printed word and every ruled box stays exactly where it was; everything here lies in the margins or under the print.
//     paperStock(g, w, h, k, seed)            shives, specks, a faint roller band and foxing in the stock (k = canvas pixels per millimetre)
//     printExtras(g, k, { unit, run })        register crosses, trim ticks, the perforated stub on the left, timing marks beside the ten answer boxes, the works'
//                                             density patches, a red serial struck a hair off register, a dropout tint in the boxes, the office's own box
//   Pure drawing, seeded: the same canvas every time.
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function paperStock(g, w, h, k, seed = 5) {
  const r = rng(seed * 733 + 11); g.save(); g.lineCap = 'round';
  // shives: splinters of wood that survived the pulping, and paler fibres lying on top
  const n = Math.round(w * h / (k * k) / 9);
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, l = (0.2 + r() * r() * 1.9) * k, a = r() * 6.283, dk = r() < 0.62;
    g.strokeStyle = dk ? `rgba(${74 + r() * 30 | 0},${58 + r() * 24 | 0},${36 + r() * 20 | 0},${0.16 + r() * 0.34})` : `rgba(250,247,236,${0.2 + r() * 0.3})`; g.lineWidth = (0.035 + r() * 0.06) * k;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + 0.6) * l * 0.5, y + Math.sin(a + 0.6) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  // specks of ink mist and dirt from the press
  for (let i = 0; i < n / 3; i++) { g.fillStyle = `rgba(50,44,40,${0.12 + r() * 0.3})`; g.beginPath(); g.arc(r() * w, r() * h, (0.03 + r() * r() * 0.11) * k, 0, 6.283); g.fill(); }
  // the feed rollers' band, down the sheet; and a few foxed spots
  for (const x of [0.31, 0.69]) { const gr = g.createLinearGradient((x - 0.012) * w, 0, (x + 0.012) * w, 0); gr.addColorStop(0, 'rgba(120,104,80,0)'); gr.addColorStop(0.5, 'rgba(120,104,80,0.035)'); gr.addColorStop(1, 'rgba(120,104,80,0)'); g.fillStyle = gr; g.fillRect((x - 0.012) * w, 0, 0.024 * w, h); }
  for (let i = 0; i < 9; i++) { const x = r() * w, y = r() * h, rad = (0.5 + r() * 1.6) * k, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(150,104,52,${0.07 + r() * 0.08})`); gr.addColorStop(1, 'rgba(150,104,52,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad); }
  g.restore();
}

export function printExtras(g, k, { unit = '0412', run = 'r41257', mono = 'monospace', sign = 'sans-serif' } = {}) {
  const mm = v => v * k, P = 'rgba(38,52,92,0.86)', Pl = 'rgba(38,52,92,0.5)', RED = 'rgba(150,44,30,0.78)', r = rng(417);
  g.save(); g.textBaseline = 'alphabetic'; g.textAlign = 'left'; try { g.letterSpacing = '0px'; } catch (e) { /* older canvas */ }
  // dropout tint in the ten answer boxes: the second colour, laid a hair off register (0.22 mm right, 0.14 mm down)
  g.fillStyle = 'rgba(196,96,62,0.075)'; for (let i = 0; i < 10; i++) g.fillRect(mm(113.22), mm(37.14 + i * 11.6), mm(17), mm(9.2));
  // register crosses and trim ticks
  g.strokeStyle = P; g.lineWidth = mm(0.09);
  const cross = (x, y, rad) => { g.beginPath(); g.arc(mm(x), mm(y), mm(rad), 0, 6.283); g.moveTo(mm(x - rad * 1.7), mm(y)); g.lineTo(mm(x + rad * 1.7), mm(y)); g.moveTo(mm(x), mm(y - rad * 1.7)); g.lineTo(mm(x), mm(y + rad * 1.7)); g.stroke(); };
  cross(142.6, 5.2, 1.25); cross(142.6, 204.8, 1.25); cross(3.2, 5.2, 1.1); cross(3.2, 204.8, 1.1);
  for (const [x, sx] of [[8.6, 1], [139.6, -1]]) for (const [y, sy] of [[8.6, 1], [201.4, -1]]) { if (x < 20) continue; g.beginPath(); g.moveTo(mm(x), mm(y - sy * 5)); g.lineTo(mm(x), mm(y - sy * 2.6)); g.stroke(); void sx; }
  // the stub: a line of slits down the left edge, and the works' line along it, read from the foot
  g.fillStyle = 'rgba(58,44,30,0.6)'; for (let y = 0.5; y < 210; y += 1.55) { g.beginPath(); g.ellipse(mm(6.6 + (r() - 0.5) * 0.04), mm(y + 0.42), mm(0.11), mm(0.42), 0, 0, 6.283); g.fill(); }
  g.save(); g.translate(mm(4.6), mm(188)); g.rotate(-Math.PI / 2); g.fillStyle = Pl; g.font = `400 ${mm(1.85)}px ${mono}`;
  g.fillText(`STUB   UNIT ${unit}   RUN ${run}   DETACH AFTER SCORING   HALDEN PRINTING OFFICE   FORM CR-4/A   ED. 7`, 0, 0); g.restore();
  // timing marks: one beside each answer box, and a longer one that starts the column
  g.fillStyle = P; g.fillRect(mm(134.4), mm(30.6), mm(3.6), mm(2.4)); for (let i = 0; i < 10; i++) g.fillRect(mm(134.4), mm(37 + i * 11.6 + 3.3), mm(3.6), mm(1.3));
  // the office's own box under the answers
  g.lineWidth = mm(0.2); g.strokeRect(mm(104.6), mm(158), mm(25.4), mm(20)); g.beginPath(); g.moveTo(mm(104.6), mm(168)); g.lineTo(mm(130), mm(168)); g.moveTo(mm(117.3), mm(158)); g.lineTo(mm(117.3), mm(168)); g.stroke();
  g.font = `600 ${mm(1.9)}px ${sign}`; try { g.letterSpacing = `${mm(0.3)}px`; } catch (e) { /* older canvas */ } g.fillStyle = Pl;
  g.fillText('OFFICE USE', mm(104.6), mm(156.6)); g.fillText('SCORE', mm(105.5), mm(160.6)); g.fillText('CHECKED', mm(118.2), mm(160.6)); g.fillText('DISPOSITION', mm(105.5), mm(170.6));
  try { g.letterSpacing = '0px'; } catch (e) { /* older canvas */ }
  // the works' density patches and imprint in the foot margin
  const steps = [0.86, 0.62, 0.4, 0.2, 0.09]; steps.forEach((a, i) => { g.fillStyle = `rgba(38,52,92,${a})`; g.fillRect(mm(58 + i * 2.6), mm(206.1), mm(2.2), mm(1.9)); });
  [0.78, 0.4, 0.16].forEach((a, i) => { g.fillStyle = `rgba(150,44,30,${a})`; g.fillRect(mm(72.4 + i * 2.6), mm(206.1), mm(2.2), mm(1.9)); });
  g.fillStyle = Pl; g.font = `400 ${mm(1.5)}px ${mono}`; g.fillText('HPO 4-57  2M  K+R', mm(82), mm(207.7));
  // the serial, struck in red by a numbering head after the print: uneven, a little turned
  g.save(); g.translate(mm(138.2), mm(7.3)); g.rotate(0.006); g.textAlign = 'right'; g.fillStyle = RED; g.font = `500 ${mm(3.1)}px ${mono}`;
  const serial = 'No ' + String(41257 + (parseInt(String(unit).replace(/\D/g, ''), 10) || 0) * 7).padStart(7, '0'); let x = 0;
  for (let i = serial.length - 1; i >= 0; i--) { g.globalAlpha = 0.72 + 0.28 * r(); g.fillText(serial[i], x, (r() - 0.5) * mm(0.14)); x -= mm(1.95); }
  g.restore(); g.restore();
}
