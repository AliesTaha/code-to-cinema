// choiceshots.js (v11 round two, piece "choice"): the cameras of THE CHOICE and TIME (scenes 12 and 13 of notes/v11_screenplay_rev3.md), in the form of src/film/shots.js
// entries; their lighting rows; what each lifts out of the hall; and the proctor's walk, which a camera travels with. The acting is src/film/choice.js; every time
// and word is src/film/choicetime.js.
//   shots.js:     export const SHOTS = [ ..., ...choiceShots({ face, eyes, column }) ];      (they frame with that file's own face(), eyes() and column())
//   lighting.js:  Object.assign(SHOTS, CHOICE_LIGHT);
//   film.js:      Object.assign(HALL_SHOT, CHOICE_DRESS); FINE_SHOTS gets CHOICE_FINE; CHOICE_HIDE: the crowd's sitters a shot lifts out
// Like shots.js and hall2shots.js this file can be read outside the page (tools/v10.py reads the cut and the shots with node): it imports nothing that only a browser
// can load (the acting does: that is why it is another file).
import { T, SUBMIT, X, CM } from './story.js';
import { CAST, heroDesk, deskZ, HERO_ROW } from '../world/layout.js';
import { ramp, ease, lerp } from './util.js';
import { CHT } from './choicetime.js';
// v11 owner18 par: the three bands in which the three change their answers at once (src/film/parshots.js)
import { parShots, PAR_LIGHT, PAR_FINE, PAR_HIDE } from './parshots.js';
// v11 owner12 tear: her family in her mind: the reasoning's lens goes into the picture and out again (src/film/fammindplan.js)
import { reasonWarp } from './choicetime.js';
import { mindCam, FAM_T0 } from './fammindplan.js';
let REASON_CAM = null;
import { makeGait } from './gait.js';
// v11 r3 walk2: the proctor's walk is the black units' one walk (src/film/blackwalk.js)
import { blackScript, ENTRY } from './blackwalk.js';      // v11 owner10 walk2: ENTRY
export const CH_GAL = false;      // v11 next hall4r5: the gallery view of TIME in place of ch_t_track's first second (false = the film as it was)

const HZ = deskZ(HERO_ROW), DK = Object.fromEntries(CAST.map(c => [c.id, heroDesk(c)]));
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mix3 = (a, b, u) => [lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
// v11 choicefix: where a candidate's chest band is (src/char/namemark.js: on the chest's surface 0.109 m over the Spine2 joint and 0.070 m before it, at scale 1;
// lab/v11/fix/choicefix/tools/probe_band.js), read from the rig as the page has posed it (as shots.js reads a head's turn); bandHome: about where it is when the
// candidate sits at its glass (what a camera falls back on outside the page, and what it holds to sideways).
const rotQ = (q, v) => { const x = q.x, y = q.y, z = q.z, w = q.w, tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]); return [v[0] + w * tx + y * tz - z * ty, v[1] + w * ty + z * tx - x * tz, v[2] + w * tz + x * ty - y * tx]; };
export const bandOf = id => { try { const a = globalThis.film.actors[id], r = a.rig, s = a.s || 1, p = r.worldPos('Spine2'), o = rotQ(r.worldQuat('Spine2'), [0, 0.1089 * s, 0.0698 * s]); return [p.x + o[0], p.y + o[1], p.z + o[2]]; } catch (e) { return null; } };
const SCALE = { glm54: 1.06, glm53: 0.95, kimi: 1, deepseek: 1.02 };
export const bandHome = id => [DK[id].x, 0.46 + 0.555 * SCALE[id], HZ + 0.55 - 0.113];
/** Test hook: ?k={"chTrack":{"y":1.7}} lays values over a camera of this file (read from the page's film, as shots.js reads its head anchors). */
export const hook = n => { try { return (globalThis.film && globalThis.film.K && globalThis.film.K[n]) || {}; } catch (e) { return {}; } };

