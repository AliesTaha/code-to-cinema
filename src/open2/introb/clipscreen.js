// clipscreen.js (v11 introB, THE ARCHITECT'S FILE: builders do not edit it; ask the integrator for what is missing). THE SPEAKER ON A SCREEN OF THE WORLD.
//
// The owner's clip is read as numbered stills (assets/intro/f/NNNN.jpg, 1280 x 720, 24 a second, 780 of them: the farm's Chrome decodes no video). At any frame of
// the film EVERY screen shows THE SAME still: the one for the voice's instant (cut.js voiceFrameOfPage, stillOfVoice: lips match). So there is ONE texture, shared; a
// screen is a material that draws that texture as a kind of screen would (its `look`), on any flat mesh whose uv runs 0 .. 1.
//
//   await initClip({ dir })                 once (index.js / cell.js do it): the first still is loaded, so that no material is ever without a picture
//   await prepare(t)                        ONCE PER FRAME, BEFORE IT IS RENDERED (src/film/film.js awaits it in onFrame): loads the still for page time t, puts it in
//                                           the shared texture, measures its mean colour, and tells every material the frame's number. Nothing else may load a still.
//   clipMaterial(look, o) -> ShaderMaterial look: 'lcd' | 'phone' | 'led' | 'crt'. o (all optional):
//        aspect     width / height of the mesh it goes on (default 16 / 9): the clip is fitted to it
//        fit        'cover' (default: fills the mesh, the clip is cropped) | 'contain' (the whole clip, bars of `bg`)
//        focus      [x, y] 0 .. 1: the point of the clip kept in the middle when it is cropped (default [0.5, 0.5]; the speaker's face is about [0.5, 0.62])
//        zoom       > 1 enlarges the clip in the mesh (default 1)
//        rot        quarter turns of the picture in the mesh, 0 | 1 | 2 | 3 (a phone turned on its side whose mesh is still portrait: 1 or 3)
//        grid       [columns, rows] of the screen's own picture elements over the mesh (lcd: pixels, e.g. [1440, 900]; phone: [1170, 540]; led: LAMPS, e.g. [288, 162];
//                   crt: [triads, scan lines], e.g. [420, 240])
//        gain       how bright (the film's screens: a laptop 4.2, a phone 2.6, the cell's tube 1.25; the billboard is the builder's to find against the night)
//        bg         [r, g, b] linear, for 'contain' bars and outside the picture
//      its uniforms the builder may drive every frame:  uOn (0 dark .. 1 on), uGain, uStatic (0 picture .. 1 snow), uStrike (crt: 0 .. 1, the picture opening from a
//      line as the tube strikes), uRoll (crt: the picture's vertical slip, 0 = locked), uDim (per look: lcd = how much the off-axis wash shows, 0 .. 1).
//      It is unlit, fog: false, toneMapped: false: it goes through the film's exposure and grade as every lit screen of the film does (metro2's laptop is the model).
//   clipScreen(look, w, h, o) -> Mesh       a plane of w x h metres (facing +z) with that material; o as above (aspect is w / h)
//   SHARED.mean                             THREE.Color, linear: the mean colour of the still now shown (a screen's light on hands, a wall, the haze: multiply by your candela)
//   SHARED.luma                             its luminance 0 .. 1;   SHARED.still: the still's number;   SHARED.vf: the voice's frame;   SHARED.frame: the page frame
//   setClock(fn)                            (index.js) fn(t) -> voice frame or null. Default: cut.js voiceFrameOfPage.
//
// THE LOOKS (each fades its fine structure out where it would be finer than the picture's pixels, keeping the screen's mean light: no moire at a distance):
//   lcd    an RGB stripe panel: three vertical sub-pixels to a pixel, a black matrix between rows; a little back-light bleed in the blacks; off axis it washes paler
//   phone  an OLED: diamond sub-pixels, true blacks, more contrast and saturation
//   led    a billboard of lamps: each element of the grid is one round lamp sampled ONCE from the picture (the picture is as coarse as the grid), dark steel between;
//          cabinets of 16 x 16 lamps with a seam and each its own slight level; a few dead and a few stuck lamps; the refresh's dark band wandering down it
//   crt    the old tube: the picture bowed, scan lines, a slot mask of triads, the hum bar climbing ("the rays that happen when it's being portrayed on an older
//          screen", the owner), a smear to the right, a soft corner fall-off; uStatic gives snow, uStrike the strike, uRoll the slip
import * as THREE from 'three';
import { IB, voiceFrameOfPage, stillOfVoice } from './cut.js';

