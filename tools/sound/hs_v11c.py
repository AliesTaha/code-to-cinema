# hs_v11c.py: the sounds of v11's third round (the film as the owner's eighth block re-made it, 30 Nov: her fight, the blow, the files, the
# fall), in the manner of hs_v11.py and hs_v11b.py: everything is computed from noise and sinusoids, nothing is recorded, and the same cue
# file always gives the same audio. Every cue is written by src/film/cues.js (its block "round three"), which reads it off the running film.
# The hand-over is lab/v11/sound3/README.md. Nobody has listened to any of this: what each sound IS is written beside it, and the check
# (tools/sound/check_v11.py, "Round three") measures where it lies and how hard it is.
#
#   from hs_v11c import LAYERS, active, well_extra
#
# LAYERS
#   struggle  bodies that meet in the hall, away from the keys (a hall layer: not heard in another place):
#             'blow' { by 'fist' }      THE BLOW: a shut fist on a helmet. Two knuckles, hard on hard; a struck shell with a head in it (five
#                                       notes that the head damps in hundredths of a second); the head thrown over (a weight that falls
#                                       from 108 to 58 Hz); the visor shaken once in its gasket. No arm through the air before it.
#             'blow' { kind 'floor' }   her helmet on the hall's floor: a shell on stone. The crack (brighter and harder than a fist: stone
#                                       does not give), the shell left to ring (nothing holds it: longer than under a fist), the slab under
#                                       it, one small bounce; and the hall answers it, which a blow at a desk hardly gets.
#             'thud' { r3, part }       a body thrown down is three landings: 'hip' (a pelvis plate: the lowest and heaviest), 'shoulder'
#                                       (smaller, 40 ms later), then the helmet (the 'blow' above). 'hand': a flat hand to the floor.
#                                       'elbow': an arm that gives.
#             span 'bslide' { v }       the slide after it: a shell over polished concrete, as fast as the picture's own hips go
#             'grip' { r3, kind }       a hand closes on a limb (the voice piece's own grip), `hands` 2: both, 25 ms apart; 'waist': two
#                                       palms on a shell and the fingers going round; 'arm': a black hand on a white arm, heavier
#             span 'creak' { v }        hard shells that grip each other and are pulled: stick and slip, a train of small cracks whose rate
#                                       and level follow the load (`v`: 0..1 over the span)
#             span 'skid' { v }         feet dragged over the floor while they are down: a squeal that the floor's polish gives a shell
#             span 'lampswing' { v }, span 'penroll' { v }   what the blow moves on its desk: the lamp's head swinging on its stem (its joint,
#                                       next to nothing), the pen rolling and rocking to rest (a facet at a time)
#             span 'fbuzz'              THE TELEPHONE in the incident file. The room is silent; the glass is not: what a terminal gives out of
#                                       a telephone that buzzes on a quilt is what its own small paper cone (the one its alarm speaks through)
#                                       can carry of it: no fundamental, the upper teeth of the buzz, thin and near. When the call ends:
#                                       nothing (the cue `fcallend` is a mark, not a sound).
#   and into the shaft (hs_v11.layer_well calls well_extra): the ending as end3 re-made it.
#             'pdoor'                   she throws a steel door open: the bar under her hands, the leaf against its stop
#             'pstep' { floor 'stairs' }  her feet down steel stairs (each tread its own pitch); { rate }: a footfall the film shows slowed
#                                       is lower, longer and softer by that much
#             'blow' { kind 'catch' }   her chest meets a black forearm at a run: a chest plate struck, and a body stopped
#             'blow' { kind 'strike' }  the heel of her hand in a visor: glass, small and very hard
#             'grip' { kind 'grab' | 'wrap' | 'again' }, span 'creak', span 'skid' (three bodies that skid to a stand on the grating)
#             'thud' { kind 'rail' }    a black body thrown back against the handrail: the rail rings
#             'shove' { kind 'kick' }   both her feet on its chest plate (the scene's own cue `shove`: there is no other shove in this ending)
#             'thud' { kind 'her-lands' }             she comes down out of its arms: the deck takes her weight (her two feet are footfalls)
#             'thud' { kind 'her-body-on-grating' }   her whole shell on the grating at the lip: the hardest sound of the ending. Then nothing.
#             'wink'                    the wink on the gangway: the tick of the hall's wink, in the shaft
# MARKS (hs_core.MARK_TYPES): moments of the picture that make NO sound and are cued so that the tools that lay music can hang on them:
#   stepback (kind 'step': his foot begins to leave the deck; no foot lands), footoff (kind 'foot-off': his back foot is off it), off (his weight is past the edge:
#   the wind begins), still, reach,
#   snapout, words (a word lights in a visor), quote, quoteby, card, lastline, inkout (the white), fcallend (the call ends).
# SPANS read by make_sound.automation(): 'stun' (the twelve frames after the blow: the room holds its breath), 'alone' (nothing but her), 'dazed' (her head
#   has struck the floor: while her eyes are dim the hall is not there).
import math
import numpy as np
import hs_core
from hs_core import *
import hs_scenes, hs_new
from hs_layers import Ctx

EVENTS = ('pdoor',)
MARKS = ('stepback', 'footoff', 'off', 'still', 'reach', 'snapout', 'words', 'quote', 'quoteby', 'card', 'lastline', 'inkout', 'fcallend')
SPANS = ('creak', 'skid', 'bslide', 'fbuzz', 'stun', 'alone', 'dazed', 'lampswing', 'penroll')
hs_core.EVENT_TYPES += tuple(k for k in EVENTS if k not in hs_core.EVENT_TYPES)
hs_core.SPAN_TYPES += tuple(k for k in SPANS if k not in hs_core.SPAN_TYPES)
hs_core.MARK_TYPES = tuple(getattr(hs_core, 'MARK_TYPES', ())) + tuple(k for k in MARKS if k not in getattr(hs_core, 'MARK_TYPES', ()))

