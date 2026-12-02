#!/usr/bin/env python3
# playlist_cut.py: ONE music track for the whole film, cut from the owner's own recordings and laid on the film's cues.
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY -I tools/music/playlist_cut.py out/audio_score_r2e/cues_v11.json "/Users/ataha/Downloads/Playlist MP3s" lab/v11/music/out
#
# writes  <out_dir>/music.wav        stereo, 48 kHz, 24 bit, exactly the film's length (the cue sheet's `duration`)
#         <out_dir>/music_cues.json  what was laid where, from which second of which recording, at what level, and why; every join; every landing with
#                                    its distance from its cue; what ducks under what; what was skipped and why
# The recordings are read where they lie (decoded by ffmpeg into memory) and never copied. Deterministic: the same cue sheet and the same files give the
# same samples. Nothing here is a copied film time: every instant is looked up in the cue sheet by cue kind or scene span. A scene that is not found is
# skipped with a note in music_cues.json, not an error.
#
# THE PLAN (lab/v11/music/README.md has it with its reasons). Two recordings, six cues:
#   A night     November, the solo violin's harmonics that open it      the opening flight, from the first frame, while the lens is in the open air
#   B them      My Love Language from its introduction's second chord   in the corridor; its statement lands as he lays his arm round her; out at the hall's door
#   C wink      My Love Language, the statement again                   lands on the wink; gone as she looks away
#   (the hall: nothing. PERMISSION DENIED, THE COMING, the blow, the rule, the files: nothing)
#   D after     November, the whole solo                                after he shuts the files, until the three have chosen; then nothing; TIME in silence
#   E decision  November: the solo's last note in the hush, the strings on "I've decided: answer honestly.", the basses on the fall, the last chord let
#               go as the picture is white
#   F card      My Love Language, its last cadence                      alone in the white, 3.8 s after it begins (later on a long card: its ring ends 2 s before the film does)
# ROUND 2 (30 Nov, after the two checkers; lab/v11/music/README.md, its first section). When the sheet holds the ending as it is being re-made
# (lab/v11/fix/end3: nobody strikes him; he steps back; she dives and reaches; his life comes back and its last and longest memory is the embrace), cue E
# has more fixed points and there is a seventh cue:
#   E decision  ... the basses on HIS STEP (never on a `shove` that is not the two-palm hit); the whole orchestra gives way to the strings alone on THE
#               TWO HANDS; they stop on the embrace's first frame; the last chord comes back as he snaps out and is let go on the white
#   G embrace   My Love Language, as it sounded in the corridor         alone in the last memory, in step with what the memory shows: its statement on
#                                                                       his hand laid on her shoulder, inside the memory
import os, sys, json, math, argparse, itertools, hashlib
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mu_dsp import SR, decode, ffmpeg_version, write_wav24, k_energy, integrated, sliding, lufs, true_peak, to_db, db, pdb, mmss, logspec, freq_bin
import mu_edit as E

PROJECT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))

# ------------------------------------------------------------------------------------------------------------------------------------------------
# What was measured in the two recordings (lab/v11/music/work/anchors.py, nov_grid3.py; the cards in lab/v11/music/cards). Seconds of the decoded file.
# Every one of these that an edit or a landing hangs on is measured AGAIN on the decoded audio each run (measure_*), and the run says how far it is
# from this table: a different decoder cannot move an edit unnoticed.
NOV = dict(prefix='01', name='Max Richter: November',
           first=0.58,            # the first sound: the solo violin, a harmonic on E7
           gaps=(11.75, 21.30),   # where the solo can be left: 11.75, after its first F and C, the E back for a second (NOT a gap in level: the E and a dying C are both held there:
                                  # lab/v11/music/work/r2_measure.log; a 0.35 s fade on held notes), and 21.30, the one true breath (its third E, 30 dB down for half a second)
           breath=21.30,
           solo_fade=(35.65, 36.15),   # the last E has died to nothing here, a tenth of a second before the strings
           lead_from=31.45,       # the D that leads up to the last E
           panels=23.73,          # the long phrase begins (F, C, B, C, D, E): the instant the line is F (round 1 had 23.60, the place BEFORE the note: measured again, the F's
                                  # partial is over the E's from 23.72 s and is the strongest from 23.74: work/r2_measure.log; the measurer's reading: F from +150 ms of 23.60)
           entry=36.304,          # the strings enter (the first instant the 200-1500 Hz level stands 12 dB over the solo's)
           bar=2.0008,            # one bar: two beats at 60 to the minute; 18 bars are one turn of the harmony
           release=360.716,       # the last chord is let go (3 dB under its held level)
           tail_end=363.9,        # its ring is 82 dB down (round 1 cut it at 362.9 s, at -61 dBFS, in one sample: the one hard edge of the film, the measurer's finding 2)
           ring_fade=0.7)         # and the last 0.7 s of that ring are faded to nothing (from -70 dBFS)
LOVE = dict(prefix='05', name='Zir Bijou, Mirko Dukanovic: My Love Language',
            first=0.25,            # its first note
            second=10.390,         # the introduction's second chord is struck (the bass leaves E for A minor)
            statement=22.774,      # the statement: the strongest attack of its first minute, after its own breath
            b_chord=30.803,        # the B chord the statement comes to rest on
            closing_am=116.5375, last_e=124.368, ring_end=130.70)      # the last cadence: A minor, (B), the last E; its ring is 60 dB down
CHORD = {1: 'A minor', 2: 'E over B', 3: 'E', 4: 'F minor', 5: 'C', 6: 'E7', 7: 'A minor', 8: 'F', 9: 'C', 10: 'G sharp diminished', 11: 'A minor', 12: 'F minor', 13: 'C', 14: 'E7', 15: 'F', 16: 'D minor', 17: 'E', 18: 'E'}   # the turn, bar by bar
DOMINANT = (2, 3, 6, 10, 14, 17, 18)                        # the bars whose chord leads to A minor
UNITS = {'U6': (1, 6), 'U4': (7, 10), 'U8': (11, 18),      # the three phrases of the 18-bar turn; each begins on A minor, each ends on a chord that leads to it
         'E2': (17, 18)}                                    # and a turn's last two bars alone (E, E): only ever laid first after the fall, to make its music two bars longer (plan_units, `lead`)

# levels (dB of gain on the recording as it lies in the file) and the mix's manners; README.md says why each
GAIN = dict(night_first=7.5, night_out=6.0, them=-8.0, wink=-5.0, hands=-8.0, solo_first=8.5, solo=3.0, entry=8.0, build=(3.0, 1.5, 0.0), fall=0.0, after=0.0, memory=-6.0, card=-3.0)
# (round 3: hands: the statement on the two hands in the hall, --hands tune: its level in the corridor. EVERY ONE OF THESE CAN BE SET FOR ONE CUT WITHOUT EDITING THE TOOL:
#  --gain entry=10,build=5/3.5/2 . For "the host of the last three minutes" being a guest for the 46 s after his decision (the picture checker's finding 7): `entry` and the three of `build`.)
# (round 2: memory: the tune alone in the last memory: between its level in the corridor, where it is a guest (-8), and on the card, where nothing else sounds (-3): 4.7 LU under the strings that
#  stop for it. after: the strings alone after the two hands, as recorded: the level they had before he stepped.)
# (round 2: night_first, solo_first: the first note of A and of D, which both checkers measured under what surrounds it and which loses 3 dB on one loudspeaker, +1.5 dB: a guess, like every level here)
DUCK = dict(voice_mid_db=-10.0, voice_side_db=-6.0, voice_band=(350.0, 5000.0), voice_pre=0.25, voice_post=0.6, voice_hold=0.4, voice_gap=1.5,
            impact_db=-4.0, impact_pre=0.03, impact_hold=0.15, impact_rel=0.25,
            hit_low_db=-12.0, hit_low_hz=180.0, hit_hold=0.14, hit_rel=0.36)
IMPACTS = ('blow', 'thud', 'grip', 'enter', 'keyblow', 'knock', 'swat', 'lock', 'shutdown', 'release')
# (round 3) BEATS OF THE NEW ENDING THAT HAVE NO SOUND YET. The scene's own cue list (lab/v11/fix/end3 src/film/endscene.js) names them; src/film/cues.js makes an event
# of none of them but the kick (`shove`, without `hit`) and writes the rest as notes of the sheet. The music makes room for them all the same, by their names, wherever
# the sheet has them (event, picture entry or note): (names, what it is, True = the music's own band under 180 Hz is held down as at the old hit: a body on steel)
END_BEATS = ((('her-lands', 'her-landing', 'lands'), 'her feet reach the grating', False),
             (('her-body-on-grating', 'her-body', 'body-on-grating'), 'her body comes down on the grating', True))
XF = 0.030                                                   # cross-fade at a join (s), centred on the gap before the downbeat
WINK_LAG = 1                                                 # frames: the cue `wink` is the frame BEFORE the eye begins to shut (seen: lab/v11/music/check/round2/wink_r2e_f2635_2641.jpg); the pluck goes on the closing eye
NOTE_STEP = dict(lo=-1.8, hi=3.3, most_db=2.0)                  # (round 3) the first note of a bar against the last note of the bar before, in the piece's own first three turns (53 bar lines, 120 ms each: 5th and 95th
                                                             # percentile, dB: work/r3/join_notes.log); and the most by which a phrase's end may be eased to meet the phrase that follows it at a join
BRIGHT = dict(above_hz=3520.0, split_hz=2800.0, most_db=7.2)   # (round 3) the most the piece's own bar lines step in one octave (95th percentile: work/nov_natural.py): what a join may add above 3.5 kHz at once
PLATEAU = 20.0                                               # s: the whole orchestra as recorded for longer than this with no fixed point of the picture inside it is said aloud and fails the check

class Skip(Exception): pass
OPT = {'only': None, 'fall_on': 'off', 'release_on': 'span', 'hush': 'solo', 'them_on': 'touch',      # main() sets these from the command line; --help says what each is
       'entry_lead': 0.0, 'card_on': None, 'hands': 'silent', 'step_breath': 'none', 'after_hands': 'strings', 'return': 'hard', 'gain': None, 'ending': 'through'}      # (round 3: each of these is a version for an ear; the defaults lay what round 2 laid)
DEFAULTS = dict(OPT)
SAY = []                                                    # what the run says aloud at its end (and writes into music_cues.json as `said`): a landing given up, a name not found, a plateau
def say(s):
    if s not in SAY: SAY.append(s)

# ------------------------------------------------------------------------------------------------------------------------------------------------ the film
class Film:
    def __init__(self, path):
        self.path = path; c = json.load(open(path)); self.c = c; self.D = float(c['duration']); self.n = int(round(self.D * SR))
        self.events = sorted(c.get('events', []), key=lambda e: e['t']); self.spans = sorted(c.get('spans', []), key=lambda s: s['a'])
        self.scenes = c.get('scenes', []); self.shots = c.get('shots', []); self.fps = float(c.get('fps') or 24.0); self.edl = c.get('edl') or []; self.picture = c.get('picture') or []; self.said = [str(n) for n in (c.get('notes') or [])]
    def ev(self, type, scene=None, **kw):
        return [e for e in self.events if e.get('type') == type and (scene is None or e.get('scene') == scene) and all(e.get(k) == v for k, v in kw.items())]
    def first(self, type, scene=None, **kw):
        r = self.ev(type, scene, **kw); return r[0] if r else None
    def sp(self, type, scene=None):
        return [s for s in self.spans if s.get('type') == type and (scene is None or s.get('scene') == scene)]
    def scene(self, name):
        r = [s for s in self.scenes if s.get('name') == name]; return r[0] if r else None
    def need(self, what, v):
        if v is None: raise Skip('not in the cue sheet: ' + what)
        return v
    def page_to_film(self, p):
        """A page time (the scene's own clock, as src/film writes it) in film seconds, by the sheet's cut list (`edl`: [page from, page to, film s]); None if it is not in the cut."""
        for e in self.edl:
            if len(e) >= 3 and float(e[0]) - 1e-6 <= p < float(e[1]) - 1e-6: return float(e[2]) + (p - float(e[0]))
        return None
    def moment(self, names, scene):
        """An instant of a scene's OWN cue list, by the name the scene gives it: (film s, how it was found) or None. Looked for, name by name: as an event of
        that type or kind in the scene (not inside a memory); as an entry of the sheet's `picture` list that carries the name; as a NOTE of the sheet
        ("'fall': its cue list has a 'step' at page 3073.8 s that no sound is made for": what src/film/cues.js writes today for a scene cue it has no sound
        for), its page time carried into film time by the cut list."""
        # (round 3, 09:20) AN EVENT IS THE SCENE'S CUE `nm` only if it is not a footfall and was not read from a rig. In a real sheet the scene `fall` has 48 events
        # `pstep` of KIND `step` (the overseers' feet on the grating, src `rig`): round 2 matched a cue's name against an event's type OR kind, so on the first real cut
        # with the new ending (r2l) the scene's cue `step` was "found" on an overseer's footfall at 399.14 s, 23.7 s before his foot leaves the deck (422.88 s).
        # The default (`off`) was never touched by it; --fall-on step and --step-breath step were. No test sheet had a footfall in that scene: only the real one showed it.
        foot = ('pstep', 'ostep', 'step', 'cstep')
        def is_cue(e, nm):
            if e.get('src') == 'rig': return False
            if e.get('type') == nm: return nm not in foot or e.get('src') == 'scene'
            return e.get('kind') == nm and e.get('type') not in foot
        for nm in names:
            r = [e for e in self.events if e.get('scene') == scene and not e.get('memory') and is_cue(e, nm)]
            if r: return float(r[0]['t']), 'the cue `%s` in `%s`' % (nm, scene)
        for nm in names:
            r = [p for p in self.picture if p.get('scene') == scene and p.get('t') is not None and (str(p.get('what', '')) == nm or str(p.get('what', '')).startswith(nm + ' ('))]
            if r: return float(r[0]['t']), 'the picture list\'s `%s` in `%s`' % (nm, scene)
        for nm in names:
            head = "'%s': its cue list has a '%s' at page " % (scene, nm)
            for n in self.said:
                if not n.startswith(head): continue
                try: pg = float(n[len(head):].split(' ')[0])
                except ValueError: continue
                t = self.page_to_film(pg)
                if t is not None: return t, 'the sheet\'s note of the scene\'s own cue `%s` (page %.3f s, carried into film time by the cut list: src/film/cues.js makes no event of it yet)' % (nm, pg)
        return None
    def memories(self):
        return sorted([s for s in self.scenes if s.get('memory')], key=lambda s: s['a'])
    def shot(self, names, after=0.0):
        r = [s for s in self.shots if s.get('name') in names and float(s['a']) >= after - 1e-6]; return sorted(r, key=lambda s: s['a'])[0] if r else None

def voice_lines(film, voice_dir):
    """The loudspeaker's SPOKEN lines (not its tones, not the murmur through the cell door): [(first word, last word's end, file, how known)], film s."""
    out = []
    for e in film.ev('voice'):
        f = str(e.get('file', ''))
        if f.startswith('tone') or e.get('murmur'): continue
        t = float(e['t']); a, b, how = t + 0.42, t + min(float(e.get('len') or 4.0), 3.5), 'the cue alone (0.42 s to 3.5 s after it is keyed)'
        j = os.path.join(voice_dir, f + '.json')
        if os.path.exists(j):
            try:
                info = json.load(open(j)); a = t + float(info['t_first_word']); b = t + float(info['t_last_word_end']); how = "the file's own word times"
            except Exception: pass
        if e.get('b') is not None: b = min(b, float(e['b']))
        if b > a: out.append(dict(t=t, a=round(a, 3), b=round(b, 3), file=f, how=how))
    return out

# ------------------------------------------------------------------------------------------------------------------------------------------------ recordings
def find_rec(folder, prefix):
    for f in sorted(os.listdir(folder)):
        if f.startswith(prefix + ' ') and f.lower().endswith(('.mp3', '.wav', '.flac', '.m4a')): return os.path.join(folder, f)
    raise Skip('no recording beginning "%s " in %s' % (prefix, folder))

LEAD = 0.030                                                 # a cut lies this long before the note of the pulse that begins the bar: in the gap before its attack

def measure_nov(x, notes):
    """November's instants again, on the audio as decoded now: the strings' entry, the release of the last chord, and its bar lines.
    A bar line is where the straight grid (2.0008 s a bar from the entry) says, moved to where the piece's pulse (eight notes a second) actually is:
    the phase of that pulse in the onset flux over 4 s, followed bar by bar from the entry (the playing wanders up to 80 ms either side of the grid,
    and in the last two turns runs a twelfth of a second late).
      bar(c, p)      the note that begins bar p of turn c (p = 19: the bar after the turn's last)
      cut_in(c, p)   where a stretch that BEGINS with that bar is cut: LEAD before the note, the note placed by the pulse of the 2.5 s AFTER the bar line
      cut_out(c, p)  where a stretch that ENDS before that bar is cut: LEAD before the note, placed by the pulse of the 2.5 s BEFORE the bar line
    Two stretches joined at cut_out and cut_in therefore carry one pulse across the join."""
    mono = x.mean(axis=1).astype(np.float64); M = dict(table=dict(NOV))
    t, base = E.rise_point(mono, NOV['entry'], 0.5, 200.0, 1500.0, 12.0)
    if t is None or abs(t - NOV['entry']) > 0.06: notes.append('November: the strings\' entry was looked for round %.3f s and found at %s: the table is used' % (NOV['entry'], t)); t = NOV['entry']
    M['entry'] = t; M['t0'] = t; M['bar'] = NOV['bar']
    rel, ref = E.fall_point(mono, NOV['release'] - 3.7, NOV['release'], (0.3, 2.3), 3.0)
    if rel is None or abs(rel - NOV['release']) > 0.12: notes.append('November: the release of the last chord was looked for round %.3f s and found at %s: the table is used' % (NOV['release'], rel)); rel = NOV['release']
    M['release'] = rel
    flux = E.fine_flux(mono[:int((rel + 2.0) * SR)]); sp = M['bar'] / 16.0; nb = int((rel - M['t0']) / M['bar']); off = np.zeros(nb + 1); stg = np.zeros(nb + 1)
    for k in range(1, nb + 1):
        o, r = E.pulse_offset(flux, M['t0'] + k * M['bar'], sp); o += sp * math.floor((off[k - 1] - o) / sp + 0.5)          # the same note of the pulse as at the bar before (the nearer one)
        off[k] = o; stg[k] = r
    M['pulse_offset'] = off; M['pulse_strength'] = stg
    def kk(c, p): return min((c - 1) * 18 + (p - 1), nb)
    def bar(c, p): return M['t0'] + kk(c, p) * M['bar'] + off[kk(c, p)]
    def one_sided(c, p, side):
        tb = bar(c, p); o, r = E.pulse_offset(flux, tb, sp, 2.5, side=side); return tb + o                                  # the note nearest the bar line, by the pulse on that side of it
    def cut_in(c, p): return (M['entry'] - 0.012) if kk(c, p) == 0 else one_sided(c, p, +1) - LEAD
    def cut_out(c, p): return one_sided(c, p, -1) - LEAD
    M['bar_time'] = bar; M['cut_in'] = cut_in; M['cut_out'] = cut_out; M['mono'] = mono; M['flux'] = flux; M['bars'] = nb
    return M

