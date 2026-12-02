#!/usr/bin/env python3
# compose.py: writes score.json: EVERY note of the two pieces (instrument voice, start s, length s, MIDI pitch, velocity 0..1, articulation).
# Piece A "The Examination" (G minor, 3/4, an 8-bar falling ground, 8 turns): film 0 to ~117 s.
# Piece B "The White" (D minor, 6/8, a 12-bar ground turned 9 times, each turn adding; stops on the dominant; resolves in D major on the white).
# The candidate's motif: up a fourth, down a step, up a fourth, down a step, and it HANGS on the second degree (A D C F E in D minor).
# Articulations: sus (slow bow), det (separate bow), leg (slurred from the note before, portamento), harm (no vibrato, thin), trem, acc (sforzando), pno.
import json, math, os
H = os.path.dirname(os.path.abspath(__file__))
N = []   # notes
def add(piece, v, t, d, m, vel, art='sus', v2=None):
    if d <= 0.02: return
    n = dict(p=piece, v=v, t=round(t, 4), d=round(d, 4), m=m, vel=round(max(0.02, min(1.0, vel)), 3), art=art)
    if v2 is not None: n['vel2'] = round(max(0.0, min(1.0, v2)), 3)   # velocity at the note's end (a hairpin inside one bow)
    N.append(n)
PC = dict(C=0, Db=1, D=2, Eb=3, E=4, F=5, Gb=6, G=7, Ab=8, A=9, Bb=10, B=11); PC['C#'] = 1; PC['F#'] = 6
def pcs(s): return [PC[x] for x in s.split()]
def near(pcl, target):
    best = None
    for m in range(int(target) - 11, int(target) + 12):
        if m % 12 in pcl and (best is None or abs(m - target) < abs(best - target) or (abs(m - target) == abs(best - target) and m < best)): best = m
    return best
def stack(pcl, base, n):
    out = []; m = base
    while len(out) < n:
        if m % 12 in pcl: out.append(m)
        m += 1
    return out
def lerp(a, b, x): return a + (b - a) * max(0.0, min(1.0, x))

# =================================================================================================== PIECE A
LA = 72.4 / 42.0                      # one 3/4 bar: bar 43's downbeat is the embrace (film 72.4 s)
def tA(bar, beat=0.0):                # bar from 1; beat 0..3
    t = (bar - 1 + beat / 3.0) * LA
    return t + 0.045 * math.sin(2 * math.pi * t / (8 * LA))    # the tempo breathes once a turn (+-1.2 %), exact at every turn's start
GA = [('G Bb D', 43), ('F A D', 41), ('Eb G Bb D', 39), ('D F Bb', 38), ('C Eb G Bb', 36), ('Bb D G', 34), ('A C Eb G', 33), ('D F# A C', 38)]   # chord, bass (G2=43 ...)
MOT_A = [(8, 2, 1, 74), (1, 0, 3, 79), (2, 0, 3, 77), (3, 0, 3, 82), (4, 0, 3, 81)]            # (bar of turn [8 = pickup in the bar before], beat, beats, midi): D5 | G5 | F5 | Bb5 | A5
ANS_A = [(5, 0, 2, 75), (5, 2, 1, 79), (6, 0, 3, 74), (7, 0, 2, 72), (7, 2, 1, 75), (8, 0, 2, 74)]
def dynA(bar):
    pts = [(1, .5), (8, .5), (9, .5), (29, .5), (31, .62), (32.9, .78), (33, .8), (40, .86), (41, .92), (43, 1.0), (45, .92), (46, .95), (48.9, .85), (49, .7), (56, .68), (57, .7), (62, .72), (64.9, .78), (65, .5), (70, .0)]
    for (b0, d0), (b1, d1) in zip(pts, pts[1:]):
        if b0 <= bar <= b1: return lerp(d0, d1, (bar - b0) / max(1e-9, b1 - b0))
    return 0.0
