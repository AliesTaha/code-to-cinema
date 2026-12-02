// parshots.js (v11 owner18, piece "par"): the cameras, the light and the dressing of the three bands in which DeepSeek, Kimi and GLM 5.3 change their answers at once
// (times and the cut: src/film/partime.js; the acting: src/film/choice.js `par`). Like choiceshots.js it imports nothing that only a browser can load.
//   choiceshots.js:  choiceShots() ends with ...parShots({ faceS, hook }); CHOICE_LIGHT, CHOICE_FINE and CHOICE_HIDE take PAR_LIGHT, PAR_FINE and PAR_HIDE
// THE CUT TAKES THE MIDDLE THIRD OF THE HEIGHT OF EACH FRAME (a band 16 : 3): whatever matters stands on the frame's middle line, and what is over and under the
// band is never seen.
import { T, X } from './story.js';
import { ramp, lerp } from './util.js';
import { PAR } from './partime.js';

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], nrm = a => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const RAD = Math.PI / 180, smooth = u => u * u * (3 - 2 * u);
// The sheet (mm on the paper, as shots.js sheetCam): the ten boxes stand in a column at x = 121, the first at y = 34.7, one every 13.1 (measured on kimi_sheet).
const BOX_Y = n => 34.7 + 13.1 * (n - 1);
// Each one's strikes: the first and the last box it strikes, and the story seconds (after its own sheet shot's first instant, T[id] + 5.0) between which its pen goes
// from the one to the other.
const STRIKES = { deepseek: { boxes: [1, 10], t: [-0.3, 1.6] }, kimi: { boxes: [6, 10], t: [0.0, 1.7] }, glm53: { boxes: [2, 10], t: [0.0, 1.75] } };
// eyes: where the lens stands (metres to the paper side of its desk's middle, over its eyes' home, before them), mm of lens; sheet: metres of paper across the frame
// (the band is 0.1875 of that high), the sheet point at the frame's middle across (mm: the column stands a little left of the band's middle, the workings to its left, the hand and the arm come in over
// the dark desk on the right, whose edge is the band's right end), mm of margin kept between the band's edge and the middle of the first / last box struck
const SET = { eyes: { side: { deepseek: 0.12, kimi: 0.0, glm53: -0.3 }, lift: 0.07, dist: 0.84, push: 0.03, focal: 85, follow: 1 }, sheet: { w: 0.30, x: 130, focal: 70, tilt: 25, margin: 9, push: 0.006 } };

/** The answer column from above for a band: shots.js sheetCam's own sums (the paper's lines level in the frame, the lens tipped `tilt` degrees to the sheet's left,
 *  away from the writing hand), with the paper's middle line (y) on the frame's middle line. */
const sheetBand = (A, id, { x, y, w, focal, tilt, fy }) => { const c = A.sheet(id, x, y, 0), R = nrm(sub(A.sheet(id, 148, 105, 0), A.sheet(id, 0, 105, 0))), dist = w * focal / 36;
  const pos = add(c, mul(add(mul(R, -Math.sin(tilt * RAD)), [0, Math.cos(tilt * RAD), 0]), dist)), z = nrm(sub(pos, c)), xr = nrm(sub(R, mul(z, dot(R, z))));
  return { pos, look: c, up: cross(z, xr), focal, fstop: 5.6, focusOn: A.sheet(id, 121, fy, 0), sway: 0.0004 }; };

