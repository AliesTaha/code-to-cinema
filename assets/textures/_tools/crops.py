import sys, os
from PIL import Image, ImageDraw, ImageFont
# usage: crops.py out.png root map crop id1 id2 ...   -> native-resolution centre crops side by side
out, root, mp, crop = sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4])
ids = sys.argv[5:]
font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 13)
cols = 3
rows = (len(ids) + cols - 1) // cols
im = Image.new('RGB', (cols * (crop + 6) + 6, rows * (crop + 26) + 6), (12, 12, 14))
dr = ImageDraw.Draw(im)
for n, i in enumerate(ids):
    x = 6 + (n % cols) * (crop + 6); y = 6 + (n // cols) * (crop + 26)
    p = os.path.join(root, 'assets', 'textures', i, '%s_%s_2k.jpg' % (i, mp))
    t = Image.open(p).convert('RGB')
    w, h = t.size
    t = t.crop(((w - crop) // 2, (h - crop) // 2, (w - crop) // 2 + crop, (h - crop) // 2 + crop))
    im.paste(t, (x, y))
    dr.text((x + 2, y + crop + 3), '%s  %s 1:1 crop' % (i, mp), fill=(230, 230, 230), font=font)
im.save(out); print(out, im.size)