def is_r3(e):
    """An event of round three that the older layers must leave alone (hs_v11.layer_desk, hs_v11b.layer_detail): one that carries `r3`, or lies in a place."""
    return bool(e.get('r3')) or e.get('room') in ('well', 'corridor', 'day')

def _counter():
    """Names for the randomness of the sounds of one layer: nth('struggle:grip:arm') -> 'struggle:grip:arm#0', '...#1', ...: a sound is numbered among the sounds
    of ITS OWN KIND that the layer makes, in the order of the film. (Not by its place in the list of all cues of its type: the check renders a layer again with one
    kind of cue alone (tools/sound/check_v11.py render_only), and a sound must come out the same there as in the mix: numbered among all the film's grips, the
    grips of the fight came out as other grips in that rendering and the check held nine of ten for masked (30 Nov, the build s3_3a). And not by its instant:
    then every re-timing of the film would give another fist, and the fist is tuned.)"""
    seen = {}
    def nth(name):
        k = seen.get(name, 0); seen[name] = k + 1; return '%s#%d' % (name, k)
    return nth

def _thump(L, f1, f0, tau_f, attack, tau):
    """A weight: a sine that falls from f1 to f0 (Hz) with time constant tau_f, comes up in `attack` and dies with `tau`."""
    v = np.arange(L) / SR
    return np.sin(2 * math.pi * (f0 * v + (f1 - f0) * tau_f * (1 - np.exp(-v / tau_f)))) * (1 - np.exp(-v / attack)) * np.exp(-v / tau)

def _norm(y): return y / (np.max(np.abs(y)) + 1e-12)

def _profile(s, L, key='v'):
    """A span's profile (`key`: values across the span, 0..1) as L audio samples; 1 everywhere without one."""
    v = np.asarray(s.get(key) or [1.0], np.float64)
    return np.clip(np.interp((np.arange(L) + 0.5) / L, (np.arange(len(v)) + 0.5) / len(v), v), 0.0, 1.5)

# ============================================================================================================== the kernels
# the weight under each of the two hardest sounds: a thump that falls from f1 to f0 Hz and dies with `tau` seconds; `low`: how much of the shell's own low notes
# lies over it. (Tuned with lab/v11/sound3/work/sim.py: the master holds every peak of the film to one ceiling, so how hard a blow measures over its first
# tenth of a second is a matter of how long its weight lasts under its crack, not of how high it is laid.)
# `drive`: how hard crack and weight are pressed into one body (_hard); `ring` (her helmet): how much longer than under a hand the shell rings on stone.
# As tuned on the cut of 30 Nov 11:00 (sim.py, then the build s3_3b): the fist -10.5 and her helmet -9.7 dBFS rms over the tenth of a second from the contact, the
# hardest other sound of contact before the fall -12.6 (the shutter's foot on its sill); alone, the fist's weight of spectrum lies at 266 Hz and her helmet's at 772.
FIST = {'f1': 108.0, 'f0': 58.0, 'tau': 0.16, 'low': 0.45, 'drive': 2.0}
HELM = {'f1': 82.0, 'f0': 50.0, 'tau': 0.12, 'head': 0.6, 'low': 0.3, 'drive': 2.5, 'ring': 1.6}
def _hard(y, drive):
    """A blow's crack laid over its weight, pressed into one body: y -> pk * tanh(drive * y / pk) / tanh(drive) (its peak stays where it was; everything under
    the peak comes up towards it: by drive / tanh(drive) at the bottom, 6 dB for a drive of 2). What is struck hard enough gives: the crack no longer stands
    on top of the weight as a spike that the master's limiter would duck the whole blow for. drive 0: untouched."""
    if not drive: return np.asarray(y, np.float64)
    pk = float(np.max(np.abs(y))) + 1e-12; return pk * np.tanh(drive * np.asarray(y, np.float64) / pk) / math.tanh(drive)
def fist_helmet(rng):
    """THE BLOW: a shut black fist on the side of a white helmet. -> (crack, weight): two mono kernels that begin on the contact, each at peak 1
    (the layer sets their levels apart: the master's limiter holds both to one ceiling, lab/v11/sound2/README.md 3).
    crack: the foremost knuckle and, 1.3 ms later, the next (hard on hard: nothing gives); the helmet's shell, five notes from 372 Hz to 2.5 kHz
    that are gone in three hundredths of a second (a head is in it, and a lining: it knocks, it does not ring); the dull noise of the shell
    between them; the visor shaken once in its gasket, 9 ms after.
    weight: the head goes with the blow: a thump that falls from 108 to 58 Hz and dies in a ninth of a second, and the shell's own low note."""
    L = int(0.6 * SR); v = np.arange(L) / SR; y = np.zeros(L)
    place(y, 0.0, burst(4096, rng, 0.0011, 1200, 7000, attack=0.0001), 1.0); place(y, 0.0013, burst(4096, rng, 0.0014, 1000, 5600, attack=0.0001), 0.7)
    shell = modal(int(0.3 * SR), np.array([372, 590, 1010, 1680, 2530]) * rng.uniform(0.97, 1.03), [0.030, 0.022, 0.014, 0.009, 0.006], [1.0, 0.85, 0.6, 0.4, 0.25], phases=rng.uniform(0, 6.283, 5))
    place(y, 0.0, shell * np.minimum(np.arange(len(shell)) / 20.0, 1.0), 0.95)
    place(y, 0.0, burst(8192, rng, 0.012, 380, 2800, attack=0.0004), 0.55)
    visor = modal(int(0.2 * SR), [2250, 3480, 5150], [0.030, 0.02, 0.012], [0.5, 0.36, 0.2], phases=rng.uniform(0, 6.283, 3))
    place(y, 0.009, visor * np.minimum(np.arange(len(visor)) / 12.0, 1.0), 0.16); place(y, 0.009, burst(1024, rng, 0.0006, 2500, 9000), 0.1)
    wgt = _thump(L, FIST['f1'], FIST['f0'], 0.024, 0.002, FIST['tau']) + FIST['low'] * modal(L, [228 * rng.uniform(0.97, 1.03), 520], [0.055, 0.032], [1.0, 0.6]) * np.minimum(v / 0.0015, 1.0)
    return _norm(fade_end(y, 0.1)), _norm(fade_end(wgt, 0.1))

