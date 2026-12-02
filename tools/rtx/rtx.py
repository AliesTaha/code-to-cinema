#!/usr/bin/env python3
"""rtx.py: the Mac side of the film's render farm on RTX PRO 6000 cards (Baseten, workspace `parsed`). 29 Nov 2026. Use the shell commands beside it:

  tools/rtx/up.sh [cards]        make the farm ready (8 by default: one box of eight cards; 16: two boxes). Builds and deploys the image if there is none.
  tools/rtx/film.sh <snapshot> <tag> --rough | --hd | --uhd [--audio <wav>] [--only <shots>] [--from-film a --to-film b] [--keep]
  tools/rtx/stills.sh --root <tree> --times 6,1908 [--w --h --spp --q --fmt png|jpg] --prefix <path>
  tools/rtx/seq.sh    --root <tree> --frames 120,455,9000-9023 --dir <folder> [--w --h --spp --q --fmt jpg|png]
  tools/rtx/status.sh            what is deployed, replicas, what it has cost
  tools/rtx/down.sh              every box to zero replicas; confirms with the API

A BOX is one Baseten deployment of the model `halden-rtx-farm` with exactly one replica: a machine with 1 to 8 cards that renders, assembles and encodes its
share of a film on its own disk (tools/rtx/box/: server.py, job.py, drive.mjs, pick.c). Everything is in lab/v11/rtx/README.md.

The key of ~/.trussrc is read here and sent only in the Authorization header to api.baseten.co and model-<id>.api.baseten.co. It is never printed or stored.
"""
import argparse, base64, builtins, configparser, fcntl, gzip, hashlib, io, json, math, os, re, shutil, subprocess, sys, tarfile, threading, time, urllib.error, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FARM = os.path.join(ROOT, 'lab/v11/rtx/farm'); TRUSS = os.path.join(FARM, 'truss'); BOXSRC = os.path.join(ROOT, 'tools/rtx/box')
MODEL_NAME = 'halden-rtx-farm'; PRICE = 4.00      # dollars a card-hour
TYPES = {1: 'RTX-PRO-6000', 2: 'RTX-PRO-6000:2', 4: 'RTX-PRO-6000:4', 8: 'RTX-PRO-6000:8'}
OTHERS = ('halden-rtx-bench', 'halden-hw-bench-rtx6000')      # the other models of this work whose cards count towards the cap of 16
CAP = 32; FPS = 24      # (the director, 30 Nov 02:20: the farm runs at 16 cards; 32 only for the minutes in which a new image is brought up BESIDE the old boxes)
PY = sys.executable


def now(): return time.strftime('%H:%M:%S')


def say(*a): print(now(), *a, flush=True)


def _key():
    c = configparser.ConfigParser(); c.read(os.path.expanduser('~/.trussrc')); return c['parsed']['api_key']


def _req(url, body=None, method=None, timeout=120, raw=False):
    assert url.startswith('https://api.baseten.co/') or re.match(r'^https://model-[a-z0-9]+\.api\.baseten\.co/', url), 'the key goes nowhere else'
    r = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), method=method, headers={'Authorization': 'Api-Key ' + _key(), 'Content-Type': 'application/json'})
    with urllib.request.urlopen(r, timeout=timeout) as f:
        b = f.read()
        return (b, f.headers) if raw else json.loads(b)


def api(method, path, body=None, timeout=60):
    return _req('https://api.baseten.co/v1' + path, body, method, timeout)


def jload(p, d=None):
    try: return json.load(open(p))
    except Exception: return d


def jsave(p, o):
    os.makedirs(os.path.dirname(p), exist_ok=True); json.dump(o, open(p + '.part', 'w'), indent=1); os.replace(p + '.part', p)


def ledger(ev, **kw):
    os.makedirs(FARM, exist_ok=True)
    with open(os.path.join(FARM, 'ledger.jsonl'), 'a') as f: f.write(json.dumps(dict(t=round(time.time()), at=time.strftime('%d %b %H:%M:%S'), ev=ev, **kw)) + '\n')


def sha_file(p):
    h = hashlib.sha256()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''): h.update(b)
    return h.hexdigest()


# ================================================================ the farm: model, boxes ===================================================================
class Box:
    def __init__(self, model, dep, cards, typ=''):
        self.model, self.dep, self.cards, self.type = model, dep, cards, typ; self.url = f'https://model-{model}.api.baseten.co/deployment/{dep}/predict'; self.binary = None

    def call(self, body, timeout=120, tries=4):
        last = None
        for k in range(tries):
            try: return _req(self.url, body, 'POST', timeout)
            except Exception as e:
                last = e; time.sleep(1.5 * (k + 1))
        raise RuntimeError(f'box {self.dep} does not answer ({body.get("action")}): {repr(last)[:200]}')

    def fetch(self, name, file, off, ln):
        """A piece of a result file: the bytes themselves if the gateway passes them, else base64 in JSON. The sha256 of the piece is checked either way."""
        for k in range(5):
            try:
                if self.binary is not False:
                    b, h = _req(self.url, {'action': 'fetch', 'name': name, 'file': file, 'off': off, 'len': ln, 'bin': 1}, 'POST', 300, raw=True)
                    meta = h.get('X-Rtx-Meta')
                    if meta and hashlib.sha256(b).hexdigest() == json.loads(meta)['sha256']: self.binary = True; return b
                    if self.binary is None: self.binary = False      # the gateway did not hand the bytes through as they were: base64 from now on
                    else: raise RuntimeError('a piece came back damaged')
                r = _req(self.url, {'action': 'fetch', 'name': name, 'file': file, 'off': off, 'len': ln}, 'POST', 300)
                if 'data' not in r: raise RuntimeError(str(r)[:200])
                b = base64.b64decode(r['data'])
                if hashlib.sha256(b).hexdigest() != r['sha256']: raise RuntimeError('a piece came back damaged')
                return b
            except Exception as e:
                last = e; time.sleep(1.5 * (k + 1))
        raise RuntimeError(f'fetch {file} from box {self.dep}: {repr(last)[:200]}')

    def download(self, name, file, size, dst, chunk=24 << 20, par=8):
        offs = list(range(0, size, chunk)) or [0]; os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(dst + '.part', 'wb') as f:
            if size: f.truncate(size)
            lock = threading.Lock()
            def one(off):
                b = self.fetch(name, file, off, min(chunk, size - off)) if size else b''
                with lock: f.seek(off); f.write(b)
            if len(offs) > 1 and self.binary is None: one(offs[0]); offs = offs[1:]      # the first piece settles how pieces travel
            with ThreadPoolExecutor(max_workers=par) as ex: list(ex.map(one, offs))
        os.replace(dst + '.part', dst)


def farm_file(): return os.path.join(FARM, 'farm.json')


def farm(): return jload(farm_file(), {'model': '', 'boxes': {}})


def model_id(F=None):
    F = F or farm()
    if F.get('model'): return F['model']
    for m in api('GET', '/models').get('models', []):
        if m.get('name') == MODEL_NAME: F['model'] = m['id']; jsave(farm_file(), F); return m['id']
    return ''


def deployments(mid):
    try: return api('GET', f'/models/{mid}/deployments').get('deployments', [])
    except urllib.error.HTTPError as e:
        if e.code == 404: return []
        raise


def cards_of(d):
    m = re.search(r'RTX-PRO-6000(?::(\d))?', d.get('instance_type_name') or ''); return int(m.group(1) or 1) if m else 0


def is_up(d): return d.get('status') not in ('INACTIVE', 'BUILD_FAILED', 'DEPLOY_FAILED', 'FAILED', 'BUILD_STOPPED') and not (d.get('status') == 'SCALED_TO_ZERO')


def cards_held():
    """Every card this work holds or has asked for, by the API: the farm's boxes and the other models of this work. -> (total, text)"""
    tot, parts = 0, []
    for m in api('GET', '/models').get('models', []):
        if m.get('name') == MODEL_NAME or m.get('name') in OTHERS:
            for d in deployments(m['id']):
                if d.get('status') in ('INACTIVE', 'BUILD_FAILED', 'DEPLOY_FAILED', 'FAILED', 'BUILD_STOPPED'): continue
                n = cards_of(d) * max(d.get('active_replica_count') or 0, (d.get('autoscaling_settings') or {}).get('min_replica') or 0, 1 if d.get('status') in ('BUILDING', 'DEPLOYING', 'LOADING_MODEL', 'UPDATING', 'WAKING_UP') else 0)
                if n: tot += n; parts.append(f"{m['name']}/{d['id']} {n}")
    return tot, ', '.join(parts) or 'none'


ASM = ('page_frames', '_np', '_hash12', '_grain', '_compose', '_to_jpeg', '_clone', '_tile', 'assemble', '_runs')


def asm_hash():
    """What a box uses of tools/v10.py: the text of the functions that lay the words over the picture and build the film's frames, and the module's constants.
    A change anywhere else in that file (the cut list, the render calls, the options) does not make a box stale."""
    import ast as _ast
    src = open(os.path.join(ROOT, 'tools/v10.py')).read(); h = hashlib.sha256()
    for n in _ast.parse(src).body:
        if (isinstance(n, _ast.FunctionDef) and n.name in ASM) or isinstance(n, (_ast.Assign, _ast.Import, _ast.ImportFrom)): h.update((_ast.get_source_segment(src, n) or '').encode())
    return h.hexdigest()[:16]


