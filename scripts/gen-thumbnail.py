#!/usr/bin/env python3
"""Generate SUMP 7 promo thumbnails (720x340 storefront and 1280x720 16:9)."""

from __future__ import annotations

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art"
FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_JP = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"


def pixel_text(text, size, scale, color, shadow=(4, 8, 12, 255)):
    font = ImageFont.truetype(FONT_B, size)
    box = font.getbbox(text)
    w = box[2] - box[0] + 3
    h = box[3] - box[1] + 3
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).text((1 - box[0], 1 - box[1]), text, font=font, fill=255)
    mask = mask.point(lambda v: 255 if v >= 110 else 0)
    low = Image.new("RGBA", (w + 1, h + 1), (0, 0, 0, 0))
    shadow_mask = Image.new("L", (w + 1, h + 1), 0)
    shadow_mask.paste(mask, (1, 1))
    low.paste(shadow, (0, 0), shadow_mask)
    low.paste(color, (0, 0), mask)
    return low.resize(((w + 1) * scale, (h + 1) * scale), Image.NEAREST)


def jp_text(text: str, size: int, color, shadow=(4, 8, 14, 255)):
    font = ImageFont.truetype(FONT_JP, size)
    box = font.getbbox(text)
    w = box[2] - box[0] + 4
    h = box[3] - box[1] + 4
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.text((2 - box[0] + 1, 2 - box[1] + 2), text, font=font, fill=shadow)
    d.text((2 - box[0], 2 - box[1]), text, font=font, fill=color)
    return layer


def credit_text(text: str, size: int = 16, color=(222, 206, 162, 255), shadow=(4, 6, 12, 255)):
    font = ImageFont.truetype(FONT_B, size)
    box = font.getbbox(text)
    w = box[2] - box[0] + 6
    h = box[3] - box[1] + 6
    layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.text((3 - box[0], 3 - box[1] + 1), text, font=font, fill=shadow)
    d.text((3 - box[0], 3 - box[1]), text, font=font, fill=color)
    return layer


def make_eye_icon(final_size: int = 256) -> Image.Image:
    """Draw the SUMP 7 drain-grate eye icon at 4x and downsample smoothly."""
    s = final_size * 4
    img = Image.new("RGBA", (s, s), (7, 12, 15, 255))
    d = ImageDraw.Draw(img)
    cx = cy = s / 2

    # subtle tiled background
    step = s // 8
    for y in range(0, s, step):
        for x in range(0, s, step):
            if (x // step + y // step) % 2 == 0:
                d.rectangle((x, y, x + step - 1, y + step - 1), fill=(10, 17, 20, 255))

    # outer drain rings
    def circle(r, fill, outline=None, width=0):
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=fill, outline=outline, width=width)

    circle(0.455 * s, (17, 28, 33, 255))
    circle(0.435 * s, (26, 43, 49, 255))
    circle(0.405 * s, (38, 62, 69, 255))
    circle(0.378 * s, (22, 36, 42, 255))
    circle(0.352 * s, (9, 16, 20, 255))

    # grate bars clipped to the inner circle
    bars = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    bd = ImageDraw.Draw(bars)
    bar_w = 0.045 * s
    for k in range(-4, 5):
        x = cx + k * 0.083 * s
        bd.rectangle((x - bar_w / 2, 0, x + bar_w / 2, s), fill=(45, 64, 71, 255))
        bd.rectangle((x - bar_w / 2, 0, x - bar_w / 2 + 0.012 * s, s), fill=(82, 104, 112, 255))
        bd.rectangle((x + bar_w / 2 - 0.012 * s, 0, x + bar_w / 2, s), fill=(24, 37, 43, 255))
    # horizontal ring bars
    for yoff in (-0.255, 0.255):
        y = cy + yoff * s
        bd.rectangle((0, y - bar_w / 2, s, y + bar_w / 2), fill=(45, 64, 71, 255))
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).ellipse(
        (cx - 0.342 * s, cy - 0.342 * s, cx + 0.342 * s, cy + 0.342 * s), fill=255
    )
    clipped = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    clipped.paste(bars, (0, 0), mask)
    img.alpha_composite(clipped)

    # inner rim
    d.ellipse(
        (cx - 0.345 * s, cy - 0.345 * s, cx + 0.345 * s, cy + 0.345 * s),
        outline=(58, 84, 92, 255),
        width=max(2, int(0.012 * s)),
    )

    # rust / grime
    rng = random.Random(7)
    for _ in range(110):
        ang = rng.random() * math.tau
        rr = rng.uniform(0.33, 0.44) * s
        x = cx + math.cos(ang) * rr
        y = cy + math.sin(ang) * rr
        rad = rng.uniform(0.004, 0.011) * s
        col = rng.choice([(112, 62, 38, 220), (146, 84, 44, 200), (76, 46, 34, 220)])
        d.ellipse((x - rad, y - rad, x + rad, y + rad), fill=col)

    # glowing eyes
    for ex in (-0.070 * s, 0.070 * s):
        ey = -0.020 * s
        for rad, col in (
            (0.065 * s, (28, 92, 108, 70)),
            (0.047 * s, (42, 152, 176, 120)),
            (0.035 * s, (78, 216, 236, 255)),
            (0.022 * s, (160, 246, 255, 255)),
            (0.010 * s, (255, 255, 255, 255)),
        ):
            d.ellipse((cx + ex - rad, cy + ey - rad, cx + ex + rad, cy + ey + rad), fill=col)

    # faint dark border
    d.rectangle((0, 0, s - 1, s - 1), outline=(24, 40, 44, 255), width=max(2, int(0.008 * s)))
    return img.resize((final_size, final_size), Image.LANCZOS)


