#!/usr/bin/env python3
"""Generate SUMP 7 block textures (16x16 pixel art, exported at 64x64)."""

from __future__ import annotations

import random
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
BLOCK_DIR = ROOT / "packs" / "RP" / "textures" / "blocks"
ART_DIR = ROOT / "art"

OUTLINE = (6, 10, 14, 255)
BLACK = (3, 6, 9, 255)

# wet_wall palette (cold, damp concrete)
WET_DARK = (22, 34, 38, 255)
WET_BASE = (34, 50, 54, 255)
WET_LIGHT = (46, 66, 70, 255)
WET_HI = (66, 100, 102, 255)
WET_DRIP = (40, 74, 78, 255)

# drain_tile palette (blue-grey floor tiles)
TILE_DARK = (34, 42, 48, 255)
TILE_BASE = (52, 62, 68, 255)
TILE_LIGHT = (72, 84, 90, 255)
TILE_HI = (98, 112, 118, 255)
TILE_GRIME = (46, 70, 58, 255)

# rust_wall palette (rusted plating)
RUST_DARK = (34, 32, 32, 255)
RUST_BASE = (54, 50, 48, 255)
RUST_LIGHT = (74, 68, 64, 255)
RUST = (112, 64, 38, 255)
RUST_HI = (156, 90, 46, 255)
RIVET = (104, 96, 88, 255)

# pipe palette (oxidised copper)
PIPE_OUTLINE = (10, 18, 20, 255)
PIPE_DARK = (22, 54, 52, 255)
PIPE_BASE = (38, 86, 80, 255)
PIPE_LIGHT = (74, 134, 120, 255)
PIPE_HI = (138, 186, 164, 255)
PIPE_PATCH = (116, 74, 44, 255)

# grate palette (dark iron)
GRATE_HOLE = (5, 8, 11, 255)
GRATE_DARK = (30, 38, 44, 255)
GRATE_BASE = (58, 68, 76, 255)
GRATE_HI = (94, 106, 116, 255)

# lamp palette (teal emergency light)
LAMP_FRAME = (18, 24, 28, 255)
LAMP_METAL = (48, 58, 64, 255)
LAMP_METAL_HI = (84, 96, 102, 255)
LAMP_CORE = (138, 236, 220, 255)
LAMP_BRIGHT = (214, 252, 244, 255)
LAMP_GLOW = (54, 142, 136, 255)


def make_wet_wall() -> Image.Image:
    img = Image.new("RGBA", (16, 16), WET_BASE)
    px = img.load()
    rng = random.Random(7)
    # subtle block-to-block noise
    for y in range(16):
        for x in range(16):
            r = rng.random()
            if r < 0.18:
                px[x, y] = WET_LIGHT
            elif r < 0.32:
                px[x, y] = WET_DARK
    # large concrete panels: seams at x=0/8 and y=0/8
    for i in range(16):
        px[i, 0] = WET_DARK
        px[0, i] = WET_DARK
        px[i, 8] = WET_DARK
        px[8, i] = WET_DARK
        px[i, 1] = WET_LIGHT if i not in (0, 8) else px[i, 1]
        px[1, i] = WET_LIGHT if i not in (0, 8) else px[1, i]
    # damp streaks / drips from the top
    for x0, length in ((3, 5), (6, 3), (11, 6), (13, 2)):
        for k in range(length):
            y = 2 + k
            if 0 <= y < 16:
                px[x0, y] = WET_DRIP if k % 2 == 0 else WET_HI
    # pooled stain near bottom
    for x, y in ((2, 14), (3, 14), (4, 14), (3, 13), (10, 13), (11, 13), (12, 13), (12, 12)):
        px[x, y] = WET_DRIP
    # tiny water glints
    for x, y in ((5, 5), (12, 7), (14, 10), (2, 11)):
        px[x, y] = WET_HI
    # drain bolts in panel corners
    for x, y in ((2, 2), (13, 2), (2, 13), (13, 13)):
        px[x, y] = OUTLINE
        px[x + 1, y] = WET_DARK
    return img


