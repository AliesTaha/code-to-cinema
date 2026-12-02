"""Measure every downloaded map: pixel size, mean colour, mean roughness / metalness / AO. Writes scratch/tex_stats.json"""
import json, os, sys
import numpy as np
from PIL import Image
S, ROOT = sys.argv[1], sys.argv[2]
log = json.load(open(os.path.join(S, 'dl_textures_log.json')))
def s2l(c):
    c = c / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def l2s(c):
    return np.where(c <= 0.0031308, 12.92 * c, 1.055 * np.power(c, 1 / 2.4) - 0.055)
out = {}
for j in log:
    p = os.path.join(ROOT, j['path'])
    im = Image.open(p)
    w, h = im.size
    mode = im.mode
    a = np.asarray(im.convert('RGB').resize((256, 256), Image.BOX), dtype=np.float64)
    st = dict(width=w, height=h, mode=mode, bytes=os.path.getsize(p))
    m = j['map']
    if m.startswith('diff') or m == 'page':
        lin = s2l(a).reshape(-1, 3).mean(0)
        srgb = l2s(lin)
        st['mean_linear'] = [round(float(x), 4) for x in lin]
        st['mean_srgb_hex'] = '#%02x%02x%02x' % tuple(int(round(x * 255)) for x in srgb)
        st['luminance'] = round(float(0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2]), 4)
    elif m == 'arm':
        v = (a / 255.0).reshape(-1, 3)
        st['ao_mean'] = round(float(v[:, 0].mean()), 3)
        st['rough_mean'] = round(float(v[:, 1].mean()), 3)
        st['rough_p05_p95'] = [round(float(np.percentile(v[:, 1], 5)), 3), round(float(np.percentile(v[:, 1], 95)), 3)]
        st['metal_mean'] = round(float(v[:, 2].mean()), 3)
        st['metal_max'] = round(float(v[:, 2].max()), 3)
    elif m in ('rough', 'ao', 'metal', 'disp', 'mask'):
        v = (a / 255.0)[..., 0].reshape(-1)
        st['mean'] = round(float(v.mean()), 3)
        st['p05_p95'] = [round(float(np.percentile(v, 5)), 3), round(float(np.percentile(v, 95)), 3)]
    elif m == 'nor_gl':
        v = (a / 255.0).reshape(-1, 3).mean(0)
        st['mean_rgb'] = [round(float(x), 3) for x in v]
        # average tilt of the normal from +Z, degrees (measured on a 512px downsample)
        b = np.asarray(im.convert('RGB').resize((512, 512), Image.BILINEAR), dtype=np.float64) / 255.0 * 2 - 1
        n = b / np.maximum(np.linalg.norm(b, axis=2, keepdims=True), 1e-6)
        st['mean_tilt_deg'] = round(float(np.degrees(np.arccos(np.clip(n[..., 2], -1, 1))).mean()), 2)
    out.setdefault(j['id'], {})[m] = st
json.dump(out, open(os.path.join(S, 'tex_stats.json'), 'w'), indent=1)
for i, maps in out.items():
    d = maps.get('diff', {})
    arm = maps.get('arm', {})
    sizes = set((v['width'], v['height']) for v in maps.values())
    print('%-24s %s lum=%.3f %s  rough=%.2f [%s]  ao=%.2f metal=%.3f(max %.2f)  tilt=%.1f  maps=%s' % (
        i, sorted(sizes), d.get('luminance', -1), d.get('mean_srgb_hex'), arm.get('rough_mean', -1), ','.join(str(x) for x in arm.get('rough_p05_p95', [])),
        arm.get('ao_mean', -1), arm.get('metal_mean', -1), arm.get('metal_max', -1), maps.get('nor_gl', {}).get('mean_tilt_deg', -1), ','.join(maps.keys())))
