# 맛보기 30판 만들기: 한 판씩 정한 재료(PLAN)대로 만들고, 방해꾼의 길·주문·제한 횟수까지 골라 stages30.js로 쓴다.
import sys, time, json, random as R, itertools
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import forest_make as F
K = dict(C='cap', S='seed')
# (크기, 단서, 방해꾼, 바위 수, 처음 놓인 도토리)  T 쌍둥이 A 나침반 C 버섯 S 짝씨앗
PLAN = [  # 끝의 수는 노리는 난이도: 조금씩 오르고, 새 재료가 나오거나 힘든 판을 지나면 한 번 쉬어 간다
 (5,'',None,0,1,8), (5,'',None,2,1,9), (6,'',None,3,0,12), (5,'C',None,0,0,10), (6,'C',None,0,0,13),
 (5,'','coon',0,0,13), (6,'','coon',0,0,16), (6,'C',None,2,0,14), (6,'A',None,0,0,14), (6,'C','coon',0,0,19),
 (5,'','order3',0,0,13), (6,'','order3',0,0,17), (6,'A',None,2,0,16), (6,'C','order2',0,0,20), (6,'T',None,0,0,16),
 (5,'','wasp',0,0,13), (6,'','wasp',0,0,18), (7,'TC',None,0,0,20), (6,'A','wasp',0,0,20), (7,'','coon',2,0,25),
 (6,'S',None,0,0,16), (6,'S',None,2,0,18), (7,'SC',None,0,0,25), (7,'T','order2',0,0,28), (7,'AC','wasp',0,0,27),
 (6,'S','coon',0,0,20), (7,'TS',None,2,0,25), (7,'SC','order2',0,0,27), (8,'TC','wasp',0,0,32), (8,'TSC','coon',0,0,34)]
cells = lambda n: range(n*n)
DEEP = lambda i: 0 if i < 23 else 1
DIFF = lambda i: 'boss' if i == 30 else 'normal'
COON1, WASP1 = 6, 16   # 너구리와 말벌집이 처음 나오는 판은 조금 쉽게
def n4(n, x): return [y for y in (x-n, x+n, x-1 if x % n else -1, x+1 if x % n < n-1 else -1) if 0 <= y < n*n]

