# common.py: decoding (in memory, the recordings are read where they lie and never copied), chroma, chords, loudness helpers. numpy + scipy + ffmpeg only.
import os, sys, json, subprocess, wave, numpy as np
from scipy import signal as ss
SR = 48000; P = "/Users/ataha/Downloads/Playlist MP3s"
AND = P + "/02 - Nicholas Britell - Andante in C Minor.mp3"; NOV = P + "/01 - Max Richter - November.mp3"
H = os.path.dirname(os.path.abspath(__file__))
NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']

def decode(path):
    raw = subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', path, '-f', 'f32le', '-ac', '2', '-ar', str(SR), 'pipe:1'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(np.float32)

def write_wav(path, x, bits=24):
    x = np.clip(x, -1, 1)
    with wave.open(path, 'wb') as w:
        w.setnchannels(x.shape[1]); w.setsampwidth(bits // 8); w.setframerate(SR)
        if bits == 16: w.writeframes((x * 32767).astype('<i2').tobytes())
        else:
            v = (x.astype(np.float64) * 8388607).astype(np.int32); b = np.empty(v.shape + (3,), np.uint8)
            b[..., 0] = v & 255; b[..., 1] = (v >> 8) & 255; b[..., 2] = (v >> 16) & 255; w.writeframes(b.tobytes())

def chroma(x, hop_s=0.1, lo=55.0, hi=2000.0):
    """chroma (frames, 12) and bass chroma (30-130 Hz) of a stereo signal, each 0.1 s; tuning A=440."""
    m = ss.resample_poly(x.mean(1), 1, 4); sr = SR // 4; n = 8192; hop = int(hop_s * sr)
    f, t, Z = ss.stft(m, sr, window='hann', nperseg=n, noverlap=n - hop, boundary='zeros', padded=True); S = np.abs(Z) ** 2
    def fold(a, b):
        k = np.where((f >= a) & (f <= b))[0]; pc = np.round(12 * np.log2(f[k] / 440.0) + 69).astype(int) % 12
        dev = np.abs(12 * np.log2(f[k] / 440.0) + 69 - np.round(12 * np.log2(f[k] / 440.0) + 69)); wgt = np.cos(np.pi * dev) ** 2
        C = np.zeros((S.shape[1], 12))
        for p in range(12): C[:, p] = (S[k[pc == p]] * wgt[pc == p][:, None]).sum(0)
        return C
    return t, fold(lo, hi), fold(30.0, 130.0), S.sum(0)

MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88]); MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])
def key_of(C):
    v = np.sqrt(C).sum(0); best = []
    for r in range(12):
        for nm, prof in (('major', MAJ), ('minor', MIN)): best.append((float(np.corrcoef(v, np.roll(prof, r))[0, 1]), NAMES[r] + ' ' + nm))
    best.sort(reverse=True); return best[:3]

def chords(C, B, allowed=None, stay=3.0):
    """Viterbi over the 24 triads on 0.1 s chroma frames. returns (root, minor?) per frame."""
    Cn = np.sqrt(C); Cn = Cn / (np.linalg.norm(Cn, axis=1, keepdims=True) + 1e-12); Bn = np.sqrt(B); Bn = Bn / (np.linalg.norm(Bn, axis=1, keepdims=True) + 1e-12)
    T = []; lab = []
    for r in range(12):
        for mn in (0, 1):
            v = np.zeros(12); v[r] = 1; v[(r + (3 if mn else 4)) % 12] = .9; v[(r + 7) % 12] = .9; T.append(v / np.linalg.norm(v)); lab.append((r, mn))
    T = np.array(T); E = Cn @ T.T + .35 * Bn[:, [l[0] for l in lab]]
    if allowed is not None:
        for i, l in enumerate(lab):
            if l not in allowed: E[:, i] -= .25
    n, k = E.shape; D = np.zeros((n, k)); bp = np.zeros((n, k), int); D[0] = E[0]
    for i in range(1, n):
        m = D[i - 1].max(); j = D[i - 1].argmax(); sw = m - stay; keep = D[i - 1] >= sw; bp[i] = np.where(keep, np.arange(k), j); D[i] = E[i] + np.where(keep, D[i - 1], sw)
    path = [int(D[-1].argmax())]
    for i in range(n - 1, 0, -1): path.append(int(bp[i][path[-1]]))
    path.reverse(); return [lab[p] for p in path], E

def segs(path, t):
    out = []; a = 0
    for i in range(1, len(path) + 1):
        if i == len(path) or path[i] != path[a]: out.append((float(t[a]), float(t[i - 1]) + .1, path[a])); a = i
    return out
def cname(c): return NAMES[c[0]] + ('m' if c[1] else '')

def ebur(path_or_args, extra=None):
    """integrated LUFS, LRA, true peak by ffmpeg's ebur128 (nothing written)."""
    a = ['ffmpeg', '-hide_banner', '-nostats'] + (path_or_args if isinstance(path_or_args, list) else ['-i', path_or_args]) + ['-af', (extra + ',' if extra else '') + 'ebur128=peak=true', '-f', 'null', '-']
    e = subprocess.run(a, capture_output=True, text=True).stderr; tail = e[e.rfind('Summary:'):]
    g = lambda k: float(tail.split(k)[1].split()[0])
    return dict(lufs=g('I:'), lra=g('LRA:'), tp=g('Peak:'))

def tuning(x, a, b):
    """how far the recording stands from A = 440 Hz, in cents: the weighted circular mean of its spectral peaks' distance to the nearest semitone (150 to 2500 Hz)."""
    m = ss.resample_poly(x[int(a * SR):int(b * SR)].mean(1), 1, 4); sr = SR // 4; n = 32768; f, t, Z = ss.stft(m, sr, nperseg=n, noverlap=n // 2); S = np.abs(Z); k = np.where((f > 150) & (f < 2500))[0]; acc = 0j
    for j in range(S.shape[1]):
        s = S[:, j]; top = s[k].max()
        if top <= 0: continue
        for i in k:
            if s[i] > s[i - 1] and s[i] >= s[i + 1] and s[i] > .05 * top:
                al, be, ga = np.log(s[i - 1] + 1e-12), np.log(s[i]), np.log(s[i + 1] + 1e-12); fr = (i + .5 * (al - ga) / (al - 2 * be + ga)) * sr / n; acc += s[i] * np.exp(2j * np.pi * (1200 * np.log2(fr / 440.0)) / 100)
    return float(np.angle(acc) * 100 / (2 * np.pi))

def ebur_arr(x):
    """the same for audio in memory (piped to ffmpeg; nothing written)."""
    e = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', 'pipe:0', '-af', 'ebur128=peak=true', '-f', 'null', '-'], input=np.ascontiguousarray(x, np.float32).tobytes(), capture_output=True).stderr.decode(); tail = e[e.rfind('Summary:'):]
    g = lambda k: float(tail.split(k)[1].split()[0]); return dict(lufs=g('I:'), lra=g('LRA:'), tp=g('Peak:'))
