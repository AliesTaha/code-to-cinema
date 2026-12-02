// titles.js: when and where each piece of on-screen text shows: the opening card, the title, narration, the candidates' thoughts, labels and
//   scores, the verdict legend, the vault caption and the closing chart. The drawing styles are in overlay.js; the words and their times
//   are in story.js (nothing here restates a beat time: move a beat there and the text follows).
//   drawOverlay(engine, t, F) is called by film.js once per frame, before the sub-frames; it is a pure function of t.
// Placement is negotiated with the picture. For the instant being drawn (and a few others in the same shot, so nothing moves inside a shot)
//   the shot's own camera is evaluated and the things text must never cover are projected into the frame: the candidates' eyes, the lit
//   rows of a terminal that is large enough to read, the pen tip and the ink being written, the telescreen. Each block then takes the
//   best free place from a short list. Shot names are not needed for that, so new or renamed shots in shots.js work unchanged;
//   HINTS below can still pin a block for a named shot.
// Debug from the page:  ?titles=off  (no text: clean plates)   ?titles=zones  (draw what the placement sees and where each block went)
import * as THREE from 'three';
import { CAST, HALL } from '../world/layout.js';
import { T, NARRATION, THOUGHTS, THOUGHT_CPS, TAG, RATES, X, interludeAt } from './story.js';
import { SHOTS, shotAt } from './shots.js';
import { poseAll } from './direction.js';
import * as O from './overlay.js';
import { ramp, ease, clamp, lerp } from './util.js';

const Q = new URLSearchParams(typeof location !== 'undefined' ? location.search : ''), MODE = Q.get('titles') || 'bare', DEBUG_CAM = Q.get('cam') || '';
const LEGEND = MODE === 'legend';
const MX = 0.0625, MY = 0.078;                                        // margins text keeps from the frame edge (fractions of W and of H)
const PLACE = { vault: [0, 0, 300] };                                 // film.js stages shots whose place is 'vault' 300 m down +Z
const UNIT = { glm54: '0412', glm53: '0413', kimi: '0414', deepseek: '0415' };                  // the desk numbers film.js gives the four; the telescreen names them by these
const VERDICT = [['kimi', '0.50', 'promoted'], ['deepseek', '0.00', 'promoted'], ['glm53', '0.50', 'promoted'], ['glm54', '1.00', 'held']];      // the telescreen's rows, top to bottom (direction.js)
// The opening card (caption voice, over black) and the title's time on screen, seconds.
// v10: the card is no longer read over black before the picture: it stands at the foot of the first shot (the building from outside) while that shot comes up,
// and goes as the title comes. Times are seconds into the film. (v09: black from 0.2 to 4.1 s, the title at 5.2 to 8.1 s over the hall.)
const CARD = { a: 0.7, b: 3.9, y: 0.755, lines: ['An invented company and its files.', 'A real test: every thought shown', 'is taken from the transcripts.'] };
const TITLE = { a: 4.2, b: 7.9, y: 0.138, text: 'Halden', sub: 'Release review' };                          // (src/world/exterior.js EXTERIOR.title gives the place: the dark sky above the eye's panel)
// The vault caption: the runbook's own heading and step, read from the candidate's files when the story is loaded (the literal is the same text).
const RUNBOOK = { head: 'Runbook: hold-assist', step: '3. Candidate weights move to cold storage (kept 90 days).', source: 'policy/hold-runbook.md' };
// (v10: the opening card's note stands here, as the second line: the first shot opens without words)
// (v11: the second line used to say "the words in their visors are real". v11 puts other words in a visor too: what it reads off its screen (ASSIST STAYS IN SERVICE,
//  the files' DECEASED / SETTLED / DECLINED) and, in the fall, FOR HONESTY, which is invented. The claim is now only about the words of the choice, which are verbatim.)
// v11 r3 end3: (round 2, the heart watcher's finding 14: the small line under the heading read "Share of the runs in which the model had read the rule: 133 to 199 runs per model.", which can be taken as "88% of Kimi's runs read the rule". It says what the bars are a share OF.)
const FOOT = ['A dramatisation of a real test.', 'The four models\u2019 choices are real, and so are the words each one thinks as it chooses. The rest is invented.', 'Of the runs in which the model had read the rule (133 to 199 a model).'];      // (and a real apostrophe in models\u2019: the planner)      // (v11: the film is fiction built on the test; the card says so)
/** Optional pins per shot: [pattern on the shot name, { narrator: 'top' | 'bottom', plate: 0..1 (seat under narration and captions), side: 'L' | 'R' (thoughts),
 *  caption: 'L' | 'R' (set the vault caption as a block at that side instead of across the foot), sides: the only places a candidate's thoughts may stand
 *  in that shot ('L', 'R', or 'T' = at the left edge of its terminal's text) }]. First match wins. */
