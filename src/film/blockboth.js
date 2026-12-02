// blockboth.js: v11 owner18 corr2 (30 Nov; the owner's eighteenth block): THE PUNCH AND THE EMBRACE IN ONE ANGLE, AT THE SAME TIME.
//   The owner: "they shouldn't happen sequentially, right? No punch on the arm, and then they hug, and then the red. They should both happen at the same time. It should be
//   one angle ... where the green guy punches DeepSeek, and then GLM 54 hugs GLM 53 in the background in a loving way, and then they both get the red light, right? That
//   saves another 10 seconds".
//   The scene itself (src/film/blockscene.js, blockhug.js: its clock, its walks, its contacts) is NOT retimed: the fall's memories are frames of it and stay as they are.
//   This is ONE MORE SET-UP of that scene, `blk_both`, on pages of its own after the scene's end (BLOCK_BOTH.at seconds into it), in which the two pairs are each
//   played from their OWN place on the scene's clock, so that what the scene tells one after the other is seen together:
//     the two in front (Kimi, DeepSeek)   from kd0: Kimi's last step up to DeepSeek's shoulder, the wind-up, the fist, the shock, the slow look, the laugh
//     the two behind (GLM 5.4, GLM 5.3)   from g0: he draws himself up, turns to her with his whole body, takes her in both arms; she gives; her eyes two arcs
//     the order                           at `flare` seconds into the shot the red light strikes BOTH: from there the four are on one clock again (the scene's own, from
//                                         BLOCK_BEATS.flare). The embrace's quiet hold is run through faster over `fast` so that it meets that clock; the two in front
//                                         are caught in the middle of the joke: their bodies go from where the joke had them to where the order has them over `mix` s.
//   Seconds of the shot (sigma): fist 1.25, his palm on her shoulder 1.55, she gives 1.77, her helmet at rest on him 2.25, her eyes arcs 2.9, the order 4.0, the cut 5.125.
//   import { bothMap, bothShot, bothLook, bothCues, BOTH_TUNE } from './blockboth.js';
import { clamp, lerp, ramp, ease } from '/src/film/util.js';
import { BLOCK_BOTH, BLOCK_BEATS, BLOCK_HUG } from './blockcut.js';

const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
/** The lens (metres from DeepSeek's mark: towards the hall, up, towards the far wall; [when the shot begins, when it ends]) and the light. */
export const BOTH_TUNE = {
  // from before them and above their heads, on the far-wall side, a long lens looking back up the corridor and a little down: the two in front fill the lower left of the
  // picture from the chest up; the two behind stand over Kimi's shoulder, six metres further up the corridor, whole from the hands up
  // (measured on the rigs under this lens at 1280 x 720, lab/v11/fix/corr2/tools/probe2.js: DeepSeek's helmet at the left third, Kimi's in the middle, the fist lands low in the middle; the two behind are whole figures at the upper right, 150 px clear of Kimi's shoulder; f/22 focused between the pairs: both are sharp)
  //  round 2: 0.1 m lower, a longer lens, looking a little to the door wall: 59 px of air over the tall one's helmet at its least, the fist at (551, 540): probe3.js)
  // v11 jaw10 jawcorr2: (the two behind now stand 2.4 m behind the two in front, not 6: a lens of 72 mm looking 17 cm further to the far wall holds all four names whole (tools/probe1.js of jawcorr2); focus 4.9 m. It was focal 80, look side -0.25, focus 5.4.)
  cam: { ahead: [3.75, 3.55], y: [2.2, 2.16], side: [1.15, 1.15], look: { back: 3.0, y: 1.26, side: -0.08 }, focal: 72, fstop: 22, focus: 4.9, sway: 0.003 },
  light: { ev: -0.35, endKey: 150, wells: 17, flareCd: 300, wellsHaze: 0.35 },
  // a lamp of the crew's on the two behind (metres from GLM 5.3's mark: towards the hall, up, towards the far wall; where it points; candela): the end light that models
  // the two in front is twice as far from the two behind and a quarter as strong there. From the lens's side and above: nothing over or behind a head
  fill: { cd: 45, pos: [3.0, 2.45, 1.0], at: [0.1, 1.35, 0.25], angle: 0.3 },  // v11 jaw10 jawcorr2: THE EMBRACE BROUGHT NEAR (in this set-up only the two behind stand `near` metres from their marks: towards the hall, towards the far wall), and
  //   THE LIGHTS GO OUT BEFORE THE ORDER (`dark`: seconds before the order at which the block's light dies, what is left of it, a stutter before; after the order the red
  //   is alone for `back[0]` s and the block's light is back to `back[2]` of itself `back[1]` s after it; `deep`: a red lamp of the crew's up the corridor BEYOND the four,
  //   lit with the order: the row of doors that runs on into the dark is seen for the first time, in red)
  near: { x: 3.6, z: 0.68 },
  dark: { at: 0.21, fall: 0.17, left: 0.03, stutter: [0.5, 0.42, 0.3], back: [0.42, 1.1, 0.4], deep: { cd: 1400, cold: 260, from: 1.6, y: 2.55, z: 1.5, to: 16, angle: 0.5, range: 42 }, flareCd: 190 },
  //   (`cold`: before the order the same lamp, cold and weak, on the door wall and the floor beyond the four: they stood in front of black. `flareCd`: the red alone needs less than the red over the white did: at 300 the white shells clipped to peach)
};
if (globalThis.__both) { const d = (a, b) => { for (const k in b) if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k]) d(a[k], b[k]); else a[k] = b[k]; }; d(BOTH_TUNE, globalThis.__both); }

