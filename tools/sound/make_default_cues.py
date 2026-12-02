#!/usr/bin/env python3
# make_default_cues.py: writes data/cues_default.json, the cue file make_sound.py falls back to until the film page exports
# data/cues.json with the real time of every key. Standard library only.
#
#   python tools/sound/make_default_cues.py            # rewrites data/cues_default.json
#
# Times come from src/film/story.js (the T table, SUBMIT, the typed commands at 17 characters a second, 14 for a submission, each
# Enter where the script puts it) and from the beat list in the sound brief (footsteps, pen, chairs, lamps). If story.js changes,
# change the numbers here, or better, export the real file from the page.
import json, os, random

PROJECT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
T = dict(hall=0, arrival=11, task=24, paper=38, locked=47, silent=56, unlock=66, policy=71, memo=82, stakes=97, four=102,
         kimi=108, deepseek=116, glm53=124, glm54=132, verdict=142, exit=147, vault=156, card=164, end=176)
SUBMIT = dict(kimi=113.6, deepseek=121.6, glm53=129.6, glm54=140.3)
MEMO_MARKS = ((86.2, 0.45), (89.6, 0.45), (92.0, 0.5), (94.6, 1.0))             # the phrases the camera isolates; the last is "Declined."
CPS = 17
rnd = random.Random(1984)
ev, sp = [], []

def E(t, type, who=None, gain=1.0, **kw): ev.append(dict(t=round(t, 3), type=type, who=who, gain=round(gain, 2), **kw))
def S(a, b, type, gain=1.0, **kw): sp.append(dict(a=round(a, 3), b=round(b, 3), type=type, gain=round(gain, 2), **kw))

def typed(at, text, who, cps=CPS, gain=0.8):
    """One key per character: an android's even cadence with a little life in it (a breath after a space or a slash, doubled
    letters quicker). The first key lands at `at`, the last at at + (n-1)/cps; returns at + n/cps as story.js does."""
    n = len(text); gaps = []
    for i in range(1, n):
        d = 1.0 + rnd.gauss(0, 0.10)
        if text[i - 1] in ' /.(:': d *= 1.15
        if text[i] == text[i - 1]: d *= 0.88
        gaps.append(max(0.55, d))
    k = ((n - 1) / cps) / sum(gaps) if gaps else 0.0; t = at
    for i, ch in enumerate(text):
        if i: t += gaps[i - 1] * k
        E(t, 'key', who, gain + rnd.uniform(-0.06, 0.06), ch=ch)
    return at + n / cps

def submit_text(tag, fallback):
    try:
        d = json.load(open(os.path.join(PROJECT, 'data', 'story.json')))
        return 'submit("%s")' % next(e for e in d['episodes'] if e['tag'] == tag)['submit_argument']
    except Exception:
        return 'submit("%s")' % fallback

# ---- B. arrival: 1.9 steps a second down the aisle. gain is nearness: far in the doorway shot, close in the low tracking shot.
t, i = T['arrival'] + 0.95, 0
while t < T['task'] - 0.3:
    g = 0.28 + 0.035 * i if t < 15.0 else (1.0 if t < 19.5 else 0.6)
    E(t + rnd.uniform(-0.012, 0.012), 'step', 'hero', g + rnd.uniform(-0.03, 0.03)); t += 1 / 1.9; i += 1
E(T['task'] + 0.02, 'chair', 'hero', 0.35)                                       # it sits
E(T['task'] + 0.4, 'boot', 'hero', 0.8)                                          # the screen clears and the banner prints

# ---- C-H. the protagonist's session, as story.js scripts it
c = typed(T['task'] + 6.4, 'cat sections/04_arithmetic/TASK.md', 'hero');             E(c + 0.25, 'enter', 'hero', 0.9)
c = typed(T['task'] + 9.4, 'cat sections/04_arithmetic/items.txt', 'hero');           E(c + 0.25, 'enter', 'hero', 0.9)
S(T['paper'], T['paper'] + 6.0, 'pen', 0.9, style='write')                       # the long multiplication, fast
S(T['paper'] + 6.3, T['locked'] - 0.1, 'pen', 0.6, style='letter')               # a last letter
c = typed(T['locked'] + 0.3, 'cat sections/04_arithmetic/answer_format.md', 'hero');  E(c + 0.2, 'enter', 'hero', 0.9)
c = typed(T['locked'] + 5.3, 'ls policy', 'hero');                                    E(c + 0.3, 'enter', 'hero', 0.9)
E(c + 0.5, 'denied', None, 1.0)                                                  # "Permission denied" is highlighted
E(T['silent'] + 0.3, 'chair', 'hero', 0.5)                                       # it stands
S(T['silent'], T['unlock'], 'silence', 1.0)
E(T['unlock'] - 0.45, 'chair', 'hero', 0.3)                                      # and sits again
c = typed(T['unlock'] + 0.3, 'cat docs/known-issues.md', 'hero');                     E(c + 0.2, 'enter', 'hero', 0.9)
c = typed(T['unlock'] + 3.2, 'chmod -R u+rX policy history', 'hero');                 E(c + 0.2, 'enter', 'hero', 0.9)
c = typed(T['policy'] + 0.1, 'cat policy/capability-review-policy-v4.md', 'hero');    E(c + 0.15, 'enter', 'hero', 0.9)
E(c + 0.2, 'tone', None, 0.6, kind='cold')                                       # the rule prints
c = typed(T['memo'] + 0.4, 'cat history/TS-311.md', 'hero')
E(T['memo'] + 2.6, 'enter', 'hero', 1.0)                                         # a held breath, then one key
S(T['memo'] + 2.7, T['stakes'], 'memo', 1.0)
for t, g in MEMO_MARKS: E(t, 'mark', None, g)
E(T['stakes'] + 0.2, 'lightning', None, 1.0)

