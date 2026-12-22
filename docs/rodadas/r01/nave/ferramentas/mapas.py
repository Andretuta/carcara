import numpy as np, os, json
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
Image.MAX_IMAGE_PIXELS=None
B='E:/nave/baixados/'; O='E:/nave/projeto/assets/'; os.makedirs(O+'terra',exist_ok=True); os.makedirs(O+'lua',exist_ok=True)
for n in ['lua_cor_16k.tif','lua_cor_27k.tif','lua_relevo_64.tif','nuvens_8k.jpg','terra_21k.jpg','terra_B2_500m.jpg','terra_noite.jpg']:
    im=Image.open(B+'nasa/'+n); print(n,im.size,im.mode)
# ---- nuvens do ciclone: 60x60 graus (lon -75..-15, lat -50..10), 16384 px em 4 partes
tot={}
for k in ['NO','NE','SO','SE']:
    a=np.asarray(Image.open(f'{B}nasa/ciclone/{k}.jpg').convert('RGB'),np.float32)/255
    m=a.min(2); M=a.max(2); sat=(M-m)/np.maximum(M,.05)
    c=np.clip((m-.17)/.70,0,1)*np.clip(1.25-sat*1.6,0,1); tot[k]=c.mean()
    Image.fromarray((np.clip(c,0,1)**.8*255).astype(np.uint8)).save(f'{O}terra/nuvem_{k}.jpg',quality=93)
print('cobertura',tot)
# ---- mundo em duas metades de 8192
w=Image.open(B+'nasa/terra_21k.jpg').convert('RGB'); W,Hh=w.size
for i,k in enumerate('OL'): w.crop((i*W//2,0,(i+1)*W//2,Hh)).resize((8192,8192),Image.LANCZOS).save(f'{O}terra/mundo_{k}.jpg',quality=93)
# ---- Brasil a 500 m: lon -65..-30, lat 0..-35
b=Image.open(B+'nasa/terra_B2_500m.jpg').convert('RGB'); g=b.size[0]/90; cx=(int((90-65)*g),0,int((90-30)*g),int(35*g)); br=b.crop(cx); print('brasil',br.size); br=br.resize((8192,8192),Image.LANCZOS); br.save(O+'terra/brasil.jpg',quality=94)
# ---- São Paulo a 37 m: lon -48..-45, lat -25..-22, casado em cor com o Brasil a 500 m
s=np.zeros((8192,8192,3),np.float32)
for i in (0,1):
    for j in (0,1): s[(1-j)*4096:(2-j)*4096,i*4096:(i+1)*4096]=np.asarray(Image.open(f'{B}s2/t{i}_{j}.jpg').convert('RGB'),np.float32)/255
A=np.asarray(br,np.float32)/255; e=8192/35; y0,y1,x0,x1=[int(round(v*e)) for v in (22,25,17,20)]; r=A[y0:y1,x0:x1]
lin=lambda x:np.power(x,2.2); s=lin(s); r=lin(r); p=np.stack([zoom(gaussian_filter(r[...,c],14),8192/r.shape[0],order=1)[:8192,:8192] for c in range(3)],2)
peq=np.asarray(Image.fromarray((np.power(s,1/2.2)*255).astype(np.uint8)).resize((512,512),Image.BOX),np.float32)/255; q=np.stack([zoom(gaussian_filter(lin(peq)[...,c],10.5),16,order=1) for c in range(3)],2)
k=np.clip((p+.004)/(q+.004),.4,3); f=np.clip(s*(k*.75+.25*k.mean()),0,1); print('ganho',k.mean((0,1)))
Image.fromarray((np.power(f,1/2.2)*255).astype(np.uint8)).save(O+'terra/sp.jpg',quality=93)
# ---- noite e nuvens do mundo
Image.open(B+'nasa/terra_noite.jpg').convert('RGB').resize((8192,4096),Image.LANCZOS).save(O+'terra/noite.jpg',quality=93)
Image.open(B+'nasa/nuvens_8k.jpg').convert('L').save(O+'terra/nuvens.jpg',quality=94)
Image.open(B+'nasa/via_lactea_8k.jpg').convert('RGB').save(O+'terra/via.jpg',quality=93)