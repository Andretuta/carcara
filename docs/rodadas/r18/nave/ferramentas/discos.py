# Discos da Terra e da Lua vistos de longe, para o mapa 2D em escala. Mapas da NASA já baixados em assets/.
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
A='E:/nave/projeto/assets/'
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4); srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,0,None)**(1/2.4)-.055)
def abre(p,w): im=Image.open(p).convert('RGB'); return np.asarray(im.resize((w,round(w*im.height/im.width)),Image.LANCZOS),np.float32)/255
def bil(t,x,y):   # x em [0,1) repete, y em [0,1]
    h,w=t.shape[:2]; X=(x%1)*w-.5; Y=np.clip(y*h-.5,0,h-1.001); x0=np.floor(X).astype(int); y0=np.floor(Y).astype(int); fx=(X-x0)[...,None]; fy=(Y-y0)[...,None]; a=lambda i,j:t[np.minimum(y0+j,h-1),(x0+i)%w]
    return (a(0,0)*(1-fx)+a(1,0)*fx)*(1-fy)+(a(0,1)*(1-fx)+a(1,1)*fx)*fy
def disco(n,lat,lon,sol,cor,folga=1.0):
    s=2; g=(np.arange(n*s)+.5)/(n*s)*2-1; X,Y=np.meshgrid(g*folga,-g*folga); r2=X*X+Y*Y; Z=np.sqrt(np.clip(1-r2,0,1)); f,l=np.radians(lat),np.radians(lon)
    v=np.stack([X,Y,Z],-1).astype(np.float32); up=Y*np.cos(f)+Z*np.sin(f); fr=-Y*np.sin(f)+Z*np.cos(f); la=np.arcsin(np.clip(up,-1,1)); lo=l+np.arctan2(X,fr)
    sol=np.array(sol)/np.linalg.norm(sol); mu=(v@sol).astype(np.float32); c,al=cor(lo/(2*np.pi)+.5,.5-la/np.pi,mu,Z,r2)
    c=c*al[...,None]; m=lambda a:a.reshape(n,s,n,s,-1).mean((1,3)); c,al=m(c),m(al[...,None]); c=c/np.maximum(al,1e-4); return np.concatenate([srgb(np.clip(c,0,1)),np.clip(al,0,1)],-1)
def salva(a,p): Image.fromarray((a*255+.5).astype(np.uint8),'RGBA').save(p); print(p,a.shape)
t=np.concatenate([abre(A+'terra/mundo_O.jpg',5400),abre(A+'terra/mundo_L.jpg',5400)],1); nu=abre(A+'terra/nuvens.jpg',8192)[...,:1]; print(t.shape,nu.shape)
def terra(x,y,mu,Z,r2):
    c=lin(bil(t,x,y)); k=np.clip(bil(nu,x,y)*1.12-.04,0,1); d=np.clip(mu,0,1)[...,None]; agua=(c[...,2:3]>c[...,0:1]*1.35).astype(np.float32); c=c*(1.35-.62*agua)+agua*np.array([.004,.012,.03]); c=c*(1-k)+k*.82
    ar=np.array([.055,.13,.33],np.float32)*(.22+.78*(1-Z[...,None])**2.2); tr=np.exp(-np.array([.05,.12,.28])*(1/np.maximum(Z[...,None],.12)-1)*.35); s=np.clip((mu[...,None]+.08)/.2,0,1)
    out=(c*d*tr+ar*s*np.clip(mu[...,None]*.9+.15,0,1))*1.75; r=np.sqrt(r2); al=(r<=1).astype(np.float32); f=np.exp(-np.clip(r-1,0,None)/.0075)*(r>1); sf=np.clip((mu+.25)/.6,0,1); out=np.where((r>1)[...,None],np.array([.16,.36,.95]),out); return out,al+f*sf*.85
salva(disco(2304,-14,-52,(-.55,.28,.80),terra,1.03),A+'arte/terra.png')
m=abre(A+'lua/mundo.jpg',5760)
def lua(x,y,mu,Z,r2):
    c=lin(bil(m,x,y)); c=c.mean(-1,keepdims=True)*np.array([1.03,1.0,.96]); mu0=np.clip(mu,0,1)[...,None]; ls=mu0/(mu0+np.clip(Z,.02,1)[...,None])*2; return c*(ls*.55+mu0*.45)*2.1,(r2<=1).astype(np.float32)
salva(disco(1400,2,-8,(-.55,.28,.80),lua),A+'arte/lua.png')