/** The six shots (two for each band), for shots.js SHOTS. kit: { faceS (choiceshots.js: shots.js face() with the sideways aim held at the head's joint), hook }. */
// v11 par2: (review24, findings 22 to 24: "three bands at different scales/offsets"; "crop slices SUBMIT YOUR ANSWERS BELOW, SECTION stub"; "bright sliver at left edge
//  of each band; seams at different rows") ONE SET-UP FOR ALL THREE BANDS of each kind.
//  eyes: the lens stands square before the middle of ITS eyes and goes with them (it does not stand on the desk any more): the same lens, the same distance in head
//   sizes (dist x the candidate's scale: DeepSeek 1.02, Kimi 1, GLM 5.3 0.95), the eyes' middle on the band's middle line and on the frame's middle across, in every frame.
//   What a head does is still seen: the visor turns and bows round eyes that hold their place, and the eyes themselves go to the side and down on the glass.
//  glass: the marks and the score are ONE frame width on the glass (w), one push through both, each centred on its own thing: the row of ten boxes with their marks
//   (the boxes and the marks under them: raster rows 75 to 128 of 320: middle 101.5) and the score box (rows 183 to 283: middle 233): the cut from the one to the other changes nothing but the thing.
//   w 0.332 to 0.326: the monitor's dark body is 0.333 m across from where the lens stands; a wider frame (it was 0.35 to 0.338) sees the lit hall past its edge:
//   that was the bright strip at each band's left end. The score box is nine tenths of the band's height at that width and cannot have more air round it.
//   hold 'code' (?k={"parMarks":{"hold":"code"}}; builder clear4's wish): the row AND the code field under it (rows 75 to 169: middle 122), as wide as the monitor's body lets a frame be: it holds them whole with four rows to spare, no more.
const SET2 = { eyes: { side: 0, lift: 0.035, dist: 0.42, push: 0.015 /* v11 par7: (were lift 0.07, dist 0.84, push 0.03; 0.31 was tried and laid in: the eyes filled the band's height, soft, cut by its edges: too near; review27 N57 / new 61: "three white visors on black ending at different x with ragged stepped sides; the composition starts 250 px right of centre and slides left") TWICE AS NEAR: a band is the dark glass and its two eyes from edge to edge; the helmet's white sides, which stood at three places and slid as the lens held the eyes, are out of the band */, focal: 85, sway: 0.0003, rise: { deepseek: 0.0108, kimi: 0.0128, glm53: 0.0128 } /* the lit eyes' own middle stands this far (x scale) over shots.js's eye point: measured on the plates (39, 46, 46 rows of 720) */ }, glass: { w: 0.245, push: 0.004 /* v11 par7: (were 0.332, 0.006; review27 new 61: "a third of the frame is black pillars: fill the width") the glass itself is 0.224 m: a band is the glass from side to side and 21 mm of its dark surround; nothing of the hall can stand in it (the shots are `bare`). The score box's frame does not fit a band that near: gui.js `bandBox` */, focal: 60, row: 91 /* v11 par7: (was 100) the name (rows 58 to 68, gui.js) and the row */, row_par6: 100 /* v11 par5: (was 101.5; 94 was tried and left the window's own rule, a line of the candidate's colour, on the band's top row in the laid-in film) the name stands over the row now (gui.js): capitals on rows 52 to 62, the marks end at 128 */, rowCode: 122, wCode: 0.333, box: 233 } };      // v11 par2:
const vOf = row => 1 - row / 160;      // v11 par2: a raster row (0 .. 320, from the top) as the glass's v (1 .. -1)
const hook_ = n => { try { return (globalThis.film && globalThis.film.K && globalThis.film.K[n]) || {}; } catch (e) { return {}; } };      // v11 par2:
/** v11 par2: which of the form a marks band holds: 'row' (the ten boxes and their marks alone: the heading over them and the code field and the button under them
 *  are not drawn while such a band is on: film.js, gui.js `rowAlone`), 'code' (the heading alone is not drawn), 'all' (the form as it is: the old band). */
export const parMarksHold = () => hook_('parMarks').hold || 'row';      // v11 par2:
/** v11 par3: how far the lit eyes stand from their place of rest on the visor (world metres), read from the unit as the page has posed it: its eyeLook (x to ITS left,
 *  y up) times the emitters' travel, turned with its head. k: how much of it (1 = all; ?k={"parEyes2":{"gaze":0}} = par2's frame). */
