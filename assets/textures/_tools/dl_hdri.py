import json, os, sys, subprocess, hashlib
S, ROOT = sys.argv[1], sys.argv[2]
ids = sys.argv[3:]
UA = 'asset-library-fetch/1.0'
def md5(p):
    h = hashlib.md5()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()
log = []
os.makedirs(os.path.join(ROOT, 'assets', 'hdri'), exist_ok=True)
for i in ids:
    d = json.load(open(os.path.join(S, 'api', 'hfiles', i + '.json')))
    f = d['hdri']['2k']['hdr']
    dest = os.path.join(ROOT, 'assets', 'hdri', os.path.basename(f['url']))
    ok = False
    for attempt in range(3):
        if os.path.exists(dest) and os.path.getsize(dest) == f['size'] and md5(dest) == f['md5']:
            ok = True
            break
        r = subprocess.run(['curl', '-sS', '-L', '-A', UA, '--retry', '3', '--max-time', '300', '-o', dest + '.part', f['url']], capture_output=True, text=True)
        if r.returncode == 0:
            os.replace(dest + '.part', dest)
        else:
            print('curl err', i, r.stderr[:200])
    print('%-28s %s %.1f MB %s' % (i, 'OK ' if ok else 'BAD', f['size'] / 1e6, os.path.basename(dest)))
    log.append(dict(id=i, url=f['url'], size=f['size'], md5=f['md5'], path=os.path.relpath(dest, ROOT), ok=ok))
json.dump(log, open(os.path.join(S, 'dl_hdri_log.json'), 'w'), indent=1)
