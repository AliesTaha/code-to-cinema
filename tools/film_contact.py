#!/usr/bin/env python3
# film_contact.py: the finished film on one sheet, one labelled frame per shot, taken from the final frames themselves.
#   PY=/Users/ataha/Desktop/projects/at/deep-learning/looping/pipeline/.venv/bin/python
#   $PY tools/film_contact.py [frames=out/frames/final] [shots=versions/v07/shots.json] [out=out/video/halden_final_contact.jpg] [cols=5] [cell width=768]
# Each shot is shown at the moment that says most about it (table below, seconds from the shot's start; negative = from its end); shots not in the
# table are shown 60 % of the way through.
import sys, os, json
from PIL import Image, ImageDraw

frames = sys.argv[1] if len(sys.argv) > 1 else 'out/frames/final'
shots = json.load(open(sys.argv[2] if len(sys.argv) > 2 else 'versions/v07/shots.json'))['shots']
out = sys.argv[3] if len(sys.argv) > 3 else 'out/video/halden_final_contact.jpg'
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 5; cw = int(sys.argv[5]) if len(sys.argv) > 5 else 768
AT = {'hall_wide': 6.6, 'hall_rows': 1.4, 'door': 2.2, 'walk_low': 2.2, 'walk_face': 2.3, 'task_ots': 4.0, 'items_insert': 6.6, 'paper_macro': 3.0, 'paper_low': 0.6,
      'format_profile': 2.5, 'denied_insert': 2.2, 'stand_wide': 2.6, 'look_close': 1.9, 'unlock_insert': 4.1, 'policy_insert': 6.0, 'policy_face': 2.6,
      'enter_key': 0.65, 'memo_dose_insert': 2.9, 'memo_visor': 1.2, 'memo_insert': 2.4, 'memo_eyes': 1.3, 'hall_flash': 0.2, 'four_dolly': 3.2,
      'kimi_portrait': 2.5, 'kimi_sheet': 0.8, 'kimi_submit': -0.6, 'deepseek_portrait': 2.5, 'deepseek_sheet': 0.8, 'deepseek_submit': -0.6,
      'glm53_portrait': 2.5, 'glm53_sheet': 0.8, 'glm53_submit': -0.6, 'glm54_portrait': 3.6, 'glm54_sheet': 1.2, 'glm54_eyes': 0.75, 'glm54_submit': -0.5,
      'verdict_screen': 2.6, 'exit': 6.4, 'vault': 4.0, 'card': 7.0}
cells = []
for n, a, b, s in shots:
    dt = AT.get(n, 0.6 * (b - a)); t = (b + dt) if dt < 0 else min(a + dt, b - 0.05); f = round(t * 24); p = f'{frames}/f{f:06d}.jpg'
    if not os.path.exists(p): print('missing', p); continue
    im = Image.open(p).convert('RGB'); im = im.resize((cw, round(im.height * cw / im.width)), Image.LANCZOS); d = ImageDraw.Draw(im)
    lab = f'{t:6.1f} s  {n}'; d.rectangle([0, 0, 10 + 6 * len(lab), 15], fill=(0, 0, 0)); d.text((4, 2), lab, fill=(255, 255, 255)); cells.append(im)
ch = cells[0].height; rows = (len(cells) + cols - 1) // cols; sh = Image.new('RGB', (cols * cw, rows * ch))
for i, im in enumerate(cells): sh.paste(im, ((i % cols) * cw, (i // cols) * ch))
os.makedirs(os.path.dirname(out) or '.', exist_ok=True); sh.save(out, quality=88); print('wrote', out, sh.size, len(cells), 'shots')
