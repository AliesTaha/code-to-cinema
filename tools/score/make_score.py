#!/usr/bin/env python3
# make_score.py: the film's music, laid on the film's own cue sheet.
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/score/make_score.py <cues_v11.json> <out_dir> [--fall theme|swan|both] [--no-build] [--over-film dB] [--no-room]
#     -> <out_dir>/score.wav        stereo, 48 kHz, 24 bit, exactly the cue sheet's `duration` long: the STEM, at the level it is
#                                   to have in the finished film (tools/score/remix.py lays it in at 0 dB)
#        <out_dir>/score_cues.json  what was laid where and why, in film seconds: every use, the cue each instant was read from
#                                   (and which fallback, if the first choice was not in the sheet), every note, every silence
#        <out_dir>/score_notes.txt  the same as a copyist's score: bar, beat, pitch, length
#     --fall swan writes score_swan.wav, score_swan_cues.json, score_swan_notes.txt: the same film, in which the fall is
#     Tchaikovsky's swan theme (public domain), prepared by a hint in the corridor.  --fall both writes all six.
#
# Nothing here is a copied time. Every instant is found in the sheet by the TYPE of a cue, the NAME or PLACE of a scene, or a
# span, with a list of fallbacks for a cut that lacks the first choice; score_cues.json says which one was used. The same command
# lays the music on tomorrow's cut. Deterministic (every random choice is seeded by the note's own name). No download, no sample,
# no model: the instruments are computed (tools/score/sc_inst.py).
#
# ONE thing is read besides the cue sheet, when it is there: the build's own mix BESIDE the sheet (halden_mix.wav, stem_score.wav,
# stem_pulse.wav in the sheet's folder, which is where tools/sound/build_v11.sh writes them). The brief asks that the last
# statement of the theme be "the loudest thing in the film": how loud the film is cannot be known from a cue sheet. So the
# loudest 400 ms of the film without its old score is measured there, and the last statement is laid OVER_FILM dB over it.
# With no build beside the sheet (or --no-build) it is laid at FALL_FIXED. score_cues.json says which (anchors: film_loudest), and
# since round 3 which mix it was (its SHA-256), so that remix.py can say when a stem is laid into a mix it was not levelled on.
#
# ROUND 3 (30 Nov, after the second pair of checkers: lab/v11/score/README.md, "Round 3"). What changed here, each at its place below:
#   the flight's tone is one double bass and only its odd partials (it shares no line with the corridor's hum); THE COMING's tone is
#   at -24 again, exactly nothing at or under 108 Hz, its strongest line the bass's 150 Hz; the bridge's fifth begins where the bridge
#   goes still and never more than 6 s before the step; a memory in the fall is classed by the SCENE it is of; the fall's bass walks
#   in one bow and each recall is damped as the next is struck; every line under the card goes from note to note in one bow; the
#   piano has its own draw of the far hall (its notes sum to mono); the last statement uses the room a cut leaves it (HOLD_MAX).
#
# THE THEME (the two of them: GLM 5.4 and GLM 5.3), in D, tuned to the building (G1 = 50 Hz, the mains hum: A4 = 448.985 Hz):
#     the call      D5  A4  F#5  E5  D5      do, down to sol, up a sixth to mi, re, do     (his)
#     the answer    F#5 E5  D5               mi, re, do: the call's own ending, given back  (hers)
# Why, and where each use is read from: lab/v11/score/README.md.
import os, sys, json, math, time, argparse, hashlib
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from sc_dsp import *
import sc_inst as I

# ------------------------------------------------------------------------------------------------------------ the levels
# Each use is brought to its own loudness: the largest momentary loudness (400 ms, BS.1770) it reaches in the STEM, in LUFS.
# The film is mastered to -16 LUFS; its hall runs at about -17, its corridor at -27, the fall's wind at -26 (measured on the
# build of r2e: lab/v11/score/CHECK.md has each use against the effects under it).
# ROUND 2. Two rules now set these, and lab/v11/score/CHECK.md holds every cut to both:
#   (1) HEARD: every note of the theme stands at least level with the film's effects in its own third of an octave while it speaks
#       (its first 0.6 s; a bowed note's fullest second). A tone is at the edge of hearing about 4 dB UNDER the noise in its own band,
#       so "level" is 4 dB clear of not being heard at all. Round 1 had the wink's first two notes 5 dB under, the held note 2 to 6
#       under (both checkers: "it may not be heard at all"), the low tones 4 to 6 under.
#   (2) UNDER: every use but the last statement stays under the effects as a whole (its fullest 400 ms under their median, BS.1770).
# The felted piano of round 2 keeps nearly all of a note in its fundamental, which is what lets both hold at once.
LEVEL = {
    'building': -32.0,      # the low tone under the flight: 10 dB under the cell block's air
    'embrace': -36.0,       # the theme for the first time: the edge of hearing (the corridor is quiet in the piano's bands: it is heard)
    'hint': -42.0,          # (swan version) the swan's first phrase under it: its long F sharp is heard, the rise beneath it is at the edge (round 3: -43 to -42 with the rise's first two notes firmer: on r2k its middle note had fallen 0.3 dB under the corridor)
    'wink': -22.0,
    'coming': -24.0,        # the low tone at its fullest, just before the blow. It has NO 50 or 100 Hz of its own (see `coming` in build()).
                            # ROUND 3 (copyist 5): round 2 had raised it to -21, "as loud as the call at the choice", to be heard: measured, it stood 6 to 10 dB
                            # OVER the hall in its own bands there. At -24 (round 1's level) it is still heard (CHECK.md) and is 7 dB under the hall as a whole.
    'attempt': -33.0,       # the room is thinned to nothing under the files: this is over the bed and 10 dB under the stamps
    'held_note': -20.0,
    'choice': -21.0,
    'taken_fifth': -27.0,
    'taken': -22.0,
    'parting': -23.5,
    'bridge_wink': -23.0,   # (only with BRIDGE_WINK: a decibel under the hall's wink)
    'bridge': -24.0,        # (round 3, measure 8: -25 to -24, and the violas' F sharp firmer, so that it is a fifth that is heard on the bridge and not the B alone)
    'fall_ground': -30.0,
    'fall_recall': -27.5,   # the memories' music: far off, and heard
    'fall': None,           # the last statement: the loudest thing in the film. Set against the film itself: last_level()
    'swan': None,
    'card': -23.0,
}
OVER_FILM = 1.5             # dB: the last statement's fullest 400 ms over the loudest 400 ms of the film without its old score
FALL_FIXED = -8.0           # ... and where no build lies beside the cue sheet: over every build measured so far (their loudest: -9.4 to -9.6 LUFS)
LAST_CEILING = -2.0         # dBFS: the last statement's own largest peaks are held here in the stem (render_cue: one pass, no making up)
# ROUND 3 (copyist 7, measure 2: "the loudest thing in the film by one meter and by one decibel"). OVER_FILM is the LEAST it stands over the film.
# Where the cut leaves room it goes further: up to where the hold takes HOLD_MAX dB from its largest peaks, and never more than OVER_MAX over the
# film. HOLD_MAX is what round 2 delivered on r2j (1.03 dB, over a tenth of a dB for 225 ms) and both checkers measured: no more is taken than then.
# On r2j this changes nothing (the hold was at 1.0 already); on r2k, whose loudest 400 ms is half a dB lower, the piano has 0.9 dB more.
HOLD_MAX = 1.0
OVER_MAX = 3.0
# what each instrument is given before the use is levelled as a whole (dB): the balance INSIDE a use
TRIM = {'piano': 0.0, 'mpiano': 0.0, 'harp': -4.0, 'solo': -11.0, 'oboe': -10.0, 'vn1': -13.0, 'vn2': -14.0, 'vla': -13.0, 'vc': -12.0, 'cb': -10.0}
BEAT = 1.07                 # the theme's own pace where the picture leaves it free: 56 to the minute

# ------------------------------------------------------------------------------------------------- how loud the film is
_FILM = {}
def file_sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for blk in iter(lambda: fh.read(1 << 22), b''): h.update(blk)
    return h.hexdigest()

def film_loudest(sheet_path, dur):
    """The loudest 400 ms (BS.1770 momentary) of the film WITHOUT its old score, read from the build that lies beside the cue
    sheet: halden_mix.wav - stem_score.wav - stem_pulse.wav. (LUFS, film s, SHA-256 of that mix) or None where there is no such build.
    ROUND 3 (copyist 10, measure 9): which mix the last statement was levelled on is written into the cue file (its SHA-256), so
    that remix.py can say when a stem is laid into a build it was not levelled on."""
    B = os.path.dirname(os.path.abspath(sheet_path)); fs = [os.path.join(B, f) for f in ('halden_mix.wav', 'stem_score.wav', 'stem_pulse.wav')]
    if not all(os.path.isfile(f) for f in fs): return None
    key = tuple((f, os.path.getsize(f), int(os.path.getmtime(f))) for f in fs)
    if key not in _FILM:
        n = int(round(dur * SR)); x = None
        for f in fs:
            y, sr = read_wav(f)
            if sr != SR or y.shape != (n, 2): _FILM[key] = None; break                 # a build of another film
            x = y.astype(np.float64) if x is None else x - y
        else:
            m = sliding(k_energy(x), 4); i = int(np.argmax(m[4:])) + 4; _FILM[key] = (round(float(m[i]), 2), i / 10.0, file_sha256(fs[0]))
    return _FILM[key]

# ---------------------------------------------------------------------------------------------------------- the cue sheet
class Sheet:
    """The cue sheet, and the few questions the score asks of it."""
    def __init__(self, path):
        self.path = path; raw = open(path, 'rb').read(); self.sha256 = hashlib.sha256(raw).hexdigest(); d = json.loads(raw); self.d = d
        self.dur = float(d['duration']); self.fps = d.get('fps', 24)
        self.scenes = sorted(d.get('scenes') or [], key=lambda s: s['a'])
        self.mem_names = {s['name'] for s in self.scenes if s.get('memory')}
        self.events = sorted(d.get('events') or [], key=lambda e: e['t'])
        self.spans_ = sorted(d.get('spans') or [], key=lambda s: s['a'])
        self.shots = sorted(d.get('shots') or [], key=lambda s: s['a'])
        self.edl = d.get('edl') or []
    def is_mem(self, x): return bool(x.get('memory')) or x.get('scene') in self.mem_names
    def ev(self, *types, a=-1e9, b=1e9, scene=None, mem=False, **want):
        """Events of these types between a and b (film s), not those inside a memory unless mem=True, with the given fields."""
        out = []
        for e in self.events:
            if e['type'] not in types or not (a <= e['t'] <= b) or (self.is_mem(e) and not mem): continue
            if scene is not None and e.get('scene') not in (scene if isinstance(scene, (list, tuple, set)) else (scene,)): continue
            if any(e.get(k) != v for k, v in want.items()): continue
            out.append(e)
        return out
    def spans(self, *types, mem=False): return [s for s in self.spans_ if s['type'] in types and (mem or not self.is_mem(s))]
    def scene(self, *names):
        """The stretch covered by the first of these scene names that is in the cut (all its pieces): (a, b, name) or None."""
        for nm in names:
            ss = [s for s in self.scenes if s['name'] == nm and not s.get('memory')]
            if ss: return min(s['a'] for s in ss), max(s['b'] for s in ss), nm
        return None
    def scenes_of_place(self, *places): return [s for s in self.scenes if s.get('place') in places and not s.get('memory')]
    def scene_at(self, t):
        ss = [s for s in self.scenes if s['a'] - 1e-6 <= t < s['b'] and not s.get('memory')]
        return min(ss, key=lambda s: s['b'] - s['a']) if ss else None
    def shot_at(self, t):
        for s in self.shots:
            if s['a'] - 1e-6 <= t < s['b']: return s
        return None
    def voices(self):
        """The loudspeaker: [(from, to, file), ...] for everything it plays, tones included (to = from + the file's length,
        or the cut that ends it)."""
        out = []
        for e in self.ev('voice'):
            b = e['t'] + float(e.get('len') or 6.0)
            if e.get('b') is not None: b = min(b, float(e['b']))
            out.append((e['t'], b, e.get('file')))
        return out
    def after_voice(self, t, lead=0.3, gap=0.3):
        """t, or the end of the loudspeaker's line if t falls in one (looked at again until it falls in none)."""
        moved = True
        while moved:
            moved = False
            for a, b, _ in self.voices():
                if a - lead <= t < b + gap: t = b + gap; moved = True
        return t
    def next_voice(self, t):
        xs = [a for a, b, _ in self.voices() if a > t]
        return min(xs) if xs else None
    def film_time_of_page(self, page):
        """Where a page time is shown in the cut (the first place), not counting the memories' own pieces."""
        mem_pages = [tuple(s['page']) for s in self.scenes if s.get('memory')]
        for row in self.edl:
            pa, pb, tf = row[0], row[1], row[2]
            if any(abs(pa - m[0]) < 1e-3 for m in mem_pages): continue
            if pa - 1e-6 <= page <= pb + 1e-6: return tf + (page - pa)
        return None

# --------------------------------------------------------------------------------------------------------------- notes
def P(inst, pitch, t, length, vel=0.5, role='', bar=None, beat=None, beats=None, env=None, vib=1.0, trem=False):
    """One note. Struck instruments (piano, mpiano, harp): `length` is how long the string is left free (to the pedal's or the
    key's release) and vel the hammer. Sustained ones: `length` is the bow's whole stroke, `env` its pressure
    [(s from the start, 0..1), ...] (vel scales it), vib the vibrato, trem a tremolo."""
    m = I.midi(pitch)
    return dict(inst=inst, pitch=pitch, midi=m, hz=round(I.hz(m), 3), t=float(t), len=float(length), vel=float(vel), role=role,
                bar=bar, beat=beat, beats=beats, env=env, vib=vib, trem=trem)

