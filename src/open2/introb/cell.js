// cell.js (v11 introB; THE CELL BUILDER'S FILE). The fourth screen: the cell's wall screen, the old tube. Contract: lab/v11/introB/ARCH.md; what was built and why:
// lab/v11/introB/cell/README.md. src/film/film.js installs it while the switch is on: F.introB = await installIntroBCell(F, { cellP, X, P: places.cell, placeCams }).
// NOTHING OUTSIDE src/open2/introb/ IS EDITED FOR IT: his acting goes through cs.pose(t, direction), which the cell scene already takes.
//
// THE CELL WINDOW (cut.js IB.cell): page times IB.cell.a + c / 24, c = 0 .. 196, the shot `cell_introb`.
//   the lens      camcell.js: in between his bars at the flight's own speed, past him (he is watching the tube), round to the tube, to it (c 70: the picture is 56% of
//                 the frame's width), there until c 130, back to the corner: c 196 IS cell_wide's lens at the cell's frame 276.
//   him           HE IS WATCHING FROM BEFORE WE ARRIVE (also as he is seen through his window from outside): upright, head and eyes on the tube, the picture in his
//                 visor, its light on his shell. Under that lies the cell scene's own direction at its frame 268, held; over c 180 .. 196 its clock eases to real time
//                 and arrives at 276 running. At c 182 the picture breaks up: a blink, his eyes leave it, his head comes round and down to the front (the weight of
//                 "watching" is 0 at 196 with no speed): at 196 he IS the cell scene's frame 276, and its own look to the door follows.
//   the tube      clipscreen 'crt' on a card 10 mm before the glass (coarse: 132 lines, so that the scan lines are seen at 1280); static from the clip's last still
//                 (c 182), dark by 196 (the cell scene's own screen is dark at 276 and strikes later with the call).
//   its light     the tube's own lamp (cell.crt.light) is driven from the mean colour of the still on it (SHARED.mean), after the cell's own update has set it to
//                 nothing (the tube is off at these times of the cell's clock). Close on the tube it is half as strong, and its haze and the dust are cut: no veil over the picture.
//   the cell      its clock (dust, floor, lamp) runs on through the window and arrives at 276 at real speed; its levels are the way in's (cell_wide, frames 212 .. 276).
// Numbers a look may change: ?k={"introB":{"tubeGain":1.25,"tubeLight":0.5,"tubeLightFar":0.9,"dustCut":0.6,"tubeZoom":1.25,"hazeCut":0.8,"visor":2.5,"frac":0.56,"tubeEv":0}}
import * as THREE from 'three';
import { IB } from './cut.js';
import { CELL_IN } from '../nofly.js';
import { initClip, clipScreen, SHARED } from './clipscreen.js';
import { makeCellLens } from './camcell.js';
import { JOIN_STATE } from '../flight.js';
import { o2ToCell, HERO } from '../map.js';
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); }, lerp = (a, b, u) => a + (b - a) * u, mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
const blinkAt = (x, at) => { const q = x - at; return q <= 0 || q >= 0.26 ? 0 : q < 0.07 ? sm(q / 0.07) : q < 0.11 ? 1 : 1 - sm((q - 0.11) / 0.15); };
const h1 = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const KQ = (() => { try { const o = JSON.parse(new URLSearchParams(location.search).get('k') || '{}').introB; return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } })();
/** the beats of the window, c */
export const CELLB = { hold: 268, wake: [180, 196], away: [183, 196], eyesAway: [182, 189], blinks: [50, 121, 183.5], name: [34, 46, 74, 114], staticIn: 3, dark: [188, 195] };

