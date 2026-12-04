"""Render a vertical, beat-locked promo/tutorial short in the style studied from 參考/SPRITFY.mp4.

Usage:  python render_promo.py storyboard.json out.mp4 [--preview]   (needs Pillow, numpy, ffmpeg on PATH)
--preview writes a contact sheet PNG (4 frames per second, timecoded) instead of a video, for a quick check.

Everything (picture, music, sound effects) is generated locally. The music is a simple synthesised 120 BPM
bed, not a licensed track; replace it with `"music": "file.wav"` in the storyboard when a real track exists.
"""
import json, math, os, random, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

# ---------------------------------------------------------------- config
SB_PATH, OUT = sys.argv[1], sys.argv[2]
PREVIEW = "--preview" in sys.argv
SB = json.load(open(SB_PATH, encoding="utf-8"))
BASE = os.path.dirname(os.path.abspath(SB_PATH))
W, H = SB.get("size", [720, 1280])
FPS = SB.get("fps", 30)
BPM = SB.get("bpm", 120)
BEAT = 60.0 / BPM
BAR = 4 * BEAT
FONT = SB.get("font", "C:/Windows/Fonts/msjhbd.ttc")
C = {"bg": (7, 7, 15), "purple": (124, 92, 255), "pink": (255, 63, 164), "white": (245, 245, 250),
     "grey": (165, 165, 190), "card": (18, 18, 34), "end": (108, 40, 190)}
C.update({k: tuple(v) for k, v in SB.get("colors", {}).items()})
rng = random.Random(3)

_fc = {}
def font(size):
    if size not in _fc:
        _fc[size] = ImageFont.truetype(FONT, size)
    return _fc[size]

def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))

def ease_out(x):
    x = clamp(x); return 1 - (1 - x) ** 3

def back_out(x, s=1.7):
    x = clamp(x) - 1; return x * x * ((s + 1) * x + s) + 1

def img(path):
    return Image.open(os.path.join(BASE, path)).convert("RGBA")

def fit(im, w, h):
    r = min(w / im.width, h / im.height)
    return im.resize((max(1, int(im.width * r)), max(1, int(im.height * r))), Image.LANCZOS)

def pixelate(im, px_h):
    s = px_h / im.height
    small = im.resize((max(1, int(im.width * s)), px_h), Image.BILINEAR)
    # fixed small palette keeps the pixel look
    rgb = small.convert("RGB").quantize(colors=SB.get("palette_colors", 24), method=Image.Quantize.MEDIANCUT).convert("RGBA")
    rgb.putalpha(small.getchannel("A").point(lambda a: 255 if a > 128 else 0))
    return rgb.resize(im.size, Image.NEAREST)

# ---------------------------------------------------------------- timeline
sections, t = [], 0.0
for s in SB["sections"]:
    d = s.get("bars", 2) * BAR
    sections.append(dict(s, start=t, end=t + d)); t += d
TOTAL = t
trans_kinds = []
for i in range(1, len(sections)):
    k = sections[i].get("transition")
    if not k:
        k = "flash" if i == 1 or sections[i]["type"] == "end" else ("wipe" if i % 2 == 0 else "flash")
    trans_kinds.append((sections[i]["start"], k))
EVENTS = []  # (time, kind) for sound effects

