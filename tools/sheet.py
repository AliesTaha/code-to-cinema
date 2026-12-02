#!/usr/bin/env python3
"""sheet.py: tile stills into one labelled contact sheet.  sheet.py OUT.jpg COLS CELL_W img1 img2 ...   (labels = file names without extension)"""
import sys
from PIL import Image, ImageDraw
out, cols, cw = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); files = sys.argv[4:]
ims = [Image.open(f).convert('RGB') for f in files]; ch = round(cw * ims[0].height / ims[0].width); rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * cw, rows * ch), (0, 0, 0)); d = ImageDraw.Draw(S)
for i, (f, im) in enumerate(zip(files, ims)):
    x, y = (i % cols) * cw, (i // cols) * ch; S.paste(im.resize((cw, ch), Image.LANCZOS), (x, y))
    lab = f.split('/')[-1].rsplit('.', 1)[0]; d.rectangle([x, y, x + 8 + 7 * len(lab), y + 16], fill=(0, 0, 0)); d.text((x + 4, y + 2), lab, fill=(255, 220, 120))
S.save(out, quality=90); print(out, S.size)
