"""새 도토리로 앱 아이콘과 메뉴용 작은 그림 만들기: python3 icon.py <limbless.py가 낸 폴더> <저장소 폴더>"""
import sys, numpy as np
from PIL import Image, ImageFilter
SRC, ROOT = sys.argv[1:3]
def acorn(n): i = Image.open(f'{SRC}/acorn_{n}.png'); return i.crop(i.getbbox())
# 메뉴용 그림 (256칸, 투명)
a = acorn('idle_1'); h = 238; a = a.resize((round(a.width*h/a.height), h), Image.LANCZOS)
t = Image.new('RGBA', (256, 256)); t.paste(a, ((256-a.width)//2, 9)); t.save(f'{ROOT}/www/assets/acorn_token.png')
# 아이콘: 예전 아이콘의 나무 타일 판에서 옛 도토리 자리를 같은 타일의 나뭇결로 메우고 새 도토리를 얹는다
b = np.array(Image.open(f'{ROOT}/old_art/app_icon_512.png').convert('RGB')).astype(np.float32); o = b.copy()
def mirror(x0, x1, y0, y1, ax=None, ay=None):
    m = np.zeros((512, 512), np.float32); m[y0:y1, x0:x1] = 1
    m = np.array(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)), np.float32)[..., None]/255
    yy, xx = np.mgrid[0:512, 0:512]
    if ax is not None: xx = np.where(np.abs(xx-(x0+x1)/2) < (x1-x0), 2*ax-xx, xx)
    if ay is not None: yy = np.where(np.abs(yy-(y0+y1)/2) < (y1-y0), 2*ay-yy, yy)
    o[:] = o*(1-m) + o[np.clip(yy, 0, 511), np.clip(xx, 0, 511)]*m
mirror(60, 175, 172, 236, ay=168)      # 왼손
mirror(94, 165, 226, 306, ax=92)       # 왼팔
mirror(236, 256, 66, 125, ax=234); mirror(259, 296, 66, 125, ax=298)   # 꼭지
mirror(156, 238, 384, 505, ax=154)     # 왼다리와 발
mirror(277, 356, 384, 505, ax=358)     # 오른다리와 발
mirror(300, 390, 286, 396, ax=392)     # 별과 오른손
strip = Image.fromarray(np.clip(o[486:512, 60:136], 0, 255).astype(np.uint8)).resize((250, 26), Image.BICUBIC)   # 발 그림자가 남은 아래 틀
k = np.clip(np.minimum(np.arange(250), 249-np.arange(250))/20, 0, 1)[None, :, None]; o[486:512, 130:380] = o[486:512, 130:380]*(1-k)+np.array(strip, np.float32)*k
img = Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).convert('RGBA')
H = 414; A = acorn('dance_4'); A = A.resize((round(A.width*H/A.height), H), Image.LANCZOS)
x, y = 256-A.width//2, 44
sh = Image.new('RGBA', (512, 512)); d = Image.new('RGBA', A.size, (74, 42, 18, 255)); d.putalpha(A.getchannel('A').point(lambda v: int(v*.5)))
sh.alpha_composite(d, (x+7, y+14)); img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(11))); img.alpha_composite(A, (x, y))
img.convert('RGB').save(f'{ROOT}/app_icon_512.png')
