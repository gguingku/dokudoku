"""새 표정 6가지(파란 배경, 가로3×세로2)를 기본 도토리와 같은 크기·자리로 자른다. python3 faces.py <그림> <낼 폴더>"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage as N
a = np.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); O = sys.argv[2]
ex = a[..., 2] - np.maximum(a[..., 0], a[..., 1]); al = np.clip(1 - ex/225, 0, 1)
al[N.binary_erosion(al > .6, iterations=2)] = 1
lab, m = N.label(al > .3); sz = N.sum(np.ones_like(al), lab, range(1, m+1)); big = 1+np.nonzero(sz > 20000)[0]; print(a.shape, len(big))
core = N.binary_erosion(al > .98, iterations=2); i = N.distance_transform_edt(~core, return_distances=False, return_indices=True); rgb = a[i[0], i[1]]
al = np.clip((al-.06)/.9, 0, 1)
C = sorted([(N.center_of_mass(lab == b), b) for b in big], key=lambda q: (q[0][0] > a.shape[0]/2, q[0][1]))
for (_, b), n in zip(C, ['shut', 'wow', 'sulk', 'cry', 'yawn', 'proud']):
    k = al*N.binary_dilation(lab == b, iterations=3); im = Image.fromarray(np.dstack([rgb, k*255]).astype('uint8')); im = im.crop(im.getbbox())
    cap = np.asarray(im)[..., 3] > 128; h = im.height  # 모자 너비로 크기를 맞춘다
    ys = range(int(h*.12), int(h*.45)); w = max(np.nonzero(cap[y])[0].max()-np.nonzero(cap[y])[0].min() for y in ys)
    rowy = max(ys, key=lambda y: np.nonzero(cap[y])[0].max()-np.nonzero(cap[y])[0].min()); cx = (np.nonzero(cap[rowy])[0].max()+np.nonzero(cap[rowy])[0].min())/2
    print(n, im.size, w, round(cx)); s = 483/h
    im = im.resize((round(im.width*s), 483), Image.LANCZOS); c = Image.new('RGBA', (627, 627)); c.paste(im, (round(311-cx*s), 84), im); 
    B = np.asarray(Image.open(f'{O}/smile.png')).astype(float)[285:325, 250:370, :3].mean((0, 1)); q = np.asarray(c).astype(float); q[..., :3] *= B/q[285:325, 250:370, :3].mean((0, 1))  # 살빛을 기본 얼굴에 맞춘다
    print((B/np.asarray(c)[285:325, 250:370, :3].mean((0, 1))).round(3)); Image.fromarray(q.clip(0, 255).astype('uint8')).save(f'{O}/{n}.png')
