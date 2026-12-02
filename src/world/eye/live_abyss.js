// v11 eye4 abyss: live_abyss.js: A HOLOGRAM OF A LIVING EYE: "the eye of light as a lens of deep water over a storm" (lab/v11/eye/BRIEF4.md; notes lab/v11/eye/r4/abyss/).
//   A drop-in for iris.js + body.js TOGETHER: index.js loads it as the system `iris` and leaves `body` out (the film's Eye since round 4; ?k={"eyeLive":0} = the swarm's).
//   Same contract (./api.js): build(ctx) -> { update(state) }. motion.js, light.js, word.js are untouched.
// v11 eye4 integ: THE INTEGRATOR'S MERGE (1 Dec; lab/v11/eye/r4/README.md, INTEG_NOTES.md). abyss's globe, cornea, storm and well, with what the two judges asked of the others:
//   from flesh    the BODY: the lids are no longer a shell on a ball but a mass with a brow, a crease, a bag and two corners (the outer higher), spread over the board as the
//                 face of something far larger, its light falling off into the dark (no outline); the lids' edges are motion's lidU / lidL (a heavy upper lid; they shut
//                 to a slit in the dark beat); it writes depth (the disc of matter passes behind and before it). It is drawn AS LIGHT: translucent, darker and greyer
//                 than flesh's cobalt, broad soft folds (geometry + a height read three times, no screen-space blocks), pores only close, abyss's photophores and fringe.
//   from hybrid   the iris's RELIEF (folds wound in a spiral, a ragged frill, read three times and lit by a key, a fill from below and the caustic), a thick amber lip
//                 round an uneven pupil, the small wandering spiral of light far down the well that lags the look, packets of light in the vessels at the limbus,
//                 the liquid line along each lid, and `tune`: what this Eye asks of the systems round it (index.js lays it over TUNE).
//   the judges    a window on the cornea that is a soft pane with a cross and a fall-off (not blocks); wrath with black in it, hot veins and a white-gold ring round
//                 the pupil; nothing of the apparatus over the eye (api.js eyeGround(), set from here); no sphere of aura (it drew a ball).
//
// WHAT IS DRAWN (6 draw calls), all of it LIGHT over a dark, dense core (nothing is opaque: every dark is alpha < 1):
//   WALL    the far inner face of the ball: a depth write (what circles it is hidden behind it), dense in the middle, nothing at its edge (no ball is seen)
//   SCLERA  the wet globe between the lids: a dark sea with currents of light running to the limbus, the storm's glow under its edge, the windows' sheen
//   LENS    ONE dome, ray-traced per fragment: the swell of the tear film, refraction into the chamber, motes afloat at two depths, wisps over the iris, THE IRIS (a storm
//           on a log-spiral inflow: gold rays at the pupil, marbled teal / blue / violet cells, folds in relief, thin veins, crypts that show the glow beneath, lightning,
//           the cornea's caustic), THE PUPIL (a funnel going down: its lit throat, two things that swim in it, a spiral of light at the bottom), and on the surface
//           the hall's tall window, one hot point, the board's strip from below, the fresnel rim, the liquid at the lids
//   LIDS    one mesh, two sheets (upper, lower) from the lids' edges out over brow and bag: see above
//   DUST    motes of lit dust in the projection's volume round it
// COLOUR. The hall's law holds for what it throws (blue calm, red wrath, through dark, no lilac). INSIDE the iris BRIEF4 allows gold, teal and violet in calm and embers,
//   blood and black in wrath: four colours of its own (uI0..uI3), put out and brought up by the same through-dark law as api.palette.
import * as THREE from 'three';
import { EYE, LAYER, clamp, noise1 } from './api.js';

export const NAME = 'iris';
export const PARAMS = {
  gain: 1,          // its whole light
  size: 1.06,       // the eye of light (globe, cornea, lids) x this, in the same place: the opening reads from the back of the hall (the orbits, the cone and the word keep the radius)
  back: 0.94,       // how dense the dark behind the cornea is (the pupil is always 0.985)
  storm: 1,         // the iris's light
  relief: 1,        // how deep the iris's folds are cut by the light
  caustic: 1,       // the light the cornea gathers on the iris
  well: 1,          // the pupil's funnel: its lit throat
  life: 1,          // what swims in the well, the lightning in the storm
  motes: 1,         // the motes afloat in the chamber
  glint: 1,         // the wet highlights (cornea, sclera, tear line)
  swell: 1,         // the slow swell of the surface (it bends the refraction)
  far: 1,           // how much the iris's zones are raised when it is small in frame (the back of the hall)
  sclera: 1,        // the globe's light between the lids
  wall: 0.9,        // how dense the ball's core is (0 = glass)
  lids: 1,          // the mass's light
  lidDense: 0.30,   // how much of what is behind it the mass puts out near the eye (it thins to nothing outwards: the board reads through)      // v11 eye5 holo p2: (was 0.74: an opaque body lit by the hall, a black ellipse on the board. A projection adds light; only the globe's core is dense)
  mass: 1,          // the mass's forms (brow, crease, bag) x this
  fold: 0.35,       // the depth of the skin's folds      // v11 eye5 holo: (was 1: the owner let the ancient skin go; the forms stay, the creases are a breath)
  rim: 1,           // the bright fringed edges of the mass
  spots: 1,         // the photophores on the lids
  dust: 1,          // the lit dust
  bed: 1,           // v11 eye5 iris: the light of the marbled bed under the stroma
  veil: 1,          // v11 eye5 iris: the gold filaments over the iris
  depth: 1,         // v11 eye5 iris: how far apart the iris's surfaces lie (the parallax between them as it turns)
  cells: 1,         // v11 eye5 iris p3: the crackle of cells in the marbled bed (0: none; it is the dearest thing in the bed)
  pupilMin: 0.24,   // the pupil is never drawn smaller than this fraction of the iris's radius
  lidU: 0.82,       // the upper lid's edge as a share of what motion asks (under 1: a heavy lid over the top of the iris)
  lidL: 0.74,       // the lower lid's
  tremor: 1,        // the lids' own small life (a breath, a tremor), added to motion's
  ground: 1,        // 1: the apparatus (rings, glyphs, craft) is put out over the mass, and everything over the opening (api.js eyeGround); 0: as the swarm drew it
  // v11 eye5 holo: THE HOLOGRAM (round 5; lab/v11/eye/r5/holo/). 0 on any of these = round 4's picture for that thing
  env: 1,           // v11 eye5 holo: the hall mirrored in the wet surfaces (cornea, sclera): window slits, columns, gallery line, desk lamps, the board's frame and projectors
  p4: 0,            // v11 eye5 holo p2: (was 1: a row of bars in the pupil's throat, a barcode: the pupil is the well's) // v11 eye5 holo: the small inverted image of the same hall deep in the pupil (the lens's back face)
  thick: 1,         // v11 eye5 holo: the cornea's own body: lit where the look runs long through it, its refractive edge at the limbus
  fringe: 1,        // v11 eye5 holo: the colour fringe at the dome's silhouette (nowhere else)
  scan: 1,          // v11 eye5 holo: the projection's line structure (about a pixel wide in close-up, a whisper; its mean when finer than a pixel)
  form: 1,          // v11 eye5 holo: the lids as forms of LIGHT (edge-on brighter, the eye's light in the margin); 0 = round 4's lit skin
  thin: 1,          // v11 eye5 holo: how much thinner (more see-through) the mass is where it is thin
  glow: 0 /* v11 eye5 integ p3: (1 -> 0 again: THE COST and the director ('KEEP from pass 2: ... glow 0'). The merged Eye with holo's re-made cloud stood at a median of 2.0 on the farm, half its rounds over the law; without it 1.87. The same film frames with and without it differ by 2 of 255 in the mean (integ_p3/sheets/film3714_full_glow0_disc0.jpg, film2241_): the lit air that is seen is light.js's halo and beams. p={"iris":{"glow":1}} brings it back) */ /* v11 eye5 holo p3: (0 -> 1 again: the cloud is re-made without its noise and its third lobe, a cheap closed form that is SEEN: haze round the mass, the emitter's light under it; cost in NOTES_p3) */ /* v11 eye5 integ p2: (1 -> 0: THE COST. On the farm the whole Eye stood at a median of 1.945 x the pre-swarm Eye over 42 rounds, AT the law of 2.0; with this cloud off 1.78 over 28 rounds, and in the film's frames and on the bench nothing is seen to change: sheets film3714_glow1_glow0.jpg, film2241_glow1_glow0.jpg, close340_glow1_glow0.jpg. holo's `emit` cloud is drawn in the same mesh and goes with it; 1 brings both back) */,          // v11 eye5 holo: lit air in and round the projection (a closed-form cloud hugging the mass; never a ball)
  bokeh: 1,         // v11 eye5 holo: the dust's depth of field (discs off the focal plane)
  // v11 eye5 holo p2: pass 2 (lab/v11/eye/r5/holo/NOTES_p2.md)
  spec: 1,          // v11 eye5 holo p2: THE wet highlight: one tall window of the hall mirrored in the cornea, hard-cored, bowed by the dome, cut by the lid; it stays while the iris turns under it
  clear: 1,         // v11 eye5 holo p2: how far the hologram's own veils (the cornea's body, the lit air, the dust's discs) are taken off the iris disc (1 = to a third and less; 0 = pass 1)
  smooth: 0.75,     // v11 eye5 holo p2: how much of the mass's rolls and folds is taken out of its geometry (the owner let the skin go: one or two broad forms stay)
  emit: 1,          // v11 eye5 holo p2: the emitter's light in the air beneath and behind the Eye, towards the board
  backing: 0.14,    // v11 eye5 holo p2: what is left of the dark card and the dusk light.js hangs behind the Eye (it asked 0.97 / 0.9: a drop shadow under a thing of light); via `tune`
  redBreath: 1,     // v11 eye5 holo p2: the lids' own slow tightening while wrath is held (on top of motion's)
  // v11 eye5 holo p3: pass 3 (lab/v11/eye/r5/holo/NOTES_p3.md)
  stay: 0.72,       // v11 eye5 holo p3: how far the window's image stands in the ROOM while the eye turns under it (0 = mirrored in the cornea's own small sphere: it rode the pupil's rim; 1 = in a sphere about the globe's centre: it does not move at all)
  second: 1,        // v11 eye5 holo p3: the dim second image of the window (the lens under the cornea: smaller, upside down, on the other side of the pupil)
  air: 1,           // v11 eye5 holo p3: the lit haze round the mass and the emitter's light under it (the cheap cloud; `glow` switches the whole mesh)
  cover: 1,         // v11 eye5 holo p3: shut lids cover the eye (nothing of the globe is drawn under them as they close, and they turn dense over the opening)
};
/** v11 eye4 integ: what this Eye asks of the systems it does not own (index.js lays it over its TUNE): the apparatus steps back (hybrid's measure, a little further), the disc as flesh had it */
export const tune = { orbits: { rings: 0.34, glyphs: 0.40, craft: 0.50, disc: 0.72, discOut: 2.45 /* (the disc of matter stays nearer the board's frame; it is also the dearest thing round the Eye) */ },      // v11 eye5 holo p2:
  /* v11 eye5 integ p2: (holo's `light: { dark: backing, board: backing * 1.6 }` is OUT: builder hall re-made the same card in light.js in the same pass, as a dark core inside the globe (0.80 over 3.4 radii, core 0.45) with a 0.30 dusk and the Eye's light on the board, and judged it in the film's shots; two cures of one fault would leave no core at all. `backing` is no longer read.) */ };      // v11 eye5 holo p2: light throws no shadow: light.js's dark card (0.97) and its dusk on the board (0.9) stood as a black ellipse behind and under the Eye; the contrast is the globe's own dark core now

const A = 0.60, ZI = 0.70, CZ = EYE.corneaZ, CR = EYE.corneaR, RS = 0.985, LIMB = 0.672;
const EX = 2.25, EYU = 0.97, EYL = 0.80;      // the mass's reach, eye radii (x size): to each side, up, down (the word stands under it)
const f = x => (Number.isInteger(x) ? x + '.' : String(x));
const CALM = [[1.0, 0.60, 0.14], [1.0, 0.34, 0.05], [0.04, 0.80, 0.66], [0.40, 0.18, 1.0]], WRATH = [[1.0, 0.30, 0.035], [0.90, 0.045, 0.008], [0.36, 0.008, 0.004], [0.07, 0.0, 0.004]];      // embers, blood, black

