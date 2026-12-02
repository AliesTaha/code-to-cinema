#!/usr/bin/env python3
"""job.py: runs ON an RTX box, started by server.py for ONE job folder (its only argument). 29 Nov 2026 (lab/v11/rtx/README.md).

A job is described by <job>/job.json, which server.py wrote from checked numbers and short names. Three kinds:

  film     page frames -> picture and words on all the box's cards (drive.mjs) -> the film's frames (the image's own copy of tools/v10.py assemble) ->
           every frame read back (size, brightness; a black frame is rendered again small to see whether the film is black there) -> each PIECE of the film
           encoded by itself (closed GOPs, MPEG-TS, the same settings for every piece) -> res/: main_<a>_<b>.ts [hd_<a>_<b>.ts], small.ts, frames.json,
           sheet.tar (every 24th frame at full size and the frames either side of three joins), summary.json
  seq      page frames as `tools/render.mjs seq` writes them          -> res/fNNNNNN.jpg|png
  stills   page times as `tools/render.mjs stills` renders them       -> res/sNNNNNN.png|jpg  (in the order of the list)

<job>/status.json says where it is; <job>/log.txt is everything it printed. Nothing here takes a command or a path from the caller.
"""
import argparse, fcntl, glob, json, os, shutil, subprocess, sys, tarfile, threading, time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

WORK = os.environ.get('RTX_WORK', '/work')
BOX = os.path.join(WORK, 'box')
FLAGS = {'nosandbox': '--no-sandbox', 'vulkan': '--use-angle=vulkan', 'c2d': '--disable-accelerated-2d-canvas', 'shm': '--disable-dev-shm-usage'}
T0 = time.time()


def log(*a):
    print(time.strftime('%H:%M:%S', time.gmtime()), *a, flush=True)


def ncpu():
    try:
        q, p = open('/sys/fs/cgroup/cpu.max').read().split()[:2]
        if q != 'max': return max(1, int(int(q) / int(p)))
    except Exception: pass
    return os.cpu_count() or 8


SLOTS = os.path.join(WORK, 'slots'); SMALL = 16      # browsers that stills, sequences and black checks may run at once, beside the one film


def admit(J, kind, need, quiet=False):
    """A box runs ONE film's picture at a time, and at most SMALL browsers of stills, sequences and black checks beside it. Why: two films at once (96 browsers)
    ran the container out of processes on 30 Nov and one of them fell over; with this the second waits its turn ('queued'). The locks are files held by THIS
    process (not passed on to the browsers): they are free again the moment it ends, however it ends. -> the open files to keep until the render is over"""
    os.makedirs(SLOTS, exist_ok=True); held = []
    if kind == 'film':
        f = open(os.path.join(SLOTS, 'film.lock'), 'w')
        try: fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            J.put(state='queued', waiting='another film is being rendered on this box'); log('queued: another film is being rendered on this box'); fcntl.flock(f, fcntl.LOCK_EX)
        return [f]
    need = max(1, min(need, SMALL)); told = False
    while True:
        for k in range(SMALL):
            f = open(os.path.join(SLOTS, f's_{k:02d}.lock'), 'w')
            try: fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB); held.append(f)
            except OSError: f.close()
            if len(held) == need: return held
        for f in held: f.close()
        held = []
        if not told:
            log('waiting: the box is busy with other stills and sequences'); told = True
            if not quiet: J.put(state='queued', waiting='the box is busy with other stills and sequences')
        time.sleep(1.5)


def env_for(job):
    e = dict(os.environ)
    e.update(HALDEN_LOCAL='1', HALDEN_CHROME='/opt/h/chrome-linux64/chrome', HALDEN_REQUIRE_RENDERER='NVIDIA',
             HALDEN_CHROME_ARGS=json.dumps([FLAGS[k] for k in job.get('flags', ['nosandbox', 'vulkan', 'c2d', 'shm'])]),
             FONTCONFIG_FILE=os.path.join(WORK, 'fonts.conf'), TMPDIR=os.path.join(WORK, 'tmp', job['name']), XDG_CACHE_HOME=os.path.join(WORK, 'cache'), XDG_CONFIG_HOME=os.path.join(WORK, 'config'),
             __GL_SHADER_DISK_CACHE='1', __GL_SHADER_DISK_CACHE_PATH=os.path.join(WORK, 'shadercache'), __GL_SHADER_DISK_CACHE_SIZE='17179869184', __GL_SHADER_DISK_CACHE_SKIP_CLEANUP='1', UV_THREADPOOL_SIZE='16', RTX_PICK=os.path.join(WORK, 'vk', 'pick.json'))
    icd = next((p for p in ('/etc/vulkan/icd.d/nvidia_icd.json', '/usr/share/vulkan/icd.d/nvidia_icd.json') if os.path.exists(p)), '')
    if icd: e.update(VK_DRIVER_FILES=icd, VK_ICD_FILENAMES=icd)
    return e


