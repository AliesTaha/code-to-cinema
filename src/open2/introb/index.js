// index.js (v11 introB; the architect wrote it, the subway's builder owns it). INTRO B in the place `open2`: one more system of src/open2/place.js (built last, after the
// subway), and the frame's hooks. The cars' side is hooks.js (donut.js calls it).
//   const ib = await createIntroB(rig, { X });  group.add(ib.group);      ib.update(ts, ctx, cam) every sub-frame, ib.frame(t, cam) once a frame (place.js does both)
//   stateAt(ts) -> { u, f, vf }: the insert's frame (null outside the insert), the flight's frame the place stands at, the voice's frame
//   ib.prepareHolo()   the hologram's own still for the frame (film.js awaits it after clipscreen's prepare)        ib.look(lookP, t, fog)   place.js's grade calls it
// v11 introB metro, ROUND FOUR: THE HOLOGRAM IS MOUNTED (src/open2/holo/, the swarm `holo`'s module, copied in): its one line stands where the stand-in billboard stood.
// ?k={"introB":{"standin":1}} gives the round-three stand-in (billboard.js + aurora.js) instead; if the hologram fails to build, the stand-in is built and the page says so.
import * as THREE from 'three';
import { IB, voiceFrameOfPage } from './cut.js';
import { initClip, SHARED } from './clipscreen.js';
import { holoFrameOf, hOfU } from './plan.js';
import { createDust } from './dust.js';      // v11 introB metro, round five
export async function createIntroB(rig, { X }) {
  const K = (rig.K && rig.K.introB && typeof rig.K.introB === 'object' ? rig.K.introB : {}), group = new THREE.Group(); group.name = 'open2-introb';
  if (X.open2.a !== IB.T0 || Math.round((X.open2.b - X.open2.a) * 24) !== IB.FLIGHT) console.error(`[introB] cut.js IB.T0 / IB.FLIGHT (${IB.T0}, ${IB.FLIGHT}) are not the film's (${X.open2.a}, ${(X.open2.b - X.open2.a) * 24}): THE LIPS WILL NOT MATCH`);
  await initClip({ dir: K.dir });
  const stateAt = ts => { const inI = ts >= IB.a - 0.5 && ts < IB.b + 0.5; return { u: inI ? (ts - IB.a) * 24 : null, f: rig.frameOf(ts), vf: voiceFrameOfPage(ts) }; };
  let bb = null, au = null, holo = false;
  if (!K.standin) try { bb = await (await import('../holo/api.js')).asBillboard(rig, { K: { ...(rig.K || {}), ...K }, clip: SHARED, hOf: s => holoFrameOf(s) }); holo = true; group.add(bb.group); if (bb.holo && bb.holo.late && rig.late) rig.late.add(bb.holo.late); }
    catch (e) { console.error('[introB] THE HOLOGRAM FAILED TO BUILD (the stand-in billboard is built instead): ' + e.message, e.stack); bb = null; }
  // v11 introB metro, ROUND FIVE: (a) THE PLACE COMES BACK EARLY. The hologram's api.js dims the place while it stands (the wall's panes to 0.3, the sodium to 0.02, the
  // haze up to 3.8 times) and gives it back over h 290 .. 336: with the lens turned from the gold that left frames 939 .. 995 near-black, then a dim wall of dots. Here the
  // place's own clock (placeAt's h) runs ahead from h 250 and is at its end by h 268 (the through): the city and the Halden wall are lit when the lens turns to them.
  // ?k={"introB":{"placeTheirs":1}} leaves it as the swarm has it. (b) THE GOLD DUST (dust.js) from the burst to the join.
  if (holo && bb.holo && bb.holo.placeAt && !K.placeTheirs) { const pa = bb.holo.placeAt, sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); }; bb.holo.placeAt = h => pa(h === null || h === undefined || h < 284 ? h : h + (340 - h) * sm((h - 284) / 18)); }      // v11 holoflight4: (was 250 .. 268: the place's lights came back in the middle of the pause, a lit beige wall and tower from page 87142 behind the hand; now from h 284, as the lens leaves the hold for the ray)
  const dust = holo && !K.noDust ? createDust(rig, { K }) : null; if (dust) group.add(dust.points);
  const dustAt = s => { if (s.u === null || s.u === undefined) return 0; const h = hOfU(s.u), a = Math.min(1, Math.max(0, (h - 224) / 26)), b = Math.min(1, Math.max(0, (IB.N - 2 - s.u) / 22)); const w = Math.min(1, Math.max(0, (h - 254) / 6)) * Math.min(1, Math.max(0, (292 - h) / 14)); const run = Math.min(1, Math.max(0, (240 - h) / 6)) /* v11 holoflight2: THE GOLD DUST GOES OUT BEFORE THE RAY STANDS (h 234 .. 240; the owner, 1 Dec 18:30: a clean dark night, the ray, the window; `introB.dustRun` = its level on the ride, 0) */; return (run + (1 - run) * (K.dustRun ?? 0)) * a * a * (3 - 2 * a) * b * b * (3 - 2 * b) * (1 + 2.2 * w + 4.0 * Math.max(0, 1 - Math.abs(h - 263) / 7)) /* (round seven: and more again in the three frames 939 .. 941, h 262 .. 265) */ /* v11 introB metro, round six: (three times the dust in the whip of the turn, h 254 .. 292: with live's copy of the hologram those frames had nothing else lit) */; };
  if (!bb) try { const { createBillboard } = await import('./billboard.js'), { createAurora } = await import('./aurora.js');
      bb = await createBillboard(rig, { K: { bbZoom: 1, bbFocus: [0.5, 0.5], bbHaze: 0.022, bbWall: 0.42, bbGain: 6.2, bbGrid: [1920, 1080], bbNo: 'water,wall', ...K } }); group.add(bb.group); au = createAurora(bb, { W: IB.BB.w, H: IB.BB.h, R: IB.BB.R, K }); }
    catch (e) { console.error('[introB] billboard FAILED: ' + e.message, e.stack); }
  const auOn = s => (s.u === null ? 0 : s.u >= IB.BEAT.blank ? Math.max(0, 1 - (s.u - IB.BEAT.blank) / 6) : Math.min(1, Math.max(0, (s.u - IB.BB.strike[0]) / (IB.BB.strike[1] - IB.BB.strike[0]))));
  console.log(`[introB] ON: insert ${IB.N} frames at page ${IB.a}, voice at u ${IB.V}, flight ${IB.J1} -> ${IB.J2}; ${holo ? 'THE HOLOGRAM is mounted (h = u - ' + IB.H0 + ')' : 'the STAND-IN billboard'}`);
  return { group, billboard: bb, holo, stateAt,
    update(ts, ctx, cam) { const s = stateAt(ts); if (bb) bb.update(ts, ctx, cam, s); if (dust) dust.update(dustAt(s), s.u === null ? 0 : s.u / 24, rig.engine && (rig.engine.height || (rig.engine.width || 1280) * 9 / 16)); if (au) au.update(auOn(s), s.u === null ? 0 : s.u / 24, s.u === null ? (s.f >= IB.J2 - 1 ? 1 : 0) : Math.min(1, Math.max(0, (s.u - IB.BEAT.blank) / 5))); },
    frame(t, cam) { const s = stateAt(t); if (bb && bb.frame) bb.frame(t, cam, s); },
    prepareHolo() { return holo && bb.prepare ? bb.prepare() : null; },
    /** place.js's grade: the hologram's own changes to the film's look and to the place's haze while it stands */
    look(lookP, t, fog) { if (!holo) return; const s = stateAt(t); if (holoFrameOf(s) === null) return; try { if (bb.look) bb.look(lookP, s); if (fog && bb.air) fog.level *= bb.air(s); } catch (e) {} },
    stats: () => ({ still: SHARED.still, holo, billboard: bb && bb.stats ? bb.stats() : null }) }; }
