"""Measure the downloaded HDRIs and build assets/contact_hdri.png + scratch/hdri_stats.json.
usage: hdri_stats.py <scratch> <project_root>
Equirect convention (three.js equirectUv): u = atan2(z, x) / 2pi + 0.5, v = asin(y) / pi + 0.5 (v = 1 at the top).
"""
import json, os, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
S, ROOT = sys.argv[1], sys.argv[2]
log = json.load(open(os.path.join(S, 'dl_hdri_log.json')))
ROLE = {
 'kloppenheim_02': ('night_moonlit', True, 'Moonlit night exterior'),
 'zwinger_night': ('night_urban_sodium', True, 'Night city square, sodium lamps'),
 'empty_warehouse_01': ('interior_industrial_dim', True, 'Dim industrial interior'),
 'aarfontein_dusk': ('dusk_overcast', True, 'Overcast dusk'),
 'cobblestone_street_night': ('night_urban_street_alt', False, 'Night street, warm lamps (alternate)'),
 'beach_parking': ('dusk_blue_fog_alt', False, 'Blue-hour fog (alternate)'),
}
def aces(x):
    a, b, c, d, e = 2.51, 0.03, 2.43, 0.59, 0.14
    return np.clip((x * (a * x + b)) / (x * (c * x + d) + e), 0, 1)
def to_srgb8(lin):
    lin = np.clip(lin, 0, 1)
    s = np.where(lin <= 0.0031308, 12.92 * lin, 1.055 * np.power(lin, 1 / 2.4) - 0.055)
    return (s * 255 + 0.5).astype(np.uint8)
