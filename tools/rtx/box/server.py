"""server.py: the job server of ONE Halden RTX box (a Baseten deployment with one replica and 1 to 8 RTX PRO 6000 cards). 29 Nov 2026 (lab/v11/rtx/README.md).

It does a FIXED set of things. There is no action that runs a command, evaluates code, or reads or writes a path given by the caller: every parameter is a
number, a short name matching [A-Za-z0-9_]+, a list of numbers, a query string for the film's own page address (checked: letters, digits and _ . , = & % -
only), or the film's own source as a tar. That tar is unpacked into a work folder of its own (regular files and folders only, under src/ index.html _tool/
assets/ data/ node_modules/ meta.json) and is only ever SERVED to Chrome as the film's page; the one file under _tool/ (the Mac's tools/render.mjs) is read
as text for its browser flags and never run. The programs that run here are this image's own: drive.mjs, job.py, v10.py, ffmpeg, Chrome.

  GET  /health
  POST /predict {"action": ...}
    info                                      the cards, CPUs, memory, disk, versions, what this image is, the snapshots and jobs it holds
    manifest                                  size and sha256 of every file of assets/ data/ node_modules/ in the image (gzip, base64)
    snap_has   {snap}                         is this snapshot here?
    snap_put   {snap, i, n, data}             one part of a snapshot's tar (base64); the last part checks the tar's sha256 against its name and unpacks it
    job_start  {job: {...}}                   start a job (film | seq | stills): see job.py. The same name with the same description is not started twice
    selftest                                  start the fixed job `selftest`: one small still of the image's own snapshot on every card (follow it with job_status)
    job_status {name, tail}                   where it is, and the end of its log
    job_stop   {name}                         end it (its browsers too)
    job_ls     {name}                         the result files and their sizes
    fetch      {name, file, off, len, bin}    a piece of a result file (base64 in JSON, or the bytes themselves with bin=1)
    job_drop   {name} | tag_drop {tagdir}     delete a job's folder | a tag's frames (this box's own work folders)
"""
import base64, gzip, hashlib, json, os, re, shutil, signal, subprocess, tarfile, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

WORK = os.environ.get('RTX_WORK', '/work')
APP = os.path.dirname(os.path.abspath(__file__))
BASE, BOX, SNAPS, JOBS, TAGS, UP = (os.path.join(WORK, x) for x in ('base', 'box', 'snaps', 'jobs', 'tags', 'up'))
NAME = re.compile(r'^[A-Za-z0-9_]{1,80}$'); HASH = re.compile(r'^[0-9a-f]{64}$'); FILE = re.compile(r'^[A-Za-z0-9_]{1,80}\.[a-z0-9]{1,8}$'); QUERY = re.compile(r'^[A-Za-z0-9_.,=&%\-]{0,400}$')
TOP = ('src', 'index.html', '_tool', 'assets', 'data', 'node_modules', 'meta.json')
STATE = {'ready': False, 'boot': 'starting', 't0': time.time(), 'manifest': None, 'image': {}}
PROCS = {}; LOCK = threading.Lock()


def run(args, t=30, n=4000):
    try:
        p = subprocess.run(args, capture_output=True, text=True, timeout=t); return (p.stdout + p.stderr).strip()[-n:]
    except Exception as e: return 'ERR ' + repr(e)[:200]


def rd(path, n=400):
    try: return open(path).read(n).strip()
    except Exception as e: return 'ERR ' + repr(e)[:120]


