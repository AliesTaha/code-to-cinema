import sys, os
from PIL import Image, ImageDraw, ImageFont
# usage: sheet.py out.png cols cell dir id1 id2 ...
out, cols, cell, d = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
ids = sys.argv[5:]
try:
    font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 13)
except Exception:
    font = ImageFont.load_default()
pad, lab = 6, 20
rows = (len(ids) + cols - 1) // cols
W = cols * (cell + pad) + pad
H = rows * (cell + lab + pad) + pad
im = Image.new('RGB', (W, H), (12, 12, 14))
dr = ImageDraw.Draw(im)
for n, i in enumerate(ids):
    x = pad + (n % cols) * (cell + pad)
    y = pad + (n // cols) * (cell + lab + pad)
    p = os.path.join(d, i + '.jpg')
    try:
        t = Image.open(p).convert('RGB').resize((cell, cell), Image.LANCZOS)
        im.paste(t, (x, y))
    except Exception as e:
        dr.text((x + 4, y + 4), 'ERR ' + str(e)[:30], fill=(255, 80, 80), font=font)
    dr.text((x + 2, y + cell + 2), i[:int(cell / 8)], fill=(230, 230, 230), font=font)
im.save(out)
print(out, im.size)
