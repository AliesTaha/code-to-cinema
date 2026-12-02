// ground.js (v11 r3 open2, system `apron`). What is LAID, PAINTED and STANDING on the hero ground, as data and as one painted map for the mirror's shader
// (src/open2/apron/mirror.js): the road's smoothed centre line, the rails of the two sidings, the slot drain along the fence, the long puddle and the other standing
// water, the paint (a hatched sterile strip along the wire, boxes round the portal's feet, slab numbers, the sidings' clearance lines), rubber and oil.
// Everything is in O2 metres. A lens that flies +Z has +X on its LEFT: a word painted for it runs towards -X.
import * as THREE from 'three';
import { APRON, WIRE } from '../map.js';
import { DRIPS } from '../drips.js';
import { strokesOf } from '../register/glyphs.js';
import { hsh, mulberry } from './kit.js';

/** the hero rectangle of the painted map: x0, z0, x1, z1 */
export const HERO_RECT = [-30, -26, 14, 0];
/** rails set flush in the slab (two sidings that end at buffer stops short of the wire): [x0, z0, x1, z1] each */
export const SIDINGS = [{ x: 5.92, z0: -96, z1: -1.9 }, { x: -19.3, z0: -40, z1: -1.9 }], GAUGE = 1.435;
export const RAILS = SIDINGS.flatMap(s => [[s.x - GAUGE / 2, s.z0, s.x - GAUGE / 2, s.z1], [s.x + GAUGE / 2, s.z0, s.x + GAUGE / 2, s.z1]]);
/** the slot drain: z, half width, from x, to x */
export const DRAIN = [-0.92, 0.11, -44, 11.2];
/** the puddles that are placed by hand: [x, z, half x, half z, turn] (the long one is APRON.puddle: three lobes inside its rectangle) */
const P = APRON.puddle;
export const PUDDLES = [
  // THE LONG PUDDLE the dive skims (map.js: x -3.4 .. 1.2, z -8.0 .. -1.2): one water, three lobes
  [-1.25, -6.1, 1.75, 1.75, 0.2], [-0.95, -4.2, 1.95, 1.6, -0.1], [-1.2, -2.45, 2.1, 1.15, 0.05], [-2.65, -1.75, 0.72, 0.65, 0.3],
  // its tongue over the choked slot drain, to the foot of the wire under the route: what the lens skims at 96 to 100
  [-0.9, -0.92, 2.1, 0.45, 0.0],
  // before the portal: a broad shallow sheet that holds the wall of slits under the board
  [-10.2, -6.4, 3.3, 1.9, 0.12], [-13.6, -4.3, 1.5, 0.9, -0.3], [-7.4, -9.6, 1.6, 0.8, 0.4],
  // by the siding and the wagon, and where slabs have settled
  [4.3, -5.2, 0.9, 1.6, 0.1], [7.6, -2.6, 1.3, 0.7, 0.0], [3.1, -12.5, 1.4, 0.9, 0.6], [-5.2, -14.8, 1.8, 1.0, -0.2], [-16.8, -11.5, 1.2, 1.9, 0.3], [-23.5, -6.0, 1.7, 1.1, 0.2], [9.8, -9.4, 1.1, 1.7, -0.4],
  [-17.0, -3.4, 2.7, 0.85, 0.05], [4.4, -1.75, 1.9, 0.6, -0.05], [-6.6, -1.9, 1.7, 0.55, 0.08], [-21.8, -1.6, 2.3, 0.55, 0.0], [-9.0, -11.6, 2.4, 1.1, -0.15], [1.9, -9.6, 1.0, 1.5, 0.3],
  [-11.0, -2.25, 2.7, 0.8, 0.04], [1.95, -3.9, 0.9, 1.3, -0.2],
  [-2.2, -18.5, 2.2, 1.0, 0.1], [-11.5, -19.8, 1.4, 1.2, 0.5], [0.8, -22.6, 1.9, 0.8, -0.3], [-21.0, -18.2, 1.6, 0.9, 0.2], [-26.4, -13.0, 1.0, 1.5, 0.0]];
