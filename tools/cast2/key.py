"""파란 배경의 도토리 네 표정을 투명 배경으로 자르기. python3 key.py <낼 폴더>"""
from PIL import Image
import numpy as np
from scipy import ndimage as N
D='/mnt/project-files/도쿠도쿠_새그림/후보/'
out=__import__('sys').argv[1]+'/';import os;os.makedirs(out,exist_ok=True)
for n,k in {'왼쪽위':'smile','오른쪽위':'happy','왼쪽아래':'plead','오른쪽아래':'laugh'}.items():
  a=np.asarray(Image.open(D+f'후보1_{n}.png')).astype(float)
  ex=a[...,2]-np.maximum(a[...,0],a[...,1])
  al=np.clip(1-ex/225,0,1)
  # interior solid
  solid=N.binary_erosion(al>.6,iterations=2);al[solid]=1
  lab,m=N.label(al>.3);sz=N.sum(np.ones_like(al),lab,range(1,m+1));keep=N.binary_dilation(lab==1+np.argmax(sz),iterations=3);al*=keep
  # colour from nearest solid interior, for edge pixels
  core=N.binary_erosion(al>.98,iterations=2)
  idx=N.distance_transform_edt(~core,return_distances=False,return_indices=True)
  rgb=a[idx[0],idx[1]]
  al=np.clip((al-.06)/.9,0,1)
  im=Image.fromarray(np.dstack([rgb,al*255]).astype('uint8'));im.save(out+k+'.png');print(k,im.getbbox())
