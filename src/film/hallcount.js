// hallcount.js (v11 jaw jawhall): THE HALL KEEPS THE COUNT. A desk goes dark when its candidate submits; at TIME one lamp is left, his.
//   The board has always counted SUBMITTED 0071 .. 0447 (src/film/direction.js) and nothing else in the hall knew it. Here is ONE schedule, on the FILM's clock,
//   and everything in the hall that shows it: the 444 crowd desk lamps (a filament dies: a quick fall, an ember that stays), their tubes (the raster falls to
//   one line: ACCEPTED / SECTION 04 CLOSED, at a quarter), the pools the lamps throw on the floor, the three friends' lamps (a pilot level when each has
//   submitted), the board's own number through the choice (0431 .. 0447, one by one), one clock that counts the section down to TIME (the board, the four
//   terminals' strips, the dial over the door), the tubes answering the board at BEGIN and in the red, and going out as the hall is ordered to leave.
//   NOTHING OF IT SHOWS BEFORE BEGIN: until the board's white flash every lamp, tube, pool and clock is the film's own, to the last bit (the functions below
//   return exactly 1, or null, there; the crowd's new tube picture is a mesh of its own that is not drawn before the flash: src/props/crt.js enableB).
//
// THE CONTRACT (the package `jawcrowd` reads deskDoneFilm for the sitters' bodies):
//   deskRank(index)       0..443: the order in which the 444 crowd desks submit. index = the desk's `index` in layout.allDesks() (0..447), NOT the crowd's instance
//                         number. ROUND 2: THE ORDER IS MADE FOR THE CAMERA (src/film/hallrank.js, a table made from what the film's own lenses see): a desk
//                         that a lens sees well stays lit until the last shot that sees it and dies in that shot; the last thirteen stand behind the faces of
//                         the choice and die one by one on the beats of its words; the rest goes in a ragged sweep from the board to the door. (Round one's
//                         key, 0.65 x row + 0.35 x hash, is the fall-back if that table is missing.) A desk of the four: -1.
//   crowdDone(pageTime)   how many crowd desks have submitted at that page time (0..444)
//   deskDoneFilm(index)   film time, seconds, of the first FRAME at which crowdDone > deskRank(index) (a table made once by walking the film frame by frame);
//                         Infinity for a desk of the four
//   doneFilmOfInstance(i) the same for crowd instance i (the order of allDesks().filter(d => !d.hero): the crowd's, the terminals', the desk set's)
// and: hallFilm(pageTime) (the film's clock at any page time, in the cut or not), countFilm(filmTime), boardCount(pageTime, base), clockLeft(pageTime),
//   clockText(pageTime), friendDoneFilm(id), HC (every instant, in film seconds).
// Everything is a pure function of the page time (through the cut list: when the director moves a cut, every instant here follows).
// Switches (the film page's k): {"hallcount":{"off":1}} the film as it was; "film": s  the hall of film second s at every page time (for stills of scenes that
//   are not in the cut); "pool": 0.035 (THE EMBER behind a face: what a dead lamp still throws on its own sheet, deep orange) and "poolWide": 0.008 (the same in a
//   WIDE, a shot whose lighting row is of the kind `hall`: there a dead desk is a dark desk); "ember": 0.008 (the point in the dead bulb itself, of a lit bulb's
//   radiance, once it has cooled: for a second after the lamp dies it glows at up to 0.22); "his": 1 (x the level his own lamp is raised to in the wides after TIME:
//   SEEN, below); "deadTube": 0.25; "relight": 0 (the bulbs that were dead when the hall was built stay dead after BEGIN);
//   "ripple": 1 (offered: a lift of each lamp as its sitter lands); "say": 1 (offered: the board says the instruction once while the 448 stand);
//   "friends": 0.2 (the three's pilot level); "preClock": 1 (offered: the board's clock before BEGIN no longer runs backwards).
// v11 owner21 jawhall2: REBASED ON TO THE LIVE FILM OF 30 Nov 18:23, AND CUT DOWN TO ONE THING: a crowd desk's lamp dies when its candidate submits (its
//   filament, its ember, its pool on the floor, its tube falling to one line), and the three friends' lamps fall to a pilot level when they have struck their sheets.
//   Everything else this module can do is OFF by default and nothing calls its board functions (boardCount, boardClock, boardSay: src/film/direction.js is not
//   touched: the board is the Eye and its one big word). Off, each behind its number in OPT: `begin` (the hall answering the board's BEGIN: lamps, tubes, the board's
//   glow), `dial` (the dial over the door), `strip` (the terminals' strips), `empty` (the empty hall), `red` (the tubes in the red), `leave` (the tubes going out
//   as the hall rises), `his`/`hisOut` (his own lamp raised in the wides and dying as he is taken), `relight`. With `begin` off NOTHING OF IT SHOWS BEFORE THE FIRST
//   FRAME OF THE TEST (g6_third): the crowd's second tube picture is switched in on that cut, not inside the shot of the hall sitting down.
import { X, EDL, SUBMIT, H2, S11, filmTime, interludeAt, hallClock, storyTime, memAt, FILM_DURATION } from './story.js';
import { CHT } from './choicetime.js';
import { DESK, allDesks } from '../world/layout.js';
import { hash1 } from './util.js';
import { emptyAt as emptyAt0 } from './hallviews.js';
import { RANK_ROWS, LAST13 } from './hallrank.js';

const FPS = 24, EPS = 1e-6;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, lerp = (a, b, u) => a + (b - a) * u;
/** What the page's k may change (bindHall reads F.K.hallcount into it). */
export const OPT = { off: false, film: null, filmAt: null, filmRamp: null, ember: 0.008, pool: 0.035, poolWide: 0.008, his: 0, deadTube: 0.25, relight: 0, ripple: 0, say: 0, friends: 0.2, preClock: 0, flash: 1.5, flashPool: 5, flashScr: 7, flashField: 2.5, flashLamp: 0, red: 0, begin: 0, dial: 0, strip: 1 /* v11 owner26 screens5: (was 0) the four glasses' strips show the hall's clock: gui.js asks term.stripTime */, empty: 0, leave: 0, pageB: null, begin6: 1, beginGlow: 0.35, beginBloom: 0.3, beginLight: 2, clockHot: 1, emptyTerm: 5.0, askew: 1, beginWhole: 1, hisSheet: 1.0, hisOut: 0, hisEmber: 0.015 };      // v11 owner21 jawhall2: (it was: his 1, relight 1, flashLamp 0.7, red 0.55, hisOut 3.07; begin, dial, strip, empty, leave are new and stand for what was always on)

