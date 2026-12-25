# 도쿠도쿠 소리 제작: 실제 악기 녹음 음원(GeneralUser GS)으로 연주한 배경음악·효과음
import sys,types,os,subprocess
sys.modules['pyaudio']=types.ModuleType('pyaudio')
import tinysoundfont as T, numpy as np
from scipy.signal import fftconvolve, butter, sosfilt
from scipy.io import wavfile
SR=44100; SF='/home/claude/tmp/gu/package/GeneralUser.sf2'; OUT='/home/claude/dokudoku/www/assets/audio/'; os.makedirs(OUT,exist_ok=True)
MAR,KAL,BOX,VIB,GLO,XYL,PIZ,HARP,OCA,WBL,BASS,NYL,PAD,STR,FLU,CLA=(0,12),(0,108),(0,10),(0,11),(0,9),(0,13),(0,45),(0,46),(0,79),(0,115),(0,32),(0,24),(0,89),(0,49),(0,73),(0,71)
UKE,WHI,CAS,XBELL,TPT=(8,24),(11,78),(8,115),(12,10),(0,59)
ROOM=None
def verb(x,sec,mix,seed=3,lp=5200):
    r=np.random.default_rng(seed); n=int(sec*SR); t=np.arange(n)/SR; ir=r.standard_normal((n,2))*np.exp(-t*6.9/sec)[:,None]; ir[:int(.008*SR)]=0
    ir=sosfilt(butter(2,[180,lp],'band',fs=SR,output='sos'),ir,axis=0); ir/=np.sqrt((ir**2).sum(0))
    w=np.stack([fftconvolve(x[:,c],ir[:,c]) for c in (0,1)],1); y=np.zeros_like(w); y[:len(x)]=x; return y+w*mix
def play(ev,length,gain=-3):
    """ev: (시작,길이,악기,음,세기[,팬[,벤드함수]])"""
    s=T.Synth(samplerate=SR,gain=gain); sid=s.sfload(SF); prog={}; acts=[]
    for e in ev:
        st,du,ins,key,vel=e[:5]; pan=e[5] if len(e)>5 else 0; bend=e[6] if len(e)>6 else None
        k=(ins,pan,id(bend) if bend else 0)
        if k not in prog:
            ch=len(prog); ch+= ch>=9; prog[k]=ch
            if ins[0]>=120: s.program_select(ch,sid,ins[0],ins[1],True)
            else: s.program_select(ch,sid,ins[0],ins[1])
            s.control_change(ch,10,int(64+pan*50))
            if bend: s.pitchbend_range(ch,12)
        ch=prog[k]; acts.append((st,1,ch,key,vel)); acts.append((st+du,0,ch,key,0))
        if bend:
            for i in range(int(du*100)): acts.append((st+i/100,.5,ch,int(np.clip(8192+bend(i/100/du)*8192/12,0,16383)),-1))
    acts.sort(key=lambda a:(a[0],a[1])); buf=[]; pos=0
    def gen(n):
        nonlocal pos
        if n>0: buf.append(np.frombuffer(bytes(s.generate(n)),dtype=np.float32).reshape(-1,2).copy()); pos+=n
    for st,ty,ch,k,v in acts:
        gen(int(st*SR)-pos)
        if v==-1: s.pitchbend(ch,k)
        elif ty: s.noteon(ch,int(k),int(v))
        else: s.noteoff(ch,int(k))
    gen(int(length*SR)-pos); return np.concatenate(buf)
def noise(sec,lo,hi,env,g,seed=1):
    r=np.random.default_rng(seed); n=int(sec*SR); t=np.arange(n)/n; x=sosfilt(butter(2,[lo,hi],'band',fs=SR,output='sos'),r.standard_normal(n))*env(t)*g; return np.stack([x,x],1)
def sine(sec,f,env,g):
    t=np.arange(int(sec*SR))/SR; ph=2*np.pi*np.cumsum(f(t/sec))/SR; x=np.sin(ph)*env(t/sec)*g; return np.stack([x,x],1)
def mix(*a):
    n=max(len(x) for x in a); o=np.zeros((n,2)); 
    for x in a: o[:len(x)]+=x
    return o
def save(name,x,peak=.8,trim=True,kb=96,fade=.03):
    if trim:
        m=np.abs(x).max(1); th=m.max()*.004; idx=np.nonzero(m>th)[0]; x=x[max(0,idx[0]-20):idx[-1]]
    f=int(min(len(x)/3,fade*SR)); x=x.copy(); x[-f:]*=np.linspace(1,0,f)[:,None]
    x=x/np.abs(x).max()*peak; wavfile.write('/tmp/a.wav',SR,(x*32767).astype(np.int16))
    subprocess.run(['ffmpeg','-y','-loglevel','error','-i','/tmp/a.wav','-codec:a','libmp3lame','-b:a',f'{kb}k',OUT+name+'.mp3'],check=True); return len(x)/SR
