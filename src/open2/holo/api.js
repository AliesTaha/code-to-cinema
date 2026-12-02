// api.js (v11 holo, THE ARCHITECT'S FILE: THE ONE INTERFACE. Builders do not edit it; the integrator does). THE COLOSSUS: the speaker thrown into the air over the yard
// as a figure of light the size of the towers. Contract: lab/v11/holo/ARCH.md. The numbers and the planned lens: plan.js. The stills: clip.js.
//
//   const holo = await build(ctx)     ctx = { rig (src/open2/place.js's: engine, env, late, lights, group, frameOf), K (numbers of ?k={"holo":{...}}),
//                                             clip (optional: another loader's { tex, still, mean }, e.g. intro B's clipscreen.js SHARED: its colour still is used as it is),
//                                             stillAt (optional: page time -> the clip's still, for prepare) }
//                                     -> { group (O2 metres: add it to the place's group), late (already in rig.late), prepare, update, frame, clean, look, stats, parts, U }
//   await prepare(t)                  ONCE PER FRAME, BEFORE IT IS RENDERED: the still for page time t (ctx.stillAt(t)) in the colour and the relief texture; WITHOUT
//                                     ctx.stillAt the number given IS the still (intro B: `await bb.prepare()` after clipscreen.js prepare). null: nothing to load.
//   update(state)                     EVERY SUB-FRAME. state = {
//                                       t         film (page) time, seconds
//                                       frame     the clip's still on show (0 .. 779): what prepare loaded
//                                       lens      { pos: [x, y, z] O2 metres, focal (mm), look? }
//                                       ignition  0 .. 1   0 dark, 1 the body assembled (plan.js ignitionAt)
//                                       lock      0 .. 1   1: the lens is in the eye point and the picture is the clip's frame (plan.js lockAt)
//                                       out       0 .. 1   optional: it goes dark (plan.js outAt)
//                                       h         optional: the hologram's own frame (plan.js BEAT), for `act`'s score;   world: optional, the flight's frame the place
//                                                 stands at (rain and machinery run on it: slow motion slows them) }
//   frame(state)                      once per frame, before its sub-frames (captures, CPU work that must not run per sub-frame)
//   clean(state, aspect)              the record src/engine/filmlook.js `clean` wants ({ tex, k: 1, c, d0, dx, dy, size }) for this lens, or null: the mounter sets
//                                     engine.look.clean = { ...holo.clean(state), k } ONLY while lock is 1 (plan.js cleanAt gives k)
//   look(lookP, lock)                 the film's own lens faults go to nothing with the lock (call it from the place's grade)
//   Module-level prepare(t) and update(state) act on the colossus built last (the brief's three names).
//
// THE ONE LINE THAT MOUNTS IT IN INTRO B (src/open2/introb/index.js, where `bb = await createBillboard(rig, ...)` stands):
//     bb = await (await import('../holo/api.js')).asBillboard(rig, { K, clip: SHARED, hOf: s => holoFrameOf(s) });
//   asBillboard gives createBillboard's own shape ({ group, update(ts, ctx, cam, s), frame(t, cam, s), stats }) and adds `clean(s)` and `look`: index.js's own lines
//   for aurora.js and cleanRay go (ARCH.md, "Mounting"). hOf maps intro B's state s = { u, f, vf } to the hologram's frame h (plan.js BEAT), or null: dark.
//
// WHAT EVERY PART GETS: create<Part>(P), P = { rig, K, U, GLSL, HOLO, plan, clip, lateMaterial }; it returns { group?, late?, update(S), frame?(S), stats?() }.
//   U      THE SHARED UNIFORMS (spread them into every material: { ...P.U, mine: { value } }); api.js sets them every sub-frame. GLSL: HOLO_GLSL, the chunk that declares
//          them and gives holoPlane, holoPoint, holoMD (matte, depth), holoColour, holoScan. A part never computes the pyramid, the scan pitch or the prior itself.
//   S      what update gets: the state, and  S.off [azimuth, elevation] degrees off the axis,  S.dist (lens to face, m),  S.pix (metres of the picture plane under one
//          pixel of the frame),  S.pitch, S.duty (the scan),  S.mean (THREE.Color, linear: the still's mean),  S.show (false: draw nothing),  S.act (what `act` scored).
// THE LAW OF THE LOCK (ARCH.md): at lock 1 every lit thing lies on its own pixel's ray, carries its own pixel's colour, covers it once, and has no structure coarser
// than a pixel. Nothing gets there by a fade: structure by holoScan (its pitch falls under a pixel), bodies by moving on to their rays, beams by leaving the frame.
import * as THREE from 'three';
import * as BOARDS_HS from './mast/boards.js';      // v11 owner10 holosky: (PULSE: the front's clock)
const ROLL_HC = 200 /* v11 holocut r2: (was 160: at 200 the galaxy band crosses the frame diagonally behind the figure and the moon keeps its place) */;      // v11 holocut: (holo.skyRoll's default, degrees)
const BAND_HC = (() => { const D = Math.PI / 180, dirOf = ([y, e]) => [-Math.sin(y * D) * Math.cos(e * D), Math.sin(e * D), Math.cos(y * D) * Math.cos(e * D)], cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nr = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return a.map(v => v / l); };      // v11 holocut r3: THE BAND BEHIND THE HOLOGRAM: the opening's own galaxy band read a second time, carried to where this scene's lens wants it (a great circle from the upper left of the near shots down to the skyline on the right; its warm core low on the right, off the head)
  const P = SKY_PLACE_HC; if (!P.bandA || !P.bandB || !P.core) return [1, 0, 0, 0, 1, 0, 0, 0, 1]; const Ps = nr(cr(dirOf(P.bandA), dirOf(P.bandB))), Bs = nr(cr(Ps, dirOf(P.core))), Cs = cr(Bs, Ps), Pw = nr([-0.4544, -0.8875, 0.0766]), Cw0 = [-0.3439, 0.0954, -0.9342], Bw = nr(cr(Pw, Cw0)), Cw = cr(Bw, Pw), o = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o.push(Cs[i] * Cw[j] + Bs[i] * Bw[j] + Ps[i] * Pw[j]); return o; })();
