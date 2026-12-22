# Complemento de mapas.py: máscara de nuvens com relevo preservado no branco e Grande São Paulo a 10 m por pixel.
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom
Image.MAX_IMAGE_PIXELS=None
B='E:/nave/baixados/'; O='E:/nave/projeto/assets/terra/'
for k in ['NO','NE','SO','SE']:
    a=np.asarray(Image.open(f'{B}nasa/ciclone/{k}.jpg').convert('RGB'),np.float32)/255
    m=a.min(2); M=a.max(2); sat=(M-m)/np.maximum(M,.05); c=np.clip((m-.15)/.85,0,1)*np.clip(1.25-sat*1.6,0,1)
    print(k,np.percentile(c,[10,50,75,90,99]).round(3)); Image.fromarray((c*255).astype(np.uint8)).save(f'{O}nuvem_{k}.jpg',quality=93)
s=np.zeros((8192,8192,3),np.float32)
for i in (0,1):
    for j in (0,1): s[(1-j)*4096:(2-j)*4096,i*4096:(i+1)*4096]=np.asarray(Image.open(f'{B}s2/p{i}_{j}.jpg').convert('RGB'),np.float32)/255
R=Image.open(O+'sp.jpg'); e=8192/3; cx=[int(round(v*e)) for v in (.94,1.16,1.74,1.96)]   # lon -47.06..-46.26, lat -23.16..-23.96
r=np.asarray(R.crop(cx),np.float32)/255; lin=lambda x:np.power(x,2.2); up=lambda x,n:np.stack([zoom(x[...,c],n/x.shape[0],order=1)[:n,:n] for c in range(3)],2)
r=lin(np.asarray(Image.fromarray((r*255).astype(np.uint8)).resize((512,512),Image.BOX),np.float32)/255); q=lin(np.asarray(Image.fromarray((s*255).astype(np.uint8)).resize((512,512),Image.BOX),np.float32)/255)
g=lambda x:np.stack([gaussian_filter(x[...,c],12) for c in range(3)],2); k=np.clip((g(r)+.003)/(g(q)+.003),.3,3); print('ganho',k.mean((0,1)))
f=np.clip(lin(s)*up(k,8192),0,1); Image.fromarray((np.power(f,1/2.2)*255).astype(np.uint8)).save(O+'sp10.jpg',quality=92)
