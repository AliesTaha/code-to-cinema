"""Download selected Poly Haven texture maps at 2k JPG with curl, verify md5, write a download log.
usage: dl_textures.py <scratch> <project_root>
"""
import json, os, sys, subprocess, hashlib
from concurrent.futures import ThreadPoolExecutor

S, ROOT = sys.argv[1], sys.argv[2]
UA = 'asset-library-fetch/1.0'
RES = '2k'
# Poly Haven map key -> canonical token used in our file names
CANON = [('Diffuse', 'diff'), ('nor_gl', 'nor_gl'), ('Rough', 'rough'), ('AO', 'ao'),
         ('Displacement', 'disp'), ('arm', 'arm'), ('Metal', 'metal')]
EXTRA = {
    'hessian_230': [('Mask', 'mask')],
    'book_pattern': [('col1', 'diff'), ('col2', 'diff_col2'), ('page', 'page')],
}
SKIP_METAL = {'hessian_230'}  # fabric "Metal" map is not useful here

def md5(p):
    h = hashlib.md5()
    with open(p, 'rb') as f:
        for b in iter(lambda: f.read(1 << 20), b''):
            h.update(b)
    return h.hexdigest()

jobs = []
for i in open(os.path.join(S, 'sel_textures.txt')).read().split():
    d = json.load(open(os.path.join(S, 'api', 'files', i + '.json')))
    maps = list(CANON) + EXTRA.get(i, [])
    for key, tok in maps:
        if key not in d:
            continue
        if key == 'Metal' and i in SKIP_METAL:
            continue
        f = d[key].get(RES, {}).get('jpg')
        if not f:
            print('NO 2k JPG', i, key)
            continue
        dest = os.path.join(ROOT, 'assets', 'textures', i, '%s_%s_%s.jpg' % (i, tok, RES))
        jobs.append(dict(id=i, ph_map=key, map=tok, url=f['url'], size=f['size'], md5=f['md5'], dest=dest))

def run(j):
    os.makedirs(os.path.dirname(j['dest']), exist_ok=True)
    for attempt in range(3):
        if os.path.exists(j['dest']) and os.path.getsize(j['dest']) == j['size'] and md5(j['dest']) == j['md5']:
            j['ok'] = True
            return j
        tmp = j['dest'] + '.part'
        r = subprocess.run(['curl', '-sS', '-L', '-A', UA, '--retry', '3', '--max-time', '300', '-o', tmp, j['url']],
                           capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(tmp):
            os.replace(tmp, j['dest'])
        else:
            j['err'] = r.stderr.strip()[:200]
    j['ok'] = os.path.exists(j['dest']) and os.path.getsize(j['dest']) == j['size'] and md5(j['dest']) == j['md5']
    return j

with ThreadPoolExecutor(8) as ex:
    res = list(ex.map(run, jobs))
bad = [j for j in res if not j.get('ok')]
tot = sum(j['size'] for j in res if j.get('ok'))
print('files ok: %d / %d   total %.1f MB' % (len(res) - len(bad), len(res), tot / 1e6))
for j in bad:
    print('FAILED', j['id'], j['map'], j.get('err'))
for j in res:
    j['path'] = os.path.relpath(j['dest'], ROOT)
    del j['dest']
json.dump(res, open(os.path.join(S, 'dl_textures_log.json'), 'w'), indent=1)
