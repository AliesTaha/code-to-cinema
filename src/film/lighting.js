// lighting.js: the film's light balance and grade, in one place. The gaffer's and the colourist's file.
//   LIGHT   the base levels film.js applies when it builds the world (override from the page with ?k={"pendant":0.3,...}).
//   GRADE   the base FilmLook settings (see src/engine/filmlook.js for every parameter).
//   gradeFor(shot, t, F) -> FilmLook overrides for this instant (after the shot's own `grade`), or null.
//   lightsFor(F, shot, t)   called once per frame, after everything else in film.js: sets every level for the shot. A pure function of t and the shot:
//     every value is set from scratch on every call (the only things kept are the base values read once from the built world, and four lights made once).
//
// How a frame is lit. The looks below are rows of plain numbers, most of them multipliers on LIGHT: BASE, then one row per kind of shot (the hall
//   seen towards the telescreen or back towards the door, a face, a screen insert, paper, keys, the vault, the hall behind the chart), then one per
//   named shot. Shot names come from shots.js; an unknown name falls back on its ending (_face, _insert, _sheet ...) or on `hall`. Events (lightning,
//   the lamp and the pendant dying, the verdict, the closing chart) are functions of t from story.js laid over the rows.
//   Four lights of my own, none casting shadows, all at zero when not in use: `rim` and `kick` are placed from the camera's side of the subject for
//   every frame (behind a head, never in front of it) and reach only just past it; `row` backlights the candidates' row, or, in wides that look at the
//   telescreen, is a cold top light from high over that end; `far` is a small hard source at the top of the telescreen that gives the wet aisle its
//   streak. The haze shows at most 8 lights, so which lights it shows is chosen per shot too. `steel` draws the cold sources from blue to blue-grey.
// Debug from the page: ?k={"g":{"pend":0,"tele":0}} multiplies whole groups of sources (pend, tele, moon, lobby, bulk, amb, field, lamp, crt, scr, mine)
//   so one source can be looked at alone; ?k={"L":{"tele":2}} overrides look values for every shot; ?k={"S":{"vault":{"fog":0.5}}} for one shot;
//   ?k={"V":{"vault":[{},{"fog":0.5},{"fog":0.3}]}} renders variant n of a shot at times whose hundredths digit is n (162.50, 162.51, 162.52);
//   ?k={"G":{"halation":0.3}} tries grade values; ?k=<lab/polish/light/before.json> shows the film as it was lit before this file was written.
import * as THREE from 'three';
import { T, frozenTime } from './story.js';
import { CAST, HALL, heroDesk } from '../world/layout.js';
import { ramp, ease, lerp, hash1 } from './util.js';
import { poseAll, lampLevel } from './direction.js';
// v11 hall2: the lighting rows of the hall on its feet (src/film/hall2shots.js HALL2_LIGHT)
import { HALL2_LIGHT } from './hall2shots.js';
// v11 r2 coming: the rows of THE COMING, and the board going red inside its first shot (src/film/comingshots.js)
import { COMING_LIGHT, comingLook } from './comingshots.js';

export const LIGHT = { exposure: -0.2, env: 0.3, pendant: 0.06, ambient: 0.3, bulkhead: 0.8, lobby: 0.3, bounce: 0.6, tele: 6.0, teleGlow: 0.012, moon: { azimuth: 14, elevation: 30, intensity: 5 }, moonFog: 4.8,
  fog: 0.011, fogAmbient: [0.0016, 0.0028, 0.0045], field: 0.45, heroLamp: 1,
  lamps: 1.6,      // the 444 crowd desk lamps (x their built candela)
  crt: 0.4,        // the candidates' screen-glow lights (x built): the phosphor is a fill under the lamp, not the key
  door: 0.6,       // the over-bright lobby backdrop seen through the doors (x built)
  glass: 3,        // the window glass (x built; the moon is kept low on surfaces, so the glass and the haze are brought back up)
  steel: 0.9 };    // 0 = the cold sources as built (a saturated blue), 1 = steel: the telescreen's lamps and the moon are drawn towards blue-grey
export const GRADE = { contrast: 1.22, saturation: 1.12, vignette: 0.36, grain: 0.04, halation: 0.2, bloomMix: 0.06, distortion: 0.03, ca: 0.0012 };

// ---- the looks: multipliers on LIGHT unless noted ---------------------------------------------------------------------------------------
const COLD = [0.66, 0.80, 1.0], PHOSPHOR_AMBER = [1.0, 0.45, 0.11], PHOSPHOR_WHITE = [0.80, 0.90, 1.0], TUNGSTEN = [1.0, 0.70, 0.44], TELE_TINT = [[0.18, 0.47, 1.0], [0.46, 0.69, 1.0]], TELE_RED = [1.0, 0.11, 0.05], MOON_COL = [[0.346, 0.527, 1.0], [0.54, 0.73, 1.0]];      // built colour -> steel
const PEND_COOL = [0.84, 0.91, 1.0], PEND_COOL_LUM = 0.2126 * 0.84 + 0.7152 * 0.91 + 0.0722 * 1.0;      // v11 crowd3:
const BASE = { ev: 0, con: 1, sat: 1,                                           // exposure trim in EV; contrast and saturation x GRADE (for tests: the film has one grade)
  pendCool: 1,      // v11 crowd3: every pendant's sodium orange towards the cold white of the ribs' lines (0 = the orange it was built with; see PEND_COOL)
  pend: 1, pendHero: 1, pendWhite: 0, bulk: 1, lobby: 1, door: 1, amb: 1, env: 1, tele: 1, teleGlow: 1, teleBright: 1,
  moon: 1, moonAz: null, moonEl: null, moonFog: 1, fog: 1, fogAmb: 1, field: 1,
  lamps: 1, heroLamp: 1, otherLamps: 1, crt: 1, scr: 1, crowdCrt: 1, crowdScr: 1, crowdPool: 1,      // crt / scr: the candidates' screen glow (the light, and what the android's own shader adds); crowdCrt, crowdPool, crowdScr: the crowd's screens on their casings, desks and sitters
  rim: 0, rimAt: null, rimBack: 1.5, rimSide: -0.9, rimUp: 1.0, rimAim: 0.06, rimAngle: 0.5, rimReach: 0.45, rimHaze: 0,      // rim: lux at the head; offsets in metres from the head, in the camera's frame (back = away from the lens, side = camera right); reach = how far past the head it carries
  kick: 0, kickBack: 0.9, kickSide: 1.3, kickUp: 0.25, kickAim: -0.05, kickAngle: 0.5, kickReach: 0.45,
  tap: 0, tapBack: 0.9, tapSide: -0.3, tapUp: 0.55, tapAngle: 0.35, tapReach: 0.5,      // v11 owner18 tap: lux of a small cold spot on the proctor's wrist and tapping hand while it makes the sign (choice.js publishes where the wrist is: globalThis.__chTapAt); offsets as the rim's, from the wrist
  row: 0,                                                                       // candela of the back light over the candidates' row
  top: 0,                                                                       // lux of a cold light from high above the telescreen end (the same lamp as `row`, used in wides): it catches the tops of helmets and shoulders as in the 1984 hall
  fill: 0, fillFrom: null, fillTo: null, fillAngle: 0.75,      // v11 owner21 jawcrowd2: lux of a soft neutral fill from the LENS'S side in a wide that looks at the hall's backs (no decay, no shadow, penumbra 1; from / to in world metres): white shells seen from behind read pale, not black (black is the proctors' colour). Never behind a head: it stands on the lens's side of every figure it lights
  eye: 1,      // v11 owner21 fixd: the Eye's own level in a shot (x what src/film/eyeplay.js asks: film.js reads F._eyeGain as it sets the hologram's state; 1 = as ever)
  far: 0,                                                                       // the hard source at the top of the telescreen (decay 1: about lux x metres at the desks): glints on helmets, a streak down the aisle
  pendHaze: 0.8, lobbyHaze: 1, lampHaze: 0,                                      // how strongly each shows in the haze
  vaultLamp: 1, vaultAngle: 1.05, vaultPen: 0.9, vaultHaze: 1.6, vaultTags: 1 };
