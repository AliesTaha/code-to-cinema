// mast/city.js (v11 holo; THE MAST BUILDER'S; ROUND 2: re-made whole, 1 Dec 05:00). THE CITY BEHIND THE COLOSSUS.
// Round 1's 529 slabs of dot matrix are OUT (the owner: "wall of white dots", "primitive"). What stands now, south of the mast, down the pyramid's own axis:
//   THE TOWERS    the film's own designed towers (src/open2/towers.js createTowerSet, towers/forms.js: Registers in tiers with crowns, stepped slabs with end
//                 shafts, twins tied by bridges, cooling stacks): three great ones on the viewer's right flank, a low quarter under the level of the face on
//                 the left (FROM EVERY LENS OF THE SCORE THE HEAD STANDS AGAINST THE SKY: `hMax`), a deep backdrop that the air takes.
//   THE AIR       the towers and the plain sink into one violet-blue air with distance (laid into the towers' skin: `hAir`), and FOUR SHEETS OF HAZE hang
//                 across the avenue at 150, 340, 640 and 1080 m (things of light, drawn after the place's haze against its depth: a tower behind a sheet goes
//                 to colour). The sheets near the mast take the body's light, and all of it takes the gold of the burst (by multiplying, never a flat tint).
//   OTHER SCREENS five smaller, further, dimmer billboards of the world's own abstract light on the right flank's towers (the count of cells, the iris,
//                 a notice without words, a weather of light, a pulse): cold blue, violet and Halden's red; NO GOLD, NO SODIUM: the warm colour is kept for the burst.
//   THE SKY RAIL  an elevated line across the avenue 205 m beyond the mast, two trains of lit windows running against each other.
//   THE PLAIN     wet ground: the sky in it (rig.skyMirror when the place has it), every screen and the body as long streaks, streets as fine cold lines.
// createFarCity({ HOLO, K, REGISTER, rig, lateMaterial }) -> { group, late, update(time, level, o2, st), stats() };  st = { world, a, tint, mean, gain, energy, burst }
import * as THREE from 'three';
import { createTowerSet } from '../../towers.js';
import { registerTower, slabTower, stackTower, bridge } from '../../towers/forms.js';
import { UNIFORMS, setLights } from '../../register/steel.js';
import { SCREENS, CARRIERS, CLIP, cropOf, CANYON, TOWERS, BRIDGES, PULSE, frontFor, SURGE, surgeReach, surgeKillH } from './boards.js';      /* v11 holocity: (TOWERS, BRIDGES) */      // v11 holoboards: THE CANYON OF SCREENS (the list of every board; boardlight's glow.js reads SCREENS)
export { CLIP, SCREENS };

const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const DEG = Math.PI / 180, q6 = v => Math.max(6, Math.round(v / 6) * 6);

/* round 3: (the night is DARK again: the air is half as bright and lies LOW (towers stand out of a ground mist as dark shapes; their heads keep their lit rooms); and THE
   FIGURE'S LIGHT falls on everything that stands in it: uHBody (its place, its reach squared), uHBodyE (its radiance, the gold in it), by the surface's own normal HAIR_N) */
const AIR_GLSL = /* glsl */`uniform vec4 uHWave;      /* v11 holocity2: THE PULSE: x the front's reach (m from the board, along the ground, plus w metres for each metre of height: a tower lights from its foot up), y the front's width, z what the city is before it */
  uniform vec4 uHAir, uHBody, uHSurge; uniform float uHWaveE;      /* v11 holocity4: uHSurge: the burst's ring as a power surge: x its reach (m from yzw's place... y, z: the chest's x and z; w: what is left of a dead thing's light) */      /* v11 holocity3: the gold of the front's own edge (0 outside the hologram's scene) */ uniform vec3 uHAirC, uHGold, uHBodyE;      // uHAir: where the air begins (m from the lens), its density a metre, its share, -
  #ifndef HAIR_N
  #define HAIR_N vec3(0.0, 1.0, 0.0)
  #endif
  float hWaveX() { return (uHWave.x - length(vP.xz - uHBody.xz) - uHWave.w * max(vP.y, 0.0)) / uHWave.y; }
  float hWaveOn() { return smoothstep(0.0, 1.0, hWaveX()); }
  float hWaveEdge() { float x = hWaveX(); return exp(-x * x) * step(-3.0, x); }
  uniform vec4 uHHide[4];      /* v11 holotowers3: [x, z, radius, on]: the generated blocks that stand on the lens's line through the gold figure's chest are not drawn WHILE THE HOLOGRAM'S CLOCK RUNS (on = 0 everywhere else: nothing changes outside it) */
  vec3 hAir(vec3 c) { for (int i = 0; i < 4; i++) { if (uHHide[i].w > 0.5 && vP.y > 0.5 && length(vP.xz - uHHide[i].xy) < uHHide[i].z) discard; }      /* v11 holotowers3 */
    { float sx = (uHSurge.x - length(vP.xz - uHSurge.yz)) / 12.0, fl = exp(-sx * sx) * step(-3.0, sx); c = c * mix(1.0, uHSurge.w, smoothstep(0.0, 1.0, sx)) * (1.0 + 7.0 * fl) + vec3(1.0, 0.86, 0.6) * 0.25 * fl * step(-1e5, uHSurge.x); } { float x = hWaveX() * uHWave.y / 16.0, we = exp(-x * x) * step(-4.0, x); c = c * mix(uHWave.z, 1.0, hWaveOn()) * (1.0 + 6.0 * we) + vec3(1.0, 0.68, 0.24) * uHWaveE * we; } c = min(max(c, vec3(0.0)), vec3(4000.0)) * (1.0 + uHGold); vec3 Lb = uHBody.xyz - vP; float ab = 1.0 / (1.0 + dot(Lb, Lb) / uHBody.w); c += uHBodyE * ab * (0.30 + 0.70 * abs(dot(normalize(HAIR_N), normalize(Lb))));
    float d = length(cameraPosition - (vP + uO2)), low = 1.0 + 4.0 * exp(-max(vP.y, 0.0) / 40.0); return mix(c, uHAirC * (1.0 + 0.6 * uHGold) * (0.40 + 1.5 * exp(-max(vP.y, 0.0) / 55.0)), (1.0 - exp(-max(d - uHAir.x, 0.0) * uHAir.y * low)) * uHAir.z); }
`;
const HASH = /* glsl */`float h11(float n) { return fract(sin(n * 127.1) * 43758.5453); }
  float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }
`;

