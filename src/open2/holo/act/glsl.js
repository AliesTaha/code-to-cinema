// act/glsl.js (v11 holo act; THE ACT BUILDER'S FILE). THE SCORE IN THE SHARED CHUNK. act.js is built FIRST (api.js) and puts this round P.GLSL, so that every part that
// places and paints with the shared chunk (holoMD, holoColour, holoPoint) follows the owner's choreography WITHOUT A LINE OF ITS OWN.
// ROUND 3 (the act, 1 Dec 07:00; the director's verdict 3 and 6, CRITICS_R2.md): THE MORPH IS THE SCREEN'S OWN PIXELS LIFTING OFF.
//   The screen is a grid of CELLS (uActM.w across: 0.28 m). Every cell has ONE instant at which it leaves the plane: actDepAt(uv), a wave that starts at the speaker's
//   FACE and runs outwards to the screen's corners (the head first, never last). Until then the board draws the cell (act/board.js); from then on the cell is a MOTE
//   (act/motes.js) and the figure may draw there. There is no dark sheet, no ghost and no instant at which nobody draws the speaker.
//   holoMD(uv)      .y (the relief) x actRise(uv): EXACTLY ZERO until the cell has left, then it grows over uActM.z seconds;
//                   .x (the matte) x actOwn(uv) (0 while the board still shows the cell) x (1 - actGone(uv)) (THE BURST: a soft porous band, never an edge)
//   holoColour(uv)  turned to gold by the travelling front (actGildAt), with a narrow band of heat at the front's head and where the body is about to let go
//   holoMDraw, holoColourRaw: the architect's own, untouched (a part that must not follow the score calls these).
// FOR A PART THAT PAINTS WITH ITS OWN NUMBERS (figure's hull, light's glow): take these, all functions of the PICTURE's uv of the point (as the eye point sees it):
//   actOwn(uv), actRise(uv), actGone(uv)        as above
//   actGildAt(uv)   0 .. 1: how far THIS point is gold. ROUND 3: the front is CURVED AND RAGGED (it runs outwards from the far shoulder over the form to the pointing
//                   hand; it was a straight vertical seam through the face)
//   actHeat(uv)     0 .. 1: the narrow band of heat (the front's head; and the band that is about to let go). Add light by it; CAP it: the face must stay readable
//   actCaustic(uv)  0.75 .. 1.6: slow moving caustic light for the gold      actHue(l) / actGoldHue(l): the hologram's light / gold at a brightness l (0 .. 1)
//   actArm(uv)      1 on the pointing arm (the picture's left of u 0.40), 0 on the body
//   actBoardColour(uv, matte)   what the SCREEN shows at uv this instant (the room draining to the hologram's violet while the speaker gets BRIGHTER and turns to light)
// EVERY uAct* IS NEUTRAL AT 0 (a material that does not carry them draws as the architect's chunk did). They live in P.U (act.js adds them): `{ ...P.U }` has them.
//   uActPre   1 from the first frame to the end of the morph (the cells' clock counts), 0 afterwards (everything is the figure's)      uActBar  always 0
//   uActM     [second at which the first cell leaves, the wave's length in seconds, the relief's growing time in seconds, cells across the screen]
//   uActGrade [the room's drain 0 .. 1, the speaker's drain 0 .. 1]
//   uActGild  the front's progress 0 .. 1 (LINEAR)     uActRel   0 .. 1 the letting go (LINEAR)     uActT    the hologram's own seconds (h / 24)
//   uActG     [second at which the letting go begins, its length in seconds]: a spark's birth is uActG.x + actRelAt(uv) x uActG.y
//   uActArm   0 .. 1: the arm stands alone
export const actUniforms = () => ({ uActPre: { value: 0 }, uActBar: { value: 0 }, uActGild: { value: 0 }, uActRel: { value: 0 }, uActT: { value: 0 }, uActG: { value: [0, 1] }, uActArm: { value: 0 },
  uActM: { value: [0, 1, 1, 400] }, uActGrade: { value: [0, 0] } });