def helmet_floor(rng):
    """Her helmet on the hall's floor: a shell on stone, coming down at six metres a second. -> (crack, weight), each at peak 1.
    crack: the shell's edge on polished concrete (brighter and shorter than any hand: 1.5 to 9 kHz, nothing gives); the shell left to ring, five
    notes from 520 Hz to 3.4 kHz that last twice as long as under a fist (nothing is holding it); one small bounce 31 ms later.
    weight: the slab under it (a thump that falls from 82 to 50 Hz) and the head inside the shell (a lower, duller one, a little after)."""
    L = int(0.7 * SR); v = np.arange(L) / SR; y = np.zeros(L)
    place(y, 0.0, burst(4096, rng, 0.0016, 1500, 9000, attack=0.0001), 1.0)
    ring = modal(int(0.5 * SR), np.array([520, 870, 1390, 2250, 3400]) * rng.uniform(0.97, 1.03), np.array([0.046, 0.036, 0.023, 0.014, 0.009]) * HELM['ring'], [0.9, 1.0, 0.7, 0.45, 0.3], phases=rng.uniform(0, 6.283, 5))
    place(y, 0.0, ring * np.minimum(np.arange(len(ring)) / 16.0, 1.0), 0.9)
    place(y, 0.0, burst(8192, rng, 0.008, 500, 4200, attack=0.0003), 0.5)
    place(y, 0.031, burst(2048, rng, 0.0012, 1800, 8000, attack=0.0001), 0.28); place(y, 0.031, ring[:int(0.2 * SR)], 0.2)
    wgt = _thump(L, HELM['f1'], HELM['f0'], 0.02, 0.0015, HELM['tau']) + HELM['head'] * np.roll(_thump(L, 64.0, 44.0, 0.03, 0.004, HELM['tau'] * 1.45), int(0.004 * SR)) + HELM['low'] * modal(L, [142, 233], [0.05, 0.03], [1.0, 0.6]) * np.minimum(v / 0.002, 1.0)
    return _norm(fade_end(y, 0.1)), _norm(fade_end(wgt, 0.1))

BODY = {  # part: (contact: tau, f1, f2, level), (plate: freqs, taus, amps, level), (weight: f1, f0, tau, level)
    'hip':      ((0.0042, 300, 3200, 0.7), ([165, 290, 510, 930], [0.04, 0.03, 0.018, 0.01], [1.0, 0.8, 0.5, 0.3], 0.7), (74.0, 46.0, 0.095, 1.0)),
    'shoulder': ((0.003, 500, 4500, 0.8), ([240, 430, 760, 1300], [0.032, 0.024, 0.014, 0.008], [1.0, 0.8, 0.55, 0.3], 0.75), (88.0, 58.0, 0.06, 0.7)),
    'elbow':    ((0.002, 800, 5000, 0.9), ([420, 900, 1700], [0.018, 0.012, 0.007], [1.0, 0.6, 0.35], 0.6), (110.0, 80.0, 0.03, 0.35)),
    'hand':     ((0.0025, 700, 5500, 1.0), ([330, 760], [0.016, 0.009], [1.0, 0.5], 0.4), (120.0, 90.0, 0.02, 0.15)),
}
def body_floor(rng, part='hip'):
    """One landing of a body thrown down on the hall's floor: a plate of its shell on polished concrete, and the weight that comes with it.
    -> mono, peak 1. 'hip': the pelvis plate, the lowest and the heaviest; 'shoulder': smaller, brighter; 'elbow': an arm that gives; 'hand': a flat hand."""
    (ct, cf1, cf2, cl), (pf, pt, pa, pl), (w1, w0, wt, wl) = BODY.get(part, BODY['hip']); L = int(0.5 * SR); v = np.arange(L) / SR
    y = cl * np.pad(burst(8192, rng, ct, cf1, cf2, attack=0.0003), (0, L - 8192))
    y += pl * modal(L, np.array(pf) * rng.uniform(0.96, 1.04), pt, pa, phases=rng.uniform(0, 6.283, len(pf))) * np.minimum(v / 0.0015, 1.0)
    y += wl * _thump(L, w1, w0, 0.02, 0.002, wt)
    return _norm(fade_end(y, 0.1))

def creak(rng, dur, load=None):
    """Hard shells that grip each other and are pulled apart or twisted: stick and slip. A train of small cracks, each a plate let go by a hair (two
    notes of a shell between 700 Hz and 2.6 kHz, gone in four thousandths of a second), 35 to 150 of them a second: more of them and harder as
    the load grows (`load`: 0..1 across `dur`; none: a swell). Never regular: it catches and lets go. -> mono, `dur` + 0.05 s, RMS about 1 where the load is 1."""
    L = int((dur + 0.05) * SR); ld = np.sin(math.pi * np.clip(np.arange(L) / max(1, int(dur * SR)), 0, 1)) ** 0.7 if load is None else np.asarray(load, np.float64)
    if len(ld) != L: ld = np.interp(np.arange(L) / L, (np.arange(len(ld)) + 0.5) / len(ld), ld)
    y = np.zeros(L); t = 0.0; fa = rng.uniform(760, 1100); fb = rng.uniform(1700, 2600); k1 = modal(600, [fa, fb], [0.004, 0.003], [1.0, 0.6]); k2 = modal(600, [fa * 1.19, fb * 0.87], [0.0035, 0.0028], [1.0, 0.7])
    while t < dur:
        i = min(L - 1, int(t * SR)); a = float(ld[i])
        if a > 0.03:
            k = (k1 if rng.random() < 0.6 else k2) * rng.uniform(0.4, 1.0) * a ** 0.8; m = min(len(k), L - i); y[i:i + m] += k[:m]
        rate = 35.0 + 115.0 * a ** 1.3; t += rng.exponential(1.0 / rate) * 0.6 + 0.4 / rate
    y += 0.25 * noise_shaped(L, rng, lambda f: bp(f, 900, 3600, 2) * (1 + 1.2 * bell(f, 1500, 4.0)))[:, 0] * ld
    hot = ld > 0.5
    return y / (rms(y[hot]) + 1e-9 if hot.any() else rms(y) + 1e-9)