def piece_a():
    P = 'A'; voic = [58, 62, 67]
    for turn in range(1, 9):
        for k in range(8):
            bar = (turn - 1) * 8 + k + 1; ch = pcs(GA[k][0]); bass = GA[k][1]; D = lambda x=0.0: dynA(bar + x); L = lambda beats: tA(bar, beats) - tA(bar)
            voic = sorted(near(ch, v) for v in voic)
            if len(set(voic)) < 3: voic = stack(ch, voic[0], 3)
            l, m, h = voic
            # the ground: cellos (and basses from turn 2, an octave down from turn 5)
            if turn == 7:
                add(P, 'vc', tA(bar), L(1) * 0.8, bass + 12, D() * .7, 'det'); add(P, 'cb', tA(bar), L(1) * 0.8, bass, D() * .6, 'det')
            else:
                add(P, 'vc', tA(bar), L(3) * 0.98, bass + (12 if (turn < 5 or bass < 36) else 0), D() * (.5 if turn == 1 and k < 2 else .8), 'sus' if k == 0 else 'leg')
                if turn >= 1: add(P, 'cb', tA(bar), L(3) * 0.97, bass - (12 if turn in (5, 6) and bass - 12 >= 28 else 0), D() * .75, 'sus')
            # the restless figure: violas in eighths (sixteenths with the seconds in turn 8)
            fig = [l, h, m, h, l, m]
            if turn == 8:
                st = stack(ch, near(ch, 62), 5); f16 = [0, 2, 1, 3, 2, 4, 3, 1, 2, 0, 1, 2]
                for i, j in enumerate(f16): add(P, 'vn2', tA(bar, i * .25), L(.25) * .9, st[j], D() * (.62 if i % 4 == 0 else .46), 'det' if i % 4 == 0 else 'leg')
            for i, mm in enumerate(fig):
                if turn == 8 and (5 <= k + 1 <= 6): break
                vv = D() * (.62 if i == 0 else .48) * (min(1.0, .3 + (bar - 1 + i / 6) / .5) if turn == 1 else 1.0)
                add(P, 'va', tA(bar, i * .5), L(.5) * (.55 if turn == 7 else .96), mm, vv, 'det' if (i % 3 == 0 or turn in (5, 6, 7)) else 'leg')
            if turn in (5, 6):
                for i, mm in enumerate(fig): add(P, 'vn2', tA(bar, i * .5), L(.5) * .96, mm + (3 if (mm + 3) % 12 in ch else 4 if (mm + 4) % 12 in ch else 5), D() * .5, 'det')
            # pad: seconds hold two inner notes (turns 3, 4, 7)
            if turn in (3, 4, 7): add(P, 'vn2', tA(bar), L(3) * .99, near(ch, 67), D() * .5, 'sus' if k == 0 else 'leg'); add(P, 'vn2.b', tA(bar), L(3) * .99, near([c for c in ch if c != near(ch, 67) % 12], 62), D() * .45, 'sus' if k == 0 else 'leg')
            # the felt piano: the ground's octave and a soft chord
            if turn in (3, 4, 5, 6, 7):
                pv = D() * (.75 if turn in (5, 6) else .6)
                add(P, 'pno', tA(bar), L(3) * 1.6, bass, pv, 'pno'); add(P, 'pno', tA(bar) + .012, L(3) * 1.6, bass - 12 if bass - 12 >= 26 else bass + 12, pv * .8, 'pno')
                for j, mm in enumerate(voic): add(P, 'pno', tA(bar, 1 if turn not in (5, 6) else 0) + .01 * j, L(2) * 1.5, mm, pv * .55, 'pno')
        base = (turn - 1) * 8
        def line(v, notes, shift=0, scale=1.0, art0='sus'):
            first = True
            for (b, beat, beats, m) in notes:
                bar = base if (notes is MOT_A and b == 8) else base + b   # the motif's pickup (8 in MOT_A) is in the bar BEFORE the turn
                if bar < 1: continue
                add(P, v, tA(bar, beat), (tA(bar, beat + beats) - tA(bar, beat)) * .99, m + shift, dynA(bar + beat / 3) * scale, art0 if first else 'leg', dynA(bar + (beat + beats) / 3) * scale); first = False
        if turn == 1:   # the flight: one thin high line, then the motif's first two notes as his face is seen
            add(P, 'vn1', tA(3), tA(9) - tA(3) - .3, 86, .2, 'harm', .1)
        if turn == 2: line('solo', MOT_A, 0, 1.5); line('solo', ANS_A, 0, 1.4)       # the candidate's motif, alone, as the cell is first seen
        if turn == 4: line('vn1', ANS_A, 0, .9)
        if turn == 5: line('vn1', MOT_A, 0, 1.0); line('vn1', ANS_A, 0, 1.0); line('vc.b', MOT_A, -24, .7); line('vc.b', ANS_A, -24, .7)
        if turn == 6: line('vn1', MOT_A, 0, 1.0); line('solo', MOT_A, 12, .95); line('vc.b', MOT_A, -12, .85); line('vn1', ANS_A, 0, 1.0); line('solo', ANS_A, 12, .9); line('vc.b', ANS_A, -12, .8)
        if turn == 7: line('vn1', [(5, 2, 1, 74), (6, 0, 2, 79), (6, 2, 1, 77), (7, 0, 3, 75), (8, 0, 2, 74)], 0, .9)
        if turn == 8:   # the three answer in parallel: the motif in quarters, three entries a third apart, two bars apart
            for v, bb, ns in (('vn1', 1, [74, 79, 77, 82, 81]), ('vc.b', 3, [58, 63, 62, 67, 65]), ('va.b', 5, [67, 72, 70, 75, 74])):
                pos = [(bb - 1, 2, 1), (bb, 0, 1), (bb, 1, 1), (bb, 2, 2), (bb + 1, 1, 2)]
                for i, ((b, beat, beats), m) in enumerate(zip(pos, ns)):
                    bar = base + b
                    if bar >= 1: add(P, v, tA(bar, beat), (tA(bar, beat + beats) - tA(bar, beat)) * .98, m, dynA(bar) * 1.05, 'det' if i == 0 else 'leg')
            add(P, 'vn1', tA(base + 7), tA(base + 7, 2) - tA(base + 7), 84, dynA(base + 7), 'sus'); add(P, 'vn1', tA(base + 7, 2), tA(base + 8) - tA(base + 7, 2), 82, dynA(base + 7), 'leg'); add(P, 'vn1', tA(base + 8), (tA(base + 9) - tA(base + 8)) * .98, 81, dynA(base + 8), 'leg')
            add(P, 'vc.b', tA(base + 7), tA(base + 9) - tA(base + 7) - .05, 57, dynA(base + 7) * .8, 'sus')
    # the end: a bare fifth on D (no third: piece B makes it minor), dying
    t0 = tA(65); d = 8.5
    for v, m, s in (('cb', 38, .8), ('vc', 50, .8), ('vc.b', 57, .7), ('va', 62, .7), ('vn2', 69, .6), ('vn1', 74, .6), ('pno', 38, .6), ('pno', 26, .5)):
        add(P, v, t0, d if v != 'pno' else 9.0, m, .5 * s, 'pno' if v == 'pno' else 'sus', 0.0)