dec=lambda k:(lambda t:np.exp(-t*k))
# ---------- 효과음 ----------
def sfx():
    R=lambda x,m=.16,s=.45: verb(x,s,m)
    save('tick',R(mix(play([(0,.1,MAR,79,70),(0,.1,WBL,76,46)],.4),noise(.03,1500,6000,dec(9),.05)),.10),.55)
    save('unmark',R(play([(0,.1,MAR,67,60),(.05,.1,MAR,62,48)],.4),.1),.45)
    save('click',R(play([(0,.08,WBL,70,70),(0,.08,MAR,72,40)],.3),.08),.5)
    save('thock',R(mix(play([(0,.2,MAR,48,112),(0,.1,WBL,60,100),(0,.1,(0,117),50,70)],.5),noise(.05,300,2400,dec(8),.22)),.14),.85)
    sc=[67,69,72,74,76,79,81,84]
    for i,n in enumerate(sc):
        ev=[(0,.5,KAL,n,96),(0,.5,MAR,n,84),(.07,.5,KAL,n+7 if n not in(69,76,81) else n+5,80),(.14,.6,GLO,n+12,44+i*5)]
        if i>=3: ev+=[(.21,.6,GLO,n+16 if n in(72,79,84) else n+15,46+i*4)]
        save(f'combo{i+1}',R(play(ev,1.2),.22,.8),.62)
    save('reveal',R(play([(i*.042,.3,MAR,n,62+i*4,-.6+i*.17) for i,n in enumerate([60,64,67,71,72,76,79,84])],1.),.2,.7),.5)
    save('line',R(play([(i*.06,.6,VIB,n,84) for i,n in enumerate([79,84,88])]+[(.18,.8,GLO,91,60)],1.4),.25,.9),.55)
    save('wave',R(play([(i*.034,.7,HARP,n,60+i*3,-.7+i*.1) for i,n in enumerate([60,62,64,67,69,72,74,76,79,81,84,86,88,91])]+[(.48,1,GLO,96,56)],1.9),.28,1.1),.62)
    up=lambda t:-5+11*t**.7
    save('err',R(mix(play([(0,.18,PIZ,41,118),(0,.18,PIZ,42,110),(0,.1,WBL,48,110)],.6),sine(.16,lambda t:190-90*t,dec(5),.25)),.12),.75)
    save('eek',R(play([(0,.20,OCA,83,92,0,up),(.24,.10,OCA,88,84),(.35,.10,OCA,86,78),(.46,.24,OCA,81,74,0,lambda t:1-6*t)],1.),.2,.5),.5)
    save('bump',R(play([(0,.35,PIZ,60,116,0,lambda t:7*np.sin(t*32)*np.exp(-3*t)),(0,.1,WBL,64,100)],.8),.12),.65)
    save('poof',R(mix(noise(.25,500,4200,lambda t:np.sin(np.pi*np.clip(t*1.1,0,1))**2*np.exp(-2*t),.30),sine(.13,lambda t:300+700*t,lambda t:np.sin(np.pi*t),.12)),.1),.4)
    save('giggle',R(play([(i*.085,.07,OCA,n,88) for i,n in enumerate([84,88,84,88,91])],.8),.2,.5),.42)
    save('flip',R(play([(0,.42,WHI,72,88,0,lambda t:-6+18*t),(.52,.1,WBL,60,100),(.52,.2,MAR,60,100),(.56,.5,GLO,96,60)],1.3),.2,.6),.5)
    save('dizzy',R(play([(0,.9,WHI,79,80,0,lambda t:4*np.sin(t*24)-5*t)],1.3),.2,.6),.38)
    save('hint',R(play([(0,.6,BOX,79,90),(.09,.6,BOX,86,86),(.18,.9,BOX,91,80)],1.7),.3,1.),.5)
    save('undo',R(play([(0,.1,PIZ,72,84),(.06,.1,PIZ,67,76)],.4),.1),.45)
    save('sleepy',R(play([(0,.5,OCA,76,60,0,lambda t:-7*t)],.9),.2),.25)
    for i,n in enumerate([72,76,79]): save(f'star{i+1}',R(play([(0,.6,GLO,n+12,96),(0,.4,MAR,n,110),(0,.5,XYL,n,70),(.05,.7,GLO,n+19,60)]+([(0,1.2,XBELL,96,60)] if i==2 else []),1.7),.3,1.),.68)
    save('over',R(play([(0,.26,CLA,67,84),(.28,.26,CLA,66,82),(.56,.26,CLA,65,80),(.84,.9,CLA,64,82,0,lambda t:-1.5*t+.35*np.sin(t*34)),(0,.2,PIZ,48,84),(.28,.2,PIZ,47,82),(.56,.2,PIZ,46,82),(.84,.3,PIZ,45,90),(.84,.3,PIZ,33,90)],2.3),.24,1.),.6)
    save('reward',R(play([(i*.03,.9,HARP,60+n,70) for i,n in enumerate([0,4,7,11,12,16,19,23,24,28,31])]+[(.36,1.4,XBELL,84,80),(.36,1.2,VIB,76,84),(.36,1.2,VIB,79,84),(.36,1.2,VIB,84,84)],2.4),.3,1.3),.6)
    # 120bpm 축하 연주
    b=.5; ev=[]
    mel=[(0,1,79),(1,.5,76),(1.5,.5,79),(2,1,84),(3,.5,83),(3.5,.5,84),(4,1,86),(5,.5,84),(5.5,.5,81),(6,1.5,83),(7.5,.5,79),(8,1,88),(9,.5,86),(9.5,.5,84),(10,1,81),(11,.5,84),(11.5,.5,86),(12,.75,84),(12.75,.75,79),(13.5,.5,83),(14,2,84)]
    for s,d,n in mel: ev+=[(s*b,d*b,XYL,n,88,.15),(s*b,d*b,MAR,n-12,92,-.15),(s*b,d*b,WHI,n,58,.1)]
    ch=[(48,(64,67,72)),(45,(64,69,72)),(41,(65,69,72)),(43,(62,67,71)),(48,(64,67,72)),(41,(65,69,72)),(43,(65,67,71)),(48,(64,67,72))]
    for i,(r,c) in enumerate(ch):
        for q in (0,1): 
            ev.append(((i*2+q)*b,.3,BASS,r-12 if q==0 else r-5,100))
            for k,n in enumerate(c): ev.append(((i*2+q+.5)*b+k*.008,.18,UKE,n,84,-.4))
            ev.append(((i*2+q+.5)*b,.1,(120,0),39,64,.2)); ev.append(((i*2+q)*b,.1,(120,0),36,84)); ev.append(((i*2+q)*b,.1,(120,0),82,60,.3)); ev.append(((i*2+q+.5)*b,.1,(120,0),82,74,.3))
    ev+=[(0,1.5,(120,0),49,58),(7.0,1.2,XBELL,84,84)]
    save('clear',R(play(ev,9.0),.2,.9),.72,kb=128,fade=.6)
