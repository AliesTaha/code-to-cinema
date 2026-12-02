# analyse_refs.py: the two recordings, decoded IN MEMORY where they lie; writes numbers (work/ref_measures.json) and curve plots (plots/). No audio is written.
import os, sys, json, numpy as np
from scipy import signal as ss
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
import measure as M, plot as P
mu = M.mu; SR = 48000
D = '/Users/ataha/Downloads/Playlist MP3s/'
NOV = D + '01 - Max Richter - November.mp3'; AND = D + '02 - Nicholas Britell - Andante in C Minor.mp3'
os.makedirs(H + '/plots', exist_ok=True); os.makedirs(H + '/work', exist_ok=True)
out = {}

def chroma_key(x, a, b):
    m = ss.resample_poly(x[int(a * SR):int(b * SR)].mean(axis=1), 1, 4); f, t, Z = ss.stft(m, 12000, nperseg=4096, noverlap=3072); S = np.abs(Z)
    k = (f > 60) & (f < 2000); pc = (np.round(69 + 12 * np.log2(f[k] / 440.0)).astype(int)) % 12; c = np.zeros(12)
    for i in range(12): c[i] = np.sqrt(S[k][pc == i]).sum()
    kk = mu.key_of(np.roll(c, 0)); return kk[0], round(kk[1], 2), kk[2], round(kk[3], 2)

def bass_roots(x, a, b, step):
    """strongest pitch class under 200 Hz in each step."""
    m = ss.resample_poly(x[int(a * SR):int(b * SR)].mean(axis=1), 1, 48); n = int(step * 1000); r = []
    for i in range(0, len(m) - n + 1, n):
        w = m[i:i + n] * np.hanning(n); S = np.abs(np.fft.rfft(w, 16384)); f = np.fft.rfftfreq(16384, 1e-3); k = (f > 38) & (f < 210)
        pc = (np.round(69 + 12 * np.log2(f[k] / 440.0)).astype(int)) % 12; c = np.array([(S[k][pc == j] ** 2).sum() for j in range(12)]); r.append(mu.NOTE[int(np.argmax(c))])
    return r

