#!/usr/bin/env python3
"""encode_check.py: are the frames inside an encoded file the frames it was made from?
  python tools/encode_check.py <video.mp4> <frames dir> [frame numbers ...]
For each frame number the frame is decoded from the file (at its own size, scaled to the source's if they differ) and compared with the
source frame of that number and with its two neighbours: the mean absolute difference (of 255) must be small for its own frame and
clearly larger for the neighbours wherever the picture moves. Also prints what ffprobe says about the streams."""
import sys, subprocess, io, json
import numpy as np
from PIL import Image
video, frames = sys.argv[1], sys.argv[2]; nums = [int(x) for x in sys.argv[3:]] or [60, 500, 1100, 1500, 1930, 2100, 2160, 2300, 2650, 2740, 2860, 3075, 3170, 3300, 3445, 3600, 3700, 3900, 4200]
pr = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', video], capture_output=True, text=True).stdout)
for s in pr['streams']:
    if s['codec_type'] == 'video': print(f"video: {s['codec_name']} {s.get('profile')} level {s.get('level')} {s['width']}x{s['height']} {s.get('pix_fmt')} range {s.get('color_range')} {s.get('color_space')}/{s.get('color_transfer')}/{s.get('color_primaries')} frames {s.get('nb_frames')} rate {s.get('r_frame_rate')} refs {s.get('refs')}")
    else: print(f"audio: {s['codec_name']} {s.get('sample_rate')} Hz {s.get('channels')} ch {s.get('bit_rate')} bit/s")
print(f"container: duration {float(pr['format']['duration']):.3f} s, size {int(pr['format']['size']):,} bytes, {int(pr['format']['bit_rate']) / 1e6:.2f} Mbit/s")
worst = 0; ok = 0
for f in nums:
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{f / 24:.6f}', '-i', video, '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', '-'], capture_output=True).stdout
    im = Image.open(io.BytesIO(raw)).convert('RGB'); d = []
    for g in (f - 1, f, f + 1):
        try: src = Image.open(f'{frames}/f{g:06d}.jpg').convert('RGB')
        except FileNotFoundError: d.append(float('nan')); continue
        a = im if im.size == src.size else im.resize(src.size, Image.LANCZOS)
        d.append(float(np.abs(np.asarray(a).astype(np.int16) - np.asarray(src).astype(np.int16)).mean()))
    own = d[1] <= min(x for x in (d[0], d[2]) if x == x) + 1e-9; ok += own; worst = max(worst, d[1])
    print(f'f{f:5d} {f / 24:7.2f} s  before {d[0]:6.2f}  own {d[1]:5.2f}  after {d[2]:6.2f}  {"own frame nearest" if own else "NOT NEAREST"}')
print(f'{ok} of {len(nums)} are their own frame; largest own-frame difference {worst:.2f} of 255')