// ---- shader text
const NZ = /* glsl */`
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s / .9375; }
float fbm2(vec2 p) { return (.5 * vn(p) + .25 * vn(mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3)) / .75; }
float fbm3(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 3; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3; a *= .5; } return s / .875; }
const vec3 K1 = vec3(-.4226, .5031, .7547), K2 = vec3(.5522, .2209, .8039), K3 = vec3(.05, -.8, .6);
float grainF() { return .97 + .06 * h21(gl_FragCoord.xy + fract(uTime * 7.31) * 113.); }      // v11 eye5 holo: (was .94 + .12: the grain is felt, not seen)
// v11 eye5 holo: THE PROJECTION'S STRUCTURE (in place of api.js holo() for the eye, the globe and the mass). Lines fixed in the air, six times finer than the swarm's
//   (about 1.7 cm at the hall's Eye: a pixel or two in the close shots), a few per cent deep, and by the aliasing law they are their MEAN wherever a pixel spans a
//   good part of one (every wide: no bars, no crawl). A slow refresh band climbs through it; the old breath and shimmer stay, halved.
uniform float uScan5;
float holo5() { float ph = vW.y * uScan * 6., k = lod(fwidth(ph) / 6.2831853 * 1.6), band = exp(-pow((fract(vW.y * .045 - uTime * .09) - .5) / .035, 2.));
  return mix(1., (.955 + .045 * sin(ph - uTime * 2.6)) * (1. + .035 * band), uScan5 * k) * (1. + .018 * sin(uTime * 39. + vW.y * .9) + .018 * sin(uTime * 1.7)) * mix(.90, 1., uScan5); }
`;
// v11 eye5 holo: THE HALL, MIRRORED IN WHAT IS WET. A ray from o (metres from the Eye's centre, the Eye's own axes: +Z down the hall) along d meets the hall as it is
//   built (src/world/layout.js: columns at x = +-13.6 every 8 m, the glazed slits behind them at +-19 above the gallery, the gallery's line, the floor 9.55 m under the
//   Eye with a lamp on every desk, behind it the board's frame with a projector in each corner). Returns the pale light; `lamp` = the desks' warm points. Every
//   periodic thing goes to its mean before it can crawl. No texture: geometry, so the picture in the cornea has the hall's perspective and slides truly as it turns.
const ENV5 = /* glsl */`
float hall5(vec3 o, vec3 d, out float lamp) {
  float sx = d.x < 0. ? -1. : 1., ax = max(abs(d.x), 1e-3), tc = (13.6 - sx * o.x) / ax, tw = (19. - sx * o.x) / ax; vec3 pc = o + d * tc, pw = o + d * tw;
  float inH = step(pc.y, 5.4) * step(-9.5, pc.y) * step(-4., pc.z) * step(pc.z, 92.), kz = lod(fwidth(pc.z) / 8. * 2.2);
  float col = mix(.15, sst(.75, .55, abs((fract(pc.z / 8. + .5) - .5) * 8.)), kz), tall = sst(.2, 2.6, pw.y) * sst(5.6, 3.6, pw.y) /* v11 eye5 holo p3: (soft: was .6, 1.5 / 5.3, 4.5) */, side = sx < 0. ? 1. : .30, wv = .55 + .45 * h21(vec2(floor(pw.z / 8.), sx));      // (look 2: the slits stand high in the wall; the sun is on one side; no two alike)
  float slit = sst(3.6, .2, abs((fract(pw.z / 8.) - .5) * 8.)) * (.30 + .70 * sst(1., 5., pw.y)) * side * wv * .6;      // v11 eye5 holo p3: (the slits stood on the globe as three pale RECTANGLES, stickers: each is a soft swell of light now, no transom, no edge)
  float L = inH * exp(-tc / 17.) * (mix(.16 * side, slit, kz) * tall * (1. - col) * step(pw.z, 92.) + .016 * col * sst(-9.5, 2., pc.y) + .022 * exp(-pow((pc.y + 3.05) / .22, 2.)) * (1. - col));      // (look 2: was exp(-tc / 60.): a row of white keys from rim to rim; the near slits stand, the rest sink into the dark of the hall)
  float tf = (-9.55 - o.y) / min(d.y, -1e-3); vec3 pf = o + d * tf; vec2 g = vec2(pf.x / 2., (pf.z - 8.4) / 3.2), fr = (fract(g) - .5) * vec2(2., 3.2);
  float inF = step(d.y, -1e-3) * step(abs(pf.x), 13.) * step(7., pf.z) * step(pf.z, 62.) * exp(-tf / 24.);
  lamp = inF * .045 * sst(.5, .9, abs(pf.x)); L += inF * .004;      // v11 eye5 holo p3: (the desks' lamps were a ladder of bars on the globe in red: their mean only)
  float tb = (-5.2 - o.z) / min(d.z, -1e-3); vec2 pb = (o + d * tb).xy + vec2(0., 1.05), qb = abs(pb) - vec2(11.3, 4.65), pe = abs(pb) - vec2(10.7, 4.3);
  L += step(d.z, -1e-3) * exp(-tb / 40.) * (.05 * sst(.9, .1, abs(max(qb.x, qb.y))) + .9 * exp(-dot(pe, pe) / .30));      // v11 eye5 holo p3: (the board's frame and projectors: soft)
  return L; }
// v11 eye5 holo p3: THE HALL'S TALL WINDOW MIRRORED IN A WET SURFACE (cornea and globe share it, so it slides off the one on to the other). Rb = the mirrored look in the
//   hall's axes, sc = how small it is drawn. It is LIGHT with a fall-off, not a white shape: hot only in its round head, dim at its foot (what lies under it reads through),
//   its edge soft by two to three pixels and never under .007, one transom and a hair of a mullion, the tear film running in it. core = the sun in its head (a small point).
const vec3 KW = vec3(-.440, .220, .870);      // (look 2: where the window stands: lower than the key K1. Fixed in the room at K1's height it went under the heavy upper lid whenever the eye looked down at the hall: film 3714.5 had lost its glint)
float win5(vec3 Rb, vec2 pxy, float t, float sc, out float core) {
  vec3 e = (Rb - KW) * sc, tx = normalize(cross(vec3(0., 1., 0.), KW)), ty = cross(KW, tx); float dv = dot(e, ty), du = dot(e, tx) + .40 * dv * dv + .05 * dv, front = step(0., dot(Rb, KW));
  float sw_ = max(fwidth(du), 1e-4) * 2.5 + .007, sh_ = max(fwidth(dv), 1e-4) * 2.5 + .007, top = max(dv - .220, 0.), wx = sqrt(max(.0042 - top * top, 0.));
  float pane = (1. - sst(wx - sw_, wx + sw_, abs(du))) * (1. - sst(.265 - sh_, .265 + sh_, abs(dv - .02))) * sst(.0647 + .5 * sh_, .0647 - sh_, top);
  float bars = 1. - .70 * (1. - sst(.005, .005 + sh_, abs(dv + .06))) - .35 * (1. - sst(.003, .003 + sw_, abs(du)));
  float sky = (.10 + .90 * pow(sst(-.27, .28, dv), 2.)) * (.70 + .60 * vn(pxy * 31. + vec2(0., t * .3)));
  core = exp(-(du * du + (dv - .19) * (dv - .19)) / .0011) * front;
  return (pane * max(bars, 0.) * sky + .05 * exp(-(du * du / .016 + (dv - .02) * (dv - .02) / .12))) * front; }
// v11 eye5 holo: (cost) the same hall with no derivatives, for the small image in the pupil (called in a branch): the slits, fading sooner with distance
float hall5s(vec3 o, vec3 d) { float sx = d.x < 0. ? -1. : 1., ax = max(abs(d.x), 1e-3), tw = (19. - sx * o.x) / ax; vec3 pw = o + d * tw;
  float L = step(-4., pw.z) * step(pw.z, 60.) * exp(-tw / 28.) * sst(1.0, .7, abs((fract(pw.z / 8.) - .5) * 8.)) * sst(-2.7, -2.2, pw.y) * sst(5.0, 4.4, pw.y) * (.35 + .65 * sst(-2.4, 4.6, pw.y));
  return L; }      // (look 3: its floor glow drew a grey wedge in the pupil: gone)
`;
// v11 eye4 integ: THE OPENING OF THE LIDS (flesh's), in the socket's axes: at longitude psi (about Y; 0 = the socket's axis) the upper edge stands at latitude .x and the
//   lower at .y. An almond with its outer corner higher than its inner one; beyond the corners (|psi| > PC) the two edges are one line.
const LIDS = /* glsl */`
const float PC = 1.04, TILT = .07;
uniform float uLU, uLL; uniform mat3 uG2L;
vec2 lidEdges(float psi) { float x = clamp(psi / PC, -1., 1.), k0 = max(1. - x * x, 1e-5), k = k0 * k0 / (k0 + .05), c = TILT * psi; return vec2(c + uLU * pow(k, .58) * (1. + .10 * x), c - uLL * pow(k, .80)); }
// p in gaze axes -> (how far inside the upper edge, how far inside the lower edge, psi)
vec3 lidIn(vec3 p) { vec3 pl = uG2L * normalize(p); float psi = atan(pl.x, pl.z), beta = asin(clamp(pl.y, -1., 1.)); vec2 e = lidEdges(psi); return vec3(e.x - beta, beta - e.y, psi); }
float lidShade(vec3 li) { return mix(.14, 1., sst(-.01, .30, li.x)) * mix(.55, 1., sst(0., .14, li.y)); }
// the liquid where lid meets globe: a beaded line on the lower lid, a thinner one under the upper
float meniscus(vec3 li, float t) { float b5 = sst(.30, .62, vn(vec2(li.z * 7. + 3., t * .11))), b6 = .75 + .25 * vn(vec2(li.z * 31., t * .2)), ky = .30 + .70 * sst(.75, -.75, li.z);      // v11 eye5 holo p2: (a row of beads read as LEDs on a gasket: ONE thin line of liquid along the lower lid, broken in long stretches, brightest towards the key; a hair of it under the upper lid)
  // v11 eye5 holo p3: (a white HAIRLINE of one width across the lower iris: a drawn stroke. The liquid stands as a prism against the lid: brightest in a thin line where it meets the lid, a gradient
  //   that dies up the globe, its width uneven along the lid (x .5 to 1.6), long breaks, and nothing where a pixel is wider than the line)
  float wv = .012 * (.50 + 1.10 * vn(vec2(li.z * 5. + 3., t * .07))), y = li.y / wv, prof = sst(-.2, .25, y) * exp(-y * 1.9), core5 = exp(-pow((y - .32) / .20, 2.)) * lod(fwidth(li.y) / (wv * .20) * .5);
  return (prof * .30 + core5 * .55) * b5 * b6 * ky * sst(PC - .06, PC - .40, abs(li.z)); }      // (look 2: the line under the upper lid crossed the iris, and both together drew a thin white ellipse round the globe from the seats: the lower lid only, in stretches, and nothing where a pixel is wider than it)      // v11 eye5 holo: (the unbroken line drew an outline round the opening: it is beads now, heavier on the key's side, a hair under the upper lid)      // v11 eye5 holo p2:
`;

const WALL = /* glsl */`uniform float uDark;
void main() { vec3 n = normalize(vL), Vd = normalize(vL - vCamL); gl_FragColor = vec4(0., 0., 0., uDark * sst(.30, .92, abs(dot(Vd, n)))); }`;

const SCLERA = /* glsl */`uniform vec3 uKeyG, uI2; uniform mat3 uG2B; uniform float uGlint, uDense;
uniform vec3 uI0; uniform float uEnv5;      // v11 eye5 holo:
uniform float uForm5;      // v11 eye5 holo p2:
uniform float uCover5, uSpec5;      // v11 eye5 holo p3:
${NZ}
${ENV5}
${LIDS}
void main() { vec3 n = normalize(vL), Vd = normalize(vL - vCamL); float ndv = dot(-Vd, n); if (ndv <= 0.) discard;
  float pol = acos(clamp(n.z, -1., 1.)), x = pol - ${f(LIMB)}, lim = sst(0., mix(.012, .075, uForm5) + fwidth(pol), x); if (lim <= 0.) discard;      // v11 eye5 holo p2: (the globe's inner edge showed as a thin pale ring through the dome once the dome was clear: the limbus blends into the globe)
  vec3 li = lidIn(vL); if (min(li.x, li.y) < -.09 || abs(li.z) > PC + .12) discard; float sh = lidShade(li);
  // v11 eye5 holo p3: the globe fades away under the lids (it was cut at .09 under their edge: a hard line seen through a see-through lid), it is not drawn under them at all at the corners (the
  //   dense globe under two thin sheets was the dark BLADE at each canthus) nor while they shut (the iris showed through a blink from the side)
  float mn5 = min(li.x, li.y), shut5 = uCover5 * (1. - sst(.14, .45, uLU + uLL)), mg5 = .09 * (1. - shut5), under5 = mix(sst(-.012, .012, mn5), sst(-mg5 - 1e-4, -.15 * mg5, mn5), sst(PC + .02, PC - .22, abs(li.z)));      // v11 eye5 holo p3:
  float t = uTime, u = atan(n.y, n.x) / 6.2831853, wob = pn(vec2(u * 6., pol * 3.), 6.);
  float pk = pow(.5 + .5 * cos(6.2831853 * (x * 2.4 + t * .16 + h21(vec2(floor(u * 22. + 1.4 * wob), 3.)))), 10.);      // (hybrid) packets of light go down the vessels to the limbus
  float v1 = pow(ridge(pn(vec2(u * 22. + 1.4 * wob, pol * 3.5 - t * .015), 22.), 1.), 16.) * exp(-x * 1.6) * (1. + 2.2 * pk);
  float v2 = pow(ridge(pn(vec2(u * 70. + 3. * wob, pol * 7.), 70.), 1.), 7.) * exp(-x * 3.) * lod(fwidth(u) * 70.);
  float hl = clamp(.5 + .5 * dot(n, uKeyG), 0., 1.), fres = pow(1. - ndv, 3.);
  vec3 Rb = uG2B * reflect(Vd, n); float rk = max(dot(Rb, K1), 0.), core5, sp = pow(rk, 30.) * .05; { float w5 = win5(Rb, vL.xy, uTime, 1.3, core5); sp += (w5 * 1.1 + core5 * 1.6) * uSpec5; }      // v11 eye5 holo p3: (was a round point pow(rk, 260.) * 1.6: the SAME window as the cornea's, where the globe mirrors it: it slides from the one on to the other as the eye turns)
  vec2 pg = vec2(u * 420., pol * 96.); vec3 ph = h23(floor(pg)); float pore = (1. - sst(.12, .26, length(fract(pg) - .25 - .5 * ph.xy))) * lod(fwidth(pg.y) * 2.5) * exp(-x * 7.) * (1. - uForm5);      // (hybrid) the wet pored membrane where the dome leaves the globe      // v11 eye5 holo p2: (at 4K it was a halftone dot screen beside the iris: print, not light. Out with the skin)
  vec3 hot = mix(uCB, vec3(1.), .5 - .38 * uWrath);      // v11 eye5 holo p2: (in wrath no highlight stays grey-white: all of it takes the state's colour)
  vec3 c = uCA * (.012 + .11 * hl * hl * hl) + mix(uI2, uCA, .5) * (exp(-x * 12.) * .26 * (1. - .7 * pore)) + uCD * (.05 * (1. - hl)) + uCB * ((v1 * .30 + v2 * .22) * (.3 + .7 * hl) * (.6 + .3 * uWrath));      // v11 eye5 integ: (1 + 2 wrath: the globe's vessels were the last thin yellow squiggles in red once the iris had none; a breath in calm too)
 
  c *= 1. - .6 * exp(-x * 30.); c = c * max(sh, .12) + mix(uCB, vec3(1.), .5) * (sp * uGlint * (.4 + .6 * sh)) + uCA * (fres * .14) + hot * (meniscus(li, t) * mix(1.2, .8, uForm5) * uGlint);      // v11 eye5 holo p2: (x .8 / 1.2)
  // v11 eye5 holo: the globe is wet too: the hall stands in it (fresnel: a breath face-on, a mirror at its edge)
  { float f1 = 1. - ndv, f2 = f1 * f1, fr5 = .03 + .97 * f2 * f2 * f1, lamp, env = hall5(uG2B * vL * uR, Rb, lamp);
    c += (hot * min(env * 18. * fr5 * mix(1., .30, sst(.004, .014, fwidth(pol))), 1.2) + uI0 * min(lamp * 12. * fr5, 1.5)) * (uEnv5 * uGlint * (.25 + .75 * sh) * (1. - .85 * uWrath)); }      // v11 eye5 holo p3: (30, 2.5, .5 -> 18, 1.2, .85)      // v11 eye5 holo p2: (45, 4 -> 30, 2.5: the slits are the faint second image now, beside the iris only; the cornea carries the one window)
  lim *= under5; c *= 1. - .92 * shut5;      // v11 eye5 holo p3:
  gl_FragColor = vec4(c * (lim * uGain * uLevel * holo5()), lim * uDense * mix(.6, 1., sst(0., .5, ndv))); }`;      // v11 eye5 holo: (holo5 for holo)