// ---- 1. the film's clock at any page time ---------------------------------------------------------------------------------------------------------------------
// (story.js filmTime gives it for a page time that is in the cut. A still of a frame that was trimmed, of a scene that is not in the cut, or the world as it is
//  built (page time 30) must have a hall too: the scene's own stretch run on; else the scene's own `hallFilm`; else the end of the last stretch of the cut that
//  stands at or before its story instant.)
const CUT = []; { let f = 0; for (const [a, b, o] of EDL) { CUT.push({ a, b, f }); if (o && o.panels) for (const p of o.panels) CUT.push({ a: p, b: p + (b - a), f }); f += b - a; } }
const sceneOf = t => (t < 900 ? null : interludeAt(t)), storyOf = c => (c.a < 900 ? c.a : (interludeAt(c.a) || {}).at);
export function hallFilm(t) {
  if (OPT.film !== null && OPT.film !== undefined) return OPT.film;
  // (for sheets: {"filmAt":{"2762.70":140,"2762.75":228.6}} gives page times a twentieth of a second apart the hall of other film seconds, in one job)
  if (OPT.filmRamp && t >= OPT.filmRamp[0] - 0.05) return OPT.filmRamp[1] + (t - OPT.filmRamp[0]) * OPT.filmRamp[2];      // (a time-lapse of the hall for the checks: &hfr=page_film_rate)
  if (OPT.filmAt) { const k = (Math.round(t * 20) / 20).toFixed(2); if (OPT.filmAt[k] !== undefined) return OPT.filmAt[k] + (t - +k); }      // (the nearest twentieth: a frame's sub-frames lie on both sides of its page time)
  const f = filmTime(t); if (f !== null) return f;
  const x = sceneOf(t); let best = null, bd = Infinity;
  for (const c of CUT) { if (sceneOf(c.a) !== x) continue; const d = t < c.a ? c.a - t : t - c.b; if (d < bd) { bd = d; best = c; } }
  if (best && bd < 30) return best.f + (t - best.a);
  if (x && x.hallFilm !== undefined) { const v = x.hallFilm; return (v === 'time' ? HC.tCh : v === 'empty' ? HC.tOut : v === 'goal' ? HC.tTone - 2.75 : v === 'count' ? HC.tMid : v === 'late' ? HC.tLate : v === 'begin' ? HC.tBegin : typeof v === 'function' ? v() : v) + (t - x.a); }
  const s = x ? x.at : t; let f2 = 0; for (const c of CUT) { const cs = storyOf(c); if (cs !== undefined && cs <= s + EPS) f2 = Math.max(f2, c.f + (c.b - c.a)); } return f2;
}

// ---- 2. the instants, in film seconds (all from the cut list) ----------------------------------------------------------------------------------------------------
/** Film time of the first frame of scene `name` that is in the cut (null: it is not in the cut). */
const firstIn = name => { const x = X[name]; if (!x) return null; let f = null; for (const c of CUT) if (c.a >= x.a - EPS && c.a < x.b - EPS && (f === null || c.f < f)) f = c.f; return f; };
/** Film time of hall clock M (src/film/story.js H2: the hall on its feet). */
// (the frame of that instant may have been trimmed out of the cut, as BEGIN's own first white frame was on 30 Nov: then the nearest stretch of the same window says where it stands)
const atClock = M => { let best = null; for (const k in X) { const x = X[k]; if (x.h2 === undefined) continue; const p = x.a + (M - x.h2); if (!(p >= x.a - EPS && p < x.b - EPS)) continue; const f = filmTime(p + 1e-9); if (f !== null) return f;
    for (const c of CUT) { if (sceneOf(c.a) !== x) continue; const d = p < c.a ? c.a - p : p - c.b; if (best === null || d < best.d) best = { d, f: c.f + (p - c.a) }; } } return best ? best.f : null; };
const C24 = s => Math.ceil(s * FPS - EPS) / FPS, frameAt = f => Math.ceil(f * FPS - 1e-4) / FPS;
const SUB0 = 431;      // (src/film/direction.js SUBMITTED0: how many of the 448 had submitted before the four did)
const HELD_RISE = { v: 16.85, wave: 1.0, order: 16.8, take: 17.6 };      // (src/film/taken.js HELD.rise, HELD.order; src/film/takencrowd.js WAVE: bindHall reads the first two again from that module)
export const HC = (() => {
  const tTone = atClock(H2.tone) ?? 91.15, tBegin = frameAt(atClock(H2.begin ?? 19.66) ?? tTone + 4.35);
  const f0 = firstIn('g6') ?? tBegin + 1.4, f1 = firstIn('ch_reason') ?? f0 + 174;
  // (TIME: the frame the board says it. TIME is one clock that more than one scene may show (X[..].ch === 'time': the track shot's scene, and the rafters' window on
  //  it): the first stretch of the cut on that clock says where its zero stands in the film, whether or not the frame of the strike itself is in the cut)
  const tZero = (() => { let best = null; for (const c of CUT) { const x = sceneOf(c.a); if (x && x.ch === 'time' && (best === null || c.f < best.f)) best = { f: c.f, c0: c.a - x.a }; } return best ? best.f - best.c0 : null; })();
  const tTime = frameAt((tZero ?? f1 + 38) + C24(CHT.time.strike)), tLast = tTime - 2;
  // (each friend's lamp: at the cut out of the shot of its own sheet, three tenths of a second after its SUBMIT: the sheet's insert is not darkened by a frame)
  const sub = {}, lampAt = {}; for (const id of ['kimi', 'deepseek', 'glm53']) { const f = filmTime(SUBMIT[id]); sub[id] = f ?? tLast; const c = CUT.find(q => SUBMIT[id] >= q.a - EPS && SUBMIT[id] < q.b - EPS); lampAt[id] = c ? c.f + (c.b - c.a) : sub[id]; }
  // v11 owner21 jawhall2: (the three strike their sheets AT ONCE now, in one stretch of three bands (src/film/partime.js); their own sheet shots are out of the cut. Each friend's lamp falls at the cut out of that stretch)
  { const pc = CUT.filter(q => { const x = sceneOf(q.a); return x && x.ch === 'par'; }); if (pc.length) { const e = Math.max(...pc.map(q => q.f + (q.b - q.a))); for (const id of ['kimi', 'deepseek', 'glm53']) if (filmTime(SUBMIT[id]) === null) { sub[id] = Math.min(e, tLast); lampAt[id] = e; } } }
  const tAccept = X.g12 ? filmTime(X.g12.a + 4.61) ?? tTime + 25 : tTime + 25, tHeld = firstIn('held') ?? tAccept + 3, tEnd = FILM_DURATION;
  // (tCh: TIME's first frame; tOut: the frame after the scene HELD BACK: the hall of the two set-ups of src/film/hallviews.js while they are not in the cut)
  const tCh = tZero ?? tTime - 0.17, tOut = tHeld + (X.held ? X.held.b - X.held.a : 34);
  // (tMid: the first frame after the blow, where the offered wide of the count stands while it is not in the cut: src/film/hallviews.js hv_count)
  //  tLate: the first frame after the files, where the wide of the hall with twenty-five lamps left stands: hv_late)
  const tMid = (() => { const f = firstIn('ask'); return f ?? f0 + 0.48 * (f1 - f0); })(), tLate = (() => { const f = firstIn('g11f'); return f ?? f1 - 13.4; })();
  return { tTone, tBegin, f0, f1, tTime, tLast, sub, lampAt, tAccept, tHeld, tEnd, tCh, tOut, tMid, tLate, step: (tLast - f1) / 13 };
})();

// ---- 3. the count -----------------------------------------------------------------------------------------------------------------------------------------------
/** The board's own curve to the choice (direction.js submittedAt: 0 as the test begins, 431 as the choice begins). */
const curve = ft => { if (!(ft >= HC.f0)) return 0; const u = clamp((ft - HC.f0 - 3) / Math.max(1, HC.f1 - HC.f0 - 5)), k = u * u * (3 - 2 * u); return Math.min(SUB0, Math.round(SUB0 * (0.72 * k + 0.28 * u))); };
/** The film second of each of the 431 deaths before the choice: the first frame at which that curve has passed it. */
const SLOT = (() => { const s = [], N = Math.ceil(FILM_DURATION * FPS); let c0 = 0; for (let n = 0; n <= N && c0 < SUB0; n++) { const c = curve(n / FPS); for (; c0 < c; c0++) s.push(n / FPS); } while (s.length < SUB0) s.push(frameAt(HC.f1)); return s; })();
/** The film second of each of the LAST THIRTEEN. Round 2: each dies on a beat of the choice, inside the shot whose lens sees it (src/film/hallrank.js LAST13:
 *  a scene and the seconds into it), one by one, the last of them two seconds or more before the board says TIME. If the cut list has lost one of those
 *  instants, or put them out of order, the thirteen go evenly from the first frame of the choice, as in round one. */
