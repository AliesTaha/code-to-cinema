// v11 eyeswarm iris: iris.js: THE IRIS, THE PUPIL, WHAT IS INSIDE THE LENS (the iris builder, rounds 1 to 3; lab/v11/eye/iris/README.md).
// Contract (./api.js): build(ctx) -> { update(state) }. Layers DEEP, LENS. Space: inside the cornea (a cap of the sphere centre (0, 0, EYE.corneaZ), radius
//   EYE.corneaR, half-angle EYE.corneaCap) and back down the pupil's well to z = EYE.zIris - EYE.wellDepth; all of it in ctx.gaze (+Z = the line of sight).
//   The pupil's radius is uPupil * EYE.iris (state.pupilR); under a lid the iris is put out: lidOpen(atan(vL.y, vL.z)).
//
// WHAT IS DRAWN. Two draw calls on ONE piece of geometry, the cornea's dome (6,144 triangles each):
//   BACK  (LENS + 0.0, blend 'dark')  the eye is not glass: what lies behind the cornea is put out (PARAMS.back), so the iris stands on its own dark ground and not on
//                                     the pale board or the globe's far shells. (For the integrator: this is a dark kind in LENS, not in DEEP: shells are drawn at 8,
//                                     after DEEP, and would add over a dark laid there.)
//   LENS  (LENS + 0.3, additive)      every fragment of the dome bends the line of sight as water does (refract, 1 / 1.33) and follows the bent ray INTO the eye:
//     the cornea itself   its rim catching light, the key light's glint and the hall's floor of lamps mirrored small in its lower half (they slide as it turns)
//     the aqueous         motes adrift in the chamber before the iris, on slow rings of convection (0.09 before the iris: they move against it)
//     the iris            six sheets at six depths of a shallow bowl with a raised collarette, each met by the bent ray (true parallax between them):
//                           0.00 hair filaments   0.03 the collarette's crown, the pupil's ruff and hard rim   0.07 the stroma: cords, fibres, crypts, contraction
//                           folds, light running inward along the cords, the caustic   0.13 THE APERTURE: leaves of a diaphragm, each edge a tangent to the pupil
//                           (they swing as it dilates: the mechanism), their pivots and drive ring   0.20 vessels that carry pulses   0.28 the back plate's sensors
//     the limbus          the bright limbal line and the palisades round it
//     the pupil           a WELL: a tapering, rifled barrel 0.5 deep, cut by the ray as a cone (its wall is seen in true perspective, its rifling screws as the pupil
//                         moves), lit from below by what lives on its floor: a heart with a double beat and arms of light that reach and withdraw; it lags the
//                         look (it has weight) and goes rigid in wrath.
// Nothing is carried from one update to the next (the law of time). The colours are uCA .. uCD only.
import * as THREE from 'three';
// ROUND 2 (the critics' findings; designed for the HALL's size first): the pupil is wider (never under PARAMS.pupilMin of the iris, whatever is asked) and truly dark, a well that begins AT the pupil's rim (so its wall shows from the side) with ONE soft burning point on its floor; eleven great cords
//   with dark furrows between them carry the iris at a distance; a heavy dark limbal ring; one soft window glint on the cornea; the aperture's leaves are curved
//   blades (no chords); the ray meets the TRUE sphere of the cornea (no kinks at the mesh's edges at 4K); highlights are held under white so blue stays blue and
//   red stays red. The hall's mirrored lamps, the drive ring, pivots, teeth and the floor's membrane are gone (they read as a bar, as dial rings, as a polygon).
// ROUND 3 (the critics: "a glossy ball in the well: a camera lens", "a flat drum end with a hard rim", "a blown white blob", "orange-copper, not red"):
//   THE WELL IS FIVE TERRACES: five sloped walls, each narrower and deeper than the last, with a dark ledge between two of them (true ray-met cones: from the
//   side the near walls hide and the far walls open, the rings go eccentric). Each wall is cut into its own number of panels and TURNS, every second one the
//   other way, the deep ones faster; light climbs them from below in a slow wave. Through the last, small opening one looks into a dark chamber: a broken ring
//   and in it, deeper still, a small eye of its own (a ring of fibres round a pupil that breathes; it wanders: it looks about; its roots run out over the chamber's floor). No floor disc, no halo, no specular point on a ball.
//   THE IRIS IS A DOME now (it rises towards the pupil by BUL instead of falling as a funnel): in profile the front is a mound with the well's mouth on top of
//   it, not a drum end. The cornea shows its own curve at grazing angles (a faint lattice that is lit by the fresnel term only: nothing of it is seen
//   square on). The limbal line is a soft band. The window glint is small and hard. In wrath the pale colour (uCB, an orange) is pulled to uCA (deep red).
//   No rate is multiplied by wrath any more (the film's clock is in the thousands of seconds: a rate that changes with wrath whirls every phase in the change).
import { EYE, LAYER, clamp } from './api.js';

