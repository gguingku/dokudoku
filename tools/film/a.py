import cv2,numpy as np
L=lambda i:cv2.imread(f'f{i:03d}.png')
# 카메라 움직임: 하늘과 나무 윗부분, 바닥 아래쪽 특징점
def warp(a,b): # a를 b에 맞춤
    m=np.zeros((1280,720),np.uint8);m[0:250]=255;m[900:1250]=255;m[250:900,560:]=0
    o=cv2.SIFT_create(3000);ka,da=o.detectAndCompute(cv2.cvtColor(a,6),m);kb,db=o.detectAndCompute(cv2.cvtColor(b,6),m)
    g=[x for x,y in cv2.BFMatcher().knnMatch(da,db,k=2) if x.distance<.7*y.distance]
    M,inl=cv2.estimateAffinePartial2D(np.float32([ka[x.queryIdx].pt for x in g]),np.float32([kb[x.trainIdx].pt for x in g]),ransacReprojThreshold=1.5)
    return M,int(inl.sum()),len(g)
if __name__=='__main__':
    for t in (24,42,60,70): print(t,*[np.round(v,3).tolist() if hasattr(v,'tolist') else v for v in warp(L(t),L(47))])
    for t in range(40,56):
        f=L(t);W=f[230:960,100:560];cv2.imwrite(f'c{t}.png',W)
    r=[np.hstack([cv2.imread(f'c{t}.png') for t in R]) for R in (range(40,48),range(48,56))]
    cv2.imwrite('c.png',cv2.resize(np.vstack(r),None,fx=.5,fy=.5))