def make_drain_tile() -> Image.Image:
    img = Image.new("RGBA", (16, 16), TILE_BASE)
    px = img.load()
    rng = random.Random(11)
    for y in range(16):
        for x in range(16):
            r = rng.random()
            if r < 0.16:
                px[x, y] = TILE_LIGHT
            elif r < 0.27:
                px[x, y] = TILE_DARK
    # 4x4 tiles with grout lines
    for i in range(16):
        if i % 4 == 0:
            for j in range(16):
                px[i, j] = TILE_DARK
                px[j, i] = TILE_DARK
        if i % 4 == 1:
            for j in range(16):
                if j % 4 != 0:
                    px[i, j] = TILE_LIGHT
                    px[j, i] = TILE_LIGHT
    # tile centre studs
    for ty in range(0, 16, 4):
        for tx in range(0, 16, 4):
            px[tx + 2, ty + 2] = TILE_HI
            px[tx + 3, ty + 3] = TILE_DARK
    # grime near grout intersections
    for x, y in ((3, 7), (4, 7), (7, 3), (12, 9), (9, 12), (13, 6), (6, 13)):
        px[x, y] = TILE_GRIME
    return img


def make_rust_wall() -> Image.Image:
    img = Image.new("RGBA", (16, 16), RUST_BASE)
    px = img.load()
    rng = random.Random(23)
    for y in range(16):
        for x in range(16):
            r = rng.random()
            if r < 0.14:
                px[x, y] = RUST_LIGHT
            elif r < 0.26:
                px[x, y] = RUST_DARK
    # riveted metal plate frame
    for i in range(16):
        px[i, 0] = OUTLINE
        px[0, i] = OUTLINE
        px[i, 15] = OUTLINE
        px[15, i] = OUTLINE
        px[i, 1] = RUST_LIGHT if i not in (0, 15) else OUTLINE
        px[1, i] = RUST_LIGHT if i not in (0, 15) else OUTLINE
    # horizontal panel seam
    for i in range(1, 15):
        px[i, 8] = RUST_DARK
        px[i, 9] = RUST_LIGHT
    # rust blooms and runs
    for x, y in ((3, 2), (4, 2), (4, 3), (4, 4), (5, 4), (5, 5), (10, 3), (11, 3), (11, 4), (11, 5), (10, 6)):
        px[x, y] = RUST
    for x, y in ((4, 2), (11, 3), (5, 5)):
        px[x, y] = RUST_HI
    for x, y in ((6, 10), (7, 11), (7, 12), (12, 11), (12, 12), (13, 12), (13, 13), (2, 11), (2, 12)):
        px[x, y] = RUST
    for x, y in ((2, 11), (12, 11), (7, 12)):
        px[x, y] = RUST_HI
    # rivets
    for x, y in ((2, 2), (12, 2), (2, 12), (12, 12), (7, 2), (7, 12)):
        px[x, y] = OUTLINE
        px[x + 1, y] = RIVET
    return img


def make_pipe() -> Image.Image:
    img = Image.new("RGBA", (16, 16), PIPE_BASE)
    px = img.load()
    # vertical cylinder shading
    column = [
        PIPE_OUTLINE,
        PIPE_DARK,
        PIPE_BASE,
        PIPE_LIGHT,
        PIPE_HI,
        PIPE_LIGHT,
        PIPE_BASE,
        PIPE_BASE,
        PIPE_BASE,
        PIPE_LIGHT,
        PIPE_BASE,
        PIPE_BASE,
        PIPE_LIGHT,
        PIPE_BASE,
        PIPE_DARK,
        PIPE_OUTLINE,
    ]
    for x, c in enumerate(column):
        for y in range(16):
            px[x, y] = c
    # pipe joints at top and bottom
    for y in (0, 1, 14, 15):
        for x in range(1, 15):
            px[x, y] = PIPE_DARK if y in (0, 15) else PIPE_LIGHT
    for x in (2, 13):
        for y in (0, 1, 14, 15):
            px[x, y] = PIPE_OUTLINE
    # rust / patina spots
    for x, y in ((3, 5), (4, 6), (10, 9), (11, 10), (5, 5), (10, 10)):
        px[x, y] = PIPE_PATCH
    for x, y in ((4, 11), (9, 3), (3, 12), (12, 6)):
        px[x, y] = PIPE_DARK
    return img


