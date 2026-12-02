#!/usr/bin/env python
# sound3_cues.py: the cues of the two parts of the picture that were rebuilt on 1 Dec and that src/film/cues.js knows nothing of:
#   (A) THE INTRO ("intro B": the slowed flight, the subway insert o2_donut, the billboard, the hologram, the burst, the arm, the window)
#   (B) THE ENDING's new instants (lab/v11/fix/endpin, endrelease, end7, end9, end6), and the stored units waking in the descent.
# It reads the cue sheet the film page gave (cues_v11.json), ADDS spans and events of its own types (all begin `s3`) and writes it back.
# tools/sound/build_v11.sh runs it between the cue sheet and the mix. tools/sound/hs_sound3.py makes the sounds.
#
# NOTHING HERE IS AN ABSOLUTE FILM SECOND. Everything is keyed to:
#   - a SHOT of the cut list by name (cues_v11.json `shots`: o2_slow*, o2_sky, o2_donut, o2_face), or
#   - the insert's own frame u (film = o2_donut's start + u / 24, through the cut list), the hologram's clock h (u = H0 + h), or
#   - a SCENE FRAME of `fall` (page = the scene's first page + f / 24, then through the cut list; an instant the cut leaves out is dropped and said).
# THE NUMBERS THAT ARE TYPED IN (U, H, END below) are frames of those clocks, copied from the builders' hand-overs
# (lab/v11/introB/README.md, round ten; lab/v11/fix/end*/README.md). If a builder moves an instant on its own clock, the number here must follow.
#
# Usage: sound3_cues.py <cues_v11.json> [--dry]      (--dry: print what would be added, write nothing)
import json, sys

FPS = 24.0
# ---- (A) the insert's clock u (frames of o2_donut) and the hologram's clock h (u = H0 + h). lab/v11/introB/README.md, rounds nine and ten.
H0 = 484                      # the lens leaves the train: h 0 (page frame 86884 = 3600 s * 24 + 484)
VOICE_U = 6                   # the voice's second 0 is the insert's frame 6 (film frame 236 with the insert at 230)
U = {'in': (0, 20),           # the flight meets the train, in through the first car's window
     'laptop': (44, 140), 'door1': 155, 'phone': (170, 258), 'door2': 313, 'monitor': (328, 462),
     'whip': 463, 'window': 468, 'out': 484, 'board': 487,
     'my_way_in': 820}        # h 336: the subway builder's line from the hologram's exit pose to the flight (the arrival)
H = {'lift': (108, 125),      # the board's picture leaves the board
     # sound4 (1 Dec, evening): THE PULSE IS A RING OF LIGHT (src/open2/holo/mast/boards.js PULSE.h0 / FRONT): it leaves the chest at h ~114, its edge leaves
     # the frame at h ~143; the owner's billboards switch ON as the edge crosses them. The sound: a rising sweep from the centre outward, over by h 150.
     'pulse': (116, 152), 'pulse_out': 145,   # director 18:50: blue hold +12 (holobody2)
     'boards_on': (126, 129, 133.5),          # one soft "on" tick per billboard as the edge reaches it (the brief: about h 124, 127, 131-132)
     'figure': (125, 222),    # the figure stands and talks
     # (director 18:50: the galaxy is OUT, owner) 'galaxy': (125, 222),    # sound4: a galaxy turns in its skull while it talks: a very faint slow shimmer on the figure's bed
     'arm': (186, 204), 'breath': (207, 221), 'burst': 222,
     # sound4: THE BURST IS A POWER SURGE: the ring leaves the chest at h 222, each tower / billboard flares and dies as it is reached, the city is dark by h ~240
     'surge': (222, 239),                     # the power-down whine (0.7 s)
     'clacks': (227, 230, 233, 236.5, 240),   # relays: one billboard cutting out each
     'dark': 242,                             # the city's bed and rain are down by here and stay down; nothing electrical after it
     'hold_end': 242, 'speed_peak': (270, 290),   # the flight: the lens HOLDS on the arm to h 242, one accelerating move, peak speed over h 270-290
     'arm_alone': 254, 'through': 268, 'wall': 304, 'flight_end': 336}
