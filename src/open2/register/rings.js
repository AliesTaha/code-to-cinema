// rings.js (v11 r3 open2, `register`). THE 28 RINGS: each ring's three tiers of engraved plates (levels L1, L2, L3 of bible B.1.4 in ONE shader, cross-faded on the
// pixel's footprint: letters from the distance-field atlas, then lines as stripes, then plates), its cast rim band (the words in the shader: relief, bevel, the
// floods' shadows marched in the distance field), its drip lip. Three draw calls for the whole tower: every vertex carries its ring's number and is turned in the
// vertex shader by that ring's angle (uRot[k], set every sub-frame from ts: the rings turn against each other).
//   createRings({ R, PLATE, U, glyphTex, text, band, bandTex }) -> { group, names, bands, lips, heroL1, tris, calls }
// A plate is FLAT (the drum is a prism of 157 plates a ring; the hero plate's middle is the hero azimuth). THE HERO PLATE'S PLACE IS LEFT EMPTY (`plate` builds it:
// level L0); `heroL1` is the same plate at level L1, 2.5 mm behind the wall's plane, which register.js shows once the lens is 0.55 m from the wall (DECISIONS.md).
import * as THREE from 'three';
import { GLSL } from './steel.js';
import { ADV, CELL } from './atlas.js';
import { bandLetters } from './band.js';
// v11 towers: (what the rings from 24 up gain for the wide and the middle distance: src/open2/towers/heroface.js; rings 25 to 28 are not touched; off unless the system `towers` is built)
import { HERO_FACE } from '../towers/heroface.js';

const VERT = /* glsl */`
uniform vec3 uO2; uniform float uRot[32];
attribute float aRing; varying vec2 vUV; varying vec3 vP; varying vec3 vN; varying float vRing;
void main() { vUV = uv; vRing = aRing; float a = uRot[int(aRing + 0.5)], c = cos(a), s = sin(a);
  vec3 q = vec3(position.x * c + position.z * s, position.y, -position.x * s + position.z * c), n = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c);
  vec4 w = modelMatrix * vec4(q, 1.0); vP = w.xyz - uO2; vN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * (modelViewMatrix * vec4(q, 1.0)); }`;