export const NAME = 'iris';
export const PARAMS = {
  gain: 1,          // its whole light
  back: 0.92,       // how black the ground behind the cornea is (0 = glass: the board and the far shells show through the iris); the pupil and the limbal ring are always 0.97
  depth: 1,         // the spacing of the six sheets (1 = as built; more = more parallax, and the far sheets slide out from under the near ones sooner)
  fibre: 1,         // filaments, collarette and stroma
  bold: 1,          // how deep the furrows between the eleven great cords are (0 = an even iris, as in round 1)
  mech: 1,          // the aperture's blades
  vessel: 1,        // vessels and the back plate
  caustic: 1,       // the light the cornea gathers on the iris
  well: 1,          // the five terraces of the pupil's well
  heart: 1,         // the chamber under them: the small eye at the bottom
  turn: 1,          // how fast the terraces and the chamber's ring turn (0 = still)
  dome: 1,          // the cornea's own curve shown at grazing angles (the lattice)
  far: 1,           // how much the iris's body is raised when it is small in frame (the hall's distance), so it holds against what circles it
  glint: 1,         // the cornea's own light: rim, sheen, the one window glint
  motes: 1,         // the motes in the chamber
  limbus: 1,        // the limbal line and its palisades
  pupilMin: 0.26,   // the pupil is never drawn smaller than this fraction of the iris's radius, whatever motion asks (api's 0.10 is a pinhole from the hall)
  pupilWrath: 0.02, // added to the pupil's radius in wrath
};

const A = EYE.iris, ZI = EYE.zIris, CZ = EYE.corneaZ, BUL = 0.075, WELL = 0.42, CORE = 0.10;      // BUL: how far the iris rises towards the pupil; WELL: the terraces' depth; CORE: the chamber under them
const f = x => (Number.isInteger(x) ? x + '.' : String(x));

const COMMON = /* glsl */`
const float A = ${f(A)}, ZI = ${f(ZI)}, BUL = ${f(BUL)}, TAU = 6.2831853;
uniform float uDepth, uRp, uBack, uDome; uniform vec4 uK1, uK2, uK3; uniform vec3 uKeyG, uKeyB; uniform mat3 uG2B;
// where the line of sight meets the cornea's TRUE sphere (the mesh is only where it is rasterised: its flat triangles would kink every line drawn through them)
vec3 domeP(vec3 Vd) { vec3 oc = vCamL - vec3(0., 0., ${f(CZ)}); float b = dot(oc, Vd), dc = b * b - dot(oc, oc) + ${f(EYE.corneaR * EYE.corneaR)}; if (dc <= 0.) return vL;
  vec3 Q = vCamL + Vd * (-b - sqrt(dc)), e = Q - vL; return dot(e, e) < .01 ? Q : vL; }
// the iris is a low dome that rises towards the pupil (round 3: it was a funnel, a drum end in profile), with the collarette standing proud of it; d = how far behind its face a sheet lies
float surf(float rho, float d) { float rc = uRp + .3 * (1. - uRp); rho = min(rho, 1.); return ZI - d * uDepth + BUL * (1. - rho * rho) + .03 * exp(-pow((rho - rc) / .16, 2.)) * sst(.2, 0., d); }
vec2 hit(vec3 P, vec3 T, float d) { float t = (ZI - d * uDepth - P.z) / T.z; vec2 q = P.xy + T.xy * t; t = (surf(length(q) / A, d) - P.z) / T.z; q = P.xy + T.xy * t; t = (surf(length(q) / A, d) - P.z) / T.z; return P.xy + T.xy * t; }
// x = r (1 = the iris's edge), y = s (0 = the pupil's edge .. 1), z = the angle in turns, w = how many turns one pixel spans there
vec4 pol(vec2 q, float px) { float r = length(q) / A; return vec4(r, (r - uRp) / (1. - uRp), atan(q.y, q.x) / TAU + .5, px / (TAU * max(r * A, .03))); }
// a line at every whole x, about 1.4 pixels wide; w = how much of x one pixel spans (it fades to nothing before it can crawl)
float lw(float x, float w) { w = clamp(w, 1e-5, 1.); return (1. - sst(w * .7, w * 2.1, abs(fract(x - .5) - .5))) * lod(w * 2.5); }
// the collarette's place (s) round the iris: a smooth, uneven line (whole numbers of waves: it closes on itself, and it has no corners)
float coll(float a) { return .30 + .034 * sin(TAU * 5. * a + 1.3 + uSeed) + .024 * sin(TAU * 9. * a + 4.1) + .012 * sin(TAU * 17. * a + 2.2 * uSeed); }
// the iris's light dies before its edge: the dark limbal ring
float rimf(float r) { return sst(.94, .80, r); }
`;

