#!/usr/bin/env python3
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
ICONS = PUBLIC / "icons"
ICONS.mkdir(parents=True, exist_ok=True)
SWIFT_ICON = ROOT / "swiftui" / "TowerOfHanoiApp" / "Assets.xcassets" / "AppIcon.appiconset"
SWIFT_ICON.mkdir(parents=True, exist_ok=True)

RING_COLORS = [
    (244, 211, 94, 255),
    (238, 150, 75, 255),
    (249, 87, 56, 255),
    (196, 69, 105, 255),
    (61, 90, 128, 255),
]


def draw_icon(size: int) -> Image.Image:
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    margin = int(size * 0.04)
    radius = int(size * 0.22)
    draw.rounded_rectangle(
        (margin, margin, size - margin, size - margin),
        radius=radius,
        fill=(59, 36, 22, 255),
    )
    # felt inset
    inset = int(size * 0.12)
    draw.rounded_rectangle(
        (inset, inset, size - inset, size - inset),
        radius=int(size * 0.16),
        fill=(92, 52, 28, 255),
    )
    base_y = int(size * 0.78)
    peg_w = max(2, int(size * 0.035))
    peg_h = int(size * 0.46)
    centers = [int(size * 0.30), int(size * 0.50), int(size * 0.70)]
    for cx in centers:
        draw.rounded_rectangle(
            (cx - peg_w // 2, base_y - peg_h, cx + peg_w // 2, base_y),
            radius=peg_w // 2,
            fill=(212, 175, 103, 255),
        )
    draw.rounded_rectangle(
        (int(size * 0.18), base_y, int(size * 0.82), base_y + int(size * 0.06)),
        radius=int(size * 0.02),
        fill=(138, 90, 48, 255),
    )
    # stacked rings on left peg
    cx = centers[0]
    widths = [0.34, 0.28, 0.22, 0.16, 0.11]
    ring_h = int(size * 0.055)
    for i, (width, color) in enumerate(zip(widths, RING_COLORS)):
        w = int(size * width)
        y = base_y - (i + 1) * (ring_h + int(size * 0.008))
        draw.rounded_rectangle(
            (cx - w // 2, y, cx + w // 2, y + ring_h),
            radius=ring_h // 2,
            fill=color,
        )
    return img


for size, name in (
    (180, PUBLIC / "apple-touch-icon.png"),
    (192, ICONS / "icon-192.png"),
    (512, ICONS / "icon-512.png"),
    (1024, SWIFT_ICON / "AppIcon.png"),
):
    draw_icon(size).save(name, "PNG")
print("icons written")
