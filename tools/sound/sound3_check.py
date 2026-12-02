#!/usr/bin/env python
# sound3_check.py: the measurements of builder `sound3` (1 Dec): what tools/sound/sound3_cues.py and hs_sound3.py added, held against the mix.
# Usage: sound3_check.py <new out dir> <last build's out dir>      (the new dir must still have stem_intro3.wav and stem_end3x.wav)
# Prints markdown tables. None of this is listening.
import sys, os, json
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from hs_core import *
import hs_sound3

new, old = sys.argv[1], sys.argv[2]
d = json.load(open(os.path.join(new, 'cues_v11.json')))
mix, sr = read_wav(os.path.join(new, 'halden_mix.wav')); ref, _ = read_wav(os.path.join(old, 'halden_mix.wav'))
st = {}
for k in ('intro3', 'end3x'):
    p = os.path.join(new, 'stem_%s.wav' % k)
    if os.path.exists(p): st[k] = read_wav(p)[0]
def seg(x, a, b): return x[max(0, int(a * sr)):int(b * sr)]
def pk(x): return float(to_db(np.max(np.abs(x)))) if len(x) else -240.0
def rm(x): return float(to_db(rms(x))) if len(x) else -240.0
def lu(x): return float(integrated(k_energy(np.ascontiguousarray(x)))) if len(x) > sr else float('nan')
S = next(s for s in d['spans'] if s['type'] == 's3intro'); k = S['k']

print('## 1. Each new cue: where, and that there is sound there (stem = the new layer alone; mix = the finished effects mix)\n')
print('| cue | keyed to | film s | window s | stem peak dBFS | stem RMS dBFS | mix peak dBFS | last build RMS there dBFS | mix RMS there dBFS |')
print('|---|---|---|---|---|---|---|---|---|')
def row(name, key, a, b, layer):
    s = st.get(layer)
    print('| %s | %s | %.3f | %.2f - %.2f | %s | %s | %.1f | %.1f | %.1f |' % (name, key, a, a, b, '%.1f' % pk(seg(s, a, b)) if s is not None else 'no stem', '%.1f' % rm(seg(s, a, b)) if s is not None else '-', pk(seg(mix, a, b)), rm(seg(ref, a, b)), rm(seg(mix, a, b))))
A, B = k['donut']; fl = k['flight']; g = k.get
I = [('flight: air past the lens', 'shots %s .. %s' % (fl[0][0], fl[-1][0]), fl[0][1], A)]
if g('sky'): I.append(('flight: the held sky (air down, thin high air)', 'shot o2_sky', g('sky')[0], g('sky')[1]))
I += [('the train heard coming', 'o2_sky end .. o2_donut', (g('sky') or [0, A - 2])[1], A),
      ('in through the window', 'u 0', g('in')[0] - 0.1, g('in')[0] + 0.4), ('the car: rumble, rail joints', 'u 0+ .. u 484', g('in')[0] + 0.5, g('out')),
      ('door between cars 1', 'u 155', g('door1') - 0.5, g('door1') + 0.7), ('door between cars 2', 'u 313', g('door2') - 0.5, g('door2') + 0.7),
      ('device murmur: laptop', 'u 44-140', *g('laptop')), ('device murmur: phone', 'u 170-258', *g('phone')), ('device murmur: monitor', 'u 328-462', *g('monitor')),
      ('whoosh out of the window', 'u 463 .. u 484 (peak)', g('whip'), g('out') + 0.8), ('night city and rain at the board', 'u 484 .. h 108', g('out') + 0.8, g('lift')[0]),
      ('the lift: rising shimmer', 'h 108-125', g('lift')[0], g('lift')[1] + 0.5), ('the pulse over the city (GUESSED instants)', 'h 125-176', *g('pulse')),
      ('the figure: warm bed', 'h 125-222', g('figure')[0] + 1.0, g('figure')[1]), ('the arm goes out', 'h 186-204', *g('arm')),
      ('the in-breath', 'h 207-221', g('breath')[0], g('burst') - 0.06), ('THE BURST', 'h 222', g('burst'), g('burst') + 0.6), ('the burst: bright tail and embers', 'h 222 +0.6 .. +3 s', g('burst') + 0.6, g('burst') + 3.0),
      ('flight along the arm', 'h 254-336', g('arm_alone'), g('flight_end')), ('through the arm (dark, dulled)', 'h 268', g('through') - 0.1, g('through') + 0.9),
      ('arrival at the window', 'u 820 .. shot o2_face', g('my_way_in'), S['b']), ('the knock of air at his window', 'shot o2_face, its middle', sum(g('face')) / 2 - 0.02, sum(g('face')) / 2 + 0.3)]