class Job:
    def __init__(self, d):
        self.d = d; self.j = json.load(open(os.path.join(d, 'job.json'))); self.res = os.path.join(d, 'res'); os.makedirs(self.res, exist_ok=True)
        self.lock = threading.Lock(); self.st = {'state': 'starting', 'started': T0, 'name': self.j['name'], 'kind': self.j['kind'], 'steps': {}}; self.put()

    def put(self, **kw):
        with self.lock:
            self.st.update(kw); self.st['now'] = time.time()
            with open(os.path.join(self.d, 'status.json.part'), 'w') as f: json.dump(self.st, f)
            os.replace(os.path.join(self.d, 'status.json.part'), os.path.join(self.d, 'status.json'))

    def step(self, name, t):
        self.st['steps'][name] = round(time.time() - t, 1); self.put()

    def fail(self, why):
        log('JOB FAILED: ' + why); self.put(state='failed', error=why[:2000]); sys.exit(1)

    def drive(self, mode, plan, plates, words, w, h, spp, q, fmt, summary, max_browsers=0, gpus=None, per=None):
        j = self.j; pf = summary.replace('.json', '_plan.json'); json.dump(plan, open(pf, 'w'))
        snap = os.path.join(WORK, 'snaps', j['snap']); rmjs = os.path.join(snap, '_tool', 'render.mjs')
        if j['snap'] == '__base__': snap = os.path.join(WORK, 'base', 'versions', 'v11r1'); rmjs = os.path.join(WORK, 'base', 'tools', 'render.mjs')      # the self-test: the snapshot that came in the image
        cmd = ['node', os.path.join(BOX, 'drive.mjs'), '--mode', mode, '--plan', pf, '--root', snap, '--plates', plates, '--words', words, '--render-mjs', rmjs,
               '--w', str(w), '--h', str(h), '--spp', str(spp), '--per-gpu', str(per or j.get('per_gpu', 4)), '--fmt', fmt, '--summary', summary, '--chunk', str(j.get('chunk', 0)), '--tick', '5']
        if q: cmd += ['--q', q]
        if gpus is None: gpus = j.get('gpus')
        if gpus: cmd += ['--gpus', ','.join(str(int(g)) for g in gpus)]
        if max_browsers: cmd += ['--max-browsers', str(max_browsers)]
        if j.get('static'): cmd += ['--static']
        os.makedirs(os.path.join(WORK, 'tmp', j['name']), exist_ok=True)      # this job's browsers keep their profiles here: server.py finds a stopped job's browsers by it
        r = subprocess.run(cmd, cwd=BOX, env=env_for(j))
        try: S = json.load(open(summary))
        except Exception: S = {}
        if not summary.endswith('blackcheck.json'): self.put(render={k: S.get(k) for k in ('frames_rendered', 'seconds', 'frames_per_min', 'browsers', 'build_s', 'renderer', 'per_browser', 'contexts_lost', 'units', 'longest_unit', 'warning')}, events=S.get('events'))
        return r.returncode, S