const BACK = COMMON + /* glsl */`
void main() { vec3 Vd = normalize(vL - vCamL), P = domeP(Vd), N = normalize(P - vec3(0., 0., ${f(CZ)})); if (dot(N, Vd) >= 0.) discard;
  vec3 T = refract(Vd, N, .752); T.z = min(T.z, -.08); float r = length(P.xy + T.xy * ((${f(ZI + 0.02)} - P.z) / T.z)) / A;      // (dark only where the bent ray meets the iris or the pupil: the rest of the dome is clear glass)
  float a = uBack * sst(1.12, 1.02, r); a = max(a, .97 * sst(1.05, .99, r) * max(sst(.80, .90, r), sst(uRp + .03, uRp - .02, r)));      // the limbal ring and the pupil are black
  gl_FragColor = vec4(0., 0., 0., a); }`;

const LENS = COMMON + /* glsl */`
void main() {
  vec3 Vd = normalize(vL - vCamL), P = domeP(Vd), N = normalize(P - vec3(0., 0., ${f(CZ)})); float ndv = -dot(N, Vd); if (ndv <= 0.) discard;
  vec3 T = refract(Vd, N, .752); T.z = min(T.z, -.08);
  float rp = uRp, t = uTime, hot = uWrath, open = uPupil01; vec3 cB = mix(uCB, uCA, .65 * hot);      // (the pale colour: in wrath uCB is an orange; the iris stays a deep red)
  vec2 q0 = hit(P, T, 0.), q1 = hit(P, T, .03), q2 = hit(P, T, .07), q3 = hit(P, T, .13), q4 = hit(P, T, .20), q5 = hit(P, T, .28);
  float px = max(length(fwidth(q2)), 1e-5);                         // one pixel on the iris, eye radii
  vec3 c = vec3(0.);
  // the pupil's well begins at the pupil's rim: a ray that enters its mouth sees the well and none of the sheets behind the rim
  float zt = ZI + BUL * (1. - rp * rp) - .04 * uDepth, at = rp * A; vec2 o = P.xy + T.xy * ((zt - P.z) / T.z), d = T.xy; float inW = step(dot(o, o), at * at), out2 = 1. - inW;

  // ---- the light the cornea gathers: a crescent on the side away from the key light, a slow web inside it like light under water. It slides as the eye turns.
  float caust; { vec2 dd = q2 / A, k = uKeyG.xy; float ob = length(k); vec2 cc = -k / max(ob, 1e-3) * (.30 + .5 * ob), e = dd - cc;
    float n1 = pn(dd * 4.6 + vec2(t * .11, -t * .07) + 9., 64.), n2 = pn(dd * 4.6 + vec2(-t * .09, t * .12) + 23., 64.);
    caust = exp(-dot(e, e) / .13) * (.30 + 1.7 * pow(1. - abs(n1 - n2), 7.)) * sst(.05, .4, ob) * uK2.x; }
  // a slow tide of light that goes round the whole iris (its inner current); in wrath the whole iris throbs, slowly, from the pupil outward
  float tide = .78 + .22 * sin(TAU * (atan(q2.y, q2.x) / TAU - t * .021) + 2.2 * sin(t * .05));

  // ---- 0.00: hair filaments, in front of everything (ornament: thin and low)
  { vec4 p = pol(q0, px); float s = p.y, a = p.z + t * .005, aw = p.w, on = step(0., s) * rimf(p.x);
    float wp = (pn(vec2(a * 18., s * 3.), 18.) - .5) * (1. - .7 * hot), f2 = pn(vec2(a * 150. + 2. * wp, s * 2.2 + 3.), 150.), l2 = lod(150. * aw);
    float fil = ridge(f2, 5.) * l2 * 1.3 + .12 * (1. - l2);
    float e = fil * (.2 + 1.3 * pn(vec2(a * 36., s * 1.2 + uSeed), 36.)) * sst(0., .05, s) * (1. + 1.6 * exp(-s * 7.)) * (1. + .9 * caust);
    c += mix(cB, uCA, .7) * (e * on * .30 * uK1.x); }

  // ---- 0.03: the collarette's crown (in wrath its teeth go out as spikes), the pupil's ruff, its hard rim
  vec4 p1 = pol(q1, px);
  { float s = p1.y, a = p1.z - t * .004, aw = p1.w, on = step(0., s) * rimf(p1.x);
    float tri = abs(fract(a * 46.) - .5) * 2., lc = lod(46. * aw * 2.), wc = max(.012, 1.3 * px / (A * (1. - rp)));
    float sc = pn(vec2(a * 38., 2.3), 38.), cs = coll(a) + (.05 * (sc - .5) + .16 * hot * pow(tri, 3.)) * lc;
    float crown = exp(-pow((s - cs) / wc, 2.)) * (.012 / wc) * (.15 + .85 * sst(.35, .7, pn(vec2(a * 21., 6.1), 21.))) * .5 + .20 * exp(-pow((s - cs) / .05, 2.));
    float lr = lod(240. * aw), ruff = (ridge(pn(vec2(a * 240., 1.), 240.), 3.) * lr + .3 * (1. - lr)) * exp(-s * 20.) * 1.5;
    float wr = max(.007, 1.2 * px), rim = exp(-pow((p1.x - rp) * A / wr, 2.)) * (1. + .5 * (.008 / wr));
    c += cB * ((crown * .7 + ruff * .5) * on * uK1.x + rim * (.60 - .22 * hot) * (.55 + .45 * pn(vec2(a * 21., 6.1), 21.)) * step(p1.x, 1.02)); }

  // ---- 0.07: the stroma. ELEVEN GREAT CORDS with dark furrows between them (what the hall sees); on them cords, fibres, hair (what the close lens sees);
  //      crypts; the folds that gather as the pupil widens; light running inward along the cords
  { vec4 p = pol(q2, px); float s = p.y, a = p.z + t * .002, aw = p.w, on = step(0., s) * rimf(p.x) * out2;
    float wv = (pn(vec2(a * 12., s * 2. + 5.), 12.) - .5) * (1. - .7 * hot);
    float x0 = a * 11. + .30 * wv; vec3 h0 = h23(vec2(mod(floor(x0), 11.), uSeed + 5.)); float d0 = abs(fract(x0) - .5 - (h0.x - .5) * .4), f1 = pn(vec2(a * 26. + 1.5 * wv, s * 1.3 + 11.), 26.), f2 = pn(vec2(a * 64. + 2.5 * wv, s * 2.4 + 23.), 64.), f3 = pn(vec2(a * 150. + 4. * wv, s * 3. + 31.), 150.);
    float l0 = lod(11. * aw), l1 = lod(26. * aw), l2 = lod(64. * aw), l3 = lod(150. * aw);
    float great = sst(.16 + .14 * h0.y, .02, d0) * (.55 + .45 * h0.z) * l0 + .40 * (1. - l0), furrow = 1. - .82 * uK1.w * sst(.55, .10, great), body = furrow * (.40 + 1.3 * great * great);
    float cord = ridge(f1, 2.) * l1 + .42 * (1. - l1), fib = ridge(f2, 3.) * l2 + .25 * (1. - l2), fine = ridge(f3, 5.) * l3 + .15 * (1. - l3);
    float crypt = sst(.58, .76, pn(vec2(a * 20., s * 4.5 + 5.), 20.)) * sst(.30, .40, s) * (1. - sst(.6, .85, s)) * lod(20. * aw);
    float fold = sst(.55, 1., .5 + .5 * sin((s + .03 * wv) * 44.)) * sst(.52, .68, s) * sst(.2, .7, open) * lod(px / (A * (1. - rp)) * 7.);
    float id = floor(a * 26.), flow = pow(.5 + .5 * sin(TAU * (s * 1.3 + h21(vec2(id, 7.)) * 3. + t * (.08 + .2 * h21(vec2(id, 9.))))), 12.) * l1;
    float cz = coll(a), zone = mix(.5, 1., sst(cz - .03, cz + .02, s)) * (1. + 1.5 * exp(-pow((s - cz - .03) / .05, 2.)) * cord * great);      // the pupillary zone is finer and dimmer; the cords have their heads at the collarette
    float throb = 1. + hot * .30 * sin(t * 2.4 - s * 3.5);
    float e = (.012 + (.56 * cord * cord * cord + .36 * fib * (.15 + cord) + .15 * fine) * body) * zone * (1. - .92 * crypt) * (1. - .55 * fold) * (1. + 1.9 * flow * cord) * sst(0., .03, s) * (1. + 1.5 * caust) * tide * throb * (1. + .55 * uK3.w * sst(.004, .012, px));
    c += mix(mix(uCD, uCA, .72), cB, clamp(.55 * flow * cord + .30 * great * great * cord * fib + .30 * caust, 0., .75)) * (e * on * 1.25 * uK1.x); }

  // ---- 0.13: THE APERTURE: curved blades that close on the pupil. They turn about the axis and unwind as the pupil moves: the mechanism is seen working.
  { vec4 p = pol(q3, px); float s = p.y, aw = p.w, on = step(0., s) * step(p.x, .97) * out2; const float NL = 13.;
    float kk = .11 + .2 * rp, x = (p.z - kk * log(max(p.x, rp) / rp) - rp * .55) * NL, wx = NL * (aw + kk * px / max(p.x * A, .03));
    float fx = fract(x), aa = clamp(2. * wx, .02, .5), saw = (1. - fx) * sst(0., aa, fx), edge = sst(aa, 0., abs(fx - aa)), l = lod(wx * 2.), reach = sst(.52, .16, s) * sst(0., .02, s);
    c += mix(uCA, uCC, .6) * ((saw * saw * .30 * l + .09 * (1. - l) + edge * .22 * l * (.5 + .5 * uLock)) * reach * on * uK1.y); }

  // ---- 0.20: vessels: a wavy arterial circle near the root and radial branches off it; pulses of light go down them (in wrath they fill)
  { vec4 p = pol(q4, px); float s = p.y, a = p.z - t * .003, aw = p.w, on = step(0., s) * rimf(p.x) * out2;
    float n4 = 22., ax = a * n4 + .35 * (1. - .6 * hot) * sin(s * 9. + floor(a * n4) * 3.1) * sst(.0, .3, s), ia = mod(floor(ax), n4), fa = fract(ax) - .5; vec3 h4 = h23(vec2(ia, uSeed + 2.));
    float s0 = .06 + h4.x * .3, wdt = .09 + .05 * h4.y, ves = sst(wdt, wdt * .35, abs(fa)) * step(s0, s) * step(s, .80) * lod(n4 * aw * 4.);
    float pk = exp(-pow((fract(s * 1.1 + t * (.16 + .25 * h4.z) + h4.x * 5.) - .5) / .09, 2.));
    c += mix(mix(uCD, uCA, .5), cB, .5 * pk * (1. - .6 * hot)) * (ves * (.12 + 1.1 * mix(pk, 1., .12 * hot)) * (1. - .35 * hot) * on * uK1.z); }

  // ---- 0.28: the back plate: a field of sensor points that wake and sleep, and the dim floor of the iris
  { vec4 p = pol(q5, px); float s = p.y, a = p.z + t * .003, aw = p.w, on = step(0., s) * rimf(p.x) * out2;
    vec2 g = vec2(a * 110., s * 13.), ig = vec2(mod(floor(g.x), 110.), floor(g.y)), fg = fract(g) - .5; float hh = h21(ig + 3.);
    float tw = pow(.5 + .5 * sin(t * (.7 + 2.6 * hh) + 40. * h21(ig + 7.)), 5.), ld = lod(110. * aw * 2.);
    c += mix(uCD, uCA, .4) * ((exp(-dot(fg, fg) * 22.) * (.05 + tw) * ld * .34 + .015 + .04 * (1. - ld)) * on * uK1.z); }

  // ---- the limbus: beyond the dark ring, the limbal line and the palisades that stand round it
  { vec4 p = pol(q0, px); float wl = max(.026, 1.6 * px / A), line = exp(-pow((p.x - 1.01) / wl, 2.)) * (.45 + .55 * pn(vec2(p.z * 34., 8.), 34.));      // (round 3: a soft uneven band, not a hard hoop)
    float pal = (ridge(pn(vec2(p.z * 210., 4.), 210.), 2.) * lod(210. * p.w) + .4 * (1. - lod(210. * p.w))) * sst(1.01, 1.03, p.x) * sst(1.10, 1.04, p.x);
    c += (mix(cB, uCA, .5) * line * .42 + uCA * pal * .5) * uK3.x; }

  // ---- the chamber before the iris: motes adrift on slow rings of convection (they move against the iris as the lens moves)
  { float zm = ZI + .15, tm = (zm - P.z) / T.z; vec2 q = P.xy + T.xy * tm; float r = length(q) / A, ring = floor(r * 7.), hr = h21(vec2(ring, 5.)), nc = 6. + ring * 5.;
    float a = atan(q.y, q.x) / TAU + .5 + t * (.006 + .012 * hr) * (mod(ring, 2.) * 2. - 1.); vec2 g = vec2(a * nc, r * 7.), ig = vec2(mod(floor(g.x), nc), ring); vec3 h = h23(ig + 11.);
    vec2 fg = fract(g) - .5 - (h.xy - .5) * .6; fg.x *= TAU * max(r, .05) / nc * 7.; float sz = max(.004 + .012 * h.z, 1.2 * px / A * 7.);
    float m = exp(-dot(fg, fg) / (sz * sz)) * step(.55, h.z) * (.4 + .6 * sin(t * (.4 + h.x) + h.y * 40.)) * min(1., pow(.008 / sz, 2.) * 4.);
    c += cB * (max(m, 0.) * step(0., tm) * step(r, .90) * 1.0 * uK3.y); }

  // ---- THE PUPIL: a dark well of FIVE TERRACES, ${f(WELL)} deep from the pupil's rim; under them a chamber with a broken ring and a small core (see ROUND 3 above)
  if (inW > .5) { const float WD = ${f(WELL)}, HS = ${f(WELL / 5)};
    vec2 mm = d / -T.z; float beat = pow(.5 + .5 * sin(t * 2.3), 6.) + .6 * pow(.5 + .5 * sin(t * 2.3 - 1.15), 6.), life = (.62 + .30 * sin(t * .9) * sin(t * .37 + 1.) + .40 * beat * (.4 + .6 * hot)) * (1. + .8 * hot);
    float pw = px / max(-T.z, .2), tr = t * uK2.w; bool done = false;
    for (int k = 0; k < 5; k++) { if (done) break;
      float fk = float(k), ra = at * (1. - .16 * fk), rb = ra - .095 * at, rn = k == 4 ? rb : at * (.84 - .16 * fk), s = (rb - ra) / HS; vec2 ok = o + mm * (HS * fk);
      float qa = dot(mm, mm) - s * s, qb = dot(ok, mm) - ra * s, qc = dot(ok, ok) - ra * ra, dc = qb * qb - qa * qc; qa = abs(qa) < 1e-6 ? 1e-6 : qa;
      float sq = sqrt(max(dc, 0.)), v1 = (-qb - sq) / qa, v2 = (-qb + sq) / qa, v = dc < 0. ? 1e9 : min(v1 > 0. ? v1 : 1e9, v2 > 0. ? v2 : 1e9);
      if (v < HS) { done = true;      // a WALL: panels with dark joints between them, each wall with its own count, turning (every second one the other way, the deep ones faster); lit from below
        vec2 q = ok + mm * v; float h = v / HS, dep = (fk + h) / 5., rad = max(length(q), .004), an = atan(q.y, q.x) / TAU + .5, aw = pw / (TAU * rad);
        float n = 5. + mod(fk * 4. + 2., 7.), dir = mod(fk, 2.) * 2. - 1., x = (an + dir * (tr * (.010 + .009 * fk) + .5 * rp) + h21(vec2(fk, uSeed))) * n, fx = fract(x), g = abs(fx - .5);
        float aa = clamp(n * aw * 1.5, .012, .3), l = lod(n * aw * 2.), hp = h21(vec2(mod(floor(x), n), fk + 3.)), panel = mix(.86, sst(.455 + aa, .455 - aa, g), l);
        float flute = mix(1., .72 + .28 * cos(TAU * fx * (3. + floor(hp * 4.))), lod(n * 5. * aw * 2.)), win = step(.72, hp) * pow(.5 + .5 * sin(t * (.5 + hp) + hp * 40.), 3.) * l;
        float wave = .62 + .38 * sin(t * .8 + dep * 5.), up = .22 + .78 * h * h, dg = pow(dep, 1.1);
        c += (mix(uCD, uCA, .55) * ((.010 + .95 * dg * up * (.5 + .5 * hp) * flute * wave * life) * panel) + cB * (win * .30 * dg * up * panel)) * uK2.y;
      } else { vec2 qe = ok + mm * HS; float re = length(qe);
        if (re > rn) { done = true;      // a LEDGE: dark (it faces away from the light below), with the light caught on its inner lip
          float wl = max(.010 * at, 1.3 * pw), lip = exp(-pow((re - rn) / wl, 2.)) * min(1., .016 * at / wl), dg = pow((fk + 1.) / 5., 1.25);
          c += (mix(cB, uCA, .35) * (lip * .75 * dg * life) + mix(uCD, uCA, .5) * (.006 + .02 * dg)) * uK2.y; } }
    }
    if (!done) {      // THE CHAMBER under the last opening: dark, and in it, deeper still, A SMALL EYE OF ITS OWN: a ring of fibres round a pupil that breathes. It wanders (it looks
      //   about down there) and lags the great look (it has weight). No floor, no halo, no highlight: nothing here is shaded as a ball.
      float ro = at * .265, pe = pw / ro; vec2 lag = vec2(-uOmega.x, uOmega.y) * .010; lag *= min(1., .30 / max(length(lag), 1e-4));
      vec2 e2 = (o + mm * (WD + ${f(CORE)})) / ro - lag - .17 * vec2(sin(t * .31) + .5 * sin(t * .53 + 1.), cos(t * .27) + .5 * sin(t * .47 + 2.));
      float r2 = length(e2), a2 = atan(e2.y, e2.x) / TAU + .5, ri = .80 + .06 * hot, rq = .27 + .07 * sin(t * .9) - .09 * hot + .05 * beat, wr = max(.035, 1.3 * pe), aw2 = pe / (TAU * max(r2, .08));
      float l17 = lod(17. * aw2 * 2.), fb = ridge(pn(vec2(a2 * 17. + .4 * sin(t * .17), r2 * 2.5 - t * .12), 17.), 2.) * l17 + .5 * (1. - l17), l41 = lod(41. * aw2 * 2.), ff = ridge(pn(vec2(a2 * 41., r2 * 4. + 3.), 41.), 3.) * l41 + .3 * (1. - l41);
      float ann = sst(rq, rq + .06 + wr, r2) * sst(ri, ri - .05 - wr, r2), rims = exp(-pow((r2 - rq) / wr, 2.)) * .9 + exp(-pow((r2 - ri) / wr, 2.)) * .35;
      float roots = sst(ri - .04, ri + .05, r2) * exp(-(r2 - ri) * 1.7) * (.10 + .90 * fb * fb) * (.7 + .3 * ff);      // its roots run out over the chamber's floor and die away: seen from the side, past the last wall, the bottom is lit ground and not a black disc
      float small = sst(.10, .32, pe), dot2 = exp(-r2 * r2 / max(.20, 2.6 * pe * pe)) * 1.5 * min(1., .5 / max(pe, 1e-3));      // (from the hall it is a few pixels: one soft point of the same light)
      c += (mix(uCA, cB, .40) * (ann * (.10 + .80 * fb * fb + .45 * ff * fb) * (.55 + .75 * sst(ri, rq, r2)) * (1. - small)) + mix(uCD, uCA, .6) * (roots * .50 * (1. - .6 * small)) + cB * (rims * min(1., .05 / wr) * (1. - small) + dot2 * small)) * life * uK2.z; }
  }

  // ---- the cornea itself: its rim, a broad low sheen, ONE small hard window glint from the key light (it slides over the iris as the eye turns), and its own
  //      curve shown where it turns away from the lens (a lattice lit by the fresnel term alone: in profile the dome stands over the iris; square on, nothing)
  { vec3 Rb = uG2B * reflect(Vd, N); float fres = pow(1. - ndv, 4.);
    vec3 e = Rb - uKeyB; float du = e.x * .9 + e.z * .45, dv = e.y, fr = step(0., dot(Rb, uKeyB)), g = sst(.40, .62, exp(-(du * du / .0016 + dv * dv / .0008))) * fr;
    float sheen = exp(-(du * du / .12 + dv * dv / .03)) * fr, edge = sst(.30, .02, ndv);
    float th = acos(clamp(N.z, -1., 1.)), xp = th / .1109, xm = (atan(N.y, N.x) / TAU + .5) * 28., gz = pow(1. - ndv, 2.) * sst(.887, .80, th);
    float lat = gline(xp, 1.4) * lod(fwidth(xp) * 2.) + gline(xm, 1.4) * lod(fwidth(xm) * 2.) * sst(.12, .30, th);
    c += (uCA * (fres * .9 + edge * .45 + sheen * .07 + lat * gz * .55 * uDome) + mix(cB, vec3(1.), .5 * (1. - hot)) * (g * 2.4 * (1. - .4 * hot))) * uK3.z; }

  // the highlights are held under white: where sheets pile up the hue stays (blue stays blue; in wrath a deep red with orange only on the hottest lines)
  c *= 1. / (1. + mix(.16, .42, hot) * max(c.r, max(c.g, c.b)));
  gl_FragColor = vec4(c * (lidOpen(atan(vL.y, vL.z)) * uGain * uLevel * holo()), 1.); }`;

