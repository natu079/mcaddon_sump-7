#!/usr/bin/env python3
"""Compose SUMP 7 title overlays from the in-game corridor screenshot."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "art"
RAW = ART / "screenshot_corridor_raw.jpg"
FONT_B = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
FONT_JP = "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc"


def cover(img: Image.Image, width: int, height: int) -> Image.Image:
    src_ratio = img.width / img.height
    dst_ratio = width / height
    if src_ratio > dst_ratio:
        new_h = height
        new_w = round(height * src_ratio)
    else:
        new_w = width
        new_h = round(width / src_ratio)
    resized = img.resize((new_w, new_h), Image.LANCZOS)
    left = (new_w - width) // 2
    top = (new_h - height) // 2
    return resized.crop((left, top, left + width, top + height)).convert("RGBA")


def gradient_layer(width: int, height: int, start: float, end: float, max_alpha: int) -> Image.Image:
    layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    px = layer.load()
    for x in range(width):
        t = x / max(1, width - 1)
        if t <= start:
            a = max_alpha
        elif t >= end:
            a = 0
        else:
            k = (t - start) / (end - start)
            a = round(max_alpha * (1 - k) ** 1.4)
        for y in range(height):
            px[x, y] = (3, 7, 9, a)
    return layer


def bottom_layer(width: int, height: int, start: float, max_alpha: int) -> Image.Image:
    layer = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    px = layer.load()
    for y in range(height):
        t = y / max(1, height - 1)
        if t <= start:
            a = 0
        else:
            k = (t - start) / (1 - start)
            a = round(max_alpha * k**1.5)
        for x in range(width):
            px[x, y] = (3, 7, 9, a)
    return layer


def draw_shadowed(draw: ImageDraw.ImageDraw, pos, text, font, fill, shadow=(2, 6, 8, 255), offset=(3, 4)):
    x, y = pos
    dx, dy = offset
    draw.text((x + dx, y + dy), text, font=font, fill=shadow, stroke_width=2, stroke_fill=shadow)
    draw.text((x, y), text, font=font, fill=fill, stroke_width=1, stroke_fill=(8, 14, 16, 220))


def compose_titled(src: Image.Image, width: int, height: int) -> Image.Image:
    img = cover(src, width, height)
    img.alpha_composite(gradient_layer(width, height, 0.0, 0.62, 215))
    img.alpha_composite(gradient_layer(width, height, 0.62, 1.0, 0))
    img.alpha_composite(bottom_layer(width, height, 0.62, 185))

    d = ImageDraw.Draw(img)
    margin = round(width * 0.045)
    jp_size = round(height * 0.115)
    sump_size = round(height * 0.16)
    tag_size = max(13, round(height * 0.032))
    addon_size = max(11, round(height * 0.024))
    credit_size = max(14, round(height * 0.032))

    f_jp = ImageFont.truetype(FONT_JP, jp_size)
    f_sump = ImageFont.truetype(FONT_B, sump_size)
    f_tag = ImageFont.truetype(FONT_B, tag_size)
    f_addon = ImageFont.truetype(FONT_B, addon_size)
    f_credit = ImageFont.truetype(FONT_B, credit_size)

    jp_bbox = f_jp.getbbox("第七排水槽")
    sump_bbox = f_sump.getbbox("SUMP 7")
    jp_y = round(height * 0.19)
    sump_y = jp_y + jp_bbox[3] + round(height * 0.018)
    tag_y = sump_y + sump_bbox[3] + round(height * 0.028)

    draw_shadowed(d, (margin, jp_y), "第七排水槽", f_jp, (214, 248, 242, 255))
    draw_shadowed(d, (margin - 2, sump_y), "SUMP 7", f_sump, (255, 214, 118, 255))
    draw_shadowed(d, (margin + 2, tag_y), "A HORROR ESCAPE MAP", f_tag, (242, 249, 255, 255))

    credit_y = height - margin - credit_size - 2
    addon_y = credit_y - addon_size - round(height * 0.028)
    draw_shadowed(
        d,
        (margin, addon_y),
        "MINECRAFT BEDROCK ADDON",
        f_addon,
        (172, 192, 196, 255),
        offset=(2, 3),
    )
    draw_shadowed(
        d,
        (margin, credit_y),
        "NATUNOA Studio / natu079",
        f_credit,
        (222, 206, 162, 255),
        offset=(2, 3),
    )
    return img.convert("RGB")


def main() -> None:
    src = Image.open(RAW).convert("RGB")
    ART.mkdir(parents=True, exist_ok=True)
    # Full-size titled screenshot
    compose_titled(src, src.width, src.height).save(
        ART / "screenshot_titled_1568x723.jpg", quality=92
    )
    # Storefront thumbnail 720x340
    compose_titled(src, 720, 340).save(ART / "mcpedl_thumbnail_720x340.png")
    # 16:9 wide thumbnail 1280x720
    compose_titled(src, 1280, 720).save(ART / "thumbnail_1280x720.png")
    print("SUMP 7 screenshot thumbnails generated")


if __name__ == "__main__":
    main()
