# 숲탐험 시험판의 판 생성기에서 가져온 함수들 (단서 놓기, 사람처럼 풀어 보기)
import random as R,json,itertools,os,sys
from pathlib import Path
R.seed(51721)
def grow(n):
 p=list(range(n))
 while True:
  R.shuffle(p)
  if all(abs(x-y)>1 for x,y in zip(p,p[1:])):break
 S={i*n+c for i,c in enumerate(p)}
 G={x:x//n for x in S}
 def near(x):
  return [x+d for d in [-n,n,-1,1] if 0<=x+d<n*n and abs(x%n-(x+d)%n)<=1]
 while len(G)<n*n:
  edges=[(x,y) for x in G for y in near(x) if y not in G]
  x,y=R.choice(edges);G[y]=G[x]
 return S,[G[x] for x in range(n*n)]
def sols(n,g,targets):
 out=[];t=list(targets);rows=[g[r*n:r*n+n] for r in range(n)]
 def f(r,used,p,a):
  if r==n:out.append(set(a));return
  row=rows[r]
  for c in range(n):
   if used>>c&1 or -2<p-c<2:continue
   k=row[c]
   if t[k]:t[k]-=1;f(r+1,used|1<<c,c,a+[r*n+c]);t[k]+=1
 f(0,0,-5,[]);return out
def valid(s,q):
 k,x,b,t,d=q
 if k=='root':return (x in s)==(b[0] in s)
 if k=='hive':return len(s.intersection(b))==t
 if k=='seed':return (x in s)!=(b[0] in s)
 return x not in s and len(s.intersection(b))==t
def logic(n,g,qs,targets,init):
 cells=set(range(n*n))
 groups=[({x for x in cells if v(x)==i},targets[i] if k=="single_region" else 1,k) for k,v in [('single_region',lambda x:g[x]),('single_row',lambda x:x//n),('single_col',lambda x:x%n)] for i in range(len(targets) if k=="single_region" else n)]
 ban={x:{z for z in cells if z!=x and max(abs(x%n-z%n),abs(x//n-z//n))<=1} for x in cells}
 known=init.copy();links=[]
 for k,x,b,t,d in qs:
  if k=='seed':groups.append(({x,*b},1,k))
  elif k=='root':links.append({x,*b})
  elif k=='hive':groups.append((set(b),t,k))
  else:known[x]=0;groups.append((set(b),t,k))
 def infer(K,trace):
  def put(A,v,k):
   for x in sorted(A):
    if x in K and K[x]!=v:raise ValueError()
    if x not in K and v:trace.append([x//n,x%n,k])
    K[x]=v
  while 1:
   old=len(K);pending=[]
   for x in list(K):
    if K[x]:put(ban[x],0,'near')
   for pair in links:
    for x in pair:
     if x in K:put(pair,K[x],'root')
   for B,t,k in groups:
    a=B-K.keys();left=t-sum(K.get(x,0) for x in B)
    if not 0<=left<=len(a):raise ValueError()
    if left==0 or left==len(a):put(a,int(left>0),k)
    else:pending.append((a,left))
   if old!=len(K):continue
   for A,t in pending:
    for B,u in pending:
     if A<B:
      if t>u or u-t>len(B-A):raise ValueError()
      if t==u or u-t==len(B-A):put(B-A,int(t!=u),'subset')
   if old==len(K):return
 trace=[];depth=0
 while 1:
  infer(known,trace)
  if len(known)==n*n:return trace,depth
  for x in sorted(cells-known.keys()):
   for v in (1,0):
    try:infer({**known,x:v},[])
    except ValueError:
     known[x]=1-v;depth+=1
     if not v:trace.append([x//n,x%n,'deduce'])
     break
   else:continue
   break
  else:return None,99
def options(n,S,g,k,i):
 if k in ('seed','root'):
  for x,y in itertools.combinations(range(n*n),2):
   if x//n==y//n or x%n==y%n or g[x]==g[y] or abs(x//n-y//n)+abs(x%n-y%n)<4:continue
   q=[k,x,[y],1,'']
   if valid(S,q) and (k!='root' or (x in S)==(i%3!=0)):yield q
 elif k=='hive':
  for w,h in [(3,3),(4,3),(3,4),(4,4)]:
   for r in range(n-h+1):
    for c in range(n-w+1):
     b=[a*n+d for a in range(r,r+h) for d in range(c,c+w)]
     t=len(S.intersection(b))
     if 0<t<4:yield [k,-1,b,t,'']
 else:
  for x in sorted(set(range(n*n))-S):
   r,c=divmod(x,n)
   for a,b,d in ([(0,0,'')] if k=='cap' else [(-1,-1,'↖'),(-1,1,'↗'),(1,-1,'↙'),(1,1,'↘')]):
    B=[z for z in range(n*n) if z!=x and (max(abs(z//n-r),abs(z%n-c))==1 if not d else (z//n-r)*a==(z%n-c)*b>0)]
    t=len(S.intersection(B))
    if len(B)>=(5 if not d else 3) and (i!=26 or not t) and (t or i%4==2):yield [k,x,B,t,d]
def choose(n,g,S,live,types,i,reserved):
 opts={k:list(options(n,S,g,k,i)) for k in dict.fromkeys(types)}
 if any(not v for v in opts.values()):return
 for _ in range(9):
  active=live;used=reserved.copy();qs=[]
  for k in types:
   for q in R.sample(opts[k],min(len(opts[k]),40)):
    _,x,b,t,d=q;spots=set([x,*b]) if k in ('root','seed') else {x}
    if spots&used or any(d and z[1] in b or z[-1] and x in z[2] for z in qs):continue
    rest=[s for s in active if valid(s,q)]
    if len(rest)==len(active) or (not rest)!=(len(qs)+1==len(types)):continue
    blockers={z[1] for z in qs+[q] if z[0] in ('cap','owl')}
    if not any(not blockers&s and not valid(s,q) for s in active):continue
    if any(not any(not blockers&s and valid(s,q) and all(valid(s,z) for z in qs if z!=w) for s in live) for w in qs):continue
    active=rest;used.update(spots);qs.append(q);break
   else:break
  if not active:return qs
def canon(g,n):
 def key(a):
  d={};return ''.join(str(d.setdefault(x,len(d))) for x in a)
 a=g;keys=[]
 for _ in range(4):
  keys.extend([key(a),key(a[::-1])]);a=[a[(n-1-c)*n+r] for r in range(n) for c in range(n)]
  keys.append(key([a[r*n+n-c-1] for r in range(n) for c in range(n)]))
 return min(keys)
def generate(i,seen):
 ch,j=divmod(i-1,25)
 patterns=['','C CC','S SC','A AC AS','R RS RC','RS SC RSC','T TC TS TR','O OC OS','OA OR OCS','TSR ATC OCR','H HC HS','HR HO HSC','TH TC RSH','AO ASH ARC','ORS THS RSC','HRO OCS AHS','TRC OHS AOR','ATHS TOC ORSC','HORC ATOS THRS','HORS TOCS AHRC TORSC']
 pat=patterns[ch].split() or ['']
 pat=pat[0] if j<5 else pat[-1] if j>=22 else R.choice(pat)
 types=[dict(S='seed',R='root',O='owl',C='cap',H='hive')[x] for x in pat if x not in 'AT']
 n=(4 if i<=3 else 5 if i<=10 else 6) if not ch else min(9,(6 if ch<8 or ch==10 else 7 if ch<15 else 8)+(j>=6)+(j>=17))
 maxdepth=0 if i<=50 or j<4 and ch<12 else 1 if ch<5 else 2 if ch<10 else 4 if ch<15 else 6
 for trial in range(6000):
  if trial==150 and n>=8:n-=1
  if trial==380:maxdepth+=1
  S,g=grow(n);targets=[1]*n
  if 'T' in pat:
   adj=sorted({tuple(sorted((g[x],g[y]))) for x in range(n*n) for y in (x+1,x+n) if y<n*n and abs(y%n-x%n)<=1 and g[x]!=g[y]})
   a,b=R.choice(adj);g=[a if v==b else v-(v>b) for v in g];targets.pop();targets[a]=2
  key=canon(g,n)
  if key in seen:continue
  if i>50 and min(g.count(v) for v in set(g))<2 and trial<40:continue
  allsol=sols(n,g,targets);live=[s for s in allsol if s!=S]
  starter=R.choice(sorted(S)) if i<=13 else None
  init={};blocked=[];comp=[];reserved={g.index(j) for j,t in enumerate(targets) if t==2}
  if starter!=None:
   init[starter]=1;live=[s for s in live if starter in s]
  if 14<=i<=25:
   if not live:continue
   for _ in range(3):
    if not live:break
    x=R.choice(sorted(R.choice(live)-S));init[x]=0;blocked.append(divmod(x,n));live=[s for s in live if x not in s]
  if 'A' in pat:
   if not live:continue
   a=R.choice(live);choices=[]
   for x in sorted(a-S-reserved):
    r,c=divmod(x,n)
    for d in 'UDLR':
     group={y for y in range(n*n) if (y%n==c and (d=='U' and y//n>=r or d=='D' and y//n<=r)) or (y//n==r and (d=='L' and y%n>=c or d=='R' and y%n<=c))}
     if 1<len(group)<n and not group&S:choices.append((x,d,group))
   if not choices:continue
   x,d,group=R.choice(choices);comp=[[x//n,x%n,d]];reserved.add(x);init.update(dict.fromkeys(group,0));live=[s for s in live if not group&s]
  if not types and live:continue
  if len(live)<len(types):continue
  qs=choose(n,g,S,live,types,i,reserved) if types else []
  if qs is None:continue
  if comp and not any(s&group and all(valid(s,q) for q in qs) for s in allsol):continue
  trace,depth=logic(n,g,qs,targets,init)
  if depth>maxdepth:continue
  if ch>=16 and j>=18 and depth<2 and trial<50:continue
  assert {r*n+c for r,c,k in trace}|({starter} if starter!=None else set())==S
  blocked.extend(divmod(q[1],n) for q in qs if q[0] in ('cap','owl'))
  seen.add(key)
  v=dict(id=i,size=n,diff='boss' if i%25==0 else 'normal',starter=divmod(starter,n) if starter!=None else None,blocked=blocked,regTargets=targets,moss=[],compasses=comp,regions=[g[j:j+n] for j in range(0,n*n,n)],solution=[divmod(x,n) for x in sorted(S)],proofSteps=trace,baseSolutions=len(allsol),deductions=depth)
  if qs:v['forest']=qs
  return v
 raise Exception(i,pat,n)