def measure_love(y, notes):
    mono = y.mean(axis=1).astype(np.float64); M = {}
    for key in ('first', 'second', 'statement', 'b_chord', 'closing_am', 'last_e'):
        if key in ('b_chord', 'second'): t = E.attack_near(mono, LOVE[key], 80.0, 5000.0)[1]          # these follow a ringing chord: no quiet to rise out of (the steepest rise within 30 ms)
        else: t, base = E.rise_point(mono, LOVE[key], 0.35, 80.0, 5000.0, 6.0)
        if t is None or abs(t - LOVE[key]) > 0.06: notes.append('My Love Language: "%s" was looked for round %.3f s and found at %s: the table is used' % (key, LOVE[key], t)); t = LOVE[key]
        M[key] = t
    M['ring_end'] = LOVE['ring_end']
    # (round 3) where the last cadence's A minor BEGINS to be struck: the chord before it is still ringing (-21 dBFS), so the level of everything rises only 6 dB and late;
    # above 600 Hz, where that ring has next to nothing, the new chord is 6 dB over the floor 9 ms before `closing_am`. The cadence is entered 8 ms before THIS instant.
    a = int((M['closing_am'] - 0.18) * SR); e = E.env_db(mono[a:int((M['closing_am'] + 0.03) * SR)], 600.0, 8000.0, 0.002); k0 = int(0.12 * SR); base = float(np.median(e[:k0 - int(0.01 * SR)])); idx = np.nonzero(e[k0:] > base + 6.0)[0]
    M['closing_foot'] = (a + k0 + int(idx[0])) / SR if len(idx) else M['closing_am'] - 0.010
    if not (0.0 <= M['closing_am'] - M['closing_foot'] <= 0.05): notes.append('My Love Language: the foot of the last cadence\'s first chord was found %.1f ms from its attack: 10 ms before the attack is used' % (1000 * (M['closing_am'] - M['closing_foot']))); M['closing_foot'] = M['closing_am'] - 0.010
    return M

# ------------------------------------------------------------------------------------------------------------------------------------------------ the turn's arithmetic
def plan_units(need_bars, cycles, edit_cost, must_start=None, must_end=None, max_stretch=0.035, slack_bars=0.0, lead=None):
    """Which phrases of which turns, in the order they were played, make a stretch about need_bars long. Every phrase begins on A minor and ends on a
    chord that leads to it, so any later phrase may follow any earlier one. What costs: stretching (1 for each percent; 50 beyond max_stretch) and each
    place where the next phrase is not the one that was played next: edit_cost(phrase, next phrase), 1 for an edit that changes the sound no more than
    the piece does from bar to bar by itself, more for one that does (join_cost below). Of two ways that cost the same, the one that spends more of
    its bars in the later, fuller turns. slack_bars: so many bars too long or too short cost next to nothing (after the fall the last chord takes up
    to a bar of difference by being reiterated for longer or less). lead: a phrase that may be laid in front of a way through that lies wholly in the
    turn after it (after the fall: the eighth turn's last two bars, E and E, before the ninth turn: the dominant held two bars longer, with the basses).
    Returns (list of (cycle, unit), bars, stretch ratio, edits, cost) or None."""
    allu = [(c, u) for c in cycles for u in ('U6', 'U4', 'U8')]; best = None
    fixed = [u for u in (must_start, must_end) if u is not None]; free = [u for u in allu if u not in fixed]
    nb = lambda u: UNITS[u][1] - UNITS[u][0] + 1
    for r in range(0, len(free) + 1):
        for sub in itertools.combinations(free, r):
            seq0 = sorted(set(sub) | set(fixed), key=allu.index)
            if not seq0: continue
            if must_start and seq0[0] != must_start: continue
            if must_end and seq0[-1] != must_end: continue
            for seq in ([seq0] + ([[lead] + seq0] if lead is not None and all(c == lead[0] + 1 for c, _ in seq0) else [])):
                bars = sum(nb(u) for _, u in seq); miss = need_bars - bars; over = math.copysign(max(0.0, abs(miss) - slack_bars), miss); ratio = (bars + over) / float(bars)
                if abs(ratio - 1.0) > 0.25: continue
                follows = lambda a, b: (allu.index(b) == allu.index(a) + 1) if (a in allu and b in allu) else (a == lead and b == (lead[0] + 1, 'U6'))
                edits = [(a, b) for a, b in zip(seq[:-1], seq[1:]) if not follows(a, b)]
                cost = 100.0 * abs(ratio - 1.0) + 0.3 * min(abs(miss), slack_bars) + sum(edit_cost(a, b) for a, b in edits) - 0.001 * sum(c * nb(u) for c, u in seq)
                if abs(ratio - 1.0) > max_stretch: cost += 50.0
                if best is None or cost < best[4] - 1e-9: best = (seq, bars, ratio, edits, cost)
    return best

