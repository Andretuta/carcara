# Atlas de folhas isoladas (4096², 4x4 células de 1024): cor+alfa e normal, a partir das folhas fotografadas CC0 já baixadas.
import json,os,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy.ndimage import label,distance_transform_edt,gaussian_filter,binary_opening
Image.MAX_IMAGE_PIXELS=None
B='E:/nave/projeto/assets/modelos/'; OUT='E:/nave/projeto/assets/natureza/'; os.makedirs(OUT,exist_ok=True); C=1024
def tex(d,n): return Image.open(f'{B}{d}/textures/{n}_4k.jpg').convert('RGB')
def espalha(q,a): _,(iy,ix)=distance_transform_edt(a<.6,return_indices=True); return q[iy,ix]
def uvmask(d,mat):   # a malha do modelo diz onde está a folha dentro da foto
    p=B+d+'/'; g=json.load(open(p+[f for f in os.listdir(p) if f.endswith('.gltf')][0])); buf=np.fromfile(p+g['buffers'][0]['uri'],dtype=np.uint8); m=Image.new('L',(4096,4096)); dr=ImageDraw.Draw(m)
    def acc(i):
        a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; t={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']]; n={'SCALAR':1,'VEC2':2}[a['type']]; return np.frombuffer(buf,dtype=t,count=a['count']*n,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,n)
    for me in g['meshes']:
        for q in me['primitives']:
            if g['materials'][q['material']]['name']!=mat: continue
            U=acc(q['attributes']['TEXCOORD_0'])*4096; I=acc(q['indices']).reshape(-1,3)
            for t in U[I]: dr.polygon([tuple(v) for v in t],fill=255)
    return np.asarray(m).astype(np.float32)/255
cor=np.zeros((4096,4096,4),np.uint8); nor=np.zeros((4096,4096,3),np.uint8); nor[...]=(128,128,255); U8=lambda z:(z*255).clip(0,255).astype(np.uint8)
def poe(k,c,n,a,ang,centro=None,alt=.94):   # gira para a ponta ficar para cima e encaixa na célula; centro = ponto da foto que vai para o meio (folha palmada)
    ys,xs=np.where(a>.5); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; cy,cx=centro or ((y0+y1)/2,(x0+x1)/2); L=int(2*np.hypot(max(cy-y0,y1-cy),max(cx-x0,x1-cx)))+8
    def corta(z,fundo): q=np.zeros((L,L)+z.shape[2:],np.float32); q[...]=fundo; Y0,X0=int(cy-L/2),int(cx-L/2); s=(slice(max(0,Y0),min(z.shape[0],Y0+L)),slice(max(0,X0),min(z.shape[1],X0+L))); v=z[s]; q[s[0].start-Y0:s[0].stop-Y0,s[1].start-X0:s[1].stop-X0]=v.astype(np.float32)/255 if v.dtype==np.uint8 else v; return q
    A=corta(a,0); Q=espalha(corta(c,0),A); M=corta(n,(.5,.5,1)); g=lambda z,f:np.asarray(Image.fromarray((z*255).clip(0,255).astype(np.uint8)).rotate(ang,Image.BICUBIC,fillcolor=f)).astype(np.float32)/255
    A=g(A,0); Q=g(Q,(0,0,0)); M=g(M,(128,128,255)); r=float(np.deg2rad(ang)); nx,ny=M[...,0]*2-1,M[...,1]*2-1; M=np.dstack([(nx*float(np.cos(r))-ny*float(np.sin(r)))*.5+.5,(nx*float(np.sin(r))+ny*float(np.cos(r)))*.5+.5,M[...,2]])
    ys,xs=np.where(A>.5); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
    if centro: h=max(L/2-y0,y1-L/2,L/2-x0,x1-L/2); bx=(L/2-h,L/2-h,L/2+h,L/2+h)
    else: h=(y1-y0)/alt; m=(x0+x1)/2; w=(x1-x0)/alt; bx=(m-w/2,y1-h*(1+alt)/2,m+w/2,y1+h*(1-alt)/2)
    asp=(bx[2]-bx[0])/(bx[3]-bx[1]); f=lambda z,fc:np.asarray(Image.fromarray((z*255).clip(0,255).astype(np.uint8)).transform((C,C),Image.EXTENT,bx,Image.BICUBIC,fillcolor=fc)).astype(np.float32)/255
    A=f(A,0); Q=espalha(f(Q,(0,0,0)),A); M=f(M,(128,128,255)); M[A<.3]=(.5,.5,1); y,x=k//4*C,k%4*C; cor[y:y+C,x:x+C]=U8(np.dstack([Q,A])); nor[y:y+C,x:x+C]=U8(M); return float(asp)
asp=[1.]*16; ap=np.asarray; alfa=lambda c:np.clip((c.max(2).astype(np.float32)/255-.05)/.06,0,1)
c,n=ap(tex('island_tree_02','island_tree_02_leaves_diff')),ap(tex('island_tree_02','island_tree_02_leaves_nor_gl')); k=4096/600; a=alfa(c)
for i,(x0,y0,x1,y1,g) in enumerate([(5,8,95,243,4),(92,8,205,238,-2),(415,8,492,250,8),(302,22,394,218,4),(5,372,112,585,2),(126,340,216,592,-4),(248,358,340,590,4)]):
    s=(slice(int(y0*k),int(y1*k)),slice(int(x0*k),int(x1*k))); A=a[s]; lb,_=label(A>.5); ct=np.bincount(lb.ravel()); ct[0]=0; A=A*gaussian_filter((lb==ct.argmax()).astype(np.float32),2); asp[i]=poe(i,c[s],n[s],A,g)
# folíolo comprido (palmeira e capim), desenhado: nervuras paralelas e dobra central
v,uu=np.mgrid[0:C,0:C]/C; t=1-v; larg=.46*np.clip(t*9,0,1)**.6*np.clip((1-t)*1.5,0,1)**.75; x=(uu-.5)/np.maximum(larg,1e-3); A=np.clip((larg-np.abs(uu-.5))*C/2,0,1); ve=np.sin(x*46)*.5+.5; q=np.dstack([.21+.05*ve+.10*np.exp(-(x*14)**2),.33+.05*ve+.09*np.exp(-(x*14)**2),.10+.02*ve+.05*np.exp(-(x*14)**2)])*(.92+.16*t[...,None]); r=np.random.default_rng(3).normal(0,1,(C,C)); q*=1+.05*gaussian_filter(r,(60,3))[...,None]/gaussian_filter(r,(60,3)).std(); nx=np.where(x<0,-.38,.38)*np.exp(-np.abs(x)*.4)+.10*np.cos(x*46); y0,x0=1*C,3*C; cor[y0:y0+C,x0:x0+C]=U8(np.dstack([espalha(q,A),A])); nor[y0:y0+C,x0:x0+C]=U8(np.dstack([nx*.5+.5,np.full_like(nx,.5),np.sqrt(np.clip(1-nx*nx,0,1))*.5+.5])); asp[7]=.09
c,n=ap(tex('pachira_aquatica_01','pachira_aquatica_01_leaves_diff')),ap(tex('pachira_aquatica_01','pachira_aquatica_01_leaves_nor_gl')); U=uvmask('pachira_aquatica_01','pachira_aquatica_01_leaves'); U=binary_opening(U>.5,iterations=9); 
lb,_=label(U); ct=np.bincount(lb.ravel()); ct[0]=0
for i,(cx,cy) in enumerate([(177,228),(445,187),(172,488),(460,443)]):   # cada folha palmada é uma ilha da malha; o centro é onde os folíolos se juntam
    m=lb==min(np.argsort(-ct)[:4],key=lambda q:np.hypot(*(np.argwhere(lb[::16,::16]==q).mean(0)*16-(cy*k,cx*k)))); asp[8+i]=poe(8+i,c,n,gaussian_filter(m.astype(np.float32),1),0,(cy*k,cx*k))
c,n=ap(tex('jacaranda_tree','jacaranda_tree_leaves_diff')),ap(tex('jacaranda_tree','jacaranda_tree_leaves_nor_gl')); a=alfa(c)
for i,(bx,g) in enumerate([((95,5,600,300),97),((0,190,262,420),92),((145,350,600,600),-93)]):
    s=(slice(int(bx[1]*k),int(bx[3]*k)),slice(int(bx[0]*k),int(bx[2]*k))); A=a[s].copy(); lb,_=label(A>.3); ct=np.bincount(lb.ravel()); ct[0]=0; A=A*gaussian_filter((lb==ct.argmax()).astype(np.float32),2); asp[12+i]=poe(12+i,c[s],n[s],A,g)
# embaúba, desenhada: folha peltada de nove lobos arredondados, nervura clara e avesso no canal da normal
y,x=np.mgrid[0:C,0:C]/C*2-1; rr=np.hypot(x,y); th=np.arctan2(x,-y); nl=9; ab=np.abs(th)/np.pi; f=np.abs(((th/(2*np.pi)*nl+.5)%1)-.5)*2; Rl=.93-.22*ab**1.5; cont=Rl*(.30+.70*np.clip(1-f**3.2,0,1)**.42); A=np.clip((cont-rr)*C/3,0,1); ne=np.exp(-(f*rr*26)**2)+.55*np.exp(-(((rr*13-f*2.2)%1-.5)*9)**2)*(f<.9)*np.clip(rr*3,0,1); q=np.dstack([.17+.13*ne,.27+.13*ne,.09+.07*ne])*(1-.18*rr[...,None]); q*=1+.07*gaussian_filter(np.random.default_rng(5).normal(0,1,(C,C)),14)[...,None]*50
g0,g1=np.gradient(gaussian_filter(-.012*f**2*rr+.004*ne,2)); cor[3*C:,3*C:]=U8(np.dstack([espalha(q,A),A])); m=np.dstack([-g1*C*.5,g0*C*.5,np.ones((C,C))]); m/=np.linalg.norm(m,axis=2,keepdims=True); nor[3*C:,3*C:]=U8(m*.5+.5); asp[15]=1.
Image.fromarray(cor,'RGBA').save(OUT+'folhas.webp',quality=93,method=4); Image.fromarray(nor).save(OUT+'folhas_n.jpg',quality=93)
json.dump({'asp':[round(x,4) for x in asp]},open(OUT+'folhas.json','w')); print(asp)
q=Image.fromarray(cor,'RGBA').resize((1400,1400)); f=Image.new('RGB',q.size,(115,115,115)); f.paste(q,(0,0),q.split()[3]); f.save('E:/nave-natureza/fotos/atlas_folhas.jpg',quality=90)