const LENS = /* glsl */`uniform float uBed, uVeil, uDepth, uRpV, uCells;      // v11 eye5 iris: (p3: uRpV, uCells)
uniform float uRp, uBack, uStorm, uCaus, uWell, uMotes, uGlint, uSwell, uFar, uLife, uRelief; uniform vec3 uKeyG, uFillG, uI0, uI1, uI2, uI3; uniform mat3 uG2B;
uniform float uEnv5, uP45, uThick5, uFringe5;      // v11 eye5 holo:
uniform float uSpec5, uClear5;      // v11 eye5 holo p2:
uniform float uStay5, uSecond5, uCover5;      // v11 eye5 holo p3:
${NZ}
${ENV5}
${LIDS}
const float A = ${f(A)}, ZI = ${f(ZI)};
// v11 eye5 iris p3: THE JEWEL, pass 3 (lab/v11/eye/BRIEF5.md, builder iris). Surfaces at real depths, each cut by the refracted ray on its own plane, so they slide over each other as it turns:
// v11 eye5 iris p3: TRUNKS (.12 over the stroma: a few thick threads that end in a FAN of hairs, their shadow on what lies under), RAYS at the pupil (.05 over), the STROMA's two families of strands
// v11 eye5 iris p3: (they lean opposite ways under two different slow warps: they cross, merge and part and close long cells), the HAIRS of the fans (.06 under), and far under all of it the BED
// v11 eye5 iris p3: (.50 under: THE MARBLE: folded bands, each of its own hue, a thin vein of light on every crest, a dark trough after it, a crackle of cells, grains). Specks float at three more depths.
// v11 eye5 iris: the storm's slow field at q (iris radii): x = the spiral arms, y = a slow marble (the folds ride them)
vec2 relief(vec2 q, float t) { float r = length(q), lr = log(max(r, .03)), u = atan(q.y, q.x) / 6.2831853 + .30 * lr + t * .004, v = lr * 1.7 + t * .03;      // v11 eye5 iris:
  float ct = cos(t * .013), st = sin(t * .013); vec2 qr = mat2(ct, st, -st, ct) * q;      // v11 eye5 iris:
  return vec2(pn(vec2(u * 16., v * 1.2), 16.), fbm2(qr * 3.2 + vec2(3.1, 1.7 + t * .02))); }      // v11 eye5 iris:
// v11 eye5 iris: a ridge with a round crest (pass 2: the cusp of ridge() on the broad folds was lit on one side only: a sheet with a cut edge and a white contour line)
float rr(float n) { float d = 2. * n - 1.; return 1.17 - 1.17 * sqrt(d * d + .03); }      // v11 eye5 iris:
// v11 eye5 iris: THE STROMA's broad forms, a height read three times for its slope: rounded folds wound slowly into the pupil (13 a turn) and a ragged raised frill. The fibres are not in it: they are drawn one by one (fibre()).
float stroma(vec2 q, vec2 wq, float rp, float cz, out float c1) { float r = length(q), a = atan(q.y, q.x) / 6.2831853 + .5, lr = log(max(r, .08)), s = clamp((r - rp) / (1. - rp), 0., 1.), calm = 1. - .75 * uWrath;      // v11 eye5 iris:
  c1 = clamp(rr(pn(vec2((a + .105 * lr * calm + .05 * wq.x * calm) * 13. + uSeed, s * 1.5 + wq.y * 1.3), 13.)), 0., 1.);      // v11 eye5 iris:
  return (.22 * c1 + .12 * exp(-pow((s - cz) / .06, 2.)) * (.5 + .5 * c1)) * sst(0., .04, s) * sst(1.02, .93, r); }      // v11 eye5 iris:
// v11 eye5 iris: (look 4) ONE FAMILY OF FIBRES, each drawn as itself: a round thread of its own width, length, place and number. U = which fibre this is (its whole part: per of them a turn) and where
// v11 eye5 iris: across it we are; cw = the width of one fibre's lane here, w0 = a thread's half-width (both in iris radii), aa = a pixel, s = pupil 0 .. limbus 1, kl = what a pixel can carry of it (else
// v11 eye5 iris: its mean). sp = (the share that start at the pupil, the least length, the length's spread). Returns (cover, across the thread -1 .. 1, the thread's own number).
vec3 fibre(float U, float per, float cw, float w0, float aa, float s, float kl, float sd, vec3 sp) {      // v11 eye5 iris:
  vec3 hh = h23(vec2(mod(floor(U), per), sd)); float s0 = hh.x < sp.x ? -.1 : .62 * hh.x - .22, s1 = s0 + sp.y + sp.z * hh.y;      // v11 eye5 iris:
  float w = min(w0 * (.55 + .90 * hh.z), .42 * cw) * sst(s0, s0 + .05, s) * sst(s1, s1 - .18, s), we = max(w, .75 * aa);      // v11 eye5 iris:
  float amp = min(max(.46 * cw - w, 0.), 2.4 * w0) * step(40., per), d = (fract(U) - .5) * cw - amp * (.80 * sin(s * (7. + 16. * hh.x) + 40. * hh.y) + .20 * sin(s * (22. + 14. * hh.z) + 23. * hh.x));      // (look 3) EVERY THREAD WAVERS BY ITSELF inside its lane, at its own two wavelengths: no two neighbours run alike (a wave shared by a family is combing again; straight, they were needles). The trunks do not (their fans stand on them)      // v11 eye5 iris p3:
  float cov = (1. - sst(we - .7 * aa, we + .7 * aa, abs(d))) * min(1., w / (.75 * aa));      // v11 eye5 iris:
  return vec3(mix(clamp(2. * w / cw, 0., 1.), cov, kl), kl > .01 ? clamp(d / we, -1., 1.) : 0., hh.z); }      // v11 eye5 iris p3:
// v11 eye5 iris p3: A FAMILY OF STRANDS at p (iris radii, on its own plane): per of them a turn, leaning lean.x * s + lean.y * s * s turns from the pupil to here (A leans with the storm, B against it), moved sideways
// v11 eye5 iris p3: by off lanes (the family's own slow warp: no two neighbours of different families run alike). (pass 2: one family, one lean, one warp: combed hair)
vec3 strands(vec2 p, float rp, float off, float per, float w0, float aa, float kl, float sd, vec3 sp, vec2 lean, float calm, float t) { float r = length(p), a = atan(p.y, p.x) / 6.2831853 + .5, s = clamp((r - rp) / (1. - rp), 0., 1.);      // v11 eye5 iris p3:
  float tanp = 6.2831853 * r * (lean.x + 2. * lean.y * s) * calm / (1. - rp), lane = 6.2831853 * r * inversesqrt(1. + tanp * tanp);      // v11 eye5 iris p3:
  return fibre((a + (lean.x * s + lean.y * s * s) * calm + t * .002) * per + off, per, lane / per, w0, aa, s, kl, sd, sp); }      // v11 eye5 iris p3:
// v11 eye5 iris p3: THE TRUNKS: 34 lanes a turn, a thick thread in six of ten, each of its own start, length and width, wandering with the slow warp off; it tapers to a point where its fan has opened
float trunkU(vec2 p, float rp, float off, float calm, float t, out float s, out float lane) { float r = length(p), a = atan(p.y, p.x) / 6.2831853 + .5; s = clamp((r - rp) / (1. - rp), 0., 1.); lane = 6.2831853 * r / 34.;      // v11 eye5 iris p3:
  return (a + .012 * s * calm + t * .002) * 34. + off; }      // v11 eye5 iris p3:
vec3 trunkAt(vec2 p, float rp, float off, float aa, float calm, float t) { float s, lane; float U = trunkU(p, rp, off, calm, t, s, lane);      // v11 eye5 iris p3:
  vec3 f = fibre(U, 34., lane, .0062, aa, s, lod(aa / lane * 3.), 7., vec3(0., .35, .40)); f.x *= step(f.z, .62); return f; }      // v11 eye5 iris p3:
// v11 eye5 iris p3: THE FANS: fifteen hairs to a trunk's lane. Near the pupil they lie pulled together into the trunk (pull: the lane's hairs squeezed into a seventh of it); from where the trunk thins they
// v11 eye5 iris p3: spread until they fill the lane: the trunk FORKS into them. A lane with no trunk keeps a loose bundle.
vec3 fanHairs(vec2 p, float rp, float off, float aa, float calm, float t) { float s, lane; float U = trunkU(p, rp, off, calm, t, s, lane), it = floor(U), ft = U - it - .5;      // v11 eye5 iris p3:
  vec3 hh = h23(vec2(mod(it, 34.), 7.)); float s1 = .62 * hh.x + .13 + .40 * hh.y, pull = mix(.30 * hh.y, .88, step(hh.z, .62)) * (1. - sst(s1 - .30, s1 + .22, s)), fy = ft / max(1. - pull, .05), cw = lane / 15. * (1. - pull);      // v11 eye5 iris p3:
  vec3 f = fibre((it + .5 + clamp(fy, -.499, .499)) * 15., 510., cw, .0011, aa, s, lod(aa / max(cw, 1e-5) * 1.6), 2., vec3(.30, .20, .55)); f.x *= 1. - sst(.44, .5, abs(fy)) * sst(0., .04, pull); return f; }      // v11 eye5 iris p3:
// v11 eye5 iris p3: THE RAYS at p (on their plane, over the strands): 200 a turn out of the pupil, in clumps (their spacing varies three to one), four in ten start further out, each of its own length and width
// v11 eye5 iris p3: under the collarette's ragged line; tipk = 0 at the lip .. 1 at that line (pass 2: 260 evenly spaced teeth, all from the lip: a comb)
vec3 rays(vec2 p, float rp, float wx, float aa, float kl, out float tipk) { float r = length(p), a = atan(p.y, p.x) / 6.2831853 + .5, s = clamp((r - rp) / (1. - rp), 0., 1.), cl = pn(vec2(a * 23. + 2.7, 5.), 23.);      // v11 eye5 iris p3:
  float rl = (.14 + .44 * pn(vec2(a * 40. + 1.3, 7.), 40.)) * (.45 + 1.1 * cl);      // v11 eye5 iris p3:
  tipk = s / max(rl, .05); vec3 fr = fibre((a + .012 * wx) * 200. + 2. * (cl - .5) + 3. * (pn(vec2(a * 9. + 4., 1.), 9.) - .5), 200., 6.2831853 * r / 200., .0030 * (.35 + 1.1 * cl), aa, tipk, kl, 3., vec3(.60, .40, .80)); fr.x *= sst(0., .03, s) * step(r, 1.); return fr; }      // v11 eye5 iris p3:
// v11 eye5 iris: a round thread under the key and the fill: nb = the broad forms' normal, cdir = across the thread, y = where across it; returns (its light, its glint)
vec2 shade(vec3 nb, vec2 cdir, float y, vec3 L3, vec3 F3, vec3 H3) { vec3 n = normalize(nb + vec3(cdir * (y * 1.15), 0.)); float dl = max(dot(n, L3), 0.), df = max(dot(n, F3), 0.);      // v11 eye5 iris:
  return vec2(.05 + 1.20 * dl * dl + .26 * df * df, pow(max(dot(n, H3), 0.), 46.)); }      // v11 eye5 iris:
// v11 eye5 iris p3: a thread's light: its lit side, a glow of its own along its middle (it is light, not plastic), its glint
vec3 lit(vec3 k, float y, vec2 l, float a, vec3 pale) { float core = 1. - y * y; return k * ((.40 + .60 * core) * l.x * a + .09 * core) + mix(k, pale, .5) * (l.y * .32); }      // v11 eye5 iris p3:
// v11 eye5 iris: a thread's colour, from its own number j. Gold bursts out of the pupil (further along some arms and in some sectors: gk0) and grades to amber and umber; then teal; violet to the
// v11 eye5 iris: limbus (zx0). Where zones meet, threads of two colours lie side by side; out in the cool zones one thread in fourteen is a vein of gold light. A ray (isR) is umber at the lip, gold in
// v11 eye5 iris: its middle, amber at its tip (tipk), and no two the same. In wrath the cool threads are blood: one in eight white-gold, the low numbers nearly black.
vec3 tint(float j, float isR, float tipk, float gk0, float zx0, float mb, float x, float wr, vec3 pale) {      // v11 eye5 iris:
  float gk = mix(sst(.25, .75, gk0 + .55 * (j - .5)), 1. - .55 * sst(.55, 1., tipk), isR), zx = zx0 + .22 * (j - .5), vein = step(.93, j) * (1. - isR) * (1. - wr);      // v11 eye5 iris:
  vec3 cool = mix(uI2, uI3, sst(.56, .82, zx)) * (.60 + .40 * mb) * (.75 + 1.0 * j);      // v11 eye5 iris p3:
  cool = mix(mix(cool, pale, .22 * j * j), mix(uI1 * (.10 + .80 * j * j), mix(uI0, vec3(1., .86, .60), .45) * 1.25, step(.875, j)), wr);      // v11 eye5 iris p3:
  vec3 warm = mix(mix(uI1 * .55, uI0, sst(.10, .85, j)), uI1 * .26, mix(.75 * sst(.14, .60, x), .55 * sst(.35, 1., tipk) + .35 * sst(.25, 0., tipk), isR)) * (.70 + .62 * j) * (1.20 - .2 * wr);      // v11 eye5 iris:
  warm = mix(warm * mix(.45, 1., sst(.08, .30, j)), mix(uI0, pale, .40) * 1.20, sst(.90, .97, j) * (1. - .5 * wr));      // the gold has range: umber threads, and one in twelve nearly white      // v11 eye5 iris p3:
  return mix(cool, warm, max(gk, vein * .85)); }      // v11 eye5 iris:
// v11 eye5 iris: cells round a ring (per columns a turn): xy = from the cell's heart to here, z = how far inside its wall, w = the cell's own number
vec4 cellp(vec2 p, float per) { vec2 i = floor(p), fr = fract(p), v1 = vec2(0.); float d1 = 9., d2 = 9., id = 0.;      // v11 eye5 iris:
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec3 hh = h23(vec2(mod(i.x + g.x, per), i.y + g.y)); vec2 dv = g + .2 + .6 * hh.xy - fr; float dd = dot(dv, dv); if (dd < d1) { d2 = d1; d1 = dd; id = hh.z; v1 = dv; } else if (dd < d2) d2 = dd; }      // v11 eye5 iris:
  return vec4(-v1, sqrt(d2) - sqrt(d1), id); }      // v11 eye5 iris:
// v11 eye5 iris p3: THE BED at qb (iris radii), under the stroma's zone x: THE MARBLE (pass 3; pass 2's was flat airbrushed patches). A field sheared along the storm's spiral and warped twice is cut into eight
// v11 eye5 iris p3: bands; every band is a FOLD of its own hue (teal to violet outwards; one in five indigo, one in eight gold leaking in): it rises slowly out of a dark trough to its crest, carries a thin vein of
// v11 eye5 iris p3: light on the crest, and drops into the next trough. Over it, in patches, a crackle of CELLS (their walls hair-fine veins, each cell its own tone), and GRAINS. In wrath: crimson marble with
// v11 eye5 iris p3: BLACK veins, and the grains are embers: small sharp pulsing cores, each in a red halo. Finer than a pixel everything goes to its mean.
vec3 bed(vec2 qb, float x, float t, float aa, float wr, vec3 pale) {      // v11 eye5 iris p3:
  float rb = length(qb), tw = .55 * log(max(rb, .05)), ct = cos(tw), st = sin(tw); vec2 w = mat2(ct, st, -st, ct) * qb * 1.9 + vec2(3.1, 1.7);      // v11 eye5 iris p3:
  vec2 d = vec2(fbm2(w + vec2(0., t * .02)), fbm2(w * 1.3 + vec2(5.2, 1.3 - t * .017))) - .5; w += 1.9 * d;      // v11 eye5 iris p3:
  float m = fbm3(w * 1.35 + 2.2 * d.yx), f = m * 13. + 2.4 * d.x + 1.2 * x, af = max(fwidth(f), 1e-4), fi = floor(f), ph = f - fi, kl = lod(af * 1.1); vec3 hh = h23(vec2(fi, 3.));      // v11 eye5 iris p3:
  float zx = x + .6 * (m - .5) + .5 * d.y + .30 * (hh.y - .5); vec3 hue = mix(uI2, uI3, sst(.25, .80, zx)); hue = mix(hue, hue * hue * 1.6, .6);      // v11 eye5 iris p3:
  hue = mix(hue, mix(uI3, uI2, .25) * vec3(.30, .42, .90), step(hh.x, .22)); hue = mix(hue, mix(uI1, uI0, .45) * .9, step(.875, hh.x) * (1. - .5 * wr)); hue = mix(hue, uI1 * .80, .6 * wr) * (.65 + .70 * hh.z);      // v11 eye5 iris p3:
  float wv = max(.028, af * .9), dc = (ph - .88) / wv, crest = exp(-dc * dc) * min(1., .028 / wv) * kl, body = mix(.38, (.10 + .90 * pow(ph, 1.4)) * (1. - sst(.90, 1., ph)) * (.80 + .20 * cos(18.849556 * ph) * lod(af * 5.)), kl);      // (look 2: thirteen folds, a softer fall, three fine striae along every fold: layered stone, not outlined islands)      // v11 eye5 iris p3:
  vec3 col = hue * (body * .78) + mix(hue, pale, .55) * (crest * 1.0 * (1. - wr)); col *= 1. - .92 * crest * wr;      // v11 eye5 iris p3:
  if (uCells > 0.) { vec4 cc = cellp(qb * 9. + 6. * d + 2.3, 1e4); float ac = max(aa * 9., 1e-4), km = sst(.38, .62, vn(w * .9 + 11.)) * lod(ac * 3.) * uCells, net = (1. - sst(.0, .028 + ac * 1.5, cc.z)) * km;      // v11 eye5 iris p3:
    col *= 1. + km * .9 * (cc.w - .5); col = col * (1. - .75 * net * wr) + mix(hue, pale, .40) * (net * .17 * (1. - wr)); }      // (look 2: the net at .40 was a drawn diagram of straight lines)      // v11 eye5 iris p3:
  vec2 g = qb * 62. + 5. * d, gi = floor(g); vec3 gh = h23(gi + 7.); float rad = .025 + .14 * gh.z * gh.z * gh.z, ga = max(aa * 62., 1e-4), dg = length(fract(g) - .2 - .6 * gh.xy);      // v11 eye5 iris p3:
  float on = step(gh.x + gh.y, .42 + .30 * wr) * lod(aa * 62. * .8), core = (1. - sst(rad, rad + ga * 1.5 + .012, dg)) * min(1., rad / (ga * .8)), tk = .55 + .45 * sin(t * (.4 + gh.x + 2.2 * wr) + gh.y * 40.);      // v11 eye5 iris p3:
  col += mix(mix(mix(uI2, uI3, step(.5, gh.y)), uI0, step(.97, gh.z)) * .6, uI0 * 1.6, wr) * (on * core * tk * (.35 + .9 * body)) + uI1 * (on * wr * .30 * exp(-dg * dg / .05) * tk);      // v11 eye5 iris p3:
  return col * (1. - sst(.93, 1.04, rb)); }      // v11 eye5 iris p3:
// v11 eye5 iris p3: SPECKS afloat: cell = the lattice (eye radii), r0 = a speck's radius (cells), soft = how far out of focus it is (cells)
float motes(vec2 xy, float t, float sd, float cell, float r0, float soft) { vec2 g = xy / cell, i = floor(g), fr = fract(g); vec3 hh = h23(i + sd); vec2 cp = .5 + .3 * vec2(sin(t * .31 + 6.28 * hh.x), cos(t * .23 + 6.28 * hh.y));      // v11 eye5 iris p3:
  float d = length(fr - cp), aa = max(fwidth(g.x), 1e-4), rad = r0 * (.45 + 1.1 * hh.z); return step(hh.y, .42) * (1. - sst(rad, rad + aa * 1.5 + soft, d)) * min(1., rad / (aa * .7)) * (.6 + .4 * sin(t * (1. + 2. * hh.x) + hh.y * 30.)); }      // v11 eye5 iris p3:
void main() {      // v11 eye5 iris p3:
  vec3 P = vL, Vd = normalize(P - vCamL), N = normalize(P - vec3(0., 0., ${f(CZ)})); float t = uTime, ndv = max(dot(-Vd, N), 0.), wr = uWrath * uWrath;      // v11 eye5 iris p3:
  vec3 li = lidIn(P); if (min(li.x, li.y) < -.09) discard; float sh = lidShade(li);      // v11 eye5 iris p3:
  float mn5 = min(li.x, li.y), shut5 = uCover5 * (1. - sst(.14, .45, uLU + uLL)), mg5 = .09 * (1. - shut5), under5 = sst(-mg5 - 1e-4, -.15 * mg5, mn5);      // v11 eye5 holo p3: (as the globe: it fades away under the lid, and is not there under a shut one)
  vec2 sw = uSwell * .05 * (vec2(vn(P.xy * 4. + vec2(t * .13, 0.)), vn(P.xy * 4. + vec2(7.3, -t * .11))) - .5); vec3 Ns = normalize(N + vec3(sw, 0.));      // v11 eye5 iris p3:
  vec3 T = refract(Vd, Ns, .752); T.z = min(T.z, -.08);      // v11 eye5 iris p3:
  // the iris is a whirlpool: its surface dips into the pupil      // v11 eye5 iris p3:
  float rpA = uRp * A, zi = ZI, r = 0.; vec2 hq = P.xy;      // v11 eye5 iris p3:
  for (int i = 0; i < 3; i++) { hq = P.xy + T.xy * ((zi - P.z) / T.z); r = length(hq); zi = ZI - .10 * exp(-max(r - rpA, 0.) / .09); }      // v11 eye5 iris p3:
  vec2 q = hq / A; float rn = r / A, th = atan(q.y, q.x) / 6.2831853, aaR = max(fwidth(rn), 1e-4);      // v11 eye5 iris p3:
  float rpE = uRp * (1. + .09 * (1. - .65 * wr) * (pn(vec2(th * 9. + t * .02, t * .05), 9.) - .5) + .035 * (1. - .85 * wr) * sin(6.2831853 * 3. * th + uSeed) + .022 * (pn(vec2((th + .5) * 37. + 1.1, 2.), 37.) - .5)), x = clamp((rn - rpE) / (1. - rpE), 0., 1.2);      // the pupil is not a circle (pass 3: rounder in wrath, where three lobes made a rounded square; small uneven bites all round)      // v11 eye5 iris p3:
  float aaP = aaR + .6 * uRpV, inI = 1. - sst(1. - aaR, 1. + aaR, rn), pm = 1. - sst(rpE - aaP, rpE + aaP, rn);      // v11 eye5 iris p3:
  vec2 L = normalize(uKeyG.xy + vec2(1e-4)), pc = -L * .55; float cres = exp(-dot(q - pc, q - pc) / .16);      // v11 eye5 iris p3:
  vec3 pale = mix(uCB, vec3(1.), .3), hot = mix(uCB, vec3(1.), .5), c = vec3(0.);      // v11 eye5 iris p3:
  if (pm < 1. && inI > 0.) {      // v11 eye5 iris:
    vec2 wq = relief(q, t) - .5, rh = q / max(rn, 1e-4), tg = vec2(-rh.y, rh.x), vs = T.xy / (-T.z); float c1, c1b;      // (vs: how far the look leans to the side for each unit it goes down)      // v11 eye5 iris:
// v11 eye5 iris: the broad forms' relief: three readings of the height (no screen derivatives: they shade in blocks)
    float e = max(.004, 1.5 * aaR), cz = .27 + .13 * (pn(vec2(th * 9. + 6.5, 3.), 9.) - .5), calm = 1. - .75 * uWrath, s = clamp((rn - rpE) / (1. - rpE), 0., 1.);      // v11 eye5 iris:
    float h = stroma(q, wq, rpE, cz, c1), hx = stroma(q + vec2(e, 0.), wq, rpE, cz, c1b) - h, hy = stroma(q + vec2(0., e), wq, rpE, cz, c1b) - h;      // v11 eye5 iris:
    float farK = sst(.006, .02, aaR), rel = mix(.15, .22, farK) * uRelief;      // small on screen the relief is cut deeper: the folds carry at the hall's distance      // v11 eye5 iris:
    // a SECOND, slower warp (w2) and the BIG SECTORS (lobe: two or three a turn, -.5 .. .5): where it is high the gold runs far out, where it is low teal and violet cut deep into the gold: a lopsided collarette (pass 2: three clean rings from the back rows)      // v11 eye5 iris p3:
    float w2 = fbm2(q * 1.6 + vec2(9.1, 4.3 - t * .012)) - .5, lobe = .6 * pn(vec2((th + .5) * 3. + .37 * uSeed, 2.), 3.) + .4 * pn(vec2((th + .5) * 2. + 5.1, 4.), 2.) - .5;      // v11 eye5 iris p3:
    float bunA = pn(vec2((th + .5 + (.02 * s + .025 * s * s) * calm) * 26. + wq.y * .8, s * 1.7 + 3. + t * .008), 26.), bunB = pn(vec2((th + .5 - (.015 * s + .008 * s * s) * calm) * 17. + 1.3 * w2, s * 1.3 + 8. - t * .006), 17.);      // v11 eye5 iris p3:
    float thin = 1. - .25 * sst(.50, .95, s), wvA = pn(vec2((th + .5) * 11., s * 5. + 1.), 11.) - .5, wvB = pn(vec2((th + .5) * 7., s * 6. + 4.), 7.) - .5, tA = 6.2831853 * rn * (.02 + .05 * s) * calm / (1. - rpE), tB = -6.2831853 * rn * (.015 + .016 * s) * calm / (1. - rpE), circ = 6.2831853 * max(rn, .05);      // v11 eye5 iris p3:
    float dT = .12 * uDepth, dR = .05 * uDepth, dH = .06 * uDepth, offT = .8 * w2 + .25 * wq.y, klS = lod(aaR / circ * 190. * 1.5), klR = lod(aaR / circ * 200. * 1.6), tipk;      // v11 eye5 iris p3:
    vec3 fA = strands(q, rpE, 1.2 * (bunA - .5) + 1.5 * w2 + 1.1 * wvA, 190., .0027 * sst(.10, .42, bunA) * thin, aaR, klS, 1., vec3(.50, .30, .75), vec2(.02, .025), calm, t);      // v11 eye5 iris p3:
    vec3 fB = strands(q + vs * (.02 * uDepth / A), rpE, 1.6 * (bunB - .5) - 1.0 * wq.y + 1.1 * wvB, 140., .0021 * sst(.22, .58, bunB) * thin, aaR, klS, 5., vec3(.40, .25, .70), vec2(-.015, -.008), calm, t);      // (look 2: more strands, wavier, B's lean shallower: at 48 degrees they were needles thrown across)      // v11 eye5 iris p3:
    vec3 fH = fanHairs(q + vs * (dH / A), rpE, offT, aaR, calm, t), fT = trunkAt(q - vs * (dT / A), rpE, offT, aaR, calm, t), fTs = trunkAt(q + L * (dT * .9 / A), rpE, offT, aaR, calm, t);      // v11 eye5 iris p3:
    vec3 fR = rays(q - vs * (dR / A), rpE, wq.x, aaR, klR, tipk);      // v11 eye5 iris p3:
    float SA = fA.x, SB = .9 * fB.x, SH = .70 * fH.x, ST = fT.x, SR = fR.x, shT = 1. - .55 * fTs.x * (1. - .5 * wr);      // (shT: the trunks' shadow on everything under them: it is what tells the eye they stand above)      // v11 eye5 iris p3:
    vec3 nb = vec3(-hx * rel, -hy * rel, e) / e, L3 = normalize(vec3(uKeyG.xy * .8, max(uKeyG.z, .25) + .45)), F3 = normalize(vec3(uFillG.xy, max(uFillG.z, .2) + .5)), H3 = normalize(L3 + vec3(0., 0., 1.));      // v11 eye5 iris:
    float ao = .35 + .65 * sst(-.02, .28, h), val = .50 + .70 * c1;      // the folds carry the threads into light and out of it      // v11 eye5 iris:
    float gk0 = clamp(1.6 * exp(-x * (3.0 + 4.0 * (wq.x + .5)) * exp(-1.7 * lobe)), 0., 1.) * (1. - .35 * wr), mb = .5 + .5 * sin(6.2831853 * (wq.y * 3. + wq.x * 1.2)), zx0 = x + .80 * wq.y + .22 * (mb - .5) - .50 * lobe;      // v11 eye5 iris p3:
    vec2 lA = shade(nb, normalize(tg + tA * rh), fA.y * SA, L3, F3, H3), lB = shade(nb, normalize(tg + tB * rh), fB.y * SB, L3, F3, H3), lH = shade(nb, tg, fH.y * SH, L3, F3, H3), lT = shade(nb, tg, fT.y * ST, L3, F3, H3), lR = shade(nb, tg, fR.y * SR, L3, F3, H3);      // v11 eye5 iris p3:
    vec3 kA = tint(fA.z, 0., 0., gk0, zx0, mb, x, wr, pale), kB = tint(fB.z, 0., 0., gk0, zx0, mb, x, wr, pale), kH = tint(fH.z, 0., 0., gk0, zx0, mb, x, wr, pale), kT = tint(.30 + .62 * fT.z, 0., 0., gk0, zx0, mb, x, wr, pale), kR = tint(fR.z, 1., tipk, gk0, zx0, mb, x, wr, pale), fc = kA;      // v11 eye5 iris p3:
    // from the deepest up: the fans' hairs, family B, family A (a knot of light where A crosses B), the trunks' shadow over all three, the rays, the trunks      // v11 eye5 iris p3:
    vec3 cs = lit(kH, fH.y, lH, ao * val * .80, pale) * SH; cs = mix(cs, lit(kB, fB.y, lB, ao * val * .86, pale), SB);      // v11 eye5 iris p3:
    cs = mix(cs, lit(kA, fA.y, lA, ao * val * .94, pale), SA) + mix(kA, pale, .35) * (SA * SB * .30 * lA.x); cs *= shT;      // v11 eye5 iris p3:
    cs = mix(cs, lit(kR, fR.y, lR, (.60 + .40 * ao) * .95, pale), SR); cs = mix(cs, lit(kT * 1.12, fT.y, lT, .55 + .45 * ao, pale), ST);      // v11 eye5 iris p3:
    float S = 1. - (1. - SH) * (1. - SB) * (1. - SA) * (1. - SR) * (1. - ST);      // v11 eye5 iris p3:
// v11 eye5 iris: crypts: a few cells of the stroma are pits, open on the dark over the bed. Each has a bevel, a wall that comes into view with the slant of the look (zz), a floor that lies
// v11 eye5 iris: in the shadow of the wall on the key's side; strong strands bridge them. (pass 2: half as many, half the colour: they were flat candy lozenges)
    float kz = sst(.16, .30, x) * (1. - sst(.62, .84, x)) * lod(aaR * 34. * .35);      // v11 eye5 iris p3:
    vec4 cc = cellp(vec2((th + .5 + .06 * x) * 34. + 1.2 * wq.x, x * 3.6 + 1.5 * wq.y + 7.), 34.); vec2 dout = normalize(cc.x * .185 * rn * tg + cc.y * .25 * rh + 1e-5);      // v11 eye5 iris:
    float pk = step(cc.w, .34 * wr) * kz * (1. - .9 * max(SA, ST)), ks = dot(dout, L), zz = cc.z - .55 * dot(dout, vs);      // v11 eye5 iris p3:
    float open = pk * sst(.10, .16, cc.z), flo = open * sst(.10, .17, zz), wallv = open - flo, bev = pk * sst(.02, .10, cc.z) * (1. - sst(.10, .17, cc.z));      // v11 eye5 iris:
    cs *= 1. - bev * (.25 + .65 * sst(-.2, .7, ks));      // the bevel on the key's side turns away from it      // v11 eye5 iris:
    cs += mix(fc, pale, .35) * (bev * sst(.1, .9, -ks) * .22);      // the far bevel catches it      // v11 eye5 iris:
    // the bed, far deeper along the ray (.50, held to .30 of slide): the marble, its own light, breathing; seen between the threads at half its light, open in the pits      // v11 eye5 iris p3:
    vec2 sb = vs * (.50 * uDepth); sb *= min(1., .30 / max(length(sb), 1e-4)); vec3 cb = bed(q + sb / A, x - .5 * lobe, t, aaR, wr, pale) * (uBed * (1.10 + .30 * sin(t * .23 + 5. * wq.y)));      // v11 eye5 iris p3:
    vec3 gap = cb * (.44 * shT * (1. - .45 * c1) * (.30 + .70 * sst(0., .20, x))) + uI1 * (.010 + .045 * gk0 * (1. - wr));      // between the threads: the marble; at the pupil a dark amber floor      // v11 eye5 iris p3:
    vec3 flc = cb * (.62 * (1. - .7 * wr) * sst(.10, .34, cc.z) * (1. - .85 * sst(.36, .14, cc.z) * sst(-.3, .5, ks)));      // the pit's floor, in the shadow of its wall on the key's side; in wrath a dark pit      // v11 eye5 iris p3:
    vec3 wlc = mix(fc, uI1 * .5, wr) * (.04 + .50 * sst(-.1, .8, -ks)) * (.5 + .5 * c1);      // the wall seen in a slanted pit: lit if it faces the key      // v11 eye5 iris:
    vec3 ci = gap * (1. - S) + cs; ci = ci * (1. - open) + flc * flo + wlc * wallv;      // v11 eye5 iris:
    { float d2 = dot(cc.xy, cc.xy), pu = .40 + .60 * sin(t * 2.6 + cc.w * 40.); ci += (mix(uI0, vec3(1., .85, .55), .5) * (1.9 * exp(-d2 / .0009) * pu) + uI1 * (.30 * exp(-d2 / .022))) * (open * wr); }      // wrath: in each dark pit one small sharp pulsing core in a red halo (pass 2: soft orange lozenges)      // v11 eye5 iris p3:
    ci *= .62 + .55 * cres + uCaus * .22 * sst(.45, .85, wq.y + .5 + .25 * sin(t * .21 + 9. * wq.x)) * (1. - wr);      // the cornea gathers the key into a pool opposite it; the caustic is a soft patch (pass 2: it was a ridge of a noise: a drawn contour line)      // v11 eye5 iris:
// v11 eye5 iris: the pupil's lip: a rounded rim (its slope into the pupil falls away from the light), on it a ruff: beads of uneven size, spacing and height, some run together into a ragged frill, dimmer than the strands; a dark groove behind it
    { float xl = clamp(x / (.055 + .03 * (cz - .27)), 0., 1.), nl = -dot(rh, L) * cos(3.14159 * xl), kb = lod(aaR * 64. * .30);      // v11 eye5 iris:
      float ub = th * 64. + 5. * pn(vec2(th * 16. + 2., 1.), 16.) + 2. * wq.x, bsz = pn(vec2(th * 23., 5.), 23.), sc2 = .5 + .5 * cos(6.2831853 * ub);      // v11 eye5 iris:
      float bead = mix(pow(sc2, mix(1.2, 6., bsz)), .50 + .35 * bsz, sst(.52, .80, pn(vec2(th * 11. + 7., 2.), 11.))); bead = mix(.35, bead, kb);      // v11 eye5 iris:
      float rim = sin(3.14159 * xl) * sst(0., .006, x), xb = .022 + .022 * bsz;      // v11 eye5 iris:
      ci *= 1. - .55 * exp(-pow((x - .085) / .020, 2.));      // v11 eye5 iris:
      ci = ci * (1. - .7 * rim) + mix(uI1 * .30, mix(uI1, uI0, .5), clamp(.3 + .7 * nl, 0., 1.)) * (rim * (.03 + .55 * clamp(.30 + .70 * nl, 0., 1.)) * (.08 + .55 * max(SR, SA) + .75 * exp(-pow((x - xb) / .016, 2.)) * bead * (.4 + 1.2 * bsz) * sst(.30, .62, bsz + .3 * (wq.x + .5))) * .66 * (1. - .7 * wr)); }      // (pass 3: the beads stand in clumps, with bare lip between)      // v11 eye5 iris p3:
    { float mx = max(ci.r, max(ci.g, ci.b)); ci *= 1. / (1. + .22 * mx * mx); }      // the gold's peak is held under white (over 1 it bloomed into the cream veil)      // v11 eye5 iris:
    // wrath: THE RING. Its width and its heat vary round the circle and drift: white-hot arcs that bloom into the iris, dull red arcs a third as wide; the roots of the threads glow out of it; its soft edge      // v11 eye5 iris p3:
    // widens with the pupil's speed (uRpV: at the red's arrival eight sub-frames drew eight thin rings). (pass 2: a cream outline of one width)      // v11 eye5 iris p3:
    { float hn = pn(vec2((th + .5) * 5. + 2., 3. + t * .12), 5.), hn2 = pn(vec2((th + .5) * 13. - t * .05 + 1.3, 6.), 13.), heat = sst(.28, .74, .62 * hn + .38 * hn2), bl = uRpV / max(1. - rpE, .2), wd = .006 + .034 * heat * heat + 2. * bl;      // v11 eye5 iris p3:
      float ring = sst(.002, .010 + 2. * bl, x) * exp(-max(x - .010, 0.) / wd) / (1. + 30. * bl);      // v11 eye5 iris p3:
      ci += mix(mix(uI1, uI0, .55), vec3(1., .90, .68), heat * heat) * (ring * wr * (.50 + 1.9 * heat) * (.60 + .40 * c1)) + mix(uI0, vec3(1., .85, .6), .3 * heat) * (S * exp(-x / .11) * wr * .75 * (.35 + .65 * heat)); }      // v11 eye5 iris p3:
    ci = max(mix(vec3(dot(ci, vec3(.3, .5, .2))), ci, 1.3), 0.);      // deep colour, not pastel      // v11 eye5 iris:
    ci *= 1. - .8 * sst(.84, 1., x);      // v11 eye5 iris:
    { float xf = x - .5 * lobe; ci += uFar * sst(.006, .03, aaR) * (uI0 * (exp(-x * 5. * exp(-1.7 * lobe)) * .30) + uI1 * (wr * .50 * exp(-x * 2.2)) + (uI2 * (.34 * sst(.18, .40, xf) * (1. - sst(.55, .80, xf))) + uI3 * (.36 * sst(.55, .80, xf))) * (1. - wr)); }      // small in frame the zones are raised, in the same lopsided sectors (pass 2: a function of the radius alone: a bullseye)      // v11 eye5 iris p3:
    c += ci * (1.18 * mix(1., .9, uWrath) * uStorm * (1. - pm) * inI); }      // v11 eye5 iris:
  if (pm > 0.) {      // the well      // v11 eye5 iris p3:
    // THE WELL (pass 3; pass 2: a flat black disc with dots and comet dashes). The funnel's wall falls away in four ragged TERRACES of thread-ends, each dimmer and deeper in colour than the one above      // v11 eye5 iris p3:
    // (gold, amber, umber, a breath of the deep colour, black), each lit at its upper lip and falling into its own shade, brighter on the side that faces the key: the eye reads a throat going down.      // v11 eye5 iris p3:
    vec3 wc = vec3(0.); float D = .85, dprev = 0., fprev = min(r - rpA, -1e-4), dh = -1.; vec2 xh = hq;      // v11 eye5 iris p3:
    for (int i = 1; i <= 10; i++) { float d = D * pow(float(i) / 10., 1.6); vec2 xy = hq + T.xy * (d / -T.z); float fv = length(xy) - rpA * (.30 + .70 * exp(-d * 7.));      // v11 eye5 iris p3:
      if (fv > 0.) { dh = mix(dprev, d, fprev / (fprev - fv)); xh = hq + T.xy * (dh / -T.z); break; } dprev = d; fprev = fv; }      // v11 eye5 iris p3:
    float dEnd = dh < 0. ? D : dh, nearK = 1. - sst(.003, .010, aaR);      // (what is in the throat is for the close shots: from the hall the pupil stays a black hole)      // v11 eye5 iris p3:
    if (dh >= 0.) { float tw = atan(xh.y, xh.x) / 6.2831853 + .5, wl = .5 + .5 * dot(normalize(xh + vec2(1e-5)), -L);      // v11 eye5 iris p3:
      float g = 4.2 * pow(dh / .42, .62) + .55 * (pn(vec2(tw * 7. + 2., 1. + t * .02), 7.) - .5) + .28 * (pn(vec2(tw * 23., 4.), 23.) - .5), gi = floor(max(g, 0.)), gp = g - gi;      // v11 eye5 iris p3:
      float ends = pn(vec2(tw * 150. + gi * 13., gi * 3. + 1.), 150.), streak = mix(.55, .22 + 1.0 * ends * ends, lod(aaR / max(rpE, .1) * 150. / 6.2831853 * 1.5));      // v11 eye5 iris p3:
      vec3 rc = gi < .5 ? mix(uI1, uI0, .60) : gi < 1.5 ? mix(uI1, uI0, .22) : gi < 2.5 ? uI1 * vec3(.55, .40, .40) : mix(uI2, uI1, .3 + .7 * wr) * .7;      // v11 eye5 iris p3:
      wc = rc * ((.15 + .85 * exp(-gp * 2.2) * sst(0., .20, gp)) * exp(-gi * 1.0) * streak * (.10 + .90 * wl * wl) * .45 * (1. - sst(3.7, 4.7, g)) * mix(.08, 1., nearK) * uWell); }      // (look 3: at the board's distance the first terrace was a brown ring inside the pupil: from there and further the pupil is a black hole)      // v11 eye5 iris p3:
    if (dEnd >= D) {      // at the very bottom: ONE dim slow form (a body with a pale membrane's edge, folding on itself, never still), that answers the lock (pass 2: a fringe of comet dashes and a dot of light)      // v11 eye5 iris p3:
      vec2 e2 = (hq + T.xy * (D / -T.z)) / (rpA * .30), wv = e2 * 1.3 + .9 * vec2(sin(t * .11), cos(t * .09)); float b = fbm2(wv + vec2(t * .04, -t * .03) + 2. * fbm2(wv * .7 + 3. - t * .02));      // v11 eye5 iris p3:
      wc += (mix(uI3, uI1, wr) * (sst(.42, .70, b) * .13) + mix(uI2, uI0, wr) * (exp(-(b - .56) * (b - .56) / .002) * .11)) * (exp(-dot(e2, e2) / .55) * uLife * uWell * nearK * (.6 + .3 * sin(t * .7) + .8 * uLock)); }      // v11 eye5 iris p3:
    c += wc * pm; }      // v11 eye5 iris p3:
  if (inI > 0.) { float z1 = ZI + .05, z2 = ZI + .14, z3 = ZI + .24, a1 = t * .022, a2 = -t * .035, a3 = t * .05; vec3 m = vec3(0.);      // SPECKS AT THREE DEPTHS, SIZE AND FOCUS BY DEPTH (pass 3): just over the iris small sharp points; half way up larger and a little soft; under the cornea a few large dim discs far out of focus. Each layer is carried round at its own pace and slides at its own rate as the eye turns      // v11 eye5 iris p3:
    if (P.z > z1) m += mix(uI0, pale, .45) * (.95 * motes(mat2(cos(a1), sin(a1), -sin(a1), cos(a1)) * (P.xy + T.xy * ((z1 - P.z) / T.z)), t, 3., .05, .016, 0.));      // v11 eye5 iris p3:
    if (P.z > z2) m += pale * (.42 * motes(mat2(cos(a2), sin(a2), -sin(a2), cos(a2)) * (P.xy + T.xy * ((z2 - P.z) / T.z)), t * .8, 17., .085, .030, .02));      // v11 eye5 iris p3:
    if (P.z > z3) m += mix(uI2, pale, .5) * (.11 * motes(mat2(cos(a3), sin(a3), -sin(a3), cos(a3)) * (P.xy + T.xy * ((z3 - P.z) / T.z)), t * .6, 29., .16, .070, .10));      // v11 eye5 iris p3:
    c += m * (uMotes * (.22 + .8 * cres) * lod(aaR * 14.) * (1. - .7 * wr) * (1. - .85 * pm));      // (pass 2: in wrath the look strobes and every speck stood twice: they are nearly put out) (pass 3: none over the pupil: white dots on black were a star-field sticker)      // v11 eye5 iris p3:
    c += mix(uI2, uCA, .5) * (clamp((P.z - zi) / (-T.z), 0., .6) * .045 * (.5 + 2. * (sw.x / max(uSwell, .01) * 10. + .5)) * .5 * (1. - pm) * uMotes); }      // (hybrid) lit haze in the water the ray crosses      // v11 eye5 iris p3:
  // under the lids: their shadow on the globe
  c *= max(sh, .08);
  // v11 eye5 holo p2: THE WET SURFACE, AGAIN (the critics: "no wet highlight ... flat pale rectangles that sit on the iris like stickers", "a barcode"). The row of slits is
  //   off the cornea altogether (the globe beside the iris keeps it, faint: SCLERA); nothing of it lies in the pupil. The cornea carries ONE thing: a tall window of the hall      // v11 eye5 holo p2:
  //   (an arched light with one transom), where the key is mirrored towards the lens: a core that burns out, a sharp edge, bowed by the dome because it is laid out in the      // v11 eye5 holo p2:
  //   mirrored directions and not on the surface, trembling with the tear film's swell, cut by the lid's shadow. It is fixed in the hall: the iris turns UNDER it.      // v11 eye5 holo p2:
  { vec3 hot5 = mix(uCB, vec3(1.), .62 - .42 * uWrath);      // v11 eye5 holo p2:
    // v11 eye5 holo p3: THE WINDOW STANDS IN THE ROOM. Mirrored in the cornea's own sphere (radius .80 about a centre .255 up the gaze) its image travelled with the gaze, a third as fast as
    //   the iris: at every look it sat on the pupil's upper rim, "painted on the iris". It is mirrored now in a sphere about a point (stay) of the way back to the globe's own
    //   centre, which the turning does not move: the image keeps its place before the lens and the iris slides under it; a quarter of the cornea's true bow is left in it.
    //   It is light with a fall-off (win5): the threads read through its foot. A second, dim image (the lens under the cornea): smaller, upside down, across the pupil.
    float rip = vn(P.xy * 9. + vec2(t * .21, -t * .17)) - .5, core5, core6; vec3 Nv = normalize(P - vec3(0., 0., ${f(CZ)} * (1. - uStay5)) + vec3(sw * .45 + .012 * rip, 0.)), Rb = uG2B * reflect(Vd, Nv);      // v11 eye5 holo p3:
    float win = win5(Rb, P.xy, t, 1.3, core5), win2 = uSecond5 > 0. ? win5(uG2B * reflect(Vd, normalize(vec3(-Nv.xy * 1.9, Nv.z))), P.xy, t, 1.5, core6) * uSecond5 : 0.;      // v11 eye5 holo p3:
    vec3 e2 = Rb - K2; float d2 = dot(e2, e2), g2 = exp(-d2 / .00016) + .05 * exp(-d2 / .004);      // the one hot point (round 4's), smaller      // v11 eye5 holo p2:
    float cut = sst(-.012, .03, li.x) * sst(-.012, .03, li.y), small5 = sst(.006, .02, aaR);      // the lid cuts the highlight; small in frame it is the eye's one glint      // v11 eye5 holo p2:
    c += hot5 * (uGlint * cut * ((win * .90 + core5 * 2.0) * uSpec5 * mix(1., 8. /* v11 eye5 integ p3: (6.2: from the seats, film 2241.5, the wet glint was not there at all; pass 2 had it) */, small5) /* (look 4: 1.25 -> .90 close, the same from the seats: at 4K its head was still one flat white) */ + g2 * 2.0 * (1. - .7 * small5)) * (1. - .45 * uWrath) + uGlint * meniscus(li, t) * (1. - .3 * uWrath))      // v11 eye5 holo p3:
      + mix(hot5, uI2, .45) * (uGlint * cut * win2 * .22 * uSpec5 * (1. - .6 * uWrath));      // v11 eye5 holo p3:
    // v11 eye5 holo: the lens's back face is a hollow mirror: the same hall again, small, upside down, far down in the pupil (v11 eye5 holo p2: OFF by default, p4: the critics' barcode in the throat)
    if (pm > 0. && uP45 > 0.) { float env4 = hall5s(uG2B * P * uR, uG2B * reflect(Vd, normalize(vec3(-N.xy * 2.1, N.z)))); c += mix(hot5, uI0, .35) * (min(env4 * .22, .25) * pm * uP45 * uGlint * sh * (1. - .75 * uWrath)); }      // v11 eye5 holo p2:
    // v11 eye5 holo p2: THE CORNEA'S BODY, OFF THE JEWEL. Its lit substance and its fresnel were a milky veil over the gold; over the iris disc they are a third and less
    //   (clear). No drawn line at the limbus and no hair of white at the silhouette (the eye sat inside two outlines): one soft fresnel brightening, in the state's colour.      // v11 eye5 holo p2:
    float f1 = 1. - ndv, f2 = f1 * f1, onI = max(inI, pm), off5 = 1. - uClear5 * .78 * onI;      // v11 eye5 holo p2:
    float pol5 = acos(clamp(N.z, -1., 1.)), path5 = min(.055 / max(ndv, .11), .5), key3 = .35 + .65 * clamp(.5 + .5 * dot(N, uKeyG), 0., 1.);
    c += mix(uCA, uCC, .45) * (path5 * .22 * key3 * (.75 + .5 * vn(P.xy * 23. + vec2(t * .04, 0.))) * uThick5 * (.3 + .7 * sh) * off5 * (1. - .6 * uWrath));      // v11 eye5 holo p2:
    c -= c * (.30 * exp(-pow((pol5 - .790) / .060, 2.)) * uThick5 * (.3 + .7 * sh) * (1. - onI));      // (the join's shade, broad and soft; pass 1 drew it with a pale line beside it)      // v11 eye5 holo p2:
    c += (uCC * (f2 * f2 * f1 * .34) + uCD * (pow(f1, 8.) * .45)) * (uFringe5 * (.25 + .75 * sh) * (1. - .5 * uClear5 * onI)); }      // v11 eye5 holo p2:
  // v11 eye5 holo p2: THE DOME IS CLEAR WHERE NO IRIS LIES UNDER IT. Its whole cap put out what was behind it: turned, it slid over the globe as a dark glass with an edge
  //   ("a watch crystal"). Beyond the iris's rim the look goes through to the wet globe; the pupil and the iris keep their dense dark.      // v11 eye5 holo p2:
  float al = mix(uBack, .985, pm) * mix(.75, 1., sst(0., .35, ndv)) * mix(1., max(max(1. - sst(.93, 1.07, rn), pm), .45 * sst(.86, .66, acos(clamp(N.z, -1., 1.)))), uClear5);      // v11 eye5 holo p2:
  c *= under5 * (1. - .92 * shut5); al *= under5;      // v11 eye5 holo p3: (look 4: and what is left in the slit of a shut eye lies in the lids' dark: in g11_look's blink two orange ticks of the iris stood between the lids)
  gl_FragColor = vec4(c * (uGain * uLevel * holo5()), al); }`;      // v11 eye5 holo: (holo5 for holo)

