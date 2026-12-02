// filmlook.js: turns the averaged linear HDR frame into the finished picture. In order:
//   exposure and white balance -> wide energy-conserving bloom (13-tap down / tent up pyramid) -> anamorphic streak (horizontal pyramid of the highlights)
//   -> halation (red-orange glow round highlights, as on film stock) -> lens distortion and lateral chromatic aberration -> optical vignette
//   -> tone curve (AgX by default) -> contrast, saturation, split toning, black lift -> letterbox -> overlay text -> fade -> grain -> dither.
// All parameters live in look.params and can be animated per frame by the film.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const DOWN = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform vec3 uGain; varying vec2 vUv;
vec3 s(vec2 o) { return texture2D(tSrc, vUv + uTexel * o).rgb; }
void main() {
  vec3 e = s(vec2(0.0));
  vec3 c = e * 0.125 + (s(vec2(-2., 2.)) + s(vec2(2., 2.)) + s(vec2(-2., -2.)) + s(vec2(2., -2.))) * 0.03125
         + (s(vec2(0., 2.)) + s(vec2(-2., 0.)) + s(vec2(2., 0.)) + s(vec2(0., -2.))) * 0.0625
         + (s(vec2(-1., 1.)) + s(vec2(1., 1.)) + s(vec2(-1., -1.)) + s(vec2(1., -1.))) * 0.125;
  gl_FragColor = vec4(max(c * uGain, 0.0), 1.0);
}`;
const UP = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uWeight; varying vec2 vUv;
void main() {
  vec2 t = uTexel;
  vec3 c = texture2D(tSrc, vUv).rgb * 4.0;
  c += (texture2D(tSrc, vUv + vec2(t.x, 0.)).rgb + texture2D(tSrc, vUv - vec2(t.x, 0.)).rgb + texture2D(tSrc, vUv + vec2(0., t.y)).rgb + texture2D(tSrc, vUv - vec2(0., t.y)).rgb) * 2.0;
  c += texture2D(tSrc, vUv + t).rgb + texture2D(tSrc, vUv - t).rgb + texture2D(tSrc, vUv + vec2(t.x, -t.y)).rgb + texture2D(tSrc, vUv + vec2(-t.x, t.y)).rgb;
  gl_FragColor = vec4(c / 16.0 * uWeight, 1.0);
}`;
const BRIGHT = /* glsl */`
uniform sampler2D tSrc; uniform float uThreshold; varying vec2 vUv;
void main() { vec3 c = texture2D(tSrc, vUv).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(uThreshold, uThreshold * 2.5, l), 1.0); }`;
const HBLUR = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uWeight; varying vec2 vUv;
void main() {      // horizontal-only 7-tap gaussian; used both to shrink and to grow the streak pyramid
  vec3 c = texture2D(tSrc, vUv).rgb * 0.2270;
  c += (texture2D(tSrc, vUv + vec2(uTexel.x * 1.3846, 0.)).rgb + texture2D(tSrc, vUv - vec2(uTexel.x * 1.3846, 0.)).rgb) * 0.3162;
  c += (texture2D(tSrc, vUv + vec2(uTexel.x * 3.2308, 0.)).rgb + texture2D(tSrc, vUv - vec2(uTexel.x * 3.2308, 0.)).rgb) * 0.0703;
  gl_FragColor = vec4(c * uWeight, 1.0);
}`;
// v11 jaw jawlens: THE BLACK UNITS' BARS, for the streak. tBar = the black units drawn alone and unlit (the engine's _jawBars: only what they emit shows); what is
// red in it and not hidden behind something of the scene (tDepth: the scene's own depth) is the only thing the streak's pyramid is fed when the film asks for
// their line (params.streakMask). uKey.x: how strictly red (a white, blue or amber emitter of the unit does not pass); uTol: metres the scene may stand before the bar.
const BARS = /* glsl */`
uniform sampler2D tBar, tBarDepth, tDepth; uniform float uNear, uFar, uTol; uniform vec2 uKey; varying vec2 vUv;
float lin(float d) { return uNear * uFar / (uFar - d * (uFar - uNear)); }
void main() { vec3 c = max(texture2D(tBar, vUv).rgb, 0.0); float zb = lin(texture2D(tBarDepth, vUv).x), zs = lin(texture2D(tDepth, vUv).x);
  float red = max(c.r - uKey.x * max(c.g, c.b), 0.0), vis = 1.0 - smoothstep(uTol, uTol * 2.0, zb - zs);
  gl_FragColor = vec4(vec3(min(red, uKey.y) * vis), 1.0); }`;
const COMBINE = /* glsl */`
uniform sampler2D tScene, tBloom, tHal, tStreak; uniform vec3 uGain, uHalTint, uStreakTint;
uniform float uBloomMix, uBloomAdd, uBloomNorm, uHalation, uHalNorm, uHalThreshold, uStreak; varying vec2 vUv;
void main() {
  vec3 c = max(texture2D(tScene, vUv).rgb * uGain, 0.0);
  vec3 b = texture2D(tBloom, vUv).rgb * uBloomNorm;
  c = mix(c, b, uBloomMix) + b * uBloomAdd;
  vec3 h = texture2D(tHal, vUv).rgb * uHalNorm; float hl = dot(h, vec3(0.2126, 0.7152, 0.0722));
  c += uHalTint * max(hl - uHalThreshold, 0.0) * uHalation;
  c += texture2D(tStreak, vUv).rgb * uStreakTint * uStreak;
  gl_FragColor = vec4(c, 1.0);
}`;
const FINAL = /* glsl */`
uniform sampler2D tHDR, tOverlay; uniform vec2 uRes; uniform vec3 uShadowTint, uHighTint, uLift;
uniform float uHasOverlay, uDistort, uCA, uVignette, uContrast, uSaturation, uSplit, uGrain, uGrainSize, uSeed, uFade, uLetterbox, uToneMap; varying vec2 vUv;
uniform float uFlash; /* v11 end5 integ (round 4): a flash of light over the whole graded frame: 0 = none, 1 = white (params.flash) */
#include <tonemapping_pars_fragment>
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
// v11 uhd: uPx = frame height / 1080 (1 at 1080 and below). The soft part of the grain keeps its size in the PICTURE (cells of uGrainSize 1080-pixels) and the
// per-pixel part keeps its strength in the picture: reduced to 1080, the grain of a 4K frame has the strength and the spectrum of the grain of a 1080 frame
// (lab/v11/fix/uhd/tools/grain_sim.py: x1.001; as it was, x0.62). uGrainGain = (cell gain, per-pixel gain); both 1 at 1080.
uniform float uPx; uniform vec2 uGrainGain;
// v11 owner21 intro2: A CLEAN PICTURE IN THE WORLD (this.clean, set by src/film/introclip.js; null everywhere else, and then nothing here is changed). A flat card in the
// world carries a filmed clip; where the card is seen, the finished pixel is mixed towards the clip's OWN pixel by uCleanK (0 = the film's picture: lens, haze, grade,
// grain; 1 = the clip as it was shot, to the bit). The card's place is found per pixel by a ray against its plane, in the card's own metres (uCleanC: the lens;
// uCleanD0/Dx/Dy: the ray through vUv; uCleanSize: the card's width and height); uCleanExact 1: the card IS the frame (the lens stands square before it): uv = vUv.
uniform sampler2D tClean; uniform float uCleanK, uCleanExact; uniform vec3 uCleanC, uCleanD0, uCleanDx, uCleanDy; uniform vec2 uCleanSize, uCleanTex;
// v11 owner21 fixd: the picture may be cut by the lip of the tube it plays on (introclip.js: the picture fills the tube's face): uCleanLip = (half width, half height,
// corner radius, the radius of the sphere the lip lies on), uCleanLipC = that sphere's centre, both in the card's own metres; uCleanLip.w = 0: no lip, as before.
uniform vec4 uCleanLip; uniform vec3 uCleanLipC;
// (the clip a little smaller than the frame: read with a Catmull-Rom filter from its finest level, so that it is as sharp one frame before it is the frame as it is
//  when it is: with the plain two-by-two read its fine detail fell by a sixth in that one frame. uCleanTex: the still's size in pixels.)
vec3 cleanL(vec2 uv) { return textureLod(tClean, uv, 0.0).rgb; }
vec3 cleanCR(vec2 uv) { vec2 sp = uv * uCleanTex, tc = floor(sp - 0.5) + 0.5, f = sp - tc;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w12 = w1 + w2, o12 = w2 / w12;
  vec2 t0 = (tc - 1.0) / uCleanTex, t3 = (tc + 2.0) / uCleanTex, t12 = (tc + o12) / uCleanTex;
  return max(vec3(0.0), cleanL(vec2(t0.x, t0.y)) * w0.x * w0.y + cleanL(vec2(t12.x, t0.y)) * w12.x * w0.y + cleanL(vec2(t3.x, t0.y)) * w3.x * w0.y
    + cleanL(vec2(t0.x, t12.y)) * w0.x * w12.y + cleanL(vec2(t12.x, t12.y)) * w12.x * w12.y + cleanL(vec2(t3.x, t12.y)) * w3.x * w12.y
    + cleanL(vec2(t0.x, t3.y)) * w0.x * w3.y + cleanL(vec2(t12.x, t3.y)) * w12.x * w3.y + cleanL(vec2(t3.x, t3.y)) * w3.x * w3.y); }
