/* mast/skyline.js (v11 holotowers, 1 Dec 17:20). THE SKYLINE BEHIND THE HOLOGRAM, BUILT BY THE OPENING'S OWN TOWER BUILDERS AND LIT AS THE OPENING LIGHTS THEM.
   The owner (1 Dec 17:10): "these dumbass three cylinders in the back that are poorly lit ... the towers would be well lit and well designed, as well lit and as well designed as the
   towers in the opening scene". What stands here: Registers made by towers/forms.js registerTower (the builder of Registers II and III of the held sky), at the opening's level of
   detail 0, in towers/skin.js's own skin, WITH THE OPENING'S KEY LIGHT ON THE STEEL (the skin's uSkyDir / uSkyE: in the held sky that is the vast moon's limb; mast/city.js's sets
   never set it, so their steel was black and only slits showed), fuller of lit cells, their gallery rings warm, numbers on boards, lifts climbing, skybridges with traffic.
     - the nine towers of mast/boards.js TOWERS (the SAME places and tiers: every screen of boards.js SCREENS stays where it is, on the same drum), taken out of mast/city.js's
       dim sets by its one line marked `v11 holotowers`;
     - four new ones nearer the lens (NEAR below), every top under the figure's chin line or well aside of the head.
   createSkyline(P, { group, far }) -> { group, set, stats() }. Mounted by ONE line of mast.js. It wraps far.update (the far city's own per-sub-frame call) to get the clock.
   NOTHING OF THIS IS DRAWN OUTSIDE THE HOLOGRAM'S CLOCK (group.visible only while st.h is a number).
   TWO CLOCKS, per tower, uniform-driven (uSkT[i] = [x, z, the pulse's reach past this tower in metres, level]):
     THE PULSE  boards.js PULSE: before the front reaches a tower it stands at `skyDim` (0.25); the front leaves CHEST at h0 and lights each tower from its foot up.
     THE SURGE  a ring leaves CHEST at h 222, R(h) = 190 (1 - exp(-0.6 (a - 0.02))) / 0.6 m, a = (h - 222) / 24. When R reaches a tower it FLARES for two frames and goes DARK.
                R never passes 317 m, so a tower further than 150 m is reached at 150 + 40 (1 - exp(-(d - 150) / 350)) m: the last goes dark at h 261.1; dark through the scene's end.
   Switches (holo.<name>): skyline (0 = none of this; mast/city.js's towers come back), skyKey (the key light, 2.8), skyLv ([cold, warm, glass, spill]), skyDim, skyAir (m),
   skyFlare (5), skyDark (0.02), skyNoNear (1 = without the five new ones), skyNoSurge, skyNoPulse.
   Comments in this file are block comments only. */
import * as THREE from 'three';
import { createTowerSet } from '../../towers.js';
import { registerTower, bridge } from '../../towers/forms.js';
import { UNIFORMS, setLights } from '../../register/steel.js';
import { glyphAtlas } from '../../register/atlas.js';
import { TOWERS, PULSE, at, SURGE as CITY_SURGE, surgeKillH } from './boards.js';      /* v11 holotowers2: (holocity's law of the surge: the whole city out by h 240) */

export const CHEST = [-21.35, 74.97, 13.82];
export const SURGE = { h0: 222, R: h => { const a = (h - 222) / 24 - 0.02; return a > 0 ? 190 * (1 - Math.exp(-0.6 * a)) / 0.6 : 0; }, reach: d => (d <= 150 ? d : 150 + 40 * (1 - Math.exp(-(d - 150) / 350))),
  arrive: d => 222 + 24 * (0.02 - Math.log(1 - 0.6 * (d <= 150 ? d : 150 + 40 * (1 - Math.exp(-(d - 150) / 350))) / 190) / 0.6) };
