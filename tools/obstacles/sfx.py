# 장애물 효과음: 바위 톡 / 얼음 금 / 얼음 깨짐 / 다람쥐. 모두 직접 합성. 사용: python sfx.py 출력폴더
import sys, subprocess, numpy as np
from scipy.signal import butter, sosfilt
R = 44100; out = sys.argv[1]; rng = np.random.default_rng(3)
T = lambda d: np.arange(int(R * d)) / R
def band(x, lo, hi): return sosfilt(butter(2, [lo, hi], 'band', fs=R, output='sos'), x)
def put(buf, x, at): i = int(at * R); n = min(len(x), len(buf) - i); buf[i:i + n] += x[:n]
def ping(f, d, k): t = T(d); return sum(a * np.sin(2 * np.pi * f * m * t) * np.exp(-t * k * (1 + .5 * i)) for i, (m, a) in enumerate(((1, 1), (2.76, .45), (5.4, .2))))
def click(d, lo, hi, k): t = T(d); return band(rng.standard_normal(len(t)), lo, hi) * np.exp(-t * k)
def save(x, name, peak):
    x = x / np.abs(x).max() * peak; x[-400:] *= np.linspace(1, 0, 400); x[:20] *= np.linspace(0, 1, 20)
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-b:a', '128k', f'{out}/{name}.mp3'], input=(x * 32767).astype('<i2').tobytes(), check=True)
b = np.zeros(int(R * .4)); t = T(.35)
put(b, np.sin(2 * np.pi * (150 * t + 14 * (1 - np.exp(-t * 40)))) * np.exp(-t * 22), 0); put(b, click(.12, 700, 3200, 55) * 1.1, 0); put(b, click(.06, 1500, 5000, 90) * .5, .085); save(b, 'rock', .7)
b = np.zeros(int(R * .45))
for at, g in ((0, 1), (.028, .6), (.05, .45), (.09, .3), (.15, .18)): put(b, click(.09, 2200, 9000, 75) * g, at)
put(b, ping(1870, .35, 16) * .28, 0); put(b, ping(2790, .3, 20) * .18, .03); save(b, 'ice1', .6)
b = np.zeros(int(R * 1.0)); put(b, click(.25, 1800, 10000, 24) * 1.1, 0)
for i in range(17): put(b, ping(rng.choice([1568, 1760, 2093, 2349, 2637, 3136, 3520]), .45, 13) * rng.uniform(.12, .32), .01 + .42 * (i / 17) ** 1.5 + rng.uniform(0, .02))
save(b, 'ice2', .62)
b = np.zeros(int(R * .42))
for at, f in ((0, 1500), (.11, 1850), (.2, 1700)):
    t = T(.085); s = f * (1 + .35 * np.sin(np.pi * t / .085)); ph = 2 * np.pi * np.cumsum(s) / R; put(b, (np.sin(ph) + .3 * np.sin(2 * ph)) * np.sin(np.pi * t / .085) ** 1.4, at)
save(b, 'squirrel', .42)
