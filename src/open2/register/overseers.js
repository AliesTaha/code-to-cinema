// overseers.js (v11 r3 open2, `register`). THE OVERSEERS on the gallery of ring 27: the film's own black unit (the X Bot dressed by src/char/androidlook.js
// applyOverseerLook: a gloss black shell, one red bar across its visor), five of them, standing still at the gallery's outer rail (map.js REGISTER.gallery.overseers).
//   A  THE ONE IT LETS PASS: the lens is abreast of its head at frame 41.5 (0.45 m), hops back, and hangs 1.1 to 1.45 m before it from 46 to 52. It faces OUT, at the
//      lens. It does not move. The hot segment of its red bar slides ONCE after the lens (44 to 50). Its wet black shell holds what stands round it: a cube capture made
//      at its head, once, from the built scene: the city behind the lens in the middle of its helmet and, bent round its rim, the whole Register: the lit band, the names,
//      the pins (the tower fills everything behind it).
//   B  1.7 m to the left of the lens's line (it comes into the lower left at 54). It faces out.   E  far to the left.
//   C, D  far along the gallery to the right: they WATCH THE CUTTER (they are turned to the work): their bars are the two red pins of frame 0.
// They stand in the tower's own moon shadow: the moon is taken off them (three's directional light has no map there before frame 54: bible B.1.5), so that no cold
// rim is laid over a black head from behind. NO LAMP IS OVER OR BEHIND A HEAD: register.js prints the table (regcheck: heads).
//   createOverseers({ rig, R, group }) -> { list, tris, calls, update(ts, ctx, f), capture(renderer, scene, pose49), at(name, f) }
import * as THREE from 'three';
import { arcToO2, arcFrame, plateToO2, O2_ORIGIN } from '../map.js';

const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const BEADS = /* glsl */`
{ const float RC = 0.0095; vec3 rg = vAndP / RC, ri = floor(rg - 0.5), rbest = vec3(0.0); float rr = 0.0, rq = 2.0; vec3 rn0 = normalize(vAndN);
  for (int k = 0; k < 8; k++) { vec3 cell = ri + vec3(float(k & 1), float((k >> 1) & 1), float((k >> 2) & 1)); vec3 h = fract(sin(vec3(dot(cell, vec3(127.1, 311.7, 74.7)), dot(cell, vec3(269.5, 183.3, 246.1)), dot(cell, vec3(113.5, 271.9, 124.6)))) * 43758.5453);
    float r = (0.0011 + 0.0026 * h.x * h.x) * step(0.52, h.y); vec3 d = vAndP - (cell + 0.25 + 0.5 * h.zxy) * RC; d -= rn0 * dot(d, rn0) * 0.85; float q = length(d) / max(r, 1e-6); if (q < rq) { rq = q; rbest = d; rr = r; } }
  if (rq < 1.0 && rr > 0.0) { vec3 dPx = dFdx(vAndP), dPy = dFdy(vAndP), dVx = dFdx(vViewPosition), dVy = dFdy(vViewPosition); float a11 = dot(dPx, dPx), a12 = dot(dPx, dPy), a22 = dot(dPy, dPy), b1 = dot(dPx, rbest), b2 = dot(dPy, rbest), det = a11 * a22 - a12 * a12;
    if (det > 1e-24) { vec2 ab = vec2(a22 * b1 - a12 * b2, a11 * b2 - a12 * b1) / det; vec3 tv = -(dVx * ab.x + dVy * ab.y); float tl = length(tv); if (tl > 1e-9) { float edge = smoothstep(1.0, 0.82, rq), tip = rq * 0.92;
        vec3 nb = normalize(normal * sqrt(max(1.0 - tip * tip, 0.02)) + tv / tl * tip); normal = normalize(mix(normal, nb, edge));
        #ifdef USE_CLEARCOAT
          clearcoatNormal = normal;
        #endif
        andCoat = mix(andCoat, 1.0, edge); andCoatR = mix(andCoatR, 0.0, edge); roughnessFactor = mix(roughnessFactor, 0.08, edge); diffuseColor.rgb *= 1.0 - 0.5 * smoothstep(0.75, 1.0, rq) * edge; } } } }
`;
/** where the hot segment of A's bar is, -1 (its right) .. 1 (its left): it slides once after the lens, 44 to 50, and stays */
export const barOfA = f => -0.62 * sm((f - 44) / 3.2) + 0.20 * sm((f - 47.5) / 3.5);

