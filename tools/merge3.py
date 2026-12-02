#!/usr/bin/env python3
"""merge3.py: bring a builder's changed COPY of a live module into the live file, three ways.

  python tools/merge3.py <their file> <live file> [--base <file>] [--out <file>] [--apply]

A builder copied a live module at some moment, changed its copy, and the live file has moved on since. This finds the version the copy was taken from
(--base, or the archived state of that module nearest to the builder's file: every snapshot in versions/*/src, every before-copy in versions/v10_before
and versions/v11_before, and the builders' own untouched copies in lab/*/*/{snap,orig}), then merges:  live + (theirs - base)  with `git merge-file`.

Prints the base it chose and how far the builder's file is from it (changed lines), the number of conflicts, and each conflict's place.
Without --apply the result goes to --out (default: <live>.merged beside the live file) and the live file is not touched.
With --apply and NO conflicts the live file is replaced (a copy of it is kept in versions/v11_before/<name>_<HHMM>_before_merge.js) and node --check is run.
"""
import argparse, glob, os, shutil, subprocess, sys, time
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def changed(a, b):
    r = subprocess.run(['diff', '-U0', a, b], capture_output=True, text=True, errors='replace')
    return sum(1 for l in r.stdout.splitlines() if l[:1] in '+-' and l[:3] not in ('+++', '---'))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('theirs'); ap.add_argument('live'); ap.add_argument('--base', default=''); ap.add_argument('--out', default=''); ap.add_argument('--apply', action='store_true')
    a = ap.parse_args(); theirs, live = os.path.abspath(a.theirs), os.path.abspath(a.live); rel = os.path.relpath(live, HERE); name = os.path.basename(live); stem = os.path.splitext(name)[0]
    base = a.base
    if not base:
        cands = set(glob.glob(os.path.join(HERE, 'versions', '*', rel)))
        for d in ('versions/v10_before', 'versions/v11_before', 'versions/v09_before'):
            cands |= set(glob.glob(os.path.join(HERE, d, f'*{stem}*')))
        cands |= set(glob.glob(os.path.join(HERE, 'versions', 'v10_before', '*', rel)))
        cands |= set(glob.glob(os.path.join(HERE, 'lab', '*', '*', 'snap', rel))) | set(glob.glob(os.path.join(HERE, 'lab', '*', '*', 'orig', '*' + name)))
        cands = [c for c in cands if os.path.isfile(c) and os.path.abspath(c) != theirs]
        if not cands: sys.exit('no archived state of ' + rel + ' found: give --base')
        scored = sorted((changed(c, theirs), -os.path.getmtime(c), c) for c in cands); base = scored[0][2]
        print(f'base: {os.path.relpath(base, HERE)}  (the builder changed {scored[0][0]} lines of it; next nearest: {scored[1][0] if len(scored) > 1 else "-"} lines)')
    print(f'live differs from that base by {changed(base, live)} changed lines; theirs by {changed(base, theirs)}')
    out = a.out or live + '.merged'
    r = subprocess.run(['git', 'merge-file', '-p', '--diff3', '-L', 'live', '-L', 'base', '-L', 'theirs', live, base, theirs], capture_output=True, text=True, errors='replace')
    open(out, 'w').write(r.stdout); n = r.returncode
    if n < 0 or n > 120: sys.exit('git merge-file failed: ' + r.stderr[:400])
    print(f'conflicts: {n}  -> {os.path.relpath(out, HERE)}')
    if n:
        for i, l in enumerate(r.stdout.splitlines(), 1):
            if l.startswith('<<<<<<< '): print(f'   conflict at line {i} of the merged file')
        return n
    if a.apply:
        keep = os.path.join(HERE, 'versions', 'v11_before', f'{stem}_{time.strftime("%H%M")}_before_merge{os.path.splitext(name)[1]}'); os.makedirs(os.path.dirname(keep), exist_ok=True); shutil.copy2(live, keep)
        shutil.copy2(out, live); os.remove(out)
        c = subprocess.run(['node', '--check', live], capture_output=True, text=True) if live.endswith(('.js', '.mjs')) else None
        print(f'applied to {rel} (before-copy: {os.path.relpath(keep, HERE)})' + ('' if not c else ('; parses' if c.returncode == 0 else '; DOES NOT PARSE: ' + c.stderr[:300])))
    return 0


if __name__ == '__main__':
    sys.exit(main())
