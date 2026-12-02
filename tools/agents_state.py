#!/usr/bin/env python3
"""agents_state.py: what is every running agent doing RIGHT NOW? For each agent transcript of this session's workflows written in the last 3 hours:
its label, how long ago it last wrote, and what the last thing was: a request to the model that has not been answered (THINKING, with for how long), a tool
call that has not returned (TOOL, which, how long), or finished. Also, over its last 30 minutes: how many model turns it took and the longest one.
Reads only. The owner, 30 Nov 2026: "monitor them continuously to ensure that they're working"."""
import glob, json, os, sys, time
TR = '/Users/ataha/.claude/projects/-Users-ataha-Desktop/586d3fad-2396-4a6d-bd11-3117795ad086/subagents/workflows'
now = time.time(); rows = []
# runs the director stopped (their agents' last line stays "waiting" for ever): out/logs/pulse_stopped.txt, one run id a line
try: STOPPED = set(l.split()[0] for l in open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'out/logs/pulse_stopped.txt')) if l.strip())
except Exception: STOPPED = set()
def parse_ts(s):
    try: return time.mktime(time.strptime(s[:19], '%Y-%m-%dT%H:%M:%S')) - time.timezone
    except Exception: return None
for p in glob.glob(TR + '/*/agent-*.jsonl'):
    m = os.path.getmtime(p)
    if now - m > 3 * 3600: continue
    try: label = json.load(open(p.replace('.jsonl', '.meta.json'))).get('description') or ''
    except Exception: label = ''
    run = os.path.basename(os.path.dirname(p))
    if run in STOPPED: continue
    with open(p, 'rb') as f:
        f.seek(0, 2); size = f.tell(); f.seek(max(0, size - 1500000)); data = f.read().decode('utf-8', 'ignore')
    ev = []
    for l in data.split('\n')[1:]:
        if not l.strip(): continue
        try: j = json.loads(l)
        except Exception: continue
        ts = parse_ts(j.get('timestamp', '') or ''); typ = j.get('type', ''); kind = typ; tool = ''
        c = (j.get('message') or {}).get('content')
        if isinstance(c, list):
            for part in c:
                if part.get('type') == 'tool_use': kind = 'tool_use'; tool = part.get('name', '') + ' ' + json.dumps(part.get('input', {}))[:70]
                elif part.get('type') == 'tool_result' and kind != 'tool_use': kind = 'tool_result'
        if ts: ev.append((ts, kind, tool))
    if not ev: continue
    last = ev[-1]; age = (now - last[0]) / 60
    # model turns in the last 30 min: from an api-request (or a tool_result / user line) to the next assistant line
    turns = []; t_req = None
    for ts, kind, tool in ev:
        if kind in ('api-request', 'tool_result', 'user') and t_req is None: t_req = ts
        elif kind in ('assistant', 'tool_use') and t_req is not None:
            if now - ts < 1800: turns.append(ts - t_req)
            t_req = None
    if last[1] in ('api-request', 'tool_result', 'user'): state = f'THINKING {age:.0f} min'
    elif last[1] == 'tool_use': state = f'TOOL {age:.0f} min: {last[2][:60]}'
    elif last[1] == 'attachment' or age > 20: state = f'ended {age:.0f} min ago' if age > 6 else f'between steps ({last[1]})'
    else: state = f'{last[1]} {age:.0f} min ago'
    rows.append((age, label or os.path.basename(p)[6:20], state, len(turns), max(turns) / 60 if turns else 0, sum(turns) / 60 if turns else 0))
rows.sort(key=lambda r: r[1])
print(f"{'agent':34s} {'now':52s} turns/30min  longest  thinking in 30 min")
slow = []
for age, label, state, n, mx, tot in rows:
    if state.startswith('ended') and age > 45: continue
    print(f"{label[:34]:34s} {state[:52]:52s} {n:5d}      {mx:5.1f} m   {tot:5.1f} m")
    if state.startswith('THINKING') and age >= 15: slow.append(f'{label} thinking {age:.0f} min')
    if state.startswith('TOOL') and age >= 25: slow.append(f'{label} in one tool call {age:.0f} min')
if slow: print('SLOW: ' + '; '.join(slow))