def swell(length, rise, fall, top=1.0, hold=None):
    """A bow stroke that comes from nothing and goes back to nothing."""
    rise = min(rise, 0.45 * length); fall = min(fall, 0.45 * length)
    return [(0.0, 0.0), (rise, top), (length - fall, top if hold is None else hold), (length, 0.0)]

def cue(id_, title, level, notes, why, read, leans='', stop=None, grid=None, far=False, damper=None, target=None, ceiling=None, highpass=None, stops=None, room_db=None):
    """One use of the music. stop: where its fader is shut (t) and over how long (fade). damper: where the piano's pedal comes up and the dampers are heard.
    target: its level where LEVEL has none (the last statement). ceiling (dBFS): its own peaks are held there.
    highpass (lo, hi) Hz: NOTHING of the use at or under lo, all of it at or over hi. stops [(lo, hi), ...] Hz: nothing of it inside any of them (use_mask)."""
    return dict(id=id_, title=title, level=level, target_lufs=LEVEL[level] if target is None else target, notes=sorted(notes, key=lambda n: (n['t'], -n['midi'])), why=why,
                read_from=read, leans_on=leans, stop=stop, grid=grid, far=far, damper=damper, ceiling=ceiling, highpass=highpass, stops=stops, room_db=room_db)

EDGE = 4.0                  # Hz: the width of a stop band's flanks
def use_mask(c):
    """What a use is NOT allowed to sound: f (Hz, array) -> gain 0..1, or None where it may sound everything.
    ROUND 3. Round 2's high-pass under THE COMING was a slope (its 100 Hz 28 dB down: "nothing under 122 Hz" said more than the filter did:
    copyist 11). This is exact: zero at and under `highpass`'s first figure, one at and over its second, zero inside every stop band."""
    hp_ = c.get('highpass'); st = c.get('stops') or []
    if not hp_ and not st: return None
    def g(f):
        f = np.asarray(f, np.float64); out = np.ones_like(f)
        if hp_: out *= smoothstep((f - hp_[0]) / (hp_[1] - hp_[0]))
        for lo, hi in st: out *= 1.0 - smoothstep((f - (lo - EDGE)) / EDGE) * (1.0 - smoothstep((f - hi) / EDGE))
        return out
    return g

def sounding_partials(c, f0, count=2):
    """The lowest `count` partials of a note of pitch f0 that this use lets sound: [k, ...] (a use with a mask is read at these)."""
    g = use_mask(c); out = []; k = 1
    while len(out) < count and k < 40:
        if g is None or float(g(np.array([k * f0]))[0]) > 0.99: out.append(k)
        k += 1
    return out or [1]