// ---- v11 eye4 integ: THE MASS (flesh's body, drawn as light). Along a sheet (v = 0 at the lid's edge .. 1 at its far end; s = +1 the upper sheet, -1 the lower) at
//   longitude psi: the point, how far it is from the edge (d), its latitude, its thickness there
const LID_COMMON = /* glsl */`
float bulge(float cg) { return cg > .7 ? max(${f(CZ)} * cg + sqrt(max(${f(CR * CR)} - ${f(CZ * CZ)} * (1. - cg * cg), 0.)) - 1., 0.) : 0.; }
vec3 lidPos(float psi, float v, float s, out float d, out float beta, out float th) {
  vec2 e = lidEdges(psi); float e0 = s > 0. ? e.x : e.y; beta = mix(e0, s > 0. ? 1.20 : -1.10, v * (.28 + .72 * v)); d = abs(beta - e0);
  vec3 dir = vec3(sin(psi) * cos(beta), sin(beta), cos(psi) * cos(beta));
  float lat = sst(1.9, 1.0, abs(psi)), out1 = sst(PC - .14, PC + .02, abs(psi)) /* v11 eye5 holo p3: (was PC - .04, PC + .32: out to a third of a radian beyond each corner the two sheets met in a GROOVE, thickness .004 at their edges: the dark blade with a blue fleck at each canthus. The margin has its whole thickness from just inside the corner outwards: one closed surface) */;               // beyond the corners the two sheets close into one shallow crease
  th = .004 + mix(.046 * (.80 + .40 * n3(dir * 5. + 3.)) * sst(0., .020 + .012 * sin(psi * 23.), d), .050, out1) + .045 * sst(.04, .5, d);          // the lid's margin: it has thickness
  float lump = n3(dir * 2.3 + uSeed), dd = d + .07 * (lump - .5) + .022 * sin(psi * 4.3 + 1. + 2. * s);                        // no fold of it is a clean arc
  float roll = sin(dd * 17. + 5. * lump + (s > 0. ? 0. : 2.)) * sst(.26, .44, d) * sst(1.15, .7, d);      // heavy rolls of skin that follow the lid, further out
  float fold = (sin(dd * 46. + 7. * lump + 2.2 * sin(psi * 2.3 + s)) * .6 + sin(dd * 29. - 4. * lump + 1.7) * .4) * sst(.035, .12, d) * sst(.75, .40, d);      // broad folds along the lid (soft: they are geometry)
  roll *= uRoll5; fold *= uRoll5;      // v11 eye5 holo p2: (folded cloth, lit: "a drawing of an eye". The brow, the crease and the bag stay: broad forms)
  if (s > 0.) th += lat * (-.050 * exp(-pow((dd - .22) / .060, 2.)) + .30 * exp(-pow((dd - .50) / .21, 2.)) + .030 * roll + .020 * fold);      // the crease over the lid, the brow that overhangs it, its rolls
  else th += lat * (.055 * exp(-pow((dd - .17) / .10, 2.)) - .034 * exp(-pow((dd - .36) / .07, 2.)) + .16 * exp(-pow((dd - .62) / .25, 2.)) + .024 * roll + .018 * fold);      // the bag, its groove, the cheek
  th += .16 * sst(.80, 1.40, abs(psi)) * exp(-pow((beta - TILT * psi) / .72, 2.)) * (psi > 0. ? 1. : .8);      // the mass is wider than it is tall: heavy lobes beyond the corners
  th += (.075 * (lump - .5) * sst(.06, .35, d) + .016 * (n3(dir * 6.3 + 7.) - .5) * sst(.05, .25, d)) * mix(.45, 1., uRoll5);      // v11 eye5 holo p2: (x the roll)      // it is old: nothing of it is even
  vec3 P = dir * (1. + bulge(dot(dir, uGzL))) + normalize(dir * vec3(1.7, 1., .75)) * (th * uMass);
  float g = sst(1.12, 1.9, acos(clamp(dir.z, -1., 1.))) + .5 * sst(.25, .9, d) * sst(.6, 1.2, abs(beta));                                         // away from the opening the skin leaves the globe: it spreads out as the face of something far larger
  P.xy *= 1. + g * vec2(1.25, .22); P.z -= g * .25; return P; }
`;
const LID_VERT = /* glsl */`
uniform float uTime, uSeed, uLU, uLL, uMass; uniform vec3 uGzL, uKeyL, uLowL;
uniform float uRoll5;      // v11 eye5 holo p2: what is left of the rolls, folds and small lumps of skin in the mass's geometry (1 = round 4's)
varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL, vN; varying vec4 vPar, vBk;
const float PC = 1.04, TILT = .07;
float sst(float a, float b, float x) { float t = clamp((x - a) / (b - a), 0., 1.); return t * t * (3. - 2. * t); }
float h31(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) { vec3 i = floor(p), q = fract(p); q = q * q * (3. - 2. * q);
  return mix(mix(mix(h31(i), h31(i + vec3(1., 0., 0.)), q.x), mix(h31(i + vec3(0., 1., 0.)), h31(i + vec3(1., 1., 0.)), q.x), q.y),
             mix(mix(h31(i + vec3(0., 0., 1.)), h31(i + vec3(1., 0., 1.)), q.x), mix(h31(i + vec3(0., 1., 1.)), h31(i + vec3(1., 1., 1.)), q.x), q.y), q.z); }
vec2 lidEdges(float psi) { float x = clamp(psi / PC, -1., 1.), k0 = max(1. - x * x, 1e-5), k = k0 * k0 / (k0 + .05), c = TILT * psi; return vec2(c + uLU * pow(k, .58) * (1. + .10 * x), c - uLL * pow(k, .80)); }
${LID_COMMON}
void main() { float psi = position.x * 1.70, v = position.y, s = position.z, d, beta, d1, b1, th, t1; const float E = .004;
  vec3 p = lidPos(psi, v, s, d, beta, th), pa = lidPos(psi + E, v, s, d1, b1, t1), pb = lidPos(psi, v + E, s, d1, b1, t1);
  vec3 Tu = (pa - p) / E, Tv = (pb - p) / max(d1 - d, 1e-5), nn = normalize(cross(Tu, Tv)), cu = cross(Tv, nn), cv = cross(nn, Tu); float det = dot(Tu, cu); det = abs(det) < 1e-6 ? 1e-6 : det;
  vN = nn * s; vPar = vec4(psi, d, s, beta); vBk = vec4(dot(cu, uKeyL), dot(cv, uKeyL), dot(cu, uLowL), dot(cv, uLowL)) / det;      // (cost) how the key and the emitter's light lie along the sheet: a crease's slope times this is its shading, with no derivative in the fragment
  vUv = vec2(th, 0.); vL = p; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vWN = normalize(mat3(modelMatrix) * vN);
  vCamL = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

const LID = /* glsl */`uniform float uDense, uSpots, uGlint, uFold, uRim; uniform vec3 uKeyL, uLowL; varying vec3 vN; varying vec4 vPar, vBk;
uniform vec3 uI0, uI2; uniform float uForm5, uThin5;      // v11 eye5 holo:
uniform float uBreath5;      // v11 eye5 holo p2: 0..1: the lids' own tightening in wrath (their edge burns as they close)
uniform float uLU, uLL, uCover5, uScan5b; uniform vec3 uI1;      // v11 eye5 holo p3:
${NZ}
const float PC = 1.04;
// the skin's creases: broad ones that follow the lid, finer ones across them (1 = in a crease)
// value noise with its slope (one reading gives the height AND where it leans: the creases bend the light exactly, nothing is shaded in blocks)
vec3 vnd(vec2 p) { vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f), du = 6. * f * (1. - f); float a = h21(i), b = h21(i + vec2(1., 0.)), c = h21(i + vec2(0., 1.)), d = h21(i + vec2(1., 1.)), k1 = b - a, k2 = c - a, k4 = a - b - c + d;
  return vec3(a + k1 * u.x + k2 * u.y + k4 * u.x * u.y, du * vec2(k1 + k4 * u.y, k2 + k4 * u.x)); }