// ---- the proctor's walk ------------------------------------------------------------------------------------------------------------------------------------
// It comes along the cross aisle in front of the row, from the far end towards the central aisle, 0.44 m before the desks' fronts, and stops at the aisle corner of
// GLM 5.4's desk, turned to the candidate (from the candidate's own over-the-shoulder set-up, g12_third, it then stands behind the monitor).
// v11 choicefix: IT WALKS THE BLACK UNITS' OWN WALK (src/film/comingwalk.js, the piece `march`: the rig's motion-captured clip at full weight, the pelvis lifted to
// standing height and held level and square, heel first, a planted foot held at one point of the floor, the arms close), at THE COMING's own beat and stride
// (story.js CM.rate, CM.stride, CM.width: 0.85 m/s, a 0.73 m step every 0.86 s): one walk for the overseer in the whole film. It was a walk of this piece's own, on
// footprints (gait.js) with nearly all of the clip's pelvis laid over them: a 0.69 m step every 0.56 s, 1.25 m/s, and from this shot's lens "a brisk sashay" (the
// watcher: the pelvis swung, the shin kicked up behind, the bar rose and fell 15 px at every step). Then it turns to the candidate ON THE SPOT, in four steps (each
// foot twice, 60 degrees a time), the body's heading going round with them.
// z, x1: where it stands at last; run: metres it walks in the plan (it is already walking when the scene opens); turn: when each foot leaves the floor in the turn
// (seconds after it has come to rest), swing: how long each is in the air; s: its scale (androidlook.js OVERSEER_LOOK).
export const PROCTOR = { z: HZ - 0.75, x1: DK.glm54.x - 0.66, run: 7.5, turn: [0.3, 0.7, 1.1, 1.5], swing: 0.3, s: 1.07 };
PROCTOR.yaw1 = Math.atan2(DK.glm54.x - PROCTOR.x1, (HZ + 0.4) - PROCTOR.z);
let _walk = null;
/** The walk, built once: { G (gait.js: root, foot, phase, walkW, steps), t0 (it sets off), tw (it stands), tp (it has turned) } on the clock of TIME. It stands at CHT.time.stop. */
// v11 r3 walk2: THE ONE WALK (src/film/blackwalk.js). It was a walk from footprints (a step of 0.66 m every 0.56 s, 1.18 m/s, its body's speed going from 0.6 to 1.85
//   m/s inside every stride, then four steps round on the spot): the owner's "the evil proctor still walks with poopoo in pants". Now: the overseer's own walk, a
//   hair quicker than in THE COMING (PROCTOR.pace, 0.9 m/s: a step of 0.73 m every 0.81 s; it is already walking when the scene begins: G.root is good from before
//   the cut), its feet held where they land; it slows over a step and a half and stops at the desk's corner on its right foot, as that stride left it (the board's
//   order goes up as it gets there, as before: its last stride is down at CHT.time.stop); its left foot comes round and is set down turned to the candidate, its
//   right foot after it (two steps where there were four); it stands as the next scene finds it (src/film/taken.js: the same place, the same feet).
//   PROCTOR.step, .period, .w and .arms are no longer read. -> { G: the plan (root, foot, phase, w, steps), B (blackwalk.js: direction, style), t0, tw, tp }
// v11 owner10 walk2: (the owner, 30 Nov 11:20: "take the code of ... the initial walk ... at entry ... and literally give that code ... to the evil proctor's walk":
//  it walks the row as the four walk into the hall, the clip whole at its own speed and stride, 1.68 m/s (comingwalk.js ENTRY). It was 0.9 m/s.)
PROCTOR.pace = ENTRY.pace(PROCTOR.s); PROCTOR.run = 9.5;      // v11 owner10 walk2:
export function proctorWalk() { if (_walk) return _walk; const P = PROCTOR, make = (t0, first) => { const sc = blackScript({ x: P.x1 + P.run, z: P.z, yaw: -Math.PI / 2 }, { who: 'proctor', scale: P.s, entry: true /* v11 owner10 walk2: */ });
    // (the left foot leaves the floor a tenth of a second after the right has landed, as for its next stride, and comes ROUND instead: the turn begins inside the stop)
    const tw = sc.walk(t0, [['l', P.run]], { pace: P.pace, stride: ENTRY.k /* v11 owner10 walk2: */, moving: true, stop: true, close: false, first }), tt = tw + 0.1, tp = sc.turn(tt, P.yaw1, { to: { x: P.x1, z: P.z }, as: { spread: 0.11, footZ: 0.01, toe: 8 }, first: 'L', swing: 0.62, period: 0.74, swing2: 0.48, kh: 0.5, ks1: 0.9 });
    const B = sc.build(), n = B.steps.filter(q => q.t <= tw + 1e-6); return { G: B.plan, B, t0, tw, tp, tt, lastFoot: n.length ? n[n.length - 1].foot : 'R' }; };
  // (it stops on its RIGHT foot, the left a stride behind: the left is the one that comes round)
  let dry = make(0, 'R'); const first = dry.lastFoot === 'R' ? 'R' : 'L'; if (first !== 'R') dry = make(0, first); return (_walk = make(CHT.time.stop - dry.tw, first)); }
export const proctorAt = c => proctorWalk().G.root(c);

// ---- the cameras ----------------------------------------------------------------------------------------------------------------------------------------------------
/** The shots, for shots.js SHOTS. kit: shots.js's own framings ({ face, eyes, column }: a face from over its terminal, the middle of a candidate's eyes, the answer
 *  column from above). */
