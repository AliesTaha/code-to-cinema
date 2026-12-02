#!/usr/bin/env python3
"""mfinish.py: runs ON THE HEAD node when every frame of a film render is in the store (tools/farm/film.sh starts it). It accounts for every frame, makes the film's
frames with tools/v10.py's own assemble, looks for black frames, and encodes the film. 29 Nov 2026 (lab/v11/farm/multi/README.md).

  mfinish.py --spec <spec.json> --plan <plan.json> --view <view> --state <dir> [--encode rough|hd|uhd|none] [--jobs 64] [--audio 1] [--gpu 0]

1 the store:   every page frame of the plan has its plate (PNG with a words file beside it, or JPEG without), each a whole image of the render's size whose
               sha256 is the one recorded when it arrived;
2 assemble:    tools/v10.py assemble for every run of film frames in the plan (words over picture, three panels, clones): <view>/out/frames/final_<tag>;
3 the film:    every film frame of the plan is a whole JPEG of the render's size; the count per shot against the cut list;
4 black:       a film frame that is black or nearly so (its brightest part under 5 % at 1/8 size) is rendered again at 1/8 size, 4 samples, in a browser session of
               its own (tools/render.mjs, the builder's path, which has its own lost-context guard): if that small render shows a picture, the film frame is a
               FAULT and the render fails; if it is black too, the frame is black in the film (a fade, a cut to black);
5 contexts:    every graphics context lost during the render (the head's record) must have had its frame rendered again by ANOTHER browser session;
6 encode:      the picture of tools/rough_v11.sh (rough) or tools/encode_v11.sh (hd), or for 4K: an H.264 High 5.1 file at CRF 16, a 1920x1080 file made from the
               4K frames (Lanczos), and for every mode a small copy sized for the owner's phone (under 30 MiB with its sound). No sound here: the Mac adds it.
Writes <state>/finish.json and ends with "== finish done: OK" or "== finish FAILED: ...". Exit 0 only if nothing at all is wrong.
"""
import argparse, contextlib, hashlib, io, json, math, os, subprocess, sys, time

T0 = time.time()
log = lambda *a: print(time.strftime('%H:%M:%S'), *a, flush=True)


def img_fault(p, W, H):
    """'' or what is wrong with this file as a whole JPEG / PNG of W x H (the same test as mlib.mjs imageFault)."""
    try:
        with open(p, 'rb') as fh: b = fh.read()
    except OSError as e: return f'unreadable ({e})', ''
    sha = hashlib.sha256(b).hexdigest()
    if len(b) < 64: return 'too short', sha
    if b[:2] == b'\xff\xd8':
        if b[-2:] != b'\xff\xd9': return 'JPEG without its end marker (truncated)', sha
        i = 2
        while i + 9 < len(b):
            if b[i] != 0xff: return 'JPEG marker out of place', sha
            m = b[i + 1]
            if 0xc0 <= m <= 0xcf and m not in (0xc4, 0xc8, 0xcc):
                h, w = int.from_bytes(b[i + 5:i + 7], 'big'), int.from_bytes(b[i + 7:i + 9], 'big')
                return (f'JPEG is {w}x{h}, not {W}x{H}' if (w, h) != (W, H) else ''), sha
            i += 2 + int.from_bytes(b[i + 2:i + 4], 'big')
        return 'JPEG without a frame header', sha
    if b[:8] == b'\x89PNG\r\n\x1a\n':
        if b[-8:-4] != b'IEND': return 'PNG without its end chunk (truncated)', sha
        w, h = int.from_bytes(b[16:20], 'big'), int.from_bytes(b[20:24], 'big')
        return (f'PNG is {w}x{h}, not {W}x{H}' if (w, h) != (W, H) else ''), sha
    return 'neither JPEG nor PNG', sha


def _check(job):
    p, W, H, want = job; why, sha = img_fault(p, W, H)
    if not why and want and sha != want: why = 'its bytes are not the bytes the store recorded'
    return p, why


