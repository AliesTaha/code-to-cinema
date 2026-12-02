// plate/env.js (v11 r3 open2, system `plate`). WHAT THE WET STEEL AND THE BEADS MIRROR, WHEN `air` HAS NOT GIVEN AN ENVIRONMENT YET.
// rig.env is `air`'s (the sky, the moon, the lamps' glows, prefiltered). In the architect's blockout it is null, and a wet metal plate without an environment is
// a black plate. So: a STAND-IN made from the map (no picture, no file): the night's sky as the blockout's dome has it, and, where the map says they are as seen
// from the hero plate: the wall of ten thousand lit slits beyond the fence, the yard's and the apron's sodium masts, the perimeter lamps, the portal's white
// board, the gallery's floods under the hero line, the four older Registers as pillars of pins, the moon. Levels are the light table's `glow` values.
// The plate uses it ONLY while rig.env is null (plate.js): when `air` hands over a real environment the stand-in is never built.
//   makeEnv(renderer, map, lightsAt) -> { pmrem (a THREE texture for material.envMap), equirect, bytes }
import * as THREE from 'three';

const hash = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };

export function makeEnv(renderer, map, lightsAt) {
  const W = 2048, H = 1024, data = new Float32Array(W * H * 4), T = lightsAt(0), O = map.REGISTER.H, R = map.REGISTER, WALL = map.WALL;
  // ---- the sky (the blockout dome's own gradient: the last blue low in the west) and the wet apron under the horizon ----
  for (let j = 0; j < H; j++) { const th = Math.PI * (j + 0.5) / H, y = Math.cos(th), sy = Math.sin(th);
    for (let i = 0; i < W; i++) { const ph = 2 * Math.PI * (i + 0.5) / W - Math.PI, x = sy * Math.sin(ph), z = sy * Math.cos(ph), k = (j * W + i) * 4;      // (equirect as three reads it: u = atan2(z, x) / 2pi + 0.5: set below through dirOf)
      const low = Math.exp(-Math.max(y, 0) * 5.5), west = 0.5 + 0.5 * (0.75 * x + 0.66 * z); let r = 8 * (0.006 + 0.020 * low * west), g = 8 * (0.009 + 0.034 * low * west), b = 8 * (0.018 + 0.070 * low * (0.3 + 0.7 * west));
      if (y < 0) { const m = Math.min(1, -y * 6); r = r * (1 - m) + 0.030 * m; g = g * (1 - m) + 0.036 * m; b = b * (1 - m) + 0.050 * m; }      // the wet ground: dark, a little of the sky in it
      data[k] = r; data[k + 1] = g; data[k + 2] = b; data[k + 3] = 1; } }
  // three's equirect lookup: uv.x = atan(dir.z, dir.x) / 2pi + 0.5, uv.y = asin(dir.y) / pi + 0.5 (flipY false for a data texture: row 0 is v = 0, the nadir)
  // The loop above wrote row j as polar angle from +Y (j = 0 the zenith) and column i as atan2(x, z): re-map into three's convention here, once.
  const out = new Float32Array(W * H * 4);
  const dirOf = (i, j) => { const u = (i + 0.5) / W, v = (j + 0.5) / H, a = (u - 0.5) * 2 * Math.PI, e = (v - 0.5) * Math.PI; return [Math.cos(e) * Math.cos(a), Math.sin(e), Math.cos(e) * Math.sin(a)]; };
  const srcAt = d => { const th = Math.acos(Math.max(-1, Math.min(1, d[1]))), ph = Math.atan2(d[0], d[2]); const j = Math.min(H - 1, Math.max(0, Math.floor(th / Math.PI * H))), i = ((Math.floor((ph + Math.PI) / (2 * Math.PI) * W) % W) + W) % W; return (j * W + i) * 4; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i) * 4, s = srcAt(dirOf(i, j)); out[k] = data[s]; out[k + 1] = data[s + 1]; out[k + 2] = data[s + 2]; out[k + 3] = 1; }
  const pix = d => { const u = Math.atan2(d[2], d[0]) / (2 * Math.PI) + 0.5, v = Math.asin(Math.max(-1, Math.min(1, d[1]))) / Math.PI + 0.5; return [u * W, v * H]; };
  /** a lamp at an O2 place: a soft disc of `rad` radians, radiance col x lev (energy kept if it is smaller than a texel) */
  const lamp = (p, size, col, lev) => { const dx = p[0] - O[0], dy = p[1] - O[1], dz = p[2] - O[2], dist = Math.hypot(dx, dy, dz), d = [dx / dist, dy / dist, dz / dist]; if (d[0] * R.n[0] + d[2] * R.n[2] < -0.05) return;      // (behind the wall)
    let rad = Math.atan2(size / 2, dist), tex = Math.PI / H, gain = 1; if (rad < 0.8 * tex) { gain = (rad / (0.8 * tex)) ** 2; rad = 0.8 * tex; }
    const [cx, cy] = pix(d), rp = rad / tex, ce = Math.max(0.05, Math.cos(Math.asin(d[1]))), rx = Math.ceil(rp / ce) + 1, ry = Math.ceil(rp) + 1;
    for (let y = Math.floor(cy) - ry; y <= cy + ry; y++) { if (y < 0 || y >= H) continue; for (let x = Math.floor(cx) - rx; x <= cx + rx; x++) { const xx = ((x % W) + W) % W, q = Math.hypot((x + 0.5 - cx) * ce, y + 0.5 - cy) / rp, w = q < 1 ? gain * (1 - q * q * q) : 0; if (!w) continue; const k = (y * W + xx) * 4; out[k] += col[0] * lev * w; out[k + 1] += col[1] * lev * w; out[k + 2] += col[2] * lev * w; } } };
  // the wall of slits: every lit pane (88 % of them), as the windows' white
  for (let i = WALL.i0; i <= WALL.i1; i++) for (let k = 0; k < WALL.floors; k++) { if (hash(i * 131 + k * 7919) < 0.12) continue; if (k === 9 && i <= 0 && i >= -3) continue; const c = map.windowCentre(i, k); lamp(c, 0.62, T.windows.color, T.windows.radiance); }
  for (const m of T.masts) lamp(m.pos, 1.2, m.color, m.glow);
  for (const m of T.apronMasts) lamp(m.pos, 1.0, m.color, m.glow);
  for (const m of T.lamps) lamp(m.pos, 0.6, m.color, m.glow);
  lamp(T.gate.pos, 5.0, T.gate.color, T.gate.glow);
  // the portal's board: a rectangle of white phosphor
  { const B = map.APRON.portal.board; for (let a = -4; a <= 4; a++) for (let b = -1; b <= 1; b++) lamp([B.centre[0] + a, B.centre[1] + b * 0.9, B.centre[2]], 1.3, T.board.color, T.board.glow * 0.55); }
  // the gallery's floods (their glass is seen from the wall they light), every 2.4 m along the kerb
  { const G = R.gallery; for (let k = -14; k <= 14; k++) lamp(map.arcToO2(0.3 + k * G.floods.every, G.floods.y, G.floods.w), 0.30, T.floods[0].color, T.floods[0].glow); }
  // the four older Registers: pillars of pins, each fuller of light
  R.older.forEach((o, j) => { const n = Math.round(1400 * o.stars); for (let i = 0; i < n; i++) { const a = 2 * Math.PI * hash(j * 7717 + i * 13), y = 2 + 164 * Math.pow(hash(j * 911 + i * 29), 0.8); lamp([o.at[0] + Math.sin(a) * R.R, y, o.at[1] + Math.cos(a) * R.R], 1.6, T.pins.color, T.pins.far * 0.5); } });
  const half = new Uint16Array(W * H * 4); for (let i = 0; i < out.length; i++) half[i] = THREE.DataUtils.toHalfFloat(Math.min(out[i], 60000));
  const eq = new THREE.DataTexture(half, W, H, THREE.RGBAFormat, THREE.HalfFloatType); eq.mapping = THREE.EquirectangularReflectionMapping; eq.colorSpace = THREE.LinearSRGBColorSpace; eq.minFilter = eq.magFilter = THREE.LinearFilter; eq.generateMipmaps = false; eq.wrapS = THREE.RepeatWrapping; eq.needsUpdate = true;
  const gen = new THREE.PMREMGenerator(renderer), prevRT = renderer.getRenderTarget(), rt = gen.fromEquirectangular(eq); renderer.setRenderTarget(prevRT); gen.dispose(); eq.dispose();
  rt.texture.name = 'open2-plate-env-standin';
  return { pmrem: rt.texture, bytes: rt.width * rt.height * 8 };
}
