#!/usr/bin/env python3
# track_card.py: "listen" to one recording by measuring it and drawing it. Nobody on this project can hear.
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/music/track_card.py "<recording>" lab/v11/music/cards --id 01            # the whole recording: 01_a.png, 01_b.png, 01.json
#   $PY tools/music/track_card.py "<recording>" lab/v11/music/cards --id 01 --window 60 100 [--window ...]   # a stretch, large: 01_w0060_0100.png
#
# The recording is decoded into memory by ffmpeg and never written anywhere. What is drawn:
#   _a   loudness (momentary thin, short-term bold, LUFS), the log-frequency spectrogram (A0 .. 16 kHz, 48 bins an octave; under 440 Hz a 341 ms
#        window, above it 85 ms: a faint seam at 440 Hz is the two noise floors), the most salient pitch (a solo line when there is one)
#   _b   brightness (spectral centroid), onsets (spectral flux) with the beat tracker's beats, the tempogram, chroma, the bass's chroma (40-220 Hz),
#        the key of every 16 s (Krumhansl-Kessler profiles), where the texture changes (a novelty curve and its peaks), silences
# and the numbers go into the json.
import os, sys, json, math, argparse
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mu_dsp import *
import mu_draw as D

FPS = 100.0            # analysis frames a second (hop 480 at 48 kHz)