def sha(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()


def boot():
    """Once, when the replica starts: the project's big folders out of the image's tar, this image's own tools beside them, the font configuration, the list of files."""
    try:
        for d in (WORK, SNAPS, JOBS, TAGS, UP, BOX, *(os.path.join(WORK, x) for x in ('tmp', 'cache', 'config', 'shadercache', 'fonts', 'fontcache'))): os.makedirs(d, exist_ok=True)
        if not os.path.isdir(BASE):
            STATE['boot'] = 'unpacking the project'; subprocess.run(['tar', '-xf', os.path.join(APP, 'proj.tar'), '-C', WORK], check=True); os.rename(os.path.join(WORK, 'proj'), BASE)
        for f in ('drive.mjs', 'lib.mjs', 'job.py', 'v10.py'): shutil.copyfile(os.path.join(APP, f), os.path.join(BOX, f))
        if not os.path.lexists(os.path.join(BOX, 'node_modules')): os.symlink(os.path.join(BASE, 'node_modules'), os.path.join(BOX, 'node_modules'))
        for d in ('assets', 'data', 'node_modules'):      # the snapshot that came in the image (versions/v11r1): what the self-test renders
            if not os.path.lexists(os.path.join(BASE, 'versions/v11r1', d)): os.symlink(os.path.join(BASE, d), os.path.join(BASE, 'versions/v11r1', d))
        # Fonts, as the B200 farm (tools/farm/node/bootstrap.sh): ONE face, the film's own Barlow Condensed Bold, answering to "DIN Condensed" (the stencil marks on the
        # androids ask for that macOS font), and no hinting, as on the Mac (Linux Chrome hints fully by default and a line of text then ends pixels away).
        shutil.copyfile(os.path.join(BASE, 'assets/fonts/BarlowCondensed-Bold.ttf'), os.path.join(WORK, 'fonts/BarlowCondensed-Bold.ttf'))
        off = '<edit name="hinting" mode="assign"><bool>false</bool></edit><edit name="hintstyle" mode="assign"><const>hintnone</const></edit><edit name="autohint" mode="assign"><bool>false</bool></edit><edit name="antialias" mode="assign"><bool>true</bool></edit><edit name="rgba" mode="assign"><const>none</const></edit><edit name="lcdfilter" mode="assign"><const>lcdnone</const></edit>'
        open(os.path.join(WORK, 'fonts.conf'), 'w').write(f'''<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd">
<fontconfig>
  <dir>{WORK}/fonts</dir><cachedir>{WORK}/fontcache</cachedir>
  <match target="scan"><test name="family"><string>Barlow Condensed</string></test>
    <edit name="family" mode="assign" binding="same"><string>DIN Condensed</string></edit><edit name="fullname" mode="assign" binding="same"><string>DIN Condensed Bold</string></edit></match>
  <match target="pattern">{off}</match>
  <match target="font">{off}</match>
</fontconfig>
''')
        fc = subprocess.run(['fc-list', ':', 'family'], capture_output=True, text=True, env=dict(os.environ, FONTCONFIG_FILE=os.path.join(WORK, 'fonts.conf')))
        STATE['image']['fonts'] = sorted(set(fc.stdout.split('\n')) - {''}); STATE['image']['fonts_err'] = fc.stderr.strip()[:300]
        STATE['boot'] = 'the pick layer'; STATE['image']['pick'] = pick_layer()
        STATE['boot'] = 'listing the image'; m = {}
        for top in ('assets', 'data', 'node_modules'):
            for dp, dn, fn in os.walk(os.path.join(BASE, top)):
                for f in fn:
                    p = os.path.join(dp, f)
                    if os.path.isfile(p) and not os.path.islink(p): m[os.path.relpath(p, BASE)] = [os.path.getsize(p), sha(p)]
        STATE['manifest'] = base64.b64encode(gzip.compress(json.dumps(m, separators=(',', ':')).encode())).decode()
        STATE['image'].update(files=len(m), bytes=sum(v[0] for v in m.values()), manifest_sha=hashlib.sha256(json.dumps(sorted(m.items())).encode()).hexdigest(),
                              tools={f: sha(os.path.join(APP, f)) for f in ('server.py', 'drive.mjs', 'lib.mjs', 'job.py', 'v10.py')}, built=rd(os.path.join(APP, 'image.json'), 2000))
        STATE['ready'] = True; STATE['boot'] = f'ready after {time.time() - STATE["t0"]:.0f} s'
    except Exception as e:
        STATE['boot'] = 'BOOT FAILED: ' + repr(e)[:600]


def pick_layer():
    """More than one card: compile pick.c (the layer that shows a browser ONE card), try it on every number with vulkaninfo, and write which number is which card."""
    vk = os.path.join(WORK, 'vk'); os.makedirs(vk, exist_ok=True); out = {'ok': False, 'dir': vk, 'map': {}}
    cards = {}
    for line in run(['nvidia-smi', '--query-gpu=index,uuid', '--format=csv,noheader']).splitlines():
        try: i, u = [x.strip() for x in line.split(',')]; cards[u.replace('GPU-', '').lower()] = int(i)
        except Exception: pass
    out['cards'] = len(cards)
    if len(cards) <= 1: out['note'] = 'one card: nothing to pin'; json.dump(out, open(os.path.join(vk, 'pick.json'), 'w')); return out
    so = os.path.join(vk, 'libhalden_pick.so')
    c = subprocess.run(['gcc', '-shared', '-fPIC', '-O2', '-o', so, os.path.join(APP, 'pick.c'), '-lpthread'], capture_output=True, text=True)
    out['compile'] = (c.stdout + c.stderr).strip()[-600:] or 'ok'
    json.dump({'file_format_version': '1.0.0', 'layer': {'name': 'VK_LAYER_HALDEN_pick', 'type': 'GLOBAL', 'library_path': so, 'api_version': '1.3.0', 'implementation_version': '1',
               'description': 'shows the application one physical device (HALDEN_VK_PICK)', 'functions': {'vkNegotiateLoaderLayerInterfaceVersion': 'vkNegotiateLoaderLayerInterfaceVersion'}}}, open(os.path.join(vk, 'halden_pick.json'), 'w'))
    icd = next((p for p in ('/etc/vulkan/icd.d/nvidia_icd.json', '/usr/share/vulkan/icd.d/nvidia_icd.json') if os.path.exists(p)), '')
    seen = {}
    for k in range(len(cards)):
        env = dict(os.environ, NODEVICE_SELECT='1', VK_LAYER_PATH=vk, VK_INSTANCE_LAYERS='VK_LAYER_HALDEN_pick', HALDEN_VK_PICK=str(k))
        if icd: env.update(VK_DRIVER_FILES=icd, VK_ICD_FILENAMES=icd)
        try: txt = subprocess.run(['vulkaninfo', '--summary'], capture_output=True, text=True, timeout=60, env=env).stdout
        except Exception as e: txt = ''
        uu = re.findall(r'deviceUUID\s*=\s*([0-9a-f-]+)', txt); seen[k] = uu
        if len(uu) == 1 and uu[0].lower() in cards: out['map'][str(cards[uu[0].lower()])] = k
    out['seen'] = seen; out['ok'] = len(out['map']) == len(cards)
    json.dump(out, open(os.path.join(vk, 'pick.json'), 'w')); return out


def info():
    jobs = {}
    for n in sorted(os.listdir(JOBS)) if os.path.isdir(JOBS) else []:
        try: jobs[n] = json.load(open(os.path.join(JOBS, n, 'status.json'))).get('state')
        except Exception: jobs[n] = '?'
    return {'ready': STATE['ready'], 'boot': STATE['boot'], 'up_s': round(time.time() - STATE['t0']), 'image': STATE['image'],
            'gpus': run(['nvidia-smi', '--query-gpu=index,name,pci.bus_id,memory.total,memory.used,utilization.gpu,power.draw,driver_version', '--format=csv,noheader']),
            'pids': [rd('/sys/fs/cgroup/pids.current'), rd('/sys/fs/cgroup/pids.max')], 'cpu': rd('/sys/fs/cgroup/cpu.max'), 'cpu_stat': rd('/sys/fs/cgroup/cpu.stat', 600), 'nproc': os.cpu_count(), 'mem_max': rd('/sys/fs/cgroup/memory.max'), 'mem_now': rd('/sys/fs/cgroup/memory.current'),
            'df': run(['df', '-B1', '--output=size,avail', WORK]), 'shm': run(['df', '-B1', '--output=size,avail', '/dev/shm']), 'host': rd('/etc/hostname'),
            'versions': {'chrome': run(['/opt/h/chrome-linux64/chrome', '--version']), 'node': run(['node', '--version']), 'ffmpeg': run(['ffmpeg', '-version'], n=100000)[:60],
                         'python': run(['python3', '-c', 'import sys, PIL, numpy; print(sys.version.split()[0], PIL.__version__, numpy.__version__)'])},
            'snaps': sorted(x for x in os.listdir(SNAPS) if HASH.match(x)) if os.path.isdir(SNAPS) else [], 'jobs': jobs, 'tags': sorted(os.listdir(TAGS)) if os.path.isdir(TAGS) else []}


def snap_put(q):
    s, i, n = str(q.get('snap', '')), int(q.get('i', -1)), int(q.get('n', 0))
    if not HASH.match(s) or not (0 <= i < n <= 4096): return {'error': 'bad parameters'}
    if os.path.isdir(os.path.join(SNAPS, s)): return {'have': True}
    d = os.path.join(UP, s); os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, f'{i:05d}.part'), 'wb') as f: f.write(base64.b64decode(q.get('data', '')))
    os.replace(os.path.join(d, f'{i:05d}.part'), os.path.join(d, f'{i:05d}'))
    if any(not os.path.exists(os.path.join(d, f'{k:05d}')) for k in range(n)): return {'got': i}
    with LOCK:
        if os.path.isdir(os.path.join(SNAPS, s)): return {'have': True}
        tarp = os.path.join(UP, s + '.tar'); h = hashlib.sha256()
        with open(tarp, 'wb') as out:
            for k in range(n):
                b = open(os.path.join(d, f'{k:05d}'), 'rb').read(); h.update(b); out.write(b)
        shutil.rmtree(d, ignore_errors=True)
        if h.hexdigest() != s: os.remove(tarp); return {'error': 'the tar does not hash to its name: send it again'}
        stage = os.path.join(SNAPS, s + '.stage'); shutil.rmtree(stage, ignore_errors=True); os.makedirs(stage)
        try:
            with tarfile.open(tarp) as tf:
                for m in tf.getmembers():
                    parts = m.name.split('/')
                    if not (m.isreg() or m.isdir()) or m.name.startswith('/') or '..' in parts or '' in parts or parts[0] not in TOP: raise ValueError('not allowed in a snapshot: ' + m.name[:120])
                tf.extractall(stage, filter='data')
            meta = json.load(open(os.path.join(stage, 'meta.json'))) if os.path.exists(os.path.join(stage, 'meta.json')) else {}
            for top in ('assets', 'data', 'node_modules'):      # the image's own folder, unless the snapshot brings files of its own for it: then a tree of links with those files in place
                over = os.path.join(stage, top); gone = [g for g in meta.get('deleted', []) if isinstance(g, str) and g.split('/')[0] == top and '..' not in g.split('/')]
                if not os.path.isdir(over) and not gone: os.symlink(os.path.join(BASE, top), over); continue
                tree = os.path.join(stage, top + '.tree'); shutil.copytree(os.path.join(BASE, top), tree, copy_function=os.link, symlinks=True)
                for dp, dn, fn in os.walk(over) if os.path.isdir(over) else []:
                    for f in fn:
                        src = os.path.join(dp, f); dst = os.path.join(tree, os.path.relpath(src, over)); os.makedirs(os.path.dirname(dst), exist_ok=True)
                        if os.path.lexists(dst): os.remove(dst)
                        os.replace(src, dst)
                for g in gone:
                    p = os.path.join(tree, os.path.relpath(g, top))
                    if os.path.lexists(p) and not os.path.isdir(p): os.remove(p)
                shutil.rmtree(over, ignore_errors=True); os.rename(tree, over)
            os.rename(stage, os.path.join(SNAPS, s))
        except Exception as e:
            shutil.rmtree(stage, ignore_errors=True); return {'error': 'snapshot not unpacked: ' + repr(e)[:300]}
        finally:
            if os.path.exists(tarp): os.remove(tarp)
    return {'have': True}