for r in I: row(r[0], r[1], r[2], r[3], 'intro3')
for e in d['events']:
    if e.get('s3') and e['type'] == 's3hit': row('ending: ' + e['kind'] + ' (' + e['what'] + ')', 'fall frame %g' % e['frame'], e['t'], e['t'] + 0.25, 'end3x')
    if e.get('s3') and e['type'] == 'words': print('| ending: words mark "%s" (no sound) | fall frame %g | %.3f | - | mark | - | - | - | - |' % (e['text'], e['frame'], e['t']))
for s in d['spans']:
    if s.get('s3') and s['type'] == 's3span': row('ending: ' + s['kind'] + ' (' + s['what'] + ')', 'fall frames %g-%g' % tuple(s['frame']), s['a'], s['b'] + 0.05, 'end3x')
    if s.get('s3') and s['type'] == 's3wake': row('ending: the stored units waking', 'fall frames %g-%g' % tuple(s['frame']), s['a'], s['b'], 'end3x'); wake = s

print('\n## 2. Loudness of the two stretches against the last build (%s)\n' % old)
print('| stretch | last build LUFS | new LUFS | last RMS dBFS | new RMS dBFS | last peak dBFS | new peak dBFS |\n|---|---|---|---|---|---|---|')
fall = next(s for s in d['scenes'] if s['name'] == 'fall'); hug = next((s for s in d['scenes'] if s['name'] == 'mem_hug'), None)
R = [('intro 0 - %.2f s' % S['b'], 0, S['b']), ('ending: fall %.2f - %.2f s (to the hug)' % (fall['a'], hug['a'] if hug else fall['b']), fall['a'], hug['a'] if hug else fall['b']),
     ('ending: the struggle, hit, press %.2f - %.2f' % (350.1667, 353.5), 350.1667, 353.5), ('descent %.2f - %.2f' % (wake['a'], wake['b']), wake['a'], wake['b']),
     ('hug, words, white %.2f - end' % (hug['a'] if hug else fall['b']), hug['a'] if hug else fall['b'], d['duration']), ('whole film', 0, d['duration'])]
for name, a, b in R: print('| %s | %.2f | %.2f | %.1f | %.1f | %.1f | %.1f |' % (name, lu(seg(ref, a, b)), lu(seg(mix, a, b)), rm(seg(ref, a, b)), rm(seg(mix, a, b)), pk(seg(ref, a, b)), pk(seg(mix, a, b))))
print('\nTrue peak of the new mix: %.2f dBTP (last build %.2f). Sample peak %.2f dBFS.' % (to_db(true_peak(mix)), to_db(true_peak(ref)), pk(mix)))