export async function installIntroBCell(F, { cellP, X, P, placeCams }) {
  await initClip();
  const cell = cellP.cell, cs = cellP.cs, hero = F.actors.glm54, O = cell.origin, Lc = p => [p[0] - O[0], p[1] - O[1], p[2] - O[2]], Wd = p => [p[0] + O[0], p[1] + O[1], p[2] + O[2]];
  const A = IB.cell.a, B = IB.cell.b, NF = IB.cell.frames, T0 = X.cell.a, T212 = T0 + CELL_IN.from / 24, T276 = T0 + CELL_IN.rest / 24, WAY = CELL_IN.rest - CELL_IN.from;
  const inB = t => t >= A - 0.25 && t < B + 0.25, cOf = t => (t - A) * 24, isOut = t => Math.abs(t - T212) < 1e-7;
  // ---- the three clocks of the window ----------------------------------------------------------------------------------------------------------------------
  /** his own: the cell scene's frame CELLB.hold, held; from c 180 it eases to real time and is 276, running, at 196 */
  const tAct = c => { const [a, b] = CELLB.wake, D = (b - a) / 2, s = cl((c - a) / (b - a)); return T0 + (c >= b ? CELL_IN.rest + (c - b) : CELL_IN.rest - D + D * s * s) / 24; };
  /** the cell's (dust, floor, lamp): it runs through the window, slowly at first, and is at real speed at 196 (it stays after the cradle has let him go, frame 144: no pilot pulsing) */
  const tCell = t => { const r = Math.max(0, NF - cOf(t)), a = (NF - 126) / (NF * NF); return T276 - (r - a * r * r) / 24 + Math.max(0, cOf(t) - NF) / 24; };
  /** the levels': the way in's own (cell_wide from the cell's frame 212 to 276: they come up from the flight's last frame's), then the wide's */
  const tLook = t => T212 + cl(cOf(t), 0, WAY) / 24;
  // ---- the card: the clip as the tube shows it, 10 mm before the glass ------------------------------------------------------------------------------------
  cell.group.updateMatrixWorld(true); const R = cell.crt.screenRect(), W = 2 * R.halfRight.length() * 0.94, H = W * 9 / 16, n = R.normal.clone().normalize(), ctr = R.center.clone().addScaledVector(n, 0.010);
  const card = clipScreen('crt', W, H, { grid: [220, 132], gain: KQ.tubeGain ?? 1.25, zoom: KQ.tubeZoom ?? 1.25, focus: [0.5, 0.55] }); card.name = 'introb-cell-card';
  const hr = R.halfRight.clone().normalize(), hu = R.halfUp.clone().normalize(), ctrW = ctr.clone(), hrW = hr.clone().multiplyScalar(W / 2), huW = hu.clone().multiplyScalar(H / 2), TW = ctr.toArray();
  { card.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(hr, hu, n)); card.position.copy(ctr); F.scene.add(card); card.updateMatrixWorld(true); cell.group.attach(card); card.visible = false; }
  const tube = cell.group.getObjectByName('crt-screen') || null, U = card.material.uniforms;
  const stat = c => sm((c - IB.cell.clipEnd) / CELLB.staticIn), onAt = c => 1 - sm((c - CELLB.dark[0]) / (CELLB.dark[1] - CELLB.dark[0]));
  const set = (on, c) => { card.visible = on; if (tube) tube.visible = !on; if (!on) return; U.uStatic.value = stat(c); U.uOn.value = onAt(c); };
  // ---- its light on the cell and on him ---------------------------------------------------------------------------------------------------------------------
  /** the tube's lamp at c: candela and colour (the still's mean; snow once the picture has broken up) */
  const lit = c => { const st = stat(c), near = lens ? lens(c).nearTube : 0, fr = Math.round(c), sn = 0.10 + 0.08 * h1(fr), luma = lerp(SHARED.luma, sn, st), m = SHARED.mean, k = 1 / Math.max(0.04, SHARED.luma);
    const col = mix3(mix3([m.r * k, m.g * k, m.b * k], [0.86, 0.94, 1.0], 0.25), [0.85, 0.93, 1.0], st); return { I: 2.6 * (0.12 + 5.0 * luma) * onAt(c) * lerp(KQ.tubeLightFar ?? 0.9, KQ.tubeLight ?? 0.5, near) * (1 + 0.04 * (h1(fr * 3.1) - 0.5)), col }; };
  let LIT = null, lens = null;
  { const update0 = cell.update; cell.update = (t, ctx) => { update0(t, ctx); const L = LIT || (isOut(t) && card.visible ? lit(0) : null), l = cell.crt.light; if (L && l) { const k = cell.params.crt ?? 1.5; l.intensity = L.I; l.color.setRGB(L.col[0] * k, L.col[1] * k, L.col[2] * k); } }; }
  /** the picture in his visor and on his shell (src/char/androidlook.js setScreen); the cell's own (its terminal) is put back by the place's enter() */
  let mirrored = false; const enter0 = P.enter;
  const mirror = () => { if (hero.look && hero.look.setScreen) { hero.look.setScreen(SHARED.tex, ctrW, hrW, huW, KQ.visor ?? 2.5, { tint: '#ffffff', diffuse: 2 }); mirrored = true; } };
  const unmirror = () => { if (mirrored) { mirrored = false; if (enter0) enter0(); } };
  P.enter = () => { mirrored = false; if (enter0) enter0(); };
  // ---- him ----------------------------------------------------------------------------------------------------------------------------------------------------
  /** his direction at c: the cell scene's own at tAct(c), and over it "watching the tube" by the weight w */
  const act = c => { const x = Math.max(c, 0) / 24, d = cs.direction(tAct(c)), E = d.eye, w = 1 - sm((c - CELLB.away[0]) / (CELLB.away[1] - CELLB.away[0])), wg = 1 - sm((c - CELLB.eyesAway[0]) / (CELLB.eyesAway[1] - CELLB.eyesAway[0]));
    if (c < NF) { E.flicker = 0; if (E.extra) E.extra.eyeGain = [1, 1]; }      // (the cell scene's frames 268 .. 276 are the end of his waking: its eyes' strike is over at 276, and is not played here)
    if (w <= 0 && wg <= 0) return d;
    const N4 = CELLB.name, nm = sm((c - N4[0]) / (N4[1] - N4[0])) * (1 - sm((c - N4[2]) / (N4[3] - N4[2])));      // ("This one, the world of Halden": his world is named; he comes forward a little)
    d.look = mix3(d.look, TW, 0.94 * w); d.gaze = mix3(d.gaze, TW, wg);
    d.lean = lerp(d.lean, 26.5 + 2.2 * nm + 0.45 * Math.sin(1.46 * x + 3) + 0.25 * Math.sin(0.61 * x + 1), w); d.hunch = lerp(d.hunch, 0.46, w); d.twist = lerp(d.twist, 11 + 0.6 * Math.sin(0.37 * x + 1), w);
    d.side = lerp(d.side, 1.2 * Math.sin((x + 1.1) * 2 * Math.PI / 7.3), w); d.headRoll = lerp(d.headRoll, 3.5 - 2 * nm, w);
    E.open = lerp(E.open, 1.12 + 0.1 * nm, w); E.lid = [lerp(E.lid[0], 0, w), lerp(E.lid[1], 0.05, w)]; E.brightness = lerp(E.brightness, 1.06, w); E.roundness = lerp(E.roundness, 1, w); E.still = lerp(E.still, 0.8, w);
    E.blink = Math.max(E.blink || 0, ...CELLB.blinks.map(b => blinkAt(x, b / 24))); return d; };
  // (where his helmet is while he watches: the lens's eye goes there from the flight's own aim; the reflection capture is taken from there. Measured on the rig, once.)
  const pose0 = cs.pose; let headL = [-0.80, 1.30, -0.72];
  try { const vis = hero.rig.root.visible; pose0(tAct(60), act(60)); hero.rig.root.updateMatrixWorld(true); const h = hero.rig.worldPos('Head', new THREE.Vector3()); if (Number.isFinite(h.x)) headL = Lc([h.x, h.y + 0.08, h.z]); hero.rig.root.visible = vis; } catch (e) { console.warn('[introB] cell: his head was not measured: ' + e.message); }
  cs.pose = (t, dir) => { if (dir) return pose0(t, dir); if (inB(t)) { mirror(); const c = cOf(t); return pose0(tAct(c), act(c)); } if (isOut(t)) { mirror(); return pose0(tAct(0), act(0)); } unmirror(); return pose0(t); };
  // ---- the lens ---------------------------------------------------------------------------------------------------------------------------------------------
  const cam0 = P.cam, wideAt = t => { const w = cam0('cell_wide', t); return { ...w, pos: Lc(w.pos), look: Lc(w.look), focusOn: Lc(w.focusOn || w.look) }; };
  lens = makeCellLens({ join: JOIN_STATE, helm: o2ToCell(HERO.helmet), head: headL, ctr: Lc(TW), n: [n.x, n.y, n.z], w: W, wide0: wideAt(T276), wide1: wideAt(T276 + 1 / 24), frames: NF, frac: KQ.frac, focal: KQ.focal, leave: KQ.leave });
  const camB = t => { const c = lens(cOf(t)); return { pos: Wd(c.pos), look: Wd(c.look), roll: c.roll, focal: c.focal, fstop: c.fstop, focusOn: Wd(c.focusOn), near: c.near, far: c.far, sway: c.sway }; };
  // ---- the place: the window's instants --------------------------------------------------------------------------------------------------------------------
  { const update = P.update, grade = P.grade, frame = P.frame;
    P.update = (ts, ctx) => { if (!inB(ts)) return update(ts, ctx); LIT = lit(cOf(ts)); try { update(tCell(ts), ctx); } finally { LIT = null; } };
    P.grade = (lookP, base, t, shot) => { const on = inB(t); set(on, cOf(t)); if (!on) return grade(lookP, base, t, shot); grade(lookP, base, tLook(t), { ...shot, name: 'cell_wide' }); { const L = lens(cOf(t)), k = L.close; cell.params.crtHaze *= 1 - (KQ.hazeCut ?? 0.8) * L.nearTube; cell.params.dust *= 1 - (KQ.dustCut ?? 0.6) * k; if (KQ.tubeEv) lookP.exposure += KQ.tubeEv * k; } };      // (close on the tube its own haze would stand between the lens and the picture: a milky veil)
    P.frame = (t, shot) => { if (!inB(t)) return frame(t, shot); hero.rig.root.visible = true; cs.pose(t); LIT = lit(cOf(t)); try { cell.frame(tCell(t), { hide: [hero.rig.root], probe: Wd(headL) }); } finally { LIT = null; } };
    P.cam = (name, t) => (name === 'cell_introb' ? camB(t) : cam0(name, t)); placeCams.cell = P.cam; }
  console.log(`[introB] the cell window: ${NF} frames at page ${A}; card ${W.toFixed(3)} x ${H.toFixed(3)} m at ${Lc(TW).map(v => v.toFixed(3)).join(' ')} normal ${n.x.toFixed(2)} ${n.y.toFixed(2)} ${n.z.toFixed(2)}; his head ${headL.map(v => v.toFixed(2)).join(' ')}; the lens stays ${lens.D.toFixed(2)} m from it at ${lens.CP.map(v => v.toFixed(2)).join(' ')}; wide at 276 ${wideAt(T276).pos.map(v => v.toFixed(3)).join(' ')} ${wideAt(T276).focal.toFixed(2)} mm`);
  return { card, lens, act, tAct, tCell, cOf,
    /** (index.js, every sub-frame of the place open2) the card as it is seen through his window while the flight comes up the wall */
    fromOutside(ts, s) { set(s.f >= 195, 0); } };
}