def ints(x, lo, hi, nmax):
    if not isinstance(x, list) or len(x) > nmax: raise ValueError('bad list')
    out = [int(v) for v in x]
    if any(not (lo <= v <= hi) for v in out): raise ValueError('number out of range')
    return out


def job_start(q):
    j = q.get('job') or {}; name, kind, snap = str(j.get('name', '')), j.get('kind'), str(j.get('snap', ''))
    if not NAME.match(name) or kind not in ('film', 'seq', 'stills') or not HASH.match(snap): return {'error': 'bad name, kind or snapshot'}
    if not os.path.isdir(os.path.join(SNAPS, snap)): return {'error': 'need snapshot'}
    try:      # every field is rebuilt here from checked numbers and names: nothing of the request is passed on as it came
        o = {'name': name, 'kind': kind, 'snap': snap, 'w': int(j['w']), 'h': int(j['h']), 'spp': int(j['spp']), 'q': str(j.get('q', '')), 'per_gpu': int(j.get('per_gpu', 4)), 'chunk': int(j.get('chunk', 0)),
             'flags': [f for f in j.get('flags', ['nosandbox', 'vulkan', 'c2d', 'shm']) if f in ('nosandbox', 'vulkan', 'c2d', 'shm')]}
        if not (64 <= o['w'] <= 7680 and 64 <= o['h'] <= 4320 and 0 <= o['spp'] <= 512 and 1 <= o['per_gpu'] <= 16 and 0 <= o['chunk'] <= 64 and QUERY.match(o['q'])): raise ValueError('size, samples, browsers per card or query out of range')
        if j.get('gpus') is not None: o['gpus'] = ints(j['gpus'], 0, 15, 16)
        if kind == 'stills':
            o['times'] = [float(t) for t in j['times']]; o['fmt'] = 'jpg' if j.get('fmt') == 'jpg' else 'png'
            if not (1 <= len(o['times']) <= 2000 and all(0 <= t < 1e6 for t in o['times'])): raise ValueError('times')
        else:
            o['frames'] = ints(j['frames'], 0, 10 ** 8, 200000); o['cut'] = ints(j.get('cut') or [0] * len(o['frames']), 0, 1, 200000)
            if not o['frames'] or len(o['cut']) != len(o['frames']): raise ValueError('frames')
        if kind == 'seq': o['fmt'] = 'png' if j.get('fmt') == 'png' else 'jpg'
        if kind == 'film':
            o['weights'] = ints(j['weights'], 1, 4096, 200000); o['film_total'] = int(j['film_total']); o['tagdir'] = str(j['tagdir']); o['enc'] = j.get('enc') if j.get('enc') in ('rough', 'hd', 'uhd', 'none') else 'none'
            o['pieces'] = [ints(p, 0, 10 ** 7, 2) for p in j['pieces']]; o['edges'] = ints(j.get('edges', []), 0, 10 ** 7, 64); o['sheet'] = int(j.get('sheet', 24)); o['vb'] = int(j.get('vb', 650)); o['small'] = 1 if j.get('small', 1) else 0
            o['crf_uhd'] = float(j.get('crf_uhd', 16)); o['segments'] = []
            for s in j['segments']:
                t = {'i': int(s['i']), 'fa': int(s['fa']), 'fb': int(s['fb']), 'film': int(s['film'])}
                if s.get('panels'): t['panels'] = ints(s['panels'], 0, 10 ** 8, 2)
                o['segments'].append(t)
            if not NAME.match(o['tagdir']) or len(o['weights']) != len(o['frames']) or not o['pieces'] or any(len(p) != 2 or p[1] <= p[0] for p in o['pieces']) or not (10 <= o['crf_uhd'] <= 30 and 50 <= o['vb'] <= 20000 and 0 <= o['sheet'] <= 1000): raise ValueError('film description')
    except Exception as e: return {'error': 'bad job: ' + repr(e)[:300]}
    return launch(o)