# ---------- 배경음악 ----------
def loop(ev,L,name,hall=.24,peak=.6):
    # 한 바퀴 더 연주해 잔향까지 맞물리게 자르고, 앞뒤 여유를 붙여 어디서 끊어도 이어지게 한다
    tot=ev+[(e[0]+L,*e[1:]) for e in ev]+[(e[0]+2*L,*e[1:]) for e in ev if e[0]<2]
    x=verb(play(tot,2*L+2,-6),1.6,hall,lp=4200); n=int(round(L*SR)); one=x[n:2*n]; pre=int(.2*SR); y=np.concatenate([one[-pre:],one,one[:pre]])
    print(name,'loop',L,save(name,y,peak,trim=False,kb=112,fade=.002))
def song(winter=False,bpm=88):
    b=60/bpm; r=np.random.default_rng(5); ev=[]; hum=lambda:float(r.uniform(-.008,.008))
    add=lambda bt,d,ins,n,v,p=0: ev.append((max(0,bt*b+hum()+.01),d*b,ins,n,int(np.clip(v+r.integers(-5,6),20,120)),p))
    LEAD=BOX if winter else KAL; SEC=XBELL if winter else VIB; ACC=HARP if winter else UKE
    A=[('C',48,(64,67,71,74)),('Am',45,(64,67,69,72)),('F',41,(65,69,72,76)),('G',43,(62,67,71,74)),('Em',40,(64,67,71,74)),('Am',45,(64,69,72,76)),('Dm',38,(65,69,72,74)),('G',43,(65,67,71,74))]
    A2=A[:4]+[('F',41,(65,69,72,76)),('Em',40,(64,67,71,74)),('Dm',38,(65,69,72,77)),('C',48,(64,67,72,76))]
    B=[('F',41,(65,69,72,76)),('G',43,(62,67,71,74)),('Em',40,(64,67,71,74)),('Am',45,(64,69,72,76)),('F',41,(65,69,72,76)),('Fm',41,(65,68,72,75)),('C',48,(64,67,72,76)),('G',43,(65,67,71,74))]
    m1=[(0,1.5,76),(1.5,.5,79),(2,2,83),(4,1.5,81),(5.5,.5,79),(6,2,76),(8,1.5,77),(9.5,.5,76),(10,1,77),(11,1,81),(12,3,79),(16,1.5,79),(17.5,.5,83),(18,2,86),(20,1,84),(21,1,83),(22,2,81),(24,1,77),(25,1,79),(26,1,81),(27,1,84),(28,3,83)]
    m2=[q for q in m1 if q[0]<16]+[(16,1.5,81),(17.5,.5,84),(18,2,88),(20,1,86),(21,1,84),(22,2,83),(24,1,81),(25,1,77),(26,1,79),(27,1,74),(28,3,72)]
    m3=[(0,1,84),(1,1,81),(2,2,77),(4,1,86),(5,1,83),(6,2,79),(8,1,83),(9,1,79),(10,2,76),(12,1,84),(13,1,81),(14,2,76),(16,1,77),(17,1,81),(18,1,84),(19,1,88),(20,2,87),(22,2,84),(24,2,83),(26,2,79),(28,1.5,81),(29.5,.5,79),(30,2,77)]
    for bi,(prog,mel) in enumerate([(A,m1),(A2,m2),(B,m3),(A2,m2)]):
        o=bi*32
        for s,d,n in mel:
            add(o+s,d,LEAD,n,82); 
            if bi in(1,3): add(o+s,d,SEC,n-12,44,.35)
            if bi==2: add(o+s,d,FLU,n-12,40,-.2)
        for i,(_,root,c) in enumerate(prog):
            t=o+i*4; add(t,1.7,BASS,root-12 if root>43 else root,70); add(t+2.5,1.2,BASS,(root-12 if root>43 else root)+7,54)
            for k,n in enumerate([c[0],c[2],c[1],c[3],c[2],c[1],c[3],c[2]]): add(t+k*.5,.9,ACC,n,46 if k%2 else 54,-.35)
            for n in c[:3]: ev.append((t*b,3.9*b,STR,n,26 if bi<1 else 34,.1))
            if bi>0:
                for k in range(8): add(t+k*.5,.1,(120,40),82,34 if k%2==0 else 46,.45)
                add(t+1,.1,WBL,76,26,.5); add(t+3,.1,WBL,72,30,.5)
            if winter:
                for k in range(4): add(t+k,.1,(120,48),83,30 if k%2 else 44,.4)
    loop(ev,128*b,'bgm_winter' if winter else 'bgm_main')
