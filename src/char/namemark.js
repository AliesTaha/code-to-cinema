// namemark.js: the NAME a candidate carries, large enough to be read at any size (v11 r2, the piece "tags").
//   The owner, on the first rough cut of v11: "At this stage, there's no indication of these models. There are no tags. These models have no tags, right?"
//   Until now a unit's name stood on an enamel plate of 14 x 3 cm on its right breast (src/char/androidlook.js, the decal `tag`), and in graphite paint on its back.
//   A unit that is given a name now wears NAME BANDS instead: a strip of the visor's own black glass set into the shell, with the name behind the glass in the
//   stencil glyphs of the film's other marks (the glyph strip of androidlook.js's atlas: no new texture), lit in the colour of the unit's own eyes:
//       chest   across the top of the chest, under the collarbone seam (25.6 x 5.2 cm; GLM 5.4 stands 3.6 cm tall, KIMI K3.1 PRO 3.1 cm, DEEPSEEK V4 PRO 2.7 cm)
//       back    across the shoulder blades (26 x 6 cm; 4.2 cm, 3.1 cm, 2.7 cm)
//       helmL / helmR   on each side of the helmet, over the round side plate (short: the first word of the name, GLM 5.4 / KIMI / DEEPSEEK). OFF by default: with the
//                       chest and the back the four are named in every shot they can be told apart in, and a dark slot on the helmet reads as a second visor
//   The glass is part of the shell: it takes the room's reflections in its coat, the same grime creeps in at its rim, and the letters are emitters behind it (as the
//   eyes are behind the visor), far dimmer than the eyes, and they are lit only while the unit is: a unit that is switched off (its eyes dark: the cell before it wakes,
//   the end of the fall) has a dark band, and its name comes on with its eyes. Nothing floats: the band is found on the body's own surface (a ray at the bind-pose mesh, as every other
//   mark is placed), so it bends with the chest, is hidden by an arm that crosses it, and blurs with the body.
//   What gives way on a unit that wears the bands: the small plate (decal `tag`), the painted name on the back (decal `back`), the serial under the wordmark (the four
//   carried the same one); the HALDEN mark moves down its left breast, under the band; the service port on the right breast is under the glass.
//
//   androidlook.js calls three things (each under a line "// v11 r2 tags:"):
//     NAME_PARS, NAME_SURFACE     GLSL: the function, and what it does to the surface (hero shell only)
//     nameMarkUniforms()          the uniforms of one unit (added to createAndroidUniforms)
//     attachNameMark(look, { U, body, surfaceAt, DECALS, opts })     at the end of applyAndroidLook: places the bands and gives the look `setNameMark`
//   look.setNameMark(o)  o = false | { on, glow, paint, glass, white, short, chest, back, helm, colour } (all optional; NAME_MARK holds the defaults)
//       glow    radiance of a letter's stroke (the eyes' core is about 3.7)          paint   albedo of the letters under the room's light (x their colour)
//       glass   0..1 how black the band is (0 = no glass: the letters lie on the bare enamel)      white   0..1 how far the letters' colour is taken towards white
//       lum     the luminance every unit's letters are brought to (0 = leave it)      near, far   the light of a stroke close to the lens and far from it (x glow)
//       chest / back / helm   false to leave one out, or { y, w, h, ... } to move or size it (bind-pose metres)
//   The page can set the defaults before the film is built: ?k={"nameMark":{...}} (film.js hands K.nameMark to globalThis.__nameMark); {"nameMark":false} gives the
//   units their small plate back.
import * as THREE from 'three';

/** The defaults. Sizes are bind-pose metres (the X Bot at scale 1: +X its left, +Y up, +Z the way it faces). */
// (the director, at the merge: near 0.72 -> 0.45. In the face close-ups the band lies large at the foot of the frame, under the words in the visor: the words lead.)
export const NAME_MARK = { on: true, glow: 0.56, paint: 0.5, glass: 1, white: 0.22, lum: 0.56, halo: 0.22, near: 0.45, far: 1.35,
  chest: { y: 1.4425, w: 0.128, h: 0.026, fill: 0.70, depth: 0.085 },      // centre height, half width, half height, glyph height as a share of the band's, how far behind the hit point the surface may lie
  back: { y: 1.438, w: 0.130, h: 0.030, fill: 0.70, depth: 0.085 },
  helm: false,                                                             // { y: 1.7515, z: -0.012, w: 0.058, h: 0.0145, fill: 0.74, depth: 0.03 } puts a short band over each round side plate of the helmet: tried, and left off (HELM below)
  blockY: 1.384 };                                                         // where the HALDEN mark goes on a unit that wears the chest band (it was at 1.440)

