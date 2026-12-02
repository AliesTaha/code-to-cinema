#!/usr/bin/env python3
"""waits.py: runs ON the farm node. Where the threads of OUR browsers' GPU process and page process spend their time: sampled a few hundred times a second for
a few seconds from /proc (state of each thread, the system call it is blocked in, its voluntary context switches). No tool is installed; nothing is traced.

  waits.py --tree @bench/pid [--secs 3] [--hz 300]

A thread that is RUNNING is burning CPU; one sleeping in ioctl is inside the NVIDIA kernel driver (waiting for the GPU); in futex it waits for another thread;
in epoll_wait / poll / ppoll it is idle in its message loop (waiting for the other process, or for a timer).
"""
import argparse, json, os, re, sys, time

SYS = {0: 'read', 1: 'write', 7: 'poll', 16: 'ioctl', 23: 'select', 35: 'nanosleep', 47: 'recvmsg', 46: 'sendmsg', 202: 'futex', 230: 'clock_nanosleep', 232: 'epoll_wait', 271: 'ppoll', 281: 'epoll_pwait', 24: 'sched_yield', 441: 'epoll_pwait2'}
TREE = set()


def in_tree(pid):
    n = 0
    while pid not in ('0', '1') and n < 12:
        if pid in TREE: return True
        try:
            with open(f'/proc/{pid}/stat') as f: s = f.read()
            pid = s[s.rindex(')') + 2:].split()[1]; n += 1
        except Exception: return False
    return False


def kind(pid):
    try:
        with open(f'/proc/{pid}/cmdline', 'rb') as f: cl = f.read().replace(b'\0', b' ').decode('utf8', 'replace')
    except Exception: return None
    if not os.path.basename(cl.split(' ', 1)[0]) == 'chrome': return None
    m = re.search(r'--type=([a-z-]+)', cl)
    return {'gpu-process': 'gpu', 'renderer': 'page'}.get(m.group(1)) if m else None


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--tree', required=True); ap.add_argument('--secs', type=float, default=3); ap.add_argument('--hz', type=float, default=300)
    a = ap.parse_args(); TREE.update((open(a.tree[1:]).read() if a.tree.startswith('@') else a.tree).replace(',', ' ').split())
    procs = [(p, kind(p)) for p in os.listdir('/proc') if p.isdigit() and in_tree(p)]; procs = [(p, k) for p, k in procs if k]
    th = []
    for p, k in procs:
        for t in os.listdir(f'/proc/{p}/task'):
            try:
                with open(f'/proc/{p}/task/{t}/comm') as f: th.append((p, t, k, f.read().strip()))
            except Exception: pass
    def ctx(p, t):
        try:
            with open(f'/proc/{p}/task/{t}/status') as f: s = f.read()
            return int(re.search(r'voluntary_ctxt_switches:\s+(\d+)', s).group(1)), int(re.search(r'nonvoluntary_ctxt_switches:\s+(\d+)', s).group(1))
        except Exception: return (0, 0)
    c0 = {(p, t): ctx(p, t) for p, t, _, _ in th}; C = {}; n = 0; t0 = time.time(); ok_sys = True
    while time.time() - t0 < a.secs:
        for p, t, k, nm in th:
            try:
                with open(f'/proc/{p}/task/{t}/stat') as f: s = f.read()
                st = s[s.rindex(')') + 2]
            except Exception: continue
            w = 'RUNNING'
            if st != 'R':
                try:
                    with open(f'/proc/{p}/task/{t}/syscall') as f: sc = f.read().split()[0]
                    w = SYS.get(int(sc), 'syscall ' + sc) if sc.lstrip('-').isdigit() else sc
                except Exception: ok_sys = False; w = 'sleeping'
            C.setdefault((k, nm), {}); C[(k, nm)][w] = C[(k, nm)].get(w, 0) + 1
        n += 1; time.sleep(max(0, 1 / a.hz - 0.0005))
    dt = time.time() - t0; out = {'samples': n, 'secs': round(dt, 2), 'syscall_names_readable': ok_sys, 'processes': {k: sum(1 for _, kk in procs if kk == k) for k in ('gpu', 'page')}, 'threads': {}}
    sw = {}
    for p, t, k, nm in th:
        c1 = ctx(p, t); sw[(k, nm)] = sw.get((k, nm), 0) + (c1[0] - c0[(p, t)][0])
    for (k, nm), d in sorted(C.items(), key=lambda x: -sum(v for kk, v in x[1].items() if kk == 'RUNNING') - sw.get(x[0], 0) * 1e-6):
        tot = sum(d.values()); row = {w: round(v / tot, 3) for w, v in sorted(d.items(), key=lambda x: -x[1])}
        if row.get('RUNNING', 0) > 0.005 or sw.get((k, nm), 0) / dt > 50: out['threads'][f'{k}:{nm}'] = {'share_of_time': row, 'sleeps_per_s': round(sw.get((k, nm), 0) / dt)}
    print(json.dumps(out, indent=1))


if __name__ == '__main__':
    main()
