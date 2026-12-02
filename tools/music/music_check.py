#!/usr/bin/env python3
# music_check.py: the proof. Nobody can listen, so every claim about the cut is measured on the audio that was written, or drawn and looked at.
#
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY -I tools/music/music_check.py out/audio_score_r2e "/Users/ataha/Downloads/Playlist MP3s" lab/v11/music/out/r2e lab/v11/music
#
# reads   <build>/halden_mix.wav, stem_score.wav, stem_pulse.wav, stem_voice.wav, cues_v11.json     (read only)
#         <out_dir>/music.wav, music_cues.json (THIS cut's: playlist_cut.py writes the cut's name into the json)
#         the remix: --remix <path>, else <out_dir>/../halden_mix_with_playlist_<name>.wav (+ .json, _gain.npy). Never looked for by a pattern: round 1
#         took the alphabetically last remix in the folder and measured another cut's
# writes  <notes_dir>/CHECK_<name>.md, <notes_dir>/check/<name>/*.png and measure.json; and <notes_dir>/CHECK.md, a copy of the check last run, which says
#         in its first line which cut it is (--no-main: not that copy)
# --music-only: no build is needed but its cue sheet (<build>/cues_v11.json or --cues): music.wav alone is checked (length, landings, joins, stretch,
#         silences, the manners as laid). For a cut whose stems are gone, and for the test sheets that imitate a re-make that is in no cut yet.
# The landings are measured on music.wav by detectors that do not read music_cues.json's film times (they are told only which cue to look near);
# the joins' film times are taken from music_cues.json (where to look) and what is found there is measured.
# Exit status 0: every hard check passed; 2: one failed (read CHECK.md).
import os, sys, json, math, argparse, subprocess, hashlib, glob, re
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mu_dsp import *
import mu_edit as E
import mu_draw as D
import mu_zoom as Z
import playlist_cut as PC                                                   # (round 3) the cut's own reading of a cue sheet (Film.moment: a scene's cue found as an event, a picture entry or a note) and its defaults
from scipy import signal as ssig

FRAME = 1.0 / 24.0
def rd(path, a, b):
    i0 = max(0, int(a * SR)); x, _ = read_wav(path, i0, int((b - a) * SR)); return x
def st_lufs(x): return float(integrated(k_energy(x))) if len(x) >= SR // 2 else float(lufs(np.mean(k_energy(x, hop=max(1, len(x) // 4)))) if len(x) > 64 else -200.0)
def lev(x): return float(lufs(np.sum(np.mean(np.square(k_weight(x.astype(np.float64))), axis=0)))) if len(x) > 256 else -200.0      # ungated K-weighted level of a short stretch
def band_rms(x, lo, hi):
    if len(x) < 256: return -200.0
    m = x.mean(axis=1).astype(np.float64) if x.ndim == 2 else x.astype(np.float64); n = len(m); X = np.abs(np.fft.rfft(m * np.hanning(n))) ** 2; f = np.fft.rfftfreq(n, 1.0 / SR)
    return float(10 * np.log10(X[(f >= lo) & (f < hi)].sum() / ((np.hanning(n) ** 2).sum() * n / 2) + 1e-20))
def octs(x, fcs=(110, 220, 440, 880, 1760, 3520)): return [band_rms(x, f, 2 * f) for f in fcs]
def spec_r(a, b):
    def sp(x):
        m = x.mean(axis=1).astype(np.float64); n = len(m); X = np.abs(np.fft.rfft(m * np.hanning(n))); f = np.fft.rfftfreq(n, 1.0 / SR); edges = 110.0 * 2 ** (np.arange(0, 5.5 * 48 + 1) / 48.0)
        return np.array([X[(f >= lo) & (f < hi)].mean() if ((f >= lo) & (f < hi)).any() else 0.0 for lo, hi in zip(edges[:-1], edges[1:])])
    u, v = sp(a), sp(b); u = u - u.mean(); v = v - v.mean(); return float((u * v).sum() / (np.linalg.norm(u) * np.linalg.norm(v) + 1e-12))
def top_classes(x, n=3, f1=65.0, f2=2100.0, tuning=0.0):
    S, _ = logspec(x.mean(axis=1), want_flux=False); c = chroma(S, tuning, f1, f2).mean(axis=0); o = np.argsort(-c)[:n]; return ' '.join(NOTE[i] for i in o), c
