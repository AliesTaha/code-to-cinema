# sheet.py <frames dir> <first> <last> <out.jpg> [cols=5] [cell width=640] [step=1] [crop x0,y0,x1,y1 as shares]: every (step-th) frame as one sheet, labelled.
import sys, os, glob
from PIL import Image, ImageDraw
d, a, b, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
cols = int(sys.argv[5]) if len(sys.argv) > 5 else 5; cw = int(sys.argv[6]) if len(sys.argv) > 6 else 640; step = int(sys.argv[7]) if len(sys.argv) > 7 else 1
crop = [float(x) for x in sys.argv[8].split(',')] if len(sys.argv) > 8 else None
files = {}
for f in glob.glob(os.path.join(d, '*.jpg')) + glob.glob(os.path.join(d, '*.png')):
    n = ''.join(c for c in os.path.basename(f).split('.')[0] if c.isdigit())
    if n: files[int(n)] = f
fr = [k for k in range(a, b + 1, step) if k in files]
ims = []
for k in fr:
    im = Image.open(files[k]).convert('RGB')
    if crop: W, H = im.size; im = im.crop((int(crop[0] * W), int(crop[1] * H), int(crop[2] * W), int(crop[3] * H)))
    im = im.resize((cw, round(cw * im.size[1] / im.size[0])), Image.LANCZOS); ImageDraw.Draw(im).rectangle((0, 0, 92, 15), fill=(0, 0, 0)); ImageDraw.Draw(im).text((3, 2), f'f{k}', fill=(255, 255, 0)); ims.append(im)
if not ims: sys.exit('no frames')
ch = ims[0].size[1]; rows = (len(ims) + cols - 1) // cols; S = Image.new('RGB', (cols * cw, rows * ch))
for i, im in enumerate(ims): S.paste(im, ((i % cols) * cw, (i // cols) * ch))
S.save(out, quality=88); print(out, S.size, len(ims), 'frames')