# =================================================================================================== PIECE B
CY = 25.4; LB = CY / 12.0; PRE = 9 * CY + 3.4        # the white is at PRE = 232.0 s of the piece
def tB(cyc, bar, e=0.0):              # cycle from 1, bar from 1, e in eighths 0..6
    t = ((cyc - 1) * 12 + (bar - 1) + e / 6.0) * LB
    return t + 0.06 * math.sin(2 * math.pi * t / CY)          # +-1.5 % of tempo, exact at every cycle's start
GB = [('D F A', 38), ('C D F A', 36), ('Bb D F A', 34), ('G Bb D E', 31), ('A D E', 33), ('F A D', 41), ('Bb D F', 34), ('A C F', 33), ('G Bb D', 31), ('G Bb Eb', 31), ('A D E G', 33), ('A C# E G', 33)]
WAVE = [0, 2, 4, 5, 4, 2, 1, 3, 5, 6, 5, 3]; ACC = [1, .7, .8, .86, .7, .8, .95, .7, .8, .86, .7, .8]
LONG = [81, 81, 81, 79, 76, 77, 77, 77, 79, 79, 79, 79]            # violins' long line, one note a bar
RISE = [74, 76, 77, 79, 81, 81, 82, 84, 86, 87, 88, 88]            # the rise of cycle 8: a scale from D5 to E6, a step a bar
MOT = [(0, 4, 2, 69), (1, 0, 6, 74), (2, 0, 6, 72), (3, 0, 6, 77), (4, 0, 6, 76)]     # (bar [0 = pickup in the bar before], eighth, eighths, midi)  A4 | D5 | C5 | F5 | E5
def chord(bar, half=0):
    c, b = GB[bar - 1]
    if bar == 5 and half: return pcs('A C# E'), b
    return pcs(c), b