def analyse(x, light=False):
    """Everything the cards draw, for the stereo signal x (n, 2). light: no tempo, sections or key (a window's picture does not need them)."""
    A = {}; n = x.shape[0]; A['dur'] = n / SR; mono = x.mean(axis=1)
    e = k_energy(x); A['e'] = e; A['st'] = sliding(e, 30); A['mo'] = sliding(e, 4); A['I'] = integrated(e); A['lra'] = loudness_range(e)
    A['tp'] = float(to_db(true_peak(x))); A['peak'] = float(to_db(np.max(np.abs(x)))) if n else -120.0
    l, r = x[:, 0].astype(np.float64), x[:, 1].astype(np.float64); A['lr_corr'] = float((l * r).sum() / (math.sqrt((l * l).sum() * (r * r).sum()) + 1e-20))
    mid, side = (l + r) / 2, (l - r) / 2; A['side_db'] = float(pdb((side ** 2).mean()) - pdb((mid ** 2).mean() + 1e-20))
    S, FB = logspec(mono); A['S'] = S; A['tuning'] = tuning_of(S)
    A['chroma'] = chroma(S, A['tuning']); A['bass'] = chroma(S, A['tuning'], 40.0, 220.0)
    sal, k0 = salience(S); A['sal'] = sal; A['sal_k0'] = k0; A['mel'], A['mel_s'] = melody(sal, k0)
    A['cen'] = centroid(S); A['o'] = onset_env(FB)
    # 10 ms rms for first / last sound and for the edges of silences
    h = SR // 100; nb = n // h; r10 = np.sqrt(np.square(x[:nb * h].astype(np.float64)).reshape(nb, h, 2).mean(axis=(1, 2))); A['r10'] = r10
    on = np.nonzero(to_db(r10) > -60.0)[0]; A['first'] = float(on[0] / 100.0) if len(on) else None; A['last'] = float((on[-1] + 1) / 100.0) if len(on) else None
    on2 = np.nonzero(to_db(r10) > -45.0)[0]; A['first45'] = float(on2[0] / 100.0) if len(on2) else None; A['last45'] = float((on2[-1] + 1) / 100.0) if len(on2) else None
    # silences: momentary loudness 40 LU or more under the recording's own, or under -60 LUFS, for 0.3 s or more
    quiet = (A['mo'] < max(-60.0, A['I'] - 40.0)); A['sil'] = [(a / 10.0, b / 10.0) for a, b in _runs(quiet) if b - a >= 3]
    if light: return A
    G, tempi, tct = tempogram(A['o']); A['G'], A['tempi'], A['tct'] = G, tempi, tct
    A['bpm'], A['clarity'] = tempo_of(G, tempi) if len(G) else (0.0, 0.0)
    A['beats'] = beats(A['o'], A['bpm']) if A['bpm'] > 0 and len(A['o']) > 400 else np.zeros(0)
    # the key of every 16 s (a window every 4 s), and of the whole
    ch = A['chroma'].astype(np.float64); W, H = int(16 * FPS), int(4 * FPS); keys = []
    for i in range(0, max(1, len(ch) - W + 1), H):
        seg = ch[i:i + W]; lv = seg.sum()
        k = key_of(seg.mean(axis=0)); keys.append(dict(t=(i + W / 2) / FPS, key=k[0], r=round(k[1], 3), key2=k[2], r2=round(k[3], 3)))
    A['keys'] = keys; g = key_of(ch.mean(axis=0)); A['key'] = dict(key=g[0], r=round(g[1], 3), key2=g[2], r2=round(g[3], 3))
    # sections: two feature rows a second (chroma, bass chroma, the level of each octave, loudness), a checkerboard kernel of +-12 s
    q = int(FPS // 2); nf = len(ch) // q
    def blk(M): return M[:nf * q].reshape(nf, q, -1).mean(axis=1)
    c2 = blk(ch); c2 = c2 / (c2.sum(axis=1, keepdims=True) + 1e-9); b2 = blk(A['bass'].astype(np.float64)); b2 = b2 / (b2.sum(axis=1, keepdims=True) + 1e-9)
    octs = np.stack([pdb(S[:, int(freq_bin(f)):int(freq_bin(2 * f))].astype(np.float64).sum(axis=1)) for f in (55, 110, 220, 440, 880, 1760, 3520, 7040)], axis=1)
    o2 = np.clip(blk(octs), -90, 0)
    F = np.concatenate([c2, 0.5 * b2, 0.04 * o2], axis=1); nov = novelty(F, kern=24); A['nov'] = nov
    thr = nov.mean() + 0.8 * nov.std(); A['sections'] = [float(i / 2.0) for i in pick_peaks(nov, 12, thr)]
    return A

def _runs(mask):
    out = []; i = 0; n = len(mask)
    while i < n:
        if mask[i]:
            j = i
            while j < n and mask[j]: j += 1
            out.append((i, j)); i = j
        else: i += 1
    return out

def notes_of(mel, strength, a_t0=0.0, min_len=0.14, min_s=0.7):
    """The salient line as notes: stretches in which its pitch stays within a semitone's bin and its strength over min_s. [(t0, t1, midi)]"""
    m = np.round(mel).astype(int); ok = strength >= min_s; out = []; i = 0; n = len(m)
    while i < n:
        if not ok[i]: i += 1; continue
        j = i
        while j < n and ok[j] and m[j] == m[i]: j += 1
        if (j - i) / FPS >= min_len: out.append((a_t0 + i / FPS, a_t0 + j / FPS, int(m[i])))
        i = j
    return out

def head(name, A):
    return ['length %s   integrated %.1f LUFS   loudness range %.1f LU   true peak %.1f dBTP   L/R correlation %.2f   side %.1f dB under mid' % (mmss(A['dur']), A['I'], A['lra'], A['tp'], A['lr_corr'], -A['side_db']),
            ('tuning %+.0f cents from A 440   key of the whole: %s (r %.2f; next %s %.2f)   tempo %.0f BPM (clarity %.2f)   first sound %s   last %s' % (
                A['tuning'], A['key']['key'], A['key']['r'], A['key']['key2'], A['key']['r2'], A['bpm'], A['clarity'], mmss(A['first'] or 0, 2), mmss(A['last'] or 0, 2))) if 'key' in A else
            ('tuning %+.0f cents from A 440' % A['tuning'])]

def draw_spec(sh, A, a_t0, h=442, label='spectrogram\nlog f\n\ndB re\nfull scale'):
    S = A['S']; top = float(pdb(np.percentile(S, 99.97))); y0 = sh.panel(h, label)
    sh.image(y0, h, pdb(S), FPS, top - 72.0, top, a_t0=a_t0)
    for f, s in ((55, 'A1'), (110, 'A2'), (220, 'A3'), (440, 'A4'), (880, 'A5'), (1760, 'A6'), (3520, 'A7'), (7040, '7k'), (14080, '14k')):
        y = y0 + h - 1 - freq_bin(f) / (NBINS - 1) * (h - 1); sh.d.line([sh.L - 3, y, sh.L, y], fill=D.DIM); sh.d.text((sh.L - 6 - sh.d.textlength(s, font=sh.fs), y - 5), s, fill=D.DIM, font=sh.fs)
    sh.d.text((sh.L + 4, y0 + 2), 'top of scale %.0f dB, bottom %.0f' % (top, top - 72), fill=(200, 200, 200), font=sh.fs)
    return y0

def draw_melody(sh, A, a_t0, h=212, names=True):
    """The salience of each pitch, each frame scaled to its own top (with a floor 30 dB under the recording's loud frames: silence stays black), and
    on it, in cyan, the path of the most salient pitch where it stands clear of the rest."""
    sal, k0 = A['sal'], A['sal_k0']; y0 = sh.panel(h, 'most\nsalient\npitch\n(harmonic\nsum; each\nframe to\nits own\ntop)')
    mx = sal.max(axis=1); ref = float(np.percentile(mx, 99.0)); rel = sal / np.maximum(mx, ref * 0.03)[:, None]
    sh.image(y0, h, rel, FPS, 0.35, 1.0, a_t0=a_t0)
    K = sal.shape[1]
    for midi in range(36, 100, 12):                         # the Cs
        k = (midi - 21) * BPO / 12.0 - k0
        if 0 <= k < K:
            y = y0 + h - 1 - k / (K - 1) * (h - 1); s = note_name(midi); sh.d.line([sh.L - 3, y, sh.L, y], fill=D.DIM); sh.d.text((sh.L - 6 - sh.d.textlength(s, font=sh.fs), y - 5), s, fill=D.DIM, font=sh.fs)
    t = a_t0 + np.arange(len(A['mel'])) / FPS; kk = (A['mel'] - 21) * BPO / 12.0 - k0; ok = A['mel_s'] > 0.8
    ys = y0 + h - 1 - kk / (K - 1) * (h - 1); xs = sh.x(t)
    for i in np.nonzero(ok & (t >= sh.t0) & (t <= sh.t1))[0]: sh.im.putpixel((int(min(sh.L + sh.pw - 1, xs[i])), int(ys[i])), D.CYAN)
    if names:
        lastx = -99
        for (ta, tb, m) in notes_of(A['mel'], A['mel_s'], a_t0):
            if ta < sh.t0 or ta > sh.t1: continue
            x = float(sh.x(ta))
            if x - lastx < 22: continue
            k = (m - 21) * BPO / 12.0 - k0; y = y0 + h - 1 - k / (K - 1) * (h - 1)
            sh.d.text((x, max(y0, y - 14)), note_name(m), fill=D.FG, font=sh.fs); lastx = x
    return y0

def draw_loud(sh, A, a_t0, h=100, lo=-60.0, hi=0.0):
    y0 = sh.panel(h, 'loudness\nLUFS\nthin 0.4 s\nbold 3 s'); sh.ylab(y0, h, lo, hi, range(int(lo), int(hi) + 1, 10), '%d')
    t = a_t0 + (np.arange(len(A['mo'])) + 0.5) / 10.0
    for a, b in A['sil']: sh.span(a_t0 + a, a_t0 + b, y0, h, (40, 24, 60))
    sh.curve(y0, h, t, A['mo'], lo, hi, D.DIM); sh.curve(y0, h, t, A['st'], lo, hi, D.ACC, 2)
    return y0

def card_a(name, A, path, t0=0.0, t1=None, a_t0=0.0, sections=True):
    t1 = A['dur'] if t1 is None else t1
    sh = D.Sheet(1280, 960, t0=t0, t1=t1, title=name, sub=head(name, A))
    draw_loud(sh, A, a_t0); draw_spec(sh, A, a_t0); draw_melody(sh, A, a_t0, names=(t1 - t0) <= 150)
    if sections:
        for s in A.get('sections', []): sh.vline(s, (150, 150, 255), dash=4)
    sh.time_axis(); sh.note('violet dashes: where the texture changes (novelty peaks). Purple bars in the loudness: silence (40 LU under the recording, or under -60 LUFS).')
    return sh.save(path)

def card_b(name, A, path):
    sh = D.Sheet(1280, 900, t0=0.0, t1=A['dur'], title=name + '   (2 of 2)', sub=head(name, A))
    t = np.arange(len(A['cen'])) / FPS
    y0 = sh.panel(84, 'brightness\ncentroid\nHz (log)'); sh.ylab(y0, 84, 200.0, 6400.0, (200, 400, 800, 1600, 3200, 6400), '%d', log=True)
    w = 51; cs = np.convolve(A['cen'], np.ones(w) / w, mode='same'); sh.curve(y0, 84, t, cs, 200.0, 6400.0, D.CYAN, log=True)
    y0 = sh.panel(64, 'onsets\n(flux)\nbeats\nyellow'); o = A['o']; sh.curve(y0, 64, t[:len(o)], o, 0.0, float(np.percentile(o, 99.9)) + 1e-9, D.FG)
    if A['clarity'] > 0.12: sh.ticks(y0, 64, A['beats'], D.ACC, 0.25)
    y0 = sh.panel(120, 'tempogram\nBPM (log)\n30 .. 240')
    if len(A['G']):
        sh.image(y0, 120, A['G'], 1.0, 0.0, max(0.3, float(np.percentile(A['G'], 99.5))), a_t0=float(A['tct'][0]) - 0.5)
        for bpm in (40, 60, 80, 120, 160, 240):
            y = y0 + 119 - math.log(bpm / 30.0) / math.log(8.0) * 119; sh.d.text((sh.L - 24, y - 5), '%d' % bpm, fill=D.DIM, font=sh.fs); sh.d.line([sh.L - 3, y, sh.L, y], fill=D.DIM)
    for key, lab in (('chroma', 'chroma\n65 Hz ..\n2.1 kHz'), ('bass', 'bass\nchroma\n40-220 Hz')):
        y0 = sh.panel(120, lab); C = A[key].astype(np.float64); w = 25; Cs = np.stack([np.convolve(C[:, i], np.ones(w) / w, mode='same') for i in range(12)], axis=1)
        Cn = Cs / (Cs.max(axis=1, keepdims=True) + 1e-9) * np.clip((pdb(Cs.sum(axis=1) ** 2) - pdb(np.percentile(Cs.sum(axis=1), 99) ** 2) + 50) / 30.0, 0, 1)[:, None]
        sh.image(y0, 120, np.repeat(Cn, 10, axis=1), FPS, 0.0, 1.0)
        for i in range(12): sh.d.text((sh.L - 20, y0 + 120 - 10 * i - 10), NOTE[i], fill=D.DIM, font=sh.fs)
    y0 = sh.panel(34, 'key of\nevery 16 s'); last = None; lastx = -99
    for k in A['keys']:
        lab = k['key'] if k['r'] >= 0.55 else '?'
        if lab != last:
            x = float(sh.x(k['t'] - 2.0))
            if x - lastx > 34: sh.text(k['t'] - 2.0, y0 + 3, lab, D.FG if lab != '?' else D.DIM, sh.f); sh.text(k['t'] - 2.0, y0 + 18, '%.2f' % k['r'], D.DIM); lastx = x
            last = lab
    y0 = sh.panel(46, 'texture\nchange\n(novelty)'); nv = A['nov']; sh.curve(y0, 46, np.arange(len(nv)) / 2.0, nv, 0.0, float(nv.max()) + 1e-9, D.VIOLET)
    for s in A['sections']: sh.vline(s, (150, 150, 255), dash=4); sh.text(s, y0 + 2, mmss(s, 0), D.VIOLET)
    y0 = sh.panel(16, 'silence')
    for a, b in A['sil']: sh.span(a, b, y0, 16, (150, 80, 220))
    sh.time_axis(); sh.note('beats are drawn only where the tempogram is clear (autocorrelation over 0.12). A key is given where the profile fits with r >= 0.55.')
    return sh.save(path)

def card_window(name, x, a, b, path, pad=6.0):
    """A stretch [a, b] of the recording, large: analysed with `pad` seconds round it so that the long window and the path of the line have their context."""
    i0 = max(0, int((a - pad) * SR)); i1 = min(x.shape[0], int((b + pad) * SR)); A = analyse(x[i0:i1], light=True); a_t0 = i0 / SR
    sh = D.Sheet(1280, 960, t0=a, t1=b, title='%s   %s .. %s' % (name, mmss(a, 1), mmss(b, 1)), sub=['this stretch: integrated %.1f LUFS, true peak %.1f dBTP, tuning %+.0f cents' % (A['I'], A['tp'], A['tuning'])])
    draw_loud(sh, A, a_t0, h=70); draw_spec(sh, A, a_t0); draw_melody(sh, A, a_t0)
    y0 = sh.panel(46, 'onsets\n(flux)'); o = A['o']; sh.curve(y0, 46, a_t0 + np.arange(len(o)) / FPS, o, 0.0, float(np.percentile(o, 99.9)) + 1e-9, D.FG)
    y0 = sh.panel(96, 'chroma'); C = A['chroma'].astype(np.float64); w = 15; Cs = np.stack([np.convolve(C[:, i], np.ones(w) / w, mode='same') for i in range(12)], axis=1)
    sh.image(y0, 96, np.repeat(Cs / (Cs.max(axis=1, keepdims=True) + 1e-9), 8, axis=1), FPS, 0.0, 1.0, a_t0=a_t0)
    for i in range(12): sh.d.text((sh.L - 20, y0 + 96 - 8 * i - 9), NOTE[i], fill=D.DIM, font=sh.fs)
    sh.time_axis()
    return sh.save(path), A, a_t0

def to_json(name, src, A):
    st = A['st']; mo = A['mo']
    return dict(name=name, source=os.path.basename(src), ffmpeg=ffmpeg_version(), length=round(A['dur'], 3), integrated_lufs=round(A['I'], 2), loudness_range_lu=round(A['lra'], 2),
                true_peak_dbtp=round(A['tp'], 2), sample_peak_dbfs=round(A['peak'], 2), lr_correlation=round(A['lr_corr'], 3), side_under_mid_db=round(-A['side_db'], 2),
                tuning_cents=round(A['tuning'], 1), key=A['key'], tempo_bpm=round(A['bpm'], 1), tempo_clarity=round(A['clarity'], 3),
                first_sound_s=A['first'], last_sound_s=A['last'], first_over_minus45_s=A['first45'], last_over_minus45_s=A['last45'],
                silences=[[round(a, 1), round(b, 1)] for a, b in A['sil']], sections=A['sections'], keys=A['keys'],
                short_term_lufs_every_1s=[round(float(v), 1) for v in st[5::10]], momentary_max_lufs=round(float(mo.max()), 1),
                loudest_short_term=dict(t=round(float(np.argmax(st) / 10.0 + 0.05), 1), lufs=round(float(st.max()), 1)),
                centroid_hz_every_1s=[int(v) for v in np.convolve(A['cen'], np.ones(100) / 100, mode='same')[50::100]],
                beats=[round(float(b), 2) for b in A['beats']] if A['clarity'] > 0.12 else [],
                notes=[[round(a, 2), round(b, 2), note_name(m)] for a, b, m in notes_of(A['mel'], A['mel_s'], 0.0, min_len=0.25, min_s=0.7)])

def main():
    ap = argparse.ArgumentParser(description='Measure and draw one recording.')
    ap.add_argument('recording'); ap.add_argument('out_dir'); ap.add_argument('--id', default=None); ap.add_argument('--name', default=None)
    ap.add_argument('--window', nargs=2, type=float, action='append', default=[], metavar=('A', 'B'), help='draw the stretch A .. B seconds large instead of the whole')
    a = ap.parse_args(); os.makedirs(a.out_dir, exist_ok=True)
    base = os.path.splitext(os.path.basename(a.recording))[0]; tid = a.id or base[:2]; name = a.name or base
    x = decode(a.recording); print('%s: %d samples, %s' % (name, x.shape[0], mmss(x.shape[0] / SR, 2)))
    if a.window:
        for wa, wb in a.window:
            p = os.path.join(a.out_dir, '%s_w%04d_%04d.png' % (tid, int(round(wa)), int(round(wb)))); card_window(name, x, wa, wb, p); print('wrote', p)
        return
    A = analyse(x)
    pa = card_a(name, A, os.path.join(a.out_dir, tid + '_a.png')); pb = card_b(name, A, os.path.join(a.out_dir, tid + '_b.png'))
    json.dump(to_json(name, a.recording, A), open(os.path.join(a.out_dir, tid + '.json'), 'w'), indent=1)
    print('wrote', pa, pb)
    print('  ' + '\n  '.join(head(name, A)))
    print('  sections at', ' '.join(mmss(s, 0) for s in A['sections'])); print('  silences', A['sil'])

if __name__ == '__main__':
    main()