def make_drain_grate() -> Image.Image:
    img = Image.new("RGBA", (16, 16), GRATE_HOLE)
    px = img.load()
    # outer iron frame
    for i in range(16):
        px[i, 0] = OUTLINE
        px[0, i] = OUTLINE
        px[i, 15] = OUTLINE
        px[15, i] = OUTLINE
        px[i, 1] = GRATE_BASE
        px[1, i] = GRATE_BASE
        px[i, 14] = GRATE_DARK
        px[14, i] = GRATE_DARK
    # 3 vertical bars
    for bx in (4, 8, 12):
        for y in range(2, 14):
            px[bx - 1, y] = GRATE_DARK
            px[bx, y] = GRATE_BASE
            px[bx + 1, y] = GRATE_HOLE
        for y in range(2, 14):
            px[bx, y] = GRATE_BASE if y % 4 else GRATE_HI
    # 2 horizontal crossbars
    for by in (5, 10):
        for x in range(2, 14):
            px[x, by] = GRATE_BASE
            px[x, by + 1] = GRATE_DARK
    # keep bar highlights on top of crossbars
    for bx in (4, 8, 12):
        for by in (5, 10):
            px[bx, by] = GRATE_HI
            px[bx, by + 1] = GRATE_BASE
    # bolts at corners
    for x, y in ((2, 2), (13, 2), (2, 13), (13, 13)):
        px[x, y] = GRATE_HI
        px[x + 1, y] = GRATE_DARK
    return img


def make_emergency_lamp() -> Image.Image:
    img = Image.new("RGBA", (16, 16), LAMP_FRAME)
    px = img.load()
    # metal housing
    for i in range(1, 15):
        px[i, 1] = LAMP_METAL
        px[1, i] = LAMP_METAL
        px[i, 14] = LAMP_METAL
        px[14, i] = LAMP_METAL
        px[i, 2] = LAMP_METAL_HI if i not in (1, 14) else LAMP_METAL
        px[2, i] = LAMP_METAL_HI if i not in (1, 14) else LAMP_METAL
    # glowing tube panel
    for y in range(4, 12):
        for x in range(4, 12):
            dist = abs(x - 7.5) + abs(y - 7.5)
            if dist <= 3:
                px[x, y] = LAMP_BRIGHT
            elif dist <= 5:
                px[x, y] = LAMP_CORE
            else:
                px[x, y] = LAMP_GLOW
    # cage bars
    for y in range(4, 12):
        px[7, y] = LAMP_METAL if y in (4, 11) else LAMP_GLOW
        px[8, y] = LAMP_METAL if y in (4, 11) else LAMP_GLOW
    for x in range(4, 12):
        px[x, 5] = LAMP_METAL if x in (4, 11) else LAMP_METAL_HI
        px[x, 10] = LAMP_METAL if x in (4, 11) else LAMP_METAL_HI
    # centre glint
    for x, y in ((6, 7), (6, 8), (9, 7), (9, 8)):
        px[x, y] = LAMP_BRIGHT
    # corner bolts
    for x, y in ((2, 2), (13, 2), (2, 13), (13, 13)):
        px[x, y] = OUTLINE
        px[x + 1, y] = LAMP_METAL_HI
    return img


TEXTURES = {
    "wet_wall": make_wet_wall,
    "drain_tile": make_drain_tile,
    "rust_wall": make_rust_wall,
    "pipe": make_pipe,
    "drain_grate": make_drain_grate,
    "emergency_lamp": make_emergency_lamp,
}


def main() -> None:
    BLOCK_DIR.mkdir(parents=True, exist_ok=True)
    ART_DIR.mkdir(parents=True, exist_ok=True)
    images = {}
    for name, fn in TEXTURES.items():
        img = fn()
        images[name] = img
        img.resize((64, 64), Image.NEAREST).save(BLOCK_DIR / f"{name}.png")
    # Contact sheet for quick review.
    names = list(TEXTURES)
    sheet = Image.new("RGBA", (len(names) * 72 + 8, 160), (18, 22, 26, 255))
    d = ImageDraw.Draw(sheet)
    for i, name in enumerate(names):
        big = images[name].resize((128, 128), Image.NEAREST)
        x = 8 + i * 72
        sheet.alpha_composite(images[name].resize((64, 64), Image.NEAREST), (x, 8))
        d.text((x, 76), name.replace("_", " "), fill=(210, 220, 224, 255))
    sheet.save(ART_DIR / "block_textures_preview.png")


if __name__ == "__main__":
    main()