def image_hash():
    """What a box is made of: the box's own tools, the two project tools it carries (tools/v10.py for the assembly, tools/farm/fast/lib.mjs for the browser's
    command line) and the build recipe. A deployment made from other bytes is stale and is not used."""
    h = hashlib.sha256()
    for p in [os.path.join(BOXSRC, f) for f in ('server.py', 'job.py', 'drive.mjs', 'pick.c')] + [os.path.join(ROOT, 'tools/farm/fast/lib.mjs'), os.path.join(BOXSRC, 'config.yaml')]:
        h.update(os.path.basename(p).encode()); h.update(open(p, 'rb').read())
    h.update(asm_hash().encode())
    t = os.path.join(TRUSS, 'data/proj.tar'); st = os.stat(t); h.update(f'{st.st_size}'.encode())
    return h.hexdigest()[:16]


def push(typ):
    """Build the truss folder (lab/v11/rtx/farm/truss) from the sources and push it as a NEW deployment of the given instance type. -> deployment id"""
    H = image_hash(); data = os.path.join(TRUSS, 'data'); os.makedirs(data, exist_ok=True)
    assert os.path.exists(os.path.join(data, 'proj.tar')), 'lab/v11/rtx/farm/truss/data/proj.tar is missing (the project tar: see README, "the image")'
    for f in ('server.py', 'job.py', 'drive.mjs', 'pick.c'): shutil.copyfile(os.path.join(BOXSRC, f), os.path.join(data, f))
    shutil.copyfile(os.path.join(ROOT, 'tools/v10.py'), os.path.join(data, 'v10.py')); shutil.copyfile(os.path.join(ROOT, 'tools/farm/fast/lib.mjs'), os.path.join(data, 'lib.mjs'))
    for f in os.listdir(data):
        if f not in ('server.py', 'job.py', 'drive.mjs', 'pick.c', 'v10.py', 'lib.mjs', 'proj.tar', 'image.json'): os.remove(os.path.join(data, f))
    json.dump({'image': H, 'built': time.strftime('%d %b %Y %H:%M:%S'), 'type': typ}, open(os.path.join(data, 'image.json'), 'w'))
    cfg = open(os.path.join(BOXSRC, 'config.yaml')).read().replace('__INSTANCE_TYPE__', typ); open(os.path.join(TRUSS, 'config.yaml'), 'w').write(cfg)
    os.makedirs(os.path.join(FARM, 'logs'), exist_ok=True); logf = os.path.join(FARM, 'logs', f'push_{time.strftime("%H%M%S")}.log')
    say(f'pushing the image {H} as a new {typ} deployment (the upload is about 1.1 GB: 2 to 3 minutes; then the build, about 3) ...')
    p = subprocess.run(['truss', 'push', '.', '--remote', 'parsed', '--model-name', MODEL_NAME, '--no-wait'], cwd=TRUSS, capture_output=True, text=True)
    out = p.stdout + p.stderr; open(logf, 'w').write(out)
    m, d = re.search(r'Model ID:\s*(\w+)', out), re.search(r'Deployment ID:\s*(\w+)', out)
    if p.returncode != 0 or not m or not d: sys.exit(f'the push failed: see {os.path.relpath(logf, ROOT)}\n' + out[-800:])
    F = farm(); F['model'] = m.group(1); F.setdefault('boxes', {})[d.group(1)] = {'type': typ, 'cards': next(k for k, v in TYPES.items() if v == typ), 'image': H, 'v10_asm': asm_hash(), 'pushed': time.strftime('%d %b %H:%M:%S')}
    jsave(farm_file(), F); ledger('push', dep=d.group(1), type=typ, cards=F['boxes'][d.group(1)]['cards'], image=H); return d.group(1)


def wait_ready(mid, deps, limit=1500):
    """Until every one of these deployments is ACTIVE and its server says it is ready. -> the boxes"""
    t0 = time.time(); last = {}; boxes = {}; F = farm()
    while time.time() - t0 < limit:
        ds = {d['id']: d for d in deployments(mid)}
        for dep in deps:
            d = ds.get(dep, {}); st = d.get('status')
            if st != last.get(dep):
                say(f'  box {dep}: {st}, replicas {d.get("active_replica_count")}'); last[dep] = st
                if st in ('DEPLOYING', 'ACTIVE', 'LOADING_MODEL', 'WAKING_UP') and not F['boxes'].get(dep, {}).get('sched_logged'):
                    ledger('sched', dep=dep, cards=cards_of(d)); F['boxes'].setdefault(dep, {})['sched_logged'] = True; jsave(farm_file(), F)
            if st and 'FAILED' in st: sys.exit(f'box {dep}: {st}. truss model-logs --remote parsed --model-id {mid} --deployment-id {dep}')
            if st == 'ACTIVE' and dep not in boxes:
                b = Box(mid, dep, cards_of(d), d.get('instance_type_name', ''))
                try: i = _req(b.url, {'action': 'info'}, 'POST', 60)
                except Exception: continue
                if i.get('ready'):
                    boxes[dep] = b; say(f"  box {dep} answers: {b.cards} card(s), image {((i.get('image') or {}).get('built') or '')[:60]}, {i.get('boot')}; pinning: {'ok ' + json.dumps((i['image'].get('pick') or {}).get('map')) if (i['image'].get('pick') or {}).get('ok') else (i['image'].get('pick') or {}).get('note') or 'NOT WORKING ' + str((i['image'].get('pick') or {}).get('compile'))[:200]}")
                    if not F['boxes'].get(dep, {}).get('up_logged'): ledger('up', dep=dep, cards=b.cards, type=F['boxes'].get(dep, {}).get('type')); F['boxes'].setdefault(dep, {})['up_logged'] = True; jsave(farm_file(), F)
                elif 'FAILED' in str(i.get('boot')): sys.exit(f'box {dep} did not start: {i.get("boot")}')
        if len(boxes) == len(deps): return [boxes[d] for d in deps]
        time.sleep(5)
    sys.exit('the boxes did not come up in time: ' + json.dumps(last))


def local_tools(film):
    """sha256 of the tools a box must have been built from to be used: its own, the browser's command line (tools/farm/fast/lib.mjs), and for a film the
    assembly (tools/v10.py). A box says what it holds (info: image.tools); one built from other bytes is stale: it is not used, and the next up replaces it."""
    t = {f: sha_file(os.path.join(BOXSRC, f)) for f in ('server.py', 'job.py', 'drive.mjs')}; t['lib.mjs'] = sha_file(os.path.join(ROOT, 'tools/farm/fast/lib.mjs'))
    if film: t['v10.py'] = sha_file(os.path.join(ROOT, 'tools/v10.py'))      # (see live_boxes: only the assembly's own functions in it count)
    return t


def live_boxes(quiet=False, film=False):
    """The boxes that are up, answer, and were built from the tools as they are now (for stills and sequences tools/v10.py does not count: they do not use it)."""
    F = farm(); mid = model_id(F); out = []; stale = []; want = local_tools(film)
    if not mid: return []
    for d in deployments(mid):
        if d.get('status') != 'ACTIVE' or not (d.get('active_replica_count') or 0): continue
        b = Box(mid, d['id'], cards_of(d), d.get('instance_type_name', ''))
        try: i = _req(b.url, {'action': 'info'}, 'POST', 30)
        except Exception as e:
            if not quiet: say(f"  (box {d['id']} does not answer: {repr(e)[:100]})")
            continue
        rec = F.get('boxes', {}).get(d['id'], {})
        if rec.get('retiring'):
            if not quiet: say(f"  (box {d['id']} is being replaced: not used for new work)")
            continue
        has = (i.get('image') or {}).get('tools') or {}; other = sorted(k for k, v in want.items() if has.get(k) != v)
        if 'v10.py' in other and rec.get('v10_asm') == asm_hash(): other.remove('v10.py')      # tools/v10.py changed, but not in what a box uses of it
        if other and os.environ.get('RTX_ANY_IMAGE') != '1':      # (RTX_ANY_IMAGE=1: for whoever is changing the box's tools and wants to time something on the box that is up)
            if i.get('ready') and not film: stale.append(b)
            if not quiet: say(f"  (box {d['id']} is up but was built from another {', '.join(other)}: not used{'' if film else ' unless no box of the present tools is up'})")
            continue
        if i.get('ready'): out.append(b)
    # the director, 30 Nov 01:40: while a new image is being built (8 to 10 minutes, five times tonight) the box that is up is built from the tools before, and every
    # builder's stills and sequences fell back to the Mac. For stills and sequences such a box is used until a box of the present tools answers (a job it cannot
    # run fails and tools/render.mjs renders it here, as before). A film is never rendered on one: its assembly must be the present tools/v10.py.
    if not out and stale:
        if not quiet: say(f"  (no box of the present tools is up yet: using {', '.join(b.dep for b in stale)}, built from the tools before)")
        return stale
    return out