# ---------------------------------------------------------------- background
def make_nebula(base, blobs):
    layer = Image.new("RGB", (W // 4, H // 4), base)
    d = ImageDraw.Draw(layer)
    for (x, y, r, col) in blobs:
        d.ellipse([x * W / 4 - r, y * H / 4 - r, x * W / 4 + r, y * H / 4 + r], fill=col)
    return layer.filter(ImageFilter.GaussianBlur(28)).resize((W, H), Image.BILINEAR)

NEB = make_nebula(C["bg"], [(0.5, 0.35, 70, (38, 24, 70)), (0.2, 0.8, 60, (60, 16, 48)), (0.85, 0.6, 50, (30, 20, 64))])
NEB_END = make_nebula(C["end"], [(0.3, 0.3, 90, (140, 60, 220)), (0.8, 0.8, 80, (120, 30, 170))])
STARS = [(rng.random() * W, rng.random() * H, rng.choice([1, 1, 2, 2, 3]), rng.random() * 6.28,
          rng.choice([(255, 255, 255), (190, 160, 255), (255, 120, 200)])) for _ in range(140)]

def background(t, end=False):
    im = (NEB_END if end else NEB).copy()
    d = ImageDraw.Draw(im)
    for x, y, s, ph, col in STARS:
        a = 0.45 + 0.55 * math.sin(t * 2.2 + ph) ** 2
        yy = (y - t * 6 * s) % H
        c = tuple(int(v * a) for v in col)
        d.rectangle([x, yy, x + s, yy + s], fill=c)
    return im.convert("RGBA")

# ---------------------------------------------------------------- text
def text_reveal(canvas, text, size, cy, t, fill="white", per=0.035, fade=0.18, grad=None, x=None):
    """Per-character fade + rise (the studied headline entrance). Returns text width."""
    f = font(size)
    widths = [f.getlength(ch) for ch in text]
    tw = sum(widths)
    x0 = (W - tw) / 2 if x is None else x
    mask = Image.new("L", (W, H), 0)
    md = ImageDraw.Draw(mask)
    cx = x0
    for i, ch in enumerate(text):
        a = clamp((t - i * per) / fade)
        if a > 0:
            md.text((cx, cy + (1 - ease_out(a)) * 10), ch, font=f, fill=int(255 * a), anchor="lm")
        cx += widths[i]
    if grad:
        g = np.zeros((H, W, 3), np.uint8)
        c1, c2 = np.array(C[grad[0]]), np.array(C[grad[1]])
        u = np.clip((np.arange(W) - x0) / max(tw, 1), 0, 1)[None, :, None]
        g[:] = (c1 * (1 - u) + c2 * u).astype(np.uint8)
        layer = Image.fromarray(g).convert("RGBA")
    else:
        layer = Image.new("RGBA", (W, H), C.get(fill, (255, 255, 255)) + (255,))
    layer.putalpha(mask)
    canvas.alpha_composite(layer)
    return tw

def pill(canvas, text, cx, cy, color, t, size=20, text_col="white"):
    a = ease_out(t / 0.15)
    if a <= 0:
        return
    f = font(size)
    tw = f.getlength(text)
    w, h = tw + size * 1.4, size * 1.7
    lay = Image.new("RGBA", canvas.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    y = cy + (1 - a) * 8
    d.rounded_rectangle([cx - w / 2, y - h / 2, cx + w / 2, y + h / 2], radius=h / 2, fill=C.get(color, color) + (int(255 * a),))
    d.text((cx, y), text, font=f, fill=C.get(text_col, (255, 255, 255)) + (int(255 * a),), anchor="mm")
    canvas.alpha_composite(lay)

def paste_center(canvas, im, cx, cy, alpha=1.0, scale=1.0):
    if scale != 1.0:
        im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.NEAREST)
    if alpha < 1.0:
        im = im.copy(); im.putalpha(im.getchannel("A").point(lambda v: int(v * alpha)))
    canvas.alpha_composite(im, (int(cx - im.width / 2), int(cy - im.height / 2)))

def headline(canvas, s, lt):
    text_reveal(canvas, s.get("title", ""), s.get("title_size", 44), 96, lt)
    if s.get("title2"):
        text_reveal(canvas, s["title2"], s.get("title2_size", 40), 150, lt - 0.25, grad=s.get("grad", ["purple", "pink"]))
    if s.get("sub"):
        text_reveal(canvas, s["sub"], 22, 150 if not s.get("title2") else 196, lt - 0.45, fill="grey", per=0.02, fade=0.1)

# ---------------------------------------------------------------- caches
CACHE = {}
def cached(key, fn):
    if key not in CACHE:
        CACHE[key] = fn()
    return CACHE[key]

# ---------------------------------------------------------------- section renderers (lt = local time)
def r_hook_scan(cv, s, lt):
    a = cached(("hook", s["image"]), lambda: fit(img(s["image"]), W * 0.8, H * 0.6))
    p = cached(("hookp", s["image"]), lambda: pixelate(a, s.get("pixel_h", 64)))
    top = H * 0.55 - a.height / 2
    prog = clamp((lt - 0.43) / 1.3)
    line_y = int(a.height * prog)
    comp = a.copy()
    if line_y > 0:
        comp.paste(p.crop((0, 0, a.width, line_y)), (0, 0))
    paste_center(cv, comp, W / 2, H * 0.55)
    if 0 < prog < 1:
        d = ImageDraw.Draw(cv)
        y = top + line_y
        d.line([(0, y), (W, y)], fill=(235, 235, 255, 255), width=2)
        for _ in range(16):
            x = W / 2 + rng.uniform(-a.width / 2, a.width / 2); yy = y - rng.uniform(0, 14); q = rng.choice([3, 4, 5])
            d.rectangle([x, yy, x + q, yy + q], fill=rng.choice([C["pink"], C["purple"], (180, 200, 255)]) + (255,))
    text_reveal(cv, s.get("title", ""), 40, 92, lt, per=0.03)
    text_reveal(cv, s.get("title2", ""), 56, 150, lt - 1.0, grad=["pink", "purple"], per=0.05)

def r_grid(cv, s, lt):
    ims = [cached(("g", p), lambda p=p: fit(img(p), W * 0.28, H * 0.22)) for p in s["images"]]
    n = len(ims); cols = 3
    for i, im in enumerate(ims):
        r, c = divmod(i, cols)
        cx = W * (0.2 + 0.3 * c); cy = H * (0.28 if r == 0 else 0.78)
        k = back_out((lt - 0.04 - i * 0.04) / 0.22)
        if k > 0:
            bob = math.sin(lt * 6 + i) * 4
            paste_center(cv, im, cx, cy + bob, alpha=clamp(k), scale=0.6 + 0.4 * k)
    text_reveal(cv, s.get("title", ""), 56, H * 0.5, lt, per=0.03, fade=0.12)
    text_reveal(cv, s.get("sub", ""), 22, H * 0.5 + 52, lt - 0.45, fill="grey", per=0.03, fade=0.08)

def r_compare(cv, s, lt):
    a = cached(("c", s["image"]), lambda: fit(img(s["image"]), W * 0.74, H * 0.56))
    p = cached(("cp", s["image"]), lambda: pixelate(a, s.get("pixel_h", 96)))
    cx, cy = W / 2, H * 0.6
    x0, y0 = cx - a.width / 2, cy - a.height / 2
    d = ImageDraw.Draw(cv)
    d.rounded_rectangle([x0 - 14, y0 - 40, x0 + a.width + 14, y0 + a.height + 14], radius=18, fill=C["card"] + (255,), outline=(60, 60, 90, 255), width=2)
    keys = s.get("slider", [[0, 0.5], [0.5, 0.85], [2.5, 0.15], [3.5, 0.6]])
    pos = keys[0][1]
    for (k0, v0), (k1, v1) in zip(keys, keys[1:]):
        if lt >= k1: pos = v1
        elif lt >= k0: pos = v0 + (v1 - v0) * ease_out((lt - k0) / 0.35)
    sx = int(a.width * pos)
    comp = a.copy(); comp.paste(p.crop((sx, 0, a.width, a.height)), (sx, 0))
    cv.alpha_composite(comp, (int(x0), int(y0)))
    d.line([(x0 + sx, y0), (x0 + sx, y0 + a.height)], fill=(240, 240, 255, 255), width=3)
    d.ellipse([x0 + sx - 16, cy - 16, x0 + sx + 16, cy + 16], fill=(250, 250, 255, 255))
    d.text((x0 + sx, cy), "‹›", font=font(20), fill=C["purple"] + (255,), anchor="mm")
    pill(cv, s.get("left_label", "原圖"), x0 + 40, y0 - 20, (50, 50, 70), lt - 0.2, size=16)
    pill(cv, s.get("right_label", "PIXEL"), x0 + a.width - 70, y0 - 20, "purple", lt - 0.2, size=16)
    headline(cv, s, lt)

def r_carousel(cv, s, lt):
    items = s["items"]; n = len(items)
    i = min(n - 1, int(lt / BEAT))
    it = items[i]
    im = cached(("car", it["image"]), lambda: fit(img(it["image"]), W * 0.7, H * 0.5))
    k = back_out((lt - i * BEAT) / 0.18)
    paste_center(cv, im, W / 2, H * 0.55, scale=0.92 + 0.08 * k)
    pill(cv, it["label"], W / 2, H * 0.83, "purple" if i % 2 == 0 else "pink", lt - i * BEAT, size=20)
    d = ImageDraw.Draw(cv)
    d.text((W - 40, 250), f"{i + 1:02d}/{n:02d}", font=font(22), fill=C["grey"] + (255,), anchor="rm")
    if i > 0 and (lt - i * BEAT) < 0.07:
        cv.alpha_composite(Image.new("RGBA", cv.size, (255, 255, 255, 40)))
    headline(cv, s, lt)

def r_big_number(cv, s, lt):
    steps = s["steps"]  # [{"at":0,"value":"32px","image":..,"pixel_h":32}]
    cur = max([k for k, st in enumerate(steps) if lt >= st["at"]] or [0])
    st = steps[cur]
    im = cached(("bn", st["image"], st.get("pixel_h")), lambda: (pixelate(fit(img(st["image"]), W * 0.6, H * 0.5), st["pixel_h"]) if st.get("pixel_h") else fit(img(st["image"]), W * 0.6, H * 0.5)))
    paste_center(cv, im, W / 2, H * 0.62)
    text_reveal(cv, s.get("title", ""), 40, 92, lt)
    text_reveal(cv, st["value"], 96, 175, 10 if cur else lt - 0.2, grad=["pink", "purple"], per=0.04)
    labels = [x["value"] for x in steps]; span = 110
    for k, lab in enumerate(labels):
        pill(cv, lab, W / 2 + (k - (len(labels) - 1) / 2) * span, 250, "pink" if k == cur else (40, 40, 62), lt - 0.3, size=16)

def r_checklist(cv, s, lt):
    shot = cached(("ck", s["image"]), lambda: fit(img(s["image"]), W * 0.86, H * 0.36))
    z0, z1 = s.get("zoom", [1.0, 1.6]); zs, ze = s.get("zoom_time", [1.6, 2.0])
    z = z0 + (z1 - z0) * ease_out((lt - zs) / (ze - zs))
    fx, fy = s.get("focus", [0.5, 0.5])
    frame_w, frame_h = int(W * 0.86), int(shot.height)
    view = shot.resize((int(shot.width * z), int(shot.height * z)), Image.LANCZOS)
    ox = int(clamp(fx * view.width - frame_w / 2, 0, view.width - frame_w)); oy = int(clamp(fy * view.height - frame_h / 2, 0, view.height - frame_h))
    crop = view.crop((ox, oy, ox + frame_w, oy + frame_h))
    x0, y0 = int((W - frame_w) / 2), int(H * 0.27)
    d = ImageDraw.Draw(cv)
    d.rounded_rectangle([x0, y0 - 26, x0 + frame_w, y0 + frame_h], radius=10, fill=(28, 28, 44, 255))
    for k, col in enumerate([(255, 95, 86), (255, 189, 46), (39, 201, 63)]):
        d.ellipse([x0 + 12 + k * 16, y0 - 18, x0 + 22 + k * 16, y0 - 8], fill=col + (255,))
    cv.alpha_composite(crop, (x0, y0))
    if s.get("tag") and lt > ze:
        pill(cv, s["tag"], x0 + 60, y0 + 22, "pink", lt - ze, size=16)
    ct = s.get("click_at")
    if ct is not None and 0 <= lt - ct < 0.45:
        r = 10 + 60 * ease_out((lt - ct) / 0.45); a = int(255 * (1 - (lt - ct) / 0.45))
        px, py = s.get("click_pos", [0.6, 0.5])
        d.ellipse([x0 + px * frame_w - r, y0 + py * frame_h - r, x0 + px * frame_w + r, y0 + py * frame_h + r], outline=C["pink"] + (a,), width=4)
    for k, item in enumerate(s["items"]):
        at = s.get("items_at", 0.9) + k * BEAT / 2
        a = ease_out((lt - at) / 0.15)
        if a <= 0: continue
        y = y0 + frame_h + 60 + k * 46
        bx = W * 0.14
        d.rounded_rectangle([bx, y - 13, bx + 26, y + 13], radius=6, fill=C["purple"] + (int(255 * a),))
        d.line([(bx + 6, y), (bx + 11, y + 6), (bx + 20, y - 7)], fill=(255, 255, 255, int(255 * a)), width=3)
        d.text((bx + 40, y), item, font=font(24), fill=C["white"] + (int(255 * a),), anchor="lm")
    headline(cv, s, lt)

def r_end(cv, s, lt):
    logo = cached("logo", lambda: make_logo(s["logo"]))
    k = ease_out(lt / 0.25)
    paste_center(cv, logo, W / 2, H * 0.22, scale=2.2 - 1.2 * k)
    d = ImageDraw.Draw(cv)
    if lt < 1.2:
        r2 = random.Random(int(lt * FPS))
        for _ in range(int(40 * (1 - lt / 1.2))):
            ang = r2.uniform(0, 6.28); dist = 60 + lt * 380 * r2.random()
            x = W / 2 + math.cos(ang) * dist; y = H * 0.22 + math.sin(ang) * dist * 0.5; q = r2.choice([3, 4, 6])
            d.rectangle([x, y, x + q, y + q], fill=r2.choice([(255, 220, 120), (255, 255, 255), C["pink"]]) + (255,))
    ims = [cached(("e", p), lambda p=p: fit(img(p), W * 0.26, H * 0.2)) for p in s.get("images", [])]
    for i, im in enumerate(ims):
        a = ease_out((lt - 0.45 - i * 0.12) / 0.2)
        if a > 0: paste_center(cv, im, W * (0.22 + 0.28 * i), H * 0.45 + (1 - a) * 20, alpha=a)
    text_reveal(cv, s.get("url", ""), 44, H * 0.63, lt - 1.0, per=0.03)
    text_reveal(cv, s.get("sub", ""), 22, H * 0.68, lt - 1.5, fill="grey", per=0.02)
    if s.get("button") and lt > 1.75:
        a = back_out((lt - 1.75) / 0.25)
        f = font(24); tw = f.getlength(s["button"]); w2, h2 = tw + 60, 56
        lay = Image.new("RGBA", cv.size, (0, 0, 0, 0)); ld = ImageDraw.Draw(lay)
        sc = 0.8 + 0.2 * a
        ld.rounded_rectangle([W / 2 - w2 * sc / 2, H * 0.75 - h2 * sc / 2, W / 2 + w2 * sc / 2, H * 0.75 + h2 * sc / 2], radius=h2 / 2, fill=(255, 255, 255, int(255 * clamp(a))))
        ld.text((W / 2, H * 0.75), s["button"], font=f, fill=C["end"] + (int(255 * clamp(a)),), anchor="mm")
        cv.alpha_composite(lay)

def make_logo(text):
    f = font(120); tw = int(f.getlength(text)) + 40
    lay = Image.new("RGBA", (tw, 170), (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.text((20, 85), text, font=f, fill=(255, 255, 255, 255), anchor="lm")
    g = np.array(lay); u = np.linspace(0, 1, tw)[None, :]
    c1, c2, c3 = np.array(C["purple"]), np.array((255, 255, 255)), np.array(C["pink"])
    col = np.where(u[..., None] < 0.5, c1 * (1 - u[..., None] * 2) + c2 * (u[..., None] * 2), c2 * (2 - u[..., None] * 2) + c3 * (u[..., None] * 2 - 1))
    g[..., :3] = np.broadcast_to(col, g[..., :3].shape).astype(np.uint8)
    lay = Image.fromarray(g)
    small = lay.resize((tw // 6, 170 // 6), Image.BILINEAR)
    a = small.getchannel("A").point(lambda v: 255 if v > 100 else 0); small.putalpha(a)
    out = Image.new("RGBA", (small.width + 2, small.height + 2), (0, 0, 0, 0))
    sh = Image.new("RGBA", small.size, (20, 8, 40, 255)); sh.putalpha(a)
    for dx, dy in [(0, 0), (2, 0), (0, 2), (2, 2), (1, 2), (2, 1)]:
        out.alpha_composite(sh, (dx, dy))
    out.alpha_composite(small, (0, 0))
    return out.resize((out.width * 5, out.height * 5), Image.NEAREST)

R = {"hook_scan": r_hook_scan, "grid": r_grid, "compare": r_compare, "carousel": r_carousel,
     "big_number": r_big_number, "checklist": r_checklist, "end": r_end}

# ---------------------------------------------------------------- transitions
def wipe_overlay(cv, p):
    """Pixel-square diagonal wipe; p 0..1 = cover amount."""
    if p <= 0: return
    cell = 40; d = ImageDraw.Draw(cv)
    for gy in range(0, H, cell):
        for gx in range(0, W, cell):
            dist = (gx / W + (1 - gy / H)) / 2
            q = clamp(p * 2.2 - dist * 1.2) * cell
            if q > 1:
                c = cell / 2
                col = C["purple"] if (gx // cell + gy // cell) % 3 else (150, 120, 255)
                d.rectangle([gx + c - q / 2, gy + c - q / 2, gx + c + q / 2, gy + c + q / 2], fill=col + (255,))

def frame(t):
    sec = next((s for s in sections if s["start"] - 1e-9 <= t < s["end"] - 1e-9), sections[-1])
    lt = t - sec["start"]
    cv = background(t, end=sec["type"] == "end")
    R[sec["type"]](cv, sec, lt)
    if sec.get("note"):
        ImageDraw.Draw(cv).text((W - 16, H - 20), sec["note"], font=font(16), fill=(150, 150, 170, 255), anchor="rs")
    for b, kind in trans_kinds:
        if kind == "wipe":
            if b - 0.14 <= t < b: wipe_overlay(cv, (t - (b - 0.14)) / 0.14)
            elif b <= t < b + 0.14: wipe_overlay(cv, 1 - (t - b) / 0.14)
        elif kind == "flash" and b <= t < b + 0.3:
            peak = 0.85 if sections[-1]["start"] == b else 0.7
            a = peak * math.exp(-(t - b) / 0.07)
            cv.alpha_composite(Image.new("RGBA", cv.size, (255, 255, 255, int(255 * a))))
        if kind in ("flash", "wipe") and b - 0.1 <= t < b:  # outgoing dim
            cv.alpha_composite(Image.new("RGBA", cv.size, (0, 0, 0, int(140 * (t - (b - 0.1)) / 0.1))))
    return cv.convert("RGB")

# ---------------------------------------------------------------- audio
SR = 44100
def synth_audio():
    n = int(TOTAL * SR) + SR
    mix = np.zeros(n); t_all = np.arange(n) / SR
    def add(sig, at, gain=1.0):
        i = int(at * SR); j = min(n, i + len(sig))
        if i < n: mix[i:j] += sig[: j - i] * gain
    def env(d, a=0.005, r=None):
        m = int(d * SR); e = np.ones(m); k = max(1, int(a * SR)); e[:k] = np.linspace(0, 1, k)
        e *= np.exp(-np.arange(m) / (SR * (r or d / 4))); return e
    tt = lambda d: np.arange(int(d * SR)) / SR
    kick = np.sin(2 * np.pi * np.cumsum(np.linspace(130, 45, int(0.16 * SR))) / SR) * env(0.16, 0.001, 0.05)
    hat = np.diff(np.random.default_rng(1).standard_normal(int(0.04 * SR) + 1)) * env(0.04, 0.001, 0.01) * 0.25
    roots = [57, 53, 48, 55]  # A F C G (MIDI)
    chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
    hz = lambda m: 440 * 2 ** ((m - 69) / 12)
    energy = []
    for s in sections:
        energy.append((s["start"], s["end"], s.get("energy", "calm" if s["type"] in ("hook_scan",) else "full")))
    def en(t):
        for a, b, e in energy:
            if a <= t < b: return e
        return "full"
    nbeats = int(TOTAL / BEAT)
    for bi in range(nbeats):
        bt = bi * BEAT; bar = int(bt / BAR); e = en(bt)
        ch = chords[bar % 4]
        if e == "full":
            add(kick, bt, 0.9)
            add(hat, bt + BEAT / 2, 1.0)
        if e in ("full", "soft"):
            for k in range(2):
                f = hz(roots[bar % 4] - 24)
                d = BEAT / 2; x = tt(d)
                add((np.sign(np.sin(2 * np.pi * f * x)) * 0.5 + np.sin(2 * np.pi * f * x)) * env(d, 0.005, 0.08) * 0.18, bt + k * d)
            for k in range(4):  # 16th pluck arp
                f = hz(ch[(bi * 4 + k) % 3] + 12); d = BEAT / 4; x = tt(d)
                add(np.sin(2 * np.pi * f * x) * env(d, 0.002, 0.04) * (0.10 if e == "full" else 0.06), bt + k * d)
        if bi % 4 == 0:  # pad per bar
            d = BAR; x = tt(d); pad = sum(np.sin(2 * np.pi * hz(m) * x) for m in ch) / 3
            e2 = np.minimum(1, x / 0.4) * np.minimum(1, (d - x) / 0.3)
            add(pad * e2 * (0.12 if e != "full" else 0.08), bt)
    # sound effects
    rngn = np.random.default_rng(7)
    def whoosh(d=0.25):
        x = tt(d); nz = rngn.standard_normal(len(x)); nz = np.convolve(nz, np.ones(6) / 6, "same")
        return nz * (x / d) ** 2 * 0.35
    def tick(f=1900, d=0.05):
        x = tt(d); return np.sin(2 * np.pi * f * x) * env(d, 0.001, 0.012) * 0.25
    for b, kind in trans_kinds:
        add(whoosh(), b - 0.25); add(kick, b, 0.6)
        if kind == "flash":
            add(rngn.standard_normal(int(0.2 * SR)) * env(0.2, 0.001, 0.05) * 0.25, b)
    for s in sections:
        if s["type"] == "carousel":
            for k in range(1, len(s["items"])): add(tick(1500), s["start"] + k * BEAT)
        if s["type"] == "checklist":
            for k in range(len(s["items"])): add(tick(2200), s["start"] + s.get("items_at", 0.9) + k * BEAT / 2)
            if s.get("click_at") is not None: add(tick(900, 0.08), s["start"] + s["click_at"])
        if s["type"] == "compare":
            for k0, _ in s.get("slider", [[0, 0.5], [0.5, 0.85], [2.5, 0.15], [3.5, 0.6]])[1:]: add(whoosh(0.18) * 0.6, s["start"] + k0)
        if s["type"] == "end":
            for k in range(10): add(tick(2500 + 300 * (k % 4), 0.06) * 0.6, s["start"] + 0.05 + k * 0.05)
        if s["type"] == "hook_scan":
            x = tt(1.6); add(np.sin(2 * np.pi * (300 + 900 * x / 1.6) * x) * (x / 1.6) * 0.06, s["start"] + 0.4)
    mix = mix[: int(TOTAL * SR)]
    fade = int(0.8 * SR); mix[-fade:] *= np.linspace(1, 0, fade)
    rms = np.sqrt(np.mean(mix ** 2)) + 1e-9
    mix *= 10 ** (-16 / 20) / rms
    mix = np.clip(mix, -0.98, 0.98)
    return (mix * 32767).astype(np.int16)

# ---------------------------------------------------------------- main
if __name__ == "__main__":
    nframes = int(round(TOTAL * FPS))
    if PREVIEW:
        times = [k * 0.25 for k in range(int(TOTAL * 4))]
        tw, th = W // 4, H // 4
        sheet = Image.new("RGB", (tw * 8, th * math.ceil(len(times) / 8)))
        d = ImageDraw.Draw(sheet)
        for i, t in enumerate(times):
            sheet.paste(frame(t).resize((tw, th)), ((i % 8) * tw, (i // 8) * th))
            d.text(((i % 8) * tw + 3, (i // 8) * th + 3), f"{t:05.2f}", fill=(255, 255, 0))
        sheet.save(OUT); print("preview", OUT); sys.exit()
    wav = OUT + ".wav"
    if SB.get("music"):
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", os.path.join(BASE, SB["music"]), "-t", str(TOTAL), "-ar", str(SR), "-ac", "1", wav], check=True)
    else:
        a = synth_audio()
        with wave.open(wav, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(a.tobytes())
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                          "-i", wav, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "18", "-c:a", "aac", "-b:a", "192k", "-shortest", OUT], stdin=subprocess.PIPE)
    for k in range(nframes):
        p.stdin.write(frame(k / FPS).tobytes())
        if k % 60 == 0: print(f"frame {k}/{nframes}", flush=True)
    p.stdin.close(); p.wait(); os.remove(wav)
    print("done", OUT, f"{TOTAL:.2f}s")