def speed(bpm=138):
    b=60/bpm; ev=[]; pr=[(45,(64,69,72)),(41,(65,69,72)),(48,(64,67,72)),(43,(62,67,71))]*3+[(38,(65,69,74)),(41,(65,69,72)),(40,(64,68,71)),(40,(64,68,74))]
    riff=[[76,0,76,74,72,0,69,0],[77,0,76,0,72,69,72,0],[79,0,79,76,74,0,72,0],[74,0,71,0,74,76,79,0]]*3+[[77,0,76,74,77,0,81,0],[84,0,81,0,77,0,81,0],[80,0,83,0,80,76,80,0],[83,0,86,0,83,80,76,0]]
    for i,(r,c) in enumerate(pr):
        for k in range(8):
            t=(i*4+k*.5)*b
            if riff[i][k]: ev.append((t,.4*b,XYL if i>=4 else MAR,riff[i][k],84)); 
            if riff[i][k] and i>=8: ev.append((t,.4*b,MAR,riff[i][k]-12,74,.3))
            ev.append((t,.3*b,PIZ,c[k%3],62,-.4)); ev.append((t,.1,(120,40),82,50 if k%2 else 38,.4))
        for q in range(4): ev.append(((i*4+q)*b,.6*b,BASS,r+(12 if q%2 else 0)-(12 if r>43 else 0),86)); ev.append(((i*4+q)*b,.1,(120,0),36,56)); 
        for q in (1,3): ev.append(((i*4+q)*b,.1,(120,0),39,48,.1)); 
    loop(ev,64*b,'bgm_speed',.14)
if __name__=='__main__': sfx(); song(); song(True); speed()