// ---- the engraved plates ---------------------------------------------------------------------------------------------------------------------------------------
const NAMES_FRAG = /* glsl */`
${GLSL}
${HERO_FACE.decl /* v11 towers: */}
uniform sampler2D tGlyph; uniform highp sampler2D tText; uniform float uHero; uniform vec3 uHeat[8]; uniform vec4 uStar[5];
varying vec2 vUV; varying vec3 vP; varying vec3 vN; varying float vRing;
const float PW = ${'PLATE_W'}, ADV = ${ADV.toFixed(7)}, GX0 = ${(-CELL.x0).toFixed(7)}, W4 = ${(ADV + 2 * CELL.x0).toFixed(7)}, BX = 0.5 * PW - 0.028;
vec3 glyph(float code, vec2 g) { return textureLod(tGlyph, (vec2(mod(code, 8.0), floor(code / 8.0)) + clamp(g, 0.009, 0.991)) / vec2(8.0, 5.0), 0.0).xyz; }
float byteAt(ivec2 q) { return floor(texelFetch(tText, q, 0).r * 255.0 + 0.5); }
// how much of a pixel 'w' wide whose middle is 'd' from a line's middle lies inside the line of half width 'h'
float cover(float d, float h, float w) { return clamp((min(d + 0.5 * w, h) - max(d - 0.5 * w, -h)) / w, 0.0, 1.0); }
void main() {
  float ring = floor(vRing + 0.5), pj = floor(vUV.x), fx = (vUV.x - pj - 0.5) * PW, tier = min(floor(vUV.y / 1.4), 2.0), yv = vUV.y - tier * 1.4, v = yv - 0.2;
  vec2 sc = vec2(vUV.x * PW, vUV.y); float px = max(max(length(vec2(dFdx(sc.x), dFdy(sc.x))), length(vec2(dFdx(sc.y), dFdy(sc.y)))), 1e-5), pmm = px * 1000.0;
  vec3 Ng = normalize(vN), Tg = normalize(vec3(Ng.z, 0.0, -Ng.x)), V = normalize(cameraPosition - (vP + uO2));
  float pl = mod(pj, 157.0), id = ((ring - 1.0) * 3.0 + tier) * 157.0 + pl, bx = mod(id, 128.0) * 64.0, by = floor(id / 128.0) * 42.0, hid = h11(id * 0.731 + 3.1);
  // ---- THE WRITING. Every line is a LEDGER LINE (bible B.1.11, 0; the places are the plate builder's: lab/v11/open2/plate/DECISIONS.md D1, so that level L0 and this
  // level are one text): the NAME; a LEADER of punched dots (2 mm, every 6 mm back from xs = 0.243) on the row's middle line; the STAMP (HELD, 7 mm; RELEASED, 5 mm); the
  // VERDICT CELL at the line's end (a scribed circle of 7 mm on every row; HELD a blind dimple 6.4 mm across; RELEASED a bore of 9 mm; else a centre-punch prick). The
  // plates are pre-ruled at the foundry: a row that is not written yet has its whole leader and its empty circle. Between a column's cells and the next column's names:
  // a deep double rule. ink = the share of the pixel that is cut; slope = the surface's slope there; pool = water standing in a level stroke
  float ink = 0.0, pool = 0.0, dimple = 0.0, bore = 0.0, stamp = 0.0, hot = 0.0, punch = 0.0, rule = 0.0; vec2 slope = vec2(0.0);
  float xc = fx + 0.55, col = floor(xc / 0.275), xs = xc - col * 0.275, lf = floor((v + 0.005) / 0.032), line = 36.0 - lf, vl = v - lf * 0.032;
  // the levels (bible B.1.4), each on the pixel's footprint: letters (L1) to 8.5 mm a pixel; lines as stripes (L2) until a line's period (32 mm) is 2.5 pixels (13 mm);
  // then the four columns of a plate as soft bands, until a column's period (275 mm) is about 3 pixels; then the plate alone (L3)
  float wL = 1.0 - smoothstep(4.5, 8.5, pmm), wP = smoothstep(9.5, 13.5, pmm), wC = smoothstep(45.0, 90.0, pmm), soft = 1.0 / (1.0 + pmm * pmm * 3.0);
  if (wP < 1.0 && col >= 0.0 && col < 4.0 && line >= 0.0 && line < 42.0) { ivec2 b = ivec2(int(bx + col * 16.0), int(by + line));
    float meta = ring < 27.5 ? byteAt(b + ivec2(15, 0)) : 0.0, verdict = floor(meta / 16.0), len = meta - verdict * 16.0, lead1 = verdict > 1.5 ? 0.2135 : 0.2440;
    float lead0 = len > 0.5 ? floor(min((0.0030 + (len - 1.0) * ADV + W4) / 0.25, 1.0) * 255.0 + 0.5) / 255.0 * 0.25 + 0.0055 : 0.0030;      // (plate.js LEDGER: the same dots as the hero plate's)
    if (wL > 0.0) {
      if (verdict > 0.5) { float gx = xs - 0.0015 + GX0, ci = floor(gx / ADV);
        if (ci >= 0.0 && ci < len) { float code = byteAt(b + ivec2(int(ci), 0));
          if (code > 0.5) { vec3 g = glyph(code, vec2(gx / ADV - ci, (vl + 0.005) / 0.032)); float d = g.x; ink = cover(d, 1.5, pmm); hot = cover(d, 1.05, pmm);
            float t1 = clamp((d - 0.95) / 0.65, 0.0, 1.0), e = (d - 1.85) / 0.22, bur = exp(-e * e); slope = g.yz * (2.0 * 6.0 * t1 * (1.0 - t1) / 0.65 - 0.22 * bur * 2.0 * e / 0.22) * soft;
            pool = smoothstep(0.80, 0.97, abs(g.z)) * (1.0 - smoothstep(0.7, 1.2, d)) * step(0.35, h21(vec2(ci + line * 17.0, id))) * soft; } } }
      // the stamp: HELD (7 mm capitals from xs 0.219, baseline + 7.5 mm) beside a blind dimple; RELEASED (5 mm from 0.2168, baseline + 8.5 mm) beside a bore
      if (verdict > 1.5 && xs > 0.2150 && xs < 0.2425) { bool rel = verdict > 2.5; float k = (rel ? 5.0 : 7.0) / 22.0, gs = xs - (rel ? 0.2168 : 0.219) + GX0 * k, cs = floor(gs / (ADV * k));
        if (cs >= 0.0 && cs < (rel ? 8.0 : 4.0)) { float code = rel ? (cs < 0.5 ? 18.0 : cs < 1.5 ? 5.0 : cs < 2.5 ? 12.0 : cs < 3.5 ? 5.0 : cs < 4.5 ? 1.0 : cs < 5.5 ? 19.0 : cs < 6.5 ? 5.0 : 4.0) : (cs < 0.5 ? 8.0 : cs < 1.5 ? 5.0 : cs < 2.5 ? 12.0 : 4.0);
          vec3 g = glyph(code, vec2(gs / (ADV * k) - cs, (vl - (rel ? 0.0085 : 0.0075) + 0.005 * k) / (0.032 * k))); float d = g.x * k; stamp = cover(d, 0.45, pmm); slope += g.yz * 1.6 * (1.0 - smoothstep(0.25, 0.7, d)) * step(d, 0.7) * soft; } }
      // the leader
      { float kk = floor((0.243 - xs) / 0.006 + 0.5), xk = 0.243 - kk * 0.006; if (xk >= lead0 && xk <= lead1) { vec2 dq = vec2(xs - xk, vl - 0.011); float dr = length(dq) * 1000.0, dt = 1.0 - smoothstep(1.0 - 0.5 * pmm, 1.0 + 0.5 * pmm, dr);
          punch = dt; slope += dq / max(length(dq), 1e-6) * 1.3 * smoothstep(0.25, 1.0, dr) * dt * soft; } }
      // the verdict cell
      vec2 cq = vec2(xs - 0.2535, vl - 0.011); float cr = length(cq) * 1000.0;
      if (cr < 9.5) { vec2 cn = cq / max(length(cq), 1e-6); stamp = max(stamp, 0.8 * cover(cr - 7.0, 0.175, pmm));
        if (verdict > 2.5) { bore = 1.0 - smoothstep(4.5 - 0.5 * pmm, 4.5 + 0.5 * pmm, cr); float ch = smoothstep(4.4, 5.0, cr) * (1.0 - smoothstep(5.6, 6.2, cr)); slope += cn * 1.1 * ch * soft; dimple = max(dimple, 0.5 * ch); }
        else if (verdict > 1.5) { float t2 = clamp(cr / 3.2, 0.0, 1.0); dimple = 1.0 - smoothstep(3.2 - 0.5 * pmm, 3.2 + 0.5 * pmm, cr); slope += cn * (1.9 * t2) * dimple * soft; float e2 = (cr - 3.5) / 0.3; slope -= cn * 0.5 * exp(-e2 * e2) * 2.0 * e2 * soft; }
        else punch = max(punch, 1.0 - smoothstep(0.5 - 0.5 * pmm, 0.5 + 0.5 * pmm, cr)); }
      stamp *= wL; punch *= wL; dimple *= wL; bore *= wL;
    }
    if (wL < 1.0) {      // the line as a stripe: as long as its name, its leader a faint dotted rule, a blot where its cell is
      float x1 = 0.0015 + len * ADV, cxs = verdict > 0.5 ? clamp((min(xs + 0.5 * px, x1) - max(xs - 0.5 * px, 0.0)) / px, 0.0, 1.0) : 0.0, cys = clamp((min(vl + 0.5 * px, 0.022) - max(vl - 0.5 * px, 0.0)) / px, 0.0, 1.0);
      float cell = verdict > 1.5 ? clamp((min(xs + 0.5 * px, 0.2567) - max(xs - 0.5 * px, 0.2503)) / px, 0.0, 1.0) * clamp((min(vl + 0.5 * px, 0.0142) - max(vl - 0.5 * px, 0.0078)) / px, 0.0, 1.0) : 0.0;
      float lead = 0.26 * cover((vl - 0.011) * 1000.0, 1.0, pmm) * clamp((min(xs + 0.5 * px, lead1 + 0.001) - max(xs - 0.5 * px, lead0 - 0.001)) / px, 0.0, 1.0);
      ink = mix(0.36 * cxs * cys + 0.8 * cell + lead, ink, wL); } }
  // the double rule between a column's cells and the next column's names: two grooves 1.4 mm wide, 12.8 and 9.8 mm left of columns 1, 2 and 3
  { float cN = floor(xc / 0.275 + 0.5); if (cN > 0.5 && cN < 3.5 && v > -0.185 && v < 1.185) { float dxr = (xc - cN * 0.275) * 1000.0; rule = max(cover(dxr + 12.8, 0.7, pmm), cover(dxr + 9.8, 0.7, pmm)) * (1.0 - wC);
      float g1 = dxr + 12.8, g2 = dxr + 9.8, gq = abs(g1) < abs(g2) ? g1 : g2; slope.x += sign(gq) * smoothstep(0.30, 0.68, abs(gq)) * (1.0 - smoothstep(0.72, 0.95, abs(gq))) * 2.2 * soft; } }
  // every plate's own number, stamped in the margin at its foot: ring . tier . plate (9 mm)
  if (wL > 0.0 && yv > 0.006 && yv < 0.024 && fx > 0.298 && fx < 0.352) { float k = 9.0 / 22.0, gs = fx - 0.30 + GX0 * k, cs = floor(gs / (ADV * k));
    if (cs >= 0.0 && cs < 8.0) { float dg = cs < 0.5 ? floor(ring / 10.0) : cs < 1.5 ? mod(ring, 10.0) : cs < 2.5 ? -1.0 : cs < 3.5 ? tier : cs < 4.5 ? -1.0 : cs < 5.5 ? floor(pl / 100.0) : cs < 6.5 ? mod(floor(pl / 10.0), 10.0) : mod(pl, 10.0);
      vec3 g = glyph(dg < -0.5 ? 37.0 : 27.0 + dg, vec2(gs / (ADV * k) - cs, (yv - 0.010 + 0.005 * k) / (0.032 * k))); float d = g.x * k; stamp = max(stamp, wL * cover(d, 0.5, pmm)); slope += g.yz * 1.4 * (1.0 - smoothstep(0.25, 0.7, d)) * step(d, 0.7) * soft; } }
  if (wP > 0.0) { float written = ring < 27.5 ? step(15.5, byteAt(ivec2(int(bx + 16.0), int(by + 12.0)) + ivec2(15, 0))) : 0.0, inkC = 0.0;
    if (wC < 1.0 && ring < 27.5 && col >= 0.0 && col < 4.0 && v > -0.165 && v < 1.18) { float cw = step(15.5, byteAt(ivec2(int(bx + col * 16.0), int(by + 12.0)) + ivec2(15, 0))), e = 0.5 * px;
      // (a column of names: every line starts at its left edge; the names are 6 to 15 letters long: the column is full for 80 mm and thins out to 205 mm)
      float a0 = clamp((xs + e) / (2.0 * e), 0.0, 1.0), a1 = 1.0 - smoothstep(0.075 - e, 0.205 + e, xs), cellC = clamp((min(xs + e, 0.2567) - max(xs - e, 0.2503)) / (2.0 * e), 0.0, 1.0);
      inkC = cw * (0.25 * a0 * a1 + 0.35 * cellC * 6.4 / 32.0); }
    ink = mix(ink, mix(inkC, 0.115 * written, wC), wP); }
  // ---- THE PLATE: its seam (the steel ends 3.5 mm inside its own boundary: a dark gap of 7 mm with its neighbour), a row of bolt heads along every edge (17 mm across
  // flats, 28 mm inside the boundary: the plate builder's places, D1), what weeps from them, mill scale, the water that runs down it
  float ex = (0.5 * PW - abs(fx)) * 1000.0, ey = min(yv, 1.4 - yv) * 1000.0, ed = min(ex, ey), gap = 1.0 - smoothstep(3.5 - 0.5 * pmm, 3.5 + 0.5 * pmm, ed);
  float cham = (1.0 - smoothstep(3.5, 9.0, ed)) * (1.0 - gap) / (1.0 + pmm * 0.25); vec2 en = ex < ey ? vec2(-sign(fx), 0.0) : vec2(0.0, yv < 0.7 ? 1.0 : -1.0); slope -= en * 0.55 * cham;
  float bvi = clamp(floor((v + 0.17) / 0.1914 + 0.5), 0.0, 7.0), bsj = clamp(floor((fx + BX) / (BX / 3.0) + 0.5), 1.0, 5.0); vec2 q1 = vec2(abs(fx) - BX, v - (-0.17 + 0.1914 * bvi)), q2 = vec2(fx - (-BX + BX / 3.0 * bsj), v - (v < 0.5 ? -0.17 : 1.17));
  vec2 bq = dot(q1, q1) < dot(q2, q2) ? q1 * vec2(sign(fx), 1.0) : q2; float bd = length(bq) * 1000.0, bolt = 0.0, washer = 0.0;
  if (bd < 16.0 + pmm) { vec2 bn = bq / max(length(bq), 1e-6); float a6 = atan(bn.y, bn.x), hex = 8.5 / cos(mod(a6 + hid * 6.0 + h11(bvi * 7.0 + bsj * 3.0 + id) * 1.05, 1.0471976) - 0.5235988); bolt = 1.0 - smoothstep(hex - 0.5 * pmm, hex + 0.5 * pmm, bd); washer = (1.0 - smoothstep(11.2 - 0.5 * pmm, 11.2 + 0.5 * pmm, bd)) * (1.0 - bolt);
    slope += bn * (2.6 * smoothstep(hex - 2.2, hex, bd) * bolt + 0.9 * smoothstep(9.6, 11.2, bd) * washer) / (1.0 + pmm * 0.4);
    float bare = 1.0 - max(bolt, washer); ink *= bare; stamp *= bare; punch *= bare; dimple *= bare; pool *= bare; rule *= bare; }      // (a head stands ON what was cut there: D1's top row crosses line 0)
  // rust and wet weeping down from every bolt of the two upright rows and of the top row, and from the plate's upper seam
  float vUp = -0.17 + 0.1914 * clamp(ceil((v + 0.17) / 0.1914), 0.0, 7.0), wy = vUp - v, wx = abs(fx) - BX, weep = step(0.0, wy) * exp(-wy * 9.0) * exp(-wx * wx / (0.0003 + wy * 0.002)) * (0.6 + 0.8 * vnoise(vec2(fx * 190.0, yv * 9.0 + hid * 40.0)));
  { float wy2 = 1.17 - v, wx2 = fx - (-BX + BX / 3.0 * bsj); weep = max(weep, step(0.0, wy2) * exp(-wy2 * 4.5) * exp(-wx2 * wx2 / (0.0003 + wy2 * 0.0025)) * (0.5 + 0.8 * vnoise(vec2(fx * 170.0 + 3.0, yv * 8.0 + hid * 23.0)))); }
  float n1 = fbm(vec2(fx * 3.1 + hid * 31.0, yv * 2.3 + ring * 7.0), px * 3.0), n2 = fbm(vec2(vUV.x * PW * 46.0, vUV.y * 1.7 - uTime * 0.22 + ring), px * 46.0), n3 = fbm(vec2(vUV.x * PW * 9.0, vUV.y * 0.55 - uTime * 0.05), px * 9.0);
  float seamWeep = exp(-(1.4 - yv) * 2.6) * smoothstep(-0.10, 0.25, fbm(vec2(vUV.x * PW * 23.0, yv * 0.7 + hid * 9.0), px * 23.0) + 0.05);
  float rust = clamp(weep * 0.9 + seamWeep * 0.5 + smoothstep(0.16, 0.30, n1) * 0.45 + gap, 0.0, 1.0);
  float scale = smoothstep(-0.10, 0.22, 0.65 * fbm(vec2(fx * 17.0 + hid * 13.0, yv * 14.0 + hid * 7.0), px * 17.0) + 0.5 * fbm(vec2(fx * 71.0, yv * 63.0 + hid * 3.0), px * 71.0));      // mill scale: the dark skin of rolled steel, flaked off in places
  float run = smoothstep(-0.04, 0.16, n2 + 0.55 * n3);      // where a film of water is running down
  // ---- the surface
  Surf s; s.p = vP; s.Ng = Ng; s.V = V;
  // (a plate is not flat, and no two are bolted on alike: each tilts a little, and its sheet is wavy: what the wet steel mirrors breaks from plate to plate)
  vec2 wav = vec2(fbm(vec2(fx * 7.0 + hid * 9.0, yv * 6.0), px * 7.0), fbm(vec2(fx * 6.0 + 31.0, yv * 7.0 + hid * 5.0), px * 7.0)) * 0.030;
  vec2 tilt = (h22(vec2(id, 7.7)) - 0.5) * 0.045 + wav + vec2(n2, n3) * 0.035 * run / (1.0 + pmm * 0.2);
  float macro = fbm(vec2(vUV.x * PW * 1.45 + ring * 9.0, vUV.y * 0.19 - uTime * 0.008), px * 1.45), wetBand = smoothstep(-0.10, 0.22, macro), newer = step(0.93, hid);
  s.N = normalize(Ng + Tg * (tilt.x - slope.x) + vec3(0.0, 1.0, 0.0) * (tilt.y - slope.y));
  float cav = clamp(ink + stamp * 0.6 + dimple * 0.35 + bore + punch * 0.8 + rule * 0.9, 0.0, 1.0);
  s.f0 = mix(vec3(0.40, 0.43, 0.48), vec3(0.20, 0.13, 0.08), rust * 0.75) * (1.0 - 0.72 * cav) * (1.0 - 0.9 * gap); s.f0 = mix(s.f0, vec3(0.46, 0.47, 0.50), bolt * 0.6);
  s.albedo = mix(vec3(0.030, 0.034, 0.040), vec3(0.16, 0.062, 0.022), rust) * (1.0 - 0.8 * cav) * (1.0 - gap);
  s.f0 *= (0.80 + 0.40 * hid) * (1.0 + 0.25 * newer) * (0.84 + 0.24 * scale); s.albedo *= (1.0 + 0.6 * (1.0 - wetBand)) * (1.25 - 0.4 * scale) * (1.0 - 0.35 * run);
  s.rough = clamp(0.30 + 0.30 * n1 + 0.30 * rust + 0.22 * ink + 0.3 * stamp - 0.10 * run + 0.16 * (hid - 0.5) + 0.20 * (1.0 - wetBand) - 0.08 * newer, 0.10, 0.9);
  s.coat = clamp(0.25 + 0.45 * wetBand + 0.45 * run - 0.5 * rust, 0.0, 1.0) * (1.0 - 0.75 * cav) * (1.0 - gap); s.coat = mix(s.coat, 1.0, pool); s.f0 = mix(s.f0, vec3(0.05), pool * 0.6);
  s.occ = (1.0 - 0.62 * cav * (1.0 - pool)) * (1.0 - 0.85 * gap) * (0.55 + 0.45 * smoothstep(0.0, 0.16, 4.2 - vUV.y)) * (0.6 + 0.4 * smoothstep(0.0, 0.10, vUV.y)) * (1.0 - 0.9 * bore);
  s.flood = 1.0; s.moonShade = moonOnDrum(vP, Ng, 5.80 - vUV.y, 0.0);
  ${HERO_FACE.surf /* v11 towers: */}
  vec3 c = regShade(s);
  ${HERO_FACE.emit /* v11 towers: */}
  // THE STARS LIGHT THE NAMES ROUND THEM (bible B.1.11, 5: "the names are lit by the cut's heat, the stars and the sky"): the wet air before a bore shines: a small
  // soft lamp 5 cm before the wall: a hand's breadth of white on the steel, and every lip and burr round it catches it (ring 27, the ring the lens reads)
  if (ring > 26.5 && ring < 27.5) for (int i = 0; i < 5; i++) { if (uStar[i].w <= 0.0) continue; vec3 Lv = uStar[i].xyz - vP; float d2 = dot(Lv, Lv); if (d2 > 0.42) continue; float dl = sqrt(d2);
    c += litBy(s, Lv / dl, uWinCol * (uStar[i].w * (1.0 - smoothstep(0.35, 0.65, dl)) / (d2 + 0.0064))); }
  // THE HEAT: the hero line's trenches still shine (lights.js heat(cutAge)): the plate builder's own at macro scale; here from 0.55 m out, as long as it lasts
  if (uHero > 0.5 && col > 1.5 && col < 2.5 && line > 35.5 && line < 36.5) { float hs = clamp(xs / 0.095, 0.0, 1.0) * 7.0, hi = floor(min(hs, 6.0)); vec3 hc = mix(uHeat[int(hi)], uHeat[int(hi) + 1], hs - hi);
    float lineCov = clamp((min(vl + 0.5 * px, 0.022) - max(vl - 0.5 * px, 0.0)) / px, 0.0, 1.0) * step(xs, 0.100) * 0.30; c += hc * mix(lineCov, hot, wL); }
  // (and the steel round the hot word takes its light: a hand's breadth of orange on the wet plate)
  if (uHero > 0.5 && col > 1.5 && col < 2.5 && v > -0.05 && v < 0.07 && xs < 0.16) { float hs = clamp(xs / 0.095, 0.0, 1.0) * 7.0, hi = floor(min(hs, 6.0)); vec3 hc = mix(uHeat[int(hi)], uHeat[int(hi) + 1], hs - hi);
    float dy = (v - 0.011) / 0.020, dx = max(xs - 0.095, 0.0) / 0.020; c += hc * 0.035 * exp(-dy * dy - dx * dx) * (1.0 - 0.6 * ink); }
  gl_FragColor = vec4(safe(c), 1.0);
}`;

