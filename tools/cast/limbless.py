"""팔다리 없는 도토리 만들기.
제이스가 만든 36장 그림에서 모자와 몸, 표정만 가져와 다시 맞춘다. 새로 그려 넣는 것은 없다.
  python3 limbless.py <프레임 폴더> fit.npy <낼 폴더>
원래 그림(팔다리 있음)은 www/assets/acorn_guide/ 에 있고 안내역이 쓴다."""
import cv2, numpy as np, sys, os
SRC, FIT, OUT = sys.argv[1:4]
fit = np.load(FIT, allow_pickle=True).item()
tpl = np.load(os.path.join(os.path.dirname(FIT), 'tpl.npz')); body, cap = tpl['body'], tpl['cap']
def load(n): return cv2.imdecode(np.fromfile(f'{SRC}/acorn_{n}.png', np.uint8), -1).astype(np.float32)
def flat(a, bg=(150, 195, 230)): k = a[..., 3:]/255; return a[..., :3]*k + np.array(bg, np.float32)*(1-k)
yy, xx = np.mgrid[0:512, 0:512].astype(np.float32)
def ell(cx, cy, rx, ry): return ((xx-cx)/rx)**2 + ((yy-cy)/ry)**2 <= 1

# 1) 깨끗한 몸: 팔다리가 붙었던 자리를 옆의 나뭇결 색으로 메운다
T = load('idle_1'); rgb = flat(T); sil = np.maximum(body, cap)
r, g = T[..., 2], T[..., 1]
inb = (body > 0) & (yy > 232)
edge = cv2.erode(body, np.ones((3, 3)), iterations=9) < 128
hole = inb & edge & ((yy > 236) | (T[..., 3] < 250))
def fill(img, m, grain=1.6):
    ok = ((body > 200) & ~m & (T[..., 3] > 250) & (yy > 230)).astype(np.float32); out = np.zeros_like(img); w = np.zeros((512, 512), np.float32)
    for s in (5, 10, 22, 50):                      # 가까운 색부터 차례로 메운다
        b = cv2.GaussianBlur(ok, (0, 0), s); c = cv2.GaussianBlur(img*ok[..., None], (0, 0), s)/np.maximum(b, 1e-4)[..., None]
        k = (1-w)*np.clip(b*4, 0, 1); out += c*k[..., None]; w += k
    out /= np.maximum(w, 1e-3)[..., None]
    a = cv2.GaussianBlur(cv2.dilate(m.astype(np.float32), np.ones((5, 5))), (0, 0), 2.5)[..., None]
    n = cv2.GaussianBlur(np.random.default_rng(3).normal(0, 1, (512, 512)).astype(np.float32), (0, 0), sigmaX=1.2, sigmaY=9); n *= grain/n.std()
    return img*(1-a) + (out+n[..., None])*a
clean = fill(rgb, hole)
feat = ell(206, 254, 24, 32) | ell(299, 254, 24, 32) | ell(253, 293, 36, 16) | ell(203, 215, 30, 16) | ell(303, 215, 30, 16)
base = fill(clean, feat & (yy > 200))
def rim(b):                                       # 둥근 몸이 끝에서 살짝 어두워지는 느낌은 원본 옆선에서 잰 만큼만
    d = cv2.distanceTransform((sil > 128).astype(np.uint8), cv2.DIST_L2, 5); k = np.where((yy > 200), np.clip(1-d/16, 0, 1)**2*.2*np.clip((yy-225)/50, 0, 1), 0)[..., None]
    return b*(1-k*np.array([1.25, 1, .8], np.float32))
base = rim(base)

r0 = T[..., 2]; lite = cv2.morphologyEx(((T[..., 1]/np.maximum(r0, 1) > .74) & (r0 > 185)).astype(np.uint8), cv2.MORPH_CLOSE, np.ones((45, 45)))
lite = (cv2.erode(lite, np.ones((3, 3))) > 0) & (yy > 196)     # 모자 밑 밝은 몸
HAND = {'startled_2': 299, 'dance_3': 330, 'hop_6': 330}       # 이 아래는 손이 가려서 쓰지 않는다

# 2) 표정: (왼눈, 오른눈) 위치. 비어 있으면 모자를 맞춘 값으로 옮긴다
EYES = {'hop_1': (206, 264, 296, 264), 'hop_2': (210, 302, 298, 302), 'hop_3': (210, 206, 298, 206), 'hop_4': (206, 212, 294, 212), 'hop_5': (210, 246, 298, 246), 'hop_6': (210, 210, 296, 210),
        'startled_3': (206, 228, 290, 234), 'dance_1': (208, 228, 292, 228), 'dance_2': (188, 244, 270, 216), 'dance_3': (208, 244, 296, 244), 'dance_4': (204, 228, 292, 228), 'dance_5': (222, 216, 306, 238), 'dance_6': (196, 228, 284, 216)}
SULK = {'sulk_3': (208, 232, 5), 'sulk_4': (189, 240, 11), 'sulk_5': (183, 240, 11), 'sulk_6': (187, 236, 11)}
DY = {'dance_3': 9, 'dance_4': 11, 'hop_4': 6, 'sulk_3': 9, 'sulk_4': 13, 'sulk_5': 13, 'sulk_6': 13}   # 눈썹이 모자에 가리지 않게 표정을 조금 내린다
def back(n):
    if n in EYES:
        x0, y0, x1, y1 = EYES[n]; mx, my, th = (x0+x1)/2, (y0+y1)/2, np.arctan2(y1-y0, x1-x0); tx = 252.5
    elif n in SULK:
        mx, my, d = SULK[n]; th = np.radians(d); tx = 226
    else: return cv2.invertAffineTransform(fit[n][1]), 252.5
    c, s = np.cos(-th), np.sin(-th); return np.array([[c, -s, tx-c*mx+s*my], [s, c, 254+DY.get(n, 0)-s*mx-c*my]]), tx