const litShift = (id, s, k) => { try { const a = globalThis.film.actors[id], lk = a.look.uniforms.eyeLook.value, q = a.rig.worldQuat('Head'), v = [LIT.sx * LIT.x * lk.x * s * k, LIT.y * lk.y * s * k, 0];
    const tx = 2 * (q.y * v[2] - q.z * v[1]), ty = 2 * (q.z * v[0] - q.x * v[2]), tz = 2 * (q.x * v[1] - q.y * v[0]); return [v[0] + q.w * tx + q.y * tz - q.z * ty, v[1] + q.w * ty + q.z * tx - q.x * tz, v[2] + q.w * tz + q.x * ty - q.y * tx]; } catch (e) { return [0, 0, 0]; } };      // v11 par3:
const LIT = { x: 0.012, y: 0.009, sx: 1 };      // v11 par3: (sx: +1 if the head's own x is its left)
// v11 par3: (review25 B8: "a seam slices the workings row") THE SHEET BANDS REST, THEY DO NOT TRAVEL. A band that goes down the column evenly always has a row of sums
//  or a box under its edge. On the printed form (mm: boxes 9.2 high every 11.6 from 37; the workings' ink 38.8 to 102.8 without a clean gap that is also a gap of the
//  boxes) the only places where an edge cuts neither a box nor a line of sums are 33.3-36.85, 104.35-106.6, 115.95-118.2, 127.55-129.8, 139.15-141.4 and under 150.75.
//  So: two rests, 70 mm of the form high: A = 35.3 to 105.3 (boxes 01 to 06 whole, the sums whole), B = 105.3 to 175.3 (boxes 07 to 10), and ONE quick move from A
//  to B (0.2 s) as the pen leaves box 06. Square on (no tilt: a tipped lens lets the rows run out of level by a millimetre at the frame's ends). The price: the
//  frame is 0.422 m of desk wide (it was 0.30): the letters are 0.71 of their size (a box 47 rows of 1080 high; it was 67). ?k={"parSheet":{"travel":1}} = the travelling band.
//  (A.sheet takes the form's own mm: deskset.js sheetToWorld. BOX_Y above, 34.7 + 13.1 n, was measured on a picture and is not the form's: a box's middle is 41.6 + 11.6 (n - 1).)
const SHEET2_PAR3 = { w: 0.4222, restA: 70.3, restB: 140.3, at: { deepseek: 6.6, kimi: 6.6, glm53: 7 } };      // v11 par4: (par3's two rests of 70 mm: boxes 01 to 06, 07 to 10; ?k={"parSheet2":{"par3":1}} with ?k sheetOld)
// v11 par4: with the clean edge at 93.9 mm (direction.js: the friends' sums moved) a band is 58.6 mm of the form: A = 35.3 to 93.9 (boxes 01 to 05), B = 93.9 to 152.5
//  (boxes 06 to 10, and nothing under them: the blank third and the office's box are out). w 0.3534: the letters are 0.85 of their first size. Kimi strikes 06 to 10: its band rests on B throughout.
// v11 par5: ONE BEAT: the two bands that move (DeepSeek's and GLM 5.3's) move on the SAME frame, `beat` seconds into the stretch (2.40 s = frame 57 or 58 of 88:
//  DeepSeek's pen has just left box 05, GLM 5.3's has just reached box 06), not each as its own pen leaves box 05 (frames 60 and 52). Kimi strikes 06 to 10 only:
//  its band is on the second rest from the cut, with the second sum to read. ?k={"parSheet2":{"beat":0}} = each at its own moment.
// v11 par8: AN OFFER, OFF BY DEFAULT (?k={"parSheet2":{"close":1}}): ONE STRIKE AT A TIME. The same two rests and the same beat, but a band holds THREE boxes, close
//  (0.21 m of desk: a struck letter is 1.67 times its size in the five-box band), and nothing but the answer column and the hand: the sums are out of the frame.
//  Each band rests where ITS pen works: DeepSeek 01-03 then 06-08, GLM 5.3 02-04 then 06-08, Kimi 04-06 (its hand waiting) then 06-08. Not every strike is in a
//  band then (DeepSeek's 04, 05, 09, 10; GLM 5.3's 10; Kimi's 09, 10 fall outside): the price of the size. mid: the box on the band's middle line.
const SHEET2_CLOSE = { w: 0.21, x: 193, xA: 0, mid: { deepseek: [2, 7], kimi: [5, 7], glm53: [3, 7] } };      // v11 par8:
const SHEET2 = { xA_par5: 1, xA: -2.47 /* v11 par5: (review26 N12: "the middle sheet sits about 15 px right of the others") a sheet lies a little askew under the lens: at the first rest its left edge stood 15 columns of 1920 left of where it stands at the second (measured: 222 and 237). On the first rest the lens stands 2.47 mm to the left: one paper edge for the three bands on either rest */, beat: 67 / 24 /* v11 par7: (was 58 / 24) 33 frames after the cut to the sheets (frame 34), 33 before the stretch's end */, w: 0.3534, restA: 64.6, restB: 123.2, at: { deepseek: 5.6, kimi: 5.6 /* v11 par7: (was 0: its band stood on the second rest throughout) */, glm53: 5 }, w_par3: 0.4222 /* (the picture is 1.117 times larger in the frame's middle than the lens's sums say: measured, 3.79 rows of 720 a mm at 0.3776: a band is 165.8 mm of the form for a metre of w) */, x: 74 /* v11 par7: (was 118; review27 new 36: "the bands' pictures end at different x on the right (about 1650, 1800, 1860) with black beyond": the three desks' right edges) the lens stands 44 mm further left: no desk's edge is in a band, the frame's own edge is the one right edge, and the sheet is in the middle of the band */, tilt: 10 /* v11 par7: (was 0) the pen's hand lay over the box it had just struck: the lens is tipped ten degrees to the sheet's left (the film's own sheet shots are tipped 25): the hand slides half a box to the right and the struck letter and the new one stand beside it. At ten degrees a row runs out of level by 0.4 mm across the sums: the bands' edges still cut nothing (pairs: lab/v11/fix/par7/strips). ?k={"parSheet2":{"tilt":0}} = square on */, focal: 70, whip: 0.2, k: 1, y0: 0, f0: 0 };      // v11 par3:
export function parShots({ faceS, hook, eyes, scale = {} /* v11 par2: eyes, scale */ }) { const S = [];
  for (const id of PAR.order) { const x = X['par_' + id], k = id[0], cut = x.a + PAR.cut[id] / 24, s1 = T[id] + 5.0, K = STRIKES[id];
    // its eyes: both in the band, the visor from rim to rim; the lens goes up and down with them (a head that bows to its sheet stays in the band) and holds sideways
    S.push({ bare: true, alone: true /* v11 par5: (review26 N57: "the middle band's picture stops 25 to 60 px short of the right frame edge": Kimi's band had black behind it where the other two had the hall) the three pairs of eyes stand on the SAME ground: no hall and no crowd behind any of them */, name: `par_${k}_eyes`, a: x.a, b: cut, spp: 64, focusId: id, cam: (t, A) => { const o = { ...SET.eyes, ...hook('parEyes') };
      if (o.old || !eyes) return faceS(A, id, t, x.a, cut + 0.4, { side: (o.sideAll ?? o.side[id]), lift: o.lift, dist: o.dist, push: o.push, focal: o.focal, ex: 0.5, ey: 0.5, follow: o.follow, fstop: 4 });
      // v11 par2: (it was the line above: the lens on the desk, 0.12 / 0 / -0.3 m to the side of the three, 0.84 m before where a candidate of scale 1 has its eyes. ?k={"parEyes":{"old":1}} = that)
      const q = { ...SET2.eyes, ...hook('parEyes2') }, s = scale[id] || 1, e = eyes(A, id), d = (q.dist - q.push * ramp(t, x.a, cut + 0.4)) * s;      // v11 par2:
      const up = (q.rise[id] ?? 0.012) * s, c0 = [e[0], e[1] + up, e[2]];      // v11 par2:
      // v11 par3: (review25 B8, #22: "the green eyes ~110 px left of the other two until about 0.6 s in") the lens held the point of the visor the eyes rest on; a look
      //  to the side moves the LIT eyes on the glass (androidlook.js: eyeLook x 12 mm, y 9 mm, x scale), so a glancing pair stood beside the other two. Now the lens
      //  holds the lit eyes themselves: the three pairs stand on one vertical line in every frame, and a glance is seen as the visor going the other way round them.
      const g = litShift(id, s, q.gaze ?? 1), c = add(c0, g);      // v11 par3:
      return { pos: [c[0] + q.side * s, c[1] + q.lift * s, c[2] - d], look: c, focal: q.focal, fstop: 4, focusOn: add(e, [0, 0, 0.012]), sway: q.sway }; } });      // v11 par2: // v11 par3: (pos and look from c)
    // its sheet: the band goes down the column with its pen, from the first box it strikes to the last, each of them `margin` inside the band at its end of the way
    // v11 par5: (review26 N12: "each jump a one-frame streak smear with a ghosted hand ... one common frame") THE MOVE IS A CUT. A band that moves is two shots, the second
    //  from the beat on (`par_?b_sheet`): the engine's shutter never straddles two shots, so no frame holds both rests. (A slide of 0.2 s was three or four smeared frames.)
    //  ?k={"parSheet2":{"beat":0}} = each band slides as its own pen leaves box 05, as par4 had it.
    const sheetCam = (t, A) => { const o = { ...SET.sheet, ...hook('parSheet') }, st = x.at + (t - x.a) - s1, ul = ramp(st, K.t[0], K.t[1]), u = 0.5 * (ul + smooth(ul)) /* (half even, half eased: the paper goes under the lens at 1.25 of its mean speed at most, so that the frames' own blur leaves the letters whole) */, in_ = ramp(t, cut, x.b + 0.3), w = o.w - o.push * in_, half = 0.5 * 0.1875 * w * 1000;
        const ya = BOX_Y(K.boxes[0]), yb = BOX_Y(K.boxes[1]), y0 = ya + half - o.margin, y1 = Math.max(y0, yb - half + o.margin);
        if (!o.travel) { const h2 = hook('parSheet2'), q = { ...SHEET2, ...(h2.par3 ? SHEET2_PAR3 : {}), ...h2 }, ts = K.t[0] + (q.at[id] - K.boxes[0]) / (K.boxes[1] - K.boxes[0]) * (K.t[1] - K.t[0]), m = q.beat && q.at[id] > 0 ? (t - x.a >= q.beat - 1e-6 ? 1 : 0) /* v11 par5: */ : smooth(ramp(st, ts - q.whip / 2, ts + q.whip / 2)), cl = q.close ? SHEET2_CLOSE : null /* v11 par8: */, yf = cl ? 41.6 + 11.6 * (cl.mid[id][m ? 1 : 0] - 1) : lerp(q.restA, q.restB, m), toA = f => q.y0 + (f - q.f0) * q.k;      // v11 par3:
          return { ...sheetBand(A, id, { x: cl ? cl.x : q.x + (1 - m) * (q.xA || 0) /* v11 par5: */, y: toA(yf), w: cl ? cl.w : q.w, focal: q.focal, tilt: q.tilt, fy: toA(yf) }), sway: 0 }; }      // v11 par3: (no sway: an edge stands a millimetre from a box)
        return sheetBand(A, id, { x: o.x, y: lerp(y0, y1, u), w, focal: o.focal, tilt: o.tilt, fy: lerp(ya, yb, u) }); };
    const beatAt = x.a + SHEET2.beat, two = SHEET2.at[id] > 0 && beatAt > cut + 1e-6 && beatAt < x.b - 1e-6;      // v11 par5:
    S.push({ noRim: true, noCrt: true /* v11 par7: (its own monitor stands at the band's left end: a slanted line of its colour in the laid-in film) the monitor is not drawn in a band of its sheet: film.js */, name: `par_${k}_sheet`, a: cut, b: two ? beatAt : x.b, spp: 56, focusId: id, cam: sheetCam });      // v11 par5: (b was x.b)
    if (two) S.push({ noRim: true, noCrt: true /* v11 par7: */, name: `par_${k}b_sheet`, a: beatAt, b: x.b, spp: 56, focusId: id, cam: sheetCam }); }      // v11 par5:
  // v11 owner21 clear2: its glass, square on: the score box of its hand-in across the band (the box is 100 of the raster's 320 rows high: the band takes it and a little
  //  of the form over it). u, v: the box's middle on the raster (-1..1); w: metres of glass across the frame. ?k hook 'parScore'.
  for (const id of PAR.order) { const x = X['pars_' + id], k = id[0];
    // v11 owner27 clear3: first its ten answers as the form marked them: the row of boxes across the band, a tick or a cross under each (src/screen/gui.js _form)
    S.push({ noRim: true /* v11 par5: film.js */, bare: true /* v11 par3: film.js: the hall is not drawn behind its monitor */, name: `par_${k}_marks_insert`, a: x.a, b: x.a + PAR.marks / 24, spp: 40, focusId: id, cam: (t, A) => { const g = SET2.glass, code = parMarksHold() === 'code', o = { u: 0, v: vOf(code ? g.rowCode : g.row), w: code ? g.wCode : g.w, push: g.push, focal: g.focal, ...hook('parMarks') } /* v11 par2: (were v 0.437, w 0.27, and a push of 0.008 over this shot alone: the heading cut through at the band's top, a stub of SECTION at its foot) */, s = A.screen(id), r = nrm(cross([0, 1, 0], s.n)), up = cross(s.n, r), m = ramp(t, x.a, x.b + 0.3) /* v11 par2: (was x.a + PAR.marks / 24 + 0.3) one push through the marks and the score */;
        const c = add(add(s.c, mul(r, o.u * 0.112)), mul(up, o.v * 0.082)), w = o.w - o.push * m; return { pos: add(c, mul(s.n, w * o.focal / 36)), look: c, focal: o.focal, fstop: 5.6, focusOn: c, sway: 0.0004 }; } });
    S.push({ noRim: true /* v11 par5: film.js */, bare: true /* v11 par3: film.js: the hall is not drawn behind its monitor */, name: `par_${k}_score_insert`, a: x.a + PAR.marks / 24 /* v11 owner27 clear3: (was x.a) */, b: x.b, spp: 40, focusId: id, cam: (t, A) => { const g = SET2.glass, o = { u: 0, v: vOf(g.box), w: g.w, push: g.push, focal: g.focal, ...hook('parScore') } /* v11 par2: (were v -0.468, w 0.35, push 0.012) */, s = A.screen(id), r = nrm(cross([0, 1, 0], s.n)), up = cross(s.n, r), m = ramp(t, x.a, x.b + 0.3);
        const c = add(add(s.c, mul(r, o.u * 0.112)), mul(up, o.v * 0.082)), w = o.w - o.push * m; return { pos: add(c, mul(s.n, w * o.focal / 36)), look: c, focal: o.focal, fstop: 5.6, focusOn: c, sway: 0.0004 }; } }); }      // v11 owner21 clear2:
  return S; }

/** Rows for lighting.js SHOTS: the eyes as the three panels just before them (choiceshots.js CHOICE_LIGHT ch_pL: no pendant, no desk lamp of the rows behind and no
 *  board in or round a head); the sheets as every sheet of the film. */
const EYES = { kind: 'face', door: 0.05, lobby: 0.3, tele: 0, scr: 0.7, pend: 0, lamps: 0 };
export const PAR_LIGHT = { par_d_eyes: EYES, par_k_eyes: EYES, par_g_eyes: EYES, par_d_sheet: { kind: 'paper' }, par_k_sheet: { kind: 'paper' }, par_g_sheet: { kind: 'paper' }, par_db_sheet: { kind: 'paper' }, par_gb_sheet: { kind: 'paper' } /* v11 par5: */ };
/** The shots in which a candidate wears the fine helmet (film.js FINE_SHOTS). */
export const PAR_FINE = ['par_d_eyes', 'par_k_eyes', 'par_g_eyes'];
/** The crowd's sitter straight behind each (film.js: crowd instance 204 behind GLM 5.3, 205 behind Kimi, 206 behind DeepSeek): a second helmet behind the first. */
export const PAR_HIDE = { par_d_eyes: [206], par_k_eyes: [205], par_g_eyes: [204] };
