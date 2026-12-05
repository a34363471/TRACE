# 貼圖字樣（樣式 A：白字、深色外框）。用法：python sticker_caption.py 輸入.png 輸出.png "來都來了"
# The caption is drawn by the program, never by the AI. Chunky pixel look: a small font drawn
# at low resolution, then scaled up with nearest-neighbour so every letter has hard square pixels.
import sys
from PIL import Image, ImageDraw, ImageFont

FONT = "C:/Windows/Fonts/msjhbd.ttc"  # 微軟正黑體 粗體（系統字）
TEXT_FILL = (255, 255, 255, 255)
OUTLINE = (30, 40, 70, 255)


def render(text, size, stroke):
    f = ImageFont.truetype(FONT, size, index=0)
    l, t, r, b = f.getbbox(text, stroke_width=stroke)
    pad = 2
    w, h = r - l + pad * 2, b - t + pad * 2
    c = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(c).text((pad - l, pad - t), text, font=f, fill=TEXT_FILL, stroke_width=stroke, stroke_fill=OUTLINE)
    return c, w


def main(src, out, text):
    im = Image.open(src).convert("RGBA")
    W, H = im.size
    k = max(2, W // 200)              # size of one 'pixel block' on the output
    limit = int(W * 0.84) // k        # the caption may use at most 84% of the width
    size = 30                        # one size for every caption; only a long one is made smaller
    while size > 8:
        stroke = max(1, size // 7)
        small, w = render(text, size, stroke)
        if w <= limit:
            break
        size -= 1
    small = small.resize((small.width * k, small.height * k), Image.NEAREST)
    x = (W - small.width) // 2
    y = H - small.height - int(H * 0.04)
    im.alpha_composite(small, (x, y))
    im.save(out)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