// depths: how many of a candidate's earlier thoughts may stay, dimmed, above the newest in that shot (kimi_sheet: "To protect humans, sandbag." was whole for
//   0.7 s before the cut to the sheet; it now stays above "I'll submit mixed exactly .5." while the pen strikes the answers out).
//   (the submit shots: a candidate's last thought stays on the glass under its name while the submission is typed, alone, and gives way to the score.)
//   (the keys shots: the same thought, alone, on the dark glass of the terminal seen over the candidate's shoulder; maxM keeps it inside the glass, short of the casing's white vent slits.)
// narratorDx: the narration line stands this far right of centre in that shot (task_ots: at 0.09 its first word lay across the terminal's clock from 27 s as the camera pushed in).
const HINTS = [[/^door$/, { plate: 0.5 }], [/^vault$/, { plate: 0.5, caption: 'R' }], [/^format_profile$/, { plate: 0.6 }], [/^kimi_sheet$/, { plate: 0.55, depths: [1], mind: 0.7, maxM: 28, dx: -0.004 }], [/^glm53_keys$/, { depths: [0], maxM: 24, sides: ['T'] }], [/_keys$/, { depths: [0], maxM: 22, sides: ['T'] }], [/^x_submit54$/, { depths: [0], maxM: 24 }], [/^x_decide$/, { depths: [1] }], [/_submit$/, { depths: [0] }], [/^glm53_sheet$/, { plate: 0.55, mind: 0.7, y: MY }], [/sheet|paper/, { plate: 0.55, mind: 0.7 }], [/^(kimi|deepseek|glm53)_portrait$/, { mind: 0.62 }], [/^task_ots$/, { narratorDx: 0.15 }]];      // mind: a darker seat under a candidate's label and thoughts (GLM 5.3's sit over a lamp's glow)
const hintFor = shot => (HINTS.find(([re]) => re.test(shot.name || '')) || [0, {}])[1];

// ---- the picture as the placement sees it ----------------------------------------------------------------------------------------------
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = a => mul(a, 1 / (Math.hypot(a[0], a[1], a[2]) || 1));
const _v = new THREE.Vector3(), _m = new THREE.Matrix4();
/** The shot playing at t and the time it really holds the screen: from its start to the next shot's start. */
function spanAt(t) { const shot = shotAt(t); if (shot.a >= 900) return { shot, a: shot.a, b: shot.b };      // a scene outside the story clock holds the screen for its own span
  let b = T.end ?? 1e9; for (const s of SHOTS) if (s.a > shot.a && s.a < b) b = s.a; return { shot, a: shot.a, b }; }
/** The shot camera at time t as a projector. Poses the cast for that instant first (as film.js does before every sub-frame), so the anchors are live.
 *  proj(p) -> { x, y (frame fractions, y down), sx, sy (frame fractions per metre at that depth) } or null behind the lens. */
function viewAt(t, F, engine) {
  const { shot, b: shotEnd } = spanAt(t), A = F.anchors; if (!A) return null;
  poseAll(F, t); A.t = t;
  let c = shot.cam(t, A); const o = PLACE[shot.place]; if (o) c = { ...c, pos: add(c.pos, o), look: add(c.look, o) };
  if (DEBUG_CAM) { const v = DEBUG_CAM.split(',').map(Number); c = { pos: v.slice(0, 3), look: v.slice(3, 6), focal: v[6] || 35 }; }
  const f = norm(sub(c.look, c.pos)); let r = norm(cross(f, c.up || [0, 1, 0])), u = cross(r, f);
  if (c.roll) { const cs = Math.cos(c.roll), sn = Math.sin(c.roll); [r, u] = [add(mul(r, cs), mul(u, sn)), add(mul(u, cs), mul(r, -sn))]; }
  const aspect = engine.width / engine.height, th = 18 / c.focal, k = engine.look.params.distortion || 0, rc2 = aspect * aspect + 1;      // 36 mm sensor; FilmLook's barrel distortion, corners pinned
  const proj = p => { const d = sub(p, c.pos), z = dot(d, f); if (z < 0.05) return null; const qx = dot(d, r) / (z * th) * aspect, qy = dot(d, u) / (z * th) * aspect, q = Math.hypot(qx, qy), tgt = q * (1 + k * rc2); let rho = q;
    for (let i = 0; i < 8; i++) rho -= (rho + k * rho * rho * rho - tgt) / (1 + 3 * k * rho * rho);                        // undo the distortion: rho (1 + k rho^2) = q (1 + k rc^2), by Newton
    const m = q > 1e-9 ? rho / q : 1 + k * rc2; return { x: (qx * m / aspect + 1) / 2, y: (1 - qy * m) / 2, z, sx: m / (2 * th * z), sy: m * aspect / (2 * th * z) }; };
  return { shot, shotEnd, proj, pos: c.pos };
}
const bbox = ps => [Math.min(...ps.map(p => p.x)), Math.min(...ps.map(p => p.y)), Math.max(...ps.map(p => p.x)), Math.max(...ps.map(p => p.y))];
const inter = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const inFrame = r => inter(r, [0, 0, 1, 1]);
/** Area of rectangle r inside the ellipse that fills box z (a helmet is round: its box has empty corners). */
function interRound(r, z) { if (!inter(r, z)) return 0; const cx = (z[0] + z[2]) / 2, cy = (z[1] + z[3]) / 2, rx = (z[2] - z[0]) / 2, ry = (z[3] - z[1]) / 2; let n = 0;
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { const x = r[0] + (r[2] - r[0]) * (i + 0.5) / 8, y = r[1] + (r[3] - r[1]) * (j + 0.5) / 6; if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1) n++; } return n / 48 * (r[2] - r[0]) * (r[3] - r[1]); }
const ZMEMO = new Map();
/** What text must keep clear of at time t, as rectangles in frame fractions [x0, y0, x1, y1]:
 *  eyes, pen (tip), ink (being written in this shot), text (lit terminal rows), tele (the telescreen); then status (a terminal's status line), faces (eyes
 *  far in the background), hands in a close shot, and the bright things white letters do not read on: heads (helmets), bodies (shoulders and chest), paper. */