def _luma(job):
    """(film frame, mean, brightest, bytes, fault) of a film frame at 1/8 size, luma 0..255; 'brightest' is the 99.9th percentile (tools/farm/multi/node/mfinish.py)."""
    n, p, W, H = job
    from PIL import Image
    import numpy as np
    try:
        b = os.path.getsize(p); im = Image.open(p)
        if im.size != (W, H): return n, -1.0, -1.0, b, f'{im.size[0]}x{im.size[1]}, not {W}x{H}'
        if im.format != 'JPEG': return n, -1.0, -1.0, b, 'not a JPEG'
        im.draft('L', (W // 8, H // 8)); a = np.asarray(im.convert('L'), np.float32)
        return n, float(a.mean()), float(np.percentile(a, 99.9)), b, ''
    except Exception as e: return n, -1.0, -1.0, 0, 'cannot be decoded: ' + repr(e)[:80]


def runs(xs):
    out = []
    for x in sorted(xs):
        if out and x == out[-1][1]: out[-1][1] = x + 1
        else: out.append([x, x + 1])
    return out


def fmt_runs(xs): return ', '.join(f'{a}-{b - 1}' if b - a > 1 else str(a) for a, b in runs(xs)[:40])


def why_of(R):
    """The first reason a browser gave for stopping (a page that was not built says what the page said)."""
    ev = R.get('events') or []
    return ('; the first browser that stopped said: ' + str(ev[0].get('why'))[:1500]) if ev else ''


def film(J):
    j = J.j; W, H, spp = j['w'], j['h'], j['spp']; n_cpu = ncpu()
    tagdir = os.path.join(WORK, 'tags', j['tagdir']); F = os.path.join(tagdir, 'out', 'frames'); PL, WD, FI = (os.path.join(F, x) for x in ('x_plates', 'x_words', 'final_x'))
    for d in (PL, WD, FI): os.makedirs(d, exist_ok=True)
    pieces = [tuple(p) for p in j['pieces']]; film_frames = [n for a, b in pieces for n in range(a, b)]
    sys.path.insert(0, BOX)
    import v10
    v10.HERE = tagdir
    def _link(src, dst):      # (the Mac clones; here a hard link: the frames of a box are thrown away with the box)
        if os.path.exists(dst): os.remove(dst)
        os.link(src, dst)
    v10._clone = _link
    I = {'segments': j['segments'], 'frames': j['film_total']}
    pf = v10.page_frames(I); three = {}
    for s in I['segments']:
        if s.get('panels'):
            for k in range(s['fb'] - s['fa']): three[s['film'] + k] = [s['fa'] + k] + [p + k for p in s['panels']]
    pages_of = lambda n: three.get(n) or [pf[n]]

    # ---- 1 picture and words ---------------------------------------------------------------------------------------------------------------------------
    t = time.time(); J.put(state='rendering', frames_total=len(j['frames']))
    q = (j['q'] + '&' if j.get('q') else '') + 'k=%7B%22noTitles%22%3A1%7D'
    gate = admit(J, 'film', 0); t = time.time(); J.put(state='rendering', waiting='')
    rc, R = J.drive('film', {'frames': j['frames'], 'weights': j['weights'], 'cut': j['cut']}, PL, WD, W, H, spp, q, 'jpg', os.path.join(J.d, 'render.json'), per=min(6, int(j.get('per_gpu', 4))))
    for f in gate: f.close()
    J.step('render', t)
    if rc != 0: J.fail(f"the render did not end clean: {R.get('missing', '?')} frames missing, failed {R.get('failed_frames')}" + why_of(R))
    lost = [e for e in R.get('events', []) if e.get('lost_context')]
    log(f"render: {R.get('frames_rendered')} frames in {R.get('seconds')} s = {R.get('frames_per_min')} frames/min on {R.get('browsers')} browsers; browsers that died {len(R.get('events', []))}, contexts lost {len(lost)} (every frame in hand was rendered again by a fresh browser, or the render would have failed)")

    # ---- 2 the film's frames ---------------------------------------------------------------------------------------------------------------------------
    t = time.time(); J.put(state='assembling'); bad = 0
    import multiprocessing
    try: multiprocessing.set_start_method('fork', force=True)
    except Exception as e: log('could not set the fork start method:', e)
    for a, b in runs(film_frames):
        bad += v10.assemble('x', I, argparse.Namespace(words_tag='', out_tag='', from_film=a, to_film=b, jobs=min(64, n_cpu)))
    J.step('assemble', t)
    if bad: J.fail(f'assemble: {bad} film frames are missing a plate, are a JPEG of a JPEG or are not JPEG (see the log)')

    # ---- 3 every frame read back -----------------------------------------------------------------------------------------------------------------------
    t = time.time(); J.put(state='checking'); fpath = lambda n: os.path.join(FI, f'f{n:06d}.jpg')
    with ProcessPoolExecutor(max_workers=min(64, n_cpu)) as ex: lum = list(ex.map(_luma, [(n, fpath(n), W, H) for n in film_frames], chunksize=16))
    faults = [(n, why) for n, m, top, b, why in lum if why]
    if faults: J.fail(f'{len(faults)} film frames are not whole JPEGs of {W}x{H}: ' + '; '.join(f'{n}: {why}' for n, why in faults[:10]))
    topof = {n: top for n, m, top, b, why in lum}; dark = sorted(n for n in film_frames if topof[n] < 13); black_ok, black_fault = [], []
    def blackcheck():      # black or nearly so: is the FILM black at that instant? The same page frames again at 1/8 size, 4 samples, in a fresh browser
        want = sorted({p for n in dark for p in pages_of(n)}); bc = os.path.join(J.d, 'blackcheck'); shutil.rmtree(bc, ignore_errors=True); os.makedirs(bc)
        nb = max(1, min(8, len(want) // 24)); gate = admit(J, 'small', nb, quiet=True)
        J.drive('seq', {'frames': want}, bc, bc, W // 8, H // 8, 4, q, 'png', os.path.join(J.d, 'blackcheck.json'), max_browsers=nb, per=1)
        for f in gate: f.close()
        from PIL import Image
        import numpy as np
        small = {}
        for p in want:
            try: small[p] = float(np.percentile(np.asarray(Image.open(os.path.join(bc, f'f{p:06d}.png')).convert('L'), np.float32), 99.9))
            except Exception: small[p] = None
        for n in dark:
            tops = [small.get(p) for p in pages_of(n)]
            if any(x is None for x in tops): black_fault.append(n)
            elif max(tops) >= 26 or max(tops) >= 2 * topof[n] + 6: black_fault.append(n)
            else: black_ok.append(n)
        log(f'black: {len(dark)} film frames are black or nearly so; rendered again at 1/8 size: {len(black_ok)} are black there too (the film is black at that instant), {len(black_fault)} are NOT')
    bct = None
    if dark: bct = threading.Thread(target=blackcheck); bct.start()      # (it takes a page build: it runs while the pieces are encoded, and is waited for before the job says done)
    else: log(f'black: none of the {len(lum)} film frames is black or nearly so')
    J.step('check', t)

    # ---- 4 encode: every piece by itself, closed GOPs, the same settings; the joins are made on the Mac without encoding again --------------------------
    t = time.time(); J.put(state='encoding'); enc = j.get('enc', 'none'); outs = []
    vf = lambda scale, flt: f'scale={scale}in_range=full:in_color_matrix=bt601:out_range=tv:out_color_matrix=bt709:flags=accurate_rnd+full_chroma_int+{flt},format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv'
    COL = ['-pix_fmt', 'yuv420p', '-color_range', 'tv', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709']
    E = {'rough': [('main', ['-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p'])],      # tools/rough_v11.sh
         'hd': [('main', ['-vf', vf('', 'bicubic'), '-c:v', 'libx264', '-crf', '15', '-preset', 'slow', '-refs', '4', '-level', '4.1'] + COL)],      # tools/encode_v11.sh, the main file
         'uhd': [('main', ['-vf', vf('', 'bicubic'), '-c:v', 'libx264', '-profile:v', 'high', '-crf', str(j.get('crf_uhd', 16)), '-preset', 'slow', '-refs', '4', '-level', '5.1'] + COL),      # tools/farm/multi: 3840x2160 High 5.1
                 ('hd', ['-vf', vf('1920:1080:', 'lanczos'), '-c:v', 'libx264', '-crf', '15', '-preset', 'slow', '-refs', '4', '-level', '4.1'] + COL)]}.get(enc, [])      # 1920x1080 made from the 4K frames
    TS = ['-muxdelay', '0', '-muxpreload', '0', '-f', 'mpegts']
    src = lambda a, b: ['-framerate', '24', '-start_number', str(a), '-i', os.path.join(FI, 'f%06d.jpg'), '-frames:v', str(b - a)]
    if E:
        par = max(1, min(len(pieces) * len(E), n_cpu // 6)); thr = max(4, min(32, n_cpu // par))
        def one(job):
            kind, args, a, b = job; out = os.path.join(J.res, f'{kind}_{a:06d}_{b:06d}.ts'); t1 = time.time()
            if os.path.exists(out): return kind, a, b, 0, '', 0.0
            p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error'] + src(a, b) + args + ['-threads', str(thr)] + TS + [out + '.part'], capture_output=True, text=True)
            if p.returncode == 0: os.replace(out + '.part', out)
            return kind, a, b, p.returncode, (p.stderr or '')[-300:], time.time() - t1
        with ThreadPoolExecutor(max_workers=par) as ex:
            for kind, a, b, rc, err, secs in ex.map(one, [(kind, args, a, b) for a, b in pieces for kind, args in E]):
                outs.append([kind, a, b, rc, round(secs, 1)])
                if rc != 0: J.fail(f'encode of {kind} {a}-{b} failed: {err}')
        t_small = time.time()
        if j.get('small', 1):
            # The small copy for the phone (1280x720, two passes; the caller sized it for the WHOLE film: 29 MiB with 96 kbit/s of sound). A two-pass encode of a whole
            # film gives every stretch the bits its picture needs. The same is done here piece by piece, so that the pieces can be encoded side by side (one
            # two-pass encode of the film took five minutes here, the pieces take a few seconds): what a piece weighs in the constant-quality encode just made
            # IS its need, so each piece gets that share of this box's bits (this box's share of the film's bits is its share of the film's frames).
            ref = 'hd' if enc == 'uhd' else 'main'; size = {p: os.path.getsize(os.path.join(J.res, f'{ref}_{p[0]:06d}_{p[1]:06d}.ts')) for p in pieces}; tot = max(1, sum(size.values()))
            bits = 0.97 * int(j.get('vb', 650)) * 1000 * len(film_frames) / 24; svf = vf('1280:720:', 'lanczos'); pre = 'medium' if enc == 'rough' else 'slow'
            def small(p):
                a, b = p; out = os.path.join(J.res, f'small_{a:06d}_{b:06d}.ts'); t1 = time.time(); vbp = int(max(40, min(12000, bits * size[p] / tot / ((b - a) / 24) / 1000))); plog = os.path.join(J.d, f'pass_{a:06d}')
                if os.path.exists(out): return 'small', a, b, 0, '', 0.0
                p1 = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error'] + src(a, b) + ['-vf', svf, '-c:v', 'libx264', '-b:v', f'{vbp}k', '-preset', pre, '-pass', '1', '-passlogfile', plog, '-threads', '4'] + COL + ['-an', '-f', 'mpegts', '/dev/null'], capture_output=True, text=True)
                p2 = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error'] + src(a, b) + ['-vf', svf, '-c:v', 'libx264', '-b:v', f'{vbp}k', '-preset', pre, '-pass', '2', '-passlogfile', plog, '-level', '4.0', '-threads', '4'] + COL + TS + [out + '.part'], capture_output=True, text=True)
                if p1.returncode == 0 and p2.returncode == 0: os.replace(out + '.part', out)
                return 'small', a, b, p1.returncode or p2.returncode, ((p1.stderr or '') + (p2.stderr or ''))[-300:], time.time() - t1
            with ThreadPoolExecutor(max_workers=max(1, n_cpu // 4)) as ex:
                for kind, a, b, rc, err, secs in ex.map(small, pieces):
                    outs.append([kind, a, b, rc, round(secs, 1)])
                    if rc != 0: J.fail(f'encode of the small copy {a}-{b} failed: {err}')
        log(f'encoded {len(pieces)} pieces x {len(E)} ({enc}) in {t_small - t:.0f} s ({par} at a time, {thr} threads each) and the small copy in {time.time() - t_small:.0f} s')
    J.step('encode', t)
    if bct: bct.join()
    black_fault += [n for n in dark if n not in black_ok and n not in black_fault]      # a dark frame that could not be checked has not passed
    rows = [[n, pages_of(n), round(m, 3), round(top, 2), b, 1 if n in black_fault else 0] for n, m, top, b, why in lum]
    json.dump({'columns': ['film frame', 'page frames', 'mean luma 0..255 at 1/8 size', '99.9th percentile luma', 'bytes of the JPEG', 'black where the film has a picture'], 'rows': rows,
               'black_in_the_film_itself': fmt_runs(black_ok), 'black_FAULT': black_fault, 'contexts_lost': lost}, open(os.path.join(J.res, 'frames.json'), 'w'))
    if black_fault: J.fail(f'{len(black_fault)} film frames are black where the film has a picture: {fmt_runs(black_fault)}')

    # ---- 5 for the director's eyes: every 24th film frame at full size, and the frames either side of three joins ---------------------------------------
    t = time.time(); every = int(j.get('sheet', 24)); keep = [n for n in film_frames if every and n % every == 0]; edges = [n for n in j.get('edges', []) if n in set(film_frames)]
    with tarfile.open(os.path.join(J.res, 'sheet.tar.part'), 'w', dereference=True) as tf:      # (the film's frames are links to plates, and a frame can be in both sets: the bytes, not links)
        for n in keep: tf.add(fpath(n), arcname=f'every/f{n:06d}.jpg')
        for n in edges: tf.add(fpath(n), arcname=f'edges/f{n:06d}.jpg')
    os.replace(os.path.join(J.res, 'sheet.tar.part'), os.path.join(J.res, 'sheet.tar')); J.step('sheet', t)
    S = {'ok': True, 'film_frames': len(film_frames), 'pieces': len(pieces), 'w': W, 'h': H, 'spp': spp, 'enc': enc, 'steps_s': J.st['steps'], 'seconds_total': round(time.time() - T0, 1), 'render': R, 'encodes': outs,
         'black_candidates': len(dark), 'black_in_the_film_itself': fmt_runs(black_ok), 'contexts_lost': len(lost), 'cpus': n_cpu}
    json.dump(S, open(os.path.join(J.res, 'summary.json'), 'w'), indent=1)
    log(f"== job done: {len(film_frames)} film frames, render {J.st['steps'].get('render')} s, assemble {J.st['steps'].get('assemble')} s, check {J.st['steps'].get('check')} s, encode {J.st['steps'].get('encode')} s, {S['seconds_total']} s in all")
    J.put(state='done')


def frames(J):
    j = J.j; kind = j['kind']; t = time.time(); J.put(state='rendering', frames_total=len(j['times'] if kind == 'stills' else j['frames']))
    plan = {'times': j['times']} if kind == 'stills' else {'frames': j['frames'], 'cut': j.get('cut')}; n = len(j['times'] if kind == 'stills' else j['frames'])
    mb = n if kind == 'stills' else max(1, (n + 11) // 12); cards = max(1, len([l for l in subprocess.run(['nvidia-smi', '--query-gpu=index', '--format=csv,noheader'], capture_output=True, text=True).stdout.split() if l.isdigit()]))
    mb = min(mb, cards * int(j.get('per_gpu', 1)), SMALL); gate = admit(J, 'small', mb); t = time.time(); J.put(state='rendering', waiting='')
    rc, R = J.drive(kind, plan, J.res, J.res, j['w'], j['h'], j['spp'], j.get('q', ''), j.get('fmt', 'png' if kind == 'stills' else 'jpg'), os.path.join(J.d, 'render.json'), max_browsers=mb)
    for f in gate: f.close()
    J.step('render', t); json.dump({'ok': rc == 0, 'render': R, 'seconds_total': round(time.time() - T0, 1)}, open(os.path.join(J.d, 'summary.json'), 'w'), indent=1)
    if rc != 0: J.fail(f"the render did not end clean: {R.get('missing', '?')} missing {R.get('missing_names', [])[:12]}, failed {R.get('failed_frames')}" + why_of(R))
    log(f"== job done: {R.get('frames_rendered')} frames in {R.get('seconds')} s on {R.get('browsers')} browsers"); J.put(state='done')


if __name__ == '__main__':
    J = Job(sys.argv[1])
    try:
        try: (film if J.j['kind'] == 'film' else frames)(J)
        finally: shutil.rmtree(os.path.join(WORK, 'tmp', J.j['name']), ignore_errors=True)
    except SystemExit: raise
    except Exception as e:
        import traceback; traceback.print_exc(); J.fail('job.py: ' + repr(e)[:500])