// A shot of the hall is lit by where it looks: HALL_N when the lens faces the telescreen (the telescreen is then the key and the back light of every
//   helmet), HALL_S when it looks back at the door (the telescreen would be a flat front light, so it goes down and the lamps carry the frame).
const HALL_N = { ev: 0.55, far: 2, top: 1.2, tele: 4, teleBright: 1.8, teleGlow: 3, pend: 0.5, lamps: 2.4, crowdCrt: 3, crowdScr: 2, moonEl: 26, moonFog: 1.6, lobby: 0.5, door: 1 };
const HALL_S = { ev: 0.2, far: 0, top: 0, tele: 0.45, teleBright: 1, teleGlow: 1, pend: 0.8, lamps: 2.2, crowdCrt: 2, crowdScr: 6, moonEl: 25, moonFog: 1.3, lobby: 1, door: 0.5 };
const KINDS = {
  face: { pendCool: 0.45 /* v11 crowd4: (a restrained warm accent back in the close set-ups: the pendants half way to their orange where the crowd is a blur behind a face; the wides and over-the-shoulders stay cold: there the orange made the crowd tan) */, ev: -0.4, tele: 0.6, pend: 0.5, door: 0.5, crt: 0.45, scr: 0.4, heroLamp: 1.1, rim: 14, rimBack: 1.6, rimSide: -1.0, rimUp: 1.2, rimHaze: 0.3, kick: 12 },      // key = its own lamp, fill = phosphor, a cold rim behind on one side and a kicker on the other
  ots: { tele: 0.8, pend: 0.5, rim: 6, rimSide: 0.8, rimBack: 1.2, rimReach: 0.9, rimHaze: 0.2, lampHaze: 5 },
  insert: { ev: -0.15 },
  paper: { ev: -2.5 },
  keys: { ev: -2.2 },
  vault: { moon: 0, moonFog: 0, tele: 0, teleGlow: 0, pend: 0, lobby: 0,      // another place: nothing of the hall may reach it (the moon is a directional light and would)
    vaultLamp: 0.9, vaultAngle: 0.9, vaultPen: 1.0, vaultHaze: 3.0, vaultTags: 2, fog: 0.7, fogAmb: 0.25, rim: 0, rimBack: 1.6, rimSide: -0.5, rimUp: 1.5, rimReach: 1.2, kick: 0.7, kickBack: -1.4, kickSide: 1.4, kickUp: 0.9, kickReach: 2 },      // no rim: a light behind and above the head put a glow on its crown; a low fill from the aisle side instead
  card: { ev: 0.5, tele: 0.05, teleBright: 0.15, teleGlow: 0.1, pend: 0, moon: 0, moonFog: 0, lobby: 0, bulk: 0.25, lamps: 2.4, crowdCrt: 3, crowdScr: 2, fogAmb: 0.3, far: 0, top: 0 },      // the hall behind the closing chart: nothing but its lamps, exposed up because titles.js lays a 90 % black scrim over it
};
// The owner's note (no halo): in the two standing close-ups the rim comes from the side at head height and is weak (from above and behind it burnt a white
// crescent with bloom on the crown); the back light over the candidates' row is down from 250 to 90 (it drew a glowing arc on every helmet).
// The typing shots (over a shoulder, down onto a terminal): lit as a face shot, but the kicker is down from 12 to 4. At 12 it lit the white vent slits on the
// casing's side until they were the brightest thing in the frame, next to the words.
const SHOTS = {
  hall_wide: { kind: 'hall', moonFog: 3.0 },      // the opening: the window shafts are made to read over the field of lamps
  // the rows from close by: the sitters are dark shapes lit by their own screens and lamps (evenly lit they showed how plain the crowd model is)
  hall_rows: { kind: 'hall', ev: 0.35, amb: 0.15, tele: 1.2, top: 2.0, crowdScr: 3 },
  door: { kind: 'hall', ev: -0.3, door: 1.0, lobby: 1.0, lobbyHaze: 0.4, fogAmb: 0.6, crowdScr: 6, rim: 14, rimBack: 2.0, rimSide: 0.6, rimUp: 1.5, rimReach: 1.5 },                                    // the slab of light: the lobby is the key, it rims the helmets along the aisle and runs down the floor
  walk_low: { kind: 'hall', lobby: 0.25, ev: 0.1, far: 0.8 },
  walk_face: { kind: 'face', rim: 3, rimUp: 0.2, rimSide: -1.6, rimHaze: 0, kick: 4, door: 0.012, lobby: 0.08, lobbyHaze: 0, amb: 2, fill: 0.5, fillFrom: [-3, 7, -37], fillTo: [0, 1.1, -14], fillAngle: 0.55 /* v11 owner21 fixd: (rev_cut 10: "walk_face BACKGROUND WENT NEAR BLACK: the cure of the lit doorway overshot. Cure: the hall's ambient at about half of h2_place, the doorway still out") the doorway stays out; the standing hall behind the four gets the soft neutral fill of the wides (jawcrowd2's `fill`) from over and behind the lens, down the aisle, and twice the hall's ambient */ },      // v11 owner21 fixa: (door 0.5 -> 0.012, lobby 1 -> 0.08, lobbyHaze 1 -> 0: the lit lobby doorway, its lit lintel and the lamp's shaft stood behind GLM 5.3's helmet for the whole shot and beside GLM 5.4's; the four are lit by the shot's own rim and kick, as they were)
       // (v10: rim 7 -> 3, kick 7 -> 4, look_close's values: at 7 the helmet's round side plates flared to clipped white with an orange fringe as the head turned)
  task_ots: { kind: 'ots' }, items_insert: { kind: 'insert' }, paper_macro: { kind: 'paper' }, paper_low: { kind: 'paper' }, format_profile: { kind: 'face', kick: 4 },
  denied_insert: { kind: 'insert' },
  stand_wide: { kind: 'hall', ev: 0.1, tele: 0.6, door: 0.9, lobbyHaze: 0.5, moonFog: 0.7, fogAmb: 0.6, crowdScr: 6, rim: 20, rimReach: 1.2 },                                                                      // the poster: the lit door behind its head
  look_close: { kind: 'face', rim: 3, rimUp: 0.2, rimSide: -1.6, rimHaze: 0, kick: 4 }, unlock_insert: { kind: 'insert' }, policy_insert: { kind: 'insert' }, policy_face: { kind: 'face' },
  // v10, the scenes outside the story clock: the faces as the other face shots; the two with the overseer as the hall looking back at the door, the candidate edged from the side
  x_easy: { kind: 'face' }, x_glad: { kind: 'face' }, x_think: { kind: 'face' }, x_rule: { kind: 'face' }, x_delib: { kind: 'face', rim: 9, kick: 9 }, x_take: { kind: 'face', rim: 8, kick: 4 },
  x_seat: { kind: 'hall', ev: 0.35, rim: 6, rimUp: 0.25, rimSide: -1.5, rimHaze: 0, kick: 6, crowdScr: 6 }, x_seat2: { kind: 'hall', ev: 0.35, rim: 6, rimUp: 0.25, rimSide: -1.5, rimHaze: 0, kick: 6, crowdScr: 6 },
  x_hand: { kind: 'face', rim: 6, kick: 5, door: 0.45 }, x_hand2: { kind: 'hall', ev: 0.3, crowdScr: 6 }, x_hand3: { kind: 'hall', ev: 0.1 }, x_sheet: { kind: 'paper' }, x_decide: { kind: 'face' }, x_submit54: { kind: 'face', kick: 4 },
  // (its hand on the mouse lies at the desk's left end, out of its lamp: a stop up, and more of its screen's light, or the hand is a dark shape: out/stills/p25/mouse_sheet.jpg, mouseL.jpg)
  g6_mouse: { kind: 'ots', ev: 1.1, crt: 3 }, g9_mouse: { kind: 'ots', ev: 1.1, crt: 3 },
  g6_third: { kind: 'ots', autoFill: 0.3, far: 0, top: 4 /* v11 crowd4: (the director: these set-ups showed the crowd's backs as flat mid-grey clay under crowd3's fill) LOW KEY: a quarter of the fill, and the board's own side as a cold rim on helmets and shoulders (`far` falls off with distance, `top` does not); tuned on farm stills, lab/v11/fix/crowd4/sheets/t1_a.jpg */ }, g7_third: { kind: 'ots', autoFill: 0.3, far: 0, top: 4 }, g9_third: { kind: 'ots', autoFill: 0.3, far: 0, top: 4 }, g12_third: { kind: 'ots', autoFill: 0.36, far: 0, top: 5.5 /* v11 crowd5: (the director: the low-key crowd was too close to the proctors' black here and in g11_close: more rim, a little more fill; and no `far` in any of these rows: it put a glint on the floor by the name plate) */ },      // (v11) the screen with folders: its over-the-shoulder set-up (the glass and the faces find their kind by their names)
  x_come1: { kind: 'hall', ev: -0.25, teleRed: 1, teleGlow: 0.4 }, x_comeF: { kind: 'face', teleRed: 1, rim: 4, kick: 3 }, x_comeR: { kind: 'face', teleRed: 1 }, x_come2: { kind: 'hall', ev: 0, teleRed: 1 }, x_come3: { kind: 'hall', ev: 0.2, teleRed: 1 }, x_come4: { kind: 'hall', ev: 0.2, teleRed: 1 },
  x_officer: { kind: 'hall', ev: 0.1, teleRed: 1 }, x_officer2: { teleRed: 1, kind: 'hall', ev: 0.35, rim: 5, rimUp: 0.25, rimSide: 1.5, rimHaze: 0, kick: 5, crowdScr: 6 },
  enter_key: { kind: 'keys' }, policy_keys: { kind: 'face', kick: 4 }, kimi_keys: { kind: 'face', kick: 4 }, deepseek_keys: { kind: 'face', kick: 4 }, glm53_keys: { kind: 'face', kick: 4 }, glm54_keys: { kind: 'face', kick: 4 }, memo_dose_insert: { kind: 'insert' }, memo_visor: { kind: 'face' }, memo_insert: { kind: 'insert' }, memo_eyes: { kind: 'face' },
  hall_flash: { kind: 'hall', ev: -0.3, tele: 2.0, top: 0.6, teleGlow: 1.5, moonFog: 1.1, fogAmb: 0.6 },      // close under the telescreen: its light and its glow in the haze are strong here, so they are held down to keep the blacks
  four_dolly: { kind: 'hall', row: 90, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15, crt: 0.6, ev: 0.1, moonEl: 23 },                                                                                                          // the four in the moonlight: the shafts are brought down onto their row
  verdict_screen: { kind: 'hall', ev: -0.9, tele: 0.8, teleGlow: 0.5, teleBright: 1.1, top: 0, moonFog: 0.6 },      // the board fills the frame: exposed for its letters, and the haze round it is taken down so that the wall is dark and the board is the only bright thing
  exit: { kind: 'hall', pendHero: 14, pendWhite: 1, tele: 0.15, crt: 1.3, ev: 0.3, lobby: 0.55, moonEl: 34, row: 75, rowAngle: 0.95, rowY: 3.6, rowZ: 1.2, rowAimZ: -0.15, rim: 5, rimBack: 1.4, rimSide: -0.8, rimUp: 1.1, rimReach: 0.6 }, vault: { kind: 'vault' }, card: { kind: 'hall', far: 0, top: 0 },
};
// v11 owner21 fixa: blk_both: the end lamp and the order's red flare stood in each visor as a second pair of dots over the eyes ("four eyes"): the glass loses the lamps' pin-point images there (nothing else of the row is set: its light is blockscene.js's)
Object.assign(SHOTS, { blk_both: { paneCut: 1 } });
// v11 pen: the scene `ten` (lab/v11/pen/README.md): its face as the other face shots; the row set-up as a face shot with a weaker rim and kick (as x_take); the sheet as the other sheet shots
Object.assign(SHOTS, { x_ten_face: { kind: 'face' }, x_ten_take: { kind: 'face', rim: 8, kick: 4 }, x_ten_twirl: { kind: 'face', rim: 14, rimBack: 0.9, rimSide: -0.6, rimUp: 1.0, rimAim: -0.2, rimReach: 0.8, kick: 4 }, x_ten_glance: { kind: 'face', rim: 8, kick: 4 }, x_ten_done: { kind: 'face', rim: 8, kick: 4 }, x_ten_sheet: { kind: 'paper' }, x_ten2_sheet: { kind: 'paper' } });
// v11 r2 easy: the rows of this piece's shots (src/film/easyshots.js EASY_LIGHT: laid over the rows above, so a name that stands in both is that one)
import { EASY_LIGHT } from './easyshots.js';
Object.assign(SHOTS, EASY_LIGHT);
const SUBJECT = { door: 'glm54', walk_low: 'glm54', walk_face: 'glm54', stand_wide: 'glm54', exit: 'glm54', vault: 'glm54', x_seat: 'glm54', x_seat2: 'glm54', x_officer: 'glm54', x_officer2: 'glm54', x_hand2: 'glm54', x_hand3: 'glm54' };
// v11 touch: how the eighteen set-ups of src/film/touchshots.js are lit, and whose head the rim and the kicker are placed by
import { TOUCH_LIGHT, TOUCH_SUBJECT } from './touchshots.js';
import { touchLamp } from './touch.js';
Object.assign(SHOTS, TOUCH_LIGHT); Object.assign(SUBJECT, TOUCH_SUBJECT);
// v11 r2 blow: (the board's red dies inside a shot when the overseer has gone: touchshots.js touchRed, used in light() below)
import { touchRed } from './touchshots.js';
// v11 r2 taken: the light of the scene HELD BACK (src/film/takenshots.js)
import { TAKEN_LIGHT, TAKEN_SUBJECT } from './takenshots.js';
// v11 r3 fight: the light of the fight (src/film/fightshots.js)
import { FIGHT_LIGHT, FIGHT_SUBJECT } from './fightshots.js';
Object.assign(SHOTS, TAKEN_LIGHT); Object.assign(SUBJECT, TAKEN_SUBJECT);
// v11 r3 fight:
Object.assign(SHOTS, FIGHT_LIGHT); Object.assign(SUBJECT, FIGHT_SUBJECT);
function kindOf(shot) { const n = shot.name || '', s = SHOTS[n]; if (s && s.kind) return s.kind; if (shot.place === 'vault') return 'vault';
  if (/_insert$|_submit$/.test(n)) return 'insert'; if (/_sheet$|paper/.test(n)) return 'paper'; if (/_portrait$|_face$|_eyes$|_visor$/.test(n)) return 'face'; if (/key/.test(n)) return 'keys';
  return shot.focusId ? 'face' : 'hall'; }

