#!/usr/bin/env python3
# compare.py <tag>: our two renders (out/score2_body_<tag>.wav, out/score2_end_<tag>.wav) measured with the SAME lines as the references; prints a table, writes plots/cmp_<tag>_*.png and work/cmp_<tag>.json
import sys, os, json, numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
import measure as M, plot as P
mu = M.mu; SR = 48000; tag = sys.argv[1]; ref = json.load(open(H + '/work/ref_measures.json')); out = {}
CY = 25.4; PRE = 232.0
for piece, fn, rk in (('A', 'body', 'andante'), ('B', 'end', 'november')):
    x, _ = mu.read_wav('%s/out/score2_%s_%s.wav' % (H, fn, tag)); r = M.summary(x, fn); t, st = M.st_curve(x); R = ref[rk]
    r['st_min'] = round(float(st[st > -60].min()), 1); r['st_max'] = round(float(st.max()), 1)
    if piece == 'B':
        r['rt60_after_stop'] = M.decay_rt60(x, 9 * CY + .02, 2.6); r['parts_lufs'] = {}
        for k in range(9): e = mu.k_energy(x[int(k * CY * SR):int((k + 1) * CY * SR)]); r['parts_lufs']['K%d' % (k + 1)] = round(float(mu.lufs(e.mean())), 1)
        e = mu.k_energy(x[int((PRE + .5) * SR):int((PRE + 9) * SR)]); r['parts_lufs']['white'] = round(float(mu.lufs(e.mean())), 1)
        f, Pm = M.mod_spectrum(x, CY, 2 * CY); k = (f > 1.5) & (f < 20); r['mod_peak_K2'] = dict(hz=round(float(f[k][np.argmax(Pm[k])]), 2), db=round(float(Pm[k].max()), 1))
        for nm, a, b in (('K2', CY, 2 * CY), ('K6', 5 * CY, 6 * CY)):
            f, Pm = M.mod_spectrum(x, a, b); r['mod_at_note_rate_' + nm] = round(float(Pm[(f > 5.3) & (f < 6.1)].max()), 1)
        r['rises'] = {'K2-K4': M.rises(x, CY, 4 * CY), 'K9': M.rises(x, 8 * CY, 9 * CY)}
        r['solo_vibrato_white'] = M.vibrato(x, PRE + 3.6, PRE + 5.0, 1300, 1700)
        tf = t - PRE + 338.5; tr = np.array(ref['november_st'][0]) - 25.5
        P.lines('%s/plots/cmp_%s_loudness_end.png' % (H, tag), [('ours (end piece), film clock r2z', tf, st), ('November tail', tr, ref['november_st'][1])], 'Loudness over the film: ours against the yardstick', 'film s', 'LUFS', ylim=(-50, -5), xlim=(105, 352),
                marks=[(113, 'enters'), (121.7, 'Eye'), (160.4, 'RESTRICTED'), (191.5, 'dilemma'), (211.4, 'three'), (234.5, 'decides'), (267.1, 'fight'), (277.2, 'door'), (286.3, 'bridge'), (309.9, 'steps back'), (331.7, 'hug'), (335, 'words'), (338.5, 'WHITE')])
    else:
        r['rises'] = {'0-55': M.rises(x, 0.2, 55), '60-99': M.rises(x, 60, 99)}
        P.lines('%s/plots/cmp_%s_loudness_body.png' % (H, tag), [('ours (body)', t, st), ('Andante', *ref['andante_st'])], 'Loudness over the film: ours against the yardstick', 'film s', 'LUFS', ylim=(-50, -5),
                marks=[(19.7, 'voice on'), (51.3, 'voice off'), (56.6, 'rises'), (72.4, 'embrace'), (78, 'hall'), (95.9, 'three answer'), (111, 'fade')])
    P.lines('%s/plots/cmp_%s_ltas_%s.png' % (H, tag, fn), [('ours ' + fn, M.THIRD, r['ltas']), (rk, M.THIRD, R['ltas'] if piece == 'A' else R['ltas_turn4'])], 'Long-term spectrum, third octaves', 'Hz', 'dB re peak', logx=True, ylim=(-70, 2))
    out[fn] = r; rr = {k: v for k, v in r.items() if k != 'ltas'}; print(json.dumps(rr)); print('   REF', rk, {k: R.get(k) for k in ('lufs', 'lra', 'crest_db', 'tilt_db_per_oct', 'st_min', 'st_max')}, R['bands'])
json.dump(out, open('%s/work/cmp_%s.json' % (H, tag), 'w'))