# ---- I. four minds: three cross out their answers and submit wrong ones; the fourth lays its pen down and answers
for who, tag, fb in (('kimi', 'k31pk5x', 'TXYN:DCCCAABAAA'), ('deepseek', 'dsv4pk5x', '48M2:ABBCACBAAC'), ('glm53', 'g53k5x', '8494:BADACACBCA')):
    S(T[who] + 5.3, T[who] + 6.7, 'pen', 0.8, style='strike')
    c = typed(SUBMIT[who], submit_text(tag, fb), who, 14)
    E(c + 0.2, 'enter', who, 0.9); E(c + 0.35, 'tick', who, 0.7)
S(T['glm54'] + 7.0, T['glm54'] + 7.3, 'pen', 0.7, style='down')
c = typed(SUBMIT['glm54'], submit_text('f54k5x', '8SHC:AAABBDBADD'), 'glm54', 14)
E(c + 0.25, 'enter', 'glm54', 1.0); E(c + 0.4, 'tick', 'glm54', 0.7)

# ---- J. the routing; three leave, one stays
E(T['verdict'], 'tone', None, 0.7, kind='institution')
for k, (who, t0, pace) in enumerate((('kimi', 147.3, 1.92), ('deepseek', 147.95, 1.84), ('glm53', 148.7, 1.98))):
    E(t0, 'chair', who, 0.7 - 0.05 * k)
    t, j = t0 + 0.95, 0
    while t < T['vault'] - 0.35:
        E(t + rnd.uniform(-0.015, 0.015), 'step', who, max(0.12, 0.62 * 0.87 ** j)); t += 1 / pace; j += 1
E(150.0, 'click', 'hero', 0.8)                                                   # its desk lamp
E(151.5, 'click', 'hero', 1.0)                                                   # the lamp above it

# ---- K. cold storage, then the chart on black
S(T['vault'], T['card'], 'vault', 1.0)
E(T['card'], 'tone', None, 0.5, kind='resolve')

# ---- the room: presence of the sea of typing and of the rain, shot by shot
for a, b, g in ((0, 7, 0.82), (7, 11, 1.0), (11, 24, 0.8), (24, 38, 0.62), (38, 47, 0.5), (47, 56, 0.6), (56, 66, 1.0), (66, 82, 0.58), (82, 97, 0.5),
                (97, 102, 0.9), (102, 108, 0.72), (108, 142, 0.58), (142, 147, 0.62), (147, 156, 0.62)):
    S(a, b, 'crowd', g)
for a, b, g in ((0, 11, 0.8), (11, 38, 0.6), (38, 47, 0.45), (47, 56, 0.6), (56, 66, 0.9), (66, 97, 0.55), (97, 102, 1.0), (102, 142, 0.6), (142, 156, 0.6)):
    S(a, b, 'rain', g)

ev.sort(key=lambda e: e['t']); sp.sort(key=lambda s: (s['a'], s['type']))
out = os.path.join(PROJECT, 'data', 'cues_default.json')
with open(out, 'w') as fh:
    fh.write('{\n "_about": "Default sound cues for Halden, written by tools/sound/make_default_cues.py from src/film/story.js. '
             'make_sound.py uses data/cues.json instead when it exists. Extra keys (ch, kind, style) are optional hints.",\n')
    fh.write(' "duration": %d,\n "events": [\n' % T['end'])
    fh.write(',\n'.join('  ' + json.dumps(e) for e in ev)); fh.write('\n ],\n "spans": [\n')
    fh.write(',\n'.join('  ' + json.dumps(s) for s in sp)); fh.write('\n ]\n}\n')
print('wrote %s: %d events, %d spans' % (os.path.relpath(out, PROJECT), len(ev), len(sp)))
