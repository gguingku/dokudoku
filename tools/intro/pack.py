"""인트로 그림과 로고 영상을 게임 크기로 줄여 담는다.
python3 pack.py <글자 렌더 폴더> <PLAYZIP 로고 영상> <www/assets/intro>
배경은 승리 영상 '숲속 축제' 원본의 첫 장면(아래 160px은 쓰지 않음)."""
import sys, subprocess as sp, glob, os, tempfile
from PIL import Image, ImageDraw, ImageFilter
R, LOGO, O = sys.argv[1:4]; os.makedirs(O, exist_ok=True)
FILM = '/mnt/project-files/도쿠도쿠_새그림/승리_축제_원본.mp4'
t = tempfile.mkdtemp(); sp.run(['ffmpeg', '-v', 'error', '-y', '-i', FILM, '-frames:v', '1', t+'/a.png'], check=True)
W, H = 1296, 2016; k = W/720
b = Image.open(t+'/a.png').convert('RGB').crop((0, 0, 720, 1120)).resize((W, H), Image.LANCZOS).filter(ImageFilter.UnsharpMask(2, 60, 2)); b.save(O+'/scene.webp', quality=84, method=6)
# 도토리가 튀어나올 때 앞을 가려 줄 낙엽 더미
P = [(128,889),(160,872),(165,850),(180,822),(212,803),(217,782),(240,768),(272,756),(296,742),(330,738),(360,728),(378,722),(392,738),(425,746),(440,756),(455,772),(470,783),(494,788),(506,812),(520,838),(545,853),(588,886),(560,900),(480,925),(300,925),(170,915)]
m = Image.new('L', (2160, 3360), 0); ImageDraw.Draw(m).polygon([(x*3, y*3) for x, y in P], fill=255)
p = b.convert('RGBA'); p.putalpha(m.resize((W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(2))); p.crop((200, 1280, 1090, 1690)).save(O+'/pile.webp', quality=86, method=6)
for f in glob.glob(R+'/*.png'): Image.open(f).save(f"{O}/{os.path.basename(f)[:-4]}.webp", quality=88, method=6)
cut = ['-t', '3.2', '-vf', 'fade=t=out:st=2.85:d=0.35', '-af', 'afade=t=out:st=2.5:d=0.7']
sp.run(['ffmpeg', '-v', 'error', '-y', '-i', LOGO, *cut, '-c:v', 'libx264', '-profile:v', 'main', '-pix_fmt', 'yuv420p', '-crf', '22', '-preset', 'slow', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '96k', O+'/playzip.mp4'], check=True)
sp.run(['ffmpeg', '-v', 'error', '-y', '-i', LOGO, *cut, '-c:v', 'libvpx-vp9', '-crf', '33', '-b:v', '0', '-c:a', 'libopus', '-b:a', '80k', O+'/playzip.webm'], check=True)
