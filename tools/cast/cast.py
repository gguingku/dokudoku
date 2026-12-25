import numpy as np, cv2, json, os, math
A='/home/claude/dokudoku/www/assets/'; O='/home/claude/work/out/'; D=A+'cast/'; os.makedirs(D,exist_ok=True)
def load(p): return cv2.imread(p,-1).astype(np.float32)
def save(p,im,q=90): cv2.imwrite(p,np.clip(im,0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q] if p.endswith('webp') else [])
def grade(im,g=1.0,sat=1.0,gam=1.0,warm=(1,1,1)):
    c=im[...,:3]/255; c=np.power(np.clip(c,0,1),gam)*g*np.array(warm[::-1]); l=c.mean(2,keepdims=True); c=l+(c-l)*sat; hi=.92; c=np.where(c>hi,hi+(1-hi)*(1-np.exp(-(c-hi)/(1-hi))),c); im=im.copy(); im[...,:3]=c*255; return im
def defringe(im,er=1):
    a=im[...,3]; k=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(3,3)); core=(cv2.erode(a,k,iterations=2+er)>250).astype(np.uint8)
    # 가장자리 색을 안쪽 색으로 채워 회색 테두리 제거
    dist,lab=cv2.distanceTransformWithLabels(1-core,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    ys,xs=np.nonzero(core); lut=np.zeros((lab.max()+1,3),np.float32); lut[lab[ys,xs]]=im[ys,xs,:3]; fill=lut[lab]
    fill=cv2.GaussianBlur(fill,(0,0),1.0); w=np.clip(dist/2,0,1)[...,None]; im=im.copy(); im[...,:3]=im[...,:3]*(1-w)+fill*w
    if er: im[...,3]=cv2.GaussianBlur(cv2.erode(a,k,iterations=er),(0,0),.7)
    return im
def inpaint(im,spots):
    h,w=im.shape[:2]; m=np.zeros((h,w),np.uint8)
    for x,y,rx,ry in spots: cv2.ellipse(m,(int(x*w),int(y*h)),(int(math.ceil(rx*w)),int(math.ceil(ry*h))),0,0,360,255,-1)
    b=cv2.inpaint(np.clip(im[...,:3],0,255).astype(np.uint8),m,5,cv2.INPAINT_TELEA); s=cv2.GaussianBlur((m>0).astype(np.float32),(0,0),1.2)[...,None]; s=np.maximum(s,(m>0)[...,None])
    im=im.copy(); im[...,:3]=im[...,:3]*(1-s)+b*s; return im
P=lambda x,y,cx=0,cy=0:((x-cx)/480,(y-cy)/480)
C={
 'acorn':dict(src=O+'acorn.png',eyes=[(.365,.622),(.635,.622)],mouth=(.5,.668),e=.044,ms=.205,body=.83,leg=.13,hip=.13,arm=(.40,.40),limb='',blush=1),
 'mushroom':dict(eyes=[(.40,.735),(.60,.735)],mouth=(.5,.775),e=.034,ms=.14,body=.92,arm=(.24,.24),limb='',blush=1),
 'pinecone':dict(eyes=[(.385,.50),(.595,.50)],mouth=(.49,.575),e=.042,ms=.18,body=.90,arm=(.42,.40),limb='#E2B27C',ivory=1),
 'maple':dict(eyes=[(.38,.50),(.585,.545)],mouth=(.455,.595),e=.042,ms=.17,body=.80,leg=.13,hip=.12,arm=(.36,.42),limb='#EBB07C',ivory=1),
 'blossom':dict(eyes=[(.255,.535),(.47,.555)],mouth=(.355,.625),e=.034,ms=.15,body=.80,leg=.13,hip=.10,arm=(.36,.40),limb='#FBD3D6',fixed=1),
 'clover':dict(eyes=[(.365,.455),(.60,.455)],mouth=(.485,.525),e=.034,ms=.15,body=.92,arm=(.30,.48),limb='#CFE5C4',fixed=1),
 'snowflake':dict(eyes=[(.375,.445),(.595,.445)],mouth=(.485,.535),e=.036,ms=.15,body=.80,leg=.13,hip=.10,arm=(.34,.40),limb='#D6ECFA',fixed=1),
 'fox':dict(eyes=[P(142,161),P(221,169)],mouth=P(165,221),spots=[(12,15)]*2,e=.030,ms=.11,body=.94,arm=(.26,.42),limb='#F0A077',fixed=1,reach=.95),
 'hedgehog':dict(eyes=[P(77,271,0),P(195,287,0)],mouth=P(114,349),spots=[(13,18)]*2,e=.036,ms=.105,body=.92,arm=(.34,.24),limb='',fixed=1,keepblush=1),
 'owl':dict(eyes=[P(146,172),P(253,184)],mouth=P(188,262),spots=[(15,18)]*2,e=.044,ms=.13,body=.95,arm=(.42,.42),limb='#D9A877',fixed=1),
 'rabbit':dict(eyes=[P(155,221),P(241,236)],mouth=P(192,250),spots=[(11,15)]*2,e=.030,ms=.12,body=.95,arm=(.28,.28),limb='',keepblush=1,fixed=1),
 'snowman':dict(eyes=[P(210,207),P(270,207)],mouth=P(239,237),spots=[(10,11)]*2,e=.022,ms=.075,body=.97,arm=(.24,.36),limb='#F3F6FA',keepblush=1,fixed=1),
 'sunflower':dict(eyes=[P(198,211),P(276,211)],mouth=P(238,229),spots=[(9,11)]*2,more=[(238,234,19,10)],e=.028,ms=.115,body=.95,arm=(.30,.30),limb='#BFD79E',ivory=1),
}
N=384; out={}
for k,d in C.items():
    p=d.get('src') or A+(f'token_{k}.png'); im=load(p)
    if k=='acorn': im=grade(im,1.16,.94,.95,(1.0,1.0,1.02))
    if 'spots' in d:
        im=inpaint(im,[(x,y,rx/480,ry/480) for (x,y),(rx,ry) in zip(d['eyes'],d['spots'])]+[(x/480,y/480,rx/480,ry/480) for x,y,rx,ry in d.get('more',[])])
    if k=='maple':
        hsv=cv2.cvtColor(np.clip(im[...,:3],0,255).astype(np.uint8),cv2.COLOR_BGR2HSV); bad=(hsv[...,1]<70)&(hsv[...,2]>120); bad=cv2.dilate(bad.astype(np.uint8),np.ones((3,3)),iterations=1); a=im[...,3]*(1-bad); n,l,st,_=cv2.connectedComponentsWithStats((a>40).astype(np.uint8)); big=1+np.argmax(st[1:,4]); a=a*(l==big); im[...,3]=cv2.GaussianBlur(a,(0,0),.8)
    if k!='acorn': im=defringe(im,1)
    ys,xs=np.nonzero(im[...,3]>60); x0,x1,y0,y1=xs.min(),xs.max()+1,ys.min(),ys.max()+1; H=y1-y0; W=x1-x0; S=max(H,W)*1.03
    cx=(x0+x1)/2; oy=y1-S*.99; ox=cx-S/2; sc=N/S
    pm=im.copy(); al=pm[...,3:]/255; pm[...,:3]*=al
    t=cv2.warpAffine(pm,np.float32([[sc,0,-ox*sc],[0,sc,-oy*sc]]),(N,N),flags=cv2.INTER_AREA if sc<1 else cv2.INTER_CUBIC); t=np.clip(t,0,255); al=np.maximum(t[...,3:]/255,1e-3); t[...,:3]=np.clip(t[...,:3]/al,0,255)
    if k!='acorn': b=cv2.GaussianBlur(t[...,:3],(0,0),1.4); t[...,:3]=np.clip(t[...,:3]*1.45-b*.45,0,255); t=grade(t,1.04,1.06)
    save(D+k+'.webp',t); h,w=im.shape[:2]; f=lambda q:((q[0]*w-ox)/S,(q[1]*h-oy)/S)
    a,b=f(d['eyes'][0]),f(d['eyes'][1]); m=f(d['mouth']); z=w/S; ex,ey=(a[0]+b[0])/2,(a[1]+b[1])/2; R=lambda v:round(float(v),4)
    tilt=math.atan2(b[1]-a[1],b[0]-a[0]); dx,dy=m[0]-ex,m[1]-ey; mx=ex+dx*math.cos(-tilt)-dy*math.sin(-tilt); my=ey+dx*math.sin(-tilt)+dy*math.cos(-tilt)
    o=dict(img=f'assets/cast/{k}.webp',body=d['body'],arm=d['arm'],limb=d['limb'],face=dict(x=R(ex),y=R(ey),gap=R(math.hypot(b[0]-a[0],b[1]-a[1])/2),tilt=R(tilt),eye=R(d['e']*z*(1 if k=='acorn' else 1.22)),mouth=dict(x=R(mx),y=R(my),s=R(d['ms']*z*(1 if k=='acorn' else 1.12)))))
    for q in ('leg','hip','reach'):
        if q in d: o[q]=d[q]
    if d.get('ivory'): o['face']['ivory']=True
    if d.get('keepblush'): o['face']['blush']=.0
    if d.get('fixed'): o['fixedNose']=True
    out[k]=o
open('/home/claude/dokudoku/www/js/castData.js','w').write('// 캐릭터별 얼굴·팔다리 위치 (tools/cast/cast.py가 만든 값)\nexport const CAST = '+json.dumps(out,indent=1)+';\n')
for n in ('hand','fist','foot'): save(A+f'limb_{n}.png',cv2.resize(grade(load(O+n+'.png'),1.18,.95,.95,(1,1,1.02)),(128,128),interpolation=cv2.INTER_AREA))
save(A+'star_gold.png',cv2.resize(grade(load(O+'star.png'),1.12,1.1),(160,160),interpolation=cv2.INTER_AREA))