// The glyph strip of androidlook.js's atlas (ATLAS there: size 1024, glyph cells of 64 x 96 px from y = 256, 16 to a row). If that atlas is laid out anew, these four numbers follow.
const AT = { size: 1024, x: 0, y: 256, w: 64, h: 96 };
/** The helmet's band, for whoever wants it: look.setNameMark({ helm: HELM }). */
export const HELM = { y: 1.7515, z: -0.012, w: 0.058, h: 0.0145, fill: 0.74, depth: 0.03 };
const NM = 4;                                                               // bands: chest, back, helmet left, helmet right
const CROP = 0.8, SPACE = 1.08;                                             // share of a glyph cell's width that holds the glyph (as the old plate used it); letter spacing
const ADV = (AT.w / AT.h) * CROP * SPACE;                                   // advance of one glyph / its height

export const NAME_PARS = /* glsl */`
#ifdef AND_HERO
#ifdef AND_SHELL
  uniform vec3 uNmO[${NM}], uNmT[${NM}], uNmB[${NM}], uNmN[${NM}];      // each band: a point on the shell, its tangent / half width, its bitangent / half height, the way it faces (bind space)
  uniform vec4 uNmG[${NM}];      // glyph half height (share of the band's half height), advance of one glyph (share of its half width), glyphs, their first slot in uGlyph
  uniform vec4 uNmD;             // per band: how far behind its point the surface may lie (m)
  uniform vec4 uNmL;             // light of a stroke (radiance), paint (albedo gain), glass 0..1, 1 = the unit wears the bands
  uniform vec4 uNmCol;           // the letters' colour, and the halo round them (share of the light)
  uniform vec4 uNmF;             // the light of a stroke is multiplied by x where the lens is close (a millimetre of body covers three pixels) and by y where it is far (four millimetres a pixel)
  // x: the glass, y: a letter's stroke, z: the gasket round the glass, w: the soft light round the letters
  vec4 andNameMark(vec3 p, vec3 n, vec3 dpx, vec3 dpy, float fp) {
    vec4 acc = vec4(0.0);
    for (int i = 0; i < ${NM}; i++) {
      vec3 d = p - uNmO[i]; float back = dot(d, uNmN[i]);
      vec2 uv = vec2(dot(d, uNmT[i]), dot(d, uNmB[i]));
      if (abs(uv.x) > 1.06 || abs(uv.y) > 1.25 || dot(n, uNmN[i]) < 0.22 || back > 0.02 || back < -uNmD[i]) continue;
      float kb = length(uNmB[i]), asp = kb / length(uNmT[i]), aa = fp * kb + 1e-4, r = 0.46;      // (in units of the band's half height)
      vec2 e = max(vec2(abs(uv.x) * asp, abs(uv.y)) - vec2(asp - r, 1.0 - r), 0.0); float dd = length(e) - r;
      float glass = 1.0 - smoothstep(-aa, aa, dd), gasket = (1.0 - smoothstep(0.045 - aa, 0.045 + aa, abs(dd + 0.03))) * step(dd, 0.06);
      float gy = uNmG[i].x, ax = uNmG[i].y, ng = uNmG[i].z, gx = (uv.x + 0.5 * ng * ax) / ax, cv = 0.5 - 0.5 * uv.y / gy, ink = 0.0, soft = 0.0;
      if (gx > 0.0 && gx < ng && cv > 0.0 && cv < 1.0) {
        float g = uGlyph[int(uNmG[i].w + floor(gx) + 0.5)], cu = 0.5 + (fract(gx) - 0.5) * ${(CROP * SPACE).toFixed(4)};
        vec2 at = (vec2(${AT.x}.0 + mod(g, 16.0) * ${AT.w}.0, ${AT.y}.0 + floor(g / 16.0) * ${AT.h}.0) + vec2(cu, cv) * vec2(${AT.w}.0, ${AT.h}.0)) / ${AT.size}.0;
        vec2 k = vec2(${(CROP * SPACE * AT.w / AT.size).toFixed(6)} / ax, ${(-0.5 * AT.h / AT.size).toFixed(6)} / gy);
        vec2 gdx = vec2(dot(dpx, uNmT[i]), dot(dpx, uNmB[i])) * k, gdy = vec2(dot(dpy, uNmT[i]), dot(dpy, uNmB[i])) * k;
        float tx = textureGrad(uAndDecal, at, gdx, gdy).r;
        ink = smoothstep(0.16, 0.46, tx) * step(abs(cu - 0.5), 0.47);
        soft = textureGrad(uAndDecal, at, gdx * 6.0 + vec2(0.006, 0.0), gdy * 6.0 + vec2(0.0, 0.006)).r; }
      float inner = 1.0 - smoothstep(-0.10 - aa, -0.10 + aa, dd);      // the letters keep clear of the rim
      acc = max(acc, vec4(glass, ink * inner, gasket, soft * inner));
    }
    return acc;
  }
#endif
#endif
`;

