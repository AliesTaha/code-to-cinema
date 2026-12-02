// probe_v11.js: what the PICTURE of v11 does and when, read off the running film by another way than the cue sheet's, for tools/sound/check_v11.py.
//
//   node tools/sound/cue_page.mjs <root> --serve /tools/sound/probe_v11.js=tools/sound/probe_v11.js --js "import('/tools/sound/probe_v11.js').then(m => m.probe())"
//   -> { duration, fps, edl, rows: [{ kind, t (film s), frame, page, what, how, ... }], notes, ms }
//   (tools/sound/build_v11.sh does this in a page load of its own, after the mix is written: a probe that fails or is slow never holds up the sound.)
//
// src/film/cues.js places a cue from the scene's own LIST of beats (the files' events, the screen's clickTimes(), a scene's cue list, the crowd's cues). This module does
// not read those lists. It asks the film what it DRAWS, instant by instant, and notes when that changes:
//   stamp, page, red, line    the incident files: files.stateAt(F.filesTime(t)): the page index changes; `impact` turns true (the frame the stamp lands: a page that comes
//                             up with its stamp already standing on it has none); `flash` turns true; the count of lines goes up
//   click                     the screen's pointer: gui.pointerAt(t).down goes from false to true (every screen)
//   screen                    the screen's state: gui.stateAt(t).state / .dialog changes (the red boxes; ACCEPTED)
//   foot                      a footfall: both feet of every figure as the film poses it (a place's own pose(); in the hall directionAt and the actor's update), at
//                             160 Hz: the foot is down when ankle AND toe joint have come within 6 mm of the lowest each reaches in the next 0.2 s (that lowest within 2 cm of where the foot stands in the scene), having been 3 cm
//                             higher (another threshold, another rate and another code than cues.js's reader)
//   knock                     the fist on the arm: the scene's own contact report (bs.contacts(t)): the first instant the gap is within 1 mm of its least
//   palms, shove              es.check(t): both palms within 2 mm of its chest; the instant its hips leave where they stood (it is pushed)
//   eyes                      the eyes go out: the first instant from which its eyes stay shut or dark to the end, from the scene's own direction
//   fallspeed                 how fast its hips fall, every quarter second (for the wind)
//   tone, board               the hall clock reaches story.js H2.tone; the board's notice changes after it
//   chair                     the crowd's chairs as the film moves them (chairs.update(hall clock); pull[i]): for the 12 desks nearest the lens of each window, the instant
//                             the chair has come in 5 mm
//   order                     the board's big text comes up (teleStateAt)
//   blow                      the blow on the helmet (lab/v11/touch): its head is struck: at rest, and a 1/120 s later moving at 0.25 m/s or more (its Head bone)
// Round two (lab/v11/sound2; the block near the end of probe()):
//   fileopen                  the incident file is opening (files.stateAt(...).kind is 'open')
//   land, swat                the fly comes to rest on its head (cs.flyAt against the Head bone); its hand stops on its helmet (its wrist)
//   rattle                    a body that shakes where it stands (its hips: the bottom of each bob)
//   handon, keyblow, slide    its wrist comes down by the mouse, or holds against its head; its fingertip stops on the key that shuts the file; the pointer travels
//   count, held               its visor counts its own sheet (story.js wordsAt)
//   neck                      another candidate's head turns (the facing of its Head bone)
//   halt                      it is no longer dragged along the gangway (its hips stop)
//   and: a footfall in the hall is looked for wherever a figure's ankle MOVES (no longer where its direction says it walks: the proctor at TIME says so nowhere);
//   the board's big words changing while it stands is an `order` row too; the fall's speed is the median of each quarter second (the fall's clock steps at its cuts).
// Round three (lab/v11/sound3; the block near the end of probe()):
//   helmetdown, hipdown       a body thrown down in the hall: its head, its hips, falling at 2 m/s or more, are stopped by the floor
//   stopped, struck           the gangway: she is stopped (her chest); a black unit's head is struck (a hand in its visor)
//   stepback, lastfoot        his foot leaves the deck (an ankle 2 mm over where it stood, rising); his other foot has left it (for information)
//   kicked, bodydown          a black unit is kicked off (its hips, her foot at its chest); her body comes down on the grating (her chest)
//   buzz, buzzend, callend    the telephone on the glass (files.stateAt(...).pic: another picture on every frame; the call has ended)
//   and: feet. In a place a foot is read within half a metre of where the figure's ankle is when it is upright (the median), not of where it first stood (she first
//   stands on stairs); a foot on stairs is one that comes to rest; in the hall a footfall is also looked for where a figure STANDS and an ankle of it moves; the
//   instant its hips leave where they stood is a `shove` only if hands rested on its chest before (else `goes`, for information: nobody pushes it now).
// A state that changes is found by stepping at 1/60 s and then halving the step down to 1/960 s. Film time is worked out here from story.js EDL alone.
// Nothing is written; the film is left posed at the last instant asked.
export async function probe() {
  await window.__film.ready; const F = window.film, S = await import('/src/film/story.js'), D = await import('/src/film/direction.js'), SH = await import('/src/film/shots.js');
  const FPS = S.FPS || 24, rows = [], notes = [], r4 = x => Math.round(x * 1e4) / 1e4, t00 = performance.now(), took = {};
  // the cut list, laid out here (not story.js filmTime)
  const ST = []; { let f = 0; for (const [a, b, o] of S.EDL) { ST.push({ a, b, f, slow: (o && o.slow) || null }); f += b - a; } }      // (sound3, 1 Dec: a slowed stretch keeps its { slow } record)
  const total = ST.reduce((s, q) => s + q.b - q.a, 0), ft = t => { for (const s of ST) if (t >= s.a - 1e-9 && t < s.b - 1e-9) return s.f + (t - s.a);
    // (sound3, 1 Dec: an instant of the SCENE's own clock that the film shows through a slowed stretch (story.js SLOWS: the fight's throw, the opening flight of intro B,
    //  whose stretches have page times of their own, 3460 ..) is in the film where that stretch shows it: as story.js filmTime has it. Before this such an instant had no place.)
    for (const s of ST) if (s.slow) { const q = s.slow.src, len = (s.b - s.a) * s.slow.rate; if (t >= q - 1e-9 && t < q + len - 1e-9) return s.f + (t - q) / s.slow.rate; }
    return null; };
  const add = (kind, page, what, extra = {}) => { const t = ft(page); if (t === null) return; rows.push({ kind, t: r4(t), frame: Math.floor(t * FPS + 1e-6), page: r4(page), what, ...extra }); };
  const X = S.X || {}, XV = Object.values(X), inFilm = x => ST.some(s => s.a < x.b - 1e-9 && s.b > x.a + 1e-9), pieces = x => ST.filter(s => s.a < x.b - 1e-9 && s.b > x.a + 1e-9).map(s => [Math.max(s.a, x.a), Math.min(s.b, x.b)]);
  const sceneAt = t => (t < 900 ? null : XV.find(q => t >= q.a - 1e-9 && t < q.b - 1e-9) || null);
  const tryIt = async (name, fn) => { const t0 = performance.now(); try { await fn(); } catch (e) { notes.push(`${name}: could not be read (${e.message})`); } took[name] = Math.round(performance.now() - t0); console.log('[probe]', name, took[name], 'ms'); };
  /** Every instant in [a, b) at which f(t) (a string, or null = not there) changes: [{ t, from, to }], found at 1/60 s and narrowed to 1/960 s. */
  const changes = (f, a, b, step = 1 / 60) => { const out = []; let t0 = a, v0 = f(a), guard = 0;
    for (let t = a + step; t < b + step - 1e-9; t += step) { const tt = Math.min(t, b - 1e-6), v = f(tt);
      if (v !== v0) { let lo = t0, hi = tt; while (hi - lo > 1 / 960) { const mid = (lo + hi) / 2, vm = f(mid); if (vm === v0) lo = mid; else hi = mid; } const vh = f(hi); out.push({ t: hi, from: v0, to: vh });
        // (more than one change inside one step: go on from the instant just found)
        if (vh !== v && guard++ < 100000) { t0 = hi; v0 = vh; t = hi; continue; } }
      v0 = v; t0 = tt; }
    return out; };

  // ---- the screens: the pointer's button and what is on the glass ---------------------------------------------------------------------------------------------
  await tryIt('screens', () => { for (const id in F.terms || {}) { const g = F.terms[id]; if (!g || typeof g.pointerAt !== 'function' || typeof g.stateAt !== 'function') continue; const who = id === 'glm54' ? 'hero' : id;
      // (a screen runs only where its own clock is the page's)
      const own = t => (typeof S.termTime === 'function' ? Math.abs(S.termTime(id, t) - t) < 1e-6 : true);
      for (const s of ST) { if (!own(s.a + 1e-4) && !own((s.a + s.b) / 2) && !own(s.b - 1e-3)) continue;
        for (const c of changes(t => (own(t) ? (g.pointerAt(t).down ? 'down' : 'up') : null), s.a, s.b)) if (c.from === 'up' && c.to === 'down') add('click', c.t, `${who}'s pointer: the button is down`, { who, how: 'gui.pointerAt(t).down' });
        for (const c of changes(t => { if (!own(t)) return null; const st = g.stateAt(t); return String(st.dialog || st.state); }, s.a, s.b)) if (c.from !== null && c.to !== null) add('screen', c.t, `${who}'s screen: ${c.from} -> ${c.to}`, { who, to: c.to, from: c.from, how: 'gui.stateAt(t)' }); } } });

  // ---- the incident files: what is on the glass ---------------------------------------------------------------------------------------------------------------
  await tryIt('files', () => { if (!F.files || typeof F.filesTime !== 'function') return;
    const st = t => { const tf = F.filesTime(t); if (tf === null || tf === undefined || tf < 0) return null; return F.files.stateAt(tf); };
    for (const s of ST) { const x = sceneAt(s.a); if (!x || !x.live || x.who !== 'glm54') continue; if (st(s.b - 1e-3) === null && st((s.a + s.b) / 2) === null) continue;
      const key = t => { const q = st(t); return q === null ? null : [q.index, q.impact ? 1 : 0, q.flash ? 1 : 0, q.lines || 0, q.kind].join('|'); };
      for (const c of changes(key, s.a, s.b, 1 / 96)) { if (c.to === null) continue; const [i1, s1, f1, l1, k1] = c.to.split('|'), o = c.from === null ? null : c.from.split('|'), n = +i1;
        // (round two: before its first page the file is seen to OPEN: files.stateAt gives kind 'open' and no page)
        if ((!o || o[0] !== i1) && n < 0) add('fileopen', c.t, 'the files: the file is opening (no page yet)', { how: "files.stateAt(F.filesTime(t)).kind is 'open'" });
        else if (!o || o[0] !== i1) add('page', c.t, `the files: page ${n + 1} is up`, { n, how: 'files.stateAt(F.filesTime(t)).index' });
        if (s1 === '1' && (!o || o[1] !== '1' || o[0] !== i1)) add('stamp', c.t, `the files: the stamp lands on page ${n + 1}${k1 === 'last' ? ' (DECLINED)' : ''}`, { n, heavy: k1 === 'last', how: 'files.stateAt(F.filesTime(t)).impact' });
        if (f1 === '1' && (!o || o[2] !== '1' || o[0] !== i1)) add('red', c.t, `the files: page ${n + 1} is red`, { n, how: 'files.stateAt(F.filesTime(t)).flash' });
        for (let k = (o && o[0] === i1 ? +o[3] : 0); k < +l1; k++) add('line', c.t, `the files: line ${k + 1} of the last page is up`, { n: k, how: 'files.stateAt(F.filesTime(t)).lines' }); } } });

  // ---- feet ---------------------------------------------------------------------------------------------------------------------------------------------------
  const BONES = [['L', 'LeftFoot', 'LeftToeBase'], ['R', 'RightFoot', 'RightToeBase']], FD = 1 / 160, LIFTP = 0.02;      // (round three: LIFTP, how far an ankle must have been over where it comes down: 2 cm; it was 3)
  /** The level a foot stands at, [ankle y, toe y]: the 5th percentile of each over all the samples given (arrays of [ankle y, toe y] | null), or null. */
  const floorOf = Ps => { const a = [], b = []; for (const P of Ps) for (const p of P) if (p) { a.push(p[0]); b.push(p[1]); } if (a.length < 8) return null; a.sort((p, q) => p - q); b.sort((p, q) => p - q); return [a[Math.floor(0.05 * a.length)], b[Math.floor(0.05 * b.length)]]; };
  /** (round two) The level a foot stands at where the figure is UPRIGHT over it: [ankle y, toe y], the 5th percentile of each over the samples ([ankle y, toe y, hips y])
   *  in which the hips are at least nine tenths as far over the ankle as they get (the 95th percentile of that distance). A figure that kneels, lies or falls is not
   *  standing: the lowest 5 % of ALL samples took the candidate's kneel on the gangway (its ankle 5 cm under where it stands) for the floor, as the cue's reader
   *  did, and both missed its six footfalls there (the independent check of 30 Nov). The cue's reader now asks another question (where is the ankle while the
   *  toe joint is on the floor). null if the figure is never upright. */
  const floorUp = Ps => { const all = []; for (const P of Ps) for (const p of P) if (p && typeof p[2] === 'number') all.push(p); if (all.length < 8) return null;
    const h = all.map(p => p[2] - p[0]).sort((p, q) => p - q), top = h[Math.floor(0.95 * (h.length - 1))]; if (!(top > 0.3)) return null; const up = all.filter(p => p[2] - p[0] >= 0.9 * top); return up.length < 8 ? null : floorOf([up]); };
  /** Footfalls of one foot from samples [[ankle y, toe y] | null]: the instant both are within 6 mm of the lowest each reaches in the next 0.2 s, after the ankle was 3 cm over
   *  that, and where that lowest is itself within 2 cm of the level the foot STANDS at (`floor`, from floorOf over the whole scene; without it, over these samples). The first
   *  version had no such level: the low point of a foot in mid swing (ankle 3.6 cm and toe 3.5 cm over the floor) was taken for a footfall, 16 times in the film. */
  const falls = (ts, P, floor = null, both = false) => { const out = [], n = ts.length, ahead = Math.round(0.2 / FD), stand = Math.round(0.06 / FD), fl = floor || floorOf([P]); if (!fl) return out; let up = false, top = -1e9;
    for (let i = 0; i < n; i++) { const p = P[i]; if (!p) { up = false; top = -1e9; continue; } let a0 = p[0], t0 = p[1]; for (let j = i; j < Math.min(n, i + ahead) && P[j]; j++) { a0 = Math.min(a0, P[j][0]); t0 = Math.min(t0, P[j][1]); }
      // (round three: the FIRST sample of a stretch, or the first after the figure was away or a cut: a foot HALF the lift over where it comes down, and coming
      //  down, is taken to be in a stride (GLM 5.3 is first posed on the gangway with her right foot 26 mm up; after the cut to the dive it is 29 mm up and lands
      //  a 1/60 s later). And the lift is measured against where it comes down (a0), as the sentence above says, not against where the ankle is at this sample:
      //  a foot lifted 21 mm was found a 1/50 s late, when the ankle had come down the last millimetre)
      if (i === 0 || !P[i - 1]) { up = p[0] > a0 + LIFTP || (p[0] > a0 + LIFTP / 2 && i + 1 < n && !!P[i + 1] && P[i + 1][0] < p[0]); top = up ? Math.max(p[0], a0 + LIFTP) : -1e9; continue; }
      if (!up) { if (p[0] > a0 + LIFTP) { up = true; top = p[0]; } continue; }
      top = Math.max(top, p[0]); if (p[0] - a0 <= 0.006 && p[1] - t0 <= 0.006 && top - a0 >= LIFTP && a0 <= fl[0] + 0.02 && t0 <= fl[1] + 0.02 && (!both || (a0 >= fl[0] - 0.02 && t0 >= fl[1] - 0.02))) {      // (round two, `both`: nor 2 cm UNDER the level it stands at: a kneel, a fall)
      let ok = true; for (let j = i; j < i + stand; j++) if (j >= n || !P[j]) ok = false; if (ok) out.push(ts[i]); up = false; top = -1e9; continue; }
      // (round three: a TOUCH. Its ankle is at a lowest point, within 2 cm of the level it stands at and its toe joint within 35 mm of its own, having been LIFTP
      //  higher; and it is 15 mm higher again within a tenth of a second: a heel set down and snatched up, the last push of a run. The row is at the first of the
      //  samples before that lowest point that lie within 5 mm of it)
      if (i + 1 < n && P[i + 1] && p[0] <= P[i - 1][0] && p[0] < P[i + 1][0] && p[0] <= fl[0] + 0.02 && p[1] <= fl[1] + 0.035 && top - p[0] >= LIFTP && (!both || p[0] >= fl[0] - 0.02)) { let hi = p[0]; for (let j = i + 1; j < Math.min(n, i + Math.round(0.1 / FD)) && P[j]; j++) hi = Math.max(hi, P[j][0]);
        if (hi - p[0] >= 0.015) { let m2 = i; while (m2 > 1 && P[m2 - 1] && P[m2 - 1][0] >= p[0] && P[m2 - 1][0] - p[0] <= 0.005) m2--; out.push(ts[m2]); top = p[0]; } } }
    return out; };
  await tryIt('feet in the places', () => { for (const x of XV) { if (!x.place || !inFilm(x)) continue; const P = F.places && F.places[x.place]; if (!P || typeof P.pose !== 'function' || !['cell', 'corridor', 'shaft', 'out'].includes(x.place)) continue;
      const ids = Object.keys(F.actors), runs = [];
      for (const [pa, pb] of pieces(x)) { const ts = []; for (let t = pa; t < pb - 1e-9; t += FD) ts.push(t); const Q = {}; for (const id of ids) Q[id] = { L: [], R: [] };
        for (const t of ts) { try { if (typeof D.poseAll === 'function') D.poseAll(F, t); } catch (e) { /* the place poses its own */ } P.pose(t);
          for (const id of ids) { const rig = F.actors[id].rig, vis = rig.root.visible !== false; for (const [k, b, toe] of BONES) { const ap = vis ? rig.worldPos(b).toArray() : null; Q[id][k].push(vis ? [ap[1], rig.worldPos(toe).y, rig.worldPos('Hips').y, ap[0], ap[2]] : null); } } }
        // (round three: where one of the scene's own clocks steps between two samples (the ending: a cut to a set-up that shows another instant), every rig jumps: that sample is not read)
        const cut = ts.map(() => false), sc3 = F.parts[x.place] && Object.values(F.parts[x.place]).find(o => o && typeof o === 'object' && typeof o.clock === 'function'); if (sc3) { let c0 = null; ts.forEach((t, i) => { let c1 = null; try { c1 = sc3.clock(t); } catch (e) { c1 = null; } if (c0 && c1 && (Math.abs(c1.d - c0.d) > 0.05 || Math.abs(c1.s - c0.s) > 0.05)) cut[i] = true; c0 = c1; }); }
        runs.push({ ts, Q, cut }); }
      // (a figure that leaves the floor is not walking from there on: its feet are read only within half a metre of where they first stood in the scene. And the level a
      //  foot stands at is taken over the whole scene, all its pieces)
      // (round three: ... within half a metre of where its ankle is when the figure is UPRIGHT (the median of those samples: where it mostly stands or hangs), not of
      //  where it first stood: in the ending as end3 re-made it GLM 5.3 first stands on a flight of stairs two metres over the deck. And a foot on STAIRS (higher
      //  than that): it has come down on a tread at the first instant from which its ankle, having moved at 0.8 m/s or more, moves at under 0.3 m/s for a twentieth of a second,
      //  if the figure STANDS over that foot (its hips 0.55 m or more over the ankle). After his step GLM 5.3 brings both her feet up against the black unit that
      //  holds her: they come to rest a metre over the deck with her hips level with them: no tread, no footfall)
      const floorT = (() => { const cnt = new Map(); for (const r of runs) for (const id of ids) for (const k of ['L', 'R']) for (const p of r.Q[id][k]) if (p) { const b = Math.round(p[1] / 0.01); cnt.set(b, (cnt.get(b) || 0) + 1); } let best = null; for (const [b, c] of cnt) if (best === null || c > cnt.get(best)) best = b; return best === null ? 0 : best * 0.01; })();
      for (const id of ids) for (const k of ['L', 'R']) { const all = runs.flatMap(r => r.Q[id][k]).filter(Boolean); if (!all.length) continue;
        const hh = all.map(p => p[2] - p[0]).sort((p, q) => p - q), top = hh[Math.floor(0.95 * (hh.length - 1))], up = all.filter(p => p[2] - p[0] >= 0.9 * top).map(p => p[0]).sort((p, q) => p - q), y0 = up.length ? up[Math.floor(up.length / 2)] : Math.min(...all.slice(0, 80).map(p => p[0]));
        // (and the level a foot STANDS at: the lowest 5 % of its ankle's heights, and of its toe joint's, while that toe joint is within 15 mm of the place's FLOOR
        //  and the figure is UPRIGHT over it (its hips nine tenths as far over the ankle as they get). The floor is the level at which the toe joints of all the
        //  place's figures are most often (bins of 1 cm): a figure that hangs in another's arms for ten seconds, or falls past the deck in slow motion, has its own
        //  feet most often somewhere else. Upright: she lies at the lip with her toes down for seconds. The lowest, not the commonest: a black unit that halts in
        //  mid stride stands on the ball of one foot, its ankle 5 cm up, for the rest of the scene)
        const onF = all.filter(p => Math.abs(p[1] - floorT) <= 0.015 && Math.abs(p[0] - y0) < 0.5); if (onF.length < 8) continue; const tv = onF.map(p => p[1]).sort((p, q) => p - q), upF = onF.filter(p => p[2] - p[0] >= 0.9 * top).map(p => p[0]).sort((p, q) => p - q), av = upF.length >= 8 ? upF : onF.map(p => p[0]).sort((p, q) => p - q);
        const fl = [av[Math.floor(0.05 * av.length)], tv[Math.floor(0.05 * tv.length)]];
        const M = runs.map(r => r.Q[id][k].map((p, i) => (p && !r.cut[i] && Math.abs(p[0] - fl[0]) < 0.5 ? p : null)));
        runs.forEach((r, i) => { for (const t of falls(r.ts, M[i], fl, true)) add('foot', t, `${id}'s ${k === 'L' ? 'left' : 'right'} foot is down (${x.name})`, { who: id, foot: k, scene: x.name, how: 'rig, 160 Hz' }); });
        runs.forEach(r => { const P = r.Q[id][k], w = Math.round(0.05 / FD); let moving = false; for (let i = 1; i + w < P.length; i++) { const p = P[i], q = P[i - 1]; if (!p || !q || r.cut[i] || p[0] <= fl[0] + 0.5) { moving = false; continue; } const v = Math.hypot(p[0] - q[0], p[3] - q[3], p[4] - q[4]) / FD; if (v >= 0.8) { moving = true; continue; }
            if (moving && v < 0.3) { let rest = true; for (let j = i; j < i + w; j++) if (!P[j + 1] || Math.hypot(P[j + 1][0] - P[j][0], P[j + 1][3] - P[j][3], P[j + 1][4] - P[j][4]) / FD >= 0.3) { rest = false; break; } if (rest && p[2] - p[0] >= 0.55) { add('foot', r.ts[i], `${id}'s ${k === 'L' ? 'left' : 'right'} foot comes to rest on a stair (${x.name})`, { who: id, foot: k, scene: x.name, stairs: true, how: 'rig, 160 Hz: its ankle at rest, more than half a metre over the floor' }); moving = false; } } } }); } } });
  const ALLF = new Map();
  await tryIt('feet in the hall', () => { for (const id of Object.keys(F.actors)) { const a = F.actors[id], got = []; for (const s of ST) { const x = sceneAt(s.a); if (x && x.place) continue; if ((S.MEMORIES || []).some(m => typeof m.a === 'number' && s.a >= m.a - 1e-6 && s.a < m.b - 1e-6)) continue;      // (not in the frames of a memory: the film draws another scene's instant there)
        // where it walks (looked for at 20 Hz), then its feet at 160 Hz there, half a second either side
        // (round two: ... and where it TRAVELS, on the rig as posed: its hips 2 cm or more along the floor from one twentieth of a second to the next, 0.35 m or
        //  more in all. The first version asked only whether the direction says the figure walks, as the cue's reader did: one that walks without saying so, as the
        //  proctor at TIME and the two that take the candidate, was missed by both. A body that sits down or leans does not travel that far)
        // (round three: ... and where it STANDS (its hips 0.7 m or more over its lower ankle) and an ankle of it moves up or down (6 mm from one twentieth of a second to
        //  the next), if an ankle is lifted 2.5 cm in all (it was 3: his foot set down to the side after the blow is lifted 30 mm, and at twenty looks a second that is 29): one
        //  that stands at its desk and steps back, or comes off its chair to another, travels nowhere)
        const runs = []; let ra = null, rb = null, was = null, far = 0, said = false, wasF = null, lo2 = [9, 9], hi2 = [-9, -9]; const done = () => { if (ra !== null && (said || far >= 0.35 || Math.max(hi2[0] - lo2[0], hi2[1] - lo2[1]) >= 0.025)) runs.push([ra, rb]); ra = null; far = 0; said = false; lo2 = [9, 9]; hi2 = [-9, -9]; };
        for (let t = s.a; t < s.b - 1e-9; t += 0.05) { let d = null; try { d = D.directionAt(id, t, F); } catch (e) { d = null; } let mv = false, sd = false;
          let fy = null; const prevF = wasF;
          if (d && d.visible !== false) { sd = !!(d.walk || d.pivot); a.update(t, d); const h = a.rig.worldPos('Hips').toArray(), st = was ? Math.hypot(h[0] - was[0], h[2] - was[2]) : 0; mv = !!was && st > 0.02 && st < 0.5; if (mv) far += st; was = h;
            fy = [a.rig.worldPos('LeftFoot').y, a.rig.worldPos('RightFoot').y]; if (h[1] - Math.min(fy[0], fy[1]) > 0.7 && wasF && (Math.abs(fy[0] - wasF[0]) > 0.006 || Math.abs(fy[1] - wasF[1]) > 0.006)) mv = true; wasF = fy; } else { was = null; wasF = null; }
          // (the look BEFORE the one at which it is first seen to move counts too: a stretch of the cut that begins with a foot in the air has its highest there)
          if (mv || sd) { if (ra === null) { ra = t - 0.05; if (prevF) for (const q of [0, 1]) { lo2[q] = Math.min(lo2[q], prevF[q]); hi2[q] = Math.max(hi2[q], prevF[q]); } } rb = t; said = said || sd; } else if (ra !== null && t - rb > 0.3) done();
          if (ra !== null && fy) for (const q of [0, 1]) { lo2[q] = Math.min(lo2[q], fy[q]); hi2[q] = Math.max(hi2[q], fy[q]); } }
        done(); ra = null;
        if (ra !== null) runs.push([ra, rb]);
        // (round three: on a grid that all figures share; and where the figure is posed by its scene's own function (`own`) its pose may hang on another's (a hand that
        //  holds an arm, a body thrown by a hand): the film's own poseAll() poses them all, once for that instant, and every figure's feet are kept)
        for (const [u0, u1] of runs) { const ts = [], Q = { L: [], R: [] }, k0 = Math.ceil(Math.max(s.a, u0 - 0.5) / FD - 1e-9), k1 = Math.floor(Math.min(s.b - 1e-6, u1 + 0.5) / FD);
          // (and a run in which the figure is AT SOME INSTANT posed by its scene's own function is read with poseAll at every instant: where the scene hands the
          //  figure back to the walk clip, the two that haul him off at 29.95 s of HELD BACK, a reading that changes its way of posing in mid run found a footfall
          //  of each that no rig has: the build s3_7a)
          let anyOwn = false; for (let kk = k0; kk <= k1 && !anyOwn; kk += 8) { const d0 = D.directionAt(id, kk * FD, F); anyOwn = !!(d0 && typeof d0.own === 'function'); }
          for (let kk = k0; kk <= k1; kk++) { const t = kk * FD, d = D.directionAt(id, t, F); ts.push(t);
            if (d && (anyOwn || typeof d.own === 'function') && typeof D.poseAll === 'function') { let o = ALLF.get(kk); if (!o) { D.poseAll(F, t); o = {}; for (const id2 of Object.keys(F.actors)) { const rg = F.actors[id2].rig; o[id2] = BONES.map(([k, b, toe]) => [rg.worldPos(b).y, rg.worldPos(toe).y, rg.worldPos('Hips').y]); } ALLF.set(kk, o); } BONES.forEach(([k], q) => Q[k].push(o[id][q])); }
            else { a.update(t, d); for (const [k, b, toe] of BONES) Q[k].push([a.rig.worldPos(b).y, a.rig.worldPos(toe).y, a.rig.worldPos('Hips').y]); } }
          // (round three: a body that is DOWN has no footfalls: where its hips are less than 35 cm over its lower ankle (thrown, lying; a seated one's are 40 cm
          //  over) its feet are not read: a heel that grazes the floor a 1/30 s before the hip of a thrown body lands is part of that landing)
          for (let i = 0; i < ts.length; i++) { const l = Q.L[i], r = Q.R[i]; if (l && r && l[2] - Math.min(l[0], r[0]) < 0.35) { Q.L[i] = null; Q.R[i] = null; } }
          got.push({ ts, Q }); } }
      // (the level each of its feet stands at in the hall: over every stretch it walks there)
      for (const k of ['L', 'R']) { const fl = floorOf(got.map(r => r.Q[k])); if (!fl) continue; const all = []; for (const r of got) all.push(...falls(r.ts, r.Q[k], fl)); all.sort((p, q) => p - q);
        // (a figure whose walk is flagged step by step gives stretches that overlap by their half-second margins: one footfall is one row)
        let last = -1e9; for (const t of all) { if (t - last < 0.03) continue; last = t; add('foot', t, `${id}'s ${k === 'L' ? 'left' : 'right'} foot is down (hall)`, { who: id, foot: k, how: 'rig, 160 Hz' }); } } } });

  // ---- the corridor: the fist on the arm --------------------------------------------------------------------------------------------------------------------
  // v11 owner21 sound4: the wrist tap (the piece `decide`): in the scene of TIME, each instant at which the end of the proctor's right forefinger, having been more than
  // 8 cm from its left wrist joint, is as near it as it gets (a least of its distance, under 6.5 cm: the forearm's half thickness and the finger's own), 240 Hz.
  // Another reading than the cue's (which takes src/film/choicetime.js CHT.time.at): `wtap`.
  await tryIt('wtap', () => { const x = XV.find(q => q && q.ch === 'time') || X.ch_time, a = F.actors.overseer; if (!x || !inFilm(x) || !a) return;
    for (const [pa, pb] of pieces(x)) { const ts = [], G = [], W = []; for (let t = pa; t < pb - 1e-9; t += 1 / 240) { const d = D.directionAt('overseer', t, F); if (!d || d.visible === false) { ts.push(t); G.push(9); W.push([0, 0, t * 99]); continue; } if (typeof d.own === 'function' && typeof D.poseAll === 'function') D.poseAll(F, t); else a.update(t, d);
        let tip = null; try { tip = a.rig.worldPos('RightHandIndex4').toArray(); } catch (e) { tip = a.rig.worldPos('RightHandIndex3').toArray(); } const w = a.rig.worldPos('LeftHand').toArray(); ts.push(t); G.push(Math.hypot(tip[0] - w[0], tip[1] - w[1], tip[2] - w[2])); W.push(w); }
      // (a tap is made on a wrist that is HELD: where the two hands only pass each other as the arms come up or go down, the wrist travels: under 5 cm/s it is held)
      const still = i => i > 4 && i < W.length - 4 && Math.hypot(W[i + 4][0] - W[i - 4][0], W[i + 4][1] - W[i - 4][1], W[i + 4][2] - W[i - 4][2]) / (8 / 240) < 0.05;
      let far = true; for (let i = 1; i < G.length - 1; i++) { if (G[i] > 0.08) far = true; if (far && G[i] < 0.065 && G[i] <= G[i - 1] && G[i] < G[i + 1] && still(i) && i >= 6 && i + 6 < G.length && G[i - 6] - G[i] < 0.018 && G[i + 6] - G[i] < 0.018) { /* (and the finger SETTLES on it: a fortieth of a second before and after it is within 18 mm of its least. A hand that only passes the wrist on its way into place goes by at a metre a second) */ add('wtap', ts[i], `the proctor's forefinger is on its wrist (its end ${(G[i] * 1000).toFixed(0)} mm from the wrist joint: a least)`, { who: 'overseer', scene: x.name || 'ch_time', how: "rig: its RightHandIndex4 against its LeftHand, 240 Hz" }); far = false; } } } });
  await tryIt('knock', () => { const p = F.parts.corridor, bs = p && p.bs, x = X.both && inFilm(X.both) ? X.both : X.block /* v11 owner21 sound4: (the piece `corr2`: the punch is in the ONE shot `both` now, on its own pages; the old scene's pages of it are out of the cut, and the nearest the fist came to the arm in what is left of `block` (70 cm, walking) was read as the knock) */, P = F.places && F.places.corridor, K = F.actors.kimi, Dk = F.actors.deepseek; if (!bs || !x || !inFilm(x) || !P || !K || !Dk) return;
    // (the scene's own contact report, bs.contacts(t), measures mesh against mesh and takes a third of a second a call: the fist's bone against the arm's bone does here)
    const seg = (p0, a, b) => { const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p0[0] - a[0], p0[1] - a[1], p0[2] - a[2]], u = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2] + 1e-12))); return Math.hypot(ap[0] - u * ab[0], ap[1] - u * ab[1], ap[2] - u * ab[2]); };
    const ts = [], G = []; for (const [pa, pb] of pieces(x)) for (let t = pa; t < pb - 1e-9; t += 1 / 240) { P.pose(t); ts.push(t); G.push(seg(K.rig.worldPos('RightHand').toArray(), Dk.rig.worldPos('LeftArm').toArray(), Dk.rig.worldPos('LeftForeArm').toArray())); }
    if (!ts.length) return; let k = 0; for (let i = 1; i < G.length; i++) if (G[i] < G[k]) k = i; if (!(G[k] < 0.25)) return; /* v11 owner21 sound4: (the fist's bone is its wrist joint: on the arm it stands a hand's length and the arm's half thickness from the arm's bone, 17 cm in `both`; one that never comes within 25 cm has not struck it) */ let j = k; while (j > 0 && G[j - 1] <= G[k] + 0.002 && ts[j] - ts[j - 1] < 0.01) j--;
    add('knock', ts[j], `the fist is on the arm (its hand bone is ${(G[k] * 1000).toFixed(0)} mm from the arm's bone at its nearest; within 2 mm of that from here)`, { how: "rig: Kimi's RightHand against DeepSeek's LeftArm..LeftForeArm, 240 Hz" }); });

  // ---- the blow (lab/v11/touch; nothing unless story.js has X.blow in the cut): its head goes with the hand -------------------------------------------------------
  // What the picture has of a blow is the head that is struck: at rest, and a 1/120 s later moving at half a metre a second (an eased move never does that; on the
  // film of 29 Nov 21:08 its head bone stood at 0.002 m/s and was at 0.557 m/s 4 ms after the scene's own `hit`). The first such instant in the scene; then, at
  // 960 Hz, where its head has left the place it stood in by 0.3 mm. (The first version took the overseer's hand bone at its nearest to the head bone: the hand
  // goes on past the head, and that was 92 ms after the hit.)
  await tryIt('blow', () => { const x = X.blow, Hh = F.actors.glm54; if (!x || !inFilm(x) || !Hh) return;
    const head = t => { Hh.update(t, D.directionAt('glm54', t, F)); return Hh.rig.worldPos('Head').toArray(); }, d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    for (const [pa, pb] of pieces(x)) { const ts = [], Pp = []; for (let t = pa; t < pb - 1e-9; t += 1 / 120) { ts.push(t); Pp.push(head(t)); } const v = ts.map((_, i) => (i ? d3(Pp[i], Pp[i - 1]) * 120 : 0));
      for (let i = 7; i < ts.length; i++) { if (v[i] < 0.25) continue; let still = true; for (let j = i - 6; j < i; j++) if (v[j] > 0.05) still = false; if (!still) continue;
        const p0 = Pp[i - 1]; let t = ts[i - 1]; while (t < ts[i] && d3(head(t), p0) < 0.0003) t += 1 / 960;
        add('blow', t, `its head is struck: at rest (${v[i - 1].toFixed(3)} m/s), and moving at ${v[i].toFixed(2)} m/s a 1/120 s later`, { how: 'rig: its Head, 120 Hz, then 960 Hz' }); return; } }
    notes.push('blow: its head is never struck in the scene (at rest and then moving at 0.25 m/s within a 1/120 s)'); });

  // ---- the shaft: palms, the shove, how fast it falls, the eyes -------------------------------------------------------------------------------------------
  await tryIt('shaft', () => { const p = F.parts.shaft, es = p && p.es, x = X.fall; if (!es || !x || !inFilm(x)) return; const hero = F.actors.glm54;
    { const ts = [], H = []; for (let t = x.a; t < x.b - 1e-9; t += 1 / 120) { es.pose(t); ts.push(t); H.push(hero.rig.worldPos('Hips').toArray()); }
      const far = (i, j) => Math.hypot(H[i][0] - H[j][0], H[i][1] - H[j][1], H[i][2] - H[j][2]);
      // the shove: the first instant after which its hips, having stood within a centimetre for a second, are 2 mm from there and go on to leave by 5 cm in the next 0.4 s
      // the shove: where its fall begins. The first instant its hips are half a metre lower than they were 0.6 s before; back from there to the last instant they had kept
      // still (2 mm in a tenth of a second); the shove is where they leave that place by 2 mm. (The first version took the first time its hips left a place they had
      // stood in for a second: in the ending of 29 Nov 22:42 that is its getting up from its knees, eleven seconds before it is hit.)
      let shoved = null;
      { let dr = -1; for (let i = 72; i < ts.length; i++) if (H[i][1] < H[i - 72][1] - 0.5) { dr = i; break; }
        if (dr > 0) { let j = dr; while (j > 12 && far(j, j - 12) >= 0.002) j--; let k = j; while (k < dr && far(k, j) < 0.002) k++; shoved = ts[k]; } }
      // the palms: two hands come up to its chest and rest there before the shove. From the wrists alone (the scene's contact report, es.check, is what the CUE is laid
      // by): of each other figure the hand that rests nearest its chest (the point between its shoulders) 0.08 s before the shove; that hand has arrived at the first
      // instant from which it stays within 2 mm of where it rests then; the palms are on when the last of them has
      if (shoved !== null) { const tr = shoved - 0.08, others = Object.keys(F.actors).filter(id => id !== 'glm54'), at = t => { es.pose(t); const o = {}; for (const id of others) { const rig = F.actors[id].rig; if (rig.root.visible === false) continue; for (const hnd of ['LeftHand', 'RightHand']) o[id + ':' + hnd] = rig.worldPos(hnd).toArray(); }
            const sl = hero.rig.worldPos('LeftArm').toArray(), sr = hero.rig.worldPos('RightArm').toArray(); o.chest = [(sl[0] + sr[0]) / 2, (sl[1] + sr[1]) / 2 - 0.12, (sl[2] + sr[2]) / 2]; return o; };
        const d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), rest = at(tr), hands = [];
        for (const id of others) { const c = ['LeftHand', 'RightHand'].map(hnd => id + ':' + hnd).filter(k => rest[k]).map(k => [d3(rest[k], rest.chest), k]).sort((p, q) => p[0] - q[0])[0]; if (c && c[0] < 0.45) hands.push(c[1]); }
        if (hands.length) { const tq = []; for (let t = Math.max(x.a, tr - 1.2); t < tr + 1e-9; t += 1 / 240) tq.push(t); const S = tq.map(at); let last = null;
          for (const k of hands) { let i = tq.length - 1; while (i > 0 && S[i - 1][k] && d3(S[i - 1][k], rest[k]) <= 0.002) i--; if (i > 0 && (last === null || tq[i] > last)) last = tq[i]; }
          if (last !== null) add('palms', last, `${hands.length} hands rest on its chest (each wrist within 2 mm of where it rests before the shove)`, { how: 'rig: the wrists of ' + hands.map(k => k.split(':')[0]).join(' and ') + ', 240 Hz' }); }
        // (round three: it is PUSHED only if hands rest near its chest as it goes. In the ending as end3 re-made it nobody touches it: it steps back (`goes`, for information))
        if (hands.length) add('shove', shoved, 'it is pushed: its hips leave where they stood (2 mm), and it falls', { how: 'rig: Hips' }); else add('goes', shoved, 'its hips leave where they stood (2 mm): nobody is within reach of it: it goes of itself', { how: 'rig: Hips' }); }
      rows.push({ kind: 'fallspeed', t: null, frame: null, page: null, what: 'how fast its hips fall (m/s) at each quarter second of the scene: [seconds into the scene, film s or null, m/s]', v: ts.filter((_, i) => i % 30 === 0 && i + 30 < ts.length).map((t, k) => { const i = k * 30, j = i + 30, sp = []; for (let q = i; q < j; q++) sp.push(Math.abs(H[q + 1][1] - H[q][1]) * 120); sp.sort((p, q) => p - q);
          // (round two: the MEDIAN of the quarter second's own 30 steps: the fall's clock is set back at the cuts inside the fall, and its hips jump there)
          return [r4(t - x.a), ft(t) === null ? null : r4(ft(t)), r4(sp[15])]; }), how: 'rig: Hips, the median of each quarter second' }); }
    if (typeof es.direction === 'function') { const lit = t => { let d; try { d = es.direction(t); } catch (e) { return 'x'; } const E = d && (d.hero ? d.hero.eye : d.eye); if (!E) return 'x'; return (E.open ?? 1) * (E.brightness ?? 1) * (1 - (E.blink || 0)) > 0.02 ? '1' : '0'; };
      const c = changes(lit, x.a, x.b).filter(q => q.to === '0').pop(); if (c && lit(x.b - 0.01) === '0') add('eyes', c.t, 'its eyes are out (shut or dark from here to the end of the scene)', { how: 'es.direction(t)' });
      else notes.push('eyes: the scene\'s direction does not show its eyes going out (open x brightness)'); } });

  // ---- the hall on its feet: the tone, the board, the crowd's chairs; the order -----------------------------------------------------------------------------------
  await tryIt('hall', async () => { const WIN = XV.filter(x => x.h2 !== undefined && inFilm(x)); if (!WIN.length || !S.H2) return;
    for (const x of WIN) { const t = x.a + (S.H2.tone - x.h2); if (t >= x.a && t < x.b) { add('tone', t, 'the hall clock is at the tone', { how: 'story.js H2.tone' });
        const cs = changes(u => String((D.teleStateAt(u).state || {}).notice ?? ''), t - 0.05, Math.min(x.b, t + 0.6)); if (cs.length) add('board', cs[0].t, `the board's line changes: "${cs[0].from}" goes out` + (cs.length > 1 ? `; "${cs[cs.length - 1].to.trim()}" is up ${Math.round((cs[cs.length - 1].t - cs[0].t) * 1000)} ms later` : ''), { how: 'teleStateAt(t).state.notice' }); } }
    const ch = F.parts.chairs, L = await import('/src/world/layout.js'), H = await import('/src/film/hall2.js'); if (!ch || typeof ch.update !== 'function') { notes.push('hall: the film keeps no crowd chairs (film.parts.chairs)'); return; }
    const desks = L.allDesks().filter(d => !d.hero);
    for (const x of WIN) for (const [pa, pb] of pieces(x)) { let cam = null; try { cam = SH.shotAt((pa + pb) / 2).cam((pa + pb) / 2, F.anchors).pos; } catch (e) { cam = null; } if (!cam) continue;
      const near = desks.map((d, i) => ({ i, d: Math.hypot(d.x - cam[0], d.z - cam[2]) })).sort((p, q) => p.d - q.d).slice(0, 12), was = {};
      for (let t = pa; t < pb - 1e-9; t += 1 / 240) { ch.update(x.h2 + (t - x.a)); for (const q of near) { const pl = ch.pull[q.i]; if (was[q.i] !== undefined && was[q.i] > H.STAND.chair - 0.005 && pl <= H.STAND.chair - 0.005) add('chair', t - 1 / 480, `the chair of crowd desk ${q.i} has come in 5 mm (${q.d.toFixed(1)} m from the lens)`, { desk: q.i, dist: r4(q.d), scene: x.name, how: 'chairs.update(hall clock); pull[i]' }); was[q.i] = pl; } }
      ch.update(Infinity); } });
  await tryIt('order', () => { for (const s of ST) { if (s.a < 900) continue; const x = sceneAt(s.a); if (!x || x.place) continue;
      if (x.h2 === undefined) { const cs = changes(t => String((D.teleStateAt(t).state || {}).notice ?? ''), s.a, s.b); if (cs.length && cs[0].to.trim()) add('board', cs[0].t, `the board now says: ${cs[0].to}`, { scene: x.name, how: 'teleStateAt(t).state.notice' }); }
      for (const c of changes(t => { const g = D.teleStateAt(t); return g.state && g.state.verdict > 0 && typeof g.state.text === 'string' ? String(g.state.text).replace(/\n/g, ' / ') : ''; }, s.a, s.b)) if (c.to && c.to !== c.from && (() => { const g = D.teleStateAt(c.t + 1e-3), r = g.state && Array.isArray(g.state.rows) ? g.state.rows : null; return !r || r.some(q => q.show > 0); })()) add('order', c.t, 'the board gives the order: ' + c.to, { text: c.to, how: 'teleStateAt(t).state.verdict' });
      // (round two, the piece `taken`: the board may strike its lines on one by one (teleStateAt(t).state.rows: how much of each line is on). A text of which no
      //  line is on yet is no order to the eye; each line that begins to come on is a `row`, but not the lines that come on with the order itself or within half a second of it)
      for (let k = 0; k < 8; k++) for (const c of changes(t => { const g = D.teleStateAt(t), r = g.state && g.state.verdict > 0 && Array.isArray(g.state.rows) ? g.state.rows[k] : null; return r ? (r.show > 0 ? 'on' : 'off') : null; }, s.a, s.b)) if (c.from === 'off' && c.to === 'on' && !rows.some(r => r.kind === 'order' && c.t - r.page >= -1e-3 && c.t - r.page < 0.5)) add('row', c.t, `the board: line ${k + 1} begins to be struck on`, { row: k + 1, how: 'teleStateAt(t).state.rows[k].show' }); } });

  // =============================================================== round two (lab/v11/sound2) ======================================================================
  // The picture's side of what the film got in the owner's sixth block. As above: nothing here reads a list of sound beats; where a reading is NOT independent of
  // the cue's (both ask the same function of the film), its `how` says so, and the check repeats it.
  const d3 = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]), arr3 = p => (!p ? null : Array.isArray(p) ? p : typeof p.toArray === 'function' ? p.toArray() : null);
  // ---- the cell: the fly comes to rest; the hand is on the helmet ---------------------------------------------------------------------------------------------------
  await tryIt('fly', () => { const cs = F.parts.cell && F.parts.cell.cs, x = X.cell, hero = F.actors.glm54; if (!cs || !x || !inFilm(x) || typeof cs.flyAt !== 'function' || typeof cs.pose !== 'function') return;
    // the fly against the head it stands on, 240 times a second: it has LANDED at the first instant from which it stays within half a millimetre of one place on that
    // head for a twentieth of a second, having flown (been a centimetre or more from there a tenth of a second before)
    for (const [pa, pb] of pieces(x)) { const ts = [], R = []; for (let t = pa; t < pb - 1e-9; t += 1 / 240) { cs.pose(t); const f = cs.flyAt(t - cs.T0), p = f ? arr3(f.pos) : null, h = hero.rig.worldPos('Head').toArray(); ts.push(t); R.push(p ? [p[0] - h[0], p[1] - h[1], p[2] - h[2]] : null); }
      // (a dart of the fly across the helmet is three centimetres: only a flight ends in a landing: it was 6 cm or more from where it comes to rest, or not there at all, within the 0.4 s before)
      const hold = 12, back = 96; let wasStill = true;
      for (let i = 0; i + hold < ts.length; i++) { if (!R[i]) { wasStill = false; continue; } let still = true; for (let j = i + 1; j <= i + hold; j++) if (!R[j] || d3(R[j], R[i]) > 0.0005) { still = false; break; }
        if (still && !wasStill) { let flew = false; for (let k = Math.max(0, i - back); k < i; k++) if (!R[k] || d3(R[k], R[i]) > 0.06) { flew = true; break; }
          if (flew) add('land', ts[i], 'the fly is at rest on its head (within 0.5 mm of one place for a twentieth of a second, having been 6 cm or more from it in the 0.4 s before)', { how: 'cs.flyAt against its Head bone, 240 Hz' }); }
        wasStill = still; } }
    // the swat: its hand's wrist, having travelled at 0.8 m/s or more, is within 30 cm of its head and has stopped against that head (under 6 cm/s, in every direction)
    for (const [pa, pb] of pieces(x)) { const ts = [], W = [], Hd = []; for (let t = pa; t < pb - 1e-9; t += 1 / 240) { cs.pose(t); ts.push(t); W.push(['LeftHand', 'RightHand'].map(b => hero.rig.worldPos(b).toArray())); Hd.push(hero.rig.worldPos('Head').toArray()); }
      for (const k of [0, 1]) { let fast = -1; for (let i = 1; i < ts.length; i++) { const v = d3(W[i][k], W[i - 1][k]) * 240, rel = Math.hypot((W[i][k][0] - Hd[i][0]) - (W[i - 1][k][0] - Hd[i - 1][0]), (W[i][k][1] - Hd[i][1]) - (W[i - 1][k][1] - Hd[i - 1][1]), (W[i][k][2] - Hd[i][2]) - (W[i - 1][k][2] - Hd[i - 1][2])) * 240, near = d3(W[i][k], Hd[i]);
          if (v >= 0.8) fast = i; if (fast >= 0 && i - fast < 48 && near < 0.3 && rel < 0.06) { add('swat', ts[i], `its ${k ? 'right' : 'left'} hand has stopped on its helmet (its wrist ${Math.round(near * 100)} cm from its head bone, ${((ts[i] - ts[fast]) * 1000).toFixed(0)} ms after it last moved at 0.8 m/s)`, { how: 'rig: its wrist against its Head, 240 Hz' }); fast = -1; i += 120; } } } } });
  // ---- the corridor: a body that shakes (the laugh). Its HIPS (the cue reads its chest), 160 times a second: the bottom of a bob of 8 mm or more, standing ---------------
  await tryIt('laugh', () => { for (const x of XV) { if (x.place !== 'corridor' || !inFilm(x)) continue; const P = F.places && F.places.corridor; if (!P || typeof P.pose !== 'function') continue; const ids = Object.keys(F.actors).filter(id => !/^overseer/.test(id));
      for (const [pa, pb] of pieces(x)) { const ts = [], Y = {}; for (const id of ids) Y[id] = []; for (let t = pa; t < pb - 1e-9; t += FD) { P.pose(t); ts.push(t); for (const id of ids) { const rig = F.actors[id].rig; Y[id].push(rig.root.visible !== false ? rig.worldPos('Hips').toArray() : null); } }
        const w = Math.round(0.2 / FD);
        for (const id of ids) { const y = Y[id], c = []; for (let i = w; i < ts.length - w; i++) { if (!y[i] || !y[i - 1] || !y[i + 1] || !y[i - w] || !y[i + w]) continue; if (!(y[i][1] <= y[i - 1][1] && y[i][1] < y[i + 1][1])) continue; let a = -1e9, b = -1e9; for (let k = 1; k <= w; k++) { if (y[i - k]) a = Math.max(a, y[i - k][1]); if (y[i + k]) b = Math.max(b, y[i + k][1]); }
            const depth = Math.min(a, b) - y[i][1], drift = Math.hypot(y[i + w][0] - y[i - w][0], y[i + w][2] - y[i - w][2]) / (2 * w * FD); if (depth >= 0.008 && drift < 0.2) c.push({ t: ts[i], depth }); }
          c.forEach((q, k) => { const nb = j => j >= 0 && j < c.length && Math.abs(c[j].t - q.t) > 0.18 && Math.abs(c[j].t - q.t) < 0.5; if (nb(k - 1) || nb(k + 1)) add('rattle', q.t, `${id} shakes: its hips are at the bottom of a bob of ${Math.round(q.depth * 1000)} mm`, { who: id === 'glm54' ? 'hero' : id, depth: r4(q.depth), scene: x.name, how: 'rig: its Hips, 160 Hz' }); }); } } } });
  // ---- the hand at the computer --------------------------------------------------------------------------------------------------------------------------------------
  await tryIt('hands', () => { const g = F.terms && F.terms.glm54, a = F.actors.glm54; if (!g || !a) return;
    for (const x of XV) { if (!((x.gui && x.who === 'glm54') || x.name === 'ask') || !inFilm(x)) continue;      // (and the scene `ask`: its hand takes the mouse at its end)
      for (const [pa, pb] of pieces(x)) {
        // the mouse slides: the pointer moves (the cue reads the same function of the screen, at another rate and with other thresholds: NOT an independent reading)
        { let on = null, last = null; for (let t = pa; t < pb - 1e-9; t += 1 / 96) { const p = g.pointerAt(t), v = last ? Math.hypot(p.x - last.x, p.y - last.y) * 96 : 0; last = p; if (on === null && v > 30) on = { t: t - 1 / 96, far: 0 }; if (on !== null) { on.far += v / 96; if (v < 12) { if (on.far >= 14 && t - on.t >= 0.08) add('slide', on.t, `the pointer travels ${Math.round(on.far)} dots (to ${r4(t - x.a)} s of the scene)`, { b: r4(ft(t) ?? 0), scene: x.name, how: 'gui.pointerAt(t), 96 Hz: the same function the cue reads' }); on = null; } } } }
        // its hand laid on the mouse: its WRIST (the cue reads two fingertips), 160 times a second: having moved at 15 cm/s or more it is within 20 cm of the mouse and under 6 cm/s
        if (F.anchors && typeof F.anchors.mouse === 'function') { let fast = -1, was = null, far0 = false; for (let t = pa; t < pb - 1e-9; t += FD) { a.update(t, D.directionAt('glm54', t, F)); const p = a.rig.worldPos('LeftHand').toArray(), m = F.anchors.mouse('glm54', t), near = Math.hypot(p[0] - m[0], p[2] - m[2]), v = was ? d3(p, was) / FD : 0; was = p;
            if (near > 0.16 || p[1] - m[1] > 0.05) far0 = true; if (v >= 0.15) fast = t; if (far0 && fast >= 0 && t - fast < 0.6 && near < 0.2 && v < 0.06 && p[1] - m[1] < 0.03) { add('handon', t, `its left wrist has come down by the mouse (${Math.round(near * 100)} cm from it, under 6 cm/s)`, { on: 'mouse', scene: x.name, how: 'rig: its LeftHand against the mouse, 160 Hz' }); far0 = false; fast = -1; } } } } }
    // a hand on its helmet: its wrist closes on its head at 20 cm/s or more and then holds its distance (to 6 mm a second) within 18 cm of it
    for (const s of ST) { const x = sceneAt(s.a); if (!x || x.place) continue; let d = null; try { d = D.directionAt('glm54', (s.a + s.b) / 2, F); } catch (e) { d = null; } if (!d) continue;
      let any = false; for (let t = s.a; t < s.b; t += 0.1) { const q = D.directionAt('glm54', t, F); if (q && ((q.toHead && ((q.toHead.L || 0) > 0.5 || (q.toHead.R || 0) > 0.5)) || (q.touch && ((q.touch.L && q.touch.L.self) || (q.touch.R && q.touch.R.self))))) { any = true; break; } /* (or a hand put on its own body: actor.js touch.<side>.self, the piece `blow`) */ } if (!any) continue;
      for (const [k, bone] of [['left', 'LeftHand'], ['right', 'RightHand']]) { let fast = -1, was = null; for (let t = s.a; t < s.b - 1e-9; t += FD) { a.update(t, D.directionAt('glm54', t, F)); const dist = d3(a.rig.worldPos(bone).toArray(), a.rig.worldPos('Head').toArray()), v = was === null ? 0 : (was - dist) / FD; was = dist;
          if (v >= 0.2) fast = t; if (fast >= 0 && t - fast < 0.8 && dist < 0.18 && Math.abs(v) < 0.006) { add('handon', t, `its ${k} wrist holds its distance to its head (${Math.round(dist * 100)} cm)`, { on: 'helmet', scene: x.name, how: 'rig: its wrist against its Head, 160 Hz' }); fast = -1; t += 1; } } } }
    // the blow on the key that shuts the file: where the screen leaves the files, the instant before it at which its right index fingertip, having fallen 3 cm in a
    // tenth of a second, first keeps its height (to a millimetre, for a twentieth of a second)
    for (const r of rows.filter(q => q.kind === 'screen' && q.from === 'incidents').slice()) { const t1 = r.page, ts = [], Y = []; for (let t = t1 - 0.5; t < t1 + 0.1; t += 1 / 480) { a.update(t, D.directionAt('glm54', t, F)); ts.push(t); Y.push(a.rig.worldPos('RightHandIndex4').y); }
      for (let i = 48; i + 24 < ts.length; i++) { if (Y[i - 48] - Y[i] < 0.03) continue; let still = true; for (let j = i + 1; j <= i + 24; j++) if (Math.abs(Y[j] - Y[i]) > 0.001) { still = false; break; } if (still) { add('keyblow', ts[i], 'its right hand is down on the key (its index fingertip fell 3 cm in a tenth of a second and stops here)', { how: 'rig: its RightHandIndex4, 480 Hz, before the screen leaves the files' }); break; } } } });
  // ---- the count in its visor (story.js wordsAt: what the film is told to show there; the cue reads the table it is made from: NOT an independent reading) -------------
  await tryIt('count', () => { const x = X.sheet; if (!x || !inFilm(x) || typeof S.wordsAt !== 'function') return;
    for (const [pa, pb] of pieces(x)) for (const c of changes(t => { const w = S.wordsAt('glm54', t); return w ? String(w.text) : ''; }, pa, pb)) { const m = /^(\d+)\s*\/\s*(\d+)$/.exec(c.to.trim()); if (m) add('count', c.t, `its visor counts ${c.to.trim()}`, { n: +m[1], how: 'story.js wordsAt (the table the cue reads, through the function the film draws by)' }); else if (/HELD\s+BACK/.test(c.to)) add('held', c.t, 'its visor says ' + c.to.trim(), { how: 'story.js wordsAt' }); } });
  // ---- the other three: a head that turns. The Head bone's own facing (the cue reads the line of the eyes), 60 times a second: 20 degrees or more at 70 degrees a second
  await tryIt('heads', () => { const Q = F.camera && F.camera.quaternion ? F.camera.quaternion.constructor : null, V3 = F.camera && F.camera.position ? F.camera.position.constructor : null; if (!Q || !V3) { notes.push('heads: no quaternion to read a head by'); return; }
    const ids = Object.keys(F.actors).filter(id => id !== 'glm54' && !/^overseer/.test(id) && id !== 'taken'), scenes = [];
    for (const s of ST) { const x = sceneAt(s.a); if (x && !x.place && x.h2 === undefined && !scenes.includes(x)) scenes.push(x); }
    for (const e of S.EDL) if (e[2] && Array.isArray(e[2].panels)) for (const p of e[2].panels) { const xp = XV.find(q => Math.abs(q.a - p) < 1e-6); if (xp && !scenes.includes(xp)) scenes.push(xp); }
    const panel = new Set(); for (const e of S.EDL) if (e[2] && Array.isArray(e[2].panels)) { for (const p of [e[0], ...e[2].panels]) { const xp = XV.find(q => Math.abs(q.a - p) < 1e-6); if (xp) panel.add(xp.name); } }
    // (film time of a page time of a panel: the stretch it stands beside)
    const ftp = t => { const f = ft(t); if (f !== null) return f; let acc = 0; for (const e of S.EDL) { if (e[2] && Array.isArray(e[2].panels)) for (const p of e[2].panels) if (t >= p - 1e-9 && t < p + (e[1] - e[0]) - 1e-9) return acc + (t - p); acc += e[1] - e[0]; } return null; };
    for (const x of scenes) for (const id of ids) { if (panel.has(x.name) && x.who && x.who !== id) continue; const a = F.actors[id], ts = [], Y = []; let last = null, vis = false, walking = [];
      for (let t = x.a; t < x.b - 1e-9; t += 1 / 60) { let d = null; try { d = D.directionAt(id, t, F); } catch (e) { d = null; } if (!d) { ts.push(t); Y.push(null); walking.push(false); continue; } if (d.visible !== false) vis = true; a.update(t, d);
        const f = new V3(0, 0, 1).applyQuaternion(a.rig.worldQuat('Head', new Q())); let y = Math.atan2(f.x, f.z) * 180 / Math.PI; if (last !== null) { while (y - last > 180) y -= 360; while (y - last < -180) y += 360; } last = y; ts.push(t); Y.push(y); walking.push(!!(d.walk || d.pivot)); }
      if (!vis) continue; const small = panel.has(x.name), lim = small ? [10, 40, 14] : [20, 70, 20]; let on = -1;
      for (let i = 1; i < ts.length; i++) { if (Y[i] === null || Y[i - 1] === null) { on = -1; continue; } const v = Math.abs(Y[i] - Y[i - 1]) * 60;
        if (on < 0 && v > lim[2]) on = i - 1; else if (on >= 0 && v <= lim[2]) { const tr = Math.abs(Y[i - 1] - Y[on]); let pk = 0; for (let j = on + 1; j < i; j++) pk = Math.max(pk, Math.abs(Y[j] - Y[j - 1]) * 60);
          let dl = 0; try { a.update(ts[on], D.directionAt(id, ts[on], F)); const c = SH.shotAt(ts[on]).cam(ts[on], F.anchors), h2 = a.rig.worldPos('Head').toArray(); dl = Math.hypot(h2[0] - c.pos[0], h2[1] - c.pos[1], h2[2] - c.pos[2]); } catch (e) { dl = 0; }
          if (tr >= lim[0] && pk >= lim[1] && dl <= 14.5 && !walking[Math.floor((on + i) / 2)]) { const f = ftp(ts[on]); if (f !== null) rows.push({ kind: 'neck', t: r4(f), frame: Math.floor(f * FPS + 1e-6), page: r4(ts[on]), what: `${id}'s head turns ${Math.round(tr)} degrees`, who: id, deg: Math.round(tr), scene: x.name, how: 'rig: the facing of its Head bone, 60 Hz' }); } on = -1; } } } });
  // ---- the bridge: it is dragged, and they halt (its hips stop: under 0.1 m/s along the gangway after 0.4 m/s or more) -------------------------------------------------
  await tryIt('halt', () => { const p = F.parts.shaft, es = p && p.es, x = X.fall; if (!es || !x || !inFilm(x)) return; const hero = F.actors.glm54; let was = null, fast = false;
    for (let t = x.a; t < Math.min(x.b, x.a + 12); t += 1 / 120) { es.pose(t); const h = hero.rig.worldPos('Hips').toArray(), v = was ? Math.hypot(h[0] - was[0], h[2] - was[2]) * 120 : 0; was = h; if (v >= 0.4) fast = true; if (fast && v < 0.1) { add('halt', t, 'it is no longer dragged: its hips have stopped along the gangway (under 0.1 m/s after 0.4 m/s or more)', { how: 'rig: Hips, 120 Hz' }); break; } } });
  // ---- the hall's typing: the share of the rows ahead of the overseer whose heads are still up, as the crowd is DRAWN (the crowd's own bowed pose, if the film exposes it) -
  // (not read: the crowd's bake has no per-desk state to ask from here. The cue's `rows` are src/film/comingplan.js bowOf, the function the picture is posed by.)

  // =============================================================== round three (lab/v11/sound3) ======================================================================
  // The picture's side of what the film got in the owner's eighth block (her fight, the ending as end3 re-made it, the telephone in the file). As above: nothing here
  // reads a list of sound beats or a scene's table: each row is a rig or the glass, asked instant by instant.
  // ---- a body thrown down in the hall: a head, and hips, that fall and are stopped by the floor -----------------------------------------------------------------------
  // (a figure that its scene poses itself (`own`) may hang on another's pose: the film's own poseAll() poses them all)
  const poseIt = (a, t, d) => { if (typeof d.own === 'function' && typeof D.poseAll === 'function') D.poseAll(F, t); else a.update(t, d); };
  await tryIt('thrown', () => { for (const id of Object.keys(F.actors)) { if (/^overseer/.test(id) || id === 'taken') continue; const a = F.actors[id];
      for (const s of ST) { const x = sceneAt(s.a); if (s.a < 900 || !x || x.place) continue; if ((S.MEMORIES || []).some(m => typeof m.a === 'number' && s.a >= m.a - 1e-6 && s.a < m.b - 1e-6)) continue;
        // where its head is under half a metre, looked for at 20 Hz; then head and hips at 240 Hz from half a second before
        const wins = []; let lowA = null;
        for (let t = s.a; t < s.b - 1e-9; t += 0.05) { let d = null; try { d = D.directionAt(id, t, F); } catch (e) { d = null; } let low = false; if (d && d.visible !== false) { poseIt(a, t, d); low = a.rig.worldPos('Head').y < 0.5; }
          if (low && lowA === null) lowA = t; if (!low && lowA !== null) { wins.push(lowA); lowA = null; } }
        if (lowA !== null) wins.push(lowA);
        for (const wa of wins) { const ts = [], Y = { Head: [], Hips: [] }; for (let t = Math.max(s.a, wa - 0.5); t < Math.min(s.b - 1e-6, wa + 0.4); t += 1 / 240) { let d = null; try { d = D.directionAt(id, t, F); } catch (e) { d = null; } if (!d || d.visible === false) continue; poseIt(a, t, d); ts.push(t); for (const b of ['Head', 'Hips']) Y[b].push(a.rig.worldPos(b).y); }
          // (where its fall is ARRESTED: the last instant at which it still falls at 1.5 m/s or more (over a 1/120 s), after which it falls no faster than that for a tenth of a second)
          for (const [bone, kind, what, lim] of [['Hips', 'hipdown', 'hip', 0.4], ['Head', 'helmetdown', 'helmet', 0.4]]) { const y = Y[bone], v = i => (y[i] - y[i - 2]) * 120;
            for (let i = 2; i + 26 < ts.length; i++) { if (y[i] > lim || v(i) > -1.5) continue; let over = true; for (let j = i + 2; j <= i + 26; j += 2) if (v(j) <= -1.5) { over = false; break; } if (!over) continue;
              add(kind, ts[i], `${id}'s ${what} is stopped by the floor (it falls at ${(-v(i)).toFixed(1)} m/s there and at ${Math.abs(v(i + 2)).toFixed(1)} m/s a 1/120 s later; ${(y[i] * 100).toFixed(0)} cm up)`, { who: id, how: `rig: its ${bone}, 240 Hz: the last instant it falls at 1.5 m/s or more` }); break; } } } } } });
  // ---- the ending as end3 re-made it: she is stopped; a visor is struck; his foot leaves the deck; she kicks herself free; her body comes down on the grating --------------
  await tryIt('ending', () => { const p = F.parts.shaft, es = p && p.es, x = X.fall; if (!es || !x || !inFilm(x)) return; const hero = F.actors.glm54, her = F.actors.glm53, ovs = Object.keys(F.actors).filter(id => /^overseer/.test(id)); if (!hero || !her) return;
    const d3 = (p0, q) => Math.hypot(p0[0] - q[0], p0[1] - q[1], p0[2] - q[2]);
    for (const [pa, pb] of pieces(x)) { if (pb - pa < 3) continue; const ts = [], Q = []; let c0 = null;
      for (let t = pa; t < pb - 1e-9; t += 1 / 120) { es.pose(t); const vis = id => F.actors[id].rig.root.visible !== false, P = (id, b) => F.actors[id].rig.worldPos(b).toArray(); let c1 = null; try { c1 = typeof es.clock === 'function' ? es.clock(t) : null; } catch (e) { c1 = null; }
        // (cut: one of the scene's two clocks steps here: the set-up that follows shows another instant, and every rig jumps)
        ts.push(t); Q.push({ cut: !!(c0 && c1 && (Math.abs(c1.d - c0.d) > 0.05 || Math.abs(c1.s - c0.s) > 0.05)), hv: vis('glm53'), chest: P('glm53', 'Spine2'), fl: P('glm53', 'LeftFoot'), fr: P('glm53', 'RightFoot'), la: P('glm54', 'LeftFoot')[1], ra: P('glm54', 'RightFoot')[1], hips: P('glm54', 'Hips'), ov: Object.fromEntries(ovs.filter(vis).map(id => [id, { head: P(id, 'Head'), hips: P(id, 'Hips'), chest: P(id, 'Spine2') }])) }); c0 = c1; }
      const n = ts.length, clean = (i0, i1) => { for (let j = Math.max(1, i0); j <= Math.min(n - 1, i1); j++) if (Q[j].cut) return false; return i0 >= 0 && i1 < n; }, seen = (i0, i1) => { for (let j = Math.max(0, i0); j <= Math.min(n - 1, i1); j++) if (!Q[j].hv) return false; return true; };
      // she is stopped: her chest, having moved at 2.5 m/s or more for a third of a second, moves at under a third of that a 1/60 s later
      let tStop = null; for (let i = 44; i + 4 < n; i++) { if (!seen(i - 44, i + 4) || !clean(i - 44, i + 4)) continue; let fast = true; for (let j = i - 40; j <= i - 4; j += 4) if (d3(Q[j].chest, Q[j - 4].chest) * 30 < 2.5) { fast = false; break; } if (!fast) continue; const v0 = d3(Q[i - 2].chest, Q[i - 6].chest) * 30, v1 = d3(Q[i + 2].chest, Q[i].chest) * 60;
        if (v1 < v0 / 3) { tStop = ts[i]; add('stopped', ts[i], `she is stopped: her chest moved at ${v0.toFixed(1)} m/s and moves at ${v1.toFixed(1)} m/s a 1/60 s later`, { who: 'glm53', how: 'rig: her Spine2, 120 Hz' }); break; } }
      // his foot leaves the deck. Where his hips leave the place they stood in for the last time before he falls (found as the `goes` row is); each ankle's level as he
      // stood (the median from 3 s to 1.5 s before that); the first instant from 1.5 s before it at which an ankle is 2 mm over its level and rising: the step
      // back. And, for information, the instant the OTHER ankle is 3 mm under its level: no foot of his is on the deck
      let dr = -1; for (let i = 72; i < n; i++) if (clean(i - 72, i) && Q[i].hips[1] < Q[i - 72].hips[1] - 0.3) { dr = i; break; }
      let tStep = null, kGo = -1; if (dr > 0) { let j = dr; while (j > 12 && d3(Q[j].hips, Q[j - 12].hips) >= 0.002) j--; kGo = j; }
      if (kGo > 400) { const med = k => { const v = Q.slice(kGo - 360, kGo - 180).map(q => q[k]).sort((p0, q) => p0 - q); return v[Math.floor(v.length / 2)]; }, L0 = med('la'), R0 = med('ra');
        for (let i = kGo - 180; i < Math.min(n - 1, kGo + 60); i++) { const up = Q[i].la - L0 > 0.002 && Q[i + 1].la > Q[i].la ? 'la' : Q[i].ra - R0 > 0.002 && Q[i + 1].ra > Q[i].ra ? 'ra' : null; if (!up) continue;
          tStep = ts[i]; add('stepback', ts[i], `its ${up === 'la' ? 'left' : 'right'} foot leaves the deck (its ankle 2 mm over where it stood, and rising): it steps back`, { who: 'glm54', how: 'rig: its ankles, 120 Hz' });
          const other = up === 'la' ? 'ra' : 'la', lv = up === 'la' ? R0 : L0; for (let j = i; j < Math.min(n, i + 360); j++) { if (Q[j].cut) break; if (Q[j][other] < lv - 0.003) { add('lastfoot', ts[j], 'its other foot has left the deck (its ankle 3 mm under where it stood): no foot of it is on the deck', { who: 'glm54', how: 'rig: its ankles, 120 Hz' }); break; } }
          break; } }
      // a visor is struck: a black unit's head, moving at under 3 m/s, moves at 6 m/s or more a 1/120 s later (between her being stopped and his step)
      if (tStop !== null) for (const id of ovs) { for (let i = 2; i < n; i++) { if (ts[i] < tStop + 0.5 || tStep === null || ts[i] > tStep || !clean(i - 2, i)) continue; const o1 = Q[i].ov[id], o0 = Q[i - 1].ov[id], o9 = Q[i - 2].ov[id]; if (!o1 || !o0 || !o9) continue; const v1 = d3(o1.head, o0.head) * 120, v0 = d3(o0.head, o9.head) * 120;
          if (v0 < 3 && v1 >= 6) { add('struck', ts[i - 1], `${id}'s head is struck: it moved at ${v0.toFixed(1)} m/s and moves at ${v1.toFixed(1)} m/s a 1/120 s later`, { who: id, how: 'rig: its Head, 120 Hz' }); break; } } }
      // she kicks herself free: a black unit's hips, at rest for a tenth of a second (under 0.2 m/s), move at 1.5 m/s or more a 1/60 s later, while one of her feet is within half a metre of its chest
      if (tStep !== null) { let done = false; for (let i = 14; i + 2 < n && !done; i++) { if (ts[i] < tStep || !Q[i].hv || !clean(i - 13, i + 2)) continue; for (const id of ovs) { const o = Q[i].ov[id], o2 = Q[i + 2].ov[id]; if (!o || !o2) continue; let still = true; for (let j = i - 12; j < i; j++) { const u = Q[j].ov[id], w = Q[j + 1].ov[id]; if (!u || !w || d3(u.hips, w.hips) * 120 > 0.2) { still = false; break; } }
            if (still && d3(o2.hips, o.hips) * 60 >= 1.5 && Math.min(d3(Q[i].fl, o.chest), d3(Q[i].fr, o.chest)) < 0.5) { add('kicked', ts[i], `${id} is kicked off: its hips were at rest and move at ${(d3(o2.hips, o.hips) * 60).toFixed(1)} m/s a 1/60 s later, her foot ${(Math.min(d3(Q[i].fl, o.chest), d3(Q[i].fr, o.chest)) * 100).toFixed(0)} cm from its chest`, { who: id, how: 'rig: its Hips, her feet against its Spine2, 120 Hz' }); done = true; break; } } } }
      // her body comes down on the grating: after his step, the last instant at which her chest still falls at 1.5 m/s or more (over a 1/120 s) before it LIES still: it
      // then falls no faster than that for as long as the film watches her (a quarter of a second, or to the next cut if that comes sooner: a twentieth of a second
      // at least), and at the end of that it is under four tenths of the height it has as she stands (the 90th percentile of its height from his step on: she lands
      // on her feet after the kick, and her chest is stopped there too, a metre up). (The film cuts to her hand nine hundredths of a second after she lands, and
      // one of the scene's clocks steps at that cut: a rule that asked for a quarter of a second without a cut found nothing: the build s3_3a.)
      if (tStep !== null) { const hs = []; for (let i = 0; i < n; i++) if (ts[i] >= tStep && Q[i].hv && !Q[i].cut) hs.push(Q[i].chest[1]); hs.sort((p0, q) => p0 - q); const standC = hs.length ? hs[Math.floor(0.9 * (hs.length - 1))] : 1;
        for (let i = 2; i + 6 < n; i++) { if (ts[i] < tStep || !Q[i].hv || !clean(i - 2, i)) continue; const v = j => (Q[j].chest[1] - Q[j - 1].chest[1]) * 120; if (v(i) > -1.5) continue;
          let e = i; while (e + 1 < n && e < i + 30 && !Q[e + 1].cut && Q[e + 1].hv) e++; if (e - i < 6 || Q[e].chest[1] > 0.4 * standC) continue; let over = true; for (let j = i + 1; j <= e; j++) if (v(j) <= -1.5) { over = false; break; } if (!over) continue;
          add('bodydown', ts[i], `her body comes down on the grating: her chest falls at ${(-v(i)).toFixed(1)} m/s there and at ${Math.abs(v(i + 1)).toFixed(1)} m/s a 1/120 s later, and lies ${(Q[e].chest[1] * 100).toFixed(0)} cm up ${((e - i) / 120).toFixed(2)} s on${e < i + 30 ? ', where the film cuts' : ''} (it is ${(standC * 100).toFixed(0)} cm up as she stands)`, { who: 'glm53', how: 'rig: her Spine2, 120 Hz: the last instant it falls at 1.5 m/s or more' }); break; } }
    } });
  // ---- the telephone in the incident file: the glass. files.stateAt(...).pic is the picture of the telephone that the tube draws on that frame: while it buzzes, another
  // one every frame (tr_a.., tr_b..); the call ended (tm_0)
  await tryIt('telephone', () => { if (!F.files || typeof F.filesTime !== 'function') return; const pic = t => { const tf = F.filesTime(t); if (tf === null || tf === undefined || tf < 0) return null; const q = F.files.stateAt(tf); return q && typeof q.pic === 'string' ? q.pic : ''; }, moving = v => typeof v === 'string' && /^tr_[ab]\d+$/.test(v);
    for (const s of ST) { const x = sceneAt(s.a); if (!x || !x.live || x.who !== 'glm54') continue; if (pic(s.b - 1e-3) === null && pic((s.a + s.b) / 2) === null) continue;
      for (const c of changes(t => { const v = pic(t); return v === null ? null : moving(v) ? 'buzz' : v === 'tm_0' ? 'missed' : 'still'; }, s.a, s.b, 1 / 96)) { if (c.to === 'buzz' && c.from !== 'buzz') add('buzz', c.t, 'the telephone on the glass buzzes: its picture is another one on every frame', { how: 'files.stateAt(F.filesTime(t)).pic' });
        if (c.from === 'buzz' && c.to !== 'buzz') add('buzzend', c.t, 'the telephone on the glass lies still again', { how: 'files.stateAt(F.filesTime(t)).pic' }); if (c.to === 'missed') add('callend', c.t, 'the call has ended on the glass (NO ANSWER)', { how: 'files.stateAt(F.filesTime(t)).pic' }); } } });

  rows.sort((p, q) => (p.t ?? 1e9) - (q.t ?? 1e9));
  return { _about: 'Halden v11: what the picture does and when, read off the running film (tools/sound/probe_v11.js): for the check of the sound cues', duration: total, fps: FPS, edl: ST.map(s => [s.a, s.b, r4(s.f)]), rows, notes, ms: { total: Math.round(performance.now() - t00), ...took } };
}

/** The cue sheet alone, as an object { sheet, probe }: what a build asks first. (The probe has a page load of its own: it is slower, and no sound waits on it.) */
export async function both(opts = {}) { const m = await import('/src/film/cues.js'), sheet = await m.sheet(opts); let pr = { skipped: true, rows: [], notes: ['the probe was not run in this page load'] };
  if (opts.probe) { try { pr = await probe(); } catch (e) { pr = { error: e.message, rows: [], notes: ['the probe failed: ' + e.message] }; } } return { sheet, probe: pr }; }
