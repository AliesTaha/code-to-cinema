#!/usr/bin/env python3
"""p1845_key_visor.py: (1) the close-up of RETURN in scene 11 from a low three-quarter angle, so that the gap under the finger and the key's travel are seen;
(2) a long phrase of the incident files is set narrower so that it fits the visor; (3) the two tight face shots of the files stopped down so the words are sharp."""
def sub(path, old, new, count=1):
    s = open(path).read(); n = s.count(old); assert n == count, f'{path}: expected {count} of {old[:70]!r}, found {n}'
    open(path, 'w').write(s.replace(old, new)); print('ok', path, old[:60])
Sh = 'src/film/shots.js'
s = open(Sh).read().split('\n'); i = [k for k, l in enumerate(s) if l.startswith("  gShot('g11_key', X.g11, 2.7, 5.25, 56,")]; assert len(i) == 1
assert s[i[0] + 1].startswith("      return { pos: add(k, [0.06, 0.3 - 0.04 * u, 0.1 - 0.015 * u]), look: add(k, [0.007, 0, 0.002]), up: [0, 0, -1]")
s[i[0] + 1] = ("      // (from the keypad's side, low: the little finger is seen from its outer side with the air under it, RETURN's cap and legend below; v10 looked straight down, where a hover and a touch look alike)\n"
               "      const o = globalThis.__keyCam || {}, P = o.pos || [0.13, 0.07, 0.10], Lk = o.look || [-0.012, 0.008, 0];\n"
               "      return { pos: add(k, [P[0] - 0.012 * u, P[1] - 0.006 * u, P[2] - 0.008 * u]), look: add(k, Lk), focal: o.focal || 100, fstop: o.fstop || 11, focusOn: add(k, [0, 0.01, 0]), sway: 0.0005 }; }),")
open(Sh, 'w').write('\n'.join(s)); print('ok', Sh, 'g11_key')
sub(Sh, "X.g11.a + 272 / 24 + 0.4, { dist: 0.64, push: 0.03, lift: 0.02, focal: 105, fstop: 4,", "X.g11.a + 272 / 24 + 0.4, { dist: 0.64, push: 0.03, lift: 0.02, focal: 105, fstop: 8,")
sub(Sh, "X.g11.a + 388 / 24 + 0.4, { dist: 0.56, push: 0.02, lift: 0.02, focal: 105, fstop: 4,", "X.g11.a + 388 / 24 + 0.4, { dist: 0.56, push: 0.02, lift: 0.02, focal: 105, fstop: 9,")
sub('src/film/film.js', ": { phraseWidth: 0.090, blockGain: 0.42, phraseGain: 1.25, hot: fv && fv.red ? VISOR_RED : VISOR_AMBER, ...(K.visor || {}) });",
    ": { phraseWidth: fk ? Math.min(0.090, 1.3 / Math.max(1, (fv.phrase || '').length)) : 0.090, blockGain: 0.42, phraseGain: 1.25, hot: fv && fv.red ? VISOR_RED : VISOR_AMBER, ...(K.visor || {}) });")