print('\n## 3. What the film had is as it was: new mix minus last build, outside the new sounds\n')
n = min(len(mix), len(ref)); dif = mix[:n] - ref[:n]; add = np.zeros(n)
for s_ in st.values(): add = np.maximum(add, np.max(np.abs(s_[:n]), axis=1))
quiet = boxcar((add > 1e-5).astype(np.float64), int(0.5 * sr)) < 1e-9
print('- where the new layers are silent (%.1f s of the film): largest difference %.1f dBFS' % (quiet.sum() / sr, pk(dif[quiet])))
print('- the hug, the words, the white (%.2f s to the end): largest difference %.1f dBFS' % (hug['a'], pk(seg(dif, hug['a'], d['duration']))))
hop = sr // 20; lim = []
for i in range(0, n - hop, hop):
    a_ = rms(ref[i:i + hop]);
    if a_ > 1e-4 and quiet[i:i + hop].all() and abs(to_db(rms(mix[i:i + hop])) - to_db(a_)) > 0.05: lim.append(i / sr)
print('- 50 ms windows there whose level moved by more than 0.05 dB: %d %s' % (len(lim), ('(at ' + ', '.join('%.2f' % x for x in lim[:12]) + ' s)') if lim else ''))
# where the second limiter worked on old material (new layer present): old events inside the new sounds
both = ~quiet; chg = []
for i in range(0, n - hop, hop):
    if both[i:i + hop].any():
        o = rms(ref[i:i + hop]); s_ = rms(sum(v[i:i + hop] for v in st.values())); m_ = rms(mix[i:i + hop] - sum(v[i:i + hop] for v in st.values()))
        if o > 1e-3 and abs(to_db(m_) - to_db(o)) > 0.3: chg.append((i / sr, to_db(m_) - to_db(o)))
print('- inside the new sounds, 50 ms windows where what the film had was turned down by the peak limiter by more than 0.3 dB: %d %s' % (len(chg), ', '.join('%.2f s %.1f dB' % c for c in chg[:16])))

print('\n## 4. Under the voice (the voice file laid as tools/make_cut4c.sh lays it, from %.3f s)\n' % k['voice_t0'])
vl = hs_sound3.voice_levels(k['voice_t0'], int(S['b'] * sr) + sr)
if vl is None: print('the voice file is not there: NOT MEASURED')
else:
    lv, v0, v1 = vl; fx = hs_sound3._band_level(seg(mix, 0, S['b'] + 1), 480); nn = min(len(lv), len(fx)); tt = np.arange(nn) * 0.01
    print('The voice is above -40 dBFS (300 Hz - 4 kHz) from %.2f to %.2f s of the film.' % (v0, v1))
    print('\n| window | voice band dBFS | effects band dBFS | effects under voice dB |\n|---|---|---|---|'); worst = 99
    for a in np.arange(np.floor(v0), v1, 1.0):
        m = (tt >= a) & (tt < a + 1.0); V = 10 * np.log10(np.mean(10 ** (lv[:nn][m] / 10))); F = 10 * np.log10(np.mean(10 ** (fx[:nn][m] / 10)))
        if V > -40: worst = min(worst, V - F)
        print('| %.0f - %.0f s | %.1f | %.1f | %.1f%s |' % (a, a + 1, V, F, V - F, '' if V > -40 else ' (a pause)'))
    print('\nSmallest margin in a second where the voice speaks: %.1f dB.' % worst)
    # transients of the effects while the voice speaks
    e = seg(mix, 0, S['b']); e = np.stack([fft_filter(e[:, c].astype(np.float64), lambda f: hp(f, 250.0, 4)) for c in (0, 1)], axis=1); p = np.max(np.abs(e), axis=1); hits = []
    for i in range(0, len(p) - 2400, 2400):
        w = p[i:i + 2400]; j = i + int(np.argmax(w)); t_ = j / sr
        if w.max() > 10 ** (-26 / 20.0) and v0 <= t_ <= v1: hits.append((t_, to_db(w.max()), lv[min(nn - 1, int(t_ * 100))]))
    print('Anything struck: the effects above 250 Hz (the rumble taken out), peaks over -26 dBFS while the voice plays (per 50 ms): %d %s' % (len(hits), ', '.join('%.2f s %.1f dBFS (voice band %.0f)' % h for h in hits[:20])))