/* the four new ones: [key, a (m down the avenue), b (m to the viewer's right), tiers, spines, gallery, crown, number] */
export const NEAR = [
  ['R4', 110, 80, [[84, 24], [126, 20.5], [150, 16]], 5, [48, 84, 126], 'tiara', 7],
  ['R5', 150, 205, [[120, 29], [174, 25], [216, 19]], 6, [60, 120, 150, 174], 'brim', 4],
  ['L1', 160, -170, [[78, 25], [120, 21], [150, 16]], 5, [42, 78, 120], 'array', 6],
  /* (L5 at (60, -150), number 06, is OUT: in the wide shot it stood before the west wing's own screen: no screen may be hidden) */
  ['L7', 175, -250, [[120, 27], [186, 23], [234, 18], [252, 13]], 6, [60, 120, 160, 186, 234], 'blades', 9],      /* v11 holotowers2: a tall one at middle distance left of centre: 20 degrees and more from the head's bearing from the near lens; behind the west wing's roof line in the wide shot, clear of the L-band */
  /* v11 holotowers3: (MA at (300, -55), number 08, is OUT: from the near lens (87040 - 87104) its lit drum stood inside the gold figure's chest, right of the core) */
];
const NT = 16;
const CLOCKS = /* glsl */`
#define SKY_NT ${NT}
uniform vec4 uSkT[SKY_NT]; uniform vec4 uSkK;      /* uSkK: the front's width (m), its climb (m a metre of height), the level before it, - */
vec3 hSky(vec3 c) { c = safe(c); float best = 1e12; vec4 T = uSkT[0]; for (int i = 0; i < SKY_NT; i++) { vec2 q = vP.xz - uSkT[i].xy; float d = dot(q, q); if (d < best) { best = d; T = uSkT[i]; } }
  float x = T.z - uSkK.y * max(vP.y, 0.0), on = smoothstep(0.0, 1.0, x / uSkK.x), xe = x / 16.0, we = exp(-xe * xe) * step(-4.0, xe);
  return c * mix(uSkK.z, 1.0, on) * (1.0 + 2.5 * we) * T.w; }
`;