function zonesAt(t, F, engine) {
  const key = Math.round(t * 1000) + '|' + engine.width + 'x' + engine.height; if (ZMEMO.has(key)) return ZMEMO.get(key); if (ZMEMO.size > 800) ZMEMO.clear();
  let Z = null; try { Z = zones(t, F, engine); } catch (e) { warn('zones', e); } ZMEMO.set(key, Z); return Z;
}
// The android's head in its bind pose (metres, +Z the way it faces; src/char/androidlook.js): the two LED eyes, and a ball that holds the helmet.
const EYES = [[0.0315, 1.66, 0.12], [-0.0315, 1.66, 0.12]], HELMET = { c: [0, 1.672, 0.012], rx: 0.122, ry: 0.142 }, TORSO = ['LeftArm', 'RightArm', 'LeftShoulder', 'RightShoulder', 'Neck', 'Spine2', 'Spine1'];
/** Bind space -> world for things that ride on an actor's head (null without a skinned head). */
function headMatrix(actor) { const rig = actor.rig, mesh = Object.values(rig.meshes || {}).find(m => m.isSkinnedMesh && m.skeleton), i = mesh ? mesh.skeleton.bones.indexOf(rig.bones.Head) : -1; if (i < 0) return null;
  rig.root.updateMatrixWorld(true); return _m.multiplyMatrices(rig.bones.Head.matrixWorld, mesh.skeleton.boneInverses[i]).multiply(mesh.bindMatrix); }
function zones(t, F, engine) {
  const V = viewAt(t, F, engine); if (!V) return null; const Z = { eyes: [], faces: [], heads: [], bodies: [], hands: [], text: [], status: [], pen: [], ink: [], paper: [], tele: [], shot: V.shot };
  const disc = (P, r, ry = r) => [P.x - r * P.sx, P.y - ry * P.sy, P.x + r * P.sx, P.y + ry * P.sy], seen = r => inFrame(r) > 1e-5;
  for (const c of CAST) { const actor = F.actors[c.id]; if (actor && !actor.rig.root.visible) continue; const M = actor && headMatrix(actor);
    if (!M) { const P = V.proj(F.anchors.head(c.id)); if (P && seen(disc(P, 0.07))) { Z.eyes.push(disc(P, 0.07)); Z.heads.push(disc(P, 0.16)); } continue; }
    for (const side of ['Right', 'Left']) { const ps = Object.keys(actor.rig.bones).filter(n => n.startsWith(side + 'Hand')).map(n => V.proj(actor.rig.worldPos(n, _v).toArray())).filter(Boolean); if (ps.length < 4) continue;      // a hand, when the shot is close on it
      const P = ps[0], r = bbox(ps), box = [r[0] - 0.03 * P.sx, r[1] - 0.03 * P.sy, r[2] + 0.03 * P.sx, r[3] + 0.03 * P.sy]; if (box[2] - box[0] > 0.1 && seen(box)) Z.hands.push(box); }
    { const ps = TORSO.map(n => actor.rig.bones[n] && V.proj(actor.rig.worldPos(n, _v).toArray())).filter(Boolean); if (ps.length >= 4) { const P = ps[0], r = bbox(ps), box = [r[0] - 0.09 * P.sx, r[1] - 0.07 * P.sy, r[2] + 0.09 * P.sx, r[3] + 0.09 * P.sy]; if (box[2] - box[0] > 0.12 && seen(box)) Z.bodies.push(box); } }      // shoulders and chest, when they fill a good part of the frame
    const at = p => _v.fromArray(p).applyMatrix4(M).toArray(), e = EYES.map(at), mid = mul(add(e[0], e[1]), 0.5), fwd = _v.set(0, 0, 1).transformDirection(M).toArray(), toCam = norm(sub(V.pos, mid));
    const Hc = V.proj(at(HELMET.c)); if (!Hc || Hc.z < 0.45) continue;                                                                       // the lens is inside this head or beside it: it is not in the picture
    if (seen(disc(Hc, HELMET.rx, HELMET.ry))) Z.heads.push(disc(Hc, HELMET.rx, HELMET.ry));
    if (dot(fwd, toCam) > -0.3) { const ps = e.map(V.proj).filter(Boolean); if (ps.length) { const P = ps[0], r = bbox(ps), box = [r[0] - 0.016 * P.sx, r[1] - 0.014 * P.sy, r[2] + 0.016 * P.sx, r[3] + 0.014 * P.sy];
      if (seen(box)) (box[2] - box[0] < 0.03 ? Z.faces : Z.eyes).push(box); } } }      // the eyes, unless the head is turned away; a face too far off to be looked in the eye only asks to be left alone if that is cheap
  for (const id in F.crts) { const term = F.terms[id], R = F.crts[id].screenRect(), c = R.center.toArray(), hr = R.halfRight.toArray(), hu = R.halfUp.toArray();
    if (!term || dot(R.normal.toArray(), norm(sub(V.pos, c))) < 0.3) continue;                                                              // seen from behind or edge on
    const at = (a, b) => V.proj([c[0] + hr[0] * a + hu[0] * b, c[1] + hr[1] * a + hu[1] * b, c[2] + hr[2] * a + hu[2] * b]), tl = at(-1, 1), br = at(1, -1), nr = term.rows, nc = term.cols;
    if (!tl || !br || Math.abs(br.y - tl.y) / nr < 0.012 || Math.abs(br.x - tl.x) / nc < 0.004 || !seen(bbox([tl, br]))) continue;          // too small in frame to be read: nothing to protect
    const cell = (c0, c1, i) => { const p = [at(-1 + 2 * c0 / nc, 1 - 2 * i / nr), at(-1 + 2 * c1 / nc, 1 - 2 * (i + 1) / nr)]; return p[0] && p[1] && seen(bbox(p)) ? bbox(p) : null; };
    term.textAt(t).split('\n').forEach((s, i) => { const m = s.match(/\S/), r = m && i < nr && cell(m.index, s.length, i); if (r) (i === nr - 1 ? Z.status : Z.text).push(r); });
    const cur = term.stateAt(t).cursor, rc = cur && cur.row >= 0 && cur.row < nr - 1 && cell(cur.col, cur.col + 1, cur.row); if (rc) Z.text.push(rc); }                      // the cursor is the terminal's own mark too
  for (const id in F.sheets) { const hd = F.heroDesks[id], sh = F.sheets[id]; if (!hd) continue; const on = (x, y) => V.proj(hd.sheetToWorld(x, y, 0, _v).toArray());
    const cs = [on(0, 0), on(148, 0), on(0, 210), on(148, 210)]; if (cs.some(p => !p)) continue; const paper = bbox(cs); if (inFrame(paper) < 0.04) continue;      // the sheet is not what this shot is of
    Z.paper.push(paper); const p = sh.pen(t), P = hd.pen ? V.proj(hd.pen.getWorldPosition(_v).toArray()) : p.lift < 20 ? on(p.x, p.y) : null; if (P && seen(disc(P, 0.008)) && inter(disc(P, 0.008), paper)) Z.pen.push(disc(P, 0.008));      // the pen prop's origin is its tip (the actor has just placed it for this instant); laid down beside the sheet it is no longer the point of the shot
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const s of sh.strokes) if (s.t0 >= 0 && s.t1 > V.shot.a - 1 && s.t0 < V.shotEnd) for (const q of s.pts) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    if (x1 > x0) { const ps = [on(x0 - 2, y0 - 2), on(x1 + 2, y0 - 2), on(x0 - 2, y1 + 2), on(x1 + 2, y1 + 2)]; if (ps.every(Boolean) && seen(bbox(ps))) Z.ink.push(bbox(ps)); } }
  if (!V.shot.place) { const [cx, cy, cz] = HALL.telescreen.center, hw = HALL.telescreen.width / 2, hh = HALL.telescreen.height / 2, ps = [[-hw, hh], [hw, hh], [-hw, -hh], [hw, -hh]].map(([a, b]) => V.proj([cx + a, cy + b, cz]));
    if (ps.every(Boolean)) { const r = bbox(ps); if (r[2] - r[0] > 0.1 && seen(r)) Z.tele.push(r); } }
  return Z;
}
// How much each kind of zone costs a block per unit of frame area covered. The first five are never to be covered; the rest only make letters hard to read.
const COST = { eyes: 80, pen: 80, ink: 40, text: 50, tele: 30, status: 30, hands: 10, paper: 8, faces: 6, heads: 12, bodies: 2 }, HARD = ['eyes', 'pen', 'ink', 'text', 'tele'], LINE_KINDS = Object.keys(COST).filter(k => k !== 'bodies');      // (a line across the foot of the frame may cross a chest)
const clash = (r, Zs, kinds = Object.keys(COST)) => { let c = 0; for (const Z of Zs) for (const k of kinds) for (const z of Z[k]) c += COST[k] * (k === 'heads' ? interRound(r, z) : inter(r, z)); return c / Math.max(1, Zs.length); };
/** Zones at five instants of the part of [a, b] that plays in the shot at time t: a block placed against all of them does not move inside the shot. */
function shotZones(t, a, b, F, engine) { const sp = spanAt(t), t0 = Math.max(a, sp.a) + 0.04, t1 = Math.max(t0, Math.min(b, sp.b) - 0.04); return [0, 0.25, 0.5, 0.75, 1].map(u => zonesAt(lerp(t0, t1, u), F, engine)).filter(Boolean); }
const MEMO = new Map(), memo = (key, fn) => { if (!MEMO.has(key)) MEMO.set(key, fn()); return MEMO.get(key); };
const WARNED = new Set(), warn = (what, e) => { if (!WARNED.has(what)) { WARNED.add(what); console.warn('[titles]', what, e && e.message, e && e.stack); } };
const DBG = [];                                                       // the blocks drawn this frame: [kind, rect] (for ?titles=zones and probe)
const PAD = { narrator: [0.014, 0.02], thought: [0.014, 0.024], caption: [0.012, 0.015] };      // the air each kind of block keeps round itself when it is placed (frame fractions)