// ---- the other screens: abstract light, nothing to read ----
const SCREEN_VERT = /* glsl */`uniform vec3 uO2; varying vec2 vUv; varying vec3 vP; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz - uO2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// v11 holo6: THE OWNER IS ON EVERY BOARD IN THE CITY (1 Dec 12:10): every screen but the ribbon shows the clip's own still, the one the main board shows (api.js sets CLIP.tex each frame), cropped to the screen round the face
const SCREEN_FRAG = /* glsl */`uniform vec3 uO2; uniform vec4 uScr; uniform vec2 uSize; uniform sampler2D tClip; uniform float uClipOn, uOnSS, uSurgeT; uniform vec4 uCrop; varying vec2 vUv; varying vec3 vP;      // uScr: time (s), kind, seed, level
  ${HASH} ${AIR_GLSL}
  const vec3 COLD = vec3(0.30, 0.56, 1.0), WHITE = vec3(0.80, 0.90, 1.0), VIOLET = vec3(0.46, 0.22, 1.0), RED = vec3(1.0, 0.05, 0.035), DEEP = vec3(0.03, 0.05, 0.22);
  void main() { vec2 m = vUv * uSize, px = max(fwidth(m), vec2(1e-3)); float t = uScr.x, kind = uScr.y, sd = uScr.z; vec3 c = vec3(0.0);
    if (kind < 0.5) {            // THE BANDS: broad fields of colour that slide, a dark disc that crosses them, one red field (look 2: rows of cells could not be told from a tower's windows)
      float x = vUv.x * 4.0 + 0.5 * sin(vUv.y * 2.2 + t * 0.35 + sd) + t * 0.06, n = floor(x), fx = fract(x), k = h11(n + sd * 3.0), yb = fract(vUv.y * 1.5 - t * (0.03 + 0.05 * k) + k);
      vec3 fld = k < 0.34 ? COLD : k < 0.62 ? VIOLET : k < 0.86 ? vec3(0.12, 0.70, 0.90) : DEEP * 4.0; fld += RED * 1.2 * step(0.86, k) * exp(-pow((fx - 0.5) / 0.035, 2.0));      /* (no red field beside a white and a blue one: the first try read as a flag) */ float sh = smoothstep(0.0, 0.08, fx) * smoothstep(1.0, 0.92, fx) * (0.35 + 0.65 * smoothstep(0.1, 0.5, yb) * smoothstep(1.0, 0.6, yb));
      vec2 dq = (vUv - vec2(0.5 + 0.22 * sin(t * 0.21 + sd), 0.5 + 0.30 * sin(t * 0.13))) * uSize; float disc = smoothstep(0.30, 0.34, length(dq) / min(uSize.x, uSize.y));
      c = fld * sh * (0.25 + 0.75 * disc) + WHITE * 0.9 * exp(-pow((length(dq) / min(uSize.x, uSize.y) - 0.32) / 0.012, 2.0)) + DEEP * 0.5;
    } else if (kind < 1.5) {     // THE IRIS: rings that open and shut round a dark middle
      vec2 q = (vUv - 0.5) * uSize; float r = length(q) / (0.5 * min(uSize.x, uSize.y)), a = atan(q.y, q.x), ap = 0.24 + 0.08 * sin(t * 0.7 + sd);
      float rings = 0.5 + 0.5 * sin(r * 30.0 - t * 1.3 + 0.7 * sin(a * 3.0 + t * 0.4)), spokes = 0.55 + 0.45 * sin(a * 40.0 + r * 9.0), iris = smoothstep(ap, ap + 0.05, r) * (1.0 - smoothstep(0.84, 0.98, r));
      c = mix(VIOLET, COLD, smoothstep(0.2, 0.9, r)) * iris * (0.22 + 0.78 * rings * spokes) + WHITE * 1.5 * exp(-pow((r - ap - 0.03) / 0.022, 2.0)) + DEEP * 0.35;
    } else if (kind < 2.5) {     // THE NOTICE: lines of blocks that climb, under a red head band. No letters.
      float y = vUv.y * uSize.y + t * 1.5, row = floor(y / 3.4), fy = fract(y / 3.4), len = 0.30 + 0.60 * h11(row + sd), ind = 0.07 + 0.10 * step(0.7, h11(row * 1.7 + sd)), wd = floor(vUv.x * uSize.x / 2.4);
      float ln = step(ind, vUv.x) * step(vUv.x, ind + len) * smoothstep(0.22, 0.34, fy) * smoothstep(0.74, 0.62, fy) * step(0.22, h21(vec2(wd, row) + sd)) * step(0.18, h11(row * 2.3 + sd));
      float hd = step(0.87, vUv.y); c = mix(COLD * 0.85 * ln * (0.6 + 0.4 * h11(row * 5.0)) + DEEP * 0.6, RED * (0.35 + 0.65 * step(vUv.x, 0.58 + 0.2 * sin(t * 0.3))), hd);
    } else if (kind < 3.5) {     // A WEATHER OF LIGHT: slow fronts, one fine line that climbs
      float w1 = sin(vUv.x * 5.0 + vUv.y * 3.0 + t * 0.5), w2 = sin(-vUv.x * 3.0 + vUv.y * 7.0 - t * 0.33 + sd), v = 0.5 + 0.25 * w1 + 0.25 * w2 + 0.12 * (vn(m * 0.25 + t * 0.1) - 0.5);
      c = mix(DEEP, mix(VIOLET, COLD, v), smoothstep(0.2, 0.9, v)) * (0.3 + 0.7 * v) + WHITE * 0.9 * exp(-pow((fract(vUv.y - t * 0.05) - 0.5) / 0.012, 2.0));
    } else if (kind < 4.5) {     /* THE LEVELS (round 3): five columns of segments that rise and fall, a white cap on each */
      float n = floor(vUv.x * 5.0), fx = fract(vUv.x * 5.0), hg = 0.15 + 0.75 * abs(sin(t * 0.9 + n * 1.7 + sd)) * (0.6 + 0.4 * sin(t * 0.37 + n)), sg = smoothstep(0.20, 0.30, fract(vUv.y * 26.0)), col = smoothstep(0.12, 0.20, fx) * smoothstep(0.88, 0.80, fx);
      c = mix(COLD, VIOLET, n / 4.0) * step(vUv.y, hg) * sg * 0.8 * col + WHITE * 1.3 * exp(-pow((vUv.y - hg - 0.02) / 0.007, 2.0)) * col + DEEP * 0.4;
    } else if (kind < 5.5) {     /* THE CHART (round 3): points of light joined by hair lines, turning slowly; one of them red */
      vec2 q = (vUv - 0.5) * uSize; float ca = cos(t * 0.05 + sd), sa = sin(t * 0.05 + sd); q = vec2(ca * q.x - sa * q.y, sa * q.x + ca * q.y) / 7.0; vec2 ci = floor(q), cf = fract(q); float lines = 0.0;
      vec2 p0 = 0.2 + 0.6 * vec2(h21(ci + sd), h21(ci + sd + 7.0)); float s0 = step(0.35, h21(ci + 3.0));
      for (int i = 0; i < 4; i++) { vec2 o = i == 0 ? vec2(1.0, 0.0) : i == 1 ? vec2(0.0, 1.0) : i == 2 ? vec2(-1.0, 0.0) : vec2(0.0, -1.0), cj = ci + o, pj = o + 0.2 + 0.6 * vec2(h21(cj + sd), h21(cj + sd + 7.0));
        vec2 lo = i < 2 ? ci : cj; float on = s0 * step(0.35, h21(cj + 3.0)) * step(0.45, h21(lo + (mod(float(i), 2.0) < 0.5 ? 11.0 : 13.0)));
        vec2 ab = pj - p0, ap = cf - p0; float hh = clamp(dot(ap, ab) / dot(ab, ab), 0.0, 1.0), dd = length(ap - ab * hh); lines += on * exp(-dd * dd / 0.0007); }
      float pt = exp(-dot(cf - p0, cf - p0) / 0.005) * s0 * (0.6 + 0.4 * sin(t * 2.0 + 40.0 * h21(ci)));
      c = mix(WHITE, RED * 1.4, step(0.94, h21(ci + 21.0))) * 2.4 * pt + COLD * 0.55 * min(lines, 1.0) + mix(DEEP, VIOLET * 0.22, vUv.y) * 0.7;
    } else if (kind < 6.5) {     /* THE DIAL (round 3): three arcs that fill from the foot, a sweeping hand of light */
      vec2 q = (vUv - vec2(0.5, 0.06)) * uSize; float r = length(q) / uSize.y, an = atan(q.x, q.y) / 3.1416 * 0.5 + 0.5, hand = fract(t * 0.05 + sd * 0.1) * 0.8 + 0.1;
      for (int k = 0; k < 3; k++) { float rk = 0.30 + 0.26 * float(k), fill = 0.15 + 0.7 * fract(t * (0.03 + 0.017 * float(k)) + 0.31 * float(k) + sd); c += mix(COLD, VIOLET, float(k) * 0.5) * exp(-pow((r - rk) / 0.016, 2.0)) * (0.12 + 0.88 * step(an, fill)) * step(0.1, an) * step(an, 0.9); }
      float dh = an - hand; c += WHITE * 0.9 * exp(-dh * dh / 0.00006) * step(0.2, r) * step(r, 0.92) + COLD * 0.35 * smoothstep(0.10, 0.0, -dh) * step(dh, 0.0) * step(0.2, r) * step(r, 0.92) + RED * 1.2 * exp(-dot(q, q) / (0.0016 * uSize.y * uSize.y)) + DEEP * 0.45;
    } else {                     /* THE RUNNER (round 3): a ribbon: two lanes of marks that run against each other */
      float ln = floor(vUv.y * 2.0), fy = fract(vUv.y * 2.0), x = m.x / 5.0 + (ln < 0.5 ? 1.0 : -1.4) * t * 1.6, i = floor(x), fx = fract(x), lane = smoothstep(0.16, 0.24, fy) * smoothstep(0.84, 0.76, fy);
      c = mix(COLD, VIOLET, ln) * step(0.45, h11(i + ln * 17.0 + sd)) * smoothstep(0.06, 0.12, fx) * lane * (0.5 + 0.5 * h11(i * 3.0)) + RED * 1.1 * step(0.965, h11(i + 5.0 + ln)) * lane + DEEP * 0.4; }
    if (uClipOn > 0.5) { /* v11 holoboards: EVERY board, the ribbon too; its own crop of the clip (uCrop: middle, size); rain running down its face; a dark bezel with a hair of light inside it */
      c = texture2D(tClip, uCrop.xy + (vUv - 0.5) * uCrop.zw).rgb * (uCrop.z > 0.0 ? 1.5 : 1.5); /* v11 holocity4: (0.85 and a breath of blue: the owner, 17:25: "the billboards should be brighter and more accurate": the clip's own colour, 1.5 of its level; holo.cityScreens scales all of them) */ /* v11 holocity: (the owner: "display my video properly, clearly": holoboards2's cooler, dimmer grade is out but for a breath of blue) */ /* v11 holoboards2: (a little cooler and dimmer than the main board: they sit in the night) */
      float rx = floor(m.x / 0.7), rr = h11(rx + sd), dr = fract(m.y * (0.02 + 0.02 * rr) + t * (0.25 + 0.5 * rr) + rr * 7.0), run = step(0.80, rr) * smoothstep(0.0, 0.5, dr) * smoothstep(1.0, 0.92, dr) * (1.0 - smoothstep(0.35, 1.4, px.x));
      c *= (1.0 + 0.25 * run); /* v11 holocity4: (the rain's sheets no longer dim the picture) */
      float eb = min(min(m.x, uSize.x - m.x), min(m.y, uSize.y - m.y)), bz = 0.03 * min(uSize.x, uSize.y) + 0.25; c = c * smoothstep(bz, bz + 0.15 + px.y, eb) + WHITE * 0.30 * exp(-pow((eb - bz) / (0.14 + px.y), 2.0)); }
    float edge = smoothstep(0.0, 0.5, min(min(m.x, uSize.x - m.x), min(m.y, uSize.y - m.y))); c *= edge * uScr.w;
    c = c * mix(0.035, 1.0, hWaveOn() * uOnSS) + WHITE * 0.9 * hWaveEdge() * edge + WHITE * 1.2 * edge * uOnSS * (1.0 - uOnSS) * 4.0; /* v11 holocity4: (uOnSS: this screen takes light as the front's edge on the SCREEN crosses its middle) */ /* v11 holocity2: (a screen is on standby until the pulse reaches it, and flashes as it takes) */
    { /* v11 holocity4: THE SURGE REACHES THIS SCREEN at uSurgeT = 0 (frames): it flares for a frame and a half before, collapses to one bright level line (a tube switching off), and is black after */ float tS = uSurgeT; /* v11 holocity5: (the flare is two frames, gold-white; the collapse to a level line lasts three frames and then narrows to a point; its level is set over the surge's own darkening of what is behind the ring) */ if (tS > -2.0 && tS <= 0.0) c = c * (1.0 + 3.0 * (1.0 + tS / 2.0)) + vec3(1.0, 0.85, 0.55) * 1.6 * (1.0 + tS / 2.0); if (tS > 0.0) { float hgt = 0.5 * pow(max(0.0, 1.0 - tS / 1.2), 2.0) + 0.014, ln = exp(-pow((vUv.y - 0.5) / hgt, 2.0)) * max(0.0, 1.0 - tS / 3.3), wd = 1.0 - smoothstep(0.42, 0.5, abs(vUv.x - 0.5) * (1.0 + 1.5 * max(0.0, tS - 1.8))); c = WHITE * 120.0 * ln * wd * edge; } }
    c = mix(c, hAir(c), 0.5); gl_FragColor = vec4(c, 1.0 - clamp(max(c.r, max(c.g, c.b)) * 0.25, 0.0, 1.0)); }`;      // (a screen is a light: the air takes half of what it takes of a wall; look 3: the far ones were lost)

// ---- the plain ----
const GROUND_VERT = /* glsl */`uniform vec3 uO2; varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz - uO2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const GROUND_FRAG = /* glsl */`uniform vec3 uO2; uniform vec4 uFar; uniform vec4 uAxis; uniform vec4 uSrc[6]; uniform vec3 uSrcE[6]; uniform vec3 uSkyGlow;      // uFar: time, level, street radiance, -
  varying vec3 vP;
  #ifdef SKYM
  uniform samplerCube tSkyMirror;
  #endif
  ${HASH} ${AIR_GLSL}
  float glow(float d, float s) { return exp(-d * d / (2.0 * s * s)); }
  float strip(float x, float w, float duty) { w = max(w, 1e-4); float a = x - 0.5 * w, b = x + 0.5 * w; return clamp(((floor(b) * duty + clamp(fract(b) - 0.5 * (1.0 - duty), 0.0, duty)) - (floor(a) * duty + clamp(fract(a) - 0.5 * (1.0 - duty), 0.0, duty))) / w, 0.0, 1.0); }
  void main() { vec3 toC = cameraPosition - uO2 - vP; float dist = length(toC); vec3 V = toC / dist; vec2 q = vP.xz - uAxis.xy, dirA = uAxis.zw, dirB = vec2(-dirA.y, dirA.x); float a = dot(q, dirA), b = dot(q, dirB);
    // wet ground: puddles and damp, small ripples that draw every light out towards the lens
    float wet = smoothstep(0.35, 0.62, vn(vP.xz * 0.045) * 0.6 + vn(vP.xz * 0.011 + 7.0) * 0.5), fade = 1.0 / (1.0 + dist * 0.004);
    vec3 N = normalize(vec3((vn(vP.xz * 0.9) - 0.5) * 0.10 * fade, 1.0, (vn(vP.xz * 0.9 + 31.0) - 0.5) * 0.10 * fade)), R = reflect(-V, N); R.y = abs(R.y);
    float F = 0.03 + 0.97 * pow(1.0 - max(dot(N, V), 0.0), 5.0), rough = mix(0.55, 0.06, wet);
    #ifdef SKYM
    vec3 sky = textureLod(tSkyMirror, R, rough * 6.0).rgb;
    #else
    float low = exp(-R.y * 5.5); vec3 sky = uSkyGlow * (0.35 + 1.6 * low);
    #endif
    vec3 col = vec3(0.0022, 0.0024, 0.0034) * (1.0 - 0.5 * wet) + uSkyGlow * 0.04 * (1.0 - wet) + sky * F * mix(0.45, 1.0, wet);
    // every screen and the body in the water: a streak towards the lens, longer where the ground is only damp
    vec3 side = normalize(cross(R, vec3(0.0, 1.0, 0.0)));
    for (int i = 0; i < 6; i++) { vec3 L = uSrc[i].xyz - vP; float tt = dot(L, R); vec3 off = L - tt * R; float s = dot(off, side), o = length(off - s * side), rad = uSrc[i].w * (1.0 + 0.0016 * tt);
      col += uSrcE[i] * F * mix(0.35, 1.0, wet) * step(0.0, tt) * exp(-s * s / (rad * rad * (0.5 + rough)) - o * o / (rad * rad * (6.0 + 60.0 * rough))); }
    // the streets: the avenue's two kerbs, the parallel streets, the cross streets: fine cold lines of lamps, and pods of light that run
    float far = smoothstep(40.0, 110.0, a), wa = max(fwidth(a), 1e-3), wb = max(fwidth(b), 1e-3), hw0 = 46.0 + 0.09 * max(a, 0.0);
    float beadA = mix(0.55 + 0.45 * cos(6.2832 * a / 24.0), 0.55, smoothstep(5.0, 16.0, wa)), beadB = mix(0.55 + 0.45 * cos(6.2832 * b / 24.0), 0.55, smoothstep(5.0, 16.0, wb));
    float kerb = glow(abs(b) - (hw0 - 14.0), 2.2 + 0.6 * wb) * beadA, par = glow(mod(abs(b) - hw0 + 70.0, 140.0) - 70.0, 1.8 + 0.6 * wb) * step(hw0 + 40.0, abs(b)) * beadA * 0.6;
    float crs = glow(mod(a + 60.0, 120.0) - 60.0, 1.8 + 0.6 * wa) * step(hw0 - 14.0, abs(b)) * beadB * 0.6;
    vec3 lamp = mix(vec3(0.62, 0.80, 1.0), vec3(0.55, 0.40, 1.0), step(0.72, h11(floor((abs(b) - hw0 + 70.0) / 140.0) + floor((a + 60.0) / 120.0) * 7.0)));
    col += lamp * uFar.z * 0.05 * (kerb + par + crs) * far * uFar.y;
    float lane = glow(abs(b) - 9.0, 1.4 + 0.5 * wb), dirn = b > 0.0 ? 1.0 : -1.0, ph = a / 70.0 - dirn * uFar.x * 0.42 + h11(dirn + 2.0), pod = strip(ph, wa / 70.0, 0.16) * (0.5 + 0.5 * step(0.4, h11(floor(ph) + dirn)));
    col += vec3(0.80, 0.90, 1.0) * uFar.z * 0.10 * lane * pod * far * uFar.y;
    // THE CARPET: the low city's own lights between the streets (a light in one cell of 13 m in five; cold, violet, a few teal, a very few red), in districts;
    // as a cell goes under a pixel it becomes the districts' mean glow: nothing sparkles
    { vec2 cp = vP.xz / 8.0, ci = floor(cp), cf = fract(cp) - 0.5; float wpx = max(max(fwidth(cp.x), fwidth(cp.y)), 1e-4), tone = h21(ci + 17.0), s2 = 0.006 + 0.5 * wpx * wpx;
      vec2 o2 = cf - 0.6 * (vec2(h21(ci + 3.0), h21(ci + 9.0)) - 0.5); float pt = step(0.66, h21(ci)) * exp(-dot(o2, o2) / s2) * 0.006 / s2, district = smoothstep(0.30, 0.62, vn(vP.xz * 0.0042 + 3.0)) * (0.35 + 0.65 * vn(vP.xz * 0.02));
      vec3 lc = tone < 0.62 ? vec3(0.70, 0.85, 1.0) : tone < 0.90 ? vec3(0.52, 0.38, 1.0) : tone < 0.965 ? vec3(0.30, 0.90, 0.95) : vec3(1.0, 0.07, 0.05);
      col += mix(lc * pt, vec3(0.62, 0.68, 1.0) * 0.0064, smoothstep(0.35, 1.2, wpx)) * uFar.z * 0.07 * district * uFar.y; }      /* look 2: (0.16: the critics' plane of dots under the right half) */
    gl_FragColor = vec4(hAir(col), 1.0); }`;