def face(n, mouth=None):
    A, tx = back(n); src = cv2.warpAffine(flat(load(n)), A.astype(np.float32), (512, 512), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    if mouth:
        s2 = cv2.warpAffine(flat(load(mouth)), back(mouth)[0].astype(np.float32), (512, 512), flags=cv2.INTER_CUBIC); k = np.clip((yy-281)/6, 0, 1)[..., None]; src = src*(1-k)+s2*k
    turn = n in SULK
    m = ell(tx, 250, 84 if not turn else 66, 34) | ell(tx-(14 if turn else 0), 292+DY.get(n, 0), 40, 36)
    for bx in (-52, 52): m |= ell(tx+bx*(.8 if turn else 1), 220, 34, 24)
    for ex in (-45, 45): m |= ell(tx+ex*(.75 if turn else 1), 258+DY.get(n, 0), 34, 40)
    if n.startswith('cry'): m |= ell(tx, 276, 78, 24)
    if turn: m &= (xx > 172) & ((xx > 186) | (yy > 222))   # 돌아앉은 얼굴의 옆선은 쓰지 않는다
    m &= yy > (215-np.clip(xx-222, 0, 60)*.14 if turn else 207 if n in DY else 0)     # 원래 모자 끝이 따라오지 않게
    m &= lite; m = cv2.erode(m.astype(np.uint8), np.ones((3, 3)), iterations=2)
    if n in HAND and not mouth: m[(yy > HAND[n])] = 0
    # 몸 색의 느린 변화만 맞추고(표정 제외) 표정은 원본 픽셀을 그대로 쓴다
    ok = (lite & (body > 200) & (src[..., 2] > 200) & (src[..., 1]/np.maximum(src[..., 2], 1) > .72) & (cv2.dilate((src[..., 2] < 185).astype(np.uint8), np.ones((13, 13))) == 0)).astype(np.float32)
    lo = lambda v: cv2.GaussianBlur(v*ok[..., None], (0, 0), 16)/np.maximum(cv2.GaussianBlur(ok, (0, 0), 16), 1e-3)[..., None]
    src = np.clip(src + np.clip(lo(base)-lo(src), -30, 30), 0, 255)
    k = cv2.GaussianBlur(cv2.erode(m, np.ones((5, 5))).astype(np.float32), (0, 0), 3)[..., None]
    return base*(1-k)+src*k

# 3) 자세: (기울기, 세로 비율). 끝점은 늘 같은 자리에 선다
POSE = dict(idle=[(0, 1), (0, 1.005), (0, 1.01), (0, 1.005), (0, 1), (0, .995)], hop=[(0, .985), (0, .955), (-3, 1.02), (4, 1.02), (0, .975), (0, 1)],
            startled=[(0, 1), (0, .97), (6, 1.02), (0, 1.015), (-3, 1), (3, 1)], sulk=[(0, 1), (0, .985), (4, 1), (9, 1), (11, 1), (9, 1)],
            cry=[(0, 1), (0, .985), (-3, .98), (4, .985), (-4, .98), (0, .985)], dance=[(0, 1.015), (-13, 1), (0, .975), (0, 1.02), (13, 1), (-8, 1)])
SWAP = {'cry_5': ('cry_4', None), 'startled_2': ('startled_2', 'startled_1')}
FOOT, TIP = 452, (254.5, 402.5); K = 1.13
al = (sil.astype(np.float32)/255); os.makedirs(OUT, exist_ok=True); prev = []
for name, ps in POSE.items():
    row = []
    for i, (ang, sy) in enumerate(ps, 1):
        n = f'{name}_{i}'; f, mo = SWAP.get(n, (n, None)); im = face(f, mo)
        t = np.radians(ang); S = np.array([[K*(1+(1-sy)*.6), 0], [0, K*sy]]); R = np.array([[np.cos(t), -np.sin(t)], [np.sin(t), np.cos(t)]])@S
        M = np.c_[R, np.array([256, FOOT-3]) - R@np.array(TIP)].astype(np.float32)
        a = np.clip(cv2.warpAffine(al, M, (512, 512), flags=cv2.INTER_CUBIC), 0, 1)
        # 투명한 가장자리에 배경색이 묻지 않게 색을 먼저 바깥으로 번지게 한다
        w = (cv2.erode(sil, np.ones((3, 3))) > 250).astype(np.float32); bl = cv2.GaussianBlur(im*w[..., None], (0, 0), 3)/np.maximum(cv2.GaussianBlur(w, (0, 0), 3), 1e-3)[..., None]
        c = cv2.warpAffine(np.where(w[..., None] > 0, im, bl).astype(np.float32), M, (512, 512), flags=cv2.INTER_CUBIC)
        o = np.dstack([np.clip(c, 0, 255), a*255]).astype(np.uint8); cv2.imencode('.png', o)[1].tofile(f'{OUT}/acorn_{n}.png'); row.append(o)
    prev.append(np.hstack(row))
    sheet = np.vstack([np.hstack(row[:3]), np.hstack(row[3:])]); cv2.imencode('.webp', sheet, [cv2.IMWRITE_WEBP_QUALITY, 90])[1].tofile(f'{OUT}/{name}.webp')
p = np.vstack(prev).astype(np.float32); cv2.imwrite(f'{OUT}/_all.png', cv2.resize(flat(p, (215, 215, 215)).astype(np.uint8), (1536, 1536), interpolation=cv2.INTER_AREA))