def join_cost(x, M):
    """How much an edit from the end of one phrase to the start of a later one changes the sound, against what the piece does by itself from one bar to
    the next (measured over the 53 bar lines of the first three turns: the spectrum of the half bar before against the half bar after correlates 0.35
    to 0.92; the loudness steps by up to 2.2 LU; no octave by more than 7.2 dB; the depth of the pulsing changes by up to 4 dB: 5th to 95th percentile,
    lab/v11/music/work/nov_natural.py). 1 for an edit inside those bounds; more for each bound it passes. Returns cost(a, b) and the measurements it made."""
    S = {}; meas = {}; bar = M['bar']
    e = k_energy(x, hop=SR // 100); ce = np.concatenate([[0.0], np.cumsum(e)])
    def spec(t_a, t_b):
        key = (int(t_a) // 60)
        if key not in S: S[key] = logspec(M['mono'][max(0, key * 60 - 2) * SR:(key * 60 + 62) * SR].astype(np.float32), want_flux=False)[0]
        off = max(0, key * 60 - 2); i0, i1 = int((t_a - off) * 100) + 3, int((t_b - off) * 100) - 3; return S[key][i0:i1]
    def feat(c, p, which):
        ta = M['bar_time'](c, p) + (bar / 2 if which == 'out' else 0.0); Sg = spec(ta, ta + bar / 2).astype(np.float64)
        o = np.array([pdb(Sg[:, int(freq_bin(f)):int(freq_bin(2 * f))].sum(axis=1).mean()) for f in (110, 220, 440, 880, 1760, 3520)])
        sp = np.sqrt(Sg[:, int(freq_bin(110)):int(freq_bin(5000))]).mean(axis=0); i0, i1 = int(ta * 100), int((ta + bar / 2) * 100)
        env = pdb(Sg[:, int(freq_bin(200)):int(freq_bin(4000))].sum(axis=1))
        return o, sp - sp.mean(), float(lufs((ce[i1] - ce[i0]) / (i1 - i0))), float(np.percentile(env, 90) - np.percentile(env, 10))
    def cost(a, b):
        key = (a, b)
        if key not in meas:
            (oa, sa, La, aa) = feat(a[0], UNITS[a[1]][1], 'out'); (ob, sb, Lb, ab) = feat(b[0], UNITS[b[1]][0], 'in')
            r = float((sa * sb).sum() / (np.linalg.norm(sa) * np.linalg.norm(sb) + 1e-12)); dL = Lb - La; om = float(np.max(np.abs(ob - oa))); da = ab - aa
            c = 1.0 + max(0.0, (0.5 - r) / 0.15) + max(0.0, (abs(dL) - 2.2) / 1.0) + max(0.0, (om - 7.2) / 2.0) + max(0.0, (abs(da) - 4.0) / 2.0)
            meas[key] = dict(frm='turn %d bar %d' % (a[0], UNITS[a[1]][1]), to='turn %d bar %d' % (b[0], UNITS[b[1]][0]), spectrum_r=round(r, 2), loudness_step_lu=round(dL, 1), largest_octave_step_db=round(om, 1), pulsing_change_db=round(da, 1), cost=round(c, 2))
        return meas[key]['cost']
    return cost, meas

def band_db(seg, lo, hi):
    """The level (dB) of a stretch of audio between lo and hi Hz (the power of its mid signal there, Hann windowed)."""
    m = seg.mean(axis=1).astype(np.float64); n = len(m); wdw = np.hanning(n); X = np.abs(np.fft.rfft(m * wdw)) ** 2; f = np.fft.rfftfreq(n, 1.0 / SR)
    return float(10.0 * np.log10(X[(f >= lo) & (f < hi)].sum() / ((wdw ** 2).sum() * n / 2.0) + 1e-20))

def runs_of(seq):
    """seq, with the phrases that follow one another in the recording gathered into runs: [((c, p_first), (c, p_after_last), [phrases])]."""
    out = []
    for (c, u) in seq:
        p0, p1 = UNITS[u]
        if out and out[-1][1] == (c, p0): out[-1] = (out[-1][0], ((c, p1 + 1) if p1 < 18 else (c + 1, 1)), out[-1][2] + [(c, u)])
        else: out.append(((c, p0), ((c, p1 + 1) if p1 < 18 else (c + 1, 1)), [(c, u)]))
    return out

def assemble(x, M, seq, last_to=None):
    """The phrases of seq laid end to end. Phrases that follow one another in the recording are one uncut stretch of it. Where the next phrase is not the
    one that was played next, the stretch before is cut LEAD before the note that would have begun its next bar, the stretch after LEAD before the note
    that begins it (each note placed by the pulse on its own side: measure_nov), and the two cuts are laid on one another under XF seconds of
    equal-power cross-fade. last_to: the recording time at which the last stretch ends (default: its own closing cut).
    Returns dict(audio, a0: the recording's sample at audio[0], b1: the recording's sample after audio's last, cut: [sample in audio of each stretch's
    opening cut], end_cut: the sample of the closing cut, joins: [dict(at: sample, rec_out, rec_in, frm, to)], runs)."""
    nx = int(XF * SR); h = nx // 2; out = None; cuts = []; joins = []; a0 = None; b1 = None; R_ = runs_of(seq)
    for i, ((c0, p0), (c1, p1), phr) in enumerate(R_):
        t_in = M['cut_in'](c0, p0); t_out = M['cut_out'](c1 if p1 <= 18 else c1, p1) if (last_to is None or i < len(R_) - 1) else last_to
        ia = int(round(t_in * SR)) - h; ib = int(round(t_out * SR)) + (nx - h); seg = x[ia:ib].astype(np.float32); b1 = ib
        if out is None: out = seg; a0 = ia; g = h
        else:
            g = len(out) - (nx - h); out = E.xfade_join(out, seg, nx); pc, pp = R_[i - 1][1]; lc, lu = R_[i - 1][2][-1]
            joins.append(dict(at=g, rec_out=round(M['cut_out'](pc, pp), 4), rec_in=round(t_in, 4), frm='turn %d bar %d' % (lc, UNITS[lu][1]), to='turn %d bar %d' % (c0, p0), a=(lc, lu), b=phr[0]))
        cuts.append(g)
    return dict(audio=out, a0=a0, b1=b1, cut=cuts, end_cut=len(out) - (nx - h), joins=joins, runs=R_)

# ------------------------------------------------------------------------------------------------------------------------------------------------ manners
def smooth01(u): u = np.clip(u, 0.0, 1.0); return u * u * (3.0 - 2.0 * u)

def mannered(a, t0, film, lines, own=(), hit=None, log=None, beats=()):
    """The cue's audio `a` (m, 2), which begins at film time t0, with the film's manners applied:
      under a spoken line of the loudspeaker: the band the horn carries (350 Hz .. 5 kHz) down 10 dB, what lies under and over it down 6 dB (measured on the
        result: 7 to 8.5, the split's skirts), from a quarter of a second before the first word; held 0.4 s past the last word (the horn's echo) and back
        over the next 0.6 s; two lines less than 1.5 s apart are one duck
      at a blow, a body on the floor, a hand closing, a key struck as a blow, RETURN: all bands down 4 dB from 30 ms before for 150 ms, back over 250 ms
        (`own`: film times of the cue's own landings, which are not ducked: the music arrives WITH them)
      at the hit on the gangway (`hit`: film time): the music's own band under 180 Hz is held 12 dB down for 140 ms and comes up over the next 360 ms, so
        that the blow's weight (a thump that falls from 94 to 48 Hz and is gone in a seventh of a second) is heard before the basses bloom.
      (round 3) `beats`: [(film time, what, low)]: instants of the picture that the sheet names but makes no sound for yet (her kick, her landing, her body
        on the grating in the ending as it is being re-made): the same 4 dB dip as at a blow; where `low` is true the band under 180 Hz is held as at the hit."""
    m = len(a); t1 = t0 + m / SR; D = DUCK; jobs = []
    vl = []                                                                 # (round 2: lines less than voice_gap apart are ONE duck: the music does not come up between two sentences of one announcement)
    for L in sorted([L for L in lines if L['b'] + D['voice_hold'] + D['voice_post'] > t0 and L['a'] - D['voice_pre'] - 0.25 < t1], key=lambda L: L['a']):
        if vl and L['a'] - vl[-1]['b'] < D['voice_gap']: vl[-1] = dict(vl[-1], b=max(vl[-1]['b'], L['b']), file=vl[-1]['file'] + ' + ' + L['file'])
        else: vl.append(dict(L))
    im = [e for e in film.events if e.get('type') in IMPACTS and t0 + 0.05 < e['t'] < t1 - 0.05 and not any(abs(e['t'] - o) < 0.06 for o in own)
          and not (e.get('type') == 'thud' and e.get('kind') not in ('floor', 'catch')) and not e.get('memory')]            # (a memory's own sounds are a few frames of another room: the music does not make way for them)
    beats = [b_ for b_ in beats if t0 + 0.05 < b_[0] < t1 - 0.05 and not any(abs(b_[0] - o) < 0.06 for o in own) and not any(abs(b_[0] - e['t']) < 0.02 for e in im)]
    if not vl and not im and hit is None and not beats: return a
    tt = t0 + np.arange(m) / SR; amt = np.zeros(m)
    for L in vl:
        amt = np.maximum(amt, smooth01((tt - (L['a'] - D['voice_pre'] - 0.25)) / 0.25) * (1.0 - smooth01((tt - (L['b'] + D['voice_hold'])) / D['voice_post'])))      # held 0.4 s past the last word: the horn's own echo
        if log is not None: log.append(dict(under='the loudspeaker: ' + L['file'], frm=round(L['a'] - D['voice_pre'], 3), to=round(L['b'] + D['voice_hold'] + D['voice_post'], 3), words=[L['a'], L['b']], db_350_5000=D['voice_mid_db'], db_rest=D['voice_side_db']))
    dip = np.zeros(m)
    for e in im:
        te = float(e['t']); w = smooth01((tt - (te - D['impact_pre'] - 0.03)) / 0.03) * (1.0 - smooth01((tt - (te + D['impact_hold'])) / D['impact_rel'])); dip = np.maximum(dip, w)
        if log is not None: log.append(dict(under='%s%s' % (e['type'], (' (' + str(e.get('kind')) + ')') if e.get('kind') else ''), at=round(te, 3), db_all_bands=D['impact_db'], frm=round(te - D['impact_pre'], 3), to=round(te + D['impact_hold'] + D['impact_rel'], 3)))
    lowh = np.zeros(m)
    for (te, what, low) in beats:
        w = smooth01((tt - (te - D['impact_pre'] - 0.03)) / 0.03) * (1.0 - smooth01((tt - (te + D['impact_hold'])) / D['impact_rel'])); dip = np.maximum(dip, w)
        if low: lowh = np.maximum(lowh, smooth01((tt - (te - 0.02)) / 0.02) * (1.0 - smooth01((tt - (te + D['hit_hold'])) / D['hit_rel'])))
        if log is not None: log.append(dict(under=what, at=round(te, 3), db_all_bands=D['impact_db'], frm=round(te - D['impact_pre'], 3), to=round(te + D['impact_hold'] + D['impact_rel'], 3), no_sound_yet=True, **(dict(low_db=D['hit_low_db'], low_hz=D['hit_low_hz']) if low else {})))
    gi = 1.0 - (1.0 - db(D['impact_db'])) * dip
    g_mid = (1.0 - (1.0 - db(D['voice_mid_db'])) * amt) * gi; g_side = (1.0 - (1.0 - db(D['voice_side_db'])) * amt) * gi; g_low = g_side * (1.0 - (1.0 - db(D['hit_low_db'])) * lowh)
    if hit is not None and t0 < hit < t1:
        h = smooth01((tt - (hit - 0.02)) / 0.02) * (1.0 - smooth01((tt - (hit + D['hit_hold'])) / D['hit_rel'])); g_low = g_low * (1.0 - (1.0 - db(D['hit_low_db'])) * h)
        if log is not None: log.append(dict(under='the hit: the music\'s own band under %d Hz' % D['hit_low_hz'], at=round(hit, 3), db=D['hit_low_db'], frm=round(hit - 0.02, 3), to=round(hit + D['hit_hold'] + D['hit_rel'], 3)))
    # only the stretch that is touched goes through the band split (the rest is left bit for bit)
    touched = np.nonzero((np.abs(g_mid - 1.0) > 1e-6) | (np.abs(g_low - 1.0) > 1e-6))[0]
    if not len(touched): return a
    i0 = max(0, int(touched[0]) - SR // 2); i1 = min(m, int(touched[-1]) + SR // 2); out = a.copy()
    out[i0:i1] = E.band_gains(a[i0:i1], [D['hit_low_hz'], D['voice_band'][0], D['voice_band'][1]], [g_low[i0:i1], g_side[i0:i1], g_mid[i0:i1], g_side[i0:i1]])
    return out

def lay(Mx, a, t0):
    """Add the audio a (m, 2) into the film-length track at film time t0. Returns (first sample, last sample + 1) written."""
    i = int(round(t0 * SR)); k0 = max(0, -i); i0 = max(i, 0); m = min(len(a) - k0, len(Mx) - i0)
    if m <= 0: return (i0, i0)
    Mx[i0:i0 + m] += a[k0:k0 + m]
    return (i0, i0 + m)

def fade(a, n_in=0, n_out=0):
    a = a.copy()
    if n_in > 0: n = min(n_in, len(a)); a[:n] *= E.cos_in(n)[:, None].astype(np.float32)
    if n_out > 0: n = min(n_out, len(a)); a[-n:] *= E.cos_in(n)[::-1][:, None].astype(np.float32)
    return a

def loud(a):
    return round(float(integrated(k_energy(a))), 1) if len(a) > SR else None

# ------------------------------------------------------------------------------------------------------------------------------------------------ round 2: stretches cut to the picture
def nov_plan(M, c, p0, T):
    """ONE uncut stretch of November from the note that begins bar p0 of turn c, to be T seconds long from its opening cut to its closing cut. The closing
    cut is at a bar line when a whole number of bars is within 1.5 % of T (the stretcher takes up the difference); otherwise at the note of the pulse
    (eight a second) nearest to T: the last bar is cut short, and what the stretcher takes up is less than half a note. No audio yet: where it would
    be cut in the recording, by how much it would be stretched, how it is cut, the last bar it plays and that bar's chord."""
    bar = M['bar']; sp = bar / 16.0; t_in = M['cut_in'](c, p0); k0 = (c - 1) * 18 + (p0 - 1); n = int(round(T / bar)); how = None; t_out = None; whole = False
    if n >= 1 and k0 + n <= M['bars']:
        kk = k0 + n; t_o = M['cut_out'](kk // 18 + 1, kk % 18 + 1)
        if abs(T / (t_o - t_in) - 1.0) <= 0.015: t_out = t_o; how = 'at a bar line: %d whole bars' % n; whole = True      # (1.5 %: beyond that a last bar cut short at a note costs less than the stretch would)
    if t_out is None:
        tc = t_in + LEAD + T; o, r = E.pulse_offset(M['flux'], tc, sp, 2.5, side=-1); t_out = tc + o - LEAD; nn = int(round((t_out - t_in) / sp))
        how = 'at a note of the pulse: %d bars and %d of the next bar\'s 16 notes' % (nn // 16, nn % 16)
    kl = k0 + max(1, int(math.ceil((t_out - t_in) / bar - 0.02))) - 1
    return dict(c=c, p0=p0, T=T, rec=[t_in, t_out], ratio=T / (t_out - t_in), how=how, whole=whole, last=(kl // 18 + 1, kl % 18 + 1), last_k=kl, chord=CHORD[kl % 18 + 1], dominant=(kl % 18 + 1) in DOMINANT)

def pick_run(M, T, turns, starts, k_max):
    """Which stretch for T seconds. Of the turns and phrase starts allowed: first one whose closing cut falls in a bar that leads to A minor (E, E7, the
    diminished chord), then one cut at a bar line, then one inside the stretch limit, then the later (fuller) turn, then the least stretch; of equals, the
    first of `starts`. k_max: the last bar the stretch may play (counted from the strings' entry, from 0)."""
    best = None
    for c in turns:
        for p0 in starts:
            if (c - 1) * 18 + (p0 - 1) + T / M['bar'] > k_max + 1.05: continue
            r = nov_plan(M, c, p0, T)
            if r['last_k'] > k_max: continue
            key = (r['dominant'], r['whole'], abs(r['ratio'] - 1.0) <= 0.035, c, -int(round(100 * abs(r['ratio'] - 1.0))))           # (stretch by whole percents: a tenth of a percent does not choose the phrase)
            if best is None or key > best[0]: best = (key, r)
    return best[1] if best else None

def nov_run(x, M, r, post=0.0):
    """The audio of a planned stretch: half a cross-fade before its opening cut, the stretch itself made exactly T long (waveform-similarity overlap-add,
    as the build is; no change of pitch), and `post` seconds of what the recording plays next (the tail it dies away on). (audio, samples of the stretch, info)."""
    nx = int(XF * SR); h = nx // 2; i0 = int(round(r['rec'][0] * SR)); i1 = int(round(r['rec'][1] * SR)); want = int(round(r['T'] * SR)); npost = int(round(post * SR))
    c0 = i0 - SR // 2; src = x[c0:i1 + SR + npost].astype(np.float32); st, info = E.wsola(src, i0 - c0, i1 - c0, want); e = info.pop('end')
    return np.concatenate([x[i0 - h:i0].astype(np.float32), st, src[e:e + npost]]), want, info      # (round 3) the tail is what the recording plays AFTER THE STRETCH'S OWN END (mu_edit.wsola: within a millisecond of i1, never i1 itself: round 2 butted x[i1:] against it and the waveform stepped)

def die_away(n, first_db=-6.0, per_s=80.0):
    """A gain curve of n samples for sound that is left on a tail: down `first_db` over the first 30 ms (a join's own length), then on down at `per_s` dB a
    second, its last 30 ms eased to nothing. (An orchestra that is cut dead in 30 ms is heard as a drop-out; one that dies in half a second, as playing.)"""
    t = np.arange(n) / float(SR); d = np.where(t < XF, first_db * smooth01(t / XF), first_db - per_s * (t - XF)); g = db(d); m = min(n, int(XF * SR))
    if m > 0: g[-m:] *= E.cos_in(m)[::-1]
    return g.astype(np.float32)

def last_part(x, M, need2, ecost, notes, bars_only=False):
    """The piece's own end, from an opening cut to the release of its last chord need2 seconds later, and its ring (the last 0.7 s of it faded to nothing).
      bars_only False (the fall of the first ending): cut in on a phrase's first bar (A minor) with the basses; the last phrase whole, more of the turns
        with basses before it when need2 is longer than it (and, for the lengths between, the eighth turn's last two bars first);
      bars_only True: cut in on the bar line that leaves the whole number of bars (2 to 8) nearest to need2 before the release.
    What is left over is taken by the last chord (E, reiterated eight times a second for its two bars), made longer or shorter by whole notes of its pulse,
    2 s at most; what whole notes cannot take, by a stretch of the bars before the chord; a frame or less is left to the release.
    Returns dict(final: the audio from half a cross-fade before the opening cut, t_pulse, t_chord, hold_edit, stretch2, rest, info2, A2, seq2, first)."""
    bar = M['bar']; nx = int(XF * SR); h = nx // 2; BT = M['bar_time']; rel = M['release']; on17 = BT(9, 17); sp = bar / 16.0
    if not bars_only:
        n_extra = (need2 - (rel - M['cut_in'](9, 11))) / bar                 # bars wanted before turn 9's last phrase
        if n_extra <= -1.1:
            bars_only = True; notes.append('the fall cue is %.1f s before the white: shorter than the piece\'s last phrase (16.3 s) by more than its last chord can give. The orchestra comes in on a later bar of that phrase, not on its first (A minor)' % need2)
    if bars_only:
        cand = sorted({int(np.clip(v, 2, 8)) for v in (math.floor(need2 / bar), math.ceil(need2 / bar))}, key=lambda v: abs(need2 - (rel - M['cut_in'](9, 19 - v)))); b0 = 19 - cand[0]
        t_in = M['cut_in'](9, b0); ia = int(round(t_in * SR)) - h; fin = x[ia:int(round(NOV['tail_end'] * SR))].astype(np.float32); seq2 = None
        A2 = dict(cut=[h], joins=[], runs=[((9, b0), (10, 1), [])])
    else:
        p2 = plan_units(n_extra + 8, (4, 5, 6, 7, 8, 9), ecost, must_end=(9, 'U8'), slack_bars=1.0, lead=(8, 'E2')) if n_extra >= 0.5 else None
        seq2 = p2[0] if p2 is not None else [(9, 'U8')]
        A2 = assemble(x, M, seq2, last_to=NOV['tail_end']); fin = A2['audio']
    t_last = M['cut_in'](*A2['runs'][-1][0])
    g17 = max(A2['cut'][-1], A2['cut'][-1] + int(round((on17 - LEAD - t_last) * SR)))            # LEAD before the held chord's first note: to there the bars pulse
    i_rel = A2['cut'][-1] + int(round((rel - t_last) * SR))                                      # the release, in fin
    t_pulse = (g17 - A2['cut'][0]) / SR; t_chord = (i_rel - g17) / SR; delta = need2 - (t_pulse + t_chord); hold_edit = 0.0; stretch2 = 1.0; info2 = dict(splices=0, ratio=1.0)
    puls = fin[:g17]; rest = delta; k = 0; g_ch = g17; hold_at = None
    if abs(delta) > 0.042:                                                   # more than a frame left over: the last chord (E, reiterated eight times a second for its two bars) is made longer or
        k = int(round(float(np.clip(delta, -2.0, 2.0)) / sp)); hold_edit = k * sp; rest = delta - hold_edit       # shorter by whole notes of its pulse: a cut from one note of that chord to another
        if abs(rest) > 0.07 and t_pulse >= 1.0: stretch2 = (t_pulse + rest) / t_pulse; rest = 0.0        # (what whole notes cannot take, when the 2 s are used up: a stretch of the bars before the chord. Up to half a
                                                                                                         #  note, 62 ms, is left to the release, which is no attack: round 1 stretched for anything over a frame)
    if abs(stretch2 - 1.0) > 0.035: notes.append('the fall to the white needs the pulsing bars stretched by %+.1f %%: more than a few percent. Laid so; the film should be looked at' % (100 * (stretch2 - 1)))
    if abs(stretch2 - 1.0) > 1e-5:
        g0 = A2['cut'][0]; st2, info2 = E.wsola(fin[:g17 + SR], g0, g17, int(round((g17 - g0) * stretch2))); g_ch = info2.pop('end'); puls = np.concatenate([puls[:g0], st2])
    chord = fin[g_ch:].copy()                                                # (round 3) the chord is taken from where the stretch before it ENDED in the recording (within a millisecond of the planned place)
    if k != 0:
        a_pt = int(round(4 * sp * SR)); d = int(round(abs(hold_edit) * SR)); hold_at = t_pulse * stretch2 + a_pt / float(SR)       # (the chord's audio begins LEAD before its first note: so does every cut in it)
        chord = E.xfade_join(chord[:a_pt + (nx - h)], chord[a_pt + d - h:], nx) if hold_edit < 0 else E.xfade_join(chord[:a_pt + d + (nx - h)], chord[a_pt - h:], nx)
        notes.append('the last chord (E) is reiterated for %.2f s %s than it was played: %d notes of its pulse %s, half a second into it (a %d ms cross-fade, cut where the joins are cut)' % (abs(hold_edit), 'longer' if k > 0 else 'less', abs(k), 'played twice' if k > 0 else 'left out', round(1000 * XF)))
    nf = min(len(chord), int(NOV['ring_fade'] * SR)); chord[-nf:] *= E.cos_in(nf)[::-1][:, None].astype(np.float32)          # the ring's last 0.7 s, from -70 dBFS, to nothing
    return dict(final=np.concatenate([puls, chord]) * np.float32(db(GAIN['fall'])), t_pulse=t_pulse, t_chord=t_chord, hold_edit=hold_edit, stretch2=stretch2, rest=rest, info2=info2, A2=A2, seq2=seq2, first=A2['runs'][0][0], on17=on17, rel=rel, hold_at=hold_at)

def fall_cue(film):
    """Where the whole orchestra comes in: (film s, what it is, 'hit' | 'step' | 'wind' | 'shove').
    The first ending: the hit, the `shove` that carries `hit` (src/film/cues.js sets it only when two palms land with it). A `shove` WITHOUT `hit` is
    never taken while anything else marks the fall: in the ending as it is being re-made it is her kick, two seconds after he has gone.
    The new ending: his step back, by the scene's own cue, which may not lie after the first `wind` span begins; else that span's start.
      `off`   HIS WEIGHT IS PAST THE EDGE: the fall and its wind begin (the default). (Round 2 called this "his foot is off the deck". It is not: in
              lab/v11/fix/end3 `off` is his own clock at 0.86, frame 612 of the scene, and the wind begins on the same instant; his back foot is off the
              deck at his clock 0.50, frame 603, nine frames earlier, and the scene has no cue for that: the picture checker's finding 1 of round 2.)
      `step`  his foot BEGINS to leave the deck (frame 590, where nothing is yet seen to move): --fall-on step
      a cue for his back foot leaving the deck (`foot-off`), if end3's builder adds one: --fall-on foot"""
    hit = [e for e in film.ev('shove', 'fall') if e.get('hit')] or [e for e in film.ev('shove') if e.get('hit') and not e.get('memory')]
    wind = [s_ for s_ in film.sp('wind') if not s_.get('memory')]; t_w = float(wind[0]['a']) if wind else None
    if hit and t_w is not None and float(hit[0]['t']) > t_w + 0.5:           # (a blow that lands after he is already falling is not what makes him fall: whatever it carries)
        say('E: the sheet\'s `shove` with `hit` (%.3f s) lies %.2f s AFTER the fall has begun (the first `wind` span, %.3f s): it is not the blow that makes him fall and is NOT taken' % (hit[0]['t'], hit[0]['t'] - t_w, t_w)); hit = []
    if hit: return float(hit[0]['t']), 'the hit (cue `shove` with `hit`: two palms on its chest, in `fall`)', 'hit'
    other = [e for e in film.ev('shove') if not e.get('memory') and not e.get('hit')]
    if other: say('E: the sheet has a `shove` at %.3f s that is not the two-palm hit (it carries no `hit`): NOT taken for the fall (in the ending as it is being re-made it is her kick)' % other[0]['t'])
    order = [(('off', 'step-off', 'stepoff', 'letgo', 'let_go'), 'his weight is past the edge: the fall and its wind begin'), (('step', 'stepback', 'step_back', 'step-back', 'backstep'), 'his foot begins to leave the deck')]
    if OPT['fall_on'] == 'step': order = order[::-1]
    if OPT['fall_on'] == 'foot':
        foot = (('foot-off', 'footoff', 'foot_off', 'back-foot-off', 'foot-off-deck'), 'his back foot is off the deck')
        if film.moment(foot[0], 'fall') is None: say('E: --fall-on foot: the sheet has no cue for his back foot leaving the deck (a cue of the scene `fall` named `foot-off`: its builder has to add one; today the scene cues `step`, his foot begins to leave the deck, and `off`, his weight is past the edge): `off` is taken')
        order = [foot] + order
    for names, what in order:
        m = film.moment(names, 'fall')
        if m is not None and t_w is not None and t_w - m[0] > 3.0:          # (round 3) his step and the fall are a second apart: whatever lies more than 3 s before the wind is not his step
            say('E: the sheet\'s `%s` of the scene `fall` (%.3f s) lies %.1f s before the fall\'s own wind begins (%.3f s): not his step back, NOT taken' % (names[0], m[0], t_w - m[0], t_w)); continue
        if m is not None and (t_w is None or m[0] <= t_w + 1.0 / film.fps + 1e-6): return m[0], 'his step back: %s (%s)' % (what, m[1]), 'step'
    if t_w is not None: return t_w, 'his step back: the fall begins (the start of the first `wind` span: his weight is past the edge)', 'wind'
    if other: say('E: nothing but that `shove` marks the fall (no step, no `wind` span): the basses are put on it. LOOK AT THE FILM THERE'); return float(other[0]['t']), 'a `shove` without `hit` (nothing else marks the fall)', 'shove'
    raise Skip('no hit, no step back and no wind in the cue sheet: nothing to put the basses on')

def reach_point(film, after, before):
    """THE TWO HANDS: (film s, what) or None. The cut to the close-up of the two hands (a shot named `end_hands`); else the scene's cue `reach` (her arm
    at full stretch); else her body coming down on the grating. It must lie more than 1.5 s after the fall cue and before the next fixed point."""
    sh = film.shot(('end_hands', 'end_twohands', 'end_two_hands'), after)
    if sh is not None and after + 1.5 < float(sh['a']) < before - 1.5: return float(sh['a']), 'the cut to the two hands (the shot `%s` begins)' % sh['name']
    for names, what in ((('reach', 'her-reach'), 'her arm is at full stretch'), (('her-body-on-grating', 'her-body', 'body'), 'her body comes down on the grating')):
        m = film.moment(names, 'fall')
        if m is not None and after + 1.5 < m[0] < before - 1.5: return m[0], '%s (%s)' % (what, m[1])
    return None

def embrace_memory(film):
    """The last memory, if it is the embrace: the longest of them and 2 s or more (the first ending's five flashes are 0.7 s each: none of them is)."""
    ms = film.memories()
    if not ms: return None
    m = ms[-1]; ln = float(m['b']) - float(m['a']); named = any(k in str(m.get('memory', '')).lower() for k in ('hug', 'embrace'))
    return m if ((ln >= 2.0 and all(ln >= float(q['b']) - float(q['a']) - 1e-6 for q in ms)) or (named and ln >= 1.5)) else None

def first_touch(film):
    """His hand on her in the corridor: (event or None, the embrace's instant or None). `pat` kind hand is the scene's cue `touch` (the first contact);
    `embrace` (the instant she gives) is a cue the re-made corridor adds; src/film/cues.js passes it only as a note today."""
    pat = film.first('pat', 'block', kind='hand') or film.first('touch', 'block') or film.first('hug', 'block')
    if pat is None:
        cand = [e for e in film.ev('pat') if e.get('scene') == 'block' and not e.get('memory')]; pat = cand[0] if cand else None
    return pat, film.moment(('embrace',), 'block')

# ------------------------------------------------------------------------------------------------------------------------------------------------ the cues
def cue_night(film, R, lines):
    """A. November's solo over the opening flight, while the lens is in the open air. The solo is laid so that it is GONE as the lens goes inside: the end of
    its first arch (E; F and C; the E back for a second: 11.75 s into the recording, a 0.35 s fade on held notes) is put on that instant. If the flight is
    shorter than that, the recording's beginning is left out instead (up to 4 s of it: its first two seconds are a swell from nothing, under -45 dBFS)
    and the solo is entered inside its first note on a fade of a second; if longer, the solo begins that much after the first frame, or runs on to its
    one true breath (21.3 s). A flight under 7.75 s has the first E alone; under 3 s, nothing. (Round 1 nailed the recording's 0 to the film's 0 and
    looked for a span named `ext`: the opening as it is being re-made is one flight of 10 s with neither `ext` nor `intake`, and the solo ran 1.75 s into the cell.)"""
    x, M = R['nov']; it = [e for e in film.ev('intake') if not e.get('memory')]; inside = [s_ for s_ in film.spans if s_.get('type') in ('cell', 'corridor') and not s_.get('memory')]
    cell = film.scene('cell'); land = film.first('land', 'cell')
    if it and (not inside or float(it[0]['t']) <= float(inside[0]['a']) + 0.5): t_in = float(it[0]['t']) + 0.5 * float(it[0].get('dur') or 2.0 / film.fps); lim = 'the lens is half way in between the blades of the intake (cue `intake`, the middle of its passage)'
    elif inside: t_in = float(inside[0]['a']); lim = 'the lens is inside (the first `%s` span begins)' % inside[0]['type']
    elif cell: t_in = float(cell['a']); lim = 'the cell scene begins'
    elif land: t_in = float(land['t']) - 2.0; lim = '2 s before the fly\'s first landing'
    else: raise Skip('no intake, no cell and no fly that lands: no end for the flight')
    ends = [e for e in tuple(NOV['gaps']) + (NOV['solo_fade'][1],) if t_in - e >= -4.0]
    if ends: e = ends[-1]; t0 = t_in - e; rec_a = max(0.0, -t0); rec_b = e; fo = 0.35; how = 'the end of its first arch (E, F and C, the E again)' if e == NOV['gaps'][0] else ('its one breath' if e == NOV['gaps'][1] else 'its own end')
    elif t_in >= 3.0: t0 = 0.0; rec_a = 0.0; rec_b = t_in; fo = 0.8; how = 'a fade on its first E (the flight is shorter than its first arch)'
    else: raise Skip('the flight is %.1f s: shorter than one note of the solo' % t_in)
    fi = 1.0 if rec_a > NOV['first'] - 0.1 else 0.0; ia, ib = int(round(rec_a * SR)), int(round(rec_b * SR)); a = x[ia:ib].astype(np.float32).copy(); n = len(a)
    a *= db(E.curve([(-rec_a, GAIN['night_first']), (6.0 - rec_a, GAIN['night_first']), (7.6 - rec_a, GAIN['night_out'])], n))[:, None].astype(np.float32)       # its first E, which is under the wind, a little up; from the F as it was
    a = fade(a, int(fi * SR), int(fo * SR)); log = []; f0 = max(0.0, t0)
    a = mannered(a, f0, film, lines, log=log)
    if fi: say('A: the flight is %.2f s to the instant the lens is inside: the solo is entered %.2f s into the recording (inside its first note, on a fade of 1 s) so that its first arch ends there' % (t_in, rec_a))
    return dict(id='A', name='night', recording='01', audio=a, t0=f0, what='November, the solo violin (harmonics: E7, then F7 and C7, the E again): %s to %s' % (mmss(rec_a, 2), mmss(rec_b, 2)),
                segments=[dict(rec=[round(rec_a, 3), round(rec_b, 3)], film=[round(f0, 3), round(f0 + (rec_b - rec_a), 3)], gain_db=[GAIN['night_first'], GAIN['night_out']], note='%+.1f dB for its first E, easing to %+.1f dB by the F' % (GAIN['night_first'], GAIN['night_out']))],
                landings=[dict(what='the solo is gone (%s: the last %.2f s a fade on held notes; there is no gap in its level there) as %s' % (how, fo, lim), cue=round(t_in, 3), music=round(f0 + (rec_b - rec_a), 3), ms=round(1000 * (f0 + (rec_b - rec_a) - t_in), 1), to_the_frame=False)],
                ducks=log, fades=dict(in_s=fi, out_s=fo), flight_end=round(t_in, 3),
                why='A place before a person: one thin high line over the rain and the machine city, the sound the film will end on. It belongs to the open night and is gone as the lens goes inside: inside, the wings are alone, and the music has not found him yet.')

def cue_them(film, R, lines):
    """B. My Love Language in the corridor. Its statement (the strongest attack of its first minute, after its own breath) lands on his hand laid on her
    shoulder: the FIRST CONTACT (cue `pat` kind hand, the scene's `touch`). When the re-made corridor also cues `embrace` (the instant she gives), the
    statement stays on the first contact, a discrete instant of the picture that the first check found on its frame; `--them-on embrace` moves it. It
    comes in 12.4 s before, on the second chord of its introduction (a struck A minor), and never before the picture is in the corridor.
    (Its first ten seconds are not used: they would lie under his cell, and the tune is not his alone.)"""
    y, M = R['love']; pat, emb = first_touch(film)
    if emb is not None and (OPT['them_on'] == 'embrace' or pat is None): t_pat = emb[0]; on = 'the embrace: the instant she gives (%s)' % emb[1]
    else:
        film.need('a hand laid on a shoulder (pat, kind hand) or an embrace in the scene `block`', pat); t_pat = float(pat['t'])
        on = 'his hand laid on her shoulder: the first contact (cue `%s`%s in `block`)' % (pat['type'], (' kind ' + str(pat.get('kind'))) if pat.get('kind') else '')
        if emb is not None: say('B: the corridor also cues the embrace (the instant she gives) at %.3f s, %.2f s after the first contact: the statement is on the first contact; --them-on embrace moves it' % (emb[0], emb[0] - t_pat))
    blk = film.sp('corridor', 'block'); t_out = float(blk[-1]['b']) if blk else t_pat + 8.85; t_blk = float(blk[0]['a']) if blk else None
    pre = 0.06; rec_in = M['second'] - pre; t_start = t_pat - (M['statement'] - rec_in); fin = int(0.05 * SR); how = 'on its second chord (A minor)'
    if t_blk is not None and t_start + pre < t_blk - 0.021:                 # the chord would be struck before the picture is in the corridor: it comes in with the corridor instead, faded in
        rec_in = M['statement'] - (t_pat - t_blk); t_start = t_blk; fin = int(1.2 * SR); how = 'faded in over 1.2 s with the corridor (its second chord would have fallen %.2f s before the cut)' % (t_blk - (t_pat - (M['statement'] - M['second'])))
    if rec_in < 0: t_start -= rec_in; rec_in = 0.0
    rec_out = M['statement'] + (t_out - t_pat); a = y[int(round(rec_in * SR)):int(round(rec_out * SR))].astype(np.float32).copy()
    a *= np.float32(db(GAIN['them'])); a = fade(a, fin, int(2.0 * SR)); log = []
    a = mannered(a, t_start, film, lines, own=(t_pat,), log=log)
    t_chord = t_pat - (M['statement'] - M['second'])
    return dict(id='B', name='them', recording='05', audio=a, t0=t_start, what='My Love Language from %s to %s: in %s, its breath, its statement' % (mmss(rec_in, 2), mmss(rec_out, 2), how),
                segments=[dict(rec=[round(rec_in, 3), round(rec_out, 3)], film=[round(t_start, 3), round(t_out, 3)], gain_db=GAIN['them'])],
                landings=[dict(what='the statement\'s attack on %s' % on, cue=round(t_pat, 4), music=round(t_pat, 4), ms=0.0, to_the_frame=True, by='construction'),
                          dict(what='its first chord against the cut to the corridor (where the recording\'s own proportions put it: not a landing)', cue=t_blk, music=round(max(t_chord, t_start), 3), ms=(round(1000 * (max(t_chord, t_start) - t_blk), 1) if t_blk is not None else None), to_the_frame=False)],
                ducks=log, fades=dict(in_s=fin / SR, out_s=2.0, out_ends='the cut to the hall (the end of the corridor span of `block`)'), touch=round(t_pat, 4),
                why='The four are friends before they are candidates. The tune comes in with them, not with him, and says its name when he holds her: the film\'s only warmth, so that the hall can take it away.')

def cue_wink(film, R, lines):
    """C. The statement again, on the wink: one frame after the cue `wink`, which is the frame BEFORE the eye begins to shut (round 1 laid it on the cue: the
    pluck led the picture by one to two frames); it fades on its own B chord."""
    y, M = R['love']; w = film.need('a wink in the scene `ten`', film.first('wink', 'ten')); t_w = float(w['t']) + WINK_LAG / film.fps
    pre = 0.08; rec_in = M['statement'] - pre; rec_out = M['b_chord'] + 2.2
    a = y[int(round(rec_in * SR)):int(round(rec_out * SR))].astype(np.float32).copy(); a *= np.float32(db(GAIN['wink'])); a = fade(a, int(0.06 * SR), int(2.2 * SR)); log = []
    a = mannered(a, t_w - pre, film, lines, own=(t_w,), log=log)
    return dict(id='C', name='wink', recording='05', audio=a, t0=t_w - pre, what='My Love Language, the statement again: %s to %s' % (mmss(rec_in, 2), mmss(rec_out, 2)),
                segments=[dict(rec=[round(rec_in, 3), round(rec_out, 3)], film=[round(t_w - pre, 3), round(t_w - pre + (rec_out - rec_in), 3)], gain_db=GAIN['wink'])],
                landings=[dict(what='the statement\'s attack on the eye as it begins to shut (%d frame after the cue `wink` in `ten`, which is the frame before)' % WINK_LAG, cue=round(t_w, 4), music=round(t_w, 4), ms=0.0, to_the_frame=True)],
                ducks=log, fades=dict(in_s=0.06, out_s=2.2, out_from='its own B chord'),
                why='The same eight seconds as in the corridor, so that it is theirs. A guest in the hall: under the rain and the typing, and gone before anything is asked of it.')

def cue_after(film, R, lines):
    """D. The whole solo of November after he shuts the files. Its long phrase (the instant its line is F) is put on the cut to the three panels if that leaves
    its first note within 0.8 to 4 s of the blow on the key; else the first note comes 1.5 s after the blow, and the run says so."""
    x, M = R['nov']; kb = film.need('the blow on the key that shuts the files (keyblow)', film.first('keyblow', 'g11') or film.first('keyblow')); t_kb = float(kb['t'])
    if kb.get('scene') != 'g11': say('D: the blow on the key was not found in the scene `g11` (the files): the first `keyblow` of the sheet is taken, in `%s` at %.3f s' % (kb.get('scene'), t_kb))
    pan = film.scene('ch_pL'); t0 = None; how = ''
    if pan is not None:
        t0 = float(pan['a']) - NOV['panels']
        if not (t_kb + 0.8 <= t0 + NOV['first'] <= t_kb + 4.0):
            say('D: the long phrase is NOT on the three panels: that would put the solo\'s first note %.2f s after the blow on the key (0.8 to 4.0 s are wanted). The first note is laid 1.5 s after the blow and the phrase falls where it falls (%.2f s %s the cut to the panels)' % (
                t0 + NOV['first'] - t_kb, abs(t_kb + 1.5 - NOV['first'] + NOV['panels'] - float(pan['a'])), 'after' if t_kb + 1.5 - NOV['first'] + NOV['panels'] > float(pan['a']) else 'before')); t0 = None
        else: how = 'the long phrase (F, C, B, C, D, E) begins on the three panels (scene `ch_pL`)'
    else: say('D: no scene `ch_pL` (the three panels) in the sheet: the solo\'s first note is laid 1.5 s after the blow on the key')
    if t0 is None: t0 = t_kb + 1.5 - NOV['first']; how = 'the first note 1.5 s after the blow on the key (the panels would have put it too early or too late)'
    rec_out = NOV['solo_fade'][1]; lim = None
    for e in film.ev('voice'):
        if e['t'] > t_kb and (str(e.get('file', '')).startswith('tone_hall') or e.get('follows') == 'time'): lim = float(e['t']) - 0.5; break
    if lim is not None and t0 + rec_out > lim: rec_out = max(NOV['first'] + 2.0, lim - t0)
    n = int(rec_out * SR); a = x[:n].astype(np.float32).copy()
    a *= db(E.curve([(0.0, GAIN['solo_first']), (6.0, GAIN['solo_first']), (8.5, GAIN['solo'])], n))[:, None].astype(np.float32)      # its first note, which comes out of nothing under a loud hall, is lifted to be heard to begin
    a = fade(a, 0, int(0.5 * SR)); log = []
    a = mannered(a, t0, film, lines, log=log)
    L = [dict(what='the first sound after the blow on the key (cue `keyblow`)', cue=round(t_kb, 3), music=round(t0 + NOV['first'], 3), ms=round(1000 * (t0 + NOV['first'] - t_kb), 1), to_the_frame=False)]
    if pan is not None: L.append(dict(what='the long phrase (its line is F) on the cut to the three panels (scene `ch_pL`): a slide of a bowed harmonic, not an attack', cue=round(float(pan['a']), 3), music=round(t0 + NOV['panels'], 3), ms=round(1000 * (t0 + NOV['panels'] - float(pan['a'])), 1), to_the_frame=False))
    return dict(id='D', name='after', recording='01', audio=a, t0=t0, what='November, the whole solo: 0:00 to %s. %s' % (mmss(rec_out, 2), how),
                segments=[dict(rec=[0.0, round(rec_out, 3)], film=[round(t0, 3), round(t0 + rec_out, 3)], gain_db=[GAIN['solo_first'], GAIN['solo']], note='%+.1f dB for its first note (to 6 s), easing to %+.0f dB by 8.5 s' % (GAIN['solo_first'], GAIN['solo']))], landings=L, ducks=log, fades=dict(out_s=0.5),
                why='The first music for two minutes, and it is one line with nothing under it: what is left in his head when the file is shut. It asks (E to F and back, three times) and stops without an answer as the three begin to write.')

def cue_hands(film, R, lines):
    """H (round 3; ONLY WITH --hands tune: a version for an ear, the picture checker's finding 3 of round 2). The two hands in the hall, his closing over
    hers, before his own words. By the plan's own grammar the tune is theirs (his arm round her, the wink), and round 2 left this scene silent for a
    reason that did not hold; silence here is a CHOICE (35 s of held breath before the only decision) and it stays the default. With the switch: the
    statement of My Love Language, its attack on his palm coming to lie on her fingers (the scene `hands`, its cue `grip` kind `hands`), at the level it
    had in the corridor (-8 dB), entered as at the wink (0.08 s before the attack) and gone, on a fade of 1.2 s, as the scene ends: before his words."""
    y, M = R['love']; sc = film.scene('hands')
    g = film.first('grip', 'hands', kind='hands') or film.first('grip', 'hands') or film.first('squeeze', 'hands') or film.first('touch', 'hands')
    film.need('his hand on hers in the scene `hands` (cue `grip` kind `hands`)', g if sc is not None else None); t_g = float(g['t']); t_out = float(sc['b'])
    hush = film.sp('hush', 'ch_time') or film.sp('hush')
    if hush and t_g > float(hush[-1]['a']) - 4.0: raise Skip('the two hands (%.2f s) lie within 4 s of the hush or after it: inside cue E, where November is playing. Not laid (a bar of November on the hands closing is the README\'s next step)' % t_g)
    if t_out - t_g < 1.6: raise Skip('the scene `hands` ends %.2f s after the hands meet: too short for the statement' % (t_out - t_g))
    pre = 0.08; rec_in = M['statement'] - pre; rec_out = min(M['statement'] + (t_out - t_g), M['b_chord'] + 2.2); fo = min(1.2, rec_out - M['statement'] - 0.4)
    a = y[int(round(rec_in * SR)):int(round(rec_out * SR))].astype(np.float32).copy(); a *= np.float32(db(GAIN['hands'])); a = fade(a, int(0.06 * SR), int(fo * SR)); log = []
    a = mannered(a, t_g - pre, film, lines, own=(t_g,), log=log)
    return dict(id='H', name='hands', recording='05', audio=a, t0=t_g - pre, what='My Love Language, the statement once more: %s to %s (--hands tune)' % (mmss(rec_in, 2), mmss(rec_out, 2)),
                segments=[dict(rec=[round(rec_in, 3), round(rec_out, 3)], film=[round(t_g - pre, 3), round(t_g - pre + (rec_out - rec_in), 3)], gain_db=GAIN['hands'])],
                landings=[dict(what='the statement\'s attack on his palm coming to lie on her fingers (cue `%s`%s in `hands`)' % (g['type'], (' kind ' + str(g.get('kind'))) if g.get('kind') else ''), cue=round(t_g, 4), music=round(t_g, 4), ms=0.0, to_the_frame=True, by='construction', kind='pluck')],
                ducks=log, fades=dict(in_s=0.06, out_s=round(fo, 2), out_ends='the end of the scene `hands`: before his own words'), touch=round(t_g, 4),
                why='The third time the tune says its name, and the last before he decides: his arm round her, the wink, his hand over hers. A VERSION FOR AN EAR: the default leaves the scene silent.')

THROUGH = dict(tail=0.5, fade=12.0)                          # the play-through ending: the music is at nothing this long before the film's last frame; faded over this long (a raised cosine, on the white's card)

def cue_through(film, R, lines):
    """E, round 4 (the owner's ninth and tenth blocks: "the sound clip shouldn't cut"; "the last scene, it shouldn't switch ... You've decided to commit to this
    symphony. You should stay with it."). November comes in as it did (the solo's D and last E in the hush, the strings on its eyes opening: the music the owner
    loves where the four decide) and then PLAYS ON AS RECORDED: one piece of the recording, sample for sample, no join, no stretch, no other recording, through the
    taking, the bridge, the fall, the memories, the words, the white and the card, faded to nothing over the film's last seconds. Nothing of the picture after the
    entry is hit to the frame: what the piece does falls where it falls (said in `landings`, none of them a cue). Only its level moves, slowly, and it ducks under
    the loudspeaker and the blows as every cue does."""
    x, M = R['nov']; bar = M['bar']; notes = []; BT = M['bar_time']
    hush = film.sp('hush', 'ch_time') or film.sp('hush'); film.need('the hush that ends as its eyes open (span `hush`)', hush[-1] if hush else None)
    t_dec = float(hush[-1]['b']); t_hush = float(hush[-1]['a']); t_ent = t_dec - float(OPT['entry_lead'] or 0.0) / 1000.0
    wh = film.sp('white'); t_span = float(wh[0]['a']) if wh else None
    well = [s_ for s_ in film.sp('well', 'fall') if s_.get('gone') is not None]; t_whole = (float(well[-1]['b']) - float(well[-1]['gone'])) if well else None
    try: t_fall, fall_cue_what, fall_kind = fall_cue(film)
    except Skip: t_fall, fall_cue_what, fall_kind = None, None, None
    emb = embrace_memory(film); wind = [s_ for s_ in film.sp('wind') if not s_.get('memory')]
    i_ent = int(round(M['entry'] * SR)); t_out = film.D - THROUGH['tail']; n_body = int(round((t_out - t_ent) * SR))
    if i_ent + n_body > int((M['release'] - 1.0) * SR): raise Skip('the recording is not long enough to play from its entry to the end of the film')
    if OPT['hush'] == 'empty':
        i_lead = int(round((M['entry'] - 0.06) * SR)); lead = fade(x[i_lead:i_ent].astype(np.float32), int(0.06 * SR), 0) * np.float32(db(GAIN['entry'])); lead_len = len(lead) / SR
    else:
        lead_len = min(M['entry'] - NOV['lead_from'], max(3.4, t_ent - t_hush + 0.15)); i_lead = int(round((M['entry'] - lead_len) * SR))
        lead = fade(x[i_lead:i_ent].astype(np.float32), int(0.5 * SR), 0); lead_len = len(lead) / SR
        lead = lead * db(E.curve([(0.0, GAIN['solo']), (max(0.0, lead_len - 0.3), GAIN['solo']), (lead_len, GAIN['entry'])], len(lead)))[:, None].astype(np.float32)
    body = x[i_ent:i_ent + n_body].astype(np.float32); lv = list(GAIN['build']); T = n_body / SR
    # its level: the entry up, easing over its first four bars (as it was); then the plan's three levels reached by the start of the second, third and fourth turns: slow rides of
    # 1.5 dB over 36 s each, nothing at any one place. The recording's own rise does the rest.
    pts = [(0.0, GAIN['entry']), (4 * bar, lv[0]), (18 * bar, lv[0]), (36 * bar, lv[1]), (54 * bar, lv[2]), (T + 1.0, lv[2])]
    body = body * db(E.curve(pts, len(body)))[:, None].astype(np.float32)
    nf = min(len(body), int(THROUGH['fade'] * SR)); body[-nf:] *= E.cos_in(nf)[::-1][:, None].astype(np.float32)
    cue_audio = np.concatenate([lead, body]); t0 = t_ent - lead_len; log = []; t_end = t0 + len(cue_audio) / SR
    beats = [(float(e['t']), 'her kick (`shove` without `hit`)', False) for e in film.ev('shove') if not e.get('hit') and not e.get('memory')]
    for names, what_, low in END_BEATS:
        m_ = film.moment(names, 'fall')
        if m_ is not None: beats.append((m_[0], '%s (%s)' % (what_, m_[1].split(' (page')[0]), low))
    cue_audio = mannered(cue_audio, t0, film, lines, own=(t_dec, t_ent), hit=(t_fall if fall_kind == 'hit' else None), log=log, beats=beats)
    rec_at = lambda t_: M['entry'] + (t_ - t_ent)                           # the recording's second that sounds at a film second
    def where(t_):
        k = int((rec_at(t_) - M['t0']) / bar); return 'turn %d bar %d' % (k // 18 + 1, k % 18 + 1)
    falls = [dict(what='turn %d begins (%s)' % (c, {2: 'the strings, a little fuller', 3: 'the strings, fuller again', 4: 'THE BASSES COME IN', 5: 'the whole orchestra goes on'}.get(c, '')), cue=None, music=round(t_ent + BT(c, 1) - M['entry'], 3), ms=None, to_the_frame=False) for c in (2, 3, 4, 5) if t_ent + BT(c, 1) - M['entry'] < t_out - THROUGH['fade']]
    for nm, t_ in (('his step back (the fall cue)', t_fall), ('the embrace, the last memory, begins', float(emb['a']) if emb is not None else None), ('the white scene begins', t_span), ('the picture is white all over', t_whole)):
        if t_ is not None and t_ent < t_ < t_out: notes.append('PLAYS THROUGH: at %s (%.2f s) the recording is at %s (%s), as it falls: nothing is cut to it' % (nm, t_, mmss(rec_at(t_), 2), where(t_)))
    return dict(id='E', name='decision', recording='01', audio=cue_audio, t0=t0,
                what='November PLAYED THROUGH: the solo\'s last notes in the hush, the strings on its eyes opening, and on as recorded (%s to %s: turn 1 bar 1 to %s), no join, no stretch, to the end of the film; faded over its last %.0f s' % (mmss(M['entry'] - lead_len, 2), mmss(rec_at(t_out), 2), where(t_out - 0.01), THROUGH['fade']),
                segments=[dict(rec=[round(M['entry'] - lead_len, 3), round(M['entry'], 3)], film=[round(t0, 3), round(t_ent, 3)], gain_db=(GAIN['entry'] if OPT['hush'] == 'empty' else GAIN['solo']), note=('the hush is left empty: 60 ms of fade into the strings\' entry' if OPT['hush'] == 'empty' else 'the solo\'s D and its last E, in the hush')),
                          dict(rec=[round(M['entry'], 3), round(rec_at(t_out), 3)], film=[round(t_ent, 3), round(t_out, 3)], gain_db=[GAIN['entry'], lv[0], lv[1], lv[2]], note='ONE PIECE OF THE RECORDING, sample for sample at 48 kHz: the entry %+.0f dB easing to %+.0f over its first four bars; %+.1f by turn 3, %+.1f by turn 4; a raised-cosine fade to nothing over the last %.0f s' % (GAIN['entry'], lv[0], lv[1], lv[2], THROUGH['fade']))],
                joins=[], ending='through', through=dict(rec_sample_of_its_first_sample=int(i_lead), samples_before_the_entry=int(len(lead))), sounding=[[round(t0, 4), round(t_end, 4)]], seams=[],
                fixed=dict(decision=round(t_dec, 4), entry=round(t_ent, 4), breath=None, strings_from=None, fall=(round(t_fall, 4) if t_fall is not None else None), fall_kind=fall_kind, wind=(round(float(wind[0]['a']), 4) if wind else None), hands=None,
                           embrace=None, embrace_memory=([round(float(emb['a']), 4), round(float(emb['b']), 4)] if emb is not None else None), release=None, white_span=(round(t_span, 4) if t_span is not None else None), white_whole=(round(t_whole, 4) if t_whole is not None else None), plateaus=[],
                           fade_out=[round(t_out - nf / SR, 4), round(t_out, 4)], film_end=round(film.D, 4)),
                stretch=[],
                landings=[dict(what='the strings\' entry on its eyes opening: "I\'ve decided: answer honestly." (the end of the span `hush` in `ch_time`)%s. A BOWED ENTRY, not an attack: its first trace is on the cue, half its size about 49 ms later, its top a third of a second later' % (' LAID %.0f ms BEFORE the cue (--entry-lead)' % (1000 * (t_dec - t_ent)) if t_ent != t_dec else ''), cue=round(t_dec, 4), music=round(t_ent, 4), ms=round(1000 * (t_ent - t_dec), 1), to_the_frame=True, by='construction')] + falls + [
                          dict(what='the music is at nothing, %.1f s before the film\'s last frame' % THROUGH['tail'], cue=round(film.D, 4), music=round(t_out, 4), ms=round(1000 * (t_out - film.D), 1), to_the_frame=False, by='construction', kind='release')],
                ducks=log, fades=dict(in_s=(0.06 if OPT['hush'] == 'empty' else 0.5), out_s=round(nf / SR, 2)), notes=notes, fall_cue=fall_cue_what, edits_weighed=[],
                why='His own words bring the music back, and from there nothing stops it and nothing replaces it: it ducks under the verdict and goes on, one piece of one recording, through the taking, the bridge, his step back, what he remembers, the three words, the white and the card. The film has committed to this piece and stays with it; it fades with the card.')

def cue_decision(film, R, lines):
    """E. The decision, the taking, the bridge, the fall, the white: November from the last notes of its solo to its last chord.
    THE FIRST ENDING (he is struck: a `shove` with `hit`). Three instants are fixed by the film and three by the recording: the strings' entry on its eyes
    opening, the cut to the whole orchestra on the hit, the last chord let go on the white. Between the first two the turns without basses are laid (whole
    phrases, cut at bar lines, stretched by what is left over); between the last two the piece's own end.
    THE ENDING AS IT IS BEING RE-MADE (he steps back; she reaches; his life comes back, last the embrace). More is fixed by the film, and the whole
    orchestra is never left to run across those instants:
      S  his step back                      the cut to the whole orchestra, basses and all (fall_cue)
      R  the two hands                      the orchestra gives way to the strings alone, on A minor: the basses that came for his fall are gone as her hand
                                            misses him. One uncut stretch of the turns with basses from S, cut where R falls (nov_plan); its tail dies in half a second
      H  the embrace, the last memory       November stops on the memory's first frame (a tail of a third of a second) and is silent for its length: cue G
                                            (My Love Language, as it sounded in the corridor) is alone there. One uncut stretch of the turns without basses from R
      X  he snaps out (the memory's end)    the piece's last bars come back, the whole orchestra, and the last chord is let go on the white
    Without R the orchestra runs from S to H (and the run says so if that is more than 20 s); without H the strings alone run from R to the first of the
    words in his visor. With neither, the first ending's plan (and a note if the orchestra then runs as recorded for more than 20 s)."""
    if OPT['ending'] == 'through': return cue_through(film, R, lines)
    x, M = R['nov']; bar = M['bar']; notes = []; nx = int(XF * SR); h = nx // 2; BT = M['bar_time']
    hush = film.sp('hush', 'ch_time') or film.sp('hush'); film.need('the hush that ends as its eyes open (span `hush`)', hush[-1] if hush else None)
    t_dec = float(hush[-1]['b']); t_hush = float(hush[-1]['a']); t_ent = t_dec - float(OPT['entry_lead'] or 0.0) / 1000.0      # (round 3) --entry-lead: the strings' first trace so many ms BEFORE his eyes open (default 0:
                                                                             # the entry begins on the frame and, being a bowed entry, is half its size 49 ms later and whole a third of a second later: the second measurer's finding 3)
    wh = film.sp('white'); film.need('the white (span `white`)', wh[0] if wh else None); t_span = float(wh[0]['a'])
    well = [s_ for s_ in film.sp('well', 'fall') if s_.get('gone') is not None]; t_whole = (float(well[-1]['b']) - float(well[-1]['gone'])) if well else None       # the frame from which the picture is white all over
    t_white = t_whole if (OPT['release_on'] == 'whole' and t_whole is not None) else t_span
    white_how = 'the picture is white all over (the last `well` span\'s `gone`)' if t_white != t_span else 'the white scene begins (the start of the span `white`)%s' % (': %.2f s after the picture is white all over, an overhang on purpose' % (t_span - t_whole) if t_whole is not None else '')
    t_fall, fall_cue_what, fall_kind = fall_cue(film)
    if not (t_dec + 12 < t_fall < t_white - 3.0): raise Skip('the decision, the fall and the white are not in order or too close (%.1f, %.1f, %.1f): nothing of the last part is laid' % (t_dec, t_fall, t_white))
    wind = [s_ for s_ in film.sp('wind') if not s_.get('memory')]
    ecost, emeas = join_cost(x, M)
    T_j = t_fall                                                             # THE CUT IS ON THE FALL: the cross-fade into the whole orchestra is centred on the cue (it begins 15 ms before it and
                                                                             # is over 15 ms after); the note that begins its first bar follows LEAD later
    # ---- what else the film fixes between the fall and the white (round 2)
    emb = embrace_memory(film); H0 = float(emb['a']) if emb is not None else None; H1 = float(emb['b']) if emb is not None else None
    if emb is not None and not (T_j + 3.0 < H0 and H1 < t_white - 1.0): notes.append('the last memory (%.2f to %.2f s) does not lie between the fall and the white with room on both sides: not treated as the embrace' % (H0, H1)); emb = None; H0 = H1 = None
    words = [p for p in film.picture if p.get('scene') == 'fall' and p.get('t') is not None and str(p.get('what', '')).startswith('the words come up') and p['t'] > T_j]
    stop = H0 if emb is not None else (float(words[0]['t']) if words else None)                # where the strings alone would stop
    rp = reach_point(film, T_j, stop if stop is not None else t_white) if fall_kind != 'hit' else None
    new_way = fall_kind != 'hit' and (emb is not None or (rp is not None and stop is not None))
    segs_after = []; joins_after = []; stretch_after = []; lands_after = []; gaps = []; plateau = []; seams = []; T_b = T_j; breath = None
    # (round 3) --step-breath: the strings LET GO before his step and there is nothing until the whole orchestra comes in: on the scene's own cue `wink` (he winks at her)
    # or `step` (his foot begins to leave the deck). The build is then planned to end there, on the third turn's own cadence (E, E), and the orchestra's A minor comes out of nothing.
    if new_way and OPT['step_breath'] != 'none':
        m_ = film.moment((OPT['step_breath'],), 'fall')
        if m_ is None: say('E: --step-breath %s: the scene `fall` has no cue of that name in this sheet: the strings run into the orchestra as they did' % OPT['step_breath'])
        elif not (t_dec + 12 < m_[0] < T_j - 0.45): say('E: --step-breath %s: that cue (%.3f s) does not lie between the decision and the fall cue with 0.45 s to spare: the strings run into the orchestra as they did' % (OPT['step_breath'], m_[0]))
        elif T_j - m_[0] > 6.0: say('E: --step-breath %s: that cue (%.3f s) lies %.1f s before the fall cue: more than 6 s of nothing is not a breath. The strings run into the orchestra as they did. LOOK AT THE SHEET: is it the scene\'s own cue?' % (OPT['step_breath'], m_[0], T_j - m_[0]))
        else: T_b = m_[0]; breath = (T_b, '%s (%s)' % ({'wink': 'his wink', 'step': 'his foot begins to leave the deck'}.get(OPT['step_breath'], OPT['step_breath']), m_[1]))
    elif OPT['step_breath'] != 'none': say('E: --step-breath is for the ending in which he steps back: this sheet has the first ending (the hit): nothing changed')
    if not new_way:
        # ---- the first ending's last part: cut in on the fall, through the piece's own last phrase, to the chord let go on the white, and its ring
        LP = last_part(x, M, t_white - t_fall, ecost, notes); final = LP['final']; A2 = LP['A2']; seq2 = LP['seq2']; rel = LP['rel']; on17 = LP['on17']; t_pulse, t_chord, hold_edit, stretch2, info2 = LP['t_pulse'], LP['t_chord'], LP['hold_edit'], LP['stretch2'], LP['info2']
        t_rel = T_j + t_pulse * stretch2 + t_chord + hold_edit; plateau.append((T_j, t_rel)); t_last0 = T_j
        if rp is not None: notes.append('the two hands are in the sheet (%s, %.2f s) but nothing after them tells where the orchestra could come back (no long last memory, no words in the visor): the orchestra runs through' % (rp[1], rp[0]))
    else:
        # ---- the ending as it is being re-made: S .. (R) .. H0 | H1 .. W
        t_x0 = stop; t_x1 = H1 if emb is not None else stop                    # the strings (or the orchestra) stop at t_x0; the last bars begin at t_x1
        LP = last_part(x, M, t_white - t_x1, ecost, notes, bars_only=True); last = LP['final']; A2 = LP['A2']; seq2 = None; rel = LP['rel']; on17 = LP['on17']; t_pulse, t_chord, hold_edit, stretch2, info2 = LP['t_pulse'], LP['t_chord'], LP['hold_edit'], LP['stretch2'], LP['info2']
        t_rel = t_x1 + t_pulse * stretch2 + t_chord + hold_edit; t_last0 = t_x1
        t_r = rp[0] if rp is not None else None
        r1 = pick_run(M, (t_r if t_r is not None else t_x0) - T_j, (9, 8, 7, 6), (11, 7, 1), 8 * 18 + 15)        # the whole orchestra: never as far as the last chord (turn 9 bar 17), which is kept for the end
        if r1 is None: raise Skip('no stretch of the turns with basses is %.1f s long before the last chord' % ((t_r if t_r is not None else t_x0) - T_j))
        a1, n1, i1 = nov_run(x, M, r1, post=(0.6 if t_r is not None else 0.35)); a1 = a1 * np.float32(db(GAIN['fall']))
        a1[n1:] *= (die_away(len(a1) - n1) if t_r is not None else die_away(len(a1) - n1, -6.0, 170.0))[:, None]                # from 15 ms before its closing cut it dies away (under the strings: 0.6 s; into the memory: a third of a second)
        total = h + int(round((t_white - T_j) * SR)) + len(last); final = np.zeros((total + SR, 2), np.float32); final[:len(a1)] += a1; pos = n1          # pos: where the next stretch's audio begins (half a cross-fade before its cut)
        nm1 = 'turn %d bar %d to turn %d bar %d' % (r1['c'], r1['p0'], r1['last'][0], r1['last'][1])
        segs_after.append(dict(rec=[round(r1['rec'][0], 3), round(r1['rec'][1], 3)], film=[round(T_j, 3), round(T_j + r1['T'], 3)], gain_db=GAIN['fall'], note='THE WHOLE ORCHESTRA: %s, one uncut stretch, cut %s (its last bar: %s); %+.2f %% in length; it dies away over 0.6 s under what follows' % (nm1, r1['how'], r1['chord'], 100 * (r1['ratio'] - 1))))
        stretch_after.append(dict(what='the whole orchestra, from the fall cue to %s' % ('the two hands' if t_r is not None else 'the embrace'), film=[round(T_j, 3), round(T_j + r1['T'], 3)], percent=round(100 * (r1['ratio'] - 1), 3), **i1))
        plateau.append((T_j, T_j + r1['T']))
        t_s = t_r                                                              # where the strings alone come in: on the two hands; or (round 3, --after-hands nothing) on the first of the memories, with nothing between
        if t_r is not None and OPT['after_hands'] == 'nothing':
            ms_ = [float(q['a']) for q in film.memories() if t_r + 1.5 < float(q['a']) < t_x0 - 1.5]
            if ms_: t_s = ms_[0]
            else: say('E: --after-hands nothing: no memory begins between the two hands and %s with 1.5 s to spare on both sides: the strings come in on the two hands as they did' % ('the embrace' if emb is not None else 'the words'))
        if t_r is not None:
            r2 = pick_run(M, t_x0 - t_s, (3, 2, 1), (11, 1, 7), 3 * 18 - 1)                                 # the strings alone: nothing of the fourth turn, where the basses are
            if r2 is None: raise Skip('no stretch of the turns without basses is %.1f s long' % (t_x0 - t_s))
            a2, n2, i2 = nov_run(x, M, r2, post=(0.35 if emb is not None else XF)); a2 = a2 * np.float32(db(GAIN['after'])); a2[:nx] *= (E.eq_in(nx) if t_s == t_r else E.cos_in(nx))[:, None].astype(np.float32)      # (out of nothing: a raised cosine, no slope at its first sample)
            if emb is not None: a2[n2:] *= die_away(len(a2) - n2, -6.0, 170.0)[:, None]                 # into the memory: it dies in a third of a second (without one: the join below)
            pos = int(round((t_s - T_j) * SR)); final[pos:pos + len(a2)] += a2
            nm2 = 'turn %d bar %d to turn %d bar %d' % (r2['c'], r2['p0'], r2['last'][0], r2['last'][1])
            segs_after.append(dict(rec=[round(r2['rec'][0], 3), round(r2['rec'][1], 3)], film=[round(t_s, 3), round(t_x0, 3)], gain_db=GAIN['after'], note='THE STRINGS ALONE: %s, one uncut stretch, cut %s (its last bar: %s); %+.2f %% in length' % (nm2, r2['how'], r2['chord'], 100 * (r2['ratio'] - 1))))
            stretch_after.append(dict(what='the strings alone, from %s to %s' % ('the two hands' if t_s == t_r else 'the first memory', 'the embrace' if emb is not None else 'the words'), film=[round(t_s, 3), round(t_x0, 3)], percent=round(100 * (r2['ratio'] - 1), 3), **i2))
            if t_s == t_r:
                joins_after.append(dict(film=round(t_r, 3), rec_out=round(r1['rec'][1], 4), rec_in=round(r2['rec'][0], 4), frm='turn %d bar %d' % r1['last'], to='turn %d bar %d' % (r2['c'], r2['p0']), xfade_ms=1000 * XF, on_purpose='the two hands',
                                        note_before=round(bar / 16.0 * r1['ratio'], 5), note_after=round(bar / 16.0 * r2['ratio'], 5),
                                        why='THE TWO HANDS. The whole orchestra (%s) gives way to the strings alone on A minor: the outgoing sound is not cut but dies away (6 dB down in the join\'s 30 ms, then 80 dB a second for 0.6 s); the strings come in on the join\'s own 30 ms' % r1['chord']))
                lands_after.append(dict(what='the whole orchestra gives way to the strings alone (the basses go) on %s' % rp[1], cue=round(t_r, 4), music=round(t_r, 4), ms=0.0, to_the_frame=True, by='construction', kind='basses_out'))
            else:
                gaps.append((t_r + 0.61, t_s - h / SR))
                lands_after.append(dict(what='the whole orchestra lets go on %s (it dies away over 0.6 s), and there is NOTHING until the first memory (--after-hands nothing)' % rp[1], cue=round(t_r, 4), music=round(t_r, 4), ms=0.0, to_the_frame=True, by='construction', kind='basses_out'))
                lands_after.append(dict(what='the strings alone come in out of nothing on the first frame of the first memory', cue=round(t_s, 4), music=round(t_s, 4), ms=0.0, to_the_frame=True, by='construction', kind='strings_in'))
            seams.append(dict(film=round(t_s, 4), what='the strings alone begin'))
        else:
            notes.append('THE TWO HANDS were not found in the sheet (no shot `end_hands`, no cue `reach`, no `her-body-on-grating`): the whole orchestra runs from the fall cue to %s' % ('the embrace' if emb is not None else 'the words'))
        if emb is not None:
            lands_after.append(dict(what='November stops on the first frame of the last memory, the embrace (`%s`): My Love Language is alone in it (cue G)' % emb['name'], cue=round(H0, 4), music=round(H0, 4), ms=0.0, to_the_frame=True, by='construction', kind='stop'))
            lands_after.append(dict(what='the whole orchestra comes back on the memory\'s last frame, as he snaps out (the end of `%s`): %s' % (emb['name'], 'turn 9 bar %d' % LP['first'][1]), cue=round(H1, 4), music=round(H1, 4), ms=0.0, to_the_frame=True, by='construction', kind='basses_in'))
            tune = not OPT['only'] or 'G' in str(OPT['only']).split(',')      # (round 3) with the embrace left silent (--only without G) the last bars come out of NOTHING: on a raised cosine, no slope at their first sample
            last = last.copy(); last[:nx] *= (E.eq_in(nx) if tune else E.cos_in(nx))[:, None].astype(np.float32); p_last = int(round((t_x1 - T_j) * SR))
            if OPT['return'] == 'soft':                                          # (round 3) --return soft: the orchestra's return after the embrace comes in 6 dB down and is whole by the end of its first bar
                last *= db(E.curve([(0.0, -6.0), (bar, 0.0)], len(last)))[:, None].astype(np.float32)
            final[p_last:p_last + len(last)] += last
            gaps.append((t_x0 + 0.36, t_x1 - h / SR))
        else:
            # no long last memory: the strings run into the last bars at the words (a join like the others)
            last = last.copy(); last[:nx] *= E.eq_in(nx)[:, None].astype(np.float32); p_last = int(round((t_x1 - T_j) * SR))
            final[p_last:p_last + nx] *= E.eq_out(nx)[:, None].astype(np.float32); final[p_last + nx:] = 0.0; final[p_last:p_last + len(last)] += last
            joins_after.append(dict(film=round(t_x1, 3), rec_out=round(r2['rec'][1], 4), rec_in=round(M['cut_in'](*LP['first']), 4), frm='turn %d bar %d' % r2['last'], to='turn %d bar %d' % LP['first'], xfade_ms=1000 * XF, on_purpose='the words',
                                    note_before=round(bar / 16.0 * r2['ratio'], 5), note_after=round(bar / 16.0 * stretch2, 5), why='the strings alone into the piece\'s last bars, the whole orchestra, as the words come up in his visor'))
            lands_after.append(dict(what='the whole orchestra comes back on the first of the words in his visor', cue=round(t_x1, 4), music=round(t_x1, 4), ms=0.0, to_the_frame=True, by='construction', kind='basses_in'))
        final = final[:p_last + len(last)]; plateau.append((t_x1, t_rel))
        seams += [dict(film=round(T_j + r1['T'], 4), what='the whole orchestra\'s stretch ends; its tail dies away'), dict(film=round(t_x0, 4), what='November stops; its tail'), dict(film=round(t_x1, 4), what='the last bars begin')]
        segs_after.append(dict(rec=[round(M['cut_in'](*LP['first']), 3), round(NOV['tail_end'], 3)], film=[round(t_x1, 3), round(t_rel + (NOV['tail_end'] - rel), 3)], gain_db=GAIN['fall'],
                               note='THE END: turn 9 bar %d to the last chord (E, from %.3f s), its release (%.3f s), its ring' % (LP['first'][1], t_rel - (rel - on17) - hold_edit, t_rel)))
    for (pa, pb) in plateau:
        if pb - pa > PLATEAU: notes.append('PLATEAU: the whole orchestra plays as recorded for %.1f s (%.2f to %.2f s) with no fixed point of the picture inside it. LOOK AT THE FILM THERE: is there a face or a hand it should stand back for?' % (pb - pa, pa, pb))
    # ---- the build: from the entry on the decision to that cut (or, with --step-breath, to where the strings let go before his step)
    need1 = (T_b - t_ent) / bar
    p1 = plan_units(need1, (1, 2, 3), ecost, must_start=(1, 'U6'), must_end=(3, 'U8'))
    if p1 is None or abs(p1[2] - 1.0) > 0.035:
        alt = plan_units(need1, (1, 2, 3), ecost, must_start=(1, 'U6'))
        if alt is not None and (p1 is None or alt[4] < p1[4]): p1 = alt; notes.append('the build does not end on the third turn\'s own cadence: no way through the turns was near enough in length')
    if p1 is None: raise Skip('no way through the first three turns for %.1f bars' % need1)
    seq1, bars1 = p1[0], p1[1]
    A1 = assemble(x, M, seq1); blk = A1['audio']; i_ent = int(round(M['entry'] * SR)); i_on = i_ent - A1['a0']        # the entry's first rise, in blk
    want = int(round((T_b - t_ent) * SR)); body = A1['end_cut'] - i_on; ratio1 = want / float(body)
    if abs(ratio1 - 1.0) > 0.035: notes.append('the decision to the fall is %.1f bars: the nearest way through the turns needs %+.1f %% of stretch, more than a few percent. Laid so; the film should be looked at' % (need1, 100 * (ratio1 - 1)))
    after = x[A1['b1']:A1['b1'] + SR].astype(np.float32)                    # what the recording plays next
    src1 = np.concatenate([blk, after]); st, info1 = E.wsola(src1, i_on, A1['end_cut'], want); e1 = info1.pop('end')
    # gains: the entry up, easing over its first four bars; each later stretch a little less (the recording's own rise from the entry to the fall is
    # 11 LU: it is laid as about 4, so that the entry is heard over the hall as it comes back and the fall is still the largest step by far)
    jt = [(j['at'] - i_on) * ratio1 / SR for j in A1['joins']]; lv = list(GAIN['build']); pts = [(0.0, GAIN['entry']), (4 * bar * ratio1, lv[0])]
    ease = 2 * bar * ratio1; match = []                                      # (round 3) A JOIN IS NOT WHERE THE PLAN'S LEVEL CHANGES: each later stretch's level is reached over the two bars AFTER its join. (Round 2 took
    nlv = lambda t_: float(to_db(np.sqrt(np.mean(np.square(x[int(t_ * SR):int((t_ + 0.12) * SR)].astype(np.float64))))))      # the 1.5 dB over half a second centred on the join.) AND A PHRASE'S END IS EASED TO MEET WHAT FOLLOWS
    for i, (j, t) in enumerate(zip(A1['joins'], jt)):                        # IT, where the cut would otherwise step further than the piece does: the last note before join 1 (turn 2 bar 6) is 1.5 dB louder than the
        o_, i_ = j['rec_out'], j['rec_in']; nt_ = bar / 16.0                 # note the recording plays before turn 3's first note, which is itself played softly: as cut the first note after the join stands 5.4 dB
        step_ = nlv(i_ + LEAD) - nlv(o_ + LEAD - nt_); m_ = nlv(o_ + LEAD - nt_) - nlv(i_ + LEAD - nt_)      # under the last before it; at that bar line uncut the piece itself steps 3.9; at 95 in 100 of its bar lines between -1.8 and +3.3
        mt = (min(m_, NOTE_STEP['most_db']) if (step_ < NOTE_STEP['lo'] and m_ > 0) else (max(m_, -NOTE_STEP['most_db']) if (step_ > NOTE_STEP['hi'] and m_ < 0) else 0.0))
        match.append((round(step_, 1), round(nlv(i_ + LEAD) - nlv(i_ + LEAD - nt_), 1), round(mt, 1))); l0, l1 = lv[min(i, len(lv) - 1)], lv[min(i + 1, len(lv) - 1)]
        if abs(mt) > 0.2: pts += [(t - 0.06 - ease, l0), (t - 0.02, l0 - mt), (t + 0.02, l0)]      # the outgoing phrase's last two bars eased by so much: its last note stands where the note before the incoming's first stands in the recording
        pts += [(t + 0.06, l0), (min(t + 0.06 + ease, len(st) / SR - 0.02), l1)]
    g_end = lv[min(len(jt), len(lv) - 1)]; pts.append((len(st) / SR + 1.0, g_end))
    st = st * db(E.curve(pts, len(st)))[:, None].astype(np.float32)
    # (round 3) NOR IS A JOIN WHERE THE BRIGHTNESS CHANGES. Each turn of the piece is brighter than the one before; a join that skips most of a turn brings a turn's worth of
    # brightness in thirty milliseconds (turn 2 bar 6 -> turn 3 bar 1: the octave from 3.5 kHz is 10.1 dB up, where no uncut bar line of the first three turns steps an octave
    # by more than 7.2 dB at the 95th percentile; round 2's 1.5 dB step of level, laid on the join, happened to hide 1.5 of them). What a join adds above 3.5 kHz beyond that
    # 7.2 dB is held back at the join and given over the same two bars as the level: one band, above 2.8 kHz, a few dB, and only where the recording says so.
    bright = []
    for i, (j, t) in enumerate(zip(A1['joins'], jt)):
        hb = x[int((j['rec_out'] - bar / 2) * SR):int((j['rec_out'] - 0.02) * SR)]; ha = x[int((j['rec_in'] + 0.02) * SR):int((j['rec_in'] + bar / 2) * SR)]
        d_ = band_db(ha, BRIGHT['above_hz'], 4 * BRIGHT['above_hz']) - band_db(hb, BRIGHT['above_hz'], 4 * BRIGHT['above_hz']); ex = max(0.0, d_ - BRIGHT['most_db']); bright.append((round(d_, 1), round(ex, 1)))
        if ex > 0.25:
            i_a = max(0, int((t - 0.6) * SR)); i_b = min(len(st), int((t + 0.06 + ease + 0.6) * SR)); g_hi = db(E.curve([(t - 0.015, 0.0), (t + 0.015, -ex), (t + 0.06 + ease, 0.0)], len(st)))[i_a:i_b]
            st[i_a:i_b] = E.band_gains(st[i_a:i_b], [BRIGHT['split_hz']], [np.ones(i_b - i_a), g_hi])
    build = np.concatenate([st, src1[e1:e1 + (nx - h)] * np.float32(db(g_end))])                # the closing cut, and half a cross-fade past it: taken from where the stretch ENDED in the recording (round 3: round 2 took it from
                                                                             # the planned cut, which the stretcher's end only approaches: one waveform stopped and another began on the next sample, the second measurer's finding 1)
    if breath is None: whole = E.xfade_join(build, final, nx)                # the two cuts laid on one another
    else:
        # the strings let go: what the recording plays after the stretch's end dies away in a third of a second (as November does on the embrace's first frame); then
        # nothing; then the whole orchestra out of nothing on the fall cue, on the join's own 30 ms
        nt = int(0.35 * SR); tail = src1[e1 - (nx - h):e1 + nt] * np.float32(db(g_end)); cut_b = len(st) - (nx - h)       # (the die-away begins half a cross-fade before the closing cut, inside the stretch: no seam at the cut)
        tail = tail * die_away(len(tail), -6.0, 170.0)[:, None]; fin_ = final.copy(); fin_[:nx] *= E.cos_in(nx)[:, None].astype(np.float32); p_f = int(round((T_j - t_ent) * SR)) - h
        whole = np.zeros((p_f + len(fin_), 2), np.float32); whole[:cut_b] = st[:cut_b]; whole[cut_b:cut_b + len(tail)] += tail; whole[p_f:] += fin_
        gaps.append((T_b + 0.36, T_j - h / SR)); seams.append(dict(film=round(T_b, 4), what='the strings let go before his step; their tail'))
    # ---- the solo's last notes in the hush, running into the entry as they do in the recording (no join). --hush empty: the hush is left to itself, and
    #      the strings come in from nothing on his eyes opening (the recording from 12 ms before their entry, on a fade of 60 ms)
    if OPT['hush'] == 'empty':
        i_lead = int(round((M['entry'] - 0.06) * SR)); lead = fade(x[i_lead:i_ent].astype(np.float32), int(0.06 * SR), 0) * np.float32(db(GAIN['entry'])); lead_len = len(lead) / SR
    else:
        lead_len = min(M['entry'] - NOV['lead_from'], max(3.4, t_ent - t_hush + 0.15)); i_lead = int(round((M['entry'] - lead_len) * SR))
        lead = fade(x[i_lead:i_ent].astype(np.float32), int(0.5 * SR), 0); lead_len = len(lead) / SR
        lead = lead * db(E.curve([(0.0, GAIN['solo']), (max(0.0, lead_len - 0.3), GAIN['solo']), (lead_len, GAIN['entry'])], len(lead)))[:, None].astype(np.float32)
    cue_audio = np.concatenate([lead, whole]); t0 = t_ent - lead_len; log = []
    # (round 3) the beats of the new ending that have no sound of their own yet: her kick (the `shove` that is not the hit), her landing, her body on the grating
    beats = []
    if new_way:
        beats += [(float(e['t']), 'her kick (`shove` without `hit`)', False) for e in film.ev('shove') if not e.get('hit') and not e.get('memory')]
        for names, what_, low in END_BEATS:
            m_ = film.moment(names, 'fall')
            if m_ is not None: beats.append((m_[0], '%s (%s)' % (what_, m_[1].split(' (page')[0]), low))
    cue_audio = mannered(cue_audio, t0, film, lines, own=(t_dec, t_ent), hit=(T_j if fall_kind == 'hit' else None), log=log, beats=beats)
    # ---- what was laid where (film times from the same arithmetic; CHECK.md measures the landings on the audio itself)
    segs = [dict(rec=[round(M['entry'] - lead_len, 3), round(M['entry'], 3)], film=[round(t0, 3), round(t_ent, 3)], gain_db=(GAIN['entry'] if OPT['hush'] == 'empty' else GAIN['solo']), note=('the hush is left empty: 60 ms of fade into the strings\' entry' if OPT['hush'] == 'empty' else 'the solo\'s D and its last E, in the hush'))]
    for i, ((c0, p0), (c1, p1_), phr) in enumerate(A1['runs']):
        fa = t_ent + max(0, A1['cut'][i] - i_on) * ratio1 / SR; fb = t_ent + ((A1['cut'][i + 1] if i + 1 < len(A1['runs']) else A1['end_cut']) - i_on) * ratio1 / SR
        segs.append(dict(rec=[round(M['cut_in'](c0, p0), 3), round(M['cut_out'](c1, p1_), 3)], film=[round(fa, 3), round(fb, 3)], gain_db=(GAIN['entry'] if i == 0 else lv[min(i, len(lv) - 1)]),
                         note='turn %d bar %d to turn %d bar %d%s' % (c0, p0, phr[-1][0], UNITS[phr[-1][1]][1], ' (the entry: %+.0f dB easing to %+.0f over its first four bars)' % (GAIN['entry'], lv[0]) if i == 0 else '')))
    joins = [dict(film=round(t_ent + (j['at'] - i_on) * ratio1 / SR, 3), rec_out=j['rec_out'], rec_in=j['rec_in'], frm=j['frm'], to=j['to'], xfade_ms=1000 * XF, weighed=emeas.get((j['a'], j['b'])), level_eases_over_s=round(ease, 2), brightness_step_db=bright[k_][0], brightness_held_back_db=bright[k_][1], note_step_as_cut_db=match[k_][0], note_step_of_the_piece_there_db=match[k_][1], phrase_end_eased_db=match[k_][2],
                  why='a phrase\'s last chord (E) into the A minor bar that opens a later phrase: what the piece itself does at the end of each phrase') for k_, j in enumerate(A1['joins'])]
    lastp = A1['runs'][-1][2][-1]
    if not new_way:
        for i, ((c0, p0), (c1, p1_), phr) in enumerate(A2['runs']):
            fa = T_j + (A2['cut'][i] - A2['cut'][0]) / SR * (stretch2 if i else 1.0); lastr = (i == len(A2['runs']) - 1)
            segs.append(dict(rec=[round(M['cut_in'](c0, p0), 3), round(NOV['tail_end'] if lastr else M['cut_out'](c1, p1_), 3)], film=[round(fa, 3), round((t_rel + (NOV['tail_end'] - rel)) if lastr else T_j + (A2['cut'][i + 1] - A2['cut'][0]) / SR * stretch2, 3)], gain_db=GAIN['fall'],
                             note='turn %d bar %d to %s' % (c0, p0, 'the end: the cadence, the last chord (E, from %.3f s), its release (%.3f s), its ring' % (t_rel - (rel - on17) - hold_edit, t_rel) if lastr else 'turn %d bar %d' % (phr[-1][0], UNITS[phr[-1][1]][1]))))
        first2 = A2['runs'][0][0]
    else:
        segs += segs_after; first2 = (r1['c'], r1['p0'])
    if breath is None: joins.append(dict(film=round(T_j, 3), rec_out=round(M['cut_out'](*A1['runs'][-1][1]), 4), rec_in=round(M['cut_in'](*first2), 4), frm='turn %d bar %d' % (lastp[0], UNITS[lastp[1]][1]),
                      to='turn %d bar %d' % first2, xfade_ms=1000 * XF, the_fall=True, note_before=round(bar / 16.0 * ratio1, 5), note_after=round(bar / 16.0 * (r1['ratio'] if new_way else 1.0), 5),
                      why='THE FALL. The third turn\'s cadence, which in the recording runs into the basses\' first bar (A minor), runs here into a later A minor bar with the whole orchestra. (What is heard on the cue is the cut itself, basses and all; the bar\'s own harmony, A minor with the bass on A, is there a quarter of a second later: the chord before rings across the bar line in the recording too.)'))
    if not new_way:
        joins += [dict(film=round(T_j + (j['at'] - A2['cut'][0]) / SR * stretch2, 3), rec_out=j['rec_out'], rec_in=j['rec_in'], frm=j['frm'], to=j['to'], xfade_ms=1000 * XF, weighed=emeas.get((j['a'], j['b'])), why='the end of a phrase into an A minor bar of a later turn') for j in A2['joins']]
    else: joins += joins_after
    t_end = t0 + len(cue_audio) / SR
    # (round 3) every place where audio from two places of the recording meets, where a stretched stretch ends, where a tail begins: the check looks at each for a step in the waveform
    seams += [dict(film=j['film'], what='join: %s -> %s' % (j['frm'], j['to'])) for j in joins] + [dict(film=round(T_b, 4), what='the build\'s stretch ends')]
    if abs(stretch2 - 1.0) > 1e-5: seams.append(dict(film=round(t_last0 + t_pulse * stretch2, 4), what='the stretched bars before the last chord end; the chord'))
    if LP.get('hold_at') is not None: seams.append(dict(film=round(t_last0 + LP['hold_at'], 4), what='inside the last chord: notes of its pulse left out or played twice'))
    gaps.sort(); snd = []; a_ = t0
    for (ga, gb) in gaps: snd.append([round(a_, 4), round(ga, 4)]); a_ = gb
    snd.append([round(a_, 4), round(t_end, 4)])
    return dict(id='E', name='decision', recording='01', audio=cue_audio, t0=t0,
                what=('November: the solo\'s last notes; %s without basses (%d bars, %+.2f %% in length); ' % (', '.join('turn %d bars %d-%d' % ((c,) + UNITS[u]) for c, u in seq1), bars1, 100 * (ratio1 - 1))) + (
                    'from the fall %s; the last chord let go on the white' % (', '.join('turn %d bars %d-%d' % ((c,) + UNITS[u]) for c, u in seq2) if seq2 else 'turn 9 bars %d-18 (the fall is shorter than the last phrase)' % LP['first'][1]) if not new_way else
                    'the whole orchestra on his step back%s%s; the last bars and the chord let go on the white' % ('; the strings alone from the two hands' if rp is not None else '', '; silent for the embrace' if emb is not None else '')),
                segments=segs, joins=joins, ending=('new' if new_way else 'first'),
                sounding=snd, seams=sorted(seams, key=lambda q: q['film']),
                fixed=dict(decision=round(t_dec, 4), entry=round(t_ent, 4), breath=([round(T_b, 4), round(T_j, 4)] if breath is not None else None), strings_from=(round(t_s, 4) if (new_way and t_r is not None and t_s != t_r) else None), fall=round(T_j, 4), fall_kind=fall_kind, wind=(round(float(wind[0]['a']), 4) if wind else None), hands=(round(rp[0], 4) if (rp is not None and new_way) else None), embrace=([round(H0, 4), round(H1, 4)] if emb is not None else None),
                           release=round(t_white, 4), white_span=round(t_span, 4), white_whole=(round(t_whole, 4) if t_whole is not None else None), plateaus=[[round(a_, 3), round(b_, 3)] for a_, b_ in plateau]),
                stretch=[dict(what='the build, from the entry to %s' % ('the fall' if breath is None else 'where the strings let go'), film=[round(t_ent, 3), round(T_b, 3)], percent=round(100 * (ratio1 - 1), 3), method='waveform-similarity overlap-add: 43 ms frames, half overlapped, each taken within 10 ms of its place where it best continues the last; no change of pitch', **info1),
                         dict(what='the pulsing bars before the last chord', percent=round(100 * (stretch2 - 1), 3), **(dict(film=[round(t_last0, 3), round(t_last0 + t_pulse * stretch2, 3)]) if abs(stretch2 - 1.0) > 1e-5 else {}), **info2), dict(what='the last chord, reiterated for longer (+) or less (-), s', seconds=round(hold_edit, 3))] + stretch_after,
                landings=[dict(what='the strings\' entry on its eyes opening: "I\'ve decided: answer honestly." (the end of the span `hush` in `ch_time`)%s. A BOWED ENTRY, not an attack: its first trace is on the cue, half its size about 49 ms later, its top a third of a second later' % (' LAID %.0f ms BEFORE the cue (--entry-lead)' % (1000 * (t_dec - t_ent)) if t_ent != t_dec else ''), cue=round(t_dec, 4), music=round(t_ent, 4), ms=round(1000 * (t_ent - t_dec), 1), to_the_frame=True, by='construction')] + (
                          [dict(what='the strings let go on %s: nothing until the orchestra (--step-breath %s)' % (breath[1], OPT['step_breath']), cue=round(T_b, 4), music=round(T_b, 4), ms=0.0, to_the_frame=True, by='construction', kind='stop')] if breath is not None else []) + [
                          dict(what='%s on %s (%s)' % ('the cut to the whole orchestra, basses and all,' if breath is None else 'the whole orchestra, basses and all, out of nothing', fall_cue_what, ('the cross-fade of %d ms is centred on it' if breath is None else 'it comes up over the %d ms centred on it') % round(1000 * XF)), cue=round(t_fall, 4), music=round(T_j, 4), ms=round(1000 * (T_j - t_fall), 1), to_the_frame=True, by='construction'),
                          dict(what='the note that begins its first bar, after that cut', cue=round(t_fall, 4), music=round(T_j + LEAD, 4), ms=round(1000 * (T_j + LEAD - t_fall), 1), to_the_frame=True, by='construction')] + lands_after + [
                          dict(what='the last chord let go as %s. A release, not an attack: the bows stop over about 0.3 s round it' % white_how, cue=round(t_white, 4), music=round(t_rel, 4), ms=round(1000 * (t_rel - t_white), 1), to_the_frame=False, by='construction', kind='release'),
                          dict(what='the harmony comes to rest on its last chord, E (no cue: where it falls)', cue=None, music=round(t_rel - (rel - on17) - hold_edit, 3), ms=None, to_the_frame=False)],
                ducks=log, fades=dict(in_s=(0.06 if OPT['hush'] == 'empty' else 0.5), ring_out_s=NOV['ring_fade']), notes=notes, fall_cue=fall_cue_what, edits_weighed=sorted(emeas.values(), key=lambda v: v['cost']),
                why='His own words bring the music back, and from there nothing the hall says can stop it: it ducks under the verdict and goes on. The basses wait for the fall. ' + (
                    'The piece ends as it was written, on a chord that does not resolve, and the white is what is left.' if not new_way else
                    'They come as he steps back and are gone as her hand misses his; the strings go on alone under what is left; the last memory has the tune it had; and the orchestra comes back for the three words and stops on a chord that does not resolve. The white is what is left.'))

def cue_embrace(film, R, lines):
    """G. My Love Language alone in the last memory, the embrace, AS IT SOUNDED IN THE CORRIDOR: in step with what the memory shows. A memory is cut in
    with the room and the events of the instant it shows (src/film/cues.js, part m); so is its music: the statement's attack falls on his hand laid on her
    shoulder inside the memory (the corridor's own `pat`, which the sheet repeats in the memory; else placed by the memory's source page), as it did
    under cue B. If the memory does not hold the touch, the tune is cut in where it stood at the instant the memory shows; if that cannot be told, its
    statement begins on the memory's first frame. It ends with the memory (a tail of a fifth of a second under the orchestra's return)."""
    y, M = R['love']; m = embrace_memory(film)
    if m is None: raise Skip('no long last memory in the cue sheet (the embrace): the last part is laid as for the first ending')
    a_, b_ = float(m['a']), float(m['b']); pat, emb = first_touch(film); t_touch = None; how = ''
    inm = [e for e in film.events if e.get('memory') and e.get('scene') == m['name'] and e.get('type') in ('pat', 'touch', 'hug', 'embrace') and a_ - 1e-6 <= e['t'] < b_]
    if inm: t_touch = float(inm[0]['t']); how = 'his hand laid on her shoulder INSIDE the memory (the corridor\'s cue `%s`, which the sheet repeats in `%s`)' % (inm[0]['type'], m['name'])
    elif pat is not None and pat.get('page') is not None and m.get('src') and m.get('of') == pat.get('scene'):
        t_touch = a_ + (float(pat['page']) - float(m['src'][0])); how = 'where the memory\'s own source page puts the hand on her shoulder (%.2f s %s the memory\'s first frame)' % (abs(t_touch - a_), 'after' if t_touch >= a_ else 'before')
    if t_touch is None or not (a_ - 6.0 <= t_touch <= b_ - 0.8):
        if t_touch is not None: say('G: the touch lies %.2f s from the memory\'s first frame, outside what the tune can follow: the statement begins on the memory\'s first frame' % (t_touch - a_))
        t_touch = a_ + 1.0 / film.fps; how = 'the memory\'s second frame (what it shows does not hold the touch)'
    rec_a = M['statement'] + (a_ - t_touch); rec_b = M['statement'] + (b_ - t_touch) + 0.2; f0 = a_
    if rec_a < 0: f0 = a_ - rec_a; rec_a = 0.0
    au = y[int(round(rec_a * SR)):int(round(rec_b * SR))].astype(np.float32).copy(); au *= np.float32(db(GAIN['memory'])); au = fade(au, int(0.03 * SR), 0)
    nt = int(0.2 * SR); au[-nt:] *= die_away(nt, -6.0, 250.0)[:, None]; log = []
    au = mannered(au, f0, film, lines, own=(t_touch,), log=log)
    return dict(id='G', name='embrace', recording='05', audio=au, t0=f0, what='My Love Language as it sounded in the corridor, alone in the last memory (`%s`): %s to %s' % (m['name'], mmss(rec_a, 2), mmss(rec_b - 0.2, 2)),
                segments=[dict(rec=[round(rec_a, 3), round(rec_b, 3)], film=[round(f0, 3), round(b_ + 0.2, 3)], gain_db=GAIN['memory'])],
                landings=[dict(what='the statement\'s attack on %s' % how, cue=round(t_touch, 4), music=round(t_touch, 4), ms=0.0, to_the_frame=bool(a_ + 0.1 <= t_touch <= b_ - 0.3), by='construction', kind='pluck')],
                ducks=log, fades=dict(in_s=0.03, out_s=0.2), memory=dict(name=m['name'], film=[round(a_, 4), round(b_, 4)], of=m.get('of'), src=m.get('src')),
                why='The last thing he sees is the first warm thing in the film, and it has the sound it had: the orchestra stops for it, the tune says its name on his hand as it did in the corridor, and the memory is cut off with it.')

def cue_card(film, R, lines):
    """F. My Love Language's last cadence (A minor, B, E), alone in the white. Its first chord 3.8 s after the white begins (two seconds of November's ring,
    two of nothing); never less than 2.5 s after. ON A LONG CARD (the cadence would leave more than 3 s of nothing before the film ends: round 1 left 8.7 s
    of digital silence under a card that was still coming up) it is laid later: its last E struck as the card's last line comes up, if the sheet says when
    that is (a cue in the white named `lastline`, `last-line`, `card-last` or `cardline`: asked of the sound builders); else so that its ring ends 2 s
    before the film does."""
    y, M = R['love']; wh = film.sp('white'); t_white = float(wh[0]['a']) if wh else None
    pre = M['closing_am'] - (M['closing_foot'] - 0.008); rec_in = M['closing_am'] - pre; ln = M['ring_end'] - rec_in      # (round 3) entered 8 ms before the chord begins to be struck, on a fade of 5 ms (round 2: 60 ms before its attack on a fade of 50:
                                                                             # the chord before it, still ringing at -28 dBFS, was heard to swell for a twentieth of a second before the cadence: the second measurer's finding 4)
    if t_white is None: raise Skip('no white in the cue sheet: nowhere for the card\'s cadence')
    t0 = min(t_white + 3.8 - pre, film.D - 0.17 - ln); how = '3.8 s after the white begins'; by = 'arithmetic'
    if t0 < t_white + 2.5 - pre: raise Skip('the card is too short for the cadence (it would begin %.1f s after the white began; 2.5 s of nothing are wanted first)' % (t0 + pre - t_white))
    if film.D - 0.17 - (t0 + ln) > 3.0:
        m_ = film.moment(('lastline', 'last-line', 'card-last', 'cardline'), 'white'); line = m_[0] if m_ is not None else None      # (round 3: found as every scene cue is found: an event, a picture entry or a note)
        t_late = film.D - 2.0 - ln; t_was = t0
        if line is not None and t_white + 3.8 - pre <= line - (M['last_e'] - rec_in) <= film.D - 0.17 - ln: t0 = line - (M['last_e'] - rec_in); how = 'its last E struck as the card\'s last line comes up (%.2f s: %s)' % (line, m_[1]); by = 'cue'
        else: t0 = max(t0, t_late); how = 'a long card: laid so that its ring ends 2 s before the film does (its first chord %.1f s after the white begins; the sheet does not say when the card\'s last line comes up)' % (t0 + pre - t_white)
        say('F: the card is long (%.1f s of white): the cadence is laid %.1f s later than 3.8 s after the white, %s%s' % (film.D - t_white, t0 - t_was, how, '. BY ARITHMETIC, NOT BY A CUE: nothing in the white is cued yet (asked of the sound builders: `quote`, `quote-by`, `lastline`, `ink-out`); --card-on <a cue of the white> puts it on one' if by == 'arithmetic' else ''))
    if OPT['card_on']:
        # (round 3) --card-on NAME[:last]: the cadence's first chord (A minor), or with `:last` its last note (E), on a cue of the white scene's own cue list, found as every
        # scene cue is found (an event, a picture entry, or the note src/film/cues.js writes for a cue it makes no sound for): the picture checker's finding 2 of round 2
        nm, _, which = str(OPT['card_on']).partition(':'); m_ = film.moment((nm,), 'white'); at = (M['last_e'] - rec_in) if which == 'last' else pre
        if m_ is None: say('F: --card-on %s: the white has no cue of that name in this sheet (events, picture entries, notes): the cadence stays where it was (%s)' % (nm, how))
        elif not (t_white + 2.5 - pre <= m_[0] - at <= film.D - 0.17 - ln): say('F: --card-on %s: that cue (%.2f s) would put the cadence before 2.5 s of white have passed or past the film\'s end: it stays where it was (%s)' % (OPT['card_on'], m_[0], how))
        else: t0 = m_[0] - at; how = 'its %s on the white\'s own cue `%s` (%.3f s: %s)' % ('last note (E)' if which == 'last' else 'first chord (A minor)', nm, m_[0], m_[1]); by = 'cue'
    off = t0 - rec_in; rec_out = M['ring_end']
    a = y[int(round(rec_in * SR)):int(round(rec_out * SR))].astype(np.float32).copy(); a *= np.float32(db(GAIN['card'])); a = fade(a, int(0.005 * SR), int(0.5 * SR)); log = []
    a = mannered(a, t0, film, lines, log=log)
    return dict(id='F', name='card', recording='05', audio=a, t0=t0, what='My Love Language, its last cadence: %s to %s (A minor, B, E); %s' % (mmss(rec_in, 2), mmss(rec_out, 2), how),
                segments=[dict(rec=[round(rec_in, 3), round(rec_out, 3)], film=[round(t0, 3), round(rec_out + off, 3)], gain_db=GAIN['card'])],
                landings=[dict(what='its first chord, after the white began', cue=round(t_white, 3), music=round(t0 + pre, 3), ms=round(1000 * (t0 + pre - t_white), 1), to_the_frame=False),
                          dict(what='its last note (E) is struck', cue=None, music=round(t0 + (M['last_e'] - rec_in), 3), ms=None, to_the_frame=False),
                          dict(what='its last note has rung out, before the film ends', cue=round(film.D, 3), music=round(rec_out + off, 3), ms=round(1000 * (rec_out + off - film.D), 1), to_the_frame=False)],
                ducks=log, fades=dict(in_s=0.005, out_s=0.5, enters_before_the_chord_s=round(pre, 4)), placed=how, placed_by=by,
                why='November stops on E major, the chord that wants A minor, and gets silence. The first thing heard after it is A minor: in the other instrument, the one that was theirs in the corridor. It closes in E minor, and the film is over.')

CUES = (('A', cue_night), ('B', cue_them), ('C', cue_wink), ('D', cue_after), ('H', cue_hands), ('E', cue_decision), ('G', cue_embrace), ('F', cue_card))

def cut_name(cues_path, given=None):
    """The cut's name: as given, else from the folder the cue sheet lies in (out/audio_score_r2e -> r2e)."""
    if given: return given
    d = os.path.basename(os.path.dirname(os.path.abspath(cues_path)))
    for pre in ('audio_score_', 'audio_music_', 'audio_'):
        if d.startswith(pre): return d[len(pre):]
    return d or 'film'

def main():
    ap = argparse.ArgumentParser(description='Cut the film\'s music from the recordings and lay it on the cue sheet.')
    ap.add_argument('cues'); ap.add_argument('folder'); ap.add_argument('out_dir')
    ap.add_argument('--only', default=None, help='comma-separated cue letters to lay (default: all: A,B,C,D,E,G,F; H only with --hands tune)')
    ap.add_argument('--name', default=None, help='the cut\'s name, written into music_cues.json (default: from the cue sheet\'s folder: out/audio_score_r2e -> r2e)')
    ap.add_argument('--fall-on', choices=('off', 'step', 'foot'), default='off', help='the new ending: the whole orchestra comes in on the scene\'s cue `off`: HIS WEIGHT IS PAST THE EDGE, where the fall and its wind begin (default); on `step`: his foot BEGINS to leave the deck; on `foot`: his back foot is off the deck, if the scene cues that (`foot-off`: it does not yet)')
    ap.add_argument('--step-breath', choices=('none', 'wink', 'step'), default='none', help='the new ending: the strings let go on the scene\'s cue `wink` or `step` and there is NOTHING until the whole orchestra (default none: they run into it)')
    ap.add_argument('--after-hands', choices=('strings', 'nothing'), default='strings', help='the new ending: after the two hands the strings alone (default), or NOTHING until the first of the memories, where the strings come in')
    ap.add_argument('--return', dest='ret', choices=('hard', 'soft'), default='hard', help='the new ending: the orchestra\'s return after the embrace at full level on its first frame (default), or 6 dB down and whole by the end of its first bar')
    ap.add_argument('--hands', choices=('silent', 'tune'), default='silent', help='the two hands in the hall, before his words: silent (default), or the tune\'s statement on his palm coming to lie on her fingers (cue H)')
    ap.add_argument('--entry-lead', type=float, default=0.0, help='ms: lay the strings\' entry this long BEFORE his eyes open (default 0: its first trace on the frame; it is a bowed entry, half its size 49 ms later. 35 puts half its size about on the frame)')
    ap.add_argument('--card-on', default=None, help='NAME or NAME:last: the cadence\'s first chord (or its last note) on a cue of the white scene\'s own cue list, e.g. quote-by (default: by arithmetic: 3.8 s after the white, or on a long card so that its ring ends 2 s before the film)')
    ap.add_argument('--gain', default=None, help='levels for this cut, dB on the recording: name=value,... of GAIN (night_first night_out them wink hands solo_first solo entry build fall after memory card); build takes three: build=5/3.5/2')
    ap.add_argument('--release-on', choices=('span', 'whole'), default='span', help='the last chord is let go as the white scene begins (default: a third of a second after the picture is white all over, an overhang on purpose) or on the frame the picture is white all over')
    ap.add_argument('--hush', choices=('solo', 'empty'), default='solo', help='the hush before "I\'ve decided": the solo\'s last two notes in it, running into the strings as recorded (default), or left empty and the strings from nothing')
    ap.add_argument('--them-on', choices=('touch', 'embrace'), default='touch', help='the corridor: the statement on the first contact of his hand (default) or on the embrace, if the sheet cues one')
    ap.add_argument('--ending', choices=('through', 'cut'), default='through', help='(round 4, the owner\'s ninth and tenth blocks) through (default): November enters in the hush and PLAYS ON, uncut and unstretched, through the fall, the white and the card to the end of the film; G and F (the other recording) are not laid. cut: round 3\'s ending (joins, a stretch, the tune in the memory, the cadence on the card): for comparison only')
    ap.add_argument('--voice-dir', default=os.path.join(PROJECT, 'lab', 'v11', 'voice', 'out'), help='where the loudspeaker files\' word times are (read only)')
    a = ap.parse_args(); os.makedirs(a.out_dir, exist_ok=True); del SAY[:]
    OPT.update({'only': a.only, 'fall_on': a.fall_on, 'release_on': a.release_on, 'hush': a.hush, 'them_on': a.them_on, 'entry_lead': a.entry_lead, 'card_on': a.card_on, 'hands': a.hands, 'step_breath': a.step_breath, 'after_hands': a.after_hands, 'return': a.ret, 'gain': a.gain, 'ending': a.ending})
    for kv in [q for q in (a.gain or '').split(',') if q.strip()]:
        k_, _, v_ = kv.partition('='); k_ = k_.strip()
        if k_ not in GAIN: sys.exit('--gain: no level named `%s` (there are: %s)' % (k_, ' '.join(GAIN)))
        try: GAIN[k_] = tuple(float(q) for q in v_.split('/')) if isinstance(GAIN[k_], tuple) else float(v_)
        except ValueError: sys.exit('--gain: `%s` is not a number of dB' % kv)
        if isinstance(GAIN[k_], tuple) and len(GAIN[k_]) != 3: sys.exit('--gain: build takes three values: build=5/3.5/2')
    film = Film(a.cues); notes = []; skipped = []; lines = voice_lines(film, a.voice_dir); name = cut_name(a.cues, a.name)
    print('cut `%s`: %.3f s, %d samples; %d events, %d spans; %d spoken lines' % (name, film.D, film.n, len(film.events), len(film.spans), len(lines)))
    R = {}; src = {}
    for key, tab, meas in (('nov', NOV, measure_nov), ('love', LOVE, measure_love)):
        try:
            p = find_rec(a.folder, tab['prefix']); x = decode(p); R[key] = (x, meas(x, notes))
            src[tab['prefix']] = dict(file=os.path.basename(p), name=tab['name'], seconds=round(len(x) / SR, 3), samples=int(len(x)), md5_of_decoded_audio=hashlib.md5(x.tobytes()).hexdigest())
            print('  %s: %s, %s' % (tab['prefix'], tab['name'], mmss(len(x) / SR, 2)))
        except Skip as e: notes.append(str(e)); print('  ' + str(e))
    if 'nov' in R:
        M = R['nov'][1]; src['01']['measured'] = dict(entry=round(M['entry'], 4), release=round(M['release'], 4), table_entry=NOV['entry'], table_release=NOV['release'], bar=M['bar'],
                                                      pulse_from_grid_ms_at_each_bar_line=[round(1000 * float(v), 1) for v in M['pulse_offset']])
    if 'love' in R: src['05']['measured'] = {k: round(v, 4) for k, v in R['love'][1].items()}; src['05']['table'] = {k: LOVE[k] for k in ('first', 'second', 'statement', 'b_chord', 'closing_am', 'last_e')}
    Mx = np.zeros((film.n, 2), np.float32); laid = []; only = set(a.only.split(',')) if a.only else None
    for cid, fn in CUES:
        if only and cid not in only: continue
        if cid in ('G', 'F') and OPT['ending'] == 'through':             # (round 4) ONE recording from the ending's entry to the end of the film: nothing of the other recording after November has come in
            skipped.append(dict(id=cid, why='not laid: November plays through the ending (--ending through): no change of recording after the ending\'s music has begun', expected=True)); continue
        if cid == 'H' and OPT['hands'] != 'tune': continue                  # (the two hands in the hall are silent unless asked for)
        need = 'nov' if cid in ('A', 'D', 'E') else 'love'
        if need not in R: skipped.append(dict(id=cid, why='its recording was not found')); continue
        try: q = fn(film, R, lines)
        except Skip as e:
            skipped.append(dict(id=cid, why=str(e), expected=(cid == 'G'))); print('  %s %s: %s' % (cid, 'not laid' if cid == 'G' else 'SKIPPED', e)); continue      # (H is asked for by name: when it cannot be laid that is a failure of the check, like any other cue's)
        au = q.pop('audio'); i0, i1 = lay(Mx, au, q['t0']); q['film'] = [round(i0 / SR, 4), round(i1 / SR, 4)]; q['samples'] = [int(i0), int(i1)]
        if 'sounding' not in q: q['sounding'] = [q['film']]
        else: q['sounding'][-1][1] = min(q['sounding'][-1][1], q['film'][1])
        q['lufs'] = loud(au); q['peak_dbfs'] = round(float(to_db(np.max(np.abs(au)))), 2) if len(au) else None; del q['t0']; laid.append(q)
        print('  %s %-8s %8.3f .. %8.3f s   %s LUFS   %s' % (cid, q['name'], i0 / SR, i1 / SR, q['lufs'], q['what'][:150]))
    # one recording at a time: no two cues may sound together (a cross-fade apart: November's tail under the memory's tune, the tune's under the orchestra's return)
    laid.sort(key=lambda q: q['samples'][0]); overlaps = []; sp_all = sorted([(s_[0], s_[1], q['id']) for q in laid for s_ in q['sounding']])
    for p, q in zip(sp_all[:-1], sp_all[1:]):
        if q[0] < p[1] - (0.41 if {p[2], q[2]} == {'E', 'G'} else 0.0): overlaps.append('%s and %s sound together for %.3f s' % (p[2], q[2], p[1] - q[0]))
    for p, q in zip(sp_all[:-1], sp_all[1:]):                               # (round 4, the owner's ninth block) NO RECORDING BUTTS AGAINST ANOTHER: between any two stretches of music a second or more of nothing
        if OPT['ending'] == 'through' and 0.0 <= q[0] - p[1] < 1.0: overlaps.append('BUTT: %s stops at %.3f s and %s begins at %.3f s: only %.2f s of nothing between them (the rule is a second or more)' % (p[2], p[1], q[2], q[0], q[0] - p[1]))
    notes += overlaps
    for q in laid: notes += ['%s: %s' % (q['id'], n) for n in q.get('notes', [])]
    pk = float(np.max(np.abs(Mx))) if len(Mx) else 0.0
    if pk >= 1.0: notes.append('the music alone would clip (peak %.2f dBFS): scaled down' % to_db(pk)); Mx *= np.float32(0.985 / pk)
    out_wav = os.path.join(a.out_dir, 'music.wav'); write_wav24(out_wav, Mx)
    # (round 3) where the film can be cut into PARTS without cutting into music: the middle of every stretch of 3 s or more in which nothing is laid (the parts sent to the
    # owner were cut every 114 s: at 114.0 s inside cue C and at 342.0 s inside E: the picture checker's finding 8 of round 2; tools/cut_parts.sh is not the music's)
    snd_all = sorted([tuple(s_) for q in laid for s_ in q['sounding']]); parts = []; t_ = 0.0
    for (sa, sb) in snd_all + [(film.D, film.D)]:
        if sa - t_ >= 3.0 and t_ > 0.0 and sa < film.D: parts.append(dict(silence=[round(t_, 3), round(sa, 3)], cut_at=round(math.floor((t_ + sa) / 2.0 * film.fps) / film.fps, 4)))
        t_ = max(t_, sb)
    e = k_energy(Mx); rep = dict(_about='The film\'s music cut from the owner\'s recordings (tools/music/playlist_cut.py, round 3). Times are film seconds unless they say rec (seconds of the decoded recording).',
                                version=3, cut=name, cue_sheet=os.path.relpath(os.path.abspath(a.cues), PROJECT), cue_sheet_md5=hashlib.md5(open(a.cues, 'rb').read()).hexdigest(), duration=film.D, samples=film.n, sample_rate=SR, fps=film.fps, ffmpeg=ffmpeg_version(),
                                options=dict(OPT, only=a.only), recordings=src, gains_db=GAIN, manners=DUCK, spoken_lines=lines, cues=laid, skipped=skipped, notes=notes, said=list(SAY), part_cuts=parts,
                                music_wav=dict(file='music.wav', integrated_lufs=round(float(integrated(e)), 2), true_peak_dbtp=round(float(to_db(true_peak(Mx))), 2), sample_peak_dbfs=round(float(to_db(pk)), 2),
                                               seconds_with_music=round(float(np.mean(np.abs(Mx).max(axis=1) > 1e-5) * film.D), 1), md5=hashlib.md5(open(out_wav, 'rb').read()).hexdigest()))
    json.dump(rep, open(os.path.join(a.out_dir, 'music_cues.json'), 'w'), indent=1)
    print('wrote %s (%d samples, %.3f s; music in %.1f s of it; %.1f LUFS, true peak %.1f dBTP) and music_cues.json' % (out_wav, film.n, film.n / SR, rep['music_wav']['seconds_with_music'], rep['music_wav']['integrated_lufs'], rep['music_wav']['true_peak_dbtp']))
    print('  where the film can be cut into parts without cutting into music (film s, on a frame): ' + ', '.join('%.3f' % q['cut_at'] for q in parts))
    for s in skipped:
        if not s.get('expected'): print('  SKIPPED %s: %s' % (s['id'], s['why']))
    for s in notes: print('  NOTE: ' + s)
    for s in SAY: print('  SAID: ' + s)

if __name__ == '__main__':
    main()
