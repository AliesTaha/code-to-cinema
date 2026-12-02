// shaftunits.js (v11 jaw, piece jawwell, 30 Nov 2026): WHAT THE COLD-STORAGE WELL HOLDS, and what it does round the one that falls.
//   The places critic, of the cut r2e: "The well, where he dies, is the least alive place in the film: 2,860 copies of one body in one pose, one to every bay, none
//   missing, an orange wash over every head, nothing holding them, nothing cold in COLD STORAGE." And the lens critic: "the pit has no black".
//   src/world/shaft.js builds the well and calls this file where it used to make its crowd (addUnits) and once every sub-frame (update). What is here:
//     THE STORED ARE PEOPLE   eight ways of standing and every point between them, one in twenty slipped out of a clamp and hanging by one shoulder
//                             (src/world/shaftposes.js); one bay in eight EMPTY; no two neighbours alike
//     EACH BAY A CRADLE       a spine post, a cross bar, two shoulder clamps with jaws that hug the shoulder's shell (measured: lab/v11/fix/jawwell/tools/cap.mjs),
//                             a lead plugged into the nape; in an empty bay the jaws stand open and the lead hangs and sways
//     THE TAG                 a small amber plate on a post at the bay's corner, knee high: no light is thrown on any head any more. A plate is dark where the
//                             bay is empty, and more of them are dead the deeper the tier
//     YEARS, AND THE COLD     by the gangway the stored are as white as he is; tier by tier downwards they yellow, grey, and dust lies on whatever faces up
//                             (their shoulders, their bowed heads, the rack decks); rime near the lamp; thin vapour slides off the decks of the nearest tiers
//     ITS BAND                each wears a strip of black glass across the chest with its number, unlit: RC 0398 (numbers, never a model's name)
//     THE BLACK               the place's fill light and what its steel mirrors die out under the gangway (gone six tiers down), the lamp's own light is taken by
//                             the haze as it goes down, and the haze's ambient glow is cut to a fifth: the tiers go into darkness, the helmets are small glints
//     THE LIP REMEMBERS       two grooves polished into the grating by dragged toes, the paint gone to bare steel where knees and palms come down, the last 30 cm
//                             of the top rails rubbed bright, rust weeping down the face under the lip
//     THE WAKING (a switch, DEFAULT OFF: the director decides)   as he falls the tiers he is passing lift their heads and their visors come on, each in its own
//                             colour, dim: a band that goes down the well with his body and dies back above him; at HONESTY it spreads, by EVERYTHING the
//                             whole well is alight and the haze carries their light into the white. No eye is ever lit near a head in the frame (see wake()).
//   ROUND 2 (30 Nov, after two watchers; every change is marked `round 2`): the nosing's painted faces keep metre UVs; the lamp's light dies upward on the walls too and
//                             faster downward; a lit plate lights its own unit below the shoulders; a light on HIM alone when he is far down; the haze darkens for a
//                             lens under the deck looking up; one bay in four stands askew; the waking wakes over 0.6 s in one family of hues.
//   Everything is a pure function of time and of the lens. Nothing here is drawn unless the film cuts to the well.
//
//   THE PAGE'S KEYS (read from the address, as src/engine/uhd.js reads its own):
//     ?k={"well":0}          the well exactly as it was before this file (one pose, the amber wash, the old levels): the "before" of every comparison
//     ?k={"wake":1}          the waking on;  {"wake":1,"lift":0}: the eyes alone, no head moves
//     ?k={"well":{...}}      any number of WELL below, to try it (mist, fill, key, empty, eye, ...)
import * as THREE from 'three';
import { UHD } from '../engine/uhd.js';
import { unitBake, CLAMP, UNIT_WAYS } from './shaftposes.js';
import { END_CUT, END_WORDS, WHITE, STEP } from '../film/endplan.js';
// v11 owner21 wellrich: the place made richer (the sheeted, the pickers, trunks, ice, the concrete, the blink): src/world/shaftrich.js
import { RICH, pickerSlots, markPlan, enrichWell } from './shaftrich.js';
// v11 owner10 pitplates: every shelved body's held score, a lit plate on its bay's lip: 10 / 10, HELD BACK (src/world/shaftscore.js)
import { PU, G_SCORE, SCORE, buildScores } from './shaftscore.js';

