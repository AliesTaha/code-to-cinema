# hs_v11.py: the sounds of v11, the fictional cut, one function per layer, in the manner of hs_layers.py and hs_scenes.py: everything
# is computed from noise and sinusoids, nothing is recorded, and the same cue file always gives the same audio.
#
#   from hs_v11 import LAYERS, active
#   x = LAYERS['corridor'](C)                  # (n, 2) float32 at 48 kHz, the whole film long (C = hs_layers.Ctx(cues))
#   active(cues)                               # the layers of this file that a cue file has anything for, in mix order
#
# Every cue is written by src/film/cues.js, which reads it off the running film: no time is typed in anywhere, here or there.
#
# LAYERS (and the cues each reads; the cue types are listed in make_sound.py)
#   corridor  span 'corridor': the cell block's corridor: concrete, wet, a hum. Its own air, drips; and what happens there: 'crelay'
#             (the lamp over a door changes), 'cbolt' (a door unlocks), span 'cdoor' (a door slides), 'cbuzz' (the overseer's
#             order), 'knock' (a fist lands on an arm: a knock on a shell), 'pat' (a hand laid on a shoulder), 'pservo' (an arm goes
#             out) and 'pstep' (a footfall on the concrete), each as near, as far to one side and as reverberant as the film's own
#             lens has it (the cue's gain, pan, dist).
#   well      span 'well': the storage shaft: a huge cold well, wind from below. Its own air; 'pstep' on the gangway's steel grating
#             (two overseers and the one they walk), 'release' (the hands on its arms open), 'pservo' (it turns round), 'pat' (two
#             palms arrive on its chest), 'shove', span 'wind' (the fall: the air past a falling body, following the picture's own
#             fall, with the tiers going by), 'eyesout' (its eyes go out: the fall is no longer heard).
#             Round two (lab/v11/sound2): span 'scrape' (it is dragged: its toes over the grating), a 'shove' and a 'pat' that carry `hit` (both palms
#             on its chest: one blow, its weight and its edge), a piece that carries `white` (the picture goes white: the sound loses its weight first); and in the corridor 'rattle' (a body
#             that laughs: its shell, no voice).
#   day       span 'day': the door to daylight, the first open air of the film: a wide soft wind, nothing far off, water dripping
#             from the lintel; 'pstep' on wet concrete (the three), 'pservo' (the smallest looks back).
#   desk      what happens at a candidate's desk, close: 'mouse' (the button down, and up), 'alarm' (the screen's own alarm as the
#             red box comes up), the incident files: 'fpage' (a page comes up), 'fstamp' (the rubber stamp; `heavy`: DECLINED),
#             'fred' (a page turns red for a frame), 'fline' (a line comes up); 'twirl' (the pen set turning, caught), span 'slide'
#             (the sheet drawn over the desk). And two bodies meeting there (lab/v11/touch): 'blow' (a hand across a helmet; kind
#             'pat': a forearm on a chest), 'grip' (a hand closes on an arm or on a hand), 'thud' (a hand down on the desk's edge),
#             'sitdown' (a body put down into its chair), 'lampout' (a desk lamp goes out).
#   sitting   the hall sits: 'signal' (the tone, unless the loudspeaker's own tone has been laid: `by: 'voice'`) and 'sitwave' (448
#             bodies down on their chairs and 448 chairs drawn in, each at its own instant and its own place, as the lens hears
#             them: a wave that runs from the board to the door).
# Sounds that tools/sound already had are used as they are (hs_scenes.py: the footstep's heel and sole, the wall buzzer, the servo;
# hs_layers.py's rooms), and so are those the piece lab/v11/voice made for these scenes (hs_new.py, taken in as its README says:
# a hand on a shell, a body and a chair, the mouse button, the terminal's alarm, a page on the glass, a step on steel grating, a
# cell door from outside, the corridor's and the shaft's own air and reverberation). What is new here is what the picture needed
# and nobody had: the stamp, the red frame, the wave of the hall sitting down, the fall as the film falls it, the day outside,
# the pen's twirl, the eyes going out; and that every one of these is placed by the lens.
# The owner asked for restraint: fewer, clearer sounds. Nothing here is louder or longer than its cause.
import math
import numpy as np
from hs_core import *
import hs_scenes, hs_new
import hs_v11c                # (round three: the ending as end3 re-made it adds to the shaft through hs_v11c.well_extra; importing it registers its cue types)
from hs_layers import Ctx

# ------------------------------------------------------------------------------------------------------------------- helpers
def _sub(C, spans):
    """A cue context with nothing in it but these spans (for a layer of hs_new.py that makes a place's own air from one span)."""
    return Ctx({'duration': C.dur, 'events': [], 'spans': sorted(spans, key=lambda s: s['a']), 'path': C.cues.get('path', '')})

def _window(C, t, pieces):
    """1 where the film is in one of these span pieces, 0 elsewhere; each cut as hard as the cue file says it is (hs_core.hard_edges:
    a memory is cut into the fall in 12 ms; one place is cut to another in 60). A piece that carries `out` (seconds: the picture's
    own fade to black at the end of its scene, as the cue sheet read it from the shot) goes out with the picture, over its last
    `out` seconds, by the same smooth ramp: when the picture is black the place is silent. `in` likewise: the place comes up
    with its picture, from nothing at the cut."""
    hard = hard_edges(C.cues); w = np.zeros(len(t))
    for s in pieces:
        i0 = max(0, int((s['a'] - 0.2) * SR)); i1 = min(len(t), int((s['b'] + 0.2) * SR) + 1)
        if i1 <= i0: continue
        p = place_window(t[i0:i1], s['a'], s['b'], C.dur, edge_at(hard, s['a']), edge_at(hard, s['b']))
        if s.get('in'):
            o = max(1e-3, min(float(s['in']), s['b'] - s['a'])); p = p * smoothstep((t[i0:i1] - s['a']) / o)
        if s.get('out'):
            # (`gone`, seconds: the picture is wholly black, or white, that long before the piece ends: the ramp is over by then, not only at the end)
            o = max(1e-3, min(float(s['out']), s['b'] - s['a'])); g = min(max(0.0, float(s.get('gone') or 0.0)), o - 1e-3)
            p = p * (1.0 - smoothstep((t[i0:i1] - (s['b'] - o)) / (o - g)))
        w[i0:i1] = np.maximum(w[i0:i1], p)
    return w

def _merge(ivs, tol=1e-3):
    out = []
    for a, b in sorted(ivs):
        if out and a <= out[-1][1] + tol: out[-1][1] = max(out[-1][1], b)
        else: out.append([a, b])
    return [tuple(x) for x in out]

class _Room:
    """What happens in one room, as the lens hears it. An event's gain is its nearness (1 = 2.5 m from the lens, 0.3 = far): a
    near one is heard directly, a far one dulled, and every one of them drives the room, which hardly cares how far off it is
    (the manner of hs_layers.layer_steps)."""
    def __init__(self, n, pad):
        self.n = n; self.dry = np.zeros((n + pad, 2), np.float32); self.far = np.zeros((n + pad, 2), np.float32); self.send = np.zeros(n + pad, np.float32)
    def put(self, t, k, g, pan=0.0, level=1.0, wet=1.0):
        k = np.asarray(k, np.float32); near = float(np.clip((g - 0.3) / 0.4, 0.0, 1.0)); pan = float(np.clip(pan or 0.0, -1.0, 1.0))
        if near > 0: place(self.dry, t, k, level * g * near, pan)
        if near < 1: place(self.far, t, k, level * g * (1.0 - near), pan)
        place(self.send, t, k, level * wet * g ** 0.4)
    def out(self, ir, wet_gain, far_lp=3200.0, cross=0.3):
        n = self.n; far = fft_filter(self.far[:n], lambda f: lp(f, far_lp, 1))
        return self.dry[:n] + far + np.float32(wet_gain) * convolve_ir(self.send[:n], ir, cross=cross)

def relay_click(rng):
    """Two contacts 7 ms apart and the lamp's glass as the filament changes (the cell's own relay, hs_scenes.layer_cell). Peak 1."""
    y = np.zeros(int(0.5 * SR))
    place(y, 0.0, 0.7 * burst(2400, rng, 0.0005, 1500, 8000) + modal(2400, [1250, 2700, 560], [0.006, 0.003, 0.012], [0.6, 0.35, 0.5]))
    place(y, 0.007, 0.7 * (0.7 * burst(2400, rng, 0.0005, 1500, 8000) + modal(2400, [1080, 2380, 500], [0.007, 0.003, 0.014], [0.6, 0.3, 0.5])))
    place(y, 0.11, modal(int(0.3 * SR), [3350, 4720], [0.05, 0.03], [0.05, 0.03]))
    return y / np.max(np.abs(y))