# ---- (B) scene frames of `fall` (lab/v11/fix/endpin/README.md round two and one; endrelease; end7; end9)
END = [  # (frame or (a, b), kind, what)
    ((347, 350.5), 'tear', 'her arm tears out of its hands (the struggle)'),
    (350.5, 'handoff', 'the hand that lost her arm'),
    (365, 'palm', 'her palm on the deck (on one knee)'),
    (366, 'knee', 'her knee on the deck'),
    (391.0, 'hitpalms', 'THE TAKE-DOWN: her palms on the grating'),
    (391.5, 'hitchest', 'THE TAKE-DOWN: her chest on the grating'),
    ((426, 429), 'strain', 'the last of her push-up, the arm on her back'),
    (432.5, 'pressed', 'pressed flat: a second, softer hit'),
    ((477, 487), 'strain', 'the second effort'),
    (598, 'words', "his words IT'S OKAY. (one cue: a mark, no sound)"),
    (706, 'handoff', "the two's hands come off (706)"),
    (712, 'handoff', "the two's hands are off (712)"),
    (746.4, 'palms2', 'both her palms take her weight'),
    ((747, 756), 'toes', 'her toes scrape the deck as her hips rise'),
    (849.4, 'palm', 'her palm on the grating before her body (her-palm)'),
]
DESCENT = (1063, 1147)        # the descent: the shelved units wake as he passes the tiers (end7); his face from about 1129 (end9)
FACE = 1129
GONE = ('wrench 384', 'strike 394.7', 'still 506', 'surge 618', 'her-free (she is free at 744)', 'her old footfalls 756.0 761.8 768.0 772.3 776.6 (the rig is read instead)')