CALL = ('D5', 'A4', 'F#5', 'E5', 'D5')
SHAPE = (0.95, 0.90, 1.0, 0.93, 0.88)                 # how the hand shapes the call: towards the third note (the sixth), and away
ANSWER = ('F#5', 'E5', 'D5')
# where the call's five notes fall, in beats, and the metre that puts its LAST note on a downbeat:
#   plain   4/4  | D5 A4 F#5 E5 | D5 ...      four even notes and home on the next bar's first beat
#   waltz   3/4  | D5 . A4 | F#5 . E5 | D5 ...  long, short, long, short, and home on the third bar's first beat
RHYTHM = {'plain': (0.0, 1.0, 2.0, 3.0, 4.0), 'waltz': (0.0, 2.0, 3.0, 5.0, 6.0)}
METRE = {'plain': 4, 'waltz': 3, 'swan': 4}
def bar_beat(k, per):
    return int(k // per + 1e-9) + 1, round(float(k - per * int(k // per + 1e-9)) + 1.0, 3)

# ------------------------------------------------------------------------------------------------------- finding the instants
WORDS_LIT = 0.69            # s from the end of the hush (its eyes open) to the second half of its sentence in its visor: src/film/choicetime.js, D0 + 6.15 against the eyes at D0 + 5.46
                            # (ROUND 3, copyist 9: a copied number. check_score.py now reads the scene's own table in the cut's snapshot and fails if the two part.)
STEP_BACK = ('stepback', 'step_back', 'stepoff', 'step_off')      # what the step back's own cue may be called when the new ending lands (not agreed with anyone: say so if it is called otherwise)
LEGATO = 0.33                                                      # s: one bow from a note to the next: the old note goes as the new one comes, in this time
LEGATO_LAP = 1.27                                                  # the old note's going begins 0.27 of that time after the new one's coming, so that the two cross at 0.71 of their strength each:
                                                                   # the power of the two together is then level through the change (begun together they cross at a half each: 3 dB down)
BRIDGE_MIN, BRIDGE_MAX = 2.5, 6.0                                  # s: the least and the most of the held fifth before the step back
BRIDGE_WINK = False                                                # (see `bridge_wink` in build(): the wink's three notes again at the wink on the bridge. NOT LAID unless this is True: nobody has asked for it)
COMING_VC = 0.10                                                   # the cello under THE COMING's bass (round 2: 0.6; see `coming` in build())
BRIDGE_VLA = 1.8                                                   # the violas' F#3 against the cellos' B2 (1.0) on the bridge (round 2: 1.3)
def find_anchors(S):
    """Every instant the score is hung on, each with the cue it was read from. A missing one is None with the reason."""
    A = {}
    def put(k, t, how): A[k] = dict(t=None if t is None else round(float(t), 4), how=how)
    # ---- the flight
    ext = S.spans('ext'); land = None
    if ext:
        put('flight_a', ext[0]['a'], "start of the first span 'ext'"); put('flight_b', ext[0]['b'], "end of the first span 'ext'")
        ls = S.ev('land', a=ext[0]['a'])
        if ls: land = ls[0]['t']; put('landing', land, "the first event 'land' (the fly lands: its wings stop)")
        else:
            cs = S.spans('cell')
            put('landing', (cs[0]['a'] + 4.0) if cs else ext[0]['b'] + 8.0, "no event 'land': 4 s into the first span 'cell'" if cs else "no event 'land' and no span 'cell': 8 s after the exterior")
    else: put('flight_a', None, "no span 'ext' in the sheet")
    # ---- the corridor: he holds her
    cor = [s['name'] for s in S.scenes_of_place('corridor')]
    HUG = ('touch', 'hug', 'embrace', 'hold')            # what the embrace's own cue may be called when it lands
    tch = S.ev(*HUG, scene=cor + ['hug']) or S.ev(*HUG, scene=['block', 'hug'])
    if tch: put('touch', tch[0]['t'], "the first event '%s' in a scene of the corridor (%s)" % (tch[0]['type'], tch[0].get('scene')))
    else:
        pats = [e for e in S.ev('pat') if (e.get('room') == 'corridor' or e.get('scene') in cor) and e.get('kind') in ('hand', 'arm', 'hug', None)]
        if pats: put('touch', pats[0]['t'], "the event 'pat' of kind '%s' in scene '%s': the scene's own cue `touch` as the sheet has it (src/film/cues.js PLACE_CUE maps touch to pat; 'a hand is laid on a shoulder')" % (pats[0].get('kind'), pats[0].get('scene')))
        else:
            sh = [s for s in S.shots if s['name'] == 'blk_arm']; blk = S.scene('block', 'hug')
            if sh: put('touch', sh[0]['a'] + 1.65, "no 'touch' or 'pat' cue: 1.65 s into the shot 'blk_arm'")
            elif blk: put('touch', blk[0] + 0.58 * (blk[1] - blk[0]), "no 'touch' or 'pat' cue and no shot 'blk_arm': 58 %% into scene '%s'" % blk[2])
            else: put('touch', None, "no corridor scene with a touch in the sheet")
    if A['touch']['t'] is not None:
        t = A['touch']['t']; sh = S.shot_at(t)
        put('touch_shot', max(sh['a'], t - 3.4) if sh else t - 2.5, ("the start of the shot the touch is in ('%s')" % sh['name']) if sh else 'no shot list: 2.5 s before the touch')
        stops = [(e['t'], "the event 'cbuzz' (the overseer's buzzer)") for e in S.ev('cbuzz', a=t)] + [(a, "the loudspeaker ('%s')" % f) for a, b, f in S.voices() if a > t]
        sc = S.scene_at(t)
        if sc: stops.append((sc['b'], "the end of scene '%s'" % sc['name']))
        if stops: ts, how = min(stops); put('touch_stop', ts - 0.25, 'a quarter of a second before ' + how)
        else: put('touch_stop', t + 6.0, 'nothing follows: 6 s after the touch')
    # ---- the wink
    w = S.ev('wink')
    put('wink', w[0]['t'] if w else None, "the first event 'wink' outside the memories" if w else "no event 'wink' in the sheet")
    # ---- THE COMING and the blow
    cm = S.spans('coming')
    if cm:
        put('coming_a', cm[0]['a'], "start of the first span 'coming' (the board's order stands)")
        bl = S.ev('blow', a=cm[0]['a'])
        if bl: put('blow', bl[0]['t'], "the first event 'blow' after it (kind %s)" % bl[0].get('kind'))
        else: put('blow', max(s['b'] for s in cm), "no event 'blow': the end of the last span 'coming'")
    else: put('coming_a', None, "no span 'coming' in the sheet")
    # ---- the files
    st = S.ev('fstamp'); fo = S.ev('fopen'); kb = S.ev('keyblow')
    fs = S.scene('g11', 'files3', 'files', 'files2')
    if st:
        put('stamp1', st[0]['t'], "the first event 'fstamp' (the stamp lands on page 1)")
        rd = S.ev('fred', a=st[0]['t'])
        put('red1', rd[0]['t'] if rd else None, "the first event 'fred' after it (page 1 turns red)" if rd else "no event 'fred'")
        put('stamp2', st[1]['t'] if len(st) > 1 else None, "the second event 'fstamp'" if len(st) > 1 else 'only one stamp')
    elif fs: put('stamp1', fs[0] + 0.4 * (fs[1] - fs[0]), "no event 'fstamp': 40 %% into scene '%s'" % fs[2]); put('red1', None, 'no stamp'); put('stamp2', None, 'no stamp')
    else: put('stamp1', None, "no event 'fstamp' and no scene of the files")
    put('file_open', fo[0]['t'] if fo else (fs[0] if fs else None), "the event 'fopen'" if fo else ("no event 'fopen': the start of scene '%s'" % fs[2] if fs else 'no file'))
    ho = [e for e in S.ev('handon', kind='helmet') if not st or e['t'] > st[0]['t']]
    if ho: put('helmet', ho[0]['t'], "the event 'handon' of kind 'helmet' (its hand lies against its helmet) after the files")
    elif kb: put('helmet', kb[0]['t'] + 6.2, "no event 'handon' of kind 'helmet': 6.2 s after the event 'keyblow'")
    else: put('helmet', None, "no 'handon' (helmet) and no 'keyblow'")
    # ---- the taking (needed before the choice, to know which hush is his decision)
    tk = S.scene('fight', 'held', 'taken')
    if tk:
        put('taken_a', tk[0], "start of scene '%s'" % tk[2]); put('taken_b', tk[1], "end of scene '%s'" % tk[2])
        gr = S.ev('grip', a=tk[0], b=tk[1])
        put('take', gr[0]['t'] if gr else tk[0] + 0.55 * (tk[1] - tk[0]), "the first event 'grip' in it (a guard's hand closes on its arm)" if gr else "no event 'grip' in it: 55 % into the scene")
        hit = [e for e in S.ev('blow', a=tk[0], b=tk[1]) if e.get('on') == 'glm53' or e.get('kind') == 'chest']
        put('her_hit', hit[0]['t'] if hit else None, "the event 'blow' on GLM 5.3 (kind %s)" % hit[0].get('kind') if hit else "no blow on GLM 5.3 in the scene")
        fl = [e for e in S.ev('thud', a=tk[0], b=tk[1], kind='floor') if not hit or e['t'] >= hit[0]['t']]
        put('her_floor', fl[-1]['t'] if fl else None, "the last event 'thud' of kind 'floor' after it (she is on the floor)" if fl else 'no thud on the floor')
    else: put('taken_a', None, "no scene 'fight', 'held' or 'taken' in the cut")
    # ---- the choice: his own words
    hs = [h for h in S.spans('hush') if A['taken_a']['t'] is None or h['b'] <= A['taken_a']['t']]
    ct = S.scene('ch_time')
    if hs: put('decided', hs[-1]['b'], "the end of the last span 'hush' before the taking (scene '%s': its eyes open clear)" % hs[-1].get('scene'))
    elif ct: put('decided', ct[0] + 0.79 * (ct[1] - ct[0]), "no span 'hush': 79 % into scene 'ch_time'")
    else: put('decided', None, "no span 'hush' and no scene 'ch_time'")
    # ROUND 2 (copyist 5): the brief has "silence until his own words, then the theme". Round 1 began a quarter of a second after the
    # eyes opened, which is BETWEEN the two halves of the sentence. The sheet has no cue for the visor's words (cues.js: "words in a
    # visor are silent"), so: a cue for them if one is ever there; else WORDS_LIT after the eyes, which is where the scene's own
    # table (src/film/choicetime.js choiceWords(): "I've decided:" 0.09 s and "answer honestly." 0.69 s after the eyes open) has
    # the sentence whole. The call then waits a quarter of a second more.
    if A['decided']['t'] is not None:
        d0 = A['decided']['t']; sc_ = hs[-1].get('scene') if hs else 'ch_time'
        wd = [e for e in S.ev('words', 'word', 'vword', 'visor', scene=sc_) if d0 - 0.2 <= e['t'] <= d0 + 2.5]
        if wd: put('spoken', wd[-1]['t'] + 0.26, "a quarter of a second after the event '%s' in scene '%s' (the last of its own words lights in its visor)" % (wd[-1]['type'], sc_))
        else: put('spoken', d0 + WORDS_LIT + 0.26, "no cue for the visor's words in the sheet: %.2f s after its eyes open, where the scene's own table (src/film/choicetime.js) has 'answer honestly.' lit, and a quarter of a second more" % WORDS_LIT)
    else: put('spoken', None, A['decided']['how'])
    # ---- the parting
    out = S.scene('out', 'parting') or (lambda ss: (ss[0]['a'], ss[-1]['b'], ss[0]['name']) if ss else None)(S.scenes_of_place('out'))
    if out:
        hd = [e for e in S.ev('pservo', a=out[0], b=out[1]) if e.get('who') == 'glm53']
        put('parting', (hd[0]['t'] - 0.2) if hd else out[0] + 0.2 * (out[1] - out[0]), ("0.2 s before the first event 'pservo' of GLM 5.3 in scene '%s' (her head turns back)" % out[2]) if hd else "20 %% into scene '%s'" % out[2])
        put('parting_b', out[1], "end of scene '%s'" % out[2])
    else: put('parting', None, "no scene 'out' in the cut")
    # ---- the bridge, the step back, the fall, the white, the card
    sh = S.scene('end3', 'fall', 'bridge') or (lambda ss: (ss[0]['a'], ss[-1]['b'], ss[0]['name']) if ss else None)(S.scenes_of_place('shaft'))
    if sh:
        put('bridge_a', sh[0], "start of scene '%s'" % sh[2])
        # ROUND 2 (copyist 11): only the names in STEP_BACK, and a scene cue passed through as `step` with no foot (the new ending's own
        # cue list, lab/v11/fix/end3, calls it `step`; the sheet's `step` events with a foot are footfalls). Round 1 took ANY event with
        # "back" in its type, and `letgo`. And the `shove` stands for the step only while it comes BEFORE the wind: in the new ending
        # the shove is HER kick, two seconds after his step, and the wind begins as his back foot leaves the deck.
        sb = S.ev(*STEP_BACK, a=sh[0], b=sh[1]) or [e for e in S.ev('step', a=sh[0], b=sh[1]) if e.get('src') == 'scene' and not e.get('foot')]
        wd = [s for s in S.spans('wind') if s['a'] >= sh[0]]
        sv = [e for e in S.ev('shove', a=sh[0], b=sh[1]) if not wd or e['t'] <= wd[0]['a'] + 1e-6]
        if sb: put('step_back', sb[0]['t'], "the event '%s' in scene '%s'" % (sb[0]['type'], sh[2]))
        elif sv: put('step_back', sv[0]['t'], "no step-back cue in the sheet: the event 'shove', which comes before the wind (in this cut it is pushed)")
        elif wd: put('step_back', wd[0]['a'] - 0.5, "no step-back cue, and no 'shove' before the wind: half a second before the first span 'wind' (the wind begins when it is off the deck)")
        else: put('step_back', sh[0] + 0.6 * (sh[1] - sh[0]), "no step-back cue, no 'shove', no 'wind': 60 %% into scene '%s'" % sh[2])
        tn = [e for e in S.ev('pservo', a=sh[0], b=A['step_back']['t']) if e.get('limb') == 'turn']
        rl = S.ev('release', a=sh[0], b=A['step_back']['t'])
        if tn: put('turn', tn[-1]['t'], "the event 'pservo' with limb 'turn' (it turns round to them)")
        elif rl: put('turn', min(rl[0]['t'] + 4.0, A['step_back']['t'] - 3.0), "no 'turn' cue: 4 s after the event 'release'")
        else: put('turn', A['step_back']['t'] - 6.0, "no 'turn' and no 'release' cue: 6 s before the step back")
        # ROUND 3 (copyist 2): the fifth on the bridge was written for the five seconds between its turn and its going. In the ending that
        # is being built (lab/v11/fix/end3) the turn comes eighteen seconds before the step, with her run and her fight between: the fifth
        # would have grown through all of it. It begins where the bridge goes STILL: the scene's own cue `still` (she sees it look at her,
        # and is still: the last five seconds before the step) if the sheet has one BRIDGE_MIN to BRIDGE_MAX seconds before the step;
        # else at its turn; and never more than BRIDGE_MAX seconds before the step.
        sb_ = A['step_back']['t']; st_ = [e for e in S.ev('still', a=sh[0], b=sb_) if BRIDGE_MIN <= sb_ - e['t'] <= BRIDGE_MAX]
        if st_: put('bridge_from', st_[-1]['t'], "the event 'still' in scene '%s' (the bridge goes still: %.1f s before the step back)" % (sh[2], sb_ - st_[-1]['t']))
        elif sb_ - A['turn']['t'] <= BRIDGE_MAX: put('bridge_from', A['turn']['t'], "its turn (%.1f s before the step back; no cue 'still' in the sheet)" % (sb_ - A['turn']['t']))
        else: put('bridge_from', sb_ - BRIDGE_MAX, "its turn is %.1f s before the step back and the sheet has no cue 'still': %.1f s before the step back, no more" % (sb_ - A['turn']['t'], BRIDGE_MAX))
        wk_ = [e for e in S.ev('wink', a=sh[0], b=sb_)]
        if wk_: put('bridge_wink', wk_[-1]['t'], "the event 'wink' in scene '%s', before the step back (the wink of the hall again). NOTHING is laid on it: see lab/v11/score/README.md, Round 3" % sh[2])
    else: put('step_back', None, "no scene of the shaft in the cut")
    wh = S.scene('white') or (lambda ss: (ss[0]['a'], ss[-1]['b'], 'white') if ss else None)(S.spans('white'))
    ww = [s for s in S.spans('well') if s.get('white')]
    if ww: put('whitening', ww[-1]['b'] - float(ww[-1].get('out') or 0.0), "the span 'well' that carries 'white': its end less its own 'out' (the picture begins to go white)")
    elif wh: put('whitening', wh[0], "no span carries 'white': the start of the white")
    else: put('whitening', None, 'no white in the cut')
    if wh:
        put('white', wh[0], "start of the white (scene or span 'white')")
        cd = S.ev('tone', a=wh[0], kind='resolve')
        put('card', cd[0]['t'] if cd else wh[0] + 1.667, "the event 'tone' of kind 'resolve' (the closing card comes up in the white)" if cd else "no 'tone' of kind 'resolve': 1.667 s into the white")
    else: put('white', None, 'no white in the cut'); put('card', None, 'no white in the cut')
    return A

# -------------------------------------------------------------------------------------------------------------- the uses
def piano_phrase(names, t0, beat, rhythm, vel, pedal_up, per, octave=0, inst='piano', role='the call', first_beat=0.0, vels=None):
    out = []
    for i, (nm, k) in enumerate(zip(names, rhythm)):
        if octave: nm = I.note_name(I.midi(nm) + 12 * octave)
        t = t0 + (k - first_beat) * beat; b, bt = bar_beat(k, per)
        nxt = rhythm[i + 1] - k if i + 1 < len(rhythm) else None
        out.append(P(inst, nm, t, max(0.3, pedal_up - t), vels[i] if vels else vel * SHAPE[i], role='%s, note %d' % (role, i + 1), bar=b, beat=bt, beats=nxt))
    return out

def last_level(S, A, film='auto'):
    """Where the last statement stands: OVER_FILM dB over the film's own loudest 400 ms, read from the build beside the sheet."""
    fl = film_loudest(S.path, S.dur) if film == 'auto' else film
    if fl is None:
        A['film_loudest'] = dict(t=None, lufs=None, mix_sha256=None, how='no build beside the cue sheet (halden_mix.wav, stem_score.wav, stem_pulse.wav): the last statement is laid at the fixed %.1f LUFS' % FALL_FIXED)
        return FALL_FIXED
    A['film_loudest'] = dict(t=fl[1], lufs=fl[0], mix_sha256=fl[2] if len(fl) > 2 else None, how='the loudest 400 ms of the film without its old score (halden_mix.wav - stem_score.wav - stem_pulse.wav beside the cue sheet): %.2f LUFS at %.1f s. The last statement is laid at least %.1f dB over it (OVER_FILM), and further, to at most %.1f, where the cut leaves its peaks room (HOLD_MAX: `last_statement`, and `hold` in the use, say by how much)' % (fl[0], fl[1], OVER_FILM, OVER_MAX))
    return round(fl[0] + OVER_FILM, 2)

def build(S, fall='theme', film='auto'):
    """All the uses of the music on this cut: (cues, anchors, not_laid, rhythm). film: 'auto' reads the build beside the sheet
    for the last statement's level; None lays it at FALL_FIXED; (LUFS, s) gives the film's loudest outright."""
    A = find_anchors(S); T = lambda k: A.get(k, {}).get('t'); cues = []; skipped = []
    LAST = last_level(S, A, film)
    R = lambda *ks: {k: A[k] for k in ks if k in A}
    def skip(id_, why): skipped.append(dict(id=id_, why=why))

    # ---- which rhythm the call has in this cut: the waltz (long, short, long, short, long) only if BOTH the corridor and the
    # fall leave it room at a slow pace; otherwise five even notes. One rhythm for the whole film: the last statement must be the first.
    mems = [s for s in S.scenes if s.get('memory') and (T('step_back') is None or s['a'] >= T('step_back') - 1e-6)]
    tW = T('whitening')
    room_c = room_f = None
    if T('touch') is not None: room_c = (T('touch') - T('touch_shot'), T('touch_stop') - T('touch'))
    if tW is not None and T('step_back') is not None: room_f = tW - (mems[-1]['a'] if mems else max(T('step_back') + 1.0, tW - 6.0))
    waltz = room_c is not None and room_f is not None and min(room_c[0] / 3.0, (room_c[1] - 1.0) / 3.0) >= 0.78 and room_f / 6.0 >= 0.78
    rhythm = 'waltz' if waltz else 'plain'; RH = RHYTHM[rhythm]; pre = RH[2]; N = RH[4]; PER = METRE[rhythm]

    # ---- 0. the flight: the building's low tone
    if T('flight_a') is not None:
        a = T('flight_a') + 0.5 * (T('flight_b') - T('flight_a')); b = T('landing'); L = b - a
        if L >= 4.0:
            env = swell(L, 5.0, 3.0)
            # ROUND 3 (copyist 6, measure 7). The lens flies on INTO the building, and there the corridor hums for itself: at 100 Hz and its
            # multiples (tools/sound: the supply). Round 2's tone had its own 100, 200 and 300 Hz (a cello's octave over the bass), no louder
            # than the corridor's: measured on r2j it took the film's own 100 Hz line DOWN by 1.4 to 1.9 dB from 15 to 23 s, and at 200 and
            # 300 Hz stood level with the corridor's lines (it happened to add there; another cut throws the coin again). So the tone is one
            # double bass, and of it only the ODD partials: 50, 150, 250, 350 Hz. It shares no line with the corridor's hum (which has none of
            # those), so it can take none of them down, on any cut. An octave under the corridor's own hum: the building's G.
            cues.append(cue('building', "the building's low tone under the flight", 'building',
                [P('cb', 'G1', a, L, 1.0, role='the building: G1, 50 Hz, and of its partials only the odd ones (150, 250, 350 Hz): nothing at 100 Hz or any multiple of it, where the corridor hums for itself', env=env, vib=0.0)],
                "The lens flies in over the wire and into the building. Nothing but air, and one held low tone, which is the building's own: the G its mains hum at. It comes up as the lens nears the tower and is gone when the fly lands on the helmet. Inside, the corridor hums that G for itself at 100 Hz and its multiples: the tone has nothing there, only 50 Hz and the odd partials above it.",
                R('flight_a', 'flight_b', 'landing'), "none of the ten: the film's own room tone, made a pitch", stop=dict(t=b, fade=0.3), stops=[(100.0 * k - 8.0, 100.0 * k + 8.0) for k in range(1, 25)]))
        else: skip('building', 'less than 4 s between the middle of the exterior and the landing')
    else: skip('building', A['flight_a']['how'])

    # ---- 1. the corridor: he holds her. The theme for the first time
    if T('touch') is not None:
        t, sh, stop = T('touch'), T('touch_shot'), T('touch_stop'); b = min(1.05 if waltz else 1.0, (t - sh) / pre, (stop - 1.0 - t) / (N - pre))
        if b >= 0.70:
            t0 = t - pre * b; note_txt = 'its third note (the sixth: the warm one) falls on the touch'
            ns = piano_phrase(CALL, t0, b, RH, 0.30, stop + 0.25, PER)
        else:                                            # no room before the touch: begin on it, and give as many notes as fit
            b = 0.82; t0 = t; k = max(2, min(5, int((stop - 0.8 - t) / b) + 1)); note_txt = 'no room before the touch: it begins on it (%d notes fit before the order)' % k
            ns = piano_phrase(CALL[:k], t0, b, RHYTHM['plain'][:k], 0.30, stop + 0.25, METRE['plain'])
        # (ROUND 3, measure 8: the bass G lies 3 to 4 dB under the corridor in its own band, at the edge of not being there. A firmer bass was TRIED
        # (0.34 to 0.42) and measured on r2k: the use is levelled as a whole, so the bass gained 1 dB and every note of the tune lost 2. Taken back: the tune comes first.)
        ns.append(P('piano', 'G2', t0, stop + 0.25 - t0, 0.34, role="bass: the building's G under the first note", bar=1, beat=1.0))
        if len(ns) == 6: ns.append(P('piano', 'D3', ns[4]['t'], stop + 0.25 - ns[4]['t'], 0.32, role='bass: D under the last note (G to D: a plagal close)', bar=ns[4]['bar'], beat=ns[4]['beat']))
        c = cue('embrace', 'the corridor: he holds her. The theme for the first time', 'embrace', ns,
            "He lays his arm round her. One instrument, the piano, barely there: the call, whole, over the building's G and home to D. " + note_txt[0].upper() + note_txt[1:] + '; it is gone before the order is given.',
            R('touch', 'touch_shot', 'touch_stop'), 'Satie (the Gymnopedie under track 7): a bass note and a bare tune, the fourth degree falling home; nothing else',
            stop=dict(t=stop + 0.25, fade=0.25), grid=dict(t0=t0, beat=b, per=PER, rhythm=rhythm))
        cues.append(c)
        if fall == 'swan':
            tf = ns[2]['t'] if len(ns) > 2 else t0; L = stop + 0.2 - tf; step = min(0.62, (L - 0.5) / 4.0)
            if step >= 0.3:
                hn = [P('vn1', 'F#5', tf, L, 0.5, role="hint: the swan theme's first long note", env=swell(L, 0.9, 0.6), vib=0.3)]
                # (ROUND 3, measure 8: the rise's first two notes lay 9 and 3 dB under the corridor in their own bands: B4 sits on the building's own line at 500 Hz. A little firmer; it stays a hint)
                hn += [P('vla', nm, tf + 0.3 + i * step, step + 0.25, 0.85 * g_, role="hint: the swan theme's rise, note %d" % (i + 1), env=swell(step + 0.25, 0.2, 0.25), vib=0.3) for i, (nm, g_) in enumerate((('B4', 1.4), ('C#5', 1.15), ('D5', 1.0), ('E5', 1.0)))]
                cues.append(cue('hint', "(swan version) the swan theme's first phrase, hidden under the embrace", 'hint', hn,
                    "Where it will not be noticed: under the piano's third note the violins take its F sharp and hold it (the swan theme's first long note) and the violas climb B, C sharp, D, E beneath it: the phrase the fall will be.",
                    R('touch', 'touch_stop'), 'Tchaikovsky, Swan Lake, Act 2, No. 10 (public domain)', stop=dict(t=stop + 0.25, fade=0.25)))
    else: skip('embrace', A['touch']['how'])

    # ---- 2. the wink: three notes of it
    if T('wink') is not None:
        t0 = S.after_voice(T('wink') + 0.12); up = t0 + 2.9; nv = S.next_voice(t0)
        if nv is not None: up = min(up, nv - 0.4)
        if t0 - (T('wink') + 0.12) > 0.6 or up - t0 < 1.4: skip('wink', 'the loudspeaker speaks over the wink: three notes that came after the line would be no wink')
        else:
            ns = [P('piano', nm, t0 + 0.40 * i, up - (t0 + 0.40 * i), 0.42 * SHAPE[i], role='the call, note %d' % (i + 1)) for i, nm in enumerate(CALL[:3])]
            cues.append(cue('wink', 'the wink: three notes of the call', 'wink', ns,
                'The test is easy and there is no music, until it winks at her: do, sol, mi, quick and light, the sixth as a wink. She does not look. Nothing more.',
                R('wink'), 'the same piano; nothing of the ten in particular', stop=dict(t=up + 0.6, fade=0.5), damper=up))
    else: skip('wink', A['wink']['how'])

    # ---- 3. THE COMING and the blow: no theme. The low tone, and a hole for the blow
    if T('coming_a') is not None:
        a = S.after_voice(T('coming_a') + 1.0); b = T('blow') - 0.45; L = b - a
        if L >= 4.0:
            env = [(0.0, 0.0), (0.35 * L, 0.35), (L - 0.35, 1.0), (L - 0.30, 1.0), (L, 0.0)]
            # ROUND 2 (both checkers, finding 3). In the hall the building hums for itself: three transformers a few hundredths of a hertz
            # apart, strongest at 100 Hz, then 50 (tools/sound/hs_layers.py layer_roomtone). Round 1's tone had its own 50 and 100 Hz, as
            # loud as the hum's or less, at whatever phase the cut gave them: measured on r2e and r2j it took the hall's own 50 Hz line
            # DOWN by 1 to 11 dB while it "grew". Nothing can be locked to three beating lines that sit differently in the two channels.
            # So under THE COMING the tone has NOTHING at 50 or 100 Hz: the same two players, heard from their third partial (150 Hz)
            # up. The fundamental and the octave are the building's own; the ear puts the G under the partials it is given.
            # ROUND 3 (copyist 5 and 11). (a) Round 2's filter was a slope: the tone's own 100 Hz was 28 dB down, not gone. It is now exact: nothing at
            # or under 108 Hz, all of it from 140 Hz (use_mask). (b) "No longer a low tone": measured, 51 % of it was the 200 Hz line, most of
            # that the cello's second partial, so that what was heard was a G an octave and two above the building's. The cello is now well under
            # the bass (0.6 to COMING_VC) and the strongest line is the bass's third partial, 150 Hz: the lines 150, 200, 250, 300 are those of a
            # 50 Hz tone, and the ear puts the low G under them. (c) Its level is round 1's again, -24: LEVEL.
            cues.append(cue('coming', 'THE COMING: the low tone, and nothing for the blow', 'coming',
                [P('cb', 'G1', a, L, 1.0, role="the building's G (G1), heard from its third partial up: 150 Hz. Its 50 and 100 Hz are the hall's own hum, left alone", env=env, vib=0.0),
                 P('vc', 'G2', a, L, COMING_VC, role='its octave (G2), faintly, heard from its second partial up: 200 Hz', env=env, vib=0.0)],
                "No theme. Once the order has been spoken the building's G comes back and grows as the overseer nears, and stops dead before its hand lands: the blow falls into a hole. The hall hums that G for itself at 50 and 100 Hz; the tone has NOTHING there (nothing at or under 108 Hz): it adds only what the hum lacks, the partials of that G from 150 Hz up, so that it can never cancel the building's own lines.",
                R('coming_a', 'blow'), "none of the ten: the building's tone again", stop=dict(t=T('blow') - 0.10, fade=0.12), highpass=(108.0, 140.0)))
        else: skip('coming', 'less than 4 s between the order (the loudspeaker done) and the blow')
    else: skip('coming', A['coming_a']['how'])

    # ---- 4. the files: the theme tries to start and cannot; then one held note
    if T('stamp1') is not None:
        s1, r1, s2 = T('stamp1'), T('red1'), T('stamp2'); b = 1.05
        if T('file_open') is not None and s1 - 2 * b < T('file_open') + 0.3: b = max(0.6, (s1 - T('file_open') - 0.3) / 2.0)
        tw = r1 if (r1 is not None and s1 + 0.6 <= r1 <= s1 + 4.0 and (s2 is None or r1 < s2 - 0.5)) else s1 + 1.5 * b
        how_w = 'on the first red frame' if tw == r1 else 'a beat and a half after the stamp (no red frame to hang it on)'
        dmp = (s2 - 0.06) if (s2 is not None and s2 > tw + 0.6) else tw + 2.0
        kw = (tw - (s1 - 2 * b)) / b; bw, btw = bar_beat(kw, 4)
        ns = [P('piano', 'D5', s1 - 2 * b, dmp - (s1 - 2 * b), 0.33, role='the call, note 1', bar=1, beat=1.0, beats=1),
              P('piano', 'A4', s1 - b, dmp - (s1 - b), 0.33, role='the call, note 2 (the stamp lands on beat 3, where note 3 is due)', bar=1, beat=2.0, beats=1),
              P('piano', 'F5', tw, dmp - tw, 0.36, role='the WRONG third, late: F natural where F sharp belongs (the sixth turned minor)', bar=bw, beat=round(btw, 2))]
        cues.append(cue('attempt', 'the files: the theme tries to start and cannot', 'attempt', ns,
            'It reads the first case. The call begins, two notes; the stamp lands where the third should be; the third comes late and wrong (F natural: the major sixth has become a minor one), ' + how_w + ', and is put out as the second stamp lands. Then nothing, through every page.',
            R('file_open', 'stamp1', 'red1', 'stamp2'), 'Britell (Andante in C minor): a classical gesture broken off, the major turned to its minor',
            stop=dict(t=dmp + 0.12, fade=0.3), grid=dict(t0=s1 - 2 * b, beat=b, per=4, rhythm='plain')))
    else: skip('attempt', A['stamp1']['how'])
    if T('helmet') is not None:
        a = S.after_voice(T('helmet') - 0.5); sc = S.scene_at(T('helmet')); L = 8.0
        if sc and sc['b'] - 0.3 - a >= 4.0: L = min(L, sc['b'] - 0.3 - a)
        nv = S.next_voice(a)
        if nv is not None: L = min(L, nv - 0.4 - a)
        if L >= 3.0:
            cues.append(cue('held_note', 'after the files: one held note', 'held_note',
                [P('vn2', 'E5', a, L, 1.0, role='the wrong F has fallen a semitone to E: the note the call hangs on before it comes home', env=swell(L, 2.0, 2.5, 1.0, 0.9), vib=0.45)],
                'It has shut the file and sits back, one hand against its helmet. One note, held by three violins: E, the note before home. It does not resolve here.',
                R('helmet'), 'Richter (November): one line of strings held over nothing', stop=dict(t=a + L + 0.2, fade=0.2)))
        else: skip('held_note', 'less than 3 s free after the hand reaches the helmet')
    else: skip('held_note', A['helmet']['how'])

    # ---- 5. the choice: silence until its own words; then the call, whole, once, plain
    if T('spoken') is not None:
        t0 = S.after_voice(T('spoken')); b = BEAT; last = t0 + N * b; up = last + 5.2
        lim = [x for x in (T('taken_a'), S.next_voice(last)) if x is not None and x > last]
        if lim: up = min(up, min(lim) - 0.5)
        ns = piano_phrase(CALL, t0, b, RH, 0.55, up, PER, vels=tuple(0.55 * s_ for s_ in SHAPE[:4]) + (0.55 * 0.95,))      # (the note it comes home on a little firmer than in the corridor: the hall is louder under it, and it has to be heard to be home)
        ns += [P('piano', 'D2', last, up - last, 0.42, role='bass: D at last under the last note', bar=ns[-1]['bar'], beat=ns[-1]['beat']), P('piano', 'A2', last, up - last, 0.36, role='bass: its fifth', bar=ns[-1]['bar'], beat=ns[-1]['beat'])]
        cues.append(cue('choice', "the choice: 'I've decided: answer honestly.' The call, whole, once, plain", 'choice', ns,
            "Silence through TIME, the proctor, its friends' eyes. Its eyes open clear and its own words stand in its visor, both halves of them; THEN the call, whole, at its own pace, no harmony but a low D and its fifth under the last note: the first time the tune is given its own ground.",
            R('decided', 'spoken', 'taken_a'), "Britell (Andante in C minor): a plain classical cadence on a piano, the bass arriving last", stop=dict(t=up + 0.5, fade=0.4), grid=dict(t0=t0, beat=b, per=PER, rhythm=rhythm), damper=up))
    else: skip('choice', A['decided']['how'])

    # ---- 6. HELD BACK: the theme in pieces, pulled apart between two instruments
    if T('taken_a') is not None:
        tb = T('taken_b'); tm = S.after_voice(T('take') + 0.4)
        if tb - tm >= 6.0:
            L = tb - 0.2 - tm; env = swell(L, 3.0, 2.5)
            cues.append(cue('taken_fifth', 'HELD BACK: a bare fifth under the taking', 'taken_fifth',
                [P('vc', 'B2', tm, L, 1.0, role='B: the same notes will now be heard from B, minor and bare', env=env, vib=0.25), P('vla', 'F#3', tm, L, 0.8, role='its fifth, no third', env=env, vib=0.25)],
                'The guards have it by the arms. Under what follows, cellos and violas hold a bare fifth on B: the call is the same notes, but heard from B they are minor.',
                R('taken_a', 'taken_b', 'take'), 'Richter (November): a ground of low strings', stop=dict(t=tb, fade=0.25)))
            ns = [P('piano', 'D4', tm + 0.4, 6.0, 0.50, role='the call, note 1, an octave down (his)'), P('piano', 'A3', tm + 1.5, 4.9, 0.50, role='the call, note 2, an octave down (his)')]
            hit, flo = T('her_hit'), T('her_floor'); v0 = tm + 2.6
            cut = (hit - 0.03) if (hit is not None and v0 + 0.7 <= hit <= v0 + 6.0) else None
            Lv = (cut - v0) if cut else min(3.2, tb - 0.5 - v0)
            ns.append(P('solo', 'F#5', v0, Lv, 0.85, role='the call, note 3, where it belongs but on the violin (hers)' + (': cut off as she is struck' if cut else ''),
                        env=[(0.0, 0.0), (0.35, 1.0), (max(0.4, Lv - 0.04), 0.9), (Lv, 0.0)] if cut else swell(Lv, 0.35, 1.2, 1.0, 0.8)))
            t2 = max((flo + 1.5) if flo is not None else 0.0, v0 + Lv + 1.4)
            if tb - t2 >= 5.4:
                ns.append(P('solo', 'E5', t2, 3.0, 0.80, role='the call, note 4, weaker (hers): the note that hangs', env=swell(3.0, 0.5, 1.6, 1.0, 0.7)))      # (round 3: 0.72 to 0.80: on r2k it stood 2.2 dB under the hall in its own band, 0.8 from the line the check holds a note of the theme to)
                ns.append(P('piano', 'D4', t2 + 2.2, 3.2, 0.40, role='the call, note 5, late and low (his): home, but an octave down, and as her note is going (her bow has 0.8 s left, fading)'))
                t2e = t2 + 3.4
            else: t2e = t2
            t3 = tb - 2.4; again = t3 >= t2e + 0.8
            if again: ns.append(P('piano', 'D4', t3, 2.0, 0.34, role='the call, note 1 again, alone (his): nothing follows'))
            cues.append(cue('taken', 'HELD BACK: the theme in pieces, between two instruments', 'taken', ns,
                "The call is pulled apart as the two are. The piano (his) has its first two notes an octave down; the violin (hers) has the third, high, where it belongs" + (", and is cut off as she is struck" if cut else "") + ("; then her note that hangs, and his answer late and low" if t2e > t2 else "; the scene leaves no room for her second note and his answer") + ("; then his first note alone." if again else "."),
                R('take', 'her_hit', 'her_floor', 'taken_b'), 'Richter (November: one violin over a ground), Arredondo (a lone voice in a long room)', stop=dict(t=tb, fade=0.3)))
        else: skip('taken', 'less than 6 s of the scene left once the loudspeaker has done')
    else: skip('taken', A['taken_a']['how'])
    if T('parting') is not None:
        t0 = S.after_voice(T('parting')); b = 1.2; Lh = min(3.4, T('parting_b') - 0.4 - (t0 + 2 * b))
        if Lh >= 1.2:
            ns = [P('solo', 'D5', t0, b + 0.25, 0.7, role='the call, note 1 (hers)', env=swell(b + 0.25, 0.3, 0.4)), P('solo', 'A4', t0 + b, b + 0.25, 0.65, role='the call, note 2 (hers)', env=swell(b + 0.25, 0.25, 0.4)),
                  P('solo', 'F#5', t0 + 2 * b, Lh, 0.8, role='the call, note 3 (hers): held, and not answered', env=swell(Lh, 0.4, 0.6 * Lh, 1.0, 0.75))]
            cues.append(cue('parting', 'the parting: she calls, and nothing answers', 'parting', ns,
                'The three are marched out. She turns her head back. The violin alone has the first three notes of the call and holds the third; the piano does not answer.',
                R('parting', 'parting_b'), 'Arredondo (Echo Sax End): one voice alone in a long room', stop=dict(t=T('parting_b'), fade=0.3)))
        else: skip('parting', 'no room in the scene')
    else: skip('parting', A['parting']['how'])

    # ---- 7. the bridge: a held fifth, and silence when he steps back
    sb = T('step_back')
    if sb is not None:
        a = T('bridge_from') if T('bridge_from') is not None else T('turn'); L = sb - 0.10 - a
        if L >= BRIDGE_MIN:
            env = [(0.0, 0.0), (min(3.0, 0.5 * L), 0.6), (L - 0.14, 1.0), (L, 0.0)]
            # ROUND 3 (measure 8): in the well's wind the violas' F#3 has its fundamental 14 dB under the film in its own band (the wind fills 190 to
            # 400 Hz); what carries it is its second and third partials (378 and 566 Hz). "Voice it an octave up" was tried and measured: F#4's
            # fundamental is still 3 dB under the wind, and, worse, F#4 is the B's own third partial (a twelfth): every one of its partials falls on
            # one of the B's, and the ear would take the two for one note more surely than before. So it stays F#3, whose 566 Hz belongs to no
            # partial of the B, and the violas bow it more firmly (1.3 to BRIDGE_VLA).
            cues.append(cue('bridge', 'the bridge: a held fifth, cut off as he goes', 'bridge',
                [P('vc', 'B2', a, L, 1.0, role='B', env=env, vib=0.2), P('vla', 'F#3', a, L, BRIDGE_VLA, role='its fifth, no third (in the wind of the well it is heard from its second and third partials)', env=env, vib=0.2)],
                'The bridge has gone still. The bare fifth of the taking again, growing; and at the instant it goes, nothing: the silence is the step.',
                R('bridge_a', 'turn', 'bridge_from', 'bridge_wink', 'step_back'), 'Richter (November): the ground alone', stop=dict(t=sb - 0.08, fade=0.1)))
        else: skip('bridge', 'less than %.1f s between its turn and the step back' % BRIDGE_MIN)
        # NOT LAID (BRIDGE_WINK is False). In the ending that is being built it winks at her once more before it steps back: "the wink of the hall,
        # the same eye" (lab/v11/fix/end3/README.md). The hall's wink is the one place the film has already put three notes of the call on that
        # gesture. With the switch on, the same three notes come again 0.12 s after the wink, over the held fifth (heard from B they are minor),
        # and the third, the F sharp, is cut off with the fifth as it goes. It is the composer's proposal, not the brief's: the brief was written
        # before that wink existed, and the copyist of round 2 asked that the director say what the bridge has before the step.
        if BRIDGE_WINK and T('bridge_wink') is not None:
            t0 = S.after_voice(T('bridge_wink') + 0.12); up = sb - 0.25
            if t0 - (T('bridge_wink') + 0.12) < 0.3 and up - (t0 + 0.80) >= 0.5:
                ns = [P('piano', nm, t0 + 0.40 * i, up - (t0 + 0.40 * i), 0.38 * SHAPE[i], role='the call, note %d' % (i + 1)) for i, nm in enumerate(CALL[:3])]
                cues.append(cue('bridge_wink', 'the bridge: it winks at her again. Three notes of the call', 'bridge_wink', ns,
                    'The wink of the hall, the same eye; and the same three notes, now over the bare fifth: do, sol, mi, heard from B. The third is cut off as it goes.',
                    R('bridge_wink', 'step_back'), 'the same piano, as at the first wink', stop=dict(t=sb - 0.08, fade=0.1)))
            else: skip('bridge_wink', 'no room for three notes between the wink on the bridge and the step back')

    # ---- 8. the fall
    if sb is not None and tW is not None and tW - sb >= 4.0:
        stop = dict(t=T('white') if T('white') is not None and T('white') > tW else tW + 1.2, fade=None)
        stop['fade'] = max(0.3, stop['t'] - tW)
        if fall == 'swan': cues += fall_swan(S, A, sb, tW, stop, LAST)
        else: cues += fall_theme(S, A, mems, sb, tW, stop, rhythm, LAST)
    else: skip('fall', A.get('step_back', {}).get('how', 'no fall in the cut') if sb is None else 'less than 4 s between the step back and the white')

    # ---- 9. the card: one long breath of the harmony resolving
    if T('card') is not None and S.dur - T('card') >= 7.0:
        a = T('card') + 0.3; span = S.dur - 0.8 - a; q = span / 15.4; x = [0.0, 4.2 * q, 7.8 * q, 10.2 * q, span]; ov = 0.55
        def seg(inst, nm, i, j, lv, role, vib=0.8, legato_in=False, legato_out=False):
            # legato: the same players go from one note to the next in one bow (the suspension resolving): the old note is let go over a
            # third of a second and the new one is there in a third of a second, at the same strength (ROUND 2, copyist 7: there was a
            # hole of half a second where the alto's G had gone and its F sharp had not come)
            # (ROUND 3: the old note now goes out over the very third of a second in which the new one comes in. Round 2 began its going 0.13 s
            # earlier, which left a tenth of a second with both at a fifth of their strength: 10 dB down for an instant, 4 to 5 in a fifth of a second)
            L = x[j] - x[i] + ((LEGATO * LEGATO_LAP if legato_out else ov) if j < 4 else 0.0); fl = (0.45 * (x[4] - x[3]) + 1.5) if j == 4 else (LEGATO if legato_out else 0.9)
            return P(inst, nm, a + x[i], L, lv, role=role, env=swell(L, 1.6 if i == 0 else (LEGATO if legato_in else 0.7), min(fl, 0.6 * L)), vib=vib)
        # ROUND 3 (copyist 8): round 2 gave the one bow to the alto alone. Measured on its stem, the FIRST change of chord had a dip of 4 dB
        # (the bass band 7 dB, for 0.4 s: the cellos' G had gone before their A had come) and the second 2 to 5. Every line is now one bow
        # from its first note to its last: at each change the old note is let go as the new one comes (a third of a second each). The alto's
        # two notes are also made as strong as one another through the violin's body (I.body_level: measured in round 2, +0.1 dB). The other
        # lines keep the weights they were written with: tried with the same levelling, the cellos' A came out 7 dB over their G (the body's
        # air resonance sits on the G: one figure for a whole note says too little down there), so it is not used for them.
        def line(inst, parts, vib=0.8, level=False):
            b0 = I.body_level(inst, parts[0][0])
            return [seg(inst, nm, i, j, lv * (b0 / I.body_level(inst, nm) if level else 1.0), role, vib, legato_in=(k > 0), legato_out=(k < len(parts) - 1)) for k, (nm, i, j, lv, role) in enumerate(parts)]
        if fall == 'swan':
            ns = (line('vn1', [('D5', 0, 1, 0.7, 'soprano: the D the tune was left on'), ('C#5', 1, 3, 0.9, 'soprano'), ('B4', 3, 4, 0.8, 'soprano: the B the swan theme was not allowed')])
                  + line('vn2', [('B4', 0, 2, 0.6, 'alto: B, prepared in the first chord and held over F sharp as its fourth'), ('A#4', 2, 3, 0.7, 'alto: the fourth resolves, late, to the leading note'), ('B4', 3, 4, 0.6, 'alto: home')])
                  + line('vla', [('F#4', 0, 1, 0.6, 'tenor: B minor'), ('E4', 1, 3, 0.7, 'tenor: the seventh of F sharp'), ('D#4', 3, 4, 0.75, 'tenor: the seventh falls to the MAJOR third: B minor ends in B major')])
                  + line('vc', [('B2', 0, 1, 0.7, 'bass: i'), ('F#2', 1, 3, 0.8, 'bass: V'), ('B2', 3, 4, 0.8, 'bass: I')]))
            why = 'The white is silent. As the card comes up, one long breath of the strings: B minor, F sharp seven with its fourth held and resolving late, and B MAJOR: the B that the swan theme was not allowed arrives in the violins, and the minor ends major, as the ballet does.'
            leans = "Tchaikovsky (the ballet's own last pages turn this theme to B major); Britell (the suspension that resolves late)"
        else:
            ns = (line('vn1', [('F#5', 0, 1, 0.7, 'soprano: the answer, note 1'), ('E5', 1, 2, 0.9, 'soprano: the answer, note 2'), ('D5', 2, 4, 0.85, 'soprano: the answer, note 3: the D the call was not allowed')])
                  + line('vn2', [('G4', 0, 3, 1.0, "alto: the building's G, held through all three chords: root of G, seventh of A, fourth of D"), ('F#4', 3, 4, 1.0, 'alto: the fourth resolves, late: G gives way to the major third')], level=True)
                  + line('vla', [('B3', 0, 1, 0.6, 'tenor: the third of G'), ('D4', 1, 2, 0.65, 'tenor: the fourth of A (no third: suspended)'), ('A3', 2, 4, 0.7, 'tenor: the fifth of D')])
                  + line('vc', [('G2', 0, 1, 0.7, 'bass: IV'), ('A2', 1, 2, 0.8, 'bass: V'), ('D3', 2, 4, 0.8, 'bass: I')])
                  + [seg('cb', 'D2', 2, 4, 0.5, 'bass: I, an octave down', vib=0.0)])
            why = "The white is silent. As the card comes up, one long breath of the strings, and it is her answer: F sharp, E, D over G major seven, A seven with its fourth, and D. The D that the call was not allowed arrives; inside the chords the building's G has been held from the first of them, and at the very end gives way to the major third."
            leans = 'Britell (the suspension that resolves late); Richter and Violin Sky (strings alone, one breath)'
        cues.append(cue('card', 'the card: one long breath of the harmony resolving', 'card', ns, why, R('white', 'card'), leans, stop=dict(t=S.dur - 0.3, fade=0.5)))
    else: skip('card', A.get('card', {}).get('how', 'no card'))
    cues = guard_voice(cues, S, skip)
    cues.sort(key=lambda c: min(n['t'] for n in c['notes']))
    return cues, A, skipped, rhythm

def guard_voice(cues, S, skip):
    """ROUND 2 (copyist 11). No use of the music sounds while the loudspeaker speaks. Round 1 stepped round a line only at a use's
    BEGINNING (after_voice); a line that began while a use sounded would have been played through. Now, for every use: a note that
    would begin inside a line (0.3 s either side) is not played; and if a line begins while the use sounds, the use's fader is shut
    0.4 s before the line and nothing of the use follows it. What was done is written into the use (`cut_for_voice`) and its `why`."""
    V = S.voices(); out = []
    for c in cues:
        inside = lambda t: next((v for v in V if v[0] - 0.3 <= t < v[1] + 0.3), None)
        gone = [n for n in c['notes'] if inside(n['t'])]; ns = [n for n in c['notes'] if not inside(n['t'])]
        if not ns: skip(c['id'], "every note of it would begin while the loudspeaker speaks ('%s')" % inside(c['notes'][0]['t'])[2]); continue
        a = min(n['t'] for n in ns); b = c['stop']['t'] if c.get('stop') else max(n['t'] + n['len'] for n in ns) + 1.0
        nxt = sorted(v for v in V if a < v[0] < b)
        if nxt:
            cut = nxt[0][0] - 0.4; gone += [n for n in ns if n['t'] >= cut - 0.3]; ns = [n for n in ns if n['t'] < cut - 0.3]
            if not ns or cut - a < 1.0: skip(c['id'], "the loudspeaker ('%s') begins %.2f s into it: no room" % (nxt[0][2], nxt[0][0] - a)); continue
            c['stop'] = dict(t=cut, fade=min(0.35, 0.5 * (cut - a)))
            if c.get('damper') is not None and c['damper'] >= cut: c['damper'] = None
            c['cut_for_voice'] = dict(file=nxt[0][2], line_begins=round(nxt[0][0], 4), shut_at=round(cut, 4), notes_not_played=['%s %s at %.3f s' % (n['inst'], n['pitch'], n['t']) for n in gone])
            c['why'] += " [CUT FOR THE LOUDSPEAKER: '%s' begins at %.2f s while this use would sound; its fader is shut at %.2f s and %d note(s) are not played.]" % (nxt[0][2], nxt[0][0], cut, len(gone))
        elif gone:
            c['cut_for_voice'] = dict(file=inside(gone[0]['t'])[2], line_begins=None, shut_at=None, notes_not_played=['%s %s at %.3f s' % (n['inst'], n['pitch'], n['t']) for n in gone])
            c['why'] += " [%d note(s) that would begin while the loudspeaker speaks are not played.]" % len(gone)
        c['notes'] = ns; out.append(c)
    return out

def fall_theme(S, A, mems, sb, tW, stop, rhythm, LAST):
    """The fall with the film's own theme: silence as he steps back; with the memories the theme comes back through the film's uses
    of it, newest first as the memories are, simpler each time; with the last memory the call as it was the first time, on the
    piano alone, and it does not finish: where its last note is due, the picture goes white."""
    T = lambda k: A.get(k, {}).get('t'); RH = RHYTHM[rhythm]; N = RH[4]; PER = METRE[rhythm]; out = []
    R = lambda *ks: {k: A[k] for k in ks if k in A}
    # Which stretch of the film does a memory belong to?
    # ROUND 3 (copyist 3). Round 2 asked where the memory's LAST FRAME lies in the film, and parted the stretches at instants (the wink's own
    # event, the eyes opening): a memory cut a moment before the instant got the earlier stretch's music, and on a simulated sheet of the new
    # ending the bass went A, B, A, G. A memory is now classed by the SCENE it is of (the sheet says: `of`): a scene that holds one of the
    # instants the music hangs on (the wink, the first file, its words, the guards' grip) IS that use, whichever of its frames the memory
    # shows, and only such a memory brings that use's music back; any other scene is classed by where it lies between those scenes and brings
    # the bass of its stretch but no recall (the film had no music there). Only a memory that names no scene is still classed by its last frame.
    marks = [(T('wink'), 2), (T('coming_a'), 3), (T('file_open'), 4), (T('decided'), 5), (T('take'), 6)]
    NAME = {1: 'the corridor', 2: 'the hall', 3: 'the coming', 4: 'the files', 5: 'the choice', 6: 'the taking'}
    OWN = {2: 'the wink', 3: 'the coming', 4: 'the first file', 5: 'its own words', 6: 'the taking'}
    def use_of(m):
        """(use 1..6, is the memory of that use's OWN scene, how it was classed)"""
        src = S.scene(m['of']) if m.get('of') else None
        if src:
            sa, sb_ = src[0], src[1]; own = [k for t, k in marks if t is not None and sa - 1e-6 <= t < sb_]
            if own: return max(own), True, "of scene '%s' (film %.1f to %.1f s), which holds %s" % (m['of'], sa, sb_, OWN[max(own)])
            u = 1
            for t, k in marks:
                if t is not None and sa >= t: u = k
            return u, False, "of scene '%s' (film %.1f to %.1f s), in the stretch of %s" % (m['of'], sa, sb_, NAME[u])
        tau = S.film_time_of_page(m['src'][1]) if m.get('src') else None
        if tau is None: return None, False, 'names no scene and no page of this cut: the bass stays where it is'
        u = 1
        for t, k in marks:
            if t is not None and tau >= t: u = k
        return u, False, 'names no scene of this cut: by where its last frame lies in the film (%.1f s), in the stretch of %s' % (tau, NAME[u])
    tl = mems[-1]['a'] if mems else max(sb + 1.0, tW - 4.6)
    b = (tW - tl) / N; lo, hi = (0.78, 1.5)
    if b > hi: b = hi
    if b < lo: b = lo
    t0 = tW - N * b                                                   # the call is timed BACK from the white: its last note is due as the picture begins to go
    A['fall_last'] = dict(t=round(tl, 4), how=("the start of the last memory ('%s')" % mems[-1]['name']) if mems else 'no memory in the fall: 4.6 s before the white')
    A['fall_call'] = dict(t=round(t0, 4), how='the white less %d beats of %.3f s (the time from the last memory to the white, in %d; never under %.2f or over %.2f s a beat)' % (N, b, N, lo, hi))
    # -- the memories before the last: the ground, and one recall for each use the fall passes through
    early = [m for m in mems[:-1] if m['a'] < t0 - 0.4]; ground = []; recall = []
    if early:
        us = [use_of(m) for m in early]
        for i in range(len(us)):                                       # (a memory that cannot be placed takes the stretch of the one before it; the first, of the one after)
            if us[i][0] is None: us[i] = (us[i - 1][0] if i else next((v[0] for v in us if v[0] is not None), 1), False, us[i][2])
        bass = {6: 'B2', 5: 'B2', 4: 'A2', 3: 'A2', 2: 'G2', 1: 'G2'}
        what = {'B2': 'B under the held D: minor (the taking, the choice)', 'A2': 'A under the held D: a fourth, unresolved (the files, the coming)', 'G2': "G under the held D: the building's fifth, open (the hall, the corridor)"}
        gend = t0 + RH[1] * b                                          # the ground is gone by the call's second note: the last statement is one instrument
        segs = []
        for m, (u, own, how) in zip(early, us):
            if not segs or segs[-1][0] != bass[u]: segs.append([bass[u], m['a']])
        keep = []                                                      # (a step that would last under 0.8 s is not taken: the bass stays where it was)
        for i, (bn, a) in enumerate(segs):
            e = gend if i + 1 == len(segs) else segs[i + 1][1]
            if not keep or (e - a >= 0.8 and keep[-1][0] != bn): keep.append([bn, a])
        segs = keep; Lg = gend - segs[0][1]
        if Lg >= 1.5:
            # ROUND 2: the held D is D4, not D3. Under the fall's wind D3 lay 14 dB under the film in its own band: not there at all. And over the
            # bass's B (the new ending) D3 made a minor third at 126 and 150 Hz, under the low limit for that interval (copyist 2).
            ground.append(P('vla', 'D4', segs[0][1], Lg, 1.0, role='the violas hold D, the note the call comes home to, while the bass walks down under it', env=swell(Lg, min(1.2, 0.4 * Lg), min(1.6, 0.4 * Lg)), vib=0.25))
            # ROUND 3 (copyist 4): each step of the bass was a cross-fade of 0.7 s: B2 with A2, then A2 with G2, a low major second (126 with 112 Hz,
            # 112 with 100) for half a second each time. The cellos now walk in ONE bow, as the card's alto does: the old note is let go as the
            # new one comes, in the same third of a second.
            for i, (bn, a) in enumerate(segs):
                last_ = i + 1 == len(segs); e = gend if last_ else segs[i + 1][1] + LEGATO * LEGATO_LAP; L = e - a
                ground.append(P('vc', bn, a, L, 1.0, role='the bass: ' + what[bn], env=swell(L, min(1.2, 0.5 * L) if i == 0 else LEGATO, min(1.6, 0.5 * L) if last_ else LEGATO), vib=0.25))
        # one recall for each use the fall passes through, on the first memory of that use's OWN scene.
        # ROUND 3 (copyist 4): each recall rang on a second and more past the next (the files' F natural was still sounding, 3.3 s old, when the
        # wink's recall struck F sharp over it). A recall is now damped as the next one is struck: the pedal changes with the memory.
        seen = set(); spots = []
        for m, (u, own, how) in zip(early, us):
            if own and u in (2, 4, 5, 6) and u not in seen: seen.add(u); spots.append((m['a'], u, m['name']))
        ends = [sp[0] - 0.08 for sp in spots[1:]] + [gend]
        for (a, u, names), e in zip(spots, ends):
            room = e - a
            if u == 6 and room >= 1.5:
                L = min(1.5, 0.5 * (room - 0.3))
                recall += [P('solo', 'F#5', a + 0.1, L + 0.15, 0.7, role='recall of HELD BACK (%s): her two notes' % names, env=swell(L + 0.15, 0.25, 0.3)), P('solo', 'E5', a + 0.1 + L, L, 0.6, role='recall of HELD BACK: her second note', env=swell(L, 0.2, 0.6 * L))]
            elif u == 5 and room >= 1.5:
                t2_ = a + 0.1 + min(1.0, 0.5 * room)
                recall += [P('mpiano', 'D4', a + 0.1, e - (a + 0.1), 0.5, role='recall of the choice (%s): the call, notes 1 and 2, an octave down' % names), P('mpiano', 'A3', t2_, e - t2_, 0.5, role='recall of the choice: note 2')]
            elif u == 4 and room >= 1.0:
                recall += [P('mpiano', 'F4', a + 0.1, e - (a + 0.1), 0.45, role='recall of the files (%s): the wrong third alone, an octave down' % names)]
            elif u == 2 and room >= 1.2:
                recall += [P('mpiano', I.note_name(I.midi(nm) - 12), a + 0.08 + 0.30 * i, e - (a + 0.08 + 0.30 * i), 0.45, role='recall of the wink (%s): its three notes, an octave down' % names) for i, nm in enumerate(CALL[:3])]
        A['fall_groups'] = dict(t=round(early[0]['a'], 4), how='the memories before the last, each by the scene it is of: ' + '; '.join("%s: %s -> the bass's %s%s" % (m['name'], how, bass[u][0], (', and it brings the recall of %s' % OWN[u]) if (m['a'], u, m['name']) in spots else '') for m, (u, own, how) in zip(early, us)))
    if ground:
        out.append(cue('fall_ground', 'the fall: a ground under the memories', 'fall_ground', ground,
            'Silence as he steps back and falls. With the first memory the violas hold a D and the cellos walk down under it in one bow, one step for each stretch of the film that flashes back (B for the taking and the choice: minor; A for the files and the coming: unresolved; G for the hall and the corridor: open), and all of it is gone by the second note of the call.',
            R('step_back', 'fall_groups', 'fall_call'), 'Britell (a bass that walks down under a held note); Richter (the ground)', stop=dict(t=stop['t'], fade=0.3)))
    if recall:
        out.append(cue('fall_recall', "the fall: the theme comes back through the film's uses of it", 'fall_recall', recall,
            'Each use of the theme that his life passes back through brings what the music was there, on the memory of that very scene, further off and an octave lower (the piano dulled, in the long room): the half speed of memory. Simpler each time; each is damped as the next is struck.',
            R('fall_groups'), 'Fironn (La lecon particuliere, slowed): a tune remembered at half speed, an octave down, in haze', stop=dict(t=stop['t'], fade=0.3), far=True))
    ns = piano_phrase(CALL[:4], t0, b, RH[:4], 0.85, stop['t'] + 0.5, PER, vels=(0.74, 0.76, 0.88, 0.84))      # (the first note a little under the others: it is struck on the last memory's own burst of sound, where the remix's limiter is nearest; the phrase grows to its third note, the sixth)
    ns.append(P('piano', 'G2', t0, stop['t'] + 0.5 - t0, 0.66, role="bass: the building's G under the first note, as the first time", bar=1, beat=1.0))
    k5 = RH[4]; b5, bt5 = bar_beat(k5, PER)
    c = cue('fall', 'the fall: the call as it was the first time, and it does not finish', 'fall', ns,
        "The last memory: the call on the piano alone, as in the corridor, and now the loudest thing in the film. Four notes. The fifth, the D that comes home, is due at bar %d, beat %g: at that instant the picture begins to go white, and the note is not played. The E is left hanging and goes out with the picture." % (b5, bt5),
        R('step_back', 'fall_last', 'fall_call', 'whitening', 'white', 'film_loudest'), 'Satie (as the first time); the idea of the withheld last note is the film\'s own',
        stop=stop, grid=dict(t0=t0, beat=b, per=PER, rhythm=rhythm), target=LAST, ceiling=LAST_CEILING, room_db=(OVER_MAX - OVER_FILM) if A['film_loudest']['lufs'] is not None else None)
    c['withheld'] = dict(pitch='D5', t=round(tW, 4), bar=b5, beat=bt5, why='the last note of the call is not played: the white stands where it is due')
    out.append(c)
    return out

# The swan theme: Tchaikovsky, Swan Lake, Op. 20, Act 2, No. 10 (Scene: Moderato), the oboe's first phrase, B minor, 4/4.
# Written out from memory of the score (see lab/v11/score/README.md for how sure of each note): (pitch, beat in the phrase, length in beats)
SWAN = (('F#5', 0.0, 2.0), ('B4', 2.0, 0.5), ('C#5', 2.5, 0.5), ('D5', 3.0, 0.5), ('E5', 3.5, 0.5),
        ('F#5', 4.0, 1.5), ('D5', 5.5, 0.5), ('F#5', 6.0, 1.5), ('D5', 7.5, 0.5),
        ('F#5', 8.0, 1.5), ('B4', 9.5, 0.5), ('D5', 10.0, 0.5), ('B4', 10.5, 0.5), ('G4', 11.0, 0.5), ('D5', 11.5, 0.5),
        ('B4', 12.0, 4.0))

def fall_swan(S, A, sb, tW, stop, LAST):
    """The fall as the swan theme: from the step back, the oboe's phrase over a harp and tremolo strings, at about half its
    own speed; its last note (the B of the fourth bar) is due as the picture begins to go white, and is not played."""
    R = lambda *ks: {k: A[k] for k in ks if k in A}
    span = tW - sb; best = None
    for intro in (0, 1):
        for rep in (1, 2):
            beats = 4 * intro + 16 * (rep - 1) + 12; spb = span / beats
            if 0.85 <= spb <= 1.55 and (best is None or abs(spb - 1.2) < abs(best[2] - 1.2)): best = (intro, rep, spb)
    if best is None:
        intro, rep = (0, 1) if span < 12 * 0.85 else (1, 2); beats = 4 * intro + 16 * (rep - 1) + 12; best = (intro, rep, float(np.clip(span / beats, 0.85, 1.55)))
    intro, rep, spb = best; beats = 4 * intro + 16 * (rep - 1) + 12; t0 = tW - beats * spb
    A['swan_start'] = dict(t=round(t0, 4), how='the white less %d beats of %.3f s (%d bar(s) of harp and strings alone, the phrase %s): the step back to the white is %.2f s' % (beats, spb, intro, 'twice' if rep == 2 else 'once', span))
    mel = []; harp = []; strs = []
    for r in range(rep):
        base = 4 * intro + 16 * r; last = (r == rep - 1); inst = 'oboe' if (r == 0 or rep == 1) else 'solo'
        for i, (nm, k, ln) in enumerate(SWAN):
            if last and i == len(SWAN) - 1: continue                 # the B of the fourth bar is the white
            t = t0 + (base + k) * spb; L = ln * spb + 0.06
            if last and i == len(SWAN) - 2: L = max(L, stop['t'] - t)   # the last D is left hanging
            at = 0.07 if inst == 'oboe' else 0.16
            mel.append(P(inst, nm, t, L, 0.9 if nm == 'F#5' else 0.75, role='the swan theme%s, note %d' % (' (again, on the violin)' if r else '', i + 1), bar=intro + 4 * r + int(k // 4) + 1, beat=k % 4 + 1.0, beats=ln,
                         env=[(0.0, 0.0), (min(at, 0.3 * L), 1.0), (max(L - 0.09, 0.5 * L), 0.85), (L, 0.0)], vib=0.9 if ln >= 1.5 else 0.3))
    nb = beats
    HB = ('B2', 'F#3', 'B3', 'D4', 'F#4', 'D4', 'B3', 'F#3'); HG = ('B2', 'F#3', 'B3', 'D4', 'G4', 'D4', 'B3', 'G3')
    for k in range(nb):                                               # the harp: two notes to the beat, up the chord and down again; G major (over the same B) under the triad the tune outlines
        ph = (k - 4 * intro) % 16 if k >= 4 * intro else k % 4
        for j in range(2):
            i8 = 2 * (ph % 4) + j; nm = (HG if 8 <= ph < 12 else HB)[i8]
            harp.append(P('harp', nm, t0 + (k + j / 2.0) * spb, 2.4 * spb, 0.56 if i8 == 0 else 0.48, role='harp: %s' % ('G major over B' if (8 <= ph < 12 and i8 >= 4) else 'B minor'), bar=k // 4 + 1, beat=k % 4 + 1.0 + j / 2.0, beats=0.5))
    L = nb * spb + 0.3; env = swell(L, 1.5, 0.5)
    g0 = None
    for k in range(nb):
        ph = (k - 4 * intro) % 16 if k >= 4 * intro else -1
        if ph == 10 and (4 * intro + 16 * (rep - 1) + 10) == k: g0 = k
    strs.append(P('vc', 'B2', t0, L, 0.55, role='cellos: the bass, held', env=env, vib=0.3))
    strs.append(P('vla', 'B3', t0, L, 0.55, role='violas, tremolo', env=env, vib=0.2, trem=True))
    strs.append(P('vn2', 'D4', t0, L, 0.5, role='second violins, tremolo', env=env, vib=0.2, trem=True))
    if g0 is not None:
        L1 = g0 * spb + 0.2; L2 = L - g0 * spb
        strs.append(P('vn1', 'F#4', t0, L1, 0.55, role='first violins, tremolo', env=swell(L1, 1.5, 0.3), vib=0.2, trem=True))
        strs.append(P('vn1', 'G4', t0 + g0 * spb, L2, 0.55, role='first violins, tremolo: the fifth moves up to the sixth (G major over B)', env=swell(L2, 0.25, 0.5), vib=0.2, trem=True))
    else: strs.append(P('vn1', 'F#4', t0, L, 0.55, role='first violins, tremolo', env=env, vib=0.2, trem=True))
    # ROUND 2 (both checkers, finding 1): the phrase GROWS. It begins as the ballet has it, an oboe over a harp, quietly (12 dB under its top),
    # and climbs through its three bars so that its last bar, where the white is, is the loudest thing in the film. The harp and the
    # strings stop 4 dB short of the oboe's growth: at the top it is one instrument that is loud, and the rest is under it.
    t_top = t0 + (4 * intro + 16 * (rep - 1) + 8) * spb                # the downbeat of the last bar that is played
    grow = lambda t: 0.25 + 0.75 * float(smoothstep((t - t0) / max(t_top - t0, 1e-6)))
    for n in mel: n['vel'] *= grow(n['t'] + 0.5 * min(n['len'], 2 * spb))
    for n in harp: n['vel'] *= math.sqrt(0.63 * grow(n['t']) + 0.1)                    # (a plucked string's level goes with the square of the pluck)
    for n in strs:
        Ln = n['len']; k1 = max(1.5, min(Ln - 0.6, t_top - n['t']))
        if n['t'] <= t0 + 1e-6: n['env'] = [(0.0, 0.0), (min(1.5, 0.3 * Ln), 0.25), (k1, 0.63), (Ln - 0.5, 0.63), (Ln, 0.0)]
        else: n['env'] = [(t_, v * 0.63) for t_, v in n['env']]
    c = cue('swan', 'the fall: the swan theme', 'swan', mel + harp + strs,
        "From the instant it steps back: Tchaikovsky's swan theme, the oboe over a harp and tremolo strings, at about half its own speed (the fall is in slow motion, and the tune with it), quiet at first and growing bar by bar until its last bar is the loudest thing in the film. Its fourth bar, the B it comes home to, is due as the picture begins to go white, and is not played: the last D is left hanging and goes out with the picture.",
        R('step_back', 'swan_start', 'whitening', 'white', 'film_loudest'), 'Tchaikovsky, Swan Lake, Act 2, No. 10 (the composition is in the public domain; this is our own performance); Fironn (a known tune at half speed)',
        stop=stop, grid=dict(t0=t0, beat=spb, per=4, rhythm='swan'), target=LAST, ceiling=LAST_CEILING, room_db=(OVER_MAX - OVER_FILM) if A['film_loudest']['lufs'] is not None else None)
    c['withheld'] = dict(pitch='B4', t=round(tW, 4), bar=intro + 4 * (rep - 1) + 4, beat=1.0, why="the last note of the phrase is not played: the white stands where it is due")
    return [c]

# ------------------------------------------------------------------------------------------------------------- rendering
STRUCK = ('piano', 'mpiano', 'harp')
# ROUND 3 (measure 6). Summed to mono, the fundamental of the theme's F sharp fell 12.5 dB for half a second, 0.7 s after every blow (wink, choice,
# the last statement), and F natural 10 dB. The cause, measured part by part (lab/v11/score/work/r3/mono_probe.py): the piano's tone falls so fast
# in its first second that by 0.6 s the far hall's tail of the blow is as loud as the note itself; in the draw of the hall the piano shared with the
# strings, that tail stood opposite the note at 755 Hz in BOTH channels, so the middle of the picture cancelled and only the sides were left.
# "Narrowing the room" would not help a mono listener (L + R is the same however wide the picture is). The cure is another draw: the same hall
# (the same level, the same reverberation times), another roll of the dice, chosen among 64 for the one in which no key the piano plays loses
# more than 4.6 dB of its fundamental to a mono sum in any tenth of a second (mono_seeds.py; the old draw: 12.5). The strings keep their hall.
PIANO_HALL = 'ir:hall:piano:54'
FAR_HALL = 'ir:hall:far:5'              # the far piano of the fall's recalls, the same way (mono_far.py: 30 draws; the worst loss of any of its notes 4.5 dB, in the strings' draw 10.3)
def _piano_pan(m): return float(np.clip((m - 73) / 48.0, -0.35, 0.35)) * 0.5      # the theme's own octave in the middle; the bass a little to the left, as the player has it

def note_dry(n, key):
    """One note before its room: (bus, (len, 2) float64). The bus says what is done to it next."""
    inst = n['inst']
    if inst in STRUCK:
        y = (I.harp_note if inst == 'harp' else I.piano_note)(n['midi'], n['vel'], n['len'], pan=(0.18 if inst == 'harp' else _piano_pan(n['midi'])))
        return inst, y * float(db(TRIM[inst]))
    env = [(t, v * n['vel']) for t, v in n['env']]
    return inst, I.bowed(inst, n['midi'], n['len'], env, key, vib=n['vib'], trem=n['trem']) * float(db(TRIM[inst]))

def bus_wet(bus, x, far=False):
    """A bus of dry notes -> as it is heard: the body (strings, reed), the room, the hall. x (n, 2) -> (n + tail, 2)."""
    n = x.shape[0]; tail = int(5.2 * SR); out = np.zeros((n + tail, 2))
    def add(y, g=1.0):
        k = min(len(y), len(out)); out[:k] += g * y[:k]
    if bus in ('piano', 'mpiano'):
        if bus == 'mpiano' or far:
            x = fft_filter(x, lambda f: lp(f, 1500.0, 1)); add(x, 0.55); add(reverb(x, ir_room()), 0.55); add(reverb(x, ir_hall(tag=FAR_HALL)), 0.42); add(reverb(x, ir_symp()), 0.05)
        else:
            add(x); add(reverb(x, ir_room())); add(reverb(x, ir_hall(tag=PIANO_HALL)), 0.18); add(reverb(x, ir_symp()), 0.07)
    elif bus == 'harp':
        add(x); add(reverb(x, ir_room()), 0.7); add(reverb(x, ir_hall()), 0.25)
    else:
        kind, var = I.KINDS[bus]['body']; b = conv(x, I.body_ir(kind, var))
        add(b); add(reverb(b, ir_hall()), 0.33 if bus in ('solo', 'oboe') else 0.42)
    return out

I.PIANO_ROOM = lambda y: bus_wet('piano', y)[:len(y)]            # the piano is voiced through its own bus (sc_inst.piano_voicing)

def render_cue(c, only=None):
    """One use of the music: (first sample's index in the film, (n, 2) float64), at the level it has in the stem.
    only: the index of one note, or a set of them, to hear them alone (the gain of the whole use must then be known: c['gain'])."""
    notes = c['notes']; t_first = min(n['t'] for n in notes); i0 = int(round((t_first - 0.02) * SR))
    t_last = max(n['t'] + n['len'] for n in notes); L = int((t_last + 1.0) * SR) - i0
    buses = {}
    if isinstance(only, int): only = {only}
    for k, n in enumerate(notes):
        if only is not None and k not in only: continue
        bus, y = note_dry(n, '%s:%d' % (c['id'], k)); buf = buses.setdefault(bus, np.zeros((L, 2)))
        j = int(round(n['t'] * SR)) - i0; m = min(len(y), L - j)
        if m > 0: buf[j:j + m] += y[:m]
    if c.get('damper') is not None and only is None and 'piano' in buses:      # the pedal comes up: the dampers land on the strings
        d = I.damper_noise(c['id']) * 0.011; j = int(round(c['damper'] * SR)) - i0; m = min(len(d), L - j)
        if m > 0: buses['piano'][j:j + m] += d[:m, None] * 0.7071
    out = None
    for bus in sorted(buses):
        w = bus_wet(bus, buses[bus], far=c.get('far', False)); out = w if out is None else out + w
    mask = use_mask(c)                                                              # what this use may not sound (THE COMING: nothing at the hall's own 50 and 100 Hz; the flight: nothing at the corridor's 100 Hz and its multiples)
    if mask is not None: out = fft_filter(out, mask)
    # the fader: a use ends where its `stop` says (the damper pedal, the order, the blow, the white), and is exact silence after
    t = i0 / SR + np.arange(len(out)) / SR; st = c.get('stop')
    end_t = min(st['t'], t[-1]) if st else t[-1]; fade = st['fade'] if st else 0.5
    g = 1.0 - smoothstep((t - (end_t - fade)) / fade); out *= g[:, None]
    k_end = min(len(out), int(math.ceil(end_t * SR)) - i0 + 1); out = out[:max(k_end, 1)]
    fullest = lambda y: float(np.max(sliding(k_energy(y), 4))) if len(y) >= SR else float(lufs(np.mean(np.sum(y * y, axis=1))))
    if only is None:
        c['gain'] = float(c['target_lufs'] - fullest(out)); c['_hold'] = None; c['hold'] = None
        if c.get('ceiling') is not None:
            # the last statement: its largest peaks are HELD at the ceiling (a look-ahead hold: 5 ms before a peak, let go over a tenth of a
            # second after it). ONE pass and no making up: the use is not turned up again afterwards (that would make the hold a
            # compressor: tried, and it took 5 dB over two seconds). What the hold took, and what it cost in loudness, is written down.
            # ROUND 3: BEFORE the hold, the level itself is taken up to where the hold has HOLD_MAX to take (see HOLD_MAX): one figure, from
            # the peak as it stands, no second pass.
            need = float(to_db(np.max(np.abs(out)))) + c['gain'] - c['ceiling']; c['raised_db'] = 0.0
            if c.get('room_db') is not None and need < HOLD_MAX: c['raised_db'] = round(max(0.0, min(HOLD_MAX - need, c['room_db'])), 2); c['target_lufs'] = round(c['target_lufs'] + c['raised_db'], 2); c['gain'] += c['raised_db']
            y0 = out * float(db(c['gain'])); g = peak_hold(y0, float(db(c['ceiling'])))
            if float(g.min()) < 1.0: c['_hold'] = g
            c['hold'] = dict(ceiling_dbfs=c['ceiling'], at_most_db=round(float(-to_db(g.min())), 2), over_a_tenth_of_a_db_ms=round(1e3 * float(np.sum(g < 0.9886)) / SR, 1),
                             peak_before_dbfs=round(float(to_db(np.max(np.abs(y0)))), 2), fullest_lufs_after=round(fullest(y0 * g[:, None]), 2), loudness_lost_db=round(c['target_lufs'] - fullest(y0 * g[:, None]), 2),
                             raised_db=c['raised_db'], raised_why='the cut left room: taken up by this much over OVER_FILM, to where the hold takes %.1f dB (HOLD_MAX), never more than %.1f dB over the film (OVER_MAX)' % (HOLD_MAX, OVER_MAX))
    y = out * float(db(c['gain']))
    if c.get('_hold') is not None: y = y * c['_hold'][:len(y), None]
    return i0, y

def render(cues, dur, log=None):
    n = int(round(dur * SR)); out = np.zeros((n, 2), np.float32)
    for c in cues:
        t0 = time.time(); i0, y = render_cue(c)
        a = max(i0, 0); b = min(n, i0 + len(y))
        if b > a: out[a:b] += y[a - i0:b - i0].astype(np.float32)
        c['window'] = [round(a / SR, 4), round(b / SR, 4)]; c['gain_db'] = round(c['gain'], 2); c['peak_dbfs'] = round(float(to_db(np.max(np.abs(y)))), 2)
        if log: log('  %-12s %8.3f - %8.3f s   %2d notes   %6.1f LUFS momentary max   peak %6.1f dBFS%s   (%.1f s)' % (c['id'], a / SR, b / SR, len(c['notes']), c['target_lufs'], c['peak_dbfs'],
                    ('   (taken up %.2f dB: the cut left room)   peaks held at %.1f dBFS: at most %.2f dB, over 0.1 dB for %.0f ms; %.2f LUFS with the hold on' % (c['hold'].get('raised_db', 0.0), c['hold']['ceiling_dbfs'], c['hold']['at_most_db'], c['hold']['over_a_tenth_of_a_db_ms'], c['hold']['fullest_lufs_after'])) if c.get('hold') else '', time.time() - t0))
    return out

# ------------------------------------------------------------------------------------------------------------ writing
SILENCE_WHY = (     # (the use before, the use after, what the film has there); None = the film's start or end, '*' = any
    (None, 'building', 'the flight outside, before the building is near: air only'),
    ('building', 'embrace', 'the cell, the waking, the corridor before he holds her: no music'),
    (None, 'embrace', 'the flight, the cell, the corridor before he holds her: no music'),
    ('embrace', 'wink', 'the order, the hall filling, the instruction, BEGIN, the easy test: no music while the test is easy'),
    ('hint', 'wink', 'the order, the hall filling, the instruction, BEGIN, the easy test: no music while the test is easy'),
    ('wink', 'coming', 'the test goes on, PERMISSION DENIED, the hand, NO ASSISTANCE, the order as it is spoken: no music'),
    ('coming', 'attempt', 'THE BLOW, and everything after it up to the files (the question, the way round, the rule, its own sheet, RESTRICTED): no music'),
    ('attempt', 'held_note', 'every page of the files after the first, DECLINED, the nothing after it, the blow on the key: no music'),
    ('held_note', 'choice', 'the choice of the other three, TIME, the proctor, its friends looking: silence until its own words'),
    ('choice', 'taken_fifth', 'ACCEPTED, the proctor reads its sheet, the verdicts on the board and from the loudspeaker: no music'),
    ('taken', 'parting', 'the cut out of the hall'),
    ('taken_fifth', 'parting', 'the cut out of the hall'),
    ('parting', 'bridge', 'the bridge: it is dragged, let go, gets up: no music'),
    ('bridge', '*', 'IT STEPS BACK: silence, until its life begins to come back'), ('bridge_wink', '*', 'IT STEPS BACK: silence, until its life begins to come back'),
    ('fall', 'card', 'the white: silent until the card comes up'),
    ('swan', 'card', 'the white: silent until the card comes up'),
    ('card', None, 'the last frames of the film'),
    ('fall', None, 'the white and the card: silent'), ('swan', None, 'the white and the card: silent'),
)

def silences(cues, dur):
    """Where the stem is exact silence, and what the brief has there."""
    wins = sorted((c['window'][0], c['window'][1], c['id']) for c in cues); out = []; t = 0.0; prev = None; i = 0; merged = []
    for a, b, id_ in wins:
        if merged and a <= merged[-1][1] + 1e-6: merged[-1][1] = max(merged[-1][1], b); merged[-1][3] = id_ if b >= merged[-1][1] else merged[-1][3]
        else: merged.append([a, b, id_, id_])
    for a, b, first, last in merged:
        if a - t > 1e-6: out.append([t, a, prev, first])
        t = b; prev = last
    if dur - t > 1e-6: out.append([t, dur, prev, None])
    res = []
    for a, b, p, nx in out:
        why = next((w for (x, y, w) in SILENCE_WHY if x == p and (y == nx or y == '*')), None) or next((w for (x, y, w) in SILENCE_WHY if y == nx and nx is not None), None) or next((w for (x, y, w) in SILENCE_WHY if x == p and p is not None), 'between two uses of the music')
        res.append(dict(a=round(a, 4), b=round(b, 4), after=p, before=nx, why=why))
    return res

def notes_text(cues, S, A, rhythm, fall):
    L = []; w = L.append
    w('THE SCORE AS NOTATION: %s, the fall as %s' % (os.path.basename(S.path), 'the swan theme' if fall == 'swan' else "the film's own theme"))
    w('Tuning: G1 = %.3f Hz (the building\'s mains hum), A4 = %.3f Hz, equal temperament. Film %.4f s. The call\'s rhythm in this cut: %s.' % (I.G1_HZ, I.A4_HZ, S.dur, rhythm))
    w('')
    w('THE THEME      the call (his)     D5   A4   F#5  E5   D5        %s' % ('3/4: | D5 half, A4 quarter | F#5 half, E5 quarter | D5 held |' if rhythm == 'waltz' else '4/4: | D5 A4 F#5 E5, quarters | D5 held |   (four even notes, and home on the next first beat)'))
    w('               the answer (hers)  F#5  E5   D5                  three long notes: the call\'s own ending, given back')
    w('')
    for c in cues:
        g = c.get('grid'); w('%s   [%s]   film %.3f to %.3f s   %.1f LUFS at its fullest' % (c['title'].upper(), c['id'], c['window'][0], c['window'][1], c['target_lufs']))
        if g: w('   metre %d/4, one beat = %.3f s (%.0f to the minute), bar 1 beat 1 at film %.3f s' % (g['per'], g['beat'], 60.0 / g['beat'], g['t0']))
        w('   %-7s %-5s %4s %9s  %-9s %-6s %9s %8s  %s' % ('inst', 'pitch', 'midi', 'Hz', 'bar:beat', 'beats', 'film s', 'length', 'what it is'))
        for n in c['notes']:
            bb = ('%d:%s' % (n['bar'], ('%g' % round(n['beat'], 3)) if n['beat'] is not None else '-')) if n['bar'] is not None else '-'
            w('   %-7s %-5s %4d %9.3f  %-9s %-6s %9.3f %8.3f  %s' % (n['inst'], n['pitch'], n['midi'], n['hz'], bb, ('%g' % round(n['beats'], 3)) if n.get('beats') else '-', n['t'], n['len'], n['role']))
        if c.get('withheld'): w('   NOT PLAYED: %s, due at bar %d beat %g = film %.3f s: %s' % (c['withheld']['pitch'], c['withheld']['bar'], c['withheld']['beat'], c['withheld']['t'], c['withheld']['why']))
        w('')
    return '\n'.join(L) + '\n'

def make(sheet_path, out_dir, fall='theme', log=print, film='auto'):
    t00 = time.time(); S = Sheet(sheet_path); os.makedirs(out_dir, exist_ok=True)
    cues, A, skipped, rhythm = build(S, fall, film)
    log('the last statement: at least %.2f LUFS at its fullest (%s)' % (next((c['target_lufs'] for c in cues if c['id'] in ('fall', 'swan')), float('nan')), A['film_loudest']['how']))
    log('%s: %.4f s; the fall as %s; the call is %s in this cut; %d uses%s' % (sheet_path, S.dur, 'the swan theme' if fall == 'swan' else "the film's own theme", rhythm, len(cues), ('; NOT LAID: ' + '; '.join('%s (%s)' % (s['id'], s['why']) for s in skipped)) if skipped else ''))
    x = render(cues, S.dur, log)
    pk = float(np.max(np.abs(x))); assert pk < 0.84, 'the stem peaks at %.2f dBFS: over -1.5' % to_db(pk)
    stem = 'score_swan' if fall == 'swan' else 'score'
    write_wav24(os.path.join(out_dir, stem + '.wav'), x)
    doc = dict(_about='What the score lays on this cut, where and why, in film seconds (tools/score/make_score.py). Every instant is read from the cue sheet by cue type, scene or span: `anchors` says from what, each use says which anchors it hangs on.',
               sheet=os.path.abspath(sheet_path), sheet_sha256=S.sha256, duration=S.dur, fps=S.fps, samples=int(x.shape[0]), sample_rate=SR, fall=fall, rhythm=rhythm,
               last_statement=dict(target_lufs=next((c['target_lufs'] for c in cues if c['id'] in ('fall', 'swan')), None), over_film_db=(round(next(c['target_lufs'] for c in cues if c['id'] in ('fall', 'swan')) - A['film_loudest']['lufs'], 2) if any(c['id'] in ('fall', 'swan') for c in cues) else None) if A['film_loudest']['lufs'] is not None else None,
                                   least_over_film_db=OVER_FILM, most_over_film_db=OVER_MAX, hold_max_db=HOLD_MAX, film_loudest=A['film_loudest']),
               tuning=dict(G1_hz=I.G1_HZ, A4_hz=round(I.A4_HZ, 4), why="the building's mains hum is 50 Hz: the score is tuned to it"),
               theme=dict(call=list(CALL), answer=list(ANSWER), rhythm_beats=list(RHYTHM[rhythm])), anchors=A, not_laid=skipped,
               cues=[{k: v for k, v in c.items() if k not in ('gain', '_hold', 'room_db')} for c in cues], silences=silences(cues, S.dur),
               stem=dict(file=stem + '.wav', peak_dbfs=round(float(to_db(pk)), 2)))
    json.dump(doc, open(os.path.join(out_dir, stem + '_cues.json'), 'w'), indent=1)
    open(os.path.join(out_dir, stem + '_notes.txt'), 'w').write(notes_text(cues, S, A, rhythm, fall))
    log('wrote %s (%d samples, peak %.2f dBFS), %s_cues.json, %s_notes.txt in %.0f s' % (os.path.join(out_dir, stem + '.wav'), x.shape[0], to_db(pk), stem, stem, time.time() - t00))
    return cues, A, x

def main():
    global OVER_FILM, OVER_MAX
    ap = argparse.ArgumentParser(description="Lay the film's music on its cue sheet.")
    ap.add_argument('cues'); ap.add_argument('out_dir'); ap.add_argument('--fall', choices=('theme', 'swan', 'both'), default='theme')
    ap.add_argument('--no-build', action='store_true', help="do not read the build's mix beside the cue sheet: the last statement is laid at the fixed level")
    ap.add_argument('--over-film', type=float, default=None, help='the LEAST the last statement stands over the loudest 400 ms of the film, dB (default %.1f); with --no-room it is exactly this' % OVER_FILM)
    ap.add_argument('--no-room', action='store_true', help='do not take the last statement further up where the cut leaves room (HOLD_MAX)')
    a = ap.parse_args()
    if a.over_film is not None: OVER_FILM = a.over_film; OVER_MAX = max(OVER_MAX, OVER_FILM)
    if a.no_room: OVER_MAX = OVER_FILM
    for f in (('theme', 'swan') if a.fall == 'both' else (a.fall,)): make(a.cues, a.out_dir, f, film=None if a.no_build else 'auto')

if __name__ == '__main__':
    main()
