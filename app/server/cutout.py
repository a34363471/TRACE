"""Make the flat background of a picture transparent (TRACE calls this after each picture it makes).

Usage:  python cutout.py in.png out.png [--color R,G,B] [--tol 40] [--shadow-tol 70]

How it works (pixel-art friendly, hard edges, no green haze):
1. Start at the four edges and remove only pixels that are close to the background colour AND connected to the outside.
   Same-coloured pixels inside the character are kept, because they are not connected to the outside.
2. A pale green shadow under the feet (greenish, a bit darker than the background) is removed too.
3. Greenish pixels that touch the removed area are removed for two rings (no green fringe).
4. No semi-transparent gradients: a pixel is either fully opaque or fully transparent.
"""
import argparse
from collections import deque

import numpy as np
from PIL import Image


def border_color(rgb):
    """Background colour: median of the four edges (steadier than one corner)."""
    edge = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    return np.median(edge, axis=0)


def greenish(rgb):
    """Mint-green pixels (green clearly above blue and red). Blue hair and white clothes are not mistaken for it."""
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    return ((g - b) >= 8) & ((g - r) >= 15)


def key_out(img, color=None, tol=40.0, shadow_tol=70.0):
    rgba = np.array(img.convert("RGBA"))
    rgb = rgba[..., :3].astype(np.float32)
    bg = np.array(color, dtype=np.float32) if color else border_color(rgb)
    dist = np.sqrt(((rgb - bg) ** 2).sum(axis=2))

    # candidates: close to the background colour, or a greenish shadow that is not too dark
    cand = (dist <= tol) | (greenish(rgb) & (dist <= shadow_tol))

    # keep only candidates that touch the outside
    h, w = cand.shape
    reach = np.zeros_like(cand)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if cand[y, x] and not reach[y, x]:
                reach[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if cand[y, x] and not reach[y, x]:
                reach[y, x] = True
                q.append((y, x))
    while q:
        y, x = q.popleft()
        for ny, nx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= ny < h and 0 <= nx < w and cand[ny, nx] and not reach[ny, nx]:
                reach[ny, nx] = True
                q.append((ny, nx))

    # green fringe: greenish pixels touching the removed area go too (two rings)
    green = greenish(rgb)
    for _ in range(2):
        near = np.zeros_like(reach)
        near[1:, :] |= reach[:-1, :]
        near[:-1, :] |= reach[1:, :]
        near[:, 1:] |= reach[:, :-1]
        near[:, :-1] |= reach[:, 1:]
        reach = reach | (near & green)

    rgba[..., 3] = np.where(reach, 0, 255).astype(np.uint8)
    return Image.fromarray(rgba, "RGBA")


def flat_edges(img, tol=12.0):
    """Share of the four edges that is one flat colour. A character on a plain background is close to 1; a full scene is far below."""
    rgb = np.array(img.convert("RGB")).astype(np.float32)
    edge = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    return float((np.sqrt(((edge - np.median(edge, axis=0)) ** 2).sum(axis=1)) <= tol).mean())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dst")
    ap.add_argument("--color", help="background R,G,B; default: taken from the edges")
    ap.add_argument("--tol", type=float, default=40.0)
    ap.add_argument("--shadow-tol", type=float, default=70.0)
    a = ap.parse_args()
    color = tuple(int(v) for v in a.color.split(",")) if a.color else None
    img = Image.open(a.src)
    # a whole scene (a room, a poster) has no plain background: cutting it would punch holes in the picture, so nothing is written
    if color is None and flat_edges(img) < 0.5:
        print("kept: no flat background")
        return
    out = key_out(img, color, a.tol, a.shadow_tol)
    out.save(a.dst)
    print("saved", a.dst, out.size)


if __name__ == "__main__":
    main()