def bolt(rng):
    """A solenoid draws a door's bolt: a clack, the bolt's end seating 85 ms later, the weight of it in the frame, the door's plate
    ringing a little (the cell's own, hs_scenes.layer_cell). Peak 1."""
    Lk = int(0.9 * SR); v = np.arange(Lk) / SR; y = np.zeros(Lk)
    place(y, 0.0, 0.9 * burst(4096, rng, 0.003, 500, 4500) + modal(4096, [182, 418, 965, 2280], [0.07, 0.045, 0.028, 0.012], [0.9, 0.8, 0.55, 0.3]))
    place(y, 0.085, 0.5 * (0.7 * burst(4096, rng, 0.004, 400, 3000) + modal(4096, [150, 372, 840], [0.06, 0.04, 0.02], [0.9, 0.7, 0.4])))
    y += 0.55 * np.sin(2 * math.pi * (58 * v + 30 * 0.02 * (1 - np.exp(-v / 0.02)))) * (1 - np.exp(-v / 0.002)) * np.exp(-v / 0.09)
    y += modal(Lk, [311, 733, 1187], [0.22, 0.14, 0.09], [0.06, 0.04, 0.025]) * np.minimum(v / 0.004, 1.0)
    y = fade_end(y, 0.2); return y / np.max(np.abs(y))

def _steps(C, R, room, floor):
    """Every 'pstep' of one room into R. floor 'concrete': the film's footstep (hs_scenes.step_kernels: a heel, then the sole);
    'wet': the same with the film of water under it (a short slap of spray as the sole comes down); 'grating': the gangway's
    steel (hs_new.grate_step). An overseer is a third heavier. kind 'close' (a foot drawn up beside the other): the sole alone."""
    by = {}
    for e in C.ev('pstep'):
        if e.get('room') == room: by.setdefault(str(e.get('id') or e['who'] or 'hero'), []).append(e)
    for who, lst in sorted(by.items()):
        r = C.rng('%s:steps:%s' % (room, who)); heavy = lst[0]['who'] == 'overseer'; wgt = 1.38 if heavy else 1.0
        bank = None if floor == 'grating' else hs_scenes.step_kernels(r, int(0.3 * SR), weight=wgt)
        for i, e in enumerate(lst):
            foot = 1 if e.get('foot') == 'R' else 0 if e.get('foot') == 'L' else i % 2; g = e['gain'] * float(db(r.normal(0, 0.8))); pan = float(e.get('pan') or 0.0); close = e.get('kind') == 'close'
            if floor == 'grating':
                # (round two: level 0.36, was 0.5: 3 dB down, so that the HIT is the loudest thing on the gangway: lab/v11/sound2/README.md)
                # (round three: GLM 5.3 runs on it: smaller and lighter (0.9); `floor` 'stairs' on the cue: a steel stair tread, each its own pitch; `rate`: a
                #  footfall the film shows slowed is lower, longer and softer by that much)
                gw = 0.9 if lst[0]['who'] == 'glm53' else wgt
                k = hs_v11c.stair_step(C.rng('%s:sstep:%s:%d' % (room, who, i)), i, gw) if e.get('floor') == 'stairs' else hs_new.grate_step(C.rng('%s:gstep:%s:%d' % (room, who, i)), gw, foot)
                if e.get('rate'): k = hs_v11c._stretch(k, e['rate'])
                R.put(e['t'], (0.55 if close else 1.0) * k, g, pan, level=0.36)
                continue
            h, s = bank[foot][int(r.integers(5))]; dt = r.uniform(0.07, 0.092) if heavy else r.uniform(0.085, 0.115)
            if close: R.put(e['t'], s, g, pan, level=0.4); continue
            R.put(e['t'], h, g, pan, level=0.62); R.put(e['t'] + dt, s, g, pan, level=0.62)
            if floor == 'wet':
                sp = burst(int(0.12 * SR), r, r.uniform(0.014, 0.024), 1800, 7500, attack=0.004) + 0.4 * burst(int(0.12 * SR), r, 0.006, 600, 2400, attack=0.002)
                R.put(e['t'] + dt - 0.008, sp, g, pan, level=0.11)

def _servo(C, R, room, level=0.5):
    """Every 'pservo' of one room into R (hs_scenes.servo: a geared motor in a shell; an overseer's is a size larger)."""
    for i, e in enumerate(x for x in C.ev('pservo') if x.get('room') == room):
        y = hs_scenes.servo(C.rng('%s:servo%d' % (room, i)), e); R.put(e['t'] + hs_scenes.servo_lead(y, e), y, e['gain'], float(e.get('pan') or 0.0), level=level)

def _drips(L, rng, rate, lo=1100.0, hi=2600.0):
    """Water dripping somewhere near: `rate` drops a second, each a small struck plink (a drop into a film of water) and its tick.
    (L,) mono; a drop peaks at 0.3 to 1."""
    y = np.zeros(L); dur = L / SR
    for tk in np.sort(rng.uniform(0.0, dur, rng.poisson(rate * dur))):
        f = rng.uniform(lo, hi); k = modal(int(0.12 * SR), [f, f * rng.uniform(1.4, 1.9)], [rng.uniform(0.008, 0.02), 0.006], [1.0, 0.4]) * np.minimum(np.arange(int(0.12 * SR)) / 20.0, 1.0)
        k[:480] += 0.5 * burst(480, rng, 0.0006, 2500, 9000)
        place(y, tk, k / np.max(np.abs(k)), rng.uniform(0.3, 1.0))
    return y

# ================================================================================================================== corridor
def layer_corridor(C):
    """The cell block's corridor: concrete, wet, a hum (span 'corridor': the film is there, and nothing of the hall is heard).
    Its own air is lab/v11/voice's (hs_new.layer_corr: a long duct overhead, the ballasts of a row of lamps, the rain a long way
    off through the roof), and over it water drips from the wells in the ceiling, each drop answered by the corridor's two-second
    tail. What happens there, in the corridor's own long reflections (hs_new.corr_ir: the side walls an arm's length away):
      'crelay'  the lamp over a door goes from red to green (the cell's relay)        'cbolt'   its bolt is drawn
      span 'cdoor'  the door slides (hs_new.door_slide: heard from outside)            'cbuzz'   the overseer's order (the cell's wall buzzer)
      'knock'   a fist lands on an arm, in play: knuckles on a shell (hs_new.blow 'punch'); the cue's instant is the contact
      'pat'     a hand, an arm, laid on a shoulder (hs_new.blow 'pat')                 'pservo'  an arm goes out (hs_scenes.servo)
      'pstep'   a footfall on the concrete
    Every one of them carries the lens's own measure (src/film/cues.js hear()): gain = nearness, pan, dist. A memory of the corridor
    cut into the fall is a piece of this span a few frames long, cut hard, with whatever happened in those frames.
    Nominal: the air has an RMS of 0.05; the buzzer peaks at 1.0 at gain 1; a footfall at 0.62, the knock at 0.65, a door's roll 0.1."""
    n = C.n; D = C.dur; pieces = C.sp('corridor')
    if not pieces: return np.zeros((n, 2), np.float32)
    t = np.arange(n) / SR; w = _window(C, t, pieces)
    # the place's own air, made a second and a half wider than each piece (a memory of six frames has the air of a whole room), then cut to the pieces
    ext = _merge([(max(0.0, s['a'] - 1.5), min(D, s['b'] + 1.5)) for s in pieces])
    out = BED * hs_new.layer_corr(_sub(C, [{'type': 'corr', 'a': a, 'b': b, 'gain': 1.0} for a, b in ext])).astype(np.float32)      # (owner, 30 Nov: the bed is out, hs_core.BED: the duct, the ballasts, the far rain)
    R = _Room(n, 4 * SR)
    for si, (a, b) in enumerate(ext):                                                # wet: the wells in the ceiling drip
        L = int((b - a) * SR); r = C.rng('corridor:drips%d' % si); y = _drips(L, r, 0.55); pan = np.clip(0.5 * lfo(L, r, 0.05, 0.3), -0.8, 0.8); ang = (pan + 1) * (math.pi / 4)
        i0 = int(a * SR); m = min(L, n - i0); R.far[i0:i0 + m, 0] += (0.05 * math.sqrt(2) * np.cos(ang) * y)[:m]; R.far[i0:i0 + m, 1] += (0.05 * math.sqrt(2) * np.sin(ang) * y)[:m]; R.send[i0:i0 + m] += (0.05 * y)[:m]
    for i, e in enumerate(C.ev('crelay')): R.put(e['t'], relay_click(C.rng('corridor:relay%d' % i)), e['gain'], e.get('pan'), level=0.5)
    for i, e in enumerate(C.ev('cbolt')): R.put(e['t'], bolt(C.rng('corridor:bolt%d' % i)), e['gain'], e.get('pan'), level=0.85)
    for i, s in enumerate(C.sp('cdoor')): R.put(s['a'], hs_new.door_slide(C.rng('corridor:door%d' % i), s['b'] - s['a']), s['gain'], s.get('pan'), level=1.0)
    for i, e in enumerate(C.ev('cbuzz')): R.put(e['t'], hs_scenes.buzzer_small(C.rng('corridor:buzz%d' % i), float(e.get('dur') or 0.42)), e['gain'], e.get('pan'), level=1.0)
    for i, e in enumerate(x for x in C.ev('knock') if x.get('room') == 'corridor'):
        k, pre = hs_new.blow(C.rng('corridor:knock%d' % i), 'punch'); R.put(e['t'] - pre, k / hs_new.BLOW_PEAK['punch'], e['gain'], e.get('pan'), level=0.65)
    for i, e in enumerate(x for x in C.ev('pat') if x.get('room') == 'corridor'):
        k, pre = hs_new.blow(C.rng('corridor:pat%d' % i), 'pat')
        # (round three: `rate`: the film shows it slowed (the embrace, in the last memory of the fall, at 0.6 of its speed): lower, longer and softer by that much;
        #  what comes before the contact in the sound is longer too, so that the contact stays on the cue)
        if e.get('rate'): k = hs_v11c._stretch(k, e['rate']); pre = pre / float(np.clip(e['rate'], 0.08, 1.0))
        R.put(e['t'] - pre, k / hs_new.BLOW_PEAK['pat'], e['gain'], e.get('pan'), level=0.3)
    # (round two) 'rattle': a body that shakes with laughter where it stands (Kimi, after its punch). No voice: at the bottom of each bob the plates of its
    # shell touch (three small dry ticks a few milliseconds apart) and the motors that hold it up give a short falling chirp. The cue's instant is the
    # bottom of the bob, its gain how deep the bob is and how near the lens. Peak 0.3 at gain 1.
    for i, e in enumerate(x for x in C.ev('rattle') if x.get('room') == 'corridor'):
        r = C.rng('corridor:rattle%d' % i); Lr = int(0.16 * SR); k = np.zeros(Lr); u = np.arange(Lr) / SR
        for dt in sorted(r.uniform(0.0, 0.03, 3)): place(k, dt, modal(2048, [r.uniform(900, 1500), r.uniform(1900, 2900), r.uniform(3400, 4600)], [0.009, 0.006, 0.004], [1.0, 0.6, 0.35]) + 0.5 * burst(2048, r, 0.0008, 1200, 7000), r.uniform(0.5, 1.0))
        k += 0.25 * np.sin(2 * math.pi * np.cumsum(820.0 + 500.0 * np.exp(-u / 0.03)) / SR) * np.exp(-u / 0.035) * np.minimum(u / 0.004, 1.0)
        R.put(e['t'], k / np.max(np.abs(k)), e['gain'], e.get('pan'), level=0.3)
    _servo(C, R, 'corridor'); _steps(C, R, 'corridor', 'concrete')
    out += R.out(hs_new.corr_ir(), 1.0)
    return (out * w[:, None].astype(np.float32)).astype(np.float32)

