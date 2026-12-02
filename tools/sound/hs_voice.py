# hs_voice.py: the hall's loudspeaker in the soundtrack. One new cue type, 'voice', and the layer that plays it: a WAV made by
# lab/v11/voice/make_voice.py (speech through the horns of a room, with that room already on it) laid into the mix at a film time.
# Written for tools/sound as it stood on 29 Nov 2026 between 16:14 and 18:04 (make_sound.py md5 2d784ba9, then 34b4d318; hs_core.py
# dbdb5f89); it changes nothing there until the three lines below are added to make_sound.py.
#
#   CUE     { "t": 61.0, "type": "voice", "file": "b_instruction_hall", "gain": 1 }
#     t      film seconds at which the FILE begins: the relay's click as the line is keyed. The first word comes 0.42 s later
#            (each file's json has `t_first_word` and the time of every word).
#     file   a WAV in VOICE_DIR, with or without ".wav" (or a path from the project root, or an absolute path). 48 kHz stereo.
#     gain   linear, 1 = the file at the level it was made for (see LEVEL_DB). The cue loader holds gains to 0 .. 1.5.
#   and optionally
#     on     put a WORD at t instead of the file's start: "on": "Solve" (that word's first sound is at t), "on": "harm#2" (the second
#            "harm"), "on": 8 (the ninth word), "on": "speech" (the first word). Read from the json beside the WAV.
#     a, b   the line is heard only between these film times (a cut to another place ends it, with the film's own 60 ms cross-fade)
#     duck   dB: while this line is keyed the hall's bed (room tone, rain, crowd, tubes) is drawn down by this much and comes back
#            over a second after it.    score   dB: the same for the score (and its pulse). Both only if automation() below is wired
#            in (the optional fourth line). 0 or absent: left alone. With `a` / `b` the drawing down keeps to the stretch in which
#            the line is heard; where two cues draw the same thing down at the same instant (one line laid twice across a cut, a
#            tone keyed while the line before it lets go) the deeper of the two counts, not their sum. `duck` does nothing in the
#            cell, the corridor or the shaft: the hall's bed is not heard there.
#
#   LAYER   'voice': (n, 2) float32, every voice cue's file at its time and gain. The files carry their own room (the hall's 24
#           horns and its reverberation, or the corridor through the cell's door): the layer adds nothing and is not in
#           make_sound.HALL_LAYERS, so a line spoken into the cell is heard in the cell.
#   LEVEL   The files are written at the loudness they are to have in the FINISHED film (make_voice.py: e.g. line b faint is
#           -24 LUFS against the film's -16). make_sound.py's master lifts the whole mix by its static gain (+8.85 dB for v10:
#           out/audio_v10/halden_mix.json), so the layer goes in 8.85 dB down and comes out where it was made. What is fixed by
#           this is the voice against the film's own room (rain -30 dB, room tone -34 dB in LEVEL_DB), and that is what the
#           intelligibility tests in lab/v11/voice/README.md were made in; if the master's gain for v11 differs from v10's, voice
#           and room move together.
#
# THE THREE LINES for tools/sound/make_sound.py (they are the whole patch; a cue file without 'voice' cues is rendered exactly as before):
#   1. after   `import hs_layers, hs_score, hs_scenes`                                   add
#          import hs_voice
#      (with hs_voice.py copied into tools/sound/, so that a snapshot of tools/ carries it)
#   2. after   `LEVEL_DB.update({'outside': -30.5, 'cell': -15.0, 'heavy': -11.0, 'order': -13.0, 'body': -15.0})`      add
#          FUNCS.update(hs_voice.LAYERS); LEVEL_DB.update(hs_voice.LEVEL_DB)
#   3. in layers_for(), replace   `return ORDER + hs_scenes.active(cues)`   by
#          return ORDER + hs_scenes.active(cues) + hs_voice.active(cues)
#   and, only if a cue is to use "duck" or "score": 4. at the end of automation(), replace `return G` by     return hs_voice.automation(C, G)
#   lab/v11/voice/patch_make_sound.py holds these lines as data, shows them, and applies them to a folder.
# Importing this module adds 'voice' to hs_core.EVENT_TYPES (the cue loader drops types it does not know), so nothing in
# hs_core.py needs a change. lab/v11/voice/mix_demo.py applies exactly these lines to a COPY of tools/sound (in work/) and
# renders mixes with it: that is how they were tested.
import os, json, math, wave
import numpy as np
import hs_core
from hs_core import SR, CR, PROJECT, EDGE, smoothstep, place_window

