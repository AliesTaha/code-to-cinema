#!/usr/bin/env python3
"""health.py: is the RTX farm fit to render RIGHT NOW? One line on stdout; exit 0 = healthy, 1 = not. It only reads (no deploy, no scale, no job).

Healthy means exactly what a render needs: a box is ACTIVE with a replica, answers `info` inside 30 s, was built from the tools as they are now, is not being
replaced, says ready, sees all its cards, and has room on its work disk. `--selftest` also has a browser on every card build the film's page and draw frames
(about a minute of the whole machine: the watchdog does it every half hour and whenever render calls have been failing).
Written by the director, 30 Nov 2026, on the owner's word: "remember to monitor the health of the RTXs because they're so pivotal to us"."""
import importlib.util, json, os, sys, time
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
spec = importlib.util.spec_from_file_location('rtx', os.path.join(ROOT, 'tools/rtx/rtx.py')); rtx = importlib.util.module_from_spec(spec); spec.loader.exec_module(rtx)
rtx.say = lambda *a, **k: None


def main():
    os.chdir(ROOT); probs = []; note = []
    try:
        boxes = rtx.live_boxes(quiet=True)
    except Exception as e:
        print(f'UNHEALTHY the API does not answer: {repr(e)[:160]}'); return 1
    if not boxes:
        try:
            F = rtx.farm(); mid = rtx.model_id(F); ds = rtx.deployments(mid) if mid else []
            note.append('deployments: ' + ', '.join(f"{d['id']} {d.get('status')} x{d.get('active_replica_count')}" for d in ds if d.get('status') != 'INACTIVE') or 'none active')
        except Exception as e: note.append(repr(e)[:120])
        print('UNHEALTHY no box is up, answering and built from the present tools; ' + '; '.join(note)); return 1
    cards = 0
    for b in boxes:
        try: i = rtx._req(b.url, {'action': 'info'}, 'POST', 30)
        except Exception as e: probs.append(f'{b.dep} stopped answering: {repr(e)[:100]}'); continue
        g = [l for l in (i.get('gpus') or '').splitlines() if l.strip()]; cards += len(g)
        if len(g) != b.cards: probs.append(f'{b.dep} sees {len(g)} of {b.cards} cards')
        try: avail = int((i.get('df') or '').split()[-1]) / 2 ** 30
        except Exception: avail = -1
        if 0 <= avail < 20: probs.append(f'{b.dep} has {avail:.0f} GiB left on its work disk')
        jobs = i.get('jobs') or {}; live = sum(1 for s in jobs.values() if s in ('rendering', 'queued', 'starting', 'assembling', 'encoding'))
        note.append(f"{b.dep}: {len(g)} cards, up {i.get('up_s', 0) // 60} min, {live} job(s) in hand, disk {avail:.0f} GiB free")
        if '--selftest' in sys.argv and live > 2 and '--force' not in sys.argv:
            note.append(f'self-test skipped: {live} jobs in hand (the box is plainly rendering)')
        elif '--selftest' in sys.argv:
            t = time.time()
            try:
                ok = rtx.selftest(b)
                if ok: note.append(f'self-test passed on every card in {time.time() - t:.0f} s')
                else: probs.append(f'{b.dep} self-test FAILED: not every card drew its frame')
            except Exception as e: probs.append(f'{b.dep} self-test did not finish: {repr(e)[:120]}')
    if probs: print('UNHEALTHY ' + '; '.join(probs) + ' | ' + '; '.join(note)); return 1
    print(f'OK {cards} cards | ' + '; '.join(note)); return 0


if __name__ == '__main__':
    sys.exit(main())