export const SHARED = { tex: null, mean: new THREE.Color(0.2, 0.2, 0.2), luma: 0.2, still: -1, vf: null, frame: 0, ready: false, dir: '/assets/intro/f1080/', size: [1920, 1080] };      // v11 introB metro, round two: the 1920 stills (the billboard is the whole frame, clean, for 3.75 s)
const MATS = new Set(), CACHE = new Map(), KEEP = 10;
let clock = voiceFrameOfPage, meanCv = null, meanG = null;
export function setClock(fn) { clock = fn || voiceFrameOfPage; }

const load = n => { let p = CACHE.get(n); if (p) return p;
  p = new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('[introB] no still ' + n)); im.src = SHARED.dir + String(n).padStart(4, '0') + '.jpg'; });
  CACHE.set(n, p); if (CACHE.size > KEEP) { const first = CACHE.keys().next().value; if (first !== n) CACHE.delete(first); } return p; };
const srgb2lin = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
function show(im, n) {
  const t = SHARED.tex; t.image = im; t.needsUpdate = true; SHARED.still = n; SHARED.size = [im.naturalWidth || 1280, im.naturalHeight || 720];
  if (!meanCv) { meanCv = document.createElement('canvas'); meanCv.width = 16; meanCv.height = 9; meanG = meanCv.getContext('2d', { willReadFrequently: true }); }
  try { meanG.drawImage(im, 0, 0, 16, 9); const d = meanG.getImageData(0, 0, 16, 9).data; let r = 0, g = 0, b = 0; for (let i = 0; i < d.length; i += 4) { r += srgb2lin(d[i] / 255); g += srgb2lin(d[i + 1] / 255); b += srgb2lin(d[i + 2] / 255); }
    const k = 1 / (d.length / 4); SHARED.mean.setRGB(r * k, g * k, b * k); SHARED.luma = 0.2126 * r * k + 0.7152 * g * k + 0.0722 * b * k; } catch (e) { /* a tainted canvas: keep the last mean */ } }

export async function initClip(o = {}) { if (SHARED.ready) return SHARED; if (o.dir) SHARED.dir = o.dir;
  const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; SHARED.tex = t;
  try { show(await load(0), 0); } catch (e) { console.error(e.message + ': the screens of intro B will be grey'); const cv = document.createElement('canvas'); cv.width = 16; cv.height = 9; const g = cv.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, 16, 9); t.image = cv; t.needsUpdate = true; }
  for (const m of MATS) m.uniforms.uMap.value = t; SHARED.ready = true; console.log(`[introB] clip stills ${SHARED.dir}: ${SHARED.size[0]}x${SHARED.size[1]}, factor ${IB.FACTOR}`); return SHARED; }

/** once per frame, before it is rendered: the still for page time t (null outside intro B's times: nothing is loaded and nothing changes) */
export function prepare(t) { if (!SHARED.ready) return null; const vf = clock(t); SHARED.frame = Math.round(t * 24); for (const m of MATS) m.uniforms.uFrame.value = SHARED.frame % 100000;
  SHARED.vf = vf; if (vf === null || vf === undefined) return null; const n = stillOfVoice(vf);
  for (let k = 1; k <= 3; k++) if (n + k < IB.STILLS) load(n + k).catch(() => {});      // (the next ones are on their way while this frame is made)
  if (n === SHARED.still) return null;
  return load(n).then(im => show(im, n), e => console.warn(e.message)); }

