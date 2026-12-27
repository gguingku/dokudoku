"""서 있는 동작의 손 떨림 없애기.

원래 그림은 장마다 손 위치가 조금씩 달라서, 눈만 깜빡여도 손이 움찔거려 보였다.
첫 장을 그대로 두고 졸린 눈(3), 감은 눈(4)의 '눈 자리'만 옮겨 담아 나머지 몸은 완전히 같게 만든다.
원본은 git 기록(bf40aaa)에 있다. 사용: python3 tools/cast/steady_idle.py
"""
import subprocess, io
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = 'bf40aaa'
S = 512
# 눈 자리(칸 안 픽셀): 가운데 x, y, 반지름 x, y
EYES = {'acorn_guide': [(208, 257, 31, 31), (301, 257, 31, 31)], 'acorn': [(204, 285, 35, 34), (308, 285, 35, 34)]}


def cell(im, i):
    x, y = (i % 3) * S, i // 3 * S
    return im.crop((x, y, x + S, y + S))


def shift_of(a, b, box):
    """b를 얼마나 옮기면 a의 얼굴과 맞는지(눈 자리는 빼고)."""
    x0, y0, x1, y1 = box
    A = np.array(a.convert('RGB')).astype(float); B = np.array(b.convert('RGB')).astype(float)
    best = None
    for dy in range(-6, 7):
        for dx in range(-6, 7):
            d = np.abs(A[y0:y1, x0:x1] - np.roll(B, (dy, dx), (0, 1))[y0:y1, x0:x1]).mean()
            if best is None or d < best[0]: best = (d, dx, dy)
    return best


for name in EYES:
    p = ROOT / f'www/assets/{name}/idle.webp'
    raw = subprocess.run(['git', 'show', f'{SRC}:www/assets/{name}/idle.webp'], cwd=ROOT, capture_output=True, check=True).stdout
    im = Image.open(io.BytesIO(raw)).convert('RGBA'); out = im.copy()
    a = cell(im, 0); eyes = EYES[name]; print(name)
    # 볼과 입 언저리로 얼굴 위치를 맞춘다
    ex = [e[0] for e in eyes]; ey = eyes[0][1]
    box = (int(ex[0] - 40), int(ey + 34), int(ex[1] + 40), int(ey + 75))
    for i in (3, 4):
        b = cell(im, i); d, dx, dy = shift_of(a, b, box); print(' 장', i, '옮김', dx, dy, '차이', round(d, 2))
        b = b.transform((S, S), Image.AFFINE, (1, 0, -dx, 0, 1, -dy))
        m = Image.new('L', (S, S), 0); g = ImageDraw.Draw(m)
        for x, y, rx, ry in eyes: g.ellipse((x - rx, y - ry, x + rx, y + ry), fill=255)
        m = m.filter(ImageFilter.GaussianBlur(3))
        c = a.copy(); c.paste(b, (0, 0), m); c.putalpha(a.getchannel('A'))
        out.paste(c, ((i % 3) * S, i // 3 * S))
    out.save(p, quality=95, method=6)
    # 확인: 눈 자리 밖은 세 장이 거의 같아야 한다
    chk = np.array(Image.open(p).convert('RGBA')).astype(int); chk[..., :3] = chk[..., :3] * chk[..., 3:] // 255  # 투명한 곳의 색은 세지 않는다
    chk = Image.fromarray(chk.astype(np.uint8)); f0 = np.array(cell(chk, 0)).astype(int)
    for i in (3, 4):
        D = np.abs(np.array(cell(chk, i)).astype(int) - f0).max(2) > 40
        for x, y, rx, ry in eyes: D[y - ry - 8:y + ry + 8, x - rx - 8:x + rx + 8] = False
        print(' 장', i, '눈 밖에서 달라진 점', int(D.sum()))