// What the band does to the surface. It stands at the end of the hero shell's part of androidlook.js FRAG_SURFACE, where every other property of the pixel is decided:
// andAlb, andRgh, andCoat, andCoatR, andF0, andMetal, andEmis, the relief andH0 / andHx / andHy, and the wear (andMid, andHi, andPw) are that code's own names.
export const NAME_SURFACE = /* glsl */`
    if (uNmL.w > 0.5) { vec4 andNm = andNameMark(andP, andN, andDPx, andDPy, andFp) * (1.0 - andIn);
      if (andNm.x + andNm.z > 0.0) { float andNg = andNm.x * uNmL.z, andNsm = smoothstep(0.42, 0.82, andFbm(andPw * 26.0 + 9.0)), andNdu = step(0.9985, andH1(floor(andPw * 2400.0))) * (1.0 - smoothstep(0.0003, 0.001, andFp));
        // the glass: smoked, smeared where it has been wiped, a little dust on it; whatever was under it (the service port, the old marks, the enamel's relief) is under it
        andAlb = mix(andAlb, vec3(0.0042, 0.0046, 0.0058) + 0.02 * andNdu, andNg); andRgh = mix(andRgh, 0.045 + 0.05 * andNsm + 0.2 * andNdu, andNg); andMetal *= 1.0 - andNg;
        andCoat = mix(andCoat, 1.0, andNg); andCoatR = mix(andCoatR, 0.06 + 0.06 * andNsm, andNg); andF0 = mix(andF0, 0.085, andNg);
        // v11 jaw jawpair2: (uNmF.z: 0 in every shot but those src/film/easyshots.js EASY_SATIN names. There the glass is satin: the mirror image of a desk lamp lay across a digit as a bright hair line. At 0 nothing changes: mix(x, y, 0.0) is x.)
        { float andNsat = max(uNmF.z, min(uNmF.w, 1.0)) /* v11 jaw10 jawstore10: (a unit with the gain has satin glass too: at a grazing angle her band held the sky as a pale patch before its letters came) */; andRgh = mix(andRgh, 0.42, andNsat * andNg); andCoatR = mix(andCoatR, 0.4, andNsat * andNg); andCoat = mix(andCoat, 0.1, andNsat * andNg); andF0 = mix(andF0, 0.03, andNsat * andNg); }
        andH0 *= 1.0 - andNg; andHx *= 1.0 - andNg; andHy *= 1.0 - andNg;
        // its gasket, and the dirt that creeps out of it
        andAlb = mix(andAlb, vec3(0.014), andNm.z); andRgh = mix(andRgh, 0.55, andNm.z); andCoat *= 1.0 - andNm.z;
        // the letters: emitters behind the glass in the colour of its eyes (a little uneven, as old ones are), a soft light round them in the glass, and their own pale body under the room's light
        // (a unit that is switched off, its eyes dark, has a dark band: the name comes on with its eyes. Close to the lens a stroke is many pixels wide and needs less
        //  light to be read than far off, where it is a pixel: uNmF)
        float andNl = andNm.y * (0.86 + 0.14 * andMid) * (1.0 - 0.6 * andNdu) * (1.0 - 0.25 * andNsm), andNon = clamp(uBrightness * max(uEyeGain.x, uEyeGain.y) * 2.2 - 0.1, 0.0, 1.0);
        andAlb = mix(andAlb, uNmCol.rgb * (uNmL.y * mix(0.3, 1.0, andNon)), andNl * mix(1.0, 0.75, uNmL.z));
        andEmis += uNmCol.rgb * ((1.0 + uNmF.w) /* v11 jaw10 jawstore9: setNameMark({ boost }): the letters' light raised for one unit in one shot */ * uNmL.x * andNon * mix(uNmF.x, uNmF.y, smoothstep(0.0004, 0.004, andFp)) * (andNl + uNmCol.a * andNm.w * andNm.x * (1.0 - andNm.y))); } }
`;