/** Where each stands (arc from the hero azimuth): the map's, but D: at the map's 16.5 m its head is behind the tower's limb for the lens of frame 0 (a thing 3.85 m
 *  off the wall is seen past the limb only to 15.6 m of arc): it stands at 15.0 (DECISIONS.md 12). */
export const standsAt = o => (o.name === 'D' ? 15.0 : o.s);
export async function createOverseers({ rig, R, group, K = {} }) { const G = { ...R.gallery, overseers: R.gallery.overseers.map(o => ({ ...o, s: K.mapD && o.name === 'D' ? o.s : standsAt(o) })) }, F = rig.F, out = { list: {}, tris: 0, calls: 0, ok: false, cube: null };
  let pose, lookMod, rig0; out.regMoon = { value: K.unitMoon ? 1 : 0 };
  try { pose = await import('/assets/characters/pose.js'); lookMod = await import('../../char/androidlook.js');
    rig0 = F && F.actors && F.actors.overseer ? F.actors.overseer.rig : null; if (!rig0) { rig0 = await pose.loadAndroid('/assets/characters/Xbot.glb'); lookMod.bakeAndroidGeometry(rig0.root); }
  } catch (e) { console.warn('[open2] register: the film\'s unit could not be loaded (' + e.message + '): the overseers are left out'); return out; }
  const H = plateToO2([0.05, 0.0, 0.0]);
  for (const o of G.overseers) { const r = await pose.cloneAndroid(rig0), hero = o.name === 'A' || o.name === 'B', watch = o.name === 'C' || o.name === 'D';
    const look = lookMod.applyOverseerLook(r.root, { seed: 41 + o.name.charCodeAt(0), serial: 'REG-27', unit: '00' + (17 + o.name.charCodeAt(0) - 65), smooth: hero ? 1 : 0, screen: false, ...(K.look || {}) });
    const p = arcToO2(o.s, G.y, o.w), fr = arcFrame(o.s); let yaw = Math.atan2(fr.n[0], fr.n[2]);
    if (watch) yaw = Math.atan2(H[0] - p[0], H[2] - p[2]);      // turned to the work
    r.root.position.set(p[0], p[1], p[2]); r.root.rotation.set(0, yaw, 0); r.root.name = 'open2-register-overseer-' + o.name;
    // standing square, hands at its sides, the head level: a thing that waits
    // (A stands square, a thing that waits; the others each a little their own way: nobody is a copy)
    const P = { A: { lean: 0.5, hunch: 0.02, look: [0, 1.62, 6], footSpread: 0.10, toeOut: 5 }, B: { lean: 1.0, hunch: 0.05, twist: 5, look: [1.1, 1.58, 6], footSpread: 0.12, toeOut: 9, armSwingL: 3 },
      C: { lean: 3.0, hunch: 0.12, look: [0.2, 1.52, 6], footSpread: 0.11, toeOut: 7, side: 1.5 }, D: { lean: 1.5, hunch: 0.06, twist: -4, look: [-0.5, 1.56, 6], footSpread: 0.09, toeOut: 6 }, E: { lean: 0.8, hunch: 0.04, look: [-0.9, 1.60, 6], footSpread: 0.13, toeOut: 8 } }[o.name] || {};
    r.apply(pose.standingPose(P));
    r.root.traverse(x => { if (x.isMesh) { x.frustumCulled = false; x.castShadow = true; x.receiveShadow = true; out.tris += (x.geometry.index ? x.geometry.index.count : x.geometry.attributes.position.count) / 3; out.calls++; } });
    look.set({ eyeOpen: 1, brightness: K.bar ?? 14, eyeLook: [0, 0], finish: K.finish || [-0.22, 1.7, -0.13] });      // (a shell that is wet: all gloss)      // (the flight is exposed three stops under the hall: the bar is as bright in the picture as it is there)
    // the moon is taken off it (it stands in the tower's shadow): the directional light's share of the shell's light is multiplied by regMoon (0)
    const mats = new Set(); r.root.traverse(x => { if (x.isMesh) for (const m of Array.isArray(x.material) ? x.material : [x.material]) mats.add(m); });
    for (const m of mats) { const prev = m.onBeforeCompile, key = m.customProgramCacheKey ? m.customProgramCacheKey.bind(m) : () => '';
      m.onBeforeCompile = (shader, renderer) => { if (prev) prev.call(m, shader, renderer); shader.uniforms.regMoon = out.regMoon;
        const chunk = THREE.ShaderChunk.lights_fragment_begin, needle = 'getDirectionalLightInfo( directionalLight, directLight );';
        if (chunk.includes(needle) && shader.fragmentShader.includes('#include <lights_fragment_begin>')) shader.fragmentShader = 'uniform float regMoon;\n' + shader.fragmentShader.replace('#include <lights_fragment_begin>', chunk.split(needle).join(needle + ' directLight.color *= regMoon;'));
        // RAIN ON THE SHELL: beads that cling to the lacquer (cells of 7 mm in the body's own space, so they stay where they are on it), each a small dome that mirrors everything round it
        if (hero && m.name === 'android_shell' && !K.noBeads && shader.fragmentShader.includes('#include <emissivemap_fragment>') && /vAndP/.test(shader.fragmentShader)) shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', BEADS + '\n#include <emissivemap_fragment>'); };
      m.customProgramCacheKey = () => key() + ':regmoon'; m.needsUpdate = true; }
    group.add(r.root); out.list[o.name] = { o, rig: r, look, mats: [...mats], head: arcToO2(o.s, G.headY, o.w), yaw }; }
  out.ok = true;
  // ---- the cube capture at A's head: what its shell holds
  const SIZE = K.cube || 512, rt = new THREE.WebGLCubeRenderTarget(SIZE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }), cubeCam = new THREE.CubeCamera(0.25, 2800, rt);
  rt.texture.name = 'open2-register-overseer-cube'; out.cube = rt; out.cubeSize = SIZE; let done = false;
  /** made once, at the first frame of the flight this page renders, with this system posed as at frame 49 and everything that flies or sparks put out for the instant */
  out.capture = (renderer, scene, hide = []) => { if (done || K.noCube) return false; done = true; const A = out.list.A; if (!A) return false;
    const was = [], put = (x, v) => { if (x) { was.push([x, x.visible]); x.visible = v; } }; for (const n in out.list) put(out.list[n].rig.root, false); for (const x of hide) put(x, false);
    // (only the place itself is in the capture: the film shows a place when its first sub-frame is posed, which is after this; whatever else the scene holds is put out for the instant)
    for (const x of scene.children) if (x !== rig.group && !x.isLight) put(x, false); put(rig.group, true);
    const bg = scene.background, rtWas = renderer.getRenderTarget(), xr = renderer.xr.enabled, sa = renderer.shadowMap.autoUpdate;
    try { cubeCam.position.set(A.head[0] + O2_ORIGIN[0], A.head[1] + O2_ORIGIN[1], A.head[2] + O2_ORIGIN[2]); cubeCam.updateMatrixWorld(true); renderer.shadowMap.autoUpdate = false; cubeCam.update(renderer, scene);
      for (const n in out.list) for (const m of out.list[n].mats) { m.envMap = rt.texture; m.envMapIntensity = K.envLevel ?? 1.6; m.needsUpdate = true; }
    } catch (e) { console.warn('[open2] register: the overseer\'s cube capture failed: ' + e.message); }
    renderer.shadowMap.autoUpdate = sa; renderer.setRenderTarget(rtWas); for (const [x, v] of was) x.visible = v; return true; };
  out.update = (ts, ctx, f) => { const A = out.list.A; if (A) A.look.set({ eyeLook: [barOfA(f), 0] }); for (const n in out.list) { const L = out.list[n]; L.rig.root.visible = n === 'A' || n === 'B' ? f > 30 && f < 80 : f < 20 || (f > 52 && f < 80); if (L.look.update) L.look.update(ts, ctx); } };
  out.at = (name, f) => { const L = out.list[name]; return L ? { head: L.head, bar: name === 'A' ? barOfA(f) : 0, yaw: L.yaw } : null; };
  return out;
}
