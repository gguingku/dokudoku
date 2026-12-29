"""장애물 9가지 그림(파란 배경, 3×3)을 잘라 게임 크기(256)로 담는다. python3 foes.py <그림> <www/assets/obs>"""
import sys, numpy as np
from PIL import Image, ImageOps
from scipy import ndimage as N
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); O = sys.argv[2]
ex = a[..., 2] - np.maximum(a[..., 0], a[..., 1]); al = np.clip(1 - ex/225, 0, 1)
al[N.binary_erosion(al > .6, iterations=2)] = 1
lab, m = N.label(al > .3); sz = N.sum(np.ones_like(al), lab, range(1, m+1)); al *= N.binary_dilation(np.isin(lab, 1+np.nonzero(sz > 400)[0]), iterations=3)
core = N.binary_erosion(al > .98, iterations=2); i = N.distance_transform_edt(~core, return_distances=False, return_indices=True)
al = np.clip((al-.06)/.9, 0, 1); im = Image.fromarray(np.dstack([a[i[0], i[1]], al*255]).astype('uint8'))
names = ['raccoon', 'squirrel', 'mushroom', 'bee', 'seedling', 'rock1', 'paw', 'shield', 'book']; Y = [0, 425, 820, 1254]
def put(p, n, box=232):
    k = box/max(p.size); p = p.resize((round(p.width*k), round(p.height*k)), Image.LANCZOS); c = Image.new('RGBA', (256, 256))
    y = 244 - p.height if n in ('raccoon', 'squirrel', 'mushroom', 'rock1', 'rock2', 'rock3') else (256-p.height)//2  # 서 있는 것은 발을 바닥에
    c.paste(p, ((256-p.width)//2, y)); c.save(f'{O}/{n}.webp', quality=90, method=6)
for j, n in enumerate(names):
    p = im.crop((j % 3*418, Y[j//3], (j % 3+1)*418, Y[j//3+1])); p = p.crop(p.getbbox()); put(p, n)
    if n == 'rock1': put(ImageOps.mirror(p), 'rock2'); put(p, 'rock3', 214)
