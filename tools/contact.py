# contact.py: tile stills into one labelled sheet so a whole pass can be judged at a glance.
# Usage: python tools/contact.py out/stills/p01/s_ out/stills/p01/contact.png [cols] [cell_width]
import sys, glob, os, cv2, numpy as np
prefix, out = sys.argv[1], sys.argv[2]; cols = int(sys.argv[3]) if len(sys.argv) > 3 else 4; cw = int(sys.argv[4]) if len(sys.argv) > 4 else 640
files = sorted(glob.glob(prefix + '*.png')); cells = []
for f in files:
    im = cv2.imread(f); h = round(im.shape[0] * cw / im.shape[1]); im = cv2.resize(im, (cw, h), interpolation=cv2.INTER_AREA)
    label = os.path.basename(f).replace('.png', '')[len(os.path.basename(prefix)):]
    cv2.rectangle(im, (0, 0), (10 + 11 * len(label), 24), (0, 0, 0), -1); cv2.putText(im, label, (5, 17), cv2.FONT_HERSHEY_SIMPLEX, 0.5, (235, 235, 235), 1, cv2.LINE_AA); cells.append(im)
while len(cells) % cols: cells.append(np.zeros_like(cells[0]))
rows = [np.hstack(cells[i:i + cols]) for i in range(0, len(cells), cols)]; cv2.imwrite(out, np.vstack(rows)); print('ok', out, len(files), 'stills')
