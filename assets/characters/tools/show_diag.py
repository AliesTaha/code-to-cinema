# show_diag.py: print a pose_test.html diag() JSON compactly.  usage: python -I show_diag.py file.json
import json, sys
d = json.load(open(sys.argv[1]))
for k, v in d.items():
    if isinstance(v, dict):
        print(k)
        for kk, vv in v.items():
            if k == 'penetration' and vv.get('vertsInside', 0) == 0: continue
            print('   ', kk, vv)
    else: print(k, v)
