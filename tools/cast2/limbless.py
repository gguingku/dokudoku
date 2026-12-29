"""새 도토리(2026-12-29 제이스 선택)에서 팔다리를 뺀 판 위의 말 만들기. 새로 그리는 것은 없고 옆 색으로 메우기만 한다.
  python3 limbless.py <배경 지운 표정 폴더> <낼 폴더>"""
import sys, os, numpy as np, cv2
S, O = sys.argv[1:3]; os.makedirs(O, exist_ok=True)
yy, xx = np.mgrid[0:627, 0:627].astype(np.float32)
CX, CY = 307., 430.
def go(k):
    a = cv2.imdecode(np.fromfile(f'{S}/{k}.png', np.uint8), -1).astype(np.float32)
    al = a[..., 3] / 255; rgb = a[..., :3].copy()
    ang = np.radians(np.arange(0, 360, 1.)); R = np.zeros(360)
    for i, t in enumerate(ang):
        r = np.arange(60, 330); x = np.clip(CX + r*np.cos(t), 0, 626).astype(int); y = np.clip(CY + r*np.sin(t), 0, 626).astype(int)
        R[i] = r[np.nonzero(al[y, x] > .5)[0].max()]
    deg = np.arange(360)
    bad = ((deg >= 38) & (deg <= 72)) | ((deg >= 108) & (deg <= 142))           # 발
    if k != 'plead':
        lo, hi = (-30, 26) if k == 'laugh' else (-16, 24)
        d = (deg + 180) % 360 - 180; bad |= (d >= lo) & (d <= hi)               # 오른팔
        d2 = (180 - deg + 180) % 360 - 180; bad |= (d2 >= lo) & (d2 <= hi)      # 왼팔
    ok = ~bad; dd = np.concatenate([deg[ok]-360, deg[ok], deg[ok]+360]); rr = np.tile(R[ok], 3)
    from scipy.interpolate import PchipInterpolator
    R2 = np.where(ok, R, PchipInterpolator(dd, rr)(deg))
    k5 = np.ones(9)/9; R3 = np.convolve(np.tile(R2, 3), k5, 'same')[360:720]; R2 = np.where(ok & (np.convolve(np.tile(bad, 3).astype(float), k5, 'same')[360:720] == 0), R2, R3)
    th = (np.degrees(np.arctan2(yy-CY, xx-CX)) % 360); rad = np.hypot(xx-CX, yy-CY)
    lim = np.interp(th, np.arange(361), np.append(R2, R2[0]))
    inside = np.clip(lim - rad + .5, 0, 1)
    low = yy > (400 if k == 'laugh' else 330)
    na = np.where(low | (np.interp(th, np.arange(361), np.append(bad, bad[0]).astype(float)) > 0), np.minimum(np.maximum(al, inside), inside), al)
    # 메울 자리: 팔이 몸 위로 들어온 곳과 발이 닿은 아래쪽
    hole = np.zeros((627, 627), bool)
    if k in ('smile', 'happy'):
        for cx in (100, 512): hole |= ((xx-cx)/46)**2 + ((yy-(436 if k == 'smile' else 443))/48)**2 <= 1
    for cx in (222, 394): hole |= ((xx-cx)/56)**2 + ((yy-553)/36)**2 <= 1          # 발이 몸에 닿은 자리
    hole |= al < .99
    hole &= yy > 300
    good = ((~hole) & (al > .99) & (yy > 330)).astype(np.float32)
    # 얼굴 색은 메우는 데 쓰지 않는다
    lab = rgb.max(2) - rgb.min(2); base = cv2.GaussianBlur(rgb, (0, 0), 1)
    skin = (base[..., 2] > 235) & (base[..., 1] > 190) & (base[..., 0] > 110) & (base[..., 2]-base[..., 1] < 48)
    good *= cv2.erode(skin.astype(np.uint8), np.ones((7, 7)))
    out = np.zeros_like(rgb); w = np.zeros((627, 627), np.float32)
    for s in (5, 10, 20, 45):
        b = cv2.GaussianBlur(good, (0, 0), s); c = cv2.GaussianBlur(rgb*good[..., None], (0, 0), s)/np.maximum(b, 1e-4)[..., None]
        q = (1-w)*np.clip(b*4, 0, 1); out += c*q[..., None]; w += q
    out /= np.maximum(w, 1e-3)[..., None]
    m = cv2.GaussianBlur(cv2.dilate(hole.astype(np.float32), np.ones((5, 5))), (0, 0), 3)[..., None]; m = np.where((yy > 315)[..., None], m, 0)
    rgb = rgb*(1-m) + out*m
    res = np.dstack([rgb, na*255]).clip(0, 255).astype(np.uint8); cv2.imencode('.png', res)[1].tofile(f'{O}/{k}.png')
go('smile')  # 판 위의 말은 기본 얼굴 하나만 쓴다
