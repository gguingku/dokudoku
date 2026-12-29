# 정식 1~300판 만들기. python3 make300.py 제외목록.json 임시폴더 [다시 만들 판들] → 다 모이면 www/js/stages300.js
import sys, json, time, random as R, multiprocessing as P
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import make as M
N = 300
# 새 재료가 처음 나오는 판 (그 판과 다음 판은 그것만 가볍게 나온다)
INTRO = {3: 'R', 8: 'C', 16: 'coon', 24: 'A', 34: 'order', 46: 'T', 58: 'wasp', 72: 'S'}
KNOTS = [(1, 8), (30, 15), (60, 20), (100, 26), (150, 33), (200, 39), (250, 44), (300, 48)]
WAVE = [-3, -1, 1, 3, -4, 0, 2, 4, 6, 8]   # 열 판마다: 쉬어 가기 → 오르기 → 한숨 → 고비
def base(i):
 for (a, x), (b, y) in zip(KNOTS, KNOTS[1:]):
  if i <= b: return x+(y-x)*(i-a)/(b-a)
def size(i, w):
 lo, mid, hi = (5, 5, 6) if i <= 20 else (5, 6, 6) if i <= 45 else (6, 6, 7) if i <= 90 else (6, 7, 7) if i <= 130 else (7, 7, 8) if i <= 180 else (7, 8, 8) if i <= 220 else (7, 8, 9)
 return 5 if i <= 5 else lo if w < 0 else hi if w >= (6 if hi == 9 else 4) else mid
def plan():
 r = R.Random(300); out = []; used = dict.fromkeys(['C', 'A', 'T', 'S', 'coon', 'order', 'wasp', 'R', '-'], 0.); last = []
 for i in range(1, N+1):
  w = WAVE[(i-1) % 10]*min(1, .5+i/120); boss = i % 30 == 0; n = size(i, w)
  if boss: w += 3
  new = next((INTRO[k] for k in (i, i-1) if k in INTRO), None)
  if new:
   n = 5 if i < 40 or i == 58 else 6; n += (i not in INTRO and i > 9 and n < 6); w = -3 if i in INTRO else -1
   foe = {'order': 'order3'}.get(new, new) if new in ('coon', 'order', 'wasp') else None
   pat = new if new in 'CATS' else ''; rocks = 2 if new == 'R' else 0
  elif i < 3: foe, pat, rocks = None, '', 0
  else:
   have = [v for k, v in INTRO.items() if k <= i]
   for _ in range(400):
    k = min(3, max(1, round(r.triangular(.6, 3.4, 1.2 if w < 0 else 1.6+i/250)))) if not boss else 3 if i > 30 else 2
    if i > 110 and w >= 0 or i > 200: k = max(k, 2)
    foes = [f for f in have if len(f) > 1]; pool = [h for h in have if len(h) == 1]; ch = []
    if foes and r.random() < (.8 if boss else .5): ch.append(min(foes, key=lambda f: used[f]+r.random()*3)); k -= 1
    while k > 0 and pool:
     c = min(pool, key=lambda f: used[f]+r.random()*4); pool.remove(c); ch.append(c); k -= 1
    if not ch: continue
    sig = ''.join(sorted(ch))
    if sig in last[-(3 if i < 40 else 6):]: continue
    break
   last.append(sig)
   for c in ch: used[c] += 1
   foe = next((f for f in ch if len(f) > 1), None)
   if foe == 'order': foe = 'order3' if i < 60 or r.random() < .35 else 'order2'
   pat = ''.join(c for c in 'TASC' if c in ch)
   if len(pat) == 1 and pat in 'CS' and i > 100 and r.random() < .5: pat += pat
   rocks = ch.count('R')*(2 if n < 7 else 3)
  if i == 250: n = 8   # 9칸으로는 알맞은 난이도가 안 나온다
  out.append((n, pat, foe, rocks, 1 if i in (1, 2, 3, 4) else 0, round(base(i)+w)))
 return out
M.PLAN = plan(); M.TIGHT = True; M.COON1 = 16; M.WASP1 = 58
M.DEEP = lambda i: 0 if i < 60 else 1 if i < 160 else 2
M.DIFF = lambda i: 'boss' if i % 30 == 0 else 'hard' if i > 30 and i % 10 == 0 else 'normal'
def job(a):
 i, salt = a; f = TMP/f'{i}.json'; old = json.loads(f.read_text()) if f.exists() else None
 if old and not salt: return
 R.seed(300000+i+salt*1000); n, goal = M.PLAN[i-1][0], M.PLAN[i-1][5]
 end = time.time()+(8 if n < 7 else 16 if n < 8 else 26 if n < 9 else 45)*(2 if salt else 1); got = [old] if old else []
 while time.time() < end and not (got and min(abs(p[0]['work']-goal) for p in got) == 0 and len(got) > 5):
  try: got.append(M.board(i, SEEN, end))
  except SystemExit: break
 if got: f.write_text(json.dumps(min(got, key=lambda p: abs(p[0]['work']-goal))))
 return i, n, *M.PLAN[i-1][1:4], goal, sorted(p[0]['work'] for p in got)[:12]
if __name__ == '__main__':
 TMP = Path(sys.argv[2]); TMP.mkdir(exist_ok=True); SEEN = set(json.loads(Path(sys.argv[1]).read_text()))
 redo = [(int(x), int(time.time()) % 900+1) for x in sys.argv[3].split(',')] if len(sys.argv) > 3 else [(i, 0) for i in range(1, N+1)]
 with P.Pool() as q:
  for r in q.imap(job, redo, 1):
   if r: print(*r, flush=True)
 res = [json.loads(f.read_text()) for i in range(1, N+1) if (f := TMP/f'{i}.json').exists()]
 keys = {}; print('같은 모양:', [(keys[k], p['id']) for p, k in res if keys.setdefault(k, p['id']) != p['id']])
 print('없는 판:', sorted(set(range(1, N+1))-{p['id'] for p, _ in res}))
 print('어긋난 판:', ','.join(str(p['id']) for p, _ in res if abs(p['work']-M.PLAN[p['id']-1][5]) > 4))
 if len(res) == N: Path(__file__).parents[2].joinpath('www/js/stages300.js').write_text('// tools/taste/make300.py가 만든 정식 300판\nexport const STAGES_300 = '+json.dumps([p for p, _ in res], separators=(',', ':')).replace('},{"id"', '},\n{"id"')+';\n')
