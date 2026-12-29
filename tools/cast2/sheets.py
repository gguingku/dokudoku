"""새 도토리를 게임 그림판(가로3×세로2, 한 칸 512)에 담는다. python3 sheets.py <자른 폴더> <팔다리 없는 폴더> <www/assets>
아직 없는 표정(놀람·삐침·울음·하품)은 '부탁' 얼굴로 대신한다. 새 표정이 오면 MAP만 바꾼다."""
import sys, numpy as np, cv2
from PIL import Image
C, L, A = sys.argv[1:4]
F = {k: Image.open(f'{C}/{k}.png').convert('RGBA') for k in ('smile', 'happy', 'plead', 'laugh')}
# 눈 감기: 웃는 얼굴의 감은 눈을 기본 얼굴에 옮긴다
def shut(base):
    b = np.asarray(base).astype(np.float32); s = np.asarray(F['laugh']).astype(np.float32); yy, xx = np.mgrid[0:627, 0:627]
    m = np.zeros((627, 627), np.uint8)
    for x, y in ((226, 378), (391, 378)): m[((xx-x)/42)**2+((yy-y)/42)**2 <= 1] = 255
    rgb = cv2.inpaint(b[..., :3].astype(np.uint8), m, 9, cv2.INPAINT_TELEA).astype(np.float32); rgb = np.where(m[..., None] > 0, cv2.GaussianBlur(rgb, (0, 0), 6), rgb)
    for (x0, x1), dx in (((176, 264), 226-220), ((348, 436), 391-391)):
        p = s[318:366, x0:x1, :3]; k = np.clip((205-p[..., 0])/110, 0, 1)[..., None]; Y, X = 356, x0+dx
        rgb[Y:Y+48, X:X+88] = rgb[Y:Y+48, X:X+88]*(1-k) + np.array([44, 28, 24], np.float32)*k
    return Image.fromarray(np.dstack([rgb, b[..., 3]]).clip(0, 255).astype(np.uint8))
F['shut'] = shut(F['smile'])
def cell(im, h, foot):
    x0, y0, x1, y1 = F['smile'].getbbox() if im.size == (627, 627) else im.getbbox(); k = h/(im.getbbox()[3]-y0)
    r = im.resize((round(627*k),)*2, Image.LANCZOS); c = Image.new('RGBA', (512, 512)); c.paste(r, (round(256-307*k), round(foot-im.getbbox()[3]*k)), r); return c
MAP = {
 'idle': 'smile smile smile shut shut smile', 'hop': 'happy smile happy happy smile happy', 'startled': 'plead plead plead plead plead plead',
 'sulk': 'plead plead plead plead plead plead', 'cry': 'plead plead plead plead plead plead', 'dance': 'laugh laugh happy laugh laugh laugh'}
N = Image.open(f'{L}/smile.png').convert('RGBA'); piece = cell(N, 405, 447)
for n, v in MAP.items():
    for d, cs in (('acorn_guide', [cell(F[k], 434, 477) for k in v.split()]), ('acorn', [piece]*6)):
        W = Image.new('RGBA', (1536, 1024)); [W.paste(c, (i % 3*512, i//3*512)) for i, c in enumerate(cs)]; W.save(f'{A}/{d}/{n}.webp', quality=88, method=6)
t = N.crop(N.getbbox()); t.thumbnail((240, 240), Image.LANCZOS); T = Image.new('RGBA', (256, 256)); T.paste(t, ((256-t.width)//2, (256-t.height)//2)); T.save(f'{A}/acorn_token.png', optimize=True)
