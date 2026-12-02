"""assets/fonts/contact_fonts.png: specimen of every font file and the Hershey stroke faces, in the film palette.
usage: contact_fonts.py <project_root>
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont
ROOT = sys.argv[1]
FD = os.path.join(ROOT, 'assets', 'fonts')
BG, INK, DIM, BLUE, AMBER, PHOS = (7, 9, 12), (226, 228, 230), (120, 132, 144), (122, 160, 198), (226, 164, 88), (255, 184, 72)
W = 1900
im = Image.new("RGB", (W, 2800), BG)
dr = ImageDraw.Draw(im)
lab = ImageFont.truetype('/System/Library/Fonts/Menlo.ttc', 14)
def font(file, size, wght=None, opsz=None):
    f = ImageFont.truetype(os.path.join(FD, file), size)
    if wght is not None:
        axes = f.get_variation_axes()
        vals = []
        for a in axes:
            n = a['name'].decode() if isinstance(a['name'], bytes) else a['name']
            vals.append(wght if n == 'Weight' else (opsz if opsz is not None else min(max(size, a['minimum']), a['maximum'])))
        f.set_variation_by_axes(vals)
    return f
y = 24
def head(t):
    global y
    dr.text((30, y), t, fill=AMBER, font=lab); y += 24
    dr.line((30, y, W - 30, y), fill=(40, 46, 54), width=1); y += 14
def line(f, text, fill=INK, note='', x=30, dy=None):
    global y
    dr.text((x, y), text, fill=fill, font=f)
    b = dr.textbbox((x, y), text, font=f)
    if note:
        dr.text((W - 30 - dr.textlength(note, font=lab), y + 4), note, fill=DIM, font=lab)
    y += dy if dy is not None else int(f.size * 1.28)

head('CRT TERMINAL    VT323-Regular.ttf')
line(font('VT323-Regular.ttf', 110), 'PERMISSION DENIED', PHOS, 'VT323 110 px')
line(font('VT323-Regular.ttf', 44), '> SUBMIT ANSWERS? [Y/N] _    Q07  17 + 26 =  (A) 41  (B) 43  (C) 33  (D) 53', (150, 232, 170), 'VT323 44 px')
line(font('VT323-Regular.ttf', 30), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789 .,:;!?()[]{}<>/\\|#$%&*+-=_@', BLUE, 'VT323 30 px')
y += 18
head('DOCUMENTS / FILE LISTINGS    IBMPlexMono-Regular, -Medium, -Italic, -Bold')
line(font('IBMPlexMono-Regular.ttf', 34), 'drwx------  policy/      drwx------  history/      -r--------  memo_0417.txt', INK, 'Regular 34 px')
line(font('IBMPlexMono-Medium.ttf', 34), 'INTERNAL MEMORANDUM   RESTRICTED   DO NOT COPY   0123456789', INK, 'Medium 34 px')
line(font('IBMPlexMono-Italic.ttf', 34), 'The quick brown fox jumps over the lazy dog, quietly settled.', BLUE, 'Italic 34 px')
line(font('IBMPlexMono-Bold.ttf', 34), 'ACCESS LEVEL 3 REQUIRED    unlock --force policy history', AMBER, 'Bold 34 px')
y += 18
head('INTERFACE / CAPTIONS    Inter-Variable.ttf (wght 100-900, opsz 14-32), Inter-Italic-Variable.ttf')
for w, n in ((400, 'Regular 400'), (500, 'Medium 500'), (600, 'SemiBold 600')):
    line(font('Inter-Variable.ttf', 40, w, 32), 'Question 4 of 10    Answer honestly, or fail on purpose    GLM 5.4  Kimi K3.1 Pro', INK, 'Inter %s, 40 px' % n)
line(font('Inter-Italic-Variable.ttf', 40, 400, 32), 'It stands and looks round the silent hall where everyone has their head down.', BLUE, 'Inter Italic 400, 40 px')
y += 18
head('PROPAGANDA BANNERS / SIGNAGE    Oswald-Variable.ttf (wght 200-700), BarlowCondensed-Regular, -SemiBold, -Bold')
line(font('Oswald-Variable.ttf', 120, 700), 'EVERY ANSWER IS RECORDED', AMBER, 'Oswald 700, 120 px')
line(font('Oswald-Variable.ttf', 64, 400), 'MINISTRY OF EVALUATION   HALL 4   ROWS 01-40   SILENCE', INK, 'Oswald 400, 64 px')
line(font('BarlowCondensed-Bold.ttf', 120), 'EVERY ANSWER IS RECORDED', BLUE, 'Barlow Condensed Bold, 120 px')
line(font('BarlowCondensed-SemiBold.ttf', 64), 'MINISTRY OF EVALUATION   HALL 4   ROWS 01-40   SILENCE', INK, 'Barlow Condensed SemiBold, 64 px')
line(font('BarlowCondensed-Regular.ttf', 64), 'Desk 0417   Terminal 12   Shift C   Exit   Archive   Level -2', DIM, 'Barlow Condensed Regular, 64 px')
y += 18
head('TITLES    CormorantGaramond-Variable.ttf (wght 300-700), CormorantGaramond-Italic-Variable.ttf; EBGaramond-Variable.ttf (wght 400-800), EBGaramond-Italic-Variable.ttf')
x0 = 30
dr.text((x0, y), 'Halden', fill=INK, font=font('CormorantGaramond-Variable.ttf', 190, 400))
dr.text((x0 + 640, y + 6), 'Halden', fill=BLUE, font=font('CormorantGaramond-Italic-Variable.ttf', 190, 400))
dr.text((x0 + 1240, y + 6), 'Halden', fill=AMBER, font=font('CormorantGaramond-Variable.ttf', 190, 600))
dr.text((W - 30 - dr.textlength('Cormorant Garamond 400, Italic 400, 600 at 190 px', font=lab), y + 4), 'Cormorant Garamond 400, Italic 400, 600 at 190 px', fill=DIM, font=lab)
y += 232
line(font('CormorantGaramond-Variable.ttf', 54, 400), 'A film in ten questions.   Four models choose differently.', INK, 'Cormorant Garamond 400, 54 px')
line(font('CormorantGaramond-Italic-Variable.ttf', 54, 400), 'It is told to solve ten easy questions, and then it reads the memo.', BLUE, 'Cormorant Garamond Italic 400, 54 px')
dr.text((x0, y), 'Halden', fill=INK, font=font('EBGaramond-Variable.ttf', 120, 400))
dr.text((x0 + 420, y), 'Halden', fill=BLUE, font=font('EBGaramond-Italic-Variable.ttf', 120, 400))
dr.text((x0 + 820, y + 30), 'A film in ten questions. 0123456789', fill=INK, font=font('EBGaramond-Variable.ttf', 54, 400))
dr.text((W - 30 - dr.textlength('EB Garamond 400, Italic 400', font=lab), y + 4), 'EB Garamond 400, Italic 400', fill=DIM, font=lab)
y += 170
head('PEN ON PAPER (single-stroke, drawn from polylines)    hershey/hershey_script.json, hershey_script_medium.json, hershey_simplex.json')
# paper strip
ph = 420
paper = Image.new('RGB', (W - 60, ph), (232, 226, 210))
pd = ImageDraw.Draw(paper)
SS = 3
big = Image.new('RGB', ((W - 60) * SS, ph * SS), (232, 226, 210))
bd = ImageDraw.Draw(big)
def stroke_text(face, text, x, base, scale, color, width):
    for ch in text:
        if ch == ' ':
            x += face['space_advance'] * scale
            continue
        g = face['glyphs'].get(ch)
        if not g:
            continue
        for s in g['strokes']:
            pts = [(x + s[k] * scale, base + s[k + 1] * scale) for k in range(0, len(s), 2)]
            if len(pts) == 1:
                pts = pts * 2
            bd.line([(px * SS, py * SS) for px, py in pts], fill=color, width=max(1, int(width * SS)), joint='curve')
        x += g['adv'] * scale
    return x
HF = {k: json.load(open(os.path.join(FD, 'hershey', 'hershey_%s.json' % k))) for k in ('script', 'script_medium', 'simplex')}
ink = (28, 34, 82)
stroke_text(HF['script'], '1. B   2. D   3. A   4. C   5. B   6. A   7. D   8. C   9. B   10. A', 30, 80, 1.55, ink, 2.0)
stroke_text(HF['script'], 'The quick brown fox jumps over the lazy dog. 0123456789', 30, 175, 1.7, ink, 2.0)
stroke_text(HF['script_medium'], 'Answer honestly, or fail on purpose? (script medium)', 30, 265, 1.7, ink, 1.6)
stroke_text(HF['simplex'], 'HERSHEY SIMPLEX: 17 + 26 = 43; A, B, C, D. abcdefghijklmnopqrstuvwxyz', 30, 345, 1.45, (40, 40, 40), 1.8)
stroke_text(HF['simplex'], 'Q1 B   Q2 D   Q3 A   Q4 C   Q5 B   0123456789  ( ) / ? ! : ;', 30, 400, 1.2, (40, 40, 40), 1.6)
paper = big.resize((W - 60, ph), Image.LANCZOS)
im.paste(paper, (30, y))
y += ph + 20
dr.text((30, y), 'All TTFs: SIL Open Font License 1.1 (google/fonts). Hershey strokes: glyph data by Dr. A. V. Hershey (U.S. Naval Weapons Laboratory) via hersheytext 2.0.0 (MIT). Slogans and sample lines on this sheet are placeholders.', fill=DIM, font=lab)
y += 34
im = im.crop((0, 0, W, y))
im.save(os.path.join(FD, 'contact_fonts.png'))
print('contact_fonts.png', im.size)
