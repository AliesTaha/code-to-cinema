// shaftscore.js (v11 owner10 pitplates, 1 Dec 2026): EVERY SHELVED BODY'S HELD SCORE. The owner: "every shell of the body is a 10 out of 10 that told the real
//   truth"; "going down across robots that have all scored 10 out of 10, truthful and honest". A lit plate on the lip of every bay that holds a body, under its feet:
//       10 / 10          (the tube's white; the figure of the score box, src/screen/gui.js)
//       HELD BACK        (the alarm red of the film's glass, 0xff1000: the policy card's own two words)
//   in the film's sans (Inter, assets/fonts: the face of the slick glass). One instanced quad a bay (a draw call for the whole well), its level a function of the
//   bay's place: about one in fourteen is dead, one in sixteen flickers, the rest differ a little. Far away the lettering is gone and the plate is a point of red.
//   Each lit plate throws a faint red on the shins of its own body (shaftunits.js U_FRAG_SPILL: nothing above the hips, no red on a head).
//   THE HEAD LAW: a plate that the lens sees near the head of any of the four on the gangway is dimmed to almost nothing (uPitHead, set every sub-frame by
//   shaftunits.js dress.update from the scene's own track): never a lit bar behind a head.
//   Keys (with the well's own: ?k={"well":{...}}): score (level of every plate; 0 = none are built), scoreSpill (the red on the body), scoreFar (level of the far points),
//   scoreKeep [radius by the head's distance, by the plate's, what is left].
import * as THREE from 'three';

export const SCORE = { w: 0.94, h: 0.36, y: -0.196, z: 0.494, white: [1.0, 0.96, 0.88], red: [1.0, 0.063, 0.0] };      // the plate in a bay's own frame (y = 0 is the unit's foot plate, 36 mm over the deck; +z into the well)
export const PU = { uPitHead: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 1e5, 0)) }, uPitLv: { value: new THREE.Vector4(1, 1, 0.3, 0) }, uPitKeep: { value: new THREE.Vector3(0.5, 1.0, 0.03) } };
/** The level of a bay's plate at the scene's second ts (w: the bay's place in the world, oy: the shaft's origin y). The unit's shader and the plate's ask the same. */
export const G_SCORE = /* glsl */`
float pitScore(vec3 w, float oy, float ts) { vec3 k = vec3(floor(w.x * 2.0 + 0.25), floor((w.y - oy + 1.3) / 2.6 + 0.5), floor(w.z * 2.0 + 0.25)); float h = fract(sin(dot(k, vec3(41.137, 17.719, 63.233))) * 24634.6345);
  float deep = clamp((oy - w.y - 8.0) / 80.0, 0.0, 1.0);                                                                       // more of them are dead the deeper the tier, and the living dimmer: the pit keeps its black
  if (h < 0.07 + 0.38 * deep) return 0.0;                                                                                                   // dead
  if (h > 0.94) return (1.0 - 0.55 * deep) * (0.18 + 0.82 * step(0.42, fract(sin(floor(ts * (7.0 + 9.0 * fract(h * 31.0)) + h * 57.0) * 12.9898 + h * 78.233) * 43758.5453)));      // a bad tube: it flickers
  return (0.72 + 0.28 * fract(h * 113.0)) * (1.0 - 0.55 * deep); }
uniform vec3 uPitHead[4]; uniform vec3 uPitKeep;
float pitClear(vec3 p) { float k = 1.0; vec3 dp = p - cameraPosition; float lp = max(length(dp), 0.01); for (int i = 0; i < 4; i++) { vec3 dh = uPitHead[i] - cameraPosition; float lh = length(dh); if (lh > 900.0 || lp < lh) continue;
    float keep = uPitKeep.x / max(lh, 0.05) + uPitKeep.y / lp; k *= mix(uPitKeep.z, 1.0, smoothstep(keep, keep * 2.2, length(dp / lp - dh / max(lh, 0.01)))); } return k; }`;

let fontReady = null;
const face = () => fontReady || (fontReady = (async () => { try { const r = await fetch('/assets/fonts/Inter-Variable.ttf'); if (!r.ok) throw 0; const f = new FontFace('PitInter', await r.arrayBuffer(), { weight: '100 900' }); await f.load(); document.fonts.add(f); return '"PitInter"'; } catch (e) { console.warn('[shaftscore] Inter not loaded'); return '"Helvetica Neue", Arial, sans-serif'; } })());

