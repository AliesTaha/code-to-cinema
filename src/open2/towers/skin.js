// towers/skin.js (v11 towers). ONE material for every tower of the opening: the Registers' wet gunmetal (the hero Register's own light table and its two mirrors:
// src/open2/register/steel.js GLSL, regShade), and on it what says what the building IS:
//   kind 0   A WALL OF CELLS. Rings of 6 m (the hero Register's own module): a dark joint at each ring's foot, three tiers of plates with A SLIT OF LIGHT a cell
//            (0.5 x 1.6 m: cold white as the wall's windows, or warm, or dark; a few stutter as a candidate wakes; in some rings a row goes dark cell by cell and comes
//            back on), a name plate under each slit, a cast rim band, a drip lip that catches the sky; panel joints, plates of slightly different steel, the rain's
//            streaks under every lip and bright runs of water; THE LEVEL'S NUMBER stencilled 2.6 m tall four times round each ring.
//            Everything is band-limited by the pixel's footprint: at any distance a ring is what its parts add up to (no sparkle, no moire).
//   kind 1   steel fittings (shafts, fins, trusses, booms): panels, streaks
//   kind 2   glass that shines (a lift cabin's windows, a bridge's, a door, a beacon): its radiance, mullions, a slow blink for beacons
//   kind 3   decks and roofs: dark, wet, puddled
// uTw = the towers' own clock in seconds (towers.js: the film's time, not the slowed clock of the held sky: a lift keeps climbing while the rain hangs).
// uLv = [cold slits, warm slits, glass and beacons, the slits' spill on the steel]: multipliers (?k={"o2":{"towers":{"lv":[..]}}}).
import * as THREE from 'three';
import { GLSL } from '../register/steel.js';
import { ADV, CELL, codeOf } from '../register/atlas.js';
import { REGISTER } from '../map.js';
// v11 towers6: THE TALLY's two lines (map.js REGISTER.band.tally: whatever the cast band says), as glyph codes for kind 5
const TALLY = [REGISTER.band.tally.held, REGISTER.band.tally.released].map(t => Array.from(t.padEnd(16, ' ').slice(0, 16)).map(ch => codeOf(ch)));
// v11 towers7: kind 6: three lines of 22: the place's name (the cast band's own two lines in one) and the tally
const BOARD3 = [REGISTER.band.lines.map(l => l.text).join(' '), REGISTER.band.tally.held, REGISTER.band.tally.released].map(t => { const pad = Math.max(0, Math.floor((22 - t.length) / 2)); return Array.from((' '.repeat(pad) + t).padEnd(22, ' ').slice(0, 22)).map(ch => codeOf(ch)); }).flat();

export const RING = 6.0;
/** U: the Register's shared uniforms (register/steel.js UNIFORMS(): the light table). opts.wall = false: this set stands where the wall of slits is not what its
 *  wet steel mirrors (north of the wall: the city). */