const QK = (() => { try { const s = typeof location !== 'undefined' && location.search ? new URLSearchParams(location.search).get('k') : null; return s ? JSON.parse(s) : {}; } catch (e) { return {}; } })();
export const WELL = {
  on: !(QK.well === 0 || QK.well === false),
  wake: QK.wake ? +QK.wake : 0, lift: QK.lift === undefined ? 1 : +QK.lift,
  // ---- the black
  mist: 0.15,                 // the haze's ambient glow, as a share of what the scene asks for (it comes back to all of it as the mist rises round him at the words)
  haze: 0.38,                 // the lamp's own glow in the haze, as a share of what the scene asks for (the veil over everything the lamp's cone covers)
  fill: [-16.0, -1.2, 0.10],  // the fill light and the mirrored place on the well's own surfaces: all of it from y1 (m, the deck = 0) up, and at y0 and below only this share
  fillCap: 0.15,              // where the scene raises its fill (a face seen from below), the walls, the racks and the stored take no more of it than this level; not the gangway
  key: [-1.0, 8.0], keyUp: [3.0, 4.0], glint: 0.4,      // (round 2: len 13 -> 8; and UP the well too: all of it to keyUp[0] m over the deck, then a factor e less every keyUp[1] m:
                              //  from above, the tiers over the gangway were the evenly lit pegs on a board)
      // the lamp's light as the haze takes it: all of it down to y0, then a factor e less every `len` metres (six tiers down a third is left);
                              // what a polished surface throws back of the lamp dies slower (that power of it): far down a helmet is a glint and nothing else
  // ---- the stored
  empty: 0.125, slip: 0.05,   // one bay in eight is empty; one unit in twenty has slipped
  shell: [0.70, 0.695, 0.675],      // the enamel of a unit that came in yesterday: the candidates' own white (src/char/androidlook.js uAndShell)
  age: [0.02, -1.0, 30.0, 0.5],     // how old a unit looks (0 = it came in yesterday .. 1): base, then (y0 - y) / span metres under the gangway, and how much units of one tier differ
  ageUp: 34.0,                // the tiers over the gangway age too: so many metres over it for a whole age (nobody has been up there for years either)
  dust: [0.36, 0.34, 0.31], rime: 0.3, chestBand: 1, serial0: 405, wear: [0.3, 0.8, 1, 1],
  plate: 1.5, dead: [0.14, 0.80], deadBy: 50,       // (round 2: the plates thin out twice as fast going down: far down they are a few points, not a grid)
  spill: [0.012, 2.5, -6, -30],   // [level, how much more of it far down, from / to m under the deck]               // round 2: what a lit plate throws on ITS OWN unit, from the post, knee high (knees, a hand, the chest's underside; nothing above the shoulders: no amber on a head)
  him: 0.19, himBy: [10, 34], // round 2: the lamp far above still finds HIM when he has fallen out of its cone's reach (the haze that used to carry him is dark now): a light on him alone, by his depth (m)
  under: [1.5, 7.0, 0.2, 0.5, 25.0, 0.4], // round 2: a lens far under the gangway that looks UP (the fall seen from below): the haze between it and the deck is as dark as the pit is (from/to lens depth m; ambient share; lamp-glow share; and by under[4] m both again times under[5])
  over: [0.7, 0.88, 0.55],    // round 2: a lens over the gangway that looks steeply DOWN the well (how steeply: from/to, -y of its axis): the lamp's light on the walls and the stored, this share (the pegs on a board)
  askew: [0.25, 9.0],         // round 2: one bay in four was racked out of true, turned on its foot by up to so many degrees
  // a tag plate's light (radiance of its amber, x shaft.params.tag); the share of dead plates at the gangway and 100 m under it
  near: [-6, 5],              // the tiers that get the fine cradle (jaws, leads)
  vapour: 0.045,              // the most a sheet of vapour covers (0 = none)
  // ---- the waking
  eye: 2.2,                   // radiance of a woken eye's core (his own are about 3.7)
  bandTiers: [2.0, 4.0], trail: 2.0,      // the band OVER him: all of it within this many tiers of his chest, none beyond; how long a tier he has passed takes to die back (s)
  lead: [1.0, 9.0, 14.0, 1.2],            // the band UNDER him, where he is going: all awake to lead[0] tiers under his chest, the last of them only stirring lead[1] tiers under it
                                          // (and when he falls fast, as far ahead as he will be in lead[3] seconds, to lead[2] tiers at the most): they wake as he comes
  keep: [2.6, 3.8],           // no eye is lit nearer a head in the frame than keep[0] helmet radii from its centre (1.6 from its outline); all of it from keep[1]
  wakeMist: [0.10, 0.115, 0.14],    // what the haze glows with when every unit in the well is alight (radiance, added)
  score: 1.0, scoreFar: 0.16, scoreSpill: 0.05, scoreKeep: [0.5, 1.0, 0.03],      // v11 owner10 pitplates: the level of a score plate's white (0 = no plates), of the far red points (a share of it), of the red it throws on its own body's shins; near a head on the gangway: radius by the head's distance, by the plate's, the share left
  hues: ['#fff0d8', '#edf4ff', '#ffe9c4', '#e2eeff', '#fff6e6', '#f3f8ff'], wakeIn: 0.6,     // round 2 (both watchers: lime, pink and yellow read as indicator lamps, confetti): ONE family, warm white to ice; and the tiers wake over wakeIn seconds, never in two frames
  ...(QK.well && typeof QK.well === 'object' ? QK.well : {}),
};
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h1 = n => { let h = Math.imul((n | 0) ^ 0x9E3779B9, 0x85EBCA6B) >>> 0; h ^= h >>> 13; h = Math.imul(h, 0xC2B2AE35) >>> 0; h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// The uniforms every surface of the well shares, and the two patches: one for the place's own materials, one over the crowd's look.
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
const WU = {
  uWellO: { value: V3() },                                   // the shaft's origin (world)
  uWellFill: { value: new THREE.Vector4(-16, -1.2, 0.03, 0) }, uWellKey: { value: new THREE.Vector4(-3, 34, 0, 0) },
  uWellAge: { value: new THREE.Vector4(0.02, -1, 62, 0.34) }, uWellDust: { value: new THREE.Vector4(0.36, 0.34, 0.31, 0.5) },      // rgb, w = rime
  uWellLamp: { value: V3() }, uWellT: { value: 0 },
  uWellWakeP: { value: new THREE.Vector4(0, 0, 0, 0) },      // x: radiance of a woken eye (0 = the switch is off), y: band on the chest 0/1
  uWellHim: { value: V3(0, -1e4, 0) }, uWellHue: { value: WELL.hues.map(c => new THREE.Color(c)) },
  uWellSpill: { value: new THREE.Vector4(0, 2.5, -6, -30) }, uWellKeyUp: { value: new THREE.Vector3(3, 4, 1) },
  uWellLip: { value: new THREE.Vector4(0.09, 0.585, 0.10, 0.85) },
  // v11 owner21 wellrich: the blink (level, how long, period from, and more by the unit), and the scene's own seconds (fine enough for a blink of 3 ms)
  uWellBlink: { value: new THREE.Vector4(0, 0.0034, 0.7, 1.3) }, uWellTs: { value: 0 }, uWellHead: { value: [V3(0, 1e5, 0), V3(0, 1e5, 0)] },      // (his head and hers: no blink behind them)      // the grooves' half distance; the knees' z and half distance; 1 = on
};
const G_SHADE_PARS = /* glsl */`
uniform vec3 uWellO; uniform vec4 uWellFill, uWellKey; uniform vec3 uWellKeyUp; varying vec3 vWellW;
float wellI() { vec3 l = vWellW - uWellO; return mix(uWellFill.z, 1.0, smoothstep(uWellFill.x, uWellFill.y, l.y)) * ((abs(l.x) < 1.5 && l.z > -0.2) ? 1.0 : uWellFill.w); }      // the fill light and the mirrored place (w: the cap, off the gangway)
float wellD() { float wellYl = vWellW.y - uWellO.y; bool wellOff = abs(vWellW.x - uWellO.x) > 1.6 || vWellW.z - uWellO.z < -0.6; return exp(-max(uWellKey.x - wellYl, 0.0) / uWellKey.y - (wellOff ? max(wellYl - uWellKeyUp.x, 0.0) / uWellKeyUp.y : 0.0)) * (wellOff ? uWellKeyUp.z : 1.0); }                         // the lamps' own light (uWellKey.w: the power of it a highlight keeps)
`;
const G_SHADE = /* glsl */`
{ float wellFi = wellI(), wellDi = wellD(), wellSi = pow(wellDi, uWellKey.w); reflectedLight.indirectDiffuse *= wellFi; reflectedLight.indirectSpecular *= wellFi; reflectedLight.directDiffuse *= wellDi; reflectedLight.directSpecular *= wellSi;
#ifdef USE_CLEARCOAT
  clearcoatSpecularIndirect *= wellFi; clearcoatSpecularDirect *= wellSi;
#endif
#ifdef USE_SHEEN
  sheenSpecularIndirect *= wellFi; sheenSpecularDirect *= wellSi;
#endif
}`;
const G_NOISE = /* glsl */`
float wellH3(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float wellN3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(wellH3(i), wellH3(i + vec3(1, 0, 0)), f.x), mix(wellH3(i + vec3(0, 1, 0)), wellH3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(wellH3(i + vec3(0, 0, 1)), wellH3(i + vec3(1, 0, 1)), f.x), mix(wellH3(i + vec3(0, 1, 1)), wellH3(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
`;
const warned = new Set(), rep = (src, at, add, before = false, who = 'well') => { if (!src.includes(at)) { if (!warned.has(who + at)) { warned.add(who + at); console.warn(`[shaftunits] ${who}: the shader has no ${at}`); } return src; } return src.replace(at, before ? add + '\n' + at : at + '\n' + add); };
/** A material of the PLACE (walls, racks, steel, cradles) takes the well's darkness, and dust on what faces up, by its depth under the gangway.
 *  opts.lip: the gangway's wet steel also carries what dragged bodies have polished (the grooves, the knees, the rail ends). opts.dust: 0 = none. */
export function wellShade(mat, opts = {}) {
  if (mat.userData.wellShade) return mat; mat.userData.wellShade = true; const prev = mat.onBeforeCompile, dust = opts.dust ?? 1, lip = !!opts.lip, key = 'well:' + (lip ? 'lip' : 'place') + ':' + dust + ':' + mat.uuid;
  mat.onBeforeCompile = (shader, renderer) => { if (prev) prev.call(mat, shader, renderer); Object.assign(shader.uniforms, WU);
    let vs = shader.vertexShader, fs = shader.fragmentShader;
    vs = rep(vs, '#include <common>', 'varying vec3 vWellW; varying float vWellUp;');
    vs = rep(vs, '#include <project_vertex>', /* glsl */`{ vec4 wellP = vec4(transformed, 1.0); vec3 wellNn = normal;
#ifdef USE_INSTANCING
  wellP = instanceMatrix * wellP; wellNn = mat3(instanceMatrix) * wellNn;
#endif
  vWellW = (modelMatrix * wellP).xyz; vWellUp = normalize(mat3(modelMatrix) * wellNn).y; }`);
    fs = rep(fs, '#include <common>', G_SHADE_PARS + G_NOISE + 'varying float vWellUp; uniform vec4 uWellAge, uWellDust, uWellLip;');
    fs = rep(fs, '#include <metalnessmap_fragment>', /* glsl */`{ vec3 wellL = vWellW - uWellO;
  ${dust > 0 ? `float wellAg = clamp(uWellAge.x + (uWellAge.y - wellL.y) / uWellAge.z, 0.0, 1.0), wellDu = smoothstep(0.35, 0.9, vWellUp) * (0.12 + 0.88 * wellAg) * (0.5 + 0.5 * wellN3(wellL * vec3(7.0, 3.0, 7.0))) * ${dust.toFixed(2)};
  diffuseColor.rgb = mix(diffuseColor.rgb, uWellDust.rgb, wellDu * 0.85); roughnessFactor = mix(roughnessFactor, 0.95, wellDu); metalnessFactor *= 1.0 - 0.9 * wellDu;` : ''}
  ${lip ? `if (uWellLip.w > 0.0 && wellL.z < 12.2 && wellL.z > -0.02 && abs(wellL.x) < 1.2) { float wellPol = 0.0, wellAx = abs(wellL.x);
    // (what rubbing leaves: scratches that run the way the bodies went, along the gangway; soft edges; never an outline)
    float wellNs = wellN3(vec3(wellL.x * 240.0, 0.0, wellL.z * 7.0)), wellNb = wellN3(vec3(wellL.x * 13.0, 3.0, wellL.z * 4.0)), wellNw = wellN3(vec3(sign(wellL.x) * 5.0, 1.0, wellL.z * 1.2));
    if (abs(wellL.y) < 0.045) {      // the deck: two grooves where toes are dragged, and where the knees and the heels of the hands come down at the end
      float wellGx = (wellAx - uWellLip.x - 0.007 * (wellNw - 0.5)) / 0.0125;
      wellPol = 0.46 * exp(-wellGx * wellGx) * smoothstep(0.16, 0.6, wellL.z) * (1.0 - smoothstep(11.4, 11.95, wellL.z)) * (0.3 + 0.7 * wellNb) * (0.55 + 0.45 * wellNs);
      // (a knee comes down and slides a hand's width on towards the lip; a palm too)
      vec2 wellKn = vec2((wellAx - uWellLip.z) / 0.078, (wellL.z - uWellLip.y + 0.035) / 0.13), wellPa = vec2((wellAx - 0.180) / 0.072, (wellL.z - 0.140) / 0.125);
      float wellK = 1.0 - smoothstep(0.2, 1.1, length(wellKn) + 0.4 * (wellNb - 0.5)), wellP2 = 1.0 - smoothstep(0.2, 1.1, length(wellPa) + 0.4 * (wellNb - 0.5));
      // v11 owner21 wellrich: (the watchers of jawwell: "the knee patches glow": under half their level, and broken by the scratches)
      wellPol = max(wellPol, 0.44 * max(wellK, 0.7 * wellP2) * (0.35 + 0.65 * wellNs) * (0.6 + 0.4 * wellNb)); }
    else if (abs(wellL.y - 1.08) < 0.035 && abs(wellAx - 1.03) < 0.04) wellPol = (1.0 - smoothstep(0.2, 0.42, wellL.z + 0.08 * (wellNb - 0.5))) * (0.55 + 0.45 * wellNs);      // the last 30 cm of the two top rails
    wellPol *= uWellLip.w; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.21, 0.215, 0.23), wellPol); roughnessFactor = mix(roughnessFactor, 0.42, wellPol); }` : ''} }`);
    fs = rep(fs, '#include <lights_fragment_end>', G_SHADE);
    shader.vertexShader = vs; shader.fragmentShader = fs; };
  mat.customProgramCacheKey = () => key; mat.needsUpdate = true; return mat;
}

// v11 owner21 wellrich: is this bay's tag plate in its blink at the scene's second ts? (w: the bay's place in the world; the unit's shader and the plate's ask the same)
export const G_BLINK = /* glsl */`
float wellBlink(vec3 w, float oy, float ts, vec4 B) { vec3 k = vec3(floor(w.x * 2.0 + 0.25), floor((w.y - oy + 1.3) / 2.6 + 0.5), floor(w.z * 2.0 + 0.25)); float h = fract(sin(dot(k, vec3(12.9898, 78.233, 37.719))) * 43758.5453), per = B.z + B.w * fract(h * 91.7);
  return B.x > 0.0 ? step(mod(ts + h * per, per), B.y) : 0.0; }
// (no light comes on over or behind a head: a bay that the lens sees within three helmet radii of his head or hers, and a unit's own height more, does not blink)
uniform vec3 uWellHead[2];
float wellClear(vec3 p) { float k = 1.0; vec3 dp = p - cameraPosition; float lp = max(length(dp), 0.01); for (int i = 0; i < 2; i++) { vec3 dh = uWellHead[i] - cameraPosition; float lh = length(dh); if (lh > 900.0) continue;
    float keep = 0.45 / max(lh, 0.05) + 1.1 / lp; k *= smoothstep(keep, keep * 1.5, length(dp / lp - dh / max(lh, 0.01))); } return k; }`;
// ---- over the crowd's look (src/char/androidlook.js androidCrowdLook: untouched; its patch runs first, this one is laid over what it leaves) ----------------------
const U_VERT_PARS = G_BLINK + /* glsl */`
flat varying float vWellBl; uniform float uWellTs; uniform vec4 uWellBlink; uniform vec3 uWellO;
` + G_SCORE + /* glsl */`
flat varying vec4 vPitSc;      // v11 owner10 pitplates: its bay's score plate in the world, and its level
varying vec3 vWellW; varying float vWellUp; varying float vWellWake; flat varying vec3 vWellI; flat varying vec2 vWellEye; flat varying vec3 vWellPl; uniform vec3 uWellHim;`;
const U_VERT = /* glsl */`
{ vec4 wellP = vec4(transformed, 1.0); vec3 wellNn = objectNormal, wellC = vec3(0.0);
#ifdef USE_INSTANCING
  wellP = instanceMatrix * wellP; wellNn = mat3(instanceMatrix) * wellNn; wellC = instanceMatrix[3].xyz;
#endif
  vWellW = (modelMatrix * wellP).xyz; vWellUp = normalize(mat3(modelMatrix) * wellNn).y; vWellI = (modelMatrix * vec4(wellC, 1.0)).xyz; vWellWake = aMix;
  { vec4 wellPp = vec4(-0.50, 0.565, 0.40, 1.0);      // round 2: its bay's tag plate (buildCradles), in the world
#ifdef USE_INSTANCING
  wellPp = instanceMatrix * wellPp;
#endif
  vWellPl = (modelMatrix * wellPp).xyz; }
  { vec4 pitPp = vec4(0.0, ${SCORE.y.toFixed(3)}, ${SCORE.z.toFixed(3)}, 1.0);      // v11 owner10 pitplates:
#ifdef USE_INSTANCING
  pitPp = instanceMatrix * pitPp;
#endif
  vPitSc = vec4((modelMatrix * pitPp).xyz, pitScore(vWellI, uWellO.y, uWellTs)); }
  vec3 wellTo = uWellHim - (vWellI + vec3(0.0, 1.62, 0.0));      // where the one that falls is, from this unit's own face, in its own frame (its left is +x, it faces +z)
#ifdef USE_INSTANCING
  wellTo = wellTo * mat3(instanceMatrix);
#endif
  vWellEye = vec2(atan(wellTo.x, max(wellTo.z, 0.3)), atan(wellTo.y, max(length(wellTo.xz), 0.3)));
  vWellBl = wellBlink(vWellI, uWellO.y, uWellTs, uWellBlink); if (vWellBl > 0.0) vWellBl *= wellClear(vWellI + vec3(0.0, 0.9, 0.0)); }`;      // v11 owner21 wellrich: (the line above)
const U_FRAG_PARS = G_SHADE_PARS + /* glsl */`
uniform vec4 uWellAge, uWellDust, uWellWakeP; uniform vec3 uWellLamp; uniform vec3 uWellHue[6]; uniform vec4 uWellSpill;
flat varying float vWellBl; uniform vec4 uWellBlink;      // v11 owner21 wellrich:
flat varying vec4 vPitSc; uniform vec4 uPitLv;      // v11 owner10 pitplates:
varying float vWellUp; varying float vWellWake; flat varying vec3 vWellI; flat varying vec2 vWellEye; flat varying vec3 vWellPl;`;
// (after the crowd's own surface: diffuseColor, roughnessFactor and andEmis are set; andP, andN, andSd, andGlass are the look's own names)
const U_FRAG_SURFACE = /* glsl */`
vec3 wellFlake = vec3(0.0);
{ float wellY = vWellI.y - uWellO.y;                                             // this unit's bay over the gangway's deck (m; negative: under it)
  float wellAg = clamp(uWellAge.x + max((uWellAge.y - wellY) / uWellAge.z, (wellY - 1.0) / uWellKey.z) + (andSd.y - 0.5) * uWellAge.w + 0.45 * smoothstep(0.86, 0.9, andSd.y), 0.0, 1.0);      // 0 = it came in yesterday .. 1 = the oldest (one in eight is old stock wherever it stands)
  float wellNo = andN3(andP * 21.0 + andSd.xyz * 9.0), wellUpF = smoothstep(0.22, 0.86, vWellUp);
  // years: the enamel yellows, then greys; a film of dust on all of it and a layer on whatever faces up (the shoulders, the back of a bowed head, the feet)
  vec3 wellEn = mix(vec3(1.0), vec3(1.0, 0.925, 0.74), smoothstep(0.04, 0.5, wellAg)) * mix(1.0, 0.58, smoothstep(0.35, 1.0, wellAg));
#ifdef AND_SHELL
  diffuseColor.rgb *= mix(wellEn, vec3(1.0), andGlass);
#endif
  float wellDu = clamp(wellUpF * (0.2 + 0.8 * wellAg) * (0.45 + 0.75 * wellNo) + 0.30 * wellAg * (0.4 + 0.6 * wellNo), 0.0, 0.94);
  diffuseColor.rgb = mix(diffuseColor.rgb, uWellDust.rgb * (0.9 + 0.2 * andSd.x), wellDu); roughnessFactor = mix(roughnessFactor, 0.95, wellDu);
  // the cold: rime on what faces up, thickest near the lamp box (where it is seen), with flakes that catch the lamp
#ifdef AND_SHELL
  float wellRi = uWellDust.w * smoothstep(0.45, 0.92, vWellUp) * (0.25 + 0.75 * (1.0 - smoothstep(9.0, 30.0, distance(vWellW, uWellLamp)))) * smoothstep(0.3, 0.8, andN3(andP * 31.0 + andSd.zyx * 5.0) + 0.2 * wellUpF) * (1.0 - 0.6 * wellAg) * (1.0 - andGlass);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.86, 0.94), 0.7 * wellRi); roughnessFactor = mix(roughnessFactor, 0.55, 0.6 * wellRi);
  { vec3 wellCe = floor(andP * 110.0); float wellHf = andH1(wellCe + andSd.xyz * 17.0); if (wellHf > 0.982 && wellRi > 0.3) { wellFlake = (vec3(andH1(wellCe + 3.1), andH1(wellCe + 7.7), andH1(wellCe + 11.3)) - 0.5) * 0.7; roughnessFactor = 0.3; } }
  // its band: a strip of the visor's black glass across the top of the chest, its number painted on it, unlit: RC 0398
  if (uWellWakeP.y > 0.5 && andP.z > 0.03 && andN.z > 0.15) { float wellAa = max(andFp, 0.0002), wellBd = (1.0 - smoothstep(0.026 - wellAa, 0.026 + wellAa, abs(andP.y - 1.4425))) * (1.0 - smoothstep(0.128 - wellAa, 0.128 + wellAa, abs(andP.x)));
    if (wellBd > 0.0) { float wellGh = 0.0335, wellAdv = wellGh * 0.576, wellX = (andP.x + 3.5 * wellAdv) / wellAdv, wellV = (1.4425 + 0.5 * wellGh - andP.y) / wellGh, wellInk = 0.0;
      if (wellX > 0.0 && wellX < 7.0 && wellV > 0.0 && wellV < 1.0) { float wellK = floor(wellX), wellSe = floor(andSd.z * 100000.0 + 0.5), wellGn = floor(wellSe / 10000.0), wellNu = wellSe - wellGn * 10000.0, wellG = 40.0;
        if (wellK < 0.5) wellG = wellGn > 2.5 ? 26.0 : 27.0; else if (wellK < 1.5) wellG = 10.0 + mod(2.0 - wellGn + 26.0, 26.0); else if (wellK > 2.5) wellG = mod(floor(wellNu / pow(10.0, 6.0 - wellK) + 0.001), 10.0);
        vec2 wellGq = vec2(andP.x / wellAdv * 0.8 * 64.0, -andP.y / wellGh * 96.0) / 1024.0;
        wellInk = smoothstep(0.10, 0.42, textureGrad(uAndDecal, (vec2(mod(wellG, 16.0) * 64.0, 256.0 + floor(wellG / 16.0) * 96.0) + vec2(0.1 + 0.8 * fract(wellX), wellV) * vec2(64.0, 96.0)) / 1024.0, dFdx(wellGq), dFdy(wellGq)).r); }
      vec3 wellGl = mix(vec3(0.012), vec3(0.62, 0.63, 0.61) * (1.0 - 0.45 * wellAg), wellInk); float wellDb = wellBd * (1.0 - 0.75 * wellDu);
      diffuseColor.rgb = mix(diffuseColor.rgb, wellGl, wellDb); roughnessFactor = mix(roughnessFactor, mix(0.34, 0.7, wellInk), wellDb); } }
  // THE WAKING (the switch): its eyes come on behind the glass, a slit that opens, in its own colour, and go to him
  if (uWellWakeP.x > 0.0 && vWellWake > 0.003 && andGlass > 0.0) { float wellWk = vWellWake; vec2 wellGo = vec2(clamp(vWellEye.x, -0.75, 0.75) * 0.0072, clamp(vWellEye.y, -0.6, 0.6) * 0.0050) * wellWk;
    vec2 wellEe = vec2(abs(andP.x - wellGo.x) - uEyeGeo.x, (andP.y - uEyeGeo.y - wellGo.y) / mix(0.2, 1.0, smoothstep(0.08, 0.7, wellWk))); float wellEd = length(wellEe) / uEyeGeo.z;
    andEmis = uWellHue[int(min(andSd.w * 6.0, 5.0))] * (((1.0 - smoothstep(0.5, 1.0, wellEd)) + 0.09 * exp(-0.3 * wellEd * wellEd)) * uWellWakeP.x * smoothstep(0.02, 0.55, wellWk) * andGlass * (1.0 - 0.5 * wellDu)); }
#endif
}`;
// round 2 (the heart watcher: "let each lit tag plate throw a little of its light on the knees, hands ... of its own unit (from the post, knee high, never from over a
// head)"): after the lamps, and not taken by the well's darkness (it is the bay's own light). The plate's level rides in the low bits of the unit's first seed number.
const U_FRAG_SPILL = /* glsl */`
{ float wellPlv = fract(andSd.x * 64.0) * 1.5; if (uWellSpill.x > 0.0 && wellPlv > 0.02) { float wellDk = smoothstep(uWellSpill.z, uWellSpill.w, vWellI.y - uWellO.y); vec3 wellLw = vWellPl - vWellW; float wellD2 = dot(wellLw, wellLw); vec3 wellLv = normalize((viewMatrix * vec4(wellLw, 0.0)).xyz);
    float wellHt = vWellW.y - vWellI.y, wellNl = max(dot(normal, wellLv) * 0.8 + 0.2, 0.0);
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.47, 0.13) * (uWellSpill.x * (1.0 + uWellSpill.y * wellDk) * wellPlv * wellNl / (wellD2 + 0.03) * exp(-mix(1.5, 0.8, wellDk) * wellD2) * (1.0 - smoothstep(1.02, 1.40, wellHt))); }
  // v11 owner10 pitplates: its lit score plate, on the lip under its feet, throws a faint red on its shins and knees (nothing above the hips: no red on a head)
  if (uPitLv.w > 0.0 && vPitSc.w > 0.0) { vec3 pitL = vPitSc.xyz - vWellW; float pitD2 = dot(pitL, pitL); vec3 pitLv = normalize((viewMatrix * vec4(pitL, 0.0)).xyz);
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.20, 0.10) * (uPitLv.w * vPitSc.w * max(dot(normal, pitLv) * 0.7 + 0.3, 0.0) / (pitD2 + 0.08) * (1.0 - smoothstep(0.75, 1.15, vWellW.y - vWellI.y))); }
  // v11 owner21 wellrich: THE BLINK: for a few milliseconds the plate lights the whole of its unit, from the post, knee high (inside the shutter's streak a body stands still)
  if (vWellBl > 0.0) { vec3 wellLb = vWellPl - vWellW; float wellDb2 = dot(wellLb, wellLb); vec3 wellLbv = normalize((viewMatrix * vec4(wellLb, 0.0)).xyz);
    reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1.0, 0.62, 0.30) * (uWellBlink.x * vWellBl * (0.45 + wellPlv) * max(dot(normal, wellLbv) * 0.7 + 0.3, 0.0) / (wellDb2 + 0.35)); } }`;
const U_FRAG_NORMAL = /* glsl */`
normal = normalize(normal + wellFlake);`;
/** materialPatch for createCrowd: the crowd's own look first, then the well's. */
export const unitsPatch = cl => (mat, shader, kind) => { cl.patch(mat, shader, kind); if (kind && kind !== 'color') return; Object.assign(shader.uniforms, WU, PU /* v11 owner10 pitplates: */);
  let vs = shader.vertexShader, fs = shader.fragmentShader;
  vs = rep(vs, '#include <common>', U_VERT_PARS, false, 'units'); vs = rep(vs, '#include <project_vertex>', U_VERT, false, 'units');
  fs = rep(fs, '#include <common>', U_FRAG_PARS, false, 'units'); fs = rep(fs, '#include <normal_fragment_begin>', U_FRAG_SURFACE, true, 'units');
  fs = rep(fs, '#include <clearcoat_normal_fragment_begin>', U_FRAG_NORMAL, true, 'units'); fs = rep(fs, '#include <lights_fragment_end>', G_SHADE + U_FRAG_SPILL, false, 'units');
  shader.vertexShader = vs; shader.fragmentShader = fs; };

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// The plan of the bays: which are empty, how each unit stands, its number, its tag. A pure function of the bay's place and the seed.
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
/** slots (shaft.unitSlots: { tier, side, bay, position (world) }) -> one entry a bay: { empty, slip ('' | 'L' | 'R'), way (UNIT_WAYS index, -1: none), dy (its carriage over the
 *  standing height, m), offset (its pose in the loop), hue, gen, num, plate }. */
export function planBays(slots, origin, seed = 11) {
  const n = slots.length, plan = new Array(n), key = s => s.tier + ':' + s.side + ':' + s.bay, at = new Map(slots.map((s, i) => [key(s), i])), WAY_SUM = UNIT_WAYS.reduce((a, w) => a + w.share, 0);
  // numbers: the newest stand nearest the end of the gangway on its own tier, then tier by tier away from it; the row counts down as the board in the hall does
  const dist = s => { const x = s.position[0] - origin[0], z = s.position[2] - origin[2]; return Math.hypot(x, z); }, rank = slots.map((s, i) => i).sort((a, b) => { const A = slots[a], B = slots[b], ta = A.tier <= 0 ? -2 * A.tier : 2 * A.tier - 1, tb = B.tier <= 0 ? -2 * B.tier : 2 * B.tier - 1; return ta - tb || dist(A) - dist(B); });
  let num = WELL.serial0, gen = 0; const numOf = new Array(n), first = new Set(rank.slice(0, 2));
  rank.forEach((i, k) => { numOf[i] = [gen, num]; const step = k === 0 ? 7 : 1 + Math.floor(h1(i * 31 + seed * 7 + 5) * 2.2); num -= step; if (num < 1) { num = 380 + Math.floor(h1(i * 17 + 3) * 40); gen++; } });
  for (let i = 0; i < n; i++) { const s = slots[i], depth = Math.max(0, -(s.position[1] - origin[1])), nearEnd = first.has(i);
    const empty = !nearEnd && h1(i * 7 + seed * 13 + 1) < WELL.empty, slipR = h1(i * 11 + seed * 5 + 2), slip = !empty && !nearEnd && slipR < WELL.slip ? (slipR < WELL.slip / 2 ? 'L' : 'R') : '';
    // how it hangs (src/world/shaftposes.js UNIT_WAYS, by their shares): never the way of the unit beside it, nor of the one under it, nor of the next but one in its row
    // (they are planned before it); the two that stand by the end of the gangway are the newest and stand upright
    const beside = at.get(s.tier + ':' + s.side + ':' + (s.bay - 1)), beside2 = at.get(s.tier + ':' + s.side + ':' + (s.bay - 2)), under = at.get((s.tier - 1) + ':' + s.side + ':' + s.bay), taken = [beside, under, beside2].map(j => (j !== undefined && j < i && plan[j] && !plan[j].empty && !plan[j].slip ? plan[j].way : -1));
    let way = 0; if (!nearEnd) for (let k = 0; k < 9; k++) { let r = h1(i * 13 + seed * 3 + 3 + k * 101) * WAY_SUM; way = 0; while (way < UNIT_WAYS.length - 1 && r >= UNIT_WAYS[way].share) { r -= UNIT_WAYS[way].share; way++; } if (!taken.includes(way)) break; }
    const off = 2 * way + h1(i * 43 + seed * 3 + 10), dy = slip || empty ? 0 : UNIT_WAYS[way].dy;
    const dead = empty || h1(i * 19 + seed + 4) < lerp(WELL.dead[0], WELL.dead[1], sm(0, WELL.deadBy, depth));
    plan[i] = { empty, slip, way: empty || slip ? -1 : way, free: empty || slip ? '' : UNIT_WAYS[way].free || '', dy, offset: off, hue: h1(i * 23 + seed + 6), tone: h1(i * 29 + seed + 7), age: h1(i * 37 + seed + 8), gen: numOf[i][0], num: numOf[i][1], plate: dead ? 0 : 0.3 + 1.2 * Math.pow(h1(i * 41 + seed + 9), 1.6) }; }
  return plan;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// The cradle: geometry in a bay's own frame (the unit's: +z the way it faces, into the well; +x its left; y = 0 the foot plate), metres.
//   FIXED to the rack: two rails behind the shoulders, rungs between them (a ladder: never one post with a bar across it), the head plate, the foot, the box the
//   lead comes out of, the tag's post. RIDING on the rails, locked wherever the one who racked the unit left it (the bay's `dy`: src/world/shaftposes.js): a sleeve
//   on each rail, an arm forward from it, the clamp's body, its two jaws, a tie rod between the sleeves.
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// the shoulder's shell as a jaw meets it (mm from the shoulder joint; lab/v11/fix/jawwell/tools/cap.mjs, the largest over every way of hanging)
export const JAW = { r: 0.012, gap: 0.005 };
export const RAIL = { x: 0.186, z: -0.385, top: 2.47, gland: [0.074, 2.0, -0.352] };
const CAP_OVER = [[20, 69.9], [30, 70.6], [45, 71.2], [60, 71.7], [75, 74.5], [90, 75.7], [105, 75.2], [120, 73.4], [135, 68.5], [150, 67.7]], CAP_SIDE = 51.0, JAW_R = JAW.r, JAW_GAP = JAW.gap;
const capOver = a => { for (let i = 1; i < CAP_OVER.length; i++) if (a <= CAP_OVER[i][0]) { const [a0, r0] = CAP_OVER[i - 1], [a1, r1] = CAP_OVER[i]; return lerp(r0, r1, clamp((a - a0) / (a1 - a0))) / 1000; } return CAP_OVER[CAP_OVER.length - 1][1] / 1000; };
/** The two jaws of one shoulder clamp as paths: s = +1 the unit's left shoulder, -1 its right; open 0 (shut on a shoulder) .. 1 (sprung). */
export function jawPaths(s, open) {
  const C = [s * CLAMP.half, CLAMP.y, CLAMP.z], hinge = [s * 0.186, 1.478, -0.118], over = [], side = [];
  for (let a = 150; a >= 20; a -= 10) { const r = capOver(a) + JAW_GAP + JAW_R; over.push([s * 0.172, C[1] + r * Math.sin(a * Math.PI / 180), C[2] + r * Math.cos(a * Math.PI / 180)]); }
  over.unshift([s * 0.176, hinge[1] + 0.004, hinge[2] + 0.004]);
  const rs = CAP_SIDE / 1000 + JAW_GAP + JAW_R, ys = CLAMP.y - 0.008;
  for (let b = 150; b >= 48; b -= 10) side.push([C[0] + s * rs * Math.sin(b * Math.PI / 180), ys, C[2] + rs * Math.cos(b * Math.PI / 180)]);
  side.unshift([s * 0.205, ys, hinge[2] + 0.004]);
  if (open > 0) { const th = 68 * open * Math.PI / 180, ph = 62 * open * Math.PI / 180;
    for (const p of over) { const dy = p[1] - hinge[1], dz = p[2] - hinge[2]; p[1] = hinge[1] + dy * Math.cos(th) + dz * Math.sin(th); p[2] = hinge[2] - dy * Math.sin(th) + dz * Math.cos(th); }
    const hx = s * 0.205; for (const p of side) { const dx = (p[0] - hx) * s, dz = p[2] - hinge[2]; p[0] = hx + s * (dx * Math.cos(ph) + dz * Math.sin(ph)); p[2] = hinge[2] - dx * Math.sin(ph) + dz * Math.cos(ph); } }
  return { over, side };
}
/** The lead of a unit whose carriage stands dy over the standing height: out of the box on the top rung, down behind the head in a slack bow, into the nape. */
export const leadPath = dy => { const G = RAIL.gland, n = [0, 1.576 + dy, -0.110], slack = 0.05 + 0.5 * Math.max(0, 0.16 - dy);
  return [n, [0.010, n[1] + 0.036, -0.170], [0.030, n[1] + 0.10, -0.250 - 0.2 * slack], [0.058, lerp(n[1] + 0.2, G[1] - 0.13, 0.5), -0.318 - slack * 0.35], [G[0], G[1] - 0.115, G[2] - 0.004], [G[0], G[1] - 0.05, G[2]]]; };
function buildCradles(shaft, plan, KIT, M, slots = shaft.unitSlots) {
  const { box, bar, merge, metreUV, instanced } = KIT, O = shaft.origin, n = slots.length, IQ = new THREE.Quaternion(), UP = V3(0, 1, 0);
  const mat = (sl, dy = 0) => new THREE.Matrix4().compose(V3(sl.position[0] - O[0], sl.position[1] - O[1] + dy, sl.position[2] - O[2]), new THREE.Quaternion().setFromAxisAngle(UP, sl.rotationY), V3(1, 1, 1));
  const mats = slots.map(sl => mat(sl)), matsC = slots.map((sl, i) => mat(sl, plan[i].dy));      // the bay; the bay's carriage
  const tube = (pts, r, seg, rad = 6) => metreUV(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), false, 'centripetal', 0.5), seg, r, rad, false));
  const cyl = (a, b, r0, r1, seg = 10) => { const A = V3(...a), B = V3(...b), d = B.clone().sub(A); return metreUV(new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1), new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize()), V3(1, 1, 1))); };
  const group = new THREE.Group(); group.name = 'shaft-cradles'; shaft.group.add(group);
  const put = (geo, mat, idx, name, ms = mats) => { if (!idx.length) return null; const m = instanced(geo, mat, idx.map(i => ms[i]), { cast: false, receive: true }); m.name = name; group.add(m); return m; };
  const all = slots.map((s, i) => i), near = all.filter(i => slots[i].tier >= WELL.near[0] && slots[i].tier <= WELL.near[1]), nearSet = new Set(near), X = RAIL.x, Z = RAIL.z, G = RAIL.gland;
  // ---- fixed, every bay: the two rails, four rungs, the head plate, the foot, the lead's box and its neck; the tag's post and hood
  const frame = [box(0.036, RAIL.top, 0.046, -X, RAIL.top / 2, Z), box(0.036, RAIL.top, 0.046, X, RAIL.top / 2, Z), box(2 * X + 0.12, 0.05, 0.13, 0, RAIL.top + 0.025, Z + 0.02), box(2 * X + 0.1, 0.022, 0.15, 0, 0.011, Z + 0.03)];
  for (const y of [0.17, 0.68, 1.06, 2.0]) frame.push(box(2 * X - 0.036, 0.026, 0.026, 0, y, Z));
  frame.push(box(0.078, 0.10, 0.058, G[0], G[1], G[2] - 0.004), cyl([G[0], G[1] - 0.05, G[2]], [G[0], G[1] - 0.085, G[2]], 0.017, 0.013, 10));
  frame.push(box(0.024, 0.60, 0.024, -0.50, 0.264, 0.405), box(0.085, 0.012, 0.062, -0.50, 0.598, 0.412), box(0.07, 0.05, 0.008, -0.50, 0.565, 0.392));
  put(merge(frame), M.cradle, all, 'cradle-frames');
  // ---- the carriage, every bay, at the bay's own height: sleeves on the rails with their lock levers, the arms, the clamps' bodies, a tie rod
  const car = [bar([-X, 1.405, Z], [X, 1.405, Z], 0.011, 8)];
  for (const s of [-1, 1]) car.push(box(0.066, 0.17, 0.078, s * X, 1.455, Z), box(0.016, 0.07, 0.016, s * (X + 0.041), 1.50, Z + 0.012), box(0.04, 0.045, 0.19, s * X, 1.455, -0.262), box(0.076, 0.078, 0.06, s * X, 1.458, -0.142));
  put(merge(car), M.cradle, all, 'cradle-carriages', matsC);
  // ---- the jaws: shut on a shoulder; sprung open where the bay is empty or the shoulder has slipped out. The far tiers get the lighter ones
  const jaw = (s, open, fine) => { const P = jawPaths(s, open); return merge([tube(P.over, JAW_R, fine ? 14 : 5, fine ? 7 : 3), tube(P.side, JAW_R, fine ? 12 : 5, fine ? 7 : 3)]); };
  const isOpen = (i, s) => plan[i].empty || (s > 0 ? plan[i].slip === 'L' || plan[i].free === 'L' : plan[i].slip === 'R' || plan[i].free === 'R');
  for (const s of [-1, 1]) for (const open of [0, 1]) for (const fine of [true, false]) { const idx = all.filter(i => nearSet.has(i) === fine && isOpen(i, s) === !!open); put(jaw(s, open, fine), M.jaw, idx, `cradle-jaws${s > 0 ? 'L' : 'R'}${open ? '-open' : ''}${fine ? '' : '-far'}`, matsC); }
  // ---- the lead (the nearest tiers): plugged into the nape, one shape for every height a carriage stands at; hanging from its box, the plug at its end, where
  //      nobody is plugged in
  const plug = dy => [cyl([0, 1.5108 + dy, 0.0011], [0, 1.566 + dy, -0.094], 0.0165, 0.0165, 12), cyl([0, 1.553 + dy, -0.072], [0, 1.560 + dy, -0.084], 0.021, 0.021, 12), cyl([0, 1.566 + dy, -0.094], [0, 1.578 + dy, -0.114], 0.0165, 0.009, 10)];
  for (const dy of [...new Set(near.filter(i => !plan[i].empty && !plan[i].slip).map(i => plan[i].dy))]) put(merge([tube(leadPath(dy), 0.0075, 26, 6), ...plug(dy)]), M.rubber, near.filter(i => !plan[i].empty && !plan[i].slip && plan[i].dy === dy), 'cradle-leads');
  const yE = 1.2, leadOut = [tube([[G[0], G[1] - 0.05, G[2]], [G[0], G[1] - 0.3, G[2] + 0.012], [G[0], 1.45, G[2] + 0.014], [G[0], yE + 0.065, G[2] + 0.014]], 0.0075, 16, 6), cyl([G[0], yE + 0.065, G[2] + 0.014], [G[0], yE, G[2] + 0.014], 0.0165, 0.0165, 12), cyl([G[0], yE + 0.03, G[2] + 0.014], [G[0], yE + 0.017, G[2] + 0.014], 0.021, 0.021, 12), cyl([G[0], yE, G[2] + 0.014], [G[0], yE - 0.02, G[2] + 0.014], 0.012, 0.004, 8)];
  put(merge(leadOut), M.rubberSway, near.filter(i => plan[i].empty || plan[i].slip), 'cradle-leads-hanging');
  // ---- the tag: a small plate under its hood, tipped back to face up the well; its light is its own colour (dark where the bay is empty or the plate has died)
  { const g = new THREE.BoxGeometry(0.062, 0.036, 0.004); g.applyMatrix4(new THREE.Matrix4().compose(V3(-0.50, 0.565, 0.3985), new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), -0.42), V3(1, 1, 1)));
    const m = new THREE.InstancedMesh(g, M.plateLit, n), col = new Float32Array(n * 3), col2 = new Float32Array(n * 3); mats.forEach((x, i) => { m.setMatrixAt(i, x); const lv = plan[i].plate; col[i * 3] = 1.0 * lv; col[i * 3 + 1] = 0.47 * lv; col[i * 3 + 2] = 0.13 * lv; col2[i * 3] = 0.30 * lv; col2[i * 3 + 1] = 0.125 * lv; col2[i * 3 + 2] = 0.028 * lv; });
    m.instanceColor = new THREE.InstancedBufferAttribute(col, 3); m.instanceMatrix.needsUpdate = true; m.castShadow = false; m.receiveShadow = false; m.computeBoundingSphere(); m.name = 'cradle-plates'; group.add(m);
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c2 = cv.getContext('2d'), gr = c2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.42)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c2.fillStyle = gr; c2.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; M.plateSpill = new THREE.MeshBasicMaterial({ color: 0xffffff, map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const g2 = new THREE.PlaneGeometry(0.23, 0.2); g2.rotateX(-Math.PI / 2); g2.translate(-0.50, -0.0335, 0.37);
    const m2 = new THREE.InstancedMesh(g2, M.plateSpill, n); mats.forEach((x, i) => m2.setMatrixAt(i, x)); m2.instanceColor = new THREE.InstancedBufferAttribute(col2, 3); m2.instanceMatrix.needsUpdate = true; m2.castShadow = false; m2.receiveShadow = false; m2.computeBoundingSphere(); m2.name = 'cradle-plate-light'; m2.renderOrder = 2; group.add(m2); group.userData.plates = { m, m2, col, col2, base: col.slice(), base2: col2.slice() }; }
  // v11 owner10 end7: EVERY BAY'S SCORE. A strip of black glass on the front of the bay's foot, facing the well: 10 / 10 and HELD BACK in the red of the film's own screens. Dark in an empty bay.
  //   Its level is shaft.params.score (endscene.js look(): lit in the wide set-ups and in the fall, 0 behind close faces: no red bar behind a head).
  if (QK.score7 === 1 /* v11 owner10 end8: MY FIRST PLATES ARE OUT (pitplates' shaftscore.js draws them: they were drawn twice); ?k={"score7":1} brings them back */) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 208; const draw = () => { const c = cv.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 512, 208); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      const F = '"HaldenUI", "Helvetica Neue", Arial, sans-serif'; c.font = '600 118px ' + F; if ('letterSpacing' in c) c.letterSpacing = '6px'; c.fillText('10 / 10', 256, 112); c.font = '600 62px ' + F; if ('letterSpacing' in c) c.letterSpacing = '10px'; c.fillText('HELD BACK', 256, 186); };
    draw(); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.NoColorSpace; tex.anisotropy = 8; try { document.fonts.load('600 62px "HaldenUI"').then(() => { draw(); tex.needsUpdate = true; }); document.fonts.ready.then(() => { draw(); tex.needsUpdate = true; }); } catch (e) {}
    M.scoreLit = new THREE.MeshBasicMaterial({ color: 0x000000, map: tex }); const g = new THREE.PlaneGeometry(0.92, 0.374); g.translate(0, -0.25, 0.372);
    const m = new THREE.InstancedMesh(g, M.scoreLit, n), col = new Float32Array(n * 3); mats.forEach((x, i) => { m.setMatrixAt(i, x); const depth = Math.max(0, -(slots[i].position[1] - O[1])), lv = plan[i].empty ? 0 : (1.25 - 0.8 * Math.min(1, depth / 110)) * (0.8 + 0.4 * plan[i].tone); col[i * 3] = 1.0 * lv; col[i * 3 + 1] = 0.10 * lv; col[i * 3 + 2] = 0.07 * lv; });
    m.instanceColor = new THREE.InstancedBufferAttribute(col, 3); m.instanceMatrix.needsUpdate = true; m.castShadow = false; m.receiveShadow = false; m.computeBoundingSphere(); m.name = 'cradle-scores'; group.add(m); }
  return group;
}
/** Thin vapour sliding off the rack decks of the tiers nearest the gangway: a sheet over each deck's edge, broken by drifting noise, falling and thinning. */
function buildVapour(shaft) {
  const S = shaft.plan, pos = [], nor = [], uv = [], idx = [], prof = [[-0.42, 0.016, 0.0], [-0.22, 0.03, 0.14], [-0.05, 0.03, 0.28], [0.03, 0.012, 0.4], [0.065, -0.06, 0.52], [0.085, -0.17, 0.68], [0.10, -0.31, 0.84], [0.11, -0.46, 1.0]];
  const strip = (p0, along, len, out, y) => { const nseg = Math.ceil(len / 0.45), base = pos.length / 3;
    for (let i = 0; i <= nseg; i++) for (let j = 0; j < prof.length; j++) { const a = (i / nseg - 0.5) * len, [o, dy, v] = prof[j]; pos.push(p0[0] + along[0] * a + out[0] * o, y + dy, p0[2] + along[2] * a + out[2] * o); nor.push(out[0] * 0.45, 0.89, out[2] * 0.45); uv.push(a + y * 3.7, v); }
    for (let i = 0; i < nseg; i++) for (let j = 0; j < prof.length - 1; j++) { const a = base + i * prof.length + j, b = a + prof.length; idx.push(a, b, a + 1, b, b + 1, a + 1); } };
  const zc = (S.zFar + S.zDoor) / 2, rackL = S.bays * S.pitch + 0.5, farL = S.farBays * S.pitch + 0.3;
  for (let k = -4; k <= 3; k++) { const y = S.tier0 + S.tier * k; for (const s of [-1, 1]) strip([s * (S.hw - S.rack), 0, zc], [0, 0, 1], rackL, [-s, 0, 0], y); strip([0, 0, S.zFar + S.rack], [1, 0, 0], farL, [0, 0, 1], y); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.80, 0.86, 0.94), roughness: 1, metalness: 0, transparent: true, opacity: 1, depthWrite: false, side: THREE.DoubleSide });
  mat.onBeforeCompile = shader => { Object.assign(shader.uniforms, WU, { uWellVap: WU.uWellVap });
    shader.vertexShader = rep(rep(shader.vertexShader, '#include <common>', 'varying vec2 vWellUv; varying vec3 vWellW;'), '#include <project_vertex>', 'vWellUv = uv; vWellW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    let fs = rep(shader.fragmentShader, '#include <common>', G_SHADE_PARS + G_NOISE + 'varying vec2 vWellUv; uniform float uWellT; uniform vec4 uWellVap;');
    fs = rep(fs, '#include <alphatest_fragment>', /* glsl */`{ float wellV = vWellUv.y, wellA = wellN3(vec3(vWellUv.x * 0.8 + uWellT * 0.021, wellV * 0.7 - uWellT * 0.06, uWellT * 0.03)) * 0.6 + wellN3(vec3(vWellUv.x * 3.3 - uWellT * 0.03, wellV * 1.6 - uWellT * 0.16, 3.7 + uWellT * 0.05)) * 0.4;
  diffuseColor.a = uWellVap.x * smoothstep(0.22, 0.86, wellA) * smoothstep(0.0, 0.3, wellV) * (1.0 - smoothstep(0.5, 1.0, wellV)); }`, true);
    fs = rep(fs, '#include <lights_fragment_end>', G_SHADE); shader.fragmentShader = fs; };
  mat.customProgramCacheKey = () => 'well:vapour';
  const m = new THREE.Mesh(g, mat); m.name = 'shaft-vapour'; m.castShadow = false; m.receiveShadow = true; m.renderOrder = 3; shaft.group.add(m); return m;
}
WU.uWellVap = { value: new THREE.Vector4(WELL.vapour, 0, 0, 0) };

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// The lip of the gangway: what every one before him left on it.
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
function dressLip(shaft, KIT, M) {
  const G = shaft.plan.gang, W = 2 * G.hw + 0.16, n1 = KIT.valueNoise(41), n2 = KIT.valueNoise(47), n3 = KIT.valueNoise(53), PX = 1024, PXM = PX / W;      // px a metre across the nosing
  // the nosing's top: the chevrons as they were, worn; the paint gone to bare steel under the two palms and, between and before them, where a body goes over the edge
  const top = (() => { const w = PX, h = 96, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = '#17150f'; g.fillRect(0, 0, w, h); g.fillStyle = '#b98a1c';
    const per = 0.125 * PXM; for (let x = -h * 2; x < w + h * 2; x += per) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + per / 2, h); g.lineTo(x + per / 2 + h * 0.66, 0); g.lineTo(x + h * 0.66, 0); g.closePath(); g.fill(); }
    const im = g.getImageData(0, 0, w, h), d = im.data, arm = new Uint8ClampedArray(d.length);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, xm = (x + 0.5) / PXM - W / 2, zm = ((y + 0.5) / h) * 0.14, n = 0.6 * n1(x / 23, y / 9) + 0.4 * n2(x / 4, y / 4), k = n > 0.62 ? 0.25 : 0.72 + 0.4 * (n - 0.5);
        // bare steel: the heels of two hands (their centres are on the grating, 15 cm back: this is their front half), and the middle of the front edge
        const palm = 1 - sm(0.62, 1.0, Math.hypot((Math.abs(xm) - 0.180) / 0.064, (zm - 0.150) / 0.105)), over = (1 - sm(0.18, 0.46, Math.abs(xm))) * (1 - sm(0.0, 0.085, zm)) * (0.55 + 0.9 * n3(x / 37, y / 5));
        // (round 2, both watchers: the two palm patches glowed like two lamps under his shins: two thirds of their level, scratched the way the bodies went, a duller steel)
        const scr = 0.5 * n1(x / 1.6, y / 70) + 0.5 * n2(x / 0.9, 5 + y / 45), bare = clamp((Math.max(palm, over) * (0.75 + 0.5 * n2(x / 7, y / 3)) + (n > 0.7 ? 0.25 : 0)) * (0.42 + 0.8 * scr)), st = (72 + 30 * n1(x / 3, y / 11)) * (0.72 + 0.5 * scr);
        d[i] = lerp(d[i] * k, st, bare); d[i + 1] = lerp(d[i + 1] * k, st * 1.02, bare); d[i + 2] = lerp(d[i + 2] * k, st * 1.05, bare);
        arm[i] = 255; arm[i + 1] = lerp(140, 160, bare); arm[i + 2] = lerp(50, 200, bare); arm[i + 3] = 255; }
    g.putImageData(im, 0, 0); const cv2 = document.createElement('canvas'); cv2.width = w; cv2.height = h; cv2.getContext('2d').putImageData(new ImageData(arm, w, h), 0, 0);
    const t = KIT.canvasTex(cv), a = new THREE.CanvasTexture(cv2); a.colorSpace = THREE.NoColorSpace; a.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughnessMap: a, metalnessMap: a, roughness: 1, metalness: 1 }); })();
  // its face over the drop: the same paint, and rust that has run down it from the bare edge
  const face = (() => { const w = PX, h = 48, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); g.fillStyle = '#17150f'; g.fillRect(0, 0, w, h); g.fillStyle = '#b98a1c';
    const per = 0.125 * PXM; for (let x = -h * 2; x < w + h * 2; x += per) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + per / 2, h); g.lineTo(x + per / 2 + h * 0.66, 0); g.lineTo(x + h * 0.66, 0); g.closePath(); g.fill(); }
    const im = g.getImageData(0, 0, w, h), d = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, xm = (x + 0.5) / PXM - W / 2, v = y / h, n = 0.6 * n1(x / 23, y / 9) + 0.4 * n2(x / 4, y / 4), k = n > 0.62 ? 0.25 : 0.72 + 0.4 * (n - 0.5);
        const run = clamp((1 - sm(0.2, 0.62, Math.abs(xm))) * (0.25 + 1.1 * n3(x / 5.5, 3 + y / 60)) * (1.05 - 0.75 * v) * (0.6 + 0.6 * n2(x / 2.2, y / 17)) - 0.12), edge = (1 - sm(0, 0.16, v)) * (1 - sm(0.2, 0.5, Math.abs(xm)));
        d[i] = lerp(lerp(d[i] * k, 96, run), 150, edge * 0.8); d[i + 1] = lerp(lerp(d[i + 1] * k, 42, run), 152, edge * 0.8); d[i + 2] = lerp(lerp(d[i + 2] * k, 16, run), 156, edge * 0.8); }
    g.putImageData(im, 0, 0); return new THREE.MeshStandardMaterial({ map: KIT.canvasTex(cv), roughness: 0.62, metalness: 0.25 }); })();
  const nose = shaft.nose, geo = new THREE.BoxGeometry(W, 0.06, 0.14); geo.translate(0, -0.03, 0.07);
  // (three's box: +x, -x, +y, -y, +z, -z. On +y u runs with x and v = 1 at the front edge (z = 0), as the canvases above are drawn; on -z u runs against x)
  // round 2 (the craft watcher, severity 2: "the underside of the gangway's lip is a banded artefact"): the faces that keep the place's paint (the underside, the back, the
  // two ends) get the UVs IN METRES that shaft.js box() gave the nosing this replaces (metreUV); a plain box's 0..1 squeezed the chevrons into flat rows. The top and the
  // face over the drop keep 0..1: their own canvases are drawn for it.
  { const Pg = geo.attributes.position, Ng = geo.attributes.normal, Ug = geo.attributes.uv; for (let i = 0; i < Pg.count; i++) { if ((i >= 8 && i < 12) || (i >= 20 && i < 24)) continue;
      const ax = Math.abs(Ng.getX(i)), ay = Math.abs(Ng.getY(i)), az = Math.abs(Ng.getZ(i)), x = Pg.getX(i), y = Pg.getY(i), z = Pg.getZ(i); if (ay > 0.72) Ug.setXY(i, x, z); else if (ax >= az) Ug.setXY(i, z, y); else Ug.setXY(i, x, y); } Ug.needsUpdate = true; }
  nose.geometry = geo; nose.material = [M.paint, M.paint, top, M.paint, M.paint, face];
  // rust down the two side beams' ends, under the lip's corners
  { const w = 64, h = 192, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = y / h, a = clamp((0.2 + 1.0 * n3(x / 5, 7 + y / 70)) * (1.1 - 0.9 * v) * (0.55 + 0.7 * n2(x / 2.3, y / 15)) - 0.2) * (1 - sm(0.82, 1, v)); d[i] = 104; d[i + 1] = 46; d[i + 2] = 17; d[i + 3] = 235 * a; }
    g.putImageData(im, 0, 0); const mat = new THREE.MeshStandardMaterial({ map: KIT.canvasTex(cv), transparent: true, roughness: 0.9, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 0.24), mat); m.position.set(s * (G.hw + 0.04), -0.12, -0.0008); m.rotation.y = Math.PI; m.castShadow = false; m.name = 'lip-rust'; shaft.group.add(m); } }
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
// dressWell: called by shaft.addUnits in place of its own crowd. Returns the crowd (src/char/crowd.js); shaft.dress = { update, mist, plan, ... }.
// ---------------------------------------------------------------------------------------------------------------------------------------------------------------
export async function dressWell(shaft, rig0, { lookMod, pose, crowdMod, lodMod, KIT, scene, engine, setLook }) {
  const P = shaft.params, M0 = shaft.materials, O = shaft.origin, t00 = performance.now();
  // round 2 (both watchers: from above the stored are countable rows): one bay in four was racked out of true: the whole bay (cradle, unit, tag) stands turned on its foot
  const slots = shaft.unitSlots.map((s, i) => (h1(i * 59 + 211) < WELL.askew[0] ? { ...s, rotationY: s.rotationY + (h1(i * 61 + 223) * 2 - 1) * WELL.askew[1] * Math.PI / 180 } : s))
    // v11 owner21 wellrich: (the units the three pickers were carrying when they were left: extra bays, after all the others: no bay's pose, plate or place changes; the RC numbers of the bays counted after them move by one or two)
    .concat(pickerSlots(shaft)), n = slots.length;
  // ---- the levels this file owns
  P.unitShell = WELL.shell.slice(); WU.uWellO.value.fromArray(O); WU.uWellLamp.value.set(shaft.anchors.key[0], shaft.anchors.key[1], shaft.anchors.key[2]);
  WU.uWellFill.value.set(WELL.fill[0], WELL.fill[1], WELL.fill[2], 0); WU.uWellKey.value.set(WELL.key[0], WELL.key[1], WELL.ageUp, WELL.glint); WU.uWellAge.value.fromArray(WELL.age); WU.uWellDust.value.set(WELL.dust[0], WELL.dust[1], WELL.dust[2], WELL.rime);
  WU.uWellWakeP.value.set(WELL.wake || !(QK.wake === 0) ? WELL.eye : 0 /* v11 owner10 end7 */, WELL.chestBand ? 1 : 0, 0, 0);
  // ---- the place's own materials take the darkness; the wet steel of the gangway also what was polished into it
  for (const k of ['wall', 'rib', 'steel', 'plate', 'panel', 'dead']) if (M0[k]) wellShade(M0[k], { dust: k === 'plate' || k === 'steel' ? 1 : 0.5 });
  wellShade(M0.wet, { dust: 0, lip: true });
  for (const nm of ['levels', 'stencil']) { const o = shaft.group.getObjectByName(nm); if (o && o.material) wellShade(o.material, { dust: 0 }); }      // (the stencilled level numbers go down the wall with it)
  const M = { ...M0,
    cradle: wellShade(new THREE.MeshStandardMaterial({ color: 0x565d63, roughness: 0.58, metalness: 0.5 }), { dust: 0.8 }),      // galvanised steel: the bodies are what is pale in a bay
    jaw: wellShade(new THREE.MeshStandardMaterial({ color: 0xa9b0b6, roughness: 0.58, metalness: 0.4 }), { dust: 0.6 }),
    rubber: wellShade(new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.78, metalness: 0 }), { dust: 0.7 }),
    rubberSway: wellShade(new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.78, metalness: 0 }), { dust: 0.7 }),
    plateLit: new THREE.MeshBasicMaterial({ color: 0xffffff }) };
  { const prev = M.rubberSway.onBeforeCompile; M.rubberSway.onBeforeCompile = (shader, r) => { prev(shader, r); shader.uniforms.uWellT = WU.uWellT;
      shader.vertexShader = rep(rep(shader.vertexShader, '#include <common>', 'uniform float uWellT;'), '#include <begin_vertex>', /* glsl */`
#ifdef USE_INSTANCING
{ float wellPh = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 6.2832, wellKs = clamp((1.95 - transformed.y) / 0.77, 0.0, 1.0); wellKs *= wellKs;
  transformed.x += wellKs * 0.036 * sin(uWellT * (1.05 + 0.5 * fract(wellPh * 3.1)) + wellPh); transformed.z += wellKs * 0.02 * sin(uWellT * 0.83 + wellPh * 1.7); }
#endif`); }; M.rubberSway.customProgramCacheKey = () => 'well:sway'; }
  // ---- the bays
  const plan = planBays(slots, O, 11);
  // v11 owner21 wellrich: (which of the stored are under a dust sheet; the carried ones are never empty)
  markPlan(plan, slots, UNIT_WAYS);
  if (shaft.tags) shaft.tags.visible = false;      // (the amber pin lamps on the deck beams give way to the plates)
  const cradles = buildCradles(shaft, plan, KIT, M, slots); dressLip(shaft, KIT, M0);
  const scores = await buildScores(shaft, plan, slots, shaft.unitSlots.length, WELL, WU, rep, UHD.q || 1);      // v11 owner10 pitplates: 10 / 10, HELD BACK on every bay's lip that holds a body
  const vapour = WELL.vapour > 0 ? buildVapour(shaft) : null;
  // v11 owner21 wellrich: (the sheets, the pickers and their masts, the trunks, the ice, the concrete)
  const rich = enrichWell(shaft, { KIT, M, plan, slots, wellShade });
  if (RICH.on) { const prev = M.plateLit.onBeforeCompile; M.plateLit.onBeforeCompile = (shader, r) => { if (prev) prev(shader, r); Object.assign(shader.uniforms, { uWellO: WU.uWellO, uWellTs: WU.uWellTs, uWellBlink: WU.uWellBlink, uWellHead: WU.uWellHead });
      shader.vertexShader = rep(rep(shader.vertexShader, '#include <common>', G_BLINK + 'flat varying float vWellBl; uniform float uWellTs; uniform vec4 uWellBlink; uniform vec3 uWellO;', false, 'plate'), '#include <begin_vertex>', /* glsl */`vWellBl = 0.0;
#ifdef USE_INSTANCING
  { vec3 wellBw = (modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz; vWellBl = wellBlink(wellBw, uWellO.y, uWellTs, uWellBlink); if (vWellBl > 0.0) vWellBl *= wellClear(wellBw + vec3(0.0, 0.9, 0.0)); }
#endif`, false, 'plate');
      shader.fragmentShader = rep(rep(shader.fragmentShader, '#include <common>', 'flat varying float vWellBl;', false, 'plate'), '#include <color_fragment>', 'diffuseColor.rgb *= 1.0 + 9.0 * vWellBl;', false, 'plate'); }; M.plateLit.customProgramCacheKey = () => 'well:plate-blink'; }
  // ---- the stored: the crowd's own look WITHOUT the patch of light it used to throw on each head, its shader laid over by this file's
  const cl = lookMod.androidCrowdLook({ brightness: 0, wear: WELL.wear }); if (cl.prepare) cl.prepare(rig0.root);
  if (cl.uniforms.uAndShell) cl.uniforms.uAndShell.value.setRGB(...P.unitShell);
  if (cl.uniforms.uCollar) cl.uniforms.uCollar.value.z = 0;      // (a stored unit is switched off: the amber status light at its throat is dark)
  const bake = unitBake(rig0, pose), q = UHD.q || 1;
  const lods = [{ source: await lodMod.makeLOD(rig0.root, 0.25), below: Math.min(0.6 * q, 1.4) }, { source: await lodMod.makeLOD(rig0.root, 0.06), below: 0.14 * q }, { source: await lodMod.makeLOD(rig0.root, 0.02), below: 0.04 * q }];
  const up = WELL.lift ? 1 : 0, inst = slots.map((sl, i) => { const b = plan[i], slip = b.slip, loop = slip ? 'slip' + slip : 'dormant', off = slip ? 0 : b.offset;
    return { position: [sl.position[0], sl.position[1] + b.dy, sl.position[2]], rotationY: sl.rotationY, scale: 1, loop, offset: off, speed: 0, loop2: up ? (slip ? loop + 'up' : 'lifted') : loop, offset2: off, speed2: 0, mix: 0, visible: !b.empty,
      seed: [Math.floor(b.tone * 64) / 64 + Math.min(b.plate / 1.5, 0.99) / 64, b.age, (b.gen * 10000 + b.num) / 100000, b.hue] }; });      // (round 2: the plate's level in the low bits of the first)
  const units = await crowdMod.createCrowd({ source: rig0.root, bake, instances: inst, lods, material: cl.material, materialPatch: unitsPatch(cl), castShadow: false });
  units.look = cl; setLook(cl); rig0.reset(); units.object.name = 'shaft-units'; scene.add(units.object);

  // ---- round 2 (both watchers: in `real` he was a grey figure where end3 had a pale one; "put the loss back on him, not by raising the haze"): the lamp far above, on him
  //      alone: a light with no shadow from the lamp's place towards his chest, nothing until he is himBy[0] m under the deck, all of it by himBy[1]. The well's own
  //      surfaces and the stored take a lamp's light by their depth (wellD: nearly none down there), so it is his.
  const himLight = new THREE.DirectionalLight(0xbfdcff, 0); himLight.castShadow = false; himLight.name = 'well-him'; shaft.group.add(himLight); shaft.group.add(himLight.target);
  // ---- THE WAKING. w(i, t): how awake unit i is at film time t, from where his chest has been over the last `trail` seconds; nothing is carried from call to call
  //      but the list of the units that were awake a call ago (to put them back to sleep): the result is a function of t and of the lens alone.
  const head = slots.map((sl, i) => [sl.position[0] + Math.sin(sl.rotationY) * 0.07, sl.position[1] + 1.63 + plan[i].dy, sl.position[2] + Math.cos(sl.rotationY) * 0.07]), lag = slots.map((s, i) => h1(i * 53 + 77)), awake = new Map();
  const byTier = new Map(); slots.forEach((s, i) => { if (plan[i].empty) return; if (!byTier.has(s.tier)) byTier.set(s.tier, []); byTier.get(s.tier).push(i); });
  const S = shaft.plan, tierOf = y => (y - O[1] - S.tier0) / S.tier, TAUS = [0, 0.15, 0.3, 0.5, 0.75, 1.0, 1.3, 1.65, 2.0].map(x => x * WELL.trail / 2);
  const F0 = END_WORDS[0][0], F2 = END_WORDS[2][0], _c = V3(), _p = V3(), _m = new THREE.Matrix4(), hueRGB = WELL.hues.map(c => new THREE.Color(c).toArray());
  const sceneOf = () => shaft.scene || null;
  /** How far the whole well is awake (0 until HONESTY, 1 at EVERYTHING), and the gate that opens when he has left the deck. */
  // (round 2, the craft watcher: "its eyes come on between scene frames 613 and 614, a two-frame flick": the gate was his chest's HEIGHT, which drops in two frames; it is
  //  now the TIME since his chest went under 1.36 m, found once from the scene's own track)
  let tGone = null; const goneT = es => { if (tGone === null) { tGone = STEP + 3; for (let k = 0; k <= 144; k++) { const ta = STEP + k / 48; if (es.track(es.T0 + ta).chest[1] - O[1] < 1.36) { tGone = ta; break; } } } return tGone; };
  const allAt = fr => sm(F0, F2, fr), goneAt = (tau, chestY, es) => sm(STEP + 0.1, STEP + 0.8, tau) * sm(goneT(es), goneT(es) + WELL.wakeIn, tau);
  const sleep = () => { const PL = cradles.userData.plates; if (awake.size) { for (const [i] of awake) { units.setInstance(i, { mix: 0 }); if (PL) for (let k = 0; k < 3; k++) { PL.col[i * 3 + k] = PL.base[i * 3 + k]; PL.col2[i * 3 + k] = PL.base2[i * 3 + k]; } } if (PL) { PL.m.instanceColor.needsUpdate = true; PL.m2.instanceColor.needsUpdate = true; } awake.clear(); } return 0; };
  function wake(t, ctx) {
    const es = sceneOf(), next = new Map(); if (!es || !es.track) return sleep();
    const tau = t - es.T0, fr = tau * 24; if (tau < STEP || tau > END_CUT.end / 24 + 1) return sleep();
    const DESC = END_CUT.descent !== undefined && fr >= END_CUT.descent - 0.5 && fr < END_CUT.life0 && !(QK.wake === 0); if (!WELL.wake && !DESC) return sleep();      /* v11 owner10 end7: THE WAKING IS ON IN THE DESCENT (and only there, unless ?k={"wake":1}): the stored he passes lift their heads and their eyes come on */
    const all = WELL.wake ? allAt(fr) : 0, tHold = es.T0 + Math.min(tau, F0 / 24), hist = TAUS.map(d => { const tr = es.track(Math.min(t, tHold) - d); return [tr.chest[1] - O[1], goneAt(Math.min(tau, F0 / 24) - d, tr.chest[1] - O[1], es), Math.pow(1 - d / (WELL.trail + 1e-6), 1.6)]; });
    const now = es.track(t), cy = hist[0][0], B0 = WELL.bandTiers[0] * S.tier, B1 = WELL.bandTiers[1] * S.tier + all * 140;      // (at the words the band stops where he was at HONESTY and grows over the whole well)
    // (under him the band runs ahead: by lead[1] tiers while he sinks slowly, by where he will be in lead[3] seconds when he falls fast)
    const th = Math.min(t, tHold), vy = Math.abs(es.track(th).chest[1] - es.track(th - 0.125).chest[1]) / 0.125, L0 = WELL.lead[0] * S.tier, L1 = clamp(vy * WELL.lead[3], WELL.lead[1] * S.tier, WELL.lead[2] * S.tier) + all * 140;
    WU.uWellHim.value.set(now.chest[0], now.chest[1], now.chest[2]);
    // the heads in the frame, in the lens's own tangent space: no eye is lit within keep[0] helmet radii of one
    const cam = ctx && ctx.engine ? ctx.engine.camera : engine.camera, L = engine.lens, heads = []; cam.updateMatrixWorld(); _m.copy(cam.matrixWorld).invert();
    const tanV = Math.tan(engine.fovFor(L.focal) * Math.PI / 360), tanH = tanV * cam.aspect, ap = (L.focal * 0.001) / (2 * L.fstop) * (L.bokehScale ?? 1);
    for (const k of ['head', 'sHead', 'gl', 'gr']) { const h = now[k]; if (!h) continue; _p.set(h[0], h[1] + 0.085, h[2]).applyMatrix4(_m); if (_p.z > -0.12) continue; heads.push([_p.x / -_p.z, _p.y / -_p.z, 0.15 / -_p.z]); }
    // (and none between or behind the two hands: her hand and his, while they are near each other)
    if (now.sHandR && now.hHandL && Math.hypot(now.sHandR[0] - now.hHandL[0], now.sHandR[1] - now.hHandL[1], now.sHandR[2] - now.hHandL[2]) < 1.2) for (const k of ['sHandR', 'hHandL']) { const h = now[k]; _p.set(h[0], h[1], h[2]).applyMatrix4(_m); if (_p.z > -0.12) continue; heads.push([_p.x / -_p.z, _p.y / -_p.z, 0.075 / -_p.z]); }
    let lo = Infinity, hi = -Infinity; for (const [y] of hist) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const k0 = Math.floor(tierOf(lo + O[1] - Math.max(B1, L1) - 1.5)) - 1, k1 = Math.ceil(tierOf(hi + O[1] + B1)) + 1; let lit = 0;
    for (let k = Math.max(k0, -60); k <= Math.min(k1, 8); k++) { const row = byTier.get(k); if (!row) continue;
      for (const i of row) { const y = head[i][1] - 0.33 - O[1] + (lag[i] - 0.5) * 1.2; let w = 0;
        for (let j = 0; j < hist.length; j++) { const [hy, gate, fall] = hist[j]; if (gate <= 0) continue; const up = y - hy, s = (up >= 0 || j > 0 ? 1 - sm(B0, B1, Math.abs(up)) : Math.pow(1 - sm(L0, L1, -up), 1.5)) * gate * fall; if (s > w) w = s; }
        if (all > 0) w = Math.max(w, sm(lag[i] * 0.55, lag[i] * 0.55 + 0.45, all) * (1 - sm(B0, B1, Math.abs(y - cy))) + sm(0.25 + 0.5 * lag[i], 0.5 + 0.5 * lag[i], all));
        if (w <= 0.002) continue; w = Math.min(1, w);
        _p.set(head[i][0], head[i][1], head[i][2]).applyMatrix4(_m); const z = -_p.z; if (z > 0.2) { const x = _p.x / z, yy = _p.y / z; if (Math.abs(x) < tanH * 1.25 && Math.abs(yy) < tanV * 1.25) { const coc = ap * Math.abs(1 / Math.max(L.focus, 0.05) - 1 / z) + 0.045 / z;
            for (const h of heads) { const d = Math.hypot(x - h[0], yy - h[1]) - coc; w *= sm(WELL.keep[0] * h[2], WELL.keep[1] * h[2], d); if (w <= 0.002) break; } } }
        if (w > 0.002) { next.set(i, w); lit++; } } }
    let dirtyP = false; const PL = cradles.userData.plates, tint = (i, w) => { if (!PL || !(PL.base[i * 3] > 0)) return; const c = hueRGB[Math.min(5, Math.floor(plan[i].hue * 6))], lv = 0.85 * w; for (let k = 0; k < 3; k++) { PL.col[i * 3 + k] = lerp(PL.base[i * 3 + k], c[k] * lv + PL.base[i * 3 + k] * 0.15, w); PL.col2[i * 3 + k] = lerp(PL.base2[i * 3 + k], (c[k] * lv + PL.base[i * 3 + k] * 0.15) * 0.3, w); } dirtyP = true; };
    for (const [i, w] of next) if (awake.get(i) !== w) { units.setInstance(i, { mix: w }); if (WELL.wake) tint(i, w); /* v11 owner10 end8: in the descent only the EYES come on: a woken unit's tag plate is not turned up (it lit the whole figure amber) */ }
    for (const [i] of awake) if (!next.has(i)) { units.setInstance(i, { mix: 0 }); tint(i, 0); }
    if (dirtyP) { PL.m.instanceColor.needsUpdate = true; PL.m2.instanceColor.needsUpdate = true; }
    awake.clear(); for (const [i, w] of next) awake.set(i, w); return lit;
  }
  /** The haze's ambient glow for film time t, from what the scene asks for (src/film/endscene.js look()): cut to WELL.mist; given back as the mist rises round him at
   *  the words (the scene's own `pale`); and, if the stored wake, carrying their light from HONESTY on. */
  const _f = V3(), underAt = ctx => { const cam = ctx && ctx.engine ? ctx.engine.camera : null; if (!cam) return 0; cam.getWorldDirection(_f); return sm(WELL.under[0], WELL.under[1], O[1] - cam.position.y) * sm(0.1, 0.45, _f.y); },
    under2 = ctx => { const cam = ctx && ctx.engine ? ctx.engine.camera : null; if (!cam) return 1; cam.getWorldDirection(_f); return lerp(1, WELL.under[5], sm(WELL.under[1], WELL.under[4], O[1] - cam.position.y) * sm(0.1, 0.45, _f.y)); },
    overAt = ctx => { const cam = ctx && ctx.engine ? ctx.engine.camera : null; if (!cam) return 0; cam.getWorldDirection(_f); return sm(WELL.over[0], WELL.over[1], -_f.y) * sm(0.5, 2.0, cam.position.y - O[1]); };      // round 2: 0 .. 1 = a lens far under the deck, looking up
  function mist(amb, t, ctx) { if ((P.key ?? 1) === 0) return amb;      // (the stair well's two set-ups: the lamp box is off, nothing of the well is in them: as the scene made them)
    const es = sceneOf(), fr = es ? (t - es.T0) * 24 : -1, u = es ? clamp((fr - (END_CUT.words + 4)) / (WHITE.from + 4 - (END_CUT.words + 4))) : 0, pale = 0.5 - 0.5 * Math.cos(Math.PI * u), k = lerp(WELL.mist, 1, pale) * lerp(1, WELL.under[2], underAt(ctx)) * under2(ctx);
    const a = WELL.wake && es ? allAt(fr) * (fr < END_CUT.end + 1 ? 1 : 0) : 0; return [amb[0] * k + WELL.wakeMist[0] * a, amb[1] * k + WELL.wakeMist[1] * a, amb[2] * k + WELL.wakeMist[2] * a]; }
  const dress = { plan, cradles, vapour, units, uniforms: WU, WELL, mist, wake, awake,
    /** Every sub-frame, before the crowd sorts itself (shaft.update). */
    update(t, ctx) { WU.uWellT.value = t; if (M.scoreLit) M.scoreLit.color.setScalar(P.score ?? 0); /* v11 owner10 end7 */ M.plateLit.color.setScalar(WELL.plate * (P.tag ?? 1)); if (M.plateSpill) M.plateSpill.color.setScalar(WELL.plate * (P.tag ?? 1)); WU.uWellFill.value.w = Math.min(1, WELL.fillCap / Math.max(P.fill ?? 0.05, 1e-4)); if (shaft.haze && shaft.haze.key) shaft.haze.key.scale = (P.keyHaze ?? 1) * ((P.key ?? 1) === 0 ? 1 : WELL.haze * lerp(1, WELL.under[3], underAt(ctx)) * under2(ctx)); WU.uWellVap.value.x = WELL.vapour;
      WU.uWellSpill.value.set(WELL.spill[0] * WELL.plate * (P.tag ?? 1), WELL.spill[1], WELL.spill[2], WELL.spill[3]); WU.uWellKeyUp.value.set(WELL.keyUp[0], WELL.keyUp[1], lerp(1, WELL.over[2], overAt(ctx)));
      { const es = sceneOf(), tr = es && es.track && (P.key ?? 1) !== 0 ? es.track(t) : null, dep = tr ? O[1] - tr.chest[1] : 0; himLight.intensity = tr ? WELL.him * sm(WELL.himBy[0], WELL.himBy[1], dep) : 0;
        // v11 owner21 wellrich: (the blink comes on when he has fallen out of the lamp's reach: never while the three act on the gangway)
        WU.uWellTs.value = es ? t - es.T0 : t; WU.uWellBlink.value.set(0 /* v11 lastfix: (was RICH.on && tr ? RICH.blink[0] * sm(RICH.blink[4], RICH.blink[5], dep) : 0) the watcher on cut r3o, finding 9: a 3 ms blink of a bay's plate lit its whole unit warm gold for ONE frame at changing places among the racks (a flicker): the blink is off; the plates and their steady spill stand as they were */, RICH.blink[1], RICH.blink[2], RICH.blink[3]);
        ['head', 'sHead'].forEach((k, q) => { const h = tr && tr[k]; if (h) WU.uWellHead.value[q].set(h[0], h[1] + 0.085, h[2]); else WU.uWellHead.value[q].set(0, 1e5, 0); });
        // v11 owner10 pitplates: the plates' levels, and the four heads on the gangway (a plate the lens sees near one of them is dimmed: no lit bar behind a head)
        PU.uPitKeep.value.fromArray(WELL.scoreKeep); PU.uPitLv.value.w = scores ? WELL.scoreSpill * WELL.score : 0; if (scores) scores.update(WELL.score, WELL.scoreFar, tr ? [tr.head, tr.sHead, tr.gl, tr.gr] : null);
        if (tr) { himLight.position.set(shaft.anchors.key[0] - O[0], shaft.anchors.key[1] - O[1], shaft.anchors.key[2] - O[2]); himLight.target.position.set(tr.chest[0] - O[0], tr.chest[1] - O[1], tr.chest[2] - O[2]); } }
      if (ctx && ctx.engine) wake(t, ctx); },
    /** Numbers for a hand-over: how many bays are empty, slipped, lit. */
    count() { let e = 0, s = 0, l = 0; for (const b of plan) { if (b.empty) e++; if (b.slip) s++; if (b.plate > 0) l++; } return { bays: n, empty: e, slipped: s, platesLit: l }; } };
  shaft.dress = dress; const c = dress.count();
  console.log(`[shaftunits] the well dressed in ${Math.round(performance.now() - t00)} ms: ${c.bays} bays, ${c.empty} empty (${(100 * c.empty / c.bays).toFixed(1)} %), ${c.slipped} slipped, ${c.platesLit} plates lit; waking ${WELL.wake ? 'ON' : 'off'}`);
  return units;
}
