import cv2,numpy as np
from multiprocessing import Pool
G=lambda i:cv2.imread(f'g/{i:03d}.png')
def tr():
    P={96:None};f=G(96);p=(150,470)
    ref=f[440:640,150:570];x,y=150,440;P={96:(x,y)}
    for t in range(95,47,-1):
        g=G(t);y0=max(0,y-60);x0=max(0,x-30);r=cv2.matchTemplate(g[y0:y+260,x0:x+450],ref,cv2.TM_CCOEFF_NORMED);_,v,_,q=cv2.minMaxLoc(r)
        x,y=x0+q[0],y0+q[1];P[t]=(x,y);ref=g[y:y+200,x:x+420]
    return P
if __name__=='__main__':
    P=tr();print(P)
    r=[]
    for t in (48,54,60,66,72,78,84,90,96):
        g=G(t).copy();x,y=P[t];cv2.rectangle(g,(x,y),(x+420,y+200),(255,0,0),3);cv2.ellipse(g,(x+210,y+250),(200,185),0,0,360,(0,0,255),3);r.append(g[150:1150])
    cv2.imwrite('e.png',cv2.resize(np.hstack(r),None,fx=.3,fy=.3))