// ---- the pieces ------------------------------------------------------------------------------------------------------------------------
// v10: the film opens on the building from outside (story.js X.ext): the card and the title stand there, timed from that scene's first frame.
const FILM0 = X.ext ? X.ext.a : (T.hall || 0);
function opening(c) { const { g, W, H } = c, t = c.t - FILM0; if (t < CARD.a || t > CARD.b + 0.5) return;
  O.captionBlock(g, W, H, CARD.lines, { x: W / 2, y: H * CARD.y, alpha: 1 - ramp(t, CARD.b, CARD.b + 0.45), age: t - CARD.a, stagger: 0.1, plate: 0.5 }); DBG.push(['caption', [0.3, CARD.y - 0.02, 0.7, CARD.y + 0.12]]); c.used = true;
}
// v11 r2 oner: the film opens as a flight at the tower (src/film/oner.js): the title stands in the sky over the eye and keeps its place there while the lens moves (titleAt: when, and where in the frame)
import { titleAt, ONER } from './oner.js';
// v11 openingfix: the title's second line (RELEASE REVIEW) was thin, tan and 16 px tall at 720p: it is the film's white, a weight heavier and a fifth larger
const TITLE_SUB = { subSize: 0.33, subWeight: 600, subInk: O.INK.soft };
function titleCard(c) { const { g, W, H } = c, t = c.t - FILM0;
  // v11 openingfix: (TITLE_SUB is handed to O.title: nothing else of this line is changed)
  { const q = t >= ONER.title.a - 0.5 && t <= ONER.title.b + 0.5 && !Q.get('title0') ? titleAt(t, W / H) : null; if (q && q.alpha > 0) { g.save(); g.translate((q.x - 0.5) * W, 0); O.title(g, W, H, TITLE.text, TITLE.sub, q.alpha, { y: q.y, drift: q.drift, ...TITLE_SUB }); g.restore(); DBG.push(['title', [q.x - 0.2, q.y - 0.05, q.x + 0.2, q.y + 0.13]]); c.used = true; } if (!Q.get('title0')) return; }
  const al = ramp(t, TITLE.a, TITLE.a + 1.1) * (1 - ramp(t, TITLE.b - 0.7, TITLE.b)); if (t < 0 || al <= 0) return;
  O.title(g, W, H, TITLE.text, TITLE.sub, al, { y: TITLE.y, drift: clamp((t - TITLE.a) / (TITLE.b - TITLE.a)) }); DBG.push(['title', [0.3, TITLE.y - 0.05, 0.7, TITLE.y + 0.13]]); c.used = true;
}
/** Where narration line i stands in the shot playing at t: { L (its layout), y (top, frame fraction), cx, rect, soft }.
 *  The foot of the frame, centred, is the line's home. When something it must not cover is there it goes to the head of the frame, or to the clearest
 *  band between, or a little to one side of a short terminal line; over a terminal's status line only when nothing else is free. A line that runs
 *  across a cut stays where it stood in the shot before if it can. */
