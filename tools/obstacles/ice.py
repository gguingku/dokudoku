# 얼음 2단계 (멀쩡함 / 금 감). 반투명이라 아래 칸 색이 비친다. 사용: python ice.py 출력폴더
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as N
from scipy.spatial import cKDTree
S = 512; out = sys.argv[1]; rng = np.random.default_rng(11)
Y, X = np.mgrid[0:S, 0:S].astype(float)
def rbox(m, r):
    c = S / 2; h = c - m - r; dx = np.maximum(abs(X - c + .5) - h, 0); dy = np.maximum(abs(Y - c + .5) - h, 0); return np.hypot(dx, dy) - r
wob = N.gaussian_filter(rng.standard_normal((S, S)), 16) * 16 * 4.2
d = rbox(16, 74) + wob
mask = np.clip(.5 - d, 0, 1); inn = -d
H = np.clip(inn / 46, 0, 1); H = 1 - (1 - H) ** 2.6
pts = rng.uniform(-40, S + 40, (26, 2)); dd, ii = cKDTree(pts).query(np.stack([X.ravel(), Y.ravel()], 1), k=2)
tilt = rng.uniform(-1, 1, (26, 2)); f = tilt[ii[:, 0]].reshape(S, S, 2); edge = (dd[:, 1] - dd[:, 0]).reshape(S, S)
gy, gx = np.gradient(N.gaussian_filter(H, 3) * 46)
nx = -gx + f[..., 0] * .10; ny = -gy + f[..., 1] * .10; nz = np.ones_like(nx); L = np.sqrt(nx**2 + ny**2 + 1)
lit = (-.55 * nx - .68 * ny + .5 * nz) / L
frost = N.gaussian_filter(rng.standard_normal((S, S)), 5) * 5 * 1.6 + N.gaussian_filter(rng.standard_normal((S, S)), 26) * 26 * 1.4
t = np.clip(.5 + .95 * (lit - .52) + .05 * frost, 0, 1)[..., None]
col = np.array([96, 178, 232.]) * (1 - t) + np.array([228, 247, 255.]) * t
al = .46 + .46 * (1 - H) ** .8 + .05 * frost + .10 * np.clip(lit - .5, 0, 1)
fac = np.exp(-(edge / 2.2)**2) * .5; col += fac[..., None] * 60; al += fac * .42
gl = np.exp(-(((X - 150) * .75 + (Y - 128) * .75) / 30)**2) * np.exp(-(((X - 150) - (Y - 128)) / 120)**2) * .85
gl += np.exp(-(((X - 205) * .75 + (Y - 178) * .75) / 9)**2) * np.exp(-(((X - 205) - (Y - 178)) / 130)**2) * .6
col = col * (1 - gl[..., None]) + 255 * gl[..., None]; al = al + gl * .4
# 테두리와 모서리에 두껍게 낀 하얀 성에: 파란 칸 위에서도 얼음으로 읽히고, 가운데로는 칸 색이 비친다
cor = np.clip((np.abs(X - S / 2) + np.abs(Y - S / 2)) / S - .56, 0, 1) * 3.2
fr = np.clip(np.exp(-np.clip(inn - 10, 0, None) / (17 + 7 * frost)) * 1.05 + cor * (.75 + .3 * frost), 0, .97)
fr *= .86 + .14 * np.clip(lit * 1.4, 0, 1)
col = col * (1 - fr[..., None]) + np.array([246, 252, 255.]) * fr[..., None]; al = np.maximum(al, fr)
rim = np.exp(-((inn - 4) / 5)**2) * .8; col = col * (1 - rim[..., None]) + np.array([104, 176, 224.]) * rim[..., None]; al = np.maximum(al, rim)
def save(col, al, name):
    a = np.dstack([np.clip(col, 0, 255), np.clip(al, 0, 1) * 255 * mask]).round().astype(np.uint8)
    Image.fromarray(a, 'RGBA').resize((256, 256), Image.LANCZOS).save(f'{out}/{name}.webp', quality=92)
save(col, al, 'ice1')
# 금: 때린 자리에서 뻗는 갈라진 선
from PIL import ImageDraw
im = Image.new('L', (S * 2, S * 2)); dr = ImageDraw.Draw(im)
def crack(x, y, a, ln, w):
    while ln > 0:
        st = rng.uniform(26, 58); nx_, ny_ = x + np.cos(a) * st, y + np.sin(a) * st
        dr.line([(x * 2, y * 2), (nx_ * 2, ny_ * 2)], fill=255, width=max(2, int(w * 2))); x, y = nx_, ny_; a += rng.uniform(-.55, .55); ln -= st; w *= .84
        if rng.random() < .42 and w > 2.2: crack(x, y, a + rng.choice([-1, 1]) * rng.uniform(.6, 1.1), ln * .5, w * .7)
for k in range(7): crack(268, 250, k * 2 * np.pi / 7 + rng.uniform(-.25, .25), rng.uniform(190, 270), 10)
c = np.asarray(im.resize((S, S), Image.LANCZOS)).astype(float) / 255; hi = np.roll(c, (4, 4), (0, 1))
b = np.exp(-(np.hypot(X - 268, Y - 250) / 46)**2) * .75
col2 = col * (1 - .85 * hi[..., None]) + 255 * .85 * hi[..., None]; col2 = col2 * (1 - b[..., None]) + 252 * b[..., None]
col2 = col2 * (1 - .8 * c[..., None]) + np.array([48, 104, 150.]) * .8 * c[..., None]
save(col2, np.maximum(al * .9, np.maximum(.9 * hi, .92 * c)) + b * .3, 'ice2')
