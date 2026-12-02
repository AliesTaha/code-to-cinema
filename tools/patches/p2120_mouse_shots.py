#!/usr/bin/env python3
"""p2120_mouse_shots.py: two shots of its hand on the mouse (lab/v11/gui README 13.4, item 6: "No shot of the cut shows the mouse"; the owner: "computer use seen", "its mouse hovers over the X button").
g6_mouse: the double click that opens the first folder. g9_mouse: the hand slides the mouse to the close box. Before-copies: versions/v11_before/*_2120_before_mouse_shots.js."""
def sub(path, old, new, count=1):
    s = open(path).read(); n = s.count(old); assert n == count, f'{path}: expected {count} of {old[:70]!r}, found {n}'
    open(path, 'w').write(s.replace(old, new)); print('ok', path, old[:60].replace('\n', ' '))
Sh, Fj, Lj = 'src/film/shots.js', 'src/film/film.js', 'src/film/lighting.js'
sub(Sh, "const gShot = (name, x, a, b, spp, cam, extra = {}) =>",
    "/** Its hand on the mouse, from in front of the desk on its left (the set-up of lab/v11/gui stills/32): the fingers come towards the lens, the candidate soft behind them.\n"
    " *  The lens stands on where the mouse lies at the shot's first instant and creeps in; the mouse moves in the frame. a, b: seconds into scene x. */\n"
    "const gMouse = (A, id, t, x, a, b) => { const m = A.mouse(id, x.a + a), u = ramp(t, x.a + a, x.a + b, ease.sine);\n"
    "  return { pos: add(m, [-0.285 + 0.02 * u, 0.165 - 0.01 * u, -0.385 + 0.03 * u]), look: add(m, [0.015, 0, 0.005]), focal: 60, fstop: 8, focusOn: add(m, [0, 0.02, 0]), sway: 0.001 }; };\n"
    "const gShot = (name, x, a, b, spp, cam, extra = {}) =>")
sub(Sh, "  gShot('g6_third', X.g6, 0, 2.5,", "  gShot('g6_mouse', X.g6, 1.5, 2.5, 48, (t, A) => gMouse(A, 'glm54', t, X.g6, 1.5, 2.5)),\n  gShot('g6_third', X.g6, 0, 1.5,")
sub(Sh, "  gShot('g9b_insert', X.g9, 7.6, 10.7,", "  gShot('g9_mouse', X.g9, 7.6, 8.5, 48, (t, A) => gMouse(A, 'glm54', t, X.g9, 7.6, 8.5)),\n  gShot('g9b_insert', X.g9, 8.5, 10.7,")
sub(Fj, "    key: (id, ch) => { const c = F.crts[id], k = c && c.keyAt(ch);", "    mouse: (id, t) => { if (F.mice[id]) return F.mice[id].worldAt(termTime(id, t)); const p = heroDesk(castOf(id)); return [p.x - 0.335, DESK.height + 0.02, p.z + 0.165]; },\n    key: (id, ch) => { const c = F.crts[id], k = c && c.keyAt(ch);")
sub(Lj, "  g6_third: { kind: 'ots' }, g7_third: { kind: 'ots' }, g9_third: { kind: 'ots' }, g12_third: { kind: 'ots' },", "  g6_mouse: { kind: 'ots' }, g9_mouse: { kind: 'ots' },\n  g6_third: { kind: 'ots' }, g7_third: { kind: 'ots' }, g9_third: { kind: 'ots' }, g12_third: { kind: 'ots' },")
print('done')