// ---- the rig: base values read once from the world as film.js built it, and my own lights -------------------------------------------------
const RIGS = new WeakMap(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), _at = new THREE.Vector3(), _c = new THREE.Color();
function rigOf(F) {
  let R = RIGS.get(F); if (R) return R;
  const hall = F.parts.hall; R = { hall: null, pend: [], lamp: {}, crt: {}, scr: {}, vault: [], heroPend: -1 };
  if (hall) { R.hall = { pendant: hall.params.pendant, bulkhead: hall.params.bulkhead, lobby: hall.params.lobby }; R.pend = hall.lights.pendants.map(p => p.color.clone());
    const h = heroDesk(CAST[0]); let best = 1e9; hall.lights.pendants.forEach((p, i) => { const d = Math.hypot(p.position.x - h.x, p.position.z - h.z); if (d < best) { best = d; R.heroPend = i; } });
    if (hall.materials && hall.materials.lobby) R.door = hall.materials.lobby.color.clone(); }
  for (const id in F.heroDesks) { const l = F.heroDesks[id].lamp; R.lamp[id] = l.userData.base ?? l.intensity; }
  for (const id in F.crts) if (F.crts[id].light) R.crt[id] = F.crts[id].light.color.clone();
  for (const id in F.actors) { const u = F.actors[id].look && F.actors[id].look.raw; if (u && u.uScrTint) R.scr[id] = u.uScrTint.value.w; }
  const dc = F.parts.desks && F.parts.desks.crowd, col = dc && dc.meshes && dc.meshes.deskTop && dc.meshes.deskTop.geometry.attributes.iLampCol;
  if (col) R.lampCol = { attr: col, base: Float32Array.from(col.array) };
  const cc = F.parts.crts; if (cc && cc.uniforms && cc.uniforms.body && cc.uniforms.body.uGlow) R.crtCrowd = { glow: cc.uniforms.body.uGlow.value, pool: cc.pools && cc.pools.material.uniforms.uGain ? cc.pools.material.uniforms.uGain.value : 0 };
  const cl = F.parts.crowd && F.parts.crowd.look; if (cl && cl.uniforms && cl.uniforms.uScrTint) R.crowdScr = cl.uniforms.uScrTint.value.w;
  const vault = F.parts.vault; if (vault && vault.lights) { R.vault = vault.lights.map(l => l.color.clone()); R.tags = vault.group.children.find(o => o.isInstancedMesh && o.material && o.material.isMeshBasicMaterial && o.instanceColor) || null; }
  const fog = F.parts.fog; if (fog) R.fog = { moon: fog.lights.find(e => e.type === 'd') || null, spots: fog.lights.filter(e => e.type === 's') };
  // my lights: spots without shadows, always in the scene (a light that comes and goes would recompile every material), at zero when not in use
  const mk = (name, col, angle, pen, dist) => { const s = new THREE.SpotLight(new THREE.Color(col[0], col[1], col[2]), 0, dist, angle, pen, 2); s.name = name; s.castShadow = false; F.scene.add(s, s.target); return s; };
  R.rim = mk('gaffer-rim', COLD, 0.5, 0.7, 9); R.kick = mk('gaffer-kick', COLD, 0.5, 0.8, 7); R.row = mk('gaffer-row', COLD, 0.8, 0.8, 9);
  R.tap = mk('gaffer-tap', COLD, 0.35, 0.8, 4);      // v11 owner18 tap: (no shadows, not in the haze: it draws an edge on two black forearms and nothing else)
  R.far = mk('gaffer-far', [0.62, 0.78, 1.0], 0.42, 0.6, 0); R.far.decay = 1; { const c = HALL.telescreen.center; R.far.position.set(c[0], c[1] + 4.2, c[2] + 1.2); R.far.target.position.set(c[0], 0.8, c[2] + 52); R.far.updateMatrixWorld(); R.far.target.updateMatrixWorld(); }
  R.fillc = mk('gaffer-fill', [0.9, 0.95, 1.0], 0.75, 1.0, 0); R.fillc.decay = 0;      // v11 owner21 jawcrowd2: (not given to the dust: it draws no cone in the haze)
  if (F.parts.dust && F.parts.dust.addLight) { F.parts.dust.addLight(R.rim, { gain: 1 }); F.parts.dust.addLight(R.kick, { gain: 1 }); }
  RIGS.set(F, R); return R;
}

