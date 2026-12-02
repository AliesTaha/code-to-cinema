#!/usr/bin/env python3
"""tri.py: three frames as three panels side by side, the way the film's pipeline will tile a stretch of EDL that carries { panels: [...] }.
  python tools/tri.py <left> <middle> <right> <out>      each input is a whole frame; its MIDDLE THIRD is taken; 4-pixel black gutters (at 1920 wide)."""
import sys
from PIL import Image
def tile(ims, gutter=None):
    W, H = ims[0].size; w = W // 3; g = gutter if gutter is not None else max(2, round(W / 480)); out = Image.new('RGB', (W, H), (0, 0, 0))
    for i, im in enumerate(ims):
        x0 = (W - w) // 2; crop = im.convert('RGB').crop((x0, 0, x0 + w, H)); a = i * w + (g // 2 if i else 0); b = (i + 1) * w - (g - g // 2 if i < 2 else 0)
        out.paste(crop.crop((0, 0, b - a, H)) if b - a <= w else crop, (a, 0))
    return out
if __name__ == '__main__':
    if len(sys.argv) != 5: sys.exit(__doc__)
    tile([Image.open(p) for p in sys.argv[1:4]]).save(sys.argv[4]); print('wrote', sys.argv[4])