# ====================================================================================================================== well
V_REF = 47.0        # the speed (m/s) at which the fall's air is at its full level
def fall_air(rng, v, tier=2.6):
    """The air past a body that falls on its back down the shaft, heard with the one who falls. v: its speed (m/s) at every sample,
    as the PICTURE has it (the film slows the fall and then lets it go; the cue carries the speed of its own track of the body).
    Three bands that grow at their own rates with the speed (a buffeting rumble under 260 Hz that shudders two to nine times a
    second, a rush from 260 Hz to 2.4 kHz, a hiss above that is not there at all at first); and the tiers of dark units going
    by, left and right in turn, one every `tier` metres: the rush swells and slackens once a tier, a flutter that tightens as it
    falls faster (the recipe of lab/v11/voice's hs_new.fall, on the film's own clock; without its lamps and its units' hum: the
    film's fall is wind, and then nothing). What is heard follows s = (v / V_REF) ** 0.6, so that the first, slowed seconds are a
    soft rush and not silence. -> (L, 2); RMS about 1.0 at full speed."""
    L = len(v); s = np.clip(np.asarray(v, np.float64) / V_REF, 0.0, 1.25) ** 0.6
    buff = np.clip(1.0 + 0.4 * lfo(L, rng, 2.0, 9.0), 0.2, 2.2)
    low = noise_shaped(L, rng, lambda f: bp(f, 32, 260, 2), ch=2); mid = noise_shaped(L, rng, lambda f: bp(f, 260, 2400, 2) * (1 + 0.6 * bell(f, 700, 1.2)), ch=2); high = noise_shaped(L, rng, lambda f: bp(f, 2400, 10000, 2), ch=2)
    ph = np.cumsum(np.asarray(v, np.float64) / tier) / SR
    gapL = (0.5 + 0.5 * np.cos(2 * math.pi * ph)) ** 3; gapR = (0.5 + 0.5 * np.cos(2 * math.pi * (ph + 0.5))) ** 3
    bal = np.clip(0.2 * lfo(L, rng, 0.2, 1.2), -0.5, 0.5); air = np.zeros((L, 2))
    for c, gap, bl in ((0, gapL, 1 + bal), (1, gapR, 1 - bal)):
        air[:, c] = (0.95 * low[:, c] * s ** 1.6 * buff + 0.80 * mid[:, c] * s ** 2.2 * (0.55 + 0.9 * gap) + 0.5 * high[:, c] * s ** 3.0 * (0.6 + 0.8 * gap)) * bl
    return air / 1.29                                                               # (0.95, 0.80 * 1.0, 0.5 * 1.0 in quadrature: the RMS at s = 1)