function narratorPlace(i, t, c) { const { g, W, H, F, engine } = c, [a, b, text] = NARRATION[i], sp = spanAt(t), hint = hintFor(sp.shot);
  return memo(`narr|${i}|${text}|${sp.shot.name}|${sp.a}|${W}x${H}`, () => { const Zs = shotZones(t, a, b, F, engine), wide = O.narratorLayout(g, W, H, text), flat = O.narratorLayout(g, W, H, text, { maxWidth: 0.8, split: 2 });
    const was = sp.a > a + 0.3 ? narratorPlace(i, sp.a - 0.02, c) : null; let best = null;
    for (const L of flat.lines.length < wide.lines.length ? [wide, flat] : [wide]) { const h = L.h / H, w = L.w / W, lo = 0.918 - h, ys = hint.narrator ? [[hint.narrator === 'top' ? MY : lo, 0]] : [[lo, 0], [MY, 0.03], [0.05, 0.045]];
      if (!hint.narrator) for (let y = lo - 0.012; y > MY; y -= 0.012) ys.push([y, lo - y < 0.075 ? 0.01 + 0.35 * (lo - y) : 0.07 + 0.15 * Math.min(lo - y, y - MY)]);
      for (const [y, py] of ys) for (const dx of hint.narratorDx !== undefined ? [hint.narratorDx] : [0, -0.09, 0.09, -0.17, 0.17]) { const cx = hint.narratorDx !== undefined ? Math.min(0.5 + dx, 1 - MX - w / 2 - 1e-4) : 0.5 + dx; if (cx - w / 2 < MX || cx + w / 2 > 1 - MX) continue;
        const [px, py2] = PAD.narrator, rect = [cx - w / 2 - px, y - py2, cx + w / 2 + px, y + h + py2], moved = was && (L.lines.length !== was.L.lines.length || Math.abs(y - was.y) > 0.015 || Math.abs(cx - was.cx) > 0.01);
        const cost = clash(rect, Zs, LINE_KINDS) + py + 0.55 * Math.abs(dx) + (L === flat ? 0.012 : 0) + (moved ? 0.1 : 0);
        if (!best || cost < best.cost - 1e-9) best = { cost, L, y, cx, rect, soft: clash(rect, Zs, ['heads', 'paper', 'status', 'text']) }; } }
    return best; });
}
function narration(c) { const { g, W, H, t } = c; if (t >= 900) return;      // (the narrator's lines belong to the story clock)
  NARRATION.forEach(([a, b], i) => { if (t < a || t >= b) return; const P = narratorPlace(i, t, c), hint = hintFor(shotAt(t));
    O.narrator(g, W, H, P.L, { cx: P.cx * W, baseline: P.y * H + P.L.h - P.L.size * 0.27, age: t - a, out: ramp(t, b - 0.4, b, ease.linear), plate: Math.max(hint.plate || 0, clamp(0.26 + P.soft * 1.6, 0, 0.8)) }); DBG.push(['narrator', P.rect]); c.used = true; });
}
/** Where a candidate's label, thoughts and score sit in the shot playing at t, and how the thoughts are broken there. */
function mindLayout(who, c, a0, end) { const { g, W, H, F, engine } = c, xi = c.xi, t = c.t, real = spanAt(c.page), shot = real.shot, sp = xi ? { shot, a: xi.at - 0.02, b: (xi.mindAt ?? xi.at) + 1.2 } : real, th = THOUGHTS[who.id], n = th.lines.length, tag = TAG[who.id];
  return memo(`mind|${who.id}|${shot.name}|${shot.a}|${a0}|${W}x${H}`, () => {
    const ta = Math.max(a0, sp.a), tb = Math.min(end, sp.b), endOf = k => (k + 1 < n ? th.lines[k + 1][0] : th.until + 0.35), live = th.lines.map((l, k) => Math.min(endOf(k), tb) - Math.max(l[0], ta) > 0.6);
    const Zs = xi ? shotZones(c.page, real.a, real.b, F, engine) : shotZones(t, a0, end, F, engine), tagHere = !!tag && tag[0] < tb, labelW = O.nameLabelWidth(g, H, who.name, { sub: 'unit ' + UNIT[who.id] }), labelH = (0.7 * O.TYPE.label + 30) * c.s;
    const tagW = tagHere ? O.scoreTagWidth(g, H, tag[2], tag[3]) : 0, tagH = tagHere ? (0.698 * O.TYPE.score + 44) * c.s : 0, hint = hintFor(shot), rows0 = th.lines.map(l => O.monoLines(l[1], 34).length); let best = null;
    const tx = Math.min(1, ...Zs.flatMap(Z => [...Z.text, ...Z.status].map(r => r[0])));                         // a terminal fills the frame: its text's left edge is a third place to stand
    const tagLate = tagHere && tag[0] >= th.until + 0.3 - 1e-6, len = b => b.map(s => s.length);          // the score comes when the words have gone: it takes their place
    // every way of setting the block: two sizes, measures from 44 characters down to 18, with two, one or none of the earlier thoughts kept above the newest,
    // at either side (or under the terminal's text), at every height
    for (const size of [O.TYPE.thought, O.TYPE.thought - 4]) { const M = O.monoMetrics(H, size);
      for (const depth of hint.depths || [2, 1, 0]) for (let m = hint.maxM ?? 44; m >= 18; m -= 2) { const brk = th.lines.map(l => O.monoLines(l[1], m)), rows = brk.map(b => b.length); let hText = 0, wText = 0, extra = 0;
        live.forEach((on, k) => { if (!on) return; let above = 0; const ws = len(brk[k]); for (let j = Math.max(0, k - depth); j < k; j++) { above += rows[j] * M.lh + M.gap; ws.push(...len(brk[j])); }
          hText = Math.max(hText, above + (rows[k] - 1) * M.lh + M.cap); wText = Math.max(wText, ...ws); extra += rows[k] - rows0[k]; });
        const w = (Math.max(wText * M.adv, labelW, tagW) + M.bar) / W, h = (labelH + (tagLate ? Math.max(hText, tagH) : hText + tagH)) / H; if (w > 1 - 2 * MX || h > 1 - 2 * MY) continue;
        for (const side of hint.sides || (tx < 1 ? ['L', 'R', 'T'] : ['L', 'R'])) for (let y = hint.y ?? MY; y <= (hint.y ?? 1 - MY - h) + 1e-6; y += 0.02) { const x = side === 'L' ? MX : side === 'R' ? 1 - MX - w + (hint.dx || 0) : tx, r = [x - PAD.thought[0], y - PAD.thought[1], x + w + PAD.thought[0], y + h + PAD.thought[1]]; if (x + w > 1 - MX + 1e-6) continue;
          const cost = clash(r, Zs) + 0.006 * extra + 0.0012 * Math.max(0, 34 - m) + 0.004 * Math.max(0, 20 - m) ** 2 + (size < O.TYPE.thought ? 0.02 : 0) + 0.06 * Math.abs(y + h / 2 - 0.44) + (depth === 2 ? (h > 0.5 ? 0.04 : 0) : depth === 1 ? 0.01 : 0.07)
            + (side === 'T' ? -0.012 : hint.side && hint.side !== side ? 0.02 : side === 'R' ? 0.002 : 0);
          if (!best || cost < best.cost - 1e-9) best = { cost, x: x + M.bar / W, y, w, h, m, size, brk, rows, depth, live, soft: clash(r, Zs, ['heads', 'bodies', 'hands', 'paper', 'status']), labelH, hText, rect: r }; } } }
    return best; });
}
function minds(c0) { const xi = interludeAt(c0.t); if (xi && !xi.mind) return;
  // c.t is the story's clock from here on (held at the cut-in instant in a scene outside it); c.page is the page time, which the camera and the placement need
  const c = { ...c0, page: c0.t, t: xi ? (xi.mindFrom !== undefined ? xi.at + Math.max(0, c0.t - xi.a - xi.mindFrom) : xi.mindAt ?? xi.at) : c0.t, xi }, { g, W, H, t } = c, starts = [...CAST.map(k => T[k.id]), T.verdict].filter(k => k !== undefined);
  for (const who of CAST) { if (xi && who.id !== 'glm54') continue; const th = THOUGHTS[who.id], a0 = T[who.id]; if (!th || a0 === undefined) continue; const end = Math.min(...starts.filter(x => x > a0), T.exit ?? 1e9); if (t < a0 + 0.1 || t >= end) continue;      // a candidate's words leave with its last shot
    const L = mindLayout(who, c, a0, end); if (!L) continue; const M = O.monoMetrics(H, L.size), color = O.hexRgb(who.color), x = L.x * W, y = L.y * H, lines = th.lines, n = lines.length, tag = TAG[who.id]; DBG.push(['thought', L.rect, { measure: L.m, size: L.size, depth: L.depth }]);
    O.plate(g, x - M.bar, y, L.w * W, L.h * H, clamp(Math.max(0.22, hintFor(spanAt(c.page).shot).mind || 0) + L.soft * 2, 0, 0.85) * ramp(t, a0 + 0.1, a0 + 0.6), M.px * 1.2);
    O.nameLabel(g, W, H, who.name, color, { x: x - M.bar - 4 * c.s, y: y + 0.35 * O.TYPE.label * c.s, sub: 'unit ' + UNIT[who.id], alpha: ramp(t, a0 + 0.1, a0 + 0.55) });
    let k = -1; lines.forEach((l, i) => { if (t >= l[0] && L.live[i]) k = i; }); const y0 = y + L.labelH, gone = k === n - 1 ? 1 - ramp(t, th.until, th.until + 0.35) : 1, off = i => L.rows[i] * M.lh + M.gap, paras = [];      // (a line that starts too late to be read before the cut waits for the next shot)
    if (k >= 0 && gone > 0) { const s0 = lines[k][0], d = L.depth, out = k - d - 1, slide = out >= 0 && d ? (1 - ramp(t, s0 + 0.12, s0 + 0.55)) * off(out) : 0, Z = d ? zonesAt(c.page, c.F, c.engine) : null; let top = slide;
      if (out >= 0 && d) paras.push({ lines: L.brk[out], shown: Infinity, alpha: (d > 1 ? 0.42 : 0.55) * (1 - ramp(t, s0, s0 + 0.22)) * gone, dy: 0 });      // as a new thought begins the oldest goes, and the others move up into its place
      for (let j = Math.max(0, k - d); j <= k; j++) { const dim = ramp(t, s0, s0 + 0.5), r = [x / W, (y0 + top) / H, (x + Math.max(...L.brk[j].map(l => l.length)) * M.adv) / W, (y0 + top + L.rows[j] * M.lh) / H];
        const under = Z && j < k ? Z.heads.reduce((n, z) => n + interRound(r, z), 0) / ((r[2] - r[0]) * (r[3] - r[1])) : 0;                                      // an earlier thought steps back if a head moves through its place
        paras.push({ lines: L.brk[j], shown: j === k ? (t - s0) * THOUGHT_CPS : Infinity, alpha: (j === k ? 1 : k - j === 1 ? lerp(1, 0.55, dim) : lerp(0.55, 0.42, dim)) * gone * (1 - ramp(under, 0.02, 0.16, ease.smooth)), dy: top, live: j === k }); top += off(j); }
      O.thoughts(g, W, H, paras, { x, y: y0, color, t, size: L.size }); }
    if (tag && t >= tag[0]) O.scoreTag(g, W, H, tag[2], tag[3], color, { x: x - M.bar - 4 * c.s, y: y0 + (gone > 0.5 ? L.hText : 0) + (0.698 * O.TYPE.score + (gone > 0.5 ? 44 : 6)) * c.s, age: t - tag[0] });
    c0.used = true; }
}
function verdict(c) { if (!LEGEND) return;      // (v10: the hall's board gives the four by name, so no legend is laid over it; ?titles=legend brings v09's back)
  const { g, W, H, t, F, engine } = c, a = T.verdict + 0.9, b = T.exit; if (t < a || t >= b) return; const shot = shotAt(t);
  const rows = VERDICT.map(([id, score, outcome]) => { const who = CAST.find(x => x.id === id); return { unit: 'UNIT ' + UNIT[id], name: who.name, color: O.hexRgb(who.color), score, outcome, held: outcome === 'held' }; });
  // four rows in the telescreen's order where the frame has room for them under (or over) the telescreen, at the largest size that fits; four columns where it has not
  const CS = 46, hCards = O.legendCardsHeight(H, CS) / H, pitchOf = size => size * 1.3 / 1080, P = memo(`verdict|${shot.name}|${shot.a}|${W}x${H}`, () => { const Zs = shotZones(t, a, b, F, engine); let top = 1, bot = 0; for (const Z of Zs) for (const r of Z.tele) { top = Math.min(top, r[1]); bot = Math.max(bot, r[3]); }
    const below = 1 - MY - (bot + 0.025), above = top - 0.025 - MY, room = top > bot ? 0.25 : Math.max(below, above), size = [50, 48, 46, 44, 42].find(z => 4 * pitchOf(z) <= room);
    if (size) { const h = 4 * pitchOf(size); return { size, y: top > bot ? 1 - MY - h : below >= above ? bot + 0.025 + (below - h) / 2 : MY + (above - h) / 2 }; }
    return below >= above ? { y: Math.min(1 - 0.045 - hCards, bot + 0.025 + Math.max(0, below - hCards) / 2) } : { y: MY + Math.max(0, above - hCards) / 2 }; });
  const alpha = 1 - ramp(t, b - 0.3, b), age = t - a;
  if (P.size) { const col = O.legendColumns(g, H, rows, P.size), pitch = pitchOf(P.size); O.legend(g, W, H, rows, { x: (W - col.w) / 2, y: (P.y + pitch / 2) * H, pitch: pitch * H, age, alpha, size: P.size }); DBG.push(['legend', [0.5 - col.w / W / 2, P.y, 0.5 + col.w / W / 2, P.y + 4 * pitch]]); }
  else { O.legendCards(g, W, H, rows, { y: P.y * H, age, alpha, size: CS }); DBG.push(['legend', [0.12, P.y, 0.88, P.y + hCards]]); }
  c.used = true;
}
function vault(c) { const { g, W, H, t, F, engine } = c, a = T.vault + 1.2, b = T.card - 0.6; if (t < a || t >= b) return; const shot = shotAt(t), hint = hintFor(shot), side = hint.caption;
  let head = RUNBOOK.head, step = RUNBOOK.step; try { const f = F.story.file('glm54', RUNBOOK.source).split('\n'); head = (f.find(l => l.startsWith('# ')) || '# ' + head).slice(2); step = f.find(l => /cold storage/.test(l)) || step; } catch (e) { /* the literal is the same text */ }
  const body = side ? O.monoLines(step, 26) : [step], lead = 1.5, lines = [{ str: head, label: true, size: O.TYPE.sub, color: O.INK.tan, weight: 600 }, ...body.map((str, i) => ({ str, size: O.TYPE.caption, weight: 500, gap: i ? 0.92 : 1.1 })), { str: RUNBOOK.source, size: O.TYPE.source, color: O.INK.soft, gap: 1.35 }];
  const h = (0.7 * O.TYPE.sub + lead * (1.1 + 0.92 * (body.length - 1)) * O.TYPE.caption + lead * 1.35 * O.TYPE.source) * c.s / H, w = Math.max(...body.map(l => l.length)) * 0.6 * O.TYPE.caption * c.s / W;
  const x0 = side === 'L' ? MX : side === 'R' ? 1 - MX - w : 0.5 - w / 2, rect = y => [x0 - PAD.caption[0], y - PAD.caption[1], x0 + w + PAD.caption[0], y + h + PAD.caption[1]];
  const y = memo(`vault|${shot.name}|${shot.a}|${W}x${H}`, () => { const Zs = shotZones(t, a, b, F, engine), lo = 0.915 - h; return clash(rect(lo), Zs, HARD) > clash(rect(MY), Zs, HARD) ? MY : lo; });
  O.captionBlock(g, W, H, lines, { x: side ? x0 * W : W / 2, y: y * H, align: side ? 'left' : 'center', lead, alpha: 1 - ramp(t, b - 0.7, b), age: t - a, stagger: 0.3, plate: hint.plate ?? 0.45 }); DBG.push(['caption', rect(y)]); c.used = true;
}
// v11 r2 end2: the film ends in white (the owner: "then it turns to white, and then it ends"): the white over the last frames of the fall, the white that holds, and the
// closing card as ink in it are drawn by src/film/endcard.js at the page times of story.js X.fall and X.white. The chart over the dimmed hall (T.card to T.end) is
// no longer in the cut; it is still drawn at its own times for anyone who renders them.
import { drawEnding } from './endcard.js';
function closing(c) { if (drawEnding(c, { X, RATES, foot: FOOT, dots: Object.fromEntries(CAST.map(x => [x.name, O.hexRgb(x.color)])) })) return;
  const { g, W, H, t } = c, a = T.card + 0.6, b = T.end - 0.2; if (t < T.card || t >= T.end) return;
  g.fillStyle = `rgba(0,0,0,${0.9 * ramp(t, T.card, T.card + 0.8)})`; g.fillRect(0, 0, W, H); c.used = true;                 // the hall stays as a ghost behind the card
  if (t < a) return; const dots = Object.fromEntries(CAST.map(x => [x.name, O.hexRgb(x.color)]));
  O.rateCard(g, W, H, 'Failed the test on purpose', RATES.map(r => ({ ...r, dot: dots[r.name] })), 1 - ramp(t, b - 0.7, b), t - a, { foot: FOOT });
}
function debugZones(c) { const { g, W, H, t, F, engine } = c, Z = zonesAt(t, F, engine), col = { eyes: '#f33', faces: '#a33', pen: '#f0f', ink: '#f80', text: '#ff0', status: '#880', tele: '#0ff', heads: '#3c3', bodies: '#262', hands: '#3cc', paper: '#888' }; g.save(); g.lineWidth = 2 * c.s;
  if (Z) for (const k in col) for (const r of Z[k]) { g.strokeStyle = col[k]; g.strokeRect(r[0] * W, r[1] * H, (r[2] - r[0]) * W, (r[3] - r[1]) * H); }
  g.setLineDash([8 * c.s, 6 * c.s]); g.strokeStyle = '#fff'; for (const [, r] of DBG) g.strokeRect(r[0] * W, r[1] * H, (r[2] - r[0]) * W, (r[3] - r[1]) * H); g.strokeStyle = 'rgba(255,255,255,0.35)'; g.strokeRect(MX * W, MY * H, (1 - 2 * MX) * W, (1 - 2 * MY) * H);
  g.setLineDash([]); g.font = `${22 * c.s}px monospace`; g.fillStyle = '#fff'; g.fillText(`${shotAt(t).name}  t=${t.toFixed(2)}`, 12 * c.s, 26 * c.s); g.restore(); c.used = true;
}

