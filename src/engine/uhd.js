// uhd.js (v11 uhd): the film was built and judged at 1920x1080; its final render is 3840x2160. Two things must follow the frame that is being rendered:
//
//   UHD.q          THE DETAIL: 1 at 1920x1080 and below, 2 at 3840x2160 (frame height / 1080, never under 1). Whatever is made at a fixed size and can be
//                  seen larger than that size in a 4K frame is made q times finer: the canvases that carry text and marks, the shadow maps, the levels of
//                  detail of the crowd, the segments of round things seen close. At q = 1 every one of them is exactly what it was.
//   UHD.look(h)    THE LOOK: by how much an effect that the engine measures in PIXELS must grow in a frame h pixels high so that it covers the same share
//                  of the picture as at 1080 (bloom and halation widths, the streak, the grain's size, the clamps of the fill blur and of the contact
//                  shadows, point sprites). 1 at 1080 and below: a frame of 1920x1080 or 960x540 is byte for byte what it was before this file existed.
//
// The height is read from the page's address (?h=2160: tools/render.mjs always passes it) when this module is first loaded, because textures and module-level
// tables are made before the engine exists. A page that gives no h is 1080. Outside a browser (tools/v10.py info imports story.js and shots.js in node) q is 1.
//   ?uhd=1   at any size: the film exactly as it was before this piece (q = 1, no effect rescaled): the "before" of every comparison
//   ?uhd=2   at 1920x1080: the detail of a 4K frame in a 1080 frame (to see what a finer canvas changes there); the look is not rescaled (it follows the frame)
const P = typeof location !== 'undefined' && location.search !== undefined ? new URLSearchParams(location.search) : null;
const H = (P && +P.get('h')) || 1080, FORCE = P && P.get('uhd') !== null && +P.get('uhd') > 0 ? +P.get('uhd') : 0;
// THE IMAGE TEXTURES (assets/textures: Poly Haven sets at 2K, 0.5 to 2 mm a texel) are the one thing here that cannot be made finer by drawing it again. Where
// the library holds a set at 4K as well (assets/textures_4k/<id>/<id>_<map>_4k.jpg, listed in assets/textures_4k/index.json; fetched by
// lab/v11/fix/uhd/tools/dl_textures_4k.py), a frame above 1080 takes that file in place of the 2K one: UHD.url is a three.js URL modifier that the Engine
// installs. No list, or a file not in the list: the 2K file, as before (a warning says so once).
let T4 = null;
if (P && (FORCE || H / 1080) > 1 && FORCE !== 1 && typeof fetch === 'function') {
  try { const r = await fetch('/assets/textures_4k/index.json', { cache: 'no-store' }); if (r.ok) T4 = new Set(await r.json()); } catch (e) { T4 = null; }
  if (!T4) console.warn('[uhd] assets/textures_4k/index.json is not there: the image textures stay at 2K in this ' + H + ' px frame');
}
export const UHD = {
  h: H, forced: FORCE,
  url: u => { if (!T4) return u; const m = /^(.*\/)textures\/([a-z0-9_]+)\/\2_([a-z0-9_]+)_2k\.jpg$/.exec(u); return m && T4.has(m[2] + '/' + m[2] + '_' + m[3] + '_4k.jpg') ? m[1] + 'textures_4k/' + m[2] + '/' + m[2] + '_' + m[3] + '_4k.jpg' : u; },
  textures4k: () => (T4 ? T4.size : 0),
  q: FORCE || Math.max(1, H / 1080),
  look: h => (FORCE === 1 ? 1 : Math.max(1, (h || H) / 1080)),
  /** a size in pixels made q times finer, never above `max` (8192 keeps a canvas quick to draw and far under the GPU's largest texture) and never smaller than it was */
  px: (n, max = 8192) => Math.max(n, Math.min(max, Math.round(n * (FORCE || Math.max(1, H / 1080))))),
  /** how many more times a candidate's shell is split in four for the close shots (src/char/androidlook.js fineHead): 0 at 1080, 2 at 2160 (one for the doubling of
   *  the frame and one more: at one, the triangles still showed faintly in the contact shadow under a chin; at two they are gone). ?uhdmesh=<n> tries another number. */
  mesh: P && P.get('uhdmesh') !== null ? Math.max(0, +P.get('uhdmesh') | 0) : ((FORCE || Math.max(1, H / 1080)) > 1 ? Math.round(Math.log2(FORCE || H / 1080)) + 1 : 0),
  /** a count of segments made finer with the frame, kept even where the original was even */
  seg: n => { const q = FORCE || Math.max(1, H / 1080); return q === 1 ? n : Math.round(n * q / 2) * 2; },
};