FALL_LEVEL = 0.28   # the fall's air inside the layer (fall_air is at RMS 1.0 at full speed)
def layer_well(C):
    """The storage shaft: a huge cold well, wind from below (span 'well': the film is there). Its own air is lab/v11/voice's
    (hs_new.layer_shaft: the hum of hundreds of cold units beating slowly, a draught that rises from below every seven seconds
    and moans in the racks, the deep itself, cold steel ticking), in the shaft's own answer (hs_new.shaft_ir: a flutter between
    the racks, a tail of six seconds in the bass). On the gangway, close:
      'pstep'    a footfall on the steel grating (hs_new.grate_step): two overseers, a third heavier, and the one they walk
      'release'  the two hands on its arms open: two small locks let go, one a little after the other
      'pservo'   it turns round by itself (hs_scenes.servo)             'pat'  two palms arrive flat on its chest (hs_new.blow 'pat', twice)
      'shove'    the push: two arms driven out and stopped (the overseer's servo, short: heard by how it stops), the weight of it
                 against a chest, its heels dragged off the nosing of the grating
    span 'wind'  the fall (fall_air), following the speed the cue gives (`v`: 48 values of the picture's own fall, `vmax` m/s,
                 over the page times `t0` to `t0 + whole`); as it begins, the place's own air is left behind (24 dB down within
                 0.7 s). The span comes in pieces: where a memory is cut in, the fall is not heard, and comes back where it has
                 got to.
      'eyesout'  its eyes go out: the fall is no longer heard (it was heard with the one who fell). One small dry sound, a tube
                 collapsing to a line and gone; then nothing.
    Nominal: the place's air has an RMS of 0.1; a step peaks at 0.5 at gain 1; the fall's air reaches an RMS of 0.28 at full speed."""
    n = C.n; D = C.dur; pieces = C.sp('well')
    if not pieces: return np.zeros((n, 2), np.float32)
    t = np.arange(n) / SR; w = _window(C, t, pieces); a0 = min(s['a'] for s in pieces); b0 = max(s['b'] for s in pieces)
    out = BED * hs_new.layer_shaft(_sub(C, [{'type': 'shaft', 'a': a0, 'b': b0, 'gain': 1.0}])).astype(np.float32)      # (owner, 30 Nov: the bed is out, hs_core.BED: the cold units' hum, the draught. The fall's own wind is an event and stays)
    winds = C.sp('wind'); eyes = [e['t'] for e in C.ev('eyesout')]
    i0 = int(max(0.0, a0 - 0.5) * SR); i1 = min(n, int((b0 + 0.5) * SR)); u = t[i0:i1]
    # (round three) `air` on a piece of the span (values across it, 0..1): the place's own air goes with the picture's clock. In the ending as end3 re-made it
    # the film does not fall with him at once: it stays on the deck, and time slows there until, at the two hands, it all but stops: where the film slows,
    # the shaft's air sinks, and where it all but stops there is nothing. (A cue file without `air`: the place is left behind as the fall begins, as before.)
    aired = [s for s in pieces if s.get('air')]
    if aired:
        ga = np.ones(n)
        for s in aired:
            j0 = max(0, int((s['a'] - 0.1) * SR)); j1 = min(n, int((s['b'] + 0.1) * SR)); av = np.asarray(s['air'], np.float64)
            if j1 > j0: ga[j0:j1] = np.interp((t[j0:j1] - s['a']) / max(1e-6, s['b'] - s['a']), (np.arange(len(av)) + 0.5) / len(av), av)
        ga_s = boxcar(ga, int(0.08 * SR)); out *= ga_s.astype(np.float32)[:, None]
    elif winds:                                                                      # the place is left behind as it falls
        fa = min(s['a'] for s in winds); out[i0:i1] *= (1.0 - 0.94 * smoothstep((u - fa) / 0.7)).astype(np.float32)[:, None]
    R = _Room(n, 9 * SR)
    _steps(C, R, 'well', 'grating'); _servo(C, R, 'well')
    for i, e in enumerate(C.ev('release')):
        r = C.rng('well:release%d' % i)
        for dt, a, sc in ((0.0, 1.0, 1.0), (0.085, 0.8, 0.9)):
            k = burst(2048, r, 0.0015, 1500, 6000) + 0.6 * modal(2048, [1900 * sc, 3100 * sc], [0.004, 0.003], [1.0, 0.6]) + 0.4 * modal(2048, [420 * sc], [0.012], [1.0])
            R.put(e['t'] + dt, k / np.max(np.abs(k)), e['gain'], float(e.get('pan') or 0.0) + (0.25 if dt else -0.25), level=0.28 * a)
    for i, e in enumerate(x for x in C.ev('pat') if x.get('room') == 'well'):
        if e.get('hit'):
            # (round two) the two palms of THE HIT (the shove that carries `hit`, below, is its weight): for each palm, 12 ms apart and either side, the
            # chest's shell struck (four notes that die in a few hundredths: a hollow body, damped) and the flat of a hard hand (a slap with all its edge)
            r = C.rng('well:hit%d' % i); Lh = int(0.9 * SR); q = np.arange(Lh) / SR
            for dt, pn in ((0.0, -0.15), (0.012, 0.15)):
                shell = modal(Lh, [206 * r.uniform(0.97, 1.03), 470, 985, 2080], [0.055, 0.036, 0.02, 0.01], [1.0, 0.8, 0.55, 0.3]) * np.minimum(q / 0.0015, 1.0)
                k = 0.8 * shell + 0.9 * burst(Lh, r, 0.005, 280, 4800, attack=0.0003)
                R.put(e['t'] + dt, fade_end(k, 0.1) / np.max(np.abs(k)), e['gain'], float(e.get('pan') or 0.0) + pn, level=0.5)
            continue
        for j, dt in enumerate((0.0, 0.022)):
            k, pre = hs_new.blow(C.rng('well:pat%d:%d' % (i, j)), 'pat'); R.put(e['t'] - pre + dt, k / hs_new.BLOW_PEAK['pat'], e['gain'], float(e.get('pan') or 0.0) + (0.15 if j else -0.15), level=0.42)
    for i, e in enumerate(C.ev('shove')):
        if e.get('kind') == 'kick': continue                                         # (round three: HER kick, in the ending as end3 re-made it: hs_v11c.well_extra)
        r = C.rng('well:shove%d' % i); pan = float(e.get('pan') or 0.0)
        y = hs_scenes.servo(r, {'dur': 0.2, 'who': 'overseer', 'limb': 'armR', 'dir': 1, 'gain': 1.0}); R.put(e['t'] - 0.05, y, e['gain'], pan, level=0.55)
        L = int(0.5 * SR); v = np.arange(L) / SR
        th = np.sin(2 * math.pi * (72 * v + 60 * 0.022 * (1 - np.exp(-v / 0.022)))) * (1 - np.exp(-v / 0.003)) * np.exp(-v / 0.07) + 0.5 * modal(L, [185, 310], [0.03, 0.02], [0.6, 0.4])
        if e.get('hit'):
            # (round two) THE HIT: both palms flat on its chest, and it must hurt. This is its WEIGHT, laid once: one chest takes it (a thump that falls from
            # 94 to 48 Hz and dies in a seventh of a second), by itself at the master's ceiling. (Laid once for each palm, 12 ms apart, two such thumps
            # are more than half a cycle apart at 48 Hz and took each other away; the push's own thump at 72 Hz did the same: neither is laid for a hit.)
            # Its edge is the two palms: the 'pat' that carries `hit`, above. No arm through the air before it: it is there before it is heard.
            # The loudest thing on the gangway (lab/v11/sound2/README.md 3 and 7; lab/v11/sound2/work/hit_sim.py measures it without a build).
            Lh = int(0.9 * SR); q = np.arange(Lh) / SR
            thump = np.sin(2 * math.pi * (48 * q + 46 * 0.028 * (1 - np.exp(-q / 0.028)))) * (1 - np.exp(-q / 0.0025)) * np.exp(-q / 0.14)
            R.put(e['t'], fade_end(thump, 0.1), e['gain'], pan, level=1.0)
        else: R.put(e['t'], th / np.max(np.abs(th)), e['gain'], pan, level=0.7)
        Ld = int(0.34 * SR); q = np.arange(Ld) / SR                                  # its heels over the nosing: steel dragged on steel, short
        drag = noise_shaped(Ld, r, lambda f: bp(f, 700, 4200, 2) * (1 + 1.5 * bell(f, 1260, 6) + 1.0 * bell(f, 1930, 7)))[:, 0] * np.sin(math.pi * np.clip(q / 0.34, 0, 1)) ** 1.5 * np.maximum(0.2, 0.6 + 0.4 * noise_shaped(Ld, r, lambda f: bp(f, 30, 300, 1))[:, 0])
        R.put(e['t'] + 0.16, drag / np.max(np.abs(drag)), e['gain'], pan, level=0.22)
    # (round two) span 'scrape' { v, vmax }: it is dragged along the gangway and its toes scrape the grating without a break: a hard shell over the bars of a
    # steel grating (33 mm apart), a rasp that ticks over each bar and a low rub of the gangway under it, as hard at each instant as the cue's own profile of
    # the toes' speed says (src/film/cues.js reads it off the rig). RMS about 0.1 at gain 1.
    for i, s in enumerate(C.sp('scrape')):
        r = C.rng('well:scrape%d' % i); Ls = int((s['b'] - s['a']) * SR)
        if Ls < 256: continue
        vs = np.asarray(s.get('v') or [1.0], np.float64) * float(s.get('vmax') or 1.0); v = np.interp((np.arange(Ls) + 0.5) / Ls, (np.arange(len(vs)) + 0.5) / len(vs), vs)
        bars = np.maximum(0.0, np.sin(2 * math.pi * np.cumsum(v / 0.033) / SR)) ** 4; sp = np.clip(v / max(float(vs.max()), 1e-6), 0, 1) ** 0.7; q = np.arange(Ls) / SR
        rasp = noise_shaped(Ls, r, lambda f: bp(f, 900, 6500, 2) * (1 + 1.4 * bell(f, 1700, 5) + 1.0 * bell(f, 3100, 6)))[:, 0]; body = noise_shaped(Ls, r, lambda f: bp(f, 180, 700, 2) * (1 + 1.2 * bell(f, 310, 5)))[:, 0]
        y = (0.8 * rasp * (0.35 + 0.65 * bars) + 0.5 * body * bars) * sp * np.minimum(q / 0.05, 1.0) * np.minimum((Ls / SR - q) / 0.05, 1.0)
        R.put(s['a'], 0.1 * y / (rms(y) + 1e-9), s['gain'], float(s.get('pan') or 0.0), level=1.0)
    hs_v11c.well_extra(C, R)                                                         # (round three: the door, the catch, the strike, the rail, the kick, her body on the grating ...)
    out += R.out(hs_new.shaft_ir(), 0.35, far_lp=3600.0, cross=0.4)
    # the fall: one continuous run of air on the fall's own clock; each piece of the span plays its own stretch of it
    for wi, key in enumerate(sorted({(round(float(s.get('t0', s['a'])), 3), round(float(s.get('whole') or (s['b'] - s['a'])), 3)) for s in winds})):
        mine = [s for s in winds if (round(float(s.get('t0', s['a'])), 3), round(float(s.get('whole') or (s['b'] - s['a'])), 3)) == key]; s0 = mine[0]; whole = key[1]; L = int((whole + 0.05) * SR)
        vs = np.asarray(s0.get('v') or [1.0], np.float64) * float(s0.get('vmax') or V_REF); x = np.arange(L) / SR / max(whole, 1e-6)
        v = np.interp(x, (np.arange(len(vs)) + 0.5) / len(vs), vs); v = boxcar(v, int(0.08 * SR))
        air = fall_air(C.rng('well:fall%d' % wi), v, tier=float(s0.get('tier') or 2.6)) * np.minimum(np.arange(L) / (0.05 * SR), 1.0)[:, None]
        for s in mine:
            pa = s.get('page') or [s.get('t0', s['a']), s.get('t0', s['a']) + (s['b'] - s['a'])]; k0 = int(round((pa[0] - key[0]) * SR)); m = min(int(round((s['b'] - s['a']) * SR)), L - k0, n - int(round(s['a'] * SR)))
            if m > 0 and k0 >= 0: j0 = int(round(s['a'] * SR)); out[j0:j0 + m] += (FALL_LEVEL * s['gain'] * air[k0:k0 + m]).astype(np.float32)
    for i, te in enumerate(eyes):                                                    # its eyes go out: no more of the fall, nor of the place
        j0 = max(0, int((te - 0.05) * SR)); out[j0:] *= (1.0 - smoothstep((t[j0:] - (te - 0.004)) / 0.012)).astype(np.float32)[:, None]
        r = C.rng('well:eyes%d' % i); L = int(0.09 * SR); q = np.arange(L) / SR
        k = 0.5 * np.sin(2 * math.pi * np.cumsum(5200.0 * np.exp(-q / 0.02) + 180.0) / SR) * np.exp(-q / 0.016) * np.minimum(q / 0.0008, 1.0) + 0.6 * np.pad(burst(1024, r, 0.0005, 2500, 9000), (0, L - 1024))
        place(out, te, (0.10 * k / np.max(np.abs(k))).astype(np.float32), 1.0, 0.0)
    # (round three) WHERE THE FILM ALL BUT STOPS, NOTHING SOUNDS: not the place's air only (`air` 0, above) but everything of the shaft: the tail of what was
    # struck before, a footfall the film has drawn out sevenfold, the wind of the fall. The two hands, two inches apart, and then her hand that has nothing:
    # a sound is a thing in time, and the picture has all but taken time away. (Under an `air` of 0.2 it goes; the breath held before his step, 0.3, is the
    # air's alone.) In the build s3_3a a footfall at 0.14 of real time rang through those two and a half seconds at -42 dBFS.
    if aired: out *= smoothstep(ga_s / 0.2).astype(np.float32)[:, None]
    # (round two) the white: a piece that carries `white` goes out with a picture that goes WHITE, not black. What is heard loses its weight before it
    # loses its level: over the first seven tenths of the ramp everything under 1.8 kHz goes, so that what is left as the picture stands white is air, and
    # then nothing (the ramp itself is _window's, as for a fade to black)
    for s in pieces:
        if not (s.get('white') and s.get('out')): continue
        o = max(1e-3, min(float(s['out']), s['b'] - s['a'])); j0 = max(0, int((s['b'] - o - 0.05) * SR)); j1 = min(n, int((s['b'] + 0.05) * SR))
        if j1 - j0 < 512: continue
        seg = out[j0:j1].astype(np.float64); thin = fft_filter(seg, lambda f: hp(f, 1800, 2), pad=0.05); u = smoothstep((t[j0:j1] - (s['b'] - o)) / (0.7 * o))[:, None]
        out[j0:j1] = ((1.0 - u) * seg + u * 1.6 * thin).astype(np.float32)
    return (out * w[:, None].astype(np.float32)).astype(np.float32)

