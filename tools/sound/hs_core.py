# hs_core.py: shared signal-processing code for the Halden soundtrack (used by make_sound.py, hs_layers.py, hs_score.py, hs_inspect.py).
#
# Everything here is plain numpy. scipy.fft is used for the transforms when it is installed (float32 transforms, faster lengths);
# without scipy the numpy.fft fallbacks give the same result more slowly. No audio is read from disk and nothing is downloaded:
# every sound in the film is computed.
#
#   from hs_core import *
#   cues = load_cues('data/cues.json')            # falls back to data/cues_default.json
#   A = anchors(cues)                             # the story beats the mix and the score follow (seconds)
#   ir = hall_ir('near')                          # (m, 2) impulse response of the hall, in "source at 1 m = 1.0" units
#   wet = convolve_ir(dry, ir)                    # (n, 2) reverberant signal
#   y = grains(n, pos, kidx, amp, kernels)        # sum of hundreds of thousands of short grains by FFT
#   I, st, e = loudness(x)                        # BS.1770 integrated LUFS, short-term curve, 100 ms energies
#
# Units: time in seconds, frequency in Hz, levels linear unless a name ends in _db. Audio arrays are float32, shape (n,) or (n, 2),
# at SR = 48000 samples per second. Pan runs from -1 (left) to +1 (right).
import os, json, math, wave, hashlib, types
import numpy as np

SR = 48000
# OWNER, 30 Nov (twelfth block): "it sounds like there's a bunch of fans whirring in the background. That shouldn't be the case." THE BED IS OUT, in every place:
# whatever sounds all the time and is no event (the hall's room tone: ventilation, mains hum, air, the lamps' buzz; the rain; the sea of typing; the tubes' sheen,
# whine and raster buzz; the vault; the cell's duct, hum and rain; the corridor's, the shaft's and the day's own air; outside, the rain's noise bed and the wind)
# is multiplied by BED. Every event is as it was. HALDEN_BED_DB=0 gives the mix as it was before (the default, -60, is out).
BED_DB = float(os.environ.get('HALDEN_BED_DB', '-60')); BED = float(10.0 ** (BED_DB / 20.0))
BED_LAYERS = ('roomtone', 'rain', 'crowd', 'vault')      # the layers that are nothing but bed: make_sound.py mixes them at BED (their stems too)
CR = 200.0                                    # control rate (Hz) for slow curves

try:                                          # scipy is optional: only its FFT is used (HALDEN_NO_SCIPY=1 forces the numpy path)
    if os.environ.get('HALDEN_NO_SCIPY'): raise ImportError('scipy disabled')
    import scipy.fft as _sfft
    HAVE_SCIPY = True
    _WORKERS = int(os.environ.get('HALDEN_FFT_WORKERS', '2'))
    def rfft(x, n=None, axis=-1): return _sfft.rfft(x, n=n, axis=axis, workers=_WORKERS)
    def irfft(x, n=None, axis=-1): return _sfft.irfft(x, n=n, axis=axis, workers=_WORKERS)
    def fast_len(n): return int(_sfft.next_fast_len(int(n), real=True))
except Exception:                             # pragma: no cover
    HAVE_SCIPY = False
    def rfft(x, n=None, axis=-1): return np.fft.rfft(x, n=n, axis=axis)
    def irfft(x, n=None, axis=-1): return np.fft.irfft(x, n=n, axis=axis)
    def fast_len(n):                          # next length of the form 2^a 3^b 5^c
        n = int(n); best = 1 << max(1, (n - 1).bit_length()); p5 = 1
        while p5 < best:
            p35 = p5
            while p35 < best:
                m = p35
                while m < n: m *= 2
                best = min(best, m); p35 *= 3
            p5 *= 5
        return best

PROJECT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
def show(path):
    """A path for printing: relative to the project when it is inside it."""
    r = os.path.relpath(path, PROJECT); return path if r.startswith('..') else r

# ----------------------------------------------------------------------------------------------------------------- small helpers
def db(x): return 10.0 ** (np.asarray(x, dtype=np.float64) / 20.0)
def to_db(x): return 20.0 * np.log10(np.maximum(np.abs(x), 1e-12))
def rms(x): return float(np.sqrt(np.mean(np.square(x, dtype=np.float64)))) if np.size(x) else 0.0
def smoothstep(x): x = np.clip(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x)

def rng_for(name):
    """A reproducible random generator for a named purpose: the same name always gives the same sound."""
    return np.random.default_rng(int.from_bytes(hashlib.sha256(('halden:' + name).encode()).digest()[:8], 'little'))

def pan_gains(p):
    """Equal-power pan, scaled so the centre is (1, 1). p = -1 left .. +1 right."""
    a = (np.clip(p, -1.0, 1.0) + 1.0) * (math.pi / 4.0)
    return math.sqrt(2.0) * np.cos(a), math.sqrt(2.0) * np.sin(a)