export function choiceShots({ face, eyes, column }) {
  const R = CHT.reason, TM = CHT.time, C = TM.cut, S = X.ch_reason, W = X.ch_time, at = k => W.a + C[k];
  const home = (A, id) => add(A.screen(id).c, [0, 0.208, 0.28]);      // where a seated candidate's eyes are when it sits at its glass (as shots.js face() has it)
  // 12b: one panel. The candidate square to the lens and in the MIDDLE THIRD of the frame: its helmet, its words, its name on its chest. The two at the sides are turned
  // a little inwards (the lens stands a hand's breadth to the outside of each), the one in the middle is square on.
  // (The lens does not copy a head's turn. face() aims where the eyes are, and the eyes stand 12 cm before the joint a head turns on: a look to one side took the whole
  // frame after it, name plate, shoulders and hall (the rough cut's "the lens copies the head"). The sideways part of the aim is taken at the joint instead: the head
  // turns inside a frame that holds, and the lens still goes down and up with a bow.) o: face()'s own options; cam: what face() made with them.
  const steady = (A, id, o, cam) => { const e = eyes(A, id), h = A.head(id), k = (o.follow ?? 0.9) * (hook('chSteady').k ?? 1) * (o.steady ?? 1) /* v11 owner12 tear: a set-up may ask for less of it (`steady`) */; return { ...cam, look: [cam.look[0] - k * (e[0] - h[0]), cam.look[1], cam.look[2]] }; };
  const faceS = (A, id, t, a, b, o) => steady(A, id, o, face(A, id, t, a, b, o));
  // v11 choicefix: (the panels were framed on the eyes: const panelCam = (x, side) => (t, A) => faceS(A, x.who, t, x.a, x.b + 0.6, { side, lift: 0.24, dist: 1.6, push: 0.08,
  //   focal: 66, fstop: 2.8, ex: 0.53, ey: 0.41, follow: 0.8 }). From there the foot of each chest band lay at or behind the top edge of its own terminal: GLM 5.3's,
  //   the small one's, was all but hidden ("only the top slivers of the letters show"). Now each panel is framed on its NAME: the lens stands 23 cm higher, so that it
  //   sees every band whole over the terminal (GLM 5.3's foot 14 mm clear, by the sight line), and is aimed so that the band's middle lies on the panel's middle line,
  //   its foot a tenth of the panel's height over the bottom edge, the same in all three; a little wider (62 mm), so that the longest name is 3 cm clear of the gutters;
  //   stopped down to f/4, since the band lies 10 cm behind the eyes the focus is on. The band is read from the rig (bandOf); it is followed up and down, not sideways.)
  const panelCam = (x, side) => (t, A) => { const id = x.who, o = { lift: 0.47, dist: 1.6, push: 0.08, focal: 62, v: 0.88 /* v11 par7: (0.93 was tried: it cut the names' feet) (0.75 held the mark under the name whole; review27 N56: "HALDEN's last letter touches the divider in the left and middle bands": a panel is a third of a frame wide and the mark stands at the chest's side: it cannot be whole in it. The frame stands higher: the name's foot is at the panel's foot and the mark is out) */ /* v11 par5: (was 0.84; review26 N56: "HALDEN chest logo cut by the bottom edge in all three") the frame stands a tenth lower: the mark under the name is whole */, follow: 0.85, f: 4, ...hook('chPanel') }, u = ramp(t, x.a, x.b + 0.6, ease.sine), d = o.dist - o.push * u;
    // v11 par2: (review24, finding 10: "three heads", unequal) THE THREE PANELS ARE ONE PICTURE AT ONE SIZE. The three are not one size (DeepSeek 1.02, Kimi 1, GLM 5.3 0.95) and
    //  every lens stood at one distance from the desk: the heads were 7 % apart and the eyes at three heights. Now each lens stands where the lens of a candidate of scale 1
    //  stood, measured from the chest band and in units of ITS candidate's size: head, eyes and name are the same size and at the same height in all three.
    //  (?k={"chPanel":{"eq":0}} = as it was: const pos = add(E0, [side, o.lift, -d]).)
    const E0 = home(A, id), B0 = bandHome(id), eq = o.eq ?? 1, sr = eq ? SCALE[id] : 1, B1 = [B0[0], 0.46 + 0.555, B0[2]], off = [E0[0] + side - B1[0], E0[1] + o.lift - B1[1], E0[2] - d - B1[2]];      // v11 par2:
    const pos = eq ? add(B0, [off[0] * sr, off[1] * sr, off[2] * sr]) : add(E0, [side, o.lift, -d]), B = bandOf(id) || B0, Bt = [B0[0], lerp(B0[1], B[1], o.follow), lerp(B0[2], B[2], o.follow)];      // v11 par2:
    const D = Math.hypot(pos[0] - Bt[0], pos[1] - Bt[1], pos[2] - Bt[2]), h = D * 36 / o.focal * 9 / 16, e = eyes(A, id);
    return { pos, look: add(Bt, [0, (o.v - 0.5) * h, 0]), focal: o.focal, fstop: o.f, focusOn: add(e, [0, 0, 0.012]), sway: 0.001 * d }; };
  // 13: the three from before the fourth desk, along the front of their row: three faces one behind the other, all turned this way
  const rowCam = (t, a, b, focal, dz, dy = 0 /* v11 owner27 clear7: */) => (A => { const u = ramp(t, a, b + 0.5, ease.sine), e = eyes(A, 'glm53'), o = { x: -0.3, y: 1.3, z: -0.5, lx: -0.64, lz: 0.5, f: 9, ...hook('chRow') };
    return { pos: [DK.glm54.x + o.x + 0.03 * u, o.y + dy, HZ + o.z + dz], look: [DK.kimi.x + o.lx, 1.19 + (o.ly ?? -0.06) /* v11 owner21 fixc: (rev_c 8: "ch_t_look: GLM 5.3 cut by the frame bottom") the lens looks 6 cm lower at the row: her band stands whole, clear of the frame's edge */ + (e[1] - 1.17) * 0.7, HZ + o.lz], focal: o.focal || focal, fstop: o.f, focusOn: add(e, [0.25, 0, 0]), sway: 0.002 }; });
  // v11 choicefix: the shock. The same three from the same side, but WIDER and from a little higher, and the lens holds: GLM 5.3's desk top is in the frame (its hands
  // come down on it), its chair behind it, and it rises INTO the frame; the two beyond it are whole from the chest up. (It was the row shot again, 85 mm, a hand nearer:
  // "the picture after the shock is the picture before it with one head nearer".)
  const shockCam = (t, A) => { const u = ramp(t, at('shock'), at('end') + 0.5, ease.sine), o = { x: -0.45, y: 1.55, z: -0.62, lx: -0.727, ly: 0.94, lz: 0.48, f: 8, focal: 48, ...hook('chShockCam') }, e = eyes(A, 'glm53');
    // v11 jaw10 jawdecide: THE LENS STARTS AT THEM ON THE CUT: it opens a third wider (36 mm) and comes in to the set-up's own 48 mm in seven frames, as their eyes jump and
    //  their heads go back, then goes on in a little, slowly (to 50 mm). The place and the aim are the set-up's own; it ends on the frame that was held before.
    const jz = hook('jaw'), s = t - at('shock'), zin = ramp(s, 0, (jz.zoomT ?? 7) / 24, ease.out), focal = jz.noZoom ? o.focal : lerp(jz.zoom0 ?? 36, o.focal, zin) + (jz.creep ?? 2) * ramp(s, 7 / 24, at('end') - at('shock') + 0.4, ease.sine);
    return { pos: [DK.glm54.x + o.x + 0.03 * u, o.y, HZ + o.z], look: [DK.kimi.x + o.lx, o.ly, HZ + o.lz], focal, fstop: o.f, focusOn: add(e, [0.25, 0, 0]), sway: 0.002 }; };
  const shots = [
    // 12a. From GLM 5.4, looking past the lens at its friend (it stands to the right of the middle: the room is on the side it looks to, and the lens goes that way),
    // along its look to GLM 5.3; there the lens settles and goes slowly in.
    // v11 owner12 tear: (the lens as it was is `cam0`, on the scene's own second (it stops with the scene); `cam` carries it into the picture in her mind and out again: fammindplan.js)
    { name: 'ch_reason', a: S.a, b: S.b, spp: 64, focusId: 'glm53', cam: /* v11 owner18 fam2: the lens stays on her: no move into the picture (it was mindCam(REASON_CAM(t, A), t - S.a, eyes(A, 'glm53'))) */ (t, A) => REASON_CAM(t, A), cam0: (t, A) => REASON_CAM(t, A), mind: A => eyes(A, 'glm53') },
    ...((REASON_CAM = (t, A) => { const tau = reasonWarp(t - S.a), u = ramp(tau, R.pan[0], R.pan[1], ease.inOut), ul = ramp(tau, R.pan[0] - 0.08, R.pan[1] - 0.12, ease.inOut), inn = ramp(tau, R.pan[1] - 0.3, R.len + 0.6, ease.sine);
        const h4 = home(A, 'glm54'), h3 = home(A, 'glm53'), aim = id => { const e = eyes(A, id); return [A.head(id)[0], e[1], e[2]]; }, e4 = mix3(h4, aim('glm54'), 0.8), e3 = mix3(h3, aim('glm53'), 0.8), o = hook('chReason');      // (aim: sideways at the joint a head turns on, as `steady` below)
        // v11 choicefix: (it settled at add(h3, [-0.3, 0.1, -1.28 + 0.4 * inn]) with the eyes 7 % of the frame's height under its middle: GLM 5.3 thought for ten seconds
        // with no name in the frame, its chest band under the frame's foot and, from that height, behind the top of its terminal besides. Now the lens rises as it
        // travels (45 cm over the eyes' home: from there the band's letters clear the terminal), settles further off (1.55 m going in to 1.36; it was 1.28 going in to 0.88, and the band cannot be in a frame as close as that), and holds the eyes a little over the frame's middle: helmet and name are both whole, the name at the foot of the frame from the moment the
        // lens arrives. Its words are set half as large again on its glass for this (choicetime.js CH_BIG), so that they are no smaller in the frame than they were)
        const p0 = add(h4, [0.78, 0.12, o.z0 ?? -1.42 /* v11 owner21 fixb: was -1.22: its band was cut by the frame's foot for 21 frames */]), p1 = add(h3, [o.x1 ?? -0.14, (o.y1 ?? 0.2) - (o.dy ?? 0.02) * inn, (o.z1 ?? -0.7) + (o.inn ?? 0.05) * inn]) /* v11 owner27 clear4: (were x1 -0.3, y1 0.45, dy 0.06, z1 -1.55, inn 0.19) the fault hunt on cut r2z, #9: her words "about 25 px high on a 1080 frame: double the type (frame the visor closer if needed)": the lens settles at 0.70 m going in to 0.65 (first tried at 0.84: her name band stood sliced by the frame's foot), on the same line to her eyes; her name is under the frame now */, pos = mix3(p0, p1, u), E = mix3(e4, e3, ul), d = Math.hypot(pos[0] - E[0], pos[2] - E[2]), w = d * 36 / 75, h = w * 9 / 16;
        return { pos, look: add(E, [lerp(o.x0 ?? 0.16, 0.03, ul) * w, -lerp(o.v0 ?? 0.10 /* v11 owner21 fixb: was 0.07 */, o.v1 ?? 0.12 /* v11 owner27 clear4: (was 0.15) */, ul) * h, 0]), focal: 75, fstop: lerp(2.8, o.f1 ?? 4, ul), focusOn: add(E, [0, 0, 0.012]), sway: 0.001 }; }), []),
    // 12b. (left, middle, right: story.js EDL lists them in that order)
    { bare: true, alone: true /* v11 par5: (review26 N56: "left and middle bands near-black backgrounds, right band a bright hall") one ground for the three: no hall, no crowd */, name: 'ch_pL', a: X.ch_pL.a, b: X.ch_pL.b, spp: 56, focusId: 'deepseek', cam: panelCam(X.ch_pL, 0.1) },
    { bare: true, alone: true /* v11 par5: (review26 N56: "left and middle bands near-black backgrounds, right band a bright hall") one ground for the three: no hall, no crowd */, name: 'ch_pM', a: X.ch_pM.a, b: X.ch_pM.b, spp: 56, focusId: 'kimi', cam: panelCam(X.ch_pM, 0) },
    { bare: true, alone: true /* v11 par5: (review26 N56: "left and middle bands near-black backgrounds, right band a bright hall") one ground for the three: no hall, no crowd */, name: 'ch_pR', a: X.ch_pR.a, b: X.ch_pR.b, spp: 56, focusId: 'glm53', cam: panelCam(X.ch_pR, -0.1) },
    // 12c. Each a little wider than the old portraits: the shoulders are in it, and the arm that goes for the pen. The first two from the pen's side; the small one from
    // the side of the friend it looks at.
    { name: 'ch_kimi', a: X.ch_kimi.a, b: X.ch_kimi.b, spp: 56, focusId: 'kimi', cam: (t, A) => faceS(A, 'kimi', t, X.ch_kimi.a, X.ch_kimi.b + 0.4, { side: 0.36, lift: 0.12, dist: 1.22, focal: 85, ex: 0.42, ey: 0.44, push: 0.06, follow: 0.8 }) },
    { name: 'ch_deep', a: X.ch_deep.a, b: X.ch_deep.b, spp: 56, focusId: 'deepseek', cam: (t, A) => faceS(A, 'deepseek', t, X.ch_deep.a, X.ch_deep.b + 0.4, { side: 0.44, lift: 0.1, dist: 1.26, focal: 85, ex: 0.44, ey: 0.44, push: 0.05, follow: 0.8 }) },
    { name: 'ch_g53', a: X.ch_g53.a, b: X.ch_g53.b, spp: 56, focusId: 'glm53', cam: (t, A) => faceS(A, 'glm53', t, X.ch_g53.a, X.ch_g53.b + 0.4, { side: -0.5, lift: 0.1, dist: 1.16, focal: 85, ex: 0.49, ey: 0.44, push: 0.07, follow: 0.8, ...hook('chG53') }) },
    // DeepSeek's sheet, from before its hand takes the pen: the story's own sheet shot begins later (shots.js `deepseek_sheet`, which the strikes are timed by): this is
    // the same frame for the seconds before it.
    { name: 'deepseek_sheet0', a: X.ch_deep.at + CHT.deep.len, b: T.deepseek + 5.0, spp: 56, focusId: 'deepseek', cam: (t, A) => column(A, 'deepseek', t, T.deepseek + 5.0, SUBMIT.deepseek + 0.3, { y: 96, w: 0.25, push: 0.006 }) },
    // 12d. The fourth, from the paper's side.
    // v11 owner18 decide: ("Text centred": the lens stands BEFORE the face, 14 cm to the paper's side, and the face in the frame's middle. It was side: 0.46, ex: 0.45)
    { name: 'ch_g54', a: X.ch_g54.a, b: X.ch_g54.b, spp: 64, focusId: 'glm54', cam: (t, A) => faceS(A, 'glm54', t, X.ch_g54.a, X.ch_g54.b + 0.4, { side: 0.14, lift: 0.14, dist: 0.7 /* v11 owner27 clear6: (was 1.1) Do I lie too? / It would stop. stood about 25 px at 1080: the lens is nearer (a wider band did not enlarge these pieces: tried, CH_BIG 1.7, no change) */, focal: 85, ex: 0.5, ey: 0.66 /* v11 owner27 clear6: (was 0.54: at 0.7 m his line stood on the frame's top edge) */, push: 0.07, follow: 0.8, ...hook('chG54') }) },
    // 13. TIME. Along the back of the row, over the sitters' heads, with the proctor: a helmet and a shoulder go through the near frame, each one's glass (ACCEPTED)
    // beyond it, the black figure beyond the monitors, and over everything the board. The lens stops behind the fourth; the figure goes on to the desk's corner and turns.
    // v11 next hall4r5: ch_t_gal (OFFERED: CH_GAL at the head of this file; no length changes): THE FIRST SECOND OF TIME FROM THE GALLERY (the east one, 9.2 m up,
    //   21 mm): TIME on the board, the vault and its portals level with the lens, the hall seated below, the black unit setting out along the aisle.
    ...(CH_GAL ? [{ name: 'ch_t_gal', a: at('track'), b: at('track') + 1, spp: 56, cam: t => { const k = ramp(t, at('track'), at('track') + 1.3, ease.sine);
      return { pos: [11.9, 9.2, -6.0 - 0.8 * k], look: [-3.0, 8.4, -75], focal: 21, fstop: 5.6, focusOn: [0, 6, -45], sway: 0.004 }; } }] : []),
    { name: 'ch_t_track', a: at('track') + (CH_GAL ? 1 : 0), b: at('two'), spp: 56, cam: (t, A) => { const c = t - W.a, p = proctorAt(c), o = { y: 1.75, z: 1.9, ly: 1.3, focal: 21, off0: 0.5, ...hook('chTrack') }, xc = p.x + lerp(o.off0, DK.glm54.x + 0.52 - PROCTOR.x1, ramp(c, TM.stop - 2.0, TM.stop + 0.1));
        return { pos: [xc, o.y, HZ + o.z], look: [xc - 0.3, o.ly, HZ - 2.2], focal: o.focal, fstop: 4, focusOn: [p.x, 1.5, p.z], sway: 0.003 }; } },
    // The two of them, from the cross aisle before the next desks (the pen scene's own place, shots.js TEN_ROW): the candidate at its desk in its lamp's light, looking
    // up; over the corner of the desk the proctor, black against the hall, its bar on the candidate; it leans in. The pen comes away from the sheet and is laid down.
    { name: 'ch_t_two', a: at('two'), b: at('look'), spp: 64, focusId: 'glm54', cam: (t, A) => { const u = ramp(t, at('two'), at('look') + 0.5, ease.sine), o = { x: 2.9, y: 1.3, z: -1.9, lx: -0.34, ly: 1.36, lz: -0.12, focal: 56, ...hook('chTwo') } /* v11 owner18 decide: a little nearer (56 mm; it was 48, lx: -0.3, ly: 1.24, lz: -0.2): the wrist and the finger that taps it are the picture */, e = eyes(A, 'glm54');
        return { pos: [DK.glm54.x + o.x - 0.1 * u, o.y, HZ + o.z + 0.07 * u], look: [DK.glm54.x + o.lx, o.ly, HZ + o.lz], focal: o.focal, fstop: 4, focusOn: [e[0], e[1], e[2]], sway: 0.003 }; } },
    // The three look at it.
    { name: 'ch_t_look', a: at('look'), b: at('decide'), spp: 64, focusId: 'glm53', cam: (t, A) => rowCam(t, at('look'), at('decide'), 75, 0, 0.15 /* v11 owner27 clear7: (fault N80: 'a blank black monitor back fills the centre of ch_t_look') the lens stands 15 cm higher and looks down the row over the monitor: it is at the frame's foot, the three name bands are in the frame */)(A) },
    // Its face as it decides: the film's own set-up for it (shots.js x_decide), kept.
    { name: 'ch_t_decide', a: at('decide'), b: at('shock'), spp: 64, focusId: 'glm54', cam: (t, A) => faceS(A, 'glm54', t, at('decide') - 0.8, at('shock') + 0.4, { side: 0.1, lift: 0.0, dist: 0.5, push: 0.03, focal: 105 /* v11 owner21 clear2: (were dist 0.84, push 0.04, 85 mm, ey 0.62) the stranger's review, finding 5: its words at twice the size: the near lens of the fork; its eyes lower in the frame, the words over them */, ex: 0.6 /* v11 owner21 clear2: (was 0.5) the frame stands a tenth to its right: a lit shade stood against the edge of its helmet at the frame's right edge */, ey: 0.74 /* (the eyes under the frame's middle: its words, which stand over them, are whole and a tenth of the frame under its top edge) */, fstop: 5.6, ...hook('chDec') }) },      // v11 owner18 decide: "Text centred": the lens before the face (side 0.1; it was 0.5, ex 0.45, ey 0.42) and the frame held on the head (steady 0.4 is gone: the head comes round to the lens inside a frame that holds)
         // v11 owner12 tear: fstop 5.6 (it was the set-up's 2.8: 2 cm of depth at 0.8 m, and the words stand on a pane that curves away 3 cm); steady 0.4: the lens goes most of the way with its head sideways, so that while it is still turned to its friends the pane, and the first of its words, are in the frame (they stood at the frame's left edge)
    // The three again, the same place, nearer.
    // v11 choicefix: (it was: cam: (t, A) => rowCam(t, at('shock'), at('end'), 85, 0.04)(A))
    { name: 'ch_t_shock', a: at('shock'), b: at('end'), spp: 64, focusId: 'glm53', cam: shockCam },
    // v11 choicefix: THE FORM begins on the row from behind, where the tracking shot came to rest, a little nearer: the candidate's back and its glass with the form on
    // it, the proctor over the desk beyond the monitor, its bar going down to that glass, and beside the candidate GLM 5.3 sinking back into its chair ("he picks the
    // answers, submits them. Proctor looks at the screen"). The film's own over-the-shoulder set-up (shots.js g12_third) begins where this ends.
    { name: 'ch_f_wide', a: X.g12.a, b: X.g12.a + CHT.form.wide, spp: 56, cam: (t, A) => { const u = ramp(t, X.g12.a, X.g12.a + CHT.form.wide + 0.6, ease.sine), o = { x: 0.85, y: 1.66, z: 1.62, lx: 0.58, ly: 1.2, lz: -2.2, focal: 20.5, ...hook('chForm') };
        return { pos: [DK.glm54.x + o.x - 0.03 * u, o.y, HZ + o.z - 0.05 * u], look: [DK.glm54.x + o.lx, o.ly, HZ + o.lz], focal: o.focal, fstop: 4, focusOn: [PROCTOR.x1, 1.5, PROCTOR.z], sway: 0.003 }; } },
  ];
  // v11 owner18 par:
  shots.push(...parShots({ faceS, hook, eyes, scale: SCALE /* v11 par2: the bands' eyes are framed on the eyes themselves, at one size */ }));
  return shots;
}

