#!/usr/bin/env python
# sound4_check.py: the measurements of builder `sound4` (1 Dec, evening): the hologram scene's re-timed sounds (tools/sound/sound3_cues.py tables H; hs_sound3.py).
# Usage: sound4_check.py <new out dir> <reference out dir (same film, the code as it was)> [--listen <out.m4a>]
#   the new dir must still have stem_intro3.wav and notes/s4_parts.json (HALDEN_S4_PARTS); the reference its stem_intro3.wav.
# Prints markdown. None of this is listening.
import sys, os, json, subprocess
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hs_core import *
import hs_sound3

new, old = sys.argv[1], sys.argv[2]
d = json.load(open(os.path.join(new, 'cues_v11.json')))
mix, sr = read_wav(os.path.join(new, 'halden_mix.wav')); ref, _ = read_wav(os.path.join(old, 'halden_mix.wav'))
st = read_wav(os.path.join(new, 'stem_intro3.wav'))[0]; st0 = read_wav(os.path.join(old, 'stem_intro3.wav'))[0]
parts = json.load(open(os.path.join(new, 'notes', 's4_parts.json')))
S = next(s for s in d['spans'] if s['type'] == 's3intro'); k = S['k']; out_t = k['out']
def h_of(t): return (t - out_t) * 24.0
def seg(x, a, b): return x[max(0, int(round(a * sr))):int(round(b * sr))].astype(np.float64)
def pk(x): return float(to_db(np.max(np.abs(x)))) if len(x) else -240.0
def rm(x): return float(to_db(rms(x))) if len(x) else -240.0
def band(x, f1, f2): return np.stack([fft_filter(x[:, c], lambda f: bp(f, f1, f2, 4)) for c in (0, 1)], axis=1)

print('film frame = %.0f + h (h 0 at film %.4f s; the burst, h 222, at film %.4f s). Cue sheet of %s.\n' % (out_t * 24, out_t, k['burst'], new))
print('## 1. Each new cue: its instant, the part ALONE as laid (before the cut under the voice), and the layer / the finished effects mix in its window\n')
print('| cue | h | film s | length s | part alone peak dBFS | part alone RMS dBFS | layer RMS there | layer RMS there BEFORE (reference build) | mix RMS there | onset: 2-9 kHz peak of the layer in the 12 ms from the cue over the median 12 ms peak of the 120 ms before, dB |')
print('|---|---|---|---|---|---|---|---|---|---|')
hi = band(seg(st, 30, 45), 2000, 9000)
for name, p in parts.items():
    if name.startswith('bed_'): continue
    a = p['t']; b = a + p['len']; on = ''
    if name.startswith('board_on') or name.startswith('relay'):
        # the largest sample of the band in the 12 ms from the cue against the median of the largest samples of the ten 12 ms pieces before it
        i = int(round((a - 30) * sr)); w = int(0.012 * sr); q = np.max(np.abs(hi), axis=1); on = '%+.1f' % (to_db(q[i:i + w].max()) - to_db(np.median([q[i - (j + 1) * w:i - j * w].max() for j in range(10)])))
    print('| %s: %s | %.1f | %.3f | %.2f | %.1f | %.1f | %.1f | %.1f | %.1f | %s |' % (name, p['what'], h_of(a), a, p['len'], p['peak_db'], p['rms_db'], rm(seg(st, a, b)), rm(seg(st0, a, b)), rm(seg(mix, a, b)), on))
hb = k['burst']; dark = k['dark']; fe = k['flight_end']
print('| THE BURST (sound3\'s, first 0.5 s untouched) | 222 | %.3f | 0.50 | - | - | %.1f (peak %.1f) | %.1f (peak %.1f) | %.1f (peak %.1f) | |' % (hb, rm(seg(st, hb, hb + 0.5)), pk(seg(st, hb, hb + 0.5)), rm(seg(st0, hb, hb + 0.5)), pk(seg(st0, hb, hb + 0.5)), rm(seg(mix, hb, hb + 0.5)), pk(seg(mix, hb, hb + 0.5))))
f = k.get('face')
if f: c = sum(f) / 2; print('| the knock of air at his window (as before) | - | %.3f | 0.30 | - | - | %.1f (peak %.1f) | %.1f (peak %.1f) | %.1f | |' % (c, rm(seg(st, c - 0.02, c + 0.3)), pk(seg(st, c - 0.02, c + 0.3)), rm(seg(st0, c - 0.02, c + 0.3)), pk(seg(st0, c - 0.02, c + 0.3)), rm(seg(mix, c - 0.02, c + 0.3))))