def skid(rng, L, speed, floor='concrete'):
    """Feet dragged over a floor while they are down. speed: 0..1 at every sample. 'concrete' (the hall's polished floor): a shell's sole chatters and
    squeals, a narrow note near 2 kHz that wanders with the speed over a dull rub. 'grating': it ticks over the bars instead (33 mm apart), and the
    panel rubs under it. -> mono, RMS about 1 where the speed is 1."""
    sp = np.clip(np.asarray(speed, np.float64), 0.0, 1.5); q = np.arange(L) / SR
    if floor == 'grating':
        bars = np.maximum(0.0, np.sin(2 * math.pi * np.cumsum(0.4 + 2.2 * sp) / 0.033 / SR)) ** 4
        y = 0.8 * noise_shaped(L, rng, lambda f: bp(f, 900, 6500, 2) * (1 + 1.4 * bell(f, 1700, 5) + 1.0 * bell(f, 3100, 6)))[:, 0] * (0.35 + 0.65 * bars) + 0.5 * noise_shaped(L, rng, lambda f: bp(f, 180, 700, 2) * (1 + 1.2 * bell(f, 310, 5)))[:, 0] * bars
    else:
        fq = 1750.0 + 700.0 * sp + 120.0 * lfo(L, rng, 3.0, 12.0); ph = 2 * math.pi * np.cumsum(fq) / SR
        chat = np.maximum(0.0, np.sin(2 * math.pi * np.cumsum(28.0 + 60.0 * sp) / SR)) ** 2
        y = 0.55 * (np.sin(ph) + 0.4 * np.sin(2.01 * ph + 0.7)) * (0.3 + 0.7 * chat) + 0.8 * noise_shaped(L, rng, lambda f: bp(f, 700, 5200, 2) * (1 + 1.3 * bell(f, 1900, 3.0)))[:, 0] * (0.5 + 0.5 * chat) + 0.3 * noise_shaped(L, rng, lambda f: bp(f, 150, 520, 2))[:, 0]
    y = y * sp ** 0.8; hot = sp > 0.5
    return y / (rms(y[hot]) + 1e-9 if hot.any() else rms(y) + 1e-9)

def body_slide(rng, L, speed):
    """A shell sliding over polished concrete on its side: a broad dry hiss with the shell's own two notes in it and a low rub of the plates, as loud as it is
    fast (speed: 0..1 at every sample); it dies as the body comes to rest. -> mono, RMS about 1 where the speed is 1."""
    sp = np.clip(np.asarray(speed, np.float64), 0.0, 1.5)
    y = noise_shaped(L, rng, lambda f: bp(f, 600, 5500, 2) * (1 + 1.2 * bell(f, 1500, 3.0) + 0.8 * bell(f, 2900, 4.0)))[:, 0] * (0.75 + 0.25 * lfo(L, rng, 14.0, 45.0))
    y = (y + 0.45 * noise_shaped(L, rng, lambda f: bp(f, 140, 520, 2) * (1 + bell(f, 260, 4.0)))[:, 0]) * sp ** 0.9; hot = sp > 0.5
    return y / (rms(y[hot]) + 1e-9 if hot.any() else rms(y) + 1e-9)

def grip2(rng, kind='arm', hands=1):
    """A hand closes on a limb (the voice piece's own grip: thumb and fingers on the shell, the hand's lock, the shell's low answer). hands 2: both, 25 ms apart.
    'waist': two palms come on to a shell first (a soft low knock each) and then the fingers go round. 'arm': a black hand on a white arm, a weight under it.
    -> mono, peak 1; the first contact is at its start."""
    L = int(0.75 * SR); y = np.zeros(L)
    for h in range(max(1, int(hands))):
        dt = 0.025 * h; k, pre = hs_new.blow(rng, 'grip'); place(y, dt, k / hs_new.BLOW_PEAK['grip'], 1.0 if h == 0 else 0.85)
        if kind == 'waist': p, ppre = hs_new.blow(rng, 'pat'); i0 = int(ppre * SR); place(y, dt, p[i0:] / hs_new.BLOW_PEAK['pat'], 0.5)
    if kind == 'arm': y += 0.5 * np.pad(_thump(int(0.3 * SR), 96.0, 62.0, 0.02, 0.003, 0.05), (0, L - int(0.3 * SR)))
    return _norm(fade_end(y, 0.1))

def phone_buzz(rng, dur):
    """A telephone that buzzes on a quilt, as a terminal's small paper cone gives it out. The buzz itself is a motor's 172 Hz and its teeth; the cone
    (the one the terminal's alarm speaks through) carries nothing under 450 Hz, so what is heard is the upper teeth of it, thin, with the cone's own
    note near 900 Hz, a slow flutter (the thing creeps on the cloth) and the grain of a recording. It starts and stops as a motor does (15 and
    25 ms). -> mono, `dur` + 0.03 s, RMS about 1 while it buzzes."""
    L = int((dur + 0.03) * SR); v = np.arange(L) / SR; f0 = 172.0 * (1.0 + 0.006 * lfo(L, rng, 2.0, 9.0)); ph = 2 * math.pi * np.cumsum(f0) / SR
    y = sum(k ** -0.7 * np.sin(k * ph + rng.uniform(0, 6.283)) for k in range(1, 26))
    y = y * (1.0 + 0.18 * lfo(L, rng, 5.0, 11.0)) + 0.5 * noise_shaped(L, rng, lambda f: bp(f, 600, 3000, 2))[:, 0] * np.abs(np.sin(ph / 2)) ** 2
    y = fft_filter(y, lambda f: hp(f, 450, 3) * lp(f, 3200, 2) * (1 + 1.5 * bell(f, 900, 3.0)), pad=0.05)
    y *= np.clip(v / 0.015, 0, 1) * np.clip((dur - v) / 0.025, 0, 1)
    return y / (rms(y[int(0.05 * SR):max(int(0.05 * SR) + 1, int((dur - 0.05) * SR))]) + 1e-9)