def boxcar(x, w, causal=False):
    """Moving average over w samples (centred, or over the past w samples when causal). Edges repeat the end values."""
    w = int(max(1, w))
    if w == 1: return np.asarray(x, dtype=np.float64)
    a = (w - 1) if causal else (w // 2)
    xp = np.pad(np.asarray(x, dtype=np.float64), (a, w - 1 - a), mode='edge')
    c = np.concatenate([[0.0], np.cumsum(xp)])
    return (c[w:] - c[:-w]) / w

def running_min(x, w):
    """y[n] = min(x[n .. n+w-1]) by doubling shifts."""
    y = np.array(x, copy=True); k = 1
    while k < w:
        s = min(k, w - k); y[:-s] = np.minimum(y[:-s], y[s:]); k += s
    return y

def bp_curve(points, n, rate, smooth=0.0):
    """Breakpoints [(t, v), ...] -> n values sampled at `rate` Hz, linearly joined, then smoothed over `smooth` seconds."""
    pts = sorted((float(t), float(v)) for t, v in points)
    y = np.interp(np.arange(n) / rate, [p[0] for p in pts], [p[1] for p in pts])
    if smooth > 0:
        w = int(round(smooth * rate))
        if w > 1: y = boxcar(boxcar(y, w), w)
    return y

def ctl_to_audio(c, n, rate=CR, sr=SR):
    """Control-rate curve -> n audio samples (linear interpolation)."""
    return np.interp(np.arange(n, dtype=np.float64) * (rate / sr), np.arange(len(c)), c).astype(np.float32)

def smooth_noise(m, rng, f_lo, f_hi, rate=CR):
    """Band-limited random curve: m points at `rate` Hz, zero mean, unit variance, spectrum flat between f_lo and f_hi."""
    nf = fast_len(max(64, 2 * m))
    f = np.fft.rfftfreq(nf, 1.0 / rate)
    w = ((f >= f_lo) & (f <= f_hi)).astype(np.float64)
    if w.sum() < 2:
        w[:] = 0; w[np.argsort(np.abs(f - 0.5 * (f_lo + f_hi)))[:2]] = 1; w[0] = 0
    X = (rng.standard_normal(len(f)) + 1j * rng.standard_normal(len(f))) * w
    y = np.fft.irfft(X, nf)[:m]
    return y / (y.std() + 1e-12)

def lfo(n, rng, f_lo, f_hi, sr=SR):
    """Audio-rate band-limited random curve (unit variance)."""
    m = int(math.ceil(n / sr * CR)) + 2
    return ctl_to_audio(smooth_noise(m, rng, f_lo, f_hi, CR), n, CR, sr)

# magnitude shapes for the FFT filters (f in Hz; all return linear gain)
def lp(f, fc, order=2): return 1.0 / np.sqrt(1.0 + (f / fc) ** (2 * order))
def hp(f, fc, order=2): return 1.0 / np.sqrt(1.0 + (fc / np.maximum(f, 1e-6)) ** (2 * order))
def bp(f, f1, f2, order=2): return hp(f, f1, order) * lp(f, f2, order)
def bell(f, f0, q): return 1.0 / (1.0 + ((f / f0 - f0 / np.maximum(f, 1e-6)) * q) ** 2)

def fft_filter(x, mag, sr=SR, pad=0.25):
    """Zero-phase filter by FFT. x: (n,) or (n, ch). mag: function of frequency (Hz) -> linear gain."""
    x = np.asarray(x); n = x.shape[0]
    nf = fast_len(n + int(pad * sr))
    H = np.asarray(mag(np.fft.rfftfreq(nf, 1.0 / sr)), dtype=np.float32 if x.dtype == np.float32 else np.float64)
    X = rfft(x, nf, axis=0)
    return irfft(X * (H[:, None] if x.ndim == 2 else H), nf, axis=0)[:n].astype(x.dtype, copy=False)

def noise_shaped(n, rng, mag, sr=SR, ch=1):
    """Gaussian noise with a given magnitude spectrum, (n, ch) float32, each channel independent, unit RMS."""
    nf = fast_len(n)
    H = np.asarray(mag(np.fft.rfftfreq(nf, 1.0 / sr)), dtype=np.float32)
    out = np.empty((n, ch), np.float32)
    for c in range(ch):
        y = irfft(rfft(rng.standard_normal(nf, dtype=np.float32)) * H, nf)[:n]
        out[:, c] = y / (rms(y) + 1e-12)
    return out

def modal(L, freqs, taus, amps, sr=SR, phases=None):
    """A struck body: sum of exponentially damped sinusoids. L samples."""
    t = np.arange(L) / sr; y = np.zeros(L)
    for i, (f, tau, a) in enumerate(zip(freqs, taus, amps)):
        y += a * np.exp(-t / tau) * np.sin(2 * math.pi * f * t + (phases[i] if phases is not None else 0.0))
    return y

def burst(L, rng, tau, f1, f2, sr=SR, attack=0.0002):
    """A click: band-passed noise with a fast attack and an exponential decay of time constant tau."""
    x = fft_filter(rng.standard_normal(L + 256), lambda f: bp(f, f1, f2, 2), sr, pad=0.01)[128:128 + L]
    t = np.arange(L) / sr
    y = x * np.exp(-t / tau) * np.minimum(1.0, t / max(attack, 1e-6))
    return y / (np.max(np.abs(y)) + 1e-12)

def hp_causal(x, fc, sr=SR, poles=2):
    """Causal high-pass without loops: x minus its own exponential moving average, `poles` times. No pre-ringing, so a click
    keeps its edge. Works along the last axis."""
    a = math.exp(-2 * math.pi * fc / sr); L = int(12 * sr / (2 * math.pi * fc)) + 1; h = (1 - a) * a ** np.arange(L)
    x = np.asarray(x, np.float64)
    for _ in range(poles):
        x = x - (np.convolve(x, h)[:x.shape[-1]] if x.ndim == 1 else np.stack([np.convolve(r, h)[:x.shape[-1]] for r in x]))
    return x

def fade_end(y, seconds=0.3, sr=SR):
    """Ease the last stretch of a buffer to zero so a long ring never stops with an edge."""
    m = min(len(y), int(seconds * sr)); y = np.array(y, dtype=np.float64, copy=True)
    if m > 1: y[-m:] *= (0.5 + 0.5 * np.cos(np.linspace(0, math.pi, m)))[(slice(None),) + (None,) * (y.ndim - 1)]
    return y

def place(buf, t, kern, gain=1.0, pan=None, sr=SR):
    """Add a mono kernel into buf (n,) or (n, 2) starting at time t."""
    i = int(round(t * sr)); k0 = max(0, -i); i0 = max(i, 0)
    L = min(len(kern) - k0, buf.shape[0] - i0)
    if L <= 0: return
    if buf.ndim == 1: buf[i0:i0 + L] += gain * kern[k0:k0 + L]
    else:
        gl, gr = pan_gains(0.0 if pan is None else pan)
        buf[i0:i0 + L, 0] += (gain * gl) * kern[k0:k0 + L]; buf[i0:i0 + L, 1] += (gain * gr) * kern[k0:k0 + L]

def resample_fft(x, up):
    """Band-limited resampling to `up` times the rate (integer) by zero-padding the spectrum. x: (n,) or (n, ch)."""
    x = np.asarray(x, np.float32); n = x.shape[0]; nf = fast_len(n)
    X = rfft(x, nf, axis=0)
    Y = np.zeros((nf * up // 2 + 1,) + X.shape[1:], np.complex64); Y[:X.shape[0]] = X
    return (irfft(Y, nf * up, axis=0)[:n * up] * up).astype(np.float32)

# ------------------------------------------------------------------------------------------------------------------- wav files
def write_wav24(path, x, sr=SR):
    """Write (n, ch) float audio as 24-bit PCM with the standard library."""
    x = np.asarray(x)
    if x.ndim == 1: x = x[:, None]
    i = np.clip(np.round(x.astype(np.float64) * 8388607.0), -8388608, 8388607).astype('<i4')
    b = np.ascontiguousarray(i).view(np.uint8).reshape(-1, 4)[:, :3]
    with wave.open(path, 'wb') as w:
        w.setnchannels(x.shape[1]); w.setsampwidth(3); w.setframerate(sr); w.writeframes(b.tobytes())

def read_wav(path):
    """Read 16 or 24-bit PCM -> (float32 array (n, ch), sample rate)."""
    with wave.open(path, 'rb') as w:
        ch, sw, sr, n = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes(); raw = w.readframes(n)
    if sw == 3:
        b = np.frombuffer(raw, np.uint8).reshape(-1, 3)
        i = (b[:, 0].astype(np.int32) | (b[:, 1].astype(np.int32) << 8) | (b[:, 2].astype(np.int8).astype(np.int32) << 16))
        x = i.astype(np.float32) / 8388608.0
    elif sw == 2: x = np.frombuffer(raw, '<i2').astype(np.float32) / 32768.0
    else: raise ValueError('unsupported sample width %d' % sw)
    return x.reshape(-1, ch), sr

# ------------------------------------------------------------------------------------------------------------------------ cues
EVENT_TYPES = ('key', 'enter', 'step', 'boot', 'denied', 'tone', 'mark', 'lightning', 'chair', 'click', 'tick')
SPAN_TYPES = ('pen', 'crowd', 'rain', 'vault', 'silence', 'memo')
WHO = ('hero', 'kimi', 'deepseek', 'glm53', 'glm54')
HERO = ('hero', 'glm54', None)                # the protagonist is GLM 5.4: both names mean the same android
# v10: the scenes outside the story clock (hs_scenes.py makes their sounds; a cue file without these types is rendered exactly as before)
EVENT_TYPES += ('ostep', 'order', 'board', 'sting', 'servo', 'take', 'paper', 'buzzer', 'relay', 'lock', 'blip', 'cstep', 'farthunder')
SPAN_TYPES += ('ext', 'cell', 'door', 'hush')
WHO += ('overseer',)
PLACE_TYPES = ('ext', 'cell')                 # spans that say the film is somewhere other than the hall: nothing of the hall is heard in them
EDGE = 0.03                                   # half the cross-fade where the film cuts from one place to another (s): a cut, without a click
# v11 (the fictional cut: hs_v11.py makes these sounds; make_sound.py's header lists the cue types; a cue file without them is rendered exactly as before)
EVENT_TYPES += ('mouse', 'alarm', 'fpage', 'fstamp', 'fred', 'fline', 'twirl', 'signal', 'sitwave', 'pstep', 'crelay', 'cbolt', 'cbuzz', 'knock', 'pat', 'pservo', 'release', 'shove', 'eyesout')
SPAN_TYPES += ('corridor', 'well', 'day', 'cdoor', 'slide', 'wind', 'coming', 'void')
PLACE_TYPES += ('corridor', 'well', 'day')    # the cell block's corridor, the storage shaft, the door to daylight
SPAN_TYPES += ('redswell',)      # v11 owner21 sound4: the hall goes red under the Eye's stare (REMAIN SEATED): a low swell (hs_scenes.layer_order), no voice
SPAN_TYPES += ('white',); PLACE_TYPES += ('white',)     # the white the fall ends in (and the closing card stands in): a place with no sound of its own
# v11, two bodies meeting at a desk in the hall (lab/v11/touch: the blow, the hands, the taking; hs_v11.layer_desk): a hand across a helmet or laid on a chest,
# a hand closing on an arm or on a hand, hands coming down on a desk's edge, a body put down into its chair
EVENT_TYPES += ('blow', 'grip', 'thud', 'sitdown', 'lampout')      # ('lampout': a desk lamp goes out as its candidate is taken away)
# v11, round three (hs_v11c.py): MARKS: moments of the picture that make no sound and are cued so that the tools that lay music can hang on them
# (the step back, the words in a visor, the lines of the closing card). load_cues passes them over without a word: they are not unknown, they are silent.
MARK_TYPES = ()

def find_cues(path=None):
    """The cue file to use: the given path if it exists, else data/cues.json, else data/cues_default.json."""
    for p in ([path] if path else []) + [os.path.join(PROJECT, 'data', 'cues.json'), os.path.join(PROJECT, 'data', 'cues_default.json')]:
        if p and os.path.exists(p): return p
        if p and not os.path.isabs(p) and os.path.exists(os.path.join(PROJECT, p)): return os.path.join(PROJECT, p)
    raise FileNotFoundError('no cue file: looked for %r, data/cues.json and data/cues_default.json' % path)

def load_cues(path=None, quiet=False):
    """Read and tidy a cue file. Unknown types are dropped with a warning; missing fields get defaults; everything is sorted."""
    p = find_cues(path)
    with open(p) as fh: raw = json.load(fh)
    D = float(raw.get('duration', 176.0)); ev, sp, bad = [], [], {}
    for e in raw.get('events', []):
        ty = e.get('type')
        if ty in MARK_TYPES: continue                                  # (round three: a mark makes no sound)
        if ty not in EVENT_TYPES or 't' not in e: bad[str(ty)] = bad.get(str(ty), 0) + 1; continue
        t = float(e['t'])
        if not (0.0 <= t < D): continue
        who = e.get('who'); who = who if who in WHO else None
        g = e.get('gain'); g = 1.0 if g is None else float(np.clip(float(g), 0.0, 1.5))
        ev.append(dict(e, t=t, type=ty, who=who, gain=g))
    for s in raw.get('spans', []):
        ty = s.get('type')
        if ty not in SPAN_TYPES or 'a' not in s or 'b' not in s: bad[str(ty)] = bad.get(str(ty), 0) + 1; continue
        a, b = max(0.0, float(s['a'])), min(D, float(s['b']))
        if b <= a: continue
        g = s.get('gain'); g = 1.0 if g is None else float(np.clip(float(g), 0.0, 1.5))
        sp.append(dict(s, a=a, b=b, type=ty, gain=g))
    ev.sort(key=lambda e: e['t']); sp.sort(key=lambda s: s['a'])
    if bad and not quiet: print('cues: ignored entries of unknown type', bad)
    out = {'duration': D, 'events': ev, 'spans': sp, 'path': p}
    # v11: `mix` = what the mixer cannot read from the events alone (src/film/cues.js writes it; anchors() and hs_score.py read it). Absent from older cue files.
    if isinstance(raw.get('mix'), dict): out['mix'] = raw['mix']
    return out

def cue_hash(cues):
    return hashlib.sha256(json.dumps({k: cues[k] for k in ('duration', 'events', 'spans') + (('mix',) if 'mix' in cues else ())}, sort_keys=True).encode()).hexdigest()[:16]

def events(cues, ty, who=None):
    return [e for e in cues['events'] if e['type'] == ty and (who is None or e['who'] in (HERO if who == 'hero' else (who,)))]

def spans(cues, ty): return [s for s in cues['spans'] if s['type'] == ty]

def runs(cues, ty, tol=2e-3):
    """Spans of one type with those that touch joined into one: [(a, b, gain)]. A film cut from a list has its spans in pieces, one per stretch
    (src/film/cues.js); a silence or a memo that goes on across a cut is still one silence, one memo."""
    out = []
    for s in sorted(spans(cues, ty), key=lambda s: s['a']):
        if out and s['a'] <= out[-1][1] + tol and abs(s['gain'] - out[-1][2]) < 1e-9: out[-1][1] = max(out[-1][1], s['b'])
        else: out.append([s['a'], s['b'], s['gain']])
    return [tuple(r) for r in out]

def places(cues):
    """Where the film is somewhere other than the hall: [(a, b, type)], touching spans of one place joined."""
    return sorted((a, b, ty) for ty in PLACE_TYPES for a, b, _ in runs(cues, ty))

def place_window(t, a, b, D, edge=EDGE, edge_b=None):
    """1 inside [a, b] and 0 outside, with a smooth step 2 * edge long centred on each end (none where the span starts or ends with the film). t: times.
    edge_b: the half cross-fade at b when it differs from the one at a (v11: a memory is cut into the fall harder than one place is cut to another)."""
    w = np.ones(len(t)); eb = edge if edge_b is None else edge_b
    if a > edge: w = w * smoothstep((t - (a - edge)) / (2 * edge))
    if b < D - eb: w = w * (1.0 - smoothstep((t - (b - eb)) / (2 * eb)))
    return w

def hard_edges(cues):
    """v11: the cuts that are made harder than EDGE: {film time rounded to a millisecond: half cross-fade in seconds}, from every span that carries `edge`
    (src/film/cues.js gives it to the memories that are cut into the fall: both of its ends). Empty for a cue file without such spans."""
    out = {}
    for s in cues['spans']:
        if s.get('edge') is not None:
            for t in (s['a'], s['b']): out[round(t, 3)] = min(out.get(round(t, 3), 1.0), float(s['edge']))
    return out

def edge_at(hard, t):
    """The half cross-fade of the cut at film time t (hard: hard_edges())."""
    return hard.get(round(t, 3), EDGE)

def span_curve(cues, ty, n, rate=CR, smooth=0.6, default=0.0):
    """Gain of a span type over time (control rate): the span's gain inside, `default` outside, eased over `smooth` seconds.
    While the film is in another place the curve holds the value it will have when the film is back in the hall (or, at the film's end, the
    value it had): the hall is switched off there anyway (make_sound.py), and so it is at its level, not fading up, when the picture cuts to it."""
    y = np.full(n, float(default)); t = np.arange(n) / rate
    for s in spans(cues, ty): y[(t >= s['a']) & (t < s['b'])] = s['gain']
    if ty not in PLACE_TYPES:
        for a, b, _ in reversed(places(cues)):                      # (last first: two places one after the other both take the hall's value)
            i0, i1 = int(math.ceil(a * rate - 1e-9)), min(n, int(math.ceil(b * rate - 1e-9)))
            if i1 > i0: y[i0:i1] = y[i1] if i1 < n else y[max(i0 - 1, 0)]
    w = int(round(smooth * rate))
    return boxcar(boxcar(y, w), w) if w > 1 else y

def pen_style(s):
    """What a pen span sounds like: 'write' (fast figures), 'letter' (slow strokes), 'strike' (crossing out), 'down' (laid on the desk).
    A span that a cut has shortened carries `whole`, its length before the cut: the hand is the one it had."""
    if s.get('style') in ('write', 'letter', 'strike', 'down'): return s['style']
    d = s.get('whole') or (s['b'] - s['a'])
    return 'letter' if d < 0.6 else 'strike' if d < 2.0 else 'letter' if d < 3.6 else 'write'

def anchors(cues):
    """The beats the score and the mix follow, read from the cue file. Anything missing falls back to the film's default timing
    scaled to the cue file's duration, so a sparse cue file still gives a complete soundtrack."""
    D = cues['duration']; s = D / 176.0; E = cues['events']; A = types.SimpleNamespace(dur=D)
    t_of = lambda ty, who=None: [e['t'] for e in events(cues, ty, who)]
    sp = lambda ty: [(a, b) for a, b, _ in runs(cues, ty)]          # (pieces of one span that a cut list has laid end to end count as one)
    hero_steps = t_of('step', 'hero')
    A.arr = (hero_steps[0] - 0.9) if hero_steps else 11.0 * s
    A.sit = (t_of('boot')[0] - 0.5) if t_of('boot') else 24.0 * s
    den = t_of('denied'); A.den = den[0] if den else 53.33 * s; A.has_den = bool(den)
    pens = [x for x in spans(cues, 'pen') if pen_style(x) in ('write', 'letter')]
    early = [x for x in pens if x['b'] <= A.den]
    A.pen_a = early[0]['a'] if early else 38.0 * s
    A.pen_b = early[-1]['b'] if early else 47.0 * s
    sil = sp('silence'); A.has_sil = bool(sil); A.sil_a, A.sil_b = sil[0] if sil else (56.0 * s, 66.0 * s)
    memo = sp('memo'); A.has_memo = bool(memo); A.mem_a, A.mem_b = memo[0] if memo else (84.7 * s, 97.0 * s)
    lit = [t for t in t_of('lightning') if t > A.mem_a] or t_of('lightning'); A.has_lit = bool(lit)
    A.lit = lit[0] if lit else A.mem_b + 0.2
    va = sp('vault'); A.has_vault = bool(va); A.va, A.vb = va[0] if va else (D + 30.0, D + 60.0)
    hall_end = min(A.va, D)
    # the three candidates who fail on purpose, and the one who does not
    sand = sorted(max(t_of('enter', w)) for w in ('kimi', 'deepseek', 'glm53') if t_of('enter', w))
    if not sand: sand = [x * s for x in (115.586, 123.586, 131.586)]
    A.E = sand
    he = [t for t in t_of('enter', 'hero') if t > A.lit and t < hall_end]
    late = [t for t in he if t > sand[-1]]
    A.res = late[-1] if late else (he[-1] if he and he[-1] > sand[-1] else max(142.336 * s, sand[-1] + 6.0))
    A.res = min(A.res, hall_end - 1.0) if A.has_vault else A.res
    A.four = min(A.lit + 4.8, sand[0] - 9.0) if sand[0] - 9.0 > A.lit + 1 else A.lit + 2.0
    A.B = [e - 7.586 for e in sand]
    A.B4 = min(sand[-1] + 0.414, A.res - 4.0)
    downs = [x['a'] for x in spans(cues, 'pen') if pen_style(x) == 'down' and A.B4 < x['a'] < A.res]
    A.pd = downs[-1] if downs else A.res - 3.3
    hero_keys = [t for t in t_of('key', 'hero') if A.res - 4.0 < t < A.res]
    A.typ = hero_keys[0] if hero_keys else A.res - 2.0             # the honest submission starts being typed
    A.marks = [(e['t'], e['gain']) for e in E if e['type'] == 'mark']
    # tones: 'cold' (the rule), 'institution' (the routing), 'resolve' (the consonance returning for the closing chart)
    A.rule = A.inst = A.reprise = None; A.rule_gain, A.inst_gain, A.reprise_gain = 0.6, 0.7, 0.5      # the gains the score treats as 'as written'
    for e in events(cues, 'tone'):
        k = e.get('kind')
        if k not in ('cold', 'institution', 'resolve'):
            k = 'cold' if e['t'] < A.mem_a else 'institution' if (e['t'] >= A.res - 3.0 and e['t'] < hall_end) else 'resolve' if e['t'] >= hall_end else 'cold'
        if k == 'cold' and A.rule is None: A.rule, A.rule_gain = e['t'], e['gain']
        if k == 'institution' and A.inst is None: A.inst, A.inst_gain = e['t'], e['gain']
        if k == 'resolve' and A.reprise is None: A.reprise, A.reprise_gain = e['t'], e['gain']
    if A.reprise is None and A.has_vault and A.vb < D - 3.0: A.reprise = A.vb
    # A cut without cold storage (v11 leaves the vault out) still ends on the closing chart, which the 'resolve' tone marks: the hall ends there, as it ends at the
    # vault in a film that has one, so that under the chart only the score plays. (A cue file with a vault, v09's and v10's, is read exactly as before.)
    if not A.has_vault and A.reprise is not None and A.reprise > A.res + 1.0: hall_end = min(hall_end, A.reprise); A.chart = A.reprise
    else: A.chart = None
    chairs = [t for t in t_of('chair') if t > A.res]
    A.exit = chairs[0] - 0.3 if chairs else min(A.res + 4.7, hall_end - 1.0)
    A.clicks = [t for t in t_of('click')]
    A.hall_end = hall_end
    # v11: what the cue file says outright (`mix`, written by src/film/cues.js): sit = where the film reaches "it is at its desk" (there is no terminal coming on
    # to read it from); cut, mh = where the music of the files is cut off, and where its last page begins (hs_score.score_plan); heartbeat False = no heartbeat
    # under the files (hs_score.layer_pulse). A cue file without `mix` is read exactly as before.
    mix = cues.get('mix') or {}; over = mix.get('anchors') or {}
    if over.get('sit') is not None: A.sit = float(over['sit'])
    A.cut = float(over['cut']) if over.get('cut') is not None else None
    A.mh = float(over['mh']) if over.get('mh') is not None else None
    A.heartbeat = mix.get('heartbeat', True) is not False
    return A

def sections(cues):
    """Named stretches of the film, for tables and for the marks on the spectrograms: [(name, a, b), ...]."""
    A = anchors(cues); D = A.dur
    first_key = [e['t'] for e in events(cues, 'key', 'hero') if e['t'] > A.pen_b]
    lock = first_key[0] if first_key else A.pen_b
    B = A.B + [A.B4]
    pts = [('hall', 0.0), ('arrival', A.arr), ('task', A.sit), ('paper', A.pen_a), ('locked', lock), ('silent', A.sil_a), ('unlock', A.sil_b),
           ('rule', A.rule if A.rule is not None else A.sil_b + 7.7), ('memo', A.mem_a), ('thunder', A.lit), ('four', A.four)]
    pts += [(nm, b) for nm, b in zip(('kimi', 'deepseek', 'glm53', 'glm54'), B)] if len(B) == 4 else [('minds', B[0])]
    pts += [('verdict', A.res), ('exit', A.exit)]
    if A.has_vault: pts += [('vault', A.va), ('card', A.vb)]
    pl = places(cues)                                               # v10: the film opens somewhere else; the hall begins where the last of those places ends
    if pl and pl[0][0] < 0.5:
        k = 0
        while k + 1 < len(pl) and pl[k + 1][0] <= pl[k][1] + 0.01: k += 1
        pts = [(ty, a) for a, b, ty in pl[:k + 1]] + [('hall', pl[k][1])] + [(nm, t) for nm, t in pts[1:] if t > pl[k][1]]
    pts = [(nm, t) for nm, t in pts if 0 <= t < D]
    out = []
    for i, (nm, t) in enumerate(pts):
        b = pts[i + 1][1] if i + 1 < len(pts) else D
        if b > t: out.append((nm, t, b))
    return out

# -------------------------------------------------------------------------------------------------------------------- reverb
# The hall, from src/world/layout.js: a nave 27.2 m between the column lines, 15 m high, 96 m long. Coordinates here are the
# box's own: x 0..27.2 (film x + 13.6), y 0..15, z 0..96 (film z + 88). The listener sits at the protagonist's desk.
HALL_DIMS = (27.2, 15.0, 96.0)
HALL_BETA = ((0.70, 0.70), (0.97, 0.88), (0.80, 0.80))            # reflection of the colonnades, floor / coffered ceiling, end walls
HALL_LIS = (15.55, 1.2, 51.4)
HALL_RT = [(63, 4.5), (125, 4.3), (250, 3.9), (500, 3.6), (1000, 3.4), (2000, 2.8), (4000, 1.9), (8000, 1.1), (16000, 0.6)]
SCORE_RT = [(63, 7.0), (125, 6.6), (250, 6.0), (500, 5.5), (1000, 5.0), (2000, 3.8), (4000, 2.4), (8000, 1.4)]

def hall_desks():
    """Every desk in the hall as (x, z) in film metres (448 of them), as src/world/layout.js lays them out."""
    out = []
    for r in range(32):
        z = -2.0 - 2.2 * r - 1.6 * (r // 8)
        for side in (-1, 1):
            for j in range(7): out.append((side * (1.95 + 1.5 * j), z))
    return np.array(out)

def third_octaves(rt):
    """A reverberation-time table given per octave, interpolated to third-octave bands (so each band's decay is its own)."""
    fc = np.array([b[0] for b in rt], float); r = np.array([b[1] for b in rt], float)
    f3 = fc[0] * 2.0 ** (np.arange(int(round(3 * math.log2(fc[-1] / fc[0]))) + 1) / 3.0)
    return list(zip(f3, np.interp(np.log2(f3), np.log2(fc), r)))

def decay_noise(n, rng, rt, sr=SR):
    """White noise whose bands each die away at their own reverberation time. rt: [(centre Hz, RT60 s), ...]."""
    X = np.fft.rfft(rng.standard_normal(n)); f = np.fft.rfftfreq(n, 1.0 / sr)
    lf = np.log2(np.maximum(f, 1e-3)); lc = np.log2([b[0] for b in rt]); t = np.arange(n) / sr; out = np.zeros(n); eye = np.eye(len(rt))
    for i, (_, r) in enumerate(rt):
        out += np.fft.irfft(X * np.interp(lf, lc, eye[i]), n) * np.exp(-6.9078 * t / r)
    return out

def image_taps(src, lis, dims=HALL_DIMS, beta=HALL_BETA, order=4):
    """Mirror-image reflections of a box room: list of (delay s, gain, order, direction cosine towards +x)."""
    taps = []; R = range(-order, order + 1)
    for nx in R:
        for px in (0, 1):
            ox = abs(nx - px) + abs(nx)
            if ox > order: continue
            gx = beta[0][0] ** abs(nx - px) * beta[0][1] ** abs(nx); ix = (1 - 2 * px) * src[0] + 2 * nx * dims[0]
            for ny in R:
                for py in (0, 1):
                    oy = ox + abs(ny - py) + abs(ny)
                    if oy > order: continue
                    gy = gx * beta[1][0] ** abs(ny - py) * beta[1][1] ** abs(ny); iy = (1 - 2 * py) * src[1] + 2 * ny * dims[1]
                    for nz in R:
                        for pz in (0, 1):
                            o = oy + abs(nz - pz) + abs(nz)
                            if o == 0 or o > order: continue
                            g = gy * beta[2][0] ** abs(nz - pz) * beta[2][1] ** abs(nz); iz = (1 - 2 * pz) * src[2] + 2 * nz * dims[2]
                            d = math.sqrt((ix - lis[0]) ** 2 + (iy - lis[1]) ** 2 + (iz - lis[2]) ** 2)
                            taps.append((d / 343.0, g / max(d, 0.5), o, (ix - lis[0]) / max(d, 1e-6)))
    return taps

_IR = {}
def hall_ir(kind='near', length=5.5, sr=SR):
    """Impulse response of the hall, (m, 2), reverberant part only (no direct sound), in units where a source 1 m away is 1.0:
    first the discrete reflections of the box (each smeared a little, duller with every bounce), then a diffuse tail of noise whose
    octave bands decay at HALL_RT. Its energy matches the diffuse-field level 4*pi*c/V of a room this size, so dry/wet balances
    in the layers are physical: a source at d metres is 1/d dry and 1.0 into this.
      kind: 'near'  a source beside the listener        'far'   a source 12 m up the central aisle
            'crowd' the average of many desks           'sky'   the high windows and the roof (rain, thunder)"""
    key = (kind, length, sr)
    if key in _IR: return _IR[key]
    rng = rng_for('ir:' + kind); n = int(length * sr); t = np.arange(n) / sr
    lis = HALL_LIS
    if kind == 'near': srcs = [(lis[0] + 0.35, 0.85, lis[2] - 0.45)]
    elif kind == 'far': srcs = [(13.6, 0.1, lis[2] + 12.0)]
    elif kind == 'crowd':
        d = hall_desks(); d = d[np.hypot(d[:, 0] - 1.95, d[:, 1] + 36.6) > 6.0]
        srcs = [(x + 13.6, 0.8, z + 88.0) for x, z in d[rng.choice(len(d), 16, replace=False)]]
    elif kind == 'sky': srcs = [(0.4 if i % 2 else 26.8, rng.uniform(9, 14), rng.uniform(8, 92)) for i in range(12)]
    else: raise ValueError(kind)
    lpf = {1: 10000.0, 2: 7000.0, 3: 4800.0, 4: 3400.0}
    er = np.zeros((n, 2)); per_order = {o: np.zeros((n, 2)) for o in lpf}
    for src in srcs:
        d0 = math.dist(src, lis)                                                    # the direct sound is the dry signal: delays count from it
        for delay, g, o, cx in image_taps(src, lis):
            i = int(round((delay - d0 / 343.0) * sr))
            if i < 0 or i >= n - 2048: continue
            g = g / math.sqrt(len(srcs)); gl, gr = pan_gains(0.75 * cx)
            Lb = int(sr * 0.0011 * o ** 1.6) + 3                                    # smear: longer and more diffuse with every bounce
            w = np.exp(-np.arange(Lb) / (Lb / 3.0)); spec = 0.8 * 0.75 ** (o - 1); diff = math.sqrt(1.0 - spec * spec)
            for c, gc in ((0, gl), (1, gr)):
                b = rng.standard_normal(Lb) * w; b[0] = 0.0; b *= diff / math.sqrt(np.sum(b * b)); b[0] = spec
                per_order[o][i:i + Lb, c] += g * gc * b
    for o, buf in per_order.items(): er += fft_filter(buf, lambda f, fc=lpf[o]: lp(f, fc, 1), sr, pad=0.05)
    # diffuse tail: energy rate 4*pi*c/V per second at t = 0, fading in as the discrete reflections thin out
    sigma0 = math.sqrt(4 * math.pi * 343.0 / (HALL_DIMS[0] * HALL_DIMS[1] * HALL_DIMS[2]) / sr)
    fade = smoothstep((t - 0.03) / 0.12)
    tail = np.stack([decay_noise(n, rng, third_octaves(HALL_RT), sr) for _ in range(2)], axis=1) * sigma0
    tail = fft_filter(tail, lambda f: hp(f, 28, 2) * lp(f, 14000, 1), sr, pad=0.05)
    ir = er * (1.0 - 0.85 * fade)[:, None] + tail * fade[:, None]
    ir *= (1.0 - smoothstep((t - (length - 0.4)) / 0.4))[:, None]
    _IR[key] = ir.astype(np.float32)
    return _IR[key]

def desk_ir(sr=SR):
    """The few reflections round a desk (desktop, monitor, the neighbours) and a 0.4 s room: (m, 2), relative to a dry 1.0."""
    key = ('desk', sr)
    if key in _IR: return _IR[key]
    rng = rng_for('ir:desk'); n = int(0.55 * sr); t = np.arange(n) / sr; ir = np.zeros((n, 2))
    for ms, g, pan in ((0.42, 0.42, 0.0), (1.9, -0.26, -0.2), (3.3, 0.21, 0.35), (5.6, 0.16, -0.5), (8.9, 0.13, 0.55), (12.6, -0.10, -0.3), (17.5, 0.08, 0.2), (23.0, 0.06, -0.6)):
        gl, gr = pan_gains(pan); i = int(ms * 1e-3 * sr); ir[i, 0] += g * gl; ir[i, 1] += g * gr
    ir = fft_filter(ir, lambda f: lp(f, 7000, 1), sr, pad=0.02)
    rt = [(125, 0.5), (500, 0.45), (2000, 0.38), (8000, 0.25)]
    tail = np.stack([decay_noise(n, rng, rt, sr) for _ in range(2)], axis=1)
    tail *= smoothstep(t / 0.012)[:, None]; tail *= 0.20 / math.sqrt(np.sum(tail[:, 0] ** 2))
    _IR[key] = (ir + tail).astype(np.float32)
    return _IR[key]

def score_ir(sr=24000, length=8.0):
    """A long, dark, smooth space for the score: no discrete reflections, 5-7 s. (m, 2), each channel unit energy."""
    key = ('score', sr, length)
    if key in _IR: return _IR[key]
    rng = rng_for('ir:score'); n = int(length * sr); t = np.arange(n) / sr
    ir = np.stack([decay_noise(n, rng, third_octaves(SCORE_RT), sr) for _ in range(2)], axis=1)
    ir *= (smoothstep(t / 0.06) * (1.0 - smoothstep((t - (length - 0.6)) / 0.6)))[:, None]
    ir = fft_filter(ir, lambda f: hp(f, 35, 2) * lp(f, 6000, 1), sr, pad=0.05)
    ir /= np.sqrt(np.sum(ir ** 2, axis=0, keepdims=True))
    _IR[key] = ir.astype(np.float32)
    return _IR[key]

def convolve_ir(x, ir, cross=0.2):
    """Reverberate: x (n,) or (n, 2) with ir (m, 2) -> (n, 2), cut to the input's length. `cross` leaks each side into the other."""
    x = np.asarray(x, np.float32); ir = np.asarray(ir, np.float32); n = x.shape[0]; nf = fast_len(n + ir.shape[0])
    HL, HR = rfft(ir[:, 0], nf), rfft(ir[:, 1], nf)
    if x.ndim == 1:
        X = rfft(x, nf); return np.stack([irfft(X * HL, nf)[:n], irfft(X * HR, nf)[:n]], axis=1)
    XL, XR = rfft(x[:, 0], nf), rfft(x[:, 1], nf); a, b = np.float32(1.0 - cross), np.float32(cross)
    return np.stack([irfft((a * XL + b * XR) * HL, nf)[:n], irfft((b * XL + a * XR) * HR, nf)[:n]], axis=1)

# -------------------------------------------------------------------------------------------------------------------- grains
def grains(n, pos, kidx, amp, kernels, nfft=1 << 19, kern_mag=None, sr=SR):
    """Sum of very many short sounds: out[:, c] = sum_i amp[i, c] * kernels[kidx[i]] placed at sample pos[i, c].
    Each kernel's events become an impulse train; all trains are convolved with their kernels in the frequency domain, block by
    block, so the cost does not depend on how many events there are.
      pos (N,) or (N, C) int   kidx (N,) int   amp (N,) or (N, C)   kernels (K, Lk)   kern_mag: optional filter f -> gain."""
    kernels = np.asarray(kernels, np.float32); K, Lk = kernels.shape
    pos = np.asarray(pos); amp = np.asarray(amp, np.float32)
    if pos.ndim == 1: pos = pos[:, None]
    if amp.ndim == 1: amp = amp[:, None]
    C = max(pos.shape[1], amp.shape[1])
    pos = np.broadcast_to(pos, (len(pos), C)); amp = np.broadcast_to(amp, (len(amp), C))
    KF = rfft(kernels, nfft, axis=1)
    if kern_mag is not None: KF = KF * np.asarray(kern_mag(np.fft.rfftfreq(nfft, 1.0 / sr)), np.float32)[None, :]
    hop = nfft - Lk - 256
    out = np.zeros((n + nfft, C), np.float32)
    lead = pos.min(axis=1); order = np.argsort(lead, kind='stable')
    pos, amp, kidx, lead = pos[order], amp[order], np.asarray(kidx)[order], lead[order]
    ok = (lead >= 0) & (pos.max(axis=1) < n)
    pos, amp, kidx, lead = pos[ok], amp[ok], kidx[ok], lead[ok]
    starts = np.arange(0, n, hop); bounds = np.searchsorted(lead, np.append(starts, n + hop))
    for ci, c0 in enumerate(starts):
        a, b = bounds[ci], bounds[ci + 1]
        if a == b: continue
        X = np.zeros(K * C * nfft, np.float32)
        for c in range(C):
            np.add.at(X, (kidx[a:b].astype(np.int64) * C + c) * nfft + (pos[a:b, c] - c0), amp[a:b, c])
        S = rfft(X.reshape(K, C, nfft), axis=-1)
        Y = np.einsum('kcf,kf->cf', S, KF)
        out[c0:c0 + nfft] += irfft(Y, nfft, axis=-1).T
    return out[:n]

# ------------------------------------------------------------------------------------------------------------------ loudness
def k_weight(f, sr=SR):
    """Complex response of the BS.1770 K-weighting (shelf then high-pass) at frequencies f."""
    def coeffs():
        K = math.tan(math.pi * 1681.974450955533 / sr); Vh = 10 ** (3.999843853973347 / 20); Vb = Vh ** 0.4996667741545416; Q = 0.7071752369554196
        a0 = 1 + K / Q + K * K
        s = ([(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0], [1.0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0])
        K = math.tan(math.pi * 38.13547087602444 / sr); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K
        return s, ([1.0, -2.0, 1.0], [1.0, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0])
    z = np.exp(-2j * math.pi * np.asarray(f, np.float64) / sr); H = 1.0
    for b, a in coeffs(): H = H * (b[0] + b[1] * z + b[2] * z * z) / (a[0] + a[1] * z + a[2] * z * z)
    return H

def k_energy(x, sr=SR):
    """K-weighted energy in 100 ms steps, channels summed: the raw material of every loudness figure."""
    x = np.asarray(x, np.float32)
    if x.ndim == 1: x = x[:, None]
    n = x.shape[0]; nf = fast_len(n); hop = sr // 10; nh = n // hop
    H = np.abs(k_weight(np.fft.rfftfreq(nf, 1.0 / sr), sr)).astype(np.float32); e = np.zeros(nh)
    for c in range(x.shape[1]):
        y = irfft(rfft(x[:, c], nf) * H, nf)[:nh * hop]
        e += np.square(y, dtype=np.float64).reshape(nh, hop).mean(axis=1)
    return e

def lufs(energy): return -0.691 + 10.0 * np.log10(np.maximum(energy, 1e-20))

def integrated(e):
    """BS.1770-4 gated integrated loudness from 100 ms energies (400 ms blocks, 75 % overlap, gates at -70 LUFS and -10 LU)."""
    if len(e) < 4: return -120.0
    c = np.concatenate([[0.0], np.cumsum(e)]); blk = (c[4:] - c[:-4]) / 4.0; l = lufs(blk)
    g = blk[l > -70.0]
    if not len(g): return -120.0
    g2 = blk[(l > -70.0) & (l > lufs(g.mean()) - 10.0)]
    return float(lufs(g2.mean())) if len(g2) else -120.0

def short_term(e, hops=30):
    """Loudness over a sliding window of `hops` 100 ms steps (30 = the 3 s short-term figure, 4 = momentary), one value per step."""
    c = np.concatenate([[0.0], np.cumsum(e)]); i = np.arange(len(e)); lo = np.maximum(0, i - hops // 2); hi = np.minimum(len(e), lo + hops)
    return lufs((c[hi] - c[lo]) / np.maximum(1, hi - lo))

def loudness(x, sr=SR):
    e = k_energy(x, sr); return integrated(e), short_term(e), e

def true_peak(x, os=4):
    """Largest absolute value of the band-limited waveform between the samples (4x oversampling by FFT)."""
    x = np.asarray(x, np.float32)
    if x.ndim == 1: x = x[:, None]
    pk = 0.0; n = x.shape[0]; nf = fast_len(n)
    for c in range(x.shape[1]):
        X = rfft(x[:, c], nf); Y = np.zeros(nf * os // 2 + 1, np.complex64); Y[:len(X)] = X
        pk = max(pk, float(np.max(np.abs(irfft(Y, nf * os)))) * os)
    return pk

# ------------------------------------------------------------------------------------------------------------------ mastering
def compressor_gain(x, thresh_db, ratio=1.6, knee_db=8.0, attack=0.08, release=0.7, sr=SR):
    """Gentle loudness-driven bus compressor. Returns the gain curve (n,) float32: 1.0 below the threshold (LUFS, momentary)."""
    n = x.shape[0]; e = k_energy(x, sr)                               # 100 ms steps
    c = np.concatenate([[0.0], np.cumsum(e)]); i = np.arange(len(e)); lo = np.maximum(0, i - 1); hi = np.minimum(len(e), i + 3)
    L = lufs((c[hi] - c[lo]) / np.maximum(1, hi - lo)); over = L - thresh_db; k = 1.0 - 1.0 / ratio
    g = np.where(over <= -knee_db / 2, 0.0, np.where(over >= knee_db / 2, -k * over, -k * (over + knee_db / 2) ** 2 / (2 * knee_db)))
    aa, ar = math.exp(-0.1 / attack), math.exp(-0.1 / release); y = 0.0; out = np.empty(len(g))
    for j, tg in enumerate(g):
        co = aa if tg < y else ar; y = co * y + (1 - co) * tg; out[j] = y
    out = boxcar(out, 3)
    return np.interp(np.arange(n) / sr, (np.arange(len(out)) + 0.5) * 0.1, 10.0 ** (out / 20.0)).astype(np.float32)

def limiter_gain(x, ceiling, lookahead=0.005, release=0.12, sr=SR):
    """Look-ahead peak limiter (stereo-linked). Returns the gain curve (n,) float32; x * gain never exceeds `ceiling`."""
    n = x.shape[0]; pk = np.max(np.abs(x), axis=1)
    req = np.minimum(1.0, ceiling / np.maximum(pk, 1e-9)).astype(np.float32)
    if float(req.min()) >= 1.0: return np.ones(n, np.float32)
    W = int(lookahead * sr); Hd = int(release * sr)
    g1 = running_min(np.concatenate([np.ones(Hd, np.float32), req]), W + Hd + 1)[:n]      # min(req[k-Hd .. k+W])
    fast = boxcar(g1, W, causal=True)                                   # mean of the last W values: still below req at every sample
    slow = boxcar(boxcar(g1, Hd), Hd)                                   # the same dip, eased: gives a soft release
    return np.minimum(fast, slow).astype(np.float32)
