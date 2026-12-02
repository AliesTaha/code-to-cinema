// towers/heroface.js (v11 towers2). WHAT THE HERO REGISTER'S OWN FACE GAINS FOR THE WIDE AND THE MIDDLE DISTANCE: three pieces of GLSL that `register`'s plate shader
// (src/open2/register/rings.js NAMES_FRAG) takes in at three marked places, and two uniforms. The owner, 1 Dec: the hold's left third is "a slanted slab".
// ONLY THE RINGS THE LENS NEVER COMES NEAR: ring 24 and above (y from 24 m; the lens flies at y 9 to 13.5, 11 m off the wall: never nearer than 15 m to any of this).
// Rings 25 to 28 (the ring being written, the plate, the engraving, the words) are not touched by a single term: `tw_on` is 0 there, and it is 0 everywhere when the
// system `towers` is not built (uTwFace.x = 0: ?k={"o2skip":"towers"} or {"o2":{"towers":{"noFace":1}}}).
// What a ring from 24 up gains:
//   * A CELL'S SLIT in every second plate of the middle tier (0.44 x 1.0 m, dark glass in a reveal; one in fourteen lit cold, a few warm, a few stutter awake):
//     the hero Register is the newest: nearly all of it is still dark;
//   * THE LEVEL'S NUMBER (29 - ring: 5 at ring 24, 28 at the top) stencilled 2.6 m tall on three plates, twelve times round a ring (they turn with the ring);
//   * COURSES: runs of three plates of older or newer steel; an expansion joint every six plates; the rain's streaks hanging from the band over them;
//   * under every landing of the lift spine (towers/forms.js heroSpine; it does not turn: the rings slide through its light) a warm wash on the plates, and the
//     cabin's own pool of light climbing with it.
// Everything is band-limited on the pixel's footprint.
import * as THREE from 'three';

