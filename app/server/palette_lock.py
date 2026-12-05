"""Lock a made picture's colours to the approved reference character (TRACE sticker work).

Usage:
  python palette_lock.py reference.png made.png locked.png [--colors 24]

1. The reference character's own colours are taken from the reference picture (background removed by cutout.key_out).
2. Every opaque pixel of the made picture moves to the nearest reference colour. Transparent pixels stay transparent.
This runs after the picture is made, so the same palette is used for every sticker.
"""
import argparse
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cutout import key_out  # noqa: E402


def reference_palette(ref_path, colors=24):
    """Most-used colours of the reference character (no background)."""
    ref = Image.open(ref_path).convert("RGBA")
    cut = key_out(ref)
    alpha = np.array(cut.getchannel("A")) > 0
    rgb = np.array(ref.convert("RGB"))
    pixels = rgb[alpha]
    # quantize only the character's pixels, then keep the palette entries that are really used
    fig = Image.fromarray(pixels.reshape(-1, 1, 3))
    q = fig.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)
    pal = np.array(q.getpalette()[: colors * 3], dtype=np.float32).reshape(-1, 3)
    counts = np.bincount(np.array(q).ravel(), minlength=len(pal))
    keep = counts > 0
    order = np.argsort(-counts[keep])
    return pal[keep][order], counts[keep][order]


def lock_to_palette(img, palette):
    """Map each opaque pixel to the nearest palette colour. img is an RGBA image; returns RGBA."""
    rgba = np.array(img.convert("RGBA"))
    rgb = rgba[..., :3].astype(np.float32)
    opaque = rgba[..., 3] > 0
    flat = rgb[opaque]
    # nearest palette colour by squared RGB distance
    d = ((flat[:, None, :] - palette[None, :, :]) ** 2).sum(axis=2)
    nearest = palette[d.argmin(axis=1)]
    out = rgba.copy()
    out[..., :3][opaque] = np.clip(np.round(nearest), 0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("reference")
    ap.add_argument("made")
    ap.add_argument("locked")
    ap.add_argument("--colors", type=int, default=24)
    a = ap.parse_args()
    pal, counts = reference_palette(a.reference, a.colors)
    made = Image.open(a.made)
    out = lock_to_palette(made, pal)
    out.save(a.locked)
    print("palette", len(pal), "colours; saved", a.locked)


if __name__ == "__main__":
    main()