# ======================================================================================================================= day
def layer_day(C):
    """The door to daylight (span 'day'): the first open air of the film. No hum, no room tone, no rain: a wide soft wind in three
    slow bands, each breathing on its own and never the same in both ears; under it the far-off nothing of an empty plain (a
    rumble below 90 Hz with no event in it); water dripping from the lintel onto the wet apron. The lens stands inside, in a
    concrete passage, so what happens in front of it has that passage on it, opened at one end (hs_new.corr_ir, at half):
    'pstep' on wet concrete (the three who are deployed; `floor` 'wet') and 'pservo' (the smallest looks back, and turns away).
    Nominal: the air has an RMS of 0.10; a footfall peaks at 0.62 at gain 1."""
    n = C.n; D = C.dur; pieces = C.sp('day')
    if not pieces: return np.zeros((n, 2), np.float32)
    t = np.arange(n) / SR; w = _window(C, t, pieces); out = np.zeros((n, 2), np.float32); R = _Room(n, 4 * SR)
    for si, (a, b) in enumerate(_merge([(max(0.0, s['a'] - 1.0), min(D, s['b'] + 1.0)) for s in pieces])):
        rng = C.rng('day%d' % si); L = int((b - a) * SR); mc = int(L / SR * CR) + 3
        gust = np.exp(0.30 * smooth_noise(mc, rng, 0.05, 0.18) + 0.18 * smooth_noise(mc, rng, 0.18, 0.6)); gust = np.minimum(gust / gust.mean(), 1.6)
        y = np.zeros((L, 2), np.float32); nf = fast_len(L); f = np.fft.rfftfreq(nf, 1.0 / SR)
        for c in range(2):
            X = rfft(rng.standard_normal(nf, dtype=np.float32))
            for (f1, f2), amp, ex in (((110, 420), 1.0, 1.2), ((420, 1500), 0.55, 1.5), ((1500, 6500), 0.20, 2.0)):
                q = irfft(X * bp(f, f1, f2, 2).astype(np.float32), nf)[:L]
                y[:, c] += (amp / rms(q)) * q * ctl_to_audio((1.0 + 0.25 * smooth_noise(mc, rng, 0.06, 0.5)) * gust ** ex, L)
        far = noise_shaped(L, rng, lambda fr: hp(fr, 24, 2) * lp(fr, 90, 2), ch=2) * (1.0 + 0.2 * lfo(L, rng, 0.03, 0.2))[:, None]
        y = fft_filter((y + 0.9 * far).astype(np.float32), lambda fr: hp(fr, 24, 2)); y *= BED * 0.10 / (rms(y[int(0.3 * SR):]) + 1e-9)      # (owner, 30 Nov: the bed is out, hs_core.BED: the wind, the plain's rumble; the drips stay)
        i0 = int(a * SR); m = min(L, n - i0); out[i0:i0 + m] += y[:m]
        dr = _drips(L, C.rng('day:drips%d' % si), 0.8, 700.0, 1800.0); R.far[i0:i0 + m, 0] += (0.035 * 1.2 * dr)[:m]; R.far[i0:i0 + m, 1] += (0.035 * 0.7 * dr)[:m]; R.send[i0:i0 + m] += (0.02 * dr)[:m]
    _steps(C, R, 'day', 'wet'); _servo(C, R, 'day', level=0.4)
    # (round two, the piece `taken`) 'shutter' { dur }: a steel roller shutter comes down at the passage's dark end: its slats over the guides, a ratchet of
    # twenty a second, a motor's hum under them; 'shutdown': its foot meets the sill, the sheet of slats answers. Far down the passage: as loud as the cue says.
    for i, e in enumerate(C.ev('shutter')):
        q = C.rng('day:shutter%d' % i); d_ = float(np.clip(e.get('dur') or 0.85, 0.2, 4.0)); L = int((d_ + 0.05) * SR); v = np.arange(L) / SR
        rat = np.maximum(0.0, np.sin(2 * math.pi * 20.0 * v)) ** 6; y = noise_shaped(L, q, lambda f: bp(f, 500, 4200, 2) * (1 + 1.2 * bell(f, 1300, 3.0)))[:, 0] * (0.3 + 0.7 * rat)
        y += 0.35 * np.sin(2 * math.pi * 100.0 * v) + 0.2 * np.sin(2 * math.pi * 200.0 * v + 0.6); y *= np.minimum(v / 0.06, 1.0) * np.minimum((L / SR - v) / 0.03, 1.0)
        R.put(e['t'], y / (np.max(np.abs(y)) + 1e-9), e['gain'], float(e.get('pan') or 0.0), level=DAY_LEVEL['shutter'])
    for i, e in enumerate(C.ev('shutdown')):
        q = C.rng('day:shutdown%d' % i); L = int(0.7 * SR); v = np.arange(L) / SR
        y = np.sin(2 * math.pi * (52 * v + 30 * 0.03 * (1 - np.exp(-v / 0.03)))) * (1 - np.exp(-v / 0.002)) * np.exp(-v / 0.12) + 0.7 * burst(L, q, 0.006, 300, 3500, attack=0.0004)
        y += 0.6 * modal(L, [143 * q.uniform(0.96, 1.04), 388, 870, 1730], [0.16, 0.1, 0.06, 0.03], [1.0, 0.7, 0.45, 0.25]) * np.minimum(v / 0.002, 1.0)
        R.put(e['t'], fade_end(y, 0.1) / np.max(np.abs(y)), e['gain'], float(e.get('pan') or 0.0), level=DAY_LEVEL['shutdown'])
    out += R.out(hs_new.corr_ir(), 0.5)
    return (out * w[:, None].astype(np.float32)).astype(np.float32)