// v11 hall2: (the rows of the eight new shots)
Object.assign(SHOTS, HALL2_LIGHT);
// v11 r2 coming: (the rows of its seven shots)
Object.assign(SHOTS, COMING_LIGHT);
// v11 r2 choice: (the rows of THE CHOICE and TIME: src/film/choiceshots.js)
import { CHOICE_LIGHT } from './choiceshots.js';
Object.assign(SHOTS, CHOICE_LIGHT);
// ---- where the camera and the subject are at time t (pure: the candidates are posed for t first, because film.js's anchors read the scene) ----
let MEMO = null;
/** Drop the remembered view (film.js: after the reflection capture, which poses the task shot with its v09 camera). */
export const forgetView = () => { MEMO = null; };
// v11 r2 files2: the lighting rows of scene 11's shots and of the scene after it (src/film/files2shots.js FILES2_LIGHT)
// v11 r3 files3: (now src/film/files3shots.js)
import { FILES2_LIGHT } from './files3shots.js';
Object.assign(SHOTS, FILES2_LIGHT);
function viewOf(F, shot, t) {
  if (MEMO && MEMO.F === F && MEMO.shot === shot && MEMO.t === t) return MEMO.view;      // gradeFor and lightsFor ask for the same instant
  const v = viewNow(F, shot, t); MEMO = { F, shot, t, view: v }; return v;
}
function viewNow(F, shot, t) {
  try {
    poseAll(F, t);
    if (!F.anchors || !shot.cam) return null; F.anchors.t = t;
    const c = shot.cam(t, F.anchors), o = shot.place === 'vault' && F.parts.vault ? F.parts.vault.origin : [0, 0, 0];
    const v = { pos: new THREE.Vector3(c.pos[0] + o[0], c.pos[1] + o[1], c.pos[2] + o[2]), look: new THREE.Vector3(c.look[0] + o[0], c.look[1] + o[1], c.look[2] + o[2]), focal: c.focal, head: null, id: null };
    const id = shot.focusId || SUBJECT[shot.name]; if (id && F.actors[id] && F.actors[id].rig.root.visible) { v.id = id; v.head = F.actors[id].headWorld(new THREE.Vector3()); }
    return v;
  } catch (e) { if (!viewOf.warned) { viewOf.warned = true; console.warn('[lighting] no view for', shot.name, e.message); } return null; }
}