// ---- the cast rim band ---------------------------------------------------------------------------------------------------------------------------------------
const BAND_FRAG = /* glsl */`
${GLSL}
${HERO_FACE.bandDecl /* v11 towers8: */}
uniform sampler2D tBand, tGlyph; uniform float uUnit, uRelief, uHeroCut, uGeo; uniform vec4 uWheelH, uWheelR; uniform float uDigH[7], uDigR[5];
varying vec2 vUV; varying vec3 vP; varying vec3 vN; varying float vRing;
vec3 glyph(float code, vec2 g) { return textureLod(tGlyph, (vec2(mod(code, 8.0), floor(code / 8.0)) + clamp(g, 0.009, 0.991)) / vec2(8.0, 5.0), 0.0).xyz; }
vec4 field(vec2 q) { vec2 uv = vec2(q.x / 5.0 + 0.5, q.y / 1.8); if (abs(q.x) > 2.49) return vec4(0.09, 0.0, 1.0, 0.0); return texture2D(tBand, uv); }
// a letter's flank: as wide as 0.38 of its stroke's half width, at most 14 mm (the line is in the field's fourth channel: 1 HALDEN, 2 RELEASE REVIEW, 3 the tally's words)
float bevelOf(float line) { return line < 1.5 ? 0.0140 : line < 2.5 ? 0.0118 : 0.0041; }
float reliefAt(vec4 f) { return (1.0 - smoothstep(-bevelOf(f.w), 0.003, f.x)) * (f.w > 2.5 ? 0.45 : 1.0); }      // 1 on a letter's face, 0 on the band's ground (x uRelief)
void main() {
  float ring = floor(vRing + 0.5), un = floor(vUV.x), s0 = (vUV.x - un - 0.5) * uUnit, yb = vUV.y;
  if (uHeroCut > 0.5 && ring > 26.5 && ring < 27.5 && abs(s0) < 2.6 && mod(un, 12.0) < 0.5) discard;      // (the real letters stand there: register/band.js)
  vec2 sc = vec2(vUV.x * uUnit, vUV.y); float px = max(max(length(vec2(dFdx(sc.x), dFdy(sc.x))), length(vec2(dFdx(sc.y), dFdy(sc.y)))), 1e-5);
  vec3 Ng = normalize(vN); vec2 qr = normalize(vP.xz - uDrum.xy); vec3 Tg = vec3(qr.y, 0.0, -qr.x), V = normalize(cameraPosition - (vP + uO2));
  vec4 f = field(vec2(s0, yb)); float d = f.x, bv = bevelOf(f.w), face = 1.0 - smoothstep(-bv - 0.5 * px, -bv + 0.5 * px, d), rel = reliefAt(f);
  float tb = clamp((d + bv) / (bv + 0.003), 0.0, 1.0); vec2 slope = f.yz * (6.0 * tb * (1.0 - tb) / (bv + 0.003)) * uRelief * (f.w > 2.5 ? 0.45 : 1.0) * (1.0 - uGeo) / (1.0 + px * 40.0);
  // the band's own mouldings (on the panels either side of the words' panel: three panels a unit, joints 2.62 m either side of the words' middle): a rail along its foot and under the lip, a row of rivets
  float side = step(2.62, abs(s0)), m1 = smoothstep(0.035, 0.047, yb) * (1.0 - smoothstep(0.083, 0.095, yb)), m2 = smoothstep(1.50, 1.512, yb) * (1.0 - smoothstep(1.568, 1.58, yb)), mould = max(m1, m2) * side;
  slope.y -= ((step(0.035, yb) * step(yb, 0.047) - step(0.083, yb) * step(yb, 0.095)) + (step(1.50, yb) * step(yb, 1.512) - step(1.568, yb) * step(yb, 1.58))) * 1.3 * side / (1.0 + px * 300.0);
  float jd = min(abs(abs(s0) - 2.62), abs(abs(s0) - 0.5 * uUnit)), joint = 1.0 - smoothstep(0.002 - 0.5 * px, 0.004 + 0.5 * px, jd); slope.x += sign(abs(s0) - (jd == abs(abs(s0) - 2.62) ? 2.62 : 0.5 * uUnit)) * sign(s0) * 0.7 * smoothstep(0.004, 0.006, jd) * (1.0 - smoothstep(0.006, 0.014, jd)) / (1.0 + px * 200.0);
  float rx = (fract(vUV.x * uUnit / 0.30) - 0.5) * 0.30, ryc = abs(yb - 0.135) < abs(yb - 1.455) ? 0.135 : 1.455, rd = length(vec2(rx, yb - ryc)), rivet = (1.0 - smoothstep(0.011 - 0.5 * px, 0.011 + 0.5 * px, rd)) * side;
  if (rd < 0.016 && side > 0.5) slope -= vec2(rx, yb - ryc) / max(rd, 1e-5) * 1.5 * smoothstep(0.004, 0.011, rd) * rivet / (1.0 + px * 200.0);
  // ---- THE TALLY: two counters of steel digit wheels in a window each, under the words (white-filled digits; the last wheel of RELEASED rolls when a cell is drilled through)
  float wheel = 0.0, digit = 0.0, wshade = 1.0, frameW = 0.0; vec2 wslope = vec2(0.0);
  for (int k = 0; k < 2; k++) { vec4 W = k == 0 ? uWheelH : uWheelR; float n = k == 0 ? 7.0 : 5.0, x = s0 - W.x, y = yb - W.y;      // W: x of the window's left end, y of the digits' baseline, a wheel's width, the capital's height
    float wx1 = W.z * n + (k == 0 ? 0.10 : 0.05);
    // (the window's frame: a bevelled lip 14 mm wide round the opening, the wheels 12 mm behind it)
    { vec2 fq = vec2(max(-0.012 - x, x - wx1 - 0.012), max(-0.03 - y, y - W.w - 0.03)); float fd = max(fq.x, fq.y); if (fd > 0.0 && fd < 0.014) { vec2 fn = fq.x > fq.y ? vec2(x < 0.0 ? -1.0 : 1.0, 0.0) : vec2(0.0, y < 0.0 ? -1.0 : 1.0); slope -= fn * 0.9 / (1.0 + px * 150.0); frameW = 1.0; } }
    if (x > -0.012 && x < wx1 + 0.012 && y > -0.03 && y < W.w + 0.03) { wheel = 1.0;
      float g1 = k == 0 ? W.z : 2.0 * W.z, xx = x, grp = 0.0; if (xx > g1) { xx -= 0.05; grp = 1.0; } if (k == 0 && xx > 4.0 * W.z) { xx -= 0.05; grp = 2.0; } float wi = floor(xx / W.z), fxw = xx / W.z - wi;
      bool on = wi >= 0.0 && wi < n && x > 0.0 && (grp < 0.5 ? x < g1 : true) && xx >= (grp < 0.5 ? 0.0 : grp < 1.5 ? g1 : 4.0 * W.z);
      float inner = smoothstep(0.0, 0.012, x + 0.012) * smoothstep(0.0, 0.012, wx1 + 0.012 - x) * smoothstep(0.0, 0.014, y + 0.03) * smoothstep(0.0, 0.014, W.w + 0.03 - y);      // (the frame's shadow on the wheels)
      if (on) { float dg = k == 0 ? uDigH[int(wi)] : uDigR[int(wi)], fr = fract(dg), yy = (y + 0.02) / (W.w + 0.04) + fr; float dd = floor(dg) + floor(yy); yy = fract(yy); dd = mod(dd, 10.0);
        vec3 g = glyph(27.0 + dd, vec2(-0.109 + fxw * 1.217, 0.058 + yy * 0.884)); float gd = g.x * (W.w / 0.022) * 0.001; digit = 1.0 - smoothstep(0.0085 - 0.5 * px, 0.0085 + 0.5 * px, gd);
        float cyl = (y + 0.02) / (W.w + 0.04) * 2.0 - 1.0; wslope.y = -cyl * 0.45; wshade = (1.0 - 0.55 * cyl * cyl) * smoothstep(0.0, 0.07, fxw) * smoothstep(0.0, 0.07, 1.0 - fxw); }
      else wshade = 0.25; wshade *= 0.35 + 0.65 * inner; } }
  // ---- what the band is made of
  float n1 = fbm(vec2(vUV.x * uUnit * 2.3, yb * 2.9 + ring * 3.0), px * 3.0), pit = fbm(vec2(vUV.x * uUnit * 160.0, yb * 160.0), px * 160.0), run = smoothstep(-0.02, 0.16, fbm(vec2(vUV.x * uUnit * 30.0, yb * 1.3 - uTime * 0.25 + ring), px * 30.0));
  float under = exp(-(1.62 - yb) * 5.0), stain = smoothstep(0.02, 0.34, 0.6 * fbm(vec2(vUV.x * uUnit * 11.0, yb * 0.9), px * 11.0) + 0.5 * fbm(vec2(vUV.x * uUnit * 2.1, yb * 2.6), px * 2.6) + 0.45 * under + 0.03 - 0.25 * face);
  // what runs off the letters: under each one a wet, rusted streak down the band (the words' field is asked what stands over this place)
  float drip = 0.0; if (abs(s0) < 2.5 && face < 0.5 && px < 0.02) { float jx = (h21(vec2(floor(vUV.x * uUnit * 90.0), 3.0)) - 0.5) * 0.006; for (int k = 1; k <= 5; k++) { float up = 0.012 * float(k * k) + 0.006; drip = max(drip, (1.0 - smoothstep(-0.004, 0.004, field(vec2(s0 + jx, yb + up)).x)) * (1.0 - float(k) / 6.5)); }
    drip *= smoothstep(-0.2, 0.3, fbm(vec2(vUV.x * uUnit * 55.0, yb * 3.0), px * 55.0) + 0.1); }
  float edgeWear = smoothstep(-bv - 0.008, -bv - 0.001, d) * (1.0 - smoothstep(-bv - 0.001, -bv + 0.003, d)), mach = 0.5 + 0.5 * sin(yb * 2400.0 + n1 * 9.0);
  stain = clamp(stain + 0.7 * drip, 0.0, 1.0);
  Surf s; s.p = vP; s.Ng = Ng; s.V = V; slope = mix(slope, wslope, wheel);
  s.N = normalize(Ng - Tg * (slope.x + pit * 0.5 * (1.0 - face) / (1.0 + px * 250.0)) - vec3(0.0, 1.0, 0.0) * (slope.y + n1 * 0.03));
  vec3 ground = mix(vec3(0.040, 0.041, 0.045), vec3(0.085, 0.048, 0.028), stain * 0.55) * (1.0 + 0.5 * pit), faceC = vec3(0.30, 0.31, 0.33) * (1.0 + 0.25 * n1) * (1.0 - 0.35 * smoothstep(0.1, 0.4, stain + under));
  s.albedo = mix(ground, faceC, face) * (1.0 - 0.7 * joint); s.albedo = mix(s.albedo, vec3(0.20, 0.20, 0.21), max(max(mould * 0.5, rivet * 0.7), frameW * 0.8)); s.f0 = mix(vec3(0.10, 0.10, 0.11), vec3(0.50, 0.51, 0.54), max(face, 0.6 * max(mould, rivet))) * (1.0 - 0.6 * stain * (1.0 - face));
  s.albedo *= 1.0 + 0.35 * edgeWear * face - 0.45 * drip * (1.0 - face); s.f0 *= 1.0 + 0.4 * edgeWear * face;
  s.rough = clamp(mix(0.62, 0.34, face) + 0.2 * n1 + 0.2 * stain - 0.25 * drip + 0.05 * mach * face / (1.0 + px * 900.0), 0.15, 0.95); s.coat = clamp(0.45 + 0.5 * run + 0.4 * drip, 0.0, 1.0) * (1.0 - joint);
  s.occ = (0.45 + 0.55 * smoothstep(-0.01, 0.045, d + 0.02 * face)) * (0.5 + 0.5 * smoothstep(0.0, 0.2, 1.62 - yb)) * (1.0 - 0.7 * joint);
  if (wheel > 0.5) { s.albedo = mix(vec3(0.016, 0.016, 0.018), vec3(0.60, 0.61, 0.58), digit) * wshade; s.f0 = vec3(0.045) * wshade; s.rough = 0.55; s.coat = 0.18; s.occ = wshade; }
  s.moonShade = moonOnDrum(vP, Ng, 1.60 - yb, 0.02); s.flood = 0.0;
  vec3 c = regShade(s);
  // the gallery's floods, each with the shadow the raised words throw up the band (marched in the words' distance field)
  if (ring > 26.5 && ring < 27.5) { vec2 q = vP.xz - uDrum.xy; float th = atan(q.x, q.y), arc = (th - uDrum.z) * uDrum.w; arc -= 6.2831853 * uDrum.w * floor(arc / (6.2831853 * uDrum.w) + 0.5); float k0 = floor((arc - uFlood.w) / 2.4 + 0.5), h0 = rel * uRelief;
    for (int i = -1; i <= 1; i++) { float a = uDrum.z + (uFlood.w + (k0 + float(i)) * 2.4) / uDrum.w; vec2 e = vec2(sin(a), cos(a)); vec3 lp = vec3(uDrum.x + (uDrum.w + uFlood.x) * e.x, uFlood.y, uDrum.y + (uDrum.w + uFlood.x) * e.y), ax = normalize(vec3(-uFlood.x * e.x, uFlood.z - uFlood.y, -uFlood.x * e.y));
      vec3 Lv = lp - vP; float d2 = dot(Lv, Lv), dl = sqrt(d2); vec3 L = Lv / dl; float cone = smoothstep(cos(0.42), cos(0.42 * 0.75), dot(-L, ax)), rng = clamp(1.0 - pow(dl / 14.0, 4.0), 0.0, 1.0); if (cone <= 0.0) continue;
      float ln = max(dot(L, Ng), 0.05), sh = 1.0; vec2 dir = vec2(dot(L, Tg), L.y) / ln;
      if (abs(s0) < 2.6 && px < 0.03) for (int j = 1; j <= 7; j++) { float z = h0 + float(j) * uRelief / 7.0 * 1.05; float hq = reliefAt(field(vec2(s0, yb) + dir * (z - h0))) * uRelief; sh = min(sh, clamp((z - hq) / (0.012 + px * 0.5) + 0.35, 0.0, 1.0)); }
      c += litBy(s, L, uFloodE * cone * rng * rng / max(d2, 0.01)) * sh; } }
  ${HERO_FACE.band /* v11 towers8: (the machine's searchlight on the cast words of the rings above 27, in the hold only: src/open2/towers/heroface.js) */}
  gl_FragColor = vec4(safe(c), 1.0);
}`;