// ---- the sheets of haze (lateMaterial bodies) ----
const SHEET = /* glsl */`uniform vec4 uSheet;      // time, seed, how wide the lit middle is (share of the sheet; 0 = all of it), the height's own falloff
  ${HASH}
  float lateShape() { float up = vUv.y, x = vUv.x - 0.5; vec2 p = vec2(vUv.x * 46.0 + uSheet.y * 13.0 + uSheet.x * 0.035, up * 4.0 + uSheet.y);
    float n = 0.55 * vn(p) + 0.30 * vn(p * 2.3 + 5.0 - uSheet.x * 0.02) + 0.15 * vn(p * 5.1 + 9.0), body = exp(-up * uSheet.w) * (1.0 - up) * smoothstep(0.0, 0.02, up);
    float mid = uSheet.z > 0.0 ? exp(-x * x / (uSheet.z * uSheet.z)) : 1.0, ends = smoothstep(0.5, 0.36, abs(x));
    return body * (0.35 + 1.1 * n) * mid * ends; }`;
const HALO = /* glsl */`float lateShape() { vec2 q = (vUv - 0.5) * 2.0; float r2 = dot(q, q); return exp(-r2 * 3.2) * (1.0 - smoothstep(0.8, 1.0, sqrt(r2))); }`;

