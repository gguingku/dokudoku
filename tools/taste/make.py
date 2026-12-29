# 맛보기 30판 만들기: 한 판씩 정한 재료(PLAN)대로 만들고, 방해꾼의 길·주문·제한 횟수까지 골라 stages30.js로 쓴다.
import sys, json, random as R, itertools
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import forest_make as F
K = dict(C='cap', S='seed')
# (크기, 단서, 방해꾼, 바위 수, 처음 놓인 도토리)  T 쌍둥이 A 나침반 C 버섯 S 짝씨앗
PLAN = [
 (5,'',None,0,1), (5,'',None,2,1), (6,'',None,3,0),
 (5,'C',None,0,0), (6,'C',None,0,0), (6,'CC',None,0,0),
 (5,'','coon',0,0), (6,'','coon',0,0), (6,'C','coon',0,0),
 (6,'A',None,0,0), (6,'AC',None,0,0),
 (5,'','order3',0,0), (6,'','order3',0,0), (6,'C','order2',0,0),
 (6,'T',None,0,0), (7,'TC',None,0,0),
 (5,'','wasp',0,0), (6,'','wasp',0,0), (6,'C','wasp',0,0),
 (6,'S',None,0,0), (7,'SC',None,0,0),
 (7,'CC','coon',0,0), (7,'TC',None,3,0), (7,'S','order2',0,0), (7,'AC','wasp',0,0),
 (7,'TS',None,0,0), (7,'SC','coon',0,0), (8,'TC','order2',0,0), (8,'SC','wasp',0,0), (8,'TSC','coon',0,0)]
cells = lambda n: range(n*n)
def n4(n, x): return [y for y in (x-n, x+n, x-1 if x % n else -1, x+1 if x % n < n-1 else -1) if 0 <= y < n*n]

def board(i, seen):
 n, pat, foe, rocks, start = PLAN[i-1]
 types = [K[x] for x in pat if x in K]
 deep = 0 if i < 22 else 1
 for trial in range(60000):
  S, g = F.grow(n); tg = [1]*n
  if 'T' in pat:
   adj = sorted({tuple(sorted((g[x], g[y]))) for x in cells(n) for y in (x+1, x+n) if y < n*n and abs(y % n-x % n) <= 1 and g[x] != g[y]})
   a, b = R.choice(adj); g = [a if v == b else v-(v > b) for v in g]; tg.pop(); tg[a] = 2
  key = F.canon(g, n)
  if key in seen or min(g.count(v) for v in set(g)) < 2 or max(g.count(v) for v in set(g)) > (n*n*.36 if not 'T' in pat else n*n*.42): continue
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
  p = dict(id=i, size=n, diff='boss' if i == 30 else 'normal', starter=divmod(starter, n) if starter is not None else None,
   blocked=blocked+[divmod(q[1], n) for q in qs if q[0] == 'cap'], regTargets=tg, moss=[], compasses=comp,
   regions=[g[j:j+n] for j in range(0, n*n, n)], solution=[divmod(x, n) for x in sorted(S)], proofSteps=tr)
  if qs: p['clues'] = [[q[0], q[1], q[2], q[3]] for q in qs]
  if foe:
   f = FOE[foe[:5] if foe[0] == 'o' else foe](p, n, g, tg, order, spots | {x for q in qs if q[0] == 'seed' for x in [q[1], *q[2]]} | {r*n+c for r, c, _ in comp}, foe, i)
   if not f: continue
   p.update(f)
  seen.add(key); return p, trial, dep
 raise SystemExit(f'{i} 못 만듦')

# 너구리: 쉬운 순서대로 두면 1~2번 뺏기지만, 미리 보고 순서를 바꾸면 한 번도 안 뺏기는 길
def coon(p, n, g, tg, order, busy, foe, i):
 ln = min(n, 5 if i == 7 else 6); S = set(order); best = None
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
  if len(path) < ln or sum(x in S for x in path) != 2 or path[-1] not in S and i > 8: continue
  if play(order)[0] < 1: continue
  perms = [play(R.sample(order, len(order)))[0] for _ in range(300)]
  free = perms.count(0)/300
  if .12 < free < .6: return dict(coon=path)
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
  if k >= 3 and k >= len(order)//2: return dict(hive=r, lim=max(2, min(k-1 if i > 17 else k, 4)))
FOE = dict(coon=coon, order=order_, wasp=wasp)

if __name__ == '__main__':
 seen = set(json.loads(Path(sys.argv[1]).read_text())) if len(sys.argv) > 1 else set()
 out = []
 for i in range(1, len(PLAN)+1):
  R.seed(30300+i); p, t, d = board(i, seen); out.append(p)
  print(i, p['size'], PLAN[i-1][1:3], 'trial', t, 'dep', d, {k: p[k] for k in ('coon', 'orders', 'hive', 'lim') if k in p}, flush=True)
 Path(__file__).parents[2].joinpath('www/js/stages30.js').write_text('// tools/taste/make.py가 만든 맛보기 30판\nexport const STAGES_30 = '+json.dumps(out, separators=(',', ':')).replace('},{"id"', '},\n{"id"')+';\n')