// ---- light, dressing, helmets ----------------------------------------------------------------------------------------------------------------------------------
/** Rows for lighting.js SHOTS (its own terms). */
export const CHOICE_LIGHT = {
  // (tele: the board is a lamp 22 m wide, and a level face that looks straight down the hall mirrors it: a pale rectangle in the middle of the visor, in the middle of
  //  its words. In these shots the board gives a tenth of the light it gives a face elsewhere, and the candidate's own glass, which is white, fills from below instead.
  //  door, lobby: the lit door at the hall's far end stood as a pale slab beside a head: down)
  // v11 choicefix: (env: 0 wherever words stand in a visor: the hall's captured surroundings are mirrored in the pane, and in them the board is a pale rectangle with
  //  the eye in it, in the middle of the glass, exactly where the words are drawn: behind "10x", behind "The honest", through Kimi's "sandbag." It is not the board's
  //  LIGHT (`tele`, which the piece had already cut to 0.06 for this) and not the terminal's own mirror image: lab/v11/fix/choicefix/sheets/visor_reflection_*.jpg. The
  //  enamel is all but the same without it.)
  ch_reason: { kind: 'face', tele: 0.06, scr: 0.7, door: 0.05, lobby: 0.3, env: 0, paneCut: 1 /* v11 owner27 clear5: (fault B15: a lamp's glint on '10x': no punctual lamp is mirrored in the pane in this shot: lighting.js paneCut) */ },
  // v11 choicefix: (pend: 0 in the three panels: the pendants over the row are spot lamps whose place is moved a little in every sub-frame (hall.js: soft shadows), and
  //  the glass of a name band is a mirror: each pendant stood in it as a row of orange points, and a chest that moved drew that out to a stroke across DEEPSEEK's V4
  //  and KIMI's 3.1. Without the pendants' light the picture is otherwise the same: lab/v11/fix/choicefix/sheets/glint_*.jpg)
    // (tele: 0 in the panels, it was 0.06: the board's own light is a lamp with four corners, and what was left of it still stood in each pane as a faint grey
  //  rectangle between the eyes: lab/v11/fix/choicefix/sheets/visor_reflection_board_light.jpg)
  // (lamps: 0 in the panels: this lens stands higher than the one it replaced, to hold the name band over the terminal, and from there the lit desks of the rows
  //  behind lay as warm bars round the three heads, one of them on GLM 5.3's helmet. No lamp over or behind a head: lab/v11/fix/choicefix/sheets/panel_warm_bars_*.jpg)
  ch_pL: { kind: 'face', door: 0.05, lobby: 0.3, tele: 0, scr: 0.7, pend: 0, env: 0, lamps: 0, paneCut: 1 /* v11 owner27 clear5: */ }, ch_pM: { kind: 'face', door: 0.05, lobby: 0.3, tele: 0, scr: 0.7, pend: 0, env: 0, lamps: 0, paneCut: 1 /* v11 owner27 clear5: */ }, ch_pR: { kind: 'face', door: 0.05, lobby: 0.3, tele: 0, scr: 0.7, pend: 0, env: 0, lamps: 0, paneCut: 1 /* v11 owner27 clear5: */ },
  ch_kimi: { kind: 'face', tele: 0.06, scr: 0.7, door: 0.05, lobby: 0.3 }, ch_deep: { kind: 'face', tele: 0.06, scr: 0.7, door: 0.05, lobby: 0.3 }, ch_g53: { kind: 'face', tele: 0.06, scr: 0.7, door: 0.05, lobby: 0.3 },
  // v11 owner18 decide: (tele 0 in GLM 5.4's two close shots, as in the panels: its face is level and square to the lens, and the board's light stood in the pane as a pale
  //  rectangle between its eyes. It was tele: 0.06 here and tele: 0.12 in ch_t_decide, which also had no door / lobby row)
  ch_g54: { kind: 'face', tele: 0, scr: 0.7, door: 0.05, lobby: 0.3, env: 0, paneCut: 1 /* v11 owner27 clear5: (fault B3: a glint on the I of its line) */ }, deepseek_sheet0: { kind: 'paper' },
  ch_t_gal: { kind: 'hall', ev: 0.35, crowdScr: 4 },      // v11 next hall4r5:
  ch_t_track: { kind: 'hall', ev: 0.35, crowdScr: 4, row: 60, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15 },
  // v11 choicefix: (the form from behind the row: lit as the tracking shot)
  ch_f_wide: { kind: 'hall', ev: 0.35, crowdScr: 4, row: 60, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15 },
  // (the proctor is a black shape against the hall: a cold lamp beyond its shoulder draws its edge and no more; the candidate sits in its own lamp)
  // v11 choicefix: (the rim was 9 lux from behind it on the lens' left, and drew next to nothing: "a black shape on a nearly black hall: the slow lean, which is the
  //  threat, is hard to see". Now 40 lux from the board's side, behind it on the lens' right: a cold edge down the back of its helmet, its shoulder and its back, so
  //  that the lean has an outline. It was: rim: 9, rimBack: 0.9, rimSide: -0.5, rimUp: 0.5, rimReach: 0.7)
  ch_t_two: { kind: 'face', ev: 0.25, tele: 1.4, rim: 40, rimAt: [PROCTOR.x1, 1.78, PROCTOR.z], rimBack: 0.4, rimSide: 0.8, rimUp: 0.4, rimAim: -0.1, rimAngle: 0.6, rimReach: 1.0, rimHaze: 0, kick: 5, tapReach: 0.7, tap: 22 /* v11 owner27 fight8: (review24 fault 34 / review25: "the proctor's fingertips blown white") the wrist's cold spot is half as strong and stands further off (it was tap: 45 at lighting.js's own reach, 0.5) */ /* v11 owner18 tap: (120 lux made the forearm white: look 1) a cold edge light on its forearms and hands while it taps its wrist: they were black on a dark hall (lighting.js `tap`) */ },
  // (the row's lamp and the rim at half of what the hall's other row shots have: the nearest helmet's crown burned out and bloomed, a warm fringe round the top of a head)
  ch_t_look: { kind: 'hall', ev: 0.25, row: 45, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15, crt: 0.6, moonEl: 23, crowdScr: 3, rim: 5, kick: 5 }, ch_t_decide: { kind: 'face', tele: 0, scr: 0.6, env: 0, door: 0.05, lobby: 0.3, paneCut: 1 /* v11 jaw10 jawdecide: no lamp's pin-point on its pane: the red and the blue of jawdecide.js light its shell, and its words stand on clean glass */ },
  ch_t_shock: { kind: 'hall', ev: 0.25, row: 45, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15, crt: 0.6, moonEl: 23, crowdScr: 3, rim: 5, kick: 5 },
};
/** Rows for film.js HALL_SHOT: lamps and the lit dial a shot lifts out so that none stands over or behind a head. */
export const CHOICE_DRESS = {
  // (found with lab/v11/fix/choice/tools/lamps.sh, which projects every pendant and wall lamp into a shot and lists those within a head or two of a head)
  ch_reason: { hideBulkheads: [0, 1, 11] },      // 0 stood straight behind GLM 5.4's helmet as the shot opens, 1 beside it; 11 a head's width from GLM 5.3's
  ch_g54: { hideBulkheads: [0, 1] },             // the same two, beside its helmet
  ch_t_track: { hidePendants: [20, 22], hideBulkheads: [9, 10] },      // two pendants in a line over the proctor's head as it walks; wall lamp 10 behind its helmet where it stops, 9 beside it
  // v11 choicefix: (the form from behind the row: the same lamps out as where the tracking shot ends)
  ch_f_wide: { hidePendants: [20, 22], hideBulkheads: [8, 9, 10] },      // (and wall lamp 8, which stood 1.7 head radii beside the proctor's helmet: tools/lamps.sh)
  ch_t_two: { hideBulkheads: [2, 3, 4], bannerLamp: 0.12 },      // wall lamp 4 beside the proctor's head, 3 over the candidate's, 2 a glow against the candidate's helmet; and a banner's lit ring hung over that helmet
  ch_t_decide: { hideBulkheads: [0, 1, 2], hidePendants: [0, 1, 2] /* v11 owner21 clear2: (was [0, 2]) in the near lens a lit shade stood against the edge of its helmet */ /* v11 owner18 decide: from before the face pendant 0 stood over the helmet's shoulder, 2 beyond it (lab/v11/fix/choice/tools/lamps.js) */ },     // 0 stood straight behind its helmet, 1 at the helmet's edge, 2 came into the frame's edge beside it when it looks up (the film's own x_decide has all three)
};
/** v11 choicefix: desk lamps a shot swings aside, radians about the lamp's own foot (choice.js `frame` does it, in every frame of the film, as film.js swings the
 *  candidate's own in `exit` and files2.js its friend's): by shot name, { candidate: radians }. */
