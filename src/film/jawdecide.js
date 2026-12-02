// v11 jaw10 jawdecide: THE DECISION'S LIGHT (lab/v11/fix/jawdecide/README.md). A new module; choice.js frame() calls jawFrame once a frame.
//
//   1. THE RED ON HIM. The proctor's bar is a lamp now. From the moment it stands over the fourth desk its red falls on the candidate: in the two-shot a red
//      shaft stands in the haze from the bar down to its face (lighting.js gives it one of the haze's slots in that shot) and beats once with each tap of the
//      wrist; in the close shot of the decision the side of its white shell that is turned to the proctor is red while it thinks, reddest while its eyes are shut.
//   2. ITS OWN BLUE. When its eyes open clear the red gives way, and as ANSWER HONESTLY comes on, its own light floods its shell from its pane (a blue lamp
//      under the frame, before its chest) and the red is all but gone: it has stopped being lit by them. On the cut, that blue is on its three friends' faces.
//
//   Two spot lamps, no shadows, always in the scene and at zero outside these three shots (a lamp that comes and goes would recompile every material).
//   Neither stands over or behind a head: the red comes from the proctor's own bar, before and beside the candidate; the blue from under the frame.
//   Pure function of the film's time. Trim without a build: ?k={"jaw":{"red":24,"blue":48,"wash":11,"haze":3.5,"off":0}}
import * as THREE from 'three';
import { X } from './story.js';
import { CHT } from './choicetime.js';
import { proctorAt, hook } from './choiceshots.js';
import { ramp, ease, lerp, window_ } from './util.js';
// v11 jaw10 jawdecide2:
import { QUARREL } from './files3.js';

const RED = [1.0, 0.03, 0.015], BLUE = [0.16, 0.45, 1.0];      // (look 1: at [1, 0.07, 0.03] and 34 lux its white shell went salmon; the blue at [0.30, 0.62, 1] read as white)
const AMBER = [1.0, 0.5, 0.1], GREEN = [0.15, 1.0, 0.35], VIOLET = [0.5, 0.3, 1.0];      // v11 jaw10 jawdecide2: the three friends' own colours
const _h = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();
const rig = F => { if (F._jawRig) return F._jawRig; const mk = (name, col, angle, pen, dist) => { const s = new THREE.SpotLight(new THREE.Color(col[0], col[1], col[2]), 0, dist, angle, pen, 2); s.name = name; s.castShadow = false; F.scene.add(s, s.target); return s; };
  // v11 jaw10 jawdecide2: (c2, c3: the second and third friend's colour on him in the quarrel; `red` wears the first friend's amber there)
  return (F._jawRig = { red: mk('jaw-red', RED, 0.24, 0.7, 5), blue: mk('jaw-blue', BLUE, 0.6, 0.8, 6), c2: mk('jaw-c2', GREEN, 0.24, 0.7, 6), c3: mk('jaw-c3', VIOLET, 0.24, 0.7, 7) }); };
const put = (l, lux, from, to, angle) => { const d = from.distanceTo(to); l.intensity = lux * d * d; if (angle) l.angle = angle; l.position.copy(from); l.target.position.copy(to); l.updateMatrixWorld(); l.target.updateMatrixWorld(); };
/** How much of the proctor's red is on the candidate (0..1.4) and of its own blue (0..1), at scene second c of TIME. */
export function jawLevels(c) { const TM = CHT.time, C = TM.cut, DE = TM.dec, TP = TM.tap, D0 = C.decide + TM.think, td = c - D0;
  const inn = ramp(c, TP[2] - 0.3, TP[3] + 0.9, ease.inOut), on = ramp(c, C.two - 1.7, C.two + 0.3, ease.inOut) /* v11 owner27 clear7: (was ramp(c, C.two - 0.2, C.two + 0.5): fault N58: 'clean white in ch_t_track and peach-pink in ch_t_two': the red comes up on him over the last second and a half of the walk, in ch_t_track too (below), and is whole at the cut) */, beat = Math.max(0, ...TM.at.map(q => window_(c, q - 0.03, q + 0.26, 0.05, 0.2)));
  const shut = window_(td, TM.shut[0], TM.shut[1], 0.15, 0.2), res = ramp(td, DE.res[0], DE.res[1], ease.out), pick = ramp(td, DE.pick[0], DE.pick[0] + 0.17, ease.out), pk = window_(td, DE.pick[0], DE.pick[1] + 0.45, 0.08, 0.45);
  const think = lerp(0.62, 0.9, ramp(td, 0, TM.shut[0])) + 0.5 * shut;
  const pickR = ramp(td, DE.pick[0] - 0.3, DE.pick[0] + 0.3, ease.inOut) /* v11 owner27 clear7: (N58: 'the rim goes red-pink to white in one frame': the red leaves over 14 frames round the pick; the blue's own rise is as it was) */;
  const red = c < C.decide ? on * (0.55 + 0.45 * inn) + 0.4 * beat : think * (1 - 0.45 * res) * (1 - 0.82 * pickR);
  const blue = c < C.decide ? 0 : 0.12 * res * (1 - pick) + pick * (0.5 + 0.5 * pk);
  return { red, blue, inn }; }