/** The uniforms of one unit (all off). */
export function nameMarkUniforms() { const v3 = () => Array.from({ length: NM }, () => new THREE.Vector3(0, -9, 0)), v4 = () => Array.from({ length: NM }, () => new THREE.Vector4(0.7, 0.1, 0, 16));
  return { uNmO: { value: v3() }, uNmT: { value: v3().map(v => v.set(1, 0, 0)) }, uNmB: { value: v3().map(v => v.set(0, 1, 0)) }, uNmN: { value: v3().map(v => v.set(0, 0, 1)) }, uNmG: { value: v4() },
    uNmD: { value: new THREE.Vector4(0.08, 0.08, 0.03, 0.03) }, uNmL: { value: new THREE.Vector4(0, 0, 1, 0) }, uNmCol: { value: new THREE.Vector4(1, 1, 1, 0.2) }, uNmF: { value: new THREE.Vector4(1, 1, 0, 0) } }; }

/** The first word of a name, for the helmet: 'GLM 5.4' stays whole (its number is its name), 'KIMI K3.1 PRO' -> 'KIMI', 'DEEPSEEK V4 PRO' -> 'DEEPSEEK'. */
export const shortName = n => { const w = String(n || '').toUpperCase().trim().split(/\s+/); return w.length > 2 ? w[0] : w.join(' '); };

/** Places the bands of one unit and gives its look `setNameMark`. Called at the end of applyAndroidLook. A unit without a name (the overseer, a spare) wears none.
 *  The name is read where the old plate read it (the unit's glyph slots 16 to 30: U.__name, centred there), so the band, the desk and the cell cannot disagree. */
