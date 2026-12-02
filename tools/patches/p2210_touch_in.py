#!/usr/bin/env python3
"""p2210_touch_in.py: lab/v11/touch into the live film (its README 5.1 was run and its seven files copied; this is 5.3, "what only the director can do", and the page times).
The three scenes move from page times 2000 / 2020 / 2040 to 2900 / 2920 / 2940: the round-two piece `oner` has the hundred from 2000.
EDL: `blow` (from its second shot) takes the place of the stand-in `officer`; `hands` stands between its decision and its submission; `taken` after the board.
Before-copies: versions/v11_before/*_2210_before_touch.js."""
def sub(path, old, new, count=1):
    s = open(path).read(); n = s.count(old); assert n == count, f'{path}: expected {count} of {old[:70]!r}, found {n}'
    open(path, 'w').write(s.replace(old, new)); print('ok', path, old[:60].replace('\n', ' '))
S, Fj, Lj = 'src/film/story.js', 'src/film/film.js', 'src/film/lighting.js'
sub(S, "  blow:  { a: 2000, b: 2000 + 312 / 24,", "  blow:  { a: 2900, b: 2900 + 312 / 24,")
sub(S, "  hands: { a: 2020, b: 2020 + 204 / 24,", "  hands: { a: 2920, b: 2920 + 204 / 24,")
sub(S, "  taken: { a: 2040, b: 2040 + 312 / 24,", "  taken: { a: 2940, b: 2940 + 312 / 24,")
sub(S, "[X.come4.a, X.come4.b], [X.officer.a, X.officer.b],", "[X.come4.a, X.come4.b], [X.blow.a + 2.75, X.blow.b],")
sub(S, "[X.decide.a, X.decide.b], [X.g12.a, X.g12.b],", "[X.decide.a, X.decide.b], [X.hands.a, X.hands.b], [X.g12.a, X.g12.b],")
sub(S, "  [T.verdict, T.exit],\n", "  [T.verdict, T.exit], [X.taken.a, X.taken.b],\n")
sub(S, "  { name: 'hands',    at: 339, frames: 8, src: X.decide.a + 2.7 },      // STAND-IN until the hands are in: it looks up at the eye", "  { name: 'hands',    at: 339, frames: 8, src: X.hands.a + 3.35 },      // its hand closed over GLM 5.3's (lab/v11/touch, x_hands2)")
sub(Fj, "import { G11 } from './story.js';", "import { G11 } from './story.js';\n// v11 touch: the lamps its set-ups lift out of the hall, the set-ups that wear the fine helmet, GLM 5.4's lamp going out as it is taken\nimport { TOUCH_HALL, TOUCH_FINE } from './touchshots.js';\nimport { touchLamp } from './touch.js';")
print('story and imports done')
