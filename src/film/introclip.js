// introclip.js (v11 owner18 open3; RE-MADE v11 owner21 intro2). THE INTRODUCTION: a slot, OFF unless asked for (src/open2/nofly.js INTRO says how).
// With the slot off this file is never loaded and the film is the cut without it, to the bit.
//
//   installIntro(F, { cellP, X, P, placeCams }) -> { prepare(t) (a promise: the clip's still for page time t; null outside the insert), camAt(t), state(t), card }
//
// v11 owner21 intro2: the owner's twenty-first block and the additions of 18:30 to 18:42 (refs/owner_notes_29nov/NOTES.md; lab/v11/OWNER21.md). What happens, in the
// insert's own seconds x (frames of INTRO: strike, pushA, pushB, pullA, pullB, last, off, frames):
//   0 .. strike      the cell at its frame INTRO.at, alive (his body, the dust, the haze go on). He looks to the wall screen and holds his left hand out to it
//                    (src/film/cellscene.js introAct); the screen is DARK until his finger taps: then it strikes on (a line that opens, a surge) = CLIP SECOND 0.
//   strike .. pushA  the clip PLAYS on the tube in his cell: scan lines, the picture a little bowed and soft, a slow bar of hum, its light on him and on the haze.
//   pushA .. pushB   the lens goes in to the screen on one slow curve (its picture grows by the same share every frame; it swings square before the glass on the way),
//                    and as the picture comes to fill the frame the tube's look and the film's own (lens, haze, grade, grain) ease away: at pushB the frame IS
//                    the clip's still, to the bit (src/engine/filmlook.js `clean`: no copy is laid over it in the edit, and there is no frame of fade).
//   pushB .. pullA   the clip, full frame, clean.
//   pullA .. pullB   the same curve back, eased; the clip goes on playing on the tube; he is watching.
//   .. off           the last word is said in his cell; his hand is out again and taps at `off`: the picture breaks to static ON THE TUBE, which dies.
//   .. frames        his hand sinks, he turns back to the front: the pose of frame INTRO.at again. The static's last glow goes on over the cell scene's next second.
// Everything is a function of the frame's number: nothing is kept from frame to frame but the one still that prepare(t) has loaded for that frame.
import * as THREE from 'three';
import { INTRO } from '../open2/nofly.js';
import { INTRO_LIGHT } from './introlight.js';
import { setIntroAct } from './cellscene.js';
import { CELL_CLOCK } from '../world/cell.js';