# (round three: the shutter's levels by name. Its landing was 1.6: by the energy of the finished mix over a tenth of a second it was the hardest sound of contact
#  of the whole film before the fall, 4 dB over the fist on his helmet. The owner's eighth block makes the fist and her helmet on the floor the two hardest:
#  lab/v11/sound3/README.md; lab/v11/sound3/work/sim.py measures all of them without a build)
DAY_LEVEL = {'shutter': 1.2, 'shutdown': 1.0}

# ====================================================================================================================== desk
def stamp(rng, gap=None, heavy=False):
    """A rubber stamp brought down on a page. Rubber on paper on a desk: no click in it; a dull flat slap (the die's face meeting
    the paper), the block of the handle knocking through it (three low notes, damped by the hand that holds it), the weight of
    the arm in the desk (a thump that falls from 118 to 74 Hz), and the pad of paper giving. `gap`: seconds to the next stamp.
    A page every four frames is stamped by a wrist, not an arm: as the gap closes the blow is lighter and shorter (everything in
    it is over well inside the gap: at six a second each is still a blow, with air round it, and the run does not hum).
    heavy: the last one, DECLINED: an arm's whole weight, lower and longer, and the desk under it. -> mono, peak 1.0 (heavy: 1.0;
    the cue's gain and the layer make it louder)."""
    k = 1.0 if gap is None else float(np.clip(gap / 0.5, 0.3, 1.0)); j = rng.uniform(0.95, 1.05) * (0.8 if heavy else 1.0); lg = 1.9 if heavy else k
    L = int((0.55 if heavy else 0.06 + 0.2 * k) * SR); v = np.arange(L) / SR; y = np.zeros(L)
    slap = burst(L, rng, 0.006 * (1.6 if heavy else 0.6 + 0.4 * k), 280, 2400, attack=0.0015)
    block = modal(L, [176 * j, 318 * j, 524 * j], np.array([0.024, 0.016, 0.010]) * lg, [1.0, 0.7, 0.4], phases=rng.uniform(0, 6.283, 3)) * np.minimum(v / 0.0015, 1.0)
    f1, f0 = (96.0, 52.0) if heavy else (118.0, 74.0)
    arm = np.sin(2 * math.pi * (f0 * v + (f1 - f0) * 0.02 * (1 - np.exp(-v / 0.02)))) * (1 - np.exp(-v / 0.002)) * np.exp(-v / (0.032 * lg))
    y = 0.8 * slap + 0.6 * block + (0.95 if heavy else 0.35 + 0.35 * k) * arm
    if heavy: y += 0.25 * modal(L, [41.0, 83.0], [0.16, 0.09], [1.0, 0.5]) * np.minimum(v / 0.004, 1.0) + 0.12 * np.pad(burst(4096, rng, 0.02, 180, 900, attack=0.003), (0, L - 4096))
    y = fade_end(y, 0.02 if not heavy else 0.12); return y / np.max(np.abs(y))

def red_frame(rng, dur):
    """A page turns red for one frame: the tube driven hard for a twenty-fourth of a second. Its deflection and its supply buzz
    (the mains' harmonics through the case, as the board's line in hs_scenes.layer_order, but small and near) and static
    crackles on the glass; cut square at both ends, as the picture is. -> mono, peak 1.0."""
    L = int((dur + 0.02) * SR); v = np.arange(L) / SR
    buzz = sum(k ** -0.5 * (0.4 + 1.8 * bell(100.0 * k, 1100, 1.6)) * np.sin(2 * math.pi * 100 * k * v + rng.uniform(0, 6.283)) for k in range(2, 36))
    crack = noise_shaped(L, rng, lambda f: bp(f, 3500, 12000, 2))[:, 0] * (0.3 + 0.7 * (rng.random(L) < 0.03))
    y = (buzz / np.max(np.abs(buzz)) + 0.35 * boxcar(crack, 3) / (np.max(np.abs(crack)) + 1e-9)) * np.clip(v / 0.002, 0, 1) * np.clip((dur - v) / 0.003, 0, 1)
    return y / np.max(np.abs(y))