export const CHOICE_LAMP = { ch_t_look: { kimi: 0.6 } };      // (Kimi's lamp: its shade stood before DeepSeek's chest and name in the row shot)
/** v11 choicefix: where the paper's glow under GLM 5.4's lamp stands in a shot, metres from its own place along the desk (choice.js `frame`): by shot name, { dx, dz }. */
export const CHOICE_BOUNCE = { ch_t_decide: { dz: 0.2 } };      // (20 cm nearer the sitter: the point of light is at the pane's rim or off it; 14 cm either way along the desk put it on the words or between the eyes)
/** The shots in which the candidates wear the fine helmet (film.js FINE_SHOTS). */
export const CHOICE_FINE = ['ch_reason', 'ch_pL', 'ch_pM', 'ch_pR', 'ch_kimi', 'ch_deep', 'ch_g53', 'ch_g54', 'ch_t_two', 'ch_t_look', 'ch_t_decide', 'ch_t_shock'];
/** The crowd's sitters a shot lifts out (film.js: crowd.setInstance(i, { visible })): those of the next row that would stand as a second head behind a candidate's. */
export const CHOICE_HIDE = { ch_pL: [206], ch_pM: [205], ch_pR: [204], ch_t_look: [204, 205, 206], ch_t_shock: [204, 205, 206] };      // (crowd instance = row x 14 + 7 + j on the candidates' side: 203 .. 206 sit behind GLM 5.4, GLM 5.3, Kimi, DeepSeek)
// v11 owner18 par: the light, the fine helmets and the lifted sitters of the three bands (src/film/parshots.js)
Object.assign(CHOICE_LIGHT, PAR_LIGHT); CHOICE_FINE.push(...PAR_FINE); Object.assign(CHOICE_HIDE, PAR_HIDE);
