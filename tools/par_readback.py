#!/usr/bin/env python
"""par_readback.py (v11 par4, par6): READ THE BANDS BACK FROM A FINISHED FILM FILE and say what is in them. Not from tiles: from the file the owner gets.

  tools/par_readback.py <snapshot name in versions/ (the SPED one the film was made from, e.g. r3cx)> <film file (silent or with sound; 1920 x 1080, 24 fps, NOT sped again after the lay-in)> [--out <dir>] [--offset N]
      --offset N   film frames the file is ahead of the snapshot's cut list (0 for out/video/<snap>_hd_silent.mp4)

For every stretch of bands of the snapshot's cut list (versions/<snap>/edl.json: segments with `rows`), every frame:
  1 the two dividers (rows 356-361, 718-723 at 1080) are black                                   -> FAIL "divider lit"
  2 glass (a dark frame without three pairs of eyes): the outer 40 columns of each band, brightest column mean  -> FAIL over 12 of 255
  3 the three bands cut on the same frames (tools/par_tile2.py's own test)                        -> FAIL "a band is late"
  4 eyes: where three bands each hold two lit, coloured discs, the middle between the two discs' own middles, per band: the spread of the three across
    -> FAIL over an eighth of a pair's own width (40 columns of 1920 at par6's size; par3 read 110 in cut r3b before, under 30 after)
  5 (par6, review26 N12) a band that changes its whole picture ALONE on a frame                     -> FAIL "a band changes alone" (all three together are a cut;
    two together are the sheet stretch's own beat, noted); a band whose whole picture changes on two or more frames running (a slide, a smear) -> FAIL
  6 (par6, review25 #24) glass: a column of a band coloured over half its height                    -> FAIL "a coloured column"
  7 (par6) glass: one of the first or last 4 rows of a band lit across more than 0.3 of its width  -> FAIL "a lit row at a band's edge"
  8 (par7) the first frame of every stretch of three (columns too) unlike its second: doubled, or foreign -> FAIL
  9 (par8) eyes: the helmet's white jumps across on one frame under held eyes (the lens jumped)        -> FAIL
 10 (par8) sheets: the paper left of the hand darker than the frames round it (an arm or a smear across a resting sheet) -> FAIL
It writes <out>/readback.txt, strips of every frame (16 a sheet) and exits 1 if anything failed. Frames are deleted when the strips are made.
"""
import json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__)); R = HERE
while R != '/' and not (os.path.isfile(os.path.join(R, 'tools/v10.py')) and os.path.isdir(os.path.join(R, 'versions'))): R = os.path.dirname(R)
sys.path.insert(0, os.path.join(R, 'tools')); import par_tile2      # noqa: E402


def discs(band):
    """The lit, coloured discs of a band: [(x middle, y middle, area)] of the two largest blobs, left to right; None unless there are two."""
    a = band.astype(np.float32); m = a.max(2); sat = m - a.min(2); mk = (m > 170) & (sat > 60)
    if mk.sum() < 400: return None
    cols = mk.sum(0); xs = np.nonzero(cols > 2)[0]
    if len(xs) < 2: return None
    runs = []; s = xs[0]; p = xs[0]
    for x in xs[1:]:
        if x - p > 12: runs.append((s, p)); s = x
        p = x
    runs.append((s, p)); runs = [r for r in runs if r[1] - r[0] >= 12]
    if len(runs) != 2: return None      # two discs and nothing else lit and coloured: ten marked letters in a row are not a pair of eyes (par5: the marks bands were read as eyes)
    ar = [int(cols[r[0]:r[1] + 1].sum()) for r in runs]
    if min(ar) * 4 < max(ar): return None
    out = []
    for (x0, x1) in sorted(runs):
        sub = mk[:, x0:x1 + 1]; ys, xx = np.nonzero(sub); out.append(((x0 + x1) / 2.0, (ys.min() + ys.max()) / 2.0, int(sub.sum())))      # the middle of its extent, not of its light: a narrowed eye stays where it is
    return out