MOUSE_LEVEL = 0.85  # the mouse button going down, at gain 1 (a key peaks at 1.0: "quieter than a key")
# two bodies meeting (lab/v11/touch): the peak of each inside the layer at gain 1 (a stamp peaks at 1.0, DECLINED at 1.5)
# ('helmet' 0.6, was 1.2, since the blow has a weight under its crack (layer_desk): the master's limiter holds the two together to one ceiling, and with the crack at
#  1.2 it took 5.9 dB off both: the weight came through no louder at 1.1 than at 0.75. With the crack at 0.6 it takes 3.3 dB: measured, lab/v11/sound2/README.md 3)
# (round three: 'sitdown' 0.55, was 0.8: his body let down into his chair, with the chair and his hand on the desk in the same frame, measured as hard as the
#  fist that had struck him ten seconds before: lab/v11/sound3/README.md)
TOUCH_LEVEL = {'helmet': 0.6, 'punch': 0.6, 'grip': 0.45, 'pat': 0.3, 'thud': 0.5, 'sitdown': 0.55, 'lampout': 0.3, 'chest': 1.1}
def layer_desk(C):
    """What happens at a candidate's desk, close and dry, as the keys are (a short reflection off the desk and the monitor, a
    little of the room, hardly any hall).
      'mouse'   { t, up, who }: the button of a one-button mouse goes down at t and comes up `up` seconds later (hs_new.mouse_click:
                a snap switch in a shell the size of a bar of soap): quieter than a key. The mouse lies left of the keys.
      'alarm'   { t, kind }: the screen's own alarm as a red box comes up (hs_new.ui_error: a small paper cone driven by two
                square waves a minor second apart, the interval of 'Permission denied'; the deflection coils buzzing as the
                picture shakes). kind 'denied': two blats; 'restricted': one, shorter and lower in level.
      the incident files (scene 11):
      'fpage'   a page comes up on the glass (hs_new.flick: the beam jumps, a breath of static)
      'fstamp'  { gap, heavy }: the rubber stamp lands (stamp()); the last one, `heavy`, is DECLINED
      'fred'    { dur }: the page turns red for a frame (red_frame())           'fline'  a line of the last page comes up (the terminal's blip, small)
      'twirl'   { kind 'go' | 'catch' }: the pen is set turning round the thumb (a nail's flick on the barrel and the barrel going
                round through the air: next to nothing), and caught (the barrel stopped by two fingers: a small dry tick)
      span 'slide'  the answer sheet drawn over the desk under a flat hand: paper on wood, soft
    Nominal: the mouse button going down peaks at MOUSE_LEVEL (0.85) at gain 1, where a key peaks at 1.0 (the first build had it
    at 0.6: the check found it at or under the rest of the mix at most clicks); the alarm at 1.0; a stamp at 1.0 (DECLINED 1.5);
    a page at 0.3; a red frame at 0.35; a caught pen at 0.5."""
    n = C.n; dry = np.zeros((n + 2 * SR, 2), np.float32); r = C.rng('desk'); side = {'hero': -0.28, 'glm54': -0.28, 'glm53': 0.2, 'kimi': -0.05, 'deepseek': -0.45}
    for i, e in enumerate(C.ev('mouse')):
        who = e['who'] or 'hero'; g = e['gain'] * float(db(r.normal(0, 0.6))); pan = side.get(who, -0.2)
        place(dry, e['t'], hs_new.mouse_click(C.rng('desk:mouse%d:down' % i), 'down').astype(np.float32), MOUSE_LEVEL * g, pan)
        place(dry, e['t'] + float(e.get('up') or 0.075), hs_new.mouse_click(C.rng('desk:mouse%d:up' % i), 'up').astype(np.float32), MOUSE_LEVEL * g, pan)
    for i, e in enumerate(C.ev('alarm')):
        y = hs_new.ui_error(C.rng('desk:alarm%d' % i), 0.46)
        # ('restricted': the first blat alone, and what the tube does under it)
        if e.get('kind') == 'restricted': y = fade_end(y[:int(0.19 * SR)], 0.045)
        place(dry, e['t'], y.astype(np.float32), e['gain'], -0.05)
    for i, e in enumerate(C.ev('fpage')): place(dry, e['t'], (0.3 * hs_new.flick(C.rng('desk:page%d' % i))).astype(np.float32), e['gain'], -0.05)
    for i, e in enumerate(C.ev('fstamp')):
        heavy = bool(e.get('heavy')); k = 1.0 if e.get('gap') is None else float(np.clip(float(e['gap']) / 0.5, 0.3, 1.0))
        place(dry, e['t'], ((1.5 if heavy else 0.72 + 0.28 * k) * stamp(C.rng('desk:stamp%d' % i), e.get('gap'), heavy)).astype(np.float32), e['gain'] * float(db(r.normal(0, 0.5))), 0.04 * r.uniform(-1, 1))
    for i, e in enumerate(C.ev('fred')): place(dry, e['t'], (0.35 * red_frame(C.rng('desk:red%d' % i), float(e.get('dur') or 1 / 24.0))).astype(np.float32), e['gain'], -0.05)
    tick = 0.5 * burst(2880, r, 0.0004, 2000, 8000) + modal(2880, [2093.0, 3140.0], [0.012, 0.007], [0.6, 0.3]) * np.minimum(np.arange(2880) / 48.0, 1.0)
    for e in C.ev('fline'): place(dry, e['t'], (0.5 * tick).astype(np.float32), e['gain'], -0.05)
    for i, e in enumerate(C.ev('twirl')):
        q = C.rng('desk:twirl%d' % i)
        if e.get('kind') == 'catch':
            k = modal(4800, [1850 * q.uniform(0.95, 1.05), 3200, 245], [0.006, 0.004, 0.010], [0.5, 0.35, 0.3]) + 0.5 * burst(4800, q, 0.0007, 1500, 8000); place(dry, e['t'], (0.5 * k / np.max(np.abs(k))).astype(np.float32), e['gain'], 0.2)
        else:
            L = int(0.33 * SR); v = np.arange(L) / SR; whirr = noise_shaped(L, q, lambda f: bp(f, 1400, 5200, 2))[:, 0] * np.sin(math.pi * v / 0.33) ** 1.5 * (0.6 + 0.4 * np.sin(2 * math.pi * 6.0 * v))
            # (the first build had the whirr at 0.03 and the flick at 0.25: the check found three of the four under the room)
            k = 0.08 * whirr; k[:1024] += 0.55 * burst(1024, q, 0.0005, 2500, 9000); place(dry, e['t'], k.astype(np.float32), e['gain'], 0.2)
    for i, s in enumerate(C.sp('slide')):
        q = C.rng('desk:slide%d' % i); d_ = max(0.1, s['b'] - s['a']); L = int((d_ + 0.05) * SR); v = np.arange(L) / SR
        y = noise_shaped(L, q, lambda f: bp(f, 700, 4800, 2) * (1 + bell(f, 2100, 2.0)))[:, 0] * np.sin(math.pi * np.clip(v / d_, 0, 1)) ** 1.2 * np.maximum(0.25, 0.65 + 0.35 * noise_shaped(L, q, lambda f: bp(f, 40, 500, 1))[:, 0])
        place(dry, s['a'], (0.16 * y + 0.05 * noise_shaped(L, q, lambda f: bp(f, 150, 500, 2))[:, 0] * np.sin(math.pi * np.clip(v / d_, 0, 1))).astype(np.float32), s['gain'], -0.2)
    # ---- two bodies meet at a desk (lab/v11/touch: the blow, the hands, the taking). The kernels are that piece's own (hs_new.blow,
    # hs_new.sit_body); the contact, not the swing before it, lies on the cue. TOUCH_LEVEL: the peak of each at gain 1.
    #   'blow'    { kind 'helmet' | 'pat' | 'punch' }: a hand across a helmet; an arm laid on a chest; knuckles on a shell
    #   'grip'    a hand closes on an arm, or on a hand             'thud'  a hand comes down on the desk's edge
    #   'sitdown' a body is put down into its chair (the seat takes the weight on the cue; the back meets the backrest 85 ms later)
    # (round three: the fist, her helmet on the floor, the blows on the gangway are hs_v11c.py's. The desk numbers ITS OWN blows, grips and thuds: a sound's
    #  randomness hangs on that number, and the check renders the layer again with one kind of cue alone, where the others are not in the list)
    for i, e in enumerate(x for x in C.ev('blow') if not (hs_v11c.is_r3(x) or x.get('by') == 'fist')):
        if e.get('kind') == 'chest':
            # (round two, the piece `taken`) the heel of a hand driven into a chest plate, and it must hurt: the gangway's hit with one hand. The weight that goes
            # into the body, once (a thump that falls from 94 to 48 Hz and dies in a seventh of a second), the plate struck (four notes that die in a few
            # hundredths) and the hand's hard edge on it. Peak TOUCH_LEVEL['chest'] at gain 1.
            q = C.rng('desk:chest%d' % i); Lh = int(0.9 * SR); v = np.arange(Lh) / SR
            k = np.sin(2 * math.pi * (48 * v + 46 * 0.028 * (1 - np.exp(-v / 0.028)))) * (1 - np.exp(-v / 0.0025)) * np.exp(-v / 0.14)
            edge = 0.8 * modal(Lh, [206 * q.uniform(0.97, 1.03), 470, 985, 2080], [0.055, 0.036, 0.02, 0.01], [1.0, 0.8, 0.55, 0.3]) * np.minimum(v / 0.0015, 1.0) + 0.9 * burst(Lh, q, 0.005, 280, 4800, attack=0.0003)
            k = fade_end(k + 0.5 * edge / np.max(np.abs(edge)), 0.1)
            place(dry, e['t'], (TOUCH_LEVEL['chest'] * k / np.max(np.abs(k))).astype(np.float32), e['gain'], float(e.get('pan') or 0.0)); continue
        kind = e.get('kind') if e.get('kind') in hs_new.BLOW_PEAK else 'helmet'; k, pre = hs_new.blow(C.rng('desk:blow%d' % i), kind)
        if kind == 'helmet':
            # (round two: THE BLOW MUST HURT. The first cut's kernel is the crack of a hand on a shell: at the master's ceiling by its peak, and 20 dB under it
            # by its energy over a tenth of a second, 2.7 dB over the hall round it (measured on the merged film, 30 Nov). Under the crack now the weight of a
            # head that is thrown over: a thump that falls from 110 to 62 Hz and dies in an eighth of a second, and the shell's own low note)
            q2 = C.rng('desk:blowweight%d' % i); Lw = int(0.6 * SR); v = np.arange(Lw) / SR
            wgt = np.sin(2 * math.pi * (62 * v + 48 * 0.022 * (1 - np.exp(-v / 0.022)))) * (1 - np.exp(-v / 0.002)) * np.exp(-v / 0.12) + 0.45 * modal(Lw, [236 * q2.uniform(0.97, 1.03), 540], [0.05, 0.03], [1.0, 0.6]) * np.minimum(v / 0.0015, 1.0)
            place(dry, e['t'], (1.1 * fade_end(wgt, 0.1) / np.max(np.abs(wgt))).astype(np.float32), e['gain'], float(e.get('pan') or 0.0))
        place(dry, max(0.0, e['t'] - pre), (TOUCH_LEVEL[kind] * k / hs_new.BLOW_PEAK[kind]).astype(np.float32), e['gain'], float(e.get('pan') or 0.0))
    for i, e in enumerate(x for x in C.ev('grip') if not hs_v11c.is_r3(x)):
        k, pre = hs_new.blow(C.rng('desk:grip%d' % i), 'grip')
        place(dry, max(0.0, e['t'] - pre), (TOUCH_LEVEL['grip'] * k / hs_new.BLOW_PEAK['grip']).astype(np.float32), e['gain'], float(e.get('pan') or 0.0))
    for i, e in enumerate(x for x in C.ev('thud') if not hs_v11c.is_r3(x)):
        q = C.rng('desk:thud%d' % i); L = int(0.25 * SR)
        k = 0.7 * burst(L, q, 0.004, 300, 2600) + modal(L, [118 * q.uniform(0.95, 1.05), 196, 340, 610], [0.045, 0.03, 0.018, 0.01], [0.8, 0.6, 0.4, 0.25])
        # (kind 'floor': a body let down on the hall's floor, as the one that is seized in THE COMING is: lower and longer, no slap)
        if e.get('kind') == 'floor': k = 0.35 * burst(L, q, 0.012, 120, 900) + modal(L, [64 * q.uniform(0.95, 1.05), 118, 205], [0.07, 0.045, 0.03], [0.9, 0.6, 0.35])
        place(dry, e['t'], (TOUCH_LEVEL['thud'] * k / np.max(np.abs(k))).astype(np.float32), e['gain'], float(e.get('pan') or 0.0))
    for i, e in enumerate(C.ev('sitdown')):
        place(dry, e['t'], (TOUCH_LEVEL['sitdown'] * hs_new.sit_body(C.rng('desk:sit%d' % i))).astype(np.float32), e['gain'], float(e.get('pan') or 0.0))
    #   'lampout' a desk lamp goes out (its candidate is taken away): the relay under the desk drops and the tin shade answers, small
    for i, e in enumerate(C.ev('lampout')):
        q = C.rng('desk:lamp%d' % i); L = int(0.3 * SR)
        k = 0.6 * burst(L, q, 0.0008, 1200, 6000) + modal(L, [1480 * q.uniform(0.97, 1.03), 2350, 3900], [0.05, 0.03, 0.015], [0.35, 0.2, 0.1])
        place(dry, e['t'], (TOUCH_LEVEL['lampout'] * k / np.max(np.abs(k))).astype(np.float32), e['gain'], float(e.get('pan') or 0.0))
    dry = dry[:n]
    return (dry + 0.8 * convolve_ir(dry, desk_ir()) + 0.15 * convolve_ir(dry.mean(axis=1), hall_ir('near'))).astype(np.float32)

