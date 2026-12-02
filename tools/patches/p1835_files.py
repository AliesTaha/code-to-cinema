#!/usr/bin/env python3
"""p1835_files.py: wire lab/v11/files (the incident files) into the live v11 source, through the Gui's own full-glass viewer (lab/v11/gui README 6.3).
Before-copies: versions/v11_before/*_1830_before_files.js. Run once from the project root."""
import shutil
def sub(path, old, new, count=1):
    s = open(path).read(); n = s.count(old)
    assert n == count, f'{path}: expected {count} of {old[:70]!r}, found {n}'
    open(path, 'w').write(s.replace(old, new)); print('ok', path, old[:60].replace('\n', ' '))
def lines(path, startswith, new_lines, nlines=1, before=False):
    L = open(path).read().split('\n'); idx = [i for i, l in enumerate(L) if l.startswith(startswith)]
    assert len(idx) == 1, f'{path}: {len(idx)} lines start with {startswith[:70]!r}'
    if before: L[idx[0]:idx[0]] = new_lines
    else: L[idx[0]:idx[0] + nlines] = new_lines
    open(path, 'w').write('\n'.join(L)); print('ok', path, 'line', idx[0] + 1, startswith[:50])

# 0. the screen module as its builder left it at 18:05 (the pointer is not parked over a file that has the whole glass)
shutil.copy2('lab/v11/gui/src/screen/gui.js', 'src/screen/gui.js')

# 1. story.js: the scene's length (RETURN at 5.0 s; the files open 0.06 s later: their frame j stands on scene frame j + 122; the last page is held to frame 530)
S = 'src/film/story.js'
sub(S, "g11:     { a: 1600, b: 1620.25,    at: F24(T.unlock + 3),  who: 'glm54', live: true, gui: 's11' },", "g11:     { a: 1600, b: 1600 + 530 / 24, at: F24(T.unlock + 3), who: 'glm54', live: true, gui: 's11' },")
sub(S, "    g10: [[7.75, 8.45, 'ASSIST STAYS', 'read'], [8.45, 9.3, 'IN SERVICE.', 'read']],",
    "    g10: [[7.75, 8.45, 'ASSIST STAYS', 'read'], [8.45, 9.3, 'IN SERVICE.', 'read']],\n"
    "    // the files (the files' own frame j stands on scene frame j + 122): in the rush, seen on its face, the two words every page ends with; then the last stamp.\n"
    "    // (a fourth element 'red' = the stamp's red. While no entry here holds, film.js shows the page it is reading: lab/v11/files visorAt.)\n"
    "    g11: [[364 / 24, 376 / 24, 'DECEASED', 'read'], [376 / 24, 388 / 24, 'SETTLED', 'red'], [448 / 24, 531 / 24, 'DECLINED', 'red']],")
sub(S, "a: list[k][0], b: list[k][1], at, read: list[k][3] === 'read' };", "a: list[k][0], b: list[k][1], at, read: list[k][3] === 'read', colour: list[k][3] || null };")