void P;
/** rings on the long puddle: the drops of drips.js that land on water: at frame f -> up to four [x, z, age (s), strength], the newest first */
export function ringsAt(f) { const out = [];
  for (const d of DRIPS) { if (d.on !== 'water') continue; const ev = d.every || 0;
    for (let k = 0; k < (ev ? 8 : 1); k++) { const fr = d.frame + (ev ? (Math.floor((f - d.frame) / ev) - k) * ev : 0), age = (f - fr) / 24; if (age >= 0 && age < 2.6) out.push([d.at[0], d.at[2], age, 0.9]); } }
  // the apron's own: a few last drops off the portal's truss and off the board's hood into the sheet before it (every one a function of the frame)
  for (let i = 0; i < 5; i++) { const per = 19 + 7 * i, ph = Math.floor(hsh(700 + i) * per), x = -6.2 - 1.55 * i, z = -5.2 - 1.3 * hsh(710 + i) - (i % 2) * 2.1, fr = Math.floor((f - ph) / per) * per + ph, age = (f - fr) / 24; if (age >= 0 && age < 2.2) out.push([x, z, age, 0.6]); }
  out.sort((a, b) => a[2] - b[2]); return out.slice(0, 4); }

/** the road's centre line, rounded: [[x, z, metres along], ...] (n points) */
export function roadLine(n = 16) { const L = [[15.2, 8.0], ...APRON.road.line], pts = [], cr = (a, b, c, d, t) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  const m = L.length - 1; for (let i = 0; i < n; i++) { const u = i / (n - 1) * m, k = Math.min(m - 1, Math.floor(u)), t = u - k, A = L[Math.max(k - 1, 0)], B = L[k], C = L[k + 1], D = L[Math.min(k + 2, m)]; pts.push([cr(A[0], B[0], C[0], D[0], t), cr(A[1], B[1], C[1], D[1], t)]); }
  let s = 0; return pts.map((p, i) => { if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]); return [p[0], p[1], s]; }); }

