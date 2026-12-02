// plate/steel.js (v11 r3 open2, system `plate`). THE HERO PLATE'S STEEL: one material, and in it the whole relief of the plate.
//
// The letters are REAL TRENCHES, but they are not triangles. The plate is a sheet 0.6 mm in front of the steel's face; for every pixel this shader walks the
// lens's ray down through the relief (plate/atlas.js: the distance to the nearest stroke) until it meets the steel: the lip's burr, the trench's wall, its
// floor, a dimple's cone, the wall of a drilled bore, or the light behind it. What it meets it shades (three's own physical lighting: every light `air` makes,
// with its shadow map, and the environment), and it writes THAT point's depth, so that the fly's feet, the beads, the contact shadows and the lens's blur all
// meet the relief as they would meet geometry. Nothing is tessellated, so nothing is faceted at 3840 x 2160 with the lens 26 mm from the wall: a wall is exact
// to a few microns. (Bible B.1.4 asks for level L0 as geometry: this is geometry without triangles; lab/v11/open2/plate/DECISIONS.md, D2.)
//
// THE LEDGER LINE (bible B.1.11, point 0; DECISIONS.md D1): the NAME (cut: trench 3 x 2 mm, burr), a LEADER of punched dots, the STAMP (struck), the VERDICT
// CELL at the line's end (a scribed circle; HELD: a blind dimple; RELEASED: a bore through the wall with the core's light behind it); a deep double rule
// between one column's cells and the next column's names.
//   makeSteel({ atlasA, atlasB, cells, noise, env, extent }) -> THREE.MeshPhysicalMaterial (userData.u: its uniforms; set uFrame, uHeadS, uPixAng, uStar every sub-frame)
import * as THREE from 'three';