def launch(o):
    name = o['name']; d = os.path.join(JOBS, name); text = json.dumps(o, sort_keys=True)
    with LOCK:
        if os.path.isdir(d):
            same = rd(os.path.join(d, 'job.json'), 10 ** 8) == text
            try: st = json.load(open(os.path.join(d, 'status.json'))).get('state')
            except Exception: st = '?'
            alive = name in PROCS and PROCS[name].poll() is None
            if same and (alive or st == 'done'): return {'started': False, 'state': st, 'note': 'this very job is here already'}
            if alive: return {'error': 'a job of this name is running with another description: stop it first'}
            shutil.rmtree(d, ignore_errors=True)
        os.makedirs(d); open(os.path.join(d, 'job.json'), 'w').write(text)
        log = open(os.path.join(d, 'log.txt'), 'ab')
        PROCS[name] = subprocess.Popen(['python3', os.path.join(BOX, 'job.py'), d], stdout=log, stderr=subprocess.STDOUT, start_new_session=True, env=dict(os.environ, RTX_WORK=WORK), cwd=BOX)
    return {'started': True}


def selftest():
    """A fixed job: one small still of the snapshot inside the image on EVERY card. tools/rtx/up.sh calls a box fit only when every card has drawn its frame."""
    n = len([l for l in run(['nvidia-smi', '--query-gpu=index', '--format=csv,noheader']).splitlines() if l.strip().isdigit()])
    return launch({'name': 'selftest', 'kind': 'stills', 'snap': '__base__', 'w': 480, 'h': 270, 'spp': 4, 'q': '', 'per_gpu': 1, 'chunk': 0, 'flags': ['nosandbox', 'vulkan', 'c2d', 'shm'], 'times': [6.0] * max(1, n), 'fmt': 'jpg', 'static': 1, 'stamp': int(time.time())})


