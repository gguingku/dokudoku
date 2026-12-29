import cv2,numpy as np
from multiprocessing import Pool
from e import G,tr
def mk(a):
    t,(x,y)=a;f=G(t);X0,Y0=max(0,x-60),y+60;c=f[Y0:Y0+640,X0:X0+560];s=.5;c=cv2.resize(c,None,fx=s,fy=s,interpolation=cv2.INTER_AREA)
    m=np.full(c.shape[:2],2,np.uint8);T=lambda px,py:(int((px-X0)*s),int((py-Y0)*s))
    cx,cy=x+210,y+375
    cv2.ellipse(m,T(cx,cy),(int(222*s),int(215*s)),0,0,360,3,-1)
    o=np.zeros_like(m);cv2.ellipse(o,T(cx,cy+20),(int(262*s),int(232*s)),0,0,360,1,-1);m[o==0]=0
    cv2.ellipse(m,T(cx,cy),(int(170*s),int(140*s)),0,0,360,1,-1)
    cv2.ellipse(m,T(x+210,y+115),(int(185*s),int(48*s)),0,0,360,0,-1)
    H=cv2.cvtColor(cv2.GaussianBlur(c,(0,0),1.5),40);yyy,xxx=np.mgrid[0:c.shape[0],0:c.shape[1]]
    inn=((xxx/s+X0-cx)/200)**2+((yyy/s+Y0-(cy-10))/205)**2<1
    m[inn&(H[...,0]>=19)&(H[...,0]<=32)&(H[...,2]>120)&(m!=0)]=1
    m[(H[...,0]<=14)&(H[...,1]>120)&(yyy/s+Y0<y+215)]=0
    cv2.grabCut(c,m,None,np.zeros((1,65)),np.zeros((1,65)),5,cv2.GC_INIT_WITH_MASK)
    a=((m==1)|(m==3)).astype(np.uint8);a=cv2.morphologyEx(a,2,np.ones((5,5)));n,l,st,_=cv2.connectedComponentsWithStats(a);a=(l==1+st[1:,4].argmax()).astype(np.uint8);a=cv2.morphologyEx(a,3,np.ones((13,13)))
    F=np.zeros(f.shape[:2],np.uint8);b=cv2.resize(a*255,(c.shape[1]*2,c.shape[0]*2));h,w=b.shape;h=min(h,1280-Y0);w=min(w,720-X0);F[Y0:Y0+h,X0:X0+w]=b[:h,:w];return F
if __name__=='__main__':
    P=tr();T=list(range(48,97))
    with Pool(4) as p:M=p.map(mk,[(t,P[t]) for t in T])
    np.savez_compressed('gm.npz',m=np.array(M),p=np.array([P[t] for t in T]))
    r=[]
    for t in (50,53,56,59,62,65,68,71,74,77,80,84,88,96):
        g=G(t);g[M[t-48]<128]=(255,0,0);r.append(g[200:1100,60:680])
    cv2.imwrite('h.png',cv2.resize(np.vstack([np.hstack(r[:7]),np.hstack(r[7:])]),None,fx=.4,fy=.4))