// v11 jaw10 jawdecide2: ---- round two -------------------------------------------------------------------------------------------------------------------------------
// THE QUARREL AND THE DECISION ARE ONE PIECE OF LIGHT: whoever presses him throws its colour on his white shell, and each time he answers, his own cold light
// floods him from his pane and theirs is gone. In the quarrel (story.js X.quarrel, clear4's four shots; nothing of clear4's is edited): at "You lie." his cold light
// is on him, and on her face when the lens turns to her; as she answers, her amber comes up on her; the last shot opens with her amber, the joker's green and the
// third's violet on the side of his helmet that is turned to them, and at "No." they are thrown off and he is cold blue-white. At TIME the same thing with the
// proctor's red, and ANSWER HONESTLY. And in the close shot of the decision THE BAR IS IN HIS GLASS: the rectangle every android's shell mirrors and is lit by
// (androidlook.js setScreen: its own terminal) is the proctor's bar while he thinks, as reach.js makes it for GLM 5.3 at the blow: a red line lies in his black
// pane under his own two eyes, and at the pick it drops out of the glass.
const _wht = () => (_wht.t || (_wht.t = (() => { const x = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); x.needsUpdate = true; return x; })()));
const v3 = (a, b, c) => new THREE.Vector3(a, b, c);
/** The quarrel's levels at frame fr of the scene: cold = his own light on him; wash = his light on her; her = her amber on her; they = their colours on him. */
export function quarrelLevels(fr) { const Q = QUARREL;
  const cold1 = ramp(fr, Q.him1 + 2, Q.him1 + 5, ease.out) * (0.8 - 0.3 * ramp(fr, Q.him1 + 8, Q.him1 + 26)) * (1 - ramp(fr, Q.her - 1, Q.her));
  const no = ramp(fr, Q.him2 + 3, Q.him2 + 15, ease.inOut) /* v11 owner27 clear7: (was ramp(him2 + 5, him2 + 8): fault N45: his rim lit, then lost in three frames) */ /* (look 1: their colours stood on him for three frames: they stay to the seventh, and his cold light comes as they go) */, cold2 = no * (0.55 + 0.45 * window_(fr, Q.him2 + 5, Q.him2 + 15, 2, 7) + 0.3 * window_(fr, Q.him2 + 13, Q.him2 + 24, 2, 8));
  return { cold: fr < Q.her ? cold1 : fr >= Q.him2 ? cold2 : 0, wash: fr >= Q.her && fr < Q.him2 ? 0.35 * (1 - ramp(fr, Q.her, Q.her + 16, ease.inOut)) /* v11 owner27 clear7: (was 0.9 * (1 - ramp(her + 3, her + 20)): fault N15: she was deep blue for thirteen frames and then warm: his light on her is a third as strong and gives way from the first frame) */ : 0,
    her: fr >= Q.her && fr < Q.him2 ? lerp(0.45, 1, ramp(fr, Q.her, Q.her + 14, ease.inOut)) /* v11 owner27 clear7: (was ramp(her + 4, her + 8): her amber is on her from the shot's first frame and rises in fourteen) */ * (0.6 + 0.4 * window_(fr, Q.her + 17, Q.her + 32, 2, 9)) : 0, they: fr >= Q.him2 ? 1 - 0.9 * ramp(fr, Q.him2 + 3, Q.him2 + 15, ease.inOut) /* v11 owner27 clear7: (was ramp(him2 + 6, him2 + 10)) */ : 0 }; }
/** His rectangle put back as the film built it, if it is still the one this file made (never its mirror's gain or its light's: choice.js and lighting.js write those every frame). */
function ownScreen(F) { const S = F._jawScr, a = F.actors.glm54, U = a && a.look && a.look.raw; if (!S || !S.on || !U) return; S.on = false;
  if (U.uVisGlint) U.uVisGlint.value = S.glint; if (!U.uScrC.value.equals(S.set)) return;      // (somebody has given it another rectangle since: the cell's, say)
  U.uScrTex.value = S.tex; U.uScrC.value.copy(S.C); U.uScrR.value.copy(S.R); U.uScrU.value.copy(S.U); U.uScrP.value.x = S.P.x; U.uScrP.value.y = S.P.y; U.uScrP.value.z = S.P.z; U.uScrTint.value.x = S.tint[0]; U.uScrTint.value.y = S.tint[1]; U.uScrTint.value.z = S.tint[2]; }
