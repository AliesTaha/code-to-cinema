import json, sys
t = json.load(open(sys.argv[1]))
kws = [k.lower() for k in sys.argv[2].split(',')]
n = 0
for k, v in sorted(t.items()):
    hay = ' '.join([k, v.get('name', ''), ' '.join(v.get('tags', [])), v.get('category', ''), v.get('description', '') or '']).lower()
    hit = [w for w in kws if w in hay]
    if hit:
        d = v.get('dimensions', [])
        dm = 'x'.join('%.2f' % (x / 1000) for x in d) if d else '?'
        print('%-30s %-10s %-40s [%s] %s' % (k, dm, v.get('category', '')[:40], ','.join(hit), (v.get('description', '') or '')[:120]))
        n += 1
print(n, 'rows')