const LIP_FRAG = /* glsl */`
${GLSL}
varying vec2 vUV; varying vec3 vP; varying vec3 vN; varying float vRing;
void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - (vP + uO2)); vec2 q = vP.xz - uDrum.xy; float th = atan(q.x, q.y); vec2 sc = vec2(th * 30.0, vP.y); float px = max(length(vec2(dFdx(sc.x), dFdy(sc.x))), 1e-4);
  float n1 = fbm(vec2(vUV.x * 3.0, vRing * 5.0), px * 3.0), dr = fbm(vec2(vUV.x * 60.0, vUV.y * 9.0 - uTime * 0.6), px * 60.0);
  if (vUV.y > 3.0 && vUV.y < 4.0) N = normalize(N + vec3(0.0, 1.0, 0.0) * (vUV.y - 3.5) * 2.2);      // (the nose is round)
  Surf s; s.p = vP; s.Ng = N; s.V = V; s.N = normalize(N + vec3(0.0, 1.0, 0.0) * dr * 0.10 + vec3(N.z, 0.0, -N.x) * dr * 0.06);
  float under = step(N.y, -0.5); s.albedo = mix(vec3(0.035, 0.038, 0.044), vec3(0.11, 0.05, 0.02), smoothstep(0.05, 0.3, n1) * 0.7); s.f0 = vec3(0.38, 0.41, 0.46) * (1.0 - 0.5 * smoothstep(0.05, 0.3, n1));
  s.rough = 0.30 + 0.25 * n1; s.coat = 0.9; s.occ = mix(1.0, 0.42, under); s.flood = 1.0;
  // the machine in it: the ring rides on the one under it: a rack of slots along the lip's underside (a tooth every 0.30 m) and a bolt every 0.60 m in its face, each weeping
  float fine = 1.0 / (1.0 + px * 40.0);
  if (vUV.y < 1.0) { float tq = abs(fract(vUV.x / 0.30) - 0.5), slot = smoothstep(0.30, 0.34, tq) * smoothstep(0.12, 0.30, vUV.y) * (1.0 - smoothstep(0.80, 0.95, vUV.y)); s.occ *= 1.0 - 0.75 * slot * fine - 0.35 * slot * (1.0 - fine) * 0.4; s.f0 *= 1.0 - 0.6 * slot * fine; }
  if (vUV.y > 3.0 && vUV.y < 4.0) { vec2 bq = vec2((fract(vUV.x / 0.60) - 0.5) * 0.60, (vUV.y - 3.5) * 0.185); float bd = length(bq), bolt = 1.0 - smoothstep(0.019, 0.022, bd), ring2 = smoothstep(0.022, 0.024, bd) * (1.0 - smoothstep(0.029, 0.031, bd));
    float wp = step(bq.y, 0.0) * exp(-abs(bq.y) * 14.0) * exp(-bq.x * bq.x / 0.0004);
    if (bd < 0.022) s.N = normalize(s.N + (vec3(N.z, 0.0, -N.x) * bq.x + vec3(0.0, 1.0, 0.0) * bq.y) / 0.022 * 0.9 * smoothstep(0.008, 0.021, bd) * fine);
    s.occ *= 1.0 - 0.6 * ring2 * fine; s.f0 = mix(s.f0, vec3(0.50, 0.51, 0.54), bolt * 0.5 * fine) * (1.0 - 0.5 * wp * fine); s.albedo = mix(s.albedo, vec3(0.12, 0.05, 0.02), wp * 0.7 * fine); }
  s.moonShade = dot(N, uMoonTo) > 0.0 ? smoothstep(0.0, 0.08, dot(normalize(vec3(q.x, 0.0, q.y)), uMoonTo)) : 0.0;
  gl_FragColor = vec4(safe(regShade(s)), 1.0); }`;

