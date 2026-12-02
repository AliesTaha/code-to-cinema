// v11 eyeswarm word: word.js: THE ONE BIG WORD OF LIGHT UNDER IT, and its entrances (lab/v11/eye/word/README.md; the trail: lab/v11/eye/word/NOTES.md).
// Contract (./api.js): build(ctx) -> { update(state) }. Layer WORD. Space: ctx.root (metres). ctx.opts.caption = { y, w, h, z, font } (metres from the Eye's
//   centre: the panel's middle is y under it, z before it; null = this Eye has no word: build nothing). state.word = { text ('' = none, '\n' between lines),
//   on 0..1 }. The same text and the same `on` give the same picture in any frame order: the texture is made from the text alone, the animation from `on`,
//   state.t and (if it is there) state.wordPast.
//   The owner: ONE big plain word or two, NOTHING else: no rule, no ticks, no strip, no clock. It never addresses anyone by name.
//
// ROUND 3 (the critics on the integrated Eye: "a fairground sign font with an extruded drop shadow and scanlines, the same in every state"; "the letters' fill has light
//   and dark horizontal bands"; "at a word change the old and the new overlap and read as nonsense"; "the caps touch the globe's lower rim"; "a blown patch at the blade's tip").
// WHAT IT IS. A letter is a WELL CUT IN THE AIR, in the globe's own plate-and-seam language: a hot LIP round its opening, DARK WALLS going back (they put the board out),
//   one STEP half way down with its own thin edge line, and at the bottom a FLOOR of light in one tone with a bright edge. Nothing is stacked behind or beside the letter:
//   no extruded side, no bands across it. The depth is real to the lens: step and floor are looked up along the lens's ray (and drawn a little along the rays from the
//   Eye's centre), so they slide inside the opening when the camera moves, and from under the board one looks up into each letter and sees its upper wall.
//   In wrath the SHAPE changes: the floor sinks to an ember and the lip burns heavier (a hollow, harsher letter). No rule, no ticks, no bracket.
// THE ENTRANCE: THE EYE WRITES IT (a pure function of `on`; it runs backwards as `on` falls). A blade of light comes out of the globe's foot, from the Eye's centre,
//   and sweeps the band from left to right; where it has passed the strokes ignite from their centre lines, FLICKER while they are hot, swell to full weight and cool,
//   and the well sinks to its depth. Nothing of a letter exists before the blade reaches it.
// WHEN THE WORD CHANGES (state.wordPast, index.js): ONE blade over BOTH words (its sweep is the two words' together). The old word stands, dimmed and unsteady, only
//   AHEAD of the blade and is put out where the blade passes; the new one exists only BEHIND it. The two never share a place, and there is never a blank frame.
//   A word that goes with nothing after it thins to its centre lines and goes out in tOut.
// It tells the others (state.pub.word): { text, on, strike (0..1: an order is being struck this instant), since (s since the word changed), box,
//   write: { k (0..1: the blade is out), target [x, y, z] (root axes, metres: where the blade stands on the band: motion may look there, light may aim there) } }.
import * as THREE from 'three';
import { LAYER, clamp, smooth } from './api.js';

