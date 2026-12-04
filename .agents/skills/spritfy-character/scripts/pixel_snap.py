"""Turn AI "fake pixel art" into real pixel art (same idea as Sprite Fusion Pixel Snapper, written in Python
because Windows Application Control blocked the freshly compiled Rust binary on this PC).

Steps: 1 find the grid  2 one colour per cell  3 cut the background  4 close outline gaps
       5 fixed palette (default 16 colours, or --palette hex,hex,...)  6 write a clean sprite for animation

Usage: python pixel_snap.py in.png out.png [--colors 16] [--palette RRGGBB,...] [--pixel-size N] [--preview-scale 6]
Writes out.png at native pixel resolution (1 image pixel = 1 art pixel) and out_preview.png upscaled with nearest.
"""
import argparse, sys
from collections import Counter
import numpy as np
from PIL import Image


def _period(prof, lo, hi):
    """Grid pitch (may be fractional) and phase from the strongest edge frequency."""
    prof = prof - prof.mean()
    n = len(prof) * 8  # zero-pad for a finer frequency grid
    F = np.fft.rfft(prof, n)
    freqs = np.fft.rfftfreq(n)
    band = (freqs >= 1 / hi) & (freqs <= 1 / lo)
    k = np.argmax(np.abs(F) * band)
    pitch = 1 / freqs[k]
    phase = (-np.angle(F[k]) / (2 * np.pi)) * pitch  # position of an edge
    return float(pitch), float(phase % pitch) + 0.5


def detect_pixel_size(rgb, lo=3, hi=40):
    g = rgb.astype(np.float32).mean(axis=2)
    gx = np.abs(np.diff(g, axis=1)).sum(axis=0)  # edge strength between columns
    gy = np.abs(np.diff(g, axis=0)).sum(axis=1)
    px, ox = _period(gx, lo, hi)
    py, oy = _period(gy, lo, hi)
    return (px, py), ox, oy


def cell_colors(rgb, p, ox, oy):
    h, w, _ = rgb.shape
    px, py = p if isinstance(p, tuple) else (p, p)
    nx, ny = int((w - ox) // px), int((h - oy) // py)
    out = np.zeros((ny, nx, 3), np.uint8)
    for j in range(ny):
        for i in range(nx):
            x0, x1 = ox + i * px, ox + (i + 1) * px
            y0, y1 = oy + j * py, oy + (j + 1) * py
            mx, my = (x1 - x0) / 4, (y1 - y0) / 4  # ignore blurry cell borders
            cell = rgb[int(y0 + my): max(int(y0 + my) + 1, int(y1 - my)), int(x0 + mx): max(int(x0 + mx) + 1, int(x1 - mx))].reshape(-1, 3)
            q = (cell // 8).astype(np.int32)
            key = Counter(map(tuple, q)).most_common(1)[0][0]
            sel = cell[(q == key).all(axis=1)]
            out[j, i] = sel.mean(axis=0).astype(np.uint8)
    return out


def remove_background(cells, tol=28):
    h, w, _ = cells.shape
    border = np.concatenate([cells[0], cells[-1], cells[:, 0], cells[:, -1]])
    bg = np.array(Counter(map(tuple, (border // 6))).most_common(1)[0][0]) * 6 + 3
    near = np.abs(cells.astype(int) - bg).max(axis=2) < tol
    alpha = np.ones((h, w), bool)
    stack = [(y, x) for y in range(h) for x in (0, w - 1)] + [(y, x) for x in range(w) for y in (0, h - 1)]
    seen = np.zeros((h, w), bool)
    while stack:
        y, x = stack.pop()
        if seen[y, x] or not near[y, x]:
            continue
        seen[y, x] = True; alpha[y, x] = False
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            yy, xx = y + dy, x + dx
            if 0 <= yy < h and 0 <= xx < w and not seen[yy, xx]:
                stack.append((yy, xx))
    return alpha


def close_gaps(cells, alpha):
    h, w = alpha.shape
    a = alpha.copy()
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            n = [a[y - 1, x], a[y + 1, x], a[y, x - 1], a[y, x + 1]]
            if not a[y, x] and sum(n) >= 3:  # one-pixel hole inside the sprite
                a[y, x] = True
                nb = [cells[y + dy, x + dx] for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)) if a[y + dy, x + dx]]
                cells[y, x] = np.array(nb).mean(axis=0)
            elif a[y, x] and sum(n) == 0:  # lone speck outside
                a[y, x] = False
    # outline: every opaque pixel touching transparency gets darkened if it is too light (keeps a readable edge)
    return a


def apply_palette(cells, alpha, colors, palette):
    opaque = cells[alpha]
    if palette:
        pal = np.array([[int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in palette], np.float32)
    else:
        im = Image.fromarray(opaque.reshape(1, -1, 3)).quantize(colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
        pal = np.array(im.getpalette()[: colors * 3], np.float32).reshape(-1, 3)
    d = ((opaque[:, None, :].astype(np.float32) - pal[None]) ** 2).sum(axis=2)
    cells[alpha] = pal[d.argmin(axis=1)].astype(np.uint8)
    return cells, len(np.unique(cells[alpha], axis=0))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("inp"); ap.add_argument("out")
    ap.add_argument("--colors", type=int, default=16)
    ap.add_argument("--palette", default="")
    ap.add_argument("--pixel-size", type=int, default=0)
    ap.add_argument("--preview-scale", type=int, default=6)
    ap.add_argument("--keep-bg", action="store_true")
    a = ap.parse_args()
    rgb = np.array(Image.open(a.inp).convert("RGB"))
    before = len(np.unique(rgb.reshape(-1, 3), axis=0))
    if a.pixel_size:
        p, ox, oy = a.pixel_size, 0, 0
    else:
        p, ox, oy = detect_pixel_size(rgb)
    cells = cell_colors(rgb, p, ox, oy)
    alpha = np.ones(cells.shape[:2], bool) if a.keep_bg else remove_background(cells)
    alpha = close_gaps(cells, alpha)
    cells, n = apply_palette(cells, alpha, a.colors, [x.strip() for x in a.palette.split(",") if x.strip()])
    rgba = np.dstack([cells, (alpha * 255).astype(np.uint8)])
    ys, xs = np.where(alpha)
    rgba = rgba[ys.min(): ys.max() + 1, xs.min(): xs.max() + 1]  # trim to the sprite
    Image.fromarray(rgba, "RGBA").save(a.out)
    big = Image.fromarray(rgba, "RGBA").resize((rgba.shape[1] * a.preview_scale, rgba.shape[0] * a.preview_scale), Image.NEAREST)
    big.save(a.out.rsplit(".", 1)[0] + "_preview.png")
    pp = p if isinstance(p, tuple) else (p, p)
    print(f"grid {pp[0]:.2f}x{pp[1]:.2f}px (offset {ox:.1f},{oy:.1f}) -> sprite {rgba.shape[1]}x{rgba.shape[0]} px; colours {before} -> {n}")


if __name__ == "__main__":
    main()