def job_dir(q):
    name = str(q.get('name', '')); d = os.path.join(JOBS, name)
    return (name, d) if NAME.match(name) and os.path.isdir(d) else (name, None)


def job_status(q):
    name, d = job_dir(q)
    if not d: return {'state': 'unknown'}
    try: st = json.load(open(os.path.join(d, 'status.json')))
    except Exception: st = {'state': 'starting'}
    alive = name in PROCS and PROCS[name].poll() is None
    if not alive and st.get('state') not in ('done', 'failed'): st = dict(st, state='failed', error=st.get('error') or 'the job process is gone (the replica restarted, or it was stopped)')
    n = max(0, min(int(q.get('tail', 4000)), 200000)); tail = ''
    try:
        with open(os.path.join(d, 'log.txt'), 'rb') as f:
            f.seek(0, 2); size = f.tell(); f.seek(max(0, size - n)); tail = f.read().decode('utf8', 'replace')
    except Exception: pass
    return {'status': st, 'state': st.get('state'), 'alive': alive, 'log': tail}


def job_stop(q):
    name, d = job_dir(q); p = PROCS.get(name)
    if not p or p.poll() is not None: return {'stopped': False}
    try: os.killpg(p.pid, signal.SIGTERM); time.sleep(1.0); os.killpg(p.pid, signal.SIGKILL)
    except Exception: pass
    # its browsers are their own process groups: they are found by the folder their profiles are in (job.py gives every job its own; the name was checked above)
    subprocess.run(['pkill', '-9', '-f', os.path.join(WORK, 'tmp', name) + '/'], capture_output=True); shutil.rmtree(os.path.join(WORK, 'tmp', name), ignore_errors=True)
    return {'stopped': True}