if 'voice' not in hs_core.EVENT_TYPES: hs_core.EVENT_TYPES += ('voice',)

def _voice_dir():
    """Where the voice files are: $HALDEN_VOICE_DIR if set; else lab/v11/voice/out under the project this module's hs_core belongs to,
    or under a folder above it (a snapshot in versions/vNN has no lab/ of its own: the live project's is used)."""
    if os.environ.get('HALDEN_VOICE_DIR'): return os.environ['HALDEN_VOICE_DIR']
    d = PROJECT
    for _ in range(6):
        p = os.path.join(d, 'lab', 'v11', 'voice', 'out')
        if os.path.isdir(p): return p
        d = os.path.dirname(d)
    return os.path.join(PROJECT, 'lab', 'v11', 'voice', 'out')
VOICE_DIR = _voice_dir()
MASTER_GAIN_V10_DB = 8.85
LEVEL_DB = {'voice': -MASTER_GAIN_V10_DB}

def voice_path(name):
    """Where a cue's `file` is: as given (absolute, or from the project root), else in VOICE_DIR; '.wav' may be left off."""
    cands = []
    for base in (name, name + '.wav'):
        cands += [base] if os.path.isabs(base) else [os.path.join(VOICE_DIR, base), os.path.join(PROJECT, base)]
    for p in cands:
        if os.path.isfile(p): return p
    raise FileNotFoundError('voice cue: no file %r (looked in %s and from the project root)' % (name, hs_core.show(VOICE_DIR)))

_WAV = {}
def load(name):
    """(audio (n, 2) float32 at 48 kHz, the json beside it or {}). Cached."""
    p = voice_path(name)
    if p not in _WAV:
        with wave.open(p, 'rb') as w:
            ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes(); raw = w.readframes(n)
        if sr != SR: raise ValueError('%s is at %d Hz: the soundtrack is at %d (make_voice.py writes 48000)' % (p, sr, SR))
        if sw == 3:
            b = np.frombuffer(raw, np.uint8).reshape(-1, 3)
            x = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int8).astype(np.int32) << 16)).astype(np.float32) / 8388608.0
        elif sw == 2: x = np.frombuffer(raw, '<i2').astype(np.float32) / 32768.0
        else: raise ValueError('%s: %d-bit samples (16 or 24 expected)' % (p, 8 * sw))
        x = x.reshape(-1, ch); x = np.repeat(x, 2, axis=1) if ch == 1 else x[:, :2]
        j = os.path.splitext(p)[0] + '.json'; info = json.load(open(j)) if os.path.exists(j) else {}
        _WAV[p] = (x, info)
    return _WAV[p]

def word_time(info, on):
    """Seconds into the file at which the word named by a cue's `on` begins. on: 'speech' | a word | 'word#k' (its k-th
    occurrence, from 1) | an index into the json's words. Case and punctuation do not count."""
    words = info.get('words') or []
    if on == 'speech': return float(info.get('t_first_word', 0.0))
    if isinstance(on, (int, float)) and not isinstance(on, bool):
        if not 0 <= int(on) < len(words): raise ValueError('voice cue: "on": %r, but the line has %d words' % (on, len(words)))
        return float(words[int(on)]['t'])
    name, _, k = str(on).partition('#'); k = int(k) if k else 1; norm = lambda s: ''.join(c for c in s.lower() if c.isalnum())
    hits = [w for w in words if norm(w['w']) == norm(name)]
    if len(hits) < k: raise ValueError('voice cue: "on": %r is not in the line (%s)' % (on, ' '.join(w['w'] for w in words) or 'no word times in its json'))
    return float(hits[k - 1]['t'])