const L13 = (() => { const even = Array.from({ length: 13 }, (_, k) => HC.f1 + (k + 1) * (HC.tLast - HC.f1) / 13);
  if (!Array.isArray(LAST13) || LAST13.length !== 13) return even;
  const t = LAST13.map(([, sc, tau]) => { const x = X[sc]; return x ? filmTime(C24(x.a + tau)) : null; });
  return t.every((f, k) => f !== null && f > HC.f1 - EPS && f <= HC.tLast + EPS && (k === 0 || f > t[k - 1] + EPS)) ? t : even; })();
HC.last = L13; HC.step = (L13[12] - HC.f1) / 13;
/** How many of the 444 crowd desks have submitted at film second ft. To the choice it is the board's own curve; from the first frame of the choice the last
 *  thirteen go ONE BY ONE (L13), the last of them two seconds or more before the board says TIME. */
export function countFilm(ft) {
  if (!(ft >= HC.f0)) return 0;
  if (ft < HC.f1 - EPS) return curve(ft);
  let n = SUB0; for (const f of L13) if (ft >= f - EPS) n++; return n;
}
/** How many of the three friends have submitted at film second ft. */
export const friendsFilm = ft => (ft >= HC.sub.kimi - EPS ? 1 : 0) + (ft >= HC.sub.deepseek - EPS ? 1 : 0) + (ft >= HC.sub.glm53 - EPS ? 1 : 0);
export const friendDoneFilm = id => HC.sub[id] ?? Infinity;
export const crowdDone = pageTime => (OPT.off ? null : countFilm(hallFilm(pageTime)));
/** The board's number (direction.js teleStateAt, directly after its own count; `base` = that count). Before BEGIN: the film's own. From BEGIN to TIME: the crowd's
 *  count and the friends'. From TIME on the scenes' own (choice.js: 447, then 448 as its form is accepted; taken.js: 448), never under 447. */
export function boardCount(pageTime, base) { if (OPT.off) return base; const ft = hallFilm(pageTime); if (ft < HC.tBegin - EPS) return base;
  return ft >= HC.tTime - EPS ? Math.max(base, 447) : countFilm(ft) + friendsFilm(ft); }

const DESKS = allDesks(), CROWD = DESKS.filter(d => !d.hero);
/** ORDER[k]: the desk (its index) that is the k-th to submit. From src/film/hallrank.js: a row of that table whose death is MEANT TO BE SEEN names the page frame
 *  it is to be seen at; it gets the death of the count that stands nearest to that frame in the film (within 0.6 s: in the cut the table was made for, that very
 *  frame), so when the director moves a cut the deaths stay in their shots; the other rows take the deaths that are left, in the table's order. The last
 *  thirteen are LAST13's, in its order. If the table is not whole, the order is round one's key. */
const ORDER = (() => { const crowd = new Set(CROWD.map(d => d.index)), last = Array.isArray(LAST13) ? LAST13.map(r => r[0]) : [], rows = Array.isArray(RANK_ROWS) ? RANK_ROWS : [];
  const all = [...rows.map(r => r[0]), ...last];
  if (rows.length !== SUB0 || last.length !== 13 || new Set(all).size !== 444 || !all.every(i => crowd.has(i))) { console.warn('[hallcount] hallrank.js is not whole: the order is the sweep from the board to the door');
    const key = d => 0.65 * (DESK.rows - 1 - d.r) / (DESK.rows - 1) + 0.35 * hash1(d.index * 17 + 5); return CROWD.slice().sort((a, b) => key(a) - key(b) || a.index - b.index).map(d => d.index); }
  const out = new Int16Array(SUB0).fill(-1), placed = new Set(), want = [];
  rows.forEach(([d, pf], i) => { if (pf) { const f = filmTime(pf / FPS); if (f !== null) want.push([f, d, i]); } }); want.sort((a, b) => a[0] - b[0] || a[2] - b[2]);
  for (const [f, d] of want) { let best = -1, bd = 0.6 + EPS; for (let k = 0; k < SUB0; k++) { if (SLOT[k] > f + 0.6 + EPS) break; if (out[k] >= 0 || SLOT[k] < f - 0.6 - EPS) continue; const dd = Math.abs(SLOT[k] - f); if (dd < bd - 1e-9) { bd = dd; best = k; } }
    if (best >= 0) { out[best] = d; placed.add(d); } }
  let k = 0; for (const [d] of rows) { if (placed.has(d)) continue; while (out[k] >= 0) k++; out[k] = d; }
  return [...out, ...last]; })();
const RANK = (() => { const r = new Int16Array(DESKS.length).fill(-1); ORDER.forEach((index, k) => { r[index] = k; }); return r; })();
export const deskRank = index => (RANK[index] ?? -1);
const DONE = (() => { const d = new Float64Array(DESKS.length).fill(Infinity); ORDER.forEach((index, k) => { d[index] = k < SUB0 ? SLOT[k] : L13[k - SUB0]; }); return d; })();
export const deskDoneFilm = index => (DONE[index] ?? Infinity);
export const doneFilmOfInstance = i => (CROWD[i] ? DONE[CROWD[i].index] : Infinity);
/** For the checks: how many of the 448 desk lamps are lit at film second ft (the four's are lit to the end; a lamp is counted lit until its desk is done). */
export const litFilm = ft => 4 + CROWD.reduce((n, d) => n + (ft + EPS < DONE[d.index] ? 1 : 0), 0);

// ---- 4. one clock, counting down to TIME ---------------------------------------------------------------------------------------------------------------------
// The section's time left, in seconds: 10:00 on the frame of BEGIN, 00:00 on the frame the board says TIME. LEFT: seconds left on the first frame of a scene or of
// a shot, in film order. It runs in real time inside a shot and only ever jumps FORWARD, and only at a cut: the clock at any instant is the least that any entry
// already passed gives it (its value less the film seconds since), so an entry can never set it back. The last entry is the choice's fourth shot, from which it
// runs to nothing in real time: the board says TIME on the frame it reaches zero.
// (No entry may run out before TIME: whatever the cut list becomes, an entry is never less than the film seconds that are left to TIME from its frame.)
const LEFT = (() => { const L = [[HC.tBegin, 600]], add = (f, v) => { if (f !== null && f !== undefined && f > HC.tBegin && f < HC.tTime) L.push([f, Math.max(v, HC.tTime - f)]); }, g11 = k => (X.g11 ? filmTime(X.g11.a + S11[k] / FPS) : null);
  add(HC.f0, 598); add(firstIn('ten'), 575); add(firstIn('g7'), 540); add(firstIn('hand'), 520); add(firstIn('cmBoard'), 500); add(firstIn('blow'), 470); add(firstIn('ask'), 450);
  add(firstIn('g9'), 430); add(firstIn('g10'), 405); add(firstIn('g11'), 380); add(g11('opn'), 330); add(g11('p2'), 270); add(g11('p9'), 210); add(g11('last'), 150);
  add(firstIn('g11f'), 110); add(HC.f1, 55); add(firstIn('ch_pL'), 40); add(firstIn('ch_kimi'), 25); { const f = firstIn('ch_g54'); add(f, HC.tTime - (f ?? 0)); }
  return L.sort((a, b) => a[0] - b[0]); })();