const PARS = /* glsl */`
uniform sampler2D tAtlasA, tAtlasB, tNoise, tCells;
uniform vec4 uRectA, uRectB;          // s0, v0, s1, v1 of each atlas
uniform vec2 uTexel;                  // metres a texel: A, B
uniform vec3 uExt;                    // the plate: half width, v0, v1
uniform float uFrame, uHeadS, uPixAng, uWet, uFar, uSeed;
uniform vec2 uFade;                   // the hand-over to the Register's level L1: this plate thins out between these distances of the lens from the wall (0, 0: never)
uniform vec3 uStar;                   // the radiance of the light behind a released cell
uniform vec2 uHeroRow;                // the hero line: its column and its row from the baseline (2, 0)
uniform vec3 uHeatP[4], uHeatC[4];    // the hero line's own glow as three small lights over it, and the star's as a fourth: where (plate metres), how much (candela x colour)
uniform mat4 modelViewMatrix; uniform mat4 projectionMatrix; uniform mat3 normalMatrix; uniform mat4 modelMatrix;
// (the shadow maps are read at the place that was MET, not at the sheet over it: at 12 degrees the two are 3 mm apart, and a fly's leg is 0.2 mm thick)
#if NUM_SPOT_LIGHT_COORDS > 0
uniform mat4 spotLightMatrix[ NUM_SPOT_LIGHT_COORDS ];
#endif
#ifdef USE_SHADOWMAP
#if NUM_DIR_LIGHT_SHADOWS > 0
uniform mat4 directionalShadowMatrix[ NUM_DIR_LIGHT_SHADOWS ];
#endif
#if NUM_POINT_LIGHT_SHADOWS > 0
uniform mat4 pointShadowMatrix[ NUM_POINT_LIGHT_SHADOWS ];
#endif
#endif
vec4 gHitW;
varying vec3 vPlate; varying vec3 vRoP;
#define TW 0.0015
#define TD 0.0020
#define ZT 0.00060
#define ZB (-0.0024)
#define COL 0.275
#define ROW 0.032
#define RB 0.0045
#define THK 0.016
float gLodA, gLodB, gDT, gDS, gRC, gVerd, gDot, gRule, gEdge, gCut, gRowN, gNameEnd, gFlat, gHero, gMistOn;
vec2 gCellC, gLP, gID;
vec3 gHitP, gHitV, gNrmV, gNrmWV, gAlb, gEmis; float gRough, gMetal, gCoat, gCoatR, gAO, gSpecOcc, gAlpha, gDSpec, gCoatOcc;

vec4 nz4(vec2 p, float cell) { vec2 x = p / cell, i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return textureLod(tNoise, (i + f + 0.5) / 256.0, 0.0); }
vec4 atl(vec2 p) {
  vec2 ub = (p - uRectB.xy) / (uRectB.zw - uRectB.xy);
  if (ub.x > 0.0015 && ub.x < 0.9985 && ub.y > 0.003 && ub.y < 0.997) return textureLod(tAtlasB, ub, gLodB);
  return textureLod(tAtlasA, (p - uRectA.xy) / (uRectA.zw - uRectA.xy), gLodA);
}
// lights.js heat(age): the radiance of a trench cut AGE seconds ago. Orange-white, orange, dim orange, nothing: it dims, it never reddens.
vec3 heatOf(float age) {
  if (age < 0.0) return vec3(0.0);
  vec3 k0 = vec3(70.0, 57.4, 38.5), k1 = vec3(30.0, 18.6, 9.0), k2 = vec3(12.0, 6.0, 2.16), k3 = vec3(5.0, 2.1, 0.6), k4 = vec3(2.2, 0.88, 0.22);
  if (age < 0.5) return mix(k0, k1, smoothstep(0.0, 0.5, age));
  if (age < 2.0) return mix(k1, k2, smoothstep(0.5, 2.0, age));
  if (age < 5.0) return mix(k2, k3, smoothstep(2.0, 5.0, age));
  if (age < 8.0) return mix(k3, k4, smoothstep(5.0, 8.0, age));
  return mix(k4, vec3(0.0), smoothstep(8.0, 12.0, age));
}
// when (frame) the cutter passed the place s of the hero line: it is at map.js PLATE.headAt(f) from 0 to 13 (s 0.085 .. 0.094); before that lights.js cutAge's pace
float cutFrame(float s) { float a = 13.0 - 158.4 * (0.095 - s) / 0.095, b = 13.0 * (s - 0.085) / 0.009; return mix(a, b, smoothstep(0.080, 0.085, s)); }

// THE RELIEF. Returns F: > 0 where the steel is flat (z = 0) within F metres of p; <= 0 inside a feature, and then h = the steel's height there (h = -1: a bore).
float relief(vec2 p, out float h) {
  h = 0.0; gVerd = 0.0; gRC = 1.0; gDot = 1.0; gRule = 1.0; gCut = 1.0; gHero = 0.0;
  float edge = min(uExt.x - abs(p.x), min(p.y - uExt.y, uExt.z - p.y)) - 0.0035; gEdge = edge;
  if (edge < 0.0012) { h = edge < 0.0 ? -0.012 : -0.0010 * (1.0 - smoothstep(0.0, 0.0012, edge)); gDT = 0.008; gDS = 0.002; return -1.0; }      // the seam: the plate's own edge, a small chamfer, the dark gap
  vec4 a = atl(p); float dT = a.r * 0.008, dS = a.g * 0.002; gDT = dT; gDS = dS;
  float F = min(edge - 0.0012, min(dT - 0.0026, dS - 0.0008));
  // the row and the column this point is in
  float ci = floor((p.x + 0.55 + 0.0138) / COL), ri = floor((p.y + 0.005) / ROW); vec2 lp = vec2(p.x - (ci - 2.0) * COL, p.y - ri * ROW); gLP = lp; gID = vec2(ci, ri);
  bool row = ci >= 0.0 && ci <= 3.0 && ri >= -5.0 && ri <= 36.0; float verd = 0.0, nameEnd = 0.0;
  if (row) { vec4 cd = texelFetch(tCells, ivec2(int(ci), int(36.0 - ri)), 0); verd = floor(cd.r * 255.0 / 60.0 + 0.5); nameEnd = cd.g * 0.25; gVerd = verd; gNameEnd = nameEnd;
    gHero = (ci == uHeroRow.x && ri == uHeroRow.y) ? 1.0 : 0.0;
    // the verdict cell at the line's end
    vec2 cc = vec2(0.2535, 0.011); float rc = length(lp - cc); gRC = rc; gCellC = vec2((ci - 2.0) * COL, ri * ROW) + cc; F = min(F, rc - 0.0076);
    // the leader: punched dots on the row's middle line
    float k = floor((0.243 - lp.x) / 0.006 + 0.5), ds = 0.243 - 0.006 * k, lo = nameEnd > 0.0 ? nameEnd + 0.0055 : 0.003, hi = verd >= 2.0 ? 0.2135 : 0.2440;
    float dd = (ds >= lo && ds <= hi) ? length(lp - vec2(ds, 0.011)) : 0.0030; gDot = dd; F = min(F, dd - 0.0014);
    if (ci <= 2.0) F = min(F, 0.2616 - lp.x);
  } else F = min(F, 0.004);
  // the double rule between this column's names and the cells of the column before it
  if (ci >= 1.0 && ci <= 3.0 && p.y > -0.185 && p.y < 1.185) { float gr = min(abs(lp.x + 0.0128), abs(lp.x + 0.0098)); gRule = gr; F = min(F, gr - 0.0011); }
  F = min(F, 0.0075);
  if (F > 0.0) return F;
  // ---- the heights ----
  if (dT < 0.0027) {      // a cut stroke: the trench (a U: a flat floor, walls that stand), and on its lip the burr: metal thrown up and frozen, ragged
    float cut = 1.0; if (gHero > 0.5 && p.x > 0.070) { cut = 1.0 - smoothstep(uHeadS - 0.00025, uHeadS + 0.00030, p.x); } gCut = cut;
    float x = dT / TW, tr = x < 1.0 ? -TD * pow(max(1.0 - pow(x, 3.4), 0.0), 0.294) : 0.0;
    vec4 n1 = nz4(mat2(0.857, -0.515, 0.515, 0.857) * p, 0.00037), n2 = nz4(mat2(0.620, 0.785, -0.785, 0.620) * p + 0.731, 0.00013);      // (turned off the lattice's own axes: an upright stroke must not get a tooth to every lattice cell)
    float rag = 1.7 * n1.r * n1.g + 0.30 * n2.b + 0.9 * smoothstep(0.80, 0.97, n1.b), lipC = TW + 0.00021 + 0.00010 * (n1.a - 0.5), lipW = 0.00012 + 0.00007 * n2.g;
    float fresh = gHero > 0.5 ? 1.0 : 0.62, burr = min(0.00026 * fresh * rag * exp(-pow((dT - lipC) / lipW, 2.0)), ZT - 0.00008);
    h += (tr + burr) * cut;
  }
  if (dS < 0.0008) { float x = dS / 0.00052; h += -0.00045 * max(1.0 - x, 0.0) + 0.00007 * exp(-pow((dS - 0.00062) / 0.00010, 2.0)); }      // a struck stamp: a V, a lifted rim
  if (row && gRC < 0.0076) {
    float cr = abs(gRC - 0.0070); h += -0.00025 * max(1.0 - cr / 0.000175, 0.0);                                                           // the scribed circle
    if (verd == 2.0) h += -0.0019 * max(1.0 - gRC / 0.0032, 0.0) + 0.00006 * exp(-pow((gRC - 0.0034) / 0.00012, 2.0));                      // HELD: a blind dimple (a drill's point)
    else if (verd == 3.0) { if (gRC < RB) h = -1.0; else h += -max(0.0052 - gRC, 0.0); }                                                   // RELEASED: a bore, countersunk
    else h += -0.0004 * max(1.0 - gRC / 0.0005, 0.0);                                                                                     // not judged: the prick of a centre punch
  }
  if (gDot < 0.0014) { float q = gDot / 0.0010; h += -0.0005 * sqrt(max(1.0 - q * q, 0.0)) + 0.00005 * exp(-pow((gDot - 0.00112) / 0.00010, 2.0)); }
  if (gRule < 0.0011) h += -0.0020 * (1.0 - smoothstep(0.00050, 0.00070, gRule)) + 0.00004 * exp(-pow((gRule - 0.00082) / 0.00010, 2.0));
  return F;
}

// THE WALK. kind: 0 the steel's relief, 1 the wall of a bore, 2 the light behind a bore.
float gKind;
vec3 walk(vec3 P0, vec3 rd, float fp) {
  float lxy = max(length(rd.xy), 1e-5), dn = max(-rd.z, 1e-5), hs = max(0.00004, 0.6 * fp), dtFine = min(hs / lxy, 0.00016 / dn);
  float t = 0.0, tPrev = 0.0, h; vec3 p = P0; gKind = 0.0; gFlat = 0.0;
  for (int i = 0; i < 240; i++) {
    p = P0 + rd * t;
    if (abs(p.x) > uExt.x || p.y < uExt.y || p.y > uExt.z) { gKind = 3.0; return p; }      // over the plate's edge: what is beyond is not this plate's
    float F = relief(p.xy, h);
    if (h < -0.5) {      // inside a bore's circle: its wall is a cylinder, and behind the wall's thickness is the light
      vec2 q = p.xy - gCellC; float A = dot(rd.xy, rd.xy), B = dot(q, rd.xy), C = dot(q, q) - RB * RB, tw = A > 1e-10 ? (-B + sqrt(max(B * B - A * C, 0.0))) / A : 1e9, zw = p.z - dn * tw;
      if (zw < -THK) { gKind = 2.0; return p + rd * ((p.z + THK) / dn); }
      if (zw < -0.0008) { gKind = 1.0; return p + rd * tw; }
      tPrev = t; t += tw + 2e-5; continue;
    }
    if (p.z <= h) {      // under the steel: the crossing lies between tPrev and t
      float a = tPrev, b = t; for (int k = 0; k < 9; k++) { float m = 0.5 * (a + b), hh; vec3 q = P0 + rd * m; relief(q.xy, hh); if (hh < -0.5) hh = -0.05; if (q.z <= hh) b = m; else a = m; }
      p = P0 + rd * b; relief(p.xy, h); return p;
    }
    if (F > 0.0) { float tPlane = p.z / dn, tSafe = F / lxy; if (tPlane <= tSafe) { p = P0 + rd * (t + tPlane); p.z = 0.0; gFlat = 1.0; return p; } tPrev = t; t += tSafe + 0.3 * dtFine; continue; }
    tPrev = t;
    float adv = dtFine; if (p.z > 0.0 && gDT < 0.0010) adv = max(adv, min((0.0010 - gDT) / lxy, p.z / dn));      // over an open trench, above the plane: nothing before the lip or the plane
    t += adv;
  }
  p = P0 + rd * t; p.z = min(p.z, 0.0); gFlat = 1.0; return p;      // (out of steps: far along a grazing ray, out of focus)
}
// THE MIST ON THE WET STEEL: small drops, one to a cell of a jittered lattice, each a dome in the water's skin (its slope, to lean the skin's normal by)
vec3 mistC(vec2 p, float cell, float seed, float share, float fp, out vec2 c) {
  vec2 ci = floor(p / cell); vec4 r = texelFetch(tNoise, ivec2(mod(ci + seed, 256.0)), 0);
  c = (ci + 0.5 + (r.xy - 0.5) * 0.30) * cell; vec2 d = p - c; float R = cell * (0.13 + 0.21 * r.z), rr = length(d), k = rr / R;
  float inD = step(1.0 - share, r.w) * (1.0 - smoothstep(0.88, 1.0, k)) * (1.0 - smoothstep(0.22 * cell, 0.55 * cell, fp));
  return vec3(d / max(rr, 1e-9) * (k / sqrt(max(1.0 - 0.70 * k * k, 0.06))) * 0.9, inD);
}
vec3 mist(vec2 p, float cell, float seed, float share, float fp) { vec2 c; return mistC(p, cell, seed, share, fp, c); }
// the relief's own shadow towards a light that stands close over the wall (the arc 9 mm out: every lip and burr throws a long shadow along the steel)
float plateShadowP(vec3 L) {
  if (gKind > 0.5) return 1.0;
  vec3 d = L - gHitP; float len = length(d); if (len > 0.6 || len < 1e-5) return 1.0;
  float rise = d.z; if (rise <= 0.0) return 0.0;
  float tEnd = clamp((ZT - gHitP.z) / rise, 0.0, 1.0); bool plainFar = gFlat > 0.5 && gFar > 0.006;      // (plain steel far from every lip: only the mist can shade it)
  float sh = 1.0, h;
  if (!plainFar) for (int i = 1; i <= 18; i++) { float u = float(i) / 18.0, t = tEnd * u * u; vec3 q = gHitP + d * t; float F = relief(q.xy, h); if (F > 0.0) h = 0.0; if (h < -0.5) h = -0.02;
    sh = min(sh, clamp(1.0 + (q.z - h + 0.00002) / (0.06 * t * len + 0.00003), 0.0, 1.0)); if (sh <= 0.0) break; }
  // the mist's drops throw their own small shadows along the steel when the light rakes it (a drop a tenth of a millimetre high: a shadow a millimetre long)
  if (sh > 0.0 && gFlat > 0.5 && gMistOn > 0.0 && gHitP.z > -0.00001) { vec2 dir = normalize(d.xy + 1e-9); float slope = rise / max(length(d.xy), 1e-6), ms = 1.0;
    for (int i = 1; i <= 14; i++) { float x = 0.000045 * float(i) * (1.0 + 0.16 * float(i)); if (x * slope > 0.00022) break; vec2 q = gHitP.xy + dir * x;
      for (int j = 0; j < 2; j++) { float cell = j == 0 ? 0.00031 : 0.00105, share = j == 0 ? 0.62 : 0.25; vec2 qq = q + (j == 0 ? 0.0 : 0.00077), ci = floor(qq / cell); vec4 r = texelFetch(tNoise, ivec2(mod(ci + (j == 0 ? 17.0 : 91.0), 256.0)), 0);
        if (r.w < 1.0 - share) continue; vec2 dd = qq - (ci + 0.5 + (r.xy - 0.5) * 0.30) * cell; float R = cell * (0.13 + 0.21 * r.z), k2 = dot(dd, dd) / (R * R); if (k2 >= 1.0) continue;
        vec2 d0 = dd - dir * x - (qq - q) * 0.0; if (dot(d0, d0) < R * R) continue;      // (the drop this very place is under does not shade itself: its own skin's lean does that)
        ms = min(ms, clamp((x * slope - 0.62 * R * sqrt(1.0 - k2)) / (0.25 * R) + 1.0, 0.0, 1.0)); } }
    sh *= mix(1.0, ms, gMistOn); }
  return sh;
}
float plateShadow(vec3 Lv) { return plateShadowP(transpose(mat3(modelViewMatrix)) * (Lv - modelViewMatrix[3].xyz)); }
void plateMain() {
  if (uFade.y > 0.0) { float wL1 = smoothstep(uFade.x, uFade.y, vRoP.z); if (wL1 > 0.0 && fract(sin(dot(gl_FragCoord.xy + uSeed * 61.7, vec2(12.9898, 78.233))) * 43758.5453) < wL1) discard; }
  vec3 rd = normalize(vPlate - vRoP); float dist0 = length(vPlate - vRoP), fp = dist0 * uPixAng;
  gLodA = max(log2(fp / uTexel.x), 0.0); gLodB = max(log2(fp / uTexel.y), 0.0);
  vec3 hit = walk(vPlate, rd, fp); float kind = gKind, flat_ = gFlat; if (kind == 3.0) discard;
  float h0; float F0 = relief(hit.xy, h0);      // (sets the globals for the place that was met)
  float dT = gDT, dS = gDS, rc = gRC, verd = gVerd, dot_ = gDot, rule = gRule, edge = gEdge, cut = gCut, hero = gHero; vec2 lp = gLP, id = gID, cellC = gCellC;
  if (edge < -0.0005 && hit.z < -0.004) { }      // the seam's gap: dark, kept (a recess behind the plates)
  // ---- the normal of what was met ----
  vec3 n = vec3(0.0, 0.0, 1.0);
  if (kind == 1.0) n = vec3(-(hit.xy - cellC) / RB, 0.0);
  else if (kind == 0.0 && flat_ < 0.5 && F0 <= 0.0) { float e = max(0.000025, 0.45 * fp), ha, hb, hc, hd; relief(hit.xy + vec2(e, 0.0), ha); relief(hit.xy - vec2(e, 0.0), hb); relief(hit.xy + vec2(0.0, e), hc); relief(hit.xy - vec2(0.0, e), hd);
    ha = max(ha, -0.006); hb = max(hb, -0.006); hc = max(hc, -0.006); hd = max(hd, -0.006); n = normalize(vec3(hb - ha, hd - hc, 2.0 * e)); relief(hit.xy, h0); }
  float depth = clamp(-hit.z / TD, 0.0, 1.0), inT = (1.0 - smoothstep(TW * 0.96, TW * 1.03, dT)) * cut, micro = 1.0 - smoothstep(0.00015, 0.0009, fp);
  // ---- the steel: gunmetal plate under mill scale (dark, matt), the rolling mill's streaks along the text, the grinder's lines, pits; and all of it wet ----
  vec4 nA = nz4(hit.xy, 0.013), nB = nz4(hit.xy + 0.37, 0.0027), nC = nz4(vec2(hit.x * 0.035, hit.y) + 0.11, 0.000085), nD = nz4(hit.xy + 0.59, 0.00030), nE = nz4(vec2(hit.x * 0.05, hit.y) + 0.83, 0.0031);
  float scale = smoothstep(0.25, 0.75, 0.45 * nA.r + 0.30 * nB.g + 0.25 * nE.r);
  vec3 alb = mix(vec3(0.200, 0.214, 0.245), vec3(0.135, 0.146, 0.172), scale) * (0.92 + 0.16 * nE.g); float rough = mix(0.52, 0.64, scale) + 0.08 * (nC.r - 0.5), metal = mix(0.80, 0.62, scale), dspec = 0.22;
  float pit = smoothstep(0.87, 0.96, nD.r) * micro; alb *= 1.0 - 0.5 * pit; rough += 0.2 * pit;
  vec4 nS = nz4(vec2(hit.x * 0.022 + hit.y * 0.004, hit.y) + 0.47, 0.00011);
  float scr = smoothstep(0.78, 0.93, nC.r) + 0.8 * smoothstep(0.83, 0.95, nS.g);      // the grinder's lines: a few, each its own, not a weave
  vec3 nm = n; nm.y += micro * (0.22 * scr * (nC.g - 0.5) + 0.025 * (nC.b - 0.5)); nm.xy += micro * 0.035 * (nD.gb - 0.5) + micro * 0.25 * pit * (nD.gb - 0.5); rough -= 0.10 * min(scr, 1.0) * micro; alb *= 1.0 + 0.25 * min(scr, 1.0) * micro;
  // the water on it: a film that has run down the wall in rivulets (its skin leans left and right, hardly up or down: a lamp's light is drawn out ALONG the text)
  vec4 wR = nz4(vec2(hit.x, hit.y * 0.22) + 0.41, 0.00048), wF = nz4(vec2(hit.x, hit.y * 0.55) + 0.17, 0.00015);
  vec3 nw = n; nw.x += (0.5 + 0.5 * micro) * (0.10 * (wR.r - 0.5) + 0.06 * (wF.g - 0.5)); nw.y += (0.5 + 0.5 * micro) * (0.035 * (wR.b - 0.5) + 0.045 * (wF.b - 0.5));
  // the water that has run down from the strokes over this place, and the rust it carried
  float weep = 1.0 - atl(hit.xy).b, run = nz4(vec2(hit.x, hit.y * 0.06) + 0.23, 0.00070).r, rust = smoothstep(0.42, 0.95, weep * (0.55 + 0.9 * run)) * (0.25 + 0.75 * smoothstep(3.5, 9.0, id.y + 2.0 * nA.b));
  // ---- inside a cut stroke ----
  float coat = uWet, coatR = mix(0.10, 0.035 + 0.03 * nB.r, micro), ao = 1.0, socc = 1.0, mistIn = 0.0, watIn = 0.0, mistPlain = 0.0; vec3 emis = vec3(0.0);
  float ripN = nz4(mat2(0.857, -0.515, 0.515, 0.857) * hit.xy + 0.37, 0.00052).g, rip = 0.5 + 0.5 * sin(dot(hit.xy, vec2(19000.0 + 5000.0 * nB.r)) + 7.5 * (dT / TW) * (dT / TW) + 6.0 * nB.b + 5.0 * ripN);      // the arc's ripples: crescents across the trench, about three to a millimetre, never quite evenly
  if (inT > 0.0) {
    vec4 nR = nz4(hit.xy + 0.913, 0.00016);
    vec3 bare = mix(vec3(0.40, 0.41, 0.43), vec3(0.24, 0.25, 0.28), 0.6 * nR.r + 0.2 * rip);
    alb = mix(alb, bare, inT); rough = mix(rough, 0.36 + 0.22 * nR.g, inT); metal = mix(metal, 0.95, inT); dspec = mix(dspec, 0.6, inT);
    nm.xy += inT * micro * (0.22 * (nR.rg - 0.5) + 0.10 * (rip - 0.5));
    ao = mix(1.0, 0.22, depth * inT); socc = mix(1.0, 0.16, depth * inT);
  }
  // the burr: bright frozen metal
  float lip = exp(-pow((dT - TW - 0.00021) / 0.00022, 2.0)) * cut * step(0.00002, hit.z);
  alb = mix(alb, vec3(0.50, 0.50, 0.51), 0.85 * lip); rough = mix(rough, 0.27, 0.85 * lip); metal = mix(metal, 1.0, lip); dspec = mix(dspec, 1.0, lip);
  // THE HEAT of the hero line: each place by how long ago it was cut. And the colours the heat left on the steel beside it: blue, purple, bronze, straw.
  if (hero > 0.5 && dT < 0.0075) {
    float age = (uFrame - cutFrame(hit.x)) / 24.0; vec3 ht = heatOf(age) * cut; float hot = clamp(ht.r / 12.0, 0.0, 1.0);
    vec4 nH = nz4(hit.xy + 0.277, 0.00050); float core = 1.0 - smoothstep(TW * 0.30, TW * 1.02, dT);
    alb = mix(alb, vec3(0.085, 0.070, 0.060), inT * (0.55 + 0.45 * hot)); rough = mix(rough, 0.80, inT * 0.8); dspec = mix(dspec, 0.07, inT); socc *= 1.0 - 0.5 * inT;      // hot steel under its own scale: dark, and it shines by itself
    // cooling steel: dark plates of scale with the bright metal showing in the cracks between them (none while it is white: the first second)
    vec4 nK = nz4(hit.xy + 0.639, 0.00034), nK2 = nz4(hit.xy + 0.151, 0.00013); float crack = max(1.0 - smoothstep(0.0, 0.085, abs(nK.r - 0.5)), 0.7 * (1.0 - smoothstep(0.0, 0.10, abs(nK2.g - 0.5)))), crust = smoothstep(0.4, 3.5, age) * micro;
    emis = ht * inT * (0.55 + 0.60 * core) * mix(0.70 + 0.60 * nH.r, 0.22 + 1.9 * crack, crust) * (0.85 + 0.3 * rip);
    alb *= 1.0 - 0.4 * crust * (1.0 - crack) * inT;
    emis *= min(1.0, max(6.0, ht.r) / max(emis.r, 1e-4));      // (HARD EDGE: a trench is never brighter than the table's own heat, and an old one (the G under the fly: 4.2) never over radiance 6, even in its brightest crack)
    emis += ht * 0.20 * lip;                                                                  // the burr's inner face holds the trench's glow
    emis += ht * 0.016 * exp(-max(dT - TW, 0.0) / 0.0014) * (1.0 - inT);                      // and the wet film beside it carries a little of it outwards
    float x = max(dT - TW, 0.0) / 0.001 + 1.3 * (nH.b - 0.5) + 0.7 * (nB.a - 0.5), tint = (1.0 - inT) * (1.0 - smoothstep(1.2, 3.6, x)) * cut * (0.55 + 0.45 * nH.g);
    vec3 tc = x < 0.4 ? vec3(0.13, 0.14, 0.17) : x < 1.0 ? mix(vec3(0.13, 0.14, 0.17), vec3(0.14, 0.21, 0.46), smoothstep(0.4, 1.0, x)) : x < 1.7 ? mix(vec3(0.14, 0.21, 0.46), vec3(0.36, 0.21, 0.40), smoothstep(1.0, 1.7, x)) : x < 2.5 ? mix(vec3(0.36, 0.21, 0.40), vec3(0.46, 0.31, 0.17), smoothstep(1.7, 2.5, x)) : mix(vec3(0.46, 0.31, 0.17), vec3(0.50, 0.43, 0.24), smoothstep(2.5, 3.3, x));
    alb = mix(alb, tc, 0.55 * tint); rough = mix(rough, 0.42, 0.4 * tint); dspec = mix(dspec, 0.5, tint);
    coat *= 1.0 - 0.9 * (1.0 - smoothstep(0.0016, 0.0034, dT + 0.0008 * (nH.a - 0.5))) * (1.0 - smoothstep(4.0, 10.0, age));      // the heat has dried the steel beside a fresh cut
  } else {
    // a cold line: scale and rust in the trench, water in it
    float old = smoothstep(2.5, 8.0, id.y + 1.5 * nA.g);
    alb = mix(alb, mix(vec3(0.085, 0.090, 0.105), vec3(0.150, 0.075, 0.035), 0.20 + 0.6 * old * nB.r), inT * (0.70 + 0.2 * old));
    rough = mix(rough, 0.55, inT * 0.5); metal = mix(metal, 0.45, inT * old * nB.r);
    // WATER STANDS in the strokes that lie flat: on the lower lip, its skin leaning from the lip in to the floor: it looks up, and holds the sky
    if (inT > 0.0 && kind < 0.5) { float e2 = max(0.00012, fp), gy = (atl(hit.xy + vec2(0.0, e2)).r - atl(hit.xy - vec2(0.0, e2)).r) * 0.008 / (2.0 * e2), c = sign(gy) * dT, lvl = 0.0001 + 0.0007 * nB.a;
      float zw = -TD * smoothstep(-TW, lvl + 0.0002, c), wat = smoothstep(0.70, 0.92, abs(gy)) * step(hit.z, zw + 0.00008) * (1.0 - smoothstep(lvl, lvl + 0.00025, c)) * inT;
      if (wat > 0.0) { nw = normalize(mix(nw, vec3(0.03 * (wR.r - 0.5), 0.82, 0.58), wat)); coat = mix(coat, 1.0, wat); coatR = mix(coatR, 0.028, wat); alb *= 1.0 - 0.35 * wat; watIn = wat; } }
  }
  // SPATTER: drops of steel the arc threw out, frozen on the wall beside the fresh cut: beads of bright metal a tenth to a third of a millimetre across
  float spIn = 0.0;
  if (hero > 0.5 && kind < 0.5 && dT > TW + 0.0003 && dT < 0.0068) { vec2 sc; vec3 sp = mistC(hit.xy + 0.00231, 0.00074, 53.0, 0.34, fp * 0.55, sc);
    if (sp.z > 0.0) { float dc = atl(sc - 0.00231).r * 0.008 - TW; sp.z *= step(0.00045, dc) * (1.0 - smoothstep(0.0016, 0.0050, dc + 0.002 * (nB.a - 0.5))) * cut;
      if (sp.z > 0.0) { spIn = sp.z; nm = normalize(mix(nm, normalize(vec3(sp.xy * 1.5, 1.0)), spIn)); nw = normalize(mix(nw, nm, spIn)); alb = mix(alb, vec3(0.50, 0.50, 0.51), spIn); rough = mix(rough, 0.24, spIn); metal = mix(metal, 1.0, spIn); dspec = mix(dspec, 1.0, spIn); coat = mix(coat, 0.3, spIn); } } }
  // the mist: on plain wet steel only (not in a trench, not on a lip, not where the heat has dried it)
  { float plain = (1.0 - inT) * (1.0 - smoothstep(0.1, 0.5, lip)) * smoothstep(0.35, 0.8, coat) * (kind < 0.5 ? 1.0 : 0.0) * smoothstep(0.0, 0.0004, dT - TW - 0.0005) * step(0.0008, dS) * step(0.0013, dot_) * step(0.0011, rule) * step(0.0074, rc) * step(0.0012, edge) * (1.0 - spIn);
    vec3 m1 = mist(hit.xy, 0.00031, 17.0, 0.62, fp), m2 = mist(hit.xy + 0.00077, 0.00105, 91.0, 0.25, fp), mm = m2.z > 0.0 ? m2 : m1; float inD = mm.z * plain; mistPlain = plain * (1.0 - smoothstep(0.00007, 0.00017, fp));
    if (inD > 0.0) { nw = normalize(mix(normalize(nw), normalize(vec3(mm.xy, 1.0)), inD)); coatR = mix(coatR, 0.03, inD); mistIn = inD; } }
  // the seam's bolts weep: a streak of rust and water under each, and under the plate's upper edge
  { float bxs = uExt.x - 0.028, bx = abs(abs(hit.x) - bxs), vi = ceil((hit.y - (uExt.y + 0.03)) / 0.1914), dvb = uExt.y + 0.03 + 0.1914 * vi - hit.y;
    float wbolt = (1.0 - smoothstep(0.002, 0.013, bx + 0.006 * (run - 0.5))) * exp(-dvb / 0.060) * smoothstep(0.009, 0.014, dvb);
    float sj = floor((hit.x + bxs) / (2.0 * bxs / 6.0) + 0.5), bx2 = abs(hit.x - (-bxs + sj * 2.0 * bxs / 6.0)), dv2 = uExt.z - 0.03 - hit.y;
    wbolt = max(wbolt, (1.0 - smoothstep(0.002, 0.013, bx2 + 0.006 * (run - 0.5))) * exp(-dv2 / 0.075) * smoothstep(0.009, 0.014, dv2));
    float top = exp(-(uExt.z - 0.0035 - hit.y) / 0.035) * smoothstep(0.35, 0.8, run);
    rust = max(rust, max(0.9 * wbolt * (0.5 + 0.7 * nB.r), 0.6 * top)); }
  // rust that has wept down the steel, and the run of water that carried it
  alb = mix(alb, vec3(0.200, 0.100, 0.046), 0.55 * rust * (1.0 - inT)); metal = mix(metal, 0.35, 0.55 * rust * (1.0 - inT)); rough = mix(rough, 0.62, 0.5 * rust * (1.0 - inT));
  coatR = mix(coatR, 0.03, smoothstep(0.2, 0.8, weep * run));
  // struck and scribed and punched things: bright where the tool went
  float stamp = 1.0 - smoothstep(0.00036, 0.00056, dS); alb = mix(alb, vec3(0.34, 0.35, 0.37), 0.6 * stamp); dspec = mix(dspec, 0.8, stamp); ao *= 1.0 - 0.45 * stamp; socc *= 1.0 - 0.4 * stamp;
  float dotIn = 1.0 - smoothstep(0.0008, 0.0011, dot_); alb = mix(alb, vec3(0.36, 0.37, 0.39), 0.6 * dotIn); dspec = mix(dspec, 0.8, dotIn); ao *= 1.0 - 0.5 * dotIn; socc *= 1.0 - 0.5 * dotIn;
  float ruleIn = 1.0 - smoothstep(0.00056, 0.00074, rule); alb = mix(alb, mix(vec3(0.07, 0.075, 0.085), vec3(0.16, 0.08, 0.04), nB.g), 0.85 * ruleIn); ao *= 1.0 - 0.7 * ruleIn * depth; socc *= 1.0 - 0.8 * ruleIn; metal = mix(metal, 0.5, ruleIn * nB.g);
  if (rc < 0.0078) {
    float circ = 1.0 - smoothstep(0.00012, 0.00022, abs(rc - 0.0070)); alb = mix(alb, vec3(0.38, 0.39, 0.41), 0.6 * circ); dspec = mix(dspec, 0.8, circ); ao *= 1.0 - 0.4 * circ;
    if (verd == 2.0 && rc < 0.0034) { float turn = 0.5 + 0.5 * sin(rc * 52000.0); alb = mix(alb, vec3(0.30, 0.31, 0.33), 0.8); rough = 0.26 + 0.14 * turn; metal = 0.95; dspec = 0.8; nm.xy += micro * 0.12 * (turn - 0.5) * normalize(hit.xy - cellC + 1e-6); ao *= mix(1.0, 0.40, depth); socc *= mix(1.0, 0.40, depth); }
    if (verd == 3.0) {      // a released cell: the countersink, bright, lit by what comes up the bore; and the wet steel round it carries a little of that light
      if (rc < 0.0054) { alb = vec3(0.50, 0.51, 0.53); rough = 0.22; metal = 1.0; dspec = 1.0; emis += uStar * 0.022 * (1.0 - smoothstep(0.0046, 0.0054, rc)) * (0.55 + 0.9 * nD.b); }
      else emis += uStar * 0.0035 * exp(-(rc - 0.0054) / 0.0016) * (0.6 + 0.8 * wR.g);
    }
  }
  if (kind == 1.0) {      // the bore's wall: drilled steel, the drill's rings on it, lit from behind by the core: brighter the deeper
    float dep = clamp(-hit.z / THK, 0.0, 1.0), ring = 0.5 + 0.5 * sin(hit.z * 30000.0 + 3.0 * nD.r);
    alb = vec3(0.50, 0.51, 0.53); rough = 0.20 + 0.16 * ring; metal = 1.0; dspec = 1.0; nm.z += micro * 0.25 * (ring - 0.5); nw = nm; coat = 0.6 * uWet; coatR = 0.05;
    float dq = clamp(-hit.z / 0.0040, 0.0, 1.0); emis = uStar * (0.012 + 2.2 * dq * dq * dq) * (0.60 + 0.8 * ring); ao = 0.6; socc = 0.5;
  }
  if (kind == 2.0) { alb = vec3(0.0); emis = uStar; rough = 1.0; metal = 0.0; coat = 0.0; ao = 0.0; socc = 0.0; n = vec3(0.0, 0.0, 1.0); nm = n; nw = n; }
  if (edge < 0.0 && hit.z < -0.002) { alb = vec3(0.012, 0.013, 0.015); metal = 0.0; rough = 0.9; coat = 0.0; ao = 0.25; socc = 0.05; }      // the seam's gap
  // ---- out ----
  gHitP = hit; gHitV = (modelViewMatrix * vec4(hit, 1.0)).xyz; gHitW = modelMatrix * vec4(hit + vec3(0.0, 0.0, 0.00005), 1.0); gNrmV = normalize(normalMatrix * normalize(nm)); gNrmWV = normalize(normalMatrix * normalize(nw)); gDSpec = dspec;
  gAlb = alb; gRough = clamp(rough, 0.06, 1.0); gMetal = clamp(metal, 0.0, 1.0); gEmis = emis; gCoat = clamp(coat, 0.0, 1.0); gCoatR = coatR; gAO = ao; gSpecOcc = socc; gCoatOcc = mix(mix(socc, 1.0, 0.35), 1.0, max(watIn, mistIn));
  float em = max(emis.r, max(emis.g, emis.b)); gAlpha = 1.0 / (1.0 + 0.6 * em);
  gFar = F0; gMistOn = mistPlain; gFlat = flat_;
  vec4 clip = projectionMatrix * vec4(gHitV, 1.0); gl_FragDepth = clamp(clip.z / clip.w * 0.5 + 0.5, 0.0, 1.0);
}
`;