# 사람이 풀 때 드는 품: 바로 보이는 것은 한 번에 1, 두 조건을 견줘야 하면 3, 놓아 보고 따져야 하면 8
def work(n, g, tg, qs, init, foe):
 near = lambda x: {y for y in cells(n) if y != x and max(abs(x % n-y % n), abs(x//n-y//n)) <= 1}
 G = [({x for x in cells(n) if g[x] == i}, t) for i, t in enumerate(tg)] + [({r*n+c for c in range(n)}, 1) for r in range(n)] + [({r*n+c for r in range(n)}, 1) for c in range(n)]
 K0 = dict(init)
 for k, x, b, t, d in qs:
  if k == 'seed': G.append(({x, *b}, 1))
  else: K0[x] = 0; G.append((set(b), t))
 def step(K, subset):
  new = {}
  for x, v in K.items():
   if v: new.update({y: 0 for y in near(x) if y not in K})
  open_ = []
  for B, t in G:
   a = B-K.keys(); left = t-sum(K.get(x, 0) for x in B)
   if left < 0 or left > len(a): return None
   if a and left in (0, len(a)): new.update(dict.fromkeys(a, int(left > 0)))
   elif a: open_.append((a, left))
  if not new and subset:
   for A, t in open_:
    for B, u in open_:
     if A < B and u == t: return dict.fromkeys(B-A, 0)
  return new
 def full(K):
  K = dict(K)
  while 1:
   s = step(K, True)
   if s is None: return False
   if not s: return True
   K.update(s)
 K = K0; cost = n
 while len(K) < n*n:
  s = step(K, False)
  if s: K.update(s); cost += 1; continue
  s = step(K, True)
  if s: K.update(s); cost += 3; continue
  for x in cells(n):
   if x not in K and not full({**K, x: 1}): K[x] = 0; cost += 8; break
  else: return 99
 return cost + (4 if foe else 0) + (1 if foe and foe[-1] == '2' else 0)

TIGHT = False
# 큰 판: 다른 답이 지나는 칸을 옆 색으로 넘겨 다른 답을 줄인다 (색 구역은 늘 한 덩어리)
def tighten(n, S, g, tg, goal):
 for _ in range(60):
  live = [s for s in F.sols(n, g, tg) if s != S]
  if len(live) <= goal: return g
  R.shuffle(live); best = None
  for s in live[:6]:
   for x in s-S:
    a = g[x]; rest = {y for y in cells(n) if g[y] == a and y != x}
    if len(rest) < 2: continue
    st = [min(rest)]; got = set(st)
    while st:
     for y in n4(n, st.pop()):
      if y in rest and y not in got: got.add(y); st.append(y)
    if got != rest: continue
    for b in {g[y] for y in n4(n, x)}-{a}:
     k = sum(x in q and sum(g[y] == b for y in q) >= tg[b] for q in live)
     if best is None or k > best[0]: best = (k, x, b)
  if not best or not best[0]: return None
  g[best[1]] = best[2]
 return None
def board(i, seen, end=9e99):
 n, pat, foe, rocks, start, goal = PLAN[i-1]
 types = [K[x] for x in pat if x in K]
 deep = DEEP(i)
 for trial in range(600000):
  if trial % 200 == 0 and time.time() > end: break
  S, g = F.grow(n); tg = [1]*n
  if 'T' in pat:
   adj = sorted({tuple(sorted((g[x], g[y]))) for x in cells(n) for y in (x+1, x+n) if y < n*n and abs(y % n-x % n) <= 1 and g[x] != g[y]})
   a, b = R.choice(adj); g = [a if v == b else v-(v > b) for v in g]; tg.pop(); tg[a] = 2
  if TIGHT and n > 6 and tighten(n, S, g, tg, len(types)+rocks+('A' in pat)+R.randint(0, 5)) is None: continue
  key = F.canon(g, n)
  if key in seen or min(g.count(v) for v in set(g)) < 2 or max(g.count(v) for v in set(g)) > (n*n*.36 if not 'T' in pat else n*n*.52): continue
  alls = F.sols(n, g, tg); live = [s for s in alls if s != S]
  init = {}; blocked = []; comp = []; reserved = {g.index(j) for j, t in enumerate(tg) if t == 2}
  starter = None
  if start:
   starter = R.choice(sorted(S)); init[starter] = 1; live = [s for s in live if starter in s]
  ok = True
  for _ in range(rocks):   # 바위 하나하나가 다른 답을 막는다
   if not live: ok = False; break
   x = R.choice(sorted(R.choice(live)-S-reserved) or [-1])
   if x < 0: ok = False; break
   init[x] = 0; blocked.append(divmod(x, n)); reserved.add(x); live = [s for s in live if x not in s]
  if not ok: continue
  if 'A' in pat:
   if not live: continue
   a = R.choice(live); ch = []
   for x in sorted(a-S-reserved):
    r, c = divmod(x, n)
    for d in 'UDLR':
     gr = {y for y in cells(n) if (y % n == c and (d == 'U' and y//n >= r or d == 'D' and y//n <= r)) or (y//n == r and (d == 'L' and y % n >= c or d == 'R' and y % n <= c))}
     if 1 < len(gr) < n and not gr & S: ch.append((x, d, gr))
   if not ch: continue
   x, d, gr = R.choice(ch); comp = [[x//n, x % n, d]]; reserved.add(x); init.update(dict.fromkeys(gr, 0)); live = [s for s in live if not gr & s]
  if not types and live or len(live) < len(types): continue
  qs = F.choose(n, g, S, live, types, i, reserved) if types else []
  if qs is None: continue
  if comp and all(all(not (s & set(k for k, v in init.items() if v == 0)) or not all(F.valid(s, q) for q in qs) for _ in [0]) for s in alls): continue
  tr, dep = F.logic(n, g, qs, tg, init)
  if dep > deep: continue
  order = [r*n+c for r, c, k in tr]
  if set(order) | ({starter} if starter is not None else set()) != S: continue
  spots = {q[1] for q in qs if q[0] == 'cap'} | {r*n+c for r, c in blocked}
  p = dict(id=i, size=n, diff=DIFF(i), starter=divmod(starter, n) if starter is not None else None,
   blocked=blocked+[divmod(q[1], n) for q in qs if q[0] == 'cap'], regTargets=tg, moss=[], compasses=comp,
   regions=[g[j:j+n] for j in range(0, n*n, n)], solution=[divmod(x, n) for x in sorted(S)], proofSteps=tr)
  if qs: p['clues'] = [[q[0], q[1], q[2], q[3]] for q in qs]
  if foe:
   f = FOE[foe[:5] if foe[0] == 'o' else foe](p, n, g, tg, order, spots | {x for q in qs if q[0] == 'seed' for x in [q[1], *q[2]]} | {r*n+c for r, c, _ in comp}, foe, i)
   if not f: continue
   p.update(f)
  p['work'] = work(n, g, tg, qs, init, foe); return p, key
 raise SystemExit(f'{i} 못 만듦')

# 너구리: 쉬운 순서대로 두면 1~2번 뺏기지만, 미리 보고 순서를 바꾸면 한 번도 안 뺏기는 길
def coon(p, n, g, tg, order, busy, foe, i):
 ln = 4 if i == COON1 else 6 if n < 8 else 7; S = set(order)
 edge = [x for x in cells(n) if (x < n or x >= n*n-n or x % n in (0, n-1)) and x not in busy and x not in S]
 def play(o):
  t = list(o); pos = 0; pl = set(); st = 0; wait = 0
  while t:
   k = next((j for j, x in enumerate(t) if not (0 <= pos and path[pos] == x)), None)
   if k is None: pos = -1; continue
   wait += k > 0; x = t.pop(k); pl.add(x)
   if not t: break
   if pos >= 0:
    pos += 1
    if pos >= ln: pos = -1
    elif path[pos] in pl: pl.discard(path[pos]); st += 1; t.append(path[pos])
  return st, wait
 for _ in range(80):
  path = [R.choice(edge)]
  while len(path) < ln:
   o = [y for y in n4(n, path[-1]) if y not in busy and y not in path and sum(z in path for z in n4(n, y)) == 1]
   if not o: break
   path.append(R.choice(o))
  if len(path) < ln or sum(x in S for x in path) != (1 if i == COON1 else 2): continue
  if play(order)[0] < 1: continue
  perms = [play(R.sample(order, len(order)))[0] for _ in range(300)]
  free = perms.count(0)/300
  if (.3 if i == COON1 else .15) < free < (.8 if i == COON1 else .5): return dict(coon=path)
# 주문: 앞에서 want개 색만 놓을 수 있다. 쉬운 순서가 적어도 두세 번은 막힌다
def order_(p, n, g, tg, order, busy, foe, i):
 want = int(foe[-1])
 for _ in range(60):
  q = list(range(len(tg))); R.shuffle(q); t = list(order); block = 0
  while t:
   now = [r for r in q if any(g[x] == r for x in t)][:want]
   k = next(j for j, x in enumerate(t) if g[x] in now); block += k > 0; t.pop(k)
  if block >= (2 if n < 7 else 3): return dict(orders=q, want=want)
# 말벌집: 쉬운 순서대로만 두면 벌이 먼저 터지고, 벌집 색을 먼저 찾으면 막을 수 있다
def wasp(p, n, g, tg, order, busy, foe, i):
 for r in sorted(set(g), key=lambda r: -max(k for k, x in enumerate(order) if g[x] == r)):
  if tg[r] > 1: continue
  k = next(k for k, x in enumerate(order) if g[x] == r)
  if k >= 3 and k >= len(order)//2: return dict(hive=r, lim=max(2, min(k-1 if i > WASP1 else k, 4 if n < 8 else 5)))
FOE = dict(coon=coon, order=order_, wasp=wasp)

def pick(a):  # 여러 장을 만들어 노리는 난이도에 가장 가까운 판을 고른다
 i, salt = a; R.seed(80100+i+salt*1000); seen = set(SEEN); got = []; end = time.time()+(70 if salt else 22)
 while len(got) < 14 and (not got or time.time() < end):
  try: got.append(board(i, seen, end)); seen.add(got[-1][1])
  except SystemExit: break
 if not got: return None
 return min(got, key=lambda q: abs(q[0]['work']-PLAN[i-1][5]))+(sorted(q[0]['work'] for q in got),)
if __name__ == '__main__':
 import multiprocessing as M
 SEEN = set(json.loads(Path(sys.argv[1]).read_text())) if len(sys.argv) > 1 else set()
 with M.Pool() as pool: res = pool.map(pick, [(i, 0) for i in range(1, len(PLAN)+1)] if len(sys.argv) < 3 else [(int(i), q) for i in sys.argv[2].split(',') for q in (1, 2)], 1)
 res = [r for r in res if r]
 out = Path(__file__).parents[2].joinpath('www/js/stages30.js')
 if len(sys.argv) > 2:  # 몇 판만 다시: python3 make.py 제외목록 24,29
  old = {p['id']: p for p in json.loads(out.read_text().split(' = ')[1].rstrip(';\n'))}
  for i in map(int, sys.argv[2].split(',')): old[i] = min([old[i]]+[r[0] for r in res if r[0]['id'] == i], key=lambda p: abs(p['work']-PLAN[i-1][5]))
  res = [(old[i], i, []) for i in sorted(old)]
 assert len({k for _, k, _ in res}) == len(res)
 for p, _, w in res: print(p['id'], p['size'], PLAN[p['id']-1][1:4], '목표', PLAN[p['id']-1][5], '난이도', p['work'], w)
 out.write_text('// tools/taste/make.py가 만든 맛보기 30판\nexport const STAGES_30 = '+json.dumps([p for p, _, _ in res], separators=(',', ':')).replace('},{"id"', '},\n{"id"')+';\n')