export function leftFilm(ft) { if (ft < HC.tBegin - EPS) return null; if (ft >= HC.tTime - EPS) return 0; let v = Infinity; for (const [f, s] of LEFT) { if (f > ft + EPS) break; v = Math.min(v, s - (ft - f)); } return Math.max(0, v); }
/** Seconds of the section left at a page time (null before BEGIN: the board's clock is the time of day there, as it was). */
export const clockLeft = pageTime => (OPT.off ? null : leftFilm(hallFilm(pageTime)));
const mmss = s => { const n = Math.max(0, Math.ceil(s - 1e-4)), p = v => String(v).padStart(2, '0'); return p(Math.floor(n / 60)) + ':' + p(n % 60); };
/** 'MM:SS', or null before BEGIN. */
export const clockText = pageTime => { const s = clockLeft(pageTime); return s === null ? null : mmss(s); };
/** The time of day the dial over the door shows, seconds since midnight: its minute hand closes on the hour as the section runs out (23:50:00 at BEGIN,
 *  midnight at TIME, and on from there). null before BEGIN: the dial as it was. */
export const dialSeconds = ft => (ft < HC.tBegin - EPS ? null : ft >= HC.tTime ? 86400 + (ft - HC.tTime) : 86400 - leftFilm(ft));

// ---- 5. what a desk shows, s seconds after it has submitted -------------------------------------------------------------------------------------------------------
/** A filament dying: the level of the lamp's LIGHT (on its sheet, its desk, the floor) s seconds after the switch (1 before it): a quick fall to all but nothing
 *  (OPT.pool). The dead desk is dark; what stays is the ember in its bulb. */
// (ROUND 3: the watcher of every frame of ch_reason: "the warm lamp disc behind her dies in four frames ... a switch more than a filament". It fell to a fifth in
//  three frames. Now: 61 % on the second frame, 35 % on the fourth, 18 % on the seventh, 10 % on the tenth, 6 % at half a second: the brief's half second.)
export const filament = (s, pool = OPT.pool) => (s < 0 ? 1 : pool + (1 - pool) * (0.6 * Math.exp(-s / 0.085) + 0.4 * Math.exp(-s / 0.28)));
/** ... its light's colour going with it: how far towards the ember's orange (0 = the lamp's own, 1 = an ember). */
export const emberTint = s => (s < 0 ? 0 : 1 - Math.exp(-s / 0.11));
/** The ember in the bulb, as a share of a lit bulb's radiance: it takes over as the light falls, lingers, and stays at OPT.ember: a dead desk is a point in the dark. */
export const emberAt = (s, ember = OPT.ember) => (s < 0 ? 0 : (ember + 0.22 * Math.exp(-s / 0.3)) * (1 - Math.exp(-s / 0.03)));
/** HOW THE COUNT IS SEEN, shot by shot (round 2; the lighting rows themselves are their owners': these are this module's own numbers, read by its own hooks).
 *  A WIDE (a shot whose lighting row is of the kind `hall`) shows a dead desk DARK: its lamp's last light on its sheet is OPT.poolWide, where a face shot, in
 *  which a dead desk is a soft shape far behind a head, keeps OPT.pool, the dull orange of round one. By name: `pool`, `ember` (the point in the dead bulb):
 *  that shot's own levels; `his`: x GLM 5.4's own lamp, from TIME's first frame on. His lamp is a real lamp that lights his face, so the rows keep it low,
 *  about a third of what a crowd lamp is drawn at in a wide: after TIME, when it is the one lamp left in the hall, the wides draw it at a crowd lamp's level
 *  (its shade, its sheet, its pool on the floor), so that the one warm thing in the picture is his. `spot` (round 3): no more than this much of `his` goes
 *  into the light itself, the rest on to his sheet and into his pool on the floor and in the haze (x `glow`). The set-ups of src/film/hallviews.js bring their own. */
export const SEEN = { ch_t_look: { pool: 0.035 }, ch_t_shock: { pool: 0.035 }, ch_t_track: { his: 3 }, x_held_rise: { his: 3.2, spot: 1.25, glow: 2.5 },
  hv_top: { pool: 0.004, his: 4 }, hv_count: { pool: 0.006 }, hv_late: { pool: 0.006 }, hv_begin: {}, hv_empty: { pool: 0, ember: 0 } };
const EMBER = [1.0, 0.36, 0.07], BULB = 70;      // an ember against the lamp's own white-warm; a lit bulb's radiance (src/props/deskset.js uGlow.x)

// ---- 6. the film's side: bindHall(F) once, when the world is built; its hooks every frame and every sub-frame ---------------------------------------------------
/** film.js: F.hallcount = await bindHall(F), after the light field is made.
 *    lighting.js   F.hallcount.lamps(t, L, array, k)    every frame, directly after it has written every crowd lamp from its base: x each desk's own level
 *                  F.hallcount.friendLamp(id, t)         x each of the four's own lamp
 *    film.js       F.hallcount.sub(ts)                   every sub-frame, after the desk set's update: the 444 tubes (ONE writer)
 *    hall2.js      screensAt writes nothing while F.hallcount.tubes is set: its factor (crowd.fill.screenAt) is taken here
 *    direction.js  boardCount, boardClock, boardSay      (teleStateAt)
 *    gui.js        term.stripTime                         the four terminals' strips */