class UpLock:
    """One up or down at a time on this Mac (several sessions use the farm): the second waits and then finds the farm as the first left it."""
    def __enter__(self):
        os.makedirs(FARM, exist_ok=True); self.f = open(os.path.join(FARM, 'up.lock'), 'w')
        try: fcntl.flock(self.f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError: say('another up or down is at work on this Mac: waiting for it'); fcntl.flock(self.f, fcntl.LOCK_EX)
    def __exit__(self, *x): self.f.close()


def busy_jobs(box, ignore=()):
    """The jobs a box has in hand: alive, or finished less than two and a half minutes ago (their owner is still bringing the result back)."""
    try: i = _req(box.url, {'action': 'info'}, 'POST', 30)
    except Exception: return []
    out = []
    for name, st in (i.get('jobs') or {}).items():
        if st in ('failed', '?', 'unknown') or name == 'selftest' or name in ignore: continue
        s = box.call({'action': 'job_status', 'name': name, 'tail': 0}); stt = s.get('status') or {}
        if s.get('state') == 'done' and time.time() - (stt.get('now') or 0) > 150: continue
        if s.get('state') in ('failed', 'unknown'): continue
        out.append(f"{name} ({s.get('state')})")
    return out


def drain(box, why, limit=1200):
    """Before a box is brought down: wait for what it has in hand (at most `limit` seconds). Somebody's film may be on it."""
    t0 = time.time(); told = ''
    while time.time() - t0 < limit:
        b = busy_jobs(box)
        if not b: return True
        if ', '.join(b) != told: told = ', '.join(b); say(f'  box {box.dep} is still at work for someone ({told[:300]}): waiting for it before {why} (at most {limit // 60} minutes)')
        time.sleep(10)
    say(f'  box {box.dep} still had work after {limit // 60} minutes: going on regardless'); return False


def cmd_up(a):
    with UpLock(): return _up(a)


def retire(mid, deps, ds, why):
    """Boxes of ours that are to go (another image, another size): no new work, wait for what they have in hand, then down."""
    F = farm()
    for dep in deps: F.setdefault('boxes', {}).setdefault(dep, {})['retiring'] = True
    jsave(farm_file(), F)
    for dep in deps:
        drain(Box(mid, dep, cards_of(ds[dep])), why)
        try: api('POST', f'/models/{mid}/deployments/{dep}/deactivate', {}); ledger('down', dep=dep, cards=cards_of(ds[dep])); say(f'  box {dep} ({why}): deactivated')
        except Exception as e: say(f'  box {dep}: could not deactivate: {repr(e)[:120]}')
        F = farm(); [F['boxes'][dep].pop(k, None) for k in ('up_logged', 'sched_logged', 'fit')]; jsave(farm_file(), F)


def _up(a):
    want = int(a.cards); assert want in (1, 2, 4, 8, 16), 'cards: 1, 2, 4, 8 or 16'
    per = 8 if want >= 8 else want; typ = TYPES[per]; nbox = want // per; H = image_hash(); F = farm(); mid = model_id(F)
    ds = {d['id']: d for d in deployments(mid)} if mid else {}; DEAD = ('INACTIVE', 'BUILD_FAILED', 'DEPLOY_FAILED', 'FAILED', 'BUILD_STOPPED')
    mine = [dep for dep, rec in F.get('boxes', {}).items() if rec.get('image') == H and rec.get('type') == typ and dep in ds and 'FAILED' not in str(ds[dep].get('status')) and not rec.get('retiring')]
    upn = [dep for dep in mine if ds[dep].get('status') != 'INACTIVE']
    use = (upn + [dep for dep in mine if dep not in upn])[:nbox]; new = nbox - len(use)
    old = [dep for dep, d in ds.items() if dep not in use and d.get('status') not in DEAD]      # boxes of ours of another image or size that are up: they go
    held, text = cards_held(); adding = sum(per for dep in use if dep not in upn) + new * per; freed = sum(cards_of(ds[dep]) for dep in old)
    beside = bool(old) and held + adding <= CAP      # room to bring the new boxes up BESIDE the old ones: stills and sequences go on on the old ones meanwhile
    say(f'the farm: {nbox} box(es) of {per} card(s) = {want} cards, ${want * PRICE:.2f} an hour while it is up (${want * PRICE / 60:.2f} a minute). Held now by this work: {held} ({text}); this adds {adding}'
        + (f' and frees {freed}: a box of another image or size is replaced, ' + ('the new one is brought up beside it first' if beside else f'and it must go first (both together would be {held + adding} cards, over the {CAP} allowed)') if old else '') + '.')
    if held - freed + adding > CAP: sys.exit(f'that would be {held - freed + adding} cards: never more than {CAP} without the director\'s word. Nothing was changed.')
    if a.dry: return
    if old and not beside: retire(mid, old, ds, 'replaced by a box of the present tools')
    for k in range(new): use.append(push(typ))
    mid = model_id()
    for dep in use:
        d = {x['id']: x for x in deployments(mid)}.get(dep, {})
        if d.get('status') == 'INACTIVE':
            r = api('POST', f'/models/{mid}/deployments/{dep}/activate', {}); say(f'  box {dep}: activate -> {r}')
        try: api('PATCH', f'/models/{mid}/deployments/{dep}/autoscaling_settings', {'min_replica': 1, 'max_replica': 1})
        except Exception as e: say(f'  box {dep}: autoscaling not set yet ({repr(e)[:120]}); it is set again when the box is active')
    boxes = wait_ready(mid, use)
    for b in boxes:
        try: api('PATCH', f'/models/{mid}/deployments/{b.dep}/autoscaling_settings', {'min_replica': 1, 'max_replica': 1})
        except Exception as e: say(f'  box {b.dep}: could not pin it to one replica: {repr(e)[:160]}')
    for b in boxes:
        F = farm()
        if F['boxes'].get(b.dep, {}).get('fit'): continue      # it passed when it came up and has been up since
        if not selftest(b): sys.exit(f'== box {b.dep} is NOT FIT: not every card drew its frame (see above). It is still up and costs money: tools/rtx/down.sh')
        F = farm(); F['boxes'].setdefault(b.dep, {})['fit'] = True; jsave(farm_file(), F)
    if old and beside: retire(mid, old, ds, 'replaced by a box of the present tools')
    state_md(); say(f'== the farm is up: {len(boxes)} box(es), {sum(b.cards for b in boxes)} cards, ${sum(b.cards for b in boxes) * PRICE:.2f} an hour. tools/rtx/down.sh ends it.')
    return boxes


def selftest(box):
    """One small still of the snapshot inside the image on EVERY card of the box (a fixed job of the box). True only if each card's browser drew its frame on an
    NVIDIA renderer. (A one-card replica has been seen on a node where Chrome gets no NVIDIA device at all: lab/v11/rtx/BENCH.md.)"""
    r = box.call({'action': 'selftest'}); t0 = time.time()
    if r.get('error'): say(f'  box {box.dep}: self-test not started: {r["error"]}'); return False
    while time.time() - t0 < 600:
        time.sleep(3); s = box.call({'action': 'job_status', 'name': 'selftest', 'tail': 2500})
        if s.get('state') in ('done', 'failed', 'unknown'): break
    R = (s.get('status') or {}).get('render') or {}; per = R.get('per_browser') or []; drew = sum(1 for p in per if p.get('frames'))
    # fit: one browser on each card built the film's page on an NVIDIA renderer at its first start, and the frames came out
    ok = s.get('state') == 'done' and len(per) == box.cards and all(p.get('starts') == 1 for p in per) and R.get('frames_rendered') == box.cards and 'NVIDIA' in str(R.get('renderer'))
    say(f"  box {box.dep} self-test: {'a browser on each of the ' + str(box.cards) + ' cards built the page and ' + str(drew) + ' of them drew the ' + str(box.cards) + ' test frames' if ok else 'FAILED'} ({time.time() - t0:.0f} s; page builds {R.get('build_s')}; {R.get('renderer')})")
    if not ok: print('\n'.join((s.get('log') or '').splitlines()[-12:]), flush=True)
    return ok


def cmd_down(a=None, gentle=False, own=()):
    with UpLock(): return _down(a, gentle, own)


def _down(a, gentle, own=()):
    """Every box to zero replicas. A box that is at work for someone is waited for (down.sh --now does not wait); gentle (a film that has its file): such a box is left up."""
    # the owner's hold (30 Nov 00:53, "DO NOT SHUT THE RTXS. HOLD THEM FOR THE NEXT 24 HOURS."): while lab/v11/rtx/HOLD exists nothing here brings the farm down
    hold = os.path.join(ROOT, 'lab/v11/rtx/HOLD')
    if os.path.exists(hold): say('== THE FARM STAYS UP (lab/v11/rtx/HOLD): ' + open(hold).read().strip().splitlines()[0]); return
    F = farm(); mid = model_id(F)
    if not mid: say('no model, nothing to bring down'); return
    for d in deployments(mid):
        if d.get('status') in ('INACTIVE', 'BUILD_FAILED', 'DEPLOY_FAILED', 'FAILED', 'BUILD_STOPPED'): continue
        if d.get('status') == 'ACTIVE' and not (a is not None and getattr(a, 'now', False)):
            box = Box(mid, d['id'], cards_of(d)); b = busy_jobs(box, own)
            if b and gentle: say(f"== THE FARM IS LEFT UP: box {d['id']} is at work for someone else ({', '.join(b)[:300]}). tools/rtx/down.sh when they are done"); return
            if b: drain(box, 'it is brought down (tools/rtx/down.sh --now does not wait)')
        try: r = api('POST', f'/models/{mid}/deployments/{d["id"]}/deactivate', {}); say(f'  box {d["id"]} ({d.get("status")}, {d.get("active_replica_count")} replica(s)): deactivate -> {r}')
        except Exception as e: say(f'  box {d["id"]}: deactivate failed: {repr(e)[:200]}'); continue
        ledger('down', dep=d['id'], cards=cards_of(d)); [F.get('boxes', {}).get(d['id'], {}).pop(k, None) for k in ('up_logged', 'sched_logged', 'fit', 'retiring')]
    jsave(farm_file(), F); t0 = time.time()
    while time.time() - t0 < 300:
        ds = deployments(mid); left = [d for d in ds if d.get('status') not in ('INACTIVE', 'BUILD_FAILED', 'DEPLOY_FAILED', 'FAILED', 'BUILD_STOPPED') or (d.get('active_replica_count') or 0) > 0]
        if not left: break
        time.sleep(4)
    for d in ds: say(f"  {d['id']}  {d.get('instance_type_name', '')[:16]:16s} {d.get('status'):12s} replicas {d.get('active_replica_count')}")
    state_md()
    if left: sys.exit('== NOT DOWN: ' + ', '.join(d['id'] for d in left))
    say('== the farm is down: no deployment of halden-rtx-farm has a replica (confirmed with the API)')


def cost():
    """Card-minutes from the ledger: each box from the moment it answered to the moment it was deactivated (or to now)."""
    upat, tot, open_ = {}, 0.0, {}
    for line in open(os.path.join(FARM, 'ledger.jsonl')) if os.path.exists(os.path.join(FARM, 'ledger.jsonl')) else []:
        try: e = json.loads(line)
        except Exception: continue
        if e['ev'] in ('sched', 'up') and e['dep'] not in upat: upat[e['dep']] = (e['t'], e.get('cards') or 0)      # a box holds its cards from the moment it is scheduled (DEPLOYING)
        elif e['ev'] == 'down' and e['dep'] in upat: t, c = upat.pop(e['dep']); tot += (e['t'] - t) / 60 * c
    for dep, (t, c) in upat.items(): open_[dep] = (time.time() - t) / 60 * c
    return tot, open_


def cmd_status(a=None):
    F = farm(); mid = model_id(F); H = image_hash()
    say(f'model {MODEL_NAME} ({mid or "not created yet"}); the image as the sources stand now: {H}')
    for d in deployments(mid) if mid else []:
        rec = F.get('boxes', {}).get(d['id'], {})
        say(f"  box {d['id']}  {d.get('instance_type_name', '')[:16]:16s} {d.get('status'):12s} replicas {d.get('active_replica_count')}  image {rec.get('image', '?')}{'' if rec.get('image') == H else ' (STALE)'}  pushed {rec.get('pushed', '?')}")
    tot, open_ = cost(); cm = tot + sum(open_.values())
    say(f'cost so far (ledger: each box from the moment it was scheduled to its deactivation): {cm:.0f} card-minutes = ${cm / 60 * PRICE:.2f}' + (f'; still counting: {", ".join(open_)}' if open_ else '; nothing is counting now'))
    held, text = cards_held(); say(f'cards held now by this work (the farm and the benchmarks), by the API: {held} ({text})')


def state_md():
    """Rewrite the farm's own section of lab/v11/rtx/STATE.md from the API and the ledger."""
    p = os.path.join(ROOT, 'lab/v11/rtx/STATE.md'); F = farm(); mid = model_id(F); H = image_hash(); rows = []
    ev = {}
    for line in open(os.path.join(FARM, 'ledger.jsonl')) if os.path.exists(os.path.join(FARM, 'ledger.jsonl')) else []:
        try: e = json.loads(line); ev.setdefault(e['dep'], []).append(f"{e['ev']} {e['at'][7:]}")
        except Exception: pass
    for d in deployments(mid) if mid else []:
        rec = F.get('boxes', {}).get(d['id'], {})
        rows.append(f"| `{d['id']}` | {(d.get('instance_type_name') or '').split(' - ')[0]} | {cards_of(d)} | **{d.get('active_replica_count')}** ({d.get('status')}) | {rec.get('image', 'probe')}{'' if rec.get('image') == H else ' (not the present image)'} | {', '.join(ev.get(d['id'], [])) or rec.get('note', '')} |")
    tot, open_ = cost(); cm = tot + sum(open_.values())
    sec = (f"## FARM (model `{MODEL_NAME}`, id `{mid}`; written by `tools/rtx/rtx.py` at {time.strftime('%d %b %H:%M:%S')} from the API; the events are in `lab/v11/rtx/farm/ledger.jsonl`)\n\n"
           f"Up now: **{sum(cards_of(d) * (d.get('active_replica_count') or 0) for d in (deployments(mid) if mid else []))} cards**. Cost so far by the ledger: {cm:.0f} card-minutes = ${cm / 60 * PRICE:.2f}. "
           + (f"**Held up on purpose: `lab/v11/rtx/HOLD` (`tools/rtx/down.sh` refuses while it exists): {open(os.path.join(ROOT, 'lab/v11/rtx/HOLD')).read().strip().splitlines()[0][:200]}** " if os.path.exists(os.path.join(ROOT, 'lab/v11/rtx/HOLD')) else '')
           + f"One command brings it up (`tools/rtx/up.sh 8`), one down (`tools/rtx/down.sh`).\n\n| deployment | instance type | cards | replicas now | image | events (Toronto) |\n|---|---|---|---|---|---|\n" + '\n'.join(rows) + '\n')
    s = open(p).read() if os.path.exists(p) else '# rtx: the ledger of every deployment\n'
    m = re.search(r'^## FARM.*?(?=^## |\Z)', s, re.S | re.M)
    s = s[:m.start()] + sec + '\n' + s[m.end():] if m else s.rstrip('\n') + '\n\n' + sec
    open(p, 'w').write(s)


# ================================================================ the film's source, as it travels =========================================================
def v10mod():
    sys.path.insert(0, os.path.join(ROOT, 'tools'))
    import v10
    return v10


def info_nowrite(root):
    """tools/v10.py info for a tree, without writing edl.json / shots.json into it (a snapshot is a record, a builder's tree is the builder's)."""
    v10 = v10mod(); real = builtins.open
    v10.open = lambda p, m='r', *x, **k: real(os.devnull if 'w' in m else p, m, *x, **k)
    try: return v10.info(os.path.relpath(os.path.abspath(root), ROOT))
    finally: del v10.open


def manifest(box):
    r = box.call({'action': 'manifest'}); p = os.path.join(FARM, f"manifest_{r['sha'][:16]}.json")
    if not os.path.exists(p): jsave(p, json.loads(gzip.decompress(base64.b64decode(r['manifest']))))
    return json.load(open(p))


def pack(root, render_mjs, man):
    """The tar a box needs to serve this tree as the film's page: src/, index.html, the tools/render.mjs whose browser flags are to be followed (read, never run),
    and every file of assets/ data/ node_modules/ that is not in the image byte for byte. Deterministic: the tar's sha256 is the snapshot's name on the boxes."""
    root = os.path.abspath(root); files = {}; cache_p = os.path.join(FARM, 'hashcache.json'); cache = jload(cache_p, {}); dirty = False
    for dp, dn, fn in os.walk(os.path.join(root, 'src')):
        for f in fn:
            if f != '.DS_Store': files[os.path.relpath(os.path.join(dp, f), root)] = os.path.join(dp, f)
    # (the director, 30 Nov 02:58: a `base` copy of a builder's tree holds src/ only; the local tool then serves the project's own page: so does this)
    _pg = [os.path.join(root, 'index.html'), os.path.join(os.path.dirname(root), 'tree', 'index.html'), os.path.join(ROOT, 'index.html')]      # its own page; its sibling tree's (the page of the hour the base was taken); the project's
    files['index.html'] = next(x for x in _pg if os.path.exists(x)); files['_tool/render.mjs'] = render_mjs
    seen, over = set(), 0
    # the director, 30 Nov 02:06: an asset the image does not hold yet travels ONLY with a tree whose own source names it (its folder under assets/<kind>/, or
    # its file name without the extension). Twice tonight a builder's new assets (400 MB) rode along with EVERY tree's job until the image was rebuilt, and
    # jobs failed. A tree that does not name an asset does not load it. (tools/rtx/reimage.sh puts new assets into the image; until then only their user is slow.)
    srctext = ''
    for name in sorted(files):
        if name.startswith('src/') or name == 'index.html':
            try: srctext += open(files[name], errors='ignore').read() + '\n'
            except OSError: pass
    skipped = 0
    for top in ('assets', 'data', 'node_modules'):
        real = os.path.realpath(os.path.join(root, top))
        if not os.path.isdir(real): real = os.path.realpath(os.path.join(ROOT, top))      # (a `base` copy has src/ only: assets, data and node_modules are the project's)
        for dp, dn, fn in os.walk(real):
            dn[:] = [d for d in dn if d != '.bin']
            for f in fn:
                if f == '.DS_Store': continue
                p = os.path.join(dp, f)
                if os.path.islink(p) or not os.path.isfile(p): continue
                rel = top + '/' + os.path.relpath(p, real); seen.add(rel); st = os.stat(p); m = man.get(rel)
                if m and m[0] == st.st_size:
                    k = f'{p}|{st.st_size}|{st.st_mtime_ns}'; h = cache.get(k)
                    if not h: h = cache[k] = sha_file(p); dirty = True
                    if h == m[1]: continue
                if top == 'assets':
                    parts = rel.split('/'); ident = parts[2] if len(parts) > 3 else os.path.splitext(parts[-1])[0]
                    if ident and ident not in srctext: skipped += st.st_size; continue
                files[rel] = p; over += st.st_size
    if dirty: jsave(cache_p, cache)
    gone = sorted(r for r in man if r not in seen and not r.endswith('.DS_Store') and '/.bin/' not in r)
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode='w', format=tarfile.PAX_FORMAT) as tf:
        def add(name, data):
            ti = tarfile.TarInfo(name); ti.size = len(data); ti.mtime = 0; ti.mode = 0o644; ti.uid = ti.gid = 0; ti.uname = ti.gname = ''; tf.addfile(ti, io.BytesIO(data))
        add('meta.json', json.dumps({'deleted': gone}, sort_keys=True).encode())
        for name in sorted(files): add(name, open(files[name], 'rb').read())
    b = buf.getvalue(); return hashlib.sha256(b).hexdigest(), b, {'files': len(files), 'overlay_bytes': over, 'skipped_bytes': skipped, 'overlay_files': sorted(n for n in files if n.split('/')[0] in ('assets', 'data', 'node_modules')), 'deleted': gone}


