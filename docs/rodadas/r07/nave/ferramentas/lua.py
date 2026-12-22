import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
B='E:/nave/baixados/nasa/'; O='E:/nave/projeto/assets/lua/'; T='E:/nave/tmp/'
c=Image.open(B+'lua_cor_27k.tif').convert('RGB'); W,H=c.size; print(W,H)
c.resize((8192,4096),Image.LANCZOS).save(O+'mundo.jpg',quality=94)
def rec(l0,l1,b0,b1): g=W/360; return (int((l0+180)*g),int((90-b1)*g),int((l1+180)*g),int((90-b0)*g))
c.crop(rec(-104,-44,-10,50)).save(O+'regiao.jpg',quality=95)
h=np.asarray(Image.open(B+'lua_relevo_64.tif')); print(h.shape,h.dtype,h.min(),h.max())
g=64; y0,y1,x0,x1=int((90-50)*g),int((90+10)*g),int((180-104)*g),int((180-44)*g); r=h[y0:y1,x0:x1]; print('regiao',r.shape,r.min(),r.max()); r.astype('<u2').tofile(O+'relevo_regiao.bin')
m=h[:h.shape[0]//4*4,:h.shape[1]//4*4].reshape(h.shape[0]//4,4,h.shape[1]//4,4).mean((1,3)); print('mundo',m.shape); np.round(m).astype('<u2').tofile(O+'relevo_mundo.bin')
# prévia com luz rasante do leste, de -104..-44 / -10..50
z=r.astype(np.float32)*.5; z=z[::2,::2]; d=2*1737400*np.pi/180/64; gx=np.gradient(z,axis=1)/d/np.cos(np.linspace(np.radians(50),np.radians(-10),z.shape[0]))[:,None]; gy=np.gradient(z,axis=0)/d
s=np.clip((gx*-.98*3+.2)/np.sqrt(1+9*gx*gx+9*gy*gy)*3.4,0,1); cc=np.asarray(c.crop(rec(-104,-44,-10,50)).resize((z.shape[1],z.shape[0])),np.float32)/255
Image.fromarray((np.clip(s[...,None]*cc**.8*1.6,0,1)*255).astype(np.uint8)).save(T+'lua_previa.jpg',quality=90)