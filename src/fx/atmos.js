// atmos.js: what hangs in the air and runs down the glass. Three effects for the offline Engine, each a pure function of time
//   (update(t, ctx) only records t and ctx; nothing is integrated from frame to frame, so any frame can be rendered on its own).
//
//   import { createDust, createRainGlass, createRain, lightningLevel } from '/src/fx/atmos.js';
//
//   const dust = createDust({ bounds: new THREE.Box3(min, max), count: 40000 });      // dust motes; bright only where light reaches them
//   dust.addLight(lampSpot);                                    // THREE.SpotLight (or PointLight): cone and distance falloff exactly as three shades it
//   dust.addLight(moon, { shadow: true });                      // THREE.DirectionalLight read through its own shadow map: shafts wherever the scene lets light in
//   dust.addLight(moon, { aperture: { center, u, v, count: 3, step } });   // ...or analytic shafts through rectangular openings (no shadow map needed)
//   scene.add(dust.points);
//
//   const glass = createRainGlass({ width: 0.9, height: 6, seed: 3, rain: 0.7, fog: 0.6,
//     lightning: { times: [41.2, 77], intensity: 6 }, searchlight: { period: 23 } });
//   glass.mesh.position.set(-19, 10.6, -20); glass.mesh.rotation.y = Math.PI / 2;      // the pane's +Z faces the room; rain is on the far side
//   scene.add(glass.mesh);
//
//   const rain = createRain({ count: 50000, lights: [searchlight, streetLamp] });      // exterior rain around the camera, splashes on y = 0
//   scene.add(rain.mesh);
//
//   engine.onSubframe = (ts, ctx) => { /* camera, lens, lights first */ dust.update(ts, ctx); glass.update(ts, ctx); rain.update(ts, ctx); };
//
// Units: metres, seconds, radians. Light colours are the lights' own (candela for spot/point, lux for directional): a mote is lit by
//   exactly the light a surface there would get, then scatters it as a speck of its size would. At the film's light levels that is too
//   little to find, so both are boosted inside (dust x6, rain x3; intensity 1 = the look of the lab stills, lower it to be literal).
// The lens. The Engine builds depth of field from many sub-frames, each through another point of the aperture; a point of light
//   treated that way arrives as spp separate copies. So motes and rain streaks draw their own blur: every sub-frame they work out where
//   the centre of the lens would see them (undoing that sub-frame's aperture shift, which is read back from the projection matrix and
//   ctx.rand, leaving the sub-pixel jitter in), and draw the image of the aperture there (round, anamorphic or bladed, from engine.lens)
//   with their energy spread over it. Clean discs at any spp, and in reflection passes too. The rain glass does the same for its far
//   lights: they are drawn as the discs the lens makes of lights at infinity, sharp where they are seen through a drop.
// ctx.rand: nothing here needs random numbers (dims 14-15 stay free for whoever jitters the lights these effects are registered with).
// Alpha: the additive sprites leave the target's alpha alone; the glass writes 0 (a pure emitter), the convention of src/props/crt.js.
//
// createDust(opts) -> { points, update(t, ctx), addLight(light, o), uniforms, rig }      points is the Object3D to add (instanced quads)
//   bounds     THREE.Box3 in the dust object's local space (m). Motes wrap inside it and fade out near its faces. Use one box per place
//              that matters (a lamp, a shaft) rather than one for the hall: motes cost the same lit or not, and density is what shows.
//   count      number of motes (40000)
//   size       radius of the commonest mote, m (3e-5 = 30 um). Radii follow a power law up to 6x, so a few motes are 30x brighter.
//   intensity  gain on the scattered light (1). Motes are meant to be discovered, not noticed: start from 1, go to 2-3 in weak light.
//   color      tint of the dust (0xffffff); tint 0..1 how far single motes lean warm or cool (0.3)
//   drift      [x,y,z] m/s mean air movement ([0.003,-0.002,0.001]); flowSpeed m/s (0.02), flowScale m (3, the largest eddy), flowAmp m (0.35):
//              a slow divergence-free swirl on top, evaluated in the vertex shader from each mote's home position and t; wobble m (0.008)
//   twinkle    0..1 how much a tumbling mote flashes (0.5); forward 0..0.9 forward-scattering bias (0.45: brighter looking towards a light)
//   minPixels  a mote is never drawn smaller than this radius, px (1.6, energy conserving); maxDisc: discs wider than this fraction of the
//              frame height fade out (0.33); near m (0.12); edge 0..0.5 share of the box over which motes fade towards its faces (0.08)
//   ambient    colour (linear radiance) every mote gets regardless of lights (0: motes vanish in the dark)
//   addLight(light, { gain, shadow, bias, outside, aperture })   up to 8 spot/point lights and 4 directional lights; 4 of them may use shadows.
//     shadow: true    read the light's own shadow map (spot or directional, PCF/basic maps): shafts exactly where the scene lets light in.
//                     outside (0): what a mote outside the map's frustum gets, 0 dark or 1 lit.
//     aperture        for a directional light, shafts through rectangular openings without any shadow map:
//                     { center: Vector3, u: Vector3 (half width), v: Vector3 (half height), count, step: Vector3 (to the next opening),
//                       soft: m edge softness at the opening (0.03), spread: rad half angle of the source (0.006) }. It knows only the
//                     openings it is given; one aperture entry takes one of the 4 directional slots.
//
// createRainGlass(opts) -> { mesh, update(t, ctx), uniforms }      mesh is a PlaneGeometry(width, height), opaque, unlit
//   width, height   pane size, m. Local +Z faces the viewer (the room); the rain and the night are on the -Z side. View it from the room side.
//   seed            give every pane its own (drop layout, how misted it is); the night they look out on is shared (world directions)
//   rain 0..1       how hard it rains on the pane: number and speed of running drops (0.7); sheet 0..1 waviness of the film of water (0.5)
//   fog 0..1        condensation that blurs the night and that running drops wipe clean (0.6); beads 0..1 drops that sit still (0.7)
//   refraction      how strongly water bends the view (0.55, about what water does)
//   sky             { zenith, horizon: linear [r,g,b]; falloff (5); skyline: height of the city silhouette as sin(elevation) (0.05); ground 0..1 (0.12) }
//   lights          up to 6 hero lights: { az, el (rad; az 0 = world -Z, positive towards +X) or dir: Vector3, color: [r,g,b] radiance of the lamp
//                   itself, size: its angular radius, rad (0.0015) }. Out of focus they spread into discs with the same energy.
//   field           { density 0..1 (0.55), level: radiance (420), sodium, white: [r,g,b] } the scatter of small far lights along the horizon
//   searchlight     { color (radiance of its glow in the wet air), period s, sweep rad, azimuth rad, width rad, phase }, or null
//   lightning       { times: [s], intensity, color, azimuth, seed } flashes (see lightningLevel), or null
//   glint           { dir: Vector3 (towards the light, world), color: [r,g,b], glow } one lamp that glints on the water; it may be in the room or
//                   outside. glow (0.03) = how brightly misted glass lights up in it, as a fraction of color: for a window with a searchlight
//                   or the moon behind it this is what makes the pane glow, and what shows the streaks from across a hall.
//   panes           [nx, ny] how many lites the glazing bars divide the pane into (the bars are your geometry): grime follows them ([1, 1])
//   tint [r,g,b], dirt 0..1 (0.5), room: [r,g,b] faint reflection of the room in the glass, extSeed: which city is out there (4)
//
// createRain(opts) -> { mesh, update(t, ctx), addLight(light, o), streaks, splashes, uniforms, rig }      mesh is a Group (streaks + splashes)
//   count      streaks (40000; 200000 is still cheap); volume [x,y,z] m, a box that follows the camera and wraps seamlessly ([26,14,26]);
//              ahead m: the box centre is pushed this far along the view (8)
//   speed      fall speed m/s (9; each drop 0.62-1.08 of it by size); wind [x,0,z] m/s ([1.1,0,0.4]); gust m/s, the slow breathing of the wind (0.45)
//   diameter   m (0.0022; each drop 0.45-1.8 of it); intensity (1); forward 0..0.9 (0.72: rain is brightest looking towards the light);
//              ambient colour (0); flicker 0..1 beading of light along a streak (0.3); minPixels (0.6); maxDisc (0.22 of the frame height)
//   splashes   how many of the drops make a splash where they reach groundY (12000; each splash is that streak arriving): a spreading ring
//              and a few thrown droplets. ringSize m (0.07), ringLife s (0.5), ringGain (1), crownSize [w,h] m, crownLife s (0.24), crownGain (1)
//   lights     lights to register at creation; addLight(light, { gain, shadow, ... }) as for dust. With no light and no ambient there is no rain to see.
//
// lightningLevel(t, { times, intensity, seed }) -> number   the flash envelope the glass uses, so the lights of the room can flash in step.
import * as THREE from 'three';
import { apertureSample } from '../engine/engine.js';

const MAX_SPOTS = 8, MAX_SHAFTS = 4, MAX_SHADOWS = 4;
const mulberry = seed => () => { let t = (seed += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const col = c => (c && c.isColor) ? c : Array.isArray(c) ? new THREE.Color().setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace) : new THREE.Color(c ?? 0xffffff);
const vec = (v, d) => (v && v.isVector3) ? v : new THREE.Vector3().fromArray(v ?? d);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _v2 = new THREE.Vector2();
let _white = null; const white = () => (_white ||= Object.assign(new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1), { needsUpdate: true }));

// ------------------------------------------------------------------------------------------------ lights shared by dust and rain
/** GLSL: atmosLight(p, V, ph) = light reaching world point p, weighted by the phase function for a viewer looking along V (unit, camera -> p).
 *  ph = (isotropic weight, lobe weight, Henyey-Greenstein g). Uniforms come from createLightRig().uniforms. */
export const ATMOS_LIGHTS_GLSL = /* glsl */`
#define ATMOS_SPOTS ${MAX_SPOTS}
#define ATMOS_SHAFTS ${MAX_SHAFTS}
uniform int uNumSpots, uNumShafts;
uniform vec3 uSpotPos[ATMOS_SPOTS], uSpotDir[ATMOS_SPOTS], uSpotCol[ATMOS_SPOTS];
uniform vec4 uSpotPar[ATMOS_SPOTS];        // cutoff distance, decay, cos(cone), cos(penumbra)
uniform float uSpotSh[ATMOS_SPOTS];        // shadow slot, -1 = none
uniform vec3 uShaftDir[ATMOS_SHAFTS], uShaftCol[ATMOS_SHAFTS], uShaftC[ATMOS_SHAFTS], uShaftU[ATMOS_SHAFTS], uShaftV[ATMOS_SHAFTS];
uniform vec4 uShaftRep[ATMOS_SHAFTS];      // xyz = step between repeated openings, w = how many
uniform vec4 uShaftPar[ATMOS_SHAFTS];      // has aperture, edge softness at the opening (m), spread (tan of the source's half angle), shadow slot
uniform sampler2D uShadowMap0, uShadowMap1, uShadowMap2, uShadowMap3;
uniform mat4 uShadowMat[4]; uniform vec4 uShadowPar[4];      // bias, value outside the map
uniform vec3 uAmbient;
float atmosTap(sampler2D map, mat4 m, vec4 par, vec3 p) {
  vec4 sc = m * vec4(p, 1.0); if (sc.w <= 0.0) return par.y; sc.xyz /= sc.w;
  if (any(lessThan(sc.xyz, vec3(0.0))) || any(greaterThan(sc.xyz, vec3(1.0)))) return par.y;
  return step(sc.z + par.x, unpackRGBAToDepth(texture2D(map, sc.xy)));
}
float atmosShadow(float slot, vec3 p) {
  if (slot < -0.5) return 1.0;
  if (slot < 0.5) return atmosTap(uShadowMap0, uShadowMat[0], uShadowPar[0], p);
  if (slot < 1.5) return atmosTap(uShadowMap1, uShadowMat[1], uShadowPar[1], p);
  if (slot < 2.5) return atmosTap(uShadowMap2, uShadowMat[2], uShadowPar[2], p);
  return atmosTap(uShadowMap3, uShadowMat[3], uShadowPar[3], p);
}
float atmosPhase(float c, vec3 ph) { float g = ph.z, g2 = g * g; return ph.x + ph.y * (1.0 - g2) / pow(1.0 + g2 - 2.0 * g * c, 1.5); }
vec3 atmosLightDir(vec3 p, vec3 V, vec3 ph, out vec3 dsum) {      // dsum: brightness-weighted direction towards the lights
  vec3 sum = uAmbient; dsum = vec3(0.0, 1e-4, 0.0);
  for (int i = 0; i < ATMOS_SPOTS; i++) {
    if (i >= uNumSpots) break;
    vec3 lv = uSpotPos[i] - p; float d = max(length(lv), 1e-4); vec3 l = lv / d;
    float cone = smoothstep(uSpotPar[i].z, uSpotPar[i].w, -dot(l, uSpotDir[i]));
    if (cone <= 0.0) continue;
    float fall = 1.0 / max(pow(d, uSpotPar[i].y), 0.01);
    if (uSpotPar[i].x > 0.0) { float q = d / uSpotPar[i].x; q *= q; q = clamp(1.0 - q * q, 0.0, 1.0); fall *= q * q; }
    vec3 c = uSpotCol[i] * (cone * fall * atmosShadow(uSpotSh[i], p));
    dsum += l * dot(c, vec3(0.2126, 0.7152, 0.0722)); sum += c * atmosPhase(dot(l, V), ph);
  }
  for (int i = 0; i < ATMOS_SHAFTS; i++) {
    if (i >= uNumShafts) break;
    vec3 dir = uShaftDir[i]; float m = 1.0;
    if (uShaftPar[i].x > 0.5) {                                   // light that came through a rectangular opening (or a row of them)
      vec3 n = normalize(cross(uShaftU[i], uShaftV[i])); float dn = dot(dir, n);
      float s = dot(p - uShaftC[i], n) / (abs(dn) > 1e-4 ? dn : 1e-4);      // metres travelled since the opening
      if (s <= 0.0) continue;
      vec3 h = p - dir * s - uShaftC[i];
      if (uShaftRep[i].w > 1.5) { vec3 st = uShaftRep[i].xyz; h -= st * clamp(floor(dot(h, st) / dot(st, st) + 0.5), 0.0, uShaftRep[i].w - 1.0); }
      float lu = length(uShaftU[i]), lw = length(uShaftV[i]), soft = uShaftPar[i].y + s * uShaftPar[i].z;
      m = (1.0 - smoothstep(-soft, soft, abs(dot(h, uShaftU[i])) / lu - lu)) * (1.0 - smoothstep(-soft, soft, abs(dot(h, uShaftV[i])) / lw - lw));
      if (m <= 0.0) continue;
    }
    vec3 c = uShaftCol[i] * (m * atmosShadow(uShaftPar[i].w, p));
    dsum -= dir * dot(c, vec3(0.2126, 0.7152, 0.0722)); sum += c * atmosPhase(-dot(dir, V), ph);
  }
  return sum;
}
vec3 atmosLight(vec3 p, vec3 V, vec3 ph) { vec3 d; return atmosLightDir(p, V, ph, d); }
`;

/** Registered lights -> the uniforms ATMOS_LIGHTS_GLSL reads. refresh() re-reads every light's current world state (call at draw time). */
export function createLightRig() {
  const f = n => new Float32Array(n);
  const uniforms = { uNumSpots: { value: 0 }, uSpotPos: { value: f(MAX_SPOTS * 3) }, uSpotDir: { value: f(MAX_SPOTS * 3) }, uSpotCol: { value: f(MAX_SPOTS * 3) }, uSpotPar: { value: f(MAX_SPOTS * 4) }, uSpotSh: { value: f(MAX_SPOTS) },
    uNumShafts: { value: 0 }, uShaftDir: { value: f(MAX_SHAFTS * 3) }, uShaftCol: { value: f(MAX_SHAFTS * 3) }, uShaftC: { value: f(MAX_SHAFTS * 3) }, uShaftU: { value: f(MAX_SHAFTS * 3) }, uShaftV: { value: f(MAX_SHAFTS * 3) },
    uShaftRep: { value: f(MAX_SHAFTS * 4) }, uShaftPar: { value: f(MAX_SHAFTS * 4) }, uShadowMat: { value: f(MAX_SHADOWS * 16) }, uShadowPar: { value: f(MAX_SHADOWS * 4) }, uAmbient: { value: new THREE.Color(0, 0, 0) } };
  for (let i = 0; i < MAX_SHADOWS; i++) uniforms['uShadowMap' + i] = { value: white() };
  const lights = [], U = uniforms;
  const put3 = (arr, i, v) => { arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; };
  const rig = { uniforms, lights,
    add(light, o = {}) { lights.push({ light, o }); return rig; },
    refresh() {
      let ns = 0, nd = 0, nsh = 0;
      for (const { light, o } of lights) {
        if (!light.visible || !(light.intensity > 0)) continue;
        const dirLight = light.isDirectionalLight; if (dirLight ? nd >= MAX_SHAFTS : ns >= MAX_SPOTS) continue;
        const g = light.intensity * (o.gain ?? 1), c = light.color; let slot = -1;
        if (o.shadow && light.castShadow && light.shadow && light.shadow.map && !light.isPointLight && nsh < MAX_SHADOWS) {
          slot = nsh++; U['uShadowMap' + slot].value = light.shadow.map.texture; U.uShadowMat.value.set(light.shadow.matrix.elements, slot * 16);
          U.uShadowPar.value.set([light.shadow.bias + (o.bias ?? 0), o.outside ?? 0, 0, 0], slot * 4);
        }
        _a.setFromMatrixPosition(light.matrixWorld);
        if (dirLight) {
          _b.setFromMatrixPosition(light.target.matrixWorld).sub(_a).normalize(); put3(U.uShaftDir.value, nd, _b);
          U.uShaftCol.value.set([c.r * g, c.g * g, c.b * g], nd * 3);
          const ap = o.aperture;
          if (ap) { put3(U.uShaftC.value, nd, ap.center); put3(U.uShaftU.value, nd, ap.u); put3(U.uShaftV.value, nd, ap.v);
            const st = ap.step || _b; U.uShaftRep.value.set([st.x, st.y, st.z, ap.step ? (ap.count ?? 1) : 1], nd * 4); }
          U.uShaftPar.value.set([ap ? 1 : 0, ap ? (ap.soft ?? 0.03) : 0, ap ? Math.tan(ap.spread ?? 0.006) : 0, slot], nd * 4); nd++;
        } else {
          put3(U.uSpotPos.value, ns, _a); let cone = -2, pen = -1.5;
          if (light.isSpotLight) { _b.setFromMatrixPosition(light.target.matrixWorld).sub(_a).normalize(); cone = Math.cos(light.angle); pen = Math.cos(light.angle * (1 - light.penumbra)); } else _b.set(0, -1, 0);
          put3(U.uSpotDir.value, ns, _b); U.uSpotCol.value.set([c.r * g, c.g * g, c.b * g], ns * 3);
          U.uSpotPar.value.set([light.distance || 0, light.decay ?? 2, cone, pen], ns * 4); U.uSpotSh.value[ns] = slot; ns++;
        }
      }
      for (let i = nsh; i < MAX_SHADOWS; i++) U['uShadowMap' + i].value = white();
      U.uNumSpots.value = ns; U.uNumShafts.value = nd;
    } };
  return rig;
}

// ------------------------------------------------------------------------------------------------ the lens, as seen by a sprite
// Reads what the Engine's lens is doing to the camera that is rendering right now. px = pixels per unit of tan(angle); R = aperture radius (m);
// F = focus distance; cocX/cocY = radii in pixels of the disc of a point infinitely far away; shx/shy = this sub-frame's shear (aperture shift).
const tent = u => (u < 0.5 ? Math.sqrt(2 * u) - 1 : 1 - Math.sqrt(2 - 2 * u));
function lensInfo(ctx, camera, renderer) {
  const P = camera.projectionMatrix.elements, L = ctx && ctx.engine && ctx.engine.lens, rt = renderer.getRenderTarget();
  let w, h; if (rt) { w = rt.width; h = rt.height; } else { renderer.getDrawingBufferSize(_v2); w = _v2.x; h = _v2.y; }
  const R = L ? (L.focal * 0.001) / (2 * L.fstop) * (L.bokehScale ?? 1) : 0, F = L ? Math.max(L.focus, 0.05) : 1e6, sq = (L && L.squeeze) || 1, spp = (ctx && ctx.spp) || 1;
  // The shear in the projection matrix carries this sub-frame's aperture offset AND its sub-pixel jitter. Only the first is to be undone (the jitter
  // is the antialiasing, and undoing it would be magnified for anything nearer than the focus). So draw both again the way the Engine does and keep
  // the aperture part alone, if and only if that reproduces the matrix exactly; otherwise fall back to the whole shear (right to within a pixel at the focus).
  let shx = P[8], shy = P[9];
  if (L && ctx.rand && spp > 1) {
    const [ax, ay] = apertureSample(ctx.rand(3), ctx.rand(4), L.blades, L.rotation), ex = -P[0] * (ax * R / sq) / F, ey = -P[5] * (ay * R) / F;
    const E = ctx.engine;      // the Engine's jitter is in pixels of its own frame, whatever target is being drawn into (a mirror image, say)
    if (Math.abs(ex - 2 * tent(ctx.rand(1)) / E.width - P[8]) < 1e-7 && Math.abs(ey - 2 * tent(ctx.rand(2)) / E.height - P[9]) < 1e-7) { shx = ex; shy = ey; }
  }
  return { w, h, px: 0.5 * h * P[5], R, F, sq, spp, blades: (L && L.blades) || 0, rot: (L && L.rotation) || 0, shx, shy, P0: P[0], P5: P[5],
    cocX: 0.5 * w * P[0] * R / (sq * F), cocY: 0.5 * h * P[5] * R / F, subDt: (L ? L.shutter : 0.5) / (((ctx && ctx.fps) || 24) * spp) };
}
const LENS_UNIFORMS = () => ({ uViewport: { value: new THREE.Vector2(1280, 720) }, uShear: { value: new THREE.Vector2() }, uCoc: { value: new THREE.Vector2() }, uPx: { value: 1000 }, uFocus: { value: 1e6 },
  uSqueeze: { value: 1 }, uBlades: { value: 0 }, uRot: { value: 0 }, uApArea: { value: Math.PI } });
function setLens(U, li) {
  U.uViewport.value.set(li.w, li.h); U.uShear.value.set(li.shx, li.shy); U.uCoc.value.set(li.cocX, li.cocY); U.uPx.value = li.px; U.uFocus.value = li.F; U.uSqueeze.value = li.sq;
  U.uBlades.value = li.blades >= 3 ? li.blades : 0; U.uRot.value = li.rot; U.uApArea.value = li.blades >= 3 ? 0.5 * li.blades * Math.sin(2 * Math.PI / li.blades) : Math.PI;
}
// additive, and the alpha plane is left alone (alpha there = share of reflected light, the convention src/props/crt.js set for a depth-buffer AO pass)
const ADD = { transparent: true, depthWrite: false, depthTest: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const quadGeometry = (n, attrs) => {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const k in attrs) g.setAttribute(k, attrs[k]); g.instanceCount = n; return g;
};

// ------------------------------------------------------------------------------------------------ 1. dust
const DUST_VERT = /* glsl */`
#include <packing>
${ATMOS_LIGHTS_GLSL}
attribute vec3 aHome; attribute vec4 aRnd;
uniform float uTime, uGain, uSize, uPx, uFocus, uMinPx, uMaxPx, uTwinkle, uEdge, uNear, uWobble, uTint, uApArea;
uniform vec3 uBoxMin, uBoxSize, uDrift, uPhase, uColor;
uniform vec2 uViewport, uShear, uCoc;
uniform vec4 uFlowK[5], uFlowC[5];
varying vec2 vPx; varying vec3 vCoc; varying vec4 vCol;
vec3 flow(vec3 p, float t) {      // shear waves: displacement C sin(K.p + wt), C perpendicular to K, so motes neither bunch nor thin out
  vec3 d = vec3(0.0);
  for (int i = 0; i < 2; i++) d += uFlowC[i].xyz * sin(dot(uFlowK[i].xyz, p) + uFlowK[i].w * t + uFlowC[i].w);
  vec3 q = p + d;                 // the big eddies carry the small ones
  for (int i = 2; i < 5; i++) d += uFlowC[i].xyz * sin(dot(uFlowK[i].xyz, q) + uFlowK[i].w * t + uFlowC[i].w);
  return d;
}
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vPx = vec2(0.0); vCoc = vec3(1.0); vCol = vec4(0.0);
  vec3 q = fract(aHome + uDrift * uTime);
  vec3 e = smoothstep(vec3(0.0), vec3(uEdge), q) * smoothstep(vec3(0.0), vec3(uEdge), 1.0 - q);
  vec3 p = uBoxMin + q * uBoxSize;
  p += flow(p, uTime) + uWobble * sin(uTime * (0.5 + 1.9 * aRnd.yzw) + 40.0 * aRnd.wxy);
  vec4 wp = modelMatrix * vec4(p, 1.0); vec4 mv = viewMatrix * wp; float z = -mv.z;
  if (z < uNear) return;
  vec3 lit = atmosLight(wp.xyz, normalize(wp.xyz - cameraPosition), uPhase);
  float lmax = max(lit.r, max(lit.g, lit.b)); if (lmax <= 0.0) return;
  float rad = uSize * inversesqrt(0.03 + 0.97 * aRnd.x);                          // power-law sizes: most are small, a few are large
  float s = 0.5 + 0.5 * sin(uTime * (0.4 + 2.6 * aRnd.z) + 6.2832 * aRnd.y); s *= s; s *= s; s *= s;
  float tw = 1.0 + uTwinkle * (s * 5.09 - 1.0);                                   // a tumbling flake flashes now and then (mean 1)
  float rp = rad * uPx / z;                                                       // its true radius in pixels (far below one)
  float E = uGain * rp * rp * tw * e.x * e.y * e.z;                               // energy in pixel-area x radiance per unit of light
  float k = 1.0 - uFocus / z;                                                     // defocus: 0 in focus, 1 at infinity, negative in front
  vec2 coc = uCoc * abs(k);
  float wdisc = smoothstep(0.5 * uMinPx, 1.5 * uMinPx, min(coc.x, coc.y));        // 0 = draw the minimum dot, 1 = draw the aperture's image
  float amp = E / mix(1.0472 * uMinPx * uMinPx, uApArea * coc.x * coc.y, wdisc);
  amp *= 1.0 - smoothstep(0.6 * uMaxPx, uMaxPx, max(coc.x, coc.y));
  amp *= smoothstep(3e-4, 9e-4, amp * lmax); if (amp <= 0.0) return;                 // too faint to see: not worth the fill
  vec4 clip = projectionMatrix * mv;
  vec2 ctr = clip.xy / clip.w + uShear * k;                                       // where the lens centre sees it: this sub-frame's shift undone
  vec2 hs = coc + uMinPx + 1.0;
  vPx = position.xy * hs; vCoc = vec3(max(coc, vec2(1e-3)), k < 0.0 ? -1.0 : 1.0);
  vec3 tint = mix(vec3(1.0), mix(vec3(1.0, 0.84, 0.66), vec3(0.76, 0.9, 1.0), aRnd.w), uTint);
  vCol = vec4(uColor * tint * lit * amp, wdisc);
  gl_Position = vec4((ctr + vPx * 2.0 / uViewport) * clip.w, clip.z, clip.w);
}`;
const DUST_FRAG = /* glsl */`
uniform float uMinPx, uBlades, uRot;
varying vec2 vPx; varying vec3 vCoc; varying vec4 vCol;
void main() {
  float d = max(1.0 - dot(vPx, vPx) / (uMinPx * uMinPx), 0.0), f = d * d;        // in focus: a soft dot about 1.5 px across
  if (vCol.a > 0.0) {                                                              // out of focus: the image of the aperture
    vec2 a = vPx / vCoc.xy * vCoc.z; float r = length(a), rmax = 1.0;
    if (uBlades > 2.5) { float seg = 6.2831853 / uBlades; rmax = cos(0.5 * seg) / cos(mod(atan(a.y, a.x) + uRot, seg) - 0.5 * seg); }
    float edge = (r - rmax) / max(length(a / vCoc.xy) / max(r, 1e-5), 1e-5);     // distance outside the rim, pixels
    f = mix(f, 1.0 - smoothstep(-0.8, 0.8, edge), vCol.a);
  }
  gl_FragColor = vec4(vCol.rgb * f, 1.0);
}`;

function flowModes(rand, scale, amp, speed) {
  const K = new Float32Array(20), C = new Float32Array(20), d = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < 5; i++) {
    const s = Math.pow(0.6, i), k = 2 * Math.PI / (scale * s), a = amp * s;
    d.set(rand() - 0.5, (rand() - 0.5) * 0.7, rand() - 0.5).normalize(); c.set(rand() - 0.5, rand() - 0.5, rand() - 0.5).cross(d).normalize();
    const w = speed / a * (0.7 + 0.6 * rand()) * (rand() < 0.5 ? -1 : 1);
    K.set([d.x * k, d.y * k, d.z * k, w], i * 4); C.set([c.x * a, c.y * a, c.z * a, rand() * 6.2832], i * 4);
  }
  return { K, C };
}

const DUST_GAIN = 6;      // pale dust of this size scatters too little to be found at the film's light levels: intensity 1 is this much brighter
export function createDust(opts = {}) {
  const o = Object.assign({ count: 40000, bounds: new THREE.Box3(new THREE.Vector3(-3, 0, -3), new THREE.Vector3(3, 4, 3)), seed: 7, size: 3e-5, intensity: 1, color: 0xffffff, tint: 0.3,
    drift: [0.003, -0.002, 0.001], flowScale: 3, flowAmp: 0.35, flowSpeed: 0.02, wobble: 0.008, twinkle: 0.5, forward: 0.45, minPixels: 1.6, maxDisc: 0.33, edge: 0.08, near: 0.12, ambient: 0x000000 }, opts);
  const rand = mulberry(o.seed), n = o.count, home = new Float32Array(n * 3), rnd = new Float32Array(n * 4);
  for (let i = 0; i < n * 3; i++) home[i] = rand(); for (let i = 0; i < n * 4; i++) rnd[i] = rand();
  const size = o.bounds.getSize(new THREE.Vector3()), fl = flowModes(rand, o.flowScale, o.flowAmp, o.flowSpeed), rig = createLightRig(), g = o.forward;
  rig.uniforms.uAmbient.value.copy(col(o.ambient));
  const uniforms = { ...rig.uniforms, ...LENS_UNIFORMS(), uTime: { value: 0 }, uGain: { value: o.intensity * DUST_GAIN }, uSize: { value: o.size }, uMinPx: { value: o.minPixels }, uMaxPx: { value: 240 }, uTwinkle: { value: o.twinkle },
    uEdge: { value: o.edge }, uNear: { value: o.near }, uWobble: { value: o.wobble }, uTint: { value: o.tint }, uColor: { value: col(o.color) }, uBoxMin: { value: o.bounds.min.clone() }, uBoxSize: { value: size },
    uDrift: { value: vec(o.drift).clone().divide(size) }, uPhase: { value: new THREE.Vector3(0.35, 0.65, g) }, uFlowK: { value: fl.K }, uFlowC: { value: fl.C } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, ...ADD });
  const points = new THREE.Mesh(quadGeometry(n, { aHome: new THREE.InstancedBufferAttribute(home, 3), aRnd: new THREE.InstancedBufferAttribute(rnd, 4) }), material);
  points.frustumCulled = false; points.name = 'dust'; let ctx = null;
  points.onBeforeRender = (renderer, scene, camera) => { rig.refresh(); const li = lensInfo(ctx, camera, renderer); setLens(uniforms, li); uniforms.uMaxPx.value = o.maxDisc * li.h; };
  return { points, material, uniforms, rig, update(t, c) { uniforms.uTime.value = t; ctx = c || ctx; }, addLight(light, lo) { rig.add(light, lo); return this; } };
}

// ------------------------------------------------------------------------------------------------ 2. rain on a window pane
/** Flash envelope of the lightning in spec at time t (a main stroke and a few restrikes per listed time). Pure. */
export function lightningLevel(t, spec) {
  if (!spec || !spec.times) return 0; let s = 0;
  for (const t0 of spec.times) {
    const d = t - t0; if (d < 0 || d > 1.5) continue; const r = mulberry(((spec.seed || 0) * 7919 + Math.round(t0 * 1000)) | 0);
    for (let k = 0; k < 4; k++) { const tk = k === 0 ? 0 : 0.06 + 0.13 * k * (0.5 + r()), a = k === 0 ? 1 : 0.2 + 0.6 * r(), tau = 0.03 + 0.07 * r(), e = d - tk;
      if (e >= 0) s += a * Math.exp(-e / tau) * (1 - Math.exp(-e / 0.006)); }
  }
  return s * (spec.intensity ?? 1);
}

const GLASS_VERT = /* glsl */`
varying vec2 vP; varying vec3 vW;
void main() { vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GLASS_FRAG = /* glsl */`
uniform float uTime, uSeed, uRain, uSheet, uFog, uBeads, uMistGlow, uRefr, uBokeh, uSqueeze, uFocus, uPixAng, uFlash, uSkyFall, uSkyline, uGround, uFieldDensity, uFieldLevel, uDirt, uExtSeed;
uniform vec2 uSize, uPanes;
uniform vec3 uT, uB, uN, uCamRight, uCamUp, uCamFwd, uApOff, uZenith, uHorizon, uSodium, uWhite, uFlashCol, uSearchCol, uGlintDir, uGlintCol, uTint, uRoom;
uniform vec4 uSearch;                       // azimuth now, half width, elevation falloff, flash azimuth
uniform vec4 uLDir[6]; uniform vec3 uLCol[6]; uniform int uNumL;
varying vec2 vP; varying vec3 vW;

uvec3 pcg3(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 hash3(vec2 c, float s) { return vec3(pcg3(uvec3(ivec3(int(c.x), int(c.y), int(s))))) * (1.0 / 4294967296.0); }
float vnoise(vec2 x, float s) { vec2 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash3(i, s).x, hash3(i + vec2(1.0, 0.0), s).x, f.x), mix(hash3(i + vec2(0.0, 1.0), s).x, hash3(i + vec2(1.0, 1.0), s).x, f.x), f.y); }

