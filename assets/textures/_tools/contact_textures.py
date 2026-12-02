"""assets/contact_textures.png: every diffuse map, labelled, with small normal / roughness / AO / height thumbnails.
usage: contact_textures.py <project_root>
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
ROOT = sys.argv[1]
man = json.load(open(os.path.join(ROOT, 'assets', 'textures.json')))
T = man['textures']
font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 14)
fontb = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 17)
fonts = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 11)
CW, TH, LAB, PAD, COLS = 400, 100, 66, 12, 5
rows = (len(T) + COLS - 1) // COLS
W = COLS * (CW + PAD) + PAD
H = 46 + rows * (CW + TH + LAB + PAD) + PAD
im = Image.new('RGB', (W, H), (10, 10, 12))
dr = ImageDraw.Draw(im)
dr.text((PAD, 12), 'Halden texture library: %d sets, 2k JPG, CC0 (Poly Haven). Large = diffuse as downloaded; strip = normal, roughness, AO, height (or metal / extra maps).  * = extra beyond the requested slots' % len(T), fill=(205, 210, 215), font=font)
for n, t in enumerate(T):
    x = PAD + (n % COLS) * (CW + PAD)
    y = 46 + (n // COLS) * (CW + TH + LAB + PAD)
    def thumb(key, size):
        p = os.path.join(ROOT, t['maps'][key])
        return Image.open(p).convert('RGB').resize(size, Image.LANCZOS)
    im.paste(thumb('diff', (CW, CW)), (x, y))
    strip = ['nor_gl', 'rough', 'ao', 'disp']
    if 'metal' in t['maps']:
        strip[3] = 'metal'
    if 'mask' in t['maps']:
        strip[3] = 'mask'
    if 'diff_col2' in t['maps']:
        strip = ['nor_gl', 'rough', 'diff_col2', 'page']
    for k, key in enumerate(strip):
        if key not in t['maps']:
            continue
        im.paste(thumb(key, (TH, TH)), (x + k * TH, y + CW))
        dr.rectangle((x + k * TH, y + CW + TH - 14, x + k * TH + 8 + 7 * len(key), y + CW + TH), fill=(0, 0, 0))
        dr.text((x + k * TH + 3, y + CW + TH - 13), key, fill=(210, 210, 210), font=fonts)
    m = t['measured']
    ty = y + CW + TH + 4
    dr.text((x, ty), t['id'] + ('' if t.get('requested') else ' *'), fill=(242, 242, 242), font=fontb)
    dr.text((x, ty + 22), t['slot'], fill=(225, 170, 95), font=font)
    sz = '%g m' % t['size_m'][0] if abs(t['size_m'][0] - t['size_m'][1]) < 0.01 else '%g x %g m' % tuple(t['size_m'])
    dr.text((x, ty + 41), 'tile %s  albedo %.3f  rough %s  metal %s' % (sz, m['albedo_luminance'], '%.2f' % m['roughness_mean'] if m.get('roughness_mean') is not None else '-', '%.2f' % m['metalness_mean'] if m.get('metalness_mean') is not None else '-'), fill=(150, 160, 170), font=fonts)
im.save(os.path.join(ROOT, 'assets', 'contact_textures.png'))
print('contact_textures.png', im.size)