/** His rectangle as the proctor's bar: a red strip at c, facing his helmet H. k: 0..1.4. */
function barScreen(F, c, H, k, tb, o) { const a = F.actors.glm54, U = a && a.look && a.look.raw; if (!(U && U.uScrC && U.uScrP && U.uScrTint && U.uScrTex)) return;
  F._jawScr = { on: true, tex: U.uScrTex.value, C: U.uScrC.value.clone(), R: U.uScrR.value.clone(), U: U.uScrU.value.clone(), P: U.uScrP.value.clone(), tint: [U.uScrTint.value.x, U.uScrTint.value.y, U.uScrTint.value.z], glint: U.uVisGlint ? U.uVisGlint.value : 0, set: c.clone() };
  const n = H.clone().sub(c).normalize(), up = v3(0, 1, 0).addScaledVector(n, -n.y).normalize(), rt = v3().crossVectors(up, n), hw = o.barW ?? 0.42, hh = o.barH ?? 0.03;
  U.uScrTex.value = _wht(); U.uScrC.value.copy(c); U.uScrR.value.copy(rt).multiplyScalar(hw); U.uScrU.value.copy(up).multiplyScalar(hh);
  // (it trembles a little, five and a half times a second, as the bar does on GLM 5.3 at the blow: reach.js)
  U.uScrP.value.set((o.barI ?? 160) * k * (1 + 0.08 * Math.sin(34.6 * tb)), 0, 1, o.barM ?? 0.75) /* (look 1: at reach.js's 480 the strip's own light made his shell coral; a third of the light, and the mirror's gain up for it) */; U.uScrTint.value.x = RED[0]; U.uScrTint.value.y = 0.1; U.uScrTint.value.z = RED[2];
  if (U.uVisGlint) U.uVisGlint.value = 0; }      // (the words on his pane do not dim the bar's image: it would come and go with every piece)