export function build(ctx) {
  const P = ctx.P;
  const dome = () => { const g = new THREE.SphereGeometry(EYE.corneaR, 96, 32, 0, Math.PI * 2, 0, EYE.corneaCap); g.rotateX(Math.PI / 2); g.translate(0, 0, EYE.corneaZ); return g; };
  const KEY = new THREE.Vector3(-0.42, 0.5, 0.75).normalize();      // the key light of the glint and of the caustic, in the Eye's own axes: up, to the left, before it
  const uni = () => ({ uDepth: { value: 1 }, uRp: { value: 0.35 }, uBack: { value: P.back }, uDome: { value: 1 }, uK1: { value: new THREE.Vector4(1, 1, 1, 1) }, uK2: { value: new THREE.Vector4(1, 1, 1, 1) }, uK3: { value: new THREE.Vector4(1, 1, 1, 1) },
    uKeyG: { value: KEY.clone() }, uKeyB: { value: KEY.clone() }, uG2B: { value: new THREE.Matrix3() } });
  const back = ctx.mesh(dome(), ctx.material(BACK, { blend: 'dark', side: THREE.FrontSide, uniforms: uni() }), ctx.gaze, LAYER.LENS);
  const lens = ctx.mesh(dome(), ctx.material(LENS, { side: THREE.FrontSide, uniforms: uni() }), ctx.gaze, LAYER.LENS + 0.3);
  const q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  return { update(state) {
    const u = lens.material.uniforms, ub = back.material.uniforms;
    const rp = clamp(Math.max(P.pupilMin, state.pupilR) + P.pupilWrath * clamp(state.wrath), 0.12, 0.72);      // motion's pupil (api's map), never under the iris's own floor (see PARAMS)
    u.uGain.value = P.gain; u.uDepth.value = ub.uDepth.value = P.depth; u.uRp.value = ub.uRp.value = rp; ub.uBack.value = P.back; u.uDome.value = P.dome;
    u.uK1.value.set(P.fibre, P.mech, P.vessel, P.bold); u.uK2.value.set(P.caustic, P.well, P.heart, P.turn); u.uK3.value.set(P.limbus, P.motes, P.glint, P.far);
    q.copy(ctx.gaze.quaternion); u.uG2B.value.setFromMatrix4(m4.makeRotationFromQuaternion(q)); u.uKeyG.value.copy(KEY).applyQuaternion(q.invert());
    state.pub[NAME] = { back: P.back, key: KEY.toArray(), wellDepth: WELL + CORE, pupilR: rp }; } };
}