export async function createSkyline(P, { group, far }) {
  const { HOLO, rig = {}, K = {} } = P, N = HOLO.N, R = HOLO.R, g0 = new THREE.Group(); g0.name = 'holo-mast-skyline'; g0.visible = false;
  const LZ = at(-66, 30), specs = [], by = {};
  const add = (key, a, b, tiers, spines, gallery, crown, number, o = {}) => { const p = at(a, b), S = { key, fam: 'register', a, b, at: p, seed: 1 + specs.length * 1.37 + 0.2, turn: o.turn ?? specs.length * 0.83, share: o.share ?? 0.4, warm: o.warm ?? 0.5, tiers, spines, fins: o.fins ?? 0, gallery, crown, lod: 0 };
    if (number) { const gy = gallery[Math.min(gallery.length - 1, o.signAt ?? 1)]; S.sign = { number, y: gy + 6.5, ang: Math.atan2(LZ[0] - p[0], LZ[1] - p[1]) + (o.signTurn ?? 0.25), cap: o.cap ?? 5 }; }
    specs.push(S); by[key] = S; return S; };
  TOWERS.forEach((t, i) => add(t.key, t.a, t.b, t.tiers, t.spines, t.gallery, t.crown, 0, { turn: t.turn, share: Math.max(0.34, t.share + 0.14), warm: Math.max(0.46, t.warm + 0.12), fins: 0 /* v11 holotowers2: (no collar of fins on a drum that carries a screen) */ }));
  if (!K.skyNoNear) for (const [key, a, b, tiers, spines, gallery, crown, number] of NEAR) add(key, a, b, tiers, spines, gallery, crown, number, { share: 0.5, warm: 0.55, fins: key === 'R5' ? 1 : 0, cap: 5.5 });
  const U = UNIFORMS(), lv = K.skyLv || [2.1, 3.1, 2.1, 2.1] /* director 1 Dec 18:35: owner: towers much brighter (was [1.5, 2.2, 1.5, 1.5]) */;
  const set = createTowerSet(U, (g, life) => { for (const S of specs) registerTower(g, S, life, 0);
    for (const [ka, kb, y, tr] of [['R4', 'R5', 108, 4], ['C1', 'MA', 96, 2]]) { const A = by[ka], B = by[kb]; if (A && B) bridge(g, A, B, y, 0, A.seed, life, tr); } }, { wall: false, lv, name: 'holo-skyline' });
  const m = set.material, fs = m.fragmentShader; let patched = false;
  if (fs.includes('gl_FragColor = vec4(safe(') && fs.includes('void main() {')) { m.fragmentShader = fs.replace('void main() {', CLOCKS + 'void main() {').replace(/gl_FragColor = vec4\(safe\(/g, 'gl_FragColor = vec4(hSky('); patched = true; }
  else console.error('[holo] skyline: the skin could not be patched: the two clocks are OFF');
  const uSkT = Array.from({ length: NT }, () => new THREE.Vector4(0, 0, 1e6, 1)), uSkK = new THREE.Vector4(PULSE.width, PULSE.climb, 1, 0); m.uniforms.uSkT = { value: uSkT }; m.uniforms.uSkK = { value: uSkK }; m.needsUpdate = true;
  /* each tower: its distance from the chest, when the surge reaches it */
  const TW = specs.slice(0, NT).map(S => { const d = Math.hypot(S.at[0] - CITY_SURGE.chest[0], S.at[1] - CITY_SURGE.chest[2]); return { S, d, hDark: K.skyOldSurge ? SURGE.arrive(d) + 2 : surgeKillH(d) }; });      /* v11 holotowers2: (hDark: the h at which the tower IS dark: boards.js surgeKillH; it flares over the two frames before) */ TW.forEach((t, i) => uSkT[i].set(t.S.at[0], t.S.at[1], 1e6, 1)); for (let i = TW.length; i < NT; i++) uSkT[i].set(1e7, 1e7, 1e6, 1);
  /* the opening's key light: from the viewer's side, upper left (the faces the lens sees are lit, the limbs fall off) */
  { const d = new THREE.Vector3(N[0] * 0.62 - R[0] * 0.48, 0.62, N[2] * 0.62 - R[2] * 0.48).normalize(); m.uniforms.uSkyDir.value.copy(d); }
  { const cube = rig.skyMirror && rig.skyMirror.cube ? rig.skyMirror.cube : null; let glyph = null; try { const rg = rig.register && rig.register._parts && rig.register._parts.rings; if (rg) rg.group.traverse(o => { const t = o.material && o.material.uniforms && o.material.uniforms.tGlyph; if (t && t.value) glyph = t.value; }); if (!glyph) { const a = glyphAtlas(); glyph = a && a.isTexture ? a : (a && (a.texture || a.tex)) || null; } } catch (e) { console.warn('[holo] skyline: no glyph atlas: ' + e.message); }
    if (m.uniforms.tSkyMirror) m.uniforms.tSkyMirror.value = cube; m.uniforms.tGlyphT.value = glyph; m.uniforms.uOpt.value.set(cube ? 1 : 0, glyph ? 1 : 0); }
  { const a = K.skyAir ?? 4000; m.uniforms.uAir.value.set(140, 1 / a, 1.0, 1 / a); }
  g0.add(set.group); group.add(g0);
  const KEY = K.skyKey ?? 3.6, DIM = K.skyDim ?? 0.25, FL = K.skyFlare ?? 5, DK = K.skyDark ?? 0.02, GOLD = [1.0, 0.72, 0.26];
  const pose = (time, o2, st) => { const on = !!st && typeof st.h === 'number'; g0.visible = on; if (!on) return; const h = st.h;
    try { setLights(U, rig.lightsAt ? rig.lightsAt(st.world ?? 178) : {}, st.world ?? 178, rig.engine); } catch (e) { /* the light table keeps its last values */ } if (o2) U.uO2.value.copy(o2);
    m.uniforms.uSkyE.value.set(0.80 * KEY, 0.88 * KEY, 1.0 * KEY); { const gold = Math.min(1.6, (st.burst || 0) * 1.5 + (st.energy || 0) * 0.25); m.uniforms.uGoldE.value.set(GOLD[0] * gold * 6, GOLD[1] * gold * 6, GOLD[2] * gold * 6); }
    const WR = K.skyNoPulse ? 1e6 : (h - PULSE.h0) * PULSE.speed; uSkK.set(PULSE.width, PULSE.climb, DIM, 0);
    TW.forEach((t, i) => { const lvl = K.skyNoSurge || h < t.hDark - 2 ? 1 : h < t.hDark ? FL : DK; uSkT[i].z = WR - t.d; uSkT[i].w = lvl; });
    set.update(time); };
  if (far && typeof far.update === 'function') { const fu = far.update; far.update = (time, level, o2, st) => { fu(time, level, o2, st); pose(time, o2, st); }; }
  else console.error('[holo] skyline: no far city to take the clock from: the skyline stays hidden');
  console.log(`[holo] skyline: ${specs.length} towers, ${Math.round(set.triangles)} triangles, clocks ${patched ? 'on' : 'OFF'}; dark at h ${TW.map(t => t.S.key + ' ' + t.hDark.toFixed(1)).join(', ')}`);
  return { group: g0, set, specs, stats: () => ({ towers: specs.length, triangles: Math.round(set.triangles), drawCalls: set.drawCalls, patched }) };
}