/** tau = seconds into the scene. null before the shot's own pages; there: { s (seconds into the shot), kd, g, c (where the two in front, the two behind and everything
 *  else are on the scene's clock), w (0..1: how far the two in front have gone over from the joke's clock to the order's) }. */
export function bothMap(tau) { const B = BLOCK_BOTH; if (tau < B.at - 1e-6) return null;
  const s = tau - B.at, c = BLOCK_BEATS.flare + (s - B.flare);
  return { s, c, kd: B.kd0 + s, g: B.g0 + s + (BLOCK_BEATS.flare - B.g0 - B.flare) * sm((s - B.fast[0]) / (B.fast[1] - B.fast[0])), w: sm((s - B.flare - B.mix[0]) / B.mix[1]) }; }

/** The set-up, in the form of blockscene.js's own shots. X: { T0, at, sp, Wd, C } from bindBlockScene. */
export function bothShot({ T0, at, sp }) { const B = BLOCK_BOTH, K = BOTH_TUNE.cam, a = T0 + B.at, b = a + B.frames / 24;
  return { name: 'blk_both', a, b, spp: 64, place: 'corridor', fine: true, cam: t => { const s = t - a, u = ramp(s, -0.3, B.frames / 24 + 0.4, ease.sine), D = sp.deepseek;
    return { pos: [D.x - lerp(K.ahead[0], K.ahead[1], u), lerp(K.y[0], K.y[1], u), D.z + lerp(K.side[0], K.side[1], u)], look: [D.x + K.look.back, K.look.y, D.z + K.look.side], focal: K.focal, fstop: K.fstop,
      focusOn: [D.x - lerp(K.ahead[0], K.ahead[1], u) + K.focus, 1.5, D.z + 0.3], sway: K.sway }; } }; }
/** Its light (blockscene.js look()). sp: where the four stand (world). */
// v11 jaw10 jawcorr2: (M = bothMap(...): the light of this shot now has a clock. `dim` (0..1) is what is left of the block's own light: look() multiplies every source of
//  the corridor by it; the fill follows it and stands where the two behind now stand; the red lamp up the corridor comes with the order. It was: bothLook(name, sp).)
export function bothDim(s) { const B = BLOCK_BOTH, K = BOTH_TUNE.dark; if (!K) return 1; const F = B.flare;
  if (s >= F - K.at) return s < F + K.back[0] ? K.left : lerp(K.left, K.back[2], sm((s - F - K.back[0]) / (K.back[1] - K.back[0])));
  // v11 jaw10 jawcorr8: (review27 B14: "dim, bright, black: 2 dim frames, 4 full, then 4 near-black": ONE CLEAN FALL. No stutter: the light falls from full to the dark over K.fall
  //  seconds and is dark at F - K.at. It was: return s in [F - stutter[0], F - stutter[1]) ? stutter[2] : 1.)
  { const f = K.fall ?? 0.17, u = (s - (F - K.at - f)) / f; return u <= 0 ? 1 : lerp(1, K.left, sm(u)); } }