float grainNoise(vec2 px, float seed) {
  vec2 g = px / (uGrainSize * uPx); vec2 i = floor(g), f = fract(g); f = f * f * (3. - 2. * f); vec2 o = vec2(seed * 37.0, seed * 91.0);
  float n = mix(mix(hash12(i + o), hash12(i + vec2(1., 0.) + o), f.x), mix(hash12(i + vec2(0., 1.) + o), hash12(i + vec2(1., 1.) + o), f.x), f.y);
  if (uPx > 1.0) return 0.55 * uGrainGain.x * (n - 0.5) + 0.45 * uGrainGain.y * (hash12(px + o * 1.7) - 0.5);
  return mix(n, hash12(px + o * 1.7), 0.45) - 0.5;
}
vec3 oetf(vec3 c) { return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
vec3 scurve(vec3 c, float k) { vec3 lo = 0.5 * pow(max(c, 0.0) * 2.0, vec3(k)); vec3 hi = 1.0 - 0.5 * pow(max(1.0 - c, 0.0) * 2.0, vec3(k)); return mix(lo, hi, step(0.5, c)); }
void main() {
  float aspect = uRes.x / uRes.y; vec2 p = (vUv * 2.0 - 1.0) * vec2(aspect, 1.0); float rc2 = aspect * aspect + 1.0; float r2 = dot(p, p);
  vec2 pd = p * (1.0 + uDistort * r2) / (1.0 + uDistort * rc2);                 // barrel distortion, corners pinned
  vec2 uv = pd / vec2(aspect, 1.0) * 0.5 + 0.5; vec2 dir = uv - 0.5;
  vec3 c = vec3(texture2D(tHDR, 0.5 + dir * (1.0 + uCA)).r, texture2D(tHDR, uv).g, texture2D(tHDR, 0.5 + dir * (1.0 - uCA)).b);
  float v = 1.0 + uVignette * 1.5 * r2 / rc2; c /= v * v;                         // optical vignette
  if (uToneMap < 0.5) c = AgXToneMapping(c); else if (uToneMap < 1.5) c = ACESFilmicToneMapping(c); else c = NeutralToneMapping(c);
  c = oetf(clamp(c, 0.0, 1.0));
  c = scurve(c, uContrast);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSaturation);
  c = mix(c, c * mix(uShadowTint, uHighTint, smoothstep(0.0, 0.75, l)), uSplit);
  c += uLift * pow(1.0 - l, 6.0);
  c = mix(c, vec3(1.0), uFlash); /* v11 end5 integ (round 4): the flash goes over everything alike (the lift above only raises the blacks) */
  c *= uFade;
  if (uLetterbox > 0.0 && abs(vUv.y - 0.5) > 0.5 * aspect / uLetterbox) c = vec3(0.0);
  if (uHasOverlay > 0.5) { vec4 o = texture2D(tOverlay, vUv); c = c * (1.0 - o.a) + o.rgb; }
  float l2 = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float n = grainNoise(gl_FragCoord.xy, uSeed);
  c += n * uGrain * (0.35 + 0.65 * smoothstep(0.0, 0.12, l2)) * mix(1.0, 0.45, smoothstep(0.35, 1.0, l2));
  c += (hash12(gl_FragCoord.xy + uSeed * 13.7) + hash12(gl_FragCoord.yx + uSeed * 5.1) - 1.0) / 255.0;      // triangular dither against banding
  // v11 owner21 intro2:
  if (uCleanK > 0.0) { vec2 cu = vUv; float inside = 1.0;
    if (uCleanExact < 0.5) { vec3 d = uCleanD0 + vUv.x * uCleanDx + vUv.y * uCleanDy; float tt = -uCleanC.z / d.z; cu = (uCleanC.xy + tt * d.xy) / uCleanSize + 0.5;
      vec2 e = min(cu, 1.0 - cu) / max(fwidth(cu), vec2(1e-6)); inside = (tt > 0.0 ? 1.0 : 0.0) * clamp(min(e.x, e.y) + 0.5, 0.0, 1.0);
      // v11 owner21 fixd: (the lip)
      if (uCleanLip.w > 0.0) { vec3 dn = normalize(d), oc = uCleanC - uCleanLipC; float bq = dot(oc, dn), disc = bq * bq - (dot(oc, oc) - uCleanLip.w * uCleanLip.w); vec3 hp = uCleanC + (-bq - sqrt(max(disc, 0.0))) * dn;
        vec2 lq = abs(hp.xy) - (uCleanLip.xy - uCleanLip.z); float sd = length(max(lq, 0.0)) + min(max(lq.x, lq.y), 0.0) - uCleanLip.z; inside *= disc > 0.0 ? clamp(0.5 - sd / max(fwidth(sd), 1e-7), 0.0, 1.0) : 0.0; } }
    vec3 q; if (uCleanExact > 0.5) q = cleanL(cu); else { vec2 fp = fwidth(cu * uCleanTex); float pp = max(fp.x, fp.y); q = texture2D(tClean, cu).rgb; if (pp < 1.7) q = mix(cleanCR(cu), q, smoothstep(1.3, 1.7, pp)); }
    c = mix(c, oetf(q), uCleanK * inside); }
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

// v11 uhd: bloom, halation, streak and grain cover the same share of the picture at any frame height above 1080
// (the import stands here, by its first use, and not with the others at the top: every builder adds its imports there, and two insertions at one place do not merge)
import { UHD } from './uhd.js';
export class FilmLook {
  constructor(renderer, w, h) {
    this.renderer = renderer;
    this.params = {
      exposure: 0,                      // EV
      whiteBalance: [1, 1, 1],
      bloomMix: 0.055, bloomAdd: 0.0, bloomSpread: 0.9, bloomLevels: 7,
      halation: 0.12, halationTint: [1.0, 0.30, 0.08], halationThreshold: 0.35, halationLevel: 2,
      streak: 0.0, streakTint: [0.35, 0.6, 1.0], streakThreshold: 1.5,
      distortion: 0.035, ca: 0.0012, vignette: 0.42,
      tonemap: 0,                       // 0 AgX, 1 ACES, 2 Khronos neutral
      contrast: 1.12, saturation: 1.0, split: 0.6, shadowTint: [0.86, 0.98, 1.12], highTint: [1.06, 1.0, 0.9], lift: [0.0, 0.004, 0.008],
      grain: 0.05, grainSize: 1.5, letterbox: 0, fade: 1,
      flash: 0,                         /* v11 end5 integ (round 4): 0..1: the graded frame mixed to white (the flash into a memory: endscene.js look) */
    };
    const mk = (frag, uniforms, extra = {}) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, depthTest: false, depthWrite: false, ...extra }));
    const add = { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
    this.qDown = mk(DOWN, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uGain: { value: new THREE.Vector3(1, 1, 1) } });
    this.qUp = mk(UP, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } }, add);
    this.qBright = mk(BRIGHT, { tSrc: { value: null }, uThreshold: { value: 1.5 } });
    this.qH = mk(HBLUR, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } });
    this.qHAdd = mk(HBLUR, { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uWeight: { value: 1 } }, add);
    this.qCombine = mk(COMBINE, { tScene: { value: null }, tBloom: { value: null }, tHal: { value: null }, tStreak: { value: null }, uGain: { value: new THREE.Vector3(1, 1, 1) },
      uHalTint: { value: new THREE.Vector3() }, uStreakTint: { value: new THREE.Vector3() }, uBloomMix: { value: 0 }, uBloomAdd: { value: 0 }, uBloomNorm: { value: 1 },
      uHalation: { value: 0 }, uHalNorm: { value: 1 }, uHalThreshold: { value: 0.35 }, uStreak: { value: 0 } });
    this.qFinal = mk(FINAL, { tHDR: { value: null }, tOverlay: { value: null }, uRes: { value: new THREE.Vector2() }, uShadowTint: { value: new THREE.Vector3() }, uHighTint: { value: new THREE.Vector3() }, uLift: { value: new THREE.Vector3() },
      uHasOverlay: { value: 0 }, uDistort: { value: 0 }, uCA: { value: 0 }, uVignette: { value: 0 }, uContrast: { value: 1 }, uSaturation: { value: 1 }, uSplit: { value: 0 }, uGrain: { value: 0 }, uGrainSize: { value: 1.5 },
      uSeed: { value: 0 }, uFade: { value: 1 }, uLetterbox: { value: 0 }, uToneMap: { value: 0 }, uFlash: { value: 0 } /* v11 end5 integ (round 4) */ });
    // v11 uhd:
    this.qFinal.material.uniforms.uPx = { value: 1 }; this.qFinal.material.uniforms.uGrainGain = { value: new THREE.Vector2(1, 1) };
    // v11 jaw jawlens: the black units' line (see BARS). streakMask: its strength (0: none; the film sets it shot by shot, src/film/lens.js BLADES); streakMaskTint: its
    // colour; streakMaskLevels: how many levels of the streak's pyramid it runs over (its length: 4 is about a fifth of the frame; 1: no line, the bars' own picture as it is fed, for checking); `bar`: the engine's picture of the units alone, each frame
    Object.assign(this.params, { streakMask: 0, streakMaskTint: [1.0, 0.085, 0.05], streakMaskLevels: 4, streakMaskKey: [2.2, 24], streakMaskTol: 0.07 }); this.bar = null;
    this.qBars = mk(BARS, { tBar: { value: null }, tBarDepth: { value: null }, tDepth: { value: null }, uNear: { value: 0.05 }, uFar: { value: 800 }, uTol: { value: 0.07 }, uKey: { value: new THREE.Vector2(2.2, 24) } });
    // v11 owner21 intro2: (the clean picture: see FINAL. this.clean = { tex, k, exact, c: [x, y, z], d0, dx, dy, size: [w, h] } or null)
    Object.assign(this.qFinal.material.uniforms, { tClean: { value: null }, uCleanK: { value: 0 }, uCleanExact: { value: 0 }, uCleanC: { value: new THREE.Vector3() }, uCleanD0: { value: new THREE.Vector3(0, 0, -1) }, uCleanDx: { value: new THREE.Vector3() }, uCleanDy: { value: new THREE.Vector3() }, uCleanSize: { value: new THREE.Vector2(1, 1) }, uCleanTex: { value: new THREE.Vector2(1920, 1080) }, uCleanLip: { value: new THREE.Vector4(0, 0, 0, 0) }, uCleanLipC: { value: new THREE.Vector3() } /* v11 owner21 fixd: */ }); this.clean = null;
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
    this.setSize(w, h);
  }

  setSize(w, h) {
    this.w = w; this.h = h; (this.mips || []).forEach(m => m.dispose()); (this.streaks || []).forEach(m => m.dispose()); this.rtHDR?.dispose();
    const rt = (x, y) => { const t = new THREE.WebGLRenderTarget(Math.max(1, x), Math.max(1, y), { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
      t.texture.wrapS = t.texture.wrapT = THREE.ClampToEdgeWrapping; return t; };
    // v11 uhd: `ex` more levels at the fine end for each doubling of the frame above 1080 (1 at 2160). They carry no glow of their own (see render): the
    // levels that do are then the same shares of the picture as the seven of a 1080 frame, and the streak's pyramid starts from the same share.
    const ex = this.ex = Math.max(0, Math.round(Math.log2(UHD.look(h))));
    this.mips = []; let x = w >> 1, y = h >> 1;
    for (let i = 0; i < this.params.bloomLevels + ex && Math.min(x, y) >= 2; i++) { this.mips.push(rt(x, y)); x >>= 1; y >>= 1; }
    this.streaks = []; x = w >> (2 + ex); y = h >> (2 + ex); for (let i = 0; i < 6 && x >= 4; i++) { this.streaks.push(rt(x, y)); x >>= 1; }
    this.rtHDR = rt(w, h);
  }

  _draw(quad, target, clear = true) { const r = this.renderer; r.setRenderTarget(target); r.autoClear = clear; quad.render(r); r.autoClear = true; }

  render({ input, overlay = null, frame = 0, time = 0, target = null }) {
    const p = this.params, m = this.mips, n = m.length, gain = Math.pow(2, p.exposure);
    // v11 uhd: the levels below `ex` only pass the glow on to the frame (0 at 1080)
    const ex = Math.min(this.ex || 0, n - 1);
    const G = [gain * p.whiteBalance[0], gain * p.whiteBalance[1], gain * p.whiteBalance[2]];
    // bloom pyramid, down
    let u = this.qDown.material.uniforms; u.tSrc.value = input; u.uTexel.value.set(1 / this.w, 1 / this.h); u.uGain.value.set(...G); this._draw(this.qDown, m[0]);
    u.uGain.value.set(1, 1, 1);
    for (let i = 1; i < n; i++) { u.tSrc.value = m[i - 1].texture; u.uTexel.value.set(1 / m[i - 1].width, 1 / m[i - 1].height); this._draw(this.qDown, m[i]); }
    // anamorphic streak from the quarter-res level, before the up pass changes it
    const s = this.streaks, useStreak = p.streak > 0 && s.length > 1;
    if (useStreak) {
      this.qBright.material.uniforms.tSrc.value = m[Math.min(1 + ex, n - 1)].texture; this.qBright.material.uniforms.uThreshold.value = p.streakThreshold; this._draw(this.qBright, s[0]);
      let h = this.qH.material.uniforms; h.uWeight.value = 1;
      for (let i = 1; i < s.length; i++) { h.tSrc.value = s[i - 1].texture; h.uTexel.value.set(1 / s[i - 1].width, 0); this._draw(this.qH, s[i]); }
      h = this.qHAdd.material.uniforms; h.uWeight.value = 1;
      for (let i = s.length - 2; i >= 0; i--) { h.tSrc.value = s[i + 1].texture; h.uTexel.value.set(1 / s[i + 1].width, 0); this._draw(this.qHAdd, s[i], false); }
    }
    // v11 jaw jawlens: (the black units' line: the same pyramid, fed by the bars alone; it takes the place of the threshold streak, which the film leaves at 0)
    const jawBar = p.streakMask > 0 && this.bar && s.length > 1 ? this.bar : null;
    if (jawBar) { const b = this.qBars.material.uniforms, L = Math.max(1, Math.min(s.length, p.streakMaskLevels | 0)); b.tBar.value = jawBar.texture; b.tBarDepth.value = jawBar.depth; b.tDepth.value = jawBar.sceneDepth; b.uNear.value = jawBar.near; b.uFar.value = jawBar.far; b.uTol.value = p.streakMaskTol; b.uKey.value.set(p.streakMaskKey[0], p.streakMaskKey[1]);
      this._draw(this.qBars, s[0]); let h = this.qH.material.uniforms; h.uWeight.value = 1;
      for (let i = 1; i < L; i++) { h.tSrc.value = s[i - 1].texture; h.uTexel.value.set(1 / s[i - 1].width, 0); this._draw(this.qH, s[i]); }
      h = this.qHAdd.material.uniforms; h.uWeight.value = 1;
      for (let i = L - 2; i >= 0; i--) { h.tSrc.value = s[i + 1].texture; h.uTexel.value.set(1 / s[i + 1].width, 0); this._draw(this.qHAdd, s[i], false); } }
    // bloom pyramid, up (additive, in place)
    u = this.qUp.material.uniforms; u.uWeight.value = p.bloomSpread;
    for (let i = n - 2; i >= 0; i--) { u.tSrc.value = m[i + 1].texture; u.uTexel.value.set(1 / m[i + 1].width, 1 / m[i + 1].height); u.uWeight.value = i < ex ? 1 : p.bloomSpread; this._draw(this.qUp, m[i], i < ex); }
    const geo = k => { let t = 0; for (let j = 0; j < k; j++) t += Math.pow(p.bloomSpread, j); return 1 / t; };
    const hl = Math.min(p.halationLevel + ex, n - 1);
    // combine in HDR
    u = this.qCombine.material.uniforms; u.tScene.value = input; u.tBloom.value = m[0].texture; u.tHal.value = m[hl].texture; u.tStreak.value = useStreak ? s[0].texture : this.black;
    u.uGain.value.set(...G); u.uBloomMix.value = p.bloomMix; u.uBloomAdd.value = p.bloomAdd; u.uBloomNorm.value = geo(n - ex); u.uHalation.value = p.halation; u.uHalNorm.value = geo(n - hl);
    u.uHalThreshold.value = p.halationThreshold; u.uHalTint.value.set(...p.halationTint); u.uStreakTint.value.set(...p.streakTint); u.uStreak.value = useStreak ? p.streak / (s.length) : 0;
    // v11 jaw jawlens:
    if (jawBar) { u.tStreak.value = s[0].texture; u.uStreakTint.value.set(...p.streakMaskTint); u.uStreak.value = p.streakMask / Math.max(1, Math.min(s.length, p.streakMaskLevels | 0)); }
    this._draw(this.qCombine, this.rtHDR);
    // grade to the screen
    u = this.qFinal.material.uniforms; u.tHDR.value = this.rtHDR.texture; u.tOverlay.value = overlay || this.black; u.uHasOverlay.value = overlay ? 1 : 0; u.uRes.value.set(this.w, this.h);
    u.uDistort.value = p.distortion; u.uCA.value = p.ca; u.uVignette.value = p.vignette; u.uContrast.value = p.contrast; u.uSaturation.value = p.saturation; u.uSplit.value = p.split;
    u.uShadowTint.value.set(...p.shadowTint); u.uHighTint.value.set(...p.highTint); u.uLift.value.set(...p.lift); u.uGrain.value = p.grain; u.uGrainSize.value = p.grainSize;
    // v11 uhd: (the per-pixel part of the grain is averaged away by the reduction to 1080 in proportion to the scale, the soft part by 1 + 0.12 (1 - 1 / scale^2))
    { const px = UHD.look(this.h); u.uPx.value = px; u.uGrainGain.value.set(1 + 0.12 * (1 - 1 / (px * px)), px); }
    u.uSeed.value = (frame % 1000) + 1; u.uFade.value = p.fade; u.uLetterbox.value = p.letterbox; u.uToneMap.value = p.tonemap; u.uFlash.value = p.flash || 0; /* v11 end5 integ (round 4) */
    // v11 owner21 intro2:
    { const q = this.clean; u.uCleanK.value = q && q.tex ? q.k : 0; if (q && q.tex && q.k > 0) { u.tClean.value = q.tex; u.uCleanExact.value = q.exact ? 1 : 0; u.uCleanC.value.set(...q.c); u.uCleanD0.value.set(...q.d0); u.uCleanDx.value.set(...q.dx); u.uCleanDy.value.set(...q.dy); u.uCleanSize.value.set(...q.size); if (q.px) u.uCleanTex.value.set(...q.px); if (q.lip && !q.exact) { u.uCleanLip.value.set(...q.lip); u.uCleanLipC.value.set(...q.lipC); } else u.uCleanLip.value.set(0, 0, 0, 0); /* v11 owner21 fixd: */ } else u.tClean.value = this.black; }
    this._draw(this.qFinal, target);
  }
}
