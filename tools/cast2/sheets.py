"""새 도토리를 게임 그림판(가로3×세로2, 한 칸 512)에 담는다. python3 sheets.py <자른 폴더> <팔다리 없는 폴더> <www/assets>"""
import sys, numpy as np, cv2
from PIL import Image
C, L, A = sys.argv[1:4]
F = {k: Image.open(f'{C}/{k}.png').convert('RGBA') for k in ('smile', 'happy', 'plead', 'laugh', 'shut', 'wow', 'sulk', 'cry', 'yawn', 'proud')}
# 깜빡일 때 몸이 움찔하지 않게, 감은 눈만 옮긴다. 하품도 심드렁한 눈 대신 감은 눈을 쓴다
def shut(base, eyes, r):
    b = np.asarray(base).astype(np.float32); s = np.asarray(F0['shut']).astype(np.float32); yy, xx = np.mgrid[0:627, 0:627]
    m = np.zeros((627, 627), np.uint8)
    for x, y in eyes: m[((xx-x)/r)**2+((yy-y)/r)**2 <= 1] = 255
    rgb = cv2.inpaint(b[..., :3].astype(np.uint8), m, 9, cv2.INPAINT_TELEA).astype(np.float32); rgb = np.where(m[..., None] > 0, cv2.GaussianBlur(rgb, (0, 0), 6), rgb)
    for (x, y), sx in zip(eyes, (231, 390)):
        p = s[350:398, sx-44:sx+44, :3]; k = np.clip((205-p[..., 0])/110, 0, 1)[..., None]
        rgb[y-24:y+24, x-44:x+44] = rgb[y-24:y+24, x-44:x+44]*(1-k) + np.array([44, 28, 24], np.float32)*k
    return Image.fromarray(np.dstack([rgb, b[..., 3]]).clip(0, 255).astype(np.uint8))
F0 = dict(F); F['shut'] = shut(F0['smile'], ((226, 378), (391, 378)), 42); F['yawn'] = shut(F0['yawn'], ((235, 377), (392, 377)), 48)
def cell(im, h, foot):
    x0, y0, x1, y1 = F['smile'].getbbox() if im.size == (627, 627) else im.getbbox(); k = h/(im.getbbox()[3]-y0)
    r = im.resize((round(627*k),)*2, Image.LANCZOS); c = Image.new('RGBA', (512, 512)); c.paste(r, (round(256-307*k), round(foot-im.getbbox()[3]*k)), r); return c
MAP = {
 'idle': 'smile smile smile shut shut yawn', 'hop': 'smile smile happy happy smile happy', 'startled': 'wow sulk wow wow plead plead',
 'sulk': 'sulk sulk sulk sulk sulk sulk', 'cry': 'cry cry cry cry cry cry', 'dance': 'proud laugh happy laugh laugh proud'}
N = Image.open(f'{L}/smile.png').convert('RGBA'); piece = cell(N, 405, 447)
for n, v in MAP.items():
    for d, cs in (('acorn_guide', [cell(F[k], 434, 477) for k in v.split()]), ('acorn', [piece]*6)):
        W = Image.new('RGBA', (1536, 1024)); [W.paste(c, (i % 3*512, i//3*512)) for i, c in enumerate(cs)]; W.save(f'{A}/{d}/{n}.webp', quality=88, method=6)
t = N.crop(N.getbbox()); t.thumbnail((240, 240), Image.LANCZOS); T = Image.new('RGBA', (256, 256)); T.paste(t, ((256-t.width)//2, (256-t.height)//2)); T.save(f'{A}/acorn_token.png', optimize=True)