# ================================================================================================================= struggle
# the peak of each inside the layer at gain 1 (hs_v11.TOUCH_LEVEL's scale: there a stamp peaks at 1.0, the hand across a helmet 0.6 over a weight of 1.1)
# (the hip and the shoulder are the two that come BEFORE the helmet, a frame apart: at 0.9 and 0.6 the hip was the hardest of the three by measurement and the
#  helmet the third. They are the lighter two now: what the ear is left with is the third)
LEVEL = {'fist': 0.8, 'fist_weight': 1.5, 'helmet': 1.0, 'helmet_weight': 1.5, 'hip': 0.45, 'shoulder': 0.32, 'elbow': 0.6, 'hand': 0.3, 'grip': 0.45, 'grip_arm': 0.6,
         'creak': 0.07, 'skid': 0.07, 'bslide': 0.10, 'fbuzz': 0.09, 'lampswing': 0.05, 'penroll': 0.07}
def layer_struggle(C):
    """Bodies that meet in the hall (see the header). Two paths: what happens AT a desk is close and dry, as the keys are (the desk's own short
    reflections, a little of the room); what happens on the floor of the aisle is heard as the lens has it (the cue's gain: 1 = 2.5 m) and
    answered by the hall, which is where a helmet on stone is as large as it is."""
    n = C.n; pad = 6 * SR; desk = np.zeros((n + pad, 2), np.float32); dry = np.zeros((n + pad, 2), np.float32); far = np.zeros((n + pad, 2), np.float32); send = np.zeros(n + pad, np.float32); cone = np.zeros((n + pad, 2), np.float32); nth = _counter()
    def floor_put(t, k, g, pan, level, wet=1.0):
        k = np.asarray(k, np.float32); near = float(np.clip((g - 0.3) / 0.4, 0.0, 1.0)); pan = float(np.clip(pan or 0.0, -1.0, 1.0))
        if near > 0: place(dry, t, k, level * g * near, pan)
        if near < 1: place(far, t, k, level * g * (1.0 - near), pan)
        place(send, t, k, level * wet * g ** 0.4)
    for i, e in enumerate(C.ev('blow')):
        pan = float(e.get('pan') or 0.0)
        if e.get('by') == 'fist':
            ck, wg = fist_helmet(C.rng(nth('struggle:fist')))
            place(desk, e['t'], _hard(LEVEL['fist'] * ck + LEVEL['fist_weight'] * wg, FIST['drive']).astype(np.float32), e['gain'], pan)
            place(send, e['t'], ck.astype(np.float32), 0.35 * LEVEL['fist'] * e['gain'])                 # the hall has its crack, a little: it was struck in a hall that is holding its breath
        elif e.get('kind') == 'floor' and e.get('r3'):
            ck, wg = helmet_floor(C.rng(nth('struggle:helmet'))); g = max(e['gain'], 0.75)
            floor_put(e['t'], _hard(LEVEL['helmet'] * ck + LEVEL['helmet_weight'] * wg, HELM['drive']), g, pan, 1.0, wet=0.5)
            place(send, e['t'], ck.astype(np.float32), 1.1 * LEVEL['helmet'] * g ** 0.4)       # the hall answers its crack more than its weight (1.6 against 0.5)
    for i, e in enumerate(C.ev('thud')):
        if not (e.get('r3') and e.get('room') is None): continue
        part = e.get('part') or 'hip'; floor_put(e['t'], body_floor(C.rng(nth('struggle:thud:' + part)), part), e['gain'], e.get('pan'), LEVEL.get(part, 0.6), wet=0.8)
    for i, e in enumerate(C.ev('grip')):
        if not (e.get('r3') and e.get('room') is None): continue
        kind = e.get('kind') or 'arm'; k = grip2(C.rng(nth('struggle:grip:' + kind)), 'waist' if kind == 'waist' else 'arm' if kind == 'arm' else 'hand', int(e.get('hands') or 1))
        (place(desk, e['t'], (LEVEL['grip'] * k).astype(np.float32), e['gain'], float(e.get('pan') or 0.0)) if e.get('at') == 'desk' else floor_put(e['t'], k, e['gain'], e.get('pan'), LEVEL['grip_arm' if kind == 'arm' else 'grip'], wet=0.5))
    for i, s in enumerate(C.sp('creak')):
        if s.get('room') is not None: continue
        d_ = s['b'] - s['a']
        if d_ < 0.03: continue
        L = int((d_ + 0.05) * SR); k = creak(C.rng(nth('struggle:creak:' + str(s.get('kind')))), d_, _profile(s, L) if s.get('v') else None)
        (place(desk, s['a'], (LEVEL['creak'] * k).astype(np.float32), s['gain'], float(s.get('pan') or 0.0)) if s.get('at') == 'desk' else floor_put(s['a'], k, s['gain'], s.get('pan'), LEVEL['creak'], wet=0.3))
    for i, s in enumerate(C.sp('skid')):
        if s.get('room') is not None: continue
        L = int((s['b'] - s['a']) * SR)
        if L < 256: continue
        k = skid(C.rng(nth('struggle:skid')), L, _profile(s, L)) * np.minimum(np.arange(L) / (0.01 * SR), 1.0) * np.minimum((L - np.arange(L)) / (0.02 * SR), 1.0)
        floor_put(s['a'], k, s['gain'], s.get('pan'), LEVEL['skid'], wet=0.4)
    for i, s in enumerate(C.sp('bslide')):
        L = int((s['b'] - s['a']) * SR)
        if L < 256: continue
        k = body_slide(C.rng(nth('struggle:slide')), L, _profile(s, L)) * np.minimum(np.arange(L) / (0.004 * SR), 1.0) * np.minimum((L - np.arange(L)) / (0.03 * SR), 1.0)
        floor_put(s['a'], k, max(s['gain'], 0.6), s.get('pan'), LEVEL['bslide'], wet=0.5)
    # ---- at its desk: what the blow moves, and the telephone in the file
    for i, s in enumerate(C.sp('lampswing')):
        # the lamp's head swings on its stem: at each turn of the swing the joint gives a small dry squeak (two notes, a few thousandths of a second), as hard as the swing is wide
        r = C.rng(nth('struggle:lamp')); L = int((s['b'] - s['a'] + 0.1) * SR); v = _profile(s, L); y = np.zeros(L); per = float(s.get('period') or 0.385) / 2.0; tk = per / 2.0
        while tk < s['b'] - s['a']:
            a = float(v[min(L - 1, int(tk * SR))])
            if a > 0.04: place(y, tk, modal(1440, [1480 * r.uniform(0.96, 1.04), 2630], [0.007, 0.004], [1.0, 0.5]) + 0.4 * burst(1440, r, 0.0008, 1500, 7000), a)
            tk += per
        place(desk, s['a'], (LEVEL['lampswing'] * y).astype(np.float32), s['gain'], -0.1)
    for i, s in enumerate(C.sp('penroll')):
        # the pen rolls over the desk and rocks to rest: a six-sided barrel on wood, a facet at a time (`n` of them over the span, crowding at its start: it slows)
        r = C.rng(nth('struggle:pen')); d_ = s['b'] - s['a']; L = int((d_ + 0.1) * SR); y = np.zeros(L); N = int(np.clip(s.get('n') or 8, 2, 30))
        for k in range(N):
            u = (k + 0.5) / N; tk = d_ * u ** 1.6
            place(y, tk, modal(960, [2900 * r.uniform(0.9, 1.1), 5100], [0.003, 0.002], [1.0, 0.5]) + 0.5 * burst(960, r, 0.0005, 2200, 9000), (1.0 - 0.7 * u) * r.uniform(0.6, 1.0))
        place(desk, s['a'], (LEVEL['penroll'] * y).astype(np.float32), s['gain'], 0.15)
    for i, s in enumerate(C.sp('fbuzz')):
        d_ = s['b'] - s['a']
        if d_ < 0.06: continue
        place(cone, s['a'], (LEVEL['fbuzz'] * phone_buzz(C.rng(nth('struggle:buzz')), d_)).astype(np.float32), s['gain'], -0.05)
    # (the telephone is not IN the room: it is on the glass, and what is heard of it is the terminal's cone a hand's breadth from the lens: dry, and gone the
    #  instant the call ends. Through the desk's reflections and the hall it rang on for half a second after "NO ANSWER": the build s3_3a)
    desk = desk[:n]; out = desk + 0.8 * convolve_ir(desk, desk_ir()) + 0.15 * convolve_ir(desk.mean(axis=1), hall_ir('near')) + cone[:n]
    if np.any(dry) or np.any(far) or np.any(send):
        out = out + dry[:n] + fft_filter(far[:n], lambda f: lp(f, 3800, 1)) + 1.9 * convolve_ir(send[:n], hall_ir('far'))
    return out.astype(np.float32)

