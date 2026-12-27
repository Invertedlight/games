#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
ICONS = PUBLIC / "icons"
ICONS.mkdir(parents=True, exist_ok=True)


def rounded_rect(draw, box, radius, fill):
    draw.rounded_rectangle(box, radius=radius, fill=fill)


def draw_icon(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    margin = int(size * 0.04)
    rounded_rect(draw, (margin, margin, size - margin, size - margin), int(size * 0.22), (13, 92, 61, 255))
    # card
    cw, ch = int(size * 0.42), int(size * 0.58)
    x = (size - cw) // 2
    y = (size - ch) // 2 + int(size * 0.02)
    rounded_rect(draw, (x, y, x + cw, y + ch), int(size * 0.05), (248, 244, 234, 255))
    # spade
    cx, cy = size // 2, size // 2 + int(size * 0.01)
    s = size * 0.16
    draw.polygon(
        [
            (cx, cy - s * 1.15),
            (cx - s * 0.95, cy + s * 0.15),
            (cx + s * 0.95, cy + s * 0.15),
        ],
        fill=(28, 32, 36, 255),
    )
    draw.ellipse((cx - s * 0.95, cy - s * 0.15, cx - s * 0.05, cy + s * 0.75), fill=(28, 32, 36, 255))
    draw.ellipse((cx + s * 0.05, cy - s * 0.15, cx + s * 0.95, cy + s * 0.75), fill=(28, 32, 36, 255))
    draw.polygon(
        [
            (cx, cy + s * 0.35),
            (cx - s * 0.28, cy + s * 1.15),
            (cx + s * 0.28, cy + s * 1.15),
        ],
        fill=(28, 32, 36, 255),
    )
    return img


for size, name in ((180, PUBLIC / "apple-touch-icon.png"), (192, ICONS / "icon-192.png"), (512, ICONS / "icon-512.png")):
    draw_icon(size).save(name, "PNG")
print("icons written")