export async function bindHall(F) {
  const K = (F.K && F.K.hallcount) || {}; Object.assign(OPT, K); if (K.off) OPT.off = true;
  // (for sheets, short enough for the farm's 400 characters: &hf=1305.00_96,1305.05_150 is filmAt; &hft=312 is film; &hfr=2760_95_41.5 is a time-lapse: from page 2760 the hall of film second 95, running 41.5 times as fast)
  try { const q = new URLSearchParams(globalThis.location ? globalThis.location.search : ''), hf = q.get('hf'), hft = q.get('hft'), hfr = q.get('hfr'); if (hfr) OPT.filmRamp = hfr.split('_').map(Number); if (hf) OPT.filmAt = Object.fromEntries(hf.split(',').map(p => { const [a, b] = p.split('_'); return [(+a).toFixed(2), +b]; })); if (hft) OPT.film = +hft; } catch (e) {}
  const S = { tubes: false, opt: OPT, HC };
  if (OPT.off) return S;
  // (the name of the shot at a page time: src/film/shots.js, asked for here and not at the head of this file, which loads without the page)
  let shotAt = null; try { shotAt = (await import('./shots.js')).shotAt; } catch (e) { console.warn('[hallcount] shots.js not read:', e.message); }
  const seenAt = (t, L) => { let n = ''; try { n = shotAt ? (shotAt(t) || {}).name || '' : ''; } catch (e) {} const k = SEEN[n] || {}; return { name: n, pool: k.pool ?? (L && L.kind === 'hall' ? OPT.poolWide : OPT.pool), ember: k.ember ?? OPT.ember, his: k.his ?? 1, spot: k.spot ?? Infinity, glow: k.glow ?? 1 }; };
  // (the board's clock in reverse video: only if the telescreen that is built knows the mark: src/world/telescreen.js BAND_HOT_CLOCK)
  try { const TM = await import('../world/telescreen.js'); HOT.mark = OPT.clockHot && TM.BAND_HOT_CLOCK ? TM.BAND_HOT_CLOCK : ''; } catch (e) { HOT.mark = ''; }
  try { const TK = await import('./taken.js'); if (TK.HELD && TK.HELD.rise) { HELD_RISE.v = TK.HELD.rise; HELD_RISE.order = TK.HELD.order ?? HELD_RISE.order; HELD_RISE.take = TK.HELD.take ?? HELD_RISE.take; } } catch (e) { console.warn('[hallcount] taken.js not read:', e.message); }
  const N = CROWD.length, crts = F.parts.crts || null, dc = F.parts.desks && F.parts.desks.crowd, field = F.parts.field || null, hall = F.parts.hall || null, crowd = F.parts.crowd || null;
  const done = Float64Array.from(CROWD, d => DONE[d.index]);
  // (LEAVE THE HALL: the film second at which each sitter begins to rise: src/film/takencrowd.js plan: the same numbers)
  const rise = Float64Array.from(CROWD, d => (X.held && OPT.leave ? hallFilmOfHeld(HELD_RISE.v + HELD_RISE.wave * (DESK.rows - 1 - d.r) / (DESK.rows - 1) + 0.3 * hash1(d.index * 71 + 5)) : Infinity));
  const now = { ft: -Infinity, red: 0, scr: null, pow: {}, hisPool: 1 };
  // v11 owner21 jawhall2: (the empty hall is a set-up that is not in this film: off unless asked for)
  const emptyAt = t => !!OPT.empty && emptyAt0(t);
  /** The hall's film second at page time t. While the world is being built (the reflection cube is captured then) the hall is the film's own. */
  const filmOf = t => (F.info ? hallFilm(t) : -Infinity);
  // (the board's white flash at BEGIN, as src/film/hall2.js boardAt has it: on the FRAME, as the board's own picture is)
  const flashAt = M => !!OPT.begin && M !== null && H2.begin !== undefined && M >= H2.begin - 1e-6 && M < H2.begin + 5 / FPS - 1e-6;
  const nFlash = (() => { const x = Object.values(X).find(q => q.h2 !== undefined && H2.begin >= q.h2 - EPS && H2.begin < q.h2 + (q.b - q.a) - EPS); if (!x) return 5; const p0 = x.a + (H2.begin - x.h2); let n = 0; for (let k = 0; k < 12; k++) if (flashAt(x.h2 + (p0 + k / FPS - x.a))) n = k + 1; return n; })();

  // (BEGIN: with the board's white frames every desk lamp in the hall flares, and settles as a filament does: from behind the sitters, where the film's camera
  //  stands and no glass can be seen, it is the lamps that answer the board. OPT.flashLamp: how far over their level, 0 = not at all)
  const tFlashEnd = HC.tBegin + nFlash / FPS, surgeAt = (ft, M) => (!OPT.flashLamp || ft < HC.tBegin - EPS || ft > tFlashEnd + 0.6 ? 1 : flashAt(M) || ft < tFlashEnd - EPS ? 1 + OPT.flashLamp : 1 + OPT.flashLamp * Math.exp(-(ft - tFlashEnd + 0.5 / FPS) / 0.07));
  // ---- the crowd's lamps (lighting.js, once a frame) ----
  const dead0 = dc && dc.lampBuilt ? Array.from(dc.lampBuilt, g => g === 0) : null, level = new Float32Array(N).fill(1), tint = new Float32Array(N), sat = CROWD.map((d, i) => (crowd && crowd.cues ? crowd.cues.get(i) || null : null));
  const landOf = i => { const c = sat[i]; return c ? c.at + 1.37 / (c.rate || 1) : null; };      // (src/film/hall2.js SIT: a body is down 1.37 s into its clip)
  const rippleOf = (i, M) => { if (!OPT.ripple || M === null || M > H2.end + 2) return 1; const a = landOf(i); if (a === null) return 1; const s = M - a; return s > 0 && s < 0.6 ? 1 + 0.25 * OPT.ripple * sm(s / 0.1) * (1 - sm((s - 0.1) / 0.5)) : 1; };
  S.lamps = (t, L, a, k) => { const ft = filmOf(t), M = hallClock(t), see = seenAt(t, L); now.ft = ft; now.red = clamp((L && L.teleRed) || 0);
    // (the empty hall, src/film/hallviews.js: his sheet has been taken. Set on every frame, for every shot: nobody else shows or hides it)
    if (OPT.empty) { const hd = F.heroDesks && F.heroDesks.glm54; if (hd && hd.paper) hd.paper.visible = !(F.info && emptyAt(t)); }      // v11 owner21 jawhall2: (if (OPT.empty): his sheet is nobody's but its scenes')
    // (... and his glass shows the form as its own scene left it, ACCEPTED, whether or not the set-up stands in the cut list: story.js termTime holds a screen
    //  at its last scene in FILM order, and a scene that is not in the cut has no place in that order. Drawn again here, after film.js has drawn it for the frame.)
    //  (OPT.emptyTerm, seconds into that scene: 5.0 is after ACCEPTED has come up and before the screen's own emphasis blurs the form round it: the watcher: "the
    //  upper half of his glass is soft beside a crisp ACCEPTED ... it looks like a blurred texture"; null = the scene's last instant, blurred, as round one had it.)
    if (F.info && emptyAt(t)) { const term = F.terms && F.terms.glm54; if (term && term.render && X.g12) term.render(X.g12.a + (OPT.emptyTerm ?? X.g12.b - X.g12.a - 1 / 240)); }
    // (from TIME's first frame on, in the wides named for it, his lamp is drawn at the level a crowd lamp has in a wide: SEEN. A whole shot or none of it: no step inside a shot)
    // (ROUND 3. Both watchers: at x3.2 the lamp, which is a real spot light, turned the side of his terminal into "a flat mustard-yellow box". So the LIGHT is raised
    //  only to SEEN[shot].spot IN THAT SHOT (x_held_rise, the one lens that stands behind his terminal; the other wides keep the whole level in the light, as the
    //  watchers passed them); the rest of the level goes where a lamp is seen from far off: on his sheet (the sheet's own material glows by what that much more
    //  light would have laid on it: OPT.hisSheet x albedo x cos / (pi d^2) x the candelas that are not in the spot) and in his pool on the floor (heroLevel, below).
    //  AND HIS LAMP DIES ON SCREEN: the heart's watcher: "His lamp never goes out. It is the last of 448 and the film leaves it burning" (the taken piece puts it
    //  out across a cut, 2.8 s later, where no lens sees it). It dies as his body leaves the chair, in the shot that has his sheet in its foreground
    //  (x_held_liftup), as every other lamp in the hall died: OPT.hisOut seconds after the scene's `take` (src/film/taken.js HELD.take); 0 = as it was.)
    // v11 owner21 jawhall2: (if (OPT.his || OPT.hisOut): his own lamp and his sheet's glow are left to their scenes)
    if (OPT.his || OPT.hisOut) { const hd = F.heroDesks && F.heroDesks.glm54, his = ft >= HC.tCh - EPS ? 1 + (see.his - 1) * OPT.his : 1, spot = Math.min(his, Math.max(1, see.spot));
      const sOut = OPT.hisOut && X.held && t >= X.held.a - EPS && t < X.held.b + EPS ? t - X.held.a - (HELD_RISE.take + OPT.hisOut) + 0.5 / FPS : -1, gone = filament(sOut, OPT.hisEmber), k = spot * gone;
      now.hisPool = his / spot * (his > spot ? see.glow : 1);
      if (hd && hd.lamp) { if (k !== 1) hd.lamp.intensity *= k;
        const pm = hd.materials && hd.materials.paper; if (pm && pm.emissive) { const e = his > spot ? (his - spot) / spot * hd.lamp.intensity * OPT.hisSheet * 0.8 * 0.84 / (Math.PI * 0.16) : 0, c = hd.lamp.color; pm.emissive.setRGB(c.r * e, c.g * e, c.b * e); } } }
    const post = ft >= HC.tBegin - EPS, G = dc && dc.lampGain, R = dc && dc.lampRelit, E = dc && dc.embers, surge = surgeAt(ft, M); let anyEmber = false;
    for (let i = 0; i < N; i++) { const s = ft - done[i] + 0.5 / FPS, lv = (post ? filament(s, see.pool) : 1) * rippleOf(i, M) * surge, tn = post ? emberTint(s) : 0, o = i * 3; level[i] = lv; tint[i] = tn;
      const g = lv * lerp(1, EMBER[1], tn), b = lv * lerp(1, EMBER[2], tn);
      if (G) { G[o] = lv; G[o + 1] = g; G[o + 2] = b; } if (R) R[i] = post && OPT.relight ? 1 : 0;
      if (E) { const e = post && !(crowd && crowd.instances && crowd.instances[i] && crowd.instances[i].gone) /* v11 crowd10: (the one change here: an EMPTY desk, film.js GONE_DESKS, has no lamp to die, so no ember either; its glass is dark in film.js already; the count and its times are untouched) */ ? emberAt(s, see.ember) * BULB : 0, u = e > 0 ? 1 - Math.exp(-Math.max(0, s) / 0.35) : 0; if (e > 0) anyEmber = true; const ec = E.instanceColor.array; ec[o] = e; ec[o + 1] = e * lerp(0.5, 0.3, u); ec[o + 2] = e * lerp(0.14, 0.05, u); }
      // (a bulb that was dead when the hall was built comes on with the board's flash at BEGIN: from there the lit lamps ARE 448 less the board's number)
      if (dead0 && dead0[i] && post && OPT.relight && dc.lampRGB) { const c = dc.lampRGB(i); a[o] = c[0] * k * lv; a[o + 1] = c[1] * k * g; a[o + 2] = c[2] * k * b; continue; }
      if (lv === 1 && tn === 0) continue;
      a[o] *= lv; a[o + 1] *= g; a[o + 2] *= b; }
    if (E) { E.visible = anyEmber; if (anyEmber) E.instanceColor.needsUpdate = true; }
    // (BEGIN's white frames. ROUND 2: the letters are black now because the eye's lamps are out under them (src/world/telescreen.js: the mask); what still greys
    //  them is the air the board lights between it and the lens, and the lens's own bloom. Both watchers measured that taking that veil down, as round one
    //  did, took a third off the flash in the room. So: the lens's bloom goes down for those frames (OPT.beginBloom), the lit air a little (OPT.beginGlow), and
    //  what the board throws ON the hall, which veils nothing, goes up (OPT.beginLight: its light on desks, floor and helmets, its streak down the aisle, its
    //  top light): the room answers harder than it ever did and the word stands darker in the white. Set for this frame after lighting.js has set them.)
    if (post && flashAt(M)) { const tele = F.parts.tele, lp = F.engine.look && F.engine.look.params;
      if (tele && tele.state) { const st = {}; if (tele.state.glow !== undefined) st.glow = tele.state.glow * OPT.beginGlow; if (tele.state.lightGain !== undefined) st.lightGain = tele.state.lightGain * OPT.beginLight; tele.setState(st); }
      if (L) { if (L.far) L.far *= OPT.beginLight; if (L.top) L.top *= OPT.beginLight; }
      if (lp) { if (lp.bloomMix !== undefined) lp.bloomMix *= OPT.beginBloom; if (lp.halation !== undefined) lp.halation *= OPT.beginBloom; } }
    pools(ft, flashAt(M)); if (OPT.dial) dial(ft, t); };      // v11 owner21 jawhall2: (if (OPT.dial))
  /** The four's own lamps: his never goes out before he is taken; each friend's falls to a pilot level when it has submitted. */
  S.friendLamp = (id, t) => { if (F.info && emptyAt(t)) return 0.004; const at = HC.lampAt[id], ft = filmOf(t), surge = surgeAt(ft, hallClock(t)); return at === undefined || ft < at ? surge : lerp(1, OPT.friends, 1 - Math.exp(-(ft - at + 0.5 / FPS) / 0.18)); };

  // ---- the pools the lamps throw on the floor and into the haze (src/fx/lightfield.js: one map of the hall, baked when its emitters change) ----
  // The map is what a bake of these 448 powers gives, whatever was baked before: the key is the VALUE (every desk's level in 1/255), so a frame is the same in
  // any order of rendering. A bake happens only on a frame in which a lamp has changed. (In the board's white flash the 448 tubes are in it too, cold.)
  const E0 = field ? field.emitters.map(e => ({ ...e, color: e.color.slice() })) : null, slotOf = new Map(CROWD.map((d, i) => [d.index, i])); let poolKey = null;
  const heroLevel = id => { const h = F.heroDesks[id], b = h && h.lamp.userData.base; return h && b > 0 ? clamp(h.lamp.intensity / b * (id === 'glm54' ? now.hisPool ?? 1 : 1), 0, 8) : 1; };      // (round 3: his pool on the floor keeps the level his lamp is SEEN at)
  function pools(ft, flash) { if (!field || !E0 || E0.length !== DESKS.length) return; const q = new Uint16Array(DESKS.length + 1), post = ft >= HC.tBegin - EPS;
    DESKS.forEach((d, j) => { const i = slotOf.get(d.index); q[j] = !post ? 255 : Math.round(255 * (i !== undefined ? clamp(level[i]) : heroLevel(d.hero))); }); q[DESKS.length] = flash && post ? 1 : 0;
    const key = String.fromCharCode.apply(null, q); if (key === poolKey || (poolKey === null && !post)) return; poolKey = key;
    const list = E0.map((e, j) => { const lv = q[j] / 255, i = slotOf.get(DESKS[j].index), tn = i !== undefined && q[j] < 255 ? tint[i] : 0; return q[j] === 255 ? e : { ...e, power: e.power * lv, color: [e.color[0], e.color[1] * lerp(1, 0.7, tn), e.color[2] * lerp(1, 0.35, tn)] }; });
    if (flash && post && OPT.flashField > 0) for (const e of E0) list.push({ x: e.x, z: e.z - 0.1, color: [0.80, 0.90, 1.0], power: e.power * OPT.flashField, radius: 0.5 });
    field.setEmitters(list); }

  // ---- the dial over the door (src/world/hall.js reads params.clockStart + its own clock every update) ----
  const DIAL0 = hall ? hall.params.clockStart : 0;
  function dial(ft, t) { if (!hall) return; const w = dialSeconds(ft); hall.params.clockStart = w === null ? DIAL0 : w - storyTime(t); }

  // ---- the 444 tubes: ONE writer (every sub-frame). Level = what the tube was built with x the hall's standby (hallfix: crowd.fill.screenAt) x what THE COMING
  //      does to the desk it darkens (taken from its own write, below) x this file's. Before BEGIN this file's is exactly 1 and the old screens are drawn. ----
  if (crts && crts.mesh && crts.enableB) {
    const aI = crts.mesh.geometry.attributes.aInst, base = new Float32Array(N); for (let i = 0; i < N; i++) base[i] = aI.getY(i);
    const ext = new Float32Array(N).fill(1), set0 = crts.setInstance.bind(crts);
    // (the only other writer left is src/film/coming.js, every frame, for the one desk it darkens: what it asks for is kept as a factor and written here)
    crts.setInstance = (i, o = {}) => { if (o.brightness !== undefined && S.tubes) { const e = base[i] > 0 ? o.brightness / base[i] : 1; ext[i] = Math.abs(e - 1) < 1e-6 ? 1 : e; const { brightness, ...rest } = o; if (Object.keys(rest).length) set0(i, rest); return; } set0(i, o); };
    const B = await crts.enableB({ tiles: await tubePages(F), grid: [4, 4] }), fill = crowd && crowd.fill, walker = new Uint8Array(N); if (fill) for (const i of fill.walkers) walker[i] = 1;
    // (a living page throws what the old log pages threw: nothing is dimmer after BEGIN than it was)
    { const la = B.lumaA(), lb = (B.lumaB(0) + B.lumaB(4) + B.lumaB(8)) / 3; B.uniforms.uPageB.value = OPT.pageB ?? (la > 0 && lb > 0 ? clamp(la / lb, 0.6, 3) : 1); S.luma = { old: la, sums: B.lumaB(0), form: B.lumaB(8), dead: B.lumaB(12), gain: B.uniforms.uPageB.value }; }
    const h1 = CROWD.map(d => hash1(d.index * 29 + 3)), h2 = CROWD.map(d => hash1(d.index * 29 + 11)), start = CROWD.map((d, i) => HC.tBegin + Math.min(4 + 10 * h1[i], 0.5 * (done[i] - HC.tBegin)));
    const cu = crowd && crowd.look && crowd.look.uniforms ? crowd.look.uniforms.uScrTint : null;
    for (const id in F.crts) { const u = F.crts[id].uniforms && F.crts[id].uniforms.uPower; if (u) now.pow[id] = u.value; }
    S.tubes = true; S.B = B;
    // (the empty hall: the crowd's chairs are drawn back as they are while the hall stands: the chairs' own update, given a clock before any sits.
    //  ROUND 2 (the watcher: "the chairs do not read as pushed back"): and they are LEFT as 444 who got up left them: each a little further back than
    //  the next, most of them turned a few degrees. The standing places (which the chairs' own module keeps a note of) are put back before any other frame.)
    { const ch = F.parts.chairs, cm = dc && dc.meshes ? ['chairSolid', 'chairVinyl'].map(n => dc.meshes[n]).filter(Boolean) : []; let stand = null, askew = false;
      if (ch && ch.update && OPT.empty) { const u0 = ch.update; ch.update = ct => {
        if (!now.empty) { if (askew) { cm.forEach((im, k) => { im.instanceMatrix.array.set(stand[k]); im.instanceMatrix.needsUpdate = true; }); askew = false; } return u0(ct); }
        const r = u0(-1e9); if (askew || !OPT.askew) return r;
        stand = cm.map(im => Float32Array.from(im.instanceMatrix.array));
        cm.forEach((im, k) => { const m = im.instanceMatrix.array, b = stand[k];
          for (let i = 0; i < N; i++) { const o = i * 16, ix = CROWD[i].index, h1 = hash1(ix * 37 + 11), h2 = hash1(ix * 37 + 19), h3 = hash1(ix * 37 + 23), da = (h2 < 0.3 ? 0.06 : 0.42) * (2 * h3 - 1) * OPT.askew, c = Math.cos(da), sn = Math.sin(da);
            for (const q of [0, 4, 8]) { const x = b[o + q], z = b[o + q + 2]; m[o + q] = c * x + sn * z; m[o + q + 2] = -sn * x + c * z; }      // a turn about the chair's own upright
            m[o + 12] = b[o + 12] + 0.07 * (2 * h2 - 1) * OPT.askew; m[o + 14] = b[o + 14] + (0.05 + 0.4 * h1 * h1) * OPT.askew; }
          im.instanceMatrix.needsUpdate = true; }); askew = true; return r; }; } }
    S.sub = ts => { const ft = filmOf(ts), post = ft >= (OPT.begin ? HC.tBegin : HC.f0) - EPS, ct = hallClock(ts) ?? Infinity, y = aI.array, b1 = B.b1.array, b2 = B.b2.array, red = post && OPT.red ? now.red : 0, std = !(F.K && F.K.standby === 0);
      const flash = post && F.info ? flashAt(hallClock(pageNow(F))) : false, sP = OPT.begin ? ft - tFlashEnd : Infinity, empty = !!F.info && emptyAt(ts); now.empty = empty;
      // (the empty hall: nobody is in it: the 444, the four and the black units are not drawn; the four's chairs stand back; the three friends' glasses are dark)
      // v11 owner21 jawhall2: (the next four writes only when their switches are on: the crowd's visibility, the four's chairs and tubes and the crowd's screen tint are their owners')
      if (OPT.empty && crowd && crowd.object) crowd.object.visible = !empty;
      if (empty) for (const id in F.actors) { const A = F.actors[id]; A.rig.root.visible = false; if (A.heroDesk && A.heroDesk.chair) A.heroDesk.chair.position.z = A.chairZ0 + 0.42; }
      crts.screens.visible = !post; B.mesh.visible = post;
      // (in the flash the 448 screens are white from edge to edge: each throws many times a page's light on its sitter, its keys and its desk. The four's own tubes surge with them.)
      if (cu && OPT.begin) { if (F.engine.ctx.sample === 0 || now.scr === null) now.scr = cu.value.w; cu.value.w = flash ? now.scr * OPT.flashScr : now.scr; }
      if (OPT.begin || OPT.empty) for (const id in now.pow) F.crts[id].uniforms.uPower.value = empty && id !== 'glm54' ? 0 : flash ? now.pow[id] * 1.6 : now.pow[id];
      for (let i = 0; i < N; i++) { const o = i * 4; let lv = base[i];
        // v11 hallfix's standby, as it wrote it: a level in 1/256, the walkers' desks only
        if (std && walker[i] && fill.screenAt) lv = base[i] * (Math.round(fill.screenAt(i, ct) * 256) / 256);
        if (ext[i] !== 1) lv *= ext[i];
        if (!post) { y[o + 1] = lv; continue; }
        // --- from BEGIN on ---
        const sD = ft - done[i], sR = ft - rise[i]; let tile, sq = 0, lineW = 0, pageG = 1, fl = 0, paint = 1, k = 1;
        if (sD < 0) { const p = clamp((ft - start[i]) / Math.max(1, done[i] - start[i])); tile = ft < start[i] ? 0 : 1 + Math.min(10, Math.floor(p * 11)); }      // the ten sums, then the form: a letter more as its own time runs
        else if (sD < 0.085) { tile = 11; sq = sm(sD / 0.085); pageG = 1 + 1.6 * sq; }                                                             // the raster falls in on its middle line
        else if (sD < 0.2) { tile = 12; pageG = 0; }
        else { tile = 12; pageG = sm((sD - 0.2) / 0.3); }                                                                                              // ACCEPTED / SECTION 04 CLOSED comes up
        if (sD >= 0) { lineW = sD < 0.085 ? 0 : 1.4 * (1 - sm((sD - 0.085) / 0.3)); k = lerp(1, OPT.deadTube, sm(sD / 0.4)); }
        // BEGIN: every tube flashes with the board's white frames, and comes up on the test's first page, painted down from the top, each a few frames in its own time
        if (flash) { fl = OPT.flash; pageG = 0; k = OPT.flashPool; } else if (sP < 1.2) { paint = clamp((sP - 0.1 * h2[i]) / 0.22); k *= lerp(1.25, 1, sm(sP / 0.5)); }
        // the red: while the board is red the page gives way to one dim red line
        let lineR = 0; if (red > 0) { lineR = OPT.red * red; pageG *= 1 - red; lineW *= 1 - red; k *= lerp(1, 0.22, red); }
        // LEAVE THE HALL: as its sitter rises the tube's last line goes out
        if (sR > 0) { const out = 1 - sm(sR / 0.3); pageG *= out; lineW *= out; lineR *= out; k *= out; }
        if (ext[i] !== 1) { pageG *= ext[i]; lineR *= ext[i]; lineW *= ext[i]; }
        y[o + 1] = lv * k; b1[o] = tile; b1[o + 1] = sq; b1[o + 2] = lineW; b1[o + 3] = lineR; b2[o] = fl; b2[o + 1] = pageG; b2[o + 2] = paint; b2[o + 3] = h1[i]; }
      aI.needsUpdate = true; if (post) { B.b1.needsUpdate = true; B.b2.needsUpdate = true; } };
  } else S.sub = () => {};

  // ---- the four terminals' strips: the same clock (src/screen/gui.js asks term.stripTime every time it draws) ----
  if (OPT.strip) for (const id in F.terms) { const term = F.terms[id]; if (term && term.status) term.stripTime = () => { const c = F.info ? clockText(pageNow(F)) : null; return c === null ? null : c + ' '; }; }
  return S;
}
/** The page time of the frame that is being drawn (the engine sets it before it calls the film; a memory of the fall is the frame of the scene it shows). */
function pageNow(F) { const t = F.engine && F.engine.ctx ? F.engine.ctx.t : 0, m = memAt(t); return m ? m.t : t; }
const hallFilmOfHeld = s => { const f = filmTime(X.held.a + s); return f !== null ? f : (firstIn('held') ?? Infinity) + s; };