export const NAME = 'word';
export const PARAMS = {
  gain: 1,          // its whole light
  face: 1.75,       // the floor of the well: the letter's own light, ONE tone
  rim: 2.0,         // the hot lip round the letter's opening
  wall: 0.9,        // the thin edge lines of the step and of the floor
  back: 0.22,       // the step's own dim light (between the lip and the floor)
  glow: 0.10,       // the lit air round the word
  dark: 0.92,       // how far the letter form (walls, and a thin keyline round it) puts out what is behind it (the pale board; 0 = none)
  depth: 0.34,      // metres: how deep the well is (towards the board)
  thread: 1.0,      // the blade of light from the Eye that writes the word (0 = none)
  cast: 0.022,      // the floor is also drawn along the rays from the Eye's centre, as a share of its distance from the Eye (depth seen from a far seat)
  scan: 0.3,        // how much of the hologram's scanline the letters take (0 = none: the critics read the full one as bands across the word)
  hot: 0.7,         // how much brighter a stroke is while it is being struck (the peak is clamped: flare discipline)
  age: 0.45,        // how long a stroke takes to cool behind the blade, as a share of the sweep
  size: 0.66,       // the capitals' height as a share of the panel's (two lines: half of it each, a little over)
  drop: 0.27,       // metres: the word stands this far under the panel's middle (round 3: the tops are 0.15 m lower than in round 2, the feet where they were)
  track: 0.055,     // letter spacing, in ems
  fill: 0.82,       // how much of the panel's width a line may take
  hush: 0.5,        // how much of its light it gives up while a head is close before the board (ask.hush: the fight shots)
  strike: 0.3,     // v11 eye5 integ p3: the share of `on` in which the whole word is written (the critics: half words that are other words, HOLD, REMAIN, BE, stood for several frames); and a word whose `on` falls with nothing after it goes out WHOLE, thinning, never un-typed (0 = round 4's writing over the whole of `on`, backwards as it falls)
  tIn: 0.17 /* v11 eye5 integ p3: (was 0.55: thirteen frames of half words; the director: 'the new one struck whole') */,        // seconds: the least time the writing takes when a word is cut in at full strength (needs state.wordPast)
  tClear: 0.125,    // v11 eye5 integ p2: seconds: at a change of word the old word goes out WHOLE in this time and only then is the new one struck (the fight's owner: at f89205 the board read LEAD HIM BACK, the head of one word and the tail of the other; 0 = round 3's one blade over both words)
  tOut: 0.25,       // seconds: the going out of a word that is cut off with nothing after it (needs state.wordPast)
};