def job_ls(q):
    name, d = job_dir(q)
    if not d: return {'error': 'no such job'}
    r = os.path.join(d, 'res'); return {'files': sorted([f, os.path.getsize(os.path.join(r, f))] for f in os.listdir(r) if FILE.match(f) and not f.endswith('.part')) if os.path.isdir(r) else []}


def fetch(q):
    name, d = job_dir(q); f = str(q.get('file', '')); off, ln = int(q.get('off', 0)), int(q.get('len', 1 << 22))
    if not d or not FILE.match(f) or not (0 <= off and 0 < ln <= 64 << 20): return None, {'error': 'bad parameters'}
    p = os.path.join(d, 'res', f)
    if not os.path.isfile(p): return None, {'error': 'no such file'}
    with open(p, 'rb') as fh: fh.seek(off); b = fh.read(ln)
    return b, {'size': os.path.getsize(p), 'off': off, 'n': len(b), 'sha256': hashlib.sha256(b).hexdigest()}


def drop(q, root, key):
    name = str(q.get(key, '')); d = os.path.join(root, name)
    if not NAME.match(name) or not os.path.isdir(d): return {'dropped': False}
    if root == JOBS and name in PROCS and PROCS[name].poll() is None: return {'error': 'running: stop it first'}
    shutil.rmtree(d, ignore_errors=True); PROCS.pop(name, None); return {'dropped': True}


