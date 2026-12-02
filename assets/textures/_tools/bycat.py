import json, sys
t = json.load(open(sys.argv[1]))
pref = sys.argv[2]
n = 0
for k, v in sorted(t.items()):
    if v.get('category', '').startswith(pref):
        d = v.get('dimensions', [])
        dm = 'x'.join('%.2f' % (x / 1000) for x in d) if d else '?'
        print('%-30s %-10s %-34s %s' % (k, dm, v.get('category', '').split('/')[-1][:34], ','.join(v.get('tags', []))[:110]))
        n += 1
print(n, 'rows')
