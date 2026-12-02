// clip.js (v11 holo, THE ARCHITECT'S FILE). THE SPEAKER'S STILLS FOR THE COLOSSUS: the colour still (assets/intro/f1080/NNNN.jpg, 1920 x 1080) and the figure
// builder's strip beside it (assets/intro/d/NNNN.jpg, 640 x 360: R the matte, G the relief, B the head's mask), both for the SAME number, loaded BEFORE the frame.
//   const clip = await createClip({ clip, dirC, dirD })   clip: another loader's record ({ tex, still, mean }: intro B's clipscreen.js SHARED) whose colour texture is
//                                                         then used as it is (nothing is loaded twice); without it the colour stills are loaded here
//   await clip.prepare(n)                                 the still n (0 .. 779) in both textures; null if it is there already
//   clip.texC, clip.texD, clip.hasD (false: no strip on disk yet: every part then uses the PRIOR of api.js HOLO_GLSL), clip.mean (linear), clip.still
import * as THREE from 'three';
import { HOLO } from './plan.js';
const load = src => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('[holo] no still ' + src)); im.src = src; });
const name = n => String(n).padStart(4, '0') + '.jpg';
export async function createClip({ clip = null, dirC = HOLO.DIR_C, dirD = HOLO.DIR_D } = {}) {
  const tex = srgb => { const t = new THREE.Texture(); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.generateMipmaps = srgb; t.minFilter = srgb ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = srgb ? 8 : 1; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
  const own = !(clip && clip.tex), C = { texC: own ? tex(true) : clip.tex, texD: tex(false), hasD: true, mean: new THREE.Color(0.2, 0.2, 0.2), still: -1, own, size: [1920, 1080] };
  const cv = document.createElement('canvas'); cv.width = 32; cv.height = 18; const g = cv.getContext('2d', { willReadFrequently: true });
  const meanOf = im => { try { g.drawImage(im, 0, 0, 32, 18); const d = g.getImageData(0, 0, 32, 18).data; let r = 0, gg = 0, b = 0; const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
    for (let i = 0; i < d.length; i += 4) { r += lin(d[i]); gg += lin(d[i + 1]); b += lin(d[i + 2]); } const k = 4 / d.length; C.mean.setRGB(r * k, gg * k, b * k); } catch (e) {} };
  let busy = null;
  C.prepare = n => { n = Math.min(HOLO.STILLS - 1, Math.max(0, Math.round(n))); if (!own) { C.texC = clip.tex; if (clip.mean) C.mean.copy(clip.mean); }
    if (n === C.still) return null;
    const jobs = []; if (own) jobs.push(load(dirC + name(n)).then(im => { C.texC.image = im; C.texC.needsUpdate = true; C.size = [im.naturalWidth, im.naturalHeight]; meanOf(im); }));
    if (C.hasD) jobs.push(load(dirD + name(n)).then(im => { C.texD.image = im; C.texD.needsUpdate = true; }, () => { if (C.hasD) console.warn(`[holo] no matte/relief strip at ${dirD} (still ${n}): THE PRIOR IS USED (figure builder: lab/v11/holo/tools/)`); C.hasD = false; }));
    C.still = n; return (busy = Promise.all(jobs)); };
  await C.prepare(0); return C; }