const VERT = 'varying vec2 vUv; varying vec3 vN; varying vec3 vV; void main() { vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }';
const FRAG = `
uniform sampler2D uMap; uniform vec4 uFit; uniform vec2 uGrid; uniform vec3 uBg; uniform float uGain, uOn, uStatic, uStrike, uRoll, uDim, uFrame, uRot; uniform int uLook;
varying vec2 vUv; varying vec3 vN; varying vec3 vV;
float h11(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
float h21(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 turn(vec2 u) { if (uRot < 0.5) return u; if (uRot < 1.5) return vec2(u.y, 1.0 - u.x); if (uRot < 2.5) return vec2(1.0 - u.x, 1.0 - u.y); return vec2(1.0 - u.y, u.x); }
// the clip at a place of the mesh (uv 0 .. 1): fitted, turned; outside the picture: the bars
vec3 clipAt(vec2 u, float lod) { vec2 c = (turn(u) - 0.5) * uFit.xy + uFit.zw; if (c.x < 0.0 || c.x > 1.0 || c.y < 0.0 || c.y > 1.0) return uBg; return lod < 0.0 ? texture2D(uMap, c).rgb : texture2D(uMap, c, lod).rgb; }
void main() {
  vec2 uv = vUv; vec3 col; float fr = uFrame;
  if (uLook == 0) {            // ---- lcd
    vec2 p = uv * uGrid, f = fract(p), w = fwidth(p); float vis = 1.0 - smoothstep(0.22, 0.55, max(w.x, w.y));
    vec3 c = clipAt(uv, -1.0) + vec3(0.0035, 0.0040, 0.0052);      // (the back light bleeds through the blacks)
    float s = f.x * 3.0, k = fract(s); int ch = int(floor(s)); float sx = smoothstep(0.06, 0.22, k) * (1.0 - smoothstep(0.78, 0.94, k)), sy = smoothstep(0.04, 0.14, f.y) * (1.0 - smoothstep(0.86, 0.96, f.y));
    vec3 m = vec3(ch == 0 ? 1.0 : 0.0, ch == 1 ? 1.0 : 0.0, ch == 2 ? 1.0 : 0.0) * sx * sy * 3.0 / 0.62;      // (its mean over a pixel is 1)
    col = mix(c, c * m, vis);
    float off = 1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0); col = mix(col, col * 0.72 + vec3(0.018, 0.020, 0.026), uDim * smoothstep(0.25, 0.95, off));
  } else if (uLook == 1) {     // ---- phone (oled)
    vec2 p = uv * uGrid, w = fwidth(p); float vis = 1.0 - smoothstep(0.22, 0.55, max(w.x, w.y));
    vec3 c = clipAt(uv, -1.0); c = max(vec3(0.0), mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 1.12)); c = c * c * (3.0 - 2.0 * c) * 0.25 + c * 0.75;
    vec2 q = fract(p); float dG = length((fract(p * vec2(2.0, 2.0)) - 0.5)) , g = 1.0 - smoothstep(0.20, 0.34, dG);
    float dR = max(abs(q.x - 0.25) + abs(q.y - 0.25), 0.0), dB = abs(q.x - 0.75) + abs(q.y - 0.75), r = 1.0 - smoothstep(0.16, 0.26, dR), b = 1.0 - smoothstep(0.20, 0.30, dB);
    vec3 m = vec3(r / 0.088, g / 0.229, b / 0.126) * 0.92;      // (each over its own mean: the mean stays the picture's)
    col = mix(c, c * m, vis);
  } else if (uLook == 2) {     // ---- led (a billboard of lamps)
    vec2 p = uv * uGrid, cell = floor(p), f = fract(p) - 0.5, w = fwidth(p); float vis = 1.0 - smoothstep(0.18, 0.60, max(w.x, w.y));
    float lod = log2(max(1.0, float(textureSize(uMap, 0).x) / uGrid.x));
    vec3 c = clipAt((cell + 0.5) / uGrid, lod), cf = clipAt(uv, -1.0);
    vec2 cab = floor(cell / 16.0); float lev = 0.975 + 0.05 * h21(cab + 3.0) /* v11 introB metro: (it was 0.90 + 0.20: the cabinets read as a patchwork of tiles over the speaker's wall) */, dead = step(0.9993, h21(cell + 11.0)), stuck = step(0.9996, h21(cell + 57.0));
    c = c * lev * (1.0 - dead) + stuck * vec3(0.9, 0.05, 0.05);
    float d = length(f), lamp = 1.0 - smoothstep(0.26, 0.40, d), halo = 0.10 * (1.0 - smoothstep(0.30, 0.70, d));
    vec2 sm2 = abs(fract(p / 16.0) - 0.5); float seam = 1.0 - 0.55 * step(0.5 - 0.5 / 16.0 * 0.45, max(sm2.x, sm2.y));
    vec3 near = (c * (lamp / 0.36 * 0.92 + halo) + vec3(0.0015, 0.0017, 0.0020)) * seam;      // (0.36: a lamp's share of its square)
    float band = 1.0 - 0.10 * smoothstep(0.06, 0.0, abs(fract(uv.y + fr * 0.031) - 0.5));
    col = mix(mix(cf, c, 0.6) * (0.975 + 0.05 * h21(floor(uv * uGrid / 16.0) + 3.0)), near, vis) * band;
  } else {                     // ---- crt (the old tube)
    vec2 q = uv - 0.5; float r2 = dot(q, q); vec2 b = 0.5 + q * (1.0 + 0.10 * r2 + 0.06 * r2 * r2) * 0.972;      // (the bow)
    float edge = smoothstep(0.0, 0.012, b.x) * smoothstep(0.0, 0.012, 1.0 - b.x) * smoothstep(0.0, 0.016, b.y) * smoothstep(0.0, 0.016, 1.0 - b.y);
    float line = floor(b.y * uGrid.y), jit = (h11(line + fr * 13.0) - 0.5) * 0.0016 + uStatic * (h11(line * 3.0 + fr * 7.0) - 0.5) * 0.05;
    vec2 s = vec2(b.x + jit, fract(b.y + uRoll));
    float open = max(uStrike, 0.0001), sy = (s.y - 0.5) / open + 0.5; float inY = step(0.0, sy) * step(sy, 1.0);
    vec2 sp = vec2(s.x, clamp(sy, 0.0, 1.0));
    vec3 c = clipAt(sp, -1.0) * 0.62 + clipAt(sp - vec2(0.0022, 0.0), 0.8) * 0.26 + clipAt(sp - vec2(0.0058, 0.0), 1.6) * 0.12;      // (the smear to the right)
    c.r = mix(c.r, clipAt(sp + vec2(0.0012, 0.0), -1.0).r, 0.5); c.b = mix(c.b, clipAt(sp - vec2(0.0012, 0.0), -1.0).b, 0.5);
    c *= inY; c += (1.0 - inY) * vec3(0.0); c *= mix(1.0, 2.6, (1.0 - uStrike) * step(0.001, 1.0 - uStrike));      // (struck: a bright line that opens)
    float sn = h21(vec2(floor(b.x * 360.0), line) + fr * vec2(17.0, 29.0)); c = mix(c, vec3(sn * sn * 1.15), uStatic);
    vec2 w = fwidth(b * uGrid); float visY = 1.0 - smoothstep(0.25, 0.60, w.y), visX = 1.0 - smoothstep(0.20, 0.50, w.x);
    float sl = 0.5 + 0.5 * cos(6.28318 * (b.y * uGrid.y)); c *= mix(1.0, (0.42 + 0.58 * sl * sl) / 0.6375, visY);      // (scan lines: 0.6375 is their mean)
    float tx = fract(b.x * uGrid.x + 0.5 * mod(line, 2.0)) * 3.0; int ch = int(floor(tx)); vec3 mk = mix(vec3(0.62), vec3(1.76), vec3(ch == 0 ? 1.0 : 0.0, ch == 1 ? 1.0 : 0.0, ch == 2 ? 1.0 : 0.0)); c *= mix(vec3(1.0), mk, visX);
    float hum = fract(b.y - fr / 34.0); c *= 1.0 + 0.16 * smoothstep(0.16, 0.0, hum) - 0.05 * smoothstep(0.30, 0.16, hum) * step(0.16, hum);      // (the hum bar: it climbs once every 34 frames)
    c *= 1.0 + 0.025 * (h11(fr * 1.7) - 0.5);      // (the tube breathes)
    c *= mix(1.0, 0.72, smoothstep(0.10, 0.50, r2)) * edge; col = c + vec3(0.004, 0.005, 0.006) * edge;
  }
  if (uLook != 3 && uStatic > 0.0) { float sn = h21(floor(uv * uGrid * 0.25) + fr * vec2(17.0, 29.0)); col = mix(col, vec3(sn * sn), uStatic); }
  gl_FragColor = vec4(col * uGain * uOn, 1.0);
  #include <colorspace_fragment>
}`;
const LOOKS = { lcd: 0, phone: 1, led: 2, crt: 3 }, GRID = { lcd: [1440, 900], phone: [1170, 540], led: [288, 162], crt: [420, 240] }, GAIN = { lcd: 4.2, phone: 2.6, led: 6.0, crt: 1.25 };
/** how the clip (16:9) lies in a mesh of that aspect: uFit = (scale x, scale y, offset x, offset y) of clip uv against the mesh's centred uv */
function fitOf(aspect, fit, focus, zoom, rot) { const CA = 16 / 9, a = rot % 2 ? 1 / aspect : aspect; let sx = 1, sy = 1;
  if (fit === 'contain') { if (a > CA) sx = a / CA; else sy = CA / a; }      // contain: the whole clip, bars on the mesh's longer side (a scale over 1)
  else if (a > CA) sy = CA / a; else sx = a / CA;                          // cover: the mesh is filled, the clip's overhanging side is cropped (a scale under 1)
  sx /= zoom; sy /= zoom; const fx = focus[0], fy = focus[1], ox = fit === 'contain' ? 0.5 : Math.min(1 - sx / 2, Math.max(sx / 2, fx)), oy = fit === 'contain' ? 0.5 : Math.min(1 - sy / 2, Math.max(sy / 2, fy));
  return new THREE.Vector4(sx, sy, ox, oy); }
