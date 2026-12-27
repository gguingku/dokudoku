#!/usr/bin/env python3
"""Generate crisp Android launcher icons from app_icon_512.png."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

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

# 적응형 아이콘(안드로이드 8 이상): 이게 없으면 휴대폰이 아이콘을 흰 바탕 안에 작게 줄여 보여 준다.
# 108dp 판 가운데 72dp가 보이는 부분이라 그림을 그 크기로 놓고, 바깥은 같은 그림을 흐리게 넓혀 채운다.
density = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
for name, k in density.items():
    full, view = round(108 * k), round(72 * k)
    out_dir = res / f"mipmap-{name}"
    bg = square.convert("RGB").resize((full, full), Image.Resampling.LANCZOS).filter(ImageFilter.GaussianBlur(6 * k))
    bg.save(out_dir / "ic_launcher_background.png", "PNG")
    fg = Image.new("RGBA", (full, full), (0, 0, 0, 0))
    off = (full - view) // 2
    fg.paste(square.resize((view, view), Image.Resampling.LANCZOS), (off, off))
    fg.save(out_dir / "ic_launcher_foreground.png", "PNG")

xml = """<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
"""
any_dir = res / "mipmap-anydpi-v26"
any_dir.mkdir(parents=True, exist_ok=True)
for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
    (any_dir / name).write_text(xml, encoding="utf-8")

print("Generated DokuDoku Android launcher icons from app_icon_512.png")