const WORD = /* glsl */`
uniform sampler2D tW;
uniform float uOn, uOut, uDepth, uSdfM, uCast, uFace, uWall, uBack, uGlow, uRim, uTexW, uDark, uAge, uErase, uDim, uHot, uScanK;
uniform vec2 uSize, uEye, uSweep;
float sd(vec2 u, float l) { return (textureLod(tW, u, l).r - .5) * uSdfM; }      // metres to the letter's edge, + inside
void main() {
  vec2 u = vUv, p0 = vL.xy; vec3 rd = normalize(vL - vCamL); vec2 sl = rd.xy / max(-rd.z, .25);      // how far a metre of depth moves sideways, seen from this lens
  float pm = max(length(vec2(dFdx(vL.x), dFdy(vL.x))), length(vec2(dFdx(vL.y), dFdy(vL.y)))) + 1e-5;      // metres a pixel
  float l0 = max(log2(pm * uTexW / uSize.x), 0.);
  // the Eye writes it: this fragment's turn under the blade (0 = the first thing lit, 1 = the last), and how long ago the blade passed (0..1)
  vec2 e = p0 - uEye; float th = atan(e.x, -e.y), s = clamp((th - uSweep.x) / (uSweep.y - uSweep.x), 0., 1.);
  float a = clamp((uOn * (1. + uAge) - s) / uAge, 0., 1.), live = step(.001, a);
  float hot = 1. - sst(0., .75, a), ext = sst(.12, 1., a) * (1. - uOut);
  float thr = .085 * (1. - sst(0., .3, a)) + .11 * uOut;                                // the strokes ignite from their centre lines (and go out into them)
  // a word that is being replaced stands only AHEAD of the blade that writes the next one (uErase: the blade's angle; -10 = no blade), and is unsteady as it comes
  float er = sst(uErase, uErase + .016, th), nb = 1. - sst(.0, .16, th - uErase);
  float g5 = textureLod(tW, u, 5.5).g, g7 = textureLod(tW, u, 7.5).g, nr = sst(.003, .012, g7), dk = 0.; vec3 col = vec3(0.);
  if (nr > 0. && live > 0. && er > 0.) { float aa = max(pm * .8, .002), D = uDepth * ext, cs = uCast * ext;
    // the opening, and what is seen through it: the step half way down and the floor (each the same letter, smaller, where this lens's ray meets its depth)
    float s0 = sd(u, l0) - thr, face = sst(-aa, aa, s0);
    vec2 um = (uEye + (p0 + sl * (D * .5) - uEye) / (1. + .5 * cs)) / uSize + .5, uf = (uEye + (p0 + sl * D - uEye) / (1. + cs)) / uSize + .5;
    float sm = sd(um, l0 + .2) - thr - .026 * ext, sf = sd(uf, l0 + .3) - thr - .052 * ext;
    float ff = sst(-aa, aa, sf) * face, fm = sst(-aa, aa, sm) * face * (1. - ff), ew = max(.010, pm * .8), e2 = ew * .8;
    float lip = exp(-pow((s0 - ew) / ew, 2.)), lm = exp(-pow((sm - e2) / e2, 2.)) * fm, lf = exp(-pow((sf - ew) / ew, 2.)) * ff;
    float far = sst(30., 55., length(vL - vCamL));                                    // from a far seat the floor is pale and the word one stroke; close to, a deep plate inside lit edges
    float wh = 1. - .65 * uWrath, hk = hot * uHot;                                    // (in wrath it stays red: little white)
    col = mix(uCB, vec3(1.), (.28 + .22 * hot) * wh) * (lip * uRim * (1. + .45 * uWrath) * (1. + .6 * hk))
        + mix(mix(mix(uCA, uCC, .62), mix(uCC, uCB, .5), .22 + .78 * far), vec3(1.), (.08 * far + .3 * hot) * wh) * (ff * uFace * mix(.62, 1., far) * (1. - .5 * uWrath * far) * (1. + hk))
        + mix(uCB, uCC, .3) * (lf * uWall * 1.3) + mix(uCC, uCB, .35) * (lm * uWall) + mix(uCA, uCD, .4) * (fm * uBack);
    // struck: it flickers while it is hot; a word about to be put out flickers as the blade comes
    col *= (1. + (.42 * hot + .3 * nb) * sin(uTime * 57. + s * 23.)) * (1. - .45 * nb);
    float mg = max(.045, pm * 1.6); dk = sst(-mg - .03, -mg * .3, s0) * sst(0., .15, a); }
  // the lit air round it
  col += uCA * ((g5 * .5 + g7 * .5) * uGlow * sst(0., .6, a));
  float win = sst(0., .04, u.x) * sst(1., .96, u.x) * sst(0., .08, u.y) * sst(1., .92, u.y), go = (1. - uOut) * (1. - uOut);
  gl_FragColor = vec4(col * (mix(1., holo(), uScanK) * uGain * uLevel * win * go * er * uDim), dk * uDark * win * go * go * er * uDim);      // (One, OneMinusSrcAlpha: its light, and what it puts out behind it)
}`;

// THE BLADE: the light that writes the word. It comes from the Eye's centre, is seen from the globe's foot down to the letters' feet, and sweeps the band; the
//   air it has just crossed stays lit for a moment. It is drawn only while a word is being written (or un-written). (Round 3: its peak is 1.6, was 2.4: no blown tip.)
const BLADE = /* glsl */`
uniform float uOn, uAge, uThread, uYb; uniform vec2 uSweep;
void main() { vec2 e = vL.xy; float r = length(e), th = atan(e.x, -e.y), h = uOn * (1. + uAge), thh = mix(uSweep.x, uSweep.y, h);
  float pm = max(length(vec2(dFdx(vL.x), dFdy(vL.x))), length(vec2(dFdx(vL.y), dFdy(vL.y)))) + 1e-5;
  float k = sst(0., .05, uOn) * (1. - sst(.9, 1.02, h)), d = sin(clamp(th - thh, -1.5, 1.5)) * r, w = max(.03 + .010 * r, pm * 1.1);
  float blade = exp(-d * d / (w * w)) + .22 * exp(-d * d / (w * w * 30.)), wake = step(d, 0.) * exp(d / (.5 + .22 * r)) * .16;
  float rr = sst(uR * .80, uR * 1.12, r) * sst(uYb - .05, uYb + .3, e.y), fl = .85 + .15 * sin(uTime * 53. + r * 3.);
  gl_FragColor = vec4((mix(uCB, vec3(1.), .4) * (blade * 1.6 * fl) + uCC * wake) * (k * rr * uThread * holo() * uGain * uLevel), 1.); }`;