// ---- water. th = thickness (m), g = its slope: what bends the view. A drop is a cap: nearly a paraboloid (so it images the night upside down
// like a little lens) with a steeper rim. q = offset from its centre in radii, A = height / radius.
void cap(vec2 q, float r, float A, inout float th, inout vec2 g) {
  float m = 1.0 - dot(q, q); if (m <= 0.0) return;
  float e = pow(m, 0.72), t = A * r * e; if (t <= th) return;
  th = t; g = q * (-1.44 * A * e / max(m, 0.07));
}
// beads that sit still: one per cell of a jittered grid, shrunk where a running drop has just swept (kill)
void beads(vec2 p, float cs, float sd, float amount, float px, float kill, inout float th, inout vec2 g, inout float scat, inout float halo) {
  float ca = cos(sd * 1.3), sa = sin(sd * 1.3); mat2 rot = mat2(ca, sa, -sa, ca);      // every layer's grid lies at its own angle, so no rows show
  vec2 x = rot * p / cs, id = floor(x); vec3 h = hash3(id, sd);
  if (h.z > amount) return;
  float r1 = mix(0.1, 0.42, h.x * sqrt(h.x)), rf = r1 * (1.0 - kill); if (rf < 0.02) return;
  vec2 c = id + r1 + (1.0 - 2.0 * r1) * vec2(h.y, fract(h.z * 91.7 / amount));      // anywhere in its cell that keeps it inside
  float t0 = th; vec2 q = ((x - c) / rf) * rot; q.y *= 0.88;          // back in the pane's axes (v * M = transpose(M) * v); drops sag a little
  float lod = 1.0 - smoothstep(0.28, 0.75, px / (r1 * cs));           // under about two pixels across a drop is not drawn: it only scatters, as mist does
  scat += (1.0 - lod) * 0.6 * (1.0 - smoothstep(0.7, 1.6, length(q))); if (lod <= 0.0) return;
  halo = max(halo, (1.0 - smoothstep(1.0, 2.1, length(q))) * smoothstep(0.2, 0.3, r1));      // a large drop has drunk the small ones around it
  cap(q, rf * cs, 0.45 * lod, th, g);
  if (th > t0) g.y *= 0.88;
}
// drops that run: in each column cw wide, drops of radius ~r0 follow a fixed wandering track, Lc apart, moving in stick-slip.
// Behind each: a thread of water that breaks into beads which dry out, and a band of condensation wiped clean (wipe) that slowly mists over again.
void runners(vec2 p, float cw, float r0, float L0, float sd, float t, float px, inout float th, inout vec2 g, inout float wipe, inout float fresh) {
  float ci = floor(p.x / cw); vec3 a = hash3(vec2(ci, 1.0), sd), b = hash3(vec2(ci, 2.0), sd);
  if (a.z > 0.25 + 0.75 * uRain) return;
  float r = r0 * mix(0.65, 1.25, b.x), Lc = L0 * mix(0.6, 1.5, a.y), y = p.y;
  float yj = y / (0.07 + 0.1 * b.x) + 9.0 * a.y, ij = floor(yj);                                                  // mostly straight down, with sudden small jogs
  float jog = mix(hash3(vec2(ci, ij), sd + 3.0).x, hash3(vec2(ci, ij + 1.0), sd + 3.0).x, smoothstep(0.3, 0.7, yj - ij)) - 0.5;
  float xc = (ci + 0.5 + (a.x - 0.5) * 0.36 + 0.2 * jog + 0.045 * sin(y * (38.0 + 30.0 * a.x) + 6.2832 * b.y)) * cw + 0.3 * r0 * sin(y * (150.0 + 120.0 * b.y) + 6.2832 * a.z);
  float dx = p.x - xc, om = mix(0.5, 1.3, b.z), v = (0.02 + 0.1 * uRain) * mix(0.5, 1.6, b.y) * sqrt(r0 / 0.003);
  float s = v * (t + (0.7 * sin(om * t + 6.2832 * a.y) + 0.0926 * sin(2.7 * om * t + 6.2832 * b.x)) / om);      // never runs backwards
  float dist = mod(y + s + a.y * 37.0, Lc), dh = dist > 0.5 * Lc ? dist - Lc : dist;                              // metres above the head (cyclic), signed
  float lod = 1.0 - smoothstep(0.35, 1.0, px / r);
  if (lod > 0.0) {
    float t0 = th; vec2 q = vec2(dx, dh) / r; float up = q.y > 0.0 ? 0.5 : 1.0; q.y *= up;                       // an egg, blunt end down
    cap(q, r, 0.55 * lod, th, g); if (th > t0) g.y *= up;
    float u = dist / (0.55 * Lc);
    if (u < 1.0) {
      float film = 1.0 - smoothstep(0.0, (5.0 + 8.0 * a.x) * r, dist);                                           // a thread of water a few centimetres long...
      float wf = r * 0.36 * film * mix(1.0, 0.25 + 1.3 * (0.5 + 0.5 * sin(dist / (1.2 * r) + 6.2832 * b.x)), smoothstep(0.15, 0.8, 1.0 - film));      // ...necking as it thins
      if (abs(dx) < wf) { float m = 1.0 - dx * dx / (wf * wf), tt = 0.2 * wf * m * lod; if (tt > th) { th = tt; g = vec2(-0.32 * lod * dx / wf, 0.0); } }
      float cy = 2.1 * r, yi = floor(y / cy); vec3 hb = hash3(vec2(ci * 3.0 + 1.0, yi), sd + 5.0);                // ...then a string of beads that dry out
      float rb = r * (0.2 + 0.32 * hb.z) * pow(1.0 - u, 0.7) * step(hb.x, 0.8) * smoothstep(3.0 * r, 9.0 * r, dist);
      if (rb > 1e-5) cap((p - vec2(xc + (hb.x - 0.4) * r * 0.7, (yi + 0.3 + 0.4 * hb.y) * cy)) / rb, rb, 0.5 * lod, th, g);
    }
  }
  float ww = r * 1.1 * (0.7 + 0.8 * vnoise(vec2(y * 260.0, ci), sd + 9.0)), band = 1.0 - smoothstep(0.4 * ww, 1.5 * ww, abs(dx));
  float age = dist / Lc + 0.3 * (vnoise(p * vec2(140.0, 22.0), sd) - 0.5);                                        // old track mists over in patches
  wipe = max(wipe, band * (1.0 - smoothstep(0.2, 0.9, age)));
  fresh = max(fresh, band * (1.0 - smoothstep(0.05, 0.45, age)));
}

// ---- the night outside, by world direction d. R = radius of the lens disc of a far point (rad), soft = extra angular blur
float wrapPi(float a) { return mod(a + 3.14159265, 6.2831853) - 3.14159265; }
float skyline(float az, float soft) {
  float h = 0.0;
  for (int k = 0; k < 2; k++) { float bw = k == 0 ? 0.11 : 0.031, x = az / bw - 0.5, i = floor(x), f = x - i, e = clamp(soft / bw, 0.01, 0.5);
    float h0 = hash3(vec2(i, float(k)), uExtSeed).x, h1 = hash3(vec2(i + 1.0, float(k)), uExtSeed).x;
    if (k == 1) { h0 = h0 > 0.7 ? h0 : 0.0; h1 = h1 > 0.7 ? h1 : 0.0; }
    h = max(h, mix(h0, h1, smoothstep(0.5 - e, 0.5 + e, f)) * (k == 0 ? 0.6 : 1.0)); }
  return uSkyline * (0.15 + 0.85 * h);
}
vec3 sky(vec3 d, float az, float soft) {
  float el = d.y, above = smoothstep(-soft, soft, el - skyline(az, soft));
  vec3 c = mix(uZenith, uHorizon, exp(-max(el, 0.0) * uSkyFall));
  float da = wrapPi(az - uSearch.x) / uSearch.y; da *= da;
  c += uSearchCol * (exp(-da) + 0.3 * exp(-da * 0.06)) * (0.2 + 0.8 * exp(-max(el, 0.0) * uSearch.z));
  if (uFlash > 0.0) { float n = vnoise(vec2(az * 2.6, el * 6.0 + 3.0), 17.0 + uExtSeed), fa = wrapPi(az - uSearch.w); c += uFlashCol * uFlash * (0.2 + 0.8 * n * n) * (0.35 + 0.65 * exp(-fa * fa * 1.5)); }
  vec3 gnd = uHorizon * (uGround * 2.2 * exp(min(el, 0.0) * 9.0)) + c * uGround * 0.5;      // wet ground: a sheen that dies away below the horizon
  return mix(el < 0.0 ? gnd : c * uGround, c, above);
}
vec3 farLights(float az, float el, float R, float e) {            // small lights scattered along the horizon, each drawn as the lens would
  const float cwid = 0.045; float i0 = floor(az / cwid); vec3 c = vec3(0.0);
  for (int k = -1; k <= 1; k++) { float i = i0 + float(k); vec3 h = hash3(vec2(i, 3.0), uExtSeed); if (h.x > uFieldDensity) continue;
    vec3 h2 = hash3(vec2(i, 9.0), uExtSeed); float s = mix(0.0006, 0.0016, h2.y), Re = R + s;
    vec2 dd = vec2(wrapPi(az - (i + 0.2 + 0.6 * h.y) * cwid) * uSqueeze, el - mix(-0.012, 0.8 * uSkyline, h2.x * h2.x)) / Re;
    float ee = clamp(e / Re, 0.05, 1.0);
    c += mix(uSodium, uWhite, step(0.72, h.z)) * ((0.3 + 1.7 * h2.z * h2.z) * uFieldLevel * uSqueeze * s * s / (Re * Re) * (1.0 - smoothstep(1.0 - ee, 1.0 + ee, length(dd)))); }
  return c;
}
vec3 heroLights(vec3 d, float R, float e) {
  vec3 c = vec3(0.0);
  for (int i = 0; i < 6; i++) { if (i >= uNumL) break; float Re = R + uLDir[i].w; vec3 dl = uLDir[i].xyz - d;
    float ee = clamp(e / Re, 0.05, 1.0), r = length(vec2(dot(dl, uCamRight) * uSqueeze, dot(dl, uCamUp))) / Re, en = uSqueeze * uLDir[i].w * uLDir[i].w / (Re * Re);
    c += uLCol[i] * (en * (1.0 - smoothstep(1.0 - ee, 1.0 + ee, r)) * step(0.0, dot(d, uLDir[i].xyz)));
    vec3 dm = vec3(uLDir[i].x, -uLDir[i].y - 0.035, uLDir[i].z) - d;                         // its smeared reflection in the wet ground
    float rr = length(vec2(dot(dm, uCamRight) * uSqueeze / (1.2 * Re), dot(dm, uCamUp) / (3.5 * Re + 0.015)));
    c += uLCol[i] * (en * 0.085 * (1.0 - smoothstep(0.15, 1.0, rr)) * step(0.0, dot(d, uLDir[i].xyz))); }
  return c;
}
vec3 mistLights(vec3 d, float sig) {                               // the same lights seen through condensation: wide soft glows
  vec3 c = vec3(0.0);
  for (int i = 0; i < 6; i++) { if (i >= uNumL) break; vec3 dl = uLDir[i].xyz - d; c += uLCol[i] * (uLDir[i].w * uLDir[i].w / (sig * sig) * exp(-dot(dl, dl) / (sig * sig))); }
  float el = d.y - 0.3 * uSkyline;
  return c + (0.72 * uSodium + 0.28 * uWhite) * (uFieldLevel * uFieldDensity * 0.87 * 4.1e-6 / (0.045 * 2.5066 * sig) * exp(-el * el / (2.0 * sig * sig)));
}