print('\n## 2. The power surge: the levels before and after h 242 (film %.3f s)\n' % dark)
pb_, pa_ = parts.get('bed_before_surge'), parts.get('bed_after_dark')
if pb_ and pa_: print('- the night city and rain ALONE: %.1f dBFS RMS in the 0.9 s before h 222, %.1f dBFS RMS from h 242 to h 336: a drop of %.1f dB (peak after: %.1f dBFS)' % (pb_['rms_db'], pa_['rms_db'], pb_['rms_db'] - pa_['rms_db'], pa_['peak_db']))
print('\n| window | h | layer RMS dBFS (new) | layer RMS (reference) | layer 30-300 Hz (new) | layer 300 Hz-4 kHz (new) | layer above 4 kHz (new) | mix RMS (new) |\n|---|---|---|---|---|---|---|---|')
x30 = seg(st, 30, 45); lo = band(x30, 30, 300); md = band(x30, 300, 4000); hh = band(x30, 4000, 16000)
def w(a, b): i, j = int((a - 30) * sr), int((b - 30) * sr); return rm(lo[i:j]), rm(md[i:j]), rm(hh[i:j])
for nm, a, b in [('board, before the lift', out_t + 1.0, k['lift'][0]), ('the figure talks (after the pulse)', k['pulse'][1], k['arm'][0]), ('last 0.9 s before the burst', hb - 0.9, hb - 0.06), ('burst, first 0.5 s', hb, hb + 0.5),
                 ('surge 0.5 s to the dark', hb + 0.5, dark), ('dark: the hold\'s end + 0.5 s', dark, dark + 0.5), ('dark + 0.5 to + 1.0 s', dark + 0.5, dark + 1.0), ('peak speed', k['speed_peak'][0], k['speed_peak'][1]),
                 ('to the window', k['speed_peak'][1], fe), ('arrival', fe, S['b'])]:
    print('| %s %.2f-%.2f s | %.0f-%.0f | %.1f | %.1f | %.1f | %.1f | %.1f | %.1f |' % ((nm, a, b, h_of(a), h_of(b), rm(seg(st, a, b)), rm(seg(st0, a, b))) + w(a, b) + (rm(seg(mix, a, b)),)))
print('\nThe flight\'s air against its speed (layer RMS per third of a second from the burst):')
print(' '.join('h%.0f:%.0f' % (h_of(a), rm(seg(st, a, a + 1 / 3))) for a in np.arange(hb, S['b'] - 0.3, 1 / 3)))