# =================================================================================================================== sitting
WAVE_LEVEL = 0.5    # the wave of the hall sitting down inside the layer (one body 2 m from the lens peaks at about 0.45)
def layer_sitting(C):
    """The hall sits.
    'signal' { t, dur, by }: the tone on which it sits: one flat note from the horns high on the walls, 800 Hz (a tone wheel's: second
              and third harmonic far down, a tremor of half a per cent), through a horn's band, cut square, and the hall ringing
              for three seconds after. Made here only when the loudspeaker's own tone has not been laid at that instant (the cue
              then carries `by: 'voice'`: lab/v11/voice's tone goes through the very horns that speak).
    'sitwave' { t, dur, seats, pulls }: one for each stretch of the picture that shows the hall going down. seats: every body that
              comes down on its chair in that stretch, [seconds into it, metres to the right of the lens, metres in front of it];
              pulls: every chair that is drawn in, [start, length, right, front]. Each body is a thump in the seat's pan, the shell on
              the seat a hundredth of a second later, the back on the backrest a tenth later; each chair a scrape of steel legs
              on polished concrete (kernels: hs_new.mass_kernels). Each is as loud and as far to one side as the lens has it, and
              comes as late as sound takes to cross the hall (a row 70 m off is heard a fifth of a second after it is seen):
              those within 6 m directly, those to 17 m dulled, and every one of them into the hall's reverberation, which is
              where the far half of the hall is heard. In the picture the order comes on at the board and the hall goes down row
              by row towards the door: so does the sound, a front that comes up the hall and breaks over the lens.
    Nominal: the tone has an RMS of 0.25 while it sounds; a body two metres from the lens peaks at about 0.45."""
    n = C.n; out = np.zeros((n + 8 * SR, 2), np.float32)
    for i, e in enumerate(C.ev('signal')):
        if e.get('by') == 'voice': continue
        rng = C.rng('sitting:tone%d' % i); dur = float(e.get('dur') or 0.55); L = int((dur + 0.1) * SR); v = np.arange(L) / SR
        ph = 2 * math.pi * np.cumsum(800.0 * (1 + 0.005 * noise_shaped(L, rng, lambda f: bp(f, 2, 12, 1))[:, 0])) / SR
        y = (np.sin(ph) + float(db(-26)) * np.sin(2 * ph + 0.4) + float(db(-30)) * np.sin(3 * ph + 1.0)) * np.clip(v / 0.004, 0, 1) * np.clip((dur - v) / 0.008, 0, 1)
        y = fft_filter(np.tanh(1.2 * y), lambda f: bp(f, 350, 3800, 2), pad=0.05); pad = np.zeros((L + int(5.0 * SR), 2), np.float32); pad[:L] = np.stack([y, y], axis=1)
        wet = convolve_ir(pad, hall_ir('sky'), cross=0.35); z = 0.6 * pad + wet * (0.9 * rms(pad[:L]) / (rms(wet[int(0.2 * SR):int(dur * SR)]) + 1e-9))
        z *= 0.25 * e['gain'] / (rms(z[int(0.1 * SR):int(dur * SR)]) + 1e-9); i0 = int(round(e['t'] * SR)); m = min(len(z), out.shape[0] - i0); out[i0:i0 + m] += z[:m].astype(np.float32)
    waves = C.ev('sitwave') + C.ev('risewave')      # (round two, the piece `taken`: 'risewave': the hall gets up: every chair pushed back, `pulls` only, the same scrape)
    if waves:
        V = 6; kern, slen = hs_new.mass_kernels(C.rng('sitting:kernels'), V); Lk = kern.shape[1]
        for wi, e in enumerate(waves):
            rng = C.rng('sitting:wave%d' % wi); dur = float(e.get('dur') or 3.0); L = int((dur + 0.35) * SR) + Lk; T, KI, X, Z, A = [], [], [], [], []
            for tau, x, z in (e.get('seats') or []):
                var = int(rng.integers(V)); st = float(rng.lognormal(0.0, 0.2))
                for row, dt, a in ((1, 0.0, 1.0), (2, rng.uniform(0.004, 0.02), 1.0), (3, rng.uniform(0.07, 0.11), 1.0)): T.append(tau + dt); KI.append(row * V + var); X.append(x); Z.append(z); A.append(a * st)
            for tau, ln, x, z in (e.get('pulls') or []):
                # (the scrape whose own length is nearest the time this chair takes)
                var = int(np.argmin(np.abs(slen - ln)) if rng.random() < 0.6 else rng.integers(V)); T.append(tau); KI.append(var); X.append(x); Z.append(z); A.append(float(rng.lognormal(0.0, 0.2)) * float(e.get('gain') or 1.0))      # (round two: a wave's chairs as hard as its cue says: 'risewave', thrust back by those who get up)
            if not T: continue
            T = np.array(T); KI = np.array(KI); X = np.array(X, float); Z = np.array(Z, float); A = np.array(A) * rng.choice([-1.0, 1.0], len(T))
            d = np.sqrt(X * X + Z * Z + 0.25); T = T + d / 343.0                     # as late as sound takes to come from there
            ok = (T >= 0.0) & (T < dur); T, KI, X, Z, A, d = T[ok], KI[ok], X[ok], Z[ok], A[ok], d[ok]
            if not len(T): continue
            p = np.round(T * SR).astype(np.int64); pan = 0.9 * X / d; ang = (pan + 1.0) * (math.pi / 4); itd = np.round(pan * 30).astype(np.int64)
            pos2 = np.stack([p + np.maximum(itd, 0), p + np.maximum(-itd, 0)], axis=1); fore = np.where(d < 3.0, 1.8, np.where(d < 6.0, 1.3, 0.8))
            amp2 = (A * fore / np.maximum(d, 1.6) * math.sqrt(2))[:, None] * np.stack([np.cos(ang), np.sin(ang)], axis=1)
            near = d < 6.0; mid = (d >= 6.0) & (d < 17.0); nf = 1 << 18; y = np.zeros((L, 2), np.float32)
            if near.any(): y += grains(L, pos2[near], KI[near], amp2[near], kern, nfft=nf)
            if mid.any(): y += grains(L, pos2[mid], KI[mid], amp2[mid], kern, nfft=nf, kern_mag=lambda f: lp(f, 5000, 1))
            # (what is seen is this stretch of the picture: what is heard directly ends with it, in the film's own 60 ms; the hall's answer rings on over the cut)
            cut = (1.0 - smoothstep((np.arange(L) / SR - (dur - EDGE)) / (2 * EDGE))).astype(np.float32)
            send = grains(L, p, KI, A, kern, nfft=nf)[:, 0] * cut; tail = np.zeros(L + int(6.0 * SR), np.float32); tail[:L] = send
            y = np.concatenate([y * cut[:, None], np.zeros((int(6.0 * SR), 2), np.float32)]) + convolve_ir(tail, hall_ir('crowd'))
            i0 = int(round(e['t'] * SR)); m = min(len(y), out.shape[0] - i0)
            if m > 0: out[i0:i0 + m] += (WAVE_LEVEL * e['gain'] * y[:m]).astype(np.float32)
    return out[:n]

LAYERS = {'corridor': layer_corridor, 'well': layer_well, 'day': layer_day, 'desk': layer_desk, 'sitting': layer_sitting}
NEEDS = {'corridor': ((), ('corridor',)), 'well': ((), ('well',)), 'day': ((), ('day',)),
         'desk': (('mouse', 'alarm', 'fpage', 'fstamp', 'fred', 'fline', 'twirl', 'blow', 'grip', 'thud', 'sitdown', 'lampout'), ('slide',)), 'sitting': (('signal', 'sitwave', 'risewave'), ())}
# level of each layer in the mix (dB on its nominal 1.0), in the manner of make_sound.LEVEL_DB
LEVEL_DB = {'corridor': -15.0, 'well': -11.0, 'day': -15.0, 'desk': -13.0, 'sitting': -12.0}
# the layers that belong to the hall: make_sound.py takes HALL_LAYERS out while the film is in another place
HALL_LAYERS = ('desk', 'sitting')
def active(cues):
    """The layers of this file that the cue file has anything for, in mix order (none for a cue file made before v11)."""
    ev = {e['type'] for e in cues['events']}; sp = {s['type'] for s in cues['spans']}
    return [k for k in LAYERS if ev & set(NEEDS[k][0]) or sp & set(NEEDS[k][1])]