// the broad creases: .x = 1 in a crease, .yz = its slope along (psi, d)
vec3 skinH(vec2 uv, float w) { vec3 n = vnd(vec2(uv.x * 5.2 + 11. + 1.6 * w, uv.y * 19. + 2.6 * w)); float a = 1. - abs(2. * n.x - 1.), k = -4. * a * sign(2. * n.x - 1.); return vec3(a * a, k * n.y * 5.2, k * n.z * 19.); }
float skinF(vec2 uv, float w) { return ridge(vn(vec2(uv.x * 13. + 3., uv.y * 52. + 3. * w)), 2.); }
float spot(vec2 d, float rad, float aa) { float l = length(d); return (1. - sst(rad, rad + aa + .002, l)) * min(1., rad / aa) + .22 * exp(-l * l / (rad * rad * 9.)); }
void main() {
  float psi = vPar.x, d = vPar.y, s = vPar.z, t = uTime, wr = clamp(uWrath, 0., 1.);
  // where it is gone there is nothing to shade: its light falls off away from the eye and the mass goes into the dark before it ends (no outline); at its outskirts it
  // breaks up into the projection's lines
  float n0 = vn(vL.xy * 1.15 + uSeed), ee = pow(abs(vL.x) / ${f(EX)}, 2.4) + pow(abs(vL.y) / (vL.y > 0. ? ${f(EYU)} : ${f(EYL)}), 2.4) + .42 * (n0 - .5), m = sst(1.05, .40, ee) * sst(1.65, 1.15, abs(psi));
  // v11 eye5 holo: (its outskirts broke up into bands and bars, ln and a sine of the noise: blocks in the close shots. Now the form thins out smoothly, unevenly, as light does)
  float ln = 1., vis = sst(0., 1., clamp(m * 2.2 - (1. - m) * mix(ln * .12 + 1.2 * (.5 + .5 * sin(n0 * 19. + vL.x * 2.3)), .30 + .75 * n0, uForm5), 0., 1.)) * wordClear();
  float fall = mix(.05, 1., pow(sst(1.0, .02, ee), 1.5)) * sst(1.55, 1.0, abs(psi)) * (s > 0. ? sst(1.18, .92, vPar.w) : sst(-1.08, -.84, vPar.w));      // (the sheets' own ends lie in the dark too: seen from the side they end in nothing, not in an edge)
  if (vis < .05 || fall < .075) discard;      // (where it has no light left it puts nothing out either: a hologram throws no shadow)
  vec3 V = normalize(vCamL - vL), N0 = normalize(vN), N = N0; float px = max(length(fwidth(vL)), 1e-5);
  fall *= mix(1., mix(sst(.04, .45, dot(N0, V)), 1., .62 * uForm5), sst(.8, 1.2, abs(psi)));      // v11 eye5 holo p2: (as light, that fade to nothing drew a dark seam out from each corner)      // beyond the corners the sheet fades before it turns away (its silhouette there was a row of teeth)
  vec3 c; float al;      // v11 eye5 holo p2:
  // v11 eye5 holo p2: THE LIDS ARE LIGHT (the critics: "matte blue-grey folded cloth or clay ... lit like an opaque object in the hall"; "a rubber gasket with LEDs"). No
  //   diffuse term, no skin, no crease, no pore: a sheet of light gives most where the look runs ALONG it and next to nothing where it is seen square, so the brow, the      // v11 eye5 holo p2:
  //   crease and the bag draw themselves by their turning edges and the board reads through their faces. The lid's lip (it stood edge-on to the lens: a filled band with      // v11 eye5 holo p2:
  //   a line each side) gives nothing; the eye's own light soaks the margin from inside; ONE thin line of liquid lies on the globe (SCLERA / LENS meniscus), none here.      // v11 eye5 holo p2:
  if (uForm5 > .5) {      // v11 eye5 holo p2:
    float nv = max(dot(N0, V), 0.), f1 = 1. - nv, lip = mix(sst(.012, .115, d), 1., sst(PC - .16, PC + .06, abs(psi))), rimw = f1 * f1 * f1 * f1;      // v11 eye5 holo p2:
    float keyw = .50 + .50 * clamp(.5 + .5 * dot(N0, uKeyL), 0., 1.), w2 = .80 + .40 * vn(vL.xy * 2.3 + uSeed + vec2(t * .03, 0.));      // (the key only weights the rim; slow unevenness: it is a projection)      // v11 eye5 holo p2:
    // v11 eye5 holo p3: LIGHT AGAIN (the critics: "an opaque, matte olive-green band ... moulded silicone"; "a khaki setting"; in red "tan, flesh-coloured clay"). What was wrong: the eye's own
    //   teal and gold laid over the margin (olive, .6 of a radius wide); a rim term so broad (f^4) that every face was frosted; more alpha next to the opening and 2.3 x in wrath.
    //   Now: the faces give next to nothing; the turning edges are narrow and hot (f^9), violet at the silhouette; the lid's own edge is one thin line of the body's blue-cyan with
    //   dark between it and the globe; no gold, no teal, in calm no colour but the body's. It is clear where it is thin (the globe is seen going on under the lid) and dense only in
    //   the brow and the bag: the dark core. Close, it has the projection's lines and a few small lights in it. In wrath it is near black: ember in the crease and at the margin only.
    float calm5 = 1. - wr, thick5 = sst(.03, .30, vUv.x), f8 = rimw * rimw, cor5 = sst(PC + .02, PC - .25, abs(psi));      // v11 eye5 holo p3:
    vec3 body = mix(uCA, uCC, .30), edgeC = mix(uCC, uCB, .30);      // v11 eye5 holo p3:
    c = body * ((.004 + .010 * thick5) * lip * (1. - .9 * wr));      // v11 eye5 holo p3:
    c += (body * (rimw * .55) + mix(edgeC, body, wr) * (f8 * f1 * 3.0) + uCD * (pow(f1, 12.) * 1.3)) * (keyw * w2 * lip * uRim * (1. - .62 * wr));      // (look 2: in wrath the edges keep the state's deep colour, not its pale one: from the side the lids had gone and the globe stood bare)      // v11 eye5 holo p3:
    c += body * ((exp(-pow((d - .046) / .017, 2.)) * .25 + exp(-d * 9.) * sst(.02, .06, d) * .05) * calm5 * cor5 * (.75 + .25 * w2));      // the lid's edge: a line of its own light      // v11 eye5 holo p3:
    { float fl5 = .55 + .45 * sin(t * 2.3 + psi * 7. + 5. * n0), cre5 = (s > 0. ? exp(-pow((d - .22) / .035, 2.)) : exp(-pow((d - .36) / .04, 2.))) * sst(.25, .75, vn(vec2(psi * 6. + s, t * .2)));      // v11 eye5 holo p3:
      c += mix(uI1, uI0, .35) * ((cre5 * .16 + exp(-d * 18.) * sst(.004, .03, d) * (.14 + .50 * uBreath5) + exp(-pow((d - .046) / .014, 2.)) * .26 * (.6 + .4 * w2)) * wr * fl5 * cor5); }      // (look 3: + the lid's own line, as an ember: in wrath the opening had no edge at all, a soft red blob)      // wrath: ember in the crease, the lip burns as the lids tighten      // v11 eye5 holo p3:
    c += uCC * (.05 * sst(.15, -.8, vL.y) * calm5);                                                              // the emitter's light from beneath      // v11 eye5 holo p3:
    if (d > .07 && d < .95 && uSpots > 0.) { float aa = max(px, 1e-5) * 1.2; vec2 g3 = vec2(psi * 9., d * 22.); vec3 h3 = h23(floor(g3) + 41. + s);      // (look 2: radius .0012 -> .0030: under a pixel in every view they were nothing) small lights in the sheet, seen only close (pass 1's body was "dark, starry and see-through")      // v11 eye5 holo p3:
      c += mix(uCC, uCB, .3) * (step(h3.z, .20) * spot(vec2((fract(g3.x) - .25 - .5 * h3.x) / 9., (fract(g3.y) - .25 - .5 * h3.y) / 22.), .0030 + .0030 * h3.y * h3.y, aa) * (.15 + .85 * pow(.5 + .5 * sin(h3.x * 40. + t * .8), 4.)) * .9 * uSpots * (1. - .75 * wr) * sst(PC + .45, PC - .35, abs(psi))); }      // v11 eye5 holo p3:
    { float ph5 = vW.y * uScan * 6., k5 = lod(fwidth(ph5) / 6.2831853 * 1.6); c *= mix(1., .88 + .12 * sin(ph5 - t * 2.6), uScan5b * k5); }      // the projection's lines, a little deeper in the body than in the eye; their mean when finer than a pixel      // v11 eye5 holo p3:
    // what it puts out behind it: only where it is thick (brow, bag), nothing at its thin parts or its lip; the same in wrath as in calm      // v11 eye5 holo p3:
    al = uDense * 1.25 * vis * sst(.10, .55, fall) * mix(.30, 1., sst(.95, .15, ee)) * sst(.03, .30, vUv.x) * lip * (1. - .6 * rimw);      // v11 eye5 holo p3:
    // shut lids cover the eye: dense over the opening as they close (a blink from the side showed the iris through them), their line of light still on      // v11 eye5 holo p3:
    { float shut5 = uCover5 * (1. - sst(.14, .45, uLU + uLL)); al = max(al, shut5 * .85 * vis * sst(.36, .08, d) * cor5); }      // v11 eye5 holo p3:
  } else {      // v11 eye5 holo p2:
  vec2 uv = vec2(psi, d + (s > 0. ? 0. : 7.3)); float w = vn(uv * vec2(3., 6.) + uSeed), lit0 = vis * fall, fold = sst(.012, .07, d) * sst(.12, .26, lit0), val = 0.;
  vec2 bend = vec2(0.);
  if (lit0 > .12 && uFold > 0.) { float kf = lod(px * 52. * 1.2); if (kf > .01) {      // the creases (they fade before they can crawl; in the mass's dim outskirts nobody sees one)
      vec3 hh = skinH(uv, w); float lf = lod(px * 52. * 2.5); val = (.66 * hh.x + (lf > .01 ? .34 * skinF(uv, w) * lf : .12)) * kf; float k = .030 * uFold * fold * kf;
      bend = clamp(k * vec2(hh.y * vBk.x + hh.z * vBk.y, hh.y * vBk.z + hh.z * vBk.w), -.7, .7); } }
  float f0 = 1. - max(dot(N0, V), 0.);
  // lit softly: a key from up and to the left, the emitter's light from below; the valleys of the mass and the creases lie in shade
  float dif = pow(clamp((dot(N, uKeyL) + bend.x + .45) / 1.45, 0., 1.), 2.2), low = clamp((dot(N, uLowL) + bend.y + .2) / 1.2, 0., 1.);
  float cav = (1. - .78 * val * fold) * mix(.30, 1., sst(.03, .26, vUv.x)); if (s > 0.) cav *= 1. - .55 * exp(-pow((d - .23) / .08, 2.));
  float sp = pow(max(dot(N, normalize(uKeyL + V)), 0.), 40.);
  vec2 pg = uv * vec2(110., 150.); vec3 ph = h23(floor(pg)); float pore = lit0 < .12 || uForm5 > .5 ? 0. : step(ph.z, .55) * (1. - sst(.06 + .10 * ph.z, .24, length(fract(pg) - .2 - .6 * ph.xy))) * lod(px * 150. * 2.) * sst(.03, .08, d);      // pores: only close      // v11 eye5 holo: (none on a form of light)
  vec3 pale = mix(uCB, vec3(1.), .3), hot = mix(uCB, vec3(1.), .5), skin = mix(mix(uCA, uCD, .06 + .26 * w), vec3(dot(uCA, vec3(.3333))), .34) * .85;      // darker and greyer than a flat cobalt
  skin = mix(skin, uCB * .62, .40 * dif * (1. - val));      // the lit crests are paler
  // v11 eye5 holo: A FORM OF LIGHT, NOT A LIT SKIN. A sheet of light is brightest where the look runs along it (edge-on) and nearly clear where it is seen square; the key
  //   and the emitter's light from below still model the brow, the crease and the bag, at a third of their old weight; the eye's own light (teal, a breath of gold) soaks
  //   the margin from inside and dies away outwards.
  float nv5 = max(dot(N0, V), 0.), limb5 = min(.24 / max(nv5, .24), 1.); limb5 *= limb5;
  float lum5 = mix(.012 + 1.30 * dif + .60 * low * low, .010 + .46 * dif + .34 * low * low + .62 * limb5 * (.35 + .65 * dif), uForm5);
  c = skin * (lum5 * cav * (1. - .5 * pore) * mix(1., .10, wr)) + uCD * (.03 * (1. - dif) * cav) + pale * ((sp * .40 + .08 * dif * dif * dif) * cav * (1. - pore) * mix(1., .25, wr) * mix(1., .45, uForm5));      // v11 eye5 holo p2:
  c *= mix(1., .22 + .78 * sst(.004, .075, d), uForm5);      // (the lip of the lid turned edge-on to the lens and drew a pale line round the opening: it lies in the eye's own shade)
  c += (uI2 * .085 + uI0 * mix(.010, .040, wr) /* v11 eye5 integ p2: (.040 in calm too: gold over the lids' blue made the mass a dull OLIVE on the bench and in x_held_board, holo's own weak 2; the gold stays in wrath, where it is ember) */) * (exp(-d * 6.5) * cav * uForm5 * mix(1., .6, wr));
  c += mix(uCC, uCA, .4) * (.10 * sst(.05, .0, d) * mix(1., .3, wr));      // the lid's thin margin lets the eye's light through
  { vec3 hue5 = mix(uCA, uCC, .45); float l5 = dot(c, vec3(.3, .55, .15)); c = mix(c, hue5 * (l5 / max(dot(hue5, vec3(.3, .55, .15)), 1e-3)), .72 * uForm5 * (1. - wr)); }      // v11 eye5 integ p2: THE LIDS ARE THE STATE'S COLOUR IN CALM: the mass round the opening was a dull OLIVE on the bench and in x_held_board and h2_sit_high (holo's own weak 2): its light keeps its level and takes the body's blue-cyan
  // wrath: the creases fill with fire
  c += mix(uCA, uCC, .35) * (sst(.55, .95, val) * fold * wr * (.55 + .45 * sin(t * 3. + psi * 9. + d * 20.)) * .42);
  // the wet lip: the tear line where lid meets globe, broken into beads
  if (d < .05) { float g = d - .012, tear = exp(-g * g / .00006), bead = pow(vn(vec2(psi * 40., t * .25)), 4.); c += hot * (tear * uGlint * (mix(.03, .012, uForm5) + mix(.35, .14, uForm5) * dif * dif + 1.6 * bead * dif) * sst(PC + .05, PC - .2, abs(psi)) * mix(1., .4, wr)); }      // v11 eye5 holo: (the unbroken part of the line drew an outline round the opening: beads carry it now)
  // photophores (abyss): small lights along the margin and over the brow, pulsing in waves
  if (d < .40 && lit0 > .10 && uSpots > 0.) { float aa = max(px, 1e-5) * 1.2, sb = sst(PC + .25, PC - .35, abs(psi)), sp2 = 0.;
    float c1 = (psi / PC * .5 + .5) * 46., i1 = floor(c1); vec3 hp = h23(vec2(i1, 7. + s)); sp2 += step(hp.z, .62) * spot(vec2((fract(c1) - .3 - .4 * hp.x) / 46. * 2.08, d - .085 - .03 * hp.y), .0030 + .0035 * hp.x, aa) * (.15 + .85 * pow(.5 + .5 * sin(i1 * .42 - t * 1.5), 3.));
    vec2 g3 = vec2(psi * 5.5, d * 12.); vec3 h3 = h23(floor(g3) + 41. + s); sp2 += step(h3.z, .22) * sst(.16, .24, d) * spot(vec2((fract(g3.x) - .25 - .5 * h3.x) / 5.5, (fract(g3.y) - .25 - .5 * h3.y) / 12.), .0028 + .003 * h3.y, aa) * (.15 + .85 * pow(.5 + .5 * sin(h3.x * 40. + t * .8), 4.));
    c += mix(uCC, vec3(1.), .25) * (sp2 * 2.0 * uSpots * sb); }
  // it is light: its edges burn with a colour fringe (cyan inside, violet at the very edge); the emitter's light stands in the air under it
  c += (uCC * (pow(f0, 3.) * .55) + uCD * (pow(f0, 7.) * 1.3) + uCB * (sst(.86, .97, f0) * .35)) * (uRim * mix(sst(.0, .09, d), sst(.10, .30, d), uForm5));      // v11 eye5 holo: (the fringe is for silhouettes: on the lid's lip it drew the second pale line round the opening)
  c += uCC * (.04 * sst(.15, -.8, vL.y) * (.4 + .6 * ln));
  al = uDense * 2.47 * vis * mix(.30, 1., sst(.95, .15, ee)) * sst(.06, .30, fall) * (1. - .50 * pow(f0, 2.5));      // v11 eye5 holo p2:
  al *= mix(1., mix(.52, 1., sst(.035, .24, vUv.x)), uThin5);      // v11 eye5 holo: where the mass is thin it is nearly clear: the board and the vault read through it
  }      // v11 eye5 holo p2:
  gl_FragColor = vec4(c * (vis * fall * uGain * uLevel * holo5() * grainF()), al); }`;      // v11 eye5 holo: (holo5 for holo)

// v11 eye5 holo: THE DUST HAS DEPTH OF FIELD. The projection is sharp in the plane of the iris; a mote before or behind that plane is a soft disc (its size grows with
//   its distance from the plane, its light is spread over the disc), and where the iris's light reaches it, it is gold. uBokeh5 = 0: round 4's sharp points.
const DUST_VERT = /* glsl */`
attribute vec4 aSeed; uniform float uTime, uR, uPx, uSize, uBokeh5; varying vec2 vUv; varying vec3 vL, vW, vWN, vCamL; varying float vA, vS, vB;
uniform float uClear5; varying float vO5;      // v11 eye5 holo p2:
void main() { float t = uTime; vec3 p = position + .05 * vec3(sin(t * .21 + aSeed.x * 6.28), sin(t * .17 + aSeed.y * 6.28), sin(t * .13 + aSeed.z * 6.28));
  vUv = vec2(0.); vL = p; vec4 w = modelMatrix * vec4(p, 1.0); vW = w.xyz; vWN = vec3(0., 0., 1.); vCamL = vec3(0.); vec4 mv = viewMatrix * w; vS = aSeed.w;
  float px = uSize * (.4 + 1.6 * aSeed.w * aSeed.w) * uR * uPx / max(-mv.z, .1);
  vec4 fc = viewMatrix * modelMatrix * vec4(0., 0., .75, 1.); float coc = uBokeh5 * .024 * uPx * abs(mv.z - fc.z) / max(-mv.z, .1), pb = sqrt(px * px + coc * coc);
  vB = clamp(coc / max(px, .5) * .5, 0., 1.); vA = min(1., px * px / 2.25) * pow(max(px, 1.5) / max(pb, 1.5), 1.25); gl_PointSize = max(pb, 1.5); gl_Position = projectionMatrix * mv;      // v11 eye5 holo p2:
  // v11 eye5 holo p2: is this mote seen OVER the iris disc from this lens? (the line from the lens through it, cut by the iris's plane): there it is nearly put out. Soft discs and gold motes over the
  //   jewel were the hall wide's "white fog patch" and "two soft white balls"; the dust is round the eye, not on it      // v11 eye5 holo p2:
  vec3 cl = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz, dl = p - cl; vec2 hit = cl.xy + dl.xy * ((.80 - cl.z) / (abs(dl.z) < 1e-4 ? -1e-4 : dl.z));      // v11 eye5 holo p2:
  vO5 = uClear5 * (1. - sst(.50, .92, length(hit))) * step(cl.z, 1e9); }`;      // v11 eye5 holo p2:
const DUST = /* glsl */`varying float vA, vS, vB; uniform vec3 uI0;
varying float vO5;      // v11 eye5 holo p2:
void main() { float d = length(gl_PointCoord - .5) * 2., g = mix(exp(-d * d * 4.) * (1. - sst(.8, 1., d)), (1. - sst(.78, 1., d)) * (.62 + .38 * sst(.45, .85, d)), vB), tw = .55 + .45 * sin(uTime * (1. + 3. * vS) + vS * 40.);
  float nr5 = exp(-dot(vL.xy, vL.xy) / .55) * sst(.5, 1., vL.z);
  gl_FragColor = vec4(mix(mix(uCB, uCC, vS), uI0, .7 * nr5) * (g * vA * tw * (.5 + .9 * sst(.4, -1., vL.y) + 1.2 * nr5 * (1. - vO5)) * (1. - .92 * vO5) * wordClear() * eyeGround().x * uGain * uLevel), 1.); }`;      // v11 eye5 holo p2: (x off the iris)

// v11 eye5 holo: LIT AIR. The projection's light scatters in the hall's haze in and round it: two soft clouds, each the exact sum along the look of a gaussian
//   density (closed form: right from the front, the side and below; no steps): a wide one that hugs the mass (3 : 1, never a ball) in the body's colour, a small one
//   before the opening that takes a breath of the iris's gold. Slow dust drifts through it. Under RADIANCE.volume; not over the word; thinner over the opening.
const GLOW5 = /* glsl */`uniform vec3 uI0; uniform float uGlow5;
uniform float uClear5, uEmit5;      // v11 eye5 holo p2:
${NZ}
float cloud5(vec3 o, vec3 d, vec3 c, vec3 s, out vec3 pc) { vec3 a = (o - c) / s, b = d / s; float bb = dot(b, b), ab = dot(a, b); pc = o - d * (ab / bb); return exp(-max(dot(a, a) - ab * ab / bb, 0.)) / sqrt(bb); }
// v11 eye5 holo p3: THE LIT AIR, CHEAP AND SEEN. Pass 2's cloud cost .165 of the law and nobody could find it in a frame: three closed-form lobes and two readings of noise at .04 of light.
//   Two lobes now and no noise: (1) haze the projection's light makes in the hall's air ROUND the mass: it is taken out of the middle (the dark core and the jewel stay clean), so it
//   stands as a soft halo at the mass's outskirts and beyond them, never a ball (3 : 1); (2) the emitter's light, a flat bank of lit air under the Eye. Not over the word.
void main() { vec3 o = vCamL, d = normalize(vL - vCamL), pc, p3; float t = uTime;      // v11 eye5 holo p3:
  float g1 = cloud5(o, d, vec3(0., .04, .40), vec3(1.80, .78, .50), pc), g3 = cloud5(o, d, vec3(0., -.86, -.15), vec3(1.25, .30, .50), p3) /* (look 3: was a slab .20 thick reaching .10 before the Eye: from the side a blue BAR beside the lower lid. Rounder, further back, .22 -> .15) */;      // v11 eye5 holo p3:
  float inner = exp(-(pc.x * pc.x / 1.9 + pc.y * pc.y / .34)), br = .92 + .08 * sin(t * .7 + pc.x * 1.3);      // v11 eye5 holo p3:
  vec3 c = mix(uCA, uCB, .22) * (g1 * .22 * br * (1. - .90 * inner)) + mix(uCA, uCC, .45) * (g3 * .15 * uEmit5);      // v11 eye5 holo p3:
  gl_FragColor = vec4(c * (uGlow5 * wordClear() * uGain * uLevel * (1. - .35 * uWrath)), 1.); }`;      // v11 eye5 holo p3:

// ---- geometry
function lidGeometry(nu, nv) { const pos = [], idx = [], row = nu + 1;
  for (const s of [1, -1]) { const base = pos.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(i / nu * 2 - 1, j / nv, s);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * row + i, b = a + 1, c = a + row, d = c + 1; if (s > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3); return g; }
function dustGeometry(rand, n = 640 /* v11 eye5 holo: (was 380) */) { const pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);      // (integ: the dust fills the mass's volume, not a ball's)
  for (let i = 0; i < n; i++) { const r = 0.9 + 0.6 * rand(900 + i, 0) ** 1.5, u = rand(900 + i, 1) * 2 - 1, ph = rand(900 + i, 2) * Math.PI * 2, y = u < 0 ? u : u * rand(900 + i, 5), s = Math.sqrt(Math.max(0, 1 - y * y));
    pos[i * 3] = 1.8 * r * s * Math.sin(ph); pos[i * 3 + 1] = 0.8 * r * y; pos[i * 3 + 2] = r * s * Math.abs(Math.cos(ph)) * 0.9 + 0.1; for (let k = 0; k < 4; k++) seed[i * 4 + k] = rand(900 + i, 10 + k); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4)); return g; }

export function build(ctx) {
  const P = ctx.P, over = m => { m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; return m; };      // light over dark, in one pass
  const KEY = new THREE.Vector3(-0.42, 0.5, 0.75).normalize(), KEYL = new THREE.Vector3(-0.5, 0.72, 0.48).normalize() /* (the lids are raked: their folds stand) */, LOW = new THREE.Vector3(0.1, -0.85, 0.5).normalize();      // the key light (the hall's windows) and the emitter's light from beneath, in the Eye's own axes
  const I = [0, 1, 2, 3].map(() => ({ value: new THREE.Color() })), uKeyG = { value: KEY.clone() }, uFillG = { value: LOW.clone() }, uG2B = { value: new THREE.Matrix3() }, uG2L = { value: new THREE.Matrix3() };
  const uLU = { value: 0.5 }, uLL = { value: 0.5 }, uGzL = { value: new THREE.Vector3(0, 0, 1) }, uKeyL = { value: KEYL.clone() }, uLowL = { value: LOW.clone() }, uMass = { value: 1 };
  const SU = { uI0: I[0], uI1: I[1], uI2: I[2], uI3: I[3], uKeyG, uFillG, uG2B, uG2L, uLU, uLL, uGlint: { value: 1 } };
  const H5 = { uScan5: { value: 1 }, uEnv5: { value: 1 }, uP45: { value: 1 }, uThick5: { value: 1 }, uFringe5: { value: 1 }, uForm5: { value: 1 }, uThin5: { value: 1 }, uBokeh5: { value: 1 }, uGlow5: { value: 1 },      // v11 eye5 holo p2:
    uSpec5: { value: 1 }, uClear5: { value: 1 }, uEmit5: { value: 1 }, uBreath5: { value: 0 }, uRoll5: { value: 0.25 } /* v11 eye5 holo p2 */,
    uStay5: { value: 0.72 }, uSecond5: { value: 1 }, uCover5: { value: 1 }, uScan5b: { value: 1 } /* v11 eye5 holo p3 */ };      // v11 eye5 holo: the hologram's own switches (PARAMS)
  const wall = ctx.mesh(new THREE.SphereGeometry(1.0, 64, 40), ctx.material(WALL, { blend: 'wall', side: THREE.BackSide, uniforms: { uDark: { value: P.wall } } }), ctx.ball, LAYER.WALL);
  const sclera = ctx.mesh(new THREE.SphereGeometry(RS, 96, 64).rotateX(Math.PI / 2), over(ctx.material(SCLERA, { side: THREE.FrontSide, uniforms: { ...SU, ...H5 /* v11 eye5 holo */, uDense: { value: 0.94 } } })), ctx.gaze, LAYER.SHELL);
  const dome = new THREE.SphereGeometry(EYE.corneaR, 112, 40, 0, Math.PI * 2, 0, EYE.corneaCap); dome.rotateX(Math.PI / 2); dome.translate(0, 0, EYE.corneaZ);
  const LU = { uRp: { value: 0.35 }, uBack: { value: P.back }, uStorm: { value: 1 }, uCaus: { value: 1 }, uWell: { value: 1 }, uMotes: { value: 1 }, uSwell: { value: 1 }, uFar: { value: 1 }, uLife: { value: 1 }, uRelief: { value: 1 },
    uBed: { value: 1 }, uVeil: { value: 1 }, uDepth: { value: 1 }, uRpV: { value: 0 }, uCells: { value: 1 } };      // v11 eye5 iris: (p3: uRpV, uCells)
  let rpPrev = 0, tPrev = -1e9;      // v11 eye5 iris p3: the pupil's radius a sub-frame ago (for its speed)
  const lens = ctx.mesh(dome, over(ctx.material(LENS, { side: THREE.FrontSide, uniforms: { ...SU, ...LU, ...H5 /* v11 eye5 holo */ } })), ctx.gaze, LAYER.LENS + 0.3);
  // the mass: light over a dark core, premultiplied, and it writes depth (what circles the Eye passes behind and before it)
  const lidMat = over(ctx.material(LID, { blend: 'wall', side: THREE.FrontSide, vert: LID_VERT, uniforms: { ...H5, uI0: I[0], uI1: I[1] /* v11 eye5 holo p3 */, uI2: I[2] /* v11 eye5 holo */, uLU, uLL, uGzL, uMass, uKeyL, uLowL, uGlint: SU.uGlint, uDense: { value: P.lidDense }, uSpots: { value: 1 }, uFold: { value: 1 }, uRim: { value: 1 } } }));
  Object.assign(lidMat, { blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation });      // (the frame's own alpha is left alone, as the law's `add` leaves it)
  const lids = ctx.mesh(lidGeometry(224, 84), lidMat, ctx.lid, LAYER.LID);
  const uPx = { value: 1000 }, dust = ctx.points(dustGeometry(ctx.rand), ctx.material(DUST, { vert: DUST_VERT, uniforms: { ...H5, uI0: I[0] /* v11 eye5 holo */, uPx, uSize: { value: 0.010 } } }), ctx.lid, LAYER.LID + 0.6);
  const _sz = new THREE.Vector2(); dust.onBeforeRender = (renderer, scene, camera) => { const rt = renderer.getRenderTarget(), h = rt ? rt.height : renderer.getDrawingBufferSize(_sz).y; uPx.value = h * camera.projectionMatrix.elements[5] * 0.5; };
  // v11 eye5 holo: the lit air: one ellipsoid of the socket's axes round the mass (its near face is 1.2 radii before the Eye's centre: no head ever stands inside it)
  const glow = ctx.mesh(new THREE.SphereGeometry(1, 40, 20).scale(3.0, 1.55, 1.15).translate(0, 0, 0.35), ctx.material(GLOW5, { side: THREE.FrontSide, uniforms: { ...H5, uI0: I[0] } }), ctx.lid, LAYER.LID + 0.7);
  const q = new THREE.Quaternion(), ql = new THREE.Quaternion(), mg = new THREE.Matrix4(), ml = new THREE.Matrix4(), m = new THREE.Matrix4();

  return { update(state) {
    const w = clamp(state.wrath), kb = (1 - w) * (1 - w), kr = w * w, kw = 0.22 * 4 * w * (1 - w), hush = clamp(+(state.ask && state.ask.hush) || 0), sz = Math.max(0.5, P.size);      // through dark, as api.palette
    for (let i = 0; i < 4; i++) I[i].value.setRGB(CALM[i][0] * kb + WRATH[i][0] * kr + kw, CALM[i][1] * kb + WRATH[i][1] * kr + 0.8 * kw, CALM[i][2] * kb + WRATH[i][2] * kr + 0.7 * kw);
    ctx.gaze.scale.setScalar(sz); ctx.lid.scale.setScalar(sz); wall.scale.set(sz * 0.97, sz * 0.80, sz * 0.97);
    const rp = clamp(Math.max(P.pupilMin, state.pupilR * (EYE.iris / A)) + 0.012 * noise1(state.t * 0.9, 61), 0.14, 0.70), lu = lens.material.uniforms;
    lu.uRp.value = rp; lu.uBack.value = P.back; lu.uStorm.value = P.storm; lu.uCaus.value = P.caustic; lu.uWell.value = P.well; lu.uMotes.value = P.motes; lu.uSwell.value = P.swell; lu.uFar.value = P.far; lu.uLife.value = P.life; lu.uRelief.value = P.relief; SU.uGlint.value = P.glint;
    lu.uBed.value = P.bed; lu.uVeil.value = P.veil; lu.uDepth.value = P.depth; lu.uCells.value = P.cells ?? 1;      // v11 eye5 iris:
    { const dt = state.t - tPrev; if (dt > 1e-5 && dt < 0.05) lu.uRpV.value = Math.min(0.12, Math.abs(rp - rpPrev) / dt / 576); else if (!(Math.abs(dt) <= 1e-5)) lu.uRpV.value = 0; rpPrev = rp; tPrev = state.t; }      // v11 eye5 iris p3: how far the pupil's edge moves in one sub-frame (1/576 s), in iris radii: the ring's and the edge's soft width follow it (the red's arrival drew eight rings)
    lu.uGain.value = P.gain; sclera.material.uniforms.uGain.value = P.gain * P.sclera; sclera.visible = P.sclera > 0; wall.material.uniforms.uDark.value = P.wall * (1 - 0.6 * hush);
    q.copy(ctx.gaze.quaternion); ql.copy(ctx.lid.quaternion); mg.makeRotationFromQuaternion(q); ml.makeRotationFromQuaternion(ql); m.copy(ml).transpose().multiply(mg);      // gaze axes -> the socket's
    uG2B.value.setFromMatrix4(mg); uG2L.value.setFromMatrix4(m); uGzL.value.set(m.elements[8], m.elements[9], m.elements[10]);
    uKeyG.value.copy(KEY).applyQuaternion(q.invert()); uFillG.value.copy(LOW).applyQuaternion(q); ql.invert(); uKeyL.value.copy(KEYL).applyQuaternion(ql); uLowL.value.copy(LOW).applyQuaternion(ql);
    // the lids are motion's, heavier (flesh): they follow the look, narrow in wrath, shut to a slit in the dark beat; a breath and a tremor of their own
    const tr = P.tremor * (0.012 * noise1(state.t * 0.7, 62) + 0.006 * noise1(state.t * 5.1, 63));
    // v11 eye5 holo p2: THE LIDS' OWN BREATH IN WRATH. Through 120 red frames the lids hardly moved: while wrath is held they tighten on the pupil and ease, slowly (2.9 s), by up to a fifth, never in step with motion's
    const rb5 = P.redBreath * w * w * (0.5 - 0.5 * Math.cos(state.t * 2.15 + 0.8)) ** 1.5; H5.uBreath5.value = rb5;      // v11 eye5 holo p2:
    const lU = Math.max(0.02, (state.lidU * P.lidU + tr) * (1 - 0.20 * rb5)), lL = Math.max(0.02, (state.lidL * P.lidL + 0.5 * tr) * (1 - 0.14 * rb5)); uLU.value = lU; uLL.value = lL; uMass.value = P.mass;      // v11 eye5 holo p2:
    { const u = lidMat.uniforms; u.uGain.value = P.gain * P.lids; u.uDense.value = P.lidDense * (1 - 0.6 * hush); u.uSpots.value = P.spots; u.uFold.value = P.fold; u.uRim.value = P.rim; lids.visible = P.lids > 0; }
    dust.material.uniforms.uGain.value = P.gain * P.dust; dust.visible = P.dust > 0;
    // v11 eye5 holo: the hologram's switches
    H5.uScan5.value = P.scan; H5.uEnv5.value = P.env; H5.uP45.value = P.p4 * P.env; H5.uThick5.value = P.thick; H5.uFringe5.value = P.fringe; H5.uForm5.value = P.form; H5.uThin5.value = P.thin; H5.uBokeh5.value = P.bokeh; H5.uGlow5.value = P.glow;
    H5.uStay5.value = clamp(P.stay); H5.uSecond5.value = P.second; H5.uCover5.value = clamp(P.cover); H5.uScan5b.value = P.scan; H5.uGlow5.value = P.glow * P.air;      // v11 eye5 holo p3:
    H5.uSpec5.value = P.spec; H5.uClear5.value = P.clear; H5.uEmit5.value = P.emit; H5.uRoll5.value = 1 - clamp(P.smooth) * clamp(P.form);      // v11 eye5 holo p2:
    glow.material.uniforms.uGain.value = P.gain * (1 - 0.6 * hush); glow.visible = P.glow > 0;
    // the eye's ground (api.js eyeGround): where the opening and the mass are, for whatever circles it
    if (ctx.U.uLidInv) { ctx.lid.updateWorldMatrix(true, false); ctx.U.uLidInv.value.copy(ctx.lid.matrixWorld).invert(); ctx.U.uOpenE.value.set(lU, lL, P.lids > 0 ? 1 : 0, P.ground); }
    state.pub.iris = { back: P.back, key: KEY.toArray(), wellDepth: 0.85, pupilR: rp * A / EYE.iris, live: 'abyss', lidU: lU, lidL: lL, size: sz }; state.pub.body = { wall: P.wall, lagYaw: 0, lagPitch: 0 };
  } };
}
