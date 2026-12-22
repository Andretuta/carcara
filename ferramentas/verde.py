# Verde que faltou no mapa de Sao Paulo: a mata do Trianon (no OSM ela e uma relacao e ficou de fora) e os gramados e bosques dos terrenos abertos junto ao Ibirapuera.
# le assets/sp (solo.webp, solo2.webp, sp.bin) e grava solo.webp com o verde a mais e verde.bin (x, y, z, 1), que a cena junta as arvores
import json,sys,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter,binary_opening,map_coordinates
Image.MAX_IMAGE_PIXELS=None
E,O=(sys.argv+['projeto/assets/sp/','projeto/assets-inspecao/'])[1:3] if len(sys.argv)>2 else ('projeto/assets/sp/','projeto/assets-inspecao/')
S,N=7000,8192; K=N/(2*S); J=json.load(open(E+'sp.json')); B=np.memmap(E+'sp.bin',np.uint8,'r'); f=lambda k,t=np.float32:np.frombuffer(B[J[k][0]:J[k][0]+J[k][1]*4].tobytes(),t)
a=np.asarray(Image.open(E+'solo.webp').convert('RGB')).copy(); p2=np.asarray(Image.open(E+'solo2.webp').convert('L')); rng=np.random.default_rng(11)
rua=Image.new('L',(N,N)); d=ImageDraw.Draw(rua); vN=f('vN',np.uint32).reshape(-1,3); vW=f('vW'); vC=f('vC').reshape(-1,3); i=0
for (n,c,_),w in zip(vN,vW): d.line([tuple(v) for v in (vC[i:i+n][:,[0,2]]+S)*K],fill=255,width=max(1,round((w+3.5)*K)),joint='curve'); i+=n
livre=(a[...,2]<46)&(a[...,1]<40)&(a[...,0]<90)&(p2<30)&(np.asarray(rua)==0)
def area(p): m=Image.new('L',(N,N)); ImageDraw.Draw(m).polygon([tuple(v) for v in (np.array(p)+S)*K],fill=1); return np.asarray(m)>0
tri=area([(-129,-25),(-8,76),(-181,255),(-283,148)])&livre
jan=binary_opening(area([(-750,1300),(950,1300),(950,2950),(-750,2950)])&livre,iterations=3)
r=lambda s:(lambda g:g/g.std())(gaussian_filter(rng.standard_normal((1100,1100)).astype(np.float32),s)); x0,z0=int((-750+S)*K),int((1300+S)*K); G=np.zeros((N,N),np.float32); H=G.copy(); G[z0:z0+1100,x0:x0+1100]=r(9); H[z0:z0+1100,x0:x0+1100]=r(7)
grama=tri|jan&(G>-.45); a[...,0]=np.where(grama,np.maximum(a[...,0],255),a[...,0])
def planta(m,passo,frac=1.):
    j,i=np.nonzero(m); k=rng.permutation(len(i)); x=(i[k]+rng.random(len(k)))/K-S; z=(j[k]+rng.random(len(k)))/K-S; c=np.floor(np.c_[x,z]/passo).astype(np.int64); _,u=np.unique(c[:,0]*100000+c[:,1],return_index=True); u=u[rng.random(len(u))<frac]; return np.c_[x[u],z[u]]
T=np.concatenate([planta(tri,5.6),planta(jan&(H>.35),6.4,.85),planta(jan&(H<=.35),17,.5)]); D=f('rel').reshape(J['ND'],J['ND']); y=map_coordinates(D,[(T[:,1]+S)/(2*S)*(J['ND']-1),(T[:,0]+S)/(2*S)*(J['ND']-1)],order=1)
np.c_[T[:,0],y,T[:,1],np.ones(len(T))].astype(np.float32).tofile(O+'verde.bin'); Image.fromarray(a).save(O+'solo.webp',quality=90,method=3)
print('trianon m2',int(tri.sum()/K/K),'aberto m2',int(jan.sum()/K/K),'arvores',len(T)); assert 700<len(planta(tri,5.6))<2500
