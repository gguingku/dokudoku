# 나뭇결 텍스처 생성기: 나이테 단면을 판재로 켠 모양을 계산
import numpy as np, cv2, sys
def fbm(shape, base, rng, octaves=4, wrap=False):
    h,w=shape; out=np.zeros((h,w),np.float32); amp=1
    gy,gx=base
    for o in range(octaves):
        ny,nx=max(2,int(gy*2**o)),max(2,int(gx*2**o))
        g=rng.standard_normal((ny,nx)).astype(np.float32)
        if wrap: g=np.pad(g,2,mode='wrap'); 
        else: g=np.pad(g,2,mode='reflect')
        ys=(np.arange(h)+.5)/h*ny+1.5; xs=(np.arange(w)+.5)/w*nx+1.5
        mx,my=np.meshgrid(xs.astype(np.float32),ys.astype(np.float32))
        out+=amp*cv2.remap(g,mx,my,cv2.INTER_CUBIC); amp*=.5
    return out/1.6
def wood(h,w,light,dark,seed=1,rings=9,contrast=.55,fiber=.10,cx=.42,wob=.06,wrap=False):
    """결 방향 = 세로"""
    rng=np.random.default_rng(seed)
    Y,X=np.mgrid[0:h,0:w].astype(np.float32); x=X/w; y=Y/h*(h/w)
    n1=fbm((h,w),(2,2),rng,3,wrap); n2=fbm((h,w),(3,9),rng,3,wrap)
    depth=.16+.10*np.cos(y*2.1+seed)+.05*n1
    d=np.sqrt((x-cx-.05*n1)**2+depth**2)+wob*.25*n2
    r=d*rings*2.2
    f=r-np.floor(r); ring=np.where(f<.82,(f/.82)**2.4,1-(f-.82)/.18)
    fib=fbm((h,w),(max(6,h//90),w//3),rng,2,wrap)
    pores=(fbm((h,w),(h//26,w//2),rng,1,wrap)>1.15).astype(np.float32)
    pores=cv2.GaussianBlur(pores,(0,0),.6)
    broad=fbm((h,w),(1,4),rng,2,wrap)
    t=np.clip(ring*contrast*(.75+.25*n1)+fiber*fib+.10*broad+.12*pores,0,1)[...,None]
    L=np.array(light,np.float32);D=np.array(dark,np.float32)
    return np.clip(L*(1-t)+D*t,0,255).astype(np.uint8)
def hx(s): return [int(s[i:i+2],16) for i in (1,3,5)]
SP={'birch':('#EBD5B4','#C9A478',.36,7,3),'walnut':('#8E6442','#4C3120',.62,10,8),'cherry':('#CF8A5C','#96502E',.46,8,5),
    'hinoki':('#F2DBB0','#D2A468',.44,13,11),'bamboo':('#DDCB8C','#AE9850',.30,5,14),'mahogany':('#97492F','#571F12',.55,11,21)}
if __name__=='__main__':
    for k,(l,d,c,r,s) in SP.items():
        im=wood(2048,2048,hx(l),hx(d),s,r,c); cv2.imwrite(f'bl/wood_{k}.png',im[...,::-1])
        im=wood(1024,2048,hx(l),hx(d),s+40,r*.7,c); cv2.imwrite(f'bl/rim_{k}.png',im[...,::-1])
    cv2.imwrite('bl/wood_maple.png',wood(1024,1024,hx('#F3D8AE'),hx('#D8AC74'),6,9,.30,.05)[...,::-1])
    cv2.imwrite('bl/wood_cap.png',wood(1024,1024,hx('#D4693F'),hx('#B24C28'),9,6,.35,.10)[...,::-1])
    s=np.hstack([cv2.resize(cv2.imread(f'bl/wood_{k}.png'),(330,330),interpolation=cv2.INTER_AREA) for k in SP]); cv2.imwrite('/home/claude/tmp/w.png',s)