def send_snap(box, snap, tar):
    if box.call({'action': 'snap_has', 'snap': snap}).get('have'): return False
    n = max(1, math.ceil(len(tar) / (3 << 20)))
    for i in range(n):
        r = box.call({'action': 'snap_put', 'snap': snap, 'i': i, 'n': n, 'data': base64.b64encode(tar[i * (3 << 20):(i + 1) * (3 << 20)]).decode()}, timeout=300)
        if r.get('error'): sys.exit(f'box {box.dep} refused the snapshot: {r["error"]}')
    if not box.call({'action': 'snap_has', 'snap': snap}).get('have'): sys.exit(f'box {box.dep} does not hold the snapshot after the upload')
    return True


def ship(boxes, root, render_mjs):
    man = manifest(boxes[0]); snap, tar, st = pack(root, render_mjs, man); t = time.time()
    sent = [b.dep for b in boxes if send_snap(b, snap, tar)]
    say(f"source {os.path.relpath(os.path.abspath(root), ROOT)}: {st['files']} files, {len(tar) / 2 ** 20:.1f} MB, name {snap[:12]}; " + (f"{len(st['overlay_files'])} file(s) of assets/data/node_modules differ from the image ({st['overlay_bytes'] / 2 ** 20:.1f} MB): {', '.join(st['overlay_files'][:6])}{' ...' if len(st['overlay_files']) > 6 else ''}; " if st['overlay_files'] else 'assets, data and node_modules are the image\'s own; ')
        + (f"sent to {len(sent)} box(es) in {time.time() - t:.1f} s" if sent else 'every box has it already'))
    if st['overlay_bytes'] > 40 << 20: say(f"  NOTE the image is {st['overlay_bytes'] / 2 ** 20:.0f} MB behind the project's assets: build it again when convenient (README, 'the image')")
    return snap