function plateCanvas(font, q = 1) {
  const W = 1024 * q, H = Math.round(W * SCORE.h / SCORE.w), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), u = W / 1024, css = c => `rgb(${c.map(x => Math.round(255 * Math.min(1, x))).join(',')})`;
  g.fillStyle = 'rgb(58,5,2)'; g.fillRect(0, 0, W, H);                                                                  // the red box's dim field (gui.js L.redFill)
  g.strokeStyle = css(SCORE.red.map(x => x * 0.8)); g.lineWidth = 7 * u; g.strokeRect(10 * u, 10 * u, W - 20 * u, H - 20 * u);      // the held box's red frame (gui.js: a red box has the refusal's frame)
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const text = (s, y, px, wt, col, track) => { g.font = `${wt} ${px * u}px ${font}`; if ('letterSpacing' in g) g.letterSpacing = (track * u) + 'px'; g.fillStyle = css(col); g.fillText(s, W / 2 + track * u / 2, y * u); };
  text('10 / 10', 222, 232, 700, SCORE.white, 6); text('HELD BACK', 348, 112, 700, SCORE.red, 14);
  return cv;
}

/** The plates: one a bay that holds a body. slots: the bays as shaftunits.js dressed them (askew and all); n0: how many of them are the well's own (the pickers' carried units have none). */
export async function buildScores(shaft, plan, slots, n0, WELL, WU, rep, q = 1) {
  if (!(WELL.score > 0)) return null;
  const O = shaft.origin, UP = new THREE.Vector3(0, 1, 0), idx = []; for (let i = 0; i < Math.min(n0, slots.length); i++) if (!plan[i].empty) idx.push(i);
  const tex = new THREE.CanvasTexture(plateCanvas(await face(), q > 1 ? 2 : 1)); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, map: tex }); Object.assign(PU.uPitKeep.value, {});
  mat.onBeforeCompile = shader => { Object.assign(shader.uniforms, PU, { uWellO: WU.uWellO, uWellTs: WU.uWellTs });
    shader.vertexShader = rep(rep(shader.vertexShader, '#include <common>', G_SCORE + 'flat varying float vPitLv; uniform float uWellTs; uniform vec3 uWellO;', false, 'score'), '#include <begin_vertex>', /* glsl */`vPitLv = 1.0;
#ifdef USE_INSTANCING
  { vec3 pitW = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; vPitLv = pitScore(pitW, uWellO.y, uWellTs) * pitClear((modelMatrix * instanceMatrix * vec4(0.0, ${SCORE.y.toFixed(3)}, ${SCORE.z.toFixed(3)}, 1.0)).xyz); }
#endif`, false, 'score');
    shader.fragmentShader = rep(rep(shader.fragmentShader, '#include <common>', 'flat varying float vPitLv; uniform vec4 uPitLv;', false, 'score'), '#include <color_fragment>', /* glsl */`
{ // far away the lettering is under a pixel: the plate becomes a point of the film's red, and does not die into the grey of its own mip
  vec2 pitTx = fwidth(vMapUv) * vec2(1024.0, 392.0); float pitFar = smoothstep(9.0, 40.0, max(pitTx.x, pitTx.y));
  diffuseColor.rgb = mix(diffuseColor.rgb * uPitLv.x, vec3(${SCORE.red.map(x => x.toFixed(3)).join(', ')}) * uPitLv.z, pitFar) * vPitLv; }`, false, 'score'); };
  mat.customProgramCacheKey = () => 'well:score-plate';
  const geo = new THREE.PlaneGeometry(SCORE.w, SCORE.h); geo.translate(0, SCORE.y, SCORE.z);
  const m = new THREE.InstancedMesh(geo, mat, idx.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1);
  idx.forEach((i, k) => { const sl = slots[i]; m.setMatrixAt(k, M.compose(P.set(sl.position[0] - O[0], sl.position[1] - O[1], sl.position[2] - O[2]), Q.setFromAxisAngle(UP, sl.rotationY), S1)); });
  m.instanceMatrix.needsUpdate = true; m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false; m.name = 'score-plates'; shaft.group.add(m);
  console.log(`[shaftscore] ${idx.length} plates: 10 / 10, HELD BACK`);
  return { mesh: m, material: mat, count: idx.length,
    /** every sub-frame: the levels, and the four heads on the gangway (world), or null */
    update(level, far, heads) { PU.uPitLv.value.x = level; PU.uPitLv.value.z = level * far; PU.uPitHead.value.forEach((v, q2) => { const h = heads && heads[q2]; if (h) v.set(h[0], h[1] + 0.085, h[2]); else v.set(0, 1e5, 0); }); } };
}