export function makeSteel({ atlasA, atlasB, cells, noise, env, extent, envIntensity = 1 }) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.05, envMap: env || null, envMapIntensity: envIntensity, side: THREE.FrontSide });
  const u = m.userData.u = { tAtlasA: { value: atlasA.texture }, tAtlasB: { value: atlasB.texture }, tNoise: { value: noise }, tCells: { value: cells },
    uRectA: { value: new THREE.Vector4(...atlasA.rect) }, uRectB: { value: new THREE.Vector4(...atlasB.rect) }, uTexel: { value: new THREE.Vector2(atlasA.texel, atlasB.texel) },
    uExt: { value: new THREE.Vector3(extent.hw, extent.v[0], extent.v[1]) }, uFrame: { value: 0 }, uHeadS: { value: 0.085 }, uPixAng: { value: 0.0003 }, uWet: { value: 1 }, uFar: { value: 0 }, uSeed: { value: 0 }, uFade: { value: new THREE.Vector2(0, 0) },
    uStar: { value: new THREE.Vector3(80, 88, 96) }, uHeroRow: { value: new THREE.Vector2(2, 0) },
    uHeatP: { value: [new THREE.Vector3(0.012, 0.011, 0.006), new THREE.Vector3(0.047, 0.011, 0.006), new THREE.Vector3(0.086, 0.011, 0.006), new THREE.Vector3(-0.0215, 0.011, 0.006)] }, uHeatC: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] } };
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlate; varying vec3 vRoP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlate = position; vRoP = -(transpose(mat3(modelViewMatrix)) * modelViewMatrix[3].xyz);');
    const LB = THREE.ShaderChunk.lights_fragment_begin.split('vPointShadowCoord[ i ]').join('( pointShadowMatrix[ i ] * gHitW )').split('vSpotLightCoord[ i ]').join('( spotLightMatrix[ i ] * gHitW )').split('vDirectionalShadowCoord[ i ]').join('( directionalShadowMatrix[ i ] * gHitW )').replace('vec3 geometryPosition = - vViewPosition;', 'vec3 geometryPosition = gHitV;').replace('normalize( vViewPosition )', 'normalize( - gHitV )')
      .replace('getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight ); if ( directLight.visible ) directLight.color *= plateShadow( pointLight.position );')
      // HIS NAME LIGHTS THEIRS: the hero line's glow (the hot trench, the steam over it) as three small lights 3.5 mm over the line: the lips and burrs of the lines round it catch it
      .replace('IncidentLight directLight;', `IncidentLight directLight;
        #if defined( RE_Direct )
        for (int hi = 0; hi < 4; hi++) { vec3 Lp = uHeatP[hi], dP = Lp - gHitP; float d2 = dot(dP, dP);
          if (d2 < 0.09 && gKind < 1.5 && dot(uHeatC[hi], vec3(1.0)) > 1e-5) { directLight.direction = normalize((modelViewMatrix * vec4(Lp, 1.0)).xyz - geometryPosition); directLight.color = uHeatC[hi] / (0.06 * sqrt(d2) + 0.4 * d2 + 2e-5) * plateShadowP(Lp) * (1.0 - smoothstep(0.03, 0.09, d2)); directLight.visible = true;
            RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); } }
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_pars_fragment>', '#include <clipping_planes_pars_fragment>\nfloat gFar;\n' + PARS)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nplateMain();')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = gAlb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = gNrmV;')
      .replace('#include <clearcoat_normal_fragment_maps>', '#ifdef USE_CLEARCOAT\nclearcoatNormal = gNrmWV;\n#endif')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = gEmis;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n#ifdef USE_CLEARCOAT\nmaterial.clearcoat = gCoat; material.clearcoatRoughness = clamp(gCoatR, 0.03, 1.0);\n#endif')
      .replace('#include <lights_fragment_begin>', LB)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular *= gDSpec; reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gSpecOcc;\n#ifdef USE_CLEARCOAT\nclearcoatSpecularIndirect *= gCoatOcc;\n#endif')
      .replace('#include <opaque_fragment>', 'gl_FragColor = vec4(outgoingLight, gAlpha);');
  };
  m.customProgramCacheKey = () => 'open2-plate-steel-13';
  return m;
}