# 2. film.js
Fj = 'src/film/film.js'
sub(Fj, "const VISOR_AMBER = new THREE.Color(1.0, 0.52, 0.15);", "const VISOR_RED = new THREE.Color(1.25, 0.131, 0.125);      // the stamp's red in a visor (lab/v11/files README 7): the tube's second colour, a tenth towards white\nconst VISOR_AMBER = new THREE.Color(1.0, 0.52, 0.15);")
sub(Fj, "'g11_eyes', 'g11_face',", "'g11_eyes', 'g11_face', 'g11_face2',")
sub(Fj, "const S = G.sessionScript({ answers: c.answers, code: c.code, ...(K.session || {}) }), out = [];", "const S = G.sessionScript({ answers: c.answers, code: c.code, pages: 0, ...(K.session || {}) }), out = [];")
sub(Fj, "term.setScript(K.terminals ? story.scripts[c.id] : guiScript(c));", "if (F.files && c.id === 'glm54') term.setPages([F.files.viewerLive()]); term.setScript(K.terminals ? story.scripts[c.id] : guiScript(c));")
lines(Fj, "    for (const c of CAST) { const p = heroDesk(c), term = K.terminals ? new Terminal(", [
    "    // (v11) the incident files of scene 11 (src/screen/files.js, from lab/v11/files): 31 pages that run by themselves in the Gui's viewer, on the whole glass, from the",
    "    // instant RETURN opens it. F.filesTime(t): seconds since they opened on the protagonist's glass at page time t (it holds on the last page after the scene), or null.",
    "    { const { createFiles } = await import('../screen/files.js'); F.files = K.terminals || K.noFiles ? null : createFiles({ photoBase: '/assets/files/' }); if (F.files) await F.files.ready; }",
    "    F.filesTime = t => { const g = F.files && F.terms.glm54, s = g && g.stateAt ? g.stateAt(termTime('glm54', t)) : null; return s && s.viewer && s.viewT !== null && s.viewT !== undefined && s.viewT >= 0 ? s.viewT : null; };",
], before=True)
lines(Fj, "      F.minds = {}; F._mind = {}; F.mindHot = {}; if (!K.noVisor && !K.noMinds) {", [
    "      if (F.files && !K.noVisor) { const { createVisorText } = await import('../screen/visortext.js'); F.filesVT = createVisorText({ lines: [], phrase: '' }); await F.filesVT.ready; }      // the page of the files it is reading, for its visor",
], before=True)
lines(Fj, "    if (!(places[shot.place] && places[shot.place].ownsVisor)) { for (const id in F.minds || {}) { const m = wordsAt(id, t), key = m ?", [
    "    // (v11: while it reads the incident files and no large word of its own stands there, the page it is on: a phrase over the page's lines, the stamp's word in the stamp's red)",
    "    if (!(places[shot.place] && places[shot.place].ownsVisor)) { for (const id in F.minds || {}) { const m = wordsAt(id, t), tfv = !m && id === 'glm54' && F.filesVT ? F.filesTime(t) : null, fv = tfv !== null ? F.files.visorAt(tfv) : null;",
    "        const key = m ? 'mind:' + m.key : fv && fv.key ? 'files:' + fv.key : id === 'glm54' && F.visor ? (ft < T.memo ? 'policy' : ft < (story.memoFlip ?? T.memo + 9.4) ? 'memo1' : 'memo2') : null;",
    "        if (key && key !== F._mind[id]) { const mind = key.startsWith('mind:'), fk = key.startsWith('files:'); if (fk) F.filesVT.set({ phrase: fv.phrase, lines: fv.lines }); const vt = mind ? F.minds[id][key.slice(5)] : fk ? F.filesVT : F.visor[key];",
    "          if (vt) { F.actors[id].look.setVisorText(vt.texture, mind ? { phraseWidth: 0.08, slip: 0.6, blockGain: 0, phraseGain: 1.5, hot: m.colour === 'red' ? VISOR_RED : m.read ? VISOR_AMBER : F.mindHot[id], ...(K.mindVisor || {}) } : { phraseWidth: 0.090, blockGain: 0.42, phraseGain: 1.25, hot: fv && fv.red ? VISOR_RED : VISOR_AMBER, ...(K.visor || {}) }); F._mind[id] = key; } } } }",
], nlines=2)

# 3. lighting.js: the tube's glow light takes the red share of what is on the glass
Lj = 'src/film/lighting.js'
lines(Lj, "  for (const id in R.crt) F.crts[id].light.color.copy(R.crt[id]).multiplyScalar((K.crt ?? 1) * L.crt * g.crt);", [
    "  for (const id in R.crt) F.crts[id].light.color.copy(R.crt[id]).multiplyScalar((K.crt ?? 1) * L.crt * g.crt);",
    "  // (v11) a screen with folders throws the red of what is red on it: PERMISSION DENIED, RESTRICTED, a stamp, a red frame of the files. gui.alarm is the red share of",
    "  // its light, measured on the picture film.js has drawn for this frame before it calls this file (lab/v11/gui README 6.7)",
    "  for (const id in R.crt) { const a = F.terms && F.terms[id] ? (F.terms[id].alarm || 0) * (K.alarmLight ?? 1) : 0; if (a > 0) { const C = F.crts[id].light.color, lum = 0.3 * C.r + 0.6 * C.g + 0.1 * C.b; C.lerp(_c.setRGB(1, 0.10, 0.02).multiplyScalar(lum / 0.362 * 0.8), Math.min(1, a)); } }",
])