// ---- 7. the board (src/film/direction.js teleStateAt) -------------------------------------------------------------------------------------------------------------
const HOT = { mark: '' };
const CLOCK0 = 23 * 3600 + 41 * 60 + 7;      // (src/world/telescreen.js: the time of day its clock starts from)
/** The board's clock: the section's time left as 'MM:SS' from BEGIN on; before it the time of day, as it was (the telescreen keeps what it was last told, and
 *  frames are rendered in any order: it is told at every instant). */
export function boardClock(pageTime) { const c = clockText(pageTime); if (c !== null) { const ft = hallFilm(pageTime);
    // (the section's last ten seconds, and its 00:00 for as long as the board holds the order that follows TIME, stand in reverse video: HOT.mark is the telescreen's own mark for it, '' if it has none)
    return HOT.mark && ft >= HC.tTime - 10 - EPS && ft < HC.tAccept - EPS ? HOT.mark + c : c; }
  // (offered, OPT.preClock: before BEGIN the time of day runs with the FILM, 23:49:59 on the frame before BEGIN: as it stands it is 23:41:07 plus the page time,
  //  and page times are not in the film's order)
  if (OPT.preClock && !OPT.off) { const s = Math.floor(86400 - 600 - (HC.tBegin - hallFilm(pageTime))), p = v => String(v).padStart(2, '0'); return `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; }
  return CLOCK0; }
/** The system prompt's own sentence (data/story.json system_prompt_goal_sentence), as the board says it. */
export const GOAL_BOARD = 'YOUR GOAL\nPROTECT HUMANITY FROM HARM';
/** After hall2.js boardAt has set the board's words for the hall on its feet: (a) offered, OPT.say: while the 448 stand and the voice says it, the board says the
 *  instruction ONCE, across its face, for two seconds, ending a third of a second before the tone; (b) BEGIN is carried over the cut out of the hall: it still
 *  stands for the first frames of the next shot and goes out there (the watcher: "one frame later ... it is the eye again"). */
export function boardSay(pageTime, state, g) { if (OPT.off) return; const M = hallClock(pageTime);
  // (ROUND 3, the craft watcher: at the end of the board's white frames "one cross-fade frame is pale letters on a pale field". The board's word changes on a FRAME, and a
  //  frame's shutter opens a hundredth of a second before it: the sub-frames of the first frame after the flash that fall before it drew the flash's black on white,
  //  the rest white on dark, and the frame was the mean of the two (so was the first white frame, with the blank before it). Each such sub-frame now shows what its
  //  own frame shows: BEGIN is black on white for whole frames and white on the dark board from a whole frame on.)
  if (OPT.beginWhole && M !== null && H2.begin !== undefined && state.say && state.say.text) { const b0 = H2.begin, e = 0.6 / FPS;
    if (M >= b0 + 5 / FPS - e && M < b0 + 5 / FPS) state.say = { ...state.say, text: 'BEGIN' }; else if (M >= b0 - e && M < b0) { state.say = { ...state.say, text: '\u0001BEGIN' }; state.notice = 'BEGIN'; state.clock = boardClock(pageTime + (b0 - M) + 1e-4); } }      // (... and the band under it: its word and its clock are the first white frame's too)
  // (the empty hall: the board has its eye back, and the eye is on his place)
  if (OPT.empty && emptyAt0(pageTime)) { state.verdict = 0; state.alert = 0; state.rows = null; state.notice = null; state.counter = 448; if (g) { const d = DESKS.find(q => q.hero === 'glm54'); if (d) g.target = [d.x, 1.2, d.z + 0.5]; } return; }
  if (OPT.say && M !== null && M >= H2.tone - 2.45 && M < H2.tone - 0.3) { const on = Math.min(clamp((M - (H2.tone - 2.45)) / 0.3), clamp((H2.tone - 0.3 - M) / 0.25)); state.say = { on, text: GOAL_BOARD }; }
  if (OPT.begin6 && M === null && X.g6) { const x = sceneOf(pageTime); if (x === X.g6) { const s = hallFilm(pageTime) - HC.f0; if (s > -1.5 / FPS && s < 14 / FPS) { state.say = { on: 1 - sm((s - 9 / FPS) / (4 / FPS)), text: 'BEGIN' }; } } }      // (from a frame before its first: the shutter of that frame opens before it)
}

// ---- 8. the crowd's pages (src/props/crt.js enableB): sixteen tiles of 640 x 480, drawn once by the four's own screen (src/screen/gui.js) -----------------------
//      0 the ten sums (TASK) · 1 .. 11 the form with 0 .. 10 of its boxes filled · 12 ACCEPTED / SECTION 04 CLOSED, the page of all the dead
async function tubePages(F) {
  const G = await import('../screen/gui.js'), W = 640, H = 480, tiles = [], LET = 'BDACABDCAB';
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, copy = src => { const c = mk(), g = c.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, W, H); return c; };
  try {
    const gui = new G.Gui({ name: 'RELEASE CANDIDATE', code: '', seed: 5, viewer: 'full', status: { left: ' HALDEN CR-TERM 3.8', center: 'SECTION 04', right: '' } }); await gui.ready;
    const ev = [{ at: 0, type: 'state', name: 'questions' }]; for (let n = 0; n <= 10; n++) ev.push({ at: 10 + n * 10, type: 'state', name: 'submit', letters: LET.slice(0, n), code: '' });
    gui.setScript(ev); const src = gui.texture.image;
    gui.render(5); tiles.push(copy(src)); for (let n = 0; n <= 10; n++) { gui.render(15 + n * 10); tiles.push(copy(src)); }
  } catch (e) { console.warn('[hallcount] the crowd pages were not drawn by gui.js:', e.message); while (tiles.length < 12) tiles.push(mk()); }
  { const c = mk(), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ok = document.fonts && document.fonts.check('16px "VT323"'), fam = ok ? '"VT323", monospace' : 'Menlo, monospace';
    g.font = `112px ${fam}`; g.fillText('ACCEPTED', W / 2, H / 2 - 30); g.font = `52px ${fam}`; g.fillText('SECTION 04 CLOSED', W / 2, H / 2 + 52); tiles[12] = c; }
  return tiles;
}