export function clipMaterial(look = 'lcd', o = {}) {
  if (!(look in LOOKS)) throw new Error('[introB] clipMaterial: no look ' + look);
  const rot = (o.rot || 0) & 3, g = o.grid || GRID[look], bg = o.bg || [0, 0, 0];
  const U = { uMap: { value: SHARED.tex }, uFit: { value: fitOf(o.aspect || 16 / 9, o.fit || 'cover', o.focus || [0.5, 0.5], o.zoom || 1, rot) }, uGrid: { value: new THREE.Vector2(g[0], g[1]) }, uBg: { value: new THREE.Vector3(bg[0], bg[1], bg[2]) },
    uGain: { value: o.gain ?? GAIN[look] }, uOn: { value: 1 }, uStatic: { value: 0 }, uStrike: { value: 1 }, uRoll: { value: 0 }, uDim: { value: look === 'lcd' ? 1 : 0 }, uFrame: { value: 0 }, uRot: { value: rot }, uLook: { value: LOOKS[look] } };
  const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, fog: false, toneMapped: false, glslVersion: null }); m.name = 'introb-clip-' + look; m.userData.look = look;
  m.userData.refit = (aspect, fit = o.fit || 'cover', focus = o.focus || [0.5, 0.5], zoom = o.zoom || 1) => { U.uFit.value.copy(fitOf(aspect, fit, focus, zoom, rot)); };
  MATS.add(m); const d0 = m.dispose.bind(m); m.dispose = () => { MATS.delete(m); d0(); }; return m; }
export function clipScreen(look, w, h, o = {}) { const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), clipMaterial(look, { ...o, aspect: w / h })); mesh.name = 'introb-screen-' + look; mesh.frustumCulled = false; return mesh; }
