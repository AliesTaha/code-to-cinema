#!/usr/bin/env python3
"""watch.py: runs ON the farm node. What the hardware is doing while browsers render: every second, the GPUs (nvidia-smi: load, memory, power), every CPU
(/proc/stat) and the CPU time of the browsers' processes by kind (Chrome's GPU process, its page process, its other processes, node), with the busiest
threads of the GPU processes by name. Needs nothing installed.

  watch.py --secs 30 [--out bench/x.jsonl] [--every 1]      prints one summary JSON line at the end (means over the window); --out keeps every sample

Reads only /proc and nvidia-smi; prints no command line of any process.
"""
import argparse, json, os, re, subprocess, sys, time

HZ = os.sysconf('SC_CLK_TCK'); NCPU = os.cpu_count()


def cpu_times():
    out = {}
    with open('/proc/stat') as f:
        for line in f:
            if not line.startswith('cpu'): break
            p = line.split(); v = list(map(int, p[1:9])); idle = v[3] + v[4]; out[p[0]] = (sum(v), idle)
    return out


def kind_of(pid):
    try:
        with open(f'/proc/{pid}/comm') as f: comm = f.read().strip()
        if comm not in ('chrome', 'node', 'MainThread', 'ffmpeg') and not comm.startswith('python'): return None
        with open(f'/proc/{pid}/cmdline', 'rb') as f: cl = f.read().replace(b'\0', b' ').decode('utf8', 'replace')      # Chrome's child processes rewrite theirs as one string
    except Exception: return None
    exe = os.path.basename(cl.split(' ', 1)[0]) if cl else comm
    if exe == 'node': return 'node'
    if exe.startswith('python'): return 'python'
    if exe == 'ffmpeg': return 'ffmpeg'
    if exe != 'chrome': return None
    m = re.search(r'--type=([a-z-]+)', cl)
    if not m: return 'chrome_browser'
    return {'gpu-process': 'chrome_gpu', 'renderer': 'chrome_page', 'utility': 'chrome_utility', 'zygote': 'chrome_zygote'}.get(m.group(1), 'chrome_other')


TREE = set()      # --tree: only processes that descend from one of these pids (the drivers of OUR browsers), so that another agent's browsers on the node are not counted


def in_tree(pid):
    seen = 0
    while pid not in ('0', '1') and seen < 12:
        if pid in TREE: return True
        try:
            with open(f'/proc/{pid}/stat') as f: s = f.read()
            pid = s[s.rindex(')') + 2:].split()[1]; seen += 1
        except Exception: return False
    return False


def proc_times(kinds):
    """pid -> (kind, jiffies); and for GPU processes thread name -> jiffies"""
    P = {}; TH = {}
    for d in os.listdir('/proc'):
        if not d.isdigit(): continue
        k = kinds.get(d)
        if k is None:
            k = kind_of(d) or ''
            if k and TREE and not in_tree(d): k = ''
            kinds[d] = k
        if not k: continue
        try:
            with open(f'/proc/{d}/stat') as f: s = f.read()
            r = s[s.rindex(')') + 2:].split(); P[d] = (k, int(r[11]) + int(r[12]), int(r[21]) * 4096)      # utime + stime, rss pages
            if k in ('chrome_gpu', 'chrome_page'):
                for t in os.listdir(f'/proc/{d}/task'):
                    try:
                        with open(f'/proc/{d}/task/{t}/stat') as f: s = f.read()
                        nm = s[s.index('(') + 1:s.rindex(')')]; r = s[s.rindex(')') + 2:].split(); TH[(k, d, t, nm)] = int(r[11]) + int(r[12])
                    except Exception: pass
        except Exception: kinds[d] = ''
    return P, TH


