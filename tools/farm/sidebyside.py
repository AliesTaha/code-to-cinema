#!/usr/bin/env python3
"""sidebyside.py: two renders of the same cut next to each other, the shot's name under them, small enough to reach a phone.

  tools/farm/sidebyside.py <snapshot root> <left: a final_<tag> folder> <right: a final_<tag> folder> <out.mp4>
                           [--left-label "MAC ..."] [--right-label "FARM ..."] [--max-mib 29]

Film frames (f000000.jpg ...) of both folders, left | right, with a strip underneath: the left label, the shot's name and the film time, the right label.
H.264, two passes at the bitrate that keeps the file under --max-mib (a file over 30 MiB is not delivered to the owner's phone); no sound.
Both halves go through exactly the same conversion, so whatever the encoder does, it does to both.
The size is CHECKED at the end: the exit status is 1 if the file is not under the limit.
"""
import argparse, json, os, subprocess, sys

HERE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FPS = 24


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('root'); ap.add_argument('left'); ap.add_argument('right'); ap.add_argument('out')
    ap.add_argument('--left-label', default='MAC  (M4 Pro, Metal)'); ap.add_argument('--right-label', default='FARM  (B200, Vulkan)'); ap.add_argument('--max-mib', type=float, default=29.0); ap.add_argument('--threads', type=int, default=6)
    args = ap.parse_args(); os.chdir(HERE)
    import numpy as np; from PIL import Image, ImageDraw, ImageFont
    I = json.load(open(os.path.join(args.root, 'edl.json'))); n = I['frames']; name = [''] * n
    for nm, a, b, spp, pa, pb, i in I['film_shots']:
        for f in range(int(round(a * FPS)), min(n, int(round(b * FPS)))): name[f] = nm
    L = lambda d, f: os.path.join(d, f'f{f:06d}.jpg')
    miss = [f for f in range(n) if not os.path.exists(L(args.left, f)) or not os.path.exists(L(args.right, f))]
    if miss: sys.exit(f'{len(miss)} of {n} film frames are missing on one side (first: {miss[0]})')
    w, h = Image.open(L(args.left, 0)).size
    if Image.open(L(args.right, 0)).size != (w, h): sys.exit('the two renders are not the same size')
    S = 36; W, H = 2 * w, h + S; W += W % 2; H += H % 2
    font = ImageFont.truetype(os.path.join(HERE, 'assets/fonts/BarlowCondensed-SemiBold.ttf'), 24)
    work = os.path.join(HERE, 'lab/v11/farm/work'); os.makedirs(work, exist_ok=True); plog = os.path.join(work, '_sidebyside_pass')
    dur = n / FPS; kb = int(args.max_mib * 8 * 1024 * 1024 / dur / 1000 * 0.97)      # 3% kept back for the container
    vf = 'scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p'
    common = ['-vf', vf, '-c:v', 'libx264', '-preset', 'slow', '-threads', str(args.threads), '-b:v', f'{kb}k', '-color_range', 'tv', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-an']
    src = ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-framerate', str(FPS), '-i', '-']
    tmp = args.out + '.part'

    def feed(cmd):      # the frames are composed twice, once per pass, and never written to disk in between (the Mac's disk is short)
        p = subprocess.Popen(cmd, stdin=subprocess.PIPE); strip = (None, None)
        for f in range(n):
            key = (name[f], f // FPS)
            if key != strip[0]:
                st = Image.new('RGB', (W, H - h), (0, 0, 0)); g = ImageDraw.Draw(st); mid = f'{name[f]}    {f // FPS // 60}:{f // FPS % 60:02d}'
                g.text((12, 4), args.left_label, font=font, fill=(200, 200, 200)); g.text((W - 12 - g.textlength(args.right_label, font=font), 4), args.right_label, font=font, fill=(200, 200, 200))
                g.text(((W - g.textlength(mid, font=font)) / 2, 4), mid, font=font, fill=(255, 255, 255)); strip = (key, np.asarray(st))
            fr = np.zeros((H, W, 3), np.uint8); fr[:h, :w] = np.asarray(Image.open(L(args.left, f)).convert('RGB')); fr[:h, w:2 * w] = np.asarray(Image.open(L(args.right, f)).convert('RGB')); fr[h:] = strip[1]
            p.stdin.write(fr.tobytes())
        p.stdin.close(); return p.wait() == 0

    ok = feed(src + common + ['-pass', '1', '-passlogfile', plog, '-f', 'mp4', '/dev/null']) and feed(src + common + ['-pass', '2', '-passlogfile', plog, '-movflags', '+faststart', '-f', 'mp4', tmp])
    for x in [os.path.join(work, y) for y in os.listdir(work) if y.startswith('_sidebyside_pass')]: os.remove(x)
    if not ok: sys.exit('ffmpeg failed while encoding')
    os.replace(tmp, args.out); size = os.path.getsize(args.out) / 1048576
    print(f'{args.out}: {W}x{H}, {n} frames ({dur:.1f} s), {kb} kbit/s asked, {size:.2f} MiB')
    if size >= 30: print('OVER 30 MiB: it will not reach the phone'); sys.exit(1)


if __name__ == '__main__':
    main()
