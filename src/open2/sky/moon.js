// sky/moon.js (v11 owner27 skyr9: split out of src/open2/sky.js, to the letter: the zero-pixel proof is in lab/v11/fix/skyr9/work/NOTES.md). THE MOON: its surface
// (basins, seas, craters of eight sizes, the four great craters, rays, the terminator's shadows; the night side as a civilisation seen from space: cities, streets, ring roads,
// a river, cloud, dawn, a storm) and THE CRAFT that crosses its lit limb. GLSL that sky.js puts into SKY_GLSL after its own constants and noise (SK_M.., SK_SUN, skH, skN, skF,
// skLod and the uniforms are sky.js's). moonGLSL({ v3, fl, P, CRAT, HUBS }): the same helpers and tables sky.js builds its own constants with.
export const moonGLSL = ({ v3, fl, P, CRAT, HUBS }) => /* glsl */`
// v11 owner27 skyr2: THE MOON'S SURFACE, made again (round 1's craters were "too alike": clean rings of a few sizes). p = the place in its disc (x right, y up; 1 at
// its limb) -> its colour without a level. What is in it: five great BASINS at fixed places, the largest flooded: the seas are round, with ragged shores, wrinkle
// ridges and two colours of lava; highlands with a relief of their own; craters of eight sizes whose radius, depth and AGE are each crater's own (old ones are soft
// and shallow, young ones sharp with a bright apron; the large ones have flat floors and a central peak; fewer on the young seas); three RAY systems of different
// reach; and at the terminator each crater's sunward wall throws its SHADOW across its floor, as long as the sun is low. The night side: earthshine, and THE LIGHTS
// (the owner: "insanely futuristic"): this moon is lived on: hubs of light in the basins, strings of light between them.
const vec3 SK_BAS[5] = vec3[5](vec3(-0.30, 0.40, 0.866), vec3(0.05, 0.20, 0.979), vec3(0.50, -0.10, 0.860), vec3(-0.55, -0.25, 0.797), vec3(0.20, 0.62, 0.759));
const float SK_BASR[5] = float[5](0.34, 0.30, 0.30, 0.22, 0.22);
const vec3 SK_RAY[4] = vec3[4](${v3(CRAT[0])}, ${v3(CRAT[1])}, ${v3(CRAT[2])}, ${v3(CRAT[3])});      // v11 owner27 skyr3: the four great craters (the last has no rays)
const vec4 SK_RAYR = vec4(0.105, 0.078, 0.088, 0.125) * ${fl(P.craterK)};
const float SK_ARC = ${fl(P.farArc ?? 1)};      // v11 owner27 skyr8: (1: the ring's far half is faded out; 0: both halves, as it was; -1: the other half, for trying)
const float SK_ROADK = ${fl(P.roadK)}, SK_ORB = ${fl(P.orbit)}, SK_LVL = ${fl(P.level)}, SK_CRAFT = ${fl(+(0.080 / P.moonR).toFixed(4))}; const vec2 SK_CRAFT0 = vec2(${fl(P.craft[0])}, ${fl(P.craft[1])});
const vec3 SK_HUB[5] = vec3[5](${v3(HUBS[0])}, ${v3(HUBS[1])}, ${v3(HUBS[2])}, ${v3(HUBS[3])}, ${v3(HUBS[4])});      // v11 owner27 skyr3: the great city and four hubs of the night half (the moon's own frame)
const vec4 SK_RAYP = vec4(1.0, 0.60, 0.45, 0.0);                                                   // the three systems' reach
const float SK_ALLEY = 3.2, SK_CITYLV = 1.30;      // v11 owner27 skyr10: the alleys' light; the night side's lamps as a whole (set so the held frame's night side is no darker than round 8's)
vec3 skMoonSurf(vec2 p) {
  vec3 b = vec3(p, sqrt(max(1.0 - dot(p, p), 0.0)));                                         // the normal: z towards the lens
  float mu0s = dot(b, SK_SUN), mu = b.z;
  if (skLod < 0.5) { float sh = max(mu0s, 0.0); return vec3(0.62) * (0.4 * sh + 0.6 * 2.0 * sh / (sh + mu + 0.05)); }
  vec3 ts = normalize(SK_SUN - b * mu0s + vec3(1e-5));                                        // along the ground, towards the sun
  vec3 g = vec3(0.0); float sea = 0.0, hub = 0.0, shore = skF(b * 5.0 + vec3(3.0, 8.0, 1.0)) - 0.5, shore2 = skN(b * 24.0) - 0.5;
  for (int i = 0; i < 5; i++) { vec3 v = b - SK_BAS[i]; float dist = length(v), x = dist / SK_BASR[i], e = x + 0.34 * shore + 0.07 * shore2;
    if (i < 4) sea += max(1.0 - e * e, 0.0);                                                                              // (the fifth is dry: a ringed basin)
    float rs = (x - 1.0 + 0.30 * shore + 0.10 * shore2) / 0.20; g += (v / max(dist, 1e-4)) * (-2.0 * rs * exp(-rs * rs)) * 0.16 * (0.4 + 1.2 * skN(b * 6.0 + float(i)));                          // its ring of mountains
    hub = max(hub, 1.0 - smoothstep(0.0, 0.75, x)); }
  // the seas: lava that found the low ground: a field of noise, gathered in the basins (never a clean disc)
  sea = smoothstep(0.52, 0.60, 0.60 * skF(b * 1.9 + vec3(7.3, 1.1, 4.2)) + 0.40 * skF(b * 4.3 + 2.0 * shore + vec3(1.0, 5.0, 2.0)) + 0.30 * min(sea, 1.0) - 0.075);
  float rough = skF(b * 12.0 + vec3(9.0, 2.0, 5.0)), lava = skF(b * 2.6 + vec3(4.0, 4.0, 9.0));
  float alb = mix(0.80 * (0.66 + 0.68 * rough), 0.215 * (0.80 + 0.40 * rough) * (0.82 + 0.5 * lava), sea);
  // the highlands' own relief, and the seas' wrinkle ridges: the slope along the sun's way
  float em = (skF(b * 26.0 + ts * 0.010) - skF(b * 26.0 - ts * 0.010)) * (1.0 - 0.8 * sea) * 9.0;
  { float w = (skF(b * 7.0 + vec3(1.0, 6.0, 3.0)) - 0.5) / 0.016; em += sea * exp(-w * w) * (skN(b * 7.0 + ts * 0.02) - skN(b * 7.0 - ts * 0.02)) * 9.0; }
  float fresh = 0.0, shadow = 0.0, fq = 2.2, low = 1.0 / max(mu0s, 0.035);
  for (int i = 0; i < 8; i++) {
    vec3 q = b * fq, id = floor(q), h = skH3(id + float(i) * 17.0), v = q - (id + 0.3 + 0.4 * h); float rr = length(v), h4 = fract(h.x * 7.7 + h.y * 3.1), age = fract(h.z * 5.3 + h.x * 2.9);
    float R0 = 0.045 + 0.175 * h4 * sqrt(h4), x = rr / R0, keep = step(sea * 0.75, age);                                    // (the seas are young: they keep only their young craters)
    if (x < 1.5 && keep > 0.5) { float dp = (0.55 + 0.9 * h.y) * mix(0.30, 1.0, smoothstep(0.15, 0.60, age)), big = (i < 4 && h4 > 0.72) ? 1.0 : 0.0, soft = mix(1.6, 1.0, smoothstep(0.15, 0.60, age));
      float sIn = big > 0.5 ? (x < 0.13 ? -2.6 * (x / 0.13) * (1.0 - x / 0.13) * 4.0 : x < 0.56 ? 0.0 : 3.4 * (x - 0.56) / 0.44) : 2.4 * x * x * x;
      float s = x < 1.0 ? sIn : -2.6 * (1.0 - smoothstep(1.0, 1.5, x)) / soft;
      g += (v / max(rr, 1e-4)) * s * dp * (i < 2 ? 0.6 : 1.0);
      // its sunward wall's shadow on its floor
      { float u = dot(v, ts) / R0, w2 = max(x * x - u * u, 0.0), edge = sqrt(max(1.0 - w2, 0.0)), L = 0.42 * dp * low; shadow = max(shadow, step(x, 1.0) * smoothstep(0.0, 0.25, L - (edge - u)) * smoothstep(0.0, 0.5, 2.5 - L * 0.12)); }
      float young = smoothstep(0.78, 0.86, age); fresh += young * ((1.0 - smoothstep(0.9, 1.5, x)) * 0.20 + 0.10 * (1.0 - smoothstep(0.0, 1.0, x))); }
    fq *= 1.93;
  }
  // v11 owner27 skyr3: THE FOUR GREAT CRATERS of the lit face (round 2's moon had lost its bold read at small size): each a crisp ring one sees at once: a flat floor,
  // a central peak, a terraced wall, a bright rim, its sunward wall's shadow; three of them with rays (the fourth stands by the terminator, half full of shadow)
  for (int i = 0; i < 4; i++) { vec3 v = b - SK_RAY[i]; float dist = length(v), pw = SK_RAYP[i], Rc = SK_RAYR[i] * (1.0 + 0.16 * (skN(normalize(v) * 4.0 + float(i) * 5.0) - 0.5)) /* (no rim is a true circle) */, x = dist / Rc;
    float streak = pow(skN(normalize(v) * (11.0 + 5.0 * float(i)) + 5.0 + float(i) * 7.0), 5.0) * (0.6 + 0.8 * skN(b * 9.0 + float(i)));
    fresh += pw * streak * exp(-dist * 2.4 / max(pw, 0.05)) * smoothstep(1.1 * Rc, 2.2 * Rc, dist) * 1.5;
    if (x < 1.6) { float sIn = x < 0.13 ? -9.0 * (x / 0.13) * (1.0 - x / 0.13) : x < 0.52 ? 0.0 : 4.6 * (x - 0.52) / 0.48 * (0.72 + 0.28 * sin(x * 44.0)), sl = x < 1.0 ? sIn : -1.5 * (1.0 - smoothstep(1.0, 1.6, x));      // (a gentle apron outside: a steep one made the far side as dark as the near wall's shadow and the crater a black ring)
      g += (v / max(dist, 1e-4)) * sl * mix(0.85, 0.60, SK_ORB);
      float u = dot(v, ts) / Rc, w2 = max(x * x - u * u, 0.0), edge = sqrt(max(1.0 - w2, 0.0)), L = 0.50 * low; shadow = max(shadow, step(x, 1.0) * smoothstep(0.0, 0.18, L - (edge - u)));
      float rm = (x - 1.0) / 0.09; fresh += 0.55 * exp(-rm * rm) + 0.25 * (1.0 - smoothstep(1.0, 1.6, x)); alb *= mix(1.0, 0.90, (1.0 - smoothstep(0.50, 0.85, x)) * (1.0 - sea)); } }
  alb = alb * (1.0 + 0.9 * fresh) + 0.09 * fresh;
  vec3 nb = normalize(b - 0.72 * (g - b * dot(g, b)));
  float lit = smoothstep(-0.05, 0.04, mu0s), mu0 = max(dot(nb, SK_SUN) + em * 0.16, 0.0) * lit * (1.0 - 0.92 * shadow * lit);
  float sh = 0.58 * mu0 + 0.42 * 2.0 * mu0 / (mu0 + mu + 0.05);
  vec3 tint = mix(mix(vec3(1.0, 0.975, 0.93), vec3(1.0, 0.93, 0.82), SK_ORB), mix(vec3(0.74, 0.82, 1.0), vec3(1.0, 0.90, 0.80), smoothstep(0.35, 0.62, lava)), sea);
  float night = 1.0 - smoothstep(-0.12, 0.02, mu0s);
  vec3 col = tint * alb * sh + mix(vec3(0.36, 0.52, 0.95), vec3(0.44, 0.38, 1.0), SK_ORB) * alb * 0.115 * (0.55 + 0.45 * b.z) * (1.0 - smoothstep(-0.10, 0.12, mu0s));
  // v11 owner27 skyr4: THE NIGHT SIDE AS A CIVILISATION SEEN FROM SPACE (round 3's roads read as a web, a nerve net, when held). Light is where people are: on the
  // PLAINS and along the COASTS, never on the seas (the shores are drawn by the lights stopping); it gathers in CITIES with districts (bright hearts, dimmer quarters,
  // dark gaps), thins to towns and to single lamps; a FEW dim arteries join the great city and the hubs (a fifth of round 3's light, half their width: no web, no
  // spokes); CLOUD lies over part of it, lit from below where it lies on a city; and on the terminator DAWN catches the high ground first. (round 2 and 3's code for
  // this was: hubs in the basins, towns, two families of strings, six arteries, a ringed city, spokes out of every hub)
  float cl = 0.0, bolt = 0.0;
  if (SK_ORB > 0.5) { float w1 = skF(b * 2.6 + vec3(11.0, 3.0, 6.0)), w2 = skF(b * 6.5 + 2.2 * w1 + vec3(2.0, 9.0, 4.0)); cl = smoothstep(0.50, 0.66, 0.55 * w1 + 0.45 * w2) * (0.55 + 0.45 * skF(b * 19.0 + 3.0 * w2));
    // v11 owner27 skyr5: A STORM over the night side: a bank of cloud of its own, and lightning in it: a flash every third of a second or so, each in another part of the bank, two frames long
    { vec3 vs = b - SK_STORM; float rs = dot(vs, vs), bank = exp(-rs / 0.020) * (0.45 + 0.9 * skF(b * 11.0 + vec3(5.0, 2.0, 8.0))), tk = floor(uSkyT * 11.0), hf = skH(vec3(tk, 3.0, 7.0)), fl = smoothstep(0.62, 0.80, hf) * (0.55 + 0.45 * sin(uSkyT * 70.0));
      vec3 at = SK_STORM + 0.10 * (skH3(vec3(tk, 1.0, 4.0)) - 0.5); float rb = dot(b - at, b - at); cl = max(cl, clamp(bank, 0.0, 0.9)); float bs = skF(b * 34.0 + tk); bolt = fl * bank * (exp(-rb / 0.0012) * 1.1 + exp(-rb / 0.012) * 0.16) * (0.15 + 3.0 * bs * bs); }      // (a flash is a small lit knot of cloud with a faint skirt: the first try was a white blob a tenth of the disc wide)
    float shc = max(mu0s + 0.06, 0.0); col = mix(col, vec3(0.93, 0.95, 1.0) * (0.75 * shc + 0.5 * shc / (shc + mu + 0.05)) + vec3(0.30, 0.34, 0.80) * 0.030 * (1.0 - smoothstep(-0.10, 0.12, mu0s)), cl * 0.85);
    // dawn on the high ground: a few hundredths of the radius into the night the peaks are already lit, rose and gold
    float hgt = skF(b * 26.0) + 0.5 * (1.0 - sea) * skF(b * 9.0 + 5.0), dawn = smoothstep(-0.13, -0.02, mu0s) * (1.0 - smoothstep(-0.02, 0.03, mu0s)) * smoothstep(0.66, 0.84, hgt) * (1.0 - sea) * (1.0 - cl);
    col += vec3(1.0, 0.60, 0.42) * alb * dawn * 1.5; col *= mix(vec3(1.0), vec3(1.0, 0.86, 0.72), (1.0 - smoothstep(0.0, 0.30, mu0s)) * smoothstep(-0.02, 0.02, mu0s)); }
  if (night > 0.0 && uSkyLt > 0.0) {
    float land0 = 1.0 - sea, coast0 = land0 * smoothstep(0.02, 0.30, sea + 0.55 * (skF(b * 5.5 + vec3(3.0, 8.0, 1.0)) - 0.42));      // (land, and how near the shore it is)
    float hubD = 0.0, rc = length(b - SK_HUB[0]); for (int k = 0; k < 5; k++) { float rk = length(b - SK_HUB[k]), rad = (k == 0 ? 0.150 : 0.085) * (0.75 + 0.5 * skN(b * 14.0 + float(k))); hubD = max(hubD, exp(-rk * rk / (rad * rad)) * (k == 0 ? 1.0 : 0.75)); }
    float land = max(land0, smoothstep(0.10, 0.45, hubD)), coast = coast0;      // (a city has made its own ground, even in a sea's basin)
    float reg = skF(b * 3.4 + vec3(2.0, 7.0, 5.0)), clus = skF(b * 9.5 + vec3(6.0, 1.0, 9.0)), fine = skF(b * 31.0 + vec3(4.0, 4.0, 1.0));
    // how settled the ground is: the cities, the settled regions with their clusters, the coasts
    float dens = clamp(1.25 * hubD + 0.95 * smoothstep(0.46, 0.62, reg) * smoothstep(0.42, 0.66, clus) + 0.55 * coast * smoothstep(0.40, 0.60, clus), 0.0, 1.0) * mix(land, 1.0, SK_ORB < 0.5 ? 1.0 : 0.0);
    float district = 0.22 + 1.5 * smoothstep(0.40, 0.60, fine) * (0.4 + 1.2 * skN(b * 77.0)) * (0.5 + skN(b * 160.0));                                      // quarters: bright, dim, dark
    float lamp = 0.0;
    { vec3 q = b * 210.0, id = floor(q), h = skH3(id + 3.0), v = q - (id + 0.25 + 0.5 * h); lamp += step(h.z, dens * 0.95) * exp(-dot(v, v) / 0.06) * (0.6 + 2.2 * h.x * h.x); }
    { vec3 q = b * 96.0, id = floor(q), h = skH3(id + 9.0), v = q - (id + 0.25 + 0.5 * h); lamp += step(h.z, dens * 0.70) * exp(-dot(v, v) / 0.05) * (0.6 + 2.8 * h.x * h.x); }
    { vec3 q = b * 41.0, id = floor(q), h = skH3(id + 5.0), v = q - (id + 0.3 + 0.4 * h); lamp += step(h.z, dens * dens * 0.35) * exp(-dot(v, v) / 0.03) * 3.2; }
    lamp *= district;
    // v11 owner27 skyr8: THE NIGHT SIDE AT 4K: street-level structure, so that the grain does not repeat: every district (a cell of a fourteenth of the radius) has its own BEARING and
    // its lamps stand in ROWS along its streets (a block is 1/260 of the radius: 5 pixels at 3840), an avenue every fourth street; two RING ROADS round the great city; and a RIVER
    // through it: a dark winding band with no lamp on it and a bright quay either side
    // v11 owner27 skyr9: (the director at 3840: "a city plan and slightly a screen": every block one size). Now each DISTRICT has its own bearing, its own BLOCK SIZE (140 .. 400 to the radius:
    // 9 .. 3 pixels at 3840), its own spacing of avenues (every third to fifth street) and its own level; a district's border is bent by a noise and its lamps FADE towards it (dark seams:
    // green belts); PARKS and DARK WATER are holes with a lit boulevard round them; the AVENUES are continuous lines, three times a side street's light, the side streets a dim beading;
    // one block in seven is a bright solid lot, the unbuilt ones are dark
    { vec3 bw = b * 14.0 + vec3(0.5) + 0.55 * (vec3(skN(b * 23.0 + 1.7), skN(b * 23.0 + 5.3), skN(b * 23.0 + 9.1)) - 0.5), dq = floor(bw), fq = abs(fract(bw) - 0.5), hd = skH3(dq + 2.0);
      float fadeD = 1.0 - smoothstep(0.34, 0.49, max(fq.x, max(fq.y, fq.z))), ang = hd.x * 3.14159, ca = cos(ang), sa = sin(ang), bs = 140.0 + 260.0 * hd.y * hd.y, na = 3.0 + floor(3.0 * fract(hd.x * 7.3)), dl = 0.55 + 0.9 * hd.z;
      vec2 uvs = vec2(b.x * ca + b.y * sa, -b.x * sa + b.y * ca) * bs, fs = abs(fract(uvs) - 0.5), ids = floor(uvs), sid = floor(uvs + 0.5);
      float aveL = max(step(mod(sid.x, na), 0.5) * smoothstep(0.34, 0.47, fs.x), step(mod(sid.y, na), 0.5) * smoothstep(0.34, 0.47, fs.y));
      float row = max(step(0.40, fs.x) * (0.45 + 0.55 * step(0.25, fract(uvs.y * 3.0))), step(0.40, fs.y) * (0.45 + 0.55 * step(0.25, fract(uvs.x * 3.0))));
      float h1 = skH(vec3(ids, 7.0)), h2 = skH(vec3(ids, 3.0)), lot = step(h1, 0.25 + 0.75 * dens), solid = lot * step(0.86, h2) * (1.0 - step(0.38, max(fs.x, fs.y)));      // a block that is built; a bright lot
      float pk = skN(b * 52.0 + vec3(7.0, 2.0, 5.0)), pk2 = skN(b * 21.0 + vec3(1.0, 6.0, 3.0)), park = max(smoothstep(0.63, 0.68, pk), smoothstep(0.66, 0.70, pk2)), rim = max(smoothstep(0.60, 0.63, pk), smoothstep(0.635, 0.66, pk2)) * (1.0 - park);
      // v11 owner27 skyr10: (DENSITY BACK IN THE HEARTS, without the screen: THE ALLEYS: a third level, three to a block: one lamp to an alley cell, each at its own place in the cell and of
      //  its own strength, there or not by how settled the ground is: a grain of lamps inside the built blocks, thick in the hearts, never a mesh)
      vec2 uva = uvs * 3.0, ida = floor(uva); vec3 ha = skH3(vec3(ida, 11.0)); vec2 va = fract(uva) - (0.25 + 0.5 * ha.xy);
      float alley = step(ha.z, 0.50 * dens * dens + 0.35 * hubD) * exp(-dot(va, va) / 0.060) * (0.5 + 2.2 * ha.x * ha.x);
      lamp = (lamp * (0.55 + 0.45 * lot) * (0.55 + 0.45 * fadeD) + dens * dl * fadeD * ((0.24 * row * lot * (0.3 + 1.4 * h2) + 0.55 * solid + SK_ALLEY * alley * (0.35 + 0.65 * lot)) * (0.5 + 1.0 * fine) + 1.05 * aveL * (0.75 + 0.5 * fine))) * (1.0 - 0.95 * park) + dens * 0.20 * rim * (0.6 + 0.4 * step(0.35, fract(dot(b, vec3(410.0, 370.0, 0.0)))));
      float g1 = (rc - 0.060) / 0.0016, g2 = (rc - 0.112) / 0.0018; lamp += (exp(-g1 * g1) + 0.7 * exp(-g2 * g2)) * 0.9 * smoothstep(0.2, 0.5, hubD);
      float rv = abs((b.y - SK_HUB[0].y) - 0.070 * (skN(vec3(b.x * 8.0, 1.0, 2.0)) - 0.5) - 0.016 * (skN(vec3(b.x * 37.0, 4.0, 2.0)) - 0.5) - 0.012),      /* (ONE river: a line that winds across the city, not the contours of a noise) */ river = 1.0 - smoothstep(0.0025, 0.0050, rv), quay = (1.0 - smoothstep(0.0050, 0.0080, rv)) - river;
      float inCity = smoothstep(0.15, 0.6, exp(-rc * rc / 0.035)); lamp = lamp * (1.0 - 0.94 * river * inCity) + 1.4 * quay * inCity * (0.6 + 0.4 * step(0.4, fract(dot(b, vec3(310.0, 270.0, 0.0)))));
      { float bx = b.x * 62.0 + 3.0 * skH(vec3(floor(b.x * 62.0), 5.0, 1.0)), bri = step(skH(vec3(floor(bx), 2.0, 8.0)), 0.55) * (1.0 - smoothstep(0.05, 0.11, abs(fract(bx) - 0.5))); lamp += 1.7 * bri * river * inCity; } }      // v11 owner27 skyr10: (BRIDGES: lit bars across the river, at uneven steps, about one in two places)
    lamp += dens * dens * (0.13 + 0.50 * fine * district) + 1.6 * exp(-rc * rc / 0.0011) + 0.35 * hubD * hubD * hubD * district;       // the glow of a city in its own air; the great city's heart
    // the few arteries
    { float art = 0.0; vec3 H0 = SK_HUB[0];
      for (int k = 0; k < 5; k++) { vec3 A = k < 4 ? H0 : SK_HUB[1], B = k < 4 ? SK_HUB[k + 1] : SK_HUB[2], n = normalize(cross(A, B));
        float ends = smoothstep(0.0, 0.10, length(b - A)) * smoothstep(0.0, 0.10, length(b - B)), dd = abs(dot(b, n) + ends * (0.12 * (skN(b * 3.0 + float(k) * 3.0) - 0.5) + 0.030 * (skN(b * 11.0 + float(k)) - 0.5))), ins = step(0.0, dot(cross(A, b), n)) * step(0.0, dot(cross(b, B), n));
        art += ins * exp(-dd * dd / (0.0000030 * SK_ROADK * SK_ROADK * 4.0)) * (0.30 + 1.5 * pow(0.5 + 0.5 * sin(atan(dot(b, cross(n, A)), dot(b, A)) * 90.0 - uSkyT * 5.0 + float(k) * 2.1), 6.0)); }      // v11 owner27 skyr5: (TRAFFIC: pulses of light run along each artery, from the great city outwards; it was a fixed beading)
      lamp += art * 0.46 * land; }
    lamp *= 1.0 - 0.82 * cl;                                                                                                 // under cloud
    lamp += cl * dens * dens * 0.55;
    col += vec3(0.62, 0.74, 1.0) * bolt * 1.9 * night;      // v11 owner27 skyr5: (the lightning lights its cloud from inside)                                                                                         // and the cloud over a city glows
    vec3 hh = skH3(floor(b * 96.0) + 9.0);
    col += mix(vec3(1.0, 0.60, 0.28), vec3(1.0, 0.88, 0.66), clamp(0.3 * hh.y + 0.7 * dens * dens, 0.0, 1.0)) * lamp * night * (0.5 + 0.5 * b.z) * 1.15 * SK_CITYLV * uSkyLt;      // v11 owner27 skyr5: (1.15: it was 0.85; the glow of a city in its air 0.13, was 0.07: the night side must read as built at 1280 too)
  }
  col += vec3(1.0, 0.72, 0.26) * alb * (0.20 * uSkyGold) * night * (0.5 + 0.5 * b.z);      // v11 owner27 skyr8: (THE BURST ON THE NIGHT SIDE: for a breath the moon's dark ground takes the gold: uSkyGold)
  return col;
}
// v11 owner27 skyr3: A CRAFT. q = the place in its own frame (x the way it goes, y up from it; it is 1 long); aa: a pixel in that frame -> rgb (its own light) and
// a (how much of what is behind it hides): a long hull that tapers to its nose, a tower and a mast on its back, a pod under it, an engine block at its stern
vec4 skCraft(vec2 q, float aa, float t, float seed) {
  if (abs(q.x) > 1.7 || abs(q.y) > 0.5) return vec4(0.0);
  float taper = (1.0 - 0.80 * smoothstep(0.05, 0.5, q.x)) * (1.0 - 0.35 * smoothstep(0.20, 0.5, -q.x));      // (it narrows to its nose, and a little to its stern)
  float dHull = max(abs(q.x) - 0.5, abs(q.y) - 0.052 * taper), dTow = max(abs(q.x + 0.20 + 0.35 * (q.y - 0.05)) - 0.055, abs(q.y - 0.080) - 0.040), dPod = max(abs(q.x - 0.04) - 0.17 + 1.2 * abs(q.y + 0.07), abs(q.y + 0.070) - 0.026);
  float dEng = max(abs(q.x + 0.44) - 0.05, abs(abs(q.y) - 0.062) - 0.026), dMast = max(abs(q.x + 0.225) - 0.006, abs(q.y - 0.165) - 0.05);
  float dd = min(min(min(dHull, dTow), min(dPod, dEng)), dMast), m = 1.0 - smoothstep(-aa, aa, dd);
  vec3 col = vec3(0.010, 0.012, 0.018) + vec3(1.0, 0.95, 0.86) * 0.55 * (1.0 - smoothstep(0.0, 0.022, -dd)) * smoothstep(-0.02, 0.05, q.y);      // the sun along its back
  float cell = floor(q.x * 34.0), win = step(0.5, fract(q.x * 34.0)) * step(abs(q.y - 0.012), 0.011) * step(abs(q.x + 0.02), 0.36) * step(0.30, skH(vec3(cell, seed, 1.0)));
  win += step(0.5, fract(q.x * 34.0)) * step(abs(q.y - 0.085), 0.008) * step(abs(q.x + 0.215), 0.04);
  col += vec3(1.0, 0.76, 0.42) * 3.0 * win; col *= m;
  float s2 = 0.0005 + aa * aa; vec2 qn = q - vec2(0.50, 0.0), qm = q - vec2(-0.225, 0.22), qt = q - vec2(-0.49, 0.09);
  vec3 add = vec3(1.0, 0.10, 0.06) * exp(-dot(qn, qn) / s2) * 6.0 + vec3(1.0) * exp(-dot(qm, qm) / s2) * 8.0 * step(0.55, fract(t * 2.2 + seed * 0.37)) + vec3(0.15, 1.0, 0.35) * exp(-dot(qt, qt) / s2) * 3.0;
  float ex = -(q.x + 0.51); if (ex > 0.0) { float y1 = (q.y - 0.062) / 0.022, y2 = (q.y + 0.062) / 0.022; add += vec3(0.55, 0.78, 1.0) * exp(-ex / 0.25) * (exp(-y1 * y1) + exp(-y2 * y2)) * 4.0; }
  return vec4(col + add, m);
}
`;