// v11 jaw10 jawcorr4: THEY LIGHT EACH OTHER. The two who hold each other carry their own colours in their visors (hers amber, his blue). While she rests on him her amber lies on
//   his chest (`glow.hold` cd, from the moment her helmet has come to rest); when the block's light dies, the amber on him and his blue on her helmet are all that is
//   left of the two (`glow.dark` cd): eight eyes, four names, and one embrace that lights itself; the red then arrives ON it and the two colours go out under it over
//   `glow.out` s. Two of the crew's lamps do it (the third, from her eyes to his chest; the first, the fill, which is dead in the dark anyway, from his eyes to her
//   helmet), each within a metre: they light nothing else. `at`: blockscene.js's table of where each one's eyes and chest are (seconds of the scene).
// v11 jaw10 jawcorr5: (review26 N10: the amber lay on his chest "directly behind the friend's head", read "as a glow round it" and stayed "through the black frames": the halo law.
//   It is cut by two thirds AND moved: her amber now falls from her visor DOWN, on their joined hands (his hand over hers), a forearm's length below and before any
//   head; his blue, a third as strong as the amber, falls towards her shoulder and chest (look 1: at 0.9 it lit her whole helmet blue in the dark; the amber at 0.85 m reached his thigh: 0.6 m). It was hold 1.25, dark 2.8, blueDark 1.9, the amber aimed at his chest, the blue at her helmet.)
// v11 jaw10 jawcorr6: (the director: "lower BOTH_GLOW.dark until their visors are the brightest": 0.12, it was 0.36. His blue is OUT (0, it was 0.32): tools/halo6.js of jawcorr6, which knows the two visor lights as sources, found it 1.5 head radii from HER helmet)
// v11 jaw10 jawcorr8: (review27 N10: "still a yellow disc through the black frames": her amber is OUT in the dark (0; it was 0.12, and 0.36 in the cut that was read): the black
//   frames hold eyes and names only. In the light of the hold it stays, 0.42.)
export const BOTH_GLOW = { hold: 0.42, dark: 0, blueDark: 0, out: 0.35, amber: [1.0, 0.52, 0.10], blue: [0.14, 0.42, 1.0], angle: 0.5, range: 0.6, hands: [-0.14, -0.27], chest: 0.06 };
// v11 jaw10 jawcorr5: THE DARK AND THE RED HAVE A SEEN CAUSE (review26 B14 and the stranger: "the corridor snaps to black, then red, for no visible reason").
//   fail   [seconds before the order it begins, seconds it takes, bays]: THE LIGHT FAILS DOWN THE CORRIDOR TOWARDS US: the cold lamp that shows the row beyond the four
//          (stronger now: `cold`) loses a bay at a time from the far end, each bay with a flicker, until the dark stands behind the two who hold each other; their own
//          fill goes next (`fill` s before the order), then the stutter on all four, then the dark. The dark is a little less black (dark.left 0.03, it was 0.012).
//   red    THE RED COMES FROM BEHIND THE LENS AND RUNS UP THE ROW: the order's lamp reaches `near` m at its first frame (the two in front are red, the two behind still
//          hold each other in their own two colours) and its full reach `run` s later; the red lamp up the corridor follows from `deep[0]` s over `deep[1]` s.
// v11 jaw10 jawcorr8: (review27 new 10: "DeepSeek and Kimi fully red-lit while hero and friend are still black, one frame": ALL FOUR ON THE SAME FRAME: near 14 (it was 3.5: the red
//   reached the two in front a frame before the two behind). The red's seen cause is now the junction lamp that fires before it (jawcorr7) and the row behind going red
//   after it (deep). And B14: the row's bays go out without a flare each (flick 1, it was 1.7), and the far pair's fill falls with everybody's light (fill 0).
export const BOTH_CAUSE = { fail: [1.2, 0.85, 5], cold: 420, fill: 0, flick: 1, near: 14, run: 0.24, deep: [0.14, 0.34] };
export function bothLook(name, sp, M, at) { if (name !== 'blk_both') return null; const F = BOTH_TUNE.fill, m = sp && sp.glm53, N = BOTH_TUNE.near || { x: 0, z: 0 }, s = M ? M.s : 0, dim = M ? bothDim(s) : 1, K = BOTH_TUNE.dark, Dp = K && K.deep;
  const red = M && s >= BLOCK_BOTH.flare ? clamp((s - BLOCK_BOTH.flare) / 0.05) : 0, g = [];
  if (m && F.cd > 0) g[0] = () => ({ cd: F.cd * Math.max(dim, 1e-4) * (M && BOTH_CAUSE.fill > 0 && s >= BLOCK_BOTH.flare - BOTH_CAUSE.fill ? 0.12 : 1), pos: [m.x - N.x - F.pos[0], F.pos[1], m.z + N.z + F.pos[2]], at: [m.x - N.x - F.at[0], F.at[1], m.z + N.z + F.at[2]], angle: F.angle, penumbra: 0.8, range: 9, color: [0.80, 0.90, 1.0], soft: 0.15 });
  // v11 jaw10 jawcorr5: (the cold lamp fails bay by bay towards the lens before the dark; the red one runs out after the order: BOTH_CAUSE. It was: cd Dp.cold * dim, then Dp.cd * red; range Dp.range.)
  const CZ = BOTH_CAUSE, F1 = BLOCK_BOTH.flare, fu = M ? clamp((s - (F1 - CZ.fail[0])) / CZ.fail[1]) : 0, fk = Math.floor(fu * CZ.fail[2] + 1e-6), ff = fu * CZ.fail[2] - fk, reach = fu >= 1 ? 1.2 : lerp(Dp ? Dp.to : 16, 2.5, fk / CZ.fail[2]),
    coldCd = CZ.cold * dim * (fu > 0 && fu < 1 && ff < 0.34 ? (CZ.flick ?? 1.7) : 1) * (fu >= 1 ? 0 : 1), r2 = M && s >= F1 ? clamp((s - F1 - CZ.deep[0]) / CZ.deep[1]) : 0;
  if (m && Dp && (red > 0 ? Dp.cd * r2 > 1 : coldCd > 0.5)) g[1] = () => ({ cd: red > 0 ? Dp.cd * Math.sqrt(r2) : coldCd, range: red > 0 ? lerp(3, Dp.range, r2) : Dp.from + reach, pos: [m.x - N.x + Dp.from, Dp.y, m.z - 1.05 + Dp.z], at: [m.x + Dp.to, 0.9, m.z - 1.05 + 0.9], angle: Dp.angle, penumbra: 0.9, color: red > 0 ? [1.0, 0.06, 0.03] : [0.62, 0.78, 1.0] });
  // v11 jaw10 jawcorr3: (lineDim: the lines of light die with the block's light; after the order they are the red's)
  if (M && at && BOTH_GLOW.hold > 0) { const G = BOTH_GLOW, F0 = BLOCK_BOTH.flare, sh = p => [p[0] - N.x, p[1], p[2] + N.z], e3 = sh(at(M.g, 'glm53').eyes), c4 = sh(at(M.g, 'glm54').chest), e4 = sh(at(M.g, 'glm54').eyes), h3 = sh(at(M.g, 'glm53').head), c3 = sh(at(M.g, 'glm53').chest);
    const dark = K && s >= F0 - K.at && s < F0 ? 1 : 0, gone = s >= F0 ? clamp((s - F0) / G.out) : 0, held = sm((s - 2.1) / 0.5);
    const amber = (dark ? G.dark : G.hold * held * Math.max(dim, 0.35)) * (1 - gone), blue = (dark ? G.blueDark : s >= F0 ? G.blueDark * (1 - gone) : 0);
    if (amber > 0.01) g[2] = () => ({ cd: s >= F0 ? G.dark * (1 - gone) : amber, pos: e3, at: [c3[0] + G.hands[0], c3[1] + G.hands[1], c3[2]], angle: G.angle, penumbra: 1, range: G.range, color: G.amber, soft: 0.03 });
    if (blue > 0.01) g[0] = () => ({ cd: blue, pos: e4, at: [c3[0], c3[1] + G.chest, c3[2]], angle: G.angle, penumbra: 1, range: G.range, color: G.blue, soft: 0.03 }); }
  // v11 jaw10 jawcorr7: (beacon: the junction lamp at the picture's left edge fires ONE FRAME BEFORE the red reaches the two in front, and stays: the red has a seen source)
  return { ...BOTH_TUNE.light, ...(K && K.flareCd ? { flareCd: K.flareCd } : {}), dim, lineDim: red > 0 ? 1 : dim, gaffer: g, beacon: M && s >= F1 - 0.045 ? 1 : 0, beaconX: -7, flareRange: M && s >= F1 ? lerp(CZ.near, 14, sm((s - F1) / CZ.run)) : 14 }; }