print('\n## 3. Under the owner\'s voice (the file %s laid at film %.3f s)\n' % (os.path.relpath(hs_sound3.VOICE_WAV, PROJECT), k['voice_t0']))
vl = hs_sound3.voice_levels(k['voice_t0'], int(S['b'] * sr) + sr)
if vl is None: print('the voice file is not there: NOT MEASURED')
else:
    lv, v0, v1 = vl; vx, _ = read_wav(hs_sound3.VOICE_WAV); a_ = np.nonzero(np.max(np.abs(vx), axis=1) > 10 ** (-50 / 20.0))[0]; vend = k['voice_t0'] + a_[-1] / sr
    print('- the voice\'s band (300 Hz - 4 kHz) is above -40 dBFS from %.2f to %.2f s; its last sample above -50 dBFS is at film %.4f s = %.0f ms before the burst (h 222, %.4f s); the file is %.3f s long (it ends at film %.3f s)' % (v0, v1, vend, (hb - vend) * 1000, hb, len(vx) / sr, k['voice_t0'] + len(vx) / sr))
    for nm, x in (('finished effects mix', mix), ('layer intro3 alone', st), ('reference build\'s mix', ref)):
        fx = hs_sound3._band_level(seg(x, 0, S['b'] + 1), 480); nn = min(len(lv), len(fx)); tt = np.arange(nn) * 0.01; m = (tt >= v0) & (tt <= v1); j = np.argmax(np.where(m, fx[:nn], -999))
        m2 = m & (tt >= out_t)
        print('- %s, 300 Hz - 4 kHz, 40 ms RMS, while the voice plays (%.2f - %.2f s): highest %.1f dBFS at %.2f s (voice band there %.1f); in the hologram scene (from %.2f s): highest %.1f dBFS; smallest voice-minus-effects where the voice is above -40: %.1f dB'
              % (nm, v0, v1, fx[j], tt[j], lv[j], out_t, np.max(fx[:nn][m2]), np.min((lv[:nn] - fx[:nn])[m & (lv[:nn] > -40)])))
    vb = np.zeros((int(0.6 * sr), 2)); i0 = int(round((hb - 0.2 - k['voice_t0']) * sr)); vv = vx[i0:i0 + len(vb)]; vb[:len(vv)] = vv
    print('- the voice file itself in 20 ms steps round the burst (whole band, dBFS RMS): ' + ' '.join('%+d ms:%.0f' % (round((i / sr - 0.2) * 1000), rm(vb[i:i + 960])) for i in range(0, len(vb) - 959, 960)))
    e = band(seg(mix, hb - 0.3, hb + 0.1), 300, 4000); print('- effects mix 300 Hz - 4 kHz in 20 ms steps round the burst (dBFS RMS): ' + ' '.join('%+d ms:%.0f' % (round((i / sr - 0.3) * 1000), rm(e[i:i + 960])) for i in range(0, len(e) - 959, 960)))

print('\n## 4. The rest of the film: new mix minus the reference build (%s: the same film, the code as it was)\n' % old)
n = min(len(mix), len(ref)); dif = mix[:n].astype(np.float64) - ref[:n]
print('- outside film 0 - 45 s: largest difference %.1f dBFS' % pk(dif[45 * sr:]))
print('- film 0 - %.2f s (before the hologram scene; the layer was made again with the same seeds): largest difference %.1f dBFS, RMS %.1f dBFS; %.2f - 34.0 s: %.1f dBFS' % (out_t - 2, pk(dif[:int((out_t - 2) * sr)]), rm(dif[:int((out_t - 2) * sr)]), out_t - 2, pk(seg(dif, out_t - 2, 34.0))))
print('- film 34 - 45 s: largest difference %.1f dBFS (the new sounds)' % pk(seg(dif, 34, 45)))
print('- mix: sample peak %.2f dBFS, true peak %.2f dBTP (reference %.2f / %.2f); in 0 - 45 s: peak %.2f (reference %.2f)' % (pk(mix), to_db(true_peak(mix)), pk(ref), to_db(true_peak(ref)), pk(seg(mix, 0, 45)), pk(seg(ref, 0, 45))))
print('- length: %d samples (reference %d)' % (len(mix), len(ref)))

if '--listen' in sys.argv:
    dst = sys.argv[sys.argv.index('--listen') + 1]; a, b = 28.0, 45.0; x = seg(mix, a, b).copy(); vx, _ = read_wav(hs_sound3.VOICE_WAV); i0 = int(round((a - k['voice_t0']) * sr)); v = vx[i0:i0 + len(x)].astype(np.float64)
    x[:len(v)] += v; tmp = dst[:-4] + '.wav'; write_wav24(tmp, x.astype(np.float32))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', tmp, '-c:a', 'aac', '-b:a', '256k', dst], check=True); os.remove(tmp)
    print('\nlistening file: %s (film %.0f - %.0f s, the effects mix + the voice at unity; peak of the sum %.2f dBFS)' % (dst, a, b, pk(x)))