const PULSE_HS = () => BOARDS_HS.PULSE || { h0: 112, speed: 38, width: 55, climb: 0.5 };
import * as PLAN from './plan.js';
import { HOLO, BEAT } from './plan.js';
import { createClip } from './clip.js';
import { lateMaterial } from '../late.js';
import { createFigure } from './figure.js';
import { createLight } from './light.js';
import { createAct } from './act.js';
import { createMast } from './mast.js';
import { SKY_PLACE as SKY_PLACE_HC } from '../sky.js';      // v11 holocut r3: (where the opening's galaxy band lies in its own sky)
import { CLIP as CITY_CLIP } from './mast/city.js';      // v11 holo6: the city's other screens show the clip's still

const cl = x => Math.min(1, Math.max(0, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
/** THE SHARED CHUNK. (v up; the picture's u runs along uHoloR: plan.js HOLO.R. Positions are O2 metres: a part's meshes stand in its group with no transform of their own) */
export const HOLO_GLSL = /* glsl */`
uniform sampler2D tHoloC, tHoloD; uniform float uHoloHasD;
uniform vec3 uHoloC, uHoloE, uHoloR, uHoloLens, uHoloMean; uniform vec2 uHoloSize, uHoloRelief; uniform vec4 uHoloFace;
uniform float uHoloDist, uHoloRoom, uHoloIgn, uHoloLock, uHoloOut, uHoloTime, uHoloFrame, uHoloPitch, uHoloDuty, uHoloPix, uHoloGain;
vec3 holoPlane(vec2 uv) { return uHoloC + uHoloR * ((uv.x - 0.5) * uHoloSize.x) + vec3(0.0, (uv.y - 0.5) * uHoloSize.y, 0.0); }
/* the picture's point uv moved d metres towards the eye point along its own ray: from the eye point it does not move at all */
vec3 holoPoint(vec2 uv, float d) { return mix(uHoloE, holoPlane(uv), 1.0 - d / uHoloDist); }
/* THE PRIOR (no strip on disk yet): a head and shoulders where the speaker sits: (matte, depth in metres) */
vec2 holoPrior(vec2 uv) { vec2 a = vec2(uHoloSize.x / uHoloSize.y, 1.0), h = (uv - uHoloFace.xy) * a / (uHoloFace.zw * a); float rh = dot(h, h);
  float head = 1.0 - smoothstep(0.80, 1.05, rh), sh = uHoloFace.y - uHoloFace.w * 1.25 - uv.y, wd = 0.085 + 0.36 * smoothstep(0.0, 0.16, sh);
  float tx = (uv.x - (uHoloFace.x - 0.015)) / wd, body = step(0.0, sh) * (1.0 - smoothstep(0.82, 1.0, abs(tx)));
  float dh = 1.0 + 4.6 * sqrt(max(0.0, 1.0 - rh)), db = -2.5 + 3.2 * sqrt(max(0.0, 1.0 - tx * tx)); return vec2(max(head, body), head > body ? dh : db); }
vec2 holoMD(vec2 uv) { if (uHoloHasD < 0.5) return holoPrior(uv); vec4 s = texture2D(tHoloD, uv); return vec2(s.r, mix(uHoloRelief.x, uHoloRelief.y, s.g)); }
vec3 holoColour(vec2 uv) { return texture2D(tHoloC, uv).rgb; }
/* THE SCAN: how much of a pixel the lit lines cover (0 .. 1), box-filtered over the pixel: lines uHoloPitch metres apart on the picture plane, lit over uHoloDuty of
   the pitch. When the pitch is under a pixel it is uHoloDuty exactly; at lock 1 the pitch is a third of a pixel and the duty 1: it is 1 everywhere. FRAGMENT ONLY. */
#ifdef HOLO_FRAGMENT
float holoScanI(float x) { return floor(x) * uHoloDuty + min(fract(x), uHoloDuty); }
float holoScan(vec2 uv) { float y = uv.y * uHoloSize.y / uHoloPitch + uHoloTime * 0.35, w = max(fwidth(y), 1e-4); return clamp((holoScanI(y + 0.5 * w) - holoScanI(y - 0.5 * w)) / w, 0.0, 1.0); }
#endif
`;
let LAST = null;
export async function build(ctx) {
  const rig = ctx.rig, K = { ...(ctx.K || {}) }, group = new THREE.Group(), late = new THREE.Group(); group.name = 'open2-holo'; late.name = 'open2-holo-late';
  const clip = await createClip({ clip: ctx.clip || null, dirC: K.dirC, dirD: K.dirD });
  const U = { tHoloC: { value: clip.texC }, tHoloD: { value: clip.texD }, uHoloHasD: { value: 1 }, uHoloC: { value: new THREE.Vector3(...HOLO.C) }, uHoloE: { value: new THREE.Vector3(...HOLO.E) }, uHoloR: { value: new THREE.Vector3(...HOLO.R) },
    uHoloLens: { value: new THREE.Vector3(...HOLO.E) }, uHoloMean: { value: new THREE.Color(0.2, 0.2, 0.2) }, uHoloSize: { value: new THREE.Vector2(HOLO.W, HOLO.H) }, uHoloRelief: { value: new THREE.Vector2(...HOLO.RELIEF) },
    uHoloFace: { value: new THREE.Vector4(HOLO.FACE[0], HOLO.FACE[1], HOLO.HEAD[0], HOLO.HEAD[1]) }, uHoloDist: { value: HOLO.D }, uHoloRoom: { value: HOLO.ROOM }, uHoloIgn: { value: 0 }, uHoloLock: { value: 0 }, uHoloOut: { value: 0 },
    uHoloTime: { value: 0 }, uHoloFrame: { value: 0 }, uHoloPitch: { value: 0.42 }, uHoloDuty: { value: 0.55 }, uHoloPix: { value: 0.1 }, uHoloGain: { value: K.gain ?? 5.3 } };      // (gain: the body's radiance for a clip value of 1; 5.3 = the opening's exposure, -2.4 stops, undone: `light` owns the curve)
  const P = { rig, K, U, GLSL: HOLO_GLSL, HOLO, plan: PLAN, clip, lateMaterial }, parts = {};
  // (`act` first: it scores the frame for the others; a part that fails to build is left out and said aloud: the bench still renders the rest)
  const skyTurn0 = rig && rig.skyTurn;      // v11 holocut r3: (the turn as it was before mast.js wrapped it: what the sky gets whenever the hologram's clock is not running)
  for (const [n, make] of [['act', createAct], ['mast', createMast], ['figure', createFigure], ['light', createLight]]) { if (String(K.no || '').split(',').includes(n)) continue;
    try { const t0 = performance.now(), p = await make(P); parts[n] = p; if (p.group) group.add(p.group); if (p.late) late.add(p.late); console.log(`[holo] ${n}: ${Math.round(performance.now() - t0)} ms`, JSON.stringify(p.stats ? p.stats() : {})); }
    catch (e) { console.error(`[holo] ${n} FAILED: ${e.message}`, e.stack); } }
  if (rig.late) rig.late.add(late);
  const PITCH0 = K.pitch ?? 0.42, DUTY0 = K.duty ?? 0.55, IDENT = new THREE.Matrix4(), S = { act: {} };
  const derive = st => { const lens = st.lens || { pos: HOLO.E, focal: HOLO.FL }, eng = rig.engine, wpx = (eng && eng.width) || 1920, lock = cl(st.lock || 0), ign = cl(st.ignition || 0), out = cl(st.out || 0);
    const fp = PLAN.holoPoint(HOLO.FACE[0], HOLO.FACE[1], 0), dz = Math.max(1, PLAN.toPyr(lens.pos)[2]), pixE = HOLO.W / wpx;
    Object.assign(S, st, { lens, lock, ignition: ign, out, off: PLAN.offAxis(lens.pos), dist: Math.hypot(lens.pos[0] - fp[0], lens.pos[1] - fp[1], lens.pos[2] - fp[2]), pix: dz * 36 / ((lens.focal || HOLO.FL) * wpx),
      pitch: PITCH0 * Math.pow(pixE / 3 / PITCH0, sm(lock)), duty: DUTY0 + (1 - DUTY0) * sm(lock), mean: clip.mean, show: ign > 0 && out < 1, act: {} }); return S; };
  // v11 holo5: THE BLUE IS A SPLIT SECOND (the owner, 1 Dec 11:40): the sculpted figure and its light fade over act/score.js BEAT.blue0 .. blue1 and are not drawn after (`holo.blue=1` keeps them)
  const blueOut = () => { const B = PLAN.SCORE.on && PLAN.SCORE.on.BEAT; return !B || K.blue || typeof S.h !== 'number' || typeof B.blue0 !== 'number' ? 0 : cl((S.h - B.blue0) / (B.blue1 - B.blue0)); };
  const push = () => { U.tHoloC.value = clip.texC; CITY_CLIP.tex.value = clip.texC; CITY_CLIP.on.value = K.cityClip === 0 ? 0 : 1; /* v11 holo6 */ U.uHoloHasD.value = clip.hasD ? 1 : 0; U.uHoloLens.value.set(...S.lens.pos); U.uHoloMean.value.copy(S.mean); U.uHoloIgn.value = S.ignition; U.uHoloLock.value = S.lock; U.uHoloOut.value = Math.max(S.out, blueOut()) /* v11 holo5: (the blue figure and its light fade within the lift; figure.js and light.js are the only readers of uHoloOut) */;
    U.uHoloTime.value = S.world !== undefined ? S.world / 24 : (S.t || 0) % 1000; U.uHoloFrame.value = S.frame || 0; U.uHoloPitch.value = S.pitch; U.uHoloDuty.value = S.duty; U.uHoloPix.value = S.pix; };
  const each = (fn, st) => { for (const n of ['act', 'mast', 'figure', 'light']) { const p = parts[n]; if (p && p[fn]) try { p[fn](st); } catch (e) { if (!p._said) { p._said = 1; console.error(`[holo] ${n}.${fn} FAILED: ${e.message}`, e.stack); } } } };
  const holo = { group, late, parts, U, clip, HOLO, plan: PLAN,
    prepare(t) { const n = ctx.stillAt ? ctx.stillAt(t) : t; return n === null || n === undefined ? null : clip.prepare(n); },
    update(state) { derive(state); push(); each('update', S);
      { /* v11 holobody3: NO BLUE STAGE (holo.noBlue, default on): the sculpted blue figure is never drawn in the act (its light goes with the board over BEAT.blue0 .. blue1 = 108 .. 110) */ const hide = (K.noBlue ?? 1) && !K.blue && typeof S.h === 'number' && !!(PLAN.SCORE.on && PLAN.SCORE.on.BEAT), p = parts.figure; for (const g of [p && p.group, p && p.late]) if (g) g.visible = !hide; }
      // (`act` may move the body as one thing: S.act.xf, a THREE.Matrix4 in O2 metres. With any lock it is the identity: the pyramid is the pyramid)
      const xf = S.act && S.act.xf; if (S.lock > 0 && xf && !xf.equals(IDENT) && !holo._xfSaid) { holo._xfSaid = 1; console.error('[holo] act: S.act.xf is not the identity while lock > 0: IGNORED (be back by BEAT.dock)'); }
      for (const n of ['figure', 'light']) { const p = parts[n]; for (const g of [p && p.group, p && p.late]) if (g) { g.matrixAutoUpdate = false; g.matrix.copy(S.lock > 0 || !xf ? IDENT : xf); g.matrixWorldNeedsUpdate = true; } }
      // (the mast is the city's: it stands whenever the colossus may be seen; ?k={"holo":{"mastAlways":1}} shows it in every frame of the flight, for the director's look)
      for (const n of ['figure', 'light', 'act']) { const p = parts[n], sh = S.show && !(n !== 'act' && blueOut() >= (n === 'light' ? 0.001 : 1)) /* v11 holo5: (light.js goes at once: its shade plane stood as a dark cloud over the head for three frames while its glow faded) */; if (p && p.group) p.group.visible = sh; if (p && p.late) p.late.visible = sh; }
      const mv = !!(K.mastAlways || state.mast !== false); if (parts.mast) { if (parts.mast.group) parts.mast.group.visible = mv; if (parts.mast.late) parts.mast.late.visible = mv; } },
    frame(state) { derive(state); push(); each('frame', S); },
    /** the clean pass's ray set-up in the picture plane's own metres (x along R, y up, z towards the viewer along N), for the lens as it stands */
    clean(state, aspect = 16 / 9) { const c0 = state.lens; if (!c0 || !clip.texC) return null; const lc = v => { const q = PLAN.toPyr([v[0] + HOLO.C[0], v[1] + HOLO.C[1], v[2] + HOLO.C[2]]); return q; }, c = { pos: PLAN.toPyr(c0.pos), look: PLAN.toPyr(c0.look || HOLO.C), focal: c0.focal };
      const look = c.look, f = [look[0] - c.pos[0], look[1] - c.pos[1], look[2] - c.pos[2]], fl = Math.hypot(...f), fw = f.map(x => x / fl);
      const r0 = [-fw[2], 0, fw[0]], rl = Math.hypot(r0[0], r0[2]) || 1, rt = [r0[0] / rl, 0, r0[2] / rl], up = [rt[1] * fw[2] - rt[2] * fw[1], rt[2] * fw[0] - rt[0] * fw[2], rt[0] * fw[1] - rt[1] * fw[0]], th = 18 / c.focal, tv = th / aspect;
      return { tex: clip.texC, k: 1, exact: false, c: c.pos, d0: [0, 1, 2].map(i => fw[i] - rt[i] * th - up[i] * tv), dx: rt.map(x => x * 2 * th), dy: up.map(x => x * 2 * tv), size: [HOLO.W, HOLO.H], px: clip.size }; },
    /** how much of the outside's haze is left between the lens and the body (the place multiplies its haze's level by it: the air in the cone's axis is clear) */
    air: lock => 1 - sm(cl(lock)),
    look(lookP, lock) { const w = sm(cl(lock) / 0.8); if (w <= 0) return; for (const k of ['distortion', 'ca', 'vignette', 'halation', 'streak']) if (typeof lookP[k] === 'number') lookP[k] *= 1 - w; },
    stats: () => ({ still: clip.still, strip: clip.hasD, parts: Object.fromEntries(Object.entries(parts).map(([n, p]) => [n, p.stats ? p.stats() : {}])) }) };
  // v11 holo integ: (THE SKY, src/open2/place.js as merged 1 Dec 03:25: rig.skyOpen = pageTime => 0 .. 1 opens the new night behind the picture (stars held, the haze thinner);
  //  rig.skyGold = pageTime => 0 .. 1 turns its air, cloud and stars gold for THE BURST. The place asks by page time; the colossus knows its own h: the last state's score
  //  answers (the bench sets exact functions of the page time below). `holo.noSky=1` leaves the sky alone.)
  const setSkyHC = hh => { const IN = K.skyIn ?? 0, k = hh !== null && hh >= 0 ? (IN > 0 ? sm(hh / IN) : 1) * (1 - sm((hh - 322) / 14)) : 0; holo.sky.tilt = k * (K.skyTilt ?? 16); holo.sky.roll = k * (K.skyRoll ?? ROLL_HC); holo.sky.turn = hh !== null && hh >= 0 ? k * (K.skyTurn ?? -160) : null;
      /* v11 holocut r2: THE NIGHT BEHIND THE HOLOGRAM: the thin high cloud of the deep sky (it is read in the sky's own turned directions and lay as a grey veil over the stars) down to `skyCirrus` (0.12) of itself, the stars, the galaxy band and the far spirals x `skyGain` (1.7), a glow at the horizon `skyGlow` (0.6); only while the hologram's clock runs */
      holo.sky.hc = k > 0 ? [1 + ((K.skyCirrus ?? 0.12) - 1) * k, 1 + ((K.skyGain ?? 2.0) - 1) * k, (K.skyGlow ?? 0.9) * k, 1 + ((K.skyBase ?? 0.55) - 1) * k /* (the air's own colour between the stars down to `skyBase`: indigo-black, not grey) */].concat([(K.skyBand ?? 2.2) * k], BAND_HC) /* v11 holocut r3: (the second band: its level, and the three rows that carry a world direction into the opening's own band) */ : null; };      // v11 holocut, r2, r3
  holo.sky = { open: 0, gold: 0 }; const upd0 = holo.update; holo.update = st => { upd0(st); const a = S.act || {}; /* v11 owner10 holosky: (the opened night is HALF OPEN (`skyPre` 0.5) until the pulse, FULL over h0 + 16 .. h0 + 38; the deep sky is TILTED DOWN by `skyTilt` degrees (34) while the hologram's clock runs, eased over h 0 .. 8 and 322 .. 336 as the turn is) */ { const hh = typeof st.h === 'number' ? st.h : null, PU = PULSE_HS(), pk = hh === null ? 1 : sm((hh - PU.h0 - 16) / 22), p0 = K.skyPre ?? 0.5; holo.sky.open = S.show ? (p0 + (1 - p0) * pk) * (hh === null ? 1 : sm(hh / 8) * (1 - sm((hh - 322) / 14))) /* (the night opens over h 0 .. 8 and shuts over 322 .. 336, with the turn and the tilt: no jump of the sky at the two cuts) */ : 0; holo.sky.tilt = S.show && hh !== null ? (K.skyTilt ?? 34) * sm(hh / 8) * (1 - sm((hh - 322) / 14)) : 0;
    /* v11 holocut: THE CUT IN: the turn, the tilt and the roll of the deep sky are WHOLE from the first frame of the hologram's clock (h 0: no ease over h 0 .. 8, in which the moon stood in its old place through the carriage's roof and the stars slid behind the billboard); `holo.skyIn` frames brings an ease back. They ease out over h 322 .. 336 as before. THE MOON: `skyTilt` 16 (was 34: its middle 24 degrees up, over the Halden wall), `skyTurn` -154, `skyRoll` degrees about the moon's own middle (its lit limb turned into the frame) */
    setSkyHC(hh); /* v11 holocut r3: (the same sum holo.syncAt makes) */ } holo.sky.gold = S.show ? Math.min(1, (a.burst || 0) * 1.0 + (a.energy || 0) * 0.12) : 0; };
  if (!K.noSky) { if (!rig.skyOpen) rig.skyOpen = () => holo.sky.open; if (!rig.skyGold) rig.skyGold = () => holo.sky.gold; if (!rig.skyTilt) rig.skyTilt = () => holo.sky.tilt || 0; /* v11 owner10 holosky */
    if (!rig.skyRoll) rig.skyRoll = () => holo.sky.roll || 0; if (!rig.skyHC) rig.skyHC = () => holo.sky.hc || null; /* v11 holocut r2 */ /* v11 holocut r3: NO STATE LEFT BEHIND. The farm renders the film in units with browsers used again. place.js's skyClock runs BEFORE the systems' update in every sub-frame of every shot, so the sky it set was the hologram's state of the sub-frame before: a browser that jumped from the middle of the hologram to another shot drew its first sub-frame there with this scene's sky and place. Now skyClock asks rig.holoIdle(page time) first (asBillboard / asBench give it the hologram's own h at that page time) and holo.syncAt(h) puts the sky's turn, tilt, roll and levels where h says: neutral, with the place's own lamps and panes, whenever the clock is not running. THE CLOUD DECK over the figure at `skyDeck` (0.3) of itself: it greyed the upper sky of the wide shot */
    { holo.syncAt = h => { if (h === null || h === undefined) { holo.sky.open = 0; holo.sky.gold = 0; holo.sky.tilt = 0; holo.sky.roll = 0; holo.sky.turn = null; holo.sky.hc = null; if (holo.place && holo.place.on) holo.placeAt(null); } else setSkyHC(h); };
      if ((K.skyTurn ?? -160) !== 0) { rig.skyTurn = t => (typeof holo.sky.turn === 'number' ? holo.sky.turn : (skyTurn0 ? skyTurn0(t) : 0)); rig.skyTurnHC = 1; }
      if (rig.skyUnder && !rig.skyUnderHC) { const su0 = rig.skyUnder; rig.skyUnderHC = 1; rig.skyUnder = t => { const u = su0(t); return u && u.deck === undefined ? { ...u, deck: K.skyDeck ?? 0.3 } : u; }; } } }
  /* v11 holo integ r2: THE PLACE WHILE THE COLOSSUS STANDS (the critics: orange discs low left in every frame = the apron's sodium lamps; a dark disc on the Halden wall in the
     bank = the Register's analytic moon shadow while the Register is not drawn; the wall and its west wing a matrix of dots; no depth by haze). While the hologram is on:
     the sodium glass and its light go to `placeSod` (0.04) and come back over the last 18 frames; the wall's lit panes go to `placeWin` (0.3) and come back over the bank's
     end; the Register's shadow is off unless the Register is drawn (rig.skyRegisters); the place's haze is thicker (`placeAir`, more in the bank: `bankAir`).
     `holo.noPlace=1` leaves the place as it is. Set from prepare / frame / update, so that the first sub-frame of a job has it too. */
  const PL = { on: 0, sod: 1, win: 1, air: 1 }; holo.place = PL; holo.placeAt = () => {}; holo.airAt = () => 1;
  if (!K.noPlace) { const la0 = rig.lightsAt, mixn = (a, b, u) => a + (b - a) * u; let found = null;
    if (la0) rig.lightsAt = f => { const T = la0(f); if (!PL.on) return T; return { ...T, windows: { ...T.windows, radiance: T.windows.radiance * PL.win }, apronMasts: (T.apronMasts || []).map(m => ({ ...m, cd: m.cd * PL.sod, glow: (m.glow || 0) * PL.sod })) }; };
    const find = () => { found = { sod: [], reg: [] }; const L = rig.apron && rig.apron.things && rig.apron.things.lamps; if (L) for (const n of ['lampSod', 'lampDim']) if (L[n] && L[n].color) found.sod.push([L[n].color, L[n].color.clone()]);
      /* (the orange discs are `metro`'s sodium work lamps: their glow cards are never smaller than a few pixels, so from 85 m up they are discs: found by leaving systems out) */
      if (rig.late) rig.late.traverse(o => { const u = o.name === 'open2-metro-glow-sodium' && o.material && o.material.uniforms && o.material.uniforms.uLateColor; if (u && u.value && u.value.clone) found.sod.push([u.value, u.value.clone()]); });
      if (rig.group) rig.group.traverse(o => { for (const m of [].concat(o.material || [])) { const u = m && m.uniforms && m.uniforms.uCityReg; if (u && !found.reg.some(r => r[0] === u)) found.reg.push([u, u.value.w]); } });
      console.log(`[holo] place: ${found.sod.length} sodium glass, ${found.reg.length} Register shadow`); };
    holo.placeAt = h => { if (!found) find(); const on = h !== null && h !== undefined ? 1 : 0; PL.on = on;
      PL.sod = on ? mixn(K.placeSod ?? 0.02, 1, sm((h - 318) / 18)) : 1; PL.win = on ? mixn(mixn(K.placeWin ?? 0.3, K.placeWinLit ?? 0.65, sm((h - PULSE_HS().h0 - 2) / 12)) /* v11 owner10 holosky: (the wall's panes come up to 0.65 as the front passes) */, 1, sm((h - 290) / 46)) : 1;
      PL.air = on ? 1 + mixn(K.placeAir ?? 0.4, K.placeAirLit ?? 0.1, sm((h - PULSE_HS().h0) / 24)) /* v11 owner10 holosky: (placeAir was 0.8 throughout, bankAir 2.0: dimmed, not fogged; the air clears behind the front) */ * (1 - sm((h - 316) / 20)) + (K.bankAir ?? 1.0) * sm((h - 244) / 22) * (1 - sm((h - 300) / 36)) : 1;
      /* v11 holocity5: THE SURGE PUTS THE PLACE OUT TOO (the director, 17:40): from the hologram's frame the burst's ring has crossed the place (h 229 .. 233) the Halden wall's panes go to holo.surgeWin (0.04), its sodium stays down and the bank's air glow does not come up, to the end of the hologram's clock (h 336); the window the arm points at is act/trail.js's own light. holo.noSurgePlace=1: the levels as holosky left them */
      if (on && !K.noSurgePlace) { const sg = sm((h - 229) / 4); PL.win = mixn(PL.win, K.surgeWin ?? 0.04, sg); PL.sod = mixn(PL.sod, K.placeSod ?? 0.02, sg); PL.air = mixn(PL.air, 1, sg); }
      for (const [m, c] of found.sod) m.copy(c).multiplyScalar(PL.sod); for (const [u, w] of found.reg) u.value.w = on && !rig.skyRegisters ? -1e4 : w; };
    holo.airAt = () => PL.air;
    const upd1 = holo.update, frm1 = holo.frame; holo.update = st => { holo.placeAt(st.out >= 1 || !(st.ignition > 0) ? null : st.h); upd1(st); }; holo.frame = st => { holo.placeAt(st.out >= 1 || !(st.ignition > 0) ? null : st.h); frm1(st); }; }
  LAST = holo; return holo; }
export const prepare = t => (LAST ? LAST.prepare(t) : null), update = state => { if (LAST) LAST.update(state); };

/** THE COLOSSUS IN createBillboard's SHAPE, for src/open2/introb/index.js. o = { K, clip (clipscreen.js SHARED), hOf: s -> h | null } */
export async function asBillboard(rig, o = {}) { const holo = await build({ rig, K: (o.K && o.K.holo) || {}, clip: o.clip || null }), hOf = o.hOf || (() => null);
  if (holo.syncAt) rig.holoIdle = t => { const ib = rig.introb; if (ib && ib.stateAt) holo.syncAt(hOf(ib.stateAt(t))); };      // v11 holocut r3: (the hologram's h at a page time, as introb/index.js counts it)
  const st = (cam, s) => { const h = hOf(s); return { h, t: s.u === null || s.u === undefined ? 0 : s.u / 24, frame: o.clip ? o.clip.still : 0, lens: cam, world: s.f, ignition: h === null ? 0 : PLAN.ignitionAt(h), lock: h === null ? 0 : PLAN.lockAt(h), out: h === null ? 1 : PLAN.outAt(h), mast: true }; };
  return { group: holo.group, holo, prepare: () => (o.clip ? holo.prepare(o.clip.still) : null), update(ts, ctx, cam, s) { holo.update(st(cam, s)); }, frame(t, cam, s) { holo.frame(st(cam, s)); },
    /** engine.look.clean for the frame, or null (h between BEAT.lock and BEAT.unlock) */
    clean(cam, s, aspect) { const h = hOf(s), k = h === null ? 0 : PLAN.cleanAt(h); return k > 0 ? { ...holo.clean({ lens: cam }, aspect), k } : null; },
    look(lookP, s) { const h = hOf(s); if (h !== null) holo.look(lookP, PLAN.lockAt(h)); }, air(s) { const h = hOf(s); return h === null ? 1 : holo.air(PLAN.lockAt(h)) * holo.airAt() /* v11 holo integ r2 */; }, stats: holo.stats }; }

/** THE COLOSSUS AS A SYSTEM OF THE PLACE, ON THE BENCH (src/open2/place.js builds it with ?bench=holo: plan.js BENCH). Its clock is the bench's own. */
// (the bench's numbers WITHOUT JSON, since the farm's --q takes letters, digits and _ . , = & % - only: `--q "bench=holo&holo.no=act,light&holo.noLock=1&holo.gain=6"`)
const queryK = () => { const o = {}; try { for (const [k, v] of new URLSearchParams(location.search)) if (k.startsWith('holo.')) o[k.slice(5)] = v !== '' && !isNaN(+v) ? +v : v; } catch (e) {} return o; };
export async function asBench(rig) { const B = PLAN.BENCH, K = { ...((rig.K && rig.K.holo) || {}), ...queryK() }, holo = await build({ rig, K, stillAt: t => (PLAN.inBench(t) ? PLAN.benchStill(PLAN.hOfPage(t)) : null) });
  if (holo.syncAt) rig.holoIdle = t => holo.syncAt(PLAN.inBench(t) ? Math.max(0, PLAN.hOfPage(t)) : null);      // v11 holocut r3
  const st = ts => { const on = PLAN.inBench(ts), h = on ? Math.max(0, PLAN.hOfPage(ts)) : null, lens = on ? PLAN.lensAt(h) : null;
    return on ? { h, t: ts, frame: holo.clip.still, lens, world: PLAN.benchWorld(h), ignition: PLAN.ignitionAt(h), lock: K.noLock ? 0 : PLAN.lockAt(h), out: PLAN.outAt(h), mast: true } : { h: null, t: ts, frame: 0, lens: null, ignition: 0, lock: 0, out: 1, mast: false }; };
  if (!K.noSky && PLAN.SCORE.on) { const sc = {}; rig.skyOpen = t => (PLAN.inBench(t) ? 1 : 0); rig.skyGold = t => { if (!PLAN.inBench(t)) return 0; PLAN.SCORE.on.scoreAt(Math.max(0, PLAN.hOfPage(t)), sc); return Math.min(1, sc.burst + sc.energy * 0.12); }; }      // v11 holo integ: (exact in the page's time)
  console.log(`[holo] BENCH: page ${B.a} .. ${B.b} (frames ${B.a * 24} .. ${B.b * 24 - 1}), h 0 .. ${B.frames}; eye point ${HOLO.E.map(x => x.toFixed(2))}, picture ${HOLO.W} x ${HOLO.H} m`);
  return { group: holo.group, holo, prepare: t => { holo.placeAt(PLAN.inBench(t) ? Math.max(0, PLAN.hOfPage(t)) : null); /* v11 holo integ r2 */ return holo.prepare(t); }, update(ts, ctx, cam) { holo.update(st(ts)); }, stateAt: st,
    frame(t, cam) { const s = st(t); holo.frame(s); const e = rig.engine, k = s.h === null || K.noClean ? 0 : PLAN.cleanAt(s.h); if (k > 0 && e && e.look) e.look.clean = { ...holo.clean(s, e.camera ? e.camera.aspect : 16 / 9), k }; },
    look(lookP, t) { const s = st(t); if (s.h !== null) holo.look(lookP, s.lock); }, air(t) { const s = st(t); return s.h === null ? 1 : holo.air(s.lock) * holo.airAt() /* v11 holo integ r2 */; }, stats: holo.stats }; }