def lum(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
def cct(rgb):
    # McCamy approximation from linear sRGB
    X = 0.4124 * rgb[0] + 0.3576 * rgb[1] + 0.1805 * rgb[2]
    Y = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
    Z = 0.0193 * rgb[0] + 0.1192 * rgb[1] + 0.9505 * rgb[2]
    s = X + Y + Z
    if s <= 0: return None
    x, y = X / s, Y / s
    n = (x - 0.3320) / (0.1858 - y)
    return float(449 * n ** 3 + 3525 * n ** 2 + 6823.3 * n + 5520.33)

font = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 15)
fontb = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 19)
PW, PH = 900, 450
SW, SH = 300, 150
pad = 14
cellw, cellh = PW + SW + pad, PH + 96
cols = 2
rows = (len(log) + cols - 1) // cols
sheet = Image.new('RGB', (cols * (cellw + pad) + pad, rows * (cellh + pad) + pad + 40), (10, 10, 12))
dr = ImageDraw.Draw(sheet)
dr.text((pad, 10), 'Halden HDRI candidates, 2k .hdr (Poly Haven, CC0). Large: auto-exposed, ACES. Right: as loaded (exposure 1), blurred ambient, lower half.', fill=(200, 205, 210), font=font)
stats = []
for n, j in enumerate(log):
    i = j['id']
    p = os.path.join(ROOT, j['path'])
    bgr = cv2.imread(p, cv2.IMREAD_ANYDEPTH | cv2.IMREAD_COLOR)
    rgb = bgr[..., ::-1].astype(np.float64)
    H, W = rgb.shape[:2]
    L = lum(rgb)
    el = (0.5 - (np.arange(H) + 0.5) / H) * np.pi          # elevation of each row, +pi/2 at the top
    w = np.cos(el)[:, None] * np.ones((1, W))
    wsum = w.sum()
    mean_rgb = (rgb * w[..., None]).sum((0, 1)) / wsum
    mean_l = float((L * w).sum() / wsum)
    logavg = float(np.exp((np.log(L + 1e-6) * w).sum() / wsum))
    up = el[:, None] > 0
    wu, wd = w * up, w * (~up)
    up_rgb = (rgb * wu[..., None]).sum((0, 1)) / wu.sum()
    dn_rgb = (rgb * wd[..., None]).sum((0, 1)) / wd.sum()
    # key light: brightest source = peak of the luminance map blurred over about 2 degrees; share = energy inside a 5 degree cone
    padw = W // 16
    Lp = np.concatenate([L[:, -padw:], L, L[:, :padw]], 1).astype(np.float32)   # wrap in azimuth by hand
    blurred = cv2.GaussianBlur(Lp, (0, 0), W * 2.0 / 360.0)[:, padw:padw + W]
    ky_, kx_ = np.unravel_index(int(np.argmax(blurred)), blurred.shape)
    th0 = ((kx_ + 0.5) / W - 0.5) * 2 * np.pi
    e0 = el[ky_]
    key = np.array([np.cos(th0) * np.cos(e0), np.sin(e0), np.sin(th0) * np.cos(e0)])
    key_el = float(np.degrees(e0))
    key_az = float(np.degrees(th0))
    TH = ((np.arange(W) + 0.5) / W - 0.5) * 2 * np.pi
    D = np.stack([np.cos(TH)[None, :] * np.cos(el)[:, None], np.sin(el)[:, None] * np.ones((1, W)), np.sin(TH)[None, :] * np.cos(el)[:, None]], 2)
    cone = (D @ key) > np.cos(np.radians(5.0))
    key_share = float((L * w * cone).sum() / (L * w).sum())
    top1 = float(np.percentile(L, 99.9))
    st = dict(id=i, role=ROLE[i][0], requested=ROLE[i][1], label=ROLE[i][2], file=j['path'], url='/' + j['path'], width=W, height=H, bytes=j['size'], md5=j['md5'],
              source='https://polyhaven.com/a/' + i, source_file=j['url'], licence='CC0 1.0',
              mean_luminance=round(mean_l, 4), log_average_luminance=round(logavg, 4), max_luminance=round(float(L.max()), 1), p999_luminance=round(top1, 2),
              mean_rgb=[round(float(x), 4) for x in mean_rgb], sky_rgb=[round(float(x), 4) for x in up_rgb], ground_rgb=[round(float(x), 4) for x in dn_rgb],
              sky_cct_K=round(cct(up_rgb)) if cct(up_rgb) else None,
              key_dir_three=[round(float(x), 3) for x in key], key_azimuth_deg=round(key_az, 1), key_elevation_deg=round(key_el, 1), key_energy_share=round(key_share, 3),
              exposure_to_mid_grey=round(0.18 / logavg, 2))
    stats.append(st)
    # --- contact sheet cell
    cx = pad + (n % cols) * (cellw + pad)
    cy = 40 + pad + (n // cols) * (cellh + pad)
    small = cv2.resize(rgb.astype(np.float32), (PW, PH), interpolation=cv2.INTER_AREA).astype(np.float64)
    sheet.paste(Image.fromarray(to_srgb8(aces(small * (0.18 / logavg)))), (cx, cy))
    s2 = cv2.resize(rgb.astype(np.float32), (SW, SH), interpolation=cv2.INTER_AREA).astype(np.float64)
    sheet.paste(Image.fromarray(to_srgb8(aces(s2))), (cx + PW + pad, cy))
    blur = cv2.resize(cv2.resize(np.minimum(rgb, 50).astype(np.float32), (16, 8), interpolation=cv2.INTER_AREA), (SW, SH), interpolation=cv2.INTER_LINEAR).astype(np.float64)
    sheet.paste(Image.fromarray(to_srgb8(aces(blur * (0.18 / logavg)))), (cx + PW + pad, cy + SH))
    low = cv2.resize(rgb[H // 2:].astype(np.float32), (SW, SH), interpolation=cv2.INTER_AREA).astype(np.float64)
    sheet.paste(Image.fromarray(to_srgb8(aces(low * (0.18 / logavg)))), (cx + PW + pad, cy + 2 * SH))
    # mark the key light on the panorama
    kx = cx + int((key_az / 360 + 0.5) * PW); ky = cy + int((0.5 - key_el / 180) * PH)
    dr.ellipse((kx - 9, ky - 9, kx + 9, ky + 9), outline=(255, 60, 200), width=2)
    ty = cy + PH + 6
    dr.text((cx, ty), '%s   %s%s' % (i, ROLE[i][2], '' if ROLE[i][1] else '  [alternate]'), fill=(240, 240, 240), font=fontb)
    dr.text((cx, ty + 26), '%dx%d  mean lum %.3f  log-avg %.3f  max %.0f  exposure to mid-grey x%.2f' % (W, H, mean_l, logavg, L.max(), 0.18 / logavg), fill=(160, 170, 180), font=font)
    dr.text((cx, ty + 46), 'brightest source (pink ring): azimuth %.0f deg, elevation %.0f deg, dir xyz (%.2f, %.2f, %.2f), %.0f %% of energy within 5 deg' % (key_az, key_el, key[0], key[1], key[2], key_share * 100), fill=(160, 170, 180), font=font)
    dr.text((cx, ty + 66), 'sky rgb (%.3f, %.3f, %.3f) ~%s K   ground rgb (%.3f, %.3f, %.3f)' % (up_rgb[0], up_rgb[1], up_rgb[2], st['sky_cct_K'], dn_rgb[0], dn_rgb[1], dn_rgb[2]), fill=(160, 170, 180), font=font)
sheet.save(os.path.join(ROOT, 'assets', 'contact_hdri.png'))
json.dump(stats, open(os.path.join(S, 'hdri_stats.json'), 'w'), indent=1)
for s in stats:
    print('%-26s %dx%d mean %.3f logavg %.3f max %.0f key az %.0f el %.0f share %.2f skyK %s expo x%.2f' % (s['id'], s['width'], s['height'], s['mean_luminance'], s['log_average_luminance'], s['max_luminance'], s['key_azimuth_deg'], s['key_elevation_deg'], s['key_energy_share'], s['sky_cct_K'], s['exposure_to_mid_grey']))
print('sheet', sheet.size)