export function createRings({ R, U, glyphTex, text, bandTex, field, tally, heroCut = false }) {
  const N = R.perRing, dth = 2 * Math.PI / N, thH = Math.atan2(R.n[0], R.n[2]), th0 = thH - dth / 2, Rv = R.R / Math.cos(dth / 2), PW = 2 * R.R * Math.tan(dth / 2), namesH = R.tiers * R.plateH, RB = R.R + 0.02, group = new THREE.Group(); group.name = 'open2-register-rings';
  let tris = 0;
  // ---- the plates of every ring: 157 flat quads a ring (ring 27: the hero plate's top tier left out)
  { const pos = [], nor = [], uv = [], rg = [], idx = []; let n = 0;
    const quad = (k, j, ya, yb, va, vb) => { const a0 = th0 + j * dth, a1 = a0 + dth, am = a0 + dth / 2, nx = Math.sin(am), nz = Math.cos(am);
      for (const [a, u] of [[a0, j], [a1, j + 1]]) for (const [y, v] of [[ya, va], [yb, vb]]) { pos.push(Rv * Math.sin(a), y, Rv * Math.cos(a)); nor.push(nx, 0, nz); uv.push(u, v); rg.push(k); }
      idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); n += 4; };
    for (let k = 1; k <= R.rings; k++) { const [y0] = R.ringY(k); for (let j = 0; j < N; j++) { if (k === 27 && j === 0) quad(k, j, y0, y0 + 2 * R.plateH, 0, 2 * R.plateH); else quad(k, j, y0, y0 + namesH, 0, namesH); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aRing', new THREE.Float32BufferAttribute(rg, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...HERO_FACE.uniforms /* v11 towers: */, tGlyph: { value: glyphTex }, tText: { value: text.texture }, uHero: { value: 0 }, uHeat: U.uHeat }, vertexShader: VERT, fragmentShader: NAMES_FRAG.replace('PLATE_W', PW.toFixed(7)) });
    const names = new THREE.Mesh(g, m); names.frustumCulled = false; names.name = 'open2-register-plates'; group.add(names); tris += idx.length / 3; group.userData.names = names; }
  // ---- the hero plate at level L1: the same shader on the hero plate's own quad, 2.5 mm behind the wall's plane (shown by register.js when the lens is 0.55 m off the wall)
  { const y0 = R.ringY(27)[0] + 2 * R.plateH, a0 = th0, a1 = th0 + dth, back = 0.0025, rr = Rv - back / Math.cos(dth / 2), pos = [], nor = [], uv = [], rg = [];
    for (const [a, u] of [[a0, 0], [a1, 1]]) for (const [y, v] of [[y0, 2 * R.plateH], [y0 + R.plateH, namesH]]) { pos.push(rr * Math.sin(a), y, rr * Math.cos(a)); nor.push(Math.sin(thH), 0, Math.cos(thH)); uv.push(u, v); rg.push(27); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aRing', new THREE.Float32BufferAttribute(rg, 1)); g.setIndex([0, 2, 1, 1, 2, 3]);
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...HERO_FACE.uniforms /* v11 towers: */, tGlyph: { value: glyphTex }, tText: { value: text.texture }, uHero: { value: 1 }, uHeat: U.uHeat }, vertexShader: VERT, fragmentShader: NAMES_FRAG.replace('PLATE_W', PW.toFixed(7)) });
    const h = new THREE.Mesh(g, m); h.frustumCulled = false; h.name = 'open2-register-heroL1'; h.visible = false; group.add(h); tris += 2; group.userData.heroL1 = h; }
  // ---- the rim bands: a true cylinder 20 mm proud of the plates, 12 units of 15.7 m round each ring; uv.x = units from the first one's left end (its words' middle at the hero azimuth + band.s0), uv.y = metres up the band
  const unit = 2 * Math.PI * RB / R.band.repeat, bandH = R.ringH - namesH - R.lip.h;
  { const SEG = 384, pos = [], nor = [], uv = [], rg = [], idx = []; let n = 0, thB = thH + R.band.s0 / R.R - Math.PI / R.band.repeat;
    for (let k = 1; k <= R.rings; k++) { const y0 = R.ringY(k)[0] + namesH;
      for (let i = 0; i <= SEG; i++) { const a = thB + i / SEG * 2 * Math.PI, sx = Math.sin(a), cz = Math.cos(a); for (const [y, v] of [[y0, 0], [y0 + bandH, bandH]]) { pos.push(RB * sx, y, RB * cz); nor.push(sx, 0, cz); uv.push(i / SEG * R.band.repeat, v); rg.push(k); } }
      for (let i = 0; i < SEG; i++) { const a = n + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } n += (SEG + 1) * 2;
      // the band's foot: a small ledge back to the plates (water drips from it)
      for (let i = 0; i <= SEG; i++) { const a = thB + i / SEG * 2 * Math.PI, sx = Math.sin(a), cz = Math.cos(a); pos.push(RB * sx, y0, RB * cz, (R.R - 0.004) * sx, y0 + 0.004, (R.R - 0.004) * cz); nor.push(0, -1, 0, 0, -1, 0); uv.push(i / SEG * R.band.repeat, 0.001, i / SEG * R.band.repeat, 0.0); rg.push(k, k); }
      for (let i = 0; i < SEG; i++) { const a = n + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } n += (SEG + 1) * 2; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aRing', new THREE.Float32BufferAttribute(rg, 1)); g.setIndex(idx);
    const T = tally, dig = s => new Float32Array(s.split('').map(Number));
    const digH = { value: dig(T.held.text) }, digR = { value: dig(T.released.text) }, mk = (cut, geo) => new THREE.ShaderMaterial({ uniforms: { ...U, ...HERO_FACE.bandUniforms /* v11 towers8: */, tBand: { value: bandTex.texture }, tGlyph: { value: glyphTex }, uUnit: { value: unit }, uRelief: { value: R.band.relief }, uHeroCut: { value: cut }, uGeo: { value: geo },
      uWheelH: { value: new THREE.Vector4(T.held.x, T.base - R.band.y[0], T.wheel, T.cap) }, uWheelR: { value: new THREE.Vector4(T.released.x, T.base - R.band.y[0], T.wheel, T.cap) }, uDigH: digH, uDigR: digR }, vertexShader: VERT, fragmentShader: BAND_FRAG, side: THREE.DoubleSide });
    const bands = new THREE.Mesh(g, mk(heroCut ? 1 : 0, 0)); bands.frustumCulled = false; bands.name = 'open2-register-bands'; group.add(bands); tris += idx.length / 3; group.userData.bands = bands; group.userData.digR = digR; group.userData.digH = digH;
    // THE CAST WORDS of ring 27 as real letters (register/band.js): the band's cylinder is cut away under them
    if (heroCut) { const lg = bandLetters({ R, field, RB, unit }), letters = new THREE.Mesh(lg, mk(0, 1)); letters.frustumCulled = false; letters.name = 'open2-register-cast-words'; group.add(letters); tris += lg.index.count / 3; group.userData.letters = letters; } }
  // ---- the lips: every ring's upper edge, 0.30 m out, with a drip nose; and under each ring a shadow gap where it rides on the one below
  { const SEG = 256, prof = [[0.02, -0.20, 0, -1], [0.262, -0.185, 0, -1], [0.266, -0.215, -1, 0], [0.300, -0.215, 0, -1], [0.300, -0.03, 1, 0], [0.272, 0.0, 0.5, 0.86], [-0.004, 0.0, 0, 1]], pos = [], nor = [], uv = [], rg = [], idx = []; let n = 0;
    for (let k = 1; k <= R.rings; k++) { const yt = R.ringY(k)[1];
      for (let j = 0; j + 1 < prof.length; j++) { const A = prof[j], B = prof[j + 1], dx = B[0] - A[0], dy = B[1] - A[1], l = Math.hypot(dx, dy) || 1, nr = dy / l, ny = -dx / l;
        for (let i = 0; i <= SEG; i++) { const a = i / SEG * 2 * Math.PI, sx = Math.sin(a), cz = Math.cos(a); pos.push((R.R + A[0]) * sx, yt + A[1], (R.R + A[0]) * cz, (R.R + B[0]) * sx, yt + B[1], (R.R + B[0]) * cz); nor.push(nr * sx, ny, nr * cz, nr * sx, ny, nr * cz); uv.push(a * R.R, j, a * R.R, j + 1); rg.push(k, k); }
        for (let i = 0; i < SEG; i++) { const a = n + i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } n += (SEG + 1) * 2; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aRing', new THREE.Float32BufferAttribute(rg, 1)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ uniforms: { ...U }, vertexShader: VERT, fragmentShader: LIP_FRAG, side: THREE.DoubleSide });
    const lips = new THREE.Mesh(g, m); lips.frustumCulled = false; lips.name = 'open2-register-lips'; group.add(lips); tris += idx.length / 3; group.userData.lips = lips; }
  return { group, names: group.userData.names, heroL1: group.userData.heroL1, bands: group.userData.bands, lips: group.userData.lips, letters: group.userData.letters, digR: group.userData.digR, digH: group.userData.digH, tris, calls: heroCut ? 5 : 4, PW, unit, th0, dth, thH, Rv, RB };
}