def resolve(e):
    """One voice cue -> (film time at which its file begins, the audio, its json)."""
    x, info = load(e['file']); t = float(e['t'])
    if e.get('on') is not None: t -= word_time(info, e['on'])
    return t, x, info

def layer_voice(C):
    """Every 'voice' cue: its file from its start time (or with the word named by `on` at t), times its gain; with `a` / `b`, only
    between those film times. Nominal: the files as written (their loudness in the finished film, with LEVEL_DB['voice'])."""
    n = C.n; out = np.zeros((n, 2), np.float32); D = C.dur
    for e in C.ev('voice'):
        t0, x, info = resolve(e); i = int(round(t0 * SR)); k0 = max(0, -i); i0 = max(i, 0); m = min(len(x) - k0, n - i0)
        if m <= 0: continue
        seg = x[k0:k0 + m] * np.float32(e['gain'])
        if e.get('a') is not None or e.get('b') is not None:
            u = (i0 + np.arange(m)) / SR; a = float(e['a']) if e.get('a') is not None else -1.0; b = float(e['b']) if e.get('b') is not None else D + 1.0
            seg = seg * place_window(u, a, b, D).astype(np.float32)[:, None]
        out[i0:i0 + m] += seg
    return out

def keyed(C):
    """[(film time the line is keyed, film time its key is let go, the cue)] for every voice cue (from each file's json; a file
    without one counts as keyed for its whole length). A cue's `a` / `b` (the line is heard only between them) bound both."""
    out = []
    for e in C.ev('voice'):
        t0, x, info = resolve(e); a, b = t0 + float(info.get('t_key_on', 0.0)), t0 + float(info.get('t_key_off', len(x) / SR))
        if e.get('a') is not None: a = max(a, float(e['a']))
        if e.get('b') is not None: b = min(b, float(e['b']))
        if b > a: out.append((a, b, e))
    return out

def automation(C, G):
    """The optional fourth line. For every voice cue that carries `duck` (dB): room tone, rain, crowd and the tubes are drawn down
    by that much from 0.3 s before the line is keyed (or, with `a`, before it is first heard), and come back over a second after
    its key is let go (or, with `b`, after the cut that ends it); `score` (dB) does the same to the score and its pulse. Where
    two cues overlap, the deeper one counts at each instant (the first version multiplied them: one line laid as two cues across
    a cut drew the room down twice). G: make_sound's dict of control-rate gain curves; returned changed (a cue file with neither
    key leaves it as it was, and one whose ducking cues do not overlap gives exactly what the first version gave)."""
    tc = C.tc(); K = keyed(C)
    for key, layers in (('duck', ('roomtone', 'rain', 'crowd', 'crt')), ('score', ('score', 'pulse'))):
        down = None
        for a, b, e in K:
            d = float(e.get(key) or 0.0)
            if d <= 0: continue
            amt = (1.0 - 10.0 ** (-d / 20.0)) * (smoothstep((tc - (a - 0.3)) / 0.5) * (1.0 - smoothstep((tc - b) / 1.0)))
            down = amt if down is None else np.maximum(down, amt)
        if down is None: continue
        for k in layers:
            if k in G: G[k] = G[k] * (1.0 - down)
    return G

LAYERS = {'voice': layer_voice}
NEEDS = {'voice': (('voice',), ())}
def active(cues):
    """['voice'] if the cue file has a voice cue, else [] (so a cue file made before this is rendered exactly as it was)."""
    return ['voice'] if any(e['type'] == 'voice' for e in cues['events']) else []
