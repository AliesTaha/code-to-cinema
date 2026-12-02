// engraver/tex.js (v11 r3 open2, system `engraver`). Surfaces made by this code: height fields drawn into arrays and turned into normal and roughness maps
// (turned steel, a knurl, cast steel, braid, runs of water), and an environment for the engraver's own renders when `air` gives none (rig.env is null in the
// architect's blockout: every material here takes rig.env when it is there).
import * as THREE from 'three';

const hash2 = (x, y, s = 0) => { let h = Math.imul((x | 0) ^ 0x9E3779B9, 0x85EBCA6B) ^ Math.imul((y | 0) + 0x7F4A7C15 + s * 131, 0xC2B2AE35); h ^= h >>> 15; h = Math.imul(h, 0x2C1B3C6D); h ^= h >>> 12; return ((h >>> 0) % 1000003) / 1000003; };
const vnoise = (x, y, s = 0) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(xi, yi, s), b = hash2(xi + 1, yi, s), c = hash2(xi, yi + 1, s), d = hash2(xi + 1, yi + 1, s); return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy; };
const fbm = (x, y, s = 0, o = 4) => { let a = 0.5, v = 0, n = 0; for (let i = 0; i < o; i++) { v += a * vnoise(x, y, s + i * 17); n += a; a *= 0.5; x *= 2.03; y *= 2.03; } return v / n; };

/** A tiling height field h(u, v) in [0, 1] (u, v in 0..1; it must tile) -> { normal, rough } textures. `depth`: how strong the relief is; `rough(h, u, v)` -> 0..1. */
export function reliefMaps(size, hfn, { depth = 1, rough = null, aniso = 8 } = {}) {
  const N = size, H = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) H[y * N + x] = hfn(x / N, y / N);
  const nd = new Uint8Array(N * N * 4), rd = rough ? new Uint8Array(N * N * 4) : null;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, hx = H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)], hy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
    let nx = -hx * depth * N / 64, ny = -hy * depth * N / 64, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    nd[i * 4] = Math.round((nx * 0.5 + 0.5) * 255); nd[i * 4 + 1] = Math.round((ny * 0.5 + 0.5) * 255); nd[i * 4 + 2] = Math.round((nz * 0.5 + 0.5) * 255); nd[i * 4 + 3] = 255;
    if (rd) { const r = Math.round(Math.min(1, Math.max(0, rough(H[i], x / N, y / N))) * 255); rd[i * 4] = 0; rd[i * 4 + 1] = r; rd[i * 4 + 2] = 255; rd[i * 4 + 3] = 255; } }
  const mk = d => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  return { normal: mk(nd), rough: rd ? mk(rd) : null, size: N };
}
/** steel turned on a lathe: fine grooves round the axis (they run along u), with chatter and a few deeper scores; a film of water lies in runs */
export const turned = (size = 512) => reliefMaps(size, (u, v) => { const g = 0.5 + 0.5 * Math.sin(v * 6.2832 * 96 + 2.2 * vnoise(u * 3, v * 40, 1)); const score = Math.pow(vnoise(u * 2, v * 230, 5), 14) * 6; return 0.55 * g + 0.25 * vnoise(u * 160, v * 600, 2) - score; },
  { depth: 0.55, rough: (h, u, v) => 0.34 + 0.22 * vnoise(u * 9, v * 7, 3) - 0.16 * Math.pow(fbm(u * 5, v * 1.2, 7), 2) });
/** a diamond knurl (the retaining ring) */
export const knurl = (size = 256) => reliefMaps(size, (u, v) => { const a = (u * 28 + v * 14) % 1, b = (u * 28 - v * 14 + 64) % 1, ta = Math.abs(a - 0.5) * 2, tb = Math.abs(b - 0.5) * 2; return Math.min(1 - ta, 1 - tb); },
  { depth: 2.4, rough: (h) => 0.30 + 0.35 * (1 - h) });