export function jawFrame(F, t, shot, isMem) {
  globalThis.__jawHaze = null; globalThis.__jawPane = null; if (!F || !F.scene || !F.actors || !F.actors.glm54 || !F.actors.glm54.headWorld) return;
  const R = rig(F), o = hook('jaw'); for (const k in R) R[k].intensity = 0; R.red.color.setRGB(RED[0], RED[1], RED[2]); ownScreen(F);
  const n = shot && shot.name, A = F.actors; if (isMem || o.off) return;      // (not in the fall's memory of the pick: that picture stays as the owner saw it)
  const H = A.glm54.headWorld(_h); H.y -= 0.064;      // (the middle of its helmet)
  // ---- the quarrel ----
  if (X.quarrel && (n === 'q_him1' || n === 'q_her' || n === 'q_him2') && !o.noQ) { const fr = (t - X.quarrel.a) * 24, L = quarrelLevels(fr), h3 = A.glm53 && A.glm53.headWorld(_a); if (!h3) return; h3.y -= 0.064;
    if (n === 'q_her') { globalThis.__jawPane = { shot: n, ids: ['glm53'] };      // (look 1: his light stood in her pane as a white point between her eyes and lit the dust on her glass)
      // her: his cold light on her face from where he sits; her own amber comes up on her as she answers
      if (L.wash > 0) put(R.blue, (o.qWash ?? 16) * L.wash, _p.set(H.x, H.y + 0.02, H.z - 0.1), h3, 0.4);
      if (L.her > 0) { R.red.color.setRGB(AMBER[0], AMBER[1], AMBER[2]); put(R.red, (o.qHer ?? 30) * L.her, _p.set(h3.x, h3.y - (o.by ?? 0.62), h3.z - (o.bz ?? 0.14)), _q.set(h3.x, h3.y - 0.06, h3.z), 0.6); }
      return; }
    globalThis.__jawPane = { shot: n, ids: ['glm54'] };      // (no lamp's pin-point and no lit dust on his pane in his two close shots of the quarrel: lighting.js)
    if (L.cold > 0) put(R.blue, (o.blue ?? 60) * L.cold, _p.set(H.x + (o.bx ?? 0), H.y - (o.by ?? 0.62), H.z - (o.bz ?? 0.14)), _q.set(H.x, H.y - 0.06, H.z), 0.6);
    if (L.they > 0) { R.red.color.setRGB(AMBER[0], AMBER[1], AMBER[2]); put(R.red, (o.qAmber ?? 22) * L.they, h3, H, 0.26);
      const hk = A.kimi && A.kimi.headWorld(_b), hd = A.deepseek && A.deepseek.headWorld(_q);
      if (hk) put(R.c2, (o.qGreen ?? 10) * L.they, _p.set(hk.x, hk.y + 0.2, hk.z - 0.25), _b.set(H.x, H.y + 0.06, H.z), 0.2);      // (each from a little higher and further forward than the one before: three edges on him, not one mixed)
      if (hd) put(R.c3, (o.qViolet ?? 9) * L.they, _p.set(hd.x, hd.y + 0.45, hd.z + 0.3), _b.set(H.x, H.y + 0.1, H.z), 0.2); }
    return; }
  if (!(n === 'ch_t_two' || n === 'ch_t_decide' || n === 'ch_t_shock' || n === 'ch_t_track' /* v11 owner27 clear7: */)) return;
  const W = X.ch_time, c = t - W.a, C = CHT.time.cut, L = jawLevels(c);
  if (n !== 'ch_t_shock') {
    // (finals: at 24 and 48 lux the dust on its pane (androidlook.js andDust) stood out as red, then blue, points in the black glass: the red is 17 lux in the close
    //  shot and the blue lamp stands lower and nearer its chest, so that it grazes the pane and still floods the shell under it)
    // the bar: over the proctor's root, a little towards the candidate, further as it leans in
    const P = proctorAt(c), dx = H.x - P.x, dz = H.z - P.z, dl = Math.hypot(dx, dz) || 1, f = (o.fwd ?? 0.16) + 0.2 * L.inn; _p.set(P.x + dx / dl * f, (o.barY ?? 1.86) - 0.05 * L.inn, P.z + dz / dl * f);
    const close = n === 'ch_t_decide', lux = (o.red ?? (close ? 17 : 9 /* director: 18 read as coral paint on his shell in the two-shot */)) * L.red; put(R.red, lux, _p, _q.set(H.x, H.y + (close ? 0.02 : 0), H.z), close ? 0.3 : 0.2);
    if (!close && n === 'ch_t_two' /* v11 owner27 clear7: (the shaft in the haze is the two-shot's) */) globalThis.__jawHaze = { shot: n, e: [R.red, (o.haze ?? 3.5) * Math.min(1.2, L.red), false] };
    if (close && L.blue > 0) put(R.blue, (o.blue ?? 60) * L.blue, _a.set(H.x + (o.bx ?? 0), H.y - (o.by ?? 0.62), H.z - (o.bz ?? 0.14)), _b.set(H.x, H.y - 0.06, H.z), 0.6);
    // v11 jaw10 jawdecide2: the bar in his glass. `rect`: where the strip stands from his helmet's middle, metres [to the lens's right, up, before him] (the bar's true
    //  place mirrors into the top of the pane, where his words are: it stands lower, so that its line lies UNDER his eyes); at the pick it drops and is gone
    // (look 3, sheets/l3_w1.jpg, l3_w234.jpg: REJECTED, and OFF unless ?k={"jaw":{"bar":1}}. Under his two eyes a red line is a MOUTH; short and beside an eye it is a
    //  blemish that wanders with his head and crosses the eye; over his eyes it lies on his words. The code stays for whoever finds it a place: not in this lens.)
    if (close && o.bar) { const TM = CHT.time, td = c - (C.decide + TM.think), pick = ramp(td, TM.dec.pick[0] - 0.04, TM.dec.pick[0] + 0.13, ease.in), q = o.rect || [0.32, 0.10, 0.9] /* (look 1, sheets/l1_bar_places.jpg: the bar's true place, 0.6 m over his helmet, mirrors into his words; 0.05 m under it, into the pane's bottom rim; lower still, not at all) */, k = L.red * (1 - pick) / Math.max(1e-3, 1 - 0.82 * ramp(td, TM.dec.pick[0], TM.dec.pick[0] + 0.17, ease.out));
      if (pick < 1) barScreen(F, o.rect === 'true' ? _p.clone() : v3(H.x - q[0], H.y + q[1] - (o.drop ?? 0.5) * pick, H.z - q[2]), H, Math.min(1.4, k), c, o); }
  } else {
    // the shock: its light on the three (from its own helmet along the row, at their faces), strongest on the cut
    const s = c - C.shock; if (!A.glm53 || !A.kimi) return; const h3 = A.glm53.headWorld(_a), hk = A.kimi.headWorld(_b), k = lerp(1, 0.45, ramp(s, 0.12, 1.1, ease.out));
    _q.set((h3.x + hk.x) / 2, (h3.y + hk.y) / 2 - 0.1, (h3.z + hk.z) / 2); _p.set(H.x, H.y + 0.02, H.z - 0.12); const d3 = _p.distanceTo(h3), dq = _p.distanceTo(_q);
    put(R.blue, (o.wash ?? 11) * k * (d3 * d3) / (dq * dq), _p, _q, 0.62); }
}