/** THE PAINTED MAP of the hero ground: r = paint, g = rubber and oil, b = standing water (soft). `px` texels across. */
export function paintGround(px = 4096) {
  const R = HERO_RECT, W = R[2] - R[0], D = R[3] - R[1], cw = px, ch = Math.round(px * D / W), k = cw / W, X = x => (x - R[0]) * k, Z = z => (z - R[1]) * k;
  const mk = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cw, ch); return [c, g]; };
  const [cP, gP] = mk(), [cG, gG] = mk(), [cB, gB] = mk(), rnd = mulberry(1907);
  const seg = (g, x0, z0, x1, z1, w, a = 1, cap = 'butt') => { g.globalAlpha = a; g.lineWidth = w * k; g.lineCap = cap; g.beginPath(); g.moveTo(X(x0), Z(z0)); g.lineTo(X(x1), Z(z1)); g.stroke(); g.globalAlpha = 1; };
  // ---- PAINT (white, road-marking grade, worn in the shader) ----
  gP.strokeStyle = '#fff'; gP.fillStyle = '#fff';
  // the sterile strip along the wire: two lines and a diagonal hatch between them
  const zA = -2.75, zB = -0.42, x0 = -29.5, x1 = 11.0;
  seg(gP, x0, zA, x1, zA, 0.13); seg(gP, x0, zB, x1, zB, 0.10);
  gP.save(); gP.beginPath(); gP.rect(X(x0), Z(zA + 0.14), X(x1) - X(x0), Z(zB - 0.12) - Z(zA + 0.14)); gP.clip();
  for (let x = x0 - 3; x < x1 + 3; x += 1.45) seg(gP, x, zA, x + (zB - zA), zB, 0.19, 0.9);
  gP.restore();
  // a broken guide line 6.2 m out, and an older one, half burnt off, a little askew
  for (let x = x0; x < x1; x += 2.4) seg(gP, x, -6.25, x + 1.2, -6.25, 0.10, 0.9);
  for (let x = x0; x < x1; x += 3.1) seg(gP, x, -9.05 + 0.004 * x, x + 1.9, -9.05 + 0.004 * (x + 1.9), 0.12, 0.28);
  // boxes round the portal's feet (keep clear): an outline and a fine hatch
  for (const l of APRON.portal.legs) { const cx = l[0], cz = l[1] - 0.0, hx = 1.25, z0 = cz - 1.9, z1 = cz + 0.75;
    for (const [a, b, c, d] of [[cx - hx, z0, cx + hx, z0], [cx + hx, z0, cx + hx, z1], [cx + hx, z1, cx - hx, z1], [cx - hx, z1, cx - hx, z0]]) seg(gP, a, b, c, d, 0.09);
    gP.save(); gP.beginPath(); gP.rect(X(cx - hx), Z(z0), 2 * hx * k, (z1 - z0) * k); gP.clip(); for (let u = -4; u < 4; u += 0.42) seg(gP, cx + u, z0, cx + u + (z1 - z0), z1, 0.07, 0.8); gP.restore(); }
  // the sidings: a clearance line either side of each track, and a stop bar before the buffers
  for (const s of SIDINGS) { for (const sx of [-1, 1]) for (let z = Math.max(s.z0, R[1]); z < s.z1 - 0.3; z += 1.6) seg(gP, s.x + sx * 1.55, z, s.x + sx * 1.55, Math.min(z + 0.95, s.z1), 0.08, 0.85);
    seg(gP, s.x - 1.55, s.z1 + 0.25, s.x + 1.55, s.z1 + 0.25, 0.18); }
  // slab numbers, stencilled in the Register's own letters at each slab's corner (they read for a lens that flies +Z)
  const stencil = (text, x, z, cap, a = 0.85) => { const S = strokesOf(text, cap); gP.globalAlpha = a; gP.lineWidth = cap * 0.13 * k; gP.lineCap = 'butt';
    for (const q of S.segs) { const cut = 0.14, dx = q[2] - q[0], dy = q[3] - q[1]; gP.beginPath(); gP.moveTo(X(x - (q[0] + dx * cut)), Z(z + q[1] + dy * cut)); gP.lineTo(X(x - (q[2] - dx * cut)), Z(z + q[3] - dy * cut)); gP.stroke(); } gP.globalAlpha = 1; };
  for (let i = -5; i <= 2; i++) for (let j = 1; j <= 4; j++) { const x = i * 6 - 0.35, z = -j * 6 + 0.4; if (x < R[0] + 1 || z < R[1] + 1) continue; stencil('ABCDEFGH'[j] + String(31 + i), x, z, 0.26, 0.5 + 0.4 * rnd()); }
  stencil('P2', APRON.portal.legs[1][0] + 2.4, -4.6, 0.55, 0.8); stencil('P2', APRON.portal.legs[0][0] + 2.4, -4.6, 0.55, 0.6); stencil('S3', SIDINGS[0].x + 0.42, -3.6, 0.5, 0.75); stencil('S7', SIDINGS[1].x + 0.42, -3.6, 0.5, 0.7);
  // ---- RUBBER AND OIL ----
  gG.strokeStyle = '#fff'; gG.fillStyle = '#fff';
  // the carrier's tyre marks: twin tracks that swing off the road towards the Register's foot, and an older pair along the wire
  const arc = (pts, w, a) => { gG.globalAlpha = a; gG.lineWidth = w * k; gG.lineCap = 'round'; gG.lineJoin = 'round'; gG.beginPath(); pts.forEach((p, i) => (i ? gG.lineTo(X(p[0]), Z(p[1])) : gG.moveTo(X(p[0]), Z(p[1])))); gG.stroke(); gG.globalAlpha = 1; };
  const curve = (f, n = 60) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
  for (const off of [-2.6, -1.9, 1.9, 2.6]) arc(curve(t => [14 - 44 * t, -15.5 - 9.5 * Math.sin(t * 1.9) + off * (1 + 0.15 * Math.sin(t * 7))]), 0.42, 0.55);
  for (const off of [-0.85, 0.85]) { arc(curve(t => [12 - 42 * t, -4.6 + off + 0.25 * Math.sin(t * 9)]), 0.26, 0.33); arc(curve(t => [10 - 40 * t, -11.2 + off + 0.5 * Math.sin(t * 5 + 1)]), 0.3, 0.3); }
  // oil and rust under what stands: blots that have crept along the fall of the slab
  const blot = (x, z, r, a) => { for (let i = 0; i < 9; i++) { const rr = r * (0.35 + 0.65 * rnd()), ax = x + (rnd() - 0.5) * r * 1.6, az = z + (rnd() - 0.5) * r * 1.6 + rr * 0.6; const gr = gG.createRadialGradient(X(ax), Z(az), 0, X(ax), Z(az), rr * k); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); gG.fillStyle = gr; gG.beginPath(); gG.ellipse(X(ax), Z(az), rr * k, rr * k * 1.5, 0, 0, 6.2832); gG.fill(); } };
  blot(SIDINGS[0].x, -4.4, 0.9, 0.5); blot(SIDINGS[0].x, -7.2, 0.7, 0.4); blot(SIDINGS[1].x, -6.0, 0.8, 0.4); for (const l of APRON.portal.legs) blot(l[0], l[1] + 0.2, 0.55, 0.45); blot(9.0, -18.9, 1.1, 0.3); blot(-22.2, -8.6, 1.0, 0.3);
  // ---- STANDING WATER (a soft field: the shader finds the shore) ----
  gB.fillStyle = '#fff'; gB.filter = `blur(${Math.round(0.16 * k)}px)`;
  for (const [x, z, hx, hz, rot] of PUDDLES) { gB.beginPath(); const n = 40; for (let i = 0; i <= n; i++) { const a = i / n * 6.2832, w = 1 + 0.16 * Math.sin(a * 3 + x) + 0.10 * Math.sin(a * 5 + z * 1.7) + 0.06 * Math.sin(a * 9 + x * z), px_ = Math.cos(a) * hx * w, pz_ = Math.sin(a) * hz * w, c = Math.cos(rot), s = Math.sin(rot);
      const qx = X(x + px_ * c - pz_ * s), qz = Z(z + px_ * s + pz_ * c); i ? gB.lineTo(qx, qz) : gB.moveTo(qx, qz); } gB.closePath(); gB.fill(); }
  // (water that lies along the slot drain where its grating is choked, and in the flangeways' ends)
  for (let i = 0; i < 9; i++) { const x = -27 + 38 * hsh(900 + i), l = 0.8 + 2.4 * hsh(910 + i); gB.beginPath(); gB.ellipse(X(x), Z(DRAIN[0] - 0.22), l * k, 0.26 * k, 0, 0, 6.2832); gB.fill(); }
  gB.filter = 'none';
  // ---- one map: r paint, g rubber, b water ----
  const [c, g] = mk(); g.globalCompositeOperation = 'lighter';
  const put = (src, col) => { const [t, tg] = mk(); tg.drawImage(src, 0, 0); tg.globalCompositeOperation = 'multiply'; tg.fillStyle = col; tg.fillRect(0, 0, cw, ch); g.drawImage(t, 0, 0); };
  put(cP, '#ff0000'); put(cG, '#00ff00'); put(cB, '#0000ff');
  const tex = new THREE.CanvasTexture(c); tex.flipY = false; tex.colorSpace = THREE.NoColorSpace; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.anisotropy = 16; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  return { texture: tex, size: [cw, ch] };
}
export const GATE = WIRE.gate;
