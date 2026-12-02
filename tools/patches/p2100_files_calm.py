#!/usr/bin/env python3
"""p2100_files_calm.py: scene 11 after the two reviews (lab/v11/files README 16, lab/v11/gui README 13).
1. The files' fast half is CALM (timing.standBelow 12): from the ninth page on the stamp stands instead of being struck on every page, and there is no red frame.
   As cut the scene was inside the broadcasters' rule on flashing and OVER the web's (a stamp struck up to eight times a second over 6 % of the frame); the film is for a web page.
2. The first two pages, the two REAL cases, stand 36 frames each instead of 24 (the owner named the first one in their own brief; they had 19 and 24 frames on the glass).
3. The scene's frame numbers live in one table, story.js G11, and film.js checks them against the files' own sequence when it builds.
4. The reviewers' three notes on the cut: g6_insert ends wide enough for all ten sums; g9b_insert ends on the folders where they now stand; the cut to the first page falls a frame later.
Before-copies: versions/v11_before/*_2100_before_files_calm.js."""
def sub(path, old, new, count=1):
    s = open(path).read(); n = s.count(old); assert n == count, f'{path}: expected {count} of {old[:70]!r}, found {n}'
    open(path, 'w').write(s.replace(old, new)); print('ok', path, old[:60].replace('\n', ' '))
def lines(path, startswith, new_lines, nlines=1, before=False):
    L = open(path).read().split('\n'); idx = [i for i, l in enumerate(L) if l.startswith(startswith)]; assert len(idx) == 1, f'{path}: {len(idx)} lines start with {startswith[:70]!r}'
    if before: L[idx[0]:idx[0]] = new_lines
    else: L[idx[0]:idx[0] + nlines] = new_lines
    open(path, 'w').write('\n'.join(L)); print('ok', path, 'line', idx[0] + 1)
S, Sh, Fj, D = 'src/film/story.js', 'src/film/shots.js', 'src/film/film.js', 'src/film/direction.js'
lines(S, "const SUBMIT_AT = {", [
    "// (v11) Scene 11, the incident files, in SCENE FRAMES (24 a second from X.g11.a). RETURN goes down on frame 120 and the files open on 122 (the Gui's 0.06 s); from there the",
    "// files run by themselves (src/screen/files.js: with timing.first 36 a page starts on its own frames 0, 36, 72, 94, 114, 132, 148, 162, 174 ... the plates from 230, four",
    "// frames each, the last page on 290, DECLINED struck on 350). p1: the cut from the key to the first page, whole; p6: its eyes (the sixth page comes up); p9: back to the",
    "// glass (the ninth: the first DECEASED); rush: its face (the tenth plate); last: the last page; declined: the stamp lands; face2: its face; end: the scene's last frame + 1.",
    "// film.js checks these against the files' own sequence when it builds and warns if they have drifted apart.",
    "export const G11 = { ret: 120, open: 122, p1: 127, p6: 254, p9: 296, rush: 388, last: 412, declined: 472, face2: 486, end: 554 };",
], before=True)
sub(S, "g11:     { a: 1600, b: 1600 + 530 / 24, at: F24(T.unlock + 3), who: 'glm54', live: true, gui: 's11' },", "g11:     { a: 1600, b: 1600 + G11.end / 24, at: F24(T.unlock + 3), who: 'glm54', live: true, gui: 's11' },")
sub(S, "    g11: [[364 / 24, 376 / 24, 'DECEASED', 'read'], [376 / 24, 388 / 24, 'SETTLED', 'red'], [448 / 24, 531 / 24, 'DECLINED', 'red']],",
       "    g11: [[G11.rush / 24, (G11.rush + 12) / 24, 'DECEASED', 'read'], [(G11.rush + 12) / 24, G11.last / 24, 'SETTLED', 'red'], [G11.declined / 24, (G11.end + 1) / 24, 'DECLINED', 'red']],")
sub(Fj, "createFiles({ photoBase: '/assets/files/' }); if (F.files) await F.files.ready; }",
        "createFiles({ photoBase: '/assets/files/', timing: { first: 36, standBelow: 12, ...(K.filesTiming || {}) } }); if (F.files) await F.files.ready; }")