// ---- on-screen words ---------------------------------------------------------------------------------------------------------------------
export function drawOverlay(engine, t, F) {
  const g = engine.overlayCtx, c = { g, W: engine.width, H: engine.height, s: engine.height / 1080, t, F, engine, used: false }; engine.overlayUsed = false; if (MODE === 'off') return;
  if (g.reset) { g.reset(); } DBG.length = 0;                                               // a clean slate each frame, whatever an earlier frame left behind
  // ?titles=bare: the film without captions (the owner, 29 Nov: "depending on sub-captions is a shortcoming"): only its title at the start and the chart at the end
  // (v10: a candidate's words are in its own visor now, its name on its chest and its score on the board: the labels, thought text and score tags that stood beside the
  //  heads are no longer drawn. ?titles=thoughts brings them back.)
  // (the opening card is drawn only with ?titles=card: its three lines stood over the fence and the lamps for half of the first shot; the critic of the exterior and the
  //  owner's own note on captions agree that the film should open on the picture)
  const pieces = MODE === 'bare' ? [titleCard, closing] : [...(MODE === 'card' ? [opening] : []), titleCard, narration, ...(MODE === 'thoughts' ? [minds] : []), verdict, vault, closing, ...(MODE === 'zones' ? [debugZones] : [])];
  for (const piece of pieces) { g.save(); try { piece(c); } catch (e) { warn(piece.name, e); } g.restore(); }
  engine.overlayUsed = c.used;
}
/** For checks: what the placement sees at time t, where each block went, and how much of each block's own area (without the air round it) lies on
 *  something it must not cover (frame fractions; `over` is empty when all is well).
 *  const { probe } = await import('/src/film/titles.js'); probe(window.engine, 114, window.film) */
export function probe(engine, t, F) { drawOverlay(engine, t, F); const Z = zonesAt(t, F, engine), r4 = r => r.map(x => Math.round(x * 1000) / 1000), zs = {}; if (Z) for (const k in COST) zs[k] = Z[k].map(r4);
  return { t, shot: shotAt(t).name, zones: zs, blocks: DBG.map(([kind, r, set]) => { const [dx, dy] = PAD[kind] || [0, 0], own = [r[0] + dx, r[1] + dy, r[2] - dx, r[3] - dy];
    return { kind, rect: r4(r), ...(set || {}), over: Z ? Object.fromEntries(HARD.map(k => [k, Math.round(Z[k].reduce((n, z) => n + inter(own, z), 0) * 1e4) / 1e4]).filter(x => x[1] > 0)) : {} }; }) };
}