export function createFarCity({ HOLO, K = {}, REGISTER, rig = {}, lateMaterial = null }) {
  const group = new THREE.Group(), late = new THREE.Group(); group.name = 'holo-mast-city'; late.name = 'holo-mast-city-late';
  const N = HOLO.N, R = HOLO.R, foot = [HOLO.MAST.head[0], HOLO.MAST.head[2]], yaw = Math.atan2(-R[2], R[0]);
  // where a place (a metres down the avenue, b metres to the viewer's right of it) is, in O2 metres
  const at = (a, b) => [foot[0] - N[0] * a + R[0] * b, foot[1] - N[2] * a + R[2] * b];
  // THE HEAD AGAINST THE SKY. The score's lenses stand 16 to 44 m to the right of the axis, 46 to 86 m before the plane, 78 to 85 m up, and see the head 8 to 38
  // degrees to the left of the avenue's line, its chin 3 degrees and more over their horizon. So in that fan (and a margin) nothing is taller than this:
  const hMax = (a, b) => { const az = Math.atan2(b - 30, a + 66) / DEG, d = Math.hypot(b - 30, a + 66); return az > -60 && az < 5 ? 66 + 0.060 * d : 1e9; };      /* round 3: (0.045: the skyline behind him was one low flat row; under 0.087 it stays below the chin's line from every lens) */
  const AIRC = [0.0080, 0.0074, 0.0190], airLv = K.cityAirLv ?? 1, uHAir = { value: new THREE.Vector4(K.cityAir0 ?? 110, 1 / (K.cityAir ?? 900), 0.94, 0) }, uHAirC = { value: new THREE.Vector3() }, uHGold = { value: new THREE.Vector3() };
  const uHBody = { value: new THREE.Vector4(HOLO.C[0] + N[0] * 4, HOLO.C[1] + 4, HOLO.C[2] + N[2] * 4, 260 * 260) }, uHBodyE = { value: new THREE.Vector3() }, uHWave = { value: new THREE.Vector4(1e6, 60, 1, 0.5) }, uHWaveE = { value: 0 }, uHSurge = { value: new THREE.Vector4(-1e6, SURGE.chest[0], SURGE.chest[2], 1) }, uHHide = { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) } /* v11 holotowers3 */, AU = { uHHide, uHAir, uHAirC, uHGold, uHBody, uHBodyE, uHWave, uHWaveE, uHSurge };

  // ---- THE TOWERS ----
  const rnd = rng(71), specs = [], said = [];
  const reg = (a, b, h, r, o = {}) => { const p = at(a, b), r2 = Math.max(8.5, r - 3.5), r3 = Math.max(7, r - 7.5); specs.push({ fam: 'register', a, b, at: p, seed: 1 + specs.length * 1.37, turn: rnd() * 6, share: 0.18 + 0.22 * rnd(), warm: 0.10 + 0.25 * rnd(),
    tiers: o.tiers || [[q6(h * 0.56), r], [q6(h * 0.83), r2], [q6(h), r3]], spines: o.spines ?? 3, fins: o.fins ?? 0, gallery: o.gallery || [q6(h * 0.56)], crown: o.crown || ['tiara', 'brim', 'needle', 'array'][specs.length % 4], lod: o.lod ?? 2, h, rr: r }); return specs[specs.length - 1]; };
  const slab = (a, b, h, w, d, o = {}) => { const p = at(a, b); specs.push({ fam: o.twin ? 'twin' : 'slab', a, b, at: p, w, d, h: q6(h), seed: 1 + specs.length * 1.37, share: 0.18 + 0.2 * rnd(), warm: 0.08 + 0.22 * rnd(), yaw: o.yaw ?? yaw + (rnd() < 0.3 ? Math.PI / 2 : 0) + (rnd() - 0.5) * 0.3, lod: o.lod ?? 2, rr: Math.max(w, d) / 2 }); return specs[specs.length - 1]; };
  // the three great ones of the right flank (in the picture's right band while the board is flat; behind the right shoulder afterwards), and what carries the screens
  const lensZone = at(-86, 34), faceTo = (a, b) => { const p = at(a, b); return Math.atan2(lensZone[0] - p[0], lensZone[1] - p[1]); };
  const G1 = reg(345, 232, 276, 31, { tiers: [[150, 31], [222, 26], [258, 21], [276, 15]], spines: 6, gallery: [60, 150, 222], crown: 'tiara', lod: 0 });
  const G2 = reg(560, 118, 222, 27, { tiers: [[120, 26], [138, 31], [222, 24]], spines: 4, gallery: [48, 138], crown: 'brim', lod: 1 });
  const G3 = reg(760, 400, 342, 34, { tiers: [[96, 34], [180, 29], [252, 23], [306, 17], [342, 12]], spines: 5, fins: 1, gallery: [96, 180], crown: 'needle', lod: 1 });
  const S1 = slab(292, 168, 228, 54, 24, { yaw: faceTo(292, 168), lod: 1 }), S2 = slab(470, 318, 282, 78, 28, { yaw: faceTo(470, 318), lod: 1 }), S3 = slab(655, 232, 198, 64, 26, { yaw: faceTo(655, 232), lod: 1 }), S4 = slab(1060, 250, 372, 130, 34, { yaw: faceTo(1060, 250) });
  const S5 = slab(250, -118, 60, 40, 22, { yaw: faceTo(250, -118), lod: 1 });
  const SG = slab(700, -92, 100, 16, 16, { yaw, lod: 1 }), SH = slab(700, 70, 100, 16, 16, { yaw, lod: 1 }), SLo = slab(430, -585, 84, 46, 22, { yaw: faceTo(430, -585), lod: 1 });
  /* round 3: two more that carry screens the 3D beat's lens SEES (it looks 22 degrees left of the avenue at 24 mm: only 38 .. 30 degrees left and 6 .. 14 right of the avenue are free of the wing and of his head) */
  const S6 = slab(376, -256, 156, 52, 22, { yaw: faceTo(376, -256), lod: 1 }), S7 = slab(440, 104, 150, 44, 22, { yaw: faceTo(440, 104), lod: 1 });      // the gate's two pylons either side of the avenue; the low screen of the left quarter
  if (!K.cityKeepS6) { S6.skip = true; S5.skip = true; } /* v11 holocity3: THE PALE RECTANGLE THROUGH THE FIGURE'S CHEST (87042 - 87106) is slab S6 of the far city (376, -256; 52 m wide, 156 m tall: it carried a screen that is gone), which from the near lens stands exactly behind the chest and takes the figure's own light: it and the low slab S5 are not built (holo.cityKeepS6=1 brings them back) */
  /* v11 holocity: THE OPENING'S TOWER DESIGN IN THE HOLOGRAM'S SCENE (mast/boards.js TOWERS): Registers built by the same registerTower that builds II and III of the held sky; the one at the back at lod 0 */
  const HC = {}; if (!K.cityNoHolocity) for (const t of TOWERS) { const S = reg(t.a, t.b, t.h, t.tiers[0][1], { tiers: t.tiers, spines: t.spines, gallery: t.gallery, crown: t.crown, lod: t.lod }); S.turn = t.turn; S.share = t.share; S.warm = t.warm; if (t.sign) S.sign = t.sign; /* v11 holocity2: (its own number, towards the lens) */ S.holocity = true; HC[t.key] = S; } HC.S7 = S7;
  if ((K.skyline ?? 1) > 0) for (const S of specs) if (S.holocity) { S.holocity = false; S.skip = true; }      /* v11 holotowers: (mast/skyline.js builds these nine, in the same places, lit as the opening's; holo.skyline=0 brings these back) */
  // [a, b, half width] of every screen; a generated tower is left out if it would stand in the line from the lenses (a -66, b 30, and 14 m either side) to one of them
  const SIGHT = [[292, 168, 24], [470, 318, 36], [655, 232, 26], [1060, 250, 58], [250, -118, 16], [700, -11, 78], [430, -585, 24], [376, -256, 26], [440, 104, 22]], LZ = [-66, 30];
  const inSight = (a, b, r) => SIGHT.some(([sa, sb, hw]) => { const dx = sa - LZ[0], dy = sb - LZ[1], L2 = dx * dx + dy * dy, t = ((a - LZ[0]) * dx + (b - LZ[1]) * dy) / L2; if (t <= 0.02 || t >= 0.97) return false; return Math.abs((a - LZ[0]) * dy - (b - LZ[1]) * dx) / Math.sqrt(L2) < r + 12 + (hw + 14) * t; });
  const fixed = specs.slice(), clear = (a, b, r) => fixed.every(f => Math.hypot(f.a - a, f.b - b) > f.rr + r + 26) && !inSight(a, b, r); /* v11 holocity4: (an exclusion of generated towers behind the figure's trunk was tried here and TAKEN OUT: it did not remove the block in the chest and it changed the opening's held sky, where this far city is seen: 95780 differed in 23 745 pixels) */
  for (let a = 210; a < 2100; a += 74 + 50 * rnd() + a * 0.05) for (const sg of [-1, 1]) { const half = 58 + 0.08 * a; let b = half + 14 + 30 * rnd(); const bMax = Math.min(300 + a * 1.5, 1500);
    while (b < bMax) { const off = b - half, w = 26 + 34 * rnd(), bb = sg * (b + w / 2), aa = a + (rnd() - 0.5) * 30, cap = hMax(aa, bb), lod = Math.hypot(aa + 70, bb) < 430 ? 1 : 2; let h = sg > 0 || cap > 1e8 ? 96 + 0.42 * off + 150 * rnd() * rnd() + 60 * rnd() : 34 + 150 * Math.pow(rnd(), 1.5); h = Math.min(h, cap, 372); const r = rnd();
      if (clear(aa, bb, w / 2) && h >= 30) { if (r < 0.40 || h < 66) slab(aa, bb, h, w, 16 + 14 * rnd(), { lod }); else if (r < 0.56) slab(aa, bb, h, w * 1.25, 18 + 10 * rnd(), { twin: true, lod }); else if (r < 0.90 || h < 170) reg(aa, bb, h, Math.min(30, 12 + h * 0.07 + 6 * rnd()), { lod }); else specs.push({ fam: 'stack', a: aa, b: bb, at: at(aa, bb), r: 6.5, h: Math.min(h + 40, cap), seed: 40 + specs.length }); }
      b += w + 34 + 84 * rnd() + off * 0.09; } }
  // THE SKY RAIL: a deck on piers across the avenue, 205 m beyond the mast; two trains
  const RAIL = { a: 205, y: 30, b0: -760, b1: 760 }, railM = new THREE.Matrix4().makeRotationY(yaw).setPosition(...(p => [p[0], 0, p[1]])(at(RAIL.a, 0)));
  const trains = [{ w: -5.2, b0: 232, v: -24, cars: 7 }, { w: 5.2, b0: -470, v: 21, cars: 5 }];
  const U = UNIFORMS(); let set = null, skinPatched = false, bridges = 0;
  try { set = createTowerSet(U, (g, life) => { const built = [];
      for (const S of specs) { if (S.holocity || S.skip) continue; /* v11 holocity: (built in their own set below: only in the hologram's scene) */ try {
        if (S.fam === 'register') { registerTower(g, S, life, S.lod); built.push(S); }
        else if (S.fam === 'slab') { slabTower(g, S, life, S.lod); built.push(S); }
        else if (S.fam === 'stack') stackTower(g, S, life, 2);
        else { const o = S.w * 0.30, c = Math.cos(S.yaw), s = Math.sin(S.yaw), A = { ...S, at: [S.at[0] - o * c, S.at[1] + o * s], w: S.w * 0.44 }, B = { ...S, at: [S.at[0] + o * c, S.at[1] - o * s], w: S.w * 0.44, h: Math.max(30, S.h - 24), seed: S.seed + 0.5 }; slabTower(g, A, life, S.lod); const bt = slabTower(g, B, life, S.lod);
          for (const f of [0.34, 0.52]) { bridge(g, { at: A.at, r: A.w / 2 }, { at: B.at, r: B.w / 2 }, q6(bt.h * f), S.lod, S.seed); bridges++; } } } catch (e) { if (said.length < 3) said.push(S.fam + ': ' + e.message); } }
      // bridges between the great ones and their neighbours
      for (const [A, B, y] of [[G1, S1, 132], [G2, S3, 108], [G1, S2, 204]]) { try { bridge(g, A, { at: B.at, r: B.d / 2 }, y, 1, A.seed); bridges++; } catch (e) { if (said.length < 3) said.push('bridge: ' + e.message); } }
      // the rail: piers, the deck, its two parapets
      g.frame(railM); g.steel(0.9, 0.1, 3).box(RAIL.b0, RAIL.y - 1.6, -8.2, RAIL.b1, RAIL.y, 8.2).steel(1.2, 0, 4).box(RAIL.b0, RAIL.y, -8.2, RAIL.b1, RAIL.y + 1.1, -7.9).box(RAIL.b0, RAIL.y, 7.9, RAIL.b1, RAIL.y + 1.1, 8.2);
      for (let b = RAIL.b0 + 20; b < RAIL.b1; b += 64) { if (Math.abs(b) < 40) continue; g.steel(0.8, 0.15, b).box(b - 2.2, -1, -3.4, b + 2.2, RAIL.y - 1.6, 3.4).box(b - 3.4, RAIL.y - 4.4, -7.4, b + 3.4, RAIL.y - 1.6, 7.4); }
      g.frame(null);
      for (const T of trains) life.movers.push({ yaw, build(m) { for (let c = 0; c < T.cars; c++) { const x0 = c * 19.2 * Math.sign(-T.v); m.steel(1.1, -0.1, c).box(x0 - 9, 0.5, -1.5, x0 + 9, 3.9, 1.5); m.glass([15, 18, 22], { mullion: 1.3 }).box(x0 - 8.4, 2.0, -1.53, x0 + 8.4, 3.1, 1.53, 48); if (c === 0) m.glass([46, 53, 60]).box(x0 + Math.sign(T.v) * 9.02 - 0.02, 1.2, -0.9, x0 + Math.sign(T.v) * 9.02 + 0.02, 1.7, 0.9, 3); } },
        at: tau => { const b = T.b0 + T.v * tau, p = at(RAIL.a, b); return { pos: [p[0] + N[0] * T.w * -1, RAIL.y + 0.2, p[1] + N[2] * T.w * -1] }; } });
    }, { wall: false, lv: [K.cityCold ?? 1, K.cityWarm ?? 0.14, K.cityGlass ?? 0.3 /* look 2: (the kit's red beacons, 30 each, were smeared into red dashes across the frame by the lens's pan at h 36 .. 42: the critics' red streaks) */, 1], name: 'holo-canyon' });
    // the air between, and the gold, laid into the towers' own skin (both versions of towers/skin.js end their branches in `gl_FragColor = vec4(safe(`)
    const m = set.material, fs = m.fragmentShader; if (fs.includes('gl_FragColor = vec4(safe(') && fs.includes('void main() {')) { m.fragmentShader = fs.replace('void main() {', (fs.includes('vN') ? '#define HAIR_N vN\n' : '') + AIR_GLSL + 'void main() {').replace(/gl_FragColor = vec4\(safe\(/g, 'gl_FragColor = vec4(hAir('); Object.assign(m.uniforms, AU); m.needsUpdate = true; skinPatched = true; }
    group.add(set.group);
  } catch (e) { console.error('[holo] mast: the designed towers FAILED: ' + e.message, e.stack); }
  if (said.length) console.error('[holo] mast city: towers left out: ' + said.join(' | '));

  // ---- THE OTHER SCREENS (on the towers that face the mast; each hangs proud of its face on a dark back) ----
  const O2U = U.uO2, scr = [], backs = [], SRC = [], srcE = [], canyon = new THREE.Group(), canyonLate = new THREE.Group(), cBacks = [], clipOn = { value: 0 }; canyon.name = 'holo-mast-canyon'; canyon.visible = false; canyonLate.visible = false; group.add(canyon); late.add(canyonLate); /* v11 holoboards2: THE CANYON EXISTS ONLY IN THE HOLOGRAM'S SCENE (it stood in the film's opening sky): everything holoboards added hangs in these two groups, shown only while the hologram's clock runs (update: st.h); the older screens show the clip only then too (clipOn) */
  const screenOn = (S, y, w, h, kind, level, out) => { const n = [Math.sin(S.yaw), Math.cos(S.yaw)], dir = [lensZone[0] - S.at[0], lensZone[1] - S.at[1]], sg = n[0] * dir[0] + n[1] * dir[1] > 0 ? 1 : -1, off = (out ?? S.d / 2 + 1.4), p = [S.at[0] + sg * n[0] * off, y, S.at[1] + sg * n[1] * off];
    const mat = new THREE.ShaderMaterial({ uniforms: { uO2: O2U, uScr: { value: new THREE.Vector4(0, kind, 3.7 * scr.length + 1, level) }, uSize: { value: new THREE.Vector2(w, h) }, tClip: CLIP.tex, uClipOn: clipOn, uOnSS: { value: 1 }, uSurgeT: { value: -99 }, uCrop: { value: new THREE.Vector4(...cropOf(w, h, 0.6 + 0.3 * ((scr.length * 0.37) % 1))) }, ...AU }, vertexShader: SCREEN_VERT, fragmentShader: SCREEN_FRAG, fog: false });
    const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); me.position.set(p[0], p[1], p[2]); me.rotation.y = Math.atan2(sg * n[0], sg * n[1]); me.frustumCulled = false; me.name = 'holo-mast-screen-' + scr.length; group.add(me);
    const bk = new THREE.BoxGeometry(w + 1.6, h + 1.6, 0.9); bk.translate(0, 0, -0.5); bk.applyMatrix4(new THREE.Matrix4().makeRotationY(me.rotation.y).setPosition(p[0], p[1], p[2])); backs.push(bk);
    const mean = [[0.40, 0.36, 0.75], [0.32, 0.26, 0.80], [0.30, 0.32, 0.62], [0.26, 0.26, 0.72], [0.30, 0.34, 0.70], [0.22, 0.26, 0.50], [0.30, 0.28, 0.66], [0.30, 0.34, 0.62]][kind] || [0.3, 0.3, 0.6]; scr.push({ me, mat, p, w, h, level, mean }); SCREENS.push({ id: 'old-' + (scr.length - 1), p, n: [sg * n[0], 0, sg * n[1]], w, h, level, curve: 0, crop: mat.uniforms.uCrop.value.toArray(), mount: 'face' }); /* v11 holoboards */
    if (lateMaterial) { const hm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lateMaterial({ color: [0, 0, 0], soft: 12, body: HALO, haze: false })); hm.position.set(p[0] + sg * n[0] * 2, p[1], p[2] + sg * n[1] * 2); hm.rotation.y = me.rotation.y; hm.scale.set(w * 2.6, h * 2.2, 1); hm.frustumCulled = false; late.add(hm); scr[scr.length - 1].halo = hm; } };
  /* v11 holocity: THE HOLOGRAM SCENE'S OWN TOWERS, in a set of their own that hangs in the gated group (they stood beside the Halden wall and down the avenue in every scene otherwise); the first set's patched skin */
  let set2 = null; if (set && Object.keys(HC).length > 1) { try { set2 = createTowerSet(U, (g, life) => { for (const S of specs) if (S.holocity) registerTower(g, S, life, S.lod);
        for (const [ka, kb, y] of BRIDGES) { const A = HC[ka], B = HC[kb]; if (A && B) bridge(g, A, B.tiers ? B : { at: B.at, r: B.d / 2 }, y, 0, 3, life, 3); } }, { wall: false, lv: [K.city2Cold ?? 1.5, K.city2Warm ?? 2.0, K.city2Glass ?? 1.3, 1] /* v11 holocity3: (the far ones were still shapes: more of the kit's own light) */, name: 'holo-city-towers' });
      /* v11 holocity2: (THE OPENING'S OWN LIGHT: this set has its own skin at the tower kit's own levels (warm gallery rings, lit rooms, crowns: the far city's set is held at warm 0.14), and less of the far city's air lies on it: holo.cityAir2, 2600 m) */
      { const m = set2.material, fs = m.fragmentShader; if (m !== set.material && fs.includes('gl_FragColor = vec4(safe(') && fs.includes('void main() {')) { m.fragmentShader = fs.replace('void main() {', (fs.includes('vN') ? '#define HAIR_N vN\n' : '') + AIR_GLSL + 'void main() {').replace(/gl_FragColor = vec4\(safe\(/g, 'gl_FragColor = vec4(hAir('); Object.assign(m.uniforms, AU, { uHAir: { value: new THREE.Vector4(K.cityAir0 ?? 110, 1 / (K.cityAir2 ?? 5000), 0.94, 0) } }); m.needsUpdate = true; } }
      canyon.add(set2.group); } catch (e) { console.error('[holo] holocity: the towers FAILED: ' + e.message, e.stack); } }
  /* v11 holocity3: THE FRONT IN THE AIR: a standing wall of gold light, 240 m tall, a ring round the board that grows with the pulse: fine upright streaks (the rain in the band catching gold); seen from inside it is brightest where the lens looks along it: a ring crossing the city */
  let frontWall = null; if (!K.waveNoWall) { try { const g = new THREE.CylinderGeometry(1, 1, 1, 128, 1, true); g.translate(0, 0.5, 0); /* (look 1: as a thing of the late pass it was not drawn at all: it is a plain additive sheet in the scene now, as the fizzle's points are) */
      frontWall = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uLateColor: { value: new THREE.Color(0, 0, 0) } }, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'uniform vec3 uLateColor; varying vec2 vUv; void main() { float up = vUv.y, n = floor(vUv.x * 2600.0), r1 = fract(sin(n * 12.9898) * 43758.5453), r2 = fract(sin(n * 78.233) * 43758.5453); float s = exp(-up * 2.6) * smoothstep(0.0, 0.02, up) * (0.30 + 0.70 * step(0.55, r1) * (0.4 + 0.6 * step(0.5, fract(up * 9.0 + r2)))); gl_FragColor = vec4(uLateColor * s, 1.0); }' })); frontWall.frustumCulled = false; frontWall.visible = false; frontWall.renderOrder = 3; frontWall.name = 'holo-mast-pulse-front'; canyon.add(frontWall); } catch (e) { console.error('[holo] holocity3: the front wall FAILED: ' + e.message); } }
  const SL = K.cityScreens ?? 1;
  /* round 3: EACH ONE DIFFERENT (the critics: one striped panel repeated): the levels, a notice, an iris, a weather, bands, a runner across the avenue, a chart, a dial; two of them (S6 left of his head, S7 right) stand where the 3D beat's lens sees them */
  if (SL > 0) { screenOn(S1, 110, 40, 78, 4, 7.0 * SL); screenOn(S2, 150, 66, 38, 2, 7.5 * SL); screenOn(S3, 112, 46, 46, 1, 8.0 * SL); screenOn(S4, 205, 112, 58, 3, 9.0 * SL); /* (every screen's top stays under 5 degrees of elevation from the lens's height: below his chin from wherever the lens stands) */ /* v11 holocity2: (S5's and S6's screens are OUT: from the near lens they stood behind the figure's trunk: S6's was the pale rectangle through the chest in 87050 - 87070) */ /* v11 holocity: (the ribbon of 150 x 14 m over the avenue is OUT: no crop of the clip fits it) */ screenOn(S7, 84, 34, 44, 6, 6.0 * SL);
    /* look 2: ONE ON THE PLACE'S WEST WING (the 3D beat's lens has the wing in its left third and nothing else there): the chart, 85 m along the wing, 2.5 m before its face */
    { const A = 0.87, d = 85, nx = Math.sin(A), nz = -Math.cos(A); screenOn({ at: [-216 - Math.cos(A) * d, 76 - Math.sin(A) * d], yaw: Math.atan2(nx, nz), d: 0 }, 118, 44, 72, 5, 7.5 * SL, 2.5); /* v11 holocity: (was y 88, 44 x 76: raised: the upper left of the wide shots of the figure) */ } /* (look 1: at 2.4 they could not be found in the picture; a lit slit of the towers is 9) */ }
  /* v11 holoboards: THE CANYON OF SCREENS (mast/boards.js): every new board (flat or curved), its dark back, its halo in the wet air; and what carries them (our own screen towers with a few lit rooms, masts) */
  if (SL > 0 && !K.cityNoCanyon) { for (const B of SCREENS.filter(b => !b.id.startsWith('old-') && !(K.cityNoDepth && /^([nmf]\d-|gantry2)/.test(b.id)) /* v11 holoboards2: (holo.cityNoDepth=1: without the depth towers' boards, for before | after pairs) */)) { const w = B.w, h = B.h, p = B.p, ry = Math.atan2(B.n[0], B.n[2]);
      const mat = new THREE.ShaderMaterial({ uniforms: { uO2: O2U, uScr: { value: new THREE.Vector4(0, 0, 3.7 * scr.length + 1, B.level * SL) }, uSize: { value: new THREE.Vector2(w, h) }, tClip: CLIP.tex, uClipOn: clipOn, uOnSS: { value: 1 }, uSurgeT: { value: -99 }, uCrop: { value: new THREE.Vector4(...B.crop) }, ...AU }, vertexShader: SCREEN_VERT, fragmentShader: SCREEN_FRAG, fog: false });
      let geo; if (B.curve) { const th = w / B.curve; geo = new THREE.CylinderGeometry(B.curve, B.curve, h, 24, 1, true, -th / 2, th); geo.translate(0, 0, -B.curve); } else geo = new THREE.PlaneGeometry(w, h);
      const me = new THREE.Mesh(geo, mat); me.position.set(p[0], p[1], p[2]); me.rotation.y = ry; me.frustumCulled = false; me.name = 'holo-mast-board-' + B.id; canyon.add(me);
      const bk = new THREE.BoxGeometry(B.curve ? 0.01 : w + 1.8, B.curve ? 0.01 : h + 1.8, B.curve ? 0.01 : 0.9); bk.translate(0, 0, B.curve ? -3 : -0.5); /* v11 holocity: (a band lies on its tower's own drum: no back box) */ bk.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(p[0], p[1], p[2])); cBacks.push(bk);
      scr.push({ me, mat, p, w, h, level: B.level * SL, mean: [0.3, 0.3, 0.3] });
      if (lateMaterial) { const hm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), lateMaterial({ color: [0, 0, 0], soft: 12, body: HALO, haze: false })); hm.position.set(p[0] + B.n[0] * 2, p[1], p[2] + B.n[2] * 2); hm.rotation.y = ry; hm.scale.set(w * 2.2, h * 1.9, 1); hm.frustumCulled = false; canyonLate.add(hm); scr[scr.length - 1].halo = hm; } }
    const tg = []; for (const C of CARRIERS) { if (K.cityNoDepth && C.depth) continue; const g = new THREE.BoxGeometry(C.w, C.y1 - C.y0, C.d); g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(C.n[0], C.n[1])).setPosition(C.c[0], (C.y0 + C.y1) / 2, C.c[1])); tg.push(g.toNonIndexed()); }
    if (tg.length) { const pos = [], nor = []; for (const g of tg) { pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); } const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      const cm = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: { uO2: O2U, ...AU }, fog: false, vertexShader: `uniform vec3 uO2; varying vec3 vP, vN; void main() { vN = normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz - uO2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: `uniform vec3 uO2; varying vec3 vP, vN;\n#define HAIR_N vN\n${HASH} ${AIR_GLSL} void main() { float tn = dot(vP.xz, vec2(vN.z, -vN.x)); vec2 g = vec2(tn / 3.0, vP.y / 4.2), ci = floor(g), f = fract(g); float lit = step(0.90, h21(ci)) * step(0.3, f.x) * step(f.x, 0.7) * step(0.35, f.y) * step(f.y, 0.72) * step(abs(vN.y), 0.5) * (1.0 - smoothstep(0.25, 0.7, fwidth(g.x)));
          vec3 c = vec3(0.0034, 0.0037, 0.0050) * (0.7 + 0.3 * step(0.06, f.y)) + vec3(0.75, 0.86, 1.0) * 0.45 * lit; gl_FragColor = vec4(hAir(c), 1.0); }` })); cm.frustumCulled = false; cm.name = 'holo-mast-board-carriers'; canyon.add(cm); }
    if (cBacks.length) { const pos = []; for (const b of cBacks) pos.push(...b.toNonIndexed().attributes.position.array); const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const bm = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0x010102, fog: false })); bm.frustumCulled = false; canyon.add(bm); } }
  if (backs.length) { const pos = []; for (const b of backs) { const nb = b.toNonIndexed(); pos.push(...nb.attributes.position.array); } const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const bm = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: 0x010102, fog: false })); bm.frustumCulled = false; bm.name = 'holo-mast-screen-backs'; group.add(bm); }

  // ---- THE PLAIN ----
  const body = HOLO.C, uFar = { value: new THREE.Vector4(0, K.cityLevel ?? 1, K.cityStreet ?? 70, 0) }, uSkyGlow = { value: new THREE.Vector3(0.010, 0.011, 0.026) };
  for (let i = 0; i < 6; i++) { SRC.push(new THREE.Vector4(0, -999, 0, 1)); srcE.push(new THREE.Vector3()); }
  SRC[0].set(body[0], body[1] - 4, body[2], 24); scr.forEach((s, i) => { if (i < 5) SRC[i + 1].set(s.p[0], s.p[1], s.p[2], 0.42 * Math.max(s.w, s.h)); });
  let ground = null, skym = false;
  if (!K.mastNoGround) { const g = new THREE.PlaneGeometry(9000, 9000, 1, 1); g.rotateX(-Math.PI / 2); const cube = rig.skyMirror && rig.skyMirror.cube; skym = !!cube && !K.cityNoMirror;
    ground = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uO2: O2U, uFar, uAxis: { value: new THREE.Vector4(foot[0], foot[1], -N[0], -N[2]) }, uSrc: { value: SRC }, uSrcE: { value: srcE }, uSkyGlow, ...(skym ? { tSkyMirror: { value: cube } } : {}), ...AU }, defines: skym ? { SKYM: 1 } : {}, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, fog: false }));
    ground.position.set(foot[0], -0.6, foot[1]); ground.frustumCulled = false; ground.name = 'holo-mast-city-plain'; group.add(ground); }

  // ---- THE SHEETS OF HAZE ----
  const sheets = [];
  if (lateMaterial && !K.cityNoHaze) for (const [a, w, h, lv, mid, fall, lit] of [[150, 1500, 150, 0.55, 0, 3.0, 0], [150, 1500, 170, 1, 0.085, 2.4, 1], [340, 2400, 200, 0.80, 0, 2.8, 0], [340, 2400, 210, 0.6, 0.075, 2.4, 1], [640, 3600, 250, 1.0, 0, 2.6, 0], [1080, 5200, 330, 1.25, 0, 2.4, 0]]) {
    const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); const us = { value: new THREE.Vector4(0, sheets.length * 1.7 + 0.3, mid, fall) }, m = new THREE.Mesh(g, lateMaterial({ color: [0, 0, 0], soft: 40, body: SHEET, haze: false, uniforms: { uSheet: us } }));
    const p = at(a, 0); m.position.set(p[0], -1, p[1]); m.rotation.y = yaw; m.scale.set(w, h, 1); m.frustumCulled = false; m.name = 'holo-mast-haze-' + sheets.length; late.add(m); sheets.push({ m, us, lv, lit }); }

  { const HIDE = K.cityChestKeep ? [] : [[218, -227], [320, -130]]; HIDE.forEach(([a, b], i) => { let best = null, bd = 30; for (const S of specs) { if (S.skip || S.holocity || S.fam === 'register') continue; const d = Math.hypot(S.a - a, S.b - b); if (d < bd) { bd = d; best = S; } } if (best) uHHide.value[i].set(best.at[0], best.at[1], Math.hypot(best.w || 30, best.d || 30) / 2 + 3, 0); else console.error('[holo] holotowers3: no block near ' + a + ', ' + b); }); }      /* v11 holotowers3: THE BLOCKS IN THE CHEST (87040 - 87104): two generated low slabs, found by place (a, b); holo.cityChestKeep=1 keeps them */
  const HZ = K.cityHaze ?? 0.6, WASH = K.cityWash ?? 1, GOLD = [1.0, 0.72, 0.26], tw = set ? set.triangles : 0;
  return { group, late, at, hMax,
    /** every sub-frame: the clock (s), the level (0 .. 1), the place's origin, and what the body does: { world (the place's frame), a (how much of the body stands), tint, mean, gain, energy, burst } */
    update(time, level, o2, st = {}) { const a = st.a ?? 1, tint = st.tint || [1, 1, 1], mean = st.mean || { r: 0.2, g: 0.2, b: 0.2 }, gn = st.gain ?? 5.3, en = st.energy || 0, bu = st.burst || 0, gold = Math.min(1.6, bu * 1.5 + en * 0.25);
      { const on = typeof st.h === 'number'; for (const v of uHHide.value) v.w = on && v.z > 0 ? 1 : 0; /* v11 holotowers3 */ CANYON.on = on; canyon.visible = on; canyonLate.visible = on; clipOn.value = on && CLIP.on.value > 0.5 ? 1 : 0; } /* v11 holoboards2 */
      /* v11 holocity2: THE PULSE LIGHTS THE CITY: holo.wave0 (the hologram's frame h at which the front leaves the board: 112), holo.waveSpeed (metres a film frame: 38), holo.waveDim (the city before it: 0.28) */
      let WR = 1e6, FR = null; { const on = typeof st.h === 'number'; if (typeof K.wave0 === 'number') PULSE.h0 = K.wave0; if (typeof K.waveSpeed === 'number') PULSE.speed = K.waveSpeed; WR = on && K.waveWorld ? (st.h - PULSE.h0) * PULSE.speed : 1e6; /* v11 holocity4: (the front is on the screen now: the world-space front of holocity2 / 3 is OFF unless holo.waveWorld=1: the city holds its own full light and light.js's dusk pass dims it outside the edge) */ FR = on ? frontFor(st.lens, st.h) : null; uHWaveE.value = on ? (K.waveGold ?? 0.5) : 0; if (frontWall) { const vis = on && WR > 6 && WR < 1700; frontWall.visible = vis; if (vis) { frontWall.position.set(uHBody.value.x, -1, uHBody.value.z); frontWall.scale.set(WR, 240, WR); const lv = (K.waveWall ?? 0.9) * Math.min(1, 260 / WR + 0.25) * Math.min(1, (1700 - WR) / 300); frontWall.material.uniforms.uLateColor.value.setRGB(1.0 * lv, 0.68 * lv, 0.24 * lv); } } uHWave.value.set(WR, PULSE.width, on ? (K.waveDim ?? 0.28) : 1, 0.5); }
      const wOn = p => Math.min(1, Math.max(0, (WR - Math.hypot(p[0] - uHBody.value.x, p[2] - uHBody.value.z) - 0.5 * p[1]) / PULSE.width)), wEdge = d => { const x = (WR - d) / 110; return Math.exp(-x * x); };
      uHSurge.value.set(typeof st.h === 'number' ? surgeReach(st.h) : -1e6, SURGE.chest[0], SURGE.chest[2], typeof st.h === 'number' ? (K.surgeDark ?? 0.05) : 1); /* v11 holocity4 */
      uFar.value.x = time; uFar.value.y = (K.cityLevel ?? 1) * level; if (o2 && O2U.value !== o2) O2U.value.copy(o2);
      if (set) { try { setLights(U, rig.lightsAt ? rig.lightsAt(st.world ?? 178) : {}, st.world ?? 178, rig.engine); } catch (e) { /* the light table keeps its last values */ } if (o2) U.uO2.value.copy(o2); set.update(time); if (set2 && canyon.visible) { set2.update(time); const g2 = set2.material.uniforms.uGoldE; if (g2 && set2.material !== set.material) g2.value.set(GOLD[0] * gold * 6, GOLD[1] * gold * 6, GOLD[2] * gold * 6); } const gu = set.material.uniforms.uGoldE; if (gu) gu.value.set(GOLD[0] * gold * 6, GOLD[1] * gold * 6, GOLD[2] * gold * 6); }
      // the body's light as the air sees it (the picture's mean, in the body's hue), and the gold
      const br = mean.r * tint[0] * gn * a, bg = mean.g * tint[1] * gn * a, bb = mean.b * tint[2] * gn * a;
      uHGold.value.set(GOLD[0] * gold * 2.4, GOLD[1] * gold * 2.4, GOLD[2] * gold * 2.4); uHBodyE.value.set((br * 0.05 + GOLD[0] * en * 0.12) * WASH, (bg * 0.05 + GOLD[1] * en * 0.12) * WASH, (bb * 0.05 + GOLD[2] * en * 0.12) * WASH);      /* round 3: his light on the towers */
      uHAirC.value.set(AIRC[0] * airLv + br * 0.0012, AIRC[1] * airLv + bg * 0.0012, AIRC[2] * airLv + bb * 0.0012); uSkyGlow.value.set(0.010 + GOLD[0] * gold * 0.03, 0.011 + GOLD[1] * gold * 0.03, 0.026 + GOLD[2] * gold * 0.03);
      srcE[0].set(br * 0.5 + GOLD[0] * en * 2.2, bg * 0.5 + GOLD[1] * en * 2.2, bb * 0.5 + GOLD[2] * en * 2.2);
      scr.forEach((s, i) => { s.mat.uniforms.uScr.value.x = time; if (i < 5) srcE[i + 1].set(s.mean[0] * s.level * 0.5, s.mean[1] * s.level * 0.5, s.mean[2] * s.level * 0.5); const pm = clipOn.value > 0.5 ? [mean.r, mean.g, mean.b] : s.mean; /* v11 holoboards: (a board's light on the wall round it is the picture's own mean colour now, not the old abstract screens' violet) */ if (s.killH === undefined) s.killH = surgeKillH(Math.hypot(s.p[0] - SURGE.chest[0], s.p[2] - SURGE.chest[2])); const tS = typeof st.h === 'number' ? st.h - s.killH : -99; if (s.mat.uniforms.uSurgeT) s.mat.uniforms.uSurgeT.value = tS; const wk = (FR ? FR.inside(s.p) : wOn(s.p)) * (tS > 0 ? 0 : 1); if (s.mat.uniforms.uOnSS) s.mat.uniforms.uOnSS.value = FR ? wk : 1; if (s.halo) s.halo.material.uniforms.uLateColor.value.setRGB(pm[0] * s.level * 0.06 * wk, pm[1] * s.level * 0.06 * wk, pm[2] * s.level * 0.06 * wk); });
      for (const s of sheets) { s.us.value.x = time; const c = s.m.material.uniforms.uLateColor.value;
        if (s.lit) c.setRGB((br * 0.050 + GOLD[0] * en * 0.10) * s.lv * HZ, (bg * 0.050 + GOLD[1] * en * 0.10) * s.lv * HZ, (bb * 0.050 + GOLD[2] * en * 0.10) * s.lv * HZ);      /* round 3: (0.022: his light in the wet air did not read) */
        else { const we = WR < 1e5 ? wEdge(s.m.position.distanceTo(new THREE.Vector3(uHBody.value.x, s.m.position.y, uHBody.value.z))) : 0; c.setRGB((0.020 + GOLD[0] * (gold * 0.12 + we * 0.10)) * s.lv * HZ, (0.017 + GOLD[1] * (gold * 0.12 + we * 0.10)) * s.lv * HZ, (0.046 + GOLD[2] * (gold * 0.12 + we * 0.10)) * s.lv * HZ); continue; } /* v11 holocity2: (a sheet of haze takes gold as the pulse passes it) */
        if (0) c.setRGB((0.020 + GOLD[0] * gold * 0.12) * s.lv * HZ, (0.017 + GOLD[1] * gold * 0.12) * s.lv * HZ, (0.046 + GOLD[2] * gold * 0.12) * s.lv * HZ); } },      /* round 3: (the sheets that are only night are less than half: the frame was one blue fog) */
    stats: () => ({ towers: specs.length, bridges, screens: scr.length, sheets: sheets.length, skinPatched, skyMirror: skym, triangles: Math.round(tw) + scr.length * 14 + 2, drawCalls: (set ? set.drawCalls : 0) + scr.length + 2 + sheets.length + scr.length }) };
}