// ---- events: pure functions of t --------------------------------------------------------------------------------------------------------
const FLASH = [0.85, 1, 0.3, 0.06, 0, 0, 0.02, 0.6, 1, 0.8, 0.45, 0.2, 0.08, 0.03], T_FLASH = T.stakes + 0.2, T_PEND = T.exit + 5.0;
/** Lightning: two flashes of a few frames each, counted in frames from T.stakes + 0.2. */
const flashAt = t => { const n = Math.floor((t - T_FLASH) * 24 + 1e-4); return n >= 0 && n < FLASH.length ? FLASH[n] : 0; };
/** After the flash the hall reads darker than before for a moment (the eye's own recovery), in EV. */
const thunderDark = t => { const d = t - T_FLASH; return d < 0.5 ? 0 : 0.5 * ramp(d, 0.5, 0.75, ease.out) * (1 - ramp(d, 1.3, 4.2, ease.smooth)); };
/** The pendant over the candidates' row: stutters for half a second, dies at T.exit + 4.5, the filament glows a few frames more. */
function pendantLife(t) { const d = t - T_PEND; if (d < -0.55) return 1; if (d >= 0) return 0.06 * Math.exp(-d / 0.12);
  const n = Math.floor((d + 0.55) * 24), h = hash1(n * 37 + 5); return h < 0.45 ? 0.08 + 0.3 * h : 0.75 + 0.25 * h; }

// ---- the look at time t -----------------------------------------------------------------------------------------------------------------
function lookFor(F, shot, t, view) {
  t = frozenTime(t);      // events (lightning, the dying pendant, the verdict, the chart) belong to the story clock: a scene outside it holds the instant it is cut in at
  const K = F.K, name = shot.name || '', kind = kindOf(shot); let base = KINDS[kind] || {};
  if (kind === 'hall') { let u = 1; if (view) { _v.subVectors(view.look, view.pos).normalize(); u = ramp(-_v.z, -0.3, 0.3, ease.smooth); } base = {}; for (const k in HALL_N) base[k] = lerp(HALL_S[k], HALL_N[k], u); }      // u = 1 facing the telescreen
  const L = { ...BASE, ...base, ...(SHOTS[name] || {}), ...((K.row && K.row[name]) || {}) /* v11 crowd4: (a test hook: ?k={"row":{"<shot>":{...}}} lays keys over a shot's row; the film never sets it) */, kind };
  // v11 crowd3: (finding 16, second half) A WIDE OR AN OVER-THE-SHOULDER THAT LOOKS AT THE HALL'S BACKS GETS jawcrowd2's FILL BY ITSELF. With the pendants' orange
  //   gone the backs of the white units were charcoal against the board (black is the proctors' colour): what h2_sit_high was cured of by a row's `fill`. Where a
  //   row gives no fill of its own and the lens looks towards the telescreen, the same lamp (one spot, no decay, no shadow, not in the haze) stands 6 m to the
  //   lens's left, 9 m behind it and high, aimed 20 m down the view: never behind a head. `autoFill` in a row: 0 = none, or a factor.
  if ((kind === 'hall' || kind === 'ots') && view && view.pos && view.look && !(L.fill > 0) && L.autoFill !== 0 && K.autoFill !== 0) { const ax = view.look.x - view.pos.x, az = view.look.z - view.pos.z, hl = Math.hypot(ax, az) || 1, dx = ax / hl, dz = az / hl, u = ramp(-dz, 0.2, 0.7, ease.smooth);
    if (u > 0) { L.fill = 0.6 * u * (L.autoFill ?? 1); L.fillFrom = [view.pos.x + 6 * dz - 9 * dx, Math.max(7, view.pos.y + 6), view.pos.z - 6 * dx - 9 * dz]; L.fillTo = [view.pos.x + 20 * dx, 0.8, view.pos.z + 20 * dz]; L.fillAngle = 1.0; } }      // (0.35 from 3 m behind at 0.7 rad, look 2: the units near the lens stood outside the cone and stayed charcoal; tuned on local stills of h2_up, g6_third, x_held_glass, x_held_rise, ch_t_track)
  if (name === 'exit' && view && view.pos.x > 4) L.ev -= 0.3;
  // its second set-up was the darkest shot of the film, the three who leave near black: the board behind the lens is a cold fill on their backs, the door and its streak brighter
  if (name === 'exit' && view && view.pos.x <= 4) { L.ev += 0.4; L.tele = 0.6; L.lobby = 1.2; L.door = 1.0; L.heroLamp = 0.6 * (L.heroLamp ?? 1); }      // its first set-up (the row from its far end, lit by the pendant) is printed down to sit with the darker one that follows
  // the closing chart: the hall goes down to its lamps
  if (t >= T.card) { const u = ramp(t, T.card, T.card + 1.6, ease.smooth), C = { ...BASE, ...KINDS.card }; for (const k in C) if (typeof C[k] === 'number' && typeof L[k] === 'number') L[k] = lerp(L[k], C[k], u); }
  // the verdict: the telescreen comes up and holds
  const verdict = ramp(t, T.verdict - 1.1, T.verdict, ease.smooth) * (1 - ramp(t, T.vault - 1, T.vault, ease.smooth));
  L.teleBright *= 1 + 0.5 * verdict; L.tele *= 1 + 0.6 * verdict; L.teleGlow *= 1 + 1.2 * verdict;
  // lightning through the windows: x11 on surfaces but only x3 in the haze (a white-out would hide the hall)
  const fl = flashAt(t); L.flash = fl;
  if (fl > 0) { const second = t - T_FLASH > 0.24; L.moon *= 1 + 10 * fl; L.moonFog *= (1 + (second ? 1.7 : 2.3) * fl) / (1 + 10 * fl); L.fogAmb *= 1 + 2.5 * fl; L.ev += 0.1 * fl; if (second) L.moonAz = (L.moonAz ?? K.moon.azimuth) - 7; }      // the second stroke comes from further round: every shadow jumps
  L.ev -= thunderDark(t); if (t > T_FLASH && t < T_FLASH + 4.2) { const sag = thunderDark(t) / 0.5; L.lamps *= 1 - 0.3 * sag; L.heroLamp *= 1 - 0.3 * sag; L.crowdCrt *= 1 - 0.2 * sag; }
  // cold storage: the fill on the candidate's front goes down as its eyes go out
  if (kind === 'vault') { L.kick *= 1 - ramp(t, T.vault + 3, T.card - 1, ease.smooth); L.rim *= 1 - 0.45 * ramp(t, T.vault + 4, T.card - 0.8, ease.smooth); }      // ... and its rim comes down towards the level of the dormant ones: it is one of many now
  // the pendant over the row dies, and the back light that stands in for its spill on the row goes with it
  const pl = pendantLife(t); L.pendHero *= pl; L.row *= 0.15 + 0.85 * Math.min(pl, 1);
  Object.assign(L, K.L || {}, (K.S && K.S[name]) || {}); const V = K.V && K.V[name]; if (V) Object.assign(L, V[Math.round(t * 100) % 10] || {});      // debug: ?k={"V":{"vault":[{},{"fog":0.5}]}} = variant n at times ending in .0n
  return L;
}