class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def _send(self, o, raw=None, extra=None):
        b = raw if raw is not None else json.dumps(o).encode()
        self.send_response(200); self.send_header('Content-Type', 'application/octet-stream' if raw is not None else 'application/json'); self.send_header('Content-Length', str(len(b)))
        for k, v in (extra or {}).items(): self.send_header(k, v)
        self.end_headers(); self.wfile.write(b)

    def do_GET(self):
        self._send({'ok': True, 'ready': STATE['ready']})

    def do_POST(self):
        try: q = json.loads(self.rfile.read(int(self.headers.get('Content-Length') or 0)) or b'{}')
        except Exception: q = {}
        a = q.get('action', 'info') if isinstance(q, dict) else 'info'
        try:
            if a != 'info' and not STATE['ready']: return self._send({'error': 'not ready: ' + STATE['boot']})
            if a == 'info': self._send(info())
            elif a == 'manifest': self._send({'manifest': STATE['manifest'], 'sha': STATE['image'].get('manifest_sha')})
            elif a == 'snap_has': self._send({'have': bool(HASH.match(str(q.get('snap', ''))) and os.path.isdir(os.path.join(SNAPS, str(q.get('snap')))))})
            elif a == 'snap_put': self._send(snap_put(q))
            elif a == 'job_start': self._send(job_start(q))
            elif a == 'selftest': self._send(selftest())
            elif a == 'job_status': self._send(job_status(q))
            elif a == 'job_stop': self._send(job_stop(q))
            elif a == 'job_ls': self._send(job_ls(q))
            elif a == 'fetch':
                b, meta = fetch(q)
                if b is None: self._send(meta)
                elif q.get('bin'): self._send(None, raw=b, extra={'X-Rtx-Meta': json.dumps(meta)})
                else: self._send(dict(meta, data=base64.b64encode(b).decode()))
            elif a == 'job_drop': self._send(drop(q, JOBS, 'name'))
            elif a == 'tag_drop': self._send(drop(q, TAGS, 'tagdir'))
            else: self._send({'error': 'unknown action'})
        except Exception as e:
            self._send({'error': repr(e)[:500]})

    def log_message(self, *a):
        pass


if __name__ == '__main__':
    threading.Thread(target=boot, daemon=True).start()
    ThreadingHTTPServer(('0.0.0.0', 8000), H).serve_forever()