def wave(P, v, cyc, bar, base, dyn, slur=6, half=0, e0=0, e1=12, shift=0):
    c, _ = chord(bar)
    for i in range(e0, e1):
        cc = pcs('A C# E') if (bar == 5 and i >= 6) else c
        st = stack(cc, near(cc, base), 7); j = WAVE[(i + shift) % 12]
        add(P, v, tB(cyc, bar, i / 2), (tB(cyc, bar, (i + 1) / 2) - tB(cyc, bar, i / 2)) * (.97 if slur > 1 else .85), st[j], dyn * ACC[i] * .8, 'det' if (i % slur == 0) else 'leg')
def ground(P, cyc, bar, dyn, cb=True, pulse=False, acc=False):
    c, b = chord(bar)
    if pulse:
        for e in range(6):
            add(P, 'vc', tB(cyc, bar, e), LB / 6 * .7, b + 12, dyn * (1.0 if e % 3 == 0 else .75), 'det')
            if cb: add(P, 'cb', tB(cyc, bar, e), LB / 6 * .7, b, dyn * (1.0 if e % 3 == 0 else .75), 'det')
        return
    for h in (0, 3):
        a = 'acc' if acc else ('sus' if h == 0 else 'leg')
        add(P, 'vc', tB(cyc, bar, h), LB / 2 * .985, b + 12, dyn, a)
        if cb: add(P, 'cb', tB(cyc, bar, h), LB / 2 * .97, b if b >= 31 else b + 12, dyn * .95, a)
def pad(P, cyc, bar, dyn, v=('vn2.b', 'va.b')):
    for half in (0, 1):
        c, _ = chord(bar, half)
        if bar != 5 and half: continue
        d = LB if bar != 5 else LB / 2
        a = near(c, 65); b2 = near([x for x in c if x != a % 12], 60)
        add(P, v[0], tB(cyc, bar, half * 3), d * .99, a, dyn * .48, 'sus' if bar in (1, 6, 9) else 'leg'); add(P, v[1], tB(cyc, bar, half * 3), d * .99, b2, dyn * .48, 'sus' if bar in (1, 6, 9) else 'leg')
def mline(P, v, cyc, notes, dyn, shift=0, art0='sus', dyn2=None):
    first = True
    for (b, e, n, m) in notes:
        c2, b2 = (cyc, b) if b >= 1 else (cyc - 1, 12)
        if c2 < 1: continue
        t0 = tB(c2, b2, e); t1 = tB(c2, b2, e + n) if e + n <= 6 else tB(c2, b2 + 1, e + n - 6)
        add(P, v, t0, (t1 - t0) * .99, m + shift, dyn, art0 if first else 'leg', dyn2 if dyn2 is not None else dyn); first = False