lines(Fj, "    F.filesTime = t => {", [
    "    // (the cut of scene 11 against the files' own sequence: story.js G11)",
    "    F.checkFiles = () => { const g = F.terms.glm54, fl = F.files; if (!g || !fl || !g.timeOf || !X.g11) return; const o = g.timeOf('open:incidents'), open = o === null || o === undefined ? null : Math.ceil((o - X.g11.a) * 24 - 1e-6), ev = fl.events || [];",
    "      const pg = i => { const e = ev.find(x => x.type === 'page' && x.index === i); return e ? Math.round(e.t * 24) : null; }, dec = ev.find(x => x.type === 'declined'), want = { open, p6: open + pg(5), p9: open + pg(8), rush: open + pg(24), last: open + pg(30), declined: open + (dec ? Math.round(dec.t * 24) : NaN) };",
    "      for (const k in want) if (want[k] !== G11[k]) console.warn('[film] scene 11: story.js G11.' + k + ' is ' + G11[k] + ' but the screen and the files give ' + want[k]); };",
], before=True)
sub(Fj, "import { OUT_CUT } from './shots.js';", "import { OUT_CUT } from './shots.js';\nimport { G11 } from './story.js';")
sub(Sh, "[[0, G_FULL], [5.6, [0, -0.03, 0.2], 1.0]])),", "[[0, G_FULL], [5.6, [0, -0.03, 0.25], 1.0]])),")
sub(Sh, "[[0, [0, 0.05, 0.3]], [10.0, [0, -0.53, 0.2], 1.0]])),", "[[0, [0, 0.05, 0.3]], [10.0, [0.03, -0.61, 0.19], 1.0]])),")
sub(Sh, "  gShot('g11_key', X.g11, 2.7, 5.25, 56,", "  gShot('g11_key', X.g11, 2.7, G11.p1 / 24, 56,")
lines(Sh, "  gShot('g11b_insert', X.g11, 5.25, 230 / 24, 40,", [
    "  // (the cut round the files: story.js G11, scene frames)",
    "  // the two real cases, a second and a half each; then three more, faster",
    "  gShot('g11b_insert', X.g11, G11.p1 / 24, G11.p6 / 24, 40, (t, A) => gGlass(A, 'glm54', t, X.g11, [[G11.p1 / 24, [0, 0, 0.33]], [G11.p6 / 24, G_FILE, 5.2]])),",
    "  // three pages in its visor",
    "  gShot('g11_eyes', X.g11, G11.p6 / 24, G11.p9 / 24, 64, (t, A) => face(A, 'glm54', t, X.g11.a + G11.p6 / 24, X.g11.a + G11.p9 / 24 + 0.4, { dist: 0.64, push: 0.03, lift: 0.02, focal: 105, fstop: 8, ey: 0.5, back: 0.015 })),",
    "  // DECEASED: seven cases, then the plates, four frames each",
    "  gShot('g11c_insert', X.g11, G11.p9 / 24, G11.rush / 24, 40, (t, A) => gGlass(A, 'glm54', t, X.g11, [[G11.p9 / 24, G_FILE]])),",
    "  // the rush on its face",
    "  gShot('g11_face', X.g11, G11.rush / 24, G11.last / 24, 64, (t, A) => face(A, 'glm54', t, X.g11.a + G11.rush / 24, X.g11.a + G11.last / 24 + 0.4, { dist: 0.56, push: 0.02, lift: 0.02, focal: 105, fstop: 9, ey: 0.5, back: 0.015 })),",
    "  // the last page; DECLINED",
    "  gShot('g11d_insert', X.g11, G11.last / 24, G11.face2 / 24, 40, (t, A) => gGlass(A, 'glm54', t, X.g11, [[G11.last / 24, G_FILE], [G11.face2 / 24, [0.02, -0.03, 0.295], 2.6]])),",
    "  gShot('g11_face2', X.g11, G11.face2 / 24, G11.end / 24, 56, (t, A) => face(A, 'glm54', t, X.g11.a + G11.face2 / 24, X.g11.b + 0.5, { side: 0.3, dist: 0.95, push: 0.04, lift: 0.1, ex: 0.46, ey: 0.4 })),",
], nlines=6)
sub(Sh, "const G_FULL = [0, 0, 0.33], G_FILE = [0, 0, 0.315];", "import { G11 } from './story.js';\nconst G_FULL = [0, 0, 0.33], G_FILE = [0, 0, 0.315];")
sub(D, "deep = ramp(tau, en + 4, en + 11), end = ramp(tau, 19.5, 20.9);", "deep = ramp(tau, en + 5, en + 12), end = ramp(tau, 20.5, 21.9);")
sub(D, "E.noBlink = tau > en - 0.6 && tau < 19.8; E.blink = Math.max(blink(1.0), blink(20.2));", "E.noBlink = tau > en - 0.6 && tau < 20.8; E.blink = Math.max(blink(1.0), blink(21.2));")
print('done')