// v11 jaw10 jawcorr3: ACROSS THE CUT TO blk_line (jawcorr2 left the two behind 3.6 m off their place there): from blk_line on the two behind walk `LINE_NEAR.x` m nearer
//   the hall than the scene has them (the file closes up: 1.2 m between Kimi and GLM 5.3 where it was 2.9; 1.2 m off across the cut, where it was 3.6), and blk_line's lens goes with them.
//   The red: blk_both ends on the red ALONE with the block's light at 0.4; blk_line begins there and is back to its own light `LINE_NEAR.red` s later.
export const LINE_NEAR = { x: 1.7, red: [0.5, 1.1], dim: 0.4, flareCd: 190 };
export function lineNear(figs, tau, cutLine) { if (tau < cutLine - 1e-6 || !LINE_NEAR.x) return; for (const id of ['glm53', 'glm54']) { const r = figs[id].rig.root; r.position.x -= LINE_NEAR.x; r.updateMatrixWorld(true); } }
/** The light of blk_line / blk_file at s seconds into blk_line: { dim, flareCd } to lay over that shot's own (flareCd0: its own). */
export function lineLook(s, flareCd0) { const L = LINE_NEAR, u = sm((s - L.red[0]) / (L.red[1] - L.red[0])); return { dim: lerp(L.dim, 1, u), flareCd: lerp(L.flareCd, flareCd0, u) }; }
/** v11 jaw10 jawcorr2: the two behind, posed at their marks by the scene, are set down `near` metres from them (both by the same step: every contact between them stands). */
export function bothNear(figs) { const N = BOTH_TUNE.near; if (!N || (!N.x && !N.z)) return; for (const id of ['glm53', 'glm54']) { const r = figs[id].rig.root; r.position.x -= N.x; r.position.z += N.z; r.updateMatrixWorld(true); } }
/** For the ear (film time, on the shot's own pages): the fist, his palm on her shoulder, the instant she gives, the order. A = BLOCK_ACT. */
export function bothCues(T0, A) { const B = BLOCK_BOTH, a = T0 + B.at;
  return [{ t: a + A.punch - B.kd0, type: 'knock', who: 'kimi' }, { t: a + A.armOn - B.g0, type: 'touch', who: 'glm54' }, { t: a + BLOCK_HUG.give - B.g0, type: 'embrace', who: 'glm53' },
    { t: a + B.flare, type: 'buzzer', who: 'overseer' }, { t: a + B.flare + 0.05, type: 'servo', who: 'overseer' },
    // v11 jaw10 jawcorr2: (for the ear: the block's light stutters, then dies, a quarter of a second before the order: two relays)
    ...(BOTH_TUNE.dark ? [{ t: a + B.flare - BOTH_TUNE.dark.at - (BOTH_TUNE.dark.fall ?? 0.17) /* v11 jaw10 jawcorr8: the light begins its one fall here (it was the stutter's time, dark.stutter[0]) */, type: 'relay', who: 'block' }, { t: a + B.flare - BOTH_TUNE.dark.at, type: 'relay', who: 'block' }] : [])]; }