def launch_check(render_mjs):
    r = subprocess.run(['node', os.path.join(ROOT, 'tools/farm/fast/lib.mjs'), '--launch-sha', render_mjs], capture_output=True, text=True); sha = r.stdout.strip()
    known = sha in open(os.path.join(ROOT, 'tools/farm/fast/lib.mjs')).read()
    if not known: say(f'WARNING the browser launch call of {os.path.relpath(render_mjs, ROOT)} ({sha[:12]}) is not one tools/farm/fast/lib.mjs knows: the boxes may not start their browsers exactly as that tool does. Bring lib.mjs launchArgs() up to date, then tools/rtx/up.sh (it builds the image again).')
    return known


def marks(fr, starts, wts, browsers):
    """Where a UNIT of work begins in a list of page frames (tools/rtx/box/drive.mjs, THE DEALING): at the first frame of every shot and at every jump in the list;
    and a run that weighs more than half of one browser's share is cut into equal parts of at least 24 frames. A unit is rendered whole and in order by one
    browser, so the same list on the same number of browsers always gives the same units, whichever browser draws which."""
    n = len(fr); cut = [1 if (i == 0 or fr[i] in starts or fr[i] != fr[i - 1] + 1) else 0 for i in range(n)]; limit = sum(wts) / (2 * max(1, browsers)); i = 0
    while i < n:
        j = i + 1
        while j < n and not cut[j]: j += 1
        parts = min(math.ceil(sum(wts[i:j]) / limit) if limit > 0 else 1, max(1, (j - i) // 24))
        for k in range(1, parts): cut[i + round(k * (j - i) / parts)] = 1
        i = j
    return cut


def run_job(box, job, label, quiet=False):
    """Start a job on a box and follow it to the end. -> its last status"""
    r = box.call({'action': 'job_start', 'job': job}, timeout=300)
    if r.get('error'): raise RuntimeError(f'box {box.dep} did not take the job: {r["error"]}')
    last = ''; t0 = time.time(); shown = 0
    while True:
        time.sleep(2 if time.time() - t0 < 60 else 4)
        s = box.call({'action': 'job_status', 'name': job['name'], 'tail': 1500}); st = s.get('state')
        lines = [l for l in (s.get('log') or '').splitlines() if l.strip()]; tick = next((l for l in reversed(lines) if ' frames ' in l and '/' in l), '')
        msg = f"{label}: {st}" + (f" | {tick.strip()[9:150]}" if st == 'rendering' and tick else '') + (f" ({(s.get('status') or {}).get('waiting')})" if st == 'queued' else '')
        if not quiet and msg != last and time.time() - shown > 8: say('  ' + msg); last = msg; shown = time.time()
        if st in ('done', 'failed', 'unknown'): s['log'] = box.call({'action': 'job_status', 'name': job['name'], 'tail': 6000}).get('log', ''); return s


FLOOR = 10 << 30      # bytes the project wants free on this Mac: under it a fetch says so, loudly
HARD = 4 << 30        # under this a fetch is refused (the disk would fill): the result waits on the box


def get_results(box, name, dst, want=None):
    files = [(f, size) for f, size in box.call({'action': 'job_ls', 'name': name}).get('files', []) if not want or want(f)]
    need = sum(z for f, z in files); free = shutil.disk_usage(ROOT).free
    if free - need < HARD: raise RuntimeError(f'NOT ENOUGH DISK: the result is {need / 2 ** 30:.1f} GiB and this Mac has {free / 2 ** 30:.1f} GiB free. Nothing is lost: it waits on the box (job {name}) while the box is up; free {((FLOOR + need - free) / 2 ** 30):.1f} GiB and run the same command again')
    if free - need < FLOOR: say(f'  NOTE THE DISK: {need / 2 ** 30:.1f} GiB are coming and this Mac has {free / 2 ** 30:.1f} GiB free: under the 10 GiB the project wants free afterwards. Free {((FLOOR + need - free) / 2 ** 30):.1f} GiB')
    if files and box.binary is None: box.download(name, files[0][0], files[0][1], os.path.join(dst, files[0][0])); first, files = [tuple(files[0])], files[1:]      # the first file settles how bytes travel
    else: first = []
    with ThreadPoolExecutor(max_workers=8) as ex: list(ex.map(lambda x: box.download(name, x[0], x[1], os.path.join(dst, x[0]), par=4), files))      # (one after another, 75 small files took 99 s: each request is a second of round trip)
    return first + [tuple(x) for x in files]


# ================================================================ a film ===================================================================================
PRESET = {'rough': dict(w=1920, h=1080, spp=16, enc='rough'), 'hd': dict(w=1920, h=1080, spp=0, enc='hd'), 'uhd': dict(w=3840, h=2160, spp=0, enc='uhd')}


def cmd_film(a):
    T0 = time.time(); mode = 'rough' if a.rough else 'hd' if a.hd else 'uhd' if a.uhd else None
    if not mode: sys.exit('one of --rough, --hd, --uhd')
    P = dict(PRESET[mode]); root = os.path.join(ROOT, 'versions', a.snapshot); tag = a.tag
    if not a.per_gpu: a.per_gpu = 4 if mode == 'uhd' else 6      # browsers on each card: measured on the eight-card box, 29 Nov (README, 'browsers per card')
    if not os.path.isdir(os.path.join(root, 'src')): sys.exit(f'versions/{a.snapshot} is not a snapshot (tools/snapshot.sh {a.snapshot} makes one)')
    if not re.match(r'^[A-Za-z0-9_]{1,40}$', tag): sys.exit('the tag: letters, digits and _ only')
    if a.audio and not os.path.isfile(a.audio): sys.exit(f'no mix at {a.audio}')
    out = os.path.join(ROOT, 'out/rtx', tag); os.makedirs(os.path.join(out, 'pieces'), exist_ok=True); os.makedirs(os.path.join(ROOT, 'out/logs'), exist_ok=True)
    def fail(why):
        say(f'== FILM FAILED: {why}'); jsave(os.path.join(ROOT, 'out/logs', f'rtx_{tag}_summary.json'), {'ok': False, 'why': why, 'tag': tag, 'seconds': round(time.time() - T0, 1)})
        if a.down_on_fail: cmd_down(gentle=True)
        else: say('   THE FARM IS STILL UP and costs money: run the same command again (it goes on where it stopped) or tools/rtx/down.sh')
        sys.exit(1)

    # ---- the cut list, the frames wanted, the pieces ----------------------------------------------------------------------------------------------------
    I = info_nowrite(root); v10 = v10mod(); pf = v10.page_frames(I); total = I['frames']; three = {}
    for s in I['segments']:
        if s.get('panels'):
            for k in range(s['fb'] - s['fa']): three[s['film'] + k] = [s['fa'] + k] + [p + k for p in s['panels']]
    pages_of = lambda n: three.get(n) or [pf[n]]
    lo, hi = max(0, a.from_film), min(total, a.to_film); sel = list(range(lo, hi))
    if a.only:
        names = set(a.only.split(',')); known = {x[0] for x in I['film_shots']}
        if names - known: sys.exit(f'not shots of this cut: {", ".join(sorted(names - known))}')
        keep = set()
        for name, fa, fb, spp, pa, pb, i in I['film_shots']:
            if name in names: keep.update(range(int(round(fa * FPS)), int(round(fb * FPS))))
        sel = [n for n in sel if n in keep]
    if not sel: sys.exit('no film frames in that selection')
    shots = sorted(I['shots'], key=lambda s: s[1]); first = lambda t: int(math.ceil(t * FPS - 1e-6)); starts = {first(sa) for name, sa, sb, spp in shots}
    _spp = {}
    def spp_of(f):
        if P['spp']: return P['spp']
        if f not in _spp: _spp[f] = next((max(8, round(spp)) for name, sa, sb, spp in shots if first(sa) <= f < first(sb)), 48)
        return _spp[f]
    pieces = []; run = [sel[0], sel[0]]
    for n in sel[1:] + [None]:
        if n is not None and n == run[1] + 1: run[1] = n; continue
        x = run[0]
        while x <= run[1]: y = min(run[1] + 1, (x // a.piece + 1) * a.piece); pieces.append((x, y)); x = y
        if n is not None: run = [n, n]
    settings = dict(mode=mode, **P, piece=a.piece, crf_uhd=a.crf_uhd)
    say(f"film {a.snapshot} -> {tag}: {mode}, {P['w']}x{P['h']}, {'each shot its own samples' if not P['spp'] else str(P['spp']) + ' samples'}; {len(sel)} of the cut's {total} film frames ({len(sel) / FPS:.1f} s) in {len(pieces)} pieces of up to {a.piece} frames")

    # ---- the farm ---------------------------------------------------------------------------------------------------------------------------------------
    boxes = live_boxes(film=True)
    if not boxes:
        say(f'the farm is not up (or not built from the tools as they are now): bringing it up with {a.cards} cards'); boxes = cmd_up(argparse.Namespace(cards=a.cards, dry=False))
    if os.environ.get('RTX_TEST_TWO') == '1': boxes = boxes + [Box(boxes[0].model, boxes[0].dep, boxes[0].cards, boxes[0].type)]      # (a test of the dealing between boxes with ONE box: it is given the film as two jobs, one after the other)
    launch_check(os.path.join(root, 'tools/render.mjs'))
    snap = ship(boxes, root, os.path.join(root, 'tools/render.mjs'))
    sig = hashlib.sha256(json.dumps([snap, settings], sort_keys=True).encode()).hexdigest()[:10]; stf = os.path.join(out, 'state.json'); st = jload(stf)
    if st and st.get('sig') != sig:
        if not a.restart: fail(f"out/rtx/{tag} holds pieces of another render (snapshot {st.get('snap', '')[:12]}, {st.get('settings')}): another tag, or --restart to throw them away")
        shutil.rmtree(out); os.makedirs(os.path.join(out, 'pieces'))
    kinds = (['main', 'hd'] if mode == 'uhd' else ['main']) + ['small']
    vid = os.path.join(ROOT, 'out/preview_v11' if mode == 'rough' else 'out/video'); os.makedirs(vid, exist_ok=True); sfx = '' if a.audio else '_silent'
    names = {'main': {'rough': f'{tag}_rough', 'hd': tag, 'uhd': f'{tag}_uhd'}[mode], 'hd': f'{tag}_uhd1080', 'small': f'{tag}_small'}
    if st and st.get('sig') == sig and st.get('done') == [lo, hi, a.only] and not a.restart:      # this very film was finished by an earlier run (its pieces are gone: the files are the film)
        have_now = all(os.path.exists(os.path.join(vid, names[k] + sfx + '.mp4')) for k in kinds); silent = all(os.path.exists(os.path.join(vid, names[k] + '_silent.mp4')) for k in kinds)
        if not have_now and a.audio and silent:
            for k in kinds:
                dst = os.path.join(vid, names[k] + '.mp4'); r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', os.path.join(vid, names[k] + '_silent.mp4'), '-i', a.audio, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '96k' if k == 'small' else '192k' if mode == 'rough' else '256k', '-shortest', '-movflags', '+faststart', dst + '.part.mp4'], capture_output=True, text=True)
                if r.returncode != 0: fail(f'laying the sound beside {names[k]}: {r.stderr[-400:]}')
                os.replace(dst + '.part.mp4', dst)
            have_now = True; say('  the sound was laid beside the picture that was here (nothing rendered or encoded again)')
        if have_now:
            say(f"== film done {now()}: this very film (snapshot {snap[:12]}, {mode}) was rendered before and is here: " + ', '.join(os.path.relpath(os.path.join(vid, names[k] + sfx + '.mp4'), ROOT) for k in kinds) + '. --restart renders it again')
            if not a.keep: cmd_down(gentle=True)
            return
    jsave(stf, {'sig': sig, 'snap': snap, 'snapshot': a.snapshot, 'settings': settings})
    pfile = lambda kind, p: os.path.join(out, 'pieces', f'{kind}_{p[0]:06d}_{p[1]:06d}.ts')
    have = lambda p: all(os.path.exists(pfile(k, p)) for k in kinds) and os.path.exists(os.path.join(out, 'pieces', f'ok_{p[0]:06d}_{p[1]:06d}.json'))
    todo = [p for p in pieces if not have(p)]
    if len(todo) < len(pieces): say(f'  {len(pieces) - len(todo)} pieces are here already from an earlier run of this very render: {len(todo)} to do')
    dur = len(sel) / FPS; vb = int(min(8000, (29 * 8 * 1024 * 1024 / dur - 96000) / 1000))
    ncut = [k for k in range(1, len(pieces)) if pieces[k][0] == pieces[k - 1][1]]; pick3 = [ncut[len(ncut) * q // 4] for q in (1, 2, 3)] if len(ncut) >= 3 else ncut
    edges = sorted({n for k in pick3 for n in range(pieces[k][0] - 2, pieces[k][0] + 2)})

    # ---- deal the pieces to the boxes (stretches of the film in order, by weight), run, fetch; a box that fails is tried again, then its pieces go to the others --
    def describe(mine, box):
        fr = sorted({p for a_, b_ in mine for n in range(a_, b_) for p in pages_of(n)}); wts = [spp_of(f) for f in fr]
        return dict(kind='film', snap=snap, tagdir=f'{tag}_{sig}', w=P['w'], h=P['h'], spp=P['spp'], q='', per_gpu=a.per_gpu, frames=fr, weights=wts,
                    cut=marks(fr, starts, wts, a.per_gpu * box.cards), segments=[{k: s[k] for k in ('i', 'fa', 'fb', 'film', 'panels', 'rows') if k in s} for s in I['segments']], film_total=total,
                    pieces=[list(p) for p in mine], enc=P['enc'], vb=vb, sheet=a.sheet, edges=edges, crf_uhd=a.crf_uhd, small=1,
                    name=f"f_{tag}_{sig}_{hashlib.sha256(json.dumps(mine).encode()).hexdigest()[:8]}")
    wt = lambda p: sum(spp_of(q) for n in range(p[0], p[1]) for q in pages_of(n))
    results = {}; lock = threading.Lock(); errors = []; sheets = []
    def work(box, mine, attempt=1):
        job = describe(mine, box); label = f'box {box.dep} ({box.cards} cards, {len(mine)} pieces, {sum(b_ - a_ for a_, b_ in mine)} frames)'
        try:
            s = run_job(box, job, label)
            if s.get('state') != 'done':
                why = (s.get('status') or {}).get('error') or s.get('state'); say(f'  {label}: FAILED: {why}'); tail = '\n'.join((s.get('log') or '').splitlines()[-12:]); print(tail, flush=True)
                if attempt < 2: say(f'  {label}: once more (frames on the box are kept)'); return work(box, mine, attempt + 1)
                with lock: errors.append(f'{label}: {why}')
                return
            t = time.time(); d = os.path.join(out, 'jobs', job['name']); got = get_results(box, job['name'], d, want=lambda f: f != 'sheet.tar'); nbytes = sum(z for f, z in got)
            for f, z in got:
                m = re.match(r'^(main|hd|small)_(\d{6})_(\d{6})\.ts$', f)
                if m: os.replace(os.path.join(d, f), os.path.join(out, 'pieces', f))
            S = jload(os.path.join(d, 'summary.json'), {}); sheets.append((box, job['name'], d))      # (the every-24th-frame set is brought back after the film is joined: it is as big as the film)
            for p in mine: jsave(os.path.join(out, 'pieces', f'ok_{p[0]:06d}_{p[1]:06d}.json'), {'job': job['name'], 'box': box.dep})
            with lock: results[job['name']] = dict(box=box.dep, cards=box.cards, pieces=mine, summary=S, fetch_s=round(time.time() - t, 1), fetch_mb=round(nbytes / 2 ** 20, 1))
            say(f"  {label}: done in {S.get('seconds_total')} s on the box (render {S.get('steps_s', {}).get('render')} s at {S.get('render', {}).get('frames_per_min')} frames/min, assemble {S.get('steps_s', {}).get('assemble')}, check {S.get('steps_s', {}).get('check')}, encode {S.get('steps_s', {}).get('encode')}); {nbytes / 2 ** 20:.0f} MB brought back in {time.time() - t:.0f} s")
        except Exception as e:
            say(f'  {label}: {repr(e)[:300]}')
            if attempt < 2: time.sleep(5); return work(box, mine, attempt + 1)
            with lock: errors.append(f'{label}: {repr(e)[:300]}')
    for rnd in (1, 2):
        todo = [p for p in pieces if not have(p)]
        if not todo: break
        use = boxes if rnd == 1 else live_boxes(quiet=True, film=True)
        if not use: break
        tw = sum(wt(p) for p in todo); tc = sum(b.cards for b in use); deals = []; i = 0; acc = 0.0; given = 0
        for k, b in enumerate(use):
            given += b.cards; mine = []
            while i < len(todo) and (k == len(use) - 1 or acc + wt(todo[i]) / 2 <= tw * given / tc): acc += wt(todo[i]); mine.append(todo[i]); i += 1
            if mine: deals.append((b, mine))
        errors.clear(); ths = [threading.Thread(target=work, args=d) for d in deals]
        [t.start() for t in ths]; [t.join() for t in ths]
    missing = [p for p in pieces if not have(p)]
    if missing: fail(f'{len(missing)} of {len(pieces)} pieces did not come back ({"; ".join(errors)[:600]}). Run the same command again: it goes on from the pieces that are here')

    # ---- join the pieces without encoding again, lay the sound beside the picture, check ------------------------------------------------------------------
    t_join = time.time(); files = []
    def join(kind, parts, abr):
        lst = os.path.join(out, f'{kind}.ffconcat'); open(lst, 'w').write('ffconcat version 1.0\n' + ''.join(f"file '{p}'\nduration {n / FPS:.6f}\n" for p, n in parts))
        silent = os.path.join(out, f'{kind}_joined.mp4')
        r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', lst, '-c', 'copy', '-movflags', '+faststart', silent], capture_output=True, text=True)
        if r.returncode != 0: fail(f'joining {kind}: {r.stderr[-400:]}')
        dst = os.path.join(vid, names[kind] + sfx + '.mp4')
        if a.audio:
            r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', silent, '-i', a.audio, '-c:v', 'copy', '-c:a', 'aac', '-b:a', abr, '-shortest', '-movflags', '+faststart', dst + '.part.mp4'], capture_output=True, text=True)
            if r.returncode != 0: fail(f'laying the sound beside {kind}: {r.stderr[-400:]}')
            os.replace(dst + '.part.mp4', dst); os.remove(silent)
        else: os.replace(silent, dst)
        dst = os.path.join(vid, names[kind] + sfx + '.mp4')
        pr = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=codec_name,profile,level,width,height,pix_fmt,nb_read_packets,avg_frame_rate', '-show_entries', 'format=duration,bit_rate,size', '-of', 'json', dst], capture_output=True, text=True)
        j = json.loads(pr.stdout); s_, f_ = j['streams'][0], j['format']
        pk = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries', 'packet=pts', '-of', 'csv=p=0', dst], capture_output=True, text=True).stdout.split()
        pts = sorted(int(x.strip(',')) for x in pk if x.strip(',').lstrip('-').isdigit()); steps = {pts[i + 1] - pts[i] for i in range(len(pts) - 1)}
        info = {'file': os.path.relpath(dst, ROOT), 'what': kind, 'mib': round(int(f_['size']) / 2 ** 20, 1), 'mbit_s': round(int(f_['bit_rate']) / 1e6, 2), 'frames': int(s_['nb_read_packets']), 'seconds': round(float(f_['duration']), 3), 'w': s_['width'], 'h': s_['height'],
                'profile': s_.get('profile'), 'level': s_.get('level'), 'pix_fmt': s_.get('pix_fmt'), 'joins': len(parts) - 1, 'every_frame_one_step_after_the_last': len(steps) == 1, 'pts_steps': sorted(steps)[:5]}
        files.append(info); say(f"  {info['file']}: {info['w']}x{info['h']} {info['profile']} level {info['level']}, {info['frames']} frames, {info['seconds']} s, {info['mib']} MiB = {info['mbit_s']} Mbit/s; {info['joins']} joins, timestamps {'even' if len(steps) == 1 else 'NOT EVEN ' + str(sorted(steps)[:5])}")
        if info['frames'] != len(sel): fail(f"{info['file']} holds {info['frames']} frames, the selection has {len(sel)}")
        if len(steps) > 1: fail(f"{info['file']}: the frames are not evenly spaced across the joins")
    for kind in kinds: join(kind, [(pfile(kind, p), p[1] - p[0]) for p in pieces], '96k' if kind == 'small' else '192k' if mode == 'rough' else '256k')
    sm = next((f for f in files if f['what'] == 'small'), None)
    if sm and sm['mib'] + (0.096 * dur / 8 * 1e6 / 2 ** 20 if not a.audio else 0) > 30: say(f"  NOTE the small copy is {sm['mib']} MiB{'' if a.audio else ' before its sound'}: over the 30 MiB a phone takes")
    say(f"== the film is ready ({time.time() - T0:.0f} s from the command): " + ', '.join(f['file'] for f in files) + '; now the every-24th-frame set')
    t_sheet = time.time(); nsheet = 0
    for box, name, d in sheets:
        try:
            sz = dict(map(tuple, box.call({'action': 'job_ls', 'name': name}).get('files', []))).get('sheet.tar')
            if not sz: continue
            box.download(name, 'sheet.tar', sz, os.path.join(d, 'sheet.tar')); nsheet += sz
            with tarfile.open(os.path.join(d, 'sheet.tar')) as tf:
                for m in tf.getmembers():      # (a frame that is in both sets was a link in the first image's tar)
                    if not re.match(r'^(every|edges)/f\d{6}\.jpg$', m.name): continue
                    if m.isreg(): tf.extract(m, out, filter='data')
                    elif m.islnk() and re.match(r'^(every|edges)/f\d{6}\.jpg$', m.linkname) and os.path.exists(os.path.join(out, m.linkname)): os.makedirs(os.path.join(out, os.path.dirname(m.name)), exist_ok=True); shutil.copyfile(os.path.join(out, m.linkname), os.path.join(out, m.name))
            os.remove(os.path.join(d, 'sheet.tar'))
        except Exception as e: say(f'  the every-24th-frame set of box {box.dep} did not come back ({repr(e)[:160]}): the film itself is whole')
    rows = []; blackin = []; lost = 0
    for name in sorted({jload(os.path.join(out, 'pieces', f'ok_{p[0]:06d}_{p[1]:06d}.json'), {}).get('job') or '' for p in pieces}):
        if name not in results: results[name] = dict(box='(an earlier run)', cards=0, summary=jload(os.path.join(out, 'jobs', name, 'summary.json'), {}))
        fj = jload(os.path.join(out, 'jobs', name, 'frames.json'), {}); rows += fj.get('rows', []); lost += len(fj.get('contexts_lost') or []); blackin.append(fj.get('black_in_the_film_itself') or '')
    S = {'ok': True, 'tag': tag, 'snapshot': a.snapshot, 'snap': snap, 'mode': mode, **P, 'film_frames': len(sel), 'cut_frames': total, 'pieces': len(pieces), 'files': files, 'boxes': results,
         'cards': sum(b.cards for b in boxes), 'seconds_command_to_files': round(time.time() - T0, 1), 'seconds_command_to_film': round(t_sheet - T0, 1), 'seconds_join': round(t_sheet - t_join, 1), 'every24_mb': round(nsheet / 2 ** 20), 'every24_fetch_s': round(time.time() - t_sheet, 1), 'contexts_lost_and_rendered_again': lost,
         'black_in_the_film_itself': [b for b in blackin if b], 'every_24th_frame': os.path.relpath(os.path.join(out, 'every'), ROOT), 'frames_either_side_of_three_joins': os.path.relpath(os.path.join(out, 'edges'), ROOT), 'joins_checked_at_film_frames': [pieces[k][0] for k in pick3]}
    jsave(os.path.join(ROOT, 'out/logs', f'rtx_{tag}_summary.json'), S)
    shutil.rmtree(os.path.join(out, 'pieces'), ignore_errors=True); jsave(stf, {'sig': sig, 'snap': snap, 'snapshot': a.snapshot, 'settings': settings, 'done': [lo, hi, a.only]})      # the pieces were the film a second time
    if rows: jsave(os.path.join(out, 'frames.json'), {'columns': ['film frame', 'page frames', 'mean luma at 1/8 size', '99.9th percentile luma', 'bytes', 'black where the film has a picture'], 'rows': sorted(rows)})
    rs = sum((r['summary'].get('steps_s') or {}).get('render', 0) * r['cards'] for r in results.values())
    say(f"== film done {now()}: {len(sel)} film frames at {P['w']}x{P['h']} on {S['cards']} cards in {time.time() - T0:.0f} s from the command to the files"
        + (f" ({rs / 60:.1f} card-minutes of rendering)" if results else '') + f"; contexts lost and rendered again {lost}; " + ', '.join(f['file'] for f in files) + f"; every 24th frame in {S['every_24th_frame']}; summary out/logs/rtx_{tag}_summary.json")
    if not a.keep: cmd_down(gentle=True, own=set(results))


# ================================================================ stills and sequences =====================================================================
def frames_cmd(a, kind):
    root = os.path.abspath(a.root)
    if not os.path.isdir(os.path.join(root, 'src')): sys.exit(f'{a.root} has no src/: give a snapshot (versions/<name>) or a builder\'s tree')
    q = a.q or ''
    if not re.match(r'^[A-Za-z0-9_.,=&%\-]{0,400}$', q): sys.exit('--q: a query string of letters, digits and _ . , = & % - only (write JSON percent-encoded)')
    boxes = live_boxes(quiet=True)
    if not boxes: say('the farm is not up (tools/rtx/up.sh brings it up; it costs $32 an hour with 8 cards): nothing rendered'); sys.exit(2)
    # the director, 30 Nov 02:18: with two boxes up, a job of stills or a sequence goes to the box with the fewest jobs in hand (it was always the first box)
    if len(boxes) > 1:
        def _load(b):
            try: i = _req(b.url, {'action': 'info'}, 'POST', 20)
            except Exception: return 10 ** 6
            return sum(1 for st in (i.get('jobs') or {}).values() if st in ('rendering', 'queued', 'starting', 'assembling', 'encoding'))
        boxes = sorted(boxes, key=_load)
    box = boxes[0]; live = os.path.join(ROOT, 'tools/render.mjs'); launch_check(live); snap = ship([box], root, live); T0 = time.time()
    job = dict(kind=kind, snap=snap, w=int(a.w), h=int(a.h), spp=int(a.spp), q=q, per_gpu=1)
    if a.gpus: job['gpus'] = [int(x) for x in str(a.gpus).split(',')]      # only these cards of the box (for comparing one card's picture with another's)
    if kind == 'stills':
        times = [float(x) for x in str(a.times).split(',') if x.strip()]; job.update(times=times, fmt=a.fmt)
    else:
        fr = []
        for part in str(a.frames).split(','):
            m = re.match(r'^(\d+)-(\d+)$', part.strip())
            if m: fr += list(range(int(m.group(1)), int(m.group(2)) + 1))
            elif part.strip(): fr.append(int(round(float(part))))
        try: I = info_nowrite(root); starts = {int(math.ceil(s[1] * FPS - 1e-6)) for s in I['shots']}
        except SystemExit: starts = set()
        job.update(frames=fr, cut=[1 if (i == 0 or f in starts or f != fr[i - 1] + 1) else 0 for i, f in enumerate(fr)], fmt=a.fmt, per_gpu=int(a.per_gpu))
    job['name'] = ('s_' if kind == 'stills' else 'q_') + hashlib.sha256(json.dumps(job, sort_keys=True).encode()).hexdigest()[:16] + f'_{os.getpid() % 100000}'
    s = run_job(box, job, f'{kind} on box {box.dep}', quiet=a.quiet)
    if s.get('state') != 'done':
        print('\n'.join((s.get('log') or '').splitlines()[-15:])); say(f"== FAILED: {(s.get('status') or {}).get('error') or s.get('state')}"); box.call({'action': 'job_drop', 'name': job['name']}); sys.exit(1)
    tmp = os.path.join(ROOT, 'out/rtx/_frames', job['name']); got = get_results(box, job['name'], tmp, want=lambda f: re.match(r'^[fs]\d{6}\.(jpg|png)$', f)); outp = []
    for f, z in sorted(got):
        if kind == 'stills': t = job['times'][int(f[1:7])]; dst = a.prefix + 't' + f'{t:.2f}'.rjust(7, '0') + '.' + f.split('.')[1]      # tools/render.mjs stills: <prefix>t<time, two decimals, seven wide>.png
        else: dst = os.path.join(a.dir, f)
        os.makedirs(os.path.dirname(os.path.abspath(dst)) or '.', exist_ok=True); shutil.move(os.path.join(tmp, f), dst); outp.append(dst)
    shutil.rmtree(tmp, ignore_errors=True); box.call({'action': 'job_drop', 'name': job['name']})
    for p in outp[:40]: print(('still ' if kind == 'stills' else 'frame ') + '-> ' + os.path.relpath(p, os.getcwd()))
    say(f"== {len(outp)} {'stills' if kind == 'stills' else 'frames'} at {a.w}x{a.h}, spp {a.spp or 'each shot its own'}, from the cards in {time.time() - T0:.0f} s (box {box.dep}; render {(s.get('status') or {}).get('steps', {}).get('render')} s)")


def main():
    ap = argparse.ArgumentParser(prog='rtx.py'); sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('up'); p.add_argument('cards', nargs='?', default=8, type=int); p.add_argument('--dry', action='store_true')
    p = sub.add_parser('down'); p.add_argument('--now', action='store_true'); sub.add_parser('status'); sub.add_parser('state')
    p = sub.add_parser('film'); p.add_argument('snapshot'); p.add_argument('tag'); p.add_argument('--rough', action='store_true'); p.add_argument('--hd', action='store_true'); p.add_argument('--uhd', action='store_true')
    p.add_argument('--audio', default=''); p.add_argument('--only', default=''); p.add_argument('--from-film', type=int, default=0); p.add_argument('--to-film', type=int, default=10 ** 9); p.add_argument('--keep', action='store_true')
    p.add_argument('--cards', type=int, default=8); p.add_argument('--per-gpu', type=int, default=0); p.add_argument('--piece', type=int, default=240); p.add_argument('--sheet', type=int, default=24); p.add_argument('--crf-uhd', type=float, default=16)
    p.add_argument('--restart', action='store_true'); p.add_argument('--down-on-fail', action='store_true')
    for k in ('stills', 'seq'):
        p = sub.add_parser(k); p.add_argument('--root', required=True); p.add_argument('--w', default=1920); p.add_argument('--h', default=1080); p.add_argument('--spp', default=16); p.add_argument('--q', default=''); p.add_argument('--quiet', action='store_true'); p.add_argument('--gpus', default='')
        if k == 'stills': p.add_argument('--times', required=True); p.add_argument('--prefix', required=True); p.add_argument('--fmt', default='png', choices=['png', 'jpg'])
        else: p.add_argument('--frames', required=True); p.add_argument('--dir', required=True); p.add_argument('--fmt', default='jpg', choices=['png', 'jpg']); p.add_argument('--per-gpu', default=1)
    a = ap.parse_args(); os.chdir(ROOT) if a.cmd in ('up', 'down', 'status', 'state', 'film') else None
    {'up': cmd_up, 'down': cmd_down, 'status': cmd_status, 'state': lambda a: state_md(), 'film': cmd_film, 'stills': lambda a: frames_cmd(a, 'stills'), 'seq': lambda a: frames_cmd(a, 'seq')}[a.cmd](a)


if __name__ == '__main__':
    main()