def longline(P, v, cyc, line, dyn, bars=range(1, 13), shift=0, dyn_end=None):
    bars = list(bars)
    for i, bar in enumerate(bars):
        d0 = lerp(dyn, dyn_end if dyn_end is not None else dyn, i / max(1, len(bars) - 1)); d1 = lerp(dyn, dyn_end if dyn_end is not None else dyn, (i + 1) / max(1, len(bars) - 1))
        tie = i > 0 and line[bar - 1] == line[bars[i - 1] - 1]
        if tie: N[-1]['d'] = round(tB(cyc, bar + 1) - N[-1]['t'] - .02, 4) if bar < 12 else round(tB(cyc + 1, 1) - N[-1]['t'] - .02, 4); N[-1]['vel2'] = round(d1, 3); continue
        add(P, v, tB(cyc, bar), LB * .99, line[bar - 1] + shift, d0, 'sus' if i == 0 else 'leg', d1)
def piece_b():
    P = 'B'
    # ---- K1: the wave alone (violas), seconds join in canon, then the ground enters under the Eye (bar 8) with one cold high line
    for bar in range(1, 13):
        wave(P, 'va', 1, bar, 53, lerp(.42, .5, bar / 12))
        if bar >= 4: wave(P, 'vn2', 1, bar, 62, lerp(.4, .48, (bar - 4) / 8), shift=6); pad(P, 1, bar, .42)
        if bar >= 4: ground(P, 1, bar, .45 if bar < 8 else .55, cb=(bar >= 8))
    add(P, 'vn1', tB(1, 8), tB(2, 1) - tB(1, 8) - .1, 93, .22, 'harm', .3)
    # ---- K2: ground, two waves, pad, the violins' long line with its suspensions
    for bar in range(1, 13): wave(P, 'va', 2, bar, 53, .48); wave(P, 'vn2', 2, bar, 62, .46, shift=6); ground(P, 2, bar, .56); pad(P, 2, bar, .48)
    longline(P, 'vn1', 2, LONG, .52)
    # ---- K3: the candidate (solo violin) states the motif; RESTRICTED: violas shudder (tremolo) in bars 3 to 5; the answer in bars 9 to 12
    for bar in range(1, 13):
        if 3 <= bar <= 5:
            c, _ = chord(bar); add(P, 'va', tB(3, bar), LB * .99, near(c, 57), .55 if bar == 3 else .45, 'trem'); add(P, 'va.b', tB(3, bar), LB * .99, near([x for x in c if x != near(c, 57) % 12], 53), .5, 'trem')
        else: wave(P, 'va', 3, bar, 53, .5)
        wave(P, 'vn2', 3, bar, 62, .48, shift=6); ground(P, 3, bar, .6, acc=(bar == 3)); pad(P, 3, bar, .5, v=('vn1.b', 'vc.b'))
    mline(P, 'solo', 3, MOT, .72); N[-1]['d'] = round(tB(3, 5, 5) - N[-1]['t'], 4); N[-1]['vel2'] = .3
    longline(P, 'vn1', 3, LONG, .45, bars=range(6, 13))
    ANS = [(9, 0, 4, 79), (9, 4, 2, 82), (10, 0, 6, 82), (11, 0, 6, 81), (12, 0, 4, 79), (12, 4, 2, 76)]
    mline(P, 'solo', 3, ANS, .6)
    # ---- K4: the dilemma. The ground leaves (bars 3 to 8); the motif is asked, then asked again higher and thinner; nothing answers
    for bar in range(1, 13):
        wave(P, 'va', 4, bar, 53, .42 if 3 <= bar <= 8 else .46); wave(P, 'vn2', 4, bar, 62, .34 if 3 <= bar <= 8 else .42, shift=6)
        if bar <= 2 or bar >= 9: ground(P, 4, bar, .5 if bar <= 2 else lerp(.42, .55, (bar - 9) / 3))
        else: pad(P, 4, bar, .4); add(P, 'cb', tB(4, bar), LB * .98, chord(bar)[1], .34, 'sus' if bar == 3 else 'leg')
    mline(P, 'solo', 4, MOT[1:], .55); N[-1]['d'] = round(tB(4, 5, 4) - N[-1]['t'], 4); N[-1]['vel2'] = .2
    mline(P, 'solo', 4, [(6, 4, 2, 77), (7, 0, 6, 82), (8, 0, 6, 81), (9, 0, 6, 86), (10, 0, 6, 84)], .4, art0='harm', dyn2=.3); N[-1]['d'] = round(tB(4, 11, 4) - N[-1]['t'], 4); N[-1]['vel2'] = .08
    # ---- K5: the three answer in parallel: the motif's head passed between first violins, cellos and seconds, a bar apart; then the candidate alone on one long note; TIME: the basses begin to count
    for bar in range(1, 13):
        wave(P, 'va', 5, bar, 53, .42)
        ground(P, 5, bar, lerp(.45, .8, (bar - 10) / 2) if bar >= 11 else .45, pulse=(bar >= 11))
        if bar in (1, 2, 9, 10, 11, 12): pad(P, 5, bar, .42)
    for v, bar, ns in (('vn1', 3, [77, 82, 81]), ('vc.b', 4, [62, 67, 65, 64]), ('vn2', 5, [64, 69, 67]), ('vn1', 6, [81, 86, 84]), ('vc.b', 7, [53, 58, 57]), ('vn2', 8, [72, 77, 76])):
        add(P, v, tB(5, bar - 1, 3), tB(5, bar) - tB(5, bar - 1, 3), ns[0], .55, 'sus', .6)
        if len(ns) == 4: add(P, v, tB(5, bar), LB / 2, ns[1], .62, 'leg'); add(P, v, tB(5, bar, 3), LB / 6, ns[2], .55, 'leg'); add(P, v, tB(5, bar, 4), LB / 3 * .97, ns[3], .5, 'leg', .35)
        else: add(P, v, tB(5, bar), LB / 2, ns[1], .62, 'leg'); add(P, v, tB(5, bar, 3), LB / 2 * .97, ns[2], .55, 'leg', .35)
    mline(P, 'solo', 5, [(9, 0, 6, 81), (10, 0, 6, 82), (11, 0, 12, 81)], .5, dyn2=.7); N[-1]['d'] = round(tB(5, 12, 4) - N[-1]['t'], 4)
    add(P, 'solo', tB(5, 12, 4), tB(6, 1) - tB(5, 12, 4), 81, .8, 'det'); add(P, 'vn1', tB(5, 12, 4), tB(6, 1) - tB(5, 12, 4), 81, .8, 'det')
    # ---- K6: "I've decided: answer honestly." The motif whole, forte, first violins and the solo an octave above; the shock (bar 5): suddenly soft, then growing
    for bar in range(1, 13):
        d = .8 if bar <= 4 else lerp(.45, .7, (bar - 5) / 7)
        wave(P, 'va', 6, bar, 53, d, slur=1 if bar <= 4 else 6); wave(P, 'vn2', 6, bar, 62, d, shift=6, slur=1 if bar <= 4 else 6); ground(P, 6, bar, d, acc=(bar == 1)); pad(P, 6, bar, d * .8, v=('vn1.b', 'vc.b'))
    mline(P, 'vn1', 6, MOT[1:], .85, shift=12, art0='leg'); N[-1]['d'] = round(tB(6, 5, 5) - N[-1]['t'], 4); N[-1]['vel2'] = .4
    mline(P, 'solo', 6, MOT[1:], .9, shift=12, art0='leg'); N[-1]['d'] = round(tB(6, 5, 5) - N[-1]['t'], 4); N[-1]['vel2'] = .4
    mline(P, 'vn1', 6, [(6, 0, 6, 81), (7, 0, 4, 82), (7, 4, 2, 86), (8, 0, 6, 84), (9, 0, 4, 79), (9, 4, 2, 82), (10, 0, 6, 82), (11, 0, 6, 81), (12, 0, 4, 79), (12, 4, 2, 76)], .55, dyn2=.7)
    # ---- K7: LEAVE THE HALL; the fight (bars 5 to 9): tremolo, hammered beats, the solo straining upward; the storage door (bar 9.6): everything gone but the wave and one low note
    for bar in range(1, 13):
        c, b = chord(bar)
        if bar <= 4:
            d = lerp(.5, .85, (bar - 1) / 3); ground(P, 7, bar, d, pulse=True); wave(P, 'vn2', 7, bar, 62, d, shift=6, slur=1)
            add(P, 'va', tB(7, bar), LB * .99, near(c, 60), d, 'trem'); add(P, 'va.b', tB(7, bar), LB * .99, near([x for x in c if x != near(c, 60) % 12], 55), d, 'trem')
            longline(P, 'vn1', 7, LONG, d * .8, bars=[bar]) if bar == 1 else add(P, 'vn1', tB(7, bar), LB * .99, LONG[bar - 1] + (12 if bar >= 3 else 0), d * .8, 'leg')
        elif bar <= 9:
            e1 = 12 if bar < 9 else 8
            ground(P, 7, bar, .95, acc=True) if bar < 9 else (add(P, 'vc', tB(7, 9), LB * .62, b + 12, .95, 'acc'), add(P, 'cb', tB(7, 9), LB * .62, b, .95, 'acc'))
            wave(P, 'vn2', 7, bar, 62, .9, shift=6, slur=1, e1=e1); wave(P, 'vn1', 7, bar, 74, .9, slur=1, e1=e1)
            add(P, 'va', tB(7, bar), LB * (.99 if bar < 9 else .64), near(c, 60), .9, 'trem'); add(P, 'va.b', tB(7, bar), LB * (.99 if bar < 9 else .64), near([x for x in c if x != near(c, 60) % 12], 55), .9, 'trem')
        else:
            wave(P, 'va', 7, bar, 53, lerp(.28, .34, (bar - 10) / 2)); add(P, 'cb', tB(7, bar), LB * .98, b, .3, 'sus' if bar == 10 else 'leg')
    mline(P, 'solo', 7, [(5, 0, 6, 81), (6, 0, 6, 86), (7, 0, 6, 89), (8, 0, 6, 93), (9, 0, 4, 94)], .9, art0='acc'); N[-1]['d'] = round(tB(7, 9, 3.9) - N[-1]['t'], 4)
    # ---- K8: the bridge. The rise: from almost nothing, a scale that climbs a step a bar for twelve bars; she grabs him (bars 8, 9): two blows; the dominant opens
    for bar in range(1, 13):
        d = lerp(.22, .9, ((bar - 1) / 11) ** 1.3)
        wave(P, 'va', 8, bar, 53, d, slur=6 if bar < 9 else 1)
        if bar >= 3: wave(P, 'vn2', 8, bar, 62, d, shift=6, slur=6 if bar < 9 else 1)
        ground(P, 8, bar, d, cb=(bar >= 2), acc=(bar in (8, 9)), pulse=(bar >= 11))
        if bar >= 2: pad(P, 8, bar, d * .8, v=('vn1.b', 'vc.b'))
    longline(P, 'vn1', 8, RISE, .25, dyn_end=.92)
    longline(P, 'solo', 8, RISE, .5, bars=range(9, 13), shift=12, dyn_end=.95)
    # ---- K9: he steps back. The motif fortissimo as he leaves the edge (bars 1 to 4); then INVERTED, falling, as he falls (5 to 9); the memories: the motif in flashes, faster each time (9, 10);
    #          the hug: the dominant hammered, the loudest thing in the piece (11, 12); everything stops with the words. The motif's last note hangs.
    for bar in range(1, 13):
        d = 1.0 if bar >= 11 else .92
        wave(P, 'va', 9, bar, 53, d, slur=1); wave(P, 'vn2', 9, bar, 62, d, shift=6, slur=1); ground(P, 9, bar, d, acc=(bar in (1, 11, 12)), pulse=(bar >= 11)); pad(P, 9, bar, d * .8, v=('vn1.b', 'vc.b'))
        if bar >= 11: wave(P, 'vn1', 9, bar, 74, 1.0, slur=1)
    mline(P, 'vn1', 9, MOT[1:], .95, shift=12, art0='acc'); N[-1]['d'] = round(tB(9, 5, 4) - N[-1]['t'], 4)
    mline(P, 'solo', 9, MOT[1:], 1.0, shift=24, art0='acc'); N[-1]['d'] = round(tB(9, 5, 4) - N[-1]['t'], 4)
    INV = [(5, 4, 2, 86), (6, 0, 6, 81), (7, 0, 6, 82), (8, 0, 6, 77), (9, 0, 6, 79)]          # D6 | A5 | Bb5 | F5 | G5: the motif upside down
    mline(P, 'vn1', 9, INV + [(10, 0, 6, 79)], .95, art0='sus'); mline(P, 'solo', 9, INV[:4], 1.0, shift=12, art0='sus')
    # the memories: newest first, each flash shorter (eighths, then sixteenths, then a rush), climbing
    t = 0.0
    for (bar, e0, unit, ns) in ((9, 0, 1.0, [81, 86, 84, 89, 88]), (9, 5, 0.5, [82, 87, 86, 91, 89]), (10, 2, 0.5, [84, 89, 88, 93, 91]), (10, 4.5, 0.25, [86, 91, 89, 94, 93, 94])):
        for i, m in enumerate(ns):
            e = e0 + i * unit; bb = bar + int(e // 6); ee = e % 6
            add(P, 'solo', tB(9, bb, ee), LB / 6 * unit * .97, m, .95, 'det' if i == 0 else 'leg')
    add(P, 'solo', tB(9, 11), tB(10, 1) - tB(9, 11) - .02, 88, 1.0, 'sus', 1.0)             # the hanging E, held over the hammered dominant
    # ---- the words: nothing (the hall rings). THE WHITE (PRE): D major, very soft, no vibrato at first; the motif steps home at last: A D C# F# E -> D
    W = PRE
    for v, m, s in (('cb', 38, .5), ('vc', 45, .55), ('vc.b', 50, .5), ('va', 54, .5), ('va.b', 57, .45), ('vn2', 62, .45), ('vn2.b', 66, .45), ('vn1.b', 69, .4)):
        add(P, v, W - .05, 4.2, m, .1 * s / .5, 'sus', .24 * s / .5); add(P, v, W + 4.15, 7.6, m, .24 * s / .5, 'leg', 0.0)
    for (t0, d, m, a) in ((.3, .8, 81, 'sus'), (1.1, 1.2, 86, 'leg'), (2.3, 1.0, 85, 'leg'), (3.3, 1.9, 90, 'leg'), (5.2, 1.4, 88, 'leg'), (6.6, 4.6, 86, 'leg')):
        add(P, 'solo', W + t0, d, m, .34 if m != 86 or t0 < 6 else .32, a, .36 if t0 < 6 else 0.0)

piece_a(); piece_b()
N.sort(key=lambda n: (n['p'], n['v'], n['t']))
meta = dict(about='Halden score 2: every note. t and d in seconds of each piece; m = MIDI pitch (60 = middle C); vel 0..1; art = articulation.',
            A=dict(title='The Examination', key='G minor', metre='3/4', bar_s=LA, ground=[g[0] for g in GA], embrace_s=72.4),
            B=dict(title='The White', key='D minor -> D major', metre='6/8', bar_s=LB, cycle_s=CY, ground=[g[0] for g in GB], stop_s=9 * CY, white_s=PRE),
            motif='A4 D5 C5 F5 E5 (up a fourth, down a step, up a fourth, down a step; hangs on the second degree); resolved on the white: A D C# F# E D')
json.dump(dict(meta=meta, notes=N), open(os.path.join(H, 'score.json'), 'w'), separators=(',', ':'))
import collections
c = collections.Counter((n['p'], n['v']) for n in N); print(len(N), 'notes'); print(sorted(c.items()))
print('A ends', max(n['t'] + n['d'] for n in N if n['p'] == 'A'), ' B ends', max(n['t'] + n['d'] for n in N if n['p'] == 'B'), ' B white', PRE)