export const HERO_FACE = {
  /** shared with towers.js: uTwFace = [on, level of the slits, level of the washes, seconds of film]; uTwMast = [the spine's angle round the drum (rad, 0 = +Z towards +X),
   *  the first landing's y, metres from landing to landing, the top]; uTwCab = [x, y, z (O2 metres), candela] */
  uniforms: { uTwFace: { value: new THREE.Vector4(0, 1, 1, 0) }, uTwMast: { value: new THREE.Vector4(0, 24, 12, 174) }, uTwCab: { value: new THREE.Vector4(0, -999, 0, 0) },
    // v11 towers3: uTwSky = [the way TO the vast moon's lit limb (O2 axes), the hold's weight 0 .. 1]; uTwSkyE = that light's colour x lux (already times the hold's weight)
    uTwSky: { value: new THREE.Vector4(0, 1, 0, 0) }, uTwSkyE: { value: new THREE.Vector3(0, 0, 0) },
    // v11 towers4: the sky alone as a cube (skyr5's rig.skyMirror) for the glass of the slits, and whether it is there
    tTwMirror: { value: null }, uTwMir: { value: 0 },
    // v11 towers6: uTwLamp = the gantry's two work lamps [x, y, z (O2 m), candela]; uTwWho = the one room the 4K still can read somebody in [ring, plate (0 .. 156), tier, on]
    uTwLamp: { value: [new THREE.Vector4(0, -999, 0, 0), new THREE.Vector4(0, -999, 0, 0)] }, uTwWho: { value: new THREE.Vector4(0, 0, 0, 0) },
    // v11 towers7: THE FILM'S OWN ANDROID as two silhouettes side by side (towers.js bakes them once from metro/unit.js's unit: left half facing the slit, right half turned away; R = its body, B = its visor), and whether it is there
    tTwWhoTex: { value: null }, uTwWhoOn: { value: 0 } },
  // v11 towers8: THE CAST BAND (register/rings.js BAND_FRAG: HALDEN / RELEASE REVIEW, cast twelve times round every ring) takes the machine's two lamps as the plates do: the searchlight's
  //   spot holds on the words of ring 25 or 26 during the hold, a metre off the steel: it rakes the cast letters. Nothing under y 13: ring 27's band, the one the lens reads, is not touched.
  bandDecl: /* glsl */`uniform vec4 uTwLamp[2]; uniform vec4 uTwFace;`,
  band: /* glsl */`
  if (uTwFace.x > 0.5) for (int i = 0; i < 2; i++) { vec3 Lv = uTwLamp[i].xyz - vP; float d2 = dot(Lv, Lv); if (uTwLamp[i].w > 0.0 && d2 < 196.0) { float dl = sqrt(d2), rng = 1.0 - smoothstep(8.0, 14.0, dl); c += litBy(s, Lv / dl, vec3(0.94, 0.97, 1.0) * uTwLamp[i].w * rng / max(d2, 0.3)) * smoothstep(12.6, 14.4, vP.y); } }
`,
  get bandUniforms() { return { uTwLamp: this.uniforms.uTwLamp, uTwFace: this.uniforms.uTwFace }; },
  decl: /* glsl */`
uniform vec4 uTwFace, uTwMast, uTwCab, uTwSky; uniform vec3 uTwSkyE; uniform samplerCube tTwMirror; uniform float uTwMir; uniform vec4 uTwLamp[2], uTwWho; uniform sampler2D tTwWhoTex; uniform float uTwWhoOn;
float twCover(float x, float h, float px) { px = max(px, 1e-4); return clamp((min(x + 0.5 * px, h) - max(x - 0.5 * px, -h)) / px, 0.0, 1.0); }
float twBx(vec2 p, vec2 c, vec2 h, vec2 px) { return twCover(p.x - c.x, h.x, px.x) * twCover(p.y - c.y, h.y, px.y); }
float twDigit(vec2 p, float d, vec2 px) { int n = int(d + 0.5); const int SEG[10] = int[10](126, 48, 109, 121, 51, 91, 95, 112, 127, 123); int m = SEG[n]; float s = 0.0;
  if ((m & 64) != 0) s = max(s, twBx(p, vec2(0.0, 0.88), vec2(0.36, 0.11), px)); if ((m & 1) != 0) s = max(s, twBx(p, vec2(0.0, 0.0), vec2(0.30, 0.10), px)); if ((m & 8) != 0) s = max(s, twBx(p, vec2(0.0, -0.88), vec2(0.36, 0.11), px));
  if ((m & 2) != 0) s = max(s, twBx(p, vec2(-0.39, 0.46), vec2(0.11, 0.33), px)); if ((m & 32) != 0) s = max(s, twBx(p, vec2(0.39, 0.46), vec2(0.11, 0.33), px));
  if ((m & 4) != 0) s = max(s, twBx(p, vec2(-0.39, -0.46), vec2(0.11, 0.33), px)); if ((m & 16) != 0) s = max(s, twBx(p, vec2(0.39, -0.46), vec2(0.11, 0.33), px));
  return s; }
`,
  /** after the surface `s` is made, before regShade(s) */
  // v11 towers4 (the director, on round 3's hold: "a giant blocky seven-bar numeral ... a patchwork quilt with scattered lit squares: pixel art beside the engraved plate"):
  //   * THE NUMBERS are in the Register's OWN LETTER: its glyph atlas (register/atlas.js: the distance fields the names are cut from), 2.1 m capitals, as a raised cast figure
  //     (its flanks turn the light) with worn white on its face. Three plates wide, twelve times round a ring.
  //   * THE QUILT is calmed: a course's tone differs by a third of what it did (0.87 .. 1.13); the streaks and the joints carry the wear.
  //   * A CELL IS A SLIT WITH DEPTH: 0.24 x 1.04 m in a reveal 0.18 m deep, two bars and four flats in it, and BEHIND IT A ROOM: the sight line is followed to the room's
  //     far wall, so from below one looks up at its lamp, and the reveal's far cheek shows at a slant. One column of cells every second plate on every tier: three FLOORS a
  //     ring. EVERY cell is faintly alive (a pilot light, each of its own level); by rows about one row in five is lit cold, one in six warm; a few stutter; in one row in
  //     ten the light goes out cell by cell and comes back. The glass of a slit holds the sky alone (skyr5's mirror).
  //   * RINGS 25 TO 28: as in round 3 (hold only, beyond 15 m), a third of the contrast.
  surf: /* glsl */`
  float tw_far = uTwFace.x * step(ring, 24.5), tw_low = uTwFace.x * (1.0 - step(ring, 24.5)) * uTwSky.w * smoothstep(13.0, 17.0, length(cameraPosition - (vP + uO2))), tw_on = max(tw_far, tw_low), tw_lit = 0.0, tw_dirt = 0.0, tw_glass = 0.0; vec3 tw_emit = vec3(0.0), tw_spill = vec3(0.0);
  // v11 towers6: THE LOW RINGS ALIVE IN THE HOLD, WITHOUT CELLS (the director: "the lower-left half is still a large dark ribbed mass"). tw_hold = the hold's weight on rings 25 to 28:
  //   0 at every frame of the flight outside the hold. Here: RAIN SHEETING down the plates (a film that runs in sheets on the film's clock: its mirror is what the raking light finds).
  float tw_hold = uTwFace.x * uTwSky.w * (1.0 - step(ring, 24.5));
  if (tw_hold > 0.0) { float sh = smoothstep(0.02, 0.30, fbm(vec2(vUV.x * PW * 0.9 + ring * 3.0, vUV.y * 0.35 + uTwFace.w * 1.6), px * 0.9)); s.rough = mix(s.rough, 0.10, 0.55 * sh * tw_hold); s.coat = mix(s.coat, 1.0, 0.6 * sh * tw_hold); }
  if (tw_on > 0.0) { float arc = vUV.x * PW; vec2 tpx = max(vec2(fwidth(arc), fwidth(vUV.y)), vec2(1e-4)); float fw = smoothstep(0.004, 0.020, px) * tw_on;
    float crs = h21(vec2(floor((pj + ring * 2.0) / 3.0), tier + ring * 5.0)); s.f0 *= mix(1.0, 0.87 + 0.26 * crs, fw); s.albedo *= mix(1.0, 0.90 + 0.20 * crs, fw); s.rough = clamp(s.rough + 0.05 * (crs - 0.5) * fw, 0.08, 0.95);
    float m6 = mod(pj, 6.0), jd = m6 < 0.5 ? fx + 0.5 * PW : m6 > 4.5 ? 0.5 * PW - fx : 9.0, jn = twCover(jd, 0.035, tpx.x) * fw; s.albedo *= 1.0 - 0.85 * jn; s.f0 *= 1.0 - 0.8 * jn; s.occ *= 1.0 - 0.6 * jn;
    float hang = exp(-(4.2 - vUV.y) * 0.45), st = fbm(vec2(arc * 1.7 + ring * 9.0, vUV.y * 0.05), tpx.x * 1.7) + 0.5 * fbm(vec2(arc * 6.1, vUV.y * 0.11 + ring), tpx.x * 6.1);
    tw_dirt = smoothstep(0.02, 0.34, st + 0.42 * hang - 0.12) * (0.35 + 0.65 * max(hang, 0.25)) * fw; s.albedo = mix(s.albedo, s.albedo * 0.5 + vec3(0.014, 0.009, 0.005), tw_dirt); s.f0 *= 1.0 - 0.5 * tw_dirt; s.rough = clamp(s.rough + 0.2 * tw_dirt, 0.08, 0.95);
    if (tw_far > 0.5) {
      // the level's number, cast in the Register's own letter
      float gi = mod(pj, 13.0), inNum = step(gi, 2.5) * step(pj, 155.5);
      if (inNum > 0.5) { const float KN = 95.0; float lvl = 29.0 - ring, X = (gi + fx / PW + 0.5) * PW - (1.8 - ADV * KN), gs = X + GX0 * KN, cs = floor(gs / (ADV * KN)), gy = (vUV.y - 1.055 + 0.005 * KN) / (0.032 * KN);
        if (cs >= 0.0 && cs < 2.0 && gy > 0.0 && gy < 1.0) { vec3 g = glyph(27.0 + (cs < 0.5 ? floor(lvl / 10.0) : mod(lvl, 10.0)), vec2(gs / (ADV * KN) - cs, gy)); float d = g.x * KN, pmN = max(tpx.x, tpx.y) * 1000.0, hw = 1.5 * KN, num = cover(d, hw, pmN), flank = cover(d - hw, 0.22 * hw, pmN) * (1.0 - num);
          float wear = 0.45 + 0.55 * smoothstep(-0.15, 0.2, st + 0.15); s.albedo = mix(s.albedo, vec3(0.34, 0.35, 0.35) * wear, num * 0.8); s.f0 = mix(s.f0, vec3(0.30, 0.32, 0.36), flank); s.rough = clamp(mix(s.rough, 0.55, num), 0.08, 0.95); s.coat *= 1.0 - 0.6 * num;
          s.N = normalize(s.N + (Tg * g.y + vec3(0.0, 1.0, 0.0) * g.z) * 0.9 * flank); s.occ *= 1.0 - 0.35 * flank; tw_emit += uWinCol * 0.07 * uTwFace.y * num * wear; } }
      // a cell: a slit with depth, a room behind it
      float yc = tier * 1.4 + 0.7, isCell = step(mod(pj, 2.0), 0.5) * (1.0 - inNum), sl = isCell * twBx(vec2(fx, vUV.y), vec2(0.0, yc), vec2(0.12, 0.52), tpx);
      float spw = isCell * exp(-max(abs(fx) - 0.12, 0.0) / 0.28) * exp(-max(abs(vUV.y - yc) - 0.52, 0.0) / 0.30);
      if (max(sl, spw) > 0.003) { float pl157 = mod(pj, 157.0), row = ring * 3.0 + tier, rk = mod(row * 7.0 + 3.0, 16.0), share = rk < 3.5 ? 0.55 : rk < 6.5 ? 0.50 : 0.08, wsh = rk < 3.5 ? 0.06 : rk < 6.5 ? 0.92 : 0.30;      /* v11 towers5: (which rows are lit: whole numbers, so that towers.js's cards of light in the air stand before the same rows: rowKind() there) */
        vec2 id = vec2(pl157, row * 7.3); float h1 = h21(id + 3.1), h2 = h21(id * 1.7 + 9.3), h3 = h21(id * 2.3 + 1.7), tt = uTwFace.w, lit = step(h1, share), warm = step(h2, wsh);
        if (h11(row * 7.7 + 0.3) > 0.90) { float fr = mod(tt * 10.0 + h11(row) * 314.0, 314.0); lit = max(lit, step(h1, 0.8)) * (1.0 - step(pl157, fr) * step(fr - 157.0, pl157)); }
        float wake = (1.0 - lit) * step(0.975, h3) * step(0.42, h11(floor(tt * 9.0 + h2 * 40.0) + h1 * 77.0)) * (0.35 + 0.65 * h11(floor(tt * 24.0) + h3 * 31.0));
        // (every cell's pilot light: faint, cold, each its own level; then the room's own light)
        float one = uTwWho.w * step(abs(ring - uTwWho.x), 0.5) * step(abs(pl157 - uTwWho.y), 0.5) * step(abs(tier - uTwWho.z), 0.5), brt = max(step(0.972, h21(id * 3.1 + 5.5)) * (1.0 - step(0.5, wake)), one), lvlC = 0.55 + 0.60 * h3 + (1.2 + 1.1 * h3) * lit + 1.6 * wake + 3.4 * brt + 2.0 * one;      /* v11 towers5: (the director: "calmer and plainer ... a dimmer face was not [right]": every cell's pilot light counts at the hold's exposure now (0.42 .. 0.92; it was 0.16 .. 0.42), a lit room is 1.6 .. 3.2, and about one room in thirty-five is BRIGHT with somebody standing in it) */ vec3 hue = mix(uWinCol, vec3(1.0, 0.56, 0.20), lit > 0.5 ? warm : wake > 0.0 ? step(0.5, h2) : brt > 0.5 ? 0.55 : step(0.68, h2) * 0.85 + 0.08), glow = hue * 4.6 * lvlC * uTwFace.y;
        // the sight line through the slit: where it meets the inner edge of the reveal (0.18 m in) and the room's far wall (1.3 m in)
        vec3 dpx = dFdx(vP), dpy = dFdy(vP); float dux = dFdx(vUV.x), duy = dFdy(vUV.x), dvx = dFdx(vUV.y), dvy = dFdy(vUV.y), det = dux * dvy - duy * dvx; vec3 Tu = normalize((dpx * dvy - dpy * dvx) * (det < 0.0 ? -1.0 : 1.0) + Tg * 1e-6);
        float vn = max(dot(V, Ng), 0.14); vec2 vq = vec2(dot(V, Tu), V.y) / vn, pin = vec2(fx, vUV.y - yc) - vq * 0.18, pbk = vec2(fx, vUV.y - yc) - vq * 1.3;
        float open = twBx(pin, vec2(0.0), vec2(0.12, 0.52), tpx), room = 0.62 + 1.0 * exp(-dot(pbk - vec2(0.0, 0.75), pbk - vec2(0.0, 0.75)) / 0.55) + 0.25 * exp(-pbk.y * pbk.y / 0.5);
        float nearW = clamp(1.0 - tpx.x / 0.03, 0.0, 1.0), flats = 1.0 - 0.85 * twCover((fract((vUV.y - yc + 0.52) / 0.208) - 0.5) * 0.208, 0.018, tpx.y) * clamp(1.0 - tpx.y / 0.05, 0.0, 1.0), bars = 1.0 - 0.85 * twCover(abs(fx) - 0.04, 0.011, tpx.x) * nearW;
        // (somebody in a bright room: a head and shoulders dark against its far wall, where the sight line meets it)
        // v11 towers6: SOMEBODY IN A BRIGHT ROOM is the film's android: a round helmet, a neck, the shoulders' slope, 0.45 m behind the slit (the sight line is followed there), dark against
        //   the room, a cold glint where its visor is. In the ONE room (uTwWho) it stands at the slit and TURNS AWAY through the hold: the glint slides off the helmet, the helmet narrows to its
        //   profile, and it steps back into the room (it is smaller, and lower in the slit).
        /* v11 towers8: (THE TURN IS OUT: the unit's front and back are one silhouette (the baked halves cover 0.4093 and 0.4095 of the mask) and differ by a visor band two pixels tall at the film's 4K: it cannot read at the film's size. The figure stands at the slit, facing it.) */
        float trn = 0.0, dep = 0.16; vec2 pf = vec2(fx, vUV.y - yc) - vq * dep, hc = vec2(0.02 * (h2 - 0.5) - 0.05 * trn, 0.30),      /* (look 1 of round 6: at 0.45 m in, the hold's lens, which looks up at 55 degrees, saw only its feet's place: it stands AT the slit now, 0.16 m in) */ pq = (pf - hc) / (1.0 - 0.18 * trn);
        float helm = 1.0 - smoothstep(0.098, 0.108, length(pq * vec2(1.0 + 0.35 * trn, 1.0))), neck = (1.0 - smoothstep(0.035, 0.045, abs(pq.x))) * step(pq.y, 0.0) * step(-0.16, pq.y), shl = (1.0 - smoothstep(0.0, 0.012, abs(pq.x) - (0.07 + 0.85 * clamp(-0.13 - pq.y, 0.0, 0.16)))) * step(pq.y, -0.13);
        float who = brt * clamp(max(helm, max(neck, shl)), 0.0, 1.0), visor = brt * helm * (1.0 - smoothstep(0.012, 0.022, abs(pq.y - 0.015))) * (1.0 - smoothstep(0.05, 0.085, abs(pq.x + 0.09 * trn))) * (1.0 - trn);
        // v11 towers7: (the film's own unit, when its silhouettes are baked: the mask is 0.70 m wide and 0.875 m tall, the helmet's middle 0.165 m under its top)
        if (uTwWhoOn > 0.5) { vec2 mu = vec2(pq.x / 0.70 + 0.5, (pq.y + 0.71) / 0.875); if (mu.x > 0.0 && mu.x < 1.0 && mu.y > 0.0 && mu.y < 1.0) { vec4 mm = texture2D(tTwWhoTex, mu); who = brt * mm.r; visor = brt * mm.b * 0.9; } else { who = 0.0; visor = 0.0; } }
        // v11 towers7: THE ROOM: a bench along its far wall (seen level or from above), a ceiling grille and the slit's own shaft of light slanting across wall and ceiling (seen from below, as the hold does)
        { float bench = (1.0 - smoothstep(0.0, 0.02, abs(pbk.y + 0.50) - 0.07)) * step(abs(pbk.x), 0.9), grille = step(0.9, pbk.y) * (0.75 + 0.25 * step(0.5, fract(pbk.x * 6.0))) , shaft = (1.0 - smoothstep(0.05, 0.11, abs(pbk.x * 0.55 + pbk.y - 0.55))) * 0.9;
          room = room * (1.0 - 0.6 * bench) * mix(1.0, grille, step(0.9, pbk.y)) + shaft * brt; }
        float inside = mix(0.62, room * (1.0 - 0.92 * who) + 0.9 * visor, open);      /* (look 1 of round 5: seen at a slant, as most of the slab is in the hold, a slit showed only its cheek at 0.22: the pilots were raised and nothing was seen of it. The cheek is lit by its room: 0.62) */ tw_lit = sl; tw_glass = sl; tw_emit += glow * sl * inside * flats * bars; tw_spill = glow * spw * (1.0 - sl) * step(1.0, lvlC);
        s.albedo = mix(s.albedo, vec3(0.004), sl); s.f0 = mix(s.f0, vec3(0.05), sl); s.rough = mix(s.rough, 0.08, sl); s.coat = mix(s.coat, 1.0, sl); s.N = normalize(mix(s.N, Ng, sl)); } } }
`,
  /** after `vec3 c = regShade(s);` */
  emit: /* glsl */`
  // v11 towers6: the gantry's two work lamps on the plates they are aimed at (close to the wall: they RAKE the cast names; hooded: nothing of them under y 13)
  if (uTwFace.x > 0.5) for (int i = 0; i < 2; i++) { vec3 Lv = uTwLamp[i].xyz - vP; float d2 = dot(Lv, Lv); if (uTwLamp[i].w > 0.0 && d2 < 196.0) { float dl = sqrt(d2), rng = 1.0 - smoothstep(8.0, 14.0, dl); c += litBy(s, Lv / dl, vec3(0.94, 0.97, 1.0) * uTwLamp[i].w * rng / max(d2, 0.3)) * smoothstep(12.6, 14.4, vP.y); } }
  if (tw_hold > 0.0) {
    // THE PLANET'S AND THE CLOUD'S LIGHT RAKING THE NAMES: a cold light from high along the face and a warm one from low along it the other way: 12 and 14 degrees off the steel, so every
    //   trench, bolt and seam has a lit lip and a shadow
    vec3 Lr = normalize(Tg * 0.80 + vec3(0.0, 0.55, 0.0) + Ng * 0.21), Lw = normalize(-Tg * 0.85 + vec3(0.0, 0.22, 0.0) + Ng * 0.22);
    c += (litBy(s, Lr, vec3(0.60, 0.72, 1.0) * 2.1) + litBy(s, Lw, vec3(1.0, 0.70, 0.40) * 1.2)) * tw_hold * uTwFace.z;      /* v11 towers9: (half of round 6's 4.2 and 2.4: the director: the lower left "went darker again than towers6's lit wet steel"; round 7's was 1.5 and 0.9) */      /* v11 towers7: (was 4.2 and 2.4: the low rings out-shone the moon; the searchlight is their light now) */
    // (v11 towers7: the running lights along the seams are OUT: the director: "the seam lights you cannot find: take them out")
    // the lit rows' glow spilling down from the rings above
    c += (s.albedo * 6.0 + s.f0 * 0.5) * vec3(0.55, 0.66, 1.0) * 0.9 * exp(-(24.0 - vP.y) / 3.5) * tw_hold; }
  if (tw_on > 0.0) {
    // v11 towers3: the vast moon's lit limb: a hard warm-white light on the wet steel that faces it (the limb of the face), while the lens is on the sky
    if (uTwSky.w > 0.0) c += litBy(s, normalize(uTwSky.xyz), uTwSkyE) * tw_on;
    if (tw_far > 0.5) { vec2 mq = vP.xz - uDrum.xy; float da = atan(mq.x, mq.y) - uTwMast.x; da -= 6.2831853 * floor(da / 6.2831853 + 0.5); float mx = da * uDrum.w;
      // under every landing of the spine: its lamps wash the plates (the rings slide through the light)
      if (abs(mx) < 9.0 && vP.y > uTwMast.y - 12.0 && vP.y < uTwMast.w) { float under = uTwMast.z - mod(vP.y - uTwMast.y, uTwMast.z); c += vec3(1.0, 0.58, 0.22) * 2.2 * uTwFace.z * exp(-under / 3.2) * exp(-mx * mx / 9.0) * (s.albedo * 9.0 + s.f0 * 0.9) * (1.0 - 0.55 * tw_dirt); }
      // the cabin's own pool
      vec3 Lv = uTwCab.xyz - vP; float d2 = dot(Lv, Lv); if (uTwCab.w > 0.0 && d2 < 400.0) { float dl = sqrt(d2), rng = 1.0 - smoothstep(12.0, 20.0, dl); c += litBy(s, Lv / dl, vec3(1.0, 0.60, 0.26) * uTwCab.w * rng / max(d2, 1.0)); }
      c += tw_spill * 0.035 * (s.albedo * 8.0 + 0.3 * s.f0); }
    // v11 towers4: (a slit is glass before a room: the room's light, and on the glass the sky alone, most at a slant)
    vec3 gl = vec3(0.0); if (uTwMir > 0.5 && tw_glass > 0.0) { float nv = max(dot(V, Ng), 0.0); gl = textureLod(tTwMirror, reflect(-V, Ng), 1.5).rgb * (0.05 + 0.95 * pow(1.0 - nv, 5.0)) * 0.8; }
    c = c * (1.0 - tw_lit) + tw_emit + gl * tw_glass; }
` };