export function towerSkin(U, { wall = true, lv = [1, 1, 1, 1] } = {}) {
  const uniforms = { ...U, uTw: { value: 0 }, uLv: { value: new THREE.Vector4(lv[0], lv[1], lv[2], lv[3]) }, uAir: { value: new THREE.Vector4(0, 0, 0, 0) }, uPool: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, -999, 0, 0)) },
    uSkyDir: { value: new THREE.Vector3(0, 1, 0) }, uSkyE: { value: new THREE.Vector3(0, 0, 0) }, uGoldE: { value: new THREE.Vector3(0, 0, 0) },
    tSkyMirror: { value: null }, tGlyphT: { value: null }, uOpt: { value: new THREE.Vector2(0, 0) } };      // v11 towers4: the sky alone as a cube (skyr5's rig.skyMirror), the Register's glyph atlas (kind 4: a sign), and [mirror there, atlas there]      // v11 towers3: the vast moon's lit limb (the way to it, its colour x lux: skyr5's rig.skyLight, or towers.js's own stand-in), the hologram's gold from above      // v11 towers2: uAir = [metres from the lens where the towers' own haze begins, its density a metre, its level, 0]; uPool = the lights that move (O2 metres, candela)
  if (!wall) uniforms.uWall = { value: new THREE.Vector4(0, 0, 0, 0) };
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms,
    vertexShader: /* glsl */`uniform vec3 uO2; attribute vec4 aK; attribute vec3 aE; varying vec3 vP, vN, vE; varying vec2 vUV; varying vec4 vK;
      void main() { vUV = uv; vK = aK; vE = aE; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz - uO2; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * (modelViewMatrix * vec4(position, 1.0)); }`,
    fragmentShader: /* glsl */`
      ${GLSL}
      uniform float uTw; uniform vec4 uLv, uAir; uniform vec4 uPool[6]; varying vec3 vP, vN, vE; varying vec2 vUV; varying vec4 vK;
      // v11 towers2: the lights that move (a lift cabin's windows, the engraver's arc: its candela is negative: it stutters): a pool on the steel they pass
      vec3 pools(Surf s) { vec3 sum = vec3(0.0); for (int i = 0; i < 6; i++) { float cd = uPool[i].w; if (cd == 0.0) continue; vec3 Lv = uPool[i].xyz - s.p; float d2 = dot(Lv, Lv); if (d2 > 900.0) continue; float dl = sqrt(d2), rng = 1.0 - smoothstep(18.0, 30.0, dl);
          vec3 col = cd < 0.0 ? vec3(1.0, 0.74, 0.46) * (0.25 + 0.75 * h11(floor(uTw * 48.0) * 1.31 + 7.0)) : vec3(1.0, 0.60, 0.26); sum += litBy(s, Lv / dl, col * abs(cd) * rng / max(d2, 1.0)); } return sum; }
      // v11 towers3: the sky's own lights on the steel: the vast moon's lit limb, hard (the wet sheen on the side that faces it); the gold breath from above
      // v11 towers4: kind 4: A SIGN: a dark plate with a number in the Register's own letter (register/atlas.js), lit: vK.z = the number, vK.w = its capitals' height (m); uv = metres from its middle
      uniform samplerCube tSkyMirror; uniform sampler2D tGlyphT; uniform vec2 uOpt;
      float signInk(vec2 q, float number, float cap, vec2 px) { if (uOpt.y < 0.5) return 0.0; float k = cap / 0.022, adv = ${ADV.toFixed(7)} * k, X = q.x + adv, gs = X + ${(-CELL.x0).toFixed(7)} * k, cs = floor(gs / adv), gy = (q.y + 0.5 * cap + 0.005 * k) / (0.032 * k);
        if (cs < 0.0 || cs > 1.0 || gy < 0.0 || gy > 1.0) return 0.0; float code = 27.0 + (cs < 0.5 ? floor(number / 10.0) : mod(number, 10.0));
        float d = textureLod(tGlyphT, (vec2(mod(code, 8.0), floor(code / 8.0)) + clamp(vec2(gs / adv - cs, gy), 0.009, 0.991)) / vec2(8.0, 5.0), 0.0).x * k; float h = 1.5 * k, pw = max(max(px.x, px.y) * 1000.0, 1e-3); return clamp((min(d + 0.5 * pw, h) - max(d - 0.5 * pw, -h)) / pw, 0.0, 1.0); }
      // v11 towers6: kind 5: THE TALLY BOARD: the cast band's two lines (HELD ... / DEPLOYED ...) on a dark plate, lit: vK.w = the capitals' height (m); uv = metres from its middle
      const int TL0[16] = int[16](${TALLY[0].join(', ')}); const int TL1[16] = int[16](${TALLY[1].join(', ')});
      float tallyInk(vec2 q, float cap, vec2 px) { if (uOpt.y < 0.5) return 0.0; float k = cap / 0.022, adv = ${ADV.toFixed(7)} * k, line = q.y > 0.0 ? 0.0 : 1.0, yb = q.y - (line < 0.5 ? 0.22 * cap + 0.0 : -1.42 * cap), X = q.x + 8.0 * adv, gs = X + ${(-CELL.x0).toFixed(7)} * k, cs = floor(gs / adv), gy = (yb + 0.005 * k) / (0.032 * k);
        if (cs < 0.0 || cs > 15.0 || gy < 0.0 || gy > 1.0) return 0.0; int ci = int(cs); float code = float(line < 0.5 ? TL0[ci] : TL1[ci]); if (code < 0.5) return 0.0;
        float d = textureLod(tGlyphT, (vec2(mod(code, 8.0), floor(code / 8.0)) + clamp(vec2(gs / adv - cs, gy), 0.009, 0.991)) / vec2(8.0, 5.0), 0.0).x * k; float h = 1.5 * k, pw = max(max(px.x, px.y) * 1000.0, 1e-3); return clamp((min(d + 0.5 * pw, h) - max(d - 0.5 * pw, -h)) / pw, 0.0, 1.0); }
      const int TB3[66] = int[66](${BOARD3.join(', ')});
      float boardInk(vec2 q, float cap, vec2 px) { if (uOpt.y < 0.5) return 0.0; float k = cap / 0.022, adv = ${ADV.toFixed(7)} * k, line = q.y > 0.95 * cap ? 0.0 : q.y > -0.95 * cap ? 1.0 : 2.0, yb = q.y - (1.45 - 1.9 * line) * cap, X = q.x + 11.0 * adv, gs = X + ${(-CELL.x0).toFixed(7)} * k, cs = floor(gs / adv), gy = (yb + 0.005 * k) / (0.032 * k);
        if (cs < 0.0 || cs > 21.0 || gy < 0.0 || gy > 1.0) return 0.0; float code = float(TB3[int(line) * 22 + int(cs)]); if (code < 0.5) return 0.0;
        float d = textureLod(tGlyphT, (vec2(mod(code, 8.0), floor(code / 8.0)) + clamp(vec2(gs / adv - cs, gy), 0.009, 0.991)) / vec2(8.0, 5.0), 0.0).x * k; float h = 1.5 * k, pw = max(max(px.x, px.y) * 1000.0, 1e-3); return clamp((min(d + 0.5 * pw, h) - max(d - 0.5 * pw, -h)) / pw, 0.0, 1.0); }
      uniform vec3 uSkyDir, uSkyE, uGoldE; vec3 skyLit(Surf s) { vec3 c = vec3(0.0); if (uSkyE.x + uSkyE.y + uSkyE.z > 0.0) c += litBy(s, uSkyDir, uSkyE * smoothstep(0.0, 0.12, dot(s.Ng, uSkyDir))); if (uGoldE.x > 0.0) c += (s.albedo / PI * 4.0 + s.f0 * 0.25) * uGoldE * (max(s.N.y, 0.0) * 0.7 + 0.3); return c; }
      // v11 towers2: the air between the towers: beyond uAir.x metres a tower goes pale towards the night's own colour (depth by haze: the far Register behind the near one)
      vec3 air(vec3 c) { if (uAir.y <= 0.0) return c; float d = length(cameraPosition - (vP + uO2)); return mix(c, mix(vec3(dot(uSkyA, vec3(0.3333))), uSkyA, 0.8) / PI * uAir.z, 1.0 - exp(-max(d - uAir.x, 0.0) * uAir.y)); }
      const float RH = ${RING.toFixed(1)};
      // how much of a pixel 'px' wide, its middle at x, lies inside |x| < h
      float cover(float x, float h, float px) { px = max(px, 1e-4); return clamp((min(x + 0.5 * px, h) - max(x - 0.5 * px, -h)) / px, 0.0, 1.0); }
      // the same for slabs that repeat every 'period' (their middles at whole periods): far away it is their share of the wall
      float per(float x, float period, float h, float px) { float q = (fract(x / period + 0.5) - 0.5) * period; return mix(cover(q, h, px), 2.0 * h / period, smoothstep(0.5, 1.0, px / period)); }
      float bx(vec2 p, vec2 c, vec2 h, vec2 px) { return cover(p.x - c.x, h.x, px.x) * cover(p.y - c.y, h.y, px.y); }
      // a stencilled digit (seven bars, each cut by a stencil's bridge): p in a box of half-size (0.5, 1)
      float digit(vec2 p, float d, vec2 px) { int n = int(d + 0.5); const int SEG[10] = int[10](126, 48, 109, 121, 51, 91, 95, 112, 127, 123); int m = SEG[n]; float s = 0.0;
        if ((m & 64) != 0) s = max(s, bx(p, vec2(0.0, 0.88), vec2(0.36, 0.11), px)); if ((m & 1) != 0) s = max(s, bx(p, vec2(0.0, 0.0), vec2(0.30, 0.10), px)); if ((m & 8) != 0) s = max(s, bx(p, vec2(0.0, -0.88), vec2(0.36, 0.11), px));
        if ((m & 2) != 0) s = max(s, bx(p, vec2(-0.39, 0.46), vec2(0.11, 0.33), px)); if ((m & 32) != 0) s = max(s, bx(p, vec2(0.39, 0.46), vec2(0.11, 0.33), px));
        if ((m & 4) != 0) s = max(s, bx(p, vec2(-0.39, -0.46), vec2(0.11, 0.33), px)); if ((m & 16) != 0) s = max(s, bx(p, vec2(0.39, -0.46), vec2(0.11, 0.33), px));
        return s * (1.0 - bx(p, vec2(0.0, 0.0), vec2(0.035, 1.2), px) * step(0.2, abs(p.y)) * step(abs(p.x), 0.2)); }
      void main() { vec3 Ng = normalize(vN), V = normalize(cameraPosition - (vP + uO2)); if (dot(Ng, V) < 0.0) Ng = -Ng; float kind = floor(vK.x + 0.5), seed = vK.y;
        Surf s; s.p = vP; s.Ng = Ng; s.V = V; s.N = Ng; s.occ = 1.0; s.flood = 0.0; s.coat = 0.75; vec3 emit = vec3(0.0); float alpha = 1.0;
        if (kind < 0.5) {
          float pitch = vK.z, nC = max(vK.w, 1.0), y = vUV.y, kf = floor(y / RH), yr = y - kf * RH, cu = vUV.x, ci = floor(cu), cx = (cu - ci - 0.5) * pitch, arc = cu * pitch;
          vec2 px = max(vec2(fwidth(cu) * pitch, fwidth(y)), vec2(1e-3)); float pm = max(px.x, px.y);
          // ---- the ring's parts
          float foot = 1.0 - smoothstep(0.30 - 0.5 * px.y, 0.30 + 0.5 * px.y, yr), band = smoothstep(4.2 - 0.5 * px.y, 4.2 + 0.5 * px.y, yr), lip = smoothstep(5.78 - 0.5 * px.y, 5.78 + 0.5 * px.y, yr), plates = (1.0 - band) * (1.0 - foot);
          // plates: three tiers, two a cell: each of its own heat of steel; joints between them
          float tier = floor((yr - 0.30) / 1.30), pc = floor(cu * 2.0), ph = h21(vec2(pc, tier + kf * 3.0) + seed * 13.1);
          float joint = max(1.0 - per(arc - pitch * 0.25, pitch * 0.5, pitch * 0.25 - 0.022, px.x), 1.0 - per(yr - 0.95, 1.30, 0.65 - 0.022, px.y)) * plates;
          // the rain: streaks that hang from every lip and from the band's foot (longest just under them), and bright runs of water
          float n1 = fbm(vec2(arc * 0.21 + seed * 7.0, kf * 3.1), px.x * 0.21), st = fbm(vec2(arc * 1.7 + seed * 3.0, y * 0.045), px.x * 1.7) + 0.5 * fbm(vec2(arc * 6.1, y * 0.11 + seed), px.x * 6.1);
          float hang = plates * exp(-(4.2 - yr) * 0.55) + 0.35 * band * exp(-(5.78 - yr) * 1.6), dirt = smoothstep(0.02, 0.34, st + 0.42 * hang - 0.12) * (0.35 + 0.65 * max(hang, 0.25));
          float run = smoothstep(0.70, 0.78, vnoise(vec2(arc * 3.3 + seed * 11.0, kf * 5.0 + floor(y / 31.0)))) * clamp(1.0 - px.x / 0.6, 0.0, 1.0);
          // ---- the level's number, four times round: two cells wide, 2.6 m tall
          float every = max(abs(vE.z), 4.0), gi = mod(ci, every), inNum = step(gi, 1.5); float num = 0.0;
          if (inNum > 0.5 && plates > 0.0) { float lvl = mod(kf + 1.0, 100.0); vec2 q = vec2((gi + fract(cu)) * pitch - pitch, yr - 2.25) / 1.3, qp = px / 1.3; num = max(digit(q - vec2(-0.62, 0.0), floor(lvl / 10.0), qp), digit(q - vec2(0.62, 0.0), mod(lvl, 10.0), qp)) * (0.55 + 0.45 * smoothstep(-0.1, 0.25, st + 0.2)); }
          // ---- the cell's slit and its name plate
          float slit = bx(vec2(cx, yr), vec2(0.0, 2.35), vec2(0.25, 0.80), px) * (1.0 - inNum), plate = bx(vec2(cx, yr), vec2(0.0, 1.05), vec2(0.42, 0.20), px) * (1.0 - inNum);
          vec2 id = vec2(ci, kf); float h1 = h21(id + seed * 17.3), h2 = h21(id * 1.7 + seed * 5.1 + 3.3), h3 = h21(id * 2.3 + seed * 9.7 + 1.1);
          float dn = step(1.5, vE.y), wm = vE.y - 2.0 * dn, share = vE.x * (0.30 + 1.5 * h11(kf * 1.31 + seed)), lit = step(h1, share), warm = step(h2, wm);
          // a row that goes dark cell by cell, and comes back on (one ring in nine)
          float rowOn = step(0.89, h11(kf * 7.7 + seed * 3.3)); if (rowOn > 0.5) { float fr = mod(uTw * 15.0 + h11(kf + seed) * 2.0 * nC, 2.0 * nC); lit = max(lit, step(h1, 0.8)); lit *= 1.0 - step(ci, fr) * step(fr - nC, ci); }
          // a candidate wakes: a dark cell stutters
          float wake = (1.0 - lit) * step(0.972, h3) * step(0.42, h11(floor(uTw * 9.0 + h2 * 40.0) + h1 * 77.0)) * (0.35 + 0.65 * h11(floor(uTw * 24.0) + h3 * 31.0));
          vec3 cold = uWinCol * 9.0 * uLv.x, amber = vec3(1.0, 0.56, 0.20) * 8.0 * uLv.y, glow = mix(cold, amber, warm) * (0.45 + 0.55 * h3) * lit + mix(cold, amber, step(0.5, h2)) * wake * 1.3;
          // (inside the slit: brighter high, the flats across it when they can be seen)
          float bars = 1.0 - 0.8 * cover((fract((yr - 1.55) / 0.40) - 0.5) * 0.40, 0.02, px.y) * clamp(1.0 - px.y / 0.12, 0.0, 1.0);
          emit = glow * slit * (0.75 + 0.35 * (yr - 2.35) / 0.8) * bars;
          // (so far that a cell is smaller than a pixel: the row is a band of the cells' mean light)
          float far = smoothstep(0.5, 1.2, px.x / pitch); if (far > 0.0) { float onF = far * (1.0 - inNum * (1.0 - far)); emit = mix(emit, mix(cold, amber, wm) * 0.72 * share * (0.5 / pitch) * cover(yr - 2.35, 0.80, px.y), onF); slit *= 1.0 - far; }
          // its light on the steel round it
          float sp = exp(-max(abs(cx) - 0.25, 0.0) / 0.45) * exp(-max(abs(yr - 2.35) - 0.80, 0.0) / 0.5) * (1.0 - slit) * plates;
          // ---- the steel
          vec3 alb = vec3(0.034, 0.038, 0.045) * (1.0 + 0.6 * n1) * (0.75 + 0.5 * ph); alb = mix(alb, alb * 0.45 + vec3(0.016, 0.010, 0.006), dirt); alb = mix(alb, vec3(0.42, 0.43, 0.42), num * 0.8); alb *= 1.0 - 0.6 * joint;
          vec3 f0 = mix(vec3(0.15, 0.16, 0.185) * (0.70 + 0.65 * ph), vec3(0.33, 0.36, 0.42), band) * (1.0 - 0.55 * dirt) * (1.0 - 0.5 * joint) * (1.0 - 0.7 * num); f0 = mix(f0, vec3(0.36, 0.38, 0.42), plate * 0.8);
          float rough = mix(0.50 + 0.25 * n1 + 0.12 * (ph - 0.5), 0.30 + 0.2 * n1, band) + 0.22 * dirt + 0.25 * num; rough = mix(rough, 0.10, run * (1.0 - num)); rough = mix(rough, 0.22, plate);
          // (a dark slit is glass in a deep reveal: it mirrors the night sharply)
          float dk = slit * (1.0 - min(lit + wake, 1.0)); alb = mix(alb, vec3(0.004), slit); f0 = mix(f0, vec3(0.05), slit); rough = mix(rough, 0.06, dk);
          s.albedo = alb; s.f0 = f0; s.rough = clamp(rough, 0.05, 0.95); s.coat = mix(0.75, 1.0, dk); s.occ = 1.0 - 0.75 * foot - 0.35 * (1.0 - smoothstep(0.0, 0.5, 4.2 - yr)) * plates;
          s.N = normalize(Ng + vec3(0.0, 0.75 * lip - 0.5 * foot, 0.0) + Ng * 0.0);
          s.moonShade = dot(Ng, uMoonTo) > 0.0 ? smoothstep(0.0, 0.10, dot(Ng, uMoonTo)) * (1.0 - 0.8 * foot) * mix(1.0, smoothstep(0.0, 0.5, 4.15 - yr), plates) : 0.0;
          vec3 c = (regShade(s) + pools(s) + skyLit(s)) * (1.0 + 0.9 * lip); c += glow * sp * 0.035 * uLv.w * (s.albedo * 8.0 + 0.3 * f0);
          // the ring over a gallery: its floods wash it from below (a lamp every second cell, hooded: no glass is seen), warm, brightest at its foot
          if (vE.z < 0.0 || dn > 0.5) { float sc = 0.45 + 0.55 * pow(0.5 + 0.5 * cos(3.14159265 * cu), 2.0) * clamp(1.0 - px.x / pitch, 0.0, 1.0) + 0.27 * clamp(px.x / pitch, 0.0, 1.0), fall = (vE.z < 0.0 ? exp(-yr / 4.2) * (1.0 - 0.6 * foot) : 0.0) + dn * exp(-(RH - yr) / 3.6);
            c += vec3(1.0, 0.58, 0.22) * 2.6 * uLv.w * sc * fall * (s.albedo * 9.0 + f0 * (0.9 + 1.5 * band)) * (1.0 - 0.55 * dirt); }
          if (uOpt.x > 0.5 && dk > 0.0) { float nv = max(dot(V, Ng), 0.0); c += textureLod(tSkyMirror, reflect(-V, Ng), 1.5).rgb * (0.05 + 0.95 * pow(1.0 - nv, 5.0)) * 0.8 * dk; }      // v11 towers4: (a dark slit's glass holds the sky alone)
          gl_FragColor = vec4(safe(air(c * (1.0 - slit * min(lit + wake, 1.0)) + emit)), 1.0 - 0.9 * slit * min(lit + wake, 1.0)); return; }
        if (kind < 1.5) { vec2 px = max(fwidth(vUV), vec2(1e-3)); float tone = vE.x, n1 = fbm(vUV * 0.35 + seed * 9.0, px.x * 0.35), st = fbm(vec2(vUV.x * 2.3 + seed, vUV.y * 0.06), px.x * 2.3);
          vec2 pj = vec2(1.2, 2.4); float joint = max(1.0 - per(vUV.x - 0.6, 1.2, 0.6 - 0.02, px.x), 1.0 - per(vUV.y - 1.2, 2.4, 1.2 - 0.02, px.y)), ph = h21(floor(vUV / pj) + seed * 3.7), dirt = smoothstep(0.0, 0.3, st);
          s.albedo = vec3(0.034, 0.038, 0.045) * tone * (1.0 + 0.5 * n1) * (0.8 + 0.4 * ph) * (1.0 - 0.45 * dirt) * (1.0 - 0.5 * joint); s.f0 = vec3(0.30, 0.33, 0.38) * tone * (0.75 + 0.5 * ph) * (1.0 - 0.45 * dirt) * (1.0 - 0.4 * joint);
          s.rough = clamp(0.34 + vE.y + 0.25 * n1 + 0.2 * dirt, 0.05, 0.95); s.moonShade = dot(Ng, uMoonTo) > 0.0 ? moonTower(vP) : 0.0; gl_FragColor = vec4(safe(air(regShade(s) + pools(s) + skyLit(s) * (1.0 - 0.85 * smoothstep(1.5, 1.7, tone)))), 1.0); return; }      // v11 towers4: (the white fan on II's collar: the fins' bare steel took the moon's limb whole)
        if (kind > 3.5) { vec2 px = max(fwidth(vUV), vec2(1e-4)); float ink = kind > 5.5 ? boardInk(vUV, vK.w, px) : kind > 4.5 ? tallyInk(vUV, vK.w, px) : signInk(vUV, vK.z, vK.w, px), edge = 1.0 - bx(vUV, vec2(0.0), vE.xy - 0.06, px); s.albedo = vec3(0.012); s.f0 = vec3(0.05); s.rough = 0.4; s.moonShade = 0.0;
          gl_FragColor = vec4(safe(air(regShade(s) * (1.0 - ink) + vec3(1.0, 0.86, 0.66) * vE.z * uLv.z * ink + edge * 0.0)), 1.0 - 0.9 * ink); return; }
        if (kind < 2.5) { vec2 px = max(fwidth(vUV), vec2(1e-3)); float m = 1.0; if (vK.z > 0.0) { m = per(vUV.x - vK.z * 0.5, vK.z, vK.z * 0.5 - 0.07, px.x) * (0.55 + 0.45 * h11(floor(vUV.x / vK.z) * 1.7 + vK.w * 5.0 + vE.x)); }
          float bl = vK.z > 0.0 ? 1.0 : vK.w > 0.0 ? 0.12 + 0.88 * smoothstep(0.55, 1.0, sin(uTw * 2.1 + vK.w * 6.2831853)) : vK.w < 0.0 ? 0.25 + 0.75 * h11(floor(uTw * 48.0) * 1.31 + 7.0) : 1.0;      // (a beacon breathes; an arc stutters)
          gl_FragColor = vec4(safe(air(vE * m * bl * uLv.z)), 0.0); return; }
        { vec2 px = max(fwidth(vUV), vec2(1e-3)); float n1 = fbm(vUV * 0.3 + seed, px.x * 0.3), pud = smoothstep(0.05, 0.2, n1); s.albedo = vec3(0.020, 0.022, 0.026) * (1.0 + 0.5 * n1); s.f0 = vec3(0.06); s.rough = mix(0.6, 0.05, pud); s.coat = pud; s.moonShade = dot(Ng, uMoonTo) > 0.0 ? moonTower(vP) : 0.0;
          gl_FragColor = vec4(safe(air(regShade(s) + skyLit(s))), 1.0); } }` });
}