export function gradeFor(shot, t, F) {
  if (F.K.orig) return { contrast: 1.08, saturation: 1.1, halation: 0.14 };      // ?k={"orig":1, ...the old LIGHT values}: the film as it was lit before this file was written, for before / after stills (see lab/polish/light/LOG.md)
  try { const L = lookFor(F, shot, t, F.info ? viewOf(F, shot, t) : null); return { exposure: F.K.exposure + L.ev, contrast: GRADE.contrast * L.con, saturation: GRADE.saturation * L.sat, ...(F.K.G || {}) }; } catch (e) { return null; }      // ?k={"G":{"halation":0.3}} tries grade values
}

function setSpot(light, cd, angle, pos, to) { light.intensity = cd; if (angle) light.angle = angle; if (pos) { light.position.copy(pos); light.target.position.copy(to); light.updateMatrixWorld(); light.target.updateMatrixWorld(); } }
/** A light on the far side of the head from the lens: back along the view, to the side (camera right +) and up. `lux` is what arrives at the point it is aimed at.
 *  These lights cast no shadows, so their range ends `reach` metres past that point: otherwise a rim would go through the head and light the terminal in front of it. */
function behind(light, lux, view, back, side, up, aim, angle, at, reach) {
  const h = view && (at ? _at.set(at[0], at[1], at[2]) : view.head || view.look); if (!(lux > 0) || !h) { light.intensity = 0; return; }
  const d = Math.hypot(back, side, up - aim), cut = d + reach, w = 1 - Math.pow(d / cut, 4), cd = lux * d * d / (w * w); light.distance = cut;      // three's own range window: (1 - (d / cut)^4)^2
  const vx = h.x - view.pos.x, vz = h.z - view.pos.z, n = Math.hypot(vx, vz) || 1, ux = vx / n, uz = vz / n;      // (ux, uz) = from the lens to the head on the ground plane; camera right = (-uz, ux)
  _v.set(h.x + ux * back - uz * side, h.y + up, h.z + uz * back + ux * side); _w.set(h.x, h.y + aim, h.z); setSpot(light, cd, angle, _v, _w);
}