for tag, path in (('andante', AND), ('november', NOV)):
    x = mu.decode(path); r = M.summary(x, tag); T = len(x) / SR
    t, st = M.st_curve(x); r['st_min'] = round(float(st[st > -60].min()), 1); r['st_max'] = round(float(st.max()), 1); r['st_t_max'] = round(float(t[np.argmax(st)]), 1)
    r['key'] = chroma_key(x, 0, T)
    cen = []
    m = x.mean(axis=1)
    for i in range(0, len(m) - SR * 4, SR * 4):
        f, Pw = ss.welch(m[i:i + SR * 4], SR, nperseg=4096); cen.append(float((f * Pw).sum() / (Pw.sum() + 1e-20)))
    r['centroid_hz_p10_p50_p90'] = [round(float(np.percentile(cen, q))) for q in (10, 50, 90)]
    if tag == 'november':
        r['solo_vibrato_0.8_7.6'] = M.vibrato(x, 1.5, 7.0, 1800, 3000)
        r['rt60_after_stop_360.72'] = M.decay_rt60(x, 360.72, 2.6)
        r['mod_peak'] = {}
        for a, b in ((60, 100), (150, 200), (300, 356)):
            f, Pm = M.mod_spectrum(x, a, b); k = (f > 1.5) & (f < 20); r['mod_peak']['%d-%d' % (a, b)] = dict(hz=round(float(f[k][np.argmax(Pm[k])]), 2), db=round(float(Pm[k].max()), 1))
        f, Pm = M.mod_spectrum(x, 300, 356); P.lines(H + '/plots/ref_november_modulation.png', [('November 300-356 s envelope modulation', f[1:], Pm[1:])], 'How deeply the level pulses, by rate (the 8 Hz note stream)', 'Hz', 'dB re mean', xlim=(0.4, 30), logx=True)
        r['rises'] = {'36-140': M.rises(x, 40, 140), '300-356': M.rises(x, 300, 356)}
        r['parts_lufs'] = {}
        for nm, a, b in (('solo 0.6-36', 0.6, 36), ('turn1', 36.3, 72.3), ('turn3', 108.3, 144.3), ('turn4 basses', 144.3, 180.4), ('turn6', 216.4, 252.4), ('turn9', 324.4, 356.5), ('last 2 bars', 356.5, 360.7)):
            e = mu.k_energy(x[int(a * SR):int(b * SR)]); r['parts_lufs'][nm] = round(float(mu.lufs(e.mean())), 1)
        for nm, a, b in (('turn2', 72.3, 108.3), ('turn4', 144.3, 180.4), ('turn9', 324.4, 356.5)):
            l3 = M.ltas(x, a, b); r['ltas_' + nm] = [round(float(v), 1) for v in l3]; r['bands_' + nm] = M.bands(x[int(a * SR):int(b * SR)])
        # the end: level every 50 ms from 350 to 367
        seg = x[int(350 * SR):].mean(axis=1); p = np.convolve(seg ** 2, np.ones(2400) / 2400, 'same'); tt = 350 + np.arange(len(p)) / SR; L = 10 * np.log10(p + 1e-12)
        P.lines(H + '/plots/ref_november_end.png', [('level, 50 ms', tt[::240], L[::240])], 'November: what is sounding when the film goes white (recording 6:04 = 364.0 s)', 'recording s', 'dBFS', ylim=(-90, 0),
                marks=[(356.5, 'E reiterated (loudest)'), (360.72, 'all playing stops'), (364.0, 'the WHITE (film)'), (360.5, 'HONESTY ABOVE EVERYTHING on (film 335.0)')])
        r['end_levels_db'] = {str(s): round(float(L[int((s - 350) * SR)]), 1) for s in (356, 358, 360, 360.72, 361, 361.5, 362, 363, 364, 365, 366) if (s - 350) * SR < len(L)}
        r['bass_roots_turn5_per_bar'] = bass_roots(x, 180.4, 216.4, 2.0008)
        # film placement in r2z: recording second = film second + 25.5
        r['film_r2z_offset'] = 25.5
    else:
        r['string_vibrato_55_59'] = M.vibrato(x, 55.0, 59.0, 700, 3000)
        r['rises'] = {'0-55': M.rises(x, 0.2, 55), '60-99': M.rises(x, 60, 99)}
        f, Pm = M.mod_spectrum(x, 0.2, 54); k = (f > 0.25) & (f < 12); o = np.argsort(-Pm[k])[:4]; r['mod_peaks_0_54'] = [(round(float(f[k][i]), 2), round(float(Pm[k][i]), 1)) for i in o]
        r['bass_roots_first_22s_per_2.3s'] = bass_roots(x, 0.23, 21.3, 2.3)
        r['parts_lufs'] = {}
        for nm, a, b in (('0-21', 0.2, 21.3), ('21-55', 21.3, 54.6), ('breath 57-60', 57, 59.9), ('return 60.5-99', 60.5, 99), ('last chord 99-112', 99, 112)):
            e = mu.k_energy(x[int(a * SR):int(b * SR)]); r['parts_lufs'][nm] = round(float(mu.lufs(e.mean())), 1)
        # decay of the dying held notes: an upper bound on the room
        r['decay_rt60_like_at_54.6'] = M.decay_rt60(x, 55.2, 4.0)
    out[tag] = r; out[tag + '_st'] = [list(map(float, np.round(t, 2))), list(map(float, np.round(st, 2)))]
    print(tag, json.dumps({k: v for k, v in r.items() if k != 'ltas' and not k.startswith('ltas_')}, indent=0)[:3500]); sys.stdout.flush()
    del x
a, n = out['andante'], out['november']
P.lines(H + '/plots/ref_ltas.png', [('Andante (whole)', M.THIRD, a['ltas']), ('November (whole)', M.THIRD, n['ltas']), ('November turn 9', M.THIRD, n['ltas_turn9'])], 'Long-term spectrum, third octaves (dB re own peak)', 'Hz', 'dB', logx=True, ylim=(-70, 2))
P.lines(H + '/plots/ref_loudness_andante.png', [('Andante short-term (3 s)', *out['andante_st'])], 'Andante in C minor: loudness over time (film second = recording second)', 's', 'LUFS', ylim=(-45, -5),
        marks=[(19.7, 'voice on (ducked)'), (51.3, 'voice off'), (56.6, 'he rises'), (72.4, 'embrace'), (78, 'hall'), (95.9, 'three answer'), (111, 'fade')])
tt = np.array(out['november_st'][0]) - 25.5
P.lines(H + '/plots/ref_loudness_november.png', [('November short-term (3 s), on the FILM clock of cut r2z', tt, out['november_st'][1])], 'November tail under the film (enters at film 113 s)', 'film s', 'LUFS', ylim=(-45, -5), xlim=(100, 345),
        marks=[(113, 'enters'), (121.7, 'the Eye'), (160.4, 'RESTRICTED'), (191.5, 'the dilemma'), (211.4, 'three in parallel'), (234.5, 'decides'), (267.1, 'fight'), (277.2, 'door'), (286.3, 'bridge'), (309.9, 'steps back'), (326.4, 'memories'), (331.7, 'the hug'), (335, 'HONESTY..'), (338.5, 'WHITE')])
json.dump(out, open(H + '/work/ref_measures.json', 'w'))