# ===================================================================================================================== well
def _stretch(k, rate):
    """A kernel as the film shows it slowed: `rate` (0..1] of real time: lower and longer by that much, and softer (a sound's power thins as it is drawn out)."""
    rate = float(np.clip(rate, 0.08, 1.0))
    if rate > 0.97: return np.asarray(k, np.float64)
    m = int(len(k) / rate); return np.interp(np.arange(m) * rate, np.arange(len(k)), k) * rate ** 0.5

def stair_step(rng, i, weight=0.9):
    """A foot on a steel stair tread: the gangway's own footfall (hs_new.grate_step), each tread ringing a little higher than the one before (a flight
    of treads of one length rings like a scale that was never tuned), lighter: she is running down them. -> mono, peak 1."""
    k = hs_new.grate_step(rng, weight, i % 2); up = 1.0 + 0.07 * (i % 5)
    return _norm(np.interp(np.arange(int(len(k) / up)) * up, np.arange(len(k)), k))

def door_open(rng):
    """She throws a steel door open with both hands on its bar: the bar goes down against its stop and the latch lets go (a clack and its two notes);
    the leaf swings, and 0.26 s later meets its stop on the wall: sheet steel, a boom that falls from 92 to 58 Hz and the plate's own rattle,
    which lasts a third of a second. -> (mono, when the leaf strikes), peak 1 at the strike."""
    L = int(1.3 * SR); y = np.zeros(L); hit = 0.26
    place(y, 0.0, burst(4096, rng, 0.003, 600, 5000) + 0.8 * modal(4096, [640 * rng.uniform(0.96, 1.04), 1480, 2900], [0.02, 0.012, 0.006], [1.0, 0.6, 0.3]), 0.45)
    place(y, 0.02, 0.4 * burst(2048, rng, 0.001, 1500, 7000), 0.5)
    slam = _thump(int(0.8 * SR), 92.0, 58.0, 0.03, 0.002, 0.16) + 0.8 * modal(int(0.8 * SR), np.array([212, 478, 1090, 1730]) * rng.uniform(0.96, 1.04), [0.3, 0.2, 0.12, 0.07], [1.0, 0.7, 0.4, 0.25]) * np.minimum(np.arange(int(0.8 * SR)) / 60.0, 1.0)
    place(y, hit, slam + 0.7 * np.pad(burst(8192, rng, 0.006, 300, 3800, attack=0.0004), (0, int(0.8 * SR) - 8192)), 1.0)
    for dt in (0.03, 0.071, 0.13): place(y, hit + dt, burst(2048, rng, 0.0015, 900, 5000), 0.18)
    return _norm(fade_end(y, 0.15)), hit

