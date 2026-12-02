// act.js (v11 holo; THE ACT BUILDER'S FILE). ROUND 3 (1 Dec 07:20): the morph is the screen's own cells lifting off (act/motes.js), the burst from the heart in layers, the
// arm alone for a full second, a U-turn to the Halden wall (act/score.js, glsl.js, board.js, motes.js, gold.js say what).
// THE ACT: THE OWNER'S CHOREOGRAPHY of 30 Nov 23:02 .. 23:26 (lab/v11/holo/BRIEF.md; it outranks ARCH.md's lock):
//   a FLAT board of light -> THE LIFT (a bar crosses it; the speaker leaves the plane) -> THE FIGURE, free, seen round to the three-quarter -> GOLD -> it lets go, the
//   face last -> the lens straight THROUGH the face into the sparks -> one banked turn to the right -> his window.     README: lab/v11/holo/act/README.md
// createAct(P) -> { group, late, update(S), stats }. It is built FIRST (api.js), and does four things there:
//   1. THE CLOCK AND THE LENS: registers act/score.js in plan.js SCORE (the six lines marked `// v11 holo act:` there), so the bench and asBillboard fly the owner's
//      choreography. `holo.plan=arch` (or `holo.no=act`) leaves the architect's clock and lens as they were.
//   2. THE SHARED CHUNK: P.GLSL = act/glsl.js wrap(P.GLSL) and P.U gets the uAct* uniforms, so holoMD / holoColour of EVERY part follow the score (relief zero while
//      flat, the wave of the lift, the gold, the letting go). All neutral at 0.
//   3. ITS OWN MESHES: the board (act/board.js), the sparks (act/gold.js), one pool of gold light on the slab.
//   4. THE SCORE, every sub-frame: S.act = { beat, h, morph, front, pre, bar, board, boardGo, recede, charge, gild, rel, energy, tint, turn, xf, off: [az, el, rho] }.
//      S.act.xf: the figure turns a little towards the lens (K.turn degrees about the vertical through the face); api.js moves figure and light by it.
import * as THREE from 'three';
import * as SC from './act/score.js';
import { SCORE as HOOK } from './plan.js';
import { wrap, actUniforms } from './act/glsl.js';
import { createBoard } from './act/board.js';
import { createGold } from './act/gold.js';
import { createMotes } from './act/motes.js';
import { createMannequin } from './act/mannequin.js';
import { createMannequin as createFigure2 } from './act/figure2.js';      // v11 holofigB: the figure of filaments; director 1 Dec 13:50: it is the DEFAULT (?k={"holo":{"fig":1}} = the points figure)      // v11 holo5: THE GOLD MANNEQUIN
export async function createAct(P) { const { K, HOLO, plan } = P, arch = K.plan === 'arch', group = new THREE.Group(), late = new THREE.Group(); group.name = 'holo-act'; late.name = 'holo-act-late';
  if (arch) { HOOK.on = null; console.log('[holo] act: holo.plan=arch: the ARCHITECT\'S clock and lens; the act scores nothing'); return { update(S) { S.act = {}; }, stats: () => ({ plan: 'arch' }) }; }
  SC.setKnobs(K); HOOK.on = SC; const B = SC.BEAT, UA = actUniforms(); Object.assign(P.U, UA); P.GLSL = wrap(P.GLSL); UA.uActG.value = new THREE.Vector2(B.letGo / 24, (B.gone - B.letGo) / 24); UA.uActM.value = new THREE.Vector4(B.dep / 24, (B.depEnd - B.dep) / 24, B.rise / 24, K.cells ?? SC.CELLS); UA.uActGrade.value = new THREE.Vector2(0, 0);
  /* THE CLIP ON THE BENCH: the act's clock needs the clip's still 770 (the mouth closed after the last word, the hand furthest out) at BEAT.letGo. plan.js BENCH.still0 is
     the integrator's number (552 for round 1's clock); it is SET HERE, in the act's file, because the beats moved (a flat third) and plan.js is not the act's to edit.
     `holo.still0=<n>` overrides. Intro B's holoFrameOf must keep the same: h = (still - 526) / 1.1 while the voice runs. */
  if (plan.BENCH) { const s0 = typeof K.still0 === 'number' ? K.still0 : SC.STILL0; if (plan.BENCH.still0 !== s0) { console.log(`[holo] act: BENCH.still0 ${plan.BENCH.still0} -> ${s0} (the clip's still 770 at h ${B.letGo})`); plan.BENCH.still0 = s0; } }
  console.log(`[holo] act: THE OWNER'S SCORE IS ON (round 3): flat to ${B.lift}, morph ${B.lift}-${B.free} (the cells leave ${B.dep}-${B.depEnd}), nearest ${B.threeQ}-${B.threeQEnd} (${SC.KNOB.arc} deg), gold ${B.gild}-${B.gilded}, BURST ${B.letGo}, the arm alone to ${B.armGo}, gone ${B.gone}, through ${B.through}, bank to ${B.bankEnd}, end ${B.end}. ` +
    'P.GLSL IS WRAPPED (holoMD / holoColour follow it; holoMDraw / holoColourRaw are the plain ones). The architect\'s clock: holo.plan=arch. lab/v11/holo/act/README.md');
  const board = createBoard(P, P.GLSL), gold = createGold(P, P.GLSL, { count: K.sparks ?? 300000, level: K.goldLevel ?? 1, shell: SC.SHELL }), motes = createMotes(P, P.GLSL, { cells: K.cells ?? SC.CELLS, level: K.moteLevel ?? 1 }); group.add(board.mesh); group.add(motes.mesh); late.add(board.spill);
  const man = K.noMan ? null : ((K.fig ?? 2) === 2 ? createFigure2 : createMannequin)(P, { count: K.manCount ?? 300000 /* v11 holo6 */, level: K.manLevel ?? ((K.fig ?? 2) === 2 ? 0.8 /* director 1 Dec 14:40: the filament figure was pale: deeper gold */ : 1) }); if (man) { group.add(man.mesh); group.add(man.lines); late.add(man.glow); if (man.rain) group.add(man.rain); /* v11 holo7: the rain in its light */ /* v11 holo6: (its lattice; its gold light on what is near it) */ }      // v11 holo5: THE GOLD MANNEQUIN (holo.noMan=1 leaves it out)
  gold.U.uGildT.value.set(B.gild / 24, (B.gilded - B.gild) / 24); late.add(gold.veil); late.add(gold.mesh);
  (await import('./act/trail.js')).createTrail(P, { gold, board, late, man });      // v11 holoflight: the lane along the arm, the thread to his window, the window's glow (act/trail.js; holo.trail=0 takes it out)
  /* the gold's light on the place: one soft pool on the wet slab under it (`light` owns the real ones; this is so that the gold lands somewhere when light's pool is off) */
  const pool = (w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), P.lateMaterial({ color: [0, 0, 0], soft: 0.4, body: 'float lateShape() { vec2 p = vUv * 2.0 - 1.0; float r = dot(p, p); return exp(-4.5 * r) * (1.0 - smoothstep(0.7, 1.0, r)); }' })); m.frustumCulled = false; late.add(m); return m; };
  const F = plan.FACE_AT, slab = pool(170, 130); slab.rotation.x = -Math.PI / 2; slab.position.set(F[0] + 16, 0.08, 34);
  const sc = {}, xf = new THREE.Matrix4(), m1 = new THREE.Matrix4(), off = [0, 0, 0], wind = gold.U.uActWind.value, chest = SC.CHEST;
  wind.set(K.windX ?? -3.0, 0, K.windZ ?? 2.0);      /* the wind (O2 m/s): the way the hand pointed and across the lens's way to his window (the integrator's, round 1) */
  gold.UV.uVeilC.value.set(chest[0], chest[1], chest[2]); const veilK = K.veil ?? 1;
  const lightPool = !String(K.no || '').split(',').includes('light') && !String(K.lightNo || '').split(',').includes('pool');
  return { group, late,
    update(S) { const h = typeof S.h === 'number' ? S.h : 0; SC.scoreAt(h, sc);
      UA.uActPre.value = sc.pre; UA.uActGrade.value.set(sc.dim, sc.drain); motes.mesh.visible = sc.pre > 0 && h >= B.dep - 1 && sc.moteOut < 1; motes.U.uMoteOut.value = sc.moteOut; UA.uActBar.value = 0; UA.uActGild.value = sc.gild; UA.uActRel.value = sc.rel; UA.uActT.value = h / 24; UA.uActArm.value = sc.arm * (K.oldArm ?? 0) /* v11 holo5: (the clip's own arm is not the hologram's any more: the mannequin's stands) */;
      if (man) man.update(h, B, S.frame, S.lens && S.lens.pos /* v11 holofigE: the lens's place, for the Eye in the skull to look at (act/skulleye.js) */); /* v11 holo5 */ board.update(sc, S); gold.mesh.visible = (sc.rel > 0 || sc.gild > 0) && h < B.gone + 8.5 * 24;
      const a = (h - B.letGo) / 24, shellOn = a > 0 && a < 0.8 ? 1 : 0; gold.veil.visible = veilK > 0 && (sc.core > 0.002 || sc.wave > 0.002 || shellOn > 0);
      gold.UV.uVeil.value.set(shellOn > 0 ? sc.shellR : 0, sc.wave, sc.core, Math.max(0, a)); gold.UV.uVeilLevel.value = veilK * (K.goldLevel ?? 1);
      const o = SC.offFigure(S.lens.pos); off[0] = o[0]; off[1] = o[1]; off[2] = o[2];
      const th = sc.turn * plan.DEG * Math.max(-1, Math.min(1, o[0] / 20));
      if (Math.abs(th) > 1e-6) { xf.makeTranslation(F[0], F[1], F[2]); m1.makeRotationY(th); xf.multiply(m1); m1.makeTranslation(-F[0], -F[1], -F[2]); xf.multiply(m1); } else xf.identity();
      gold.mesh.matrixAutoUpdate = false; gold.mesh.matrix.copy(xf); gold.mesh.matrixWorldNeedsUpdate = true; motes.mesh.matrixAutoUpdate = false; motes.mesh.matrix.copy(xf); motes.mesh.matrixWorldNeedsUpdate = true;
      const e = sc.energy; slab.visible = e > 0.001 && !lightPool; slab.material.uniforms.uLateColor.value.setRGB(3.4 * e, 1.9 * e, 0.4 * e);
      S.act = sc; sc.xf = xf; sc.off = off; },
    stats: () => ({ plan: 'owner', round: 3, motes: motes.count, beats: B, knobs: SC.KNOB, still0: plan.BENCH && plan.BENCH.still0, sparks: gold.count, exit: SC.exitPose() }) }; }