// ---- the letters' distance field (once for each text)
const INF = 1e20;
/** squared distance to the nearest 0 of f (W x H, 0 or INF), in place (Felzenszwalb) */
function edt(f, W, H) { const n = Math.max(W, H), g = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  const pass = len => { let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < len; q++) { let s; for (;;) { const p = v[k]; s = ((g[q] + q * q) - (g[p] + p * p)) / (2 * q - 2 * p); if (s <= z[k] && k > 0) k--; else break; } k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < len; q++) { while (z[k + 1] < q) k++; const p = v[k]; d[q] = (q - p) * (q - p) + g[p]; } };
  for (let y = 0; y < H; y++) { const o = y * W; for (let x = 0; x < W; x++) g[x] = f[o + x]; pass(W); for (let x = 0; x < W; x++) f[o + x] = d[x]; }
  for (let x = 0; x < W; x++) { for (let y = 0; y < H; y++) g[y] = f[y * W + x]; pass(H); for (let y = 0; y < H; y++) f[y * W + x] = d[y]; } }

export function build(ctx) {
  const P = ctx.P, C0 = ctx.opts.caption; if (!C0) return { update() {} };
  const C = { y: -4.4, w: 17.6, h: 2.0, z: 0, font: 'HaldenOswald', ...C0 };
  // the plane is a little larger than the word's box (uWordBox: C.w x C.h), for the glow and the depth seen from the side
  const MX = 0.4, PW = C.w + 2 * MX, PH = C.h + 2 * MX, CW = 4096, CH = Math.round(CW * PH / PW), PPM = CW / PW, SPREAD = 40;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const c2 = cv.getContext('2d', { willReadFrequently: true });
  const fontOf = px => `600 ${px}px ${C.font}, "Arial Narrow", sans-serif`, fontReady = () => { try { return document.fonts.check(`600 64px ${C.font}`); } catch (e) { return true; } };

  /** the text laid out: one or two lines of up to four words, centred, as large as the box lets them be */
  function layout(text) { let L = String(text).split('\n').map(s => s.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 2); if (!L.length) return null;
    const BW = C.w * PPM, BH = C.h * PPM, c = c2; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    const fit = lines => { const n = lines.length, cap0 = BH * (n === 1 ? P.size : P.size * 0.52); let px = cap0 / 0.74; c.font = fontOf(px);
      const wOf = l => { let w = 0; for (const ch of l) w += c.measureText(ch).width + P.track * px; return w - P.track * px; };
      const wmax = Math.max(...lines.map(wOf)); if (wmax > BW * P.fill) px *= BW * P.fill / wmax; return { lines, px, cap: px * 0.74 }; };
    let best = fit(L);
    if (L.length === 1) { const w = L[0].split(' '); if (w.length >= 2) { let two = null; for (let i = 1; i < w.length; i++) { const f = fit([w.slice(0, i).join(' '), w.slice(i).join(' ')]); if (!two || f.px > two.px) two = f; } if (two && two.cap > best.cap * 1.15) best = two; } }
    const { lines, px, cap } = best, n = lines.length, lead = cap * 1.38, y0 = CH / 2 + cap / 2 - (n - 1) * lead / 2 + P.drop * (n === 1 ? 1 : 0.5) * PPM; c.font = fontOf(px);
    return { px, cap, rows: lines.map((l, i) => { const G = []; let x = 0; for (const ch of l) { const w = c.measureText(ch).width; if (ch !== ' ') G.push({ ch, x, w }); x += w + P.track * px; } const W = x - P.track * px, x0 = CW / 2 - W / 2;
      for (const g of G) g.x += x0; return { y: y0 + i * lead, x0, x1: x0 + W, G }; }) }; }

  /** text -> { tex (R: distance field, G: the letters, for the glow), where its lines stand (metres in the plane), the blade's sweep (angles from the Eye) } */
  function make(text) { const lay = layout(text); if (!lay) return null; const c = c2;
    c.fillStyle = '#000'; c.fillRect(0, 0, CW, CH); c.fillStyle = '#fff'; c.font = fontOf(lay.px); c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    for (const r of lay.rows) for (const g of r.G) c.fillText(g.ch, g.x, r.y);
    const img = c.getImageData(0, 0, CW, CH).data, N = CW * CH, fo = new Float64Array(N), fi = new Float64Array(N);
    for (let i = 0; i < N; i++) { const inside = img[i * 4] > 127; fo[i] = inside ? 0 : INF; fi[i] = inside ? INF : 0; }
    edt(fo, CW, CH); edt(fi, CW, CH);
    const data = new Uint8Array(N * 4);
    for (let y = 0; y < CH; y++) { const yo = (CH - 1 - y) * CW; for (let x = 0; x < CW; x++) { const i = y * CW + x, o = (yo + x) * 4, al = img[i * 4] / 255;
      const s = al > 0.02 && al < 0.98 ? al - 0.5 : fo[i] > 0 ? -(Math.sqrt(fo[i]) - 0.5) : Math.sqrt(fi[i]) - 0.5;      // pixels, + inside
      data[o] = Math.round(clamp(0.5 + s / (2 * SPREAD)) * 255); data[o + 1] = img[i * 4]; data[o + 2] = 0; data[o + 3] = 255; } }
    const tex = new THREE.DataTexture(data, CW, CH, THREE.RGBAFormat, THREE.UnsignedByteType); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
    // metres in the plane (x right, y up, 0 = its middle)
    const mx = x => (x - CW / 2) / PPM, my = y => (CH / 2 - y) / PPM, capM = lay.cap / PPM, two = lay.rows.length === 2, tops = lay.rows.map(r => my(r.y - lay.cap)), ey = -C.y;
    let thL = 1e9, thR = -1e9, yb = 1e9; for (const r of lay.rows) { const yt = my(r.y - lay.cap), y1 = my(r.y); yb = Math.min(yb, y1);
      for (const x of [mx(r.x0), mx(r.x1)]) for (const y of [yt, y1]) { const th = Math.atan2(x, ey - y); thL = Math.min(thL, th); thR = Math.max(thR, th); } }
    return { tex, split: two ? 1 - ((lay.rows[0].y + lay.rows[1].y - lay.cap) / 2) / CH : -1, top: two ? [tops[1], tops[0]] : [tops[0], tops[0]], capM, sweep: [thL - 0.03, thR + 0.03], yb, mid: (tops[0] + yb) / 2, font: fontReady() }; }

  // a few texts are kept (the word, the one before it); the oldest goes
  const cache = new Map();
  const get = text => { let e = cache.get(text); if (e && !e.font && fontReady()) { e.tex.dispose(); cache.delete(text); e = null; }
    if (!e) { e = make(text); if (!e) return null; cache.set(text, e); if (cache.size > 4) { const k = cache.keys().next().value, o = cache.get(k); o.tex.dispose(); cache.delete(k); } }
    else { cache.delete(text); cache.set(text, e); } return e; };

  // (its light AND what it puts out behind it in one pass: colour One, OneMinusSrcAlpha; the frame's alpha is left alone, as in the blending law)
  const lightAndDark = m => { m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; m.needsUpdate = true; return m; };
  const slot = order => { const m = lightAndDark(ctx.material(WORD, { side: THREE.FrontSide, uniforms: { tW: { value: null }, uOn: { value: 0 }, uOut: { value: 0 }, uDepth: { value: 0.4 }, uErase: { value: -10 }, uDim: { value: 1 }, uHot: { value: 0.7 }, uScanK: { value: 0.3 }, uSdfM: { value: 2 * SPREAD / PPM },
      uCast: { value: 0.03 }, uEye: { value: new THREE.Vector2(0, -C.y) }, uFace: { value: 1 }, uWall: { value: 1 }, uBack: { value: 1 }, uGlow: { value: 1 }, uRim: { value: 1 }, uTexW: { value: CW }, uDark: { value: 0.8 }, uAge: { value: 0.45 },
      uSize: { value: new THREE.Vector2(PW, PH) }, uSweep: { value: new THREE.Vector2(-1, 1) } } }));
    const x = ctx.mesh(new THREE.PlaneGeometry(PW, PH), m, ctx.root, LAYER.WORD + order); x.position.set(0, C.y, C.z); x.visible = false; return { m, x }; };
  const NOW = slot(0.3), OLD = slot(0.1);
  // the blade's sheet: from the Eye's centre down to the plane's foot, in root axes (vL = root: the offset is in the geometry)
  const bm = ctx.material(BLADE, { side: THREE.FrontSide, uniforms: { uOn: { value: 0 }, uAge: { value: 0.45 }, uThread: { value: 1 }, uYb: { value: C.y - 1 }, uSweep: { value: new THREE.Vector2(-1, 1) } } });
  const BH2 = -C.y + PH / 2, bg = new THREE.PlaneGeometry(PW + 2, BH2); bg.translate(0, -BH2 / 2, C.z + 0.03); const blade = ctx.mesh(bg, bm, ctx.root, LAYER.WORD + 0.5); blade.visible = false;
  const show = (s, text, on, out, gain, sweep, erase, dim) => { const e = on > 0.001 && out < 0.999 && text ? get(text) : null; s.x.visible = !!e; if (!e) return null; const u = s.m.uniforms;
    const sw = sweep || e.sweep; u.tW.value = e.tex; u.uSweep.value.set(sw[0], sw[1]); u.uOn.value = on; u.uOut.value = out; u.uErase.value = erase ?? -10; u.uDim.value = dim ?? 1; u.uHot.value = P.hot; u.uScanK.value = clamp(P.scan);
    u.uGain.value = gain; u.uDepth.value = P.depth; u.uCast.value = P.cast; u.uFace.value = P.face; u.uWall.value = P.wall; u.uBack.value = P.back; u.uGlow.value = P.glow; u.uRim.value = P.rim; u.uDark.value = P.dark; u.uAge.value = Math.max(0.05, P.age); return e; };

  /** the owner: ONE big plain word or two. What is not that (more than two lines, or a digit in it: a name, a score, a list) is not drawn at all. */
  const plain = t => { t = String(t || ''); return /[0-9]/.test(t) || t.split('\n').filter(l => l.trim()).length > 2 ? '' : t; };
  const keyOf = w => (w && w.text && w.on > 0.02 ? plain(w.text) : '');
  return {
    update(state) { const w = state.word, text = plain(w.text); let on = text ? clamp(w.on) : 0, since = 1e3, old = null, gap = 0, k0 = text && on > 0.02 ? text : '';
      // when did the word change, and what stood there? (state.wordPast(dt) -> { text, on } dt seconds ago; a pure function: index.js)
      const past = typeof state.wordPast === 'function' ? state.wordPast : null;
      if (past) { try { const LOOK = Math.max(P.tIn + Math.max(0, P.tClear) /* v11 eye5 integ p2 */, P.tOut), STEP = 1 / 12, n = Math.ceil(LOOK / STEP); let lo = 0, hi = -1;
        for (let j = 1; j <= n; j++) { if (keyOf(past(j * STEP)) !== k0) { hi = j * STEP; lo = hi - STEP; break; } }
        if (hi > 0) { for (let i = 0; i < 5; i++) { const mid = (lo + hi) / 2; if (keyOf(past(mid)) !== k0) hi = mid; else lo = mid; } since = (lo + hi) / 2;
          let p = past(hi + 1 / 96); if (!keyOf(p)) for (const g of [1 / 24, 1 / 12, 1 / 6]) { const p2 = past(hi + g); if (keyOf(p2)) { if (keyOf(p2) !== k0) { p = p2; gap = g; } break; } }      // (a blank of a frame or two between two words: the word before it)
          if (keyOf(p) && keyOf(p) !== k0 && p.on > 0.05) old = { text: plain(p.text), on: clamp(p.on) };
          if (k0 && on > 0.02) on = old && P.tClear > 0 ? Math.min(on, clamp((since - P.tClear) / Math.max(P.tIn, 1e-3))) /* v11 eye5 integ p2: (the new word waits until the old one is out) */ : Math.min(on, Math.max(0.021, clamp(since / Math.max(P.tIn, 1e-3)))); } } catch (e) { /* no history: the word is driven by `on` alone */ } }
      let out0 = 0;      // v11 eye5 integ p3:
      if (P.strike > 0 && text) { let fall = false; if (past) { try { const p1 = past(1 / 24); fall = !!p1 && plain(p1.text) === text && clamp(p1.on) > clamp(w.on) + 1e-4; } catch (e) { /* no history */ } }      // v11 eye5 integ p3:
        if (fall) { out0 = smooth(1 - clamp(on / 0.9)); on = on > 0.002 ? 1 : 0; } else on = clamp(on / P.strike); }      // v11 eye5 integ p3: (going: the whole word thins and goes out; coming: written in the first third of `on`)
      // (hush: a head is close before the board: the word gives up half its light, so no bright slab of letters stands behind a head)
      const age = Math.max(0.05, P.age), gain = P.gain * (1 - clamp(P.hush) * clamp(+((state.ask && state.ask.hush) || 0)));
      // a change of word: ONE blade over both words; the old stands only ahead of it, the new only behind it
      const eo = old && k0 ? get(old.text) : null, en = text && on > 0.001 ? get(text) : null, sweep = en && eo ? [Math.min(en.sweep[0], eo.sweep[0]), Math.max(en.sweep[1], eo.sweep[1])] : en ? en.sweep : null;
      const h = on * (1 + age), thh = sweep ? sweep[0] + (sweep[1] - sweep[0]) * Math.min(h, 1) : 0, tO = Math.max(P.tOut, 1e-3);
      const ember = T => 0.14 + 0.86 * (1 - clamp(T / 0.085));      // a word that is no longer the word falls to an ember in two frames: the new, hot letters are read alone
      const e = show(NOW, text, on, out0 /* v11 eye5 integ p3 */, gain, sweep);
      if (eo && P.tClear > 0) show(OLD, old.text, old.on, smooth((since + gap) / P.tClear), gain, null, -10, ember(since + gap));      // v11 eye5 integ p2: (replaced: it thins and goes out whole, never cut by the blade: no frame holds letters of two words)
      else if (eo) show(OLD, old.text, old.on, smooth(gap / tO), gain, null, thh + 0.02, ember(since + gap));      // (replaced: it stands, an ember, only ahead of the blade)
      else show(OLD, old ? old.text : '', old ? old.on : 0, old ? smooth(since / tO) : 1, gain, null, -10, old ? ember(since) : 1);      // (nothing after it yet: it thins and goes out)
      // the blade, while the word is being written
      const wk = e && P.thread > 0.001 && on > 0.002 && h < 1.02 ? clamp(on / 0.05) * (1 - clamp((h - 0.9) / 0.12)) : 0; blade.visible = wk > 0; let write = { k: 0, target: [0, C.y, C.z] };
      if (e) { const yy = e.mid; write = { k: wk, target: [Math.tan(thh) * (-C.y - yy), C.y + yy, C.z] };
        if (wk > 0) { const u = bm.uniforms; u.uOn.value = on; u.uAge.value = age; u.uThread.value = P.thread; u.uGain.value = gain; u.uYb.value = C.y + Math.min(e.yb, eo ? eo.yb : e.yb); u.uSweep.value.set(sweep[0], sweep[1]); } }
      state.pub[NAME] = { text, on, strike: text ? Math.sin(Math.PI * on) : 0, since, write, box: { y: C.y - P.drop, w: C.w, h: C.h, z: C.z, depth: P.depth } };
    },
    dispose() { for (const e of cache.values()) e.tex.dispose(); cache.clear(); },
  };
}