def plate_hit(rng, hard=1.0, weight=1.0):
    """A chest plate struck by something that does not give, and the body behind it stopped (the gangway's hit of round two, with one edge): the plate's
    four notes that die in hundredths of a second, the edge of what struck it, and the weight, once (a thump that falls from 94 to 48 Hz). -> mono, peak 1."""
    Lh = int(0.9 * SR); q = np.arange(Lh) / SR
    shell = modal(Lh, [206 * rng.uniform(0.97, 1.03), 470, 985, 2080], [0.055, 0.036, 0.02, 0.01], [1.0, 0.8, 0.55, 0.3]) * np.minimum(q / 0.0015, 1.0)
    y = hard * (0.8 * shell + 0.9 * burst(Lh, rng, 0.005, 280, 4800, attack=0.0003)) / 1.4 + weight * _thump(Lh, 94.0, 48.0, 0.028, 0.0025, 0.14)
    return _norm(fade_end(y, 0.1))

def visor_strike(rng):
    """The heel of a small hard hand in a visor: glass in a gasket. A crack between 2 and 9 kHz with nothing soft in it, the pane's four notes (880 Hz to
    3.6 kHz, three hundredths of a second), the gasket's rattle 6 and 13 ms later, and a head knocked round (a short thump). -> mono, peak 1."""
    L = int(0.5 * SR); y = np.zeros(L)
    place(y, 0.0, burst(4096, rng, 0.0012, 2000, 9000, attack=0.0001), 1.0)
    pane = modal(int(0.25 * SR), np.array([880, 1450, 2300, 3600]) * rng.uniform(0.97, 1.03), [0.03, 0.02, 0.012, 0.008], [1.0, 0.8, 0.5, 0.3], phases=rng.uniform(0, 6.283, 4))
    place(y, 0.0, pane * np.minimum(np.arange(len(pane)) / 14.0, 1.0), 0.8)
    for dt, a in ((0.006, 0.2), (0.013, 0.1)): place(y, dt, burst(1024, rng, 0.0006, 2500, 9000), a)
    place(y, 0.0, _thump(int(0.3 * SR), 130.0, 80.0, 0.02, 0.002, 0.05), 0.45)
    return _norm(fade_end(y, 0.08))

def rail_hit(rng):
    """A black body thrown back against the gangway's handrail: a steel tube between its posts. It rings (a low note and four of its overtones, half a
    second: the one thing on the gangway that does ring), under a dull knock of shell on steel. -> mono, peak 1."""
    L = int(1.2 * SR); v = np.arange(L) / SR
    y = 0.7 * np.pad(burst(8192, rng, 0.005, 300, 3200, attack=0.0004), (0, L - 8192)) + 0.9 * modal(L, np.array([118, 236, 355, 590, 1180]) * rng.uniform(0.96, 1.04), [0.5, 0.4, 0.3, 0.2, 0.1], [0.8, 1.0, 0.6, 0.4, 0.2], phases=rng.uniform(0, 6.283, 5)) * np.minimum(v / 0.002, 1.0)
    y += 0.6 * _thump(L, 90.0, 56.0, 0.02, 0.002, 0.08)
    return _norm(fade_end(y, 0.2))

def deck_land(rng):
    """She comes down out of its arms on to the grating, both feet (her feet are footfalls of their own): the deck takes her weight. A boom that falls
    from 62 to 38 Hz, and the panel under her, three low notes that last a fifth of a second. -> mono, peak 1."""
    L = int(0.9 * SR); v = np.arange(L) / SR
    return _norm(fade_end(_thump(L, 62.0, 38.0, 0.03, 0.003, 0.16) + 0.5 * modal(L, [173, 291, 437], [0.2, 0.15, 0.1], [1.0, 0.7, 0.4], phases=rng.uniform(0, 6.283, 3)) * np.minimum(v / 0.003, 1.0), 0.15))

def body_grating(rng):
    """HER BODY COMES DOWN ON THE GRATING at the lip: a whole shell thrown flat on welded steel bars. -> (crash, weight), each at peak 1.
    crash: chest plate, forearms and the edge of a helmet, three contacts inside 22 ms (broad, 250 Hz to 7 kHz); the panel she lands on, seven notes
    from 97 Hz to 1.4 kHz that this once are let ring (nearly half a second: nothing stands on it); the panel chattering in its frame, five times
    in the next sixth of a second, each smaller.
    weight: the deck under her: a boom that falls from 56 to 34 Hz and dies in a fifth of a second."""
    L = int(1.4 * SR); v = np.arange(L) / SR; y = np.zeros(L)
    for dt, a in ((0.0, 1.0), (0.009, 0.7), (0.022, 0.55)): place(y, dt, burst(8192, rng, 0.006, 250, 7000, attack=0.0003), a)
    ring = modal(L, np.array([97, 173, 262, 388, 590, 913, 1370]) * rng.uniform(0.97, 1.03), [0.45, 0.4, 0.32, 0.25, 0.18, 0.12, 0.08], [0.5, 0.8, 1.0, 0.9, 0.7, 0.5, 0.3], phases=rng.uniform(0, 6.283, 7))
    y += 0.9 * ring * np.minimum(v / 0.002, 1.0)
    for k, dt in enumerate(np.cumsum(rng.uniform(0.018, 0.042, 5))): place(y, 0.03 + dt, burst(2048, rng, 0.0015, 800, 5200), 0.3 * 0.72 ** k)
    return _norm(fade_end(y, 0.2)), _norm(fade_end(_thump(L, 56.0, 34.0, 0.03, 0.003, 0.2), 0.2))