def _luma(job):
    """(film frame, mean, brightest) of a film frame at 1/8 size, luma 0..255. 'brightest' is the 99.9th percentile, so that one hot pixel is not a picture."""
    n, p = job
    from PIL import Image
    import numpy as np
    try:
        im = Image.open(p); im.draft('L', (im.size[0] // 8, im.size[1] // 8)); a = np.asarray(im.convert('L'), np.float32)
        return n, float(a.mean()), float(np.percentile(a, 99.9))
    except Exception as e: return n, -1.0, -1.0


def runs(xs):
    xs = sorted(xs); out = []
    for x in xs:
        if out and x == out[-1][1]: out[-1][1] = x + 1
        else: out.append([x, x + 1])
    return out


def fmt_runs(xs, lim=30):
    r = runs(xs); return ', '.join(f'{a}-{b - 1}' if b - a > 1 else str(a) for a, b in r[:lim]) + (' ...' if len(r) > lim else '')


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--spec', required=True); ap.add_argument('--plan', required=True); ap.add_argument('--view', required=True); ap.add_argument('--state', required=True)
    ap.add_argument('--encode', default='none'); ap.add_argument('--jobs', type=int, default=64); ap.add_argument('--audio', type=int, default=1); ap.add_argument('--gpu', type=int, default=-1)
    ap.add_argument('--crf-uhd', type=float, default=16); ap.add_argument('--skip-assemble', action='store_true')
    a = ap.parse_args(); spec = json.load(open(a.spec)); plan = json.load(open(a.plan)); view = os.path.abspath(a.view); state = os.path.abspath(a.state)
    tag, snap, W, H = spec['tag'], spec['snapshot'], spec['w'], spec['h']; F = os.path.join(view, 'out/frames'); PL, WD, FI = (os.path.join(F, x) for x in (f'{tag}_plates', f'{tag}_words', f'final_{tag}'))
    sys.path.insert(0, os.path.join(view, 'tools')); os.chdir(view)
    import multiprocessing      # Python 3.14 starts workers through a forkserver whose handshake fails on these nodes (the builder found it): fork, as before 3.14
    try: multiprocessing.set_start_method('fork', force=True)
    except Exception as e: log('could not set the fork start method:', e)
    from concurrent.futures import ProcessPoolExecutor
    import v10
    with contextlib.redirect_stderr(io.StringIO()): I = v10.info(f'versions/{snap}')
    faults = []; S = {'tag': tag, 'snapshot': snap, 'w': W, 'h': H, 'spec': spec['id']}
    fail = lambda msg: (faults.append(msg), log('FAULT: ' + msg))

    # ---- 1 the store ----------------------------------------------------------------------------------------------------------------------------------------
    need, film = plan['frames'], plan['film']; known = {}
    try:
        for l in open(os.path.join(state, 'manifest.jsonl')):
            try: o = json.loads(l)
            except Exception: continue
            if o.get('k') in ('p', 'w'): known[(o['k'], o['name'])] = o
    except OSError: pass
    jobs, missing, nowords = [], [], 0
    for f in need:
        png, jpg, w = (os.path.join(PL, f'f{f:06d}.png'), os.path.join(PL, f'f{f:06d}.jpg'), os.path.join(WD, f'f{f:06d}.png'))
        hw = os.path.exists(w)
        if os.path.exists(png): p = png
        elif os.path.exists(jpg) and not hw: p = jpg
        else: missing.append(f); continue
        jobs.append((p, W, H, (known.get(('p', os.path.basename(p))) or {}).get('sha', '')))
        if hw: jobs.append((w, W, H, (known.get(('w', os.path.basename(w))) or {}).get('sha', '')))
        else: nowords += 1
    with ProcessPoolExecutor(max_workers=a.jobs) as ex: bad = [(p, why) for p, why in ex.map(_check, jobs, chunksize=16) if why]
    nrec = sum(1 for j in jobs if j[3])
    log(f'store: {len(need) - len(missing)} of {len(need)} page frames have their plate ({len(need) - len(missing) - nowords} with words); {len(jobs)} files read, {nrec} checked against their recorded sha256, {len(bad)} faulty')
    if missing: fail(f'{len(missing)} page frames are not in the store: {fmt_runs(missing)}')
    for p, why in bad[:20]: fail(f'{os.path.relpath(p, F)}: {why}')
    S.update({'page_frames': len(need), 'page_frames_missing': len(missing), 'files_checked': len(jobs), 'files_with_recorded_sha': nrec, 'files_faulty': len(bad), 'frames_with_words': len(need) - len(missing) - nowords})

    # ---- 2 assemble ------------------------------------------------------------------------------------------------------------------------------------------
    t1 = time.time(); prob = 0
    if film and not a.skip_assemble:
        for x, y in runs(film):
            buf = io.StringIO(); A = argparse.Namespace(words_tag='', out_tag='', from_film=x, to_film=y, jobs=a.jobs)
            try:
                with contextlib.redirect_stdout(buf): rc = v10.assemble(tag, I, A)
            except BaseException as e: rc = 1; buf.write(f'assemble raised {e!r}\n')
            prob += 1 if rc else 0
            for l in buf.getvalue().strip().splitlines()[-4:]:
                if rc or len(runs(film)) <= 6: log('  ' + l)
        log(f'assemble: {len(film)} film frames in {len(runs(film))} run(s), {time.time() - t1:.0f} s' + (f'; {prob} run(s) WITH PROBLEMS' if prob else ''))
        if prob: fail(f'tools/v10.py assemble reported problems in {prob} run(s) of film frames')
    S['assemble_s'] = round(time.time() - t1, 1)

    # ---- 3 the film's frames, per shot -------------------------------------------------------------------------------------------------------------------------
    t2 = time.time(); fpath = lambda n: os.path.join(FI, f'f{n:06d}.jpg'); shots = []
    if film:
        with ProcessPoolExecutor(max_workers=a.jobs) as ex: badf = [(p, why) for p, why in ex.map(_check, [(fpath(n), W, H, '') for n in film], chunksize=16) if why]
        badn = {int(os.path.basename(p)[1:7]) for p, _ in badf}; sel = set(film)
        for name, fa, fb, spp, pa, pb, i in I['film_shots']:
            x, y = int(round(fa * v10.FPS)), int(round(fb * v10.FPS)); want = [n for n in range(x, y) if n in sel]
            if want: shots.append({'shot': name, 'film_from': x, 'frames_in_cut': y - x, 'wanted': len(want), 'present': sum(1 for n in want if n not in badn)})
        short = [s for s in shots if s['present'] != s['wanted']]; covered = sum(s['wanted'] for s in shots)
        log(f'film: {len(film) - len(badn)} of {len(film)} film frames are whole JPEGs of {W}x{H}; {len(shots)} shots or parts of shots, {len(short)} short of frames' + (f'; {len(film) - covered} film frames belong to no shot of the cut list' if covered != len(film) else ''))
        for p, why in badf[:20]: fail(f'{os.path.relpath(p, F)}: {why}')
        for s in short[:20]: fail(f"shot {s['shot']} (film frame {s['film_from']}): {s['present']} of {s['wanted']} frames")
        S.update({'film_frames': len(film), 'film_frames_whole': len(film) - len(badn), 'film_frames_in_cut': plan['film_frames'], 'whole_film': len(film) == plan['film_frames'], 'shots': shots})

        # ---- 4 black frames ------------------------------------------------------------------------------------------------------------------------------------
        with ProcessPoolExecutor(max_workers=a.jobs) as ex: lum = list(ex.map(_luma, [(n, fpath(n)) for n in film if n not in badn], chunksize=32))
        dark = sorted(n for n, mean, top in lum if top >= 0 and top < 13); topof = {n: top for n, mean, top in lum}; unread = [n for n, mean, top in lum if top < 0]
        if unread: fail(f'{len(unread)} film frames could not be decoded: {fmt_runs(unread)}')
        S['black_candidates'] = len(dark); black_fault, black_ok = [], []
        if dark:
            pf = v10.page_frames(I); fp = dict(zip(plan['film'], plan['film_pages'])) if plan.get('film_pages') else {}
            want = sorted({p for n in dark for p in (fp.get(n) or [pf[n]])}); bc = os.path.join(state, 'blackcheck'); os.makedirs(bc, exist_ok=True)
            env = dict(os.environ); pci = {}
            for line in subprocess.run(['nvidia-smi', '--query-gpu=index,pci.bus_id,memory.used', '--format=csv,noheader,nounits'], capture_output=True, text=True).stdout.strip().splitlines():
                i, bus, mem = [x.strip() for x in line.split(',')]; dom, b, df = bus.lower().split(':'); d, f_ = df.split('.'); pci[int(i)] = (f'pci-{dom[-4:]}_{b}_{d}_{f_}', int(mem))
            g = a.gpu if a.gpu in pci else min(pci, key=lambda k: pci[k][1])
            env.update({'HALDEN_LOCAL': '1', 'HALDEN_CHROME': os.environ['FARM_CHROME'], 'HALDEN_CHROME_ARGS': open(os.path.join(view, 'tools/farm/node/flags.json')).read().strip(), 'HALDEN_REQUIRE_RENDERER': 'NVIDIA', 'DRI_PRIME': pci[g][0], 'MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE': '1'})
            q = (spec['q'] + '&' if spec.get('q') else '') + 'k=%7B%22noTitles%22%3A1%7D'; small = {}
            for i in range(0, len(want), 200):
                part = want[i:i + 200]
                r = subprocess.run(['node', 'tools/render.mjs', 'seq', '--root', f'versions/{snap}', '--frames', ','.join(map(str, part)), '--fps', '24', '--spp', '4', '--w', str(W // 8), '--h', str(H // 8), '--dir', bc, '--fmt', 'png', '--timeout', '3600', '--q', q], env=env, capture_output=True, text=True)
                if r.returncode != 0: log('  the small render for the black check did not end clean: ' + ' | '.join(l for l in r.stdout.splitlines() if 'ERROR' in l)[-300:])
            from PIL import Image
            import numpy as np
            for p in want:
                try: small[p] = float(np.percentile(np.asarray(Image.open(os.path.join(bc, f'f{p:06d}.png')).convert('L'), np.float32), 99.9))
                except Exception: small[p] = None
            for n in dark:
                tops = [small.get(p) for p in (fp.get(n) or [pf[n]])]
                if any(t is None for t in tops): black_fault.append(n)            # could not be checked: not passed
                elif max(tops) >= 26 or max(tops) >= 2 * topof[n] + 6: black_fault.append(n)      # the small render has a picture (over 10 %, or clearly more than the film frame), the film frame has none
                else: black_ok.append(n)
            log(f'black: {len(dark)} film frames are black or nearly so; rendered again at 1/8 size on GPU {g}: {len(black_ok)} are black there too (the film is black at that instant), {len(black_fault)} are NOT')
            if black_fault: fail(f'{len(black_fault)} film frames are black where the film has a picture: {fmt_runs(black_fault)}')
        else: log(f'black: none of the {len(lum)} film frames is black or nearly so')
        S.update({'black_in_the_film_itself': fmt_runs(black_ok) if black_ok else '', 'black_FAULT': black_fault})

    # ---- 5 lost contexts ---------------------------------------------------------------------------------------------------------------------------------------
    try: R = json.load(open(os.path.join(state, 'render_done.json')))
    except Exception: R = {}
    lost = (R.get('events_detail') or {}).get('lost', []); notagain = []
    for e in lost:
        f = e.get('frame', -1)
        if f is None or f < 0: continue
        rec = next((known.get(('p', f'f{f:06d}.{x}')) for x in ('png', 'jpg') if known.get(('p', f'f{f:06d}.{x}'))), None)
        if rec is None or (e.get('sess') and rec.get('sess') == e.get('sess')): notagain.append(f)
    log(f'contexts: {len(lost)} lost during the render' + (f"; frames {[e.get('frame') for e in lost][:20]}: " + ('each rendered again by another browser session' if not notagain else f'NOT rendered again: {notagain}') if lost else ''))
    if notagain: fail(f'a graphics context was lost at frame(s) {notagain} and no other session rendered them')
    if R and not R.get('ok', False): fail(f"the render itself did not end clean: {R.get('why')}, {R.get('missing')} frames missing")
    S.update({'contexts_lost': len(lost), 'contexts_lost_frames': [e.get('frame') for e in lost], 'checks_s': round(time.time() - t2, 1)})

    # ---- 6 encode ----------------------------------------------------------------------------------------------------------------------------------------------
    t3 = time.time(); outs = []
    if a.encode != 'none' and film and not faults:
        from concurrent.futures import ThreadPoolExecutor
        V = os.path.join(view, 'out/video', tag); os.makedirs(V, exist_ok=True); n = len(film); dur = n / 24.0
        # the frames in film order under consecutive numbers (links): the whole film, or a part of it in several runs
        seq = os.path.join(state, 'seq'); os.makedirs(seq, exist_ok=True)
        for x in os.listdir(seq): os.remove(os.path.join(seq, x))
        for k, m in enumerate(film): os.symlink(fpath(m), os.path.join(seq, f's{k:06d}.jpg'))
        src = ['-framerate', '24', '-i', os.path.join(seq, 's%06d.jpg')]
        FF = ['ffmpeg', '-nostdin', '-y', '-loglevel', 'error']
        # tools/encode_v11.sh: the frames are full-range JPEG (BT.601 matrix); the video is limited-range BT.709, which every player shows the same way
        vf = lambda scale, flt: f'scale={scale}in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+{flt},format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv'
        COL = ['-pix_fmt', 'yuv420p', '-color_range', 'tv', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709']
        def smaller(name, w, h):
            """The film brought down to w x h ONCE, LOSSLESS, by many ffmpeg side by side (bringing a frame down is one slow thread: 60 frames a second from
            1080, 12 from 4K, and the small copy needs it twice). Pieces of 96 frames, each its own lossless H.264 file; the encodes then read them in order.
            What the encoder is given is, sample for sample, what it is given when it reads the frames itself."""
            d = os.path.join(state, name); os.makedirs(d, exist_ok=True)
            for x in os.listdir(d): os.remove(os.path.join(d, x))
            parts = [(k, min(96, n - k)) for k in range(0, n, 96)]
            def one(pk):
                k, m = pk; o = os.path.join(d, f'p{k:06d}.mkv')
                r = subprocess.run(FF + ['-framerate', '24', '-start_number', str(k), '-i', os.path.join(seq, 's%06d.jpg'), '-frames:v', str(m), '-vf', vf(f'{w}:{h}:', 'lanczos'), '-c:v', 'libx264', '-preset', 'ultrafast', '-qp', '0', '-threads', '2'] + COL + [o], capture_output=True, text=True)
                return r.returncode, r.stderr[-200:]
            with ThreadPoolExecutor(48) as ex: res = list(ex.map(one, parts))
            bad = [e for rc, e in res if rc != 0]
            if bad: raise RuntimeError(f'bringing the film down to {w}x{h} failed: {bad[0]}')
            lst = os.path.join(d, 'list.txt'); open(lst, 'w').write(''.join(f"file '{os.path.join(d, f'p{k:06d}.mkv')}'\n" for k, m in parts))
            return ['-f', 'concat', '-safe', '0', '-i', lst], d
        # the small copy: 29 MiB in all with 96 kbit/s of sound (a file over 30 MiB does not reach the owner's phone); never more than 8 Mbit/s (a short test)
        vb = int(min(8000, (29 * 8 * 1024 * 1024 / dur - 96000) / 1000)); sm = (1280, 720); plog = os.path.join(state, 'pass_small'); tmpdirs = []
        E = []      # (file, the input, [ffmpeg arguments after the input], what it is)
        if a.encode == 'rough':
            E.append((f'{tag}_rough_silent.mp4', src, ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-threads', '32'], 'tools/rough_v11.sh: H.264 CRF 20, preset medium'))
        elif a.encode == 'hd':
            E.append((f'{tag}_silent.mp4', src, ['-vf', vf('', 'bicubic'), '-c:v', 'libx264', '-crf', '15', '-preset', 'slow', '-refs', '4', '-level', '4.1', '-threads', '32'] + COL, 'tools/encode_v11.sh main: H.264 High 4.1, CRF 15, preset slow, BT.709 limited'))
            E.append((f'{tag}_web_silent.mp4', src, ['-vf', vf('', 'bicubic'), '-c:v', 'libx264', '-crf', '21', '-preset', 'slow', '-refs', '4', '-level', '4.0', '-threads', '32'] + COL, 'tools/encode_v11.sh web: CRF 21, level 4.0'))
        elif a.encode == 'uhd':
            E.append((f'{tag}_uhd_silent.mp4', src, ['-vf', vf('', 'bicubic'), '-c:v', 'libx264', '-profile:v', 'high', '-crf', str(a.crf_uhd), '-preset', 'slow', '-refs', '4', '-level', '5.1', '-threads', '64'] + COL, f'3840x2160 H.264 High 5.1, CRF {a.crf_uhd:g}, preset slow, yuv420p, BT.709 limited'))
        procs = []
        for name, inp, args, what in E:
            out = os.path.join(V, name); procs.append((name, what, out, subprocess.Popen(FF + inp + args + ['-movflags', '+faststart', '-f', 'mp4', out + '.part'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True), time.time()))
        done = []
        try:
            if a.encode == 'uhd':      # the 1920x1080 film made from the 4K frames
                ts = time.time(); in1080, d = smaller('down1080', 1920, 1080); tmpdirs.append(d); name = f'{tag}_uhd1080_silent.mp4'; out = os.path.join(V, name)
                procs.append((name, '1920x1080 made from the 4K frames (Lanczos), H.264 High 4.1, CRF 15, preset slow', out, subprocess.Popen(FF + in1080 + ['-c:v', 'libx264', '-crf', '15', '-preset', 'slow', '-refs', '4', '-level', '4.1', '-threads', '32'] + COL + ['-movflags', '+faststart', '-f', 'mp4', out + '.part'], stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True), ts))
            ts = time.time(); in720, d = smaller('down720', *sm); tmpdirs.append(d); small = f'{tag}_small_silent.mp4'; out = os.path.join(V, small)
            p1 = subprocess.run(FF + in720 + ['-c:v', 'libx264', '-b:v', f'{vb}k', '-preset', 'slow', '-pass', '1', '-passlogfile', plog, '-threads', '24'] + COL + ['-an', '-f', 'mp4', '/dev/null'], capture_output=True, text=True)
            p2 = subprocess.run(FF + in720 + ['-c:v', 'libx264', '-b:v', f'{vb}k', '-preset', 'slow', '-pass', '2', '-passlogfile', plog, '-level', '4.0', '-threads', '24'] + COL + ['-movflags', '+faststart', '-f', 'mp4', out + '.part'], capture_output=True, text=True)
            done.append((small, f'the small copy for the phone: {sm[0]}x{sm[1]} (Lanczos), two passes at {vb} kbit/s (29 MiB with 96 kbit/s of sound)', out, p1.returncode or p2.returncode, (p1.stderr + p2.stderr).strip(), time.time() - ts))
        except RuntimeError as e: fail(str(e))
        for name, what, out, p, ts in procs: o, _ = p.communicate(); done.append((name, what, out, p.returncode, (o or '').strip(), time.time() - ts))
        import shutil
        for d in tmpdirs: shutil.rmtree(d, ignore_errors=True)
        for name, what, out, rc, err, secs in done:
            if rc != 0 or not os.path.exists(out + '.part'): fail(f'encode of {name} failed: {err[-300:]}'); continue
            os.replace(out + '.part', out)
            pr = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=codec_name,profile,level,width,height,pix_fmt,nb_read_packets,avg_frame_rate,color_range,color_space', '-show_entries', 'format=duration,bit_rate,size', '-of', 'json', out], capture_output=True, text=True)
            try: j = json.loads(pr.stdout); st = j['streams'][0]; fm = j['format']
            except Exception: fail(f'{name} cannot be read back by ffprobe'); continue
            info = {'file': name, 'what': what, 'bytes': int(fm['size']), 'mib': round(int(fm['size']) / 2 ** 20, 1), 'mbit_s': round(int(fm['bit_rate']) / 1e6, 2), 'frames': int(st['nb_read_packets']), 'w': st['width'], 'h': st['height'], 'profile': st.get('profile'), 'level': st.get('level'), 'pix_fmt': st.get('pix_fmt'), 'seconds_to_encode': round(secs, 1)}
            outs.append(info); log(f"  {name}: {info['w']}x{info['h']} {info['profile']} level {info['level']} {info['pix_fmt']}, {info['frames']} frames, {info['mib']} MiB = {info['mbit_s']} Mbit/s, {info['seconds_to_encode']} s from its start to its last frame")
            if info['frames'] != n: fail(f"{name} holds {info['frames']} frames, the film has {n}")
            if '_small_' in name and info['bytes'] + dur * 96000 / 8 >= 30 * 2 ** 20: fail(f"{name} is {info['mib']} MiB: with its sound it would pass 30 MiB")
        log(f'encode: {len(outs)} files in {time.time() - t3:.0f} s -> {V}')
    elif a.encode != 'none' and faults: log('encode: NOT DONE, the frames are not all right')
    S.update({'encode_s': round(time.time() - t3, 1), 'video_dir': os.path.join(view, 'out/video', tag), 'videos': outs, 'faults': faults, 'ok': not faults, 'finish_s': round(time.time() - T0, 1), 'ended_utc': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())})
    json.dump(S, open(os.path.join(state, 'finish.json'), 'w'), indent=1)
    log(f'== finish done: OK in {time.time() - T0:.0f} s' if not faults else f'== finish FAILED: {len(faults)} fault(s); the first: {faults[0]}')
    sys.exit(0 if not faults else 1)


if __name__ == '__main__':
    main()