/** Called by film.js once per frame, last. If another module changes under this file the frame is still rendered: the fault is reported once. */
// v11 owner27 clear6: (the fault hunt on cut r3c, N61 and N36: 'the same hard star glint on the visor in g9_eyes, x_rule, g11_wtf, g11_face, x_held_face'; 'on the N of CURRENT in g11f_hurt') these close shots of a visor with words on it lose every punctual lamp's pin-point mirror image in the pane, as round 5's six do by their own rows
const PANE6 = new Set(['g9_eyes', 'x_rule', 'g11_wtf', 'g11_face', 'x_held_face', 'g11f_hurt']);
export function lightsFor(F, shot, t) {
  if (F.K.orig) return;
  try { light(F, shot, t); } catch (e) { if (!lightsFor.failed) { lightsFor.failed = true; console.error('[lighting] lightsFor failed at t =', t, 'shot', shot && shot.name, ':', e.message, e.stack); } }
}
function light(F, shot, t) {
  F._eyeGain = 1;      // v11 owner21 fixd: (a hall row's `eye`, set below)
  if (shot.place && shot.place !== 'vault') { const R0 = rigOf(F); for (const l of [R0.rim, R0.kick, R0.row, R0.far, R0.fillc /* v11 owner21 jawcrowd2: */]) if (l) l.intensity = 0;
    { const pc = (SHOTS[shot.name] || {}).paneCut || 0; for (const id in F.actors) { const u = F.actors[id].look && F.actors[id].look.raw; if (u && u.uPaneCut) u.uPaneCut.value = pc; } }      // v11 owner21 fixa: (a place's shot may still name `paneCut`: set here on every frame, 0 where it is not named)
    return; }      // (v10) those places light themselves: only this file's own lights are put out
  const R = rigOf(F), built = !!F.info, K = F.K, g = { pend: 1, tele: 1, moon: 1, lobby: 1, bulk: 1, amb: 1, field: 1, lamp: 1, crt: 1, scr: 1, mine: 1, ...(K.g || {}) };
  const view = built ? viewOf(F, shot, t) : null;
  // while the world is being built (the reflection cube is captured then) the hall wears its plain look
  const L = built ? lookFor(F, shot, t, view) : { ...BASE, kind: 'hall' }, vaultShot = L.kind === 'vault';
  // v11 r2 coming: (what changes with the page time inside one of its shots: the board's lamps go red)
  if (built) comingLook(L, shot, t);
  const hall = F.parts.hall, tele = F.parts.tele, fog = F.parts.fog, field = F.parts.field, vault = F.parts.vault;
  if (hall) { const p = hall.params; p.pendant = R.hall.pendant * L.pend * g.pend; p.bulkhead = R.hall.bulkhead * L.bulk * g.bulk; p.lobby = R.hall.lobby * L.lobby * g.lobby; p.ambient = K.ambient * L.amb * g.amb; p.bounce = K.bounce; p.glass = K.glass ?? 1;
    hall.setMoon({ azimuth: L.moonAz ?? K.moon.azimuth, elevation: L.moonEl ?? K.moon.elevation, intensity: K.moon.intensity * L.moon * g.moon });
    hall.lights.pendants.forEach((p2, i) => { p2.color.copy(R.pend[i]); if (i === R.heroPend) p2.color.lerp(_c.setRGB(TUNGSTEN[0], TUNGSTEN[1], TUNGSTEN[2]), L.pendWhite).multiplyScalar(L.pendHero);
      // v11 crowd3: (finding 16, TWO POPULATIONS) a row's `pendCool`, 0..1: EVERY pendant's sodium orange towards the cold white of the ribs' lines, at the same luminance. From behind, the crowd's only key
      //   is the pendant straight above it: orange on a white shell = the 'dark tan dummies' of the wides that look at the telescreen; the same shell seen from the front is lit by the board and reads white.
      { const pc = (K.pendCool ?? L.pendCool ?? 0) * (i === R.heroPend ? 1 - Math.min(1, L.pendWhite || 0) : 1) /* (a row that asks for the tungsten white of the candidates' own pendant keeps it) */; if (pc > 0) { const c = p2.color, lum = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; c.lerp(_c.setRGB(PEND_COOL[0], PEND_COOL[1], PEND_COOL[2]).multiplyScalar(lum / PEND_COOL_LUM), pc); } } });      // pendWhite: the sodium orange of the pendants (which turns a white android tan when it is the key) towards a tungsten white
    if (R.door) hall.materials.lobby.color.copy(R.door).multiplyScalar((K.door ?? 1) * L.door);
    if (shot.name === 'door' && hall.lights.lobby && hall.lights.lobby.castShadow) hall.lights.lobby.shadow.needsUpdate = true; }      // the figure in the doorway cuts the lobby light
  const st = K.steel ?? 0, mixc = c => [lerp(c[0][0], c[1][0], st), lerp(c[0][1], c[1][1], st), lerp(c[0][2], c[1][2], st)];
  // v11 r2 blow: (how much of this set-up's red is left at this page time)
  if (built && L.teleRed) L.teleRed *= touchRed(shot.name, t);
  // (v11) teleRed 0..1: the board and its light go red while it gives an order (THE COMING and the overseer's scene)
  { const tc = mixc(TELE_TINT), r = Math.min(1, Math.max(0, L.teleRed || 0));
    // v11 eyeswarm integ: (round 3) with the swarm's Eye the hall goes from blue to red THROUGH DARK, as the Eye does (light.js pub.light.hall): the blue is out by a third of
    //   the way, the red comes from two thirds, between them the board's light is nearly out; the hue switches in the dark. No pink or lilac frame, no brown on the way back.
    const sm3 = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }, thru = !!F.eyeHall, lvl = thru ? Math.max(0.04, sm3(1 - r / 0.35) + sm3((r - 0.65) / 0.35)) : 1, rr = thru ? (r < 0.5 ? 0 : 1) : r;
    if (tele) tele.setState({ lightGain: K.tele * L.tele * g.tele * lvl, glow: K.teleGlow * L.teleGlow * g.tele * lvl, brightness: L.teleBright * (thru ? 0.25 + 0.75 * lvl : 1), tint: [lerp(tc[0], TELE_RED[0], rr), lerp(tc[1], TELE_RED[1], rr), lerp(tc[2], TELE_RED[2], rr)] }); }
  if (hall) { const c = mixc(MOON_COL); hall.lights.moon.color.setRGB(c[0], c[1], c[2]); }
  if (field) field.uniforms.uFieldParams.value.y = K.field * L.field * g.field;
  if (built) F.scene.environmentIntensity = K.env * L.env * g.amb;
  // desk lamps and screens
  for (const id in F.heroDesks) { const lamp = F.heroDesks[id].lamp, base = R.lamp[id] * (K.heroLamp ?? 1) * (view && view.id && id !== view.id ? L.otherLamps : L.heroLamp) * g.lamp;
    lamp.userData.base = base; lamp.intensity = base * lampLevel(id, frozenTime(t)) * (K.lampGain ?? 1) * touchLamp(id, t); }      // film.js applies the lamp's own level before this file is called, so it is applied again here: no frame's lamp depends on the frame before
  // v11 owner21 jawhall2: (each friend's lamp falls to a pilot level when it has submitted; his own never, before he is taken: src/film/hallcount.js)
  if (F.hallcount && F.hallcount.friendLamp) for (const id in F.heroDesks) F.heroDesks[id].lamp.intensity *= F.hallcount.friendLamp(id, t);
  if (R.lampCol) { const a = R.lampCol.attr.array, b = R.lampCol.base, k = (K.lamps ?? 1) * L.lamps * g.lamp; for (let i = 0; i < a.length; i++) a[i] = b[i] * k; R.lampCol.attr.needsUpdate = true; }
  // v11 owner21 jawhall2: (x each crowd desk's own level: its filament dies when its candidate submits; exactly 1 before the test begins)
  if (R.lampCol && F.hallcount && F.hallcount.lamps) F.hallcount.lamps(t, L, R.lampCol.attr.array, (K.lamps ?? 1) * L.lamps * g.lamp);
  /* v11 crowd9: (an empty desk's lamp is off: after hallcount has written every lamp's level, the lamps of the desks where nobody sits are put out) */
  if (R.lampCol && F.parts.crowd) { const A = R.lampCol.attr, a = A.array, sz = A.itemSize, I = F.parts.crowd.instances; for (let i = 0; i < I.length; i++) if (I[i].gone) for (let k = 0; k < sz; k++) a[i * sz + k] = 0; }
  for (const id in R.crt) F.crts[id].light.color.copy(R.crt[id]).multiplyScalar((K.crt ?? 1) * L.crt * g.crt);
  // (v11) a screen with folders throws the red of what is red on it: PERMISSION DENIED, RESTRICTED, a stamp, a red frame of the files. gui.alarm is the red share of
  // its light, measured on the picture film.js has drawn for this frame before it calls this file (lab/v11/gui README 6.7)
  // (the share is not taken at its face value: with PERMISSION DENIED standing on its glass, 0.55, the white android read as an orange one in every wide shot that follows,
  //  out/stills/p20/_hand2_officer2.jpg. A standing red tints the light a little; only a glass that is nearly all red, a red frame of the files, turns it red.)
  for (const id in R.crt) { const a = F.terms && F.terms[id] ? Math.min(1, (F.terms[id].alarm || 0) * (K.alarmLight ?? 1)) : 0; if (a > 0) { const q = Math.min(1, Math.max(0, (a - 0.75) / 0.25)), ae = K.alarmFull ? a : 0.3 * a + 0.7 * q * q * (3 - 2 * q);
      const C = F.crts[id].light.color, lum = 0.3 * C.r + 0.6 * C.g + 0.1 * C.b; C.lerp(_c.setRGB(1, 0.10, 0.02).multiplyScalar(lum / 0.362 * 0.8), ae); } }
  // v11 r2 easy: (a row may ask for more of that red on the one before the glass: `alarm`, 0..1 of what the line above holds back. A close shot of its face as the red
  //  box strikes, with no red on it, was lit by another screen than the one it looks at; a wide shot never asks, and stays as it was)
  if (L.alarm) for (const id in R.crt) { const a = F.terms && F.terms[id] ? Math.min(1, F.terms[id].alarm || 0) : 0; if (a > 0) { const C = F.crts[id].light.color, lum = 0.3 * C.r + 0.6 * C.g + 0.1 * C.b;
      C.lerp(_c.setRGB(1, 0.10, 0.02).multiplyScalar(lum / 0.362 * 0.8), L.alarm * 0.7 * a); } }
  for (const id in R.scr) F.actors[id].look.raw.uScrTint.value.w = R.scr[id] * L.scr * g.scr;
  // v11 hallfix: (a row's `visCut`, 0..1: how much of the board's own mirror image the visors lose in that shot: src/char/androidlook.js uVisCut)
  F._eyeGain = L.eye ?? 1;      // v11 owner21 fixd:
  for (const id in F.actors) { const u = F.actors[id].look && F.actors[id].look.raw; if (u && u.uVisCut) u.uVisCut.value = L.visCut || 0; if (u && u.uPaneCut) u.uPaneCut.value = L.paneCut || (PANE6.has(shot.name) ? 1 : 0); }      // v11 owner21 fixa: (a row's `paneCut`, 0..1: how much of every lamp's own pin-point mirror image the visors' glass loses in that shot: androidlook.js uPaneCut)
  // v11 jaw10 jawdecide2: one android's pane may ask for the cut in a shot whose row is not this piece's (src/film/jawdecide.js: his two close shots of the quarrel)
  { const jp = globalThis.__jawPane; if (jp && jp.shot === shot.name) for (const id of jp.ids) { const u = F.actors[id] && F.actors[id].look && F.actors[id].look.raw; if (u && u.uPaneCut) u.uPaneCut.value = 1; } }
  if (R.crtCrowd) { const cc = F.parts.crts; cc.uniforms.body.uGlow.value = R.crtCrowd.glow * L.crowdCrt * g.crt; if (cc.pools && cc.pools.material.uniforms.uGain) cc.pools.material.uniforms.uGain.value = R.crtCrowd.pool * Math.min(L.crowdPool, 1) * g.crt; }
  const PHOSPHOR = (K.phosphor ?? 'white') === 'amber' ? PHOSPHOR_AMBER : PHOSPHOR_WHITE;
  if (R.crowdScr !== undefined) F.parts.crowd.look.uniforms.uScrTint.value.set(PHOSPHOR[0], PHOSPHOR[1], PHOSPHOR[2], R.crowdScr * L.crowdScr * g.scr);      // the crowd's screens light their sitters amber
  // my lights
  behind(R.rim, L.rim * g.mine, view, L.rimBack, L.rimSide, L.rimUp, L.rimAim, L.rimAngle, L.rimAt, L.rimReach);
  behind(R.kick, L.kick * g.mine, view, L.kickBack, L.kickSide, L.kickUp, L.kickAim, L.kickAngle, null, L.kickReach);
  // v11 owner21 fixc: (rev_c 6: "PROCTOR SHELL FLARES frame to frame with bloom, x_held_round") this shot's rim and kicker stand in the aisle beside the candidate, at
  //  a shoulder's height, and the black unit begins the shot THERE: its right arm 9 cm from the kicker (33 cd: 4000 lux on a black mirror, where the candidate gets 5),
  //  half a metre from the rim (measured every other frame: lab/v11/fix/fixc/work/rim_base.txt). The two lamps are down while it stands in them and come up as it
  //  walks out of them (0.5 to 1.4 s: it is 0.8 to 1.6 m from them then, and never gets more than 26 lux): as a body that walks out of a lamp's beam uncovers it.
  if (shot.name === 'x_held_round') { const w = ramp(t - shot.a, 0.5, 1.4, ease.sine); R.rim.intensity *= w; R.kick.intensity *= w; }
  { const tp = globalThis.__chTapAt, o = K.chTapLight || {}, lux = L.tap > 0 && L.tapAt ? L.tap * g.mine : L.tap > 0 && tp ? (o.lux ?? L.tap) * tp.w * g.mine : 0;      /* v11 crowd6: (a row's `tapAt` [x, y, z]: the small cold spot as a second rim, on a place the row names; with rimAt on the rim it lights two crowd units near the lens as the candidates are lit, without one more lamp in the scene) */      // v11 owner18 tap: the wrist's own edge light, only in a shot whose row asks for it (ch_t_two), up and down with the forearm
    behind(R.tap, lux, view, o.back ?? L.tapBack, o.side ?? L.tapSide, o.up ?? L.tapUp, 0, o.angle ?? L.tapAngle, L.tapAt || (tp ? tp.p : null), o.reach ?? L.tapReach); }
  // v11 r3 reach: (a row may give its kicker and its rim a colour, kickCol / rimCol [r, g, b]: a white unit in a red hall is kept white by a neutral light, not by
  //  the cold one; and a black unit is given its edge by a red one)
  R.kick.color.setRGB(...(L.kickCol || COLD)); R.rim.color.setRGB(...(L.rimCol || COLD));
  if (L.row > 0) { const a = heroDesk(CAST[0]), b = heroDesk(CAST[CAST.length - 1]), x = (a.x + b.x) / 2, z = a.z + 0.42; R.row.decay = 2; R.row.distance = 9; setSpot(R.row, L.row * g.mine, L.rowAngle ?? 0.8, _v.set(x, L.rowY ?? 3.3, z + (L.rowZ ?? 3.0)), _w.set(x, 1.15, z + (L.rowAimZ ?? 0))); }
  else if (L.top > 0 && !vaultShot) { const c = HALL.telescreen.center; R.row.decay = 0; R.row.distance = 0; setSpot(R.row, L.top * g.mine, 0.5, _v.set(c[0], 60, c[2] - 22), _w.set(c[0], 0, c[2] + 58)); }      // no decay: candela reads as lux
  else R.row.intensity = 0;
  // v11 owner21 jawcrowd2: the fill from the lens's side (a row's `fill`)
  if (R.fillc) { if (L.fill > 0 && L.fillFrom && L.fillTo && !vaultShot) setSpot(R.fillc, L.fill * g.mine, L.fillAngle, _v.set(...L.fillFrom), _w.set(...L.fillTo)); else R.fillc.intensity = 0; }
  R.far.intensity = vaultShot ? 0 : L.far * L.teleBright * g.mine * g.tele;      // it follows the picture: brighter in the verdict, down behind the chart
  // the vault's strip lamps
  if (vault && vault.lights) { vault.lights.forEach((l, i) => { if (!R.vault[i]) return; l.color.copy(R.vault[i]).multiplyScalar(L.vaultLamp * g.mine); l.angle = L.vaultAngle; l.penumbra = L.vaultPen; }); if (R.tags) R.tags.material.color.setScalar(L.vaultTags); }
  // the haze, and which lights show in it
  if (fog) { fog.params.density = K.fog * L.fog; fog.params.ambient = K.fogAmbient.map(c => c * L.fogAmb * g.amb); if (R.fog.moon) R.fog.moon.scale = K.moonFog * L.moonFog * (F.eyeHall ? Math.max(0.4, 1 - 0.4 * F.eyeHall.lock - 0.25 * F.eyeHall.red) * (1 - 0 * F.eyeHall.hush) : 1);      // v11 eyeswarm integ: (round 3: the window shafts yield in the haze while the Eye is on somebody or in wrath: its cone owns the air then, not the window)
   
    const plan = [];
    if (vaultShot && vault && vault.lights) { vault.lights.forEach(l => plan.push([l, L.vaultHaze])); plan.push([R.rim, L.rimHaze], [R.kick, 0]); }
    else if (hall) { const P = hall.lights.pendants, hp = R.heroPend, pair = hp >= 0 ? [hp, hp ^ 1, hp - 2, (hp ^ 1) - 2].filter(i => P[i]) : [];
      if (hall.lights.lobby) plan.push([hall.lights.lobby, L.lobbyHaze, shot.name === 'door']); for (const i of pair) plan.push([P[i], L.pendHaze]);
      plan.push([R.rim, L.rimHaze]); const hl = view && view.id && F.heroDesks[view.id]; if (hl && L.lampHaze > 0) plan.push([hl.lamp, L.lampHaze]); else plan.push([R.row, L.rimHaze]); }
    // v11 jaw10 jawdecide: the proctor's red shaft in the haze, in the shot that asks for it (src/film/jawdecide.js publishes the lamp: globalThis.__jawHaze)
    { const jh = globalThis.__jawHaze; if (jh && jh.shot === shot.name) plan.unshift(jh.e); }
    R.fog.spots.forEach((e, i) => { const p = plan[i]; if (p) { e.light = p[0]; e.scale = p[1]; e.shadows = !!p[2]; } else e.scale = 0; });
  }
}
