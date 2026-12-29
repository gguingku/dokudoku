import cv2,numpy as np,os,shutil
from multiprocessing import Pool
from e import G
Z=np.load('gm.npz');M=Z['m'];P=Z['p'];N=len(M)
def soft(i):
    s=np.zeros((1280,720),np.float32);w=0
    for j in range(max(0,i-1),min(N,i+2)):
        d=P[i]-P[j];s+=cv2.warpAffine(M[j].astype(np.float32)/255,np.float32([[1,0,d[0]],[0,1,d[1]]]),(720,1280));w+=1
    s=np.clip((s/w-.3)/.35,0,1)
    t=i+48
    if t<77:
        x,y=P[i];o=np.zeros((1280,720),np.float32);cv2.ellipse(o,(int(x+210),int(y+325)),(int(np.interp(t,[56,66],[205,222])),int(np.interp(t,[54,60,66,73,76],[160,166,192,214,235]))),0,0,360,1.,-1);s=s*cv2.GaussianBlur(o,(0,0),5)
    return cv2.GaussianBlur(s,(0,0),2.2)
B=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
def star(im,cx,cy,r,a):
    y,x=np.mgrid[0:1280,0:720].astype(np.float32);dx=np.abs(x-cx);dy=np.abs(y-cy)
    v=np.exp(-dx/(r*.30))*np.exp(-(dy/(r*.045))**2)+np.exp(-dy/(r*.30))*np.exp(-(dx/(r*.045))**2)+.8*np.exp(-(dx*dx+dy*dy)/(r*.13)**2)
    return im+a*np.clip(v,0,1.2)[...,None]*np.float32([.78,.95,1.0])
def job(t):
    f=G(t)
    if t>=50:
        i=t-48;k=min(1,(t-50)/10.);m=soft(i);x,y=P[i];g=(f/255.).astype(np.float32);L=g.max(2)
        # 얼굴 선, 눈, 반짝임은 빼고 몸의 밝기 흐름만 구한다
        ok=m*np.clip((L-(.32-.2*np.clip((np.arange(1280)[:,None]-(P[i][1]+390))/40,0,1)))/.12,0,1).astype(np.float32)*np.clip((.97-L)/.05,.05,1)
        den=B(ok,22)+1e-3;base=np.dstack([B(g[...,c]*ok,22)/den for c in range(3)])
        yy=np.clip((np.arange(1280,dtype=np.float32)-(y+170))/380,0,1)[:,None,None]
        tgt=np.float32([.44,.84,1.0])*(1-yy)+np.float32([.17,.64,.98])*yy
        bl=base.max(2,keepdims=True); tgt=tgt*(.80+.20*np.clip(bl/.8,0,1))
        ratio=np.clip(tgt/np.maximum(base,.05),.5,2.4)
        low=np.clip((yy[...,0]-.56)/.12,0,1); dark=(np.clip((L-.20)/.28,0,1)*(1-low)+np.clip((L-.08)/.14,0,1)*low)[...,None]  # 어두운 눈과 입은 그대로
        h=g*(1+(ratio-1)*dark)
        h=np.where(h>.85,.85+.15*np.tanh((h-.85)/.15),h)
        w=(m*k*.88)[...,None];o=g*(1-w)+h*w
        gl=(B(m,14)*.10+B(m,55)*.30)*k*(.9+.1*np.sin(t*.35)); gl=gl*(1-.72*m)
        gl*=.35+.65*np.clip(L/.3,0,1)*1.0
        add=gl[...,None]*np.float32([.25,.72,1.0]);o=1-(1-np.clip(o,0,1))*(1-add)
        for (dx,dy,r,s,p) in ((82,215,60,62,16),(352,320,46,70,16),(130,470,40,76,14),(330,200,54,80,16),(62,330,42,86,14),(300,500,44,70,12)):
            q=(t-s)/p
            if 0<q<1:o=star(o,x+dx,y+dy,r*(.6+.4*np.sin(np.pi*q)),.95*np.sin(np.pi*q)**1.5)
        f=(np.clip(o,0,1)*255).round().astype(np.uint8)
    cv2.imwrite(f'go/{t:03d}.png',f)
if __name__=='__main__':
    shutil.rmtree('go',ignore_errors=True);os.mkdir('go')
    with Pool(4) as p:p.map(job,range(1,97))
    T=(54,60,66,72,78,84,94)
    cv2.imwrite('gr.png',cv2.resize(np.vstack([np.hstack([cv2.imread(f'{d}/{t:03d}.png')[200:1100,60:680] for t in T]) for d in('g','go')]),None,fx=.45,fy=.45,interpolation=3))
