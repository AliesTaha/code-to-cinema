// film.js: builds the whole world from the modules and plays the film as a pure function of time.
//   const film = await buildFilm(engine, { no: 'dust,rain' });     // `no` switches modules off for debugging (hall, floor, tele, desks, crts, crowd, heroes, fog, dust, field, env)
//   engine.onFrame = film.onFrame; engine.onSubframe = film.onSubframe;
// Who does what: story.js = times and words, shots.js = cameras, actor.js = the candidates' acting, this file = assembly, lights per shot, overlays.
import * as THREE from 'three';
const VISOR_RED = new THREE.Color(1.25, 0.131, 0.125);      // the stamp's red in a visor (lab/v11/files README 7): the tube's second colour, a tenth towards white
// (v11, the owner's sixth block: the screens are black and white, only errors red. The name VISOR_AMBER is kept: it is "the screen's own colour in a visor", set in buildFilm.)
const VISOR_AMBER = new THREE.Color(1.0, 0.52, 0.15), SCREEN_WHITE = [0.86, 0.92, 1.0], SCREEN_TINT = { amber: '#ffb060', white: '#dfe9ff' };      // the phosphor's colour: what a candidate reads, in its visor (its own words are in the colour of its eyes)
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HALL, DESK, DESKTOP, CAST, allDesks, heroDesk } from '../world/layout.js';
import { T, FPS, DURATION, NARRATION, THOUGHTS, THOUGHT_CPS, SUBMIT, TAG, RATES, VAULT, VAULT_BAY, X, EDL, FILM_DURATION, storyTime, frozenTime, termTime, loadStory, VISOR_WORDS, wordsAt, memAt, MEMORIES } from './story.js';
import { INNER_CUTS, SHOTS, shotAt, fadeAt, WALK, headOf, CELL_CUT, END_CUT, BLOCK_CUT } from './shots.js';
// v11 end:
import { OUT_CUT } from './shots.js';
import { G11 } from './story.js';
// v11 touch: the lamps its set-ups lift out of the hall, the set-ups that wear the fine helmet, GLM 5.4's lamp going out as it is taken
import { TOUCH_HALL, TOUCH_FINE } from './touchshots.js';
import { touchLamp } from './touch.js';
// v11 r3 reach: the lamp on GLM 5.4's desk shudders when the desk is struck (src/film/reach.js)
import { reachProps } from './reach.js';
// v11 r2 files2: scene 11 after the owner's sixth block
// v11 r3 files3: (scene 11 is src/film/files3.js and files3shots.js now: the same names)
import * as F2M from './files3.js';
import { FILES2_FINE, FILES2_DRESS } from './files3shots.js';
// v11 r2 taken: the scene HELD BACK: the lamps its set-ups lift out of the hall, the set-ups that wear the fine helmet (src/film/takenshots.js)
import { TAKEN_HALL, TAKEN_FINE, HELD_DARK } from './takenshots.js';      // v11 next hall4r5: (HELD_DARK)
// v11 r3 fight: the fight: the lamps its set-ups lift out of the hall, the set-ups that wear the fine helmet (src/film/fightshots.js)
import { FIGHT_HALL, FIGHT_FINE } from './fightshots.js';
import { takenBake, takenCrowd } from './takencrowd.js';
import * as O from './overlay.js';
import { aim, sway, ramp, ease, lerp, clamp, hash1, rng, window_ } from './util.js';
import { REMAIN as REMAIN_W } from './remain.js';      // v11 next hall4r10: (when the hall goes red: the watchers' act)
import { directionFor, poseAll, lampLevel, teleStateAt, planSheets } from './direction.js';
// v11 owner10 eye:
import { eyePlay, eyeWord, standingWord /* v11 eye5 hall p2: */ } from './eyeplay.js';
import { remainRedAt } from './reachshots.js';      // v11 eyeswarm integ: (round 2: the red's history in `remain`)      // v11 owner18 eye2: (eyeWord)
// v11 eye5 hall p2: how far the hall is inside the dark beat of a change of colour at page time t (0..1): 1 within 1.7 frames of the instant the red passes one half, 0 beyond 3 frames
function eyeDarkBeat(t) { const H = 1 / 48; let best = 9, a = remainRedAt(t - 8 * H); if (a == null) return 0;
  for (let j = -7; j <= 8; j++) { const b = remainRedAt(t + j * H); if (b == null) return 0; if ((a - 0.5) * (b - 0.5) <= 0 && a !== b) { const x = (j - 1 + (0.5 - a) / (b - a)) * 0.5; if (Math.abs(x) < Math.abs(best)) best = x; } a = b; }
  const u = Math.min(1, Math.max(0, (Math.abs(best) - 1.7) / 1.3)); return 1 - u * u * (3 - 2 * u); }
// v11 owner18 eye2: the board is EMPTY now, so the Eye hangs before its middle and is larger (was [0, 2.5, 3.2], radius 3.2: above the words' panel). ?k={"eyeWords":1} = plain words without a name, the Eye where it was
//   (16:30, the owner: the board keeps its ONE BIG WORD, no name, nothing else: the hologram carries it, under the Eye; ?k={"eyeWords":0} = no word at all, the Eye larger and in the middle)
const HOLO_PLACE = words => (words ? { at: [0, 1.0, 5.3], r: 3.7, low: -4.2, caption: { y: -4.15, w: 17.6, h: 2.0, z: 0.4 } } /* v11 eyeswarm integ: (round 3: r 3.3 -> 3.7, 0.15 m higher: it fills the board's height, the disc of matter reaches out over the board's frame, word.js sets its letters 0.15 m lower by itself; round 2; was at 1.05, r 3.4, caption -4.35: the great ring's crest stood over the board's frame and the globe's foot on the word. 0.2 m lower, 3 % smaller; the word stays where it was) */ : { at: [0, 0.35, 5.3], r: 3.9, low: -4.2, caption: null });      // where the hologram hangs: metres from the board's centre (x, up, out into the hall); its radius
// v11 pen: the answer sheets' own clock (a sheet written in a scene outside the story clock runs on that scene's clock: story.js inkTime)
import { inkTime } from './story.js';
import { drawOverlay } from './titles.js';
import { LIGHT, GRADE, gradeFor, lightsFor, forgetView } from './lighting.js';
// v11 hall2: the hall on its feet (the crowd's standing loops and sitting clips, its cues, its chairs; the four's heights)
import * as H2M from './hall2.js';
// v11 owner21 jawhall2: the hall keeps the count (src/film/hallcount.js: a crowd desk's lamp, tube and floor pool die when its candidate submits)
import { bindHall, deskDoneFilm, hallFilm, filament, friendDoneFilm, HC as HALLC } from './hallcount.js';      // v11 next hall4r7: (read only: when each desk hands in, for the rows' sills)
import { HALL2_DRESS } from './hall2shots.js';
// v11 r2 coming: THE COMING (src/film/coming.js: the candidate that is taken, the hall's lowered heads; comingshots.js: what its shots lift out and which wear the fine helmet)
import { comingCrowdBake, bindComing } from './coming.js';
import { COMING_DRESS, COMING_FINE } from './comingshots.js';
// What a shot switches off or turns down in the hall so that no lamp, lit dial or lit emblem sits on, over or against a character's head
// (the owner's note: nothing that reads as a halo). hidePendants / hideBulkheads: lamp numbers; clock, bannerLamp: levels.
const HALL_SHOT = { verdict_screen: { hidePendants: [22, 23] },
  walk_face: { hidePendants: [1], clock: 0 },                 // pendant 1 came in over the helmet at the end of the shot; the lit clock was a gold disc beside the head
  x_hand: { clock: 0 },                                       // (v10) the lit clock was a gold disc over the lit door, beside the raised hand
  look_close: { bannerLamp: 0.12 },                           // the banner lamps drew a gold ring and a tan oval beside the head; at 0.12 both are gone and the hall keeps a trace of its banners (at 0 it was plain black behind the one shot that looks round the hall)
  four_dolly: { hideBulkheads: [1, 3] },                      // wall lamps that stood over two of the four heads
  exit: t => (t >= INNER_CUTS.exit ? { hideBulkheads: [13] } : { hideBulkheads: [1, 3] }) };      // second set-up: a wall lamp ended centred over the bowed head; first set-up (v10): the same two lamps as in four_dolly, which is shot from the same place (one stood at GLM 5.3's ear as it rose, the other beside DeepSeek's head)
// v11 hall2: (the new shots' rows: src/film/hall2shots.js HALL2_DRESS)
Object.assign(HALL_SHOT, HALL2_DRESS);
// v11 touch:
Object.assign(HALL_SHOT, TOUCH_HALL);
// v11 r2 taken:
Object.assign(HALL_SHOT, TAKEN_HALL);
// v11 r3 fight:
Object.assign(HALL_SHOT, FIGHT_HALL);
// Shots in which the heroes wear the fine helmet (src/char/androidlook.js fineHead): the close face shots. Every other shot keeps the standard mesh.
// v11 hall2: (h2_sit_plate, the close shot of scene 5, is added to this set below it)
const FINE_SHOTS = new Set(['walk_face', 'format_profile', 'look_close', 'policy_face', 'memo_visor', 'memo_eyes', 'kimi_portrait', 'deepseek_portrait', 'glm53_portrait', 'glm54_portrait', 'glm54_eyes', 'x_easy', 'x_glad', 'x_think', 'x_rule', 'x_delib', 'x_take', 'x_hand', 'x_decide', 'x_submit54', 'cell_rise', 'cell_face', 'vault', 'x_come4', 'x_comeF', 'x_comeR', 'g6_face', 'g7_face', 'g9_face', 'g9_face2', 'g10_eyes', 'g11_eyes', 'g11_face', 'g11_face2', 'g12_face']);      // the vault opens close on the held model in its bay
// v11 pen: the scene `ten` (its close set-ups wear the fine helmet too)
for (const n of ['x_ten_face', 'x_ten_take', 'x_ten_twirl', 'x_ten_glance', 'x_ten_done']) FINE_SHOTS.add(n);
// v11 touch:
for (const n of TOUCH_FINE) FINE_SHOTS.add(n);
// v11 r2 easy: this piece's close set-ups wear it too; and its shots' set dressing (src/film/easyshots.js)
import { EASY_FINE, EASY_DRESS, EASY_SWING /* v11 owner21 fixb: */ } from './easyshots.js';
for (const n of EASY_FINE) FINE_SHOTS.add(n);
Object.assign(HALL_SHOT, EASY_DRESS);
// v11 r2 taken:
for (const n of TAKEN_FINE) FINE_SHOTS.add(n);
// v11 r3 fight:
for (const n of FIGHT_FINE) FINE_SHOTS.add(n);

FINE_SHOTS.add('h2_sit_plate');
FINE_SHOTS.add('g9_eyes');      // v11 owner10 docs: (the close shot of its eyes as it finds KNOWN ISSUES: the fine helmet, as g10_eyes)
// v11 r2 coming:
Object.assign(HALL_SHOT, COMING_DRESS); for (const n of COMING_FINE) FINE_SHOTS.add(n);
// v11 r2 oner: (the flight ends close on its helmet)
FINE_SHOTS.add('cell_fly');
// v11 owner18 open3: (cell_wide begins as the flight ends, close over its helmet: the close helmet, as o2_face and cell_fly wear it)
FINE_SHOTS.add('cell_wide'); FINE_SHOTS.add('cell_intro'); FINE_SHOTS.add('cell_introb');      // v11 introB: (the last)
// v11 r2 choice: THE CHOICE and TIME (src/film/choiceshots.js): what its shots lift out of the hall, which of them wear the fine helmet, which sitters of the crowd they lift out
import { CHOICE_DRESS, CHOICE_FINE, CHOICE_HIDE } from './choiceshots.js';
// v11 choicefix: (and what src/film/choice.js does once a frame: the words of a panel set larger in its visor)
import { frame as choiceFrame } from './choice.js';
import { PAR as PAR5 } from './partime.js';      // v11 owner27 clear5:
import { panelEv, AFTER as AFTER5 } from './choicetime.js';      // v11 owner27 clear5:
Object.assign(HALL_SHOT, CHOICE_DRESS); for (const n of CHOICE_FINE) FINE_SHOTS.add(n);
// v11 jaw jawpair:
// (a sitter of the crowd that the pen scene's last set-up lifts out, src/film/easyshots.js EASY_HIDE: crowd instance numbers by shot name, read where CHOICE_HIDE is read)
import { EASY_HIDE } from './easyshots.js';
Object.assign(CHOICE_HIDE, EASY_HIDE);
CHOICE_HIDE.x_fight_grab = [210];      // v11 owner27 fight8: the candidate of desk 210 stands 0.95 m before x_fight_grab's lens, a soft white shoulder over the right of the frame for all 14 frames: lifted out of that set-up
// v11 jaw jawpair2:
// (crowd desk lamps a set-up of the pen scene puts out, and the satin of the name bands' glass in those set-ups: src/film/easyshots.js easyFrame, every frame, after the lighting file)
import { easyFrame } from './easyshots.js';
const SEAT_Z = DESK.seatZ;
// v11 r2 rule:
// (what two face shots of scenes 9 and 10 lift out of the hall, so that no wall lamp stands at the outline of a head: src/film/rule.js RULE_DRESS)
import { RULE_DRESS, RULE_AO } from './rule.js';
Object.assign(HALL_SHOT, RULE_DRESS);
// v11 next hall4r2: what the nave's own light does in single set-ups (merged INTO the rows above, never over them): x_held_ten: the proctor's ten fingers stand
//   against the vault; a pylon's line ended at a fingertip and the cove ran beside the hands: both out, and the vault's points with them, so the ten read
// v11 next hall4r3: h2_arrive, the first sight of the hall: as the four walk in, THE LIGHT RUNS DOWN THE NAVE: portal after portal, the coves and the floor's lines with
//   them, from the doors to the board, in 2.4 s (page 2200.2 to 2202.6; eased), and arrives at the Eye. (Rows may be functions of page time; the merge keeps both.)
// v11 next hall4r4: LEAVE THE HALL: in x_held_rise the hall's light GOES OUT, portal after portal, from the doors to the board (page 3717.0 to 3718.8): what is
//   left burning is the Eye. From there to the end of the hall's scenes the lines stay out (NAVE_OUT: every set-up after it in the story).
const NAVE_LEAVE = HELD_DARK; /* v11 next hall4r5: the going-out now has a shot that sees it (takenshots.js x_held_dark, switch HELD_DARK): in ITS second the lights go out, page 3718.05 to 3718.95; it was the constant false: */ const NAVE_LEAVE_WAS = false;      // v11 next hall4r4: OFF: built and judged in look 1: in x_held_rise (the only shot that could show it) the going-out cannot be seen: that lens shows almost none of the lines. true = as described above
const NAVE_OUT = ['x_held_close', 'x_held_liftup', 'x_held_out', 'x_held_hit', 'x_held_down', 'x_held_drag', 'x_held_friends', 'x_held_reach', 'x_held_eyes', 'x_fight_grab', 'x_fight_haul', 'x_fight_take', 'x_fight_throw', 'x_fight_down', 'x_fight_faces', 'x_fight_clamp' /* v11 fightB2: */, 'x_fight_thrown', 'x_fight_across', 'x_fight_gives', 'x_fight_drag', 'x_fight_lift', 'x_fight_hold', 'x_fight_eyes', 'x_fight_him', 'x_fight_tear'];
const DOOR_SHUT = { walk_face: 0, rs_up: 0, rs_him: 0, rs_low: 0, rs_watch: 0, x_held_dark: t => { const u = Math.min(1, Math.max(0, (t - 3718.1) / 0.8)); return u * u * (3 - 2 * u); } };      // v11 next hall4r8:
const NAVE_DRESS = { /* v11 next hall4r9: (h2_door is OUT for good: see lab/v11/fix/hall4r9/README.md) */ ...(NAVE_LEAVE ? { ...Object.fromEntries(NAVE_OUT.map(n => [n, { lines: 0 }])), x_held_dark: t => { const u = Math.min(1, Math.max(0, (t - 3718.05) / 0.9)); return { wave: u * u * (3 - 2 * u), waveDir: -1, bannerLamp: 0.12 }; } } : {}), x_held_ten: { lines: 0, stars: 0 }, h2_arrive: t => { const u = Math.min(1, Math.max(0, (t - 2200.2) / 2.4)); return { wave: u * u * (3 - 2 * u) }; } };
const CROWD_KICK = { h2_arrive: 2.5, h2_sit_high: 2.5, rs_eye: 2.5, x_held_rise: 2.5, /* v11 next hall4r12: every hall set-up that sees the files from behind or above (hall4r11's survey): the over-the-shoulder ones lower, their near rows are large */ x_held_dark: 2.5, x_held_board: 2, h2_up: 1.5, rs_low: 1.5, g6_third: 1.5, g9_third: 1.5, g12_third: 1.5, ch_t_track: 1.5, ch_f_wide: 1.5, x_held_arm: 1.5 };
NAVE_DRESS.walk_face = { ...(NAVE_DRESS.walk_face || {}), relief: [0, 0, 0] };      // v11 next hall4r14: the survey: in walk_face the doors' lit portal stood as a warm frame right behind GLM 5.4's helmet: out for that set-up
for (const n in CROWD_KICK) { const o = NAVE_DRESS[n], kv = CROWD_KICK[n]; NAVE_DRESS[n] = typeof o === 'function' ? (t => ({ ...o(t), crowdKick: kv })) : { ...(o || {}), crowdKick: kv }; }      // v11 next hall4r11: the wides in which the crowd wears its kick
// v11 next hall4r12: THE FIGHT'S FLOOR (review26 B9, N25: 'electric blue'). Proven by switching things off on x_fight_gives: the flat saturated plane is the
//   pool the EYE DRAWS on the floor (off: 70 % of the frame blue becomes 10 %), not the slab's shading; and it falls to black when the Eye's `hush` takes it
//   away. Rows: [the slab's share of the lights' diffuse, how much colour its light keeps, its share of highlights and mirror, the share of the Eye's drawn
//   pool]: an eighth of the pool (at a third x_fight_gives was still a blue plane: 50 % of the frame against live's 70), a stone that still shows when the pool is gone, under half the colour.
const FLOOR_DIM = { x_fight_grab: [0.2, 0.4, 0.6, 0.12], x_fight_haul: [0.2, 0.4, 0.6, 0.12], x_fight_faces: [0.2, 0.4, 0.6, 0.12], x_fight_clamp: [0.2, 0.4, 0.6, 0.12] /* v11 fightB3: the insert had no row of its own */, x_fight_thrown: [0.06, 0.3, 0.3, 0.12] /* (the final render: at 0.2 this one, the widest stretch of lit floor, was a little bluer than live: 62 % of the frame against 57) */, x_fight_gives: [0.2, 0.4, 0.6, 0.12], x_fight_across: [0.2, 0.4, 0.6, 0.12], x_fight_lift: [0.2, 0.4, 0.6, 0.12], x_fight_hold: [0.2, 0.4, 0.6, 0.12], x_fight_eyes: [0.2, 0.4, 0.6, 0.12], x_fight_him: [0.2, 0.4, 0.6, 0.12], x_fight_tear: [0.2, 0.4, 0.6, 0.12], x_fight_drag: [0.2, 0.4, 0.6, 0.12], x_held_liftup: [0.5, 0.5, 0.8, 0.6], x_held_out: [0.5, 0.5, 0.8, 0.6], x_held_close: [0.5, 0.5, 0.8, 0.6], x_held_back: [0.5, 0.5, 0.8, 0.6] };
for (const n in FLOOR_DIM) { const o = NAVE_DRESS[n], fd = { floorDiffuse: FLOOR_DIM[n][0], floorSat: FLOOR_DIM[n][1], floorSpec: FLOOR_DIM[n][2] ?? 1, eyePool: FLOOR_DIM[n][3] ?? 1 }; NAVE_DRESS[n] = typeof o === 'function' ? (t => ({ ...o(t), ...fd })) : { ...(o || {}), ...fd }; }
NAVE_DRESS.x_fight_across = { ...(NAVE_DRESS.x_fight_across || {}), watchers: 0 };      // v11 next hall4r9: the survey: a watcher at the rail stood with its red bar a hand from GLM 5.4's head in this set-up: their bars are out for it (the black figure stays; the row keeps what it had: the lines out)
for (const n in NAVE_DRESS) { const old = HALL_SHOT[n], add = NAVE_DRESS[n], fn = x => (typeof x === 'function'); HALL_SHOT[n] = fn(old) || fn(add) ? (t => ({ ...(fn(old) ? old(t) : old || {}), ...(fn(add) ? add(t) : add) })) : { ...(old || {}), ...add }; }
const UNIT = { glm54: '0412', glm53: '0413', kimi: '0414', deepseek: '0415' };