def ffmpeg_ebur(path):
    r = subprocess.run(['ffmpeg', '-nostdin', '-hide_banner', '-i', path, '-af', 'ebur128=peak=true', '-f', 'null', '-'], stdout=subprocess.PIPE, stderr=subprocess.PIPE).stderr.decode('utf8', 'replace')
    tail = r[r.rfind('Summary:'):] if 'Summary:' in r else ''
    I = re.search(r'I:\s*(-?[\d.]+) LUFS', tail); P = re.search(r'Peak:\s*(-?[\d.]+) dBFS', tail); LRA = re.search(r'LRA:\s*(-?[\d.]+) LU', tail)
    return (float(I.group(1)) if I else None, float(P.group(1)) if P else None, float(LRA.group(1)) if LRA else None)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('build'); ap.add_argument('folder'); ap.add_argument('out_dir'); ap.add_argument('notes_dir'); ap.add_argument('--no-rerun', action='store_true')
    ap.add_argument('--name', default=None); ap.add_argument('--remix', default=None); ap.add_argument('--cues', default=None); ap.add_argument('--music-only', action='store_true'); ap.add_argument('--no-main', action='store_true')
    ap.add_argument('--remix-as', default=None, help='the name the remix will have once this check has passed (build_music.sh checks it under ..._UNCHECKED.wav and names it afterwards: ..._CHECK_FAILED.wav if a check fails)')
    a = ap.parse_args(); B, O, Nd = a.build, a.out_dir.rstrip('/'), a.notes_dir; MO = a.music_only
    cues_p = a.cues or os.path.join(B, 'cues_v11.json'); cues = json.load(open(cues_p)); MC = json.load(open(os.path.join(O, 'music_cues.json'))); Dur = float(cues['duration']); n_film = int(round(Dur * SR)); FPS = float(cues.get('fps') or 24.0)
    NAME = a.name or MC.get('cut') or os.path.basename(O); CK = os.path.join(Nd, 'check', NAME); os.makedirs(CK, exist_ok=True); PIC = 'check/%s/' % NAME
    if MC.get('cue_sheet_md5') and MC['cue_sheet_md5'] != hashlib.md5(open(cues_p, 'rb').read()).hexdigest(): sys.exit('music_check: %s was not cut on %s (another cue sheet\'s md5 is in it): cut it again on this build' % (os.path.join(O, 'music_cues.json'), cues_p))
    remix_p = None; RJ = None
    if not MO:
        cand = [a.remix] if a.remix else [os.path.join(os.path.dirname(O), 'halden_mix_with_playlist_%s.wav' % NAME), os.path.join(O, 'halden_mix_with_playlist_%s.wav' % NAME)]
        remix_p = next((c_ for c_ in cand if c_ and os.path.exists(c_)), None)
        if remix_p is None: sys.exit('music_check: no remix of the cut `%s` (looked for %s). Give it with --remix, or check the music alone with --music-only' % (NAME, ' and '.join(cand)))
        RJ = json.load(open(os.path.splitext(remix_p)[0] + '.json'))
        if os.path.abspath(RJ.get('music', '')) != os.path.abspath(os.path.join(O, 'music.wav')) and RJ.get('music_md5') != MC['music_wav']['md5']: print('music_check: NOTE: %s says it was made from %s' % (remix_p, RJ.get('music')))
    mus_p = os.path.join(O, 'music.wav'); mix_p = os.path.join(B, 'halden_mix.wav')
    ev = cues['events']; sp = cues['spans']; fails = []; W = []; J = {}
    def fail(s): fails.append(s)
    def first(type, scene=None, **kw):
        r = [e for e in ev if e.get('type') == type and (scene is None or e.get('scene') == scene) and all(e.get(k) == v for k, v in kw.items())]; return r[0] if r else None
    def span(type, scene=None):
        r = [s for s in sp if s.get('type') == type and (scene is None or s.get('scene') == scene)]; return r
    C = {c['id']: c for c in MC['cues']}; TH = ('E' in C and C['E'].get('ending') == 'through')      # (round 4) the ending in which November plays through to the end of the film
    # ------------------------------------------------------------------------------------------------ whole files
    mus, _ = read_wav(mus_p); eff = mix = vo = rmx = gcurve = None; g_static = 0.0
    if not MO:
        mix, _ = read_wav(mix_p); sc, _ = read_wav(os.path.join(B, 'stem_score.wav')); eff = mix - sc; del sc
        if any(t_['stem'] == 'stem_pulse.wav' for t_ in RJ['taken_out']): pu, _ = read_wav(os.path.join(B, 'stem_pulse.wav')); eff = eff - pu; del pu
        vo_p = os.path.join(B, 'stem_voice.wav'); vo = read_wav(vo_p)[0] if os.path.exists(vo_p) else None
        rmx, _ = read_wav(remix_p)
        gcurve = np.load(os.path.splitext(remix_p)[0] + '_gain.npy'); g_static = float(np.median(gcurve))
    def M(a, b): return mus[int(a * SR):int(b * SR)]
    def Ef(a, b): return eff[int(a * SR):int(b * SR)]
    W.append('# music: the check of the cut `%s`\n' % NAME)
    import time as _time
    W.append('Written %s by `tools/music/music_check.py` from the audio on disk; nobody has listened to any of it. The cut: `%s` (%.3f s; cue sheet `%s`). Music: `%s` (md5 `%s`).%s' % (
        _time.strftime('%d %b %Y, %H:%M'), NAME, Dur, cues_p, mus_p, hashlib.md5(open(mus_p, 'rb').read()).hexdigest(), (' Build: `%s`. Remix: `@@REMIX@@`.' % B) if not MO else ' **THE MUSIC ALONE IS CHECKED HERE** (`--music-only`): there is no mix of this cut with its stems on disk%s; everything that needs the effects, the loudspeaker\'s stem or the remix is left out and says so.' % (
            ': the sheet is a TEST INPUT that imitates a re-make which is in no cut yet (`%s`)' % str(cues.get('_about', ''))[:200] if 'TEST INPUT' in str(cues.get('_about', '')) else '')))
    W.append('Every number below is a measurement of those files. The landings are found on `music.wav` by detectors that are told only which instant of the cue sheet to look near. Section 9 is the plan read through as a viewer: its sentences are the editor\'s, its times are this cut\'s (from `music_cues.json` and the cue sheet).\n')
    opt = MC.get('options') or {}; DEF = dict(PC.DEFAULTS, only=None); film = PC.Film(cues_p)
    var = [(k_, v_) for k_, v_ in opt.items() if v_ != DEF.get(k_, v_) and not (k_ == 'entry_lead' and not v_)]
    if var: W.append('**A VARIANT**: cut with %s.\n' % ', '.join('`--%s %s`' % (k_.replace('_', '-'), v_) for k_, v_ in var))
    if MC.get('said'): W.append('What the cut said aloud as it ran (`said` in `music_cues.json`):\n\n' + '\n'.join('- ' + s_ for s_ in MC['said']) + '\n')
    if MC.get('notes'): W.append('Its notes:\n\n' + '\n'.join('- ' + s_ for s_ in MC['notes']) + '\n')
    for s_ in MC.get('skipped', []):
        if not s_.get('expected'): fail('cue %s was NOT LAID: %s' % (s_['id'], s_['why']))
    for s_ in MC.get('notes', []):
        if 'PLATEAU' in s_ or 'sound together' in s_ or s_.startswith('BUTT'): fail(s_)
    # ---- 1 length, clipping, loudness
    W.append('## 1. Length, clipping, loudness\n'); im = wav_info(mus_p)
    e_m = k_energy(mus); tp_m = float(to_db(true_peak(mus))); pk_m = float(to_db(np.max(np.abs(mus))))
    W.append('| | measured | wanted |\n|---|---|---|')
    W.append('| `music.wav` | %d samples = %.6f s; %d Hz, %d channels, %d bit | %d samples (the cue sheet\'s `duration` %.6f s at 48 kHz) |' % (im['n'], im['n'] / SR, im['sr'], im['ch'], im['bits'], n_film, Dur))
    W.append('| `music.wav` peaks | sample peak %.2f dBFS, true peak %.2f dBTP, %d samples at full scale | under 0 dBFS, none |' % (pk_m, tp_m, int(np.sum(np.abs(mus) >= 0.999999))))
    if im['n'] != n_film: fail('length of music.wav')
    if pk_m >= 0: fail('clipping in music.wav')
    J['files'] = dict(music=im, name=NAME)
    if not MO:
        ir = wav_info(remix_p); e_r = k_energy(rmx); I_r = integrated(e_r); tp_r = float(to_db(true_peak(rmx))); pk_r = float(to_db(np.max(np.abs(rmx)))); fs_r = int(np.sum(np.abs(rmx) >= 0.999999)); fI, fP, fL = ffmpeg_ebur(remix_p)
        W.append('| the remix | %d samples = %.6f s; %d Hz, %d channels, %d bit | the same |' % (ir['n'], ir['n'] / SR, ir['sr'], ir['ch'], ir['bits']))
        W.append('| the remix, loudness | %.2f LUFS integrated (this tool: BS.1770-4, gated); ffmpeg `ebur128`: %s LUFS; loudness range %.1f LU (ffmpeg: %s) | -16.0 +- 0.1 |' % (I_r, fI, loudness_range(e_r), fL))
        W.append('| the remix, peaks | true peak %.2f dBTP (4x oversampled); ffmpeg: %s dBFS; sample peak %.2f dBFS; %d samples at full scale | true peak at or under -1.5 dBTP; none at full scale |' % (tp_r, fP, pk_r, fs_r))
        try: bm = json.load(open(os.path.join(B, 'halden_mix.json')))['master']; own = ' The build\'s own master (`halden_mix.json`): limiter at most %.2f dB over %.1f s.' % (bm['limiter_max_db'], bm['limited_s'])
        except Exception: own = ''
        W.append('| the master | static gain %+.2f dB on (the film without the old score + the music); its compressor took at most %.2f dB (on average %.2f); the limiter at most %.2f dB over %.1f s in all.%s | |' % (
            RJ['master']['static_gain_db'], RJ['master']['compressor_max_db'], RJ['master']['compressor_mean_db'], RJ['master']['limiter_max_db'], RJ['master']['limited_s'], own))
        W.append('| the old score | taken out: %s%s. Under the closing card (%.1f to %.1f s), where the build has nothing but its score, the build\'s mix stands at %.1f dBFS rms and what is left after the subtraction at %.1f dBFS: what went out is the score as it stood in the mix, to the sample | at least 80 dB down |' % (
            ', '.join('`%s` (%.1f LUFS)' % (t['stem'], t['lufs']) for t in RJ['taken_out']), ' (the pulse is the old score\'s own sub pulse, made by the same module, `tools/sound/hs_score.py`: thumps under the choice. `remix_music.py --keep-pulse` leaves it in: THE DIRECTOR\'S CALL, asked in the README)' if len(RJ['taken_out']) > 1 else '',
            RJ['proof']['stretch'][0], RJ['proof']['stretch'][1], RJ['proof']['mix_rms_dbfs'], RJ['proof']['left_rms_dbfs']))
        # where there is no music the remix must be the build's effects and nothing else: effects times the master's gain curve
        gs = db(np.repeat(gcurve, 480)[:n_film]).astype(np.float32); quiet = (np.abs(mus).max(axis=1) == 0); resid = (rmx - eff * gs[:len(eff), None])[quiet[:len(rmx)]]; ref_ = rmx[quiet[:len(rmx)]]
        W.append('| the effects | in the %.0f s in which `music.wav` is zero, the remix is the build\'s mix less its old score, times the master\'s gain curve: what is left when that is taken from it stands %.1f dB under it (the curve is kept at 100 values a second; the rest is its steps) | nothing else changed |' % (quiet.sum() / SR, to_db(rms(ref_)) - to_db(rms(resid) + 1e-12)))
        if to_db(rms(ref_)) - to_db(rms(resid) + 1e-12) < 30.0: fail('the remix is not the build\'s effects where there is no music')
        if ir['n'] != n_film: fail('length of the remix')
        if abs(I_r + 16.0) > 0.1: fail('remix loudness %.2f' % I_r)
        if tp_r > -1.45: fail('remix true peak %.2f' % tp_r)
        if fs_r: fail('clipping in the remix')
        if RJ.get('music_md5') and RJ['music_md5'] != MC['music_wav']['md5']: fail('the remix was not made from this music.wav (md5 %s in its report, %s on disk)' % (RJ['music_md5'], MC['music_wav']['md5']))
        J['files'].update(remix=ir, remix_lufs=I_r, remix_tp=tp_r, ffmpeg=[fI, fP, fL])
    else: W.append('| the remix | not made: `--music-only` | |')
    # determinism: cut again, compare
    if not a.no_rerun:
        tmp = os.path.join(CK, '_again'); os.makedirs(tmp, exist_ok=True)
        extra = ['--name', NAME] + sum([['--' + k_.replace('_', '-'), str(v_)] for k_, v_ in var], [])
        subprocess.run([sys.executable, '-I', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'playlist_cut.py'), cues_p, a.folder, tmp] + extra, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
        m1 = hashlib.md5(open(mus_p, 'rb').read()).hexdigest(); p2 = os.path.join(tmp, 'music.wav'); m2 = hashlib.md5(open(p2, 'rb').read()).hexdigest() if os.path.exists(p2) else None
        W.append('| deterministic | cut a second time from the same cue sheet and the same recordings: md5 `%s` and `%s` | identical |' % (m1, m2))
        if m1 != m2: fail('not deterministic')
        for f in glob.glob(os.path.join(tmp, '*')): os.remove(f)
        os.rmdir(tmp)
    W.append('')
    # ---- 2 what is where: a map
    W.append('## 2. The whole film at a glance\n')
    st_m = sliding(e_m, 30); st_e = sliding(k_energy(eff), 30) if not MO else None; st_x = sliding(e_r, 30) if not MO else None; tt = (np.arange(len(st_m)) + 0.5) / 10.0
    sh = D.Sheet(1280, 560, t0=0.0, t1=Dur, title='The cut `%s`: %sthe music as laid (yellow)%s. Short-term loudness, 3 s, LUFS' % (NAME, 'the effects (grey), ' if not MO else '', ', the remix (white)' if not MO else ' (the music alone: no mix of this cut is on disk)'), sub=['red: a landing to the frame; green: a join inside a recording; blue bars: the loudspeaker speaks; the purple band: where the music is silent by decision'])
    y0 = sh.panel(300, 'LUFS\n3 s'); sh.ylab(y0, 300, -50.0, -5.0, range(-50, -4, 5), '%d')
    step = SR // 100; nblk = len(mus) // step; blkmax = np.abs(mus[:nblk * step]).reshape(nblk, step, 2).max(axis=(1, 2)); sm = blkmax == 0.0; runs = []; i = 0      # 10 ms blocks in which every sample is zero
    while i < len(sm):
        if sm[i]:
            j = i
            while j < len(sm) and sm[j]: j += 1
            if (j - i) >= 100: runs.append((i / 100.0, j / 100.0))
            i = j
        else: i += 1
    sil = np.repeat(sm, step)
    for (ra, rb) in runs: sh.span(ra, rb, y0, 300, (34, 22, 48))
    if not MO: sh.curve(y0, 300, tt, np.maximum(st_e, -50), -50.0, -5.0, (130, 132, 138)); sh.curve(y0, 300, tt, np.maximum(st_x, -50), -50.0, -5.0, D.FG)
    for c in MC['cues']:                                                    # the music, cue by cue (nothing is drawn where there is none)
        m_ = (tt >= c['film'][0]) & (tt <= c['film'][1]) & (st_m > -60); sh.curve(y0, 300, tt[m_], st_m[m_], -50.0, -5.0, D.ACC, 2)
    y1 = sh.panel(46, 'cues')
    for c in MC['cues']:
        sh.span(c['film'][0], c['film'][1], y1 + 4, 16, (120, 90, 20) if c['recording'] == '01' else (30, 110, 120)); sh.text(c['film'][0], y1 + 24, '%s %s (%s)' % (c['id'], c['name'], c['recording']), D.FG)
        for l in c['landings']:
            if l.get('to_the_frame') and l.get('music') is not None: sh.vline(l['music'], D.RED)
        for j in c.get('joins', []): sh.vline(j['film'], D.GREEN, y0=y1, y1=y1 + 46)
    for L in MC['spoken_lines']: sh.span(L['a'], L['b'], y1 + 38, 6, (70, 110, 230))
    y2 = sh.panel(40, 'scenes'); names = [('ext', 'flight'), ('open2', 'flight'), ('cell', 'cell'), ('block', 'corridor'), ('ten', 'easy'), ('hand', 'hand'), ('cmBoard', 'COMING'), ('blow', 'blow'), ('g10', 'rule'), ('g11', 'files'), ('ch_reason', 'choice'), ('ch_time', 'TIME'), ('held', 'HELD BACK'), ('out', 'out'), ('fall', 'bridge, fall'), ('white', 'card')]
    for k, (nm, lab) in enumerate(names):
        s = [q for q in cues['scenes'] if q['name'] == nm]
        if s: sh.vline(s[0]['a'], D.DIM, y0=y2, y1=y2 + 40); sh.text(s[0]['a'] + 0.5, y2 + 4 + 12 * (k % 3), lab, D.DIM)
    sh.time_axis(30); sh.save(os.path.join(CK, 'map.png')); W.append('![the film](%smap.png)\n' % PIC)
    W.append('Music sounds in %.1f s of the film\'s %.1f; in the rest every sample of `music.wav` is zero. The stretches of a second or more without it:\n' % (float(np.mean(~sm)) * Dur, Dur))
    W.append('| from | to | s | what the film is doing | peak of `music.wav` there |\n|---|---|---|---|---|')
    def what(a, b):
        sc_ = [q for q in cues['scenes'] if q['a'] < b - 0.5 and q['b'] > a + 0.5 and not q['name'].startswith('mem_')]; sc_.sort(key=lambda q: q['a']); nm = [q['name'] for q in sc_]
        return ', '.join(nm[:3] + (['...'] if len(nm) > 6 else []) + nm[-3:] if len(nm) > 6 else nm) or 'the story clock (the hall)'
    for (ra, rb) in runs:
        pkz = float(np.max(np.abs(mus[int(ra * SR):int(rb * SR)]))); W.append('| %.2f | %.2f | %.1f | %s | %s |' % (ra, rb, rb - ra, what(ra, rb), '0 (digital silence)' if pkz == 0 else '%.1f dBFS' % to_db(pkz)))
    J['silences'] = runs; W.append('')
    if MC.get('part_cuts'):
        W.append('**Where the film can be cut into parts without cutting into music** (`part_cuts` in `music_cues.json`; a part boundary inside a cue cuts the music: the picture checker found two in the parts sent to the owner on 30 Nov, which `tools/cut_parts.sh` cuts every 114 s): anywhere in these stretches, in which nothing is laid: %s. For four parts of about equal length (cuts wanted near %s s) the nearest places a second or more inside a silence: %s.\n' % (
            '; '.join('%.2f to %.2f s (its middle, on a frame: %.3f)' % (q['silence'][0], q['silence'][1], q['cut_at']) for q in MC['part_cuts']), ', '.join('%.0f' % tg_ for tg_ in (Dur / 4, Dur / 2, 3 * Dur / 4)),
            ', '.join('%.2f' % (math.floor(min([min(max(tg_, q['silence'][0] + 1.0), q['silence'][1] - 1.0) for q in MC['part_cuts']], key=lambda v_: abs(v_ - tg_)) * FPS) / FPS) for tg_ in (Dur / 4, Dur / 2, 3 * Dur / 4))))
    # ---- 3 landings
    W.append('## 3. The landings, against their cues\n'); W.append('A frame is %.1f ms. Each instant is found on `music.wav` (not read from the plan); each cue is read again here from the cue sheet.\n' % (1000 * FRAME))
    W.append('| landing | the cue (film s) | found in the music (film s) | music - cue | how it was found |\n|---|---|---|---|---|'); Ld = []
    def row(name, cue_t, found, how, hard=True, tol=FRAME):
        d = None if (found is None or cue_t is None) else 1000 * (found - cue_t)
        W.append('| %s | %s | %s | %s | %s |' % (name, '%.4f' % cue_t if cue_t is not None else '-', '%.4f' % found if found is not None else 'NOT FOUND', ('%+.1f ms (%+.2f frames)' % (d, d / (1000 * FRAME))) if d is not None else '-', how + ('' if hard else ' **(not a hard check)**')))
        Ld.append(dict(name=name, cue=cue_t, found=found, ms=d, hard=hard))
        if hard and (d is None or abs(d) > 1000 * tol): fail('landing: ' + name)
    mono = mus.mean(axis=1).astype(np.float64)
    def near(t, lo, hi, rise, span=0.35, floor=-66.0):
        """An entry near t: the first instant, from `span` before t, at which the band's 5 ms level stands `rise` dB over its median in the quarter second before that (and
        never under `floor` + rise: out of digital silence the first sample of a fade is not an entry)."""
        a0 = max(0.0, t - span - 0.25); e = E.env_db(mono[int(a0 * SR):int((t + span) * SR)], lo, hi, 0.005); k0 = int(0.25 * SR); base = max(float(np.median(e[:k0])), floor); idx = np.nonzero(e[k0:] > base + rise)[0]
        return (a0 + (k0 + int(idx[0])) / SR) if len(idx) else None
    def pluck(t):
        """The attack of the plucked statement near t: (its foot: the level first 6 dB over the gap before it; the middle of its steepest 15 ms of rise)."""
        a0 = t - 1.0; seg = mono[int(a0 * SR):int((t + 1.0) * SR)]; v_, on_ = E.attack_near(seg, 1.0, 80.0, 5000.0); e5 = E.env_db(seg, 80.0, 5000.0, 0.005); iv = int(v_ * SR); io = int(on_ * SR) + int(0.02 * SR); k6 = np.nonzero(e5[iv:io] > e5[iv] + 6.0)[0]
        return (a0 + (iv + int(k6[0])) / SR if len(k6) else None), a0 + on_
    def let_go(t, lo, hi, drop):
        """A sound that is let go near t: the first instant, from 0.4 s before t, from which the band's 20 ms level stays `drop` dB under its median over the second
        that ends 0.3 s before t for a quarter of a second (a pulsing band dips between its notes: one dip is not a release)."""
        a0 = int((t - 1.5) * SR); e = E.env_db(mono[a0:int((t + 1.5) * SR)], lo, hi, 0.02); ref = float(np.median(e[int(0.2 * SR):int(1.2 * SR)])); under = (e < ref - drop).astype(np.int32); n_ = int(0.25 * SR)
        c_ = np.concatenate([[0], np.cumsum(under)]); full = (c_[n_:] - c_[:-n_]) == n_; i_ = np.nonzero(full[int(1.1 * SR):])[0]
        return (a0 + int(1.1 * SR) + int(i_[0])) / SR if len(i_) else None
    HOWP = 'the middle of the attack\'s steepest rise (the 80 Hz to 5 kHz level, 5 ms rms, over 15 ms). Its foot (the level first 6 dB over the gap before it) is at %s s, %s ms'
    pat = first('pat', 'block', kind='hand')
    if 'B' in C:
        tB = pat['t'] if (pat is not None and opt.get('them_on') != 'embrace') else C['B'].get('touch')
        if tB is not None:
            foot, mid = pluck(tB); row('B: the statement of My Love Language on %s' % ('his hand laid on her shoulder, the first contact (`pat`, kind hand, scene `block`)' if (pat is not None and opt.get('them_on') != 'embrace') else 'the embrace (as the cut found it)'), tB, mid, HOWP % ('%.4f' % foot if foot else '-', '%+.1f' % (1000 * (foot - tB)) if foot else '-'))
    wk = first('wink', 'ten')
    if 'C' in C and wk:
        tC = wk['t'] + 1.0 / FPS; foot, mid = pluck(tC); row('C: the same statement on the eye as it begins to shut: ONE FRAME AFTER the cue `wink` (scene `ten`, %.4f s), which is the frame before the eye moves' % wk['t'], tC, mid, HOWP % ('%.4f' % foot if foot else '-', '%+.1f' % (1000 * (foot - tC)) if foot else '-'))
    t_fall = None; Fx = (C['E'].get('fixed') or {}) if 'E' in C else {}
    if 'E' in C:
        hs = span('hush', 'ch_time'); t_dec = hs[-1]['b'] if hs else None
        t_ent = Fx.get('entry', t_dec); lead_ms = 1000 * (t_dec - t_ent)
        foot = near(t_ent, 200, 1500, 12.0, 0.5) if t_dec else None
        # a bowed entry has no one instant: where its amplitude (200 to 1500 Hz, 5 ms rms) is a tenth, a half and the whole of what it reaches in its first 0.6 s
        i_e = int((t_dec - 0.5) * SR); amp = 10.0 ** (E.env_db(mono[i_e:int((t_dec + 0.9) * SR)], 200.0, 1500.0, 0.005) / 20.0); k_a, k_b = int(0.3 * SR), int(1.1 * SR); k_top = k_a + int(np.argmax(amp[k_a:k_b])); top_ = float(amp[k_top])
        t10 = t_dec - 0.5 + (k_a + int(np.nonzero(amp[k_a:k_b] >= 0.1 * top_)[0][0])) / SR; t50 = t_dec - 0.5 + (k_a + int(np.nonzero(amp[k_a:k_b] >= 0.5 * top_)[0][0])) / SR; t_top = t_dec - 0.5 + (k_a + int(np.nonzero(amp[k_a:k_b] >= 0.9 * top_)[0][0])) / SR
        row('E: the strings of November on its eyes opening, "I\'ve decided: answer honestly." (the end of the span `hush` in `ch_time`, %.4f s)%s: where the entry BEGINS' % (t_dec, ' **LAID %.0f ms BEFORE the cue** (`--entry-lead`): against where it was laid' % lead_ms if abs(lead_ms) > 0.05 else ''), t_ent, foot,
            'the 200 to 1500 Hz level first stands 12 dB over the solo\'s (which has nothing there): the first that can be heard of the strings. **A BOWED ENTRY, NOT AN ATTACK** (the second measurer\'s finding 3): against the CUE its amplitude in that band is a tenth of what it reaches at %+.1f ms, HALF at %+.1f ms (%+.2f frames), and nine tenths at %+.0f ms. No edit here: the recording runs through. `--entry-lead 35` lays it 35 ms sooner, for an ear' % (1000 * (t10 - t_dec), 1000 * (t50 - t_dec), (t50 - t_dec) / FRAME, 1000 * (t_top - t_dec)))
        J['entry'] = dict(cue=t_dec, laid=t_ent, first=foot, tenth=t10, half=t50, nine_tenths=t_top)
        if Fx.get('breath'):
            t_b0, t_b1 = Fx['breath']; row('E: THE STRINGS LET GO before his step (`--step-breath %s`: as the cut found it, `fixed.breath` in music_cues.json), and there is nothing until the orchestra' % opt.get('step_breath'), t_b0, let_go(t_b0, 300.0, 5000.0, 8.0),
                'the 300 Hz to 5 kHz level (20 ms rms) stays 8 dB under its median over the second before from here on (the strings die away in a third of a second): two frames allowed. In the 0.3 s before the orchestra `music.wav` stands at %.1f dBFS rms' % to_db(rms(M(t_b1 - 0.33, t_b1 - 0.03)) + 1e-12), True, 2 * FRAME)
            stp_ = film.moment((str(opt.get('step_breath')),), 'fall')
            if t_b1 - t_b0 > 6.0: fail('the strings let go %.1f s before the orchestra (%.3f s): that is not a breath. Is %.3f s the scene\'s own cue `%s`?' % (t_b1 - t_b0, t_b1, t_b0, opt.get('step_breath')))
            if stp_ is None or abs(stp_[0] - t_b0) > 2e-3: fail('the strings let go at %.3f s, which is not where the sheet has the scene\'s cue `%s` (%s)' % (t_b0, opt.get('step_breath'), '%.3f s' % stp_[0] if stp_ else 'not found'))
        # the fall cue, found again by the rule: the two-palm hit (a `shove` that carries `hit`); else his step, which may not lie after the fall's own wind begins
        hit = [e for e in ev if e['type'] == 'shove' and e.get('hit') and not e.get('memory')]; wind = sorted([q for q in sp if q['type'] == 'wind' and not q.get('memory')], key=lambda q: q['a']); t_wind = wind[0]['a'] if wind else None
        if hit and t_wind is not None and hit[0]['t'] > t_wind + 0.5: hit = []          # a blow after he is already falling is not the fall's cue
        kick = [e for e in ev if e['type'] == 'shove' and not e.get('hit') and not e.get('memory')]
        if hit: t_fall = hit[0]['t']; fall_what = 'the hit (`shove` with `hit`, scene `fall`)'
        else: t_fall = Fx.get('fall', t_wind); fall_what = 'HIS STEP BACK (%s; the first `wind` span begins at %s s)' % ({'step': 'the scene\'s own cue, as the cut found it', 'wind': 'the start of the first `wind` span', 'shove': 'A `shove` WITHOUT `hit`'}.get(Fx.get('fall_kind'), '?'), '%.4f' % t_wind if t_wind is not None else '-')
        if t_fall is not None and not TH:
            lowb = near(t_fall, 40, 250, 12.0, 0.5); row('E: the cut to the whole orchestra on %s: the basses\' band' % fall_what, t_fall, lowb, 'the 40 to 250 Hz level (the turns before it have no basses: -46 dB there) first stands 12 dB over its median in the quarter second before')
            fl_ = E.fine_flux(mono[int((t_fall - 0.5) * SR):int((t_fall + 3.0) * SR)]); po, ps_ = E.pulse_offset(fl_, 0.5, MC['recordings']['01']['measured']['bar'] / 16.0, 2.5, side=+1)
            row('E: the first note of the pulse after that cut (the note that begins the bar)', t_fall, t_fall + po, 'the phase of the 8-a-second pulse in the onset flux of the 2.5 s after the cue: the note nearest the cue', True, 1.5 * FRAME)
            if not hit:
                if t_wind is not None and t_fall > t_wind + 1.0 / FPS + 1e-4: fail('the whole orchestra comes in %.2f s AFTER the fall has begun (the fall cue %.3f s, the first `wind` span %.3f s): it is on another action than his step' % (t_fall - t_wind, t_fall, t_wind))
                if kick and abs(kick[0]['t'] - t_fall) < 0.03 and Fx.get('fall_kind') == 'shove': fail('the whole orchestra is on a `shove` that is not the two-palm hit (%.3f s) and nothing else in the sheet marks the fall: look at the film there' % kick[0]['t'])
        if Fx.get('hands') is not None:
            shh = [q for q in cues.get('shots', []) if q.get('name') in ('end_hands', 'end_twohands', 'end_two_hands')]; t_h = Fx['hands']; same = bool(shh) and abs(shh[0]['a'] - t_h) < 2e-3
            row('E: the whole orchestra gives way to the strings alone on THE TWO HANDS (%s): the basses let go' % ('the shot `%s` begins: read again from the sheet' % shh[0]['name'] if same else 'as the cut found it: `fixed.hands` in music_cues.json'), t_h, let_go(t_h, 40.0, 180.0, 6.0),
                'the 40 to 180 Hz level (20 ms rms) first stands 6 dB under its median over the second before. A release made on purpose (the outgoing sound dies away over 0.6 s), not an attack: two frames allowed', True, 2 * FRAME)
        if Fx.get('embrace'):
            mems = sorted([q for q in cues['scenes'] if q.get('memory')], key=lambda q: q['a']); H0, H1 = Fx['embrace']; same = bool(mems) and abs(mems[-1]['a'] - H0) < 2e-3 and abs(mems[-1]['b'] - H1) < 2e-3
            if not same: fail('the embrace in music_cues.json (%.3f to %.3f s) is not the sheet\'s last memory' % (H0, H1))
            row('E: November stops on the first frame of the last memory, the embrace (the scene `%s`, %.2f s long: read again from the sheet)' % (mems[-1]['name'] if mems else '?', H1 - H0), H0, let_go(H0, 2000.0, 7000.0, 8.0),
                'the 2 to 7 kHz level (20 ms rms; the tune that follows has next to nothing there) stays 8 dB under its median over the second before from here on (the strings die away in a third of a second): two frames allowed', True, 2 * FRAME)
            row('E: the whole orchestra comes back as he snaps out (the last frame of that memory)%s' % (' **6 dB down, rising over its first bar** (`--return soft`)' if opt.get('return') == 'soft' else ''), H1, near(H1, 2000, 7000, 12.0, 0.5), 'the 2 to 7 kHz level (the tune has next to nothing there; its own low note stands in the basses\' band) first stands 12 dB over its median in the quarter second before')
        if Fx.get('strings_from') is not None:
            t_sf = Fx['strings_from']; mm_ = sorted([q for q in cues['scenes'] if q.get('memory')], key=lambda q: q['a']); same = bool(mm_) and any(abs(q['a'] - t_sf) < 2e-3 for q in mm_)
            row('E: the strings alone come in OUT OF NOTHING on the first memory (`--after-hands nothing`; %s)' % ('a memory begins there: read again from the sheet' if same else 'as the cut found it'), t_sf, near(t_sf, 200, 1500, 12.0, 0.5), 'the 200 to 1500 Hz level first stands 12 dB over its median in the quarter second before. Between the orchestra\'s tail and this `music.wav` stands at %.1f dBFS rms' % to_db(rms(M(Fx['hands'] + 0.7, t_sf - 0.05)) + 1e-12))
        wh = span('white'); t_wh = wh[0]['a'] if wh else None; t_relc = Fx.get('release', t_wh)
        if t_relc is not None:
            t_l0 = max(t_relc - 3.7, (Fx['embrace'][1] if Fx.get('embrace') else (t_fall if t_fall is not None else t_relc - 3.7)) + 0.2); hw = (0.1, max(0.6, t_relc - t_l0 - 0.4))       # the held level: of the last part only (it may be shorter than 3.7 s)
            r, ref = E.fall_point(mono, t_l0, t_relc, hw, 3.0); r6, _ = E.fall_point(mono, t_l0, t_relc, hw, 6.0)
            wl = [q for q in sp if q['type'] == 'well' and q.get('gone') is not None]; t_whole = (wl[-1]['b'] - wl[-1]['gone']) if wl else None
            row('E: the last chord let go as %s' % ('the white scene begins (the start of the span `white`)%s' % (': the picture is white all over from %.3f s (the last `well` span\'s `gone`), %.2f s before: an overhang, on purpose' % (t_whole, t_relc - t_whole) if t_whole is not None and abs(t_relc - t_wh) < 1e-3 else '')),
                t_relc, r, 'the 150 Hz to 4 kHz level (20 ms rms) first falls 3 dB under its median over the two seconds before; 6 dB under at %s s. A RELEASE HAS NO ONE INSTANT: the bows stop over about 0.3 s round the cue (the measurer read -220 to +123 ms on the same audio), so this is a place, not a landing to the frame' % ('%.3f' % r6 if r6 else '-'), False)
            r20, _ = E.fall_point(mono, t_l0, t_relc, hw, 20.0); r40, _ = E.fall_point(mono, t_l0, t_relc, hw, 40.0); J['ring'] = dict(minus20=r20, minus40=r40)
    if 'H' in C:
        gh = first('grip', 'hands', kind='hands') or first('grip', 'hands'); tH = gh['t'] if gh else C['H'].get('touch'); foot, mid = pluck(tH)
        row('H: the statement of My Love Language on his palm coming to lie on her fingers, in the hall (%s) **(`--hands tune`: a version for an ear)**' % ('`grip` kind `hands`, scene `hands`: read again from the sheet' if gh else 'as the cut found it'), tH, mid, HOWP % ('%.4f' % foot if foot else '-', '%+.1f' % (1000 * (foot - tH)) if foot else '-'))
    if 'G' in C:
        g = C['G']; gm = g['memory']['film']; inm = [e for e in ev if e.get('memory') and e['type'] in ('pat', 'touch', 'hug', 'embrace') and gm[0] - 1e-6 <= e['t'] < gm[1]]; tg = inm[0]['t'] if inm else g['landings'][0]['cue']
        foot, mid = pluck(tg); row('G: the statement of My Love Language on %s' % ('his hand laid on her shoulder INSIDE the last memory (the cue `%s` that the sheet repeats in `%s`: read again from the sheet)' % (inm[0]['type'], inm[0].get('scene')) if inm else 'the instant the cut placed it at (the memory does not hold the touch as a cue)'),
                               tg, mid, HOWP % ('%.4f' % foot if foot else '-', '%+.1f' % (1000 * (foot - tg)) if foot else '-'), bool(g['landings'][0].get('to_the_frame')))
    W.append('\nNot to the frame, and not meant to be (where a phrase of the recording falls, for information):\n\n| | film s | against |\n|---|---|---|')
    def first_over(a, b, thr=-50.0):
        seg = np.abs(mus[int(a * SR):int(b * SR)]).max(axis=1); i = np.nonzero(seg > db(thr))[0]; return a + i[0] / SR if len(i) else None
    def last_over(a, b, thr=-50.0):
        seg = np.abs(mus[int(a * SR):int(b * SR)]).max(axis=1); i = np.nonzero(seg > db(thr))[0]; return a + i[-1] / SR if len(i) else None
    if 'A' in C:
        land = first('land', 'cell'); lo_ = last_over(*C['A']['film']); it_ = first('intake'); ins_ = sorted([q for q in sp if q['type'] in ('cell', 'corridor') and not q.get('memory')], key=lambda q: q['a'])
        W.append('| A: the solo\'s first sample over -50 dBFS / its last | %s / %.2f | %s; the lens is inside (the first `cell` or `corridor` span) from %s; the fly lands at %s. The solo\'s end is a fade of %.2f s on held notes (the E, and a C that is dying): there is no gap in its level there |' % (
            '%.2f' % first_over(*C['A']['film']) if first_over(*C['A']['film']) is not None else '-', lo_, ('the lens passes in between the blades of the intake from %.3f s for %.2f s (cue `intake`)' % (it_['t'], it_.get('dur') or 0)) if it_ else 'no `intake` cue in this sheet', '%.2f' % ins_[0]['a'] if ins_ else '-', '%.3f' % land['t'] if land else '-', C['A']['fades']['out_s']))
    if 'B' in C and span('corridor', 'block'):
        a0_ = C['B']['film'][0] - 0.5; v_, on_ = E.attack_near(mono[int(a0_ * SR):int((C['B']['film'][0] + 1.0) * SR)], 0.5 + 0.06, 80.0, 5000.0)
        W.append('| B: its first chord (A minor) is struck | %.3f | the picture cuts to the corridor at %.3f (%+.0f ms: where the recording\'s own proportions put it, 12.4 s before the statement) |' % (a0_ + on_, span('corridor', 'block')[0]['a'], 1000 * (a0_ + on_ - span('corridor', 'block')[0]['a'])))
        W.append('| B: its last sample over -50 dBFS | %.2f | the cut to the hall at %.3f (the end of the corridor span) |' % (last_over(*C['B']['film']), span('corridor', 'block')[-1]['b']))
    if 'D' in C:
        kb = first('keyblow', 'g11') or first('keyblow'); fo = first_over(*C['D']['film'], thr=-45.0); pan = [q for q in cues['scenes'] if q['name'] == 'ch_pL']; g11f = [q for q in cues['scenes'] if q['name'] == 'g11f']
        W.append('| D: the solo\'s first sample over -45 dBFS | %.2f | the blow on the key that shuts the files at %.3f%s |' % (fo, kb['t'], '; the lean back (`g11f`) from %.3f' % g11f[0]['a'] if g11f else ''))
        if pan:
            tp_ = pan[0]['a']; i0_ = int((tp_ - 1.0) * SR); eF = E.env_db(mono[i0_:int((tp_ + 1.5) * SR)], 2740.0, 2860.0, 0.01); eE = E.env_db(mono[i0_:int((tp_ + 1.5) * SR)], 2600.0, 2720.0, 0.01); k_ = np.nonzero((eF - eE)[int(0.5 * SR):] > 0)[0]
            tF = (tp_ - 0.5 + k_[0] / SR) if len(k_) else None
            W.append('| D: its long phrase: the solo\'s line is F (the level of 2.74 to 2.86 kHz first over that of 2.60 to 2.72 kHz, 10 ms rms) | %s | the cut to the three panels at %.3f: %s. A slide of a bowed harmonic, not an attack (round 1 laid the place BEFORE the note on the cut: the F came 0.10 to 0.21 s late) |' % ('%.3f' % tF if tF else 'not found', tp_, '%+.0f ms' % (1000 * (tF - tp_)) if tF else '-'))
            J['panels'] = dict(cut=tp_, f_from=tF)
        tm = [e for e in ev if e['type'] == 'board' and e.get('text') == 'TIME']; W.append('| D: its last sample over -50 dBFS | %.2f | TIME on the board at %s: %.1f s of nothing between |' % (last_over(*C['D']['film']), '%.3f' % tm[0]['t'] if tm else '-', (tm[0]['t'] - last_over(*C['D']['film'])) if tm else float('nan')))
    if 'E' in C:
        hs = span('hush', 'ch_time'); W.append('| E: %s, first sample over -50 dBFS | %.2f | the hush from %.3f to %.3f |' % ('the solo\'s note in the hush' if opt.get('hush') != 'empty' else 'THE HUSH IS LEFT EMPTY (`--hush empty`): the strings', first_over(C['E']['film'][0], C['E']['film'][0] + 3), hs[-1]['a'], hs[-1]['b']))
        l = [q for q in C['E']['landings'] if 'comes to rest' in q['what']]; wds = [q for q in cues.get('picture', []) if q.get('scene') == 'fall' and str(q.get('what', '')).startswith('the words come up')]
        if l: W.append('| E: the harmony comes to rest on its last chord, E, which is then reiterated to the end (the plan\'s arithmetic) | %.2f | the last memory ends at %.3f; the words come up in his visor at %s; the picture begins to go white at %.3f |' % (l[0]['music'], max([q['b'] for q in cues['scenes'] if q['name'].startswith('mem_')] or [float('nan')]), ', '.join('%.2f' % q['t'] for q in wds) or '-', (span('well')[-1]['b'] - span('well')[-1].get('out', 0)) if span('well') else float('nan')))
        if J.get('ring'): W.append('| E: the ring of the last chord is 20 dB down / 40 dB down; its last sample that is not zero | %.2f / %.2f; %.3f | the closing card comes up at %s. The ring\'s last 0.7 s are a fade to nothing from about -70 dBFS (round 1 cut it in one sample at -63 dBFS) |' % (J['ring']['minus20'] or float('nan'), J['ring']['minus40'] or float('nan'), C['E']['film'][1], '%.3f' % first('tone', None, kind='resolve')['t'] if first('tone', None, kind='resolve') else '-'))
    if 'F' in C:
        fo = first_over(*C['F']['film'], thr=-40.0); eo = last_over(C['E']['film'][0], C['E']['film'][1], -60.0) if 'E' in C else None
        W.append('| F: the cadence\'s first chord (A minor) | %.2f | the white began at %.3f; November\'s ring fell under -60 dBFS at %s and is zero from %s: %.2f s of digital silence between the two recordings. Placed: %s |' % (fo, span('white')[0]['a'], '%.2f' % eo if eo else '-', '%.2f' % C['E']['film'][1] if 'E' in C else '-', (C['F']['film'][0] - C['E']['film'][1]) if 'E' in C else float('nan'), C['F'].get('placed', '-')))
        tF_ = C['F']['landings'][0]['music']; t0F = C['F']['film'][0]; rl = lambda a_, b_: ('%.1f dBFS rms' % to_db(rms(M(a_, b_)))) if (b_ - a_ > 0.001 and rms(M(a_, b_)) > 1e-9) else 'nothing'
        W.append('| F: how it comes in | %.4f | the cue\'s first sample is %.1f ms before the instant the chord stands 6 dB over the ring of the chord before it (%.4f s), and 8 ms before the chord begins to be struck (above 600 Hz, where that ring has next to nothing). Round 2 began 60 ms before, on a fade of 50: the old chord\'s ring swelled for a twentieth of a second before the cadence. `music.wav` in the 100 ms before the cue: %s; in the cue\'s first 5 ms (its fade): %s; in the 30 ms from the chord: %s |' % (
            t0F, 1000 * (tF_ - t0F), tF_, rl(t0F - 0.1, t0F), rl(t0F, t0F + 0.005), rl(tF_, tF_ + 0.03)))
        ya = near(C['F']['landings'][1]['music'], 80, 5000, 6.0); lo_f = last_over(C['F']['film'][0], min(Dur, C['F']['film'][1]), -60.0); W.append('| F: its last note (E) is struck | %s | its ring is under -60 dBFS at %.2f; the film ends at %.3f: %.1f s with nothing to hear at the end |' % ('%.2f' % ya if ya else 'not found', lo_f, Dur, Dur - lo_f))
        if Dur - lo_f > 6.0:
            if opt.get('card_on') and C['F'].get('placed_by') == 'cue': W.append('| **F: THE PRICE OF THIS PLACEMENT** (`--card-on %s`) | | the cadence is over %.1f s before the film is: whatever the card shows after it stands in silence. Chosen with the switch, so not a failure here; without the switch more than 6 s of nothing at the film\'s end fails the check |' % (opt.get('card_on'), Dur - lo_f))
            else: fail('the film ends on %.1f s with nothing to hear after the cadence' % (Dur - lo_f))
    J['landings'] = Ld; W.append('')
    if 'A' in C:
        a_end = C['A']['film'][1]; mkA = [(C['A'].get('flight_end', a_end), 'lens inside', D.RED)] + ([(first('intake')['t'], 'intake', D.CYAN)] if first('intake') else [])
        Z.zoom(mus[:int(min(Dur, a_end + 3.0) * SR)], 0.0, 0.0, min(Dur, a_end + 2.0), os.path.join(CK, 'opening.png'), mkA, 'music.wav (%s): cue A, the solo over the opening flight: laid so that it is gone as the lens goes inside (%.2f s)' % (NAME, C['A'].get('flight_end', a_end)))
        W.append('Cue A, the solo over the flight, drawn whole (it is gone as the lens goes inside):\n\n![the opening](%sopening.png)\n' % PIC)
    # ---- 4 joins
    def TH_JOINS():
        # (round 4) NO JOIN, NO STRETCH: cue E is the recording itself. Proof on the audio: every second of cue E in music.wav against the second of the decoded recording that the
        # plan says is there: their correlation at no lag (1.000 = the same waveform but for level), and the lag at which they correlate best (0 samples = not stretched, not moved)
        x01_ = decode([os.path.join(a.folder, f) for f in sorted(os.listdir(a.folder)) if f.startswith('01 ')][0]); seg = C['E']['segments'][-1]; r0, f0_ = seg['rec'][0], seg['film'][0]; f1_ = seg['film'][1]
        dk = [(d_['frm'] - 0.3, d_['to'] + 0.3) for d_ in C['E'].get('ducks', []) if d_.get('frm') is not None]; rows = []; i_r0 = C['E']['through']['rec_sample_of_its_first_sample'] + C['E']['through']['samples_before_the_entry']; i_f0 = C['E']['samples'][0] + C['E']['through']['samples_before_the_entry']; dk += [(d_['at'] - 0.3, d_['at'] + 1.2) for d_ in C['E'].get('ducks', []) if d_.get('at') is not None]
        for k in range(int(f1_ - f0_ - 3.0)):                                 # (not the fade's last 3 s: its gain falls by more than half inside one second there, and what is left is under -55 dBFS)
            a_ = mus[i_f0 + k * SR:i_f0 + (k + 1) * SR].mean(axis=1).astype(np.float64); b_ = x01_[i_r0 + k * SR - 64:i_r0 + (k + 1) * SR + 64].mean(axis=1).astype(np.float64)
            if np.sqrt(np.mean(a_ ** 2)) < 1e-3: continue                                # (the last seconds of the fade, under -60 dBFS: 24-bit rounding is a part of what is left)
            cc = np.correlate(b_, a_, 'valid'); lag = int(np.argmax(cc)) - 64; b0_ = b_[64:64 + SR]; r_ = float(np.mean([np.dot(u_, v_) / (np.linalg.norm(u_) * np.linalg.norm(v_) + 1e-20) for u_, v_ in zip(np.split(a_, 20), np.split(b0_, 20))]))      # (in twentieths of a second, so that a slow ride of level or the fade does not count against it)
            rows.append((f0_ + k, r_, lag, any(u_ < f0_ + k + 1 and f0_ + k < v_ for u_, v_ in dk)))
        free = [q for q in rows if not q[3]]; duck = [q for q in rows if q[3]]; worst = min(free, key=lambda q: q[1]) if free else None; lags = sorted({q[2] for q in rows})
        W.append('## 4. The joins: THERE ARE NONE (round 4)\n')
        W.append('The owner, on the cut `r2m_d`: "The sound clip cuts, and the sound clip shouldn\'t cut." Round 3 laid cue E from seven pieces of November (joins at bar lines, a stretch of 1.3 %%, a hard change to My Love Language for the embrace and back). In this cut **no cue has a join and none is stretched**: A, B, C, D and E are each ONE piece of a recording, and E runs from the recording\'s %s to its %s as recorded.\n' % (PC.mmss(C['E']['segments'][0]['rec'][0], 2), PC.mmss(seg['rec'][1], 2)))
        W.append('Proof on the audio: each of the %d seconds of cue E from the strings\' entry (%.2f s) to 3 s before its end (where the fade has all but closed), taken from `music.wav`, against the second of the decoded recording that the plan says is there (both channels added).\n\n| | seconds | correlation at no lag (the mean over its twenty 50 ms pieces, so that a slow ride of its level does not count): least / median | the lag at which they correlate best, samples |\n|---|---|---|---|' % (len(rows), f0_))
        if free: W.append('| where the music is not ducked | %d | %.5f (at %.0f s) / %.5f | %s |' % (len(free), worst[1], worst[0], float(np.median([q[1] for q in free])), ', '.join('%+d' % v_ for v_ in sorted({q[2] for q in free}))))
        if duck: W.append('| under the loudspeaker and the blows (the music is held down in a band there, so the waveform is not the recording\'s to the sample) | %d | %.5f / %.5f | %s |' % (len(duck), min(q[1] for q in duck), float(np.median([q[1] for q in duck])), ', '.join('%+d' % v_ for v_ in sorted({q[2] for q in duck}))))
        W.append('')
        if not free or worst[1] < 0.999: fail('cue E is not the recording played through: a second of it correlates %.4f with the recording there (%.0f s)' % (worst[1] if worst else 0.0, worst[0] if worst else 0.0))
        if lags != [0]: fail('cue E is not the recording played through: it lies %s samples from where the plan says' % ', '.join('%+d' % v_ for v_ in lags))
        for c_ in MC['cues']:
            if c_.get('joins') or c_.get('stretch') or (len(c_['segments']) > 1 and c_['id'] != 'E'): fail('cue %s has a join or a stretch in it' % c_['id'])
            if c_['id'] == 'E' and abs(c_['segments'][0]['rec'][1] - c_['segments'][1]['rec'][0]) > 1e-3: fail('cue E: its two pieces are not one run of the recording')
        hs_ = span('hush', 'ch_time'); td_ = hs_[-1]['b']; Z.zoom(mus[int((td_ - 6) * SR):int((td_ + 3) * SR)], td_ - 6, td_ - 5.2, td_ + 2.0, os.path.join(CK, 'entry.png'), [(td_, 'eyes open', D.RED)], 'music.wav (%s): the hush and the strings\' entry (%.3f s): the recording runs on' % (NAME, td_))
        a_, b_ = max(0.0, Fx['fade_out'][0] - 40.0), Dur; mk = [(t_, n_, D.RED) for t_, n_ in ((Fx.get('fall'), 'his step'), (Fx.get('white_span'), 'white'), (Fx['fade_out'][0], 'fade begins')) if t_ is not None and a_ < t_ < b_]
        Z.zoom(mus[int(a_ * SR):int(b_ * SR)], a_, a_, b_, os.path.join(CK, 'ending.png'), mk, 'music.wav (%s): THE ENDING PLAYED THROUGH: one recording to the end of the film, faded over the card' % NAME)
        W.append('The entry, and the ending whole:\n\n![the entry](%sentry.png)\n\n![the ending](%sending.png)\n' % (PIC, PIC))
        J['through'] = dict(seconds=len(rows), least=(worst[1] if worst else None), lags=lags)
    def TH_RULES():
        # (round 4) the owner's two rules, measured on music.wav
        W.append('\n**The owner\'s rules (ninth and tenth blocks), measured on `music.wav`.**\n')
        seq = sorted([(q_[0], min(q_[1], Dur), c_['id'], c_['recording']) for c_ in MC['cues'] for q_ in c_['sounding']]); eE = C['E']['film']
        W.append('| where music stops and the next begins | the recordings | nothing between (the plan), s | `music.wav` under -70 dBFS there for, s | its largest sample in that stretch |\n|---|---|---|---|---|')
        for p_, q_ in zip(seq[:-1], seq[1:]):
            g_ = np.abs(mus[int(round(p_[1] * SR)):int(round(q_[0] * SR))]).max(axis=1) if q_[0] > p_[1] else np.zeros(0); quiet = float(np.sum(g_ < PC.db(-70.0)) / SR) if len(g_) else 0.0
            W.append('| %s stops %.2f, %s begins %.2f | %s -> %s | %.2f | %.2f | %s |' % (p_[2], p_[1], q_[2], q_[0], p_[3], q_[3], q_[0] - p_[1], quiet, ('%.1f dBFS' % to_db(float(g_.max()))) if len(g_) and g_.max() > 0 else 'digital silence'))
            if quiet < 1.0: fail('RULE 2: %s runs into %s with only %.2f s of nothing between them (a second or more is the rule)' % (p_[2], q_[2], quiet))
        after = [q_ for q_ in seq if q_[0] > eE[0] + 1e-3]
        if after: fail('RULE 1: after the ending\'s music has begun (%.2f s) another stretch of music begins (%s at %.2f s)' % (eE[0], after[0][2], after[0][0]))
        if eE[1] < Dur - 1.0: fail('RULE 1: the ending\'s music stops at %.2f s, %.1f s before the film does' % (eE[1], Dur - eE[1]))
        lastn = np.nonzero(np.abs(mus).max(axis=1) > PC.db(-60.0))[0]; t_last = lastn[-1] / SR if len(lastn) else 0.0
        steps = [20.0 * math.log10((rms(M(t_ + 0.5, t_ + 1.0)) + 1e-9) / (rms(M(t_, t_ + 0.5)) + 1e-9)) for t_ in np.arange(eE[0] + 6.0, Fx['fade_out'][1] - 3.0, 0.5)]
        W.append('\nRule 1 (the ending stays with one recording): after cue E begins (%.2f s) no other cue begins; E is one run of November to %.2f s (the film is %.2f s). Its last sample over -60 dBFS is at %.2f s. From half a second to the next its level never falls by more than %.1f dB before the fade is nearly done (a stop or a change of recording would show as a fall of 20 dB or more).\n' % (eE[0], eE[1], Dur, t_last, -min(steps)))
        if min(steps) < -20.0: fail('RULE 1: cue E drops %.1f dB within a second somewhere before its fade ends: it does not play through' % -min(steps))
        if not MO: W.append('The build\'s effects in the white stand at %.1f dBFS rms from 0.1 s after it begins: what is heard there is November, going on.\n' % to_db(rms(Ef(span('white')[0]['a'] + 0.1, min(Dur, span('white')[0]['a'] + 15))) + 1e-12))
    if not TH: W.append('## 4. The joins\n')
    if not TH: W.append('November is nine turns of one 18-bar harmony at 60 beats a minute (a bar is %.4f s). Each turn has three phrases, each beginning on A minor and ending on a chord that leads to it (bars 1 to 6: Am, E over B, E, F minor, C, E7; bars 7 to 10: Am, F, C, a diminished chord on G sharp; bars 11 to 18: Am, F minor, C, E7, F, D minor, E, E). The cut joins whole phrases at bar lines; so after every join the harmony goes where the piece itself goes from that chord (E or E7 to A minor), and the tempo is the recording\'s own on both sides.' % MC['recordings']['01']['measured']['bar'])
    if not TH: W.append('A join is a %d ms equal-power cross-fade centred 30 ms before the note that begins the bar, in the outgoing audio and in the incoming audio alike. Where that note is, is read from the pulse (eight notes a second): of the 2.5 s BEFORE the cut in the outgoing audio, of the 2.5 s AFTER it in the incoming. So one pulse runs across the join. (The last column measures that on the finished audio, by the same kind of reading; it is a check of the arithmetic and of the stretch, not a second method.)\n' % round(1000 * 0.030))
    if not TH: W.append('What the piece does BY ITSELF from the second half of one bar to the first half of the next, over the 53 bar lines of its first three turns (5th to 95th percentile; `lab/v11/music/work/nov_natural.py`): the spectra correlate 0.35 to 0.92; the loudness steps by -2.2 to +2.2 LU; the octave that moves most moves 1.7 to 7.2 dB. A join inside those bounds changes the sound no more than an uncut bar line does.\n')
    if TH: TH_JOINS()
    if 'E' in C and not TH:
        W.append('| join | film s | recording: out at -> in at (s) | chord before -> after (the three strongest pitch classes of the last bar and of the first) | level, 1 s before -> 1 s after (LUFS) | step | the octave that moves most (110 Hz to 7 kHz) | spectra, half bar before against half bar after: r | the pulse (8 a second): where its notes fall after the join against where the notes before it would have fallen | picture |\n|---|---|---|---|---|---|---|---|---|---|')
        bar_f = MC['recordings']['01']['measured']['bar']; st_pct = [s for s in C['E']['stretch'] if 'build' in s['what']][0]['percent']; flux = E.fine_flux(mono[int((C['E']['film'][0]) * SR):int(C['E']['film'][1] * SR)]); f0 = C['E']['film'][0]; Jn = []
        for k, j in enumerate(C['E']['joins']):
            t = j['film']; fall = bool(j.get('the_fall')); purp = j.get('on_purpose'); bst = bar_f * (1 + st_pct / 100.0)
            bb = 16.0 * j['note_before'] if j.get('note_before') else bst; ba = 16.0 * j['note_after'] if j.get('note_after') else (bar_f if fall else bst)       # a bar before the join and a bar after it, as laid (each side has its own stretch)
            before = M(t - bb, t - 0.02); after = M(t + 0.02, t + ba); hb = M(t - bb / 2, t - 0.02); ha = M(t + 0.02, t + ba / 2)
            cb, _ = top_classes(before, 3, 65, 2100, 13.2); ca, _ = top_classes(after, 3, 65, 2100, 13.2); Lb, La = lev(M(t - 1.0, t - 0.02)), lev(M(t + 0.02, t + 1.0)); ob, oa = np.array(octs(hb, (110, 220, 440, 880, 1760, 3520))), np.array(octs(ha, (110, 220, 440, 880, 1760, 3520)))
            if fall: ob, oa = ob[1:], oa[1:]
            om = float(np.max(np.abs(oa - ob))); r = spec_r(hb, ha); sp_p = bb / 16.0
            pb, sb = E.pulse_offset(flux, (t - f0), sp_p, 2.5, side=-1); pa, sa = E.pulse_offset(flux, (t - f0), ba / 16.0, 2.5, side=+1)
            # the notes of the 2.5 s before the join, carried on, against the notes of the 2.5 s after it: both as distances from the join
            dph = ((pa - pb + sp_p / 2) % sp_p) - sp_p / 2
            png = os.path.join(CK, 'join%d.png' % (k + 1)); Z.zoom(mus[int((t - 2.0) * SR):int((t + 2.0) * SR)], t - 2.0, t - 1.3, t + 1.3, png, [(t, 'join', D.RED)], 'music.wav (%s): join %d, %s -> %s, at %.3f s%s' % (NAME, k + 1, j['frm'], j['to'], t, ' (THE FALL)' if fall else (' (%s: on purpose)' % purp.upper() if purp else '')))
            W.append('| %d: %s -> %s%s | %.3f | %.3f -> %.3f | %s -> %s | %.1f -> %.1f | %+.1f LU | %.1f dB%s | %.2f | %s | [join%d.png](%sjoin%d.png) |' % (k + 1, j['frm'], j['to'], ' **(the fall)**' if fall else (' **(%s: a change made on purpose)**' % purp if purp else ''), t, j['rec_out'], j['rec_in'], cb, ca, Lb, La, La - Lb, om, ' (above 220 Hz: under it the basses arrive, as they are meant to)' if fall else (' (the basses go, as they are meant to)' if purp else ''), r,
                     ('%+.0f ms (a note of the pulse is %.0f ms long; strength of the pulse before / after: %.2f / %.2f)' % (1000 * dph, 1000 * sp_p, sb, sa)) + ('. **Round 3:** the level no longer steps on this join (it is reached over the %.1f s after it)%s' % (j['level_eases_over_s'], '; in the recording the band above 3.5 kHz is %+.1f dB across it, more than any octave steps at 95 in 100 of the piece\'s own bar lines (7.2 dB): %.1f dB of that are held back at the join and given over the same %.1f s' % (j['brightness_step_db'], j['brightness_held_back_db'], j['level_eases_over_s']) if j.get('brightness_held_back_db', 0) > 0.25 else ('; above 3.5 kHz the recording steps %+.1f dB across it: nothing held back' % j['brightness_step_db'] if j.get('brightness_step_db') is not None else '')) if j.get('level_eases_over_s') else '') + ((' **The first note after it against the last note before it** (120 ms each, measured here on `music.wav`): %+.1f dB. In the recording, cut so and untouched: %+.1f dB; at the bar line where the incoming phrase begins, uncut: %+.1f dB; at 90 in 100 of the piece\'s own bar lines: -1.8 to +3.3 dB.%s' % (
                         to_db(rms(M(t + 0.030, t + 0.150))) - to_db(rms(M(t + 0.030 - bb / 16.0, t + 0.150 - bb / 16.0))), j['note_step_as_cut_db'], j['note_step_of_the_piece_there_db'],
                         (' The outgoing phrase\'s last two bars are eased by %+.1f dB to meet it (its last note then stands where the note before the incoming\'s first stands in the recording)' % -j['phrase_end_eased_db']) if abs(j.get('phrase_end_eased_db') or 0) > 0.2 else ' Nothing eased')) if j.get('note_step_as_cut_db') is not None else '') + ('. The turn before is stretched %.2f %% and the last part is not: a note goes from %.1f to %.1f ms here' % (st_pct, 1000 * bst / 16.0, 1000 * ba / 16.0) if fall else ''), k + 1, PIC, k + 1))
            Jn.append(dict(k=k + 1, t=t, frm=j['frm'], to=j['to'], level_before=Lb, level_after=La, octave_step=om, r=r, pulse_shift_ms=(1000 * dph if dph is not None else None), fall=fall))
            if not fall and not purp and (abs(La - Lb) > 3.0 or r < 0.25 or om > 10.0): fail('join %d is outside what the piece does by itself' % (k + 1))
            if abs(dph) > 0.030: fail('join %d: the pulse is broken by %.0f ms' % (k + 1, 1000 * dph))
        J['joins'] = Jn; W.append('')
        for k in range(len(C['E']['joins'])): W.append('![join %d](%sjoin%d.png)\n' % (k + 1, PIC, k + 1))
        W.append('How the planner weighed the edits it could have made (1.00 = inside what the piece does by itself in every respect; `edits_weighed` in `music_cues.json` has all of them):\n\n| edit | spectra r | loudness step | largest octave step | pulsing depth | cost |\n|---|---|---|---|---|---|')
        used = {(j['frm'], j['to']) for j in C['E']['joins']}
        for e_ in C['E'].get('edits_weighed', [])[:12]: W.append('| %s -> %s%s | %.2f | %+.1f LU | %.1f dB | %+.1f dB | %.2f |' % (e_['frm'], e_['to'], ' **(used)**' if (e_['frm'], e_['to']) in used else '', e_['spectrum_r'], e_['loudness_step_lu'], e_['largest_octave_step_db'], e_['pulsing_change_db'], e_['cost']))
        W.append('')
        # the entry and the end: not joins (the recording runs on), drawn all the same
        hs = span('hush', 'ch_time'); t_dec = hs[-1]['b']; Z.zoom(mus[int((t_dec - 6) * SR):int((t_dec + 3) * SR)], t_dec - 6, t_dec - 5.2, t_dec + 2.0, os.path.join(CK, 'entry.png'), [(hs[-1]['a'], 'hush', D.CYAN), (t_dec, 'eyes open', D.RED)], 'music.wav (' + NAME + '): the solo\'s last notes in the hush, the strings on its eyes opening (%.3f s). The recording runs on here: no join' % t_dec)
        t_wh = span('white')[0]['a']; marks = [(t_wh, 'white', D.RED)]
        if 'F' in C: marks.append((C['F']['landings'][0]['music'], 'A minor', D.CYAN))
        Z.zoom(mus[int((t_wh - 6) * SR):int(min(Dur, t_wh + 6) * SR)], t_wh - 6, t_wh - 5.0, min(Dur, t_wh + 5.0), os.path.join(CK, 'end.png'), marks, 'music.wav: the last chord, let go on the white (%.3f s), its ring, nothing, the card\'s cadence' % t_wh)
        W.append('The two places where the recording simply runs on, drawn the same way:\n\n![the entry](%sentry.png)\n\n![the end](%send.png)\n' % (PIC, PIC))
        if C['E'].get('ending') == 'new':
            # the ending as it is being re-made: the whole of it on one picture, and its two new places large
            mk = ([(Fx['breath'][0], 'strings let go', D.CYAN)] if Fx.get('breath') else []) + [(Fx['fall'], 'his step', D.RED)] + ([(Fx['hands'], 'two hands', D.RED)] if Fx.get('hands') is not None else []) + ([(Fx['strings_from'], 'first memory', D.CYAN)] if Fx.get('strings_from') is not None else []) + ([(Fx['embrace'][0], 'embrace', D.RED), (Fx['embrace'][1], 'snaps out', D.RED)] if Fx.get('embrace') else []) + [(Fx['release'], 'white', D.RED)]
            if 'G' in C: mk.append((C['G']['landings'][0]['cue'], 'his hand', D.CYAN))
            a_, b_ = Fx['fall'] - 5.0, min(Dur, Fx['release'] + 4.0); Z.zoom(mus[int((a_ - 1) * SR):int(min(Dur, b_ + 1) * SR)], a_ - 1, a_, b_, os.path.join(CK, 'ending.png'), mk, 'music.wav (%s): THE NEW ENDING. His step (the whole orchestra), the two hands (the strings alone), the embrace (November silent, the tune as it was), he snaps out (the last bars), the white' % NAME)
            W.append('**The ending as it is being re-made**, whole, and its two new places:\n\n![the ending](%sending.png)\n' % PIC)
            if Fx.get('hands') is not None:
                t_ = Fx['hands']; Z.zoom(mus[int((t_ - 2.0) * SR):int((t_ + 2.5) * SR)], t_ - 2.0, t_ - 1.3, t_ + 1.8, os.path.join(CK, 'hands.png'), [(t_, 'two hands', D.RED)], 'music.wav (%s): the whole orchestra gives way to the strings alone on the two hands (%.3f s): its tail dies away over 0.6 s' % (NAME, t_)); W.append('![the two hands](%shands.png)\n' % PIC)
            if Fx.get('embrace'):
                t_, u_ = Fx['embrace']; Z.zoom(mus[int((t_ - 2.0) * SR):int((u_ + 2.0) * SR)], t_ - 2.0, t_ - 1.2, u_ + 1.4, os.path.join(CK, 'embrace.png'), [m_ for m_ in mk if t_ - 1.0 < m_[0] < u_ + 1.0], 'music.wav (%s): the last memory. November stops on its first frame; My Love Language as it was in the corridor, its statement on his hand; the orchestra back on its last frame' % NAME); W.append('![the embrace](%sembrace.png)\n' % PIC)
        # ---- 5 stretch
        W.append('## 5. Time stretching: where, how much, and that the pitch did not move\n')
        b0, b1 = [s for s in C['E']['stretch'] if 'build' in s['what']][0]['film']; S_s, FB_s = logspec(M(b0, b1).mean(axis=1)); tun_s = tuning_of(S_s)
        x01 = decode([os.path.join(a.folder, f) for f in sorted(os.listdir(a.folder)) if f.startswith('01 ')][0]); S_o, FB_o = logspec(x01[int(36.3 * SR):int(144.4 * SR)].mean(axis=1)); tun_o = tuning_of(S_o)
        def per(FB_, lag):
            o = onset_env(FB_).astype(np.float64); o = o - o.mean(); ac = np.correlate(o, o, 'full')[len(o) - 1:]; ac /= ac[0]; i = int(round(lag * 100)); j = i - 6 + int(np.argmax(ac[i - 6:i + 7])); y0_, y1_, y2_ = ac[j - 1], ac[j], ac[j + 1]; d = 0.5 * (y0_ - y2_) / (y0_ - 2 * y1_ + y2_ + 1e-12); return (j + d) / 100.0, float(ac[j])
        po, ro = per(FB_o, 2.0); ps, rs = per(FB_s, 2.0 * (1 + st_pct / 100.0)); sinfo = [s for s in C['E']['stretch'] if 'build' in s['what']][0]
        others = [q for q in C['E']['stretch'] if q.get('film') and 'build' not in q['what']]; pul = [q for q in C['E']['stretch'] if 'pulsing' in q['what']][0]['percent']; hold = [q for q in C['E']['stretch'] if 'seconds' in q][0]['seconds']
        W.append('**The build, %.3f to %.3f s (from "I\'ve decided" to the fall cue), is stretched by %+.2f %%**, so that the strings\' entry and the cut to the whole orchestra both fall on their cues with whole bars between them.%s The bars before the last chord: %+.2f %%. The last chord is reiterated for %+.3f s more or less than it was played (whole notes of its pulse left out or played twice). Nothing else is stretched; nowhere is the pitch changed.\n' % (
            b0, b1, sinfo['percent'], (' ' + ' '.join('%s%s (%.3f to %.3f s): %+.2f %%, %d places where a frame was not taken where the last ran on.' % (q['what'][0].upper(), q['what'][1:], q['film'][0], q['film'][1], q['percent'], q.get('splices', 0)) for q in others)) if others else '', pul, hold))
        W.append('| | the recording (turns 1 to 3, 36.3 to 144.4 s) | the stretched build in `music.wav` |\n|---|---|---|')
        W.append('| tuning (where the partials lie inside a semitone, cents from A 440) | %+.1f | %+.1f |' % (tun_o, tun_s))
        W.append('| the bar (the autocorrelation peak of the onset envelope near 2 s) | %.3f s (r %.2f) | %.3f s (r %.2f): %+.2f %% |' % (po, ro, ps, rs, 100 * (ps / po - 1)))
        W.append('| how it was done | | %s. %d places where a frame was not taken where the last one ran on (one every %.2f s), the largest step %.1f ms; no frame further than %.1f ms from its place |' % (sinfo['method'], sinfo['splices'], (b1 - b0) / max(1, sinfo['splices']), sinfo['max_step_ms'], sinfo['max_err_ms']))
        if sinfo.get('end_err_ms') is not None:
            W.append('| **where it ends (round 3)** | | The stretcher\'s last two frames run on from the one before them, so the stretch ends as one unbroken piece of the recording (its last %.0f ms are the recording to the bit) and what follows is taken from the sample after ITS end, not from the planned cut: no waveform is butted against another. Its end lies %+.2f ms from the planned cut (the stretch was aimed %d time(s) until it did; no step is forced). How like a continuation its own steps are (the correlation of the two waveforms, 1 = the same): median %s, least %s |' % (
                (sinfo.get('exact_ms') or [0, 0])[1], sinfo['end_err_ms'], sinfo.get('tries', 1), *(('%.2f' % v_ for v_ in sinfo['steps_ncc']) if sinfo.get('steps_ncc') else ('-', '-'))))
            for q in others:
                if q.get('end_err_ms') is not None: W.append('| | | %s%s: its end %+.2f ms from the planned cut, %d time(s) aimed, %d steps |' % (q['what'][0].upper(), q['what'][1:], q['end_err_ms'], q.get('tries', 1), q.get('splices', 0)))
        def spikes(xx):
            # a click is a few samples of energy at all frequencies: the 6 to 14 kHz band in 2.5 ms steps, each second's largest step against that second's median
            sos = ssig.butter(4, [6000, 14000], 'bandpass', fs=SR, output='sos'); y_ = ssig.sosfiltfilt(sos, xx.mean(axis=1).astype(np.float64)); hh = 120; nb_ = len(y_) // hh; e_ = (y_[:nb_ * hh] ** 2).reshape(nb_, hh).mean(axis=1)
            ns = nb_ // 400; e2 = e_[:ns * 400].reshape(ns, 400); return 10 * np.log10(e2.max(axis=1) / (np.median(e2, axis=1) + 1e-20))
        sk_o = spikes(x01[int(36.3 * SR):int(144.4 * SR)]); sk_s = spikes(M(b0, b1))
        W.append('| clicks: in each second, the loudest 2.5 ms of the 6 to 14 kHz band over that second\'s median, dB: median / 99th percentile / largest of all seconds | %.1f / %.1f / %.1f | %.1f / %.1f / %.1f |' % (np.median(sk_o), np.percentile(sk_o, 99), sk_o.max(), np.median(sk_s), np.percentile(sk_s, 99), sk_s.max()))
        if sk_s.max() > sk_o.max() + 6.0: fail('something like a click in the stretched build (%.1f dB against the recording\'s largest %.1f)' % (sk_s.max(), sk_o.max()))
        for q in others:
            if q['film'][1] - q['film'][0] < 2.0: continue
            sk_q = spikes(M(q['film'][0], q['film'][1])); ref_q = spikes(x01[int(300.0 * SR):int(356.0 * SR)]) if 'orchestra' in q['what'] else sk_o
            W.append('| clicks, the same measure, in %s (%.2f to %.2f s) | the recording there: %.1f / %.1f / %.1f | %.1f / %.1f / %.1f |' % (q['what'], q['film'][0], q['film'][1], np.median(ref_q), np.percentile(ref_q, 99), ref_q.max(), np.median(sk_q), np.percentile(sk_q, 99), sk_q.max()))
            if sk_q.max() > ref_q.max() + 6.0: fail('something like a click in %s (%.1f dB against the recording\'s largest %.1f)' % (q['what'], sk_q.max(), ref_q.max()))
            if abs(q['percent']) > 3.5: fail('%s is stretched by %.2f %%' % (q['what'], q['percent']))
        if abs(tun_s - tun_o) > 3.0: fail('the stretch moved the pitch (%.1f cents)' % (tun_s - tun_o))
        if abs(sinfo['percent']) > 3.5: fail('stretch of %.2f %%' % sinfo['percent'])
        J['stretch'] = dict(percent=sinfo['percent'], tuning=[tun_o, tun_s], bar=[po, ps]); W.append('')
    # ---- 5b seams: is there a step in the waveform anywhere two pieces of audio meet? (round 3: the second measurer's finding 1)
    W.append('## 5b. Seams: no step in the waveform where two pieces of audio meet\n')
    W.append('Round 2 butted the stretcher\'s output against the unstretched recording: on the fall cue the waveform stepped in ONE sample (0.30 of full scale in the left channel of the cut `r2k`), and no measure of this check saw it (its click measure is a level in 2.5 ms above 6 kHz; a step is one sample and mostly low). This section looks at every place the cut names: each join, each end of a stretched stretch, each place a tail begins or a cut-in comes up (`joins` and `seams` in `music_cues.json`). For each channel alone: the largest move from one sample to the next within 1 ms of the place against the largest such move anywhere else in the second round it; and the same for the second difference (a line that BREAKS has a large one even where the move itself is ordinary: in `r2e` the step was no larger than its second\'s largest move, and 2.0 times its largest second difference). Over 1.5 times in either is a failure.\n')
    W.append('| the place | film s | left: move at the place / elsewhere in its second (ratio); second difference (ratio) | right | |\n|---|---|---|---|---|'); Sm = []
    def seam_at(t):
        ic = int(round(t * SR)); g_ = int(0.001 * SR); w_ = SR // 2; a0_ = max(1, ic - w_); b0_ = min(len(mus) - 1, ic + w_); out_ = []
        for ch in (0, 1):
            v_ = mus[a0_ - 1:b0_ + 1, ch].astype(np.float64); d_ = np.abs(np.diff(v_)); d2_ = np.abs(np.diff(v_, 2)); c_ = ic - a0_; lo_, hi_ = max(0, c_ - g_), min(len(d_), c_ + g_ + 1); m_ = np.ones(len(d_), bool); m_[lo_:hi_] = False; m2_ = np.ones(len(d2_), bool); m2_[max(0, lo_ - 1):hi_] = False
            out_.append((float(d_[lo_:hi_].max()), float(d_[m_].max()), float(d2_[max(0, lo_ - 1):hi_].max()), float(d2_[m2_].max())))
        return out_
    places = []
    for c in MC['cues']:
        places += [(q['film'], '%s: %s' % (c['id'], q['what'])) for q in c.get('seams', [])] + [(j['film'], '%s: join %s -> %s' % (c['id'], j['frm'], j['to'])) for j in c.get('joins', []) if not any(abs(j['film'] - q['film']) < 2e-3 for q in c.get('seams', []))]
    places.sort(); uniq = []
    for t_, what_ in places:
        if uniq and abs(t_ - uniq[-1][0]) < 2e-3: uniq[-1] = (uniq[-1][0], uniq[-1][1] + '; ' + what_.split(': ', 1)[1])
        else: uniq.append((t_, what_))
    for t_, what_ in uniq:
        r_ = seam_at(t_); worst = 0.0; cells = []
        for (st_, el_, s2_, e2_) in r_:
            ra = st_ / el_ if el_ > 1e-7 else 0.0; rb = s2_ / e2_ if e2_ > 1e-7 else 0.0; worst = max(worst, ra, rb); cells.append('%.3f / %.3f (x%.2f); x%.2f' % (st_, el_, ra, rb))
        W.append('| %s | %.4f | %s | %s | %s |' % (what_, t_, cells[0], cells[1], 'no step' if worst <= 1.5 else '**A STEP**')); Sm.append(dict(t=t_, what=what_, left=r_[0], right=r_[1], worst=worst))
        if worst > 1.5: fail('a step in the waveform at %.4f s (%s): %.2f times the largest elsewhere in its second' % (t_, what_, worst))
    if not uniq: W.append('| (this cut names no join and no seam: every cue is one uncut stretch of a recording) | | | | |')
    # the music begins and ends at nothing wherever it begins or ends (where one cue's tail lies under the next cue's first frames, the two are one stretch here)
    Ed = []; iv = sorted([(a_, min(b_, Dur), c['id']) for c in MC['cues'] for (a_, b_) in c['sounding']]); un = []
    for (a_, b_, id_) in iv:
        if un and a_ <= un[-1][1] + 1e-4: un[-1] = (un[-1][0], max(un[-1][1], b_), un[-1][2] + ('' if id_ in un[-1][2] else id_))
        else: un.append((a_, b_, id_))
    for (a_, b_, id_) in un:
        for t_, wh_ in ((a_, 'begins'), (b_, 'ends')):
            i_ = int(round(t_ * SR)); v_ = float(np.max(np.abs(mus[max(0, i_ - 2):min(len(mus), i_ + 3)]))) if 0 <= i_ <= len(mus) else 0.0; Ed.append((id_, wh_, t_, v_))
    worst_e = max(Ed, key=lambda q: q[3]) if Ed else None
    W.append('\n**The music begins and ends at nothing**: the largest sample within two samples of each of the %d places where sound begins or ends (the %d stretches of the film in which music is laid) is %s.\n' % (len(Ed), len(un), ('%.1f dBFS (cue %s %s at %.3f s)' % (to_db(worst_e[3] + 1e-12), worst_e[0], worst_e[1], worst_e[2])) if worst_e and worst_e[3] > 0 else 'zero'))
    for (id_, wh_, t_, v_) in Ed:
        if v_ > 1e-4: fail('the music (cue %s) %s on a hard edge at %.3f s (%.1f dBFS)' % (id_, wh_, t_, to_db(v_)))
    J['seams'] = Sm
    # ---- 6 levels
    W.append('## 6. Levels: the music against the effects\n'); sc = {q['name']: q for q in cues['scenes']}; newend = ('E' in C and C['E'].get('ending') == 'new'); Hm = Fx.get('embrace'); tR = Fx.get('hands')
    if MO:
        W.append('The effects of this cut are not on disk (`--music-only`): the music\'s own level, stretch by stretch (K-weighted, ungated), and nothing to set it against:\n\n| stretch | film s | music, LUFS |\n|---|---|---|'); Lv = []
        def mrow(name, a_, b_):
            if b_ - a_ >= 0.4: lm = lev(M(a_, b_)); W.append('| %s | %.1f to %.1f | %.1f |' % (name, a_, b_, lm)); Lv.append(dict(name=name, a=a_, b=b_, music=lm))
        for c in MC['cues']:
            if c['id'] != 'E':
                for (a_, b_) in c['sounding']: mrow('%s %s' % (c['id'], c['name']), a_, b_)
        if TH:
            wh_ = span('white'); tw_ = wh_[0]['a'] if wh_ else Dur; fo_ = Fx['fade_out'][0]
            mrow('E: the hush', C['E']['film'][0], Fx['decision']); mrow('E: from the decision to his step back', Fx['decision'], t_fall if t_fall is not None else tw_)
            if t_fall is not None: mrow('E: his step, the fall, what he remembers, the words, to the white', t_fall, tw_)
            mrow('E: the white, to where the fade begins', tw_, fo_); mrow('E: the fade over the card', fo_, Fx['fade_out'][1])
        elif 'E' in C and t_fall is not None:
            mrow('E: the hush', C['E']['film'][0], Fx.get('decision', C['E']['film'][0])); mrow('E: the strings without basses, from the decision to the fall cue', Fx['decision'], t_fall)
            if newend:
                mrow('E: HIS STEP, THE FALL (the whole orchestra)', t_fall + 0.1, (tR if tR is not None else Hm[0]) - 0.1)
                if tR is not None: mrow('E: the two hands; the nothing after; his life (the strings alone)', tR + 0.4, (Hm[0] if Hm else t_relc - 5.0) - 0.1)
                if Hm: mrow('E: he snaps out; the words (the last bars), to the white', Hm[1] + 0.1, t_relc)
            else: mrow('E: the fall (the whole orchestra), to the white', t_fall + 0.1, t_relc)
        J['levels'] = Lv; W.append('')
    else:
        W.append('Both as they go into the master (the effects are the build\'s mix less its old score; the master then moves both by %+.2f dB, and the limiter by up to %.1f dB more on the hardest hits). K-weighted, ungated, over the stretch named. "Guest": the music is under the effects; "host": over them.\n' % (g_static, RJ['master']['limiter_max_db']))
        W.append('| stretch | film s | effects, LUFS | music, LUFS | music - effects | |\n|---|---|---|---|---|---|'); Lv = []
        def lvrow(name, a_, b_):
            if b_ - a_ < 0.3: return
            le, lm = lev(Ef(a_, b_)), lev(M(a_, b_)); d = lm - le; W.append('| %s | %.1f to %.1f | %.1f | %.1f | %+.1f LU | %s |' % (name, a_, b_, le, lm, d, 'host' if d > 1.0 else ('level' if d > -1.0 else 'guest'))); Lv.append(dict(name=name, a=a_, b=b_, effects=le, music=lm))
        if 'A' in C:
            a0_ = C['A']['film'][0] - C['A']['segments'][0]['rec'][0]; lvrow('A: the flight outside: the solo\'s first E', max(C['A']['film'][0], a0_ + 2.0), min(a0_ + 7.6, C['A']['film'][1])); lvrow('A: the flight outside: its F and C, the E again', a0_ + 7.6, C['A']['film'][1] - 0.4)
        if 'B' in C and tB is not None:
            lvrow('B: the corridor before he holds her', C['B']['film'][0] + 0.1, tB - 1.0); v0 = [L for L in MC['spoken_lines'] if L['file'] == 'a_proceed_corridor']
            lvrow('B: he holds her (the statement), to the order', tB, v0[0]['a'] - 0.3 if v0 else tB + 3.4); lvrow('B: under the order and to the door', v0[0]['a'] if v0 else tB + 3.4, C['B']['film'][1])
        if 'C' in C: lvrow('C: the wink, her glance (the statement in the hall)', C['C']['film'][0], C['C']['film'][1] - 2.0)
        if 'D' in C:
            d0 = C['D']['film'][0]; lvrow('D: he leans back (the solo\'s first E)', d0 + 1.0, d0 + 7.6); lvrow('D: his friends look back', d0 + 7.6, sc['ch_reason']['a'] if 'ch_reason' in sc else d0 + 13); lvrow('D: the reasoning', sc['ch_reason']['a'], sc['ch_reason']['b']) if 'ch_reason' in sc else None; lvrow('D: the three panels', sc['ch_pL']['a'], sc['ch_pL']['b']) if 'ch_pL' in sc else None
        if 'H' in C: lvrow('H: the two hands in the hall: the statement once more (`--hands tune`)', C['H']['film'][0] + 0.08, C['H']['film'][1] - 0.6)
        if 'E' in C:
            hs = span('hush', 'ch_time')[-1]; lvrow('E: the hush (%s)' % ('the solo\'s last notes' if opt.get('hush') != 'empty' else 'left empty'), hs['a'] + 0.3, hs['b'] - 0.1); t_dec = hs['b']; lvrow('E: "I\'ve decided": the strings\' first two bars', t_dec, t_dec + 4.0); lvrow('E: its friends\' shock; it keys its answers; RETURN', t_dec + 4.0, sc['held']['a']) if 'held' in sc else None
            if 'held' in sc:
                lines_h = [L for L in MC['spoken_lines'] if sc['held']['a'] < L['a'] < sc['held']['b']]; t_v0 = lines_h[0]['a'] - 0.3 if lines_h else sc['held']['a'] + 11; t_v1 = lines_h[-1]['b'] + 1.0 if lines_h else t_v0 + 5
                lvrow('E: HELD BACK: the proctor reads', sc['held']['a'], t_v0); lvrow('E: the verdict spoken (the music ducked)', t_v0 + 0.3, t_v1 - 1.0); lvrow('E: the hall gets up; she fights; she is struck down', t_v1, t_v1 + 10.0); lvrow('E: it is dragged away', t_v1 + 10.0, sc['held']['b'])
            lvrow('E: the corridor to the day; she looks back', sc['out']['a'], sc['out']['b']) if 'out' in sc else None
            if TH:
                wh_ = span('white'); tw_ = wh_[0]['a'] if wh_ else Dur; fo_ = Fx['fade_out'][0]
                if t_fall is not None and 'fall' in sc: lvrow('E: the bridge; her run; the fight; to his step', sc['fall']['a'], t_fall - 0.1); lvrow('E: his step, the fall, what he remembers, the words, to the white', t_fall + 0.1, tw_)
                lvrow('E: the white, to where the fade begins', tw_, fo_); lvrow('E: the fade over the card', fo_, Fx['fade_out'][1])
            elif t_fall is not None and 'fall' in sc:
                if not newend:
                    lvrow('E: the bridge, to the hit', sc['fall']['a'], t_fall - 0.1); lvrow('E: THE FALL (the whole orchestra)', t_fall + 0.1, t_relc - 4.5); lvrow('E: HONESTY ABOVE EVERYTHING (the last chord), to the white', t_relc - 4.0, t_relc)
                else:
                    lvrow('E: the bridge; her run; the fight; to his step', sc['fall']['a'], t_fall - 0.1); lvrow('E: HIS STEP, THE FALL (the whole orchestra)', t_fall + 0.1, (tR if tR is not None else Hm[0]) - 0.1)
                    if tR is not None: lvrow('E: the two hands; the nothing after; his life (the strings alone)', tR + 0.4, (Hm[0] if Hm else t_relc - 5.0) - 0.1)
                    if Hm and 'G' in C: lvrow('G: the embrace (My Love Language, alone)', Hm[0] + 0.15, Hm[1] - 0.05)
                    if Hm: lvrow('E: he snaps out; HONESTY ABOVE EVERYTHING (the last bars), to the white', Hm[1] + 0.1, t_relc)
        if 'F' in C: lvrow('F: the card (the cadence, alone)', C['F']['film'][0], min(Dur, C['F']['film'][1]) - 3.0)
        J['levels'] = Lv
        # the solo is one line: what matters for whether it is heard is its own band
        sol = []
        if 'A' in C: a0_ = C['A']['film'][0] - C['A']['segments'][0]['rec'][0]; sol += [('A: the first E', max(C['A']['film'][0], a0_ + 2.0), min(a0_ + 7.6, C['A']['film'][1])), ('A: its F and C, the E again', a0_ + 7.6, C['A']['film'][1] - 0.45)]
        if 'D' in C:
            d0 = C['D']['film'][0]; sol += [('D: the first E', d0 + 1.5, d0 + 7.5), ('D: F and C', d0 + 7.7, d0 + 11.0), ('D: the second E', d0 + 11.3, d0 + 15.5), ('D: F and C again', d0 + 15.8, d0 + 19.0), ('D: the third E', d0 + 19.3, d0 + 23.5), ('D: the long phrase (F, C, B, C, D)', d0 + 23.8, d0 + 32.5), ('D: the last E', d0 + 32.8, d0 + 35.5)]
        if 'E' in C and opt.get('hush') != 'empty': hs = span('hush', 'ch_time')[-1]; sol += [('E: D and the last E, in the hush', hs['a'] + 0.4, hs['b'] - 0.8)]
        sol = [q for q in sol if q[2] - q[1] > 0.3]
        if sol:
            W.append('\nThe solo violin is one thin line: its harmonics lie between 1.9 and 3 kHz, and whether it is heard depends on that band, not on the loudness of everything. In that band (rms, dBFS):\n\n| | film s | effects, 1.9 to 3 kHz | the solo there | solo - effects |\n|---|---|---|---|---|'); Sb = []
            for nm, a_, b_ in sol:
                be, bm = band_rms(Ef(a_, b_), 1900, 3000), band_rms(M(a_, b_), 1900, 3000); W.append('| %s | %.1f to %.1f | %.1f | %.1f | %+.1f dB |' % (nm, a_, b_, be, bm, bm - be)); Sb.append(dict(name=nm, effects=be, music=bm))
            J['solo_band'] = Sb
        W.append('\nThe loudest three seconds of the remix: %.1f LUFS at %.1f s; of the build\'s own mix: %.1f LUFS at %.1f s. The music\'s own loudest three seconds as laid: %.1f LUFS at %.1f s.\n' % (st_x.max(), tt[int(np.argmax(st_x))], sliding(k_energy(mix), 30).max(), tt[int(np.argmax(sliding(k_energy(mix), 30)))], st_m.max(), tt[int(np.argmax(st_m))]))
    # one loudspeaker: what each cue loses when the two channels are added (a phone)
    W.append('**On one loudspeaker (mono, the two channels added and halved).** A sound that is the same in both channels loses nothing; one whose channels are unlike loses up to 3 dB:\n\n| cue | film s | lost in mono |\n|---|---|---|'); Mn = []
    def mono_loss(xx):
        xx = xx.astype(np.float64); st_ = np.sqrt(0.5 * (np.mean(xx[:, 0] ** 2) + np.mean(xx[:, 1] ** 2))); mo_ = np.sqrt(np.mean((0.5 * (xx[:, 0] + xx[:, 1])) ** 2)); return float(to_db(mo_ + 1e-12) - to_db(st_ + 1e-12))
    for c in MC['cues']:
        for (a_, b_) in c['sounding']:
            if b_ - a_ > 1.0: ml = mono_loss(M(a_, b_)); W.append('| %s %s | %.1f to %.1f | %.1f dB |' % (c['id'], c['name'], a_, b_, -ml)); Mn.append(dict(id=c['id'], a=a_, b=b_, loss=-ml))
    if not MO: W.append('| the remix, whole | | %.1f dB |' % -mono_loss(rmx))
    W.append('\nThe solo violin and the tune have unlike channels (the room of their recordings): on one loudspeaker they sit about 1.5 dB lower against the effects than in stereo. Round 2 lifted the first note of A and of D by 1.5 dB for that and for what section 6 shows; it is a guess.\n'); J['mono'] = Mn
    # ---- 7 under the loudspeaker, and room for the effects
    W.append('## 7. Under the loudspeaker, and room for what tells the story\n'); mn = MC['manners']
    W.append('**The loudspeaker.** Under each spoken line that meets music: the band the horn carries (350 Hz to 5 kHz) is drawn down %.0f dB and the rest %.0f dB (the measurer found 7 to 8.5 dB there on the result: the skirts of the split), from %.2f s before the first word; it is held %.1f s past the last word (the horn\'s own echo) and is back over the next %.1f s. Lines less than %.1f s apart are ONE duck (round 1 let the music up 10 dB and down again between the two sentences of the verdict).%s\n' % (
        -mn['voice_mid_db'], -mn['voice_side_db'], mn['voice_pre'], mn.get('voice_hold', 0.0), mn['voice_post'], mn.get('voice_gap', 0.0), ' Measured on the files (the voice is the build\'s own stem):' if not MO else ' Measured on `music.wav` (the voice\'s stem is not on disk: `--music-only`):'))
    Vd = []
    if not MO: W.append('| line | words, film s | the voice, 350 Hz-5 kHz, dBFS | the music there, same band: as laid / as it would be unducked (the 2 s before) | the voice over the music in its band | the voice against all else, LU: in the build\'s mix / in the remix |\n|---|---|---|---|---|---|')
    else: W.append('| line | words, film s | the music there, 350 Hz-5 kHz: as laid / as it would be unducked (the 2 s before) |\n|---|---|---|')
    for L in MC['spoken_lines']:
        a_, b_ = L['a'], L['b']
        if lev(M(a_ - 2.5, b_ + 1.0)) < -80: continue
        mb = band_rms(M(a_, b_), 350, 5000); mb0 = band_rms(M(a_ - 2.6, a_ - 0.6), 350, 5000)
        if MO: W.append('| `%s` | %.2f to %.2f | %.1f / %.1f (%+.1f dB) |' % (L['file'], a_, b_, mb, mb0, mb - mb0)); Vd.append(dict(file=L['file'], music_band=mb, music_before=mb0)); continue
        vb = band_rms(vo[int(a_ * SR):int(b_ * SR)], 350, 5000) if vo is not None else float('nan')
        if vo is not None:
            v_ = vo[int(a_ * SR):int(b_ * SR)]; rest_b = (mix - vo)[int(a_ * SR):int(b_ * SR)]; rm_ = rmx[int(a_ * SR):int(b_ * SR)]; g_here = float(db(np.mean(gcurve[int(a_ * 100):int(b_ * 100)]))); rest_r = rm_ - v_ * np.float32(g_here)
            lu_b = lev(v_) - lev(rest_b); lu_r = lev(v_ * np.float32(g_here)) - lev(rest_r)
        else: lu_b = lu_r = float('nan')
        W.append('| `%s` | %.2f to %.2f | %.1f | %.1f / %.1f (%+.1f dB) | %+.1f dB | %+.1f / %+.1f |' % (L['file'], a_, b_, vb, mb, mb0, mb - mb0, vb - mb, lu_b, lu_r)); Vd.append(dict(file=L['file'], voice_band=vb, music_band=mb, music_before=mb0, lu_build=lu_b, lu_remix=lu_r))
        if vb - mb < 6.0: fail('the music is within 6 dB of the loudspeaker in its band under ' + L['file'])
        if lu_r < lu_b - 1.0: fail('the remix costs the line %s more than 1 LU against the rest' % L['file'])
    J['voice'] = Vd; W.append('')
    for c in MC['cues']:
        for dk in c['ducks']:
            if 'words' not in dk or ' + ' not in dk['under']: continue
            ls = sorted([L for L in MC['spoken_lines'] if dk['words'][0] - 1e-3 <= L['a'] and L['b'] <= dk['words'][1] + 1e-3], key=lambda L: L['a'])
            for L1, L2 in zip(ls[:-1], ls[1:]):
                if L2['a'] - L1['b'] < 0.2: continue
                g_ = band_rms(M(L1['b'], L2['a']), 350, 5000); u_ = band_rms(M(L1['a'], L1['b']), 350, 5000); u2_ = band_rms(M(L2['a'], L2['b']), 350, 5000); b4_ = band_rms(M(L1['a'] - 2.6, L1['a'] - 0.6), 350, 5000)
                W.append('Between `%s` and `%s` (%.2f to %.2f s, one duck): the music in the horn\'s band stands at %.1f dBFS; under the first line %.1f, under the second %.1f; before the duck (the 2 s before the first word) %.1f. %s\n' % (L1['file'], L2['file'], L1['b'], L2['a'], g_, u_, u2_, b4_, 'It stays down between them (what moves is the music itself).' if g_ <= max(u_, u2_) + 6.0 else 'IT COMES UP BETWEEN THEM.'))
                if g_ > max(u_, u2_) + 6.0: fail('the duck opens between `%s` and `%s`' % (L1['file'], L2['file']))
    free = [min(abs(L['a'] - r[1]), abs(r[0] - L['b'])) for L in MC['spoken_lines'] for r in [(q_[0], q_[1]) for c in MC['cues'] for q_ in c['sounding']] if not (r[0] < L['b'] and r[1] > L['a'])]
    W.append('The loudspeaker\'s other lines (the instruction, NO ASSISTANCE, REMAIN SEATED, ENTER YOUR ANSWERS) and all its tones meet no music at all: there is none within %.1f s of any of them.\n' % (min(free) if free else 0.0))
    W.append('**The blows, the bodies, the key.** At each of these, where music is sounding, all of the music dips %.0f dB from %d ms before the cue for %d ms and is back %d ms later.%s\n' % (-mn['impact_db'], round(1000 * mn['impact_pre']), round(1000 * mn['impact_hold']), round(1000 * mn['impact_rel']),
             ' Measured: the music\'s level in the 150 ms from the cue against the 150 ms ending 100 ms before it, and against the effects in the octave where that effect is strongest:' if not MO else ' Measured on `music.wav`: its level in the 150 ms from the cue against the 150 ms ending 100 ms before it (the effects are not on disk):'))
    Im = []; FC = [63, 125, 250, 500, 1000, 2000, 4000]
    W.append('| cue | film s | the music: before -> at the cue (dB) | the effect\'s strongest octave | the effects there, dBFS | the music there, dBFS | effects over music |\n|---|---|---|---|---|---|---|' if not MO else '| cue | film s | the music: before -> at the cue (dB) |\n|---|---|---|')
    for c in MC['cues']:
        for dk in c['ducks']:
            if 'at' not in dk or 'db_all_bands' not in dk: continue
            t = dk['at']; mb_, ma_ = to_db(rms(M(t - 0.25, t - 0.10))), to_db(rms(M(t, t + 0.15)))
            nsy = ' **(the sheet names it; no sound is made for it yet)**' if dk.get('no_sound_yet') else ''
            if MO: W.append('| %s%s (cue %s) | %.3f | %.1f -> %.1f (%+.1f) |' % (dk['under'], nsy, c['id'], t, mb_, ma_, ma_ - mb_)); Im.append(dict(what=dk['under'], t=t, dip=ma_ - mb_)); continue
            eo = [band_rms(Ef(t, t + 0.15), f / 2 ** 0.5, f * 2 ** 0.5) for f in FC]; mo = [band_rms(M(t, t + 0.15), f / 2 ** 0.5, f * 2 ** 0.5) for f in FC]; pre = [band_rms(Ef(t - 0.55, t - 0.05), f / 2 ** 0.5, f * 2 ** 0.5) for f in FC]
            k = int(np.argmax(np.array(eo) - np.array(pre))) if max(np.array(eo) - np.array(pre)) > 3 else int(np.argmax(eo))
            W.append('| %s%s (cue %s) | %.3f | %.1f -> %.1f (%+.1f) | %d Hz | %.1f | %.1f | %+.1f dB |' % (dk['under'], nsy, c['id'], t, mb_, ma_, ma_ - mb_, FC[k], eo[k], mo[k], eo[k] - mo[k])); Im.append(dict(what=dk['under'], t=t, dip=ma_ - mb_, octave=FC[k], effects=eo[k], music=mo[k]))
    if 'E' in C and not MO:
        hit_ = [e for e in ev if e['type'] == 'shove' and e.get('hit') and not e.get('memory')]
        if hit_:
            t = hit_[0]['t']; W.append('\n**The hit on the gangway** (%.3f s) is where the music itself arrives, so it is not dipped: instead its own band under %d Hz is held %.0f dB down for %d ms and comes up over the next %d ms. Measured, under 180 Hz: the effects in the 140 ms from the hit %.1f dBFS (the blow\'s weight); the music there %.1f dBFS; in the 140 ms after that the music %.1f dBFS, and from 0.5 to 1.5 s after the hit %.1f dBFS. Above 180 Hz the music is at %.1f dBFS in the 140 ms from the hit against the effects\' %.1f. (What arrives on the hit is the cut itself, basses and all; the new bar\'s own harmony, A minor with the bass on A, is there 0.25 to 0.31 s later by the measurer\'s reading: the chord before rings across the bar line, in the recording too.)\n' % (
                t, mn['hit_low_hz'], -mn['hit_low_db'], round(1000 * mn['hit_hold']), round(1000 * mn['hit_rel']), band_rms(Ef(t, t + 0.14), 30, 180), band_rms(M(t, t + 0.14), 30, 180), band_rms(M(t + 0.14, t + 0.28), 30, 180), band_rms(M(t + 0.5, t + 1.5), 30, 180), band_rms(M(t, t + 0.14), 180, 12000), band_rms(Ef(t, t + 0.14), 180, 12000)))
            J['hit'] = dict(effects_low=band_rms(Ef(t, t + 0.14), 30, 180), music_low=band_rms(M(t, t + 0.14), 30, 180), music_low_later=band_rms(M(t + 0.5, t + 1.5), 30, 180))
            if band_rms(M(t, t + 0.14), 30, 180) > band_rms(Ef(t, t + 0.14), 30, 180) - 6.0: fail('the music\'s basses are within 6 dB of the blow\'s weight in its first 140 ms')
    lows = [(c['id'], dk) for c in MC['cues'] for dk in c['ducks'] if dk.get('low_db')]
    for id_, dk in lows:
        t = dk['at']; W.append('\n**%s** (%.3f s, cue %s): as at the old hit, the music\'s own band under %d Hz is held %.0f dB down for %d ms and comes up over the next %d ms, so that a body on steel is heard under the whole orchestra. Measured under 180 Hz: the music in the 140 ms from the cue %.1f dBFS; in the 140 ms ending 60 ms before it %.1f dBFS; from 0.5 to 1.0 s after it %.1f dBFS.' % (
            dk['under'][0].upper() + dk['under'][1:], t, id_, dk['low_hz'], -dk['low_db'], round(1000 * mn['hit_hold']), round(1000 * mn['hit_rel']), band_rms(M(t, t + 0.14), 30, 180), band_rms(M(t - 0.2, t - 0.06), 30, 180), band_rms(M(t + 0.5, t + 1.0), 30, 180)))
    if any(dk.get('no_sound_yet') for c in MC['cues'] for dk in c['ducks']): W.append('\nThe names the music makes room for: events of the types `%s` (a `thud` only of kind `floor` or `catch`); and, in the scene `fall`, the scene\'s own cues `shove` (without `hit`: her kick), `her-lands`, `her-body-on-grating`, wherever the sheet has them (an event, a picture entry, or the note `src/film/cues.js` writes for a cue it makes no sound for).' % '`, `'.join(PC.IMPACTS))
    J['impacts'] = Im; W.append('')
    # ---- 8 one recording at a time; the white
    W.append('## 8. One recording at a time; the white\n')
    cs = sorted(MC['cues'], key=lambda c: c['samples'][0]); spl = sorted([(q_[0], q_[1], c['id']) for c in MC['cues'] for q_ in c['sounding']])
    gaps = ['%s to %s: %.2f s' % (p_[2], q_[2], q_[0] - p_[1]) for p_, q_ in zip(spl[:-1], spl[1:])]
    W.append('The %d cues do not sound together anywhere (the gaps between them, in film order: %s).%s Inside a cue two stretches of one recording overlap only in a join.\n' % (len(cs), '; '.join(gaps), ' Where a gap is under nothing by a third of a second it is a tail: November dying away under the first frames of the memory\'s tune, the tune\'s tail under the orchestra\'s return.' if any(q_[0] < p_[1] for p_, q_ in zip(spl[:-1], spl[1:])) else ''))
    if any(q_[0] < p_[1] - (0.41 if {p_[2], q_[2]} == {'E', 'G'} else 0.0) for p_, q_ in zip(spl[:-1], spl[1:])): fail('two cues sound together')
    wh = span('white')
    if wh and 'E' in C:
        t_wh = wh[0]['a']; src_ = rmx if not MO else mus; W.append('| %s | level, dBFS rms |\n|---|---|' % ('the remix' if not MO else '`music.wav`'))
        for nm, a_, b_ in (('the last second before the white', t_wh - 1.0, t_wh), ('the first half second of the white (the chord\'s ring)', t_wh, t_wh + 0.5), ('0.5 to 1.0 s', t_wh + 0.5, t_wh + 1.0), ('1.0 to 1.5 s', t_wh + 1.0, t_wh + 1.5), ('1.5 to 2.0 s', t_wh + 1.5, t_wh + 2.0), ('2.0 to 3.0 s', t_wh + 2.0, t_wh + 3.0), ('3.0 s to the cadence', t_wh + 3.0, (C['F']['film'][0] if 'F' in C else t_wh + 3.5))):
            if b_ - a_ < 0.05: continue
            v = rms(src_[int(a_ * SR):int(b_ * SR)]); W.append('| %s (%.2f to %.2f s) | %s |' % (nm, a_, b_, ('%.1f' % to_db(v)) if v > 1e-9 else 'digital silence'))
        i_e = int(round(C['E']['film'][1] * SR)); last5 = mus[max(0, i_e - int(0.05 * SR)):i_e]; W.append('\nThe ring\'s end: the last 50 ms of cue E in `music.wav` stand at %.1f dBFS rms and its last sample at %.1f dBFS (round 1: -62.9 and -72, then zero in one sample: the measurer\'s finding 2).\n' % (to_db(rms(last5) + 1e-12), to_db(float(np.max(np.abs(mus[max(0, i_e - 2):i_e]))) + 1e-12)))
        if to_db(rms(last5) + 1e-12) > -80.0: fail('cue E ends on a hard edge (%.1f dBFS in its last 50 ms)' % to_db(rms(last5) + 1e-12))
        if TH: TH_RULES()
        if not MO and not TH: W.append('The build\'s effects are silent in the white (%.1f dBFS rms from 0.1 s after it begins): what is heard there is the music\'s ring alone, then nothing.\n' % to_db(rms(Ef(t_wh + 0.1, min(Dur, t_wh + 15))) + 1e-12))
    # ---- 9 read-through: the editor's sentences, this cut's times
    W.append('## 9. The plan read through as a viewer\n'); R9 = []; f1 = lambda v: '%.1f' % v; f2 = lambda v: '%.2f' % v
    R9.append('Read once more from the first frame, as someone who has never seen the film and cannot be told what to feel. The sentences are the editors\' (round 1, gone over in rounds 2 and 3); every film time is the cut `%s`\'s, printed here from `music_cues.json` and the cue sheet. The question the brief asks: is there one place where the music tells the audience what to feel before the picture has earned it?\n' % NAME)
    R9.append('**There were four in the first plan. They are out.**\n')
    R9.append('1. *The violin inside the building.* The first cut laid November\'s solo over the whole flight, to its breath at 21.3 s of the recording: through the cell block and into his cell. Drawn on the remix it lay among the fly\'s wings there (two thin high sounds in one register), and it put the film\'s music on him while he is still a switched-off thing on a bench.%s Inside, the wings are alone.' % (
        (' It is now gone at %s s: %s.' % (f2(C['A']['film'][1]), C['A']['landings'][0]['what'].split(') as ')[-1])) if 'A' in C else ' (Cue A is not in this cut.)'))
    R9.append('2. *The tune in his cell.* My Love Language began at the lamp over his door and ran ten seconds under his getting up: tenderness for a figure the audience met half a minute ago, being woken by a fly.%s' % (
        (' The tune now comes in with the corridor, where the other three are (its second chord is struck at %s s; the picture cuts there at %s), and its statement still waits for his hand on her shoulder (%s s).' % (f2(C['B']['landings'][1]['music']), f2(C['B']['landings'][1]['cue']) if C['B']['landings'][1]['cue'] is not None else '-', f2(C['B']['landings'][0]['cue']))) if 'B' in C else ''))
    R9.append('3. *The strings before his decision.* An earlier plan brought November\'s strings in under the three panels and had TIME cut them off. That spent the entry on the wrong decision and told the audience that the three\'s choice was the film\'s turn. The strings now enter once, on his own words.')
    R9.append('4. *Anything at the rule, at DECEASED, in THE COMING, at the blow.* Two recordings on the list would do it (Siren\'s Kiss, the Andante in C Minor). Both would say "be afraid" over pictures and sounds that already say it: the struck glass as the rule lands, the stamps, a hall that stops typing row by row, a hand across a helmet.%s\n' % (
        (' From the wink\'s last note to the file being shut: %d seconds without music.' % round(C['D']['film'][0] - C['C']['film'][1])) if ('C' in C and 'D' in C) else ''))
    R9.append('**What is left, cue by cue, and what each presumes.**\n')
    if 'A' in C: R9.append('- **A, %s to %s s.** A line over a place. It says nothing about him: there is no him yet. It presumes only that a night flight over a prison can have a violin in it. Its first note lies under the wind (section 6); what is heard of it is F and C. If it is heard as a whistle and not as a violin (nobody here can tell), it is the first cue to drop: `--only B,C,D,E,G,F`.' % (f2(C['A']['film'][0]), f2(C['A']['film'][1])))
    if 'B' in C: R9.append('- **B, %s to %s s.** The picture is four friends, a punch, a laugh, her clasped hands. Under them: twelve seconds of its introduction (one chord, a second one held, a breath), under the corridor\'s own sound. The statement comes WITH the touch (section 3), not before it, and the order talks over it three seconds later.' % (f2(C['B']['film'][0]), f2(C['B']['film'][1])))
    if 'C' in C: R9.append('- **C, %s to %s s.** On the wink: on the eye as it begins to shut, one frame after the cue (round 1 had it on the cue, a frame before the eye moves: a sound that leads its picture). The audience has heard these eight seconds once, under his arm round her.' % (f2(C['C']['film'][0]), f2(C['C']['film'][1])))
    if 'D' in C: R9.append('- **D, %s to %s s.** It begins %s s after the file is shut. One line with nothing under it, a semitone up and back, three times. It does not say grief: the files said that. It asks, and stops.' % (f2(C['D']['film'][0]), f2(C['D']['film'][1]), f1(C['D']['landings'][0]['ms'] / 1000.0)))
    gh_ = first('grip', 'hands', kind='hands') or first('grip', 'hands')
    if 'D' in C and 'E' in C:
        if 'H' in C: R9.append('- **Nothing, %s to %s s, but for the two hands.** The three write their wrong answers, his pen hangs over the sixth box, TIME is called, the proctor walks to his desk: in silence.' % (f2(C['D']['film'][1]), f2(C['E']['film'][0])))
        else: R9.append('- **Nothing, %s to %s s.** The three write their wrong answers, his pen hangs over the sixth box, TIME is called, the proctor walks to his desk: in silence.%s' % (f2(C['D']['film'][1]), f2(C['E']['film'][0]),
            (' **The two hands, his closing over hers (%s s), lie in this silence BY CHOICE, not by the plan\'s grammar.** (Round 2 said the tune "belongs to the corridor and to what he remembers of it"; cue C lays it in the hall, on the wink: the picture checker was right that the reason did not hold.) By that grammar the tune is theirs and its statement would belong on his hand over hers. What is chosen instead is thirty-five seconds of held breath before the only decision in the film: the picture holds its breath and the music does not let it out. The other way is built, to be heard: `--hands tune`.' % f2(gh_['t'])) if gh_ and C['D']['film'][1] < gh_['t'] < C['E']['film'][0] else ''))
    if 'H' in C: R9.append('- **H, %s to %s s (`--hands tune`: a version for an ear).** His palm comes to lie on her fingers and the tune says its name a third time, at the level it had in the corridor, and is gone before his own words. It is the plan\'s grammar carried through (his arm, the wink, his hand); what it costs is the silence before the decision, which is then %s s and not %s.' % (
        f2(C['H']['film'][0]), f2(C['H']['film'][1]), f1(C['E']['film'][0] - C['H']['film'][1]) if 'E' in C else '-', f1(C['E']['film'][0] - C['D']['film'][1]) if ('D' in C and 'E' in C) else '-'))
    if 'E' in C:
        if TH: R9.append('- **E, %s s to the end of the film (round 4: the owner\'s ninth and tenth blocks).** The solo\'s last two notes in the hush he thinks in; the strings on his eyes opening (%s s): the music the owner loves where the four decide, as it was. From there it is ONE PIECE OF ONE RECORDING, uncut and unstretched, and it points at nothing: it ducks under the verdict and goes on; his step back (%s s), her reach, what he remembers, the embrace, HONESTY ABOVE EVERYTHING and the white (%s s) pass under it wherever the piece happens to be. The piece\'s own fourth turn, where its basses come in, begins at %s s. It does not change to another recording for the embrace or for the card, and nothing else is heard after it: it fades over the film\'s last %s s and is at nothing %s s before the last frame. What is given up for this: the whole orchestra on his step, the tune in the last memory, the last chord let go on the white, the silence of the white, the cadence on the card.' % (
            f2(C['E']['film'][0]), f2(Fx['decision']), f2(Fx['fall']) if Fx.get('fall') is not None else '-', f2(Fx['white_span']) if Fx.get('white_span') is not None else '-', ', '.join(f2(q['music']) for q in C['E']['landings'] if 'BASSES' in q['what']) or '(not inside the film)', f1(Fx['fade_out'][1] - Fx['fade_out'][0]), f1(Dur - Fx['fade_out'][1])))
        if not TH: R9.append('- **E, %s s to the white.** %s; the strings on his eyes opening (%s s). From there the music points at nothing. It has no accent on the verdict (it ducks under both its sentences as one, and goes on), none on her being struck, none on the shutter.' % (
            f2(C['E']['film'][0]), 'The solo\'s last two notes in the hush he thinks in' if opt.get('hush') != 'empty' else 'The hush is left to itself', f2(Fx.get('decision', float('nan')))))
        if TH: pass
        elif not newend:
            R9.append('- **The four seconds before the hit** are the piece\'s own cadence (F, D minor, E, E): a wind-up that is heard before the guard\'s arm is drawn back. The picture has had him on his feet at the edge, turned to them: it has earned a dominant. Its one gesture is the fall\'s: the whole orchestra on the hit (%s s), sixteen seconds, and the last chord let go as the white scene begins (%s s; the picture is white all over %s s before: the orchestra plays that long into the white, and that is meant).' % (
                f2(Fx.get('fall', float('nan'))), f2(Fx.get('release', float('nan'))), f2(Fx['white_span'] - Fx['white_whole']) if Fx.get('white_whole') is not None else '-'))
        else:
            stp_ = film.moment(('step', 'stepback', 'step_back', 'step-back', 'backstep'), 'fall')
            R9.append('- **His step back (%s s).** Nobody strikes him in this ending, and the whole orchestra no longer waits for a blow: it comes in on %s.%s The four seconds before it are the piece\'s own cadence on his face; he has shaken his head at her and winked: the picture has earned a dominant. What the audience is told here is only that this is the fall, as his body tells them.%s' % (f2(Fx['fall']), C['E']['fall_cue'].split(' (')[0],
                (' His foot begins to leave the deck at %s s, %d frames before: the step itself passes under the strings with no accent, and the orchestra is the fall\'s, not the step\'s (`--fall-on step` puts it on the foot).' % (f2(stp_[0]), round((Fx['fall'] - stp_[0]) * FPS))) if (stp_ and Fx.get('fall_kind') != 'hit' and 0 < Fx['fall'] - stp_[0] < 3.0) else '',
                (' **In this version the strings let go at %s s and there is nothing for %s s before it** (`--step-breath %s`): the dominant is left hanging in the air, and the orchestra comes out of silence.' % (f2(Fx['breath'][0]), f1(Fx['breath'][1] - Fx['breath'][0]), opt.get('step_breath'))) if Fx.get('breath') else ' Nothing stops before it: from his decision the strings run without a breath into the orchestra (`--step-breath wink` or `step` lets them go first, to be heard).'))
            if tR is not None and Fx.get('strings_from') is None: R9.append('- **The two hands (%s s).** The orchestra does not play through her reach. On the cut to the two hands it gives way to the strings alone, on A minor, and the basses that came for his fall are gone: %s s of orchestra, not thirty. Under the fingers that do not meet, the nothing after and his life coming back there is the texture the film had before he stepped, at the level it had then (section 6). It does not swell for the miss: the miss is the picture\'s. It is not silence either: `--after-hands nothing` leaves the two hands with nothing at all, to be heard.' % (f2(tR), f1(tR - Fx['fall'])))
            if tR is not None and Fx.get('strings_from') is not None: R9.append('- **The two hands (%s s): nothing** (`--after-hands nothing`). The orchestra lets go on the cut to the two hands and dies away in 0.6 s; the fingers that do not meet, her hand closing on nothing and his fall from below have no music at all for %s s; the strings alone come in on the first of the memories (%s s), as his life begins to come back.' % (f2(tR), f1(Fx['strings_from'] - tR - 0.6), f2(Fx['strings_from'])))
            if Hm: R9.append('- **The embrace (%s to %s s).** November stops on the memory\'s first frame. What is in the memory is what was in the corridor: the tune\'s own breath, and its statement on his hand as it lands on her shoulder (%s s). Nothing is added to tell the audience that this is the one that matters: it is the only memory with its music, because it is the only one that had any. This is the place I would defend first and am least able to judge.' % (f2(Hm[0]), f2(Hm[1]), f2(C['G']['landings'][0]['cue']) if 'G' in C else '-'))
            if Hm: R9.append('- **He snaps out (%s s).** The piece\'s last bars come back at once, the whole orchestra, for HONESTY ABOVE EVERYTHING, and the last chord is let go as the white scene begins (%s s). %s' % (f2(Hm[1]), f2(Fx['release']),
                'From the small tune to the full orchestra is the largest step in the film and it falls on one frame. That is what the picture does there; whether it is a blow too many is for an ear (`--return soft` brings it in 6 dB down and whole by the end of its first bar).' if opt.get('return') != 'soft' else 'In this version (`--return soft`) it comes in 6 dB down and is whole by the end of its first bar: the hardest cut of the picture no longer has the hardest cut of the music.'))
    if 'F' in C: R9.append('- **F, %s s to the end.** The one cue that could be said to ask for tears. It comes %s s after the white began; it is three chords at -21 LUFS, alone, and its ring ends %s s before the film does. %s If one cue is one too many, it is this one: `--only A,B,C,D,E,G` leaves the card silent.' % (f2(C['F']['film'][0]), f1(C['F']['landings'][0]['ms'] / 1000.0), f1(Dur - C['F']['film'][1]),
        ('WHERE it comes is this version\'s choice: %s.' % C['F'].get('placed', '')) if (opt.get('card_on') and C['F'].get('placed_by') == 'cue') else ('WHERE it comes is a cue of the white: %s.' % C['F'].get('placed', '')) if C['F'].get('placed_by') == 'cue' else 'WHERE it comes is arithmetic, not a cue (the picture checker\'s finding 2 of round 2): nothing in the white is cued yet, so it is tied to the white\'s first frame or, on a long card, to the film\'s last. Whatever stands in the white before it (the title, the chart, a sentence of his) stands in silence: that may be the strongest thing in the film or may read as the sound having ended, and only an ear can say. `--card-on <a cue of the white>` lays its first chord on one as soon as the sheet has any.'))
    R9.append('\n**Is there one left?** Not that I can find by reading. What I cannot do is hear: whether B\'s twelve seconds under the corridor already sound like a love scene, whether F after the white is an answer or a nudge%s, are questions for the first person with ears.' % (', whether the orchestra\'s return after the embrace is awe or a slap' if newend and Hm else ''))
    W.append('\n'.join(R9) + '\n'); open(os.path.join(CK, 'READTHROUGH_%s.md' % NAME), 'w').write('\n'.join(R9) + '\n')
    W.append('## Result\n'); W.append('**Every hard check passed.**' if not fails else '**FAILED:** ' + '; '.join(fails)); W.append('')
    W.append('Hard checks: length to the sample; %sthe cut deterministic; every cue laid; each landing to the frame within one frame of its cue (the first downbeat after the fall within a frame and a half; a release made on purpose within two); the fall cue not after the fall has begun, and never a `shove` that is not the hit while anything else marks the fall; no stretch of the whole orchestra as recorded longer than 20 s without a fixed point of the picture; each join inside 3 LU, r over 0.25, no octave over 10 dB (not the fall, nor a change made on purpose), the pulse unbroken to 30 ms across every join; each stretch under 3.5 %%, the pitch within 3 cents, no click; **no step in the waveform at any join, any end of a stretched stretch or any tail (section 5b: each channel\'s largest move, and largest second difference, within 1 ms against the second round it: at most 1.5 times); the music begins and ends at nothing wherever it begins or ends (under -80 dBFS)**; %sno duck that opens between two lines of one announcement; no two cues at once; no hard edge at the end of the ring; no more than 6 s with nothing to hear at the film\'s end. NOT hard, and said so in its row: the release of the last chord (a release has no one instant).' % (
        '-16.0 +- 0.1 LUFS; true peak at or under -1.5 dBTP; no sample at full scale; the old score gone to 80 dB; the remix made from this `music.wav`; ' if not MO else '(the remix\'s loudness, peaks and old score: not checked, `--music-only`); ',
        'the loudspeaker at least 6 dB over the music in its band and not more than 1 LU worse off than in the build; the basses 6 dB under the blow\'s weight in its first 140 ms; ' if not MO else ''))
    txt = '\n'.join(W) + '\n'; out_md = os.path.join(Nd, 'CHECK_%s.md' % NAME)
    if not MO:
        if a.remix_as and fails: txt = txt.replace('`@@REMIX@@`.', '`%s_CHECK_FAILED.wav` (**a check failed: the mix does not carry the name of a good one**).' % os.path.splitext(a.remix_as)[0])
        txt = txt.replace('@@REMIX@@', a.remix_as or remix_p)
    open(out_md, 'w').write(txt)
    if not a.no_main: open(os.path.join(Nd, 'CHECK.md'), 'w').write('> **This file is a copy of `CHECK_%s.md`: the check that was run last.** Each cut has its own: %s. A cut\'s pictures are in `check/<cut>/`.\n\n' % (NAME, ', '.join('`%s`' % f for f in sorted(os.listdir(Nd)) if f.startswith('CHECK_') and f.endswith('.md'))) + txt)
    json.dump(J, open(os.path.join(CK, 'measure.json'), 'w'), indent=1, default=lambda o: float(o) if isinstance(o, (np.floating,)) else (int(o) if isinstance(o, np.integer) else str(o)))
    print('wrote %s%s; %s' % (out_md, '' if a.no_main else ' (and CHECK.md, its copy)', 'every hard check passed' if not fails else 'FAILED: ' + '; '.join(fails)))
    sys.exit(0 if not fails else 2)

if __name__ == '__main__':
    main()