export function attachNameMark(look, { U, body, surfaceAt, DECALS, opts = {} }) {
  const idx = name => DECALS.findIndex(d => d.name === name), dec = name => { const i = idx(name); return i >= 0 && body.decals ? { i, d: body.decals[i], def: DECALS[i] } : null; };
  const frame = (origin, dir, hw, hh, facing) => { const hit = surfaceAt(body, origin, dir); if (!hit) return null;
    const n = facing ? new THREE.Vector3(...facing) : hit.normal.clone(), t = new THREE.Vector3(0, 1, 0).cross(n).normalize(), b = n.clone().cross(t).normalize(); return { o: hit.point.clone(), t: t.divideScalar(hw), b: b.divideScalar(hh), n }; };
  const put = (i, f, g) => { if (!f) { U.uNmO.value[i].set(0, -9, 0); return; } U.uNmO.value[i].copy(f.o); U.uNmT.value[i].copy(f.t); U.uNmB.value[i].copy(f.b); U.uNmN.value[i].copy(f.n); U.uNmG.value[i].set(g[0], g[1], g[2], g[3]); };
  // glyph size in a band of half size (hw, hh): as tall as `fill` of the band, less for a long name so that all of it stands inside 0.9 of the band's width
  const fit = (count, hw, hh, fill) => { const gh = Math.min(fill * 2 * hh, 0.9 * 2 * hw / (count * ADV)); return [gh / (2 * hh), gh * ADV / hw]; };
  let was = null;                                                           // the old marks' own places, kept so that `setNameMark(false)` gives them back
  const setNameMark = (o = {}) => {
    const name = U.__name || '', P = o === false || o === 0 ? { ...NAME_MARK, on: false } : { ...NAME_MARK, ...(globalThis.__nameMark === false || globalThis.__nameMark === 0 ? { on: false } : globalThis.__nameMark || {}), ...o };
    const tag = dec('tag'), back = dec('back'), serial = dec('serial'), chest = dec('chest');
    if (!was) was = { tag: tag && U.uDcO.value[tag.i].clone(), back: back && U.uDcO.value[back.i].clone(), serial: serial && U.uDcO.value[serial.i].clone(), chest: chest && { o: U.uDcO.value[chest.i].clone(), t: U.uDcT.value[chest.i].clone(), b: U.uDcB.value[chest.i].clone(), n: U.uDcN.value[chest.i].clone() } };
    const on = !!P.on && !!name; U.uNmL.value.set(P.glow, P.paint, P.glass, on ? 1 : 0); look.nameMark = on ? P : null;
    // the letters: its eyes' colour, taken a third of the way to white so that it reads as light and not as a swatch (P.colour overrides)
    // (the film's own recipe for a unit's thoughts in its visor: film.js F.mindHot; the four then read equally well, each in its own hue)
    { const c = P.colour ? new THREE.Color(P.colour) : U.uEyeCol.value.clone().lerp(new THREE.Color(1, 1, 1), P.white), l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; if (!P.colour && P.lum) c.multiplyScalar(P.lum / Math.max(l, 1e-3));
      U.uNmCol.value.set(c.r, c.g, c.b, P.halo); U.uNmF.value.set(P.near, P.far, 0, P.boost || 0); }
    for (let i = 0; i < NM; i++) U.uNmO.value[i].set(0, -9, 0);
    const useChest = on && P.chest !== false, useBack = on && P.back !== false, useHelm = on && P.helm !== false;
    // what gives way (and comes back when the bands are taken off)
    if (tag && was.tag) U.uDcO.value[tag.i].copy(useChest ? new THREE.Vector3(0, -9, 0) : was.tag);
    if (back && was.back && (useBack || !on)) U.uDcO.value[back.i].copy(useBack ? new THREE.Vector3(0, -9, 0) : was.back);
    if (serial && was.serial) U.uDcO.value[serial.i].copy(useChest ? new THREE.Vector3(0, -9, 0) : was.serial);
    if (chest && was.chest) { const i = chest.i; if (useChest) { const h = chest.def.half, f = frame([chest.def.ray[0][0], P.blockY, 1], [0, 0, -1], h[0], h[1]); if (f) { U.uDcO.value[i].copy(f.o); U.uDcT.value[i].copy(f.t); U.uDcB.value[i].copy(f.b); U.uDcN.value[i].copy(f.n); } }
      else { U.uDcO.value[i].copy(was.chest.o); U.uDcT.value[i].copy(was.chest.t); U.uDcB.value[i].copy(was.chest.b); U.uDcN.value[i].copy(was.chest.n); } }
    if (!on) return look;
    const at = 16 + Math.floor((15 - name.length) / 2), short = P.short ?? shortName(name), n1 = name.startsWith(short) ? short.length : name.length;      // (the short name is the name's own first glyphs)
    if (useChest) { const c = { ...NAME_MARK.chest, ...(P.chest || {}) }; put(0, frame([0, c.y, 1], [0, 0, -1], c.w, c.h, [0, 0, 1]), [...fit(name.length, c.w, c.h, c.fill), name.length, at]); U.uNmD.value.x = c.depth; }
    if (useBack) { const c = { ...NAME_MARK.back, ...(P.back || {}) }; put(1, frame([0, c.y, -1], [0, 0, 1], c.w, c.h, [0, 0, -1]), [...fit(name.length, c.w, c.h, c.fill), name.length, at]); U.uNmD.value.y = c.depth; }
    if (useHelm) { const c = { ...NAME_MARK.helm, ...(P.helm || {}) }, g = [...fit(n1, c.w, c.h, c.fill), n1, at];
      put(2, frame([1, c.y, c.z], [-1, 0, 0], c.w, c.h), g); put(3, frame([-1, c.y, c.z], [1, 0, 0], c.w, c.h), g); U.uNmD.value.z = U.uNmD.value.w = c.depth; }
    return look; };
  look.setNameMark = setNameMark;
  setNameMark(opts.nameMark === undefined ? {} : opts.nameMark);
  return look;
}