def main():
    path = sys.argv[1]; dry = '--dry' in sys.argv
    d = json.load(open(path)); edl = d['edl']; shots = {}; notes = []
    for s in d.get('shots') or []: shots.setdefault(s['name'], s)
    def film(page):
        for pa, pb, f in edl:
            if pa - 1e-9 <= page < pb - 1e-9: return f + (page - pa)
        return None
    # (a second run on the same file: what the first one added is taken out first)
    d['events'] = [e for e in d['events'] if not e.get('s3')]; d['spans'] = [s for s in d['spans'] if not s.get('s3')]
    d['notes'] = [n for n in d.get('notes') or [] if not n.startswith('sound3:')]
    ev, sp = [], []

    # ------------------------------------------------------------------ (A) the intro
    donut = shots.get('o2_donut')
    if donut is None: notes.append('sound3: no shot o2_donut in the cut list (intro B is off): no intro sound is added')
    else:
        A = donut['a']; B = donut['b']; P0 = donut['page'][0]
        def tu(u):
            t = film(P0 + u / FPS)
            return None if t is None or t > B + 1e-6 else round(t, 4)
        k = {'donut': [A, B], 'voice_t0': tu(VOICE_U), 'fps': FPS}
        fl = sorted((s for s in d['shots'] if s['b'] <= A + 1e-6 and s['name'].startswith('o2_')), key=lambda s: s['a'])
        k['flight'] = [[s['name'], s['a'], s['b']] for s in fl]
        sky = shots.get('o2_sky'); k['sky'] = [sky['a'], sky['b']] if sky and sky['b'] <= A + 1e-6 else None
        after = sorted((s for s in d['shots'] if s['a'] >= B - 1e-6 and s['name'].startswith('o2_')), key=lambda s: s['a'])
        k['face'] = [after[0]['a'], after[0]['b']] if after and abs(after[0]['a'] - B) < 1e-3 else None
        miss = []
        for name, v in U.items():
            r = [tu(x) for x in v] if isinstance(v, tuple) else tu(v)
            if r is None or (isinstance(r, list) and None in r): miss.append('u ' + name); continue
            k[name] = r
        for name, v in H.items():
            r = [tu(H0 + x) for x in v] if isinstance(v, tuple) else tu(H0 + v)
            if r is None or (isinstance(r, list) and None in r): miss.append('h ' + name); continue
            k[name] = r
        end = k['face'][1] if k['face'] else B
        sp.append({'a': fl[0]['a'] if fl else A, 'b': end, 'type': 's3intro', 'gain': 1, 's3': True, 'scene': 'donut', 'k': k, 'src': 'sound3'})
        notes.append('sound3: intro B: one span s3intro %.3f to %.3f s (the flight %d shots from %.3f s, the insert %.3f to %.3f s, the voice from %.3f s); keyed to the shots, the insert\'s frame u and the hologram\'s clock h (u = %d + h)'
                     % (sp[-1]['a'], end, len(fl), fl[0]['a'] if fl else A, A, B, k['voice_t0'] or -1, H0))
        if miss: notes.append('sound3: intro B: NOT IN THIS CUT (no sound laid for them): ' + ', '.join(miss))
        notes.append('sound3: intro B (sound4): the pulse is laid at h %g to %g (boards on at h %s); the power surge: whine h %g to %g, relays at h %s, dark from h %g; the flight holds to h %g'
                     % (H['pulse'] + (', '.join('%g' % x for x in H['boards_on']),) + H['surge'] + (', '.join('%g' % x for x in H['clacks']), H['dark'], H['hold_end'])))

    # ------------------------------------------------------------------ (B) the ending
    fall = next((s for s in d.get('scenes') or [] if s['name'] == 'fall'), None)
    if fall is None: notes.append('sound3: no scene `fall`: nothing added to the ending')
    else:
        F0 = fall['page'][0]; near = [e for e in d['events'] if e.get('room') == 'well' and e.get('scene') == 'fall' and e.get('dist') is not None]
        def like(t):
            if not near: return 1.0, 0.0
            e = min(near, key=lambda e: abs(e['t'] - t)); return float(e.get('gain') or 1.0), float(e.get('pan') or 0.0)
        laid, out = [], []
        for fr, kind, what in END:
            if isinstance(fr, tuple):
                # (a span: the piece of it the cut shows, frame by frame)
                ts = [(f, film(F0 + f / FPS)) for f in [fr[0] + i * 0.5 for i in range(int((fr[1] - fr[0]) * 2) + 1)]]; ts = [(f, t) for f, t in ts if t is not None]
                if len(ts) < 2 or ts[-1][1] - ts[0][1] < 0.04 or abs((ts[-1][1] - ts[0][1]) - (ts[-1][0] - ts[0][0]) / FPS) > 0.02: out.append('%s %g-%g' % (kind, fr[0], fr[1])); continue
                g, pan = like(ts[0][1])
                sp.append({'a': round(ts[0][1], 4), 'b': round(ts[-1][1], 4), 'type': 's3span', 'kind': kind, 'gain': round(g, 3), 'pan': round(pan, 3), 's3': True, 'room': 'well', 'scene': 'fall', 'frame': [ts[0][0], ts[-1][0]], 'what': what, 'src': 'sound3'})
                laid.append('%s %g-%g at %.3f-%.3f s' % (kind, ts[0][0], ts[-1][0], ts[0][1], ts[-1][1])); continue
            t = film(F0 + fr / FPS)
            if t is None: out.append('%s %g' % (kind, fr)); continue
            g, pan = like(t)
            if kind == 'words':
                if not any(e['type'] == 'words' and abs(e['t'] - t) < 0.3 for e in d['events']):
                    ev.append({'t': round(t, 4), 'type': 'words', 'who': 'hero', 'gain': 1, 'text': "IT'S OKAY.", 's3': True, 'scene': 'fall', 'frame': fr, 'src': 'sound3', 'page': round(F0 + fr / FPS, 4)})
                    laid.append('words (mark) %g at %.3f s' % (fr, t))
                continue
            ev.append({'t': round(t, 4), 'type': 's3hit', 'kind': kind, 'who': 'glm53' if kind != 'handoff' else 'overseer', 'gain': round(g, 3), 'pan': round(pan, 3), 's3': True, 'room': 'well', 'scene': 'fall', 'frame': fr, 'what': what, 'src': 'sound3', 'page': round(F0 + fr / FPS, 4)})
            laid.append('%s %g at %.3f s' % (kind, fr, t))
        a, b, fc = film(F0 + DESCENT[0] / FPS), film(F0 + (DESCENT[1] - 0.5) / FPS), film(F0 + FACE / FPS)
        if a is not None and b is not None and b > a:
            sp.append({'a': round(a, 4), 'b': round(b + 0.5 / FPS, 4), 'type': 's3wake', 'gain': 1, 's3': True, 'room': 'well', 'scene': 'fall', 'frame': list(DESCENT), 'face': round(fc, 4) if fc is not None else None, 'src': 'sound3'})
            laid.append('wake (the stored units) %g-%g at %.3f-%.3f s, gone by his face (%s s)' % (DESCENT[0], DESCENT[1], a, sp[-1]['b'], '%.3f' % fc if fc is not None else '?'))
        else: out.append('wake %g-%g' % DESCENT)
        notes.append('sound3: the ending (scene frames of `fall`, first page %.3f s): %s' % (F0, '; '.join(laid) or 'nothing'))
        if out: notes.append('sound3: the ending: NOT IN THIS CUT, nothing laid: ' + ', '.join(out))
        stale = [e for e in d['events'] if e.get('scene') == 'fall' and e.get('kind') in ('strike', 'again', 'wrap')] + [s for s in d['spans'] if s.get('scene') == 'fall' and s.get('type') == 'creak']
        notes.append('sound3: the ending: cues the hand-overs call gone and that this sheet no longer has: ' + ', '.join(GONE)
                     + ('. STILL IN THE SHEET from src/film/cues.js (not mine to edit, left as they are): ' + ', '.join('%s %s at %.3f s' % (x['type'], x.get('kind'), x.get('t', x.get('a'))) for x in stale) if stale else ''))
    for n in notes: print('      ' + n)
    if dry:
        for e in ev: print('      + event', json.dumps(e))
        for s in sp: print('      + span ', json.dumps(s)[:400])
        return
    d['events'] += ev; d['spans'] += sp; d['events'].sort(key=lambda e: e['t']); d['spans'].sort(key=lambda s: s['a'])
    d['notes'] = (d.get('notes') or []) + notes
    json.dump(d, open(path, 'w'), indent=1)
    print('      sound3: %d events and %d spans added to %s' % (len(ev), len(sp), path))

if __name__ == '__main__':
    main()
