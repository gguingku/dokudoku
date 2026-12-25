# 트레이 합성·축소판·타일 결
import sys; sys.path.insert(0,'/home/claude/work')
import numpy as np, cv2, os
from wood import wood
A='/home/claude/dokudoku/www/assets/'; O='/home/claude/work/out/'
for k in ('birch','walnut','cherry','hinoki','bamboo','mahogany'):
    if not os.path.exists(O+f'tray_{k}.png'): print('skip',k); continue
    bg=cv2.imread(f'/home/claude/work/orig_{k}.jpg'); bg=cv2.resize(bg,(1080,1920),interpolation=cv2.INTER_LANCZOS4); bg=cv2.addWeighted(bg,1.5,cv2.GaussianBlur(bg,(0,0),1.6),-.5,0).astype(np.float32)
    if k in('cherry','mahogany','bamboo','walnut'):
        g=bg.mean(2,keepdims=True); bg=g+(bg-g)*{'cherry':.55,'mahogany':.8,'bamboo':.8,'walnut':.9}[k]; bg=bg*(1.05 if k=='cherry' else 1)
    t=cv2.imread(O+f'tray_{k}.png',-1).astype(np.float32); a=t[...,3]/255
    sh=np.zeros_like(a); 
    for dx,dy,bl,op in((10,16,18,.42),(4,6,5,.35)): sh=np.maximum(sh,cv2.GaussianBlur(cv2.warpAffine(a,np.float32([[1,0,dx],[0,1,dy]]),(1080,1920)),(0,0),bl)*op)
    bg=bg*(1-sh[...,None]*np.array([.92,.85,.8])); rgb=t[...,:3]/np.maximum(a,1e-3)[...,None]
    if k=='birch': g=rgb.mean(2,keepdims=True); rgb=g+(rgb-g)*.86
    out=np.clip(bg*(1-a[...,None])+rgb*a[...,None],0,255).astype(np.uint8)
    cv2.imwrite(A+f'tray_{k}.jpg',out,[1,86,2,1]); th=cv2.resize(out[240:1700],(300,int(1460*300/1080)),interpolation=cv2.INTER_AREA); cv2.imwrite(A+f'thumb_{k}.jpg',th[:300],[1,90])
g=wood(768,768,[255,255,255],[196,140,96],34,6,.45,.12,wob=.03); cv2.imwrite(A+'tile_grain.jpg',g[...,::-1],[1,88])