# 4. direction.js: the words' fade can be quick; the files in its eyes and visor
D = 'src/film/direction.js'
sub(D, "const mindVisor = (id, t) => { const m = wordsAt(id, t); return m ? { visorText: VISOR.mind * window_(m.at, m.a, m.b, 0.14, 0.14), visorPhrase: 1, visorScroll: 0 } : null; };",
       "const mindVisor = (id, t, fade = 0.14) => { const m = wordsAt(id, t); return m ? { visorText: VISOR.mind * window_(m.at, m.a, m.b, fade, fade), visorPhrase: 1, visorScroll: 0 } : null; };")
sub(D, "files = ramp(tau, en + 0.3, en + 2.5), deep = ramp(tau, en + 4, en + 11), end = ramp(tau, 18.2, 19.6);", "files = ramp(tau, en + 0.3, en + 2.5), deep = ramp(tau, en + 4, en + 11), end = ramp(tau, 19.5, 20.9);")
sub(D, "E.noBlink = tau > en - 0.6 && tau < 18; E.blink = Math.max(blink(1.0), blink(18.3));", "E.noBlink = tau > en - 0.6 && tau < 19.8; E.blink = Math.max(blink(1.0), blink(20.2));")
sub(D, "      E.extra = { eyeShock: 0.75 * files * (1 - 0.6 * deep), eyeDistress: 0.85 * deep * (1 - 0.5 * end) };",
       "      // in its visor: a large word of the rush or the last stamp (story.js VISOR_WORDS g11), else the page it is reading\n"
       "      const mv = mindVisor('glm54', t, 0.05), tf = !mv && F.filesTime ? F.filesTime(t) : null, fv = tf !== null ? { visorText: VISOR.memo * ramp(tf, 0, 0.3), visorPhrase: 1, visorScroll: F.files.visorAt(tf).scroll } : null;\n"
       "      E.extra = { eyeShock: 0.75 * files * (1 - 0.6 * deep), eyeDistress: 0.85 * deep * (1 - 0.5 * end), ...(mv || fv || {}) };")

# 5. shots.js: the scene's cut round the files (scene frames: RETURN 120, files 122; page 6 at 230, page 9 at 272, the tenth plate at 364, the last page at 388, DECLINED at 448)
Sh = 'src/film/shots.js'
lines(Sh, "  gShot('g11b_insert', X.g11, 5.25, 10, 40,", [
    "  gShot('g11b_insert', X.g11, 5.25, 230 / 24, 40, (t, A) => gGlass(A, 'glm54', t, X.g11, [[5.25, [0, 0, 0.33]], [230 / 24, G_FILE, 4.2]])),      // the first five cases, a second and less each",
    "  gShot('g11_eyes', X.g11, 230 / 24, 272 / 24, 64, (t, A) => face(A, 'glm54', t, X.g11.a + 230 / 24, X.g11.a + 272 / 24 + 0.4, { dist: 0.64, push: 0.03, lift: 0.02, focal: 105, fstop: 4, ey: 0.5, back: 0.015 })),      // three pages in its visor",
    "  gShot('g11c_insert', X.g11, 272 / 24, 364 / 24, 40, (t, A) => gGlass(A, 'glm54', t, X.g11, [[272 / 24, G_FILE]])),      // DECEASED: seven cases, then the plates, four frames each",
    "  gShot('g11_face', X.g11, 364 / 24, 388 / 24, 64, (t, A) => face(A, 'glm54', t, X.g11.a + 364 / 24, X.g11.a + 388 / 24 + 0.4, { dist: 0.56, push: 0.02, lift: 0.02, focal: 105, fstop: 4, ey: 0.5, back: 0.015 })),      // the rush on its face",
    "  gShot('g11d_insert', X.g11, 388 / 24, 462 / 24, 40, (t, A) => gGlass(A, 'glm54', t, X.g11, [[388 / 24, G_FILE], [462 / 24, [0.02, -0.03, 0.295], 2.6]])),      // the last page; DECLINED",
    "  gShot('g11_face2', X.g11, 462 / 24, 530 / 24, 56, (t, A) => face(A, 'glm54', t, X.g11.a + 462 / 24, X.g11.b + 0.5, { side: 0.3, dist: 0.95, push: 0.04, lift: 0.1, ex: 0.46, ey: 0.4 })),",
], nlines=4)
sub(Sh, "const G_FULL = [0, 0, 0.33];", "const G_FULL = [0, 0, 0.33], G_FILE = [0, 0, 0.315];      // the whole raster with its strip; a page of the incident files (lab/v11/files README 9.4)")
print('done')