def gpus():
    try:
        out = subprocess.run(['nvidia-smi', '--query-gpu=index,utilization.gpu,utilization.memory,memory.used,power.draw', '--format=csv,noheader,nounits'], capture_output=True, text=True, timeout=10).stdout
        return [[float(x) if x.strip().replace('.', '', 1).isdigit() else 0.0 for x in l.split(',')] for l in out.strip().splitlines()]
    except Exception: return []


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--secs', type=float, default=20); ap.add_argument('--every', type=float, default=1.0); ap.add_argument('--out', default=''); ap.add_argument('--label', default=''); ap.add_argument('--tree', default='')      # --tree: pids, or @file holding pids
    a = ap.parse_args(); kinds = {}
    if a.tree: TREE.update((open(a.tree[1:]).read() if a.tree.startswith('@') else a.tree).replace(',', ' ').split())
    fh = open(a.out, 'w') if a.out else None
    c0 = cpu_times(); p0, t0 = proc_times(kinds); w0 = time.time(); S = []; end = w0 + a.secs
    while time.time() < end:
        time.sleep(max(0.05, a.every - 0.12)); g = gpus(); c1 = cpu_times(); p1, t1 = proc_times(kinds); w1 = time.time(); dt = w1 - w0
        busy = []
        for k, (tot, idle) in c1.items():
            if k == 'cpu' or k not in c0: continue
            d = tot - c0[k][0]; busy.append(0.0 if d <= 0 else 1 - (idle - c0[k][1]) / d)
        by = {}; n = {}; rss = {}
        for pid, (k, j, r) in p1.items():
            cores = (j - p0[pid][1]) / HZ / dt if pid in p0 else 0.0
            by[k] = by.get(k, 0) + cores; n[k] = n.get(k, 0) + 1; rss[k] = rss.get(k, 0) + r
        th = {}
        for key, j in t1.items():
            if key in t0: th[(key[0], key[3])] = th.get((key[0], key[3]), 0) + (j - t0[key]) / HZ / dt
        s = {'t': round(w1, 2), 'cpus_busy_sum': round(sum(busy), 1), 'cpus_over_50': sum(1 for b in busy if b > 0.5), 'cpus_over_90': sum(1 for b in busy if b > 0.9),
             'cores_by_kind': {k: round(v, 2) for k, v in sorted(by.items())}, 'procs': n, 'rss_gb': {k: round(v / 2 ** 30, 1) for k, v in rss.items()},
             'gpu_threads': {f'{k[0]}:{k[1]}': round(v, 2) for k, v in sorted(th.items(), key=lambda x: -x[1])[:10] if v > 0.02},
             'gpu': [{'i': int(x[0]), 'util': x[1], 'memutil': x[2], 'mem_mb': x[3], 'w': x[4]} for x in g if len(x) >= 5]}
        S.append(s); c0, p0, t0, w0 = c1, p1, t1, w1
        if fh: fh.write(json.dumps(s) + '\n'); fh.flush()
    if not S: return
    m = lambda f: round(sum(f(s) for s in S) / len(S), 2)
    kinds_seen = sorted({k for s in S for k in s['cores_by_kind']}); ng = max(len(s['gpu']) for s in S)
    thr = {}
    for s in S:
        for k, v in s['gpu_threads'].items(): thr[k] = thr.get(k, 0) + v / len(S)
    out = {'label': a.label, 'samples': len(S), 'cpus': NCPU, 'cpus_busy_sum': m(lambda s: s['cpus_busy_sum']), 'cpus_over_50': m(lambda s: s['cpus_over_50']), 'cpus_over_90': m(lambda s: s['cpus_over_90']),
           'cores_by_kind': {k: m(lambda s: s['cores_by_kind'].get(k, 0)) for k in kinds_seen}, 'procs': S[-1]['procs'], 'rss_gb': S[-1]['rss_gb'],
           'threads_cores': {k: round(v, 2) for k, v in sorted(thr.items(), key=lambda x: -x[1])[:8]},
           'gpu_util': [m(lambda s: s['gpu'][i]['util'] if i < len(s['gpu']) else 0) for i in range(ng)], 'gpu_mem_mb': [max(s['gpu'][i]['mem_mb'] if i < len(s['gpu']) else 0 for s in S) for i in range(ng)],
           'gpu_w': [m(lambda s: s['gpu'][i]['w'] if i < len(s['gpu']) else 0) for i in range(ng)]}
    print(json.dumps(out))


if __name__ == '__main__':
    main()
