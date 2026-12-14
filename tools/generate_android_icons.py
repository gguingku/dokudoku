#!/usr/bin/env python3
"""Generate crisp Android launcher icons from app_icon_512.png."""
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parent.parent
src = root / "app_icon_512.png"
res = root / "android/app/src/main/res"

sizes = {
    "mipmap-mdpi": 48,
    "mipmap-hdpi": 72,
    "mipmap-xhdpi": 96,
    "mipmap-xxhdpi": 144,
    "mipmap-xxxhdpi": 192,
}

img = Image.open(src).convert("RGBA")
w, h = img.size
side = min(w, h)
left = (w - side) // 2
top = (h - side) // 2
square = img.crop((left, top, left + side, top + side))

for folder, px in sizes.items():
    out_dir = res / folder
    out_dir.mkdir(parents=True, exist_ok=True)
    resized = square.resize((px, px), Image.Resampling.LANCZOS)
    resized.save(out_dir / "ic_launcher.png", "PNG")

    mask = Image.new("L", (px, px), 0)
    draw = ImageDraw.Draw(mask)
    draw.ellipse((0, 0, px - 1, px - 1), fill=255)
    rounded = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    rounded.paste(resized, (0, 0), mask)
    rounded.save(out_dir / "ic_launcher_round.png", "PNG")

print("Generated DokuDoku Android launcher icons from app_icon_512.png")