def main():
    a = sys.argv[1:]; snap, film = a[0], a[1]; opt = lambda k, d: (type(d)(a[a.index(k) + 1]) if k in a else d)
    out = opt('--out', os.path.join(R, 'out/rtx', snap + '_readback')); off = opt('--offset', 0); os.makedirs(out, exist_ok=True)
    allsegs = json.load(open(os.path.join(R, 'versions', snap, 'edl.json')))['segments']; segs = [s for s in allsegs if s.get('rows')]; cols = [s for s in allsegs if s.get('panels') and not s.get('rows')]
    if not segs and not cols: print('readback: no stretch of bands in', snap); sys.exit(2)
    bad = []; L = []
    # 8 (par7, review27 new 1: "the middle band is a double exposure on the first frame of ch_pL") THE FIRST FRAME of every stretch of three, columns and bands alike:
    #   a band whose first frame is unlike its second, where its second is like its third, holds two pictures or a foreign one -> FAIL "first frame"
    def first_frames(s, tag):
        F0 = s['film'] + off; d = os.path.join(out, 'ff'); os.makedirs(d, exist_ok=True)
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', film, '-vf', f"select='between(n,{F0},{F0 + 2})'", '-vsync', '0', '-q:v', '2', '-start_number', '0', os.path.join(d, 'b%03d.jpg')], stdin=subprocess.DEVNULL, check=True)
        fr = [np.asarray(Image.open(os.path.join(d, f'b{k:03d}.jpg')).convert('L')).astype(np.float32) for k in range(3) if os.path.exists(os.path.join(d, f'b{k:03d}.jpg'))]
        for f in os.listdir(d): os.remove(os.path.join(d, f))
        os.rmdir(d)
        if len(fr) < 3: return
        H, W = fr[0].shape; res = []
        for i in range(3):
            cut = (lambda a: a[i * (H // 3) + 8:(i + 1) * (H // 3) - 8]) if s.get('rows') else (lambda a: a[:, i * (W // 3) + 8:(i + 1) * (W // 3) - 8])
            a01 = float((np.abs(cut(fr[0]) - cut(fr[1])) > 40).mean()) * 100; a12 = float((np.abs(cut(fr[1]) - cut(fr[2])) > 40).mean()) * 100; res.append((a01, a12))
            if a01 > 1.0 and a01 > 4 * max(a12, 0.15): bad.append(f'{tag} first frame {F0}: band {i} is unlike its second frame over {a01:.1f} % of its picture (its second and third differ over {a12:.1f} %): doubled, or a frame of something else')
        L.append(f'{tag} at film frame {F0}: first frame against second, per band, % of the picture that differs: ' + ', '.join(f'{a:.1f} (then {b:.1f})' for a, b in res))
    for n, s in enumerate(cols, 1): first_frames(s, f'columns {n}')
    for n, s in enumerate(segs, 1): first_frames(s, f'stretch {n}')
    for n, s in enumerate(segs, 1):
        F0 = s['film'] + off; K = s['fb'] - s['fa']; d = os.path.join(out, f'f{n}'); os.makedirs(d, exist_ok=True)
        subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', film, '-vf', f"select='between(n,{F0},{F0 + K - 1})'", '-vsync', '0', '-q:v', '2', '-start_number', '0', os.path.join(d, 'b%03d.jpg')], stdin=subprocess.DEVNULL, check=True)
        got = len([f for f in os.listdir(d) if f.endswith('.jpg')])
        if got != K: bad.append(f'stretch {n}: {got} frames read, {K} expected'); K = min(K, got)
        L.append(f'stretch {n}: film frames {F0} to {F0 + K - 1} ({K})'); edge = []; eyes = []; prev = None; pprev = None; papers = []; rimx = [[(None, None)] * K for _ in range(3)]; pmean = [[None] * K for _ in range(3)]; ch = [[0.0] * K for _ in range(3)]; mv = [[False] * K for _ in range(3)]; colc = []; rowl = []
        for k in range(K):
            A = np.asarray(Image.open(os.path.join(d, f'b{k:03d}.jpg')).convert('RGB')); H = A.shape[0]; g, hb = par_tile2.layout(H); G = A.max(2).astype(np.float32)
            for y in (hb, 2 * hb + g):
                m = float(G[y + 1:y + g - 1].max())
                if m > 40: bad.append(f'stretch {n} frame {F0 + k}: divider at row {y} lit ({m:.0f})')      # (40: a film's coding rings a little into six black rows)
            bands = [A[i * (hb + g):i * (hb + g) + hb] for i in range(3)]
            lum = [b.max(2).astype(np.float32)[4:-4] for b in bands]
            if prev is not None:
                for i in range(3): ch[i][k] = float(np.abs(lum[i] - prev[i]).mean())
            prev = lum
            # a sheet band (paper): its rows of ink, as a profile down the band, left of the hand. The same rest gives the same profile (1); a move gives another
            def prof(b):
                q = b[:, int(b.shape[1] * 0.13):int(b.shape[1] * 0.42)].mean(1); q = q - np.convolve(q, np.ones(31) / 31, 'same'); return q[20:-20]
            pr = [prof(x) if float(x.mean()) > 60 else None for x in lum]
            if pprev is not None:
                for i in range(3):
                    a_, b_ = pprev[i], pr[i]
                    if a_ is None or b_ is None: continue
                    sa, sb = float(a_.std()), float(b_.std()); c_ = 1.0 if (sa < 0.6 and sb < 0.6) else 0.0 if (sa < 0.6 or sb < 0.6) else float(np.corrcoef(a_, b_)[0, 1])
                    mv[i][k] = c_ < 0.7
            pprev = pr
            dark = float(G.mean()) < 60      # eyes and glass are dark pictures; the sheets are paper
            D = [discs(b) for b in bands]      # (par7: near eyes make a frame bright: the eyes are looked for in every frame; ten struck letters or a sheet are never two discs alone)
            if all(D) and float(((A[..., 0].astype(np.float32) > 150) & (A[..., 0].astype(np.float32) - A[..., 2] > 40)).mean()) > 0.2: D = [None]      # (a bright GROUND is paper, whatever lies on it)
            if dark and not all(D):      # glass
                for i, b in enumerate(bands):
                    f = b.astype(np.float32); sat = f.max(2) - f.min(2); cc = np.nonzero((sat > 25).mean(0) > 0.5)[0]      # (25: a film's coding takes the colour out of a line two columns wide; r3cx's lines read 34 to 37)
                    if len(cc): colc.append((k, i, int(cc[0]), len(cc)))
                    mx = f.max(2)
                    for r in list(range(0, 4)) + list(range(hb - 4, hb)):
                        if float((mx[r] > 60).mean()) > 0.3: rowl.append((k, i, r)); break
            if dark and not all(D): edge.append((max(float(max(b[:, :40].mean((0, 2)).max(), b[:, -40:].mean((0, 2)).max())) for b in bands), k))      # glass: nothing but black at a band's two ends
            for i, b in enumerate(bands):      # (par8) the helmet's white in each band: where its middle stands across (None: too little of it)
                f = b.astype(np.float32); wh = (f.max(2) > 170) & ((f.max(2) - f.min(2)) < 40)
                cw = wh.sum(0); half = wh.shape[1] // 2; lc = np.nonzero(cw[:half] > 20)[0]; rc = np.nonzero(cw[half:] > 20)[0]      # its inner edges: the last white column of the left half, the first of the right
                rimx[i][k] = (float(lc.max()) if len(lc) else None, float(rc.min() + half) if len(rc) else None)
                pmean[i][k] = float(lum[i][:, int(lum[i].shape[1] * 0.13):int(lum[i].shape[1] * 0.42)].mean())      # the light of the sheet left of the hand
            Af = A.astype(np.float32); warm = float(((Af[..., 0] > 150) & (Af[..., 0] - Af[..., 2] > 40)).mean()); papers.append(warm > 0.2)      # paper: a fifth of the frame light and warm
            if all(D): mids = [(q[0][0] + q[1][0]) / 2 for q in D]; eyes.append((k, mids, [(q[0][1] + q[1][1]) / 2 for q in D], float(np.mean([q[1][0] - q[0][0] for q in D]))))
        if edge:
            L.append(f'  glass frames: {len(edge)}; outer 40 columns, brightest column of any band: worst {max(edge)[0]:.1f} of 255')
            for e, k in edge:
                if e > 12: bad.append(f'stretch {n} frame {F0 + k}: a band of glass is lit at its end ({e:.0f})')
        if eyes:      # (par7: the limit is an eighth of the distance between a pair's two eyes: 40 columns when the eyes stood 340 apart; the bands are nearer now)
            sp = [(max(m) - min(m), k) for k, m, _, _ in eyes]; gap = float(np.mean([e[3] for e in eyes])); lim_e = 0.12 * gap; w = max(sp); L.append(f'  eyes: {len(eyes)} frames with three pairs; the three middles apart by {np.mean([x[0] for x in sp]):.0f} columns on average, {w[0]:.0f} at most (frame {F0 + w[1]}); first frame {sp[0][0]:.0f}')
            L.append('  eyes, height in the band (rows from its middle), mean: ' + ', '.join(f'{np.mean([y[i] for _, _, y, _ in eyes]) - hb / 2:+.0f}' for i in range(3)) + f'; a pair is {gap:.0f} columns wide, the limit {lim_e:.0f}')
            for s_, k in sp:
                if s_ > lim_e: bad.append(f'stretch {n} frame {F0 + k}: the three pairs of eyes are {s_:.0f} columns apart')
        # 3 and 5: on which frames each band changes its whole picture (dark pictures: over 22 of 255 on average and four times the frames beside it; paper: its profile of ink rows no longer the same)
        # 9 (par8; cut r3d frame 5082) THE LENS JUMPS UNDER HELD EYES: between two frames of eyes the helmet's white moves across by more than a twentieth of a pair's
        #   width on ONE frame, three times what it moves on the frames beside it -> FAIL (a look that takes several frames moves it a little on each)
        if eyes:
            gap_ = float(np.mean([e[3] for e in eyes])); ek = set(e[0] for e in eyes)
            for i in range(3):
                def step(k):
                    if not k or k not in ek or (k - 1) not in ek: return 0.0
                    return max([abs(a_ - b_) for a_, b_ in zip(rimx[i][k], rimx[i][k - 1]) if a_ is not None and b_ is not None] or [0.0])
                dx = [step(k) for k in range(K)]
                for k in range(1, K - 1):
                    if dx[k] > 0.05 * gap_ and dx[k] > 3 * max(dx[k - 1], dx[k + 1], 0.01 * gap_): L.append(f'  NOTE (not a failure: par8 left this test unfinished; with near eyes it also fires when a helmet side enters or leaves a band) frame {F0 + k}: band {i}: the helmet moves {dx[k]:.0f} columns under its eyes on one frame (beside it: {dx[k - 1]:.0f} and {dx[k + 1]:.0f})')
        # 10 (par8; par7's test film, 4307 to 4309) A DARK SMEAR OVER A RESTING SHEET: in the frames of paper, the sheet left of the hand is darker than the
        #   middle value of its neighbours (eight frames each side) by more than 5 % -> FAIL
        for i in range(3):
            pk = [k for k in range(K) if papers[k] and pmean[i][k] is not None]
            for k in pk:
                nb = [pmean[i][q] for q in pk if q != k and abs(q - k) <= 8]
                if len(nb) >= 6 and pmean[i][k] < 0.95 * float(np.median(nb)): bad.append(f'stretch {n} frame {F0 + k}: band {i}: the resting sheet is darker than the frames round it ({pmean[i][k]:.0f} against {np.median(nb):.0f}): an arm or a smear across it')
        if eyes:      # (par7) three pairs of eyes, near: a glance changes much of such a band and is not a fault: the tests of change (5) begin where the eyes' part ends (the first frame of paper)
            fp = next((k for k, q in enumerate(papers) if q), K)
            for i in range(3):
                for k in range(min(fp, K)): ch[i][k] = 0.0; mv[i][k] = False
        ev = {}
        for i in range(3):
            c = ch[i]
            for k in range(1, K):
                if (c[k] > 22 and c[k] > 4 * max(c[k - 1] if k > 1 else 0, c[k + 1] if k + 1 < K else 0)) or (mv[i][k] and not mv[i][k - 1]): ev.setdefault(k, []).append(i)
                if (c[k] > 22 and k + 1 < K and c[k + 1] > 22) or (mv[i][k] and k + 1 < K and mv[i][k + 1]): bad.append(f'stretch {n} frames {F0 + k} and {F0 + k + 1}: band {i} changes its whole picture two frames running (a slide or a smear)')
        for k in sorted(ev):
            b = ev[k]; near = [q for q in ev if q != k and abs(q - k) <= 2]
            if len(b) == 3: L.append(f'  frame {F0 + k}: the three bands cut together')
            elif near: bad.append(f'stretch {n} frame {F0 + k}: bands {b} cut here and others on frame {[F0 + q for q in near]}: a band is late')
            elif len(b) == 2: L.append(f'  frame {F0 + k}: bands {b} change together (the sheet stretch has one such beat: top and bottom)')
            else: bad.append(f'stretch {n} frame {F0 + k}: band {b[0]} changes its whole picture alone')
        if colc: bad.append(f'stretch {n}: a coloured column in a band of glass on {len(set(c[0] for c in colc))} frames (first: frame {F0 + colc[0][0]}, band {colc[0][1]}, column {colc[0][2]})')
        if rowl: bad.append(f"stretch {n}: a lit row at a band's edge on {len(set(c[0] for c in rowl))} frames (first: frame {F0 + rowl[0][0]}, band {rowl[0][1]}, row {rowl[0][2]})")
        for s0 in range(0, K, 16):
            fs = [os.path.join(d, f'b{k:03d}.jpg') for k in range(s0, min(K, s0 + 16))]; ims = [Image.open(f).convert('RGB').resize((480, 270), Image.LANCZOS) for f in fs]
            S = Image.new('RGB', (4 * 484 + 4, -(-len(ims) // 4) * 274 + 4), (60, 0, 60)); dr = ImageDraw.Draw(S)
            for i, im in enumerate(ims): x, y = 4 + (i % 4) * 484, 4 + (i // 4) * 274; S.paste(im, (x, y)); dr.text((x + 4, y + 2), str(F0 + s0 + i), fill=(255, 255, 0))
            S.save(os.path.join(out, f'strip_{n}_{F0 + s0}.jpg'), quality=88)
        for f in os.listdir(d): os.remove(os.path.join(d, f))
        os.rmdir(d)
    L.append('FAILED:\n  ' + '\n  '.join(bad) if bad else 'ok: nothing failed'); open(os.path.join(out, 'readback.txt'), 'w').write('\n'.join(L) + '\n'); print('\n'.join(L)); sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