const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, lerp = (a, b, u) => a + (b - a) * u, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const hash = n => { let x = (n * 0x9E3779B1) >>> 0; x ^= x >>> 15; x = Math.imul(x, 0x85EBCA6B); x ^= x >>> 13; x = Math.imul(x, 0xC2B2AE35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
/** What the picture on the wall screen is worth in the world (x the still's own values, before the film's exposure): set so that the picture on the tube and the clean
 *  picture are about as bright as each other where the one eases into the other (measured on the card at 18 frames of the move in: work/NOTES.md). */
export const INTRO_GAIN = 1.25;

// v11 owner21 fixd: (rev_cut 7: "THE INTRODUCTION SITS LETTERBOXED IN THE TUBE: grey bars above and below the video inside the glass: reads as a clip pasted on a grey
//  screen. Cure: scale the picture to fill the tube's face") THE PICTURE FILLS THE TUBE'S FACE AT EVERY SIZE. The tube's face is 4:3 and the clip 16:9: the card was a
//  16:9 sheet as wide as the raster, and the set's grey liner showed over and under it. Now:
//   * the card is a WINDOW: a sheet larger than the face, drawn only where the ray from the lens passes inside the bezel's lip (the lip's own rounded outline on the
//     tube's sphere: src/props/crt.js LIP, TUBE.R), so the picture's edge IS the lip, from every side, and nothing of the set shows inside it;
//   * the picture lies in the card's plane, z times the size it has when it is the frame (W x H). In his cell z = ZA (it covers the face's height and a twelfth more:
//     the face shows the middle 69 % of the clip's width, as a 4:3 set shows a wide picture); as the lens comes in and the picture nears the frame's height it eases
//     (over EW either side, in log size) to z = 1 / s: THE PICTURE IS THE FRAME, every pixel where it will stay, while the lip's two sides are still in the frame and
//     slide out of it. So there is never a bar: the picture covers the face until it covers the frame.
//   * s (the share of the frame's width that W takes) is given for every sub-frame by the lens itself (uS: P.cam below), so a frame's exposure smears nothing.
//  The tube's look (scan lines, the bar, the bow, the strike, the static) is laid over the FACE, not over the picture; it is gone before the picture is the frame.
const CARD_FRAG = /* glsl */`
uniform sampler2D tClip; uniform float uGain, uTube, uWarp, uPow, uSnow, uSnowGain, uFrame, uS, uZc, uEw, uSphR; uniform vec3 uCW, uXW, uYW, uNW, uSphC, uLipC, uLip; uniform vec2 uWH; varying vec3 vWorld;
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
void main() {
  // the window: where this ray meets the tube's sphere, and whether that is inside the lip
  vec3 dr = normalize(vWorld - cameraPosition), oc = cameraPosition - uSphC; float bq = dot(oc, dr), disc = bq * bq - (dot(oc, oc) - uSphR * uSphR); vec3 hp = cameraPosition + (-bq - sqrt(max(disc, 0.0))) * dr - uLipC;
  vec2 lq = abs(vec2(dot(hp, uXW), dot(hp, uYW))) - (uLip.xy - uLip.z); float sd = length(max(lq, 0.0)) + min(max(lq.x, lq.y), 0.0) - uLip.z;
  // the face's own coordinates (-1 .. 1 across the lip), in the card's plane
  vec2 pc = vec2(dot(vWorld - uCW, uXW), dot(vWorld - uCW, uYW)), c = pc / uLip.xy; float r2 = dot(c, c);
  // the bowed face of an old tube: the picture bulges (its edges' middles stay where they are, its corners are lost behind the mask)
  vec2 cw = c * (1.0 + 0.04 * uWarp * r2) / (1.0 + 0.04 * uWarp);
  // the strike: a line across the middle that opens to the whole height
  float open = max(0.004, smoothstep(0.0, 0.55, uPow)), fy = cw.y / open, inside = clamp((1.0 - abs(fy)) / max(fwidth(fy), 1e-6) + 0.5, 0.0, 1.0);
  // the picture's size: z (see above)
  float X = log(uZc * uS) + uEw, fz = X < -uEw ? X : (X < uEw ? -(X - uEw) * (X - uEw) / (4.0 * uEw) : 0.0), z = exp(fz) / uS;
  vec2 uv = vec2(cw.x, fy) * uLip.xy / (z * uWH) + 0.5, fuv = vec2(c.x, fy) * 0.5 + 0.5;
  vec3 col = texture2D(tClip, uv).rgb;
  // the video amplifier: a little smear along the line
  vec2 px = vec2(1.0 / 700.0, 0.0); vec3 sme = (texture2D(tClip, uv - px).rgb + texture2D(tClip, uv + px).rgb) * 0.3 + (texture2D(tClip, uv - 2.0 * px).rgb + texture2D(tClip, uv + 2.0 * px).rgb) * 0.2;
  col = mix(col, sme, 0.45 * uTube);
  // the scan lines (at the pitch they had: 120 to the old card's height; they come in as a line grows from two pixels of the frame to five, never at once, and their mean is the picture's own level)
  float ln = fuv.y * 120.0 * (2.0 * uLip.y / uWH.y), fw = fwidth(ln); col *= 1.0 + uTube * 0.34 * (1.0 - smoothstep(0.2, 0.5, fw)) * cos(6.2831853 * ln);
  // the bar an old tube shows a film camera: a soft dark band that climbs the picture (its mean is the picture's own level); the mains' flicker
  { float d = fract(fuv.y - uFrame * 0.0165) - 0.5, bar = exp(-d * d / 0.0098); col *= 1.0 + uTube * (-0.24 * (bar - 0.175) + 0.022 * (h21(vec2(uFrame, 3.0)) - 0.5)); }
  col *= 1.0 - uTube * 0.11 * r2;                                              // the tube is dimmer towards its corners
  // the strike's surge: the line is white before it is a picture
  col = mix(vec3(dot(col, vec3(0.3, 0.6, 0.1)) * 1.5 + 0.35), col, smoothstep(0.2, 1.0, uPow)) * (1.0 + 0.9 * exp(-uPow * 5.0) * step(uPow, 0.999));
  // static: snow in cells of the tube's own coarseness, a bar rolling through it
  if (uSnow > 0.0) { vec2 g = floor(fuv * vec2(320.0 * 2.0 * uLip.x / uWH.x, 180.0 * 2.0 * uLip.y / uWH.y)); float n = h21(g + vec2(uFrame * 17.31, uFrame * 7.77)), roll = 0.72 + 0.28 * sin(6.2831853 * (fuv.y * 2.6 + uFrame * 0.37));
    col = mix(col, vec3(n * n * 1.3) * roll * uSnowGain, uSnow); }
  if (disc <= 0.0 || sd > 0.0) discard;
  gl_FragColor = vec4(col * uGain * inside, 0.0);
}`;
const CARD_VERT = /* glsl */`varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;

export async function installIntro(F, { cellP, X, P, placeCams }) {
  const cell = cellP.cell, cs = cellP.cs, engine = F.engine, I = INTRO, A = I.a, B = I.b, TF = X.cell.a + I.at / 24, T_SCREEN = X.cell.a + CELL_CLOCK.screen;
  const fr = n => n / 24, ON = fr(I.strike), PA = fr(I.pushA), PB = fr(I.pushB), QA = fr(I.pullA), QB = fr(I.pullB), OFF = fr(I.off), END = fr(I.frames), MID = (PB + QA) / 2;
  const inIntro = t => t >= A - 0.25 && t < B + 0.25, after = t => !inIntro(t) && t >= TF - 1e-4 && t < T_SCREEN, ct = t => (inIntro(t) ? TF : t);
  /** seconds of the insert at page time t (it runs on over the cell scene's next frames, for the static's last glow) */
  const xOf = t => (inIntro(t) ? t - A : END + (t - TF));
  // ---- the card: a plane of 16:9 just before the glass of the wall screen, as wide as the glass ------------------------------------------------------------------
  cell.group.updateMatrixWorld(true); const R = cell.crt.screenRect(), W = 2 * R.halfRight.length() * 0.94, H = W * 9 / 16;
  // v11 owner21 fixd: the tube's face in the world. src/props/crt.js: TUBE { w: 0.247, R: 0.52 }, LIP { hw: 0.1235, hh: 0.0930, rc: 0.019 } on the sphere of the glass, 1.5 mm
  //  before it; the set's own scale (src/props/wallscreen.js) is read from the raster's half width. The card stands 11.5 mm (of the set) before the glass's middle: half a
  //  millimetre behind the casing's front, before every part of the bezel (which writes its depth squeezed towards that front from 0.62 m away: crt.js FLAT_FRAG_MAIN).
  const SC = R.halfRight.length() / (0.247 / 2 * ((cell.crt.uniforms && cell.crt.uniforms.uRasterScale ? cell.crt.uniforms.uRasterScale.value.x : 0.905))), LIPW = [0.1235 * SC, 0.0930 * SC, 0.019 * SC], SPH_R = 0.52 * SC;
  const ZC = 1.02 * 2 * LIPW[1] / H, EW = 0.08, ZA = ZC * Math.exp(EW);      // ZC: the picture covers the face's height (and 2 % for the glass's bow); EW: the ease (log size); ZA: its size in his cell
  /** the picture's size (x W, H) when W takes the share s of the frame's width: as CARD_FRAG */
  const zOf = s => { const X = Math.log(ZC * s) + EW, f = X < -EW ? X : X < EW ? -(X - EW) * (X - EW) / (4 * EW) : 0; return Math.exp(f) / s; };
  const ax = R.halfRight.clone().normalize(), ay = R.halfUp.clone().normalize(), an = R.normal.clone().normalize(), ctr = R.center.clone().addScaledVector(an, 0.0115 * SC), SPH_C = R.center.clone().addScaledVector(an, (0.0015 - 0.52) * SC);      // v11 owner21 fixd: (ctr: it was 0.010 m before the glass)
  const tex = new THREE.Texture(); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter; tex.anisotropy = 16; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  const U = { tClip: { value: tex }, uGain: { value: INTRO_GAIN }, uTube: { value: 1 }, uWarp: { value: 1 }, uPow: { value: 1 }, uSnow: { value: 0 }, uSnowGain: { value: 1 }, uFrame: { value: 0 },
    // v11 owner21 fixd: (the window and the picture's size: CARD_FRAG)
    uS: { value: 0.04 }, uZc: { value: ZC }, uEw: { value: EW }, uSphR: { value: SPH_R }, uSphC: { value: SPH_C.clone() }, uLipC: { value: R.center.clone() }, uLip: { value: new THREE.Vector3(...LIPW) }, uWH: { value: new THREE.Vector2(W, H) },
    uCW: { value: ctr.clone() }, uXW: { value: ax.clone() }, uYW: { value: ay.clone() }, uNW: { value: an.clone() } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: CARD_VERT, fragmentShader: CARD_FRAG, toneMapped: false }), card = new THREE.Mesh(new THREE.PlaneGeometry(2 * LIPW[0] + 0.12 * SC, 2 * LIPW[1] + 0.12 * SC) /* v11 owner21 fixd: larger than the face (it was W x H): the lip cuts it */, mat); card.name = 'intro-card';
  { card.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(ax, ay, an)); card.position.copy(ctr); F.scene.add(card); cell.group.updateMatrixWorld(true); card.updateMatrixWorld(true); cell.group.attach(card); card.visible = false; }
  // (while the card is on, the tube behind it is not drawn: seen from more than half a metre it came through the card)
  const tube = cell.group.getObjectByName('crt-screen') || null;
  // ---- the clip: numbered stills, 24 a second (the farm's Chrome plays no H.264). 1920x1080 if they are there (assets/intro/f1080), else 1280x720 (assets/intro/f) ------
  const loadFrom = (dir, n) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('no still ' + dir + n)); im.src = dir + String(n).padStart(4, '0') + '.jpg'; });
  let DIR = null, cur = { n: -1, img: null };
  if (I.clip) for (const d of ['/assets/intro/f1080/', '/assets/intro/f/']) { try { const im = await loadFrom(d, 0); DIR = d; cur = { n: 0, img: im }; console.log(`[intro] stills ${d}: ${im.naturalWidth}x${im.naturalHeight}`); break; } catch (e) { console.warn('[intro] ' + e.message); } }
  if (!DIR) { const cv = document.createElement('canvas'); cv.width = 1280; cv.height = 720; const g = cv.getContext('2d'); g.fillStyle = '#7b7d80'; g.fillRect(0, 0, 1280, 720); g.fillStyle = '#6d6f72'; g.fillRect(40, 40, 1200, 640);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8e9ea'; g.font = '600 112px Helvetica, Arial, sans-serif'; g.fillText('INTRODUCTION', 640, 360); cur = { n: 0, img: cv }; console.warn('[intro] no stills: the grey card stands in'); }
  /** the clip's still at page time t (-1: the screen has not struck yet; clipFrames or more: the clip is over) */
  const clipFrame = t => { const f = Math.round((t - A) * 24) - I.strike; return f < 0 ? -1 : Math.floor(f * I.rate + 1e-6); };
  const seek = async n => { if (!DIR || cur.n === n) return; try { cur = { n, img: await loadFrom(DIR, n) }; } catch (e) { console.warn('[intro] ' + e.message); } };
  /** once per frame, BEFORE it is made (film.js awaits it in onFrame): the clip's still for page time t. null: nothing to wait for */
  const prepare = t => { const m = F.memAt ? F.memAt(t) : null; if (m) t = m.t; if (!inIntro(t)) return null; const n = clipFrame(t); return n < 0 || n >= I.clipFrames ? null : seek(n); };
  // ---- the lens -------------------------------------------------------------------------------------------------------------------------------------------
  const wideShot = cs.shots.find(s => s.name === 'cell_wide'), w0 = wideShot.cam(TF), FOCAL = 40, D = W * FOCAL / 36;      // (D: from there a 40 mm lens sees the card as the whole frame, exactly)
  const cW = new THREE.Vector3(), qW = new THREE.Quaternion(); card.getWorldPosition(cW); card.getWorldQuaternion(qW);
  const xW = new THREE.Vector3(1, 0, 0).applyQuaternion(qW), yW = new THREE.Vector3(0, 1, 0).applyQuaternion(qW), nW = new THREE.Vector3(0, 0, 1).applyQuaternion(qW);
  const v0 = new THREE.Vector3(...w0.pos).sub(cW), RHO0 = v0.length(), dir0 = v0.clone().normalize(), ANG = Math.acos(clamp(dir0.dot(nW), -1, 1)), perp = dir0.clone().addScaledVector(nW, -dir0.dot(nW)).normalize();
  /** how far in the lens is (0 the wide set-up .. 1 the clip is the frame) at insert second x */
  const eAt = x => (x < QA ? sm((x - PA) / (PB - PA)) : 1 - sm((x - QA) / (QB - QA)));
  const camE = e => { if (e <= 0) return { ...w0, e: 0, s: W * w0.focal / (36 * RHO0) };
    // the picture grows by the same share for each step of e: the distance and the focal length go geometrically; the lens swings square before the glass in the first 70%
    const rho = RHO0 * Math.pow(D / RHO0, e), focal = w0.focal * Math.pow(FOCAL / w0.focal, e), a = ANG * (1 - sm(e / 0.7)), dir = nW.clone().multiplyScalar(Math.cos(a)).addScaledVector(perp, Math.sin(a));
    const pos = cW.clone().addScaledVector(dir, rho), kl = sm(e / 0.5), ku = sm(e / 0.7), look = [lerp(w0.look[0], cW.x, kl), lerp(w0.look[1], cW.y, kl), lerp(w0.look[2], cW.z, kl)], fo = w0.focusOn || w0.look;
    const up = new THREE.Vector3(0, 1, 0).lerp(yW, ku).normalize();
    return { pos: pos.toArray(), look, up: up.toArray(), focal, fstop: lerp(w0.fstop, 8, kl), focusOn: [lerp(fo[0], cW.x, kl), lerp(fo[1], cW.y, kl), lerp(fo[2], cW.z, kl)], sway: (w0.sway || 0) * (1 - sm(e / 0.3)), e, s: W * focal / (36 * rho) }; };
  const camAt = t => camE(eAt(t - A));
  // ---- what the screen and the film's look are doing at a frame --------------------------------------------------------------------------------------------------
  /** s: the share of the frame's width the picture takes. From it: tube (the old set's look), warp (its bowed face), k (how far the pixel is the clip's own), lens (the film's lens faults) */
  // v11 owner21 fixd: (the tube's look is off and the pixel is the clip's own BEFORE the picture is locked to the frame, at s = 1 / ZC, about 0.62: from there the lip's
  //  sides slide over a picture that does not move, and scan lines that moved with them would crawl over it. It was tube: 1 - sm((s - 0.45) / 0.5), k: sm((s - 0.4) / 0.6))
  const S_LOCK = 1 / ZC, looks = s => ({ tube: 1 - sm((s - 0.28) / (0.96 * S_LOCK - 0.28)), warp: 1 - sm((s - 0.2) / 0.32), k: sm((s - 0.3) / (S_LOCK - 0.3)), lens: 1 - sm((s - 0.2) / 0.3) });
  const state = t => { const x = xOf(t), f = Math.round(x * 24), n = inIntro(t) ? clipFrame(t) : I.clipFrames, c = inIntro(t) ? camAt(t) : null, exact = inIntro(t) && f >= I.pushB && f < I.pullA;
    const on = f >= I.strike && x < OFF + 2.4, snow = f >= I.off, xs = x - OFF, pow = (x - ON) / 0.3 + 1 / 7.2;
    return { x, f, n, on, exact, s: c ? c.s : 0, pow: clamp(pow, 0, 1), snow: snow ? 1 : 0, snowGain: snow ? Math.exp(-xs / 0.85) * (1 - sm((xs - 1.5) / 0.9)) * (1 + 0.8 * Math.exp(-xs / 0.07)) : 0 }; };
  // the clean picture's ray set-up for the final pass (in the card's own metres), from the lens as it stands in the MIDDLE of the frame's exposure (the shot's shutter opens at the frame's instant)
  const cleanFor = (t, k, exact) => { if (exact) return { tex, k: 1, exact: true, c: [0, 0, 1], d0: [0, 0, -1], dx: [0, 0, 0], dy: [0, 0, 0], size: [W, H] };
    const c = camAt(t + 0.25 / 24), pos = new THREE.Vector3(...c.pos), fw = new THREE.Vector3(...c.look).sub(pos).normalize(), up0 = new THREE.Vector3(...(c.up || [0, 1, 0])), rt = new THREE.Vector3().crossVectors(fw, up0).normalize(), up = new THREE.Vector3().crossVectors(rt, fw);
    const th = 18 / c.focal, tv = th / engine.camera.aspect, loc = v => [v.dot(xW), v.dot(yW), v.dot(nW)], sub = (a, b, kb) => [a[0] + b[0] * kb, a[1] + b[1] * kb, a[2] + b[2] * kb];
    const F0 = loc(fw), R0 = loc(rt), U0 = loc(up);
    const z = zOf(c.s);      // v11 owner21 fixd: (the picture's size at the middle of this frame's exposure, and the lip that cuts it: src/engine/filmlook.js uCleanLip)
    return { tex, k, exact: false, c: loc(pos.sub(cW)), d0: sub(sub(F0, R0, -th), U0, -tv), dx: [R0[0] * 2 * th, R0[1] * 2 * th, R0[2] * 2 * th], dy: [U0[0] * 2 * tv, U0[1] * 2 * tv, U0[2] * 2 * tv], size: [W * z, H * z], lip: [LIPW[0], LIPW[1], LIPW[2], SPH_R], lipC: loc(SPH_C.clone().sub(cW)) }; };
  let drawn = NaN, L = { tube: 1, warp: 1, k: 0, lens: 1 };
  /** once per frame: the card, the tube behind it, the clean picture, for page time t */
  const draw = t => { const st = state(t), show = (inIntro(t) || after(t)) && st.on; card.visible = show; if (tube) tube.visible = !show; engine.look.clean = null; L = { tube: 1, warp: 1, k: 0, lens: 1 }; if (!show) return st;
    if (cur.img && tex.image !== cur.img) { tex.image = cur.img; tex.needsUpdate = true; }
    L = looks(st.s); if (st.exact) L = { tube: 0, warp: 0, k: 1, lens: 0 };
    U.uS.value = st.s > 0 ? st.s : camE(0).s;      // v11 owner21 fixd: (for a frame whose lens is not the insert's own: the wide set-up's share. The insert's lens sets it again for every sub-frame: P.cam below)
    U.uTube.value = L.tube; U.uWarp.value = L.warp; U.uPow.value = st.pow; U.uSnow.value = st.snow; U.uSnowGain.value = st.snowGain; U.uFrame.value = st.f;
    if (L.k > 0 && inIntro(t) && !st.snow && st.pow >= 1) { engine.look.clean = cleanFor(t, L.k, st.exact); const im = tex.image; engine.look.clean.px = [im.naturalWidth || im.width || 1920, im.naturalHeight || im.height || 1080]; }
    if (F.K && F.K.introNoClean) engine.look.clean = null;      // (?k={"introNoClean":1}: the picture on the tube without the clip's own pixels mixed in: to measure the one against the other)
    drawn = st.f; return st; };
  // ---- the screen's light on the cell: the picture's own colour, frame by frame (src/film/introlight.js), its small changes made larger; the strike; the static ----------
  const MEAN = (() => { const m = [0, 0, 0]; for (const q of INTRO_LIGHT) { m[0] += q[0]; m[1] += q[1]; m[2] += q[2]; } return m.map(v => v / INTRO_LIGHT.length); })(), CD = 3.8;
  const lightAt = t => { const st = state(t); if (!(inIntro(t) || after(t)) || !st.on) return null;
    if (st.snow) { const v = (0.5 + 0.35 * hash(st.f * 31 + 5)) * st.snowGain; return { rgb: [0.62 * v, 0.66 * v, 0.72 * v], cd: CD }; }
    const q = INTRO_LIGHT[clamp(st.n, 0, INTRO_LIGHT.length - 1)], fl = 1 + 0.03 * (hash(st.f * 13 + 1) - 0.5) + 0.05 * Math.sin(st.f * 0.41) * Math.sin(st.f * 0.093), surge = st.pow < 1 ? st.pow * (1 + 1.2 * Math.exp(-st.pow * 4)) : 1;
    return { rgb: [0, 1, 2].map(i => Math.max(0, (MEAN[i] + 7 * (q[i] - MEAN[i])) / 0.23 * fl * surge)), cd: CD }; };
  // ---- the place: in the insert the cell stands at its frame INTRO.at, alive; the card is there when it should be ------------------------------------------------------
  { const pose = P.pose, update = P.update, grade = P.grade, frame = P.frame, cam = P.cam, crtL = cell.crt.light, lifeT = x => TF + (x < MID ? x : x - END);
    const posed = (t, fn) => { setIntroAct(inIntro(t) ? t - A : null); try { return fn(); } finally { setIntroAct(null); } };
    P.pose = ts => posed(ts, () => pose(ct(ts)));
    P.update = (ts, ctx) => { update(ct(ts), ctx);
      if (inIntro(ts)) { const tl = lifeT(ts - A); if (cell.dust) { cell.dust.update(tl, ctx); cell.dust.uniforms.uGain.value *= 1 - sm((camAt(ts).s - 0.08) / 0.3); }      // (the motes: none once the lens is near the glass: a mote a hand from the lens was a pale disc over the speaker's face)
        if (cellP.fog && cellP.fog.update) cellP.fog.update(tl); }      // (the motes and the haze drift on; their clock is put back while the clip is the whole frame)
      const li = lightAt(Math.floor(ts * 24 + 1e-4) / 24); if (li && crtL) { crtL.color.setRGB(li.rgb[0], li.rgb[1], li.rgb[2]).multiplyScalar(cell.params.crt); crtL.intensity = li.cd; } };
    P.frame = t => posed(t, () => frame(ct(t)));
    P.grade = (lookP, base, t, shot) => { grade(lookP, base, ct(t), inIntro(t) ? { ...shot, name: 'cell_wide' } : shot); draw(t);
      if (inIntro(t) || after(t)) cell.params.crtHaze *= 0.3;      // (a whole picture gives far more light than a page of text: the haze before the glass would veil it)
      if (inIntro(t)) { lookP.distortion *= L.lens; lookP.ca *= L.lens; } };      // (the film's lens bows and fringes the picture: not while the clip's own pixels are being mixed in)
    P.cam = (name, t) => { if (name !== 'cell_intro') return cam(name, t); const c = camAt(t); U.uS.value = c.s; return c; }; placeCams.cell = P.cam; }      // v11 owner21 fixd: (uS for every sub-frame; it was name === 'cell_intro' ? camAt(t) : cam(name, t))
  console.log(`[intro] the slot is ON (owner21 scheme): ${DIR || 'no stills: the grey card'}; ${I.frames} frames at page ${A}; strike at frame ${I.strike}; card ${W.toFixed(3)} x ${H.toFixed(3)} m; the lens ${RHO0.toFixed(2)} m -> ${D.toFixed(3)} m`);
  return { prepare, camAt, state, card, looks, zOf };
}
