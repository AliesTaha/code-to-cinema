#!/usr/bin/env python3
"""film.py: the Mac side of tools/farm/film.sh: ONE film, rendered on ALL the farm's nodes at once. Read tools/farm/film.sh for the command and its options, and
lab/v11/farm/multi/README.md for what was measured. Written 29 Nov 2026.

What it does, in order (each step says what it is doing; the last line is "== film done HH:MM:SS: ..." or "== FILM FAILED: ..."):
  1 nodes     every node of the farm on record (lab/v11/farm/node.env, node<N>/node.env) is asked over ssh: does it answer, is it bootstrapped, which GPUs are
              free (no memory in use). A node that does not answer is left out and said so. One node alone still works.
  2 push      tools/farm/push.sh <snapshot> for every node, side by side; then this work's own node tools (tools/farm/multi/node -> .../halden_farm/multi/tools).
  3 same?     every node prints a fingerprint of the source it holds (tools/farm/multi/node/mplan.py manifest) and of what it brings itself (browser, driver,
              fonts): all must be the Mac's and each other's, or nothing is rendered.
  4 head      one node (the first that is up, or --head) runs the pool and the store (node/head.mjs): every node draws its frames from it and sends them to it
              over the cluster's own network (measured 29 Nov: 2 GiB in 3.3 s between two nodes). The Mac is NOT in that path: it may sleep or lose its link, the
              render goes on, and this command can be started again and follows the render that is going.
  5 drivers   every node runs node/drive.mjs: one browser per free GPU, one page build per browser, frames taken piece by piece.
  6 finish    on the head (node/mfinish.py): every frame accounted for, tools/v10.py assemble, the black-frame check, the encodes.
  7 pull      the encoded files (and with --pull frames the frames) come to the Mac; the sound is added here (--audio).
"""
import argparse, hashlib, json, os, shlex, subprocess, sys, threading, time

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
PY = '/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python'
LAB = os.path.join(ROOT, 'lab/v11/farm'); FD = '/b10/workspace/halden_farm'; MT = FD + '/multi'; PROJ = FD + '/proj'
SSH = ['ssh', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=40', '-o', 'ServerAliveInterval=30', '-o', 'ServerAliveCountMax=6', '-o', 'StrictHostKeyChecking=accept-new', '-o', 'LogLevel=ERROR']
T0 = time.time()
MODES = {'rough': dict(w=1920, h=1080, spp=16, q='', piece=24, encode='rough'), 'hd': dict(w=1920, h=1080, spp=0, q='', piece=12, encode='hd'), 'uhd': dict(w=3840, h=2160, spp=0, q='', piece=4, encode='uhd')}


def say(*a): print(time.strftime('%H:%M:%S'), *a, flush=True)
def el(): return f'+{time.time() - T0:.0f} s'


class Node:
    def __init__(s, n): s.n = n; s.host = ''; s.job = ''; s.up = False; s.why = ''; s.gpus = []; s.free = []; s.ip = ''; s.use = []
    def ssh(s, cmd, inp=None, timeout=600, tries=6):
        # The ssh proxy in front of the nodes refuses a connection now and then ("Permission denied (publickey)", seen 29 Nov with several agents at work on
        # the farm): exit 255 is ssh's own failure, the command did not run (or its connection broke), and it is tried again. Every script sent this way can be
        # run twice without harm.
        r = None
        for i in range(tries):
            try: r = subprocess.run(SSH + [s.host, cmd], input=inp, capture_output=True, text=True, timeout=timeout)
            except subprocess.TimeoutExpired: r = subprocess.CompletedProcess([], 255, '', f'ssh did not answer in {timeout} s')
            if r.returncode != 255: return r
            time.sleep(3 * (i + 1))
        return r
    def sh(s, script, timeout=600):      # a script on the node with this work's environment loaded
        return s.ssh('bash -s', inp=f'source {MT}/tools/menv.sh || exit 97\n' + script, timeout=timeout)


def rsync(args, tries=5):
    """rsync through the same ssh, tried again when the connection (not the copy) failed."""
    p = None
    for i in range(tries):
        p = subprocess.run(['rsync', '-a', '-e', ' '.join(SSH)] + args, capture_output=True, text=True)
        if p.returncode == 0 or p.returncode in (23, 24): return p      # 23/24: a file is not there: trying again does not help
        time.sleep(3 * (i + 1))
    return p


def discover(only=None):
    """The farm's nodes on record. The host name comes from tools/farm/lib.sh itself (farm_host), which refuses every job that is not the farm's."""
    ns = [1] + sorted(int(d[4:]) for d in os.listdir(LAB) if d.startswith('node') and d[4:].isdigit() and os.path.isfile(os.path.join(LAB, d, 'node.env')))
    if not os.path.isfile(os.path.join(LAB, 'node.env')): ns = ns[1:]
    nodes = [Node(n) for n in ns if not only or n in only]
    def probe(nd):
        r = subprocess.run(['bash', '-c', '. tools/farm/lib.sh; echo "$JOB"; farm_host'], cwd=ROOT, env={**os.environ, 'FARM_NODE': str(nd.n)}, capture_output=True, text=True)
        out = r.stdout.strip().splitlines()
        if r.returncode != 0 or len(out) < 2: nd.why = (r.stderr.strip() or 'no job on record')[:200]; return
        nd.job, nd.host = out[0], out[1]
        r = nd.ssh(f'test -f {FD}/env.sh && echo BOOT; test -d {PROJ}/tools && echo PROJ; hostname -i | cut -d" " -f1; nvidia-smi --query-gpu=index,memory.used,utilization.gpu --format=csv,noheader,nounits', timeout=60, tries=4)
        if r.returncode != 0: nd.why = ('ssh, tried 4 times: ' + (r.stderr.strip() or f'exit {r.returncode}'))[:200]; return
        L = r.stdout.strip().splitlines()
        if 'BOOT' not in L: nd.why = 'answers, but is not bootstrapped (tools/farm/up.sh)'; return
        rows = [[int(x) for x in l.replace(' ', '').split(',')] for l in L if l.count(',') == 2]
        nd.ip = next((l for l in L if l.count('.') == 3 and ',' not in l), ''); nd.gpus = rows; nd.free = [i for i, mem, util in rows if mem < 200]; nd.up = True
    th = [threading.Thread(target=probe, args=(nd,)) for nd in nodes]; [t.start() for t in th]; [t.join() for t in th]
    return nodes


def parse_gpus(txt):
    """ "1=1-7;3=0,2"  ->  {1: [1..7], 3: [0, 2]} """
    out = {}
    for part in filter(None, (txt or '').split(';')):
        n, lst = part.split('='); g = []
        for x in lst.split(','):
            if '-' in x: a, b = x.split('-'); g.extend(range(int(a), int(b) + 1))
            elif x != '': g.append(int(x))
        out[int(n)] = g
    return out


def follow(nd, logf, pidf, ends, seen=0, every=10, prefix='', quiet=None):
    """Print what a detached job on a node writes, until its process has ended. Returns (the last line that matches `ends`, lines seen)."""
    last = ''; gone = 0
    while True:
        r = nd.ssh(f'tail -n +{seen + 1} {logf} 2>/dev/null; kill -0 $(cat {pidf} 2>/dev/null) 2>/dev/null && echo __RUNNING__ || echo __ENDED__', timeout=120, tries=1)
        if r.returncode != 0 or not r.stdout.strip():
            if 'TRAINING_JOB_STOPPED' in (r.stderr or '') or 'must be in RUNNING state' in (r.stderr or ''):      # the node has been released (seen 30 Nov, 00:11: the farm was taken down under a render)
                return f'NODE {nd.n} IS GONE: its job is no longer running (released or lost), and what was on it went with it', seen
            gone += 1; say(f'(node {nd.n} did not answer; trying again)')
            if gone > 30: return last or f'node {nd.n} stopped answering', seen
            time.sleep(every); continue
        gone = 0; L = r.stdout.rstrip('\n').split('\n'); state = L.pop()
        for l in L:
            seen += 1
            if any(e in l for e in ends): last = l
            if not (quiet and quiet(l)): print(prefix + l[:400], flush=True)
        if state == '__ENDED__': return last, seen
        time.sleep(every)


def main():
    ap = argparse.ArgumentParser(prog='tools/farm/film.sh', add_help=True)
    ap.add_argument('snapshot'); ap.add_argument('tag')
    ap.add_argument('--rough', action='store_true'); ap.add_argument('--hd', action='store_true'); ap.add_argument('--uhd', action='store_true')
    ap.add_argument('--w', type=int); ap.add_argument('--h', type=int); ap.add_argument('--spp', type=int); ap.add_argument('--q'); ap.add_argument('--piece', type=int); ap.add_argument('--encode')
    ap.add_argument('--mix', action='store_true')      # tools/full_v11.sh's mix: the set pieces at full samples, the rest at three quarters
    ap.add_argument('--only', default=''); ap.add_argument('--seg', default=''); ap.add_argument('--from-film', type=int, default=0); ap.add_argument('--to-film', type=int, default=10 ** 9)
    ap.add_argument('--ranges', default=''); ap.add_argument('--sample', default=''); ap.add_argument('--frames', default=''); ap.add_argument('--png', action='store_true')
    ap.add_argument('--nodes', default=''); ap.add_argument('--gpus', default=''); ap.add_argument('--per-gpu', type=int, default=1); ap.add_argument('--head', type=int, default=0); ap.add_argument('--max-gpus', type=int, default=0); ap.add_argument('--all-gpus', action='store_true'); ap.add_argument('--chunk', type=int, default=4)
    ap.add_argument('--audio', default=''); ap.add_argument('--pull', default='film', choices=['film', 'frames', 'none']); ap.add_argument('--into', default='')
    ap.add_argument('--restart', action='store_true'); ap.add_argument('--no-push', action='store_true'); ap.add_argument('--stop', action='store_true'); ap.add_argument('--status', action='store_true')
    ap.add_argument('--allow-node-differences', action='store_true'); ap.add_argument('--env', default='')      # --env "K=V K2=V2": for the driver, tests only (MT_TEST_LOSE_AT)
    ap.add_argument('--driver-args', default='')      # passed to node/drive.mjs as they are, tests only (--watchdog-flag 0, --flush 0)
    a = ap.parse_args(); os.chdir(ROOT); S, TAG = a.snapshot, a.tag
    if not TAG.replace('_', '').isalnum(): sys.exit('the tag may hold letters, digits and _ only')
    mode = 'rough' if a.rough else 'hd' if a.hd else 'uhd' if a.uhd else ''
    if a.audio and not os.path.isfile(a.audio): sys.exit(f'--audio {a.audio}: no such file')
    if not mode and not (a.stop or a.status): sys.exit('say which film: --rough (1920x1080, 16 samples), --hd (1920x1080, each shot its own samples) or --uhd (3840x2160, each shot its own samples)')
    M = dict(MODES.get(mode or 'rough'))
    for k in ('w', 'h', 'spp', 'q', 'piece', 'encode'):
        if getattr(a, k) is not None: M[k] = getattr(a, k)
    if a.frames: M['encode'] = 'none'
    lock = os.path.join(ROOT, 'out/logs', f'film_{TAG}.pid')
    if not (a.stop or a.status):
        try:
            old = int(open(lock).read().strip()); os.kill(old, 0); sys.exit(f'tools/farm/film.sh is already at work on the tag {TAG} here (pid {old}): follow its log, or stop it first')
        except (OSError, ValueError): pass
        os.makedirs(os.path.dirname(lock), exist_ok=True); open(lock, 'w').write(str(os.getpid()))
    RUN = f'{MT}/run/{TAG}'; V = f'{MT}/view'; summary = {'snapshot': S, 'tag': TAG, 'mode': mode, **M, 'started': time.strftime('%Y-%m-%d %H:%M:%S %Z'), 'steps': {}}
    sumf = os.path.join(ROOT, 'out/logs', f'film_{TAG}_summary.json'); os.makedirs(os.path.dirname(sumf), exist_ok=True)
    def finish(ok, msg):
        summary.update({'ok': ok, 'result': msg, 'seconds': round(time.time() - T0, 1), 'ended': time.strftime('%Y-%m-%d %H:%M:%S %Z')}); json.dump(summary, open(sumf, 'w'), indent=1)
        print(f"== film done {time.strftime('%H:%M:%S')}: {msg}" if ok else f'== FILM FAILED: {msg}', flush=True); sys.exit(0 if ok else 1)
    step = lambda name: (summary['steps'].__setitem__(name, round(time.time() - T0, 1)), say(f'== {name}  ({el()})'))

    # ---- 1 the nodes -------------------------------------------------------------------------------------------------------------------------------------------
    step('nodes'); only = [int(x) for x in a.nodes.split(',') if x] if a.nodes else None; nodes = discover(only); want_g = parse_gpus(a.gpus)
    for nd in nodes:
        if nd.up: nd.use = [g for g in want_g.get(nd.n, [r[0] for r in nd.gpus] if a.all_gpus else nd.free) if g in [r[0] for r in nd.gpus]][:a.max_gpus or None]
        say(f"   node {nd.n}  job {nd.job or '?'}: " + (f"up, {len(nd.gpus)} GPUs, free {nd.free or 'none'}" + (f", busy {[r[0] for r in nd.gpus if r[0] not in nd.free]} (memory in use: somebody else's work)" if len(nd.free) < len(nd.gpus) else '') if nd.up else f'LEFT OUT: {nd.why}'))
    if a.stop or a.status:
        for nd in [x for x in nodes if x.up]:
            if a.stop: r = nd.ssh(f'for f in {RUN}/head.pid {RUN}/drive.pid {RUN}/finish.pid; do [ -f $f ] && kill -TERM -$(cat $f) 2>/dev/null; done; sleep 3; for f in {RUN}/head.pid {RUN}/drive.pid {RUN}/finish.pid; do [ -f $f ] && kill -KILL -$(cat $f) 2>/dev/null; done; pkill -KILL -f "user-data-dir={MT}/tmp/[m]t_{TAG}/" 2>/dev/null; echo "node {nd.n}: stopped what was running of {TAG}"')
            else: r = nd.ssh(f'for k in head drive finish; do f={RUN}/$k.pid; [ -f $f ] && kill -0 $(cat $f) 2>/dev/null && echo "node {nd.n}: $k running"; done; tail -2 {RUN}/head.log 2>/dev/null | cut -c1-300; ls {V}/out/frames/{TAG}_plates 2>/dev/null | wc -l')
            print(r.stdout.strip(), flush=True)
        sys.exit(0)
    up = [nd for nd in nodes if nd.up and nd.use]
    for nd in nodes:
        if nd.up and not nd.use: say(f'   node {nd.n} has no free GPU: left out')
    if not nodes: finish(False, 'the farm has no node on record (lab/v11/farm/node.env, lab/v11/farm/node<N>/node.env): tools/farm/up.sh launches one, tools/farm/up_more.sh 2 3 the others')
    if not up: finish(False, 'no node of the farm is up with a free GPU: ' + '; '.join(f'node {nd.n}: {nd.why or "no free GPU (--all-gpus shares the busy ones)"}' for nd in nodes))
    summary['nodes'] = {nd.n: {'job': nd.job, 'up': nd.up, 'why_not': nd.why, 'gpus_used': nd.use, 'gpus_busy_before': [r[0] for r in nd.gpus if r[0] not in nd.free]} for nd in nodes}
    head = next((nd for nd in up if nd.n == a.head), None) or up[0]
    say(f"   rendering on {len(up)} node(s), {sum(len(nd.use) for nd in up) * a.per_gpu} browsers: " + ', '.join(f'node {nd.n} GPUs {nd.use}' for nd in up) + f'; the head (pool, store, assemble, encode) is node {head.n}')

    # is this very render already going on the head? then follow it
    r = head.ssh(f'cat {RUN}/head.json 2>/dev/null; echo; kill -0 $(cat {RUN}/head.pid 2>/dev/null) 2>/dev/null && echo __RUNNING__ || echo __NO__')
    attached = False
    if not os.path.isdir(f'versions/{S}/src'):
        say(f'   versions/{S} is not here: making it (tools/snapshot.sh {S})'); r2 = subprocess.run(['tools/snapshot.sh', S], capture_output=True, text=True)
        if r2.returncode != 0: finish(False, f'tools/snapshot.sh {S} failed: {(r2.stdout + r2.stderr).strip()[-300:]}')

    # ---- 2 push ------------------------------------------------------------------------------------------------------------------------------------------------
    if '__RUNNING__' in r.stdout and not a.restart:
        say(f'   a render of {TAG} is already running on node {head.n}: following it (use --stop first to start it afresh)'); attached = True
    else:
        if not a.no_push:
            step('push'); res = {}
            def push(nd):
                for i in range(3):      # the builder's push has no second try of its own: a refused connection ends it
                    p = subprocess.run(['tools/farm/push.sh', S], env={**os.environ, 'FARM_NODE': str(nd.n)}, capture_output=True, text=True); res[nd.n] = (p.returncode, (p.stdout + p.stderr).strip().splitlines()[-1:] or [''])
                    if p.returncode == 0: break
                    time.sleep(5)
            th = [threading.Thread(target=push, args=(nd,)) for nd in up]; [t.start() for t in th]; [t.join() for t in th]
            for nd in up: say(f'   node {nd.n}: {res[nd.n][1][0][:200]}')
            bad = [n for n, (rc, _) in res.items() if rc != 0]
            if bad: finish(False, f'the push to node(s) {bad} failed: run it again (it goes on where it stopped)')
        def tools(nd):
            r = nd.ssh(f'mkdir -p {MT}/tools && echo OK'); p = rsync(['--delete', '--exclude', '.DS_Store', '--exclude', '__pycache__', 'tools/farm/multi/node/', f'{nd.host}:{MT}/tools/']); nd.tools_ok = 'OK' in r.stdout and p.returncode == 0
        th = [threading.Thread(target=tools, args=(nd,)) for nd in up]; [t.start() for t in th]; [t.join() for t in th]
        if not all(nd.tools_ok for nd in up): finish(False, 'could not copy the node tools to node(s) ' + str([nd.n for nd in up if not nd.tools_ok]))

        # ---- 3 the same source, the same node ------------------------------------------------------------------------------------------------------------------
        step('same source on every node?')
        me = json.loads(subprocess.run([PY, 'tools/farm/multi/node/mplan.py', 'manifest', ROOT, S], capture_output=True, text=True, check=True).stdout)
        def man(nd):
            r = nd.sh(f'python {MT}/tools/mplan.py manifest {PROJ} {S} --env < /dev/null')
            try: nd.man = json.loads(r.stdout.strip().splitlines()[-1])
            except Exception: nd.man = {'source_sha': '', 'error': (r.stdout + r.stderr).strip()[-300:]}
        th = [threading.Thread(target=man, args=(nd,)) for nd in up]; [t.start() for t in th]; [t.join() for t in th]
        for nd in up: say(f"   node {nd.n}: source {nd.man['source_sha'][:12] or 'UNREADABLE ' + nd.man.get('error', '')}  ({nd.man.get('files')} files, {round((nd.man.get('bytes') or 0) / 2 ** 20)} MiB)  " + ('= the Mac' if nd.man['source_sha'] == me['source_sha'] else f"NOT THE MAC'S ({me['source_sha'][:12]}); parts that differ: {[k for k in me['parts'] if me['parts'][k] != (nd.man.get('parts') or {}).get(k)]}"))
        diff = [nd.n for nd in up if nd.man['source_sha'] != me['source_sha']]
        if diff and not a.no_push:      # a file changed here between the push and this check (the live folders are being worked in): once more
            say(f'   pushing once more to node(s) {diff}')
            for nd in [x for x in up if x.n in diff]: push(nd); man(nd); say(f"   node {nd.n}: source {nd.man['source_sha'][:12]}  " + ('= the Mac' if nd.man['source_sha'] == me['source_sha'] else "STILL NOT THE MAC'S"))
            me = json.loads(subprocess.run([PY, 'tools/farm/multi/node/mplan.py', 'manifest', ROOT, S], capture_output=True, text=True, check=True).stdout); diff = [nd.n for nd in up if nd.man['source_sha'] != me['source_sha']]
        if diff: finish(False, f"node(s) {diff} do not hold the source the Mac has now (assets, data and tools are live folders: somebody changed a file after the push, or --no-push was given). Run the command again.")
        envs = {json.dumps(nd.man.get('env'), sort_keys=True) for nd in up}
        for nd in up: e = nd.man.get('env') or {}; say(f"   node {nd.n}: {e.get('chrome')}; driver {e.get('driver')}; {e.get('gpus')} fonts.conf {e.get('fonts_conf')}; DIN Condensed -> {e.get('din_condensed')}")
        if len(envs) > 1 and not a.allow_node_differences: finish(False, 'the nodes are not alike (browser, driver or fonts differ: the lines above): their pictures would differ. --allow-node-differences renders anyway.')
        summary['source_sha'] = me['source_sha']; summary['node_env'] = up[0].man.get('env'); summary['nodes_alike'] = len(envs) == 1

        # ---- 4 the head ----------------------------------------------------------------------------------------------------------------------------------------
        step('head'); flags = open('tools/farm/node/flags.json').read().strip(); full = ''
        if a.mix:
            full = next((l.split('=', 1)[1].strip() for l in open('tools/full_v11.sh') if l.startswith('FULL=')), '')
            if not full: finish(False, 'cannot read the list of set pieces (FULL=) from tools/full_v11.sh')
        ident = {'snapshot': S, 'source_sha': me['picture_sha'], 'w': M['w'], 'h': M['h'], 'spp': M['spp'], 'q': M['q'], 'mix': full, 'mix_scale': 0.75 if a.mix else 1, 'png': bool(a.png), 'words': 'inline', 'flags': flags, 'driver_args': a.driver_args, 'node_env': up[0].man.get('env')}
        spec = {**ident, 'id': hashlib.sha256(json.dumps(ident, sort_keys=True).encode()).hexdigest(), 'tag': TAG, 'piece': M['piece'], 'chunk': a.chunk, 'mode': mode}
        sel = ' '.join(f'--{k} {shlex.quote(str(v))}' for k, v in (('only', a.only), ('seg', a.seg), ('ranges', a.ranges), ('sample', a.sample), ('frames', a.frames)) if v) + (f' --from-film {a.from_film} --to-film {a.to_film}' if a.from_film or a.to_film < 10 ** 9 else '') + (f' --mix-full {shlex.quote(full)} --mix-scale 0.75' if a.mix else '')
        aside = f'''for d in {V}/out/frames/{TAG}_plates {V}/out/frames/{TAG}_words {V}/out/frames/final_{TAG} {RUN} {V}/out/video/{TAG}; do [ -e $d ] && mv $d $d.aside_$(date +%H%M%S); done; ''' if a.restart else ''
        script = f'''set -e; mt_view {shlex.quote(S)}
for f in {RUN}/head.pid {RUN}/drive.pid {RUN}/finish.pid; do [ -f $f ] && kill -TERM -$(cat $f) 2>/dev/null || true; done
{aside}mkdir -p {RUN}; cd {MT}
cat > {RUN}/spec.json <<'EOSPEC'
{json.dumps(spec)}
EOSPEC
python {MT}/tools/mplan.py plan {V} {shlex.quote(S)} {sel} > {RUN}/plan.json < /dev/null
rm -f {RUN}/head.json {RUN}/render_done.json {RUN}/finish.json {RUN}/token
echo "==== tools/farm/film.sh {S} {TAG} --{mode}  $(date -u +%FT%TZ)" >> {RUN}/head.log
nohup setsid node {MT}/tools/head.mjs --spec {RUN}/spec.json --plan {RUN}/plan.json --view {V} --state {RUN} >> {RUN}/head.log 2>&1 < /dev/null & echo $! > {RUN}/head.pid
for i in $(seq 1 100); do [ -s {RUN}/head.json ] && break; kill -0 $(cat {RUN}/head.pid) 2>/dev/null || break; sleep 0.2; done
python - <<'EOPY'
import json
p = json.load(open('{RUN}/plan.json')); print('PLAN ' + json.dumps({{'film_frames': p['film_frames'], 'film': len(p['film']), 'frames': len(p['frames']), 'three_panel_frames': p['three_panel_frames'], 'duration': p['duration'], 'notes': p['notes']}}))
EOPY
cat {RUN}/head.json 2>/dev/null || {{ echo; echo HEAD_DID_NOT_START; tail -5 {RUN}/head.log; }}
'''
        r = head.sh(script); out = r.stdout
        if 'HEAD_DID_NOT_START' in out or r.returncode != 0 or '"url"' not in out:
            refused = next((l for l in out.splitlines() if 'REFUSED' in l), '')
            finish(False, refused.split('== ', 1)[-1] if refused else f'the head did not start on node {head.n}: {(out + r.stderr).strip()[-400:]}')
        P = json.loads(next(l for l in out.splitlines() if l.startswith('PLAN '))[5:]); H = json.loads(out.strip().splitlines()[-1])
        if not os.path.exists(f'versions/{S}/edl.json'): subprocess.run([PY, 'tools/v10.py', 'info', '--root', f'versions/{S}'], capture_output=True, text=True)
        mine = json.load(open(f'versions/{S}/edl.json'))
        if mine['frames'] != P['film_frames']: finish(False, f"the cut list on the head has {P['film_frames']} film frames, the Mac's has {mine['frames']}: not the same snapshot")
        say(f"   the film: {P['film_frames']} frames ({P['duration']:.1f} s); this render: {P['film']} film frames from {P['frames']} page frames" + (f", {P['three_panel_frames']} of them in three panels" if P['three_panel_frames'] else '') + f"; {M['w']}x{M['h']}, " + (f"{M['spp']} samples" if M['spp'] else 'each shot its own samples' + (' (set pieces full, the rest x0.75)' if a.mix else '')) + f"; head at {H['url']}")
        for l in P['notes']: say('   note from the cut list: ' + l)
        summary.update({'film_frames_in_cut': P['film_frames'], 'film_frames': P['film'], 'page_frames': P['frames'], 'spec': spec['id'], 'head': head.n})

        # ---- 5 the drivers -------------------------------------------------------------------------------------------------------------------------------------
        step('drivers'); extra = ' '.join(f'export {shlex.quote(kv)};' for kv in a.env.split()) if a.env else ''
        tok = head.ssh(f'cat {RUN}/token').stdout.strip()
        if len(tok) < 16: finish(False, 'the head made no token')
        def drive(nd):
            sc = f'''set -e; mt_view {shlex.quote(S)}; mkdir -p {RUN}; cd {MT}
[ -f {RUN}/drive.pid ] && kill -TERM -$(cat {RUN}/drive.pid) 2>/dev/null || true
cat > {RUN}/spec.json <<'EOSPEC'
{json.dumps(spec)}
EOSPEC
read -r MT_TOKEN <<'EOTOK'
{tok}
EOTOK
export MT_TOKEN; {extra}
export TMPDIR={MT}/tmp/mt_{TAG}; mkdir -p $TMPDIR
echo "==== tools/farm/film.sh {S} {TAG} --{mode}  node {nd.n}  $(date -u +%FT%TZ)" >> {RUN}/drive.log
nohup setsid node {MT}/tools/drive.mjs --head {H['url']} --node {nd.n} --spec {RUN}/spec.json --view {V} --local {MT}/local/{TAG} --gpus {','.join(map(str, nd.use))} --per-gpu {a.per_gpu} --chunk {a.chunk} {a.driver_args} >> {RUN}/drive.log 2>&1 < /dev/null & echo $! > {RUN}/drive.pid
sleep 1; kill -0 $(cat {RUN}/drive.pid) && echo STARTED
'''
            r = nd.sh(sc); nd.started = 'STARTED' in r.stdout; nd.start_err = (r.stdout + r.stderr).strip()[-300:]
        th = [threading.Thread(target=drive, args=(nd,)) for nd in up]; [t.start() for t in th]; [t.join() for t in th]
        for nd in up:
            if not nd.started: say(f'   node {nd.n}: THE DRIVER DID NOT START: {nd.start_err}')
        if not any(nd.started for nd in up): finish(False, 'no driver started')
    # ---- follow the render ---------------------------------------------------------------------------------------------------------------------------------------
    step('render'); r = head.ssh(f"grep -n '^==== tools/farm/film.sh' {RUN}/head.log | tail -1 | cut -d: -f1"); seen = max(0, int(r.stdout.strip() or 1) - 1)
    last, seen = follow(head, f'{RUN}/head.log', f'{RUN}/head.pid', ['== render done', '== render FAILED', '== render REFUSED'], seen)
    for nd in up:      # each node's own account, and its log beside this side's
        r = nd.ssh(f"for i in 1 2 3 4 5 6 7 8 9 10; do kill -0 $(cat {RUN}/drive.pid 2>/dev/null) 2>/dev/null || break; sleep 2; done; pkill -KILL -f 'user-data-dir={MT}/tmp/[m]t_{TAG}/' 2>/dev/null; grep -E 'every browser has built|== driver done|WARNING|stopped \\(|THE HEAD' {RUN}/drive.log | tail -12 | cut -c1-400")      # the driver ends within seconds of the head; no browser of this tag is left behind
        for l in r.stdout.strip().splitlines(): say(f'   node {nd.n}: {l[9:] if l[2:3] == ":" else l}')
        rsync([f'{nd.host}:{RUN}/drive.log', f'out/logs/film_{TAG}_n{nd.n}_drive.log'])
    rsync([f'{head.host}:{RUN}/head.log', f'{head.host}:{RUN}/render_done.json', f'{head.host}:{RUN}/plan.json', f'{head.host}:{RUN}/manifest.jsonl', 'out/logs/'])
    for f in ('head.log', 'render_done.json', 'plan.json', 'manifest.jsonl'):
        if os.path.exists(f'out/logs/{f}'): os.replace(f'out/logs/{f}', f'out/logs/film_{TAG}_{f}')
    try: R = json.load(open(f'out/logs/film_{TAG}_render_done.json'))
    except Exception: R = {}
    summary['render'] = {k: R.get(k) for k in ('frames', 'have', 'stored', 'stored_mb', 'seconds', 'frames_per_min', 'nodes', 'workers', 'events', 'missing', 'why', 'piece', 'todo_at_start')}
    if '== render done' not in last: finish(False, (last.split('== ', 1)[-1] if last else 'the head ended without a result') + f'; out/logs/film_{TAG}_head.log' + ('. If other nodes are up, start the command again: another node becomes the head and every node offers it the frames it already rendered' if 'IS GONE' in last or 'stopped answering' in last else ''))

    # ---- 6 finish: account, assemble, check, encode ------------------------------------------------------------------------------------------------------------
    if a.frames: finish(True, f"{R.get('have')} control frames in {V}/out/frames/{TAG}_plates on node {head.n} ({R.get('seconds')} s, {R.get('frames_per_min')} frames/min); no film was assembled")
    step('finish: account for every frame, assemble, look for black frames, encode')
    r = head.sh(f'''cd {MT}; echo "==== finish  $(date -u +%FT%TZ)" >> {RUN}/finish.log
nohup setsid python {MT}/tools/mfinish.py --spec {RUN}/spec.json --plan {RUN}/plan.json --view {V} --state {RUN} --encode {M['encode']} >> {RUN}/finish.log 2>&1 < /dev/null & echo $! > {RUN}/finish.pid; grep -n '^==== finish' {RUN}/finish.log | tail -1 | cut -d: -f1''')
    last, _ = follow(head, f'{RUN}/finish.log', f'{RUN}/finish.pid', ['== finish done', '== finish FAILED'], max(0, int((r.stdout.strip().splitlines() or ['1'])[-1]) - 1), every=5, prefix='   ')
    rsync([f'{head.host}:{RUN}/finish.json', f'out/logs/film_{TAG}_finish.json'])
    try: Fi = json.load(open(f'out/logs/film_{TAG}_finish.json'))
    except Exception: Fi = {}
    summary['finish'] = {k: v for k, v in Fi.items() if k != 'shots'}; summary['frames_on_node'] = {'node': head.n, 'plates': f'{V}/out/frames/{TAG}_plates', 'words': f'{V}/out/frames/{TAG}_words', 'film': f'{V}/out/frames/final_{TAG}', 'videos': Fi.get('video_dir')}
    if '== finish done' not in last or not Fi.get('ok'): finish(False, (last.split('== ', 1)[-1] if last else 'the finish step ended without a result') + f'; the frames stay on node {head.n}')

    # ---- 7 pull, sound -------------------------------------------------------------------------------------------------------------------------------------------
    step('pull'); files = []
    left = []      # files that stay on the head because this disk is too full for them
    if a.pull != 'none' and Fi.get('videos'):
        dst = a.into or ('out/preview_v11' if M['encode'] == 'rough' else 'out/video'); os.makedirs(dst, exist_ok=True); t = time.time(); tot = 0
        for v in sorted(Fi['videos'], key=lambda v: v['bytes']):      # the small ones first; each file needs its own size here, twice while the sound is laid beside it
            free = os.statvfs('.').f_bavail * os.statvfs('.').f_frsize; needb = v['bytes'] * (2 if a.audio else 1)
            if free - needb < 10 * 2 ** 30:
                left.append(v['file']); say(f"   NOT PULLED: {v['file']} ({v['mib']} MiB{', twice that while the sound is added' if a.audio else ''}): the Mac has {free / 2 ** 30:.1f} GiB free and 10 GiB must stay free. It is on node {head.n}: {Fi.get('video_dir')}/{v['file']}"); continue
            p = rsync(['--partial', f"{head.host}:{Fi['video_dir']}/{v['file']}", dst + '/'])
            if p.returncode != 0: finish(False, f"the pull of {v['file']} failed ({p.stderr.strip()[-200:]}); the files are on node {head.n} in {Fi.get('video_dir')}")
            tot += v['bytes']
        if tot: say(f'   {len(Fi["videos"]) - len(left)} files, {tot / 2 ** 20:.0f} MiB in {time.time() - t:.0f} s = {tot / 2 ** 20 / max(time.time() - t, 0.1):.1f} MiB/s'); summary['pull_mib_s'] = round(tot / 2 ** 20 / max(time.time() - t, 0.1), 1)
        for v in [v for v in Fi['videos'] if v['file'] not in left]:
            src = os.path.join(dst, v['file']); out = src.replace('_silent.mp4', '.mp4')
            if a.audio:      # the picture is not encoded again: the sound is laid beside it
                br = '96k' if '_small' in out else '192k' if ('_rough' in out or '_web' in out) else '256k'
                # (the checker, 30 Nov 00:53: '-af apad' added, and the count below. Without it '-shortest' ended the file at the END OF THE MIX: a mix 0.07 s shorter than
                # the picture cost the film its last 3 frames, one 1.9 s shorter 47 of 238, and the command still said "film done". The sound is now padded with silence,
                # so the picture is always the shorter; and a file that does not hold every picture frame replaces nothing. lab/v11/farm/multi/check/CHECK.md)
                p = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', src, '-i', a.audio, '-c:v', 'copy', '-af', 'apad', '-c:a', 'aac', '-b:a', br, '-shortest', '-movflags', '+faststart', out + '.part.mp4'], capture_output=True, text=True)
                if p.returncode != 0: finish(False, f'could not add the sound to {src}: {p.stderr.strip()[-200:]}')
                got = subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-count_packets', '-show_entries', 'stream=nb_read_packets', '-of', 'csv=p=0', out + '.part.mp4'], capture_output=True, text=True).stdout.strip().rstrip(',')
                if got != str(v.get('frames')): os.remove(out + '.part.mp4'); finish(False, f"with the sound beside it {out} would hold {got or '?'} picture frames, the film has {v.get('frames')}: nothing was replaced, the silent file is {src}")
                os.replace(out + '.part.mp4', out); os.remove(src)
            else: out = src
            sz = os.path.getsize(out); files.append({'file': out, 'mib': round(sz / 2 ** 20, 1), 'what': v['what'], 'sound': bool(a.audio)}); say(f"   {out}  {sz / 2 ** 20:.1f} MiB  ({v['what']}{', with the sound' if a.audio else ', no sound'})")
            if '_small' in out and sz >= 30 * 2 ** 20: finish(False, f'{out} is {sz / 2 ** 20:.1f} MiB: over the 30 MiB a phone takes')
    if a.pull == 'frames':
        r = head.ssh(f'cd {V}/out/frames && du -sb {TAG}_plates {TAG}_words final_{TAG} | cut -f1 | paste -sd+ | bc'); needb = int(r.stdout.strip() or 0); free = os.statvfs('.').f_bavail * os.statvfs('.').f_frsize
        if free - needb < 10 * 2 ** 30: say(f'   THE FRAMES WERE NOT PULLED: {needb / 2 ** 30:.1f} GiB of them, {free / 2 ** 30:.1f} GiB free here (the floor is 10). They stay on node {head.n}: {V}/out/frames/'); summary['frames_pulled'] = False
        else:
            d = a.into or 'out/frames'; os.makedirs(d, exist_ok=True); t = time.time()
            p1 = subprocess.Popen(SSH + [head.host, f'cd {V}/out/frames && tar -cf - --exclude _stale --exclude _bad {TAG}_plates {TAG}_words final_{TAG}'], stdout=subprocess.PIPE); p2 = subprocess.run(['tar', '-xf', '-', '-C', d], stdin=p1.stdout); p1.wait()
            ok = p1.returncode == 0 and p2.returncode == 0; say(f'   frames: {needb / 2 ** 20:.0f} MiB in {time.time() - t:.0f} s -> {d}/{TAG}_plates, {TAG}_words, final_{TAG}' if ok else '   THE PULL OF THE FRAMES FAILED'); summary['frames_pulled'] = ok
    summary['files'] = files; summary['files_left_on_the_head'] = left
    fpm = R.get('frames_per_min'); per = '; '.join(f"node {k}: {v.get('stored')} frames, {v.get('s_per_frame_per_browser')} s/frame/GPU" for k, v in sorted((R.get('nodes') or {}).items()))
    finish(True, f"{Fi.get('film_frames')} film frames ({'the whole film' if Fi.get('whole_film') else 'a part of the film'}) at {M['w']}x{M['h']}; rendered {R.get('stored')} frames in {R.get('seconds')} s = {fpm} frames/min on {len(R.get('nodes') or {})} node(s) ({per}); contexts lost {Fi.get('contexts_lost')}; black frames that are faults: {len(Fi.get('black_FAULT') or [])}; {time.time() - T0:.0f} s in all; " + (', '.join(f['file'] for f in files) if files else f"the files are on node {head.n} in {Fi.get('video_dir')}") + (f"; NOT PULLED, this disk is too full: {', '.join(left)} (on node {head.n} in {Fi.get('video_dir')})" if left else '') + f'; summary {os.path.relpath(sumf, ROOT)}')


if __name__ == '__main__':
    main()
