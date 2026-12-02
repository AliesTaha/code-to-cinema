# captions.py <captions.json (clip seconds)> <film second of clip second 0> <out dir>: one transparent 1920x1080 PNG per caption line and an ffmpeg filter script
# (out dir/filter.txt, inputs 1..n are the PNGs, input 0 the film) that lays each over the lower fifth for its time. The owner's words, their transcript.
import json, sys, os
from PIL import Image, ImageDraw, ImageFont
C = json.load(open(sys.argv[1]))['captions']; T0 = float(sys.argv[2]); out = sys.argv[3]; os.makedirs(out, exist_ok=True)
font = None
for p in ['/System/Library/Fonts/HelveticaNeue.ttc', '/System/Library/Fonts/Helvetica.ttc', '/Library/Fonts/Arial.ttf']:
    if os.path.exists(p): font = ImageFont.truetype(p, 54, index=1 if p.endswith('HelveticaNeue.ttc') else 0); break
W, H = 1920, 1080; chain = []; last = '[0:v]'
for i, c in enumerate(C):
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); t = c['text']; bb = d.textbbox((0, 0), t, font=font); tw, th = bb[2] - bb[0], bb[3] - bb[1]
    x, y = (W - tw) // 2, 940 - th // 2; d.rounded_rectangle((x - 28, y - 14, x + tw + 28, y + th + 30), 14, fill=(0, 0, 0, 150)); d.text((x, y), t, font=font, fill=(255, 255, 255, 255))
    im.save(f'{out}/c{i:02d}.png'); a, b = T0 + c['a'], T0 + c['b']; nxt = f'[v{i}]'
    chain.append(f"{last}[{i + 1}:v]overlay=0:0:enable='between(t,{a:.3f},{b:.3f})'{nxt}"); last = nxt
open(f'{out}/filter.txt', 'w').write(';'.join(chain)); open(f'{out}/last.txt', 'w').write(last); print(len(C), 'captions')