/** cast steel: an orange-peel skin with pits, and paint that has chipped */
export const cast = (size = 512) => reliefMaps(size, (u, v) => 0.6 * fbm(u * 46, v * 46, 11, 3) + 0.4 * vnoise(u * 140, v * 140, 12) - 2.2 * Math.pow(vnoise(u * 60, v * 60, 14), 12),
  { depth: 0.9, rough: (h, u, v) => 0.42 + 0.30 * fbm(u * 6, v * 6, 15, 3) - 0.22 * Math.pow(fbm(u * 3, v * 0.7, 16), 2) });
/** a braided hose: two families of strands crossing */
export const braid = (size = 256) => reliefMaps(size, (u, v) => { const a = (u * 16 + v * 16) % 1, b = (u * 16 - v * 16 + 32) % 1; const over = (Math.floor(u * 16 + v * 16) + Math.floor(u * 16 - v * 16 + 32)) % 2; return over ? Math.sin(a * Math.PI) : Math.sin(b * Math.PI); },
  { depth: 2.0, rough: (h) => 0.28 + 0.3 * (1 - h) });
/** plain plate with runs of water (the carriage's panels): fine grain; the runs go down v */
export const wetPlate = (size = 512) => reliefMaps(size, (u, v) => 0.5 * fbm(u * 90, v * 90, 21, 3) + 0.5 * vnoise(u * 300, v * 300, 22),
  { depth: 0.35, rough: (h, u, v) => { const run = Math.pow(fbm(u * 14, v * 1.1, 23, 3), 2.2); return 0.46 + 0.2 * vnoise(u * 5, v * 5, 24) - 0.34 * run; } });

/** A map of colour for the carriage's skin: gunmetal paint, chipped at edges to bare steel, stencils in a pale grey, bolt rows, seams: one canvas, in metres. */
export function panelColor(wM, hM, px, draw) { const c = document.createElement('canvas'); c.width = Math.round(wM * px); c.height = Math.round(hM * px); const g = c.getContext('2d'); draw(g, px, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }

/** An environment for the engraver's own pictures while `air` gives none: the night as the hero plate sees it. The steel of the Register fills the half of the
 *  sphere behind the plate (dark, with the lit band high on it and the gallery's sodium low); the open half has the last blue of the sky over a horizon of haze,
 *  the wall of lit slits far off and a few sodium masts. In WORLD axes (= O2's: no turn). `n`: the plate's outward normal [x, y, z]. */
export function fallbackEnv(renderer, n) {
  const W = 256, H = 128, d = new Float32Array(W * H * 4), nx = n[0], nz = n[2];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const u = (x + 0.5) / W, v = (y + 0.5) / H, th = v * Math.PI, ph = u * 2 * Math.PI - Math.PI;
      // three's equirect: dir = (sin(th) sin(ph)... ) we only need a consistent pair: x = -sin(th) cos(ph), z = sin(th) sin(ph), y = cos(th)
      const dy = Math.cos(th), st = Math.sin(th), dx = -st * Math.cos(ph), dz = st * Math.sin(ph), out = dx * nx + dz * nz, i = (y * W + x) * 4;
      let r, g, b; const el = Math.asin(dy);
      if (out > -0.02) { const hz = Math.exp(-Math.max(el, 0) * 4.5), k = el < 0 ? 0.25 : 1; r = k * (0.035 + 0.16 * hz); g = k * (0.055 + 0.27 * hz); b = k * (0.11 + 0.50 * hz);
        if (el > -0.03 && el < 0.30) { const s = hash2(x * 3, y * 3, 5); if (s > 0.80) { const q = 9 * (s - 0.80) / 0.20; r += 0.84 * q; g += 0.92 * q; b += q; } }      // the wall of slits, the city
        if (el > 0.0 && el < 0.22 && hash2(x, y, 9) > 0.985) { r += 40; g += 24; b += 9.6; } }      // sodium masts
      else { r = 0.012; g = 0.016; b = 0.024; if (el > 0.25 && el < 0.85) { const q = Math.sin((el - 0.25) / 0.6 * Math.PI); r += 7.0 * q; g += 4.2 * q; b += 1.7 * q; } }      // the steel, and the lit band over the gallery
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 1; }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true;
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(t).texture; pm.dispose(); t.dispose(); return env;
}