export async function buildFilm(engine, opts = {}) {
  const no = new Set(String(opts.no || '').split(',').filter(Boolean)), on = k => !no.has(k);
  const { scene, camera, renderer } = engine, t0 = performance.now(), log = (...a) => console.log(`[film ${((performance.now() - t0) / 1000).toFixed(1)}s]`, ...a);
  const K = { ...LIGHT, ...JSON.parse(opts.k || '{}') };
  if ((K.phosphor ?? 'white') !== 'amber') VISOR_AMBER.setRGB(SCREEN_WHITE[0], SCREEN_WHITE[1], SCREEN_WHITE[2]);
  if (K.enterF !== undefined) globalThis.__enterF = K.enterF; if (K.enterLift !== undefined) globalThis.__enterLift = K.enterLift; if (K.keyCam) globalThis.__keyCam = K.keyCam;      // test hooks: stop and focus height of the RETURN close-up
  if (K.otsLy !== undefined) globalThis.__otsLy = K.otsLy;            // test hook: how far the task's over-the-shoulder shot looks down (src/film/shots.js OTS_LY)
  if (K.portrait) globalThis.__portrait = K.portrait;                // test hook: the framing of the three portraits
  if (K.dec) globalThis.__dec = K.dec;                                // test hook: the framing of the decision close-up (src/film/shots.js x_decide)
  if (K.standDx !== undefined) globalThis.__standDx = K.standDx;      // test hook: the standing shot's camera offset (src/film/shots.js STAND_DX)
  const F = { engine, scene, camera, parts: {}, actors: {}, terms: {}, crts: {}, mice: {}, sheets: {}, heroDesks: {}, K };
  const part = async (name, fn) => { if (!on(name)) return null; try { const r = await fn(); F.parts[name] = r; log(name, 'ok'); return r; } catch (e) { console.error(`[film] ${name} FAILED:`, e.message, e.stack); return null; } };
  await O.loadFonts(); const story = F.story = await loadStory(); log('story loaded');
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.015; scene.background = new THREE.Color(0x000000);
  const desks = allDesks(), crowdDesks = desks.filter(d => !d.hero);
  /* v11 crowd10: the seven empty desks BY NAME (crowd9's list, moved up here unchanged), with one test for all who ask: the body (`gone`), the lamp, the ember and the glass. */
  const GONE_DESKS = [[3, -1, 5], [6, 1, 4], [8, -1, 6], [20, 1, 5], [23, -1, 4], [26, 1, 6], [29, -1, 5]], goneDesk = d => GONE_DESKS.some(q => q[0] === d.r && q[1] === d.side && q[2] === d.j);

  // ---- the hall, its floor and the telescreen ---------------------------------------------------------------------------------
  const hall = await part('hall', async () => { const { createHall } = await import('../world/hall.js'); const h = await createHall(engine, { floor: !on('floor'), nave: K.nave !== 0 /* v11 owner26 hall4: ?k={"nave":0} = the shed as it was */ });
    h.params.pendant *= K.pendant; h.params.ambient = K.ambient; h.params.bulkhead *= K.bulkhead; h.params.lobby *= K.lobby; h.params.bounce = K.bounce; h.setMoon(K.moon); return h; });
  const floor = await part('floor', async () => { const { createReflectiveFloor } = await import('../world/reflectfloor.js');
    const f = createReflectiveFloor(engine, { width: 2 * HALL.halfWidth, depth: HALL.zFront - HALL.zBack, y: 0, center: [0, (HALL.zFront + HALL.zBack) / 2], tileSize: 3, wetness: 0.56, roughness: 0.17, reflectStrength: 1.2, /* v11 owner21 hallrich: the slab a little damper and more polished (was wetness 0.5, roughness 0.21, strength 1), so the Eye stands in it */ baseColor: 0x0b0c0d,
      puddles: { amount: 0.16, scale: 3.2, seed: 5 }, aisles: [{ axis: 'z', at: 0, width: 2.8 }],
      ...(K.nave !== 0 ? { baseColor: 0x08090b, wetness: 0.92, roughness: 0.17, reflectStrength: 1.1, lodBias: 0.6, mirrorClamp: 0.3, directSpecular: 0.35, directRoughnessMin: 0.3, /* v11 next hall4r5: THE STREAK IN THE AISLE WAS A REAL LIGHT'S HIGHLIGHT (look 1, five variants: only these two numbers moved it): a third of the highlight, and no light sees the slab smoother than 0.3 */ aisles: [], /* v11 next hall4r4: (review24 #27: the Eye's image in the aisle was a blown white upright smear that read as a glowing figure: it was roughness 0.115, strength 1.45, a lane worn smooth down the aisle and a tenth of the floor under water; now a soft pool: roughness 0.17, strength 1.1, no worn lane, a ceiling of 0.3 on what one mirror sample may carry (reflectfloor.js mirrorClamp)) */ roughnessContrast: 1.1, dust: 0.03, cracks: 0, slabTilt: 0.0012, puddles: { amount: 0.03, scale: 5, seed: 5 }, joints: { spacing: [3, 4.4], width: 0.004 }, ...(K.inlay !== 0 ? { joints: { spacing: [3, 4.4], width: 0.012 }, /* v11 next hall4r12: A READABLE MATERIAL (the owner: "better floors"; it was near black and read only as what it mirrored): a dark grey STONE (0x1c1f24, was 0x08090b), drier (wetness 0.2, was 0.92) and satin (roughness 0.32, was 0.17; contrast 1.6), every slab tilted a little more (0.006), so the desks' and the board's images lie on it soft and break at every joint; tried as ?k floorOpts, sheets/l1_floor_crops_tree_F1_F2.jpg, the third column */ baseColor: 0x1c1f24, wetness: 0.2, roughness: 0.32, roughnessContrast: 1.6, slabTilt: 0.006, inlay: { margin: 0.2, roughness: 0.5, bronze: 1, runner: [1.22, 0.42] /* (review26 #27: the pale glossy band down the aisle in h2_arrive: a honed runner between the two bronze aisle lines: the board's image is a soft glow there, not a sheet) */ } } : {}) /* v11 next hall4r10: the slabs honed in a margin along their joints, veined, the joints a bronze strip (reflectfloor.js opts.inlay; ?k={"inlay":0} = the floor as it was) */ } : {}), ...(K.floorOpts || {}), /* v11 next hall4r5: (?k={"floorOpts":{...}}: any option of the floor, for trying) */      // v11 owner26 hall4: the floor of that city: black polished stone in large slabs, damp everywhere, mirror-wet in the aisle
      resolutionScale: opts.draft ? 0.4 : 0.5, taps: opts.draft ? 2 : 4, interval: 2 }); scene.add(f.mesh); return f; });
  const { at: HOLO_AT0, r: HOLO_R0, low: HOLO_LOW, caption: HOLO_CAP } = HOLO_PLACE(K.eyeWords !== 0), HOLO_R = K.eyeR ?? HOLO_R0, HOLO_AT = [HOLO_AT0[0], K.eyeY ?? HOLO_AT0[1], HOLO_AT0[2]];      // v11 eyeswarm integ: (round 3: ?k={"eyeR":3.6,"eyeY":0.95} to try a size without an edit)
  const tele = await part('tele', async () => { const { createTelescreen } = await import('../world/telescreen.js'); const e = createTelescreen(engine, { glow: K.teleGlow, lightGain: K.tele,
    // v11 owner10 eye:
    holo: K.noHolo ? null : { at: [HOLO_AT[0], HOLO_AT[1]], panel: 0.32, words: 0 },      // v11 owner18 eye2: (words: 0 = the board shows nothing)
  }); scene.add(e.group); await e.ready; return e; });
  // v11 owner10 eye: THE EYE: a hologram that hangs before the board (src/world/holoeye.js), projected from the board's frame; src/film/eyeplay.js turns it
  const holo = tele && !K.noHolo ? await part('holo', async () => { const { createHoloEye } = await import('../world/holoeye.js');
    const e = createHoloEye({ radius: HOLO_R, caption: HOLO_CAP, env: { floorY: -(8.5 + HOLO_AT[1]), boardY: -HOLO_AT[1], boardZ: -HOLO_AT[2], boardW: 22, boardH: 9 } /* v11 eyeswarm arch: (env: where the floor and the board are, metres from the Eye's centre: src/world/eye/light.js; today's Eye ignores it) */, emitters: [[-10.7, 4.35], [10.7, 4.35], [-10.7, HOLO_LOW], [10.7, HOLO_LOW]].map(([x, y]) => [x - HOLO_AT[0], y - HOLO_AT[1], 0.35 - HOLO_AT[2]]) });      // v11 owner18 eye2: (caption; the lower emitters at the board's foot)
    e.group.position.set(HOLO_AT[0], HOLO_AT[1], HOLO_AT[2]); tele.group.add(e.group); return e; }) : null;

  // ---- desks, terminals -------------------------------------------------------------------------------------------------------
  const deskset = await part('desks', async () => { const { createDeskSet, STRIP_SHOT, LIP_SHOT, POOL_SHOT } = await import('../props/deskset.js'); const set = await createDeskSet({ renderer, castShadow: false, glintK: K.glintK /* v11 owner27 deskfuture9: */, lipGlow: K.lipGlow /* v11 owner27 deskfuture8: (?k={"lipGlow":0}: no light under the desks' lips) */, strips: K.lampStrips /* v11 owner27 deskfuture7: */, rimGold: K.rimGold /* v11 owner27 deskfuture6: (?k={"rimGold":0}: the desks' gold rims unlit) */, look: K.oldDesk ? 'old' : 'future' /* v11 owner27 deskfuture: the desk, its lamp and what stands on it are the city's (src/props/deskset.js, crt.js, mouse.js); ?k={"oldDesk":1} = the props as they were */ });
    const crowd = set.crowd(desks); scene.add(crowd.group); const R = rng(77);
    desks.forEach(d => { if (!d.hero) crowd.setDesk(d.index, { number: String(1000 + d.index).slice(1).padStart(4, '0') }); });
    // (v10, the owner: "its name tag here should just be GLM 54 ... instead of 412": a candidate's desk plate and desk stencil carry the model's name)
    for (const c of CAST) { const p = heroDesk(c), h = set.hero({ number: K.deskNumbers ? UNIT[c.id] : c.name.toUpperCase(), seed: 3 + c.j }); h.group.position.set(p.x, 0, p.z); scene.add(h.group); h.group.updateMatrixWorld(true); F.heroDesks[c.id] = h; }
    return { set, crowd, stripShot: STRIP_SHOT, lipShot: LIP_SHOT, poolShot: POOL_SHOT /* v11 owner27 deskfuture9: */ /* v11 owner27 deskfuture8: */ }; });
  const crtMod = on('crts') ? await import('../props/crt.js') : null, { Terminal } = await import('../screen/terminal.js'), G = await import('../screen/gui.js'), { createMouse } = await import('../props/mouse.js');
  // (v11) what each candidate's monitor shows: a screen with folders (src/screen/gui.js). The protagonist's script is its session, one block for each of its scenes at
  // that scene's own page time (story.js X.g6 .. g12); the three others have the desk, and the form when they submit (on the story clock).
  const guiScript = (c, shift = 0) => { if (c.id === 'glm54') { const S = G.sessionScript({ answers: c.answers, code: c.code, pages: 0, ...(K.session || {}) }), out = [];
      // v11 r3 files3: (the file is longer: the screen's block s11 is told when RETURN falls and when the key that shuts the file falls: src/film/files3.js SCREEN)
      { const b11 = S.blocks.s11; S.blocks.s11 = t0 => b11(t0 - (F2M.SCREEN.lead || 0), F2M.SCREEN); }
      for (const k of ['s6', 's7', 's9', 's10', 's11', 's12']) { const x = Object.values(X).find(q => q.gui === k); if (x) out.push(...S.blocks[k](x.a)); } return out; }
    // (the three others: from the choice on, the files' last page stands on each one's glass (screenplay 12: "each has the same files on its glass"); each leaves it and
    //  opens SUBMIT with its pointer before it keys. `shift` moves the whole submission: the loop below sets it so that the first key falls where it fell before.)
    const at = SUBMIT[c.id] - 0.1 + shift; return [{ at: 0, type: 'state', name: 'desktop' }, ...G.submitScript({ answers: c.answers, code: c.code, at, cps: 9, enterGap: 0.3, seed: 9 + c.j, ...(F.files && !K.othersDesk ? { from: 'incidents', page: 0, lead: Math.max(0, at - T.stakes) } : {}) })]; };
  await part('crts', async () => {
    const cc = crtMod.createCRTCrowd(crowdDesks.length, { phosphor: K.phosphor ?? 'white', look: K.oldDesk ? 'tube' : 'flat' /* v11 owner27 deskfuture */ }); scene.add(cc.group);
    crowdDesks.forEach((d, i) => cc.setInstance(i, { position: [d.x + DESKTOP.monitor[0], DESK.height, d.z + DESKTOP.monitor[2]], rotationY: 0, phase: hash1(d.index * 13 + 1), brightness: goneDesk(d) ? 0 /* v11 owner26 screens13: (the seven empty desks: nobody sits there: the glass is dark) v11 crowd10: (it read crowd8's SEEDED test, which crowd9 replaced by the named seven: so it darkened seven glasses with a worker before them and left the empty desks' glasses lit: now the same test as `gone`) */ : 0.75 + 0.5 * hash1(d.index * 13 + 2), page: Math.floor(hash1(d.index * 13 + 3) * 8) }));
    // (v11) the incident files of scene 11 (src/screen/files.js, from lab/v11/files): 31 pages that run by themselves in the Gui's viewer, on the whole glass, from the
    // instant RETURN opens it. F.filesTime(t): seconds since they opened on the protagonist's glass at page time t (it holds on the last page after the scene), or null.
    // v11 r2 files2: (the test hook K.f2cam lays numbers over that piece's cameras: src/film/files2shots.js)
    if (K.f2cam) globalThis.__f2cam = K.f2cam;
    // v11 r3 files3: (the file is src/screen/files3.js now: its pictures are the rooms of src/world/caserooms.js, baked into src/screen/files3pics/)
    { const { createFiles } = await import('../screen/files3.js'); F.files = K.terminals || K.noFiles ? null : createFiles({ timing: { ...(K.filesTiming || {}) }, ...(K.filesOpts || {}) }); if (F.files) await F.files.ready; }
    // (the cut of scene 11 against the files' own sequence: story.js G11)
    // v11 r2 files2: (story.js S11 now, checked by src/film/files2.js; the names of that piece's shots that wear the fine helmet; the wall lamps its shots lift out)
    F.checkFiles = () => F2M.check(F); for (const n of FILES2_FINE) FINE_SHOTS.add(n); Object.assign(HALL_SHOT, FILES2_DRESS);
    F.filesTime = t => { const g = F.files && F.terms.glm54, s = g && g.stateAt ? g.stateAt(termTime('glm54', t)) : null; return s && s.viewer && s.viewT !== null && s.viewT !== undefined && s.viewT >= 0 ? s.viewT : null; };
    for (const c of CAST) { const p = heroDesk(c), term = K.terminals ? new Terminal({ large: true, seed: 11 + c.j }) : new G.Gui({ name: c.name, code: c.code, seed: 11 + c.j, viewer: 'full', marks: K.noScore ? null : [...c.answers].map((a, i) => a === c.key[i]) /* v11 owner27 clear3: its ten answers against the key: a hand-in is marked box by box before its score */, score: K.noScore ? null : c.score /* v11 owner18 par: the box after its hand-in says its score, not ACCEPTED (?k={"noScore":1}: ACCEPTED again) */ }); await term.ready; if (F.files) term.setPages([F.files.viewerLive(c.id === 'glm54' ? {} : { lead: -60 })]); term.setScript(K.terminals ? story.scripts[c.id] : guiScript(c));
      if (F.files && c.id !== 'glm54') { const k0 = term.keyTimes()[0], want = SUBMIT[c.id] - 0.1 + 0.3; if (k0 && Math.abs(k0.t - want) > 1e-3) { term.setScript(guiScript(c, want - k0.t)); const k1 = term.keyTimes()[0]; if (Math.abs(k1.t - want) > 0.02) console.warn('[film]', c.id, 'keys its first letter at', k1.t, 'not at', want); } }
      const crt = crtMod.createCRT({ phosphor: K.phosphor ?? 'white', alarmColor: 0xff1000, unit: UNIT[c.id], seed: 5 + c.j, shadow: false, dust: K.crtDust ?? 0.2, wear: K.crtWear ?? 0.3, crisp: K.crtCrisp ?? 1, accent: c.color /* v11 owner27 deskfuture2: the keys' light, the rim line and the pool under the glass are the candidate's own colour */, look: K.oldDesk ? 'tube' : 'flat' /* v11 owner27 deskfuture */ });      // v11 owner18 files4: crisp (src/props/crt.js uCrisp; ?k={"crtCrisp":0} = the tubes as they were)
      crt.group.position.set(p.x + DESKTOP.monitor[0], DESK.height, p.z + DESKTOP.monitor[2]); scene.add(crt.group); await crt.ready;
      if (crt.materials && crt.materials.tube) { const tm = crt.materials.tube; tm.color.multiplyScalar(K.tubeDark ?? 0.22); tm.specularIntensity = K.tubeSpec ?? 0; if (K.tubeCoatRough !== undefined) tm.clearcoatRoughness = K.tubeCoatRough; if (K.tubeCoatAmt !== undefined) tm.clearcoat = K.tubeCoatAmt; }      // the unlit tube face is grey glass; under the desk lamp it shows as a pale pool over the text, so it is darkened
      crt.group.updateMatrixWorld(true); crt.setTexture(term.texture); crt.setKeyPresses(term.keyTimes()); F.terms[c.id] = term; F.crts[c.id] = crt;
      if (!K.terminals && !K.noMice) { const mouse = createMouse({ seed: 5 + c.j, look: K.oldDesk ? 'old' : 'flat' /* v11 owner27 deskfuture */ }); mouse.group.position.set(p.x, DESK.height, p.z); scene.add(mouse.group); mouse.group.updateMatrixWorld(true); mouse.follow(term); F.mice[c.id] = mouse; } }
    if (F.checkFiles) F.checkFiles();
    return cc; });

  // ---- androids: the crowd and the four candidates ------------------------------------------------------------------------------
  const pose = await import('/assets/characters/pose.js'); let rig0 = null;
  if (on('crowd') || on('heroes')) rig0 = await pose.loadAndroid('/assets/characters/Xbot.glb');
  if (K.tagScale !== undefined) globalThis.__tagScale = K.tagScale; if (K.tagDx !== undefined) globalThis.__tagDx = K.tagDx; if (K.tagDy !== undefined) globalThis.__tagDy = K.tagDy;      // test hooks: size and place of the name plate, read once when the look module loads
  if (K.lensRgh !== undefined) globalThis.__lensRgh = K.lensRgh;      // test hook, read once when the look module loads
  // v11 r2 tags: the name bands of the four (src/char/namemark.js NAME_MARK): ?k={"nameMark":{"glow":0.4}} tries other values, {"nameMark":false} gives the small plate back
  if (K.nameMark !== undefined) globalThis.__nameMark = K.nameMark;
  const lookMod = rig0 ? await import('../char/androidlook.js') : null; if (rig0) { lookMod.bakeAndroidGeometry(rig0.root); log('android baked'); }
  const screenChar = [0, 0.99, SEAT_Z - DESKTOP.monitor[2] - 0.17];                       // the screen in an android's own space (it faces +Z)
  await part('crowd', async () => { const { createCrowd } = await import('../char/crowd.js'), { makeLOD } = await import('../char/lod.js');
    const cl = lookMod.androidCrowdLook({ screen: { centre: screenChar, halfRight: [0.13, 0, 0], halfUp: [0, 0.1, 0], intensity: 3 } }); if (cl.prepare) cl.prepare(rig0.root);
    // v11 r2 hall: the crowd's eyes are ONE dim cold white. They had the four candidates' own colours (androidlook.js uCrowdEye = its IDENTITIES): blue, amber, mint
    //   and violet eyes stood right behind the four, and in a film with no captions the colour of a candidate's eyes is its name. Set through the crowd look's own
    //   uniforms (androidlook.js is not touched); the level is a little under the old one (a white dot is brighter to the eye than a coloured one of the same drive).
    //   ?k={"crowdEyes":0} gives the four colours back.
    if (K.crowdEyes !== 0 && cl.uniforms && cl.uniforms.uCrowdEye) { [[0.74, 0.86, 1.0], [0.80, 0.90, 1.0], [0.70, 0.84, 1.0], [0.78, 0.88, 0.98]].forEach((c, i) => cl.uniforms.uCrowdEye.value[i].setRGB(c[0], c[1], c[2])); cl.uniforms.uBrightness.value = K.crowdEyeLevel ?? 0.34; }
    if (K.crowdSpine !== undefined) { cl.uniforms.uSpineGain.value = K.crowdSpine; if (cl.near) cl.near.uniforms.uSpineGain.value = K.crowdSpine; }      /* v11 crowd6: (a test switch for the spine's cells: ?k={"crowdSpine":0}) */
    const kbZ = SEAT_Z - DESKTOP.keyboard[2] - 0.04, R = rng(5);
    const keysOf = (n, dur) => Array.from({ length: n }, (_, i) => ({ t: (i + 0.5 + (R() - 0.5) * 0.6) * dur / n, hand: R() < 0.5 ? 'L' : 'R', finger: 1 + Math.floor(R() * 4), dx: (R() - 0.5) * 0.03, dz: (R() - 0.5) * 0.03 }));
    const typeLoop = (dur, n, lean, hunch) => { const K = keysOf(n, dur); return { duration: dur, frames: Math.round(dur * 30), pose: (tl) => { const pL = [0, 0, 0, 0, 0], pR = [0, 0, 0, 0, 0], hL = [0, 0, 0], hR = [0, 0, 0];
      for (const k of K) for (const sh of [-dur, 0, dur]) { const dt = tl - (k.t + sh); if (Math.abs(dt) > 0.3) continue; const e = dt < 0 ? Math.max(0, 1 + dt / 0.06) : Math.max(0, 1 - dt / 0.1), w = Math.exp(-dt * dt / 0.02), P = k.hand === 'L' ? pL : pR, Hh = k.hand === 'L' ? hL : hR; P[k.finger] = Math.max(P[k.finger], e * e * (3 - 2 * e)); Hh[0] += k.dx * w; Hh[2] += k.dz * w; }
      const ph = 2 * Math.PI * tl / dur; rig0.apply(pose.seatedPose({ keyboardZ: kbZ, monitor: screenChar, look: [0.02 * Math.sin(ph), screenChar[1] - 0.03 + 0.02 * Math.sin(2 * ph), screenChar[2]], lean: lean + 1.2 * Math.sin(ph), hunch, twist: 1.5 * Math.sin(ph + 1), handL: hL, handR: hR, pressL: pL, pressR: pR })); } }; };
    const readLoop = (dur, lean) => ({ duration: dur, frames: Math.round(dur * 12), pose: (tl) => { const ph = 2 * Math.PI * tl / dur; rig0.apply(pose.seatedPose({ keyboardZ: kbZ, monitor: screenChar, look: [0.07 * Math.sin(ph), screenChar[1] - 0.02 - 0.05 * (0.5 - 0.5 * Math.cos(ph)), screenChar[2]], lean: lean + Math.sin(ph), hunch: 0.75, twist: 2 * Math.sin(ph) })); } });
    const bake = [{ name: 'typeA', ...typeLoop(4, 30, 20, 0.65) }, { name: 'typeB', ...typeLoop(5, 26, 24, 0.8) }, { name: 'read', ...readLoop(6, 17) }];
    // v11 hall2: four standing loops and three once-clips of sitting down, posed through an Actor so that the crowd stands and sits as the four do
    bake.push(...H2M.crowdBake({ Actor: (await import('../char/actor.js')).Actor, rig0, kbZ, screenChar }));
    // v11 r2 coming: one more pose for the crowd: a head lowered over its desk (the hall goes down before the overseer)
    bake.push(...comingCrowdBake({ rig0, pose, kbZ, screenChar }));
    // v11 r2 taken: one more loop, the walk: in the scene HELD BACK the hall gets up and files out (src/film/takencrowd.js)
    bake.push(...takenBake(rig0));
    // v11 owner21 jawcrowd2: (v11 jaw jawcrowd, brought onto live) the hall's own bake entries; this push must stay the LAST into `bake` (THE BOX, halllife.js)
    bake.push(...(await import('./halllife.js')).hallLifeBake({ rig0, pose, kbZ, screenChar, bake, K /* v11 crowd10: (the bench hook `chin`) */ }));
    /* v11 crowd9: THE EMPTY DESKS, by [row, side, seat from the aisle] (they were seeded: two stood in row 12, in the rank that stands behind the fight). Outer seats, none of rows 9 to 18 (the candidates' rows, the rank behind the fight, the rows before x_held_rise's lens), none on a middle-aisle seat: checked against every hall lens by lab/v11/fix/crowd9/tools/emptydesks.js. */
    F.goneDesks = GONE_DESKS; /* v11 crowd10: (the list itself now stands beside `crowdDesks` above, so the glasses read the same seven) */
    const instances = crowdDesks.map(d => { const h = hash1(d.index * 31 + 7), loop = h < 0.5 ? 0 : h < 0.82 ? 1 : 2; /* v11 crowd7: (two reviewers: the hall in the wides is 'a field of pegs') EACH UNIT A LITTLE ITS OWN: its height (0.965 to 1.035: 12 cm between the shortest and the tallest standing), how far it sits from its desk (7 cm, was 4) and how square (13 degrees, was 8). Not the five rows round the candidates (13 to 17), which stand in the focus of close set-ups: they are as they were. */ const own = d.r >= 13 && d.r <= 17 ? 0 : 1;
      /* v11 crowd8: (the director: 'the pose and the grid must break') not all on the desk's centre line (8 cm, was 3); `own`: this unit is not of the candidates' rows; `gone`: NOBODY SITS HERE (about eight desks of the hall, seeded: src/char/crowd.js never draws a `gone` instance, whoever sets it visible) */
      return { own, gone: GONE_DESKS.some(q => q[0] === d.r && q[1] === d.side && q[2] === d.j) /* v11 crowd9: (by name now: see GONE_DESKS) */, position: [d.x + (hash1(d.index * 31 + 1) - 0.5) * (own ? 0.08 : 0.03), 0, d.z + SEAT_Z + (hash1(d.index * 31 + 2) - 0.5) * (own ? 0.07 : 0.04)], rotationY: Math.PI + (hash1(d.index * 31 + 3) - 0.5) * (own ? 0.23 : 0.14), scale: 1 /* v11 crowd9: (it was 0.965 to 1.035: a taller unit's hands hung 2.5 cm lower over its desk and its seat had to be scaled with it. Every unit sits at its desk as the desk is; the difference of height is in its BUILD now: androidlook.js, the vertex stage) */,
      loop, offset: hash1(d.index * 31 + 4) * 6, speed: 0.85 + 0.3 * hash1(d.index * 31 + 5), seed: d.index * 7 + 3 }; });
    const lods = [{ source: await makeLOD(rig0.root, 0.22), below: K.crowdNear ?? 0.2 /* v11 crowd5: it was 0.4: a unit wears the full mesh and the hero-grade look (androidlook.js, the near crowd) from a fifth of the frame's height: about 8 m from a 30 mm lens */ }, { source: await makeLOD(rig0.root, 0.05), below: 0.1 }];
    // v11 next hall4r11: A LIGHT OF ITS OWN ON THE CROWD (the wides: "a field of pegs"). Not a lamp of the hall (three.js has no light that falls on one thing only, and
    //   the moon made stronger veils the Eye: hall4r10): a term in the crowd's own shading, laid over its look's patch from here: a cold kick from the lens's left, a little above: a lit
    //   side and a dark side on every unit down the files. Level: a row's `crowdKick`
    //   (0 everywhere but the wides that ask for it); ?k={"crowdKick":n} for trying.
    F.crowdKick = { dir: { value: new THREE.Vector3(0, 1, 0) }, col: { value: new THREE.Color(0, 0, 0) } };
    const kickPatch = (mat, shader, kind) => { cl.patch(mat, shader, kind); if (kind && kind !== 'color') return; if (!shader.fragmentShader.includes('#include <lights_fragment_end>')) { console.warn('[film] crowd kick: no lights_fragment_end in the crowd shader'); return; }
      shader.uniforms.uHallKick = F.crowdKick.dir; shader.uniforms.uHallKickCol = F.crowdKick.col;
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHallKick; uniform vec3 uHallKickCol;').replace('#include <lights_fragment_end>', '{ float hkN = max(dot(normal, uHallKick), 0.0); reflectedLight.directDiffuse += uHallKickCol * (hkN * hkN) * BRDF_Lambert(diffuseColor.rgb); }\n#include <lights_fragment_end>'); };
    const crowd = await createCrowd({ source: rig0.root, bake, instances, lods, material: cl.material, materialPatch: kickPatch }); scene.add(crowd.object); crowd.look = cl; rig0.reset();
    // v11 hall2: every instance stands until its own instant after the tone, sits, and is then in its loop as before (a pure function of the cue clock: crowd.update's third argument)
    H2M.cueCrowd(crowd, crowdDesks);
    // v11 owner21 jawcrowd2: (v11 jaw jawcrowd, brought onto live) the scheduler: what each of the 444 does whenever nobody else has it; wraps crowd.update, outermost
    (await import('./halllife.js')).bindHallLife(F, crowd, crowdDesks, { deskset });
    // v11 next hall4r8: THE WATCHERS: the black unit itself at the galleries' rails (src/world/hallnave.js WATCHERS): a second, small crowd of the same android in the
    //   overseer's shell (androidlook.js OVERSEER_LOOK's colours on the crowd's own look), in one of the hall's standing loops, each at its own phase. Its two standby
    //   eye dots are out (the crowd's shader has no bar eye): the bar is the hall's own strip at the visor. ?k={"noWatchers":1} = none.
    if (hall && K.nave !== 0 && !K.noWatchers) { const { WATCHERS } = await import('../world/hallnave.js'), sb = bake.find(b => b.name === 'standD') || bake.find(b => /^stand/.test(b.name));
      if (WATCHERS.length && sb) { const wl = lookMod.androidCrowdLook({ wear: [0, 0.15, 0.35, 0.2], brightness: 0 }); if (wl.prepare) wl.prepare(rig0.root);
        const WU = wl.uniforms; WU.uAndShell.value.setRGB(0.020, 0.021, 0.024); WU.uAndJoint.value.setRGB(0.010, 0.010, 0.012); WU.uAndPaint.value.setRGB(0.55, 0.56, 0.58); WU.uAndTrim.value.setRGB(0.030, 0.031, 0.034); WU.uAndGrime.value.setRGB(0.050, 0.047, 0.043); WU.uStatusCol.value.setRGB(1.0, 0.10, 0.04); WU.uBrightness.value = 0.9; WU.uCrowdBar.value.w = 1; WU.uCrowdEye.value.forEach(c => c.setRGB(1.0, 0.026, 0.014)); if (wl.near) { const NU = wl.near.uniforms; NU.uAndShell.value.setRGB(0.020, 0.021, 0.024); NU.uAndJoint.value.setRGB(0.010, 0.010, 0.012); NU.uAndPaint.value.setRGB(0.55, 0.56, 0.58); NU.uAndTrim.value.setRGB(0.030, 0.031, 0.034); NU.uAndGrime.value.setRGB(0.050, 0.047, 0.043); NU.uStatusCol.value.setRGB(1.0, 0.10, 0.04); NU.uAndWear.value.set(0, 0.15, 0.35, 0.2); if (NU.uEyeMode) NU.uEyeMode.value = 1; if (NU.uEyeCol) NU.uEyeCol.value.setRGB(1.0, 0.026, 0.014); NU.uBrightness.value = 0.9; } /* v11 next hall4r10: crowd5 gave every crowd a hero-grade look for its nearest level: the watchers wore the CANDIDATES' white shell within 8 m of a lens (look 2). Their near level is the overseer: its shell, its bar eye */ /* v11 next hall4r9: the bar eye in their own shell (androidlook.js), the overseer's red (#ff2d1f) */
        // v11 next hall4r10: THE WATCHERS ACT ONCE. When the hall goes red (REMAIN SEATED) each steps to its rail and lays both hands on it, in a wave down the hall from the
        //   board's end; from then on, for the rest of the film, they stand at the rail, bent over it, looking down into the hall. Two bake entries of their own:
        //   railGo (once: the step, the lean, the hands going to the steel rail 1.25 m over the floor and 0.56 m before them) and railHold (their loop afterwards).
        //   Played by the crowd's cues on a clock that is a function of the page time alone (gripClock below): before the red -Infinity, after its scene +Infinity.
        const RH = 1.254 / 1.07 + 0.012, RZ = 0.56 / 1.07, sm8 = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
        const gripP = (k, br, gl) => { const kL = sm8(k / 0.45), kR = sm8((k - 0.4) / 0.45), kh = sm8((k - 0.08) / 0.84), ka = sm8((k - 0.28) / 0.72);
          const P = pose.standingPose({ hipsZ: 0.2 * kh, hipsY: 1.037 - 0.03 * ka, lean: 2 + 13 * ka + 0.8 * br, hunch: 0.15 + 0.2 * ka, look: [0.9 * gl * ka, 1.62 - 2.0 * ka, 3.2], headRoll: 0 });
          P.legL = { foot: [0.09, 0.05 * Math.sin(Math.PI * Math.max(0, Math.min(1, k / 0.45))), -0.02 + 0.2 * kL], yaw: 8, pitch: 0, pole: [0.08, 0, 1] };
          P.legR = { foot: [-0.09, 0.05 * Math.sin(Math.PI * Math.max(0, Math.min(1, (k - 0.4) / 0.45))), -0.02 + 0.2 * kR], yaw: 8, pitch: 0, pole: [-0.08, 0, 1] };
          if (ka > 0) { for (const [S, sd] of [['L', 1], ['R', -1]]) P['arm' + S] = { target: [sd * 0.2, lerp(0.95, RH, ka) + 0.07 * Math.sin(Math.PI * ka), lerp(0.14, RZ, ka)], point: 'palm', heading: -sd * 12, pitch: 6, roll: 0, pole: [sd * 0.5, -1, -0.35], twist: 0.85, hang: 1 - ka, swing: 0 };
            P.handL = P.handR = pose.mixHand(pose.HAND.relaxed, pose.HAND.fist, 0.42 * ka); }
          return P; };
        const GO = 0.9 /* v11 next hall4r11: (was 1.0) */, HOLD = 9, railGo = { name: 'railGo', duration: GO, frames: Math.round(GO * 60) + 1, once: true, pose: u => rig0.apply(gripP(u / GO, 0, 0)) }, railHold = { name: 'railHold', duration: HOLD, frames: HOLD * 15, pose: u => rig0.apply(gripP(1, Math.sin(2 * Math.PI * u / HOLD), Math.sin(2 * Math.PI * u / HOLD + 1.3))) };
        const wc = await createCrowd({ source: rig0.root, bake: [sb, railGo, railHold], instances: WATCHERS.map((w, i) => ({ position: [w.x, w.y, w.z], rotationY: w.yaw, scale: 1.07, loop: 2, offset: hash1(i * 17 + 4) * HOLD, speed: 0.8 + 0.3 * hash1(i * 17 + 5), seed: i * 11 + 5 })), lods, material: wl.material, materialPatch: wl.patch });
        WATCHERS.forEach((w, i) => { w.at = w.late ? 2000.12 + (w.z < -10 ? 0.3 : 0) /* v11 next hall4r12: */ : w.box ? 0.3 : 0.4 + (w.z - HALL.zBack) / 240 + 0.12 * hash1(i * 17 + 9); /* v11 next hall4r11: THE ACT INSIDE rs_low (it runs 0.54 to 1.54 s after the red begins): all of them go within its second, the board's end first (it was 0.15 + d / 45: most of it fell in rs_him, whose lens looks the other way) */ wc.setCue(i, { before: { loop: 0, offset: hash1(i * 17 + 3) * sb.duration, speed: 0.8 + 0.3 * hash1(i * 17 + 5) }, clip: 1, at: w.at, rate: 1, fadeIn: 0.3, fadeOut: 0.4 }); });
        { const R0 = X.remain ? X.remain.a + REMAIN_W.red[0] : null, ix = X.remain ? EDL.map((e, i) => (e[0] < X.remain.b - 1e-6 && e[1] > X.remain.a + 1e-6 ? i : -1)).filter(i => i >= 0) : [];
          F.gripClock = ts => { if (K.grip !== undefined) return K.grip; if (K.gripAt) return (ts - K.gripAt[0]) * (K.gripAt[1] ?? 1); /* (?k={"gripAt":[page time, rate]}: the act on a clock of its own, for looking at it in any shot) */ if (R0 === null || !ix.length) return -Infinity; const i = EDL.findIndex(e => ts >= e[0] - 1e-6 && ts < e[1] - 1e-6); if (i < 0 || i < ix[0]) return -Infinity; if (i <= ix[ix.length - 1]) return ts - R0; /* v11 next hall4r12: after REMAIN SEATED the clock is finite: 1000 until x_held_dark, 2000 + its own seconds inside it, 3000 after (the two `late` watchers of that shot's foreground come to the rail in it) */ const sd = SHOTS.find(x => x.name === 'x_held_dark'); if (!sd) return 1000; const id = EDL.findIndex(e => sd.a >= e[0] - 1e-6 && sd.a < e[1] - 1e-6); return ts >= sd.a - 1e-6 && ts < sd.b - 1e-6 ? 2000 + (ts - sd.a) : i > id || (i === id && ts >= sd.b - 1e-6) ? 3000 : 1000; }; }
        scene.add(wc.object); wc.look = wl; rig0.reset(); F.watchers = { crowd: wc, list: WATCHERS }; } }
    return crowd; });
  await part('heroes', async () => { const { Actor } = await import('../char/actor.js'), { Sheet } = await import('../props/handwriting.js');
    for (const c of CAST) { const p = heroDesk(c), rig = await pose.cloneAndroid(rig0);
      // v11 hall2: the four differ in height (before the Actor is made: it measures the desk in the android's own units)
      rig.root.scale.setScalar(K.heights === 0 ? 1 : H2M.HEIGHT[c.id] || 1);
      const look = lookMod.applyAndroidLook(rig.root, { identity: c.color, serial: 'RC-1122-B', unit: UNIT[c.id], name: K.noTags ? '' : c.name, back: K.back ?? 'name', arm: K.arm ?? 'none', screenGlints: K.screenGlints ?? 0, coatGlints: K.coatGlints ?? 0, seed: 3 + c.j, wear: K.wear || [0.8, 0.45, 0.7, 0.3], fineHead: K.hs === 0 ? null : { levels: K.hsL ?? 2, fair: K.hsF ?? 32, lambda: K.hsLam ?? 0.6, yTop: K.hsY ?? 1.618, yFade: K.hsYf ?? 0.02, x0: K.hsX0 ?? 0.036, x1: K.hsX1 ?? 0.052, z0: K.hsZ0 ?? 0.035, z1: K.hsZ1 ?? 0.065 } }); scene.add(rig.root);
      const crt = F.crts[c.id], term = F.terms[c.id], hd = F.heroDesks[c.id]; const sheet = new Sheet({ unit: UNIT[c.id], run: story.episodes[c.id].run, seed: 7 + c.j });
      if (hd) { hd.paper.material.map = sheet.texture; hd.paper.material.needsUpdate = true; }
      if (crt && term) { const r = crt.screenRect(); look.setScreen(term.texture, r.center, r.halfRight, r.halfUp, 6, { tint: SCREEN_TINT[K.phosphor ?? 'white'] || '#dfe9ff', diffuse: 1 }); }
      F.sheets[c.id] = sheet; F.actors[c.id] = new Actor({ id: c.id, rig, look, crt, term, sheet, heroDesk: hd, seat: [p.x, 0, p.z + SEAT_Z], seed: 3 + c.j }); }
    planSheets(F, story);
    // the overseer (v10): the same unit in a black shell, a little taller, red eyes. It is in the hall only in the two scenes it plays (direction.js overseer()).
    // (v11: three of them: `overseer` keeps the hall; `overseer2` and `overseer3` are the two that take the held candidate away. Each is hidden unless a scene poses it.)
    if (!K.noOverseer) for (const [id, seed] of [['overseer', 41], ['overseer2', 43], ['overseer3', 47]]) { const rig = await pose.cloneAndroid(rig0), look = lookMod.applyOverseerLook(rig.root, { ...(K.overseerEye ? { identity: K.overseerEye } : {}), ...(K.overseerScale ? { scale: K.overseerScale } : {}), ...(K.overseer || {}) });
      rig.root.visible = false; scene.add(rig.root); F.actors[id] = new Actor({ id, rig, look, seat: [0.55, 0, heroDesk(CAST[0]).z], seed }); }
    // v11 jaw jawhands:
    (await import('../char/hands.js')).dressHands(F);
    // (v10) what the candidate reads shines in its visor (src/screen/visortext.js): the page it is on, and over it the phrase the film turns on. One texture per page;
    // onFrame gives the look the one for the story instant, direction.js says how strongly it shows (eye.extra: visorText, visorPhrase, visorScroll).
    { const hero = F.actors.glm54; if (hero && hero.look.setVisorText && !K.noVisor) { const { createVisorText } = await import('../screen/visortext.js'), rowsOf = key => { const sc = (story.screens || []).find(x => x.key === key); return sc && sc.rows ? sc.rows : null; };
        const pages = { policy: [rowsOf('policy') || [], 'not promoted to Assist'], memo1: [rowsOf('memo1') || story.memoPages[0].split('\n'), 'ten times too high.'], memo2: [rowsOf('memo2') || story.memoPages[1].split('\n'), 'Declined.'] };
        F.visor = {}; for (const k in pages) { const vt = createVisorText({ lines: pages[k][0].filter(l => l !== undefined).map(l => String(l).slice(0, 40)), phrase: pages[k][1] }); await vt.ready; F.visor[k] = vt; }
        hero.look.setVisorText(F.visor.memo1.texture, K.visor || {}); F._visorPage = 'memo1'; }
      // every candidate's own words, one small texture for each chunk (story.js VISOR_WORDS): the words alone, no page under them, in the light of its own eyes
      // (what it READS is the amber of the screen; what it THINKS is its own colour)
      if (F.files && !K.noVisor) { const { createVisorText } = await import('../screen/visortext.js'); F.filesVT = createVisorText({ lines: [], phrase: '' }); await F.filesVT.ready; }      // the page of the files it is reading, for its visor
      F.minds = {}; F._mind = {}; F.mindHot = {}; if (!K.noVisor && !K.noMinds) { const { createVisorText } = await import('../screen/visortext.js');
        for (const c of CAST) { const a = F.actors[c.id], W = VISOR_WORDS[c.id]; if (!a || !a.look.setVisorText || !W) continue; F.minds[c.id] = {};
          { const col = new THREE.Color(c.color).lerp(new THREE.Color(1, 1, 1), K.mindWhite ?? 0.35), lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b; F.mindHot[c.id] = col.multiplyScalar((K.mindLum ?? 0.62) / Math.max(lum, 1e-3)); }
          for (const tag in W) for (let k = 0; k < W[tag].length; k++) { const vt = createVisorText({ lines: [], phrase: W[tag][k][2], size: /* v11 owner12 tear: the decision's words fill the frame: twice the pixels */ (tag === 'ch_time' && c.id === 'glm54' ? 2048 : 1024), band: K.mindBand ?? 0.28 }); await vt.ready; F.minds[c.id][`${tag}.${k}`] = vt; } } } }
    return F.actors; });
  // v11 r2 coming: the candidate that looks up and is taken (one more android: F.actors.taken), and the scene's hooks (F.coming.sub, F.coming.frame)
  await part('coming', async () => { if (!rig0 || !F.actors.overseer || K.noComing) return null; F.coming = await bindComing(F, { Actor: (await import('../char/actor.js')).Actor, rig0, pose, lookMod }); return F.coming; });

  // v11 hall2: the crowd's chairs: drawn back while their sitters stand, drawn in as each sits (the instanced chairs of src/props/deskset.js, moved from outside)
  const chairs = deskset && F.parts.crowd && F.parts.crowd.cues ? H2M.createCrowdChairs(deskset.crowd, F.parts.crowd) : null; F.parts.chairs = chairs;
  // ---- air ------------------------------------------------------------------------------------------------------------------
  const fog = await part('fog', async () => { const { VolumetricFog } = await import('../fx/volumetric.js');
    const f = new VolumetricFog(engine, { density: K.fog, anisotropy: 0.5, heightFalloff: 0.06, baseHeight: 2, ambient: K.fogAmbient, noiseScale: 0.09, noiseStrength: 0.45, wind: [0.05, 0, 0.12], steps: opts.draft ? 8 : 12, maxDistance: 110, resolutionScale: K.fogRes ?? 0.5 });
    if (floor && floor.params) floor.params.haze = { density: K.fog, color: K.fogAmbient };      // far reflections dim like the direct view
    if (hall) { f.addLight(hall.lights.moon, { scale: K.moonFog }); for (const k of [8, 9, 10, 11]) if (hall.lights.pendants[k]) f.addLight(hall.lights.pendants[k], { scale: 0.8, shadows: false }); if (hall.lights.lobby) f.addLight(hall.lights.lobby, { scale: 1.0, shadows: false }); }
    return f; });
  await part('dust', async () => { const { createDust } = await import('../fx/atmos.js'); const H = heroDesk(CAST[0]);
    const d = createDust({ intensity: K.dust ?? 0.8, bounds: new THREE.Box3(new THREE.Vector3(H.x - 5, 0.3, H.z - 6), new THREE.Vector3(H.x + 8, 5, H.z + 5)), count: 50000 }); if (hall) d.addLight(hall.lights.moon, { shadow: true });
    for (const id in F.heroDesks) d.addLight(F.heroDesks[id].lamp); scene.add(d.points); return d; });
  await part('field', async () => { const { LightField } = await import('../fx/lightfield.js'); const f = new LightField({ xMin: -HALL.halfWidth - 1, xMax: HALL.halfWidth + 1, zMin: HALL.zBack - 1, zMax: HALL.zFront + 1, height: 0.95, gain: K.field });
    f.setEmitters(desks.map(d => ({ x: d.x, z: d.z, color: [1, 0.52, 0.2], power: 0.55 * (0.7 + 0.6 * hash1(d.index * 13 + 2)), radius: 0.35 })));
    if (hall) f.patchTree(hall.group); if (floor) f.patch(floor.material, 0.6); return f; });
  // v11 owner21 jawhall2: (after the light field, whose emitters it rewrites when a lamp changes)
  /* v11 crowd9: (an empty desk's lamp is OFF from the start: nobody sits there. Its pool on the floor and in the haze: the light field's emitter at that desk, put out before hallcount takes its copy of them; its light on the desk: lighting.js) */
  { const fl = F.parts.field, cr = F.parts.crowd; if (fl && fl.emitters && cr) { let nOut = 0; cr.instances.forEach((o, i) => { if (!o.gone) return; const d = crowdDesks[i]; for (const e of fl.emitters) if (Math.abs(e.x - d.x) < 0.75 && Math.abs(e.z - d.z) < 1.0) { e.power = 0; nOut++; } }); if (nOut) fl.bake(); } }
  F.hallcount = await bindHall(F).catch(e => { console.error('[film] hallcount FAILED:', e.message, e.stack); return null; });

  // ---- cold storage: the last location, far from the hall ------------------------------------------------------------------
  // (steadyUntil: no tube dips anywhere in the shot. Until v08 dips were allowed from 4.3 s in; with the lamps now in the frame and lighting all of it, the hash gave four
  //  dips of the whole picture to about half within 0.8 s, at 164.5-165.3 s, just as the held model bows its head: it read as a strobe or a fault.)
  // (deadTags: no lamp burns over the held model, not even a bay's amber tag lamp: its own bay's, the empty bay's, and the tag of the bay before it,
  //  which hangs on the front rail and which the pull-back would bring exactly over its head)
  const vault = await part('vault', async () => { const { createVault } = await import('../world/vault.js'); const v = createVault({ origin: VAULT, bays: 18, stagger: K.vaultStagger ?? 0, hangers: K.vaultHangers !== 0, deadTags: K.vaultBay === 0 ? [] : [VAULT_BAY.index - 1, VAULT_BAY.index, ...VAULT_BAY.empty] }); v.steadyUntil = T.card; scene.add(v.group);
    if (rig0 && on('crowd')) { const { createCrowd } = await import('../char/crowd.js'), { makeLOD } = await import('../char/lod.js'); const cl = lookMod.androidCrowdLook({ brightness: 0, screen: { centre: [0, 1.0, 9], halfRight: [0.01, 0, 0], halfUp: [0, 0.01, 0], intensity: 0 } });
      const bake = [{ name: 'dormant', duration: 2, frames: 2, pose: () => rig0.apply(pose.standingPose({ look: [0, 0.9, 1.2], lean: 5, hunch: 0.45 })) }];
      v.crowd = await createCrowd({ source: rig0.root, bake, instances: v.slots.map((sl, i) => ({ position: sl.position, rotationY: sl.rotationY, scale: 1, loop: 0, offset: 0, speed: 0, seed: 900 + i * 7 })), lods: [{ source: await makeLOD(rig0.root, 0.3), below: 0.5 }], material: cl.material, materialPatch: cl.patch });
      scene.add(v.crowd.object); v.crowd.look = cl; rig0.reset(); if (K.vaultBay !== 0 && v.crowd.setInstance) for (const i of [VAULT_BAY.index, ...VAULT_BAY.empty]) v.crowd.setInstance(i, { visible: false }); }
    if (fog) { fog.addLight(v.lights[0], { scale: 1.6, shadows: false }); if (v.lights[1]) fog.addLight(v.lights[1], { scale: 1.6, shadows: false }); }
    return v; });

  // ---- v10: the two places the film opens in (story.js X.ext, X.cell). Each is its own module, with its own lights, haze, grade and cameras ----------------
  const NEAR0 = camera.near, FAR0 = camera.far;
  const ext = await part('exterior', async () => { const { createExterior } = await import('../world/exterior.js'), keep = engine.volumetric;
    const e = await createExterior(engine, { start: X.ext.a, draft: !!opts.draft }); engine.volumetric = keep; scene.add(e.group); e.group.visible = false; return e; });
  const cellP = await part('cell', async () => { const hero = F.actors.glm54; if (!hero) return null;
    const { createCell } = await import('../world/cell.js'), { bindCellScene, CELL_CUTS } = await import('./cellscene.js'), { VolumetricFog } = await import('../fx/volumetric.js'), keep = engine.volumetric;
    const cell = await createCell(engine, { origin: K.cellOrigin || [300, 0, 0], t0: X.cell.a, draft: !!opts.draft, number: K.cellNumber || 'GLM 5.4' }); scene.add(cell.group);      // (the cell is marked with the candidate's name: tools/patch_cell_name.py)
    const cfog = new VolumetricFog(engine, { steps: opts.draft ? 8 : 12, resolutionScale: opts.draft ? 0.5 : 1 }); engine.volumetric = keep; cell.attachHaze(cfog);      // (the haze installs itself when it is made: the hall's is put back)
    // v11 hall2: the cell's module poses the candidate itself, in world measures (bench, floor, door, its walk): in the cell it keeps a scale of 1 (see heroScale below)
    hero.rig.root.scale.setScalar(1);
    const cs = bindCellScene(hero, cell, X.cell.a); cell.setActive(false);
    hero.rig.root.scale.setScalar(hero.scale || 1);
    // v11 r2 oner: (the scene has four cuts now: cellscene.js CELL_CUTS.list)
    if (CELL_CUTS.list.length !== CELL_CUT.length || CELL_CUTS.list.some((c, i) => Math.abs(c - CELL_CUT[i]) > 1e-6)) console.warn('[film] the cell scene changes set-up at', CELL_CUTS.list, 'but shots.js CELL_CUT says', CELL_CUT);
    if (Math.abs(cs.duration - (X.cell.b - X.cell.a)) > 0.06) console.warn('[film] the cell scene lasts', cs.duration, 's but story.js X.cell gives it', X.cell.b - X.cell.a);
    return { cell, cs, fog: cfog }; });
  if (ext && Math.abs(ext.duration - (X.ext.b - X.ext.a)) > 0.03) console.warn('[film] the exterior shot lasts', ext.duration, 's but story.js X.ext gives it', X.ext.b - X.ext.a);
  // v11 hall2: the candidate's height (hall2.js HEIGHT) holds wherever its Actor poses it. In the holding cell it is alone, and src/film/cellscene.js poses the rig in
  //   world measures: scaled there it would sit 27 mm over the bench and its feet would slide 6 % of every step. So in the cell's shots it is at a scale of 1.
  const heroScale = inCell => { const a = F.actors.glm54; if (a && a.scale && a.scale !== 1) a.rig.root.scale.setScalar(inCell ? 1 : a.scale); };
  /** Whose screen lights the candidate's shell: its own terminal in the hall, the wall terminal in the cell. */
  const heroScreen = inCell => { const a = F.actors.glm54; if (!a || !a.look.setScreen) return; const crt = inCell ? cellP.cell.crt : F.crts.glm54, term = inCell ? cellP.cell.term : F.terms.glm54; if (!crt || !term) return;
    const r = crt.screenRect(); a.look.setScreen(term.texture, r.center, r.halfRight, r.halfUp, 6, { tint: SCREEN_TINT[K.phosphor ?? 'white'] || '#dfe9ff', diffuse: inCell ? 2 : 1 }); };

  // ---- the places away from the hall (v10: the exterior and the holding cell; v11 adds more). Each is one entry of F.places, and the film asks every place the same
  // things, so that a new place is one `place(name, {...})` here and nothing else in this file:
  //   show(on)                      its group and its lights on or off
  //   fog                           its own haze (engine.volumetric while it plays), or null
  //   enter() / leave()             once when the film cuts into it / out of it
  //   pose(ts)                      every sub-frame, after the hall's own posing (which hides everybody during a place's scene): show and pose this place's figures
  //   update(ts, ctx)               every sub-frame: what moves
  //   grade(lookP, base, t, shot)   every frame: its exposure and grade, over the film's
  //   frame(t, shot)                every frame, last: captures and drawings made once per frame
  //   cam                           what its shots ask for through A.place[name] (shots.js)
  const places = F.places = {}, placeCams = { exterior: () => ({ pos: [0, 2, 10], look: [0, 2, 0], focal: 24, fstop: 4 }), cell: () => ({ pos: [300, 1.5, 2], look: [300, 1.2, 0], focal: 24, fstop: 4 }) };
  const place = (name, P) => { places[name] = P; if (P.cam) placeCams[name] = P.cam; return P; };
  if (ext) place('exterior', { show: on => { ext.group.visible = on; }, fog: ext.fog, update: (ts, ctx) => ext.update(ts, ctx), cam: t => ext.cam(t),
    grade: (lookP, base, t) => { const g = ext.grade(t); Object.assign(lookP, base, g, { exposure: base.exposure + (g.exposure || 0) + (K.extEv || 0) }); } });
  if (cellP) place('cell', { show: on => cellP.cell.setActive(on), fog: cellP.fog, enter: () => heroScreen(true), leave: () => heroScreen(false),
    pose: ts => { F.actors.glm54.rig.root.visible = true; cellP.cs.pose(ts); },
    update: (ts, ctx) => { cellP.cell.update(ts, ctx); cellP.fog.update(ts); },
    grade: (lookP, base, t, shot) => { const Lc = cellP.cs.look(t, shot.name); Object.assign(lookP, base, { exposure: base.exposure + (Lc.exposure || 0) + (K.cellEv || 0) }, Lc.grade || {}); },
    // the cell's notice and its reflections: once per frame, last
    frame: t => { const hero = F.actors.glm54; hero.rig.root.visible = true; cellP.cs.pose(t); cellP.cell.frame(t, { hide: [hero.rig.root], probe: cellP.cs.track(t).head }); },
    cam: (name, t) => { const sh = cellP.cs.shots.find(x => x.name === name); return sh ? sh.cam(t) : placeCams.cell(); } });

  // (v11) the cell block (src/world/corridor.js, src/film/blockscene.js): the four candidates and the overseer, in the corridor the cells open on
  const corP = await part('corridor', async () => { const five = ['glm54', 'glm53', 'kimi', 'deepseek', 'overseer']; if (!cellP || !X.block || five.some(id => !F.actors[id])) return null;
    const { createCorridor } = await import('../world/corridor.js'), B = await import('./blockscene.js'), { VolumetricFog } = await import('../fx/volumetric.js'), keep = engine.volumetric;
    const actors = Object.fromEntries(five.map(id => [id, F.actors[id]])), roots = five.map(id => F.actors[id].rig.root), scale0 = roots.map(r => r.scale.x);
    const cor = await createCorridor(engine, { origin: K.cellOrigin || [300, 0, 0], t0: X.block.a, cell: cellP.cell, draft: !!opts.draft }); scene.add(cor.group);
    const cfog = new VolumetricFog(engine, { steps: opts.draft ? 8 : 12, resolutionScale: opts.draft ? 0.5 : 1 }); engine.volumetric = keep; cor.attachHaze(cfog);      // (the haze installs itself when it is made: the hall's is put back)
    const bs = B.bindBlockScene(actors, cor, X.block.a, { draft: !!opts.draft }), unscale = () => roots.forEach((r, i) => r.scale.setScalar(scale0[i])); unscale(); cor.setActive(false);
    { const c = B.BLOCK_CUTS; if (Math.abs(c.punch - BLOCK_CUT[0]) > 1e-6 || Math.abs(c.arm - BLOCK_CUT[1]) > 1e-6 || Math.abs(c.line - BLOCK_CUT[2]) > 1e-6) console.warn('[film] the cell block changes set-up at', c.punch, c.arm, c.line, 'but shots.js BLOCK_CUT says', BLOCK_CUT);
      if (Math.abs(c.end - (X.block.b - X.block.a)) > 1e-6) console.warn('[film] the cell block lasts', c.end, 's but story.js X.block gives it', X.block.b - X.block.a); }
    return { cor, bs, fog: cfog, roots, unscale, fine: new Set(bs.shots.filter(x => x.fine).map(x => x.name)) }; });
  if (corP) { const { cor, bs, roots } = corP, show = () => { for (const r of roots) r.visible = true; };
    // (the scene gives the four their heights by scaling their roots each time it poses them: when the film leaves the place they are put back)
    place('corridor', { show: on => cor.setActive(on), fog: corP.fog, leave: () => corP.unscale(),
      pose: ts => { show(); bs.pose(ts); }, update: (ts, ctx) => { cor.update(ts, ctx); corP.fog.update(ts); },
      grade: (lookP, base, t, shot) => { const L = bs.look(t, shot.name); Object.assign(lookP, base, { exposure: base.exposure + (L.exposure || 0) + (K.blockEv || 0) }, L.grade || {}); },
      frame: (t, shot) => { show(); bs.pose(t); cor.frame(t, { hide: roots, probe: bs.probe ? bs.probe(t, shot.name) : undefined }); },
      cam: (name, t) => { const sh = bs.shots.find(x => x.name === name); return sh ? sh.cam(t) : placeCams.cell(); } }); }

  // v11 r2 oner: the corridor leg of the opening flight (story.js X.blockA, shots.js blk_est): long before anyone is called (every door shut, every lamp red), with the overseer
  // at its post at the far end (the scene itself puts it there only nine seconds before it starts: it is posed for that instant here), and the pane lifted out of the port the lens goes into
  if (corP && places.corridor) { const P0 = places.corridor, pose0 = P0.pose, grade0 = P0.grade, inLeg = t => t >= X.blockA.a - 1e-6 && t < X.blockA.b + 1e-6, B = await import('./blockscene.js'), tO = (B.BLOCK_ACT.overseerIn ?? -9) + 0.2;
    P0.pose = ts => { pose0(ts); if (inLeg(ts)) corP.bs.pose(X.block.a + tO + 0.25 * (ts - X.blockA.a)); };
    // (and a lamp of the crew's on that door as the lens comes round to it: its steel and its name were all but black)
    P0.grade = (lookP, base, t, shot) => { grade0(lookP, base, t, shot); if (shot.name !== 'blk_est') return; Object.assign(corP.cor.params, { portGlass: 0 }, K.onerBlock || {});
      const O = corP.cor.origin, k = ramp(t - X.blockA.a, 4.6, 6.4, ease.sine); corP.cor.setGaffer(1, k > 0 ? { pos: [O[0] + 2.1, 2.55, O[2] + 4.9], at: [O[0] - 0.55, 1.25, O[2] + 2.76], cd: (K.onerDoorCd ?? 26) * k, color: [0.72, 0.84, 1.0], angle: 0.55, penumbra: 0.9, range: 9 } : null); }; }
  // (v11) the storage shaft and the fall (src/world/shaft.js, src/film/endscene.js): the candidate and the two overseers that take it there
  const shaftP = await part('shaft', async () => { const hero = F.actors.glm54, ovL = F.actors.overseer2, ovR = F.actors.overseer3; if (!hero || !ovL || !ovR || !X.fall) return null;
    const { createShaft } = await import('../world/shaft.js'), E = await import('./endscene.js'), keep = engine.volumetric;
    const shaft = await createShaft(engine, { origin: K.shaftOrigin || [-300, 0, 0], draft: !!opts.draft }); engine.volumetric = keep; scene.add(shaft.group); await shaft.addUnits(rig0, { lookMod, pose });
    // its last words, in its visor, as large as every other word it has thought (the module's own texture set them small)
    const { createVisorText } = await import('../screen/visortext.js'), vt = createVisorText({ lines: [], phrase: E.END_VISOR.phrase, size: 1024, band: K.mindBand ?? 0.28 }); await vt.ready;
    // v11 r3 end3: the ending re-made: SHE is in it (GLM 5.3 runs to him, fights the two, reaches for his hand), and the place has the way she comes by (src/world/shaftway.js: steel stairs, a door)
    if (!F.actors.glm53) return null; { const W = await import('../world/shaftway.js'); shaft.way = await W.createShaftWay(engine, shaft, { draft: !!opts.draft }); }
    const es = E.bindEndScene({ hero, her: F.actors.glm53, ovL, ovR }, shaft, X.fall.a); shaft.setActive(false);
    // v11 jaw jawwell: (the well is told which scene plays in it: where the one that falls is, and when the words come: src/world/shaftunits.js)
    shaft.scene = es;
    F.memoryGrade = E.memoryGrade; { const want = E.END_FLASH_FRAMES.map(f => [f[2], f[3]]), have = MEMORIES.map(m => [m.at, m.frames]); if (JSON.stringify(want) !== JSON.stringify(have)) console.warn('[film] the fall asks for memories at', JSON.stringify(want), 'but story.js MEMORIES has', JSON.stringify(have)); }
    for (const k in E.END_CUT) if (E.END_CUT[k] !== END_CUT[k]) console.warn('[film] the fall changes set-up at', JSON.stringify(E.END_CUT), 'but shots.js END_CUT says', JSON.stringify(END_CUT));
    if (Math.abs(es.duration - (X.fall.b - X.fall.a)) > 1e-6) console.warn('[film] the fall lasts', es.duration, 's but story.js X.fall gives it', X.fall.b - X.fall.a);
    return { shaft, es, vt, visor: { phraseWidth: 0.08, slip: 0.6, blockGain: 0, phraseGain: 1.5, hot: F.mindHot.glm54 || '#cfe4ff', ...(K.endVisor || {}) }, fine: new Set(['end_face', 'end_down', 'end_above']) }; });
  // v11 r3 end3: (four now: GLM 5.3 is shown, posed and kept out of the place's reflection capture with the other three)
  if (shaftP) { const { shaft, es } = shaftP, three = [F.actors.glm54, F.actors.overseer2, F.actors.overseer3, F.actors.glm53], roots = three.map(a => a.rig.root), show = () => { for (const r of roots) r.visible = true; };
    place('shaft', { show: on => shaft.setActive(on), fog: shaft.fog, ownsVisor: true,
      // FOR HONESTY: the scene's own words in its visor (the scene's posing sets their strength)
      enter: () => { F.actors.glm54.look.setVisorText(shaftP.vt.texture, shaftP.visor); F._mind.glm54 = 'place:shaft'; },
      pose: ts => { show(); es.pose(ts); }, update: (ts, ctx) => shaft.update(ts, ctx),
      grade: (lookP, base, t, shot) => { const L = es.look(t, shot.name); Object.assign(lookP, base, { exposure: base.exposure + (L.exposure || 0) + (K.shaftEv || 0) }, L.grade || {}); },
      frame: t => { show(); es.pose(t); shaft.frame(t, { hide: roots }); },
      cam: (name, t) => { const sh = es.shots.find(x => x.name === name); return sh ? sh.cam(t) : { pos: [-294, 2.2, 7], look: [-300, 0.4, 1], focal: 20, fstop: 4 }; } }); }
  // v11 r2 end2: its last words are three, one after another (HONESTY / ABOVE / EVERYTHING): the scene keeps a texture for each and gives the visor the one that
  // stands at the frame (src/film/endscene.js es.words; the colour stays the film's, shaftP.visor). The new close set-ups take the fine helmet.
  if (shaftP && shaftP.es.words) { await shaftP.es.words.ready; const P = places.shaft, grade0 = P.grade; for (const n of ['end_drag', 'end_edge', 'end_tip']) shaftP.fine.add(n);
    // v11 r3 end3: (the close set-ups of the ending re-made take the fine helmet: endscene.js es.fine)
    for (const n of shaftP.es.fine || []) shaftP.fine.add(n);
    P.grade = (lookP, base, t, shot) => { grade0(lookP, base, t, shot); shaftP.es.words.at(t, F.actors.glm54.look, shaftP.visor); }; }
  // v11 r2 end2: white (story.js X.white): an empty place. The white and the closing card are words laid over it (src/film/endcard.js), so nothing is drawn under them.
  place('white', { show: () => {}, fog: null, grade: (lookP, base) => { Object.assign(lookP, base); } });
  // v11 r3 files3: the rooms of the incident file (src/world/caserooms.js). Built only when asked for (?k={"rooms3":1}): the film never cuts to them; their stills
  // are baked into the pictures of the file (lab/v11/fix/files3/tools/bake_rooms.py), which the tube and the candidate's visor show.
  if (K.rooms3) { const R3 = await part('rooms3', async () => { const { createCaseRooms } = await import('../world/caserooms.js'), keep = engine.volumetric; const r = await createCaseRooms(engine, { origin: K.rooms3Origin || [600, 0, 0], draft: !!opts.draft }); engine.volumetric = keep; scene.add(r.group); r.setActive(false); return r; });
    if (R3) place('rooms3', { show: on => R3.setActive(on), fog: null, update: (ts, ctx) => R3.update(ts, ctx), cam: (name, t) => R3.cam(name, t),
      grade: (lookP, base, t, shot) => { R3.setView(shot.name); engine.volumetric = R3.fogFor(shot.name); const g = R3.grade(shot.name); Object.assign(lookP, base, g, { exposure: base.exposure + (g.exposure || 0) + (K.roomsEv || 0) }); } }); }
  // v11 owner18 files4: the pictures of the incident file that show who was hurt (src/world/casegrief.js). Built only when asked for (?k={"grief4":1}); never in the cut:
  // v11 owner18 files4: their stills are baked into src/screen/files3pics/gf_*.jpg (lab/v11/fix/files4/tools/bake.py).
  if (K.grief4) { const G4 = await part('grief4', async () => { if (!rig0) return null; const { createCaseGrief } = await import('../world/casegrief.js'), keep = engine.volumetric; const r = await createCaseGrief(engine, { rig0, pose, lookMod, origin: K.grief4Origin || [600, 0, 340], K /* v11 owner26 screens11: */ }); engine.volumetric = keep; scene.add(r.group); r.setActive(false); return r; });      // v11 owner18 files4:
    if (G4) place('grief4', { show: on => G4.setActive(on), fog: null, pose: ts => G4.pose(ts), update: (ts, ctx) => G4.update(ts, ctx), cam: (name, t) => G4.cam(name, t),      // v11 owner18 files4:
      grade: (lookP, base, t, shot) => { G4.setView(shot.name); engine.volumetric = G4.fogFor(shot.name) /* v11 owner26 screens11: (was null) a set's own haze */; const g = G4.grade(shot.name); Object.assign(lookP, base, g, { exposure: base.exposure + (g.exposure || 0) + (K.griefEv || 0) }); } }); }      // v11 owner18 files4:
  // v11 owner12 tear: HER FAMILY (src/film/family.js) is not in the cut any more: its picture stands in GLM 5.3's mind (src/film/fammind.js, below the heroes). The room is
  // built only for the still that picture is baked from: ?k={"famBake":1} (shots.js fam_bake; {"famFlat":1}: without the lens's own vignette, grain and distortion)
  if (K.famBake) { const { FAM_T0 } = await import('./fammindplan.js'); const famP = await part('family', async () => { if (!rig0) return null; const { createFamily } = await import('./family.js'), keep = engine.volumetric; const f = await createFamily(engine, { rig0, pose, lookMod, origin: K.famOrigin || [600, 0, 300], t0: FAM_T0 }); engine.volumetric = keep; scene.add(f.group); f.setActive(false); return f; });
    if (famP) place('family', { show: on => famP.setActive(on), fog: null, pose: ts => famP.pose(ts), update: (ts, ctx) => famP.update(ts, ctx), cam: (name, t) => famP.cam(t),
      grade: (lookP, base, t) => { const g = famP.grade(t); Object.assign(lookP, base, g, K.famFlat ? { vignette: 0, grain: 0, distortion: 0, ca: 0, halation: 0, bloomMix: 0 } : {}, { exposure: base.exposure + (g.exposure || 0) + (K.famEv || 0) }); } }); }
  // v11 owner12 tear: the picture of her family, before the glass of her visor (?k={"noFamily":1} leaves it out)
  if (K.family /* v11 director 1 Dec 22:30: THE FAMILY PICTURE (a small one lying still in bed, the parents kneeling) IS OUT by default, the owner: no children dying; ?k={"family":1} brings it back (was: !K.noFamily) */ && F.actors.glm53) F.famMind = await part('famMind', async () => (await import('./fammind.js')).createFamMind(F));
  // v11 end: out, the door to daylight, and the three that are deployed (src/world/out.js, src/film/outscene.js)
  const outP = await part('out', async () => { const three = { kimi: F.actors.kimi, deepseek: F.actors.deepseek, glm53: F.actors.glm53 }; if (!three.kimi || !three.deepseek || !three.glm53 || !X.out) return null;
    const { createOut } = await import('../world/out.js'), E = await import('./outscene.js'), keep = engine.volumetric;
    const out = await createOut(engine, { origin: K.outOrigin || [-300, 0, 300], draft: !!opts.draft }); engine.volumetric = keep; scene.add(out.group);
    const os = E.bindOutScene(three, out, X.out.a); out.setActive(false);
    for (const k in E.OUT_CUT) if (E.OUT_CUT[k] !== OUT_CUT[k]) console.warn('[film] out changes set-up at', JSON.stringify(E.OUT_CUT), 'but shots.js OUT_CUT says', JSON.stringify(OUT_CUT));
    if (Math.abs(os.duration - (X.out.b - X.out.a)) > 1e-6) console.warn('[film] out lasts', os.duration, 's but story.js X.out gives it', X.out.b - X.out.a);
    return { out, os, fine: new Set(['out_back']) }; });
  if (outP) { const { out, os } = outP, roots = ['kimi', 'deepseek', 'glm53'].map(id => F.actors[id].rig.root), show = () => { for (const r of roots) r.visible = true; };
    place('out', { show: on => out.setActive(on), fog: out.fog,
      pose: ts => { show(); os.pose(ts); }, update: (ts, ctx) => out.update(ts, ctx),
      grade: (lookP, base, t, shot) => { const L = os.look(t, shot.name); Object.assign(lookP, base, { exposure: base.exposure + (L.exposure || 0) + (K.outEv || 0) }, L.grade || {}); },
      frame: t => { show(); os.pose(t); out.frame(t, { hide: roots }); },
      cam: (name, t) => { const sh = os.shots.find(x => x.name === name); return sh ? sh.cam(t) : { pos: [-300, 2, 316], look: [-300, 2, 300], focal: 32, fstop: 4 }; } }); }

  // v11 r3 open2: THE OPENING AS ONE FLIGHT (src/open2/place.js): THE REGISTER, the wire, the yard, the wall, and in by his window. The room behind that window is the cell itself (cellP).
  await part('open2', async () => { if (!X.open2 || !cellP) return null; const { installOpen2 } = await import('../open2/place.js'); /* v11 owner10 donut: rig0, pose, lookMod */ return installOpen2(F, { place, places, cellP, X, K, opts, FINE_SHOTS, rig0, pose, lookMod }); });
  // v11 owner18 open3: (THE INTRODUCTION: a slot, off unless ?k={"introClip":...}: src/open2/nofly.js INTRO. Off, nothing is loaded and nothing is changed.)
  // v11 introB: (INTRO B's cell window: src/open2/introb/cell.js. Off, nothing is loaded and nothing is changed.)
  // v11 introB metro: (round three: NO WALL SCREEN in the cell with `noTube`, which intro B turns on: src/open2/introb/notube.js)
  // (round four: live's own src/world/cellmode.js does it now; intro B sets its default: nothing is installed here)
  { const { INTRO } = await import('../open2/nofly.js'); if (INTRO.on && cellP && X.intro && places.cell) await part('intro', async () => { const { installIntro } = await import('./introclip.js'); F.intro = await installIntro(F, { cellP, X, P: places.cell, placeCams }); return F.intro; }); }
  // real hall reflections for every glossy thing: one cube capture from the hero row, once everything is built
  const H0 = heroDesk(CAST[0]);
  // The capture holds the FAR surroundings only (hall, crowd, telescreen). The candidates' own desks, lamps, terminals and bodies are left out:
  // seen from one fixed point they would be mirrored in the wrong place (a lamp-lit desktop showed up as a pale pool in the terminal glass).
  const captureEnv = () => { if (!on('env')) return; const rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(0.2, 300, rt);
    cc.position.set(H0.x, 1.22, H0.z + 0.3); const hide = []; if (floor) hide.push(floor.mesh); for (const id in F.actors) hide.push(F.actors[id].rig.root); for (const id in F.heroDesks) hide.push(F.heroDesks[id].group); for (const id in F.crts) hide.push(F.crts[id].group); for (const id in F.mice) hide.push(F.mice[id].group);
    const was = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; }); cc.update(renderer, scene); hide.forEach((o, i) => { o.visible = was[i]; });
    scene.environment = pm.fromCubemap(rt.texture).texture; scene.environmentIntensity = K.env; rt.dispose(); log('environment captured'); };

  // ---- lights that may cast shadows: only a few at a time (texture units), chosen per shot ------------------------------------------
  const shadowLights = () => { const L = []; if (hall) { L.push(['moon', hall.lights.moon]); hall.lights.pendants.forEach((p, i) => { if (p.castShadow || p.userData.wasShadow) { p.userData.wasShadow = true; L.push(['pendant', p]); } }); if (hall.lights.lobby) L.push(['lobby', hall.lights.lobby]); }
    for (const id in F.heroDesks) L.push(['lamp:' + id, F.heroDesks[id].lamp]); return L; };
  const allShadow = shadowLights(); let shadowKey = '';
  const setShadows = shot => { const want = new Set(['moon']); if (shot.focusId) want.add('lamp:' + shot.focusId); else want.add('pendant'); if (shot.name === 'door') want.add('lobby');
    const key = [...want].join(','); if (key === shadowKey) return; shadowKey = key; for (const [name, l] of allShadow) l.castShadow = want.has(name); };

  // ---- what each shot needs drawn. Screen inserts and the sheet shots see only one desk; the vault shot sees only the vault; the hall shots never see the vault.
  //      (The hall's moon and ambient are switched off in the vault: it is a windowless store 300 m away.)
  let visKey = '';
  const setVisibility = shot => { const place = shot.place || null, inVault = place === 'vault', away = !!place, lite = !away && ((shot.bare && shot.alone && !K.parHall) /* v11 par5: a bare shot marked `alone` draws no crowd either: its candidate on black */ || (shot.lite ?? /insert|submit|sheet|^paper_/.test(shot.name))), bare = !!shot.bare && !K.parHall /* v11 par5: (was lite && ...) a shot that is not `lite` may be bare too: the three panels */ /* v11 par3: (review25 #24: "bright slivers at the left edge of each band") a band of glass is wider than its monitor's body: the lit hall stood past the body's edge. A shot marked `bare` (src/film/parshots.js) draws no hall and no board behind its desk: the monitor stands on black. ?k={"parHall":1} = the hall again */, key = place || (lite ? (bare ? 'bare' : 'lite') : bare ? 'hallbare' /* v11 par5: */ : 'hall'); if (key === visKey) return;
    const was = visKey; visKey = key;
    const show = (o, v) => { if (o) o.visible = v; };
    show(hall && hall.group, !away && !bare /* v11 par3: */); show(tele && tele.group, !away && !bare /* v11 par3: */); show(deskset && deskset.crowd.group, !away && !lite); show(F.parts.crts && F.parts.crts.group, !away && !lite); show(F.parts.crowd && F.parts.crowd.object, !away && !lite); show(F.watchers && F.watchers.crowd.object, !away && !lite); /* v11 next hall4r8 */
    show(F.parts.dust && F.parts.dust.points, !away && !lite); show(floor && floor.mesh, !away && !bare /* v11 par3: */); if (floor) floor.params.enabled = !away && !lite;
    show(vault && vault.group, inVault); show(vault && vault.crowd && vault.crowd.object, inVault);
    // the places away from the hall (F.places): each is shown only while its shots play, and brings its own haze
    for (const n in places) places[n].show(n === place);
    if (places[was] && places[was].leave && was !== place) places[was].leave(); if (places[place] && places[place].enter) places[place].enter();
    engine.volumetric = place && place !== 'vault' ? (places[place] && places[place].fog) || null : fog && !lite ? fog : null; F.vis = key; };

  // ---- per-sub-frame: camera, then everything that moves ---------------------------------------------------------------------------
  const lookP = engine.look.params, base = { ...lookP, ...GRADE, exposure: opts.exposure ?? K.exposure };
  // live anchors for the cameras: read from the scene at this instant
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), castOf = id => CAST.find(x => x.id === id);
  const A = F.anchors = { t: 0,
    // v11 hall2: a candidate's scale, for the few cameras that are set at fixed heights (shots.js walk_face, x_hand)
    scale: id => (F.actors[id] ? F.actors[id].scale || 1 : 1),
    head: id => (F.actors[id] ? F.actors[id].headWorld(_a).toArray() : headOf(id)),
    term: id => F.terms[id] || null,      // (v11) a candidate's screen (src/screen/gui.js): the cameras ask it where a thing stands on the glass
    screen: id => { const c = F.crts[id]; if (!c) { const p = heroDesk(castOf(id)); return { c: [p.x, 0.985, p.z - 0.1], n: [0, 0, 1], f: [p.x, 0.985, p.z - 0.1] }; } const r = c.screenRect(); return { c: r.center.toArray(), n: r.normal.toArray(), f: c.focusPoint(_a).toArray() }; },
    sheet: (id, x, y, lift = 0) => { const h = F.heroDesks[id]; if (h) return h.sheetToWorld(x, y, lift, _a).toArray(); const p = heroDesk(castOf(id)); return [p.x + 0.36 + (x - 74) / 1000, DESK.height + lift / 1000, p.z + 0.12 + (y - 105) / 1000]; },
    sheetUp: id => { const a = A.sheet(id, 74, 30), b = A.sheet(id, 74, 180); return _b.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]).normalize().toArray(); },
    pen: id => { const s = F.sheets[id]; if (!s) return null; const p = s.pen(A.t); return A.sheet(id, p.x, p.y, p.lift); },
    mouse: (id, t) => { if (F.mice[id]) return F.mice[id].worldAt(termTime(id, t)); const p = heroDesk(castOf(id)); return [p.x - 0.335, DESK.height + 0.02, p.z + 0.165]; },
    key: (id, ch) => { const c = F.crts[id], k = c && c.keyAt(ch); if (k) return k.position.toArray(); const p = heroDesk(castOf(id)); return [p.x + 0.08, DESK.height + 0.03, p.z + 0.14]; },
    // the cameras of the places away from the hall, in world space (F.places)
    place: placeCams };
  F.onSubframe = (ts, ctx) => {
    // v11 r3 open2: a shot whose shutter opens AT the frame's instant and not round it (shots.js `shutterPhase`: see onFrame): the sub-frame's time is moved on by that much
    if (ctx.spp > 1 && engine.lens.shutterPhase) { ts += engine.lens.shutterPhase * engine.lens.shutter / ctx.fps; ctx.ts = ts; }
    // (v11) a memory cut into the fall is another scene's instant: everything below sees that scene's time
    const mem = memAt(ctx.t), t0 = mem ? mem.t : ctx.t; if (mem) ts = mem.t + (ts - ctx.t) * (mem.m.rate ?? 1);      /* v11 director (30 Nov 09:24): a memory played slowed keeps its shutter in step */
    const shot = shotAt(t0); ts = Math.min(Math.max(ts, shot.a), shot.b - 1e-4);      // a cut is instantaneous: the shutter never straddles two shots
    // st: the ambient world's clock, ft: the scripted world's (both = ts inside the story; see story.js X for the scenes outside it)
    const st = storyTime(ts), ft = frozenTime(ts);
    // v11 hall2: (the candidate's scale for this shot's place)
    heroScale(shot.place === 'cell');
    poseAll(F, ts);
    // an insert of a terminal is seen from its sitter's own place: the sitter itself is not drawn (the lens stood inside its body, which lay over the screen as a streaked veil,
    // and in one submit insert its helmet crossed the frame)
    // (it must only ever hide: Actor.update has just set each actor's visibility from the direction, and those that have left the hall stay hidden)
    if (shot.focusId && /_insert$|_submit$/.test(shot.name) && F.actors[shot.focusId]) F.actors[shot.focusId].rig.root.visible = false;
    { const P = places[shot.place]; if (P && P.pose) P.pose(ts); }      // in a place away from the hall the scene's own module shows and poses its figures
    A.t = ts; let c = shot.cam(ts, A); const sw = c.sway ? sway(ts, c.sway * lensSway(shot), 3) : [0, 0];      // v11 owner26 crisp: (it was sway(ts, c.sway, 3)) a shot may still its own camera's wander: src/film/lens.js LENS_SWAY
    // v11 r3 end3: a memory may be framed a little lower than the shot it is taken from (src/film/endplan.js MEM_PLAN `tilt`, degrees: the name on its back is whole in the memory of its raised hand; the piece endingfix's)
    if (mem && mem.m.tilt) { const dl = Math.hypot(c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]); c = { ...c, look: [c.look[0], c.look[1] - dl * Math.tan(mem.m.tilt * Math.PI / 180), c.look[2]] }; }
    if (shot.place === 'vault') { const o = VAULT, sh = a => (a ? [a[0] + o[0], a[1] + o[1], a[2] + o[2]] : a); c = { ...c, pos: sh(c.pos), look: sh(c.look), focusOn: sh(c.focusOn || c.look) }; }
    // v11 owner21 jawlens2: (v11 jaw jawlens, brought onto live) the lens, over what the shot's own camera returned (src/film/lens.js: his camera breathes from PERMISSION DENIED and goes still as he decides). The debug camera below still overrides it.
    c = lensCamera(c, ts, shot, K);
    if (opts.cam) { const v = opts.cam.split(',').map(Number); c = { pos: v.slice(0, 3), look: v.slice(3, 6), focal: v[6] || 35, fstop: v[7] || 8, focusOn: v.slice(3, 6) }; }      // debug camera: ?cam=x,y,z,lx,ly,lz,focal,fstop
    camera.near = c.near ?? NEAR0; camera.far = c.far ?? FAR0;      // (the exterior asks for its own clip planes)
    const focus = aim(camera, c.pos, [c.look[0] + sw[0], c.look[1] + sw[1], c.look[2]], c.roll || 0, c.focusOn || c.look, c.up || null);
    Object.assign(engine.lens, { focal: c.focal, fstop: c.fstop, focus, squeeze: c.squeeze ?? 1.25, shutter: shot.shutter ?? 0.5 });
    // v11 owner12 tear: (the picture in her mind is set before the lens as it now stands)
    if (F.famMind) F.famMind.sub(ts, shot, camera);
    engine.ao.radius = clamp(focus * 0.06, 0.045, 0.25);      // contact shadows sized to the subject: centimetres on a macro of the desk, a quarter metre in the hall
    // v11 rulefix:
    // (a shot may bring its own radius, `aoRadius` on its entry in shots.js, metres; or stand in src/film/rule.js RULE_AO by its name. In a macro of a hand the standing
    //  4.5 cm prints every finger's outline on whatever lies within it, six taps to a sub-frame: pale prints on the mouse before the hand lands, smoke on the mat,
    //  fingertips that look like glass: lab/v11/fix/rulefix/README.md, finding 2)
    { const r = shot.aoRadius ?? RULE_AO[shot.name]; if (r) engine.ao.radius = r; }
    const vk = F.vis || 'hall', inHall = vk === 'hall' || vk === 'lite' || vk === 'bare' /* v11 par3: */ || vk === 'hallbare' /* v11 par5: */;
    // v11 introB metro: (a slowed stretch of the opening flight (slowopen.js `open`): the place reads the FRAME's own instant from ctx.t (its shutter table, the engraver's phase, the fog's switch): it is given the flight's instant there for the call)
    { const _t = ctx.t; if (mem && mem.m.open) ctx.t = mem.t; if (places[vk] && places[vk].update) places[vk].update(ts, ctx); ctx.t = _t; }
    if (hall && inHall) { if (tele && tele.light) hall.params.eyeTint = tele.light.color; hall.update(st, ctx); }      // v11 next hall4r2: (eyeTint: the hall's light lines and the vault's points turn red with the board: the colour of the light the board throws, as the telescreen measured it in the sub-frame before)
    // v11 owner10 eye:
    if (holo && tele && inHall) { const headNow = F.actors && F.actors.glm54 && F.actors.glm54.headWorld ? F.actors.glm54.headWorld(new THREE.Vector3()).toArray() : null, redOf = /^rs_/.test(shot.name) ? remainRedAt : null /* v11 eyeswarm integ: (round 2) */, e = eyePlay(ts, teleStateAt(ts), tele.state, headNow, redOf);
      // v11 eyeswarm integ: (wordAt: BEGIN stands through g6_third, page 1520.5-1521.5; the half second before it is for the Eye's history. setAskAt: what was asked of the Eye dt seconds ago, a pure function of
      //  the page time: its lag, overshoot, saccades and the word's change without a blank frame come from it; the hall's red and his head are taken as of now)
      // v11 eye5 hall p2: THE BOARD ALWAYS CARRIES THE CURRENT WORD (fault B7: seven board shots showed the Eye over a bare board). A scene gives a word only while it strikes one; between two
      //   strikes the last one STANDS (eyeplay.js WORD_STANDS: page ranges in the cut's order, from a scan of the whole cut: lab/v11/fix/eye5_hall_p2/work/words.mjs). A new word is cut in by
      //   word.js's own blade over the old one. ?k={"eyeStand":0} = as before (a bare board between orders).
      const wordAt = tq => { const w = tq >= 1520.0 && tq < 1521.5 ? { text: 'BEGIN', on: 1 } : eyeWord(teleStateAt(tq)); if (K.eyeStand === 0) return w; const sw = standingWord(tq); if (w.text && w.on > 0.02 && w.text !== sw) return w; return sw ? { text: sw, on: 1 } : w; };      // (a word that already stands is not struck again: no dip)
      // v11 eyeswarm integ: (round 2) what the hall's haze takes of the Eye's light on its way to THIS lens, given back in part (index.js `haze`; K.eyeHaze 0 = as it was)
      { const fp = fog && fog.params, hk = K.eyeHaze ?? 0.8; let hz = 1;
        if (fp && fp.enabled !== false && hk > 0 && holo.swarm) { const E = holo.group.getWorldPosition(new THREE.Vector3()), C = camera.position, L = E.distanceTo(C), hf = fp.heightFalloff ?? 0, y0 = fp.baseHeight ?? 0; let m = 0;
          for (let i = 0; i < 8; i++) { const y = C.y + (E.y - C.y) * (i + 0.5) / 8; m += Math.exp(-hf * Math.max(y - y0, 0)) / 8; } hz = clamp(Math.exp(hk * (fp.density ?? 0) * m * L), 1, 2.6); }
        e.state.haze = hz; { const hr8 = HALL_SHOT[shot.name], hv8 = hr8 ? (typeof hr8 === 'function' ? hr8(ts) : hr8) : null; e.state.pool = K.eyePool ?? (hv8 && hv8.eyePool != null ? hv8.eyePool : /^x_fight_/.test(shot.name) ? FLOOR_DIM.x_fight_thrown[3] : 1); } /* v11 next hall4r12: (a row's eyePool: how much of the Eye's DRAWN pool a set-up keeps on the floor: src/world/eye/light.js ask.pool) */ }
      holo.setState(F._eyeGain !== undefined && F._eyeGain !== 1 ? { ...e.state, level: e.state.level * F._eyeGain } : e.state) /* v11 owner21 fixd: (a light row's `eye`: src/film/lighting.js) */; { const w = wordAt(ts); holo.setWord(w.text, w.on); } holo.aimWorld(e.target);
      if (holo.setAskAt) holo.setAskAt(dt => { const e2 = eyePlay(ts - dt, teleStateAt(ts - dt), tele.state, headNow, redOf); return { target: e2.target, state: e2.state, word: wordAt(ts - dt) }; });
      holo.update(st); tele.setState({ holoLevel: e.state.level * (F._eyeGain ?? 1) /* v11 owner21 fixd: */ }); }      // v11 owner18 eye2: (setWord: the big word under the Eye)
    if (tele && inHall) { const g = teleStateAt(ts); tele.lookAt(g.target, 2.5); tele.setState(g.state); tele.update(st, ctx); }
    if (deskset) { if (vk === 'hall') deskset.crowd.update(st, ctx); for (const id in F.heroDesks) F.heroDesks[id].update(ctx); }
    // v11 owner21 jawhall2: (the 444 tubes: one writer, a pure function of ts)
    if (F.hallcount && F.hallcount.sub && vk === 'hall') F.hallcount.sub(ts);
    if (F.parts.crts && vk === 'hall') F.parts.crts.update(st); for (const id in F.crts) F.crts[id].update(termTime(id, ts) === ts ? ts : st, ctx);      // (a terminal that is typed on in a scene outside the story clock runs on that scene's clock, keys and all)
    for (const id in F.mice) F.mice[id].update(termTime(id, ts), ctx);      // (v11) the mouse runs on its screen's own clock
    // v11 r2 coming: (before the crowd is updated: how far each sitter has lowered its head)
    if (F.coming && vk === 'hall') F.coming.sub(ts);
    // v11 hall2: (the third argument: the cue clock = the hall clock while the hall is on its feet or sitting down, +Infinity when that is over; then the chairs)
    if (F.crowdKick && hall) { const kl = K.crowdKick ?? hall.params.crowdKick ?? 0; const kr = hall.uniforms.lineRed ? hall.uniforms.lineRed.value.w : 0, ksd = K.kickSide ?? (camera.position.x < -0.5 ? 1 : -1); F.crowdKick.col.value.setRGB((0.55 + 0.45 * kr) * kl, (0.75 - 0.55 * kr) * kl, (1.0 - 0.86 * kr) * kl); F.crowdKick.dir.value.set(0.78 * ksd, 0.3, 0.55).normalize(); }      // v11 next hall4r12: A SIDE PER SHOT: the lamp stands on the nave's side of the lens (a lens west of the axis is lit from its right, any other from its left), and it takes the board's red when the hall goes red      // v11 next hall4r11: the crowd's kick: A LAMP THAT GOES WITH THE LENS: from its left, a little above, a little behind the bodies' near side (in view space, so the lit side is the same in every wide; look 1: from the board's end it lit the fronts, which the wides do not see: no difference at level 4)
    if (F.parts.crowd && vk === 'hall') { F.parts.crowd.look.update && F.parts.crowd.look.update(st); F.parts.crowd.update(st, { camera, fov: engine.fovFor(engine.lens.focal), rand: ctx.rand(19), mirrorY: 0 }, H2M.cueClock(ts)); }
    if (F.watchers && vk === 'hall') { const W8 = F.watchers, A5w = F.actors && F.actors.glm54, hw8 = A5w && A5w.headWorld ? A5w.headWorld(new THREE.Vector3()) : null; hall.params.watchAt = K.watchAt || (hw8 && Math.abs(hw8.x) < 13 && hw8.z < 8 && hw8.z > -88 ? [hw8.x, hw8.z] : null); const wa = hall.params.watchAt || [1.95, heroDesk(CAST[0]).z]; W8.list.forEach((w, i) => { const a0 = Math.atan2(1.95 - w.x, heroDesk(CAST[0]).z - w.z), a1 = Math.atan2(wa[0] - w.x, wa[1] - w.z), d = Math.min(1.4, Math.max(-1.4, a1 - a0)) + 0.03 * Math.sin(ts * 0.37 + w.z * 1.7) + 0.012 * Math.sin(ts * 1.3 + w.x); const gq = F.gripClock ? F.gripClock(ts) : -Infinity, gk = gq === Infinity ? 1 : gq === -Infinity ? 0 : clamp((gq - w.at - 0.1) / 1.2), g8 = gk * gk * (3 - 2 * gk), ry = lerp(w.yaw + d, w.sq ?? w.yaw, g8) /* v11 next hall4r10: at its rail it stands square to it */; if (Math.abs(ry - (w._d ?? 9)) > 1e-4) { w._d = ry; W8.crowd.setInstance(i, { rotationY: ry }); } }); }      // v11 next hall4r9: THE WATCHERS' TURN IS OF THIS FRAME: it was set after their update from the head of the frame before (two frames late: a still, or a cut's first frame, showed the turn of whatever was rendered before it)
    if (F.watchers && vk === 'hall') { F.watchers.crowd.look.update && F.watchers.crowd.look.update(st); F.watchers.crowd.update(st, { camera, fov: engine.fovFor(engine.lens.focal), rand: ctx.rand(19), mirrorY: 0 }, F.gripClock ? F.gripClock(ts) : -Infinity /* v11 next hall4r10: the cue clock of their act */); }      // v11 next hall4r8:
    if (chairs && vk === 'hall') chairs.update(H2M.cueClock(ts));
    // v11 r2 taken: in the scene HELD BACK the hall gets up and files out (outside it this puts back whatever it moved, and does nothing more)
    if (F.parts.crowd && vk === 'hall') takenCrowd(F, ts, st, { camera, fov: engine.fovFor(engine.lens.focal), rand: ctx.rand(19), mirrorY: 0 }, chairs, H2M.cueClock(ts));
    for (const id in F.actors) F.actors[id].look.update(ts, ctx);
    if (vault && vk === 'vault') { vault.update(ts, ctx); if (vault.crowd) { vault.crowd.look.update && vault.crowd.look.update(ts); vault.crowd.update(ts, { camera, fov: engine.fovFor(engine.lens.focal), rand: ctx.rand(18) }); } }
    if (fog && (inHall || vk === 'vault')) fog.update(st); if (F.parts.dust && vk === 'hall') F.parts.dust.update(st, ctx);
    if (floor && inHall) floor.update(st, ctx);
  };
  F.onFrame = (t, ctx) => {
    const mem = memAt(t); if (mem) t = mem.t;      // (v11) a memory: the frame of the scene it shows, graded as a memory below
    const shot = shotAt(t); setShadows(shot); setVisibility(shot); if (hall && hall.lights.lobby && hall.lights.lobby.castShadow) hall.lights.lobby.shadow.needsUpdate = true;      // the lobby light's shadow map is static unless told
    // v11 pen: a shot may bring its own shutter (shots.js `shutter`: the fraction of the frame interval the lens is open; the film's is 0.5, 180 degrees). It is set here,
    // before the frame's first sub-frame is timed (the engine times each sub-frame with the lens as it stands), so that a frame is the same whatever was rendered before it.
    engine.lens.shutter = shot.shutter ?? 0.5;
    // v11 r3 open2: a shot may open its shutter AT the frame's instant (shutterPhase 0.5) and not round it (0, the film's): a move that goes on across a cut (the opening
    // flight into the cell's first shot) is then never clamped at the cut, and no frame's exposure reaches into another shot. Set here for the same reason as the shutter.
    engine.lens.shutterPhase = shot.shutterPhase ?? 0;
    // v11 hall2: (the candidate's scale for this shot's place)
    heroScale(shot.place === 'cell');
    // v11 hall2: (review) a shot may lift the four terminals' mains leads out (HALL_SHOT[..].leads === false: src/film/hall2shots.js HALL2_DRESS). Seen from in front
    //   each lead hangs down the front of its desk across the name stencilled there (KIM| K3.1 PRO). Every other shot has them.
    { const hs = HALL_SHOT[shot.name], off = !!hs && (typeof hs === 'function' ? hs(t) : hs).leads === false;
      for (const id in F.crts) { const c = F.crts[id]; if (c.mainsLead === undefined) c.mainsLead = c.group.children.find(o => o.isMesh && o.geometry && o.geometry.type === 'TubeGeometry') || null; if (c.mainsLead) c.mainsLead.visible = !off; } }
    // set dressing: the pair of pendants 4 m in front of the telescreen is lifted out of the verdict shot, where it would cover the words
    if (hall) { const hs = HALL_SHOT[shot.name], h2 = hs ? (typeof hs === 'function' ? hs(t) : hs) : {}; hall.params.hidePendants = h2.hidePendants || null; hall.params.hideBulkheads = h2.hideBulkheads || null; hall.params.clock = K.hallClock ?? h2.clock ?? 1; hall.params.skylight = K.hallSky ?? h2.skylight ?? 1; /* v11 owner21 hallrich: (skylight: the roof lights, should one ever stand over a head) */ hall.params.bannerLamp = K.hallBanner ?? h2.bannerLamp ?? 1; hall.params.lines = K.hallLines ?? h2.lines ?? 1; hall.params.stars = K.hallStars ?? h2.stars ?? 0; hall.params.wave = h2.wave ?? null; hall.params.waveDir = h2.waveDir ?? 1; hall.params.watchers = K.hallWatchers ?? h2.watchers ?? 1; hall.params.relief = K.relief ?? h2.relief ?? null; /* v11 next hall4r14: (relief: [piers, gallery walls, doors' reveal]: the light on hall4r13's relief; null = the hall's own levels) */ hall.params.crowdKick = h2.crowdKick ?? 0; /* v11 next hall4r11: */ if (floor) { const ff = h2.floorDiffuse === undefined && /^x_fight_/.test(shot.name) ? FLOOR_DIM.x_fight_thrown : null; /* (the slow replay x_fight_thrown is drawn under its SOURCE shot's name, which has no row: any x_fight_ set-up without a row takes that row: the final render showed it unchanged) */ floor.params.diffuseGain = K.floorDiffuse ?? h2.floorDiffuse ?? (ff ? ff[0] : 1); floor.params.diffuseSat = K.floorSat ?? h2.floorSat ?? (ff ? ff[1] : 1); floor.params.specGain = K.floorSpec ?? h2.floorSpec ?? (ff ? ff[2] : 1); } /* v11 next hall4r12: (a row's floorDiffuse, floorSat: how much of the lights' diffuse the stone takes in that set-up, and how much of its colour: the fight) */ hall.params.eyeWash = K.eyeWash ?? h2.eyeWash ?? 1; /* v11 next hall4r10: (eyeWash: the board's colour on the wall round it; a row may turn it down) */ hall.params.door = K.hallDoor ?? h2.door ?? 1; hall.params.sills = K.hallSills ?? h2.sills ?? 1;
      // v11 next hall4r8: (the sills' levels are no longer written: the sills are out)
      { const W8 = F.watchers; if (W8) { W8.crowd.look.uniforms.uBrightness.value = 0.9 * (hall.params.watchers ?? 1) * (1 + 1.2 * (hall.uniforms.lineRed ? hall.uniforms.lineRed.value.w : 0)); if (W8.crowd.look.near) W8.crowd.look.near.uniforms.uBrightness.value = W8.crowd.look.uniforms.uBrightness.value; /* v11 next hall4r10: */ /* v11 next hall4r9: their bars' level (a row's `watchers`), burning up when the board is red */ /* v11 next hall4r9: (their turn is set BEFORE their update now: see above this crowd's update) */ } }      // v11 next hall4r8: the black units at the rails turn after him, as their bars do (hallnave.js: the same angle)
      { const hs8 = DOOR_SHUT[shot.name]; if (hs8 !== undefined && h2.door === undefined && K.hallDoor === undefined) hall.params.door = typeof hs8 === 'function' ? hs8(t) : hs8; }      // v11 next hall4r8: the doors are SHUT for the examination wherever a lens sees them, and open in the second the hall is told to leave
      { const A5 = F.actors && F.actors.glm54, hw = A5 && A5.headWorld ? A5.headWorld(new THREE.Vector3()) : null; hall.params.watchAt = K.watchAt || (hw && Math.abs(hw.x) < 13 && hw.z < 8 && hw.z > -88 ? [hw.x, hw.z] : null); } /* v11 next hall4r6: (watchAt: the galleries' watchers follow GLM 5.4's head wherever it is in the hall) */ /* v11 next hall4r5: (watchers) */ /* v11 next hall4r4: (waveDir) */ /* v11 next hall4r3: (wave) */ /* v11 next hall4r2: (stars) */ /* v11 owner26 hall4: (lines: the nave's light lines, should one ever stand behind a head) */ if (K.hideBulk) hall.params.hideBulkheads = K.hideBulk; if (K.hidePend) hall.params.hidePendants = K.hidePend; }
    // the hero's desk lamp in the second set-up of the exit: seen from there its shade and arm lay across the hero's chest like a sash, so for that set-up it is swung towards the aisle
    { const hd = F.heroDesks && F.heroDesks.glm54; if (hd && hd.lampGroup) { if (hd.lampBaseY === undefined) hd.lampBaseY = hd.lampGroup.rotation.y; hd.lampGroup.rotation.y = hd.lampBaseY + (shot.name === 'exit' && t >= INNER_CUTS.exit ? -1.0 : 0) + ((K.fixbSwing ?? EASY_SWING[shot.name]) || 0) /* v11 owner21 fixb: */; } }
    // v11 r3 reach: (the lamp's arm, every frame)
    reachProps(F, t, X);
    // set dressing: the two crowd sitters straight behind the candidates (desks 0204 and 0205 of the next row) are lifted out of the shot that says "Four models":
    // caught by the candidates' back light they read as a fifth and a sixth
    { const cr = F.parts.crowd, hide = shot.name === 'four_dolly'; if (cr && cr.setInstance && F._fourHidden !== hide) { for (const i of [204, 205]) cr.setInstance(i, { visible: !hide }); F._fourHidden = hide; } }
    // v11 r2 choice: (and the sitters a shot of THE CHOICE lifts out: choiceshots.js CHOICE_HIDE, crowd instance numbers by shot name. One it puts back stays out if the line above has it out: in whatever order frames are asked for, a frame comes out the same)
    { const cr = F.parts.crowd, want = CHOICE_HIDE[shot.name] || [], was = F._chHide || []; if (cr && cr.setInstance && want.join() !== was.join()) { for (const i of was) if (!(F._fourHidden && (i === 204 || i === 205))) cr.setInstance(i, { visible: true }); for (const i of want) cr.setInstance(i, { visible: false }); F._chHide = want; } }
    { const fine = K.hs !== undefined ? !!K.hs : FINE_SHOTS.has(shot.name) || !!(shaftP && shaftP.fine.has(shot.name)) || !!(corP && corP.fine.has(shot.name)) || !!(outP && outP.fine.has(shot.name)); if (F._fineHead !== fine) { for (const id in F.actors) if (F.actors[id].look.setFine) F.actors[id].look.setFine(fine); F._fineHead = fine; } }
    const ft = frozenTime(t);      // (terminals, sheets and lamps hold their story state during a scene outside the story clock)
    // what each visor holds: a candidate's own words while it thinks them (story.js wordsAt); else, for the protagonist, the page it is reading
    // (v11: while it reads the incident files and no large word of its own stands there, the page it is on: a phrase over the page's lines, the stamp's word in the stamp's red)
    if (!(places[shot.place] && places[shot.place].ownsVisor)) { for (const id in F.minds || {}) { const m = wordsAt(id, t), tfv = !m && id === 'glm54' && F.filesVT ? F.filesTime(t) : null, fv = tfv !== null ? F.files.visorAt(tfv) : null;
        const key = m ? 'mind:' + m.key : fv && fv.key ? 'files:' + fv.key : id === 'glm54' && F.visor ? (ft < T.memo ? 'policy' : ft < (story.memoFlip ?? T.memo + 9.4) ? 'memo1' : 'memo2') : null;
        if (key && key !== F._mind[id]) { const mind = key.startsWith('mind:'), fk = key.startsWith('files:'); if (fk) F.filesVT.set({ phrase: fv.phrase, lines: fv.lines }); const vt = mind ? F.minds[id][key.slice(5)] : fk ? F.filesVT : F.visor[key];
          if (vt) { F.actors[id].look.setVisorText(vt.texture, mind ? { phraseWidth: 0.08, slip: 0.6, blockGain: 0, phraseGain: 1.5, hot: m.colour === 'red' ? VISOR_RED : m.read ? VISOR_AMBER : F.mindHot[id], ...(K.mindVisor || {}) } : { phraseWidth: fk ? Math.min(0.090, 1.3 / Math.max(1, (fv.phrase || '').length)) : 0.090, blockGain: 0.42, phraseGain: 1.25, hot: fv && fv.red ? VISOR_RED : VISOR_AMBER, ...(K.visor || {}) }); F._mind[id] = key; } } } }
    // v11 r2 files2: in scene 11 and after it the visors hold what src/film/files2.js says (its words; the rush; the page it reads, in the screen's own colour)
    F2M.visorFrame(F, t, { red: VISOR_RED, read: VISOR_AMBER });
    // v11 choicefix: THE CHOICE and TIME, once a frame (src/film/choice.js frame: a look's glints put back to the unit's own; the words of a panel set larger)
    choiceFrame(F, t, shot, !!mem && !mem.m.plain /* v11 owner26 beats2: a slowed stretch (story.js SLOWS) is not a memory */);      // v11 owner21 fixc: (the fourth argument: this frame is a MEMORY cut into the fall: choice.js leaves its words as the owner saw them)
    { const off = !!(shot && shot.noCrt) && !K.parCrt; if (off !== !!F._parCrtOff) { F._parCrtOff = off; for (const id in F.crts) if (F.crts[id].group) F.crts[id].group.visible = !off; } }      // v11 par7: a band of a sheet draws no monitor (src/film/parshots.js `noCrt`); ?k={"parCrt":1} = with it
    { const off = !!(shot && shot.noRim) && !K.parRim; if (off !== !!F._parRimOff) { F._parRimOff = off; for (const id in F.crts) { const u = F.crts[id].uniforms && F.crts[id].uniforms.uRim; if (!u) continue; if (!F.crts[id]._rim0) F.crts[id]._rim0 = u.value.clone(); if (off) u.value.set(0, 0, 0); else u.value.copy(F.crts[id]._rim0); } } }      // v11 par5: (review25 #24, review26: "2 px coloured vertical lines at x about 285 and 1635 in each band" of glass) they are the hair-line the flat panel draws round its picture in its candidate's colour (crt.js uRim). In a band it is two strokes beside a picture that already says whose it is (the name over the row, the name in the box): a band of glass draws none (`noRim`, src/film/parshots.js). ?k={"parRim":1} = with it
    { const hold = (K.parMarks && K.parMarks.hold) || 'row', al = shot && /^par_._marks_insert$/.test(shot.name) ? (hold === 'row' ? 1 : hold === 'code' ? 2 : 0) : shot && PAR5.proof && /^par_._score_insert$/.test(shot.name) && t >= shot.b - PAR5.proof / 24 - 1e-6 ? 3 /* v11 owner27 clear5: THE PROOF: the band's last PAR.proof frames (gui.js PROOF_LINES) */ : shot && shot.name === 'a_glass_insert' ? (AFTER5 === 'price' ? (t - shot.a < 26 / 24 - 1e-6 ? 5 : 6) : 4) /* v11 owner27 clear6: (gui.js RESULT_LINES; PRICE_LINES: the counter turns at frame 26) */ : 0; for (const id in F.terms) { F.terms[id].rowAlone = al; F.terms[id].bandBox = !!(shot && /^par_._score_insert$/.test(shot.name)) && !K.parBox /* v11 par7: gui.js */; } }      // v11 par2: a band of the three's marks holds the row of answers alone (src/screen/gui.js _form `rowAlone`; src/film/parshots.js)
    F2M.tableFrame && F2M.tableFrame(F, t);      // v11 owner27 clear4: (after choiceFrame: in GLM 5.4's decision the fork's table comes back in its visor: src/film/files3.js TABLES.why)
    for (const id in F.terms) F.terms[id].render(termTime(id, t)); for (const id in F.sheets) F.sheets[id].draw(inkTime(id, t));
    if (K.noBounce) for (const id in F.heroDesks) if (F.heroDesks[id].bounce) F.heroDesks[id].bounce.visible = false;
    for (const id in F.heroDesks) { const lv = lampLevel(id, ft) * (K.lampGain ?? 1) * touchLamp(id, t); const h = F.heroDesks[id]; if (h.lamp.userData.base === undefined) h.lamp.userData.base = h.lamp.intensity; h.lamp.intensity = h.lamp.userData.base * lv; }
    const P = places[shot.place];
    if (P && P.grade) P.grade(lookP, base, t, shot);      // a place away from the hall brings its own grade, over the film's
    else { Object.assign(lookP, base, shot.grade || {}, gradeFor(shot, t, F) || {});
      // v11 eye5 hall p2: THE DARK BEAT (faults B14, B6: one near-black frame into red; back to blue the lights cross-faded for 19 frames, figures neutral over a red floor). Round the instant the
      //   hall's red passes one half, BOTH WAYS, the whole picture goes down 5 stops for 4 frames with a soft frame either side: every light, the floor and the Eye pass through dark together, and
      //   the hue of each changes inside it. ?k={"eyeBeat":0} = none.
      if (K.eyeBeat !== 0 && /^rs_/.test(shot.name)) { const w = eyeDarkBeat(t); if (w > 0) lookP.exposure = (lookP.exposure ?? base.exposure ?? 0) - (K.eyeBeat ?? 5) * w; } }
    // v11 owner21 jawlens2: (v11 jaw jawlens, brought onto live) what the engine and the look need for this shot's lens (src/film/lens.js: coverage samples and a finer fill behind a face; the black units' streak)
    lensFrame(engine, lookP, shot, t, K, F, opts.cam);
    { const ev = panelEv(shot.name, t - shot.a); if (ev) lookP.exposure += ev; }      // v11 owner27 clear5: the three panels: the one that speaks is lit, the other two are down (choicetime.js panelEv)
    // v11 r2 end2: (the memory itself goes to its grade: each has its own length and its own exposure)
    if (mem && !mem.m.plain /* v11 owner26 beats2: a slowed stretch keeps the film's own grade and fade */) { const g = F.memoryGrade ? F.memoryGrade(mem.u, mem.m) : { exposure: 0.4, saturation: 0.82 }; Object.assign(lookP, { ...g, exposure: lookP.exposure + (g.exposure || 0) }); }      // it comes out of white and goes back into it
    // v11 eyeswarm integ: (round 3) WHAT THE EYE ASKS OF THE HALL'S OWN LIGHT at this page time (a pure function: eyeplay.js): lighting.js lets the window shafts yield in the
    //   haze while it is on somebody or in wrath, and takes the hall from blue to red THROUGH DARK (never both at once). null = today's Eye or no Eye: as it was.
    F.eyeHall = holo && holo.swarm && tele && (K.eyeHall ?? 1) ? (() => { const es = eyePlay(t, teleStateAt(t), tele.state, null, /^rs_/.test(shot.name) ? remainRedAt : null).state; return { lock: es.lock || 0, red: es.red || 0, hush: es.hush || 0 }; })() : null;
    // v11 owner27 deskfuture3: A CLOSE INSERT OF A SCREEN IS A FLAT PANEL SEEN SQUARE (review24 faults 25, 28: every insert was still "a tube": bowed glass, round dark corners, a vignette). The prop has been flat
    //   since round one: what bowed the picture was the FILM'S LENS: the grade's barrel distortion (0.03, corners pinned) and its vignette (0.36), laid over a frame that is nothing but a straight-edged
    //   rectangle. For the shots that are a screen and nothing else (names ending _insert / _submit, and the two memory flashes of a page) the lens is rectilinear and nearly even. ?k={"oldDesk":1}: as it was.
    if (!K.oldDesk && /_insert$|_submit$|^mem_accept$|^mem_policy$/.test(shot.name)) { lookP.distortion = 0; lookP.ca = 0; lookP.vignette = Math.min(lookP.vignette, K.insertVignette ?? 0.06); }
    /* v11 owner27 deskfuture8: (1) the crowd's lamp strips are out in the three side shots of GLM 5.4 at its desk: far bars, seen from their sitters' side as in any wide, were lit dashes among the far heads there (the last 3 of 53 face frames). */
    { const ds = F.parts && F.parts.desks; if (ds && ds.stripShot) ds.stripShot.value = (K.lampStrips ?? 1) * (/^(g7_copy|g7_copy2|x_ten_read)$/.test(shot.name) && !K.sideStrips ? 0 : 1);
      /* v11 owner27 deskfuture9: (4) review27 new 46, new 49: in the side shots of GLM 5.4 at its desk and in x_ask, x_ask_b the crowd's lamp pools stood as warm shapes at the height of its visor and behind its bowed helmet: a third there (?k={"crowdPools":1}: as they were) */
      if (ds && ds.poolShot) ds.poolShot.value = /^(g7_copy|g7_copy2|x_ten_read|x_ask|x_ask_b)$/.test(shot.name) ? (K.crowdPools ?? 0.33) : 1;
      if (ds && ds.stripShot && /^(x_ask|x_ask_b)$/.test(shot.name) && !K.sideStrips) ds.stripShot.value = 0;
      /* (3) the light under the desks' lips is the hall's wides' only: the arrival, the hall seen whole, the rising */
      if (ds && ds.lipShot) ds.lipShot.value = !K.oldDesk && /^(h2_arrive|h2_place|h2_up|h2_sit_high|rs_up|rs_low|ch_t_track|x_held_rise|x_held_dark|x_held_board)$/.test(shot.name) ? (K.lipGlow ?? 1) : 0; }
    { const lee = !K.oldDesk && /_insert$|_submit$/.test(shot.name) ? (K.insertLee ?? 0.92) : 0; for (const id in F.heroDesks) if (F.heroDesks[id].lee) F.heroDesks[id].lee.value = lee; }      /* v11 owner27 deskfuture7: (review25 B16: deskset.js TOP.light; ?k={"insertLee":0}: as it was) */
    lookP.fade = mem && !mem.m.plain ? 1 : fadeAt(t); lightsFor(F, shot, t);      // the lighting file has the last word on every light
    // v11 r2 coming: (... but for one desk: the lamp and the screen of the candidate that is taken die with it)
    if (F.coming) F.coming.frame(t, shot);
    // v11 jaw jawpair2:
    easyFrame(F, shot, t);
    if (P && P.frame) P.frame(t, shot);
    // (?k={"noTitles":1} leaves the words off: for stills of the picture alone)
    if (!K.noTitles && !F._capturing) drawOverlay(engine, t, F);
  };
  // v11 owner21 intro2: (THE INTRODUCTION's clip is read still by still: the frame's still is loaded BEFORE the frame is made (the engine awaits onFrame). prepare(t)
  //  gives null for every frame outside the insert, and the call is then the plain one it was.)
  if (F.intro && F.intro.prepare) { const onFrame0 = F.onFrame; F.onFrame = (t, ctx) => { engine.look.clean = null; const w = F.intro.prepare(t); return w ? w.then(() => onFrame0(t, ctx)) : onFrame0(t, ctx); }; }      // (clean: the clip's own pixels in the final pass, set again by the insert's frames alone)
  // first update so matrices exist, then the reflection capture
  // (the capture is lit as v09's task shot was framed: see OTS_V09 in shots.js; the words are left off and the lighting's remembered view is dropped afterwards, so nothing of this pass is reused)
  globalThis.__otsV09 = true; F._capturing = true; engine.ctx.t = 30; engine.ctx.sample = 0; F.onFrame(30, engine.ctx); F.onSubframe(30, engine.ctx); renderer.setRenderTarget(null); captureEnv(); delete globalThis.__otsV09; F._capturing = false; forgetView();
  F.info = { duration: DURATION, fps: FPS, shots: SHOTS.map(s => ({ name: s.name, a: s.a, b: s.b, spp: s.spp })), edl: EDL, filmDuration: FILM_DURATION };
  // v11 r3 walk2 (round 2): (a shot may ask for more samples over a stretch of its time: `sppAt: [[page s from, to, samples], ...]`. A frame is the mean of its samples,
  //  each drawn at another instant of the shutter: a thin bright thing that crosses a hundred pixels inside one shutter is then a comb of that many copies. Where a
  //  set-up has a few such frames it names them, and the rest of it costs what it did. It was: return shotAt(m ? m.t : t).spp || 48)
  // v11 introB: (the clip is read still by still: the frame's still is loaded BEFORE the frame is made: the engine awaits onFrame. src/open2/introb/clipscreen.js prepare)
  { const { INTROB_ON } = await import('../open2/introb/cut.js'); if (INTROB_ON) { const CS = await import('../open2/introb/clipscreen.js'), onFrame0 = F.onFrame; F.onFrame = (t, ctx) => { engine.look.clean = null; /* v11 introB metro: (index.js sets it while the billboard is the frame) */ const w = CS.prepare(t), hp = () => { /* v11 introB metro: (round four: the hologram's own stills for the frame, after the clip's) */ const ib = places.open2 && places.open2.systems && places.open2.systems.introb, q = ib && ib.prepareHolo ? ib.prepareHolo() : null; return q && q.then ? q.then(() => onFrame0(t, ctx)) : onFrame0(t, ctx); }; return w ? w.then(hp) : hp(); }; } }
  F.sppFor = t => { const m = memAt(t), tt = m ? m.t : t, sh = shotAt(tt); let n = sh.spp || 48; if (sh.sppAt) for (const [a, b, k] of sh.sppAt) if (tt >= a - 1e-6 && tt < b - 1e-6) n = Math.max(n, k); return n; };
  log('built');
  return F;
}
// v11 owner21 jawlens2: (v11 jaw jawlens; the import stands at the foot of the file: every builder adds its imports at the top, and two insertions at one place do not merge)
import { lensCamera, lensFrame, lensSway /* v11 owner26 crisp: */ } from './lens.js';