void main() {
  vec2 p = vP + uSeed * vec2(3.71, 1.93); float t = uTime + uSeed * 11.0;
  float px = max(length(dFdx(vP)), length(dFdy(vP)));                // metres of glass per pixel
  // water: a thin sheet sliding down in long ripples, still beads, and running drops at three sizes
  float th = 0.0, wipe = 0.0, fresh = 0.0, scat = 0.0; vec2 g = vec2(0.0);
  runners(p, 0.085, 0.0032, 1.3, 31.0 + uSeed, t, px, th, g, wipe, fresh);
  runners(p + 7.3, 0.041, 0.0022, 0.8, 47.0 + uSeed, t * 0.8, px, th, g, wipe, fresh);
  runners(p + 3.1, 0.019, 0.0014, 0.45, 59.0 + uSeed, t * 0.6, px, th, g, wipe, fresh);
  float halo = 0.0, h0 = 0.0;
  beads(p + 0.0091, 0.0105, 2.0 + uSeed, 0.3 * uBeads, px, fresh, th, g, scat, halo);
  beads(p, 0.0058, 3.0 + uSeed, 0.5 * uBeads, px, max(fresh, 0.8 * halo), th, g, scat, h0);
  beads(p + 0.0031, 0.0029, 5.0 + uSeed, 0.6 * uBeads, px, max(fresh, halo), th, g, scat, h0);
  beads(p + 0.0017, 0.0013, 7.0 + uSeed, 0.5 * uBeads, px, max(max(fresh, wipe), halo), th, g, scat, h0);
  float cover = clamp(th / 1.2e-4, 0.0, 1.0);
  float ys = p.y + 0.3 * t, sheetLod = 1.0 - smoothstep(0.004, 0.02, px);
  float w1 = p.x * 52.0 + 2.4 * sin(ys * 4.3 + 1.0), w2 = p.x * 131.0 - 1.7 * sin(ys * 7.9), w3 = p.x * 19.0 + 3.1 * sin(ys * 2.1 + 2.0);
  vec2 gs = uSheet * sheetLod * vec2(0.035 * cos(w1) + 0.022 * cos(w2) + 0.03 * cos(w3), 0.012 * cos(w1) * cos(ys * 4.3 + 1.0) - 0.009 * cos(w2) * cos(ys * 7.9));
  g += gs * (1.0 - cover);
  // condensation: uneven, thicker low down and near the frame, streaked where water has run; gone where a drop sits or has just passed
  vec2 uv = vP / uSize + 0.5;
  float streak = vnoise(vec2(p.x * 21.0, p.y * 0.9 + 0.02 * t), 11.0 + uSeed) * 0.6 + vnoise(vec2(p.x * 7.0, p.y * 0.45), 13.0 + uSeed) * 0.4;
  float blot = vnoise(p * vec2(3.1, 1.7), 19.0 + uSeed);
  float lane = vnoise(vec2(p.x * 6.0, (p.y + 0.1 * t) * 0.33), 37.0 + uSeed);      // broad lanes where more water runs: what still reads from across a hall
  vec2 lite = uv * uPanes, dEdge = (0.5 - abs(fract(lite) - 0.5)) / uPanes * uSize;      // the pane is glazed in uPanes lites: metres to the nearest bar or frame
  float edge = 1.0 - smoothstep(0.0, 0.07, min(dEdge.x, dEdge.y)), own = hash3(floor(lite), 41.0 + uSeed).x;      // grime gathers along the bars; every lite has aged its own way
  float far = smoothstep(0.003, 0.012, px);                                               // 0 close up, 1 from across a hall
  float mist = uFog * (0.1 + 1.5 * streak * (0.25 + blot) + 0.4 * (1.0 - uv.y) * blot + 0.7 * edge) * (0.7 + 0.6 * hash3(vec2(uSeed, 5.0), 1.0).x) * (0.75 + 0.5 * own) + 0.5 * scat;
  mist *= mix(1.45, 0.2, smoothstep(0.3, 0.7, lane)) * (1.0 - 0.95 * wipe) * (1.0 - cover);
  mist = clamp(mist * mix(1.0, 0.35 + 1.3 * vnoise(vec2(p.x * 9.0, (p.y + 0.5 * t) * 2.0), 43.0 + uSeed), far), 0.0, 1.0);      // from afar: the sheet of water seen as slow curtains moving down
  // this pixel's ray, and the ray the same pixel would have through the centre of the lens (so far lights draw as clean lens discs)
  vec3 dA = normalize(vW - cameraPosition);
  vec3 chief = normalize(dA * (uFocus / max(dot(dA, uCamFwd), 1e-3)) + uApOff);
  vec3 dl = vec3(dot(chief, uT), dot(chief, uB), dot(chief, uN));
  vec2 sl = dl.xy / max(-dl.z, 0.05), sr = sl + uRefr * g;         // slopes in the pane's frame, bent by the water
  vec3 dr = normalize(vec3(sr, -1.0)), D = normalize(uT * dr.x + uB * dr.y + uN * dr.z), D0 = normalize(uT * sl.x + uB * sl.y - uN);
  float fw = max(length(dFdx(sr)), length(dFdy(sr)));             // how far the view swings across one pixel (large inside a small drop)
  float R = sqrt(uBokeh * uBokeh + 0.25 * fw * fw) + 0.07 * mist * mist, e = max(1.5 * uPixAng, 0.6 * fw) + 0.9 * mist * R;      // behind mist a light swells and loses its edge
  float az = atan(D.x, -D.z);
  vec3 clear = sky(D, az, R + 0.004 + 0.08 * mist) + farLights(az, D.y, R, e) + heroLights(D, R, e);
  float slope = length(g) * uRefr;
  clear *= 1.0 - 0.85 * smoothstep(0.55, 1.15, slope) * cover;      // the steep rim of a drop turns the view aside: it goes dark
  // wet, old glass is not optically flat: what shines through it is mottled (seen in the out-of-focus discs of far lights)
  clear *= 1.0 + (1.0 - cover) * (1.0 - far) * (0.22 * (vnoise(p * 420.0, 61.0 + uSeed) - 0.5) + 0.2 * (vnoise(p * vec2(95.0, 60.0) + vec2(0.0, 0.4 * t), 63.0 + uSeed) - 0.5));
  const float SIG = 0.16;
  vec3 misted = sky(D0, atan(D0.x, -D0.z), SIG) + mistLights(D0, SIG);
  vec3 c = mix(clear, misted, 0.9 * smoothstep(0.25, 1.0, mist));
  // old glass: dried runs and grime towards the frame
  float dirt = uDirt * (0.55 * vnoise(vec2(p.x * 37.0, p.y * 1.3), 23.0 + uSeed) * vnoise(p * 2.3, 29.0 + uSeed) + 0.5 * edge);
  c *= uTint * (1.0 - 0.6 * dirt);
  // glint of a lamp on the water (in the room: reflected off the curved surface; outside: gathered by each drop like a lens)
  vec3 Lg = vec3(dot(uGlintDir, uT), dot(uGlintDir, uB), dot(uGlintDir, uN)), nrm = normalize(vec3(-g * 1.6, 1.0)), Vl = -vec3(dot(dA, uT), dot(dA, uB), dot(dA, uN));
  float gl = Lg.z > 0.0 ? pow(max(dot(nrm, normalize(Lg + Vl)), 0.0), 260.0) * (0.25 + cover + 0.3 * mist) : pow(max(dot(dr, Lg), 0.0), 500.0) * (0.3 + cover);
  c += uGlintCol * gl * (1.0 - 0.7 * mist);
  // the same lamp on the mist: misted glass is a diffuser, it glows when lit (from behind most of all, looking up the beam)
  float lobe = Lg.z > 0.0 ? 0.35 * Lg.z : -Lg.z * (0.4 + 2.4 * pow(max(dot(normalize(vec3(sl, -1.0)), Lg), 0.0), 6.0));
  c += uGlintCol * (uMistGlow * lobe * (mix(mist, 1.25 * smoothstep(0.12, 0.95, mist), far) + 0.12 * cover + 0.04) * (1.0 + 7.0 * gs.x) * (1.0 - 0.5 * dirt));
  if (far > 0.0) {                                                                        // and drops too small to see, each catching the lamp for an instant
    vec2 sc = floor(p / 0.016); vec3 hs = hash3(sc, 51.0 + uSeed + floor(t * 5.0 + 7.0 * hash3(sc, 53.0).x));
    c += uGlintCol * (uMistGlow * abs(Lg.z) * 30.0 * far * step(0.9975 - 0.002 * uRain * (1.0 - lane), hs.x) * hs.y * hs.y * (1.0 - 0.6 * dirt));
  }
  c += uRoom * (0.04 + 0.96 * pow(1.0 - max(Vl.z, 0.0), 5.0)) + uRoom * 0.5 * mist;
  gl_FragColor = vec4(max(c, 0.0), 0.0);      // alpha 0: a pure emitter, not a surface for ambient occlusion to darken
}`;

export function createRainGlass(opts = {}) {
  const o = Object.assign({ width: 0.9, height: 6, seed: 1, rain: 0.7, sheet: 0.5, fog: 0.6, beads: 0.7, refraction: 0.55, tint: [0.92, 0.97, 1.0], dirt: 0.5, room: [0, 0, 0], extSeed: 4,
    lights: [], searchlight: null, lightning: null, glint: null, panes: [1, 1] }, opts);
  const sky = Object.assign({ zenith: [0.004, 0.007, 0.016], horizon: [0.05, 0.062, 0.095], falloff: 5, skyline: 0.05, ground: 0.12 }, opts.sky);
  const field = Object.assign({ density: 0.55, level: 420, sodium: [1.0, 0.5, 0.13], white: [0.72, 0.85, 1.0] }, opts.field);
  const sl = o.searchlight && Object.assign({ color: [0.05, 0.065, 0.1], period: 24, sweep: 0.9, azimuth: 0, width: 0.09, falloff: 2.5, phase: 0 }, o.searchlight);
  const lt = o.lightning && Object.assign({ times: [], intensity: 5, color: [0.75, 0.85, 1.0], azimuth: 0.4, seed: 0 }, o.lightning);
  const LD = new Float32Array(24), LC = new Float32Array(18), nL = Math.min(o.lights.length, 6);
  o.lights.slice(0, 6).forEach((l, i) => { const d = l.dir ? vec(l.dir).clone().normalize() : new THREE.Vector3(Math.sin(l.az || 0) * Math.cos(l.el || 0), Math.sin(l.el || 0), -Math.cos(l.az || 0) * Math.cos(l.el || 0));
    LD.set([d.x, d.y, d.z, l.size ?? 0.0015], i * 4); const c = col(l.color ?? [600, 300, 80]); LC.set([c.r, c.g, c.b], i * 3); });
  const V3 = (a, d) => ({ value: vec(a, d).clone() }), C3 = (c, d) => { const k = col(c ?? d); return { value: new THREE.Vector3(k.r, k.g, k.b) }; };
  const uniforms = { uTime: { value: 0 }, uSeed: { value: o.seed }, uRain: { value: o.rain }, uSheet: { value: o.sheet }, uMistGlow: { value: (o.glint && o.glint.glow) ?? 0.03 }, uFog: { value: o.fog }, uBeads: { value: o.beads }, uRefr: { value: o.refraction }, uDirt: { value: o.dirt }, uExtSeed: { value: o.extSeed },
    uSize: { value: new THREE.Vector2(o.width, o.height) }, uPanes: { value: new THREE.Vector2(o.panes[0], o.panes[1]) }, uBokeh: { value: 0 }, uSqueeze: { value: 1 }, uFocus: { value: 1e6 }, uPixAng: { value: 0.001 }, uFlash: { value: 0 },
    uSkyFall: { value: sky.falloff }, uSkyline: { value: sky.skyline }, uGround: { value: sky.ground }, uZenith: C3(sky.zenith), uHorizon: C3(sky.horizon),
    uFieldDensity: { value: field.density }, uFieldLevel: { value: field.level }, uSodium: C3(field.sodium), uWhite: C3(field.white),
    uFlashCol: C3(lt ? lt.color : [0, 0, 0]), uSearchCol: C3(sl ? sl.color : [0, 0, 0]), uSearch: { value: new THREE.Vector4(0, sl ? sl.width : 0.1, sl ? sl.falloff : 2, lt ? lt.azimuth : 0) },
    uGlintDir: V3(o.glint ? vec(o.glint.dir).clone().normalize() : null, [0, 1, 0]), uGlintCol: C3(o.glint ? o.glint.color : [0, 0, 0]), uTint: C3(o.tint), uRoom: C3(o.room),
    uT: V3(null, [1, 0, 0]), uB: V3(null, [0, 1, 0]), uN: V3(null, [0, 0, 1]), uCamRight: V3(null, [1, 0, 0]), uCamUp: V3(null, [0, 1, 0]), uCamFwd: V3(null, [0, 0, -1]), uApOff: V3(null, [0, 0, 0]),
    uLDir: { value: LD }, uLCol: { value: LC }, uNumL: { value: nL } };
  const material = new THREE.ShaderMaterial({ uniforms, vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(o.width, o.height), material); mesh.name = 'rainGlass'; let ctx = null;
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const li = lensInfo(ctx, camera, renderer), U = uniforms, m = mesh.matrixWorld, cw = camera.matrixWorld;
    U.uT.value.setFromMatrixColumn(m, 0).normalize(); U.uB.value.setFromMatrixColumn(m, 1).normalize(); U.uN.value.setFromMatrixColumn(m, 2).normalize();
    U.uCamRight.value.setFromMatrixColumn(cw, 0); U.uCamUp.value.setFromMatrixColumn(cw, 1); U.uCamFwd.value.setFromMatrixColumn(cw, 2).negate();
    U.uApOff.value.copy(U.uCamRight.value).multiplyScalar(-li.shx * li.F / li.P0).addScaledVector(U.uCamUp.value, -li.shy * li.F / li.P5);      // lens centre -> this sub-frame's aperture point
    U.uBokeh.value = li.R / li.F; U.uSqueeze.value = li.sq; U.uFocus.value = li.F; U.uPixAng.value = 1 / li.px;
  };
  return { mesh, material, uniforms,
    update(t, c) { uniforms.uTime.value = t; ctx = c || ctx; if (sl) uniforms.uSearch.value.x = sl.azimuth + sl.sweep * Math.sin(2 * Math.PI * t / sl.period + sl.phase); if (lt) uniforms.uFlash.value = lightningLevel(t, lt); } };
}

// ------------------------------------------------------------------------------------------------ 3. falling rain and its splashes
const RAIN_COMMON = /* glsl */`
uniform float uTime, uSpeed, uGust, uGroundY;
uniform vec3 uVol, uCenter, uWind;
attribute vec4 aSeed;
float dropBig() { return aSeed.w * aSeed.w; }                             // many small drops, a few large; the large fall faster and shine more
float dropSpeed() { return uSpeed * mix(0.62, 1.08, sqrt(aSeed.w)); }
vec3 gustOff(float t, out vec3 gv) {      // the wind breathes. Displacement and its rate, both closed forms; whole cycles across the volume so it wraps
  float a = 0.9 * t + 6.2832 * (aSeed.x + aSeed.z), b = 0.37 * t + 6.2832 * (aSeed.z - aSeed.x);
  gv = uGust * vec3(0.6 * cos(a) + cos(b), 0.0, 0.7 * sin(b) + 0.4 * cos(a + 1.3));
  return uGust * vec3(0.6 * sin(a) / 0.9 + sin(b) / 0.37, 0.0, -0.7 * cos(b) / 0.37 + 0.4 * sin(a + 1.3) / 0.9);
}`;
const RAIN_VERT = /* glsl */`
#include <packing>
${ATMOS_LIGHTS_GLSL}
${RAIN_COMMON}
uniform float uDt, uGain, uDiam, uPx, uFocus, uMinPx, uMaxPx, uSqueeze, uFlicker;
uniform vec3 uPhase, uColor; uniform vec2 uViewport, uShear, uCoc;
varying vec4 vLine; varying vec3 vCol; varying float vY;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vLine = vec4(0.0, 0.0, 1.0, 1.0); vCol = vec3(0.0); vY = 1.0;
  float sp = dropSpeed(); vec3 gv, go = gustOff(uTime, gv), v0 = vec3(uWind.x, -sp, uWind.z), vel = v0 + gv;
  vec3 rel = fract(aSeed.xyz + fract(v0 / uVol * uTime) + (go - uCenter) / uVol + 0.5) - 0.5;      // the copy of this drop nearest the camera's box
  vec3 mid = uCenter + rel * uVol, A = mid + vel * (0.5 * uDt), B = mid - vel * (0.5 * uDt);      // where it is during this sub-frame's slice of the shutter
  if (A.y < uGroundY && B.y < uGroundY) return;
  mat4 vp = projectionMatrix * viewMatrix; vec4 ca = vp * vec4(A, 1.0), cb = vp * vec4(B, 1.0);
  float z = 0.5 * (ca.w + cb.w); if (min(ca.w, cb.w) < 0.15) return;
  vec3 lit = atmosLight(mid, normalize(mid - cameraPosition), uPhase); float lmax = max(lit.r, max(lit.g, lit.b)); if (lmax <= 0.0) return;
  vec3 ed = 1.0 - smoothstep(0.36, 0.5, abs(rel));
  float k = 1.0 - uFocus / z, c = sqrt(uCoc.y * uCoc.y * k * k + uMinPx * uMinPx);
  vec2 hv = 0.5 * uViewport, sa = (ca.xy / ca.w + uShear * k) * hv, sb = (cb.xy / cb.w + uShear * k) * hv;
  sa.x *= uSqueeze; sb.x *= uSqueeze;                                // stretch x so the lens disc is a circle of radius c
  vec2 d = sb - sa; float L = length(d); vec2 dir = L > 1e-4 ? d / L : vec2(0.0, 1.0);
  float dia = uDiam * mix(0.45, 1.8, dropBig()), rp = 0.5 * dia * uPx / z;
  float flick = 1.0 + uFlicker * sin(uTime * (150.0 + 400.0 * fract(aSeed.w * 13.7)) + aSeed.x * 60.0);      // a falling drop wobbles: beads of light along the streak
  float amp = uGain * rp * rp * flick * ed.x * ed.z * uSqueeze / (max(L, 0.05) * 3.14159 * c * c) * (1.0 - smoothstep(0.6 * uMaxPx, uMaxPx, c));
  if (amp * lmax * min(L, 2.0 * c) < 1e-4) return;
  float s = mix(-c, L + c, position.y * 0.5 + 0.5), u = position.x * c;
  vec2 q = sa + dir * s + vec2(dir.y, -dir.x) * u; q.x /= uSqueeze;
  vLine = vec4(s, u, L, c); vCol = uColor * lit * amp; vY = mix(A.y, B.y, clamp(s / max(L, 1e-4), 0.0, 1.0)) - uGroundY;
  gl_Position = vec4(q / hv, ca.z / ca.w, 1.0);
}`;
const RAIN_FRAG = /* glsl */`
varying vec4 vLine; varying vec3 vCol; varying float vY;
void main() {      // a moving point seen through the lens: the stretch of its path that lies inside the disc centred on this pixel
  if (vY < 0.0) discard;
  float h = sqrt(max(vLine.w * vLine.w - vLine.y * vLine.y, 0.0));
  gl_FragColor = vec4(vCol * max(min(vLine.x + h, vLine.z) - max(vLine.x - h, 0.0), 0.0), 1.0);
}`;
const SPLASH_VERT = /* glsl */`
#include <packing>
${ATMOS_LIGHTS_GLSL}
${RAIN_COMMON}
uniform float uRingLife, uCrownLife, uRingSize, uGain;
uniform vec3 uPhase, uColor; uniform vec2 uCrownSize;
varying vec2 vQ; varying vec3 vLc, vLd, vW; varying vec4 vInfo;
void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vQ = vec2(0.0); vLc = vec3(0.0); vLd = vec3(0.0, 1.0, 0.0); vW = vec3(0.0); vInfo = vec4(0.0);
  float sp = dropSpeed(), T = uVol.y / sp, kind = position.z;
  float age = T * fract((uTime * sp + uGroundY) / uVol.y - aSeed.y);      // seconds since this drop last reached the ground
  if (age > (kind < 0.5 ? uRingLife : uCrownLife)) return;
  float th = uTime - age; vec3 gv, go = gustOff(th, gv);
  vec2 rel = fract(aSeed.xz + fract(uWind.xz / uVol.xz * th) + (go.xz - uCenter.xz) / uVol.xz + 0.5) - 0.5;
  vec3 hit = vec3(uCenter.x + rel.x * uVol.x, uGroundY, uCenter.z + rel.y * uVol.z);
  vec2 ed = 1.0 - smoothstep(0.36, 0.5, abs(rel));
  vec3 V = normalize(hit - cameraPosition), ld; vec3 lit = atmosLightDir(hit + vec3(0.0, 0.03, 0.0), V, kind < 0.5 ? vec3(1.0, 0.0, 0.0) : uPhase, ld);
  if (max(lit.r, max(lit.g, lit.b)) <= 0.0) return;
  float big = mix(0.55, 1.5, dropBig()); vec3 wp;
  if (kind < 0.5) wp = hit + vec3(position.x, 0.0, position.y) * (uRingSize * big * 1.15) + vec3(0.0, 0.004, 0.0);
  else { vec3 rgt = normalize(vec3(viewMatrix[0][0], 0.0, viewMatrix[2][0])); wp = hit + rgt * (position.x * uCrownSize.x * big) + vec3(0.0, (position.y * 0.5 + 0.5) * uCrownSize.y * big, 0.0); }
  vQ = position.xy; vLc = uColor * lit * (uGain * ed.x * ed.y); vLd = normalize(ld); vW = wp; vInfo = vec4(age, kind, big, aSeed.w * 977.0 + aSeed.x * 131.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}`;
const SPLASH_FRAG = /* glsl */`
uniform float uRingLife, uCrownLife, uRingGain, uCrownGain, uRingSize; uniform vec2 uCrownSize;
varying vec2 vQ; varying vec3 vLc, vLd, vW; varying vec4 vInfo;
uvec3 pcg3(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }
vec3 hash3(vec2 c, float s) { return vec3(pcg3(uvec3(ivec3(int(c.x), int(c.y), int(s))))) * (1.0 / 4294967296.0); }
void main() {
  float age = vInfo.x, f = 0.0;
  if (vInfo.y < 0.5) {                               // ring: a ripple spreading on the wet ground, seen as the glint its slopes throw
    float a = age / uRingLife, rr = length(vQ) * 1.15, r0 = sqrt(a), w = 0.06 + 0.1 * a;
    float x1 = (rr - r0) / w, x2 = (rr - 0.55 * r0) / (0.8 * w), c1 = exp(-x1 * x1), c2 = 0.6 * exp(-x2 * x2), fade = 1.0 - a;
    float slope = -(2.0 * x1 * c1 / w + 2.0 * x2 * c2 / (0.8 * w)) * fade * fade * 0.09;      // a steep rim at first (it glints from almost anywhere), soon a gentle swell
    vec2 rd = vQ / max(length(vQ), 1e-4); vec3 n = normalize(vec3(-slope * rd.x, 1.0, -slope * rd.y)), V = normalize(cameraPosition - vW);
    vec3 H = normalize(vLd + V); vec2 hd = H.xz / max(length(H.xz), 1e-4);
    float spec = pow(max(dot(n, H), 0.0), 48.0), fr = 0.04 + 0.96 * pow(1.0 - max(V.y, 0.0), 5.0), arc = dot(rd, hd); arc = 0.3 + 0.7 * arc * arc;
    f = uRingGain * (c1 + c2) * fade * fr * (0.035 * arc + 0.5 * spec);      // the crest catches the light, most on the sides facing it; a true glint where the angles agree
  } else {                                           // crown: a few droplets thrown up, and the jet that follows
    vec2 m = vec2(vQ.x * uCrownSize.x, (vQ.y * 0.5 + 0.5) * uCrownSize.y) * vInfo.z; float pxm = max(length(dFdx(m)), length(dFdy(m)));
    for (int j = 0; j < 6; j++) { vec3 h = hash3(vec2(float(j), vInfo.w), 3.0); vec2 c = vec2((h.x - 0.5) * 0.36 * age, (0.45 + 0.75 * h.y) * age - 4.9 * age * age) * vInfo.z;
      if (c.y < 0.0) continue; float rd = 0.0007 + 0.0009 * h.z, re = max(rd, 0.75 * pxm), d = length(m - c) / re; f += rd * rd / (re * re) * max(1.0 - d * d, 0.0); }
    float tj = age / 0.13; if (tj < 1.0) { float hj = 0.028 * vInfo.z * sin(3.14159 * tj), wj = max(0.0009, 0.7 * pxm); f += 0.0009 / wj * max(1.0 - abs(m.x) / wj, 0.0) * step(m.y, hj) * 0.7; }
    f *= uCrownGain * 0.5;
  }
  gl_FragColor = vec4(vLc * f, 1.0);
}`;

const RAIN_GAIN = 3;      // a 2 mm drop crossing a 1/48 s exposure is too faint to see at the film's light levels: intensity 1 is this much brighter
export function createRain(opts = {}) {
  const o = Object.assign({ count: 40000, volume: [26, 14, 26], ahead: 8, speed: 9, wind: [1.1, 0, 0.4], gust: 0.45, diameter: 0.0022, intensity: 1, color: 0xffffff, forward: 0.72, ambient: 0x000000,
    flicker: 0.3, minPixels: 0.6, maxDisc: 0.22, splashes: 12000, ringSize: 0.07, ringLife: 0.5, ringGain: 1, crownSize: [0.05, 0.07], crownLife: 0.24, crownGain: 1, groundY: 0, seed: 11, lights: [] }, opts);
  const rand = mulberry(o.seed), n = o.count, seeds = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) seeds[i] = rand();
  const rig = createLightRig(); rig.uniforms.uAmbient.value.copy(col(o.ambient)); for (const l of o.lights) rig.add(l);
  const vol = vec(o.volume).clone(), common = { ...rig.uniforms, uTime: { value: 0 }, uSpeed: { value: o.speed }, uGust: { value: o.gust }, uGroundY: { value: o.groundY }, uVol: { value: vol }, uCenter: { value: new THREE.Vector3() },
    uWind: { value: vec(o.wind).clone() }, uColor: { value: col(o.color) }, uPhase: { value: new THREE.Vector3(0.1, 0.9, o.forward) } };
  const U = { ...common, ...LENS_UNIFORMS(), uDt: { value: 1 / 48 }, uGain: { value: o.intensity * RAIN_GAIN }, uDiam: { value: o.diameter }, uMinPx: { value: o.minPixels }, uMaxPx: { value: 160 }, uFlicker: { value: o.flicker } };
  const US = { ...common, uGain: { value: o.intensity }, uRingLife: { value: o.ringLife }, uCrownLife: { value: o.crownLife }, uRingSize: { value: o.ringSize }, uRingGain: { value: o.ringGain }, uCrownGain: { value: o.crownGain },
    uCrownSize: { value: new THREE.Vector2(o.crownSize[0], o.crownSize[1]) } };
  const streaks = new THREE.Mesh(quadGeometry(n, { aSeed: new THREE.InstancedBufferAttribute(seeds, 4) }), new THREE.ShaderMaterial({ uniforms: U, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, side: THREE.DoubleSide, ...ADD }));
  const sg = new THREE.InstancedBufferGeometry(), ns = Math.min(o.splashes, n);      // ring quad (z = 0) and crown quad (z = 1) per splash, same seeds as the streaks so each splash is a streak arriving
  sg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0, -1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1], 3)); sg.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  sg.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds.subarray(0, ns * 4), 4)); sg.instanceCount = ns;
  const splashes = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: US, vertexShader: SPLASH_VERT, fragmentShader: SPLASH_FRAG, side: THREE.DoubleSide, ...ADD }));
  const mesh = new THREE.Group(); mesh.name = 'rain'; mesh.add(streaks, splashes); streaks.frustumCulled = splashes.frustumCulled = false; let ctx = null;
  const centre = camera => { const e = camera.matrixWorld.elements; _a.set(-e[8], 0, -e[10]); if (_a.lengthSq() > 1e-6) _a.normalize(); common.uCenter.value.setFromMatrixPosition(camera.matrixWorld).addScaledVector(_a, o.ahead); };
  streaks.onBeforeRender = (renderer, scene, camera) => { rig.refresh(); centre(camera); const li = lensInfo(ctx, camera, renderer); setLens(U, li); U.uMaxPx.value = o.maxDisc * li.h;
    // Each sub-frame draws the stretch of path the drop covers in its slice of the shutter, widened to a few slices that overlap: the Engine's shutter
    // times run in order while its pixel jitter is a Halton sequence, and at some distances the two beat and would leave the streak as a row of dots.
    U.uDt.value = li.subDt * Math.min(8, Math.max(1, li.spp / 8)); };
  splashes.onBeforeRender = (renderer, scene, camera) => { rig.refresh(); centre(camera); };
  return { mesh, streaks, splashes, uniforms: U, splashUniforms: US, rig, update(t, c) { common.uTime.value = t; ctx = c || ctx; }, addLight(light, lo) { rig.add(light, lo); return this; } };
}