def make_background(width: int, height: int) -> Image.Image:
    img = Image.new("RGBA", (width, height), (7, 12, 15, 255))
    d = ImageDraw.Draw(img)
    # dark teal water glow at the bottom
    for y in range(height):
        t = y / height
        if t > 0.55:
            k = (t - 0.55) / 0.45
            r = int(7 + 4 * k)
            g = int(12 + 24 * k)
            b = int(15 + 24 * k)
            d.line((0, y, width, y), fill=(r, g, b, 255))
    # subtle rising bubbles/particles in the lower area
    rng = random.Random(17)
    for _ in range(width // 14):
        x = rng.randrange(12, width - 12)
        y = rng.randrange(int(height * 0.66), height - 14)
        r = rng.choice([1, 1, 2])
        col = rng.choice([(20, 58, 62, 90), (28, 76, 78, 70), (14, 42, 46, 90)])
        layer = Image.new("RGBA", (2 * r + 1, 2 * r + 1), (0, 0, 0, 0))
        ImageDraw.Draw(layer).ellipse((0, 0, 2 * r, 2 * r), fill=col)
        img.alpha_composite(layer, (x - r, y - r))
    return img


def draw_storefront() -> Image.Image:
    w, h = 720, 340
    img = make_background(w, h)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, w - 1, h - 1), outline=(56, 124, 112, 255), width=4)
    d.rectangle((10, 10, w - 11, h - 11), outline=(24, 44, 44, 255), width=2)
    for x in range(320, 700, 24):
        for y in (26, 314):
            d.point((x, y), fill=(48, 88, 84, 255))
            d.point((x + 1, y), fill=(48, 88, 84, 255))

    icon = make_eye_icon(256)
    img.alpha_composite(icon, (36, 42))

    white = (242, 249, 255, 255)
    amber = (255, 214, 118, 255)
    cyan = (140, 228, 234, 255)
    dim = (104, 126, 132, 255)

    img.alpha_composite(pixel_text("SUMP", 20, 3, white), (332, 46))
    img.alpha_composite(pixel_text("7", 24, 3, amber), (332, 106))
    img.alpha_composite(jp_text("第七排水槽", 34, cyan), (334, 176))
    img.alpha_composite(pixel_text("A HORROR ESCAPE MAP", 8, 2, amber), (336, 238))
    img.alpha_composite(pixel_text("MINECRAFT BEDROCK ADDON", 8, 2, dim), (336, 280))
    img.alpha_composite(credit_text("NATUNOA Studio / natu079", 16), (336, 295))
    return img


def draw_wide() -> Image.Image:
    w, h = 1280, 720
    img = make_background(w, h)
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, w - 1, h - 1), outline=(56, 124, 112, 255), width=6)
    d.rectangle((16, 16, w - 17, h - 17), outline=(24, 44, 44, 255), width=3)
    for x in range(560, 1240, 36):
        for y in (40, 680):
            d.point((x, y), fill=(48, 88, 84, 255))
            d.point((x + 2, y), fill=(48, 88, 84, 255))

    icon = make_eye_icon(420)
    img.alpha_composite(icon, (82, 150))

    white = (242, 249, 255, 255)
    amber = (255, 214, 118, 255)
    cyan = (140, 228, 234, 255)
    dim = (104, 126, 132, 255)

    img.alpha_composite(pixel_text("SUMP", 28, 4, white), (576, 108))
    img.alpha_composite(pixel_text("7", 38, 4, amber), (576, 214))
    img.alpha_composite(jp_text("第七排水槽", 64, cyan), (580, 348))
    img.alpha_composite(pixel_text("A HORROR ESCAPE MAP", 13, 3, amber), (588, 468))
    img.alpha_composite(pixel_text("MINECRAFT BEDROCK ADDON", 12, 3, dim), (588, 550))
    img.alpha_composite(credit_text("NATUNOA Studio / natu079", 26), (588, 604))
    return img


def main() -> None:
    ART.mkdir(parents=True, exist_ok=True)
    draw_storefront().convert("RGB").save(ART / "mcpedl_thumbnail_720x340.png")
    draw_wide().convert("RGB").save(ART / "thumbnail_1280x720.png")
    print("SUMP 7 thumbnails generated")


if __name__ == "__main__":
    main()