# (the shaft's layer goes into the mix 5 dB over the hall's struck sounds (it is not held back by mix.events_db and stands 2 dB higher): at 0.8, 0.6 and 0.4 the
#  catch, the rail and the hands that close on her measured as hard as the fist on his helmet. They are under it now: the two hardest sounds before the fall are his and hers)
WELL_LEVEL = {'pdoor': 0.9, 'catch': 0.6, 'strike': 0.7, 'rail': 0.45, 'grip': 0.28, 'kick': 0.75, 'her-lands': 0.7, 'body': 1.0, 'body_weight': 1.15, 'creak': 0.06, 'skid': 0.08, 'wink': 0.1}
def well_extra(C, R):
    """What the ending as end3 re-made it adds to the shaft, into the gangway's own room R (hs_v11._Room: the cue's gain is nearness to the lens). Every
    event may carry `rate` (the film shows it slowed: _stretch). Called by hs_v11.layer_well; a cue file without these cues adds nothing."""
    rt = lambda e: float(e.get('rate') or 1.0); pn = lambda e: float(e.get('pan') or 0.0); nth = _counter()
    for i, e in enumerate(x for x in C.ev('pdoor') if x.get('room') == 'well'):
        k, hit = door_open(C.rng(nth('well:door'))); R.put(e['t'], k, e['gain'], pn(e), level=WELL_LEVEL['pdoor'], wet=1.4)
    for i, e in enumerate(x for x in C.ev('blow') if x.get('room') == 'well'):
        r = C.rng(nth('well:blow:' + str(e.get('kind'))))
        if e.get('kind') == 'strike': R.put(e['t'], _stretch(visor_strike(r), rt(e)), e['gain'], pn(e), level=WELL_LEVEL['strike'])
        else: R.put(e['t'], _stretch(plate_hit(r, 1.0, 1.0), rt(e)), e['gain'], pn(e), level=WELL_LEVEL['catch'])
    for i, e in enumerate(x for x in C.ev('grip') if x.get('room') == 'well'):
        R.put(e['t'], _stretch(grip2(C.rng(nth('well:grip:' + str(e.get('kind')))), 'arm', int(e.get('hands') or 1)), rt(e)), e['gain'], pn(e), level=WELL_LEVEL['grip'])
    for i, e in enumerate(x for x in C.ev('thud') if x.get('room') == 'well'):
        r = C.rng(nth('well:thud:' + str(e.get('kind')))); kind = e.get('kind')
        if kind == 'rail': R.put(e['t'], _stretch(rail_hit(r), rt(e)), e['gain'], pn(e), level=WELL_LEVEL['rail'], wet=1.3)
        elif kind == 'her-lands': R.put(e['t'], _stretch(deck_land(r), rt(e)), e['gain'], pn(e), level=WELL_LEVEL['her-lands'])
        elif kind == 'her-body-on-grating':
            ck, wg = body_grating(r); g = max(e['gain'], 0.8)
            R.put(e['t'], _stretch(ck, rt(e)), g, pn(e), level=WELL_LEVEL['body'], wet=1.5); R.put(e['t'], _stretch(wg, rt(e)), g, pn(e), level=WELL_LEVEL['body_weight'], wet=0.6)
    for i, s in enumerate(x for x in C.sp('creak') if x.get('room') == 'well'):
        d_ = s['b'] - s['a']
        if d_ < 0.03: continue
        L = int((d_ + 0.05) * SR); R.put(s['a'], creak(C.rng(nth('well:creak:' + str(s.get('kind')))), d_, _profile(s, L) if s.get('v') else None), s['gain'], pn(s), level=WELL_LEVEL['creak'], wet=0.4)
    for i, s in enumerate(x for x in C.sp('skid') if x.get('room') == 'well'):
        L = int((s['b'] - s['a']) * SR)
        if L < 256: continue
        k = skid(C.rng(nth('well:skid')), L, _profile(s, L), 'grating') * np.minimum(np.arange(L) / (0.01 * SR), 1.0) * np.minimum((L - np.arange(L)) / (0.02 * SR), 1.0)
        R.put(s['a'], k, s['gain'], pn(s), level=WELL_LEVEL['skid'], wet=0.5)
    for i, e in enumerate(x for x in C.ev('shove') if x.get('room') == 'well' and x.get('kind') == 'kick'):
        # SHE KICKS IT OFF: both her soles on its chest plate, 14 ms apart (the plate's notes, each sole's hard edge, less of the weight: she is the lighter
        # of the two), and its own motors as it is thrown back (a short one, heard by how it stops)
        r = C.rng(nth('well:kick'))
        for dt, pn_ in ((0.0, -0.12), (0.014, 0.12)): R.put(e['t'] + dt, _stretch(plate_hit(r, 1.15, 0.55), rt(e)), e['gain'], pn(e) + pn_, level=WELL_LEVEL['kick'] * (1.0 if dt == 0 else 0.8))
        y = hs_scenes.servo(r, {'dur': 0.22, 'who': 'overseer', 'limb': 'armR', 'dir': -1, 'gain': 1.0}); R.put(e['t'] + 0.02, _stretch(y, rt(e)), e['gain'], pn(e), level=0.4)
    for i, e in enumerate(x for x in C.ev('wink') if x.get('room') == 'well'):
        r = C.rng(nth('well:wink')); y = modal(1440, [2650 * r.uniform(0.97, 1.03), 4100], [0.005, 0.003], [1.0, 0.5]) + 0.4 * burst(1440, r, 0.0004, 3000, 9000)
        R.put(e['t'], _norm(y), max(e['gain'], 0.7), pn(e), level=WELL_LEVEL['wink'], wet=0.3)

LAYERS = {'struggle': layer_struggle}
# level of the layer in the mix (dB on its nominal 1.0), in the manner of make_sound.LEVEL_DB: as the desk's own
LEVEL_DB = {'struggle': -13.0}
HALL_LAYERS = ('struggle',)
def active(cues):
    """The layers of this file that the cue file has anything for (none for a cue file made before round three)."""
    ev = cues['events']; sp = {s['type'] for s in cues['spans']}
    has = any((e['type'] == 'blow' and (e.get('by') == 'fist' or (e.get('kind') == 'floor' and e.get('r3')))) or (e['type'] in ('thud', 'grip') and e.get('r3') and e.get('room') is None) for e in ev)
    has = has or bool(sp & {'bslide', 'fbuzz', 'lampswing', 'penroll'}) or any(s['type'] in ('creak', 'skid') and s.get('room') is None for s in cues['spans'])
    return ['struggle'] if has else []