export const wrap = GLSL => /* glsl */`
#define holoMD holoMDraw
#define holoColour holoColourRaw
${GLSL}
#undef holoMD
#undef holoColour
uniform float uActPre, uActBar, uActGild, uActRel, uActT, uActArm; uniform vec2 uActG, uActGrade; uniform vec4 uActM;
float actHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float actNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(actHash(i), actHash(i + vec2(1.0, 0.0)), f.x), mix(actHash(i + vec2(0.0, 1.0)), actHash(i + vec2(1.0, 1.0)), f.x), f.y); }
/* THE MORPH: the cells. actCell: the middle of the screen's cell that holds uv. actDepAt: the second at which that cell leaves the plane: from the FACE outwards. */
vec2 actCells() { return vec2(uActM.w, floor(uActM.w * uHoloSize.y / uHoloSize.x + 0.5)); }
vec2 actCell(vec2 uv) { vec2 n = actCells(); return (floor(uv * n) + 0.5) / n; }
float actDepC(vec2 c) { vec2 a = vec2(uHoloSize.x / uHoloSize.y, 1.0); float d = length((c - uHoloFace.xy) * a);
  return uActM.x + uActM.y * (0.86 * pow(clamp(d / 1.24, 0.0, 1.0), 0.85) + 0.10 * actNoise(c * a * 11.0 + 2.3) + 0.04 * actHash(c * 91.7)); }
float actDepAt(vec2 uv) { return actDepC(actCell(uv)); }
float actRiseOf(float age) { float x = clamp(age / max(uActM.z, 1e-3), 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float actOwn(vec2 uv) { return uActPre <= 0.0 ? 1.0 : step(actDepAt(uv), uActT); }
float actRise(vec2 uv) { return uActPre <= 0.0 ? 1.0 : actRiseOf(uActT - actDepAt(uv)); }
float actFront() { return uActPre <= 0.0 ? 1.5 : -0.1; }      /* (kept for whoever read it) */
float actGrain(vec2 uv) { return actHash(floor(uv * uHoloSize / 0.12) + 0.5); }
/* THE BURST: when (0 .. 1 of the letting go: 44 frames) the picture's point uv lets go. THE BODY: from the chest's core outwards within 0.16 (7 frames: inside the
   core's light). THE POINTING ARM STANDS ALONE until 0.727 (h 254: A FULL SECOND after the body is dust), then goes from the shoulder outwards, THE HAND LAST (0.97).
   The arm's root takes its time from both (a band 8 m wide), so that the arm is closed at the shoulder by light and never by a cut. */
#define ACT_ARM vec2(0.405, 0.05)
#define ACT_CHEST vec2(0.595, 0.42)
float actArm(vec2 uv) { return 1.0 - smoothstep(ACT_ARM.x - 0.060, ACT_ARM.x + 0.012, uv.x); }
float actRelAt(vec2 uv) { vec2 a = vec2(uHoloSize.x / uHoloSize.y, 1.0), c = ACT_CHEST; float n = 0.6 * actNoise(uv * a * 9.0) + 0.4 * actNoise(uv * a * 31.0 + 7.3);
  float d = length((uv - c) * a), body = 0.010 + 0.125 * clamp(d / 0.60, 0.0, 1.0) - 0.02 * clamp((uv.x - c.x) / 0.2, 0.0, 1.0) + 0.03 * n;
  float arm = 0.727 + 0.235 * clamp((ACT_ARM.x - uv.x) / (ACT_ARM.x - ACT_ARM.y), 0.0, 1.0) + 0.02 * n;
  return mix(max(body, 0.0), arm, actArm(uv)); }
float actGone(vec2 uv) { if (uActRel <= 0.0) return 0.0; float r = actRelAt(uv) + 0.030 * (actGrain(uv) - 0.5); return smoothstep(-0.024, 0.008, uActRel - r); }
vec2 holoMD(vec2 uv) { vec2 md = holoMDraw(uv); md.y *= actRise(uv); md.x *= actOwn(uv) * (1.0 - actGone(uv)); return md; }
/* THE HUES */
vec3 actHue(float l) { vec3 b = mix(vec3(0.36, 0.15, 0.95) * 0.55, vec3(0.30, 0.58, 1.00), smoothstep(0.02, 0.50, l)); return mix(b, vec3(0.74, 0.88, 1.00), smoothstep(0.75, 1.0, l) * 0.6) * (0.10 + 1.15 * l); }
vec3 actGoldHue(float l) { vec3 g = mix(vec3(0.50, 0.13, 0.012), vec3(1.0, 0.56, 0.11), smoothstep(0.02, 0.45, l)); return mix(g, vec3(1.0, 0.84, 0.50), smoothstep(0.55, 1.0, l)) * (0.06 + 1.6 * l); }
/* WHAT THE SCREEN SHOWS (linear, before the gain): the room drains to a deep violet of a third of its light (never black: it is a screen of this city, still lit);
   the speaker's own sharp pixels go to the hologram's light by their own luminance and get BRIGHTER by a third: he is never dimmer than he was */
vec3 actBoardColourOf(vec3 raw, float matte) { float L = dot(raw, vec3(0.2126, 0.7152, 0.0722)), sp = smoothstep(0.25, 0.75, matte);
  vec3 room = mix(raw, actHue(clamp(L * 0.42, 0.0, 1.0)) * 0.85, uActGrade.x), spk = mix(raw, actHue(clamp(L * 1.15, 0.0, 1.0)), uActGrade.y) * (1.0 + 0.35 * uActGrade.y);
  return mix(room, spk, sp); }
/* GOLD: A FRONT THAT TRAVELS over the form, outwards from the far shoulder, curved and ragged, to the pointing hand */
float actGildOrder(vec2 uv) { vec2 a = vec2(uHoloSize.x / uHoloSize.y, 1.0); float d = length((uv - vec2(0.80, 0.44)) * a) / 1.36;
  return clamp(d + 0.15 * (actNoise(uv * a * 4.3 + 3.1) - 0.5) + 0.07 * (actNoise(uv * a * 13.0 + 8.7) - 0.5), 0.0, 1.0); }
float actGildAt(vec2 uv) { return uActGild <= 0.0 ? 0.0 : smoothstep(0.0, 0.09, uActGild * 1.22 - 0.03 - actGildOrder(uv)); }
float actHeat(vec2 uv) { float hb = 0.0; if (uActGild > 0.0 && uActGild < 1.0) { float x = (uActGild * 1.22 - 0.03 - actGildOrder(uv) - 0.04) / 0.035; hb = exp(-x * x); }
  if (uActRel > 0.0) { float y = (actRelAt(uv) - uActRel) / 0.035; hb = max(hb, y > 0.0 ? exp(-y * y) : 1.0); } return hb; }
float actCaustic(vec2 uv) { vec2 a = vec2(uHoloSize.x / uHoloSize.y, 1.0), p = uv * a * 6.0; float t = uActT * 0.35;
  vec2 w = p + 1.4 * vec2(actNoise(p * 0.7 + vec2(t, -t)), actNoise(p * 0.7 + vec2(-t * 0.8, t * 1.1) + 5.2)); float n = actNoise(w * 1.6 + vec2(0.0, t * 0.6));
  return 0.75 + 0.85 * pow(1.0 - abs(2.0 * n - 1.0), 4.0); }
vec3 actGild(vec3 c, vec2 uv) { float g = actGildAt(uv); if (g <= 0.0 && uActRel <= 0.0) return c; float L = dot(c, vec3(0.2126, 0.7152, 0.0722)), hb = actHeat(uv);
  vec3 au = actGoldHue(clamp(L, 0.0, 1.0)) * actCaustic(uv) * (1.0 + 0.9 * uActArm * actArm(uv));
  return mix(c, au, g) + vec3(1.0, 0.74, 0.34) * 0.55 * hb * (0.25 + min(L, 1.0)) * max(g, step(0.0001, uActRel)); }
vec3 holoColour(vec2 uv) { return actGild(holoColourRaw(uv), uv); }
`;
