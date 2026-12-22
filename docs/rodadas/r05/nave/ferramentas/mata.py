# Converte as arvores (malha com milhoes de triangulos) em cartoes de folha + madeira + casca da copa, e monta as texturas com alfa.
import json,os,numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.ndimage import distance_transform_edt, gaussian_filter
Image.MAX_IMAGE_PIXELS=None
B='E:/nave/projeto/assets/modelos/'; OUT='E:/nave/projeto/assets/mata/'; os.makedirs(OUT,exist_ok=True); rng=np.random.default_rng(7)
def abre(d):
    p=B+d+'/'; g=json.load(open(p+[f for f in os.listdir(p) if f.endswith('.gltf')][0])); buf=np.fromfile(p+g['buffers'][0]['uri'],dtype=np.uint8)
    def acc(i):
        a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; t={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']]; n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); x=np.frombuffer(buf,dtype=t,count=a['count']*n,offset=o); return x.reshape(-1,n) if n>1 else x
    r={}
    for m in g['meshes']:
        for q in m['primitives']: r[g['materials'][q['material']]['name']]=(acc(q['indices']).astype(np.int64).reshape(-1,3),acc(q['attributes']['POSITION']),acc(q['attributes']['NORMAL']),acc(q['attributes']['TEXCOORD_0']))
    return r
def ilhas(I,n):
    e=np.concatenate([I[:,[0,1]],I[:,[1,2]]]); return connected_components(coo_matrix((np.ones(len(e),bool),(e[:,0],e[:,1])),shape=(n,n)),directed=False)
def folhas(I,P,N,UV,cheia):
    nc,lab=ilhas(I,len(P)); o=np.argsort(lab,kind='stable'); ini=np.searchsorted(lab[o],np.arange(nc+1)); res=[]
    for k in range(nc):
        v=o[ini[k]:ini[k+1]]
        if len(v)<4: continue
        p=P[v].astype(float); q=UV[v].astype(float); a,b=q.min(0),q.max(0)
        if (b-a).min()<1e-4: continue
        s=(q-a)/(b-a)*2-1; M,_,_,_=np.linalg.lstsq(np.c_[s,np.ones(len(v))],p,rcond=None)
        res.append(np.r_[M[2],M[0],M[1],a,b])   # centro, meio-eixo u, meio-eixo v, uv min, uv max
    return np.array(res,np.float32)
def simples(T,V,cel):   # junta vertices numa grade (mantem a forma, corta triangulos)
    q=np.floor(V[:,:3]/cel).astype(np.int64); n=np.round(V[:,3:6]*1.2).astype(np.int64); _,inv=np.unique(np.c_[q,n],axis=0,return_inverse=True); inv=inv.ravel(); m=inv.max()+1; c=np.bincount(inv); W=np.stack([np.bincount(inv,V[:,k])/c for k in range(8)],1); W[:,3:6]/=np.maximum(np.linalg.norm(W[:,3:6],axis=1,keepdims=True),1e-6)
    pr=np.full(m,-1); pr[inv[::-1]]=np.arange(len(V))[::-1]; W[:,6:]=V[pr,6:]; t=inv[T]; t=t[(t[:,0]!=t[:,1])&(t[:,1]!=t[:,2])&(t[:,0]!=t[:,2])]; t=np.unique(t,axis=0); return t.astype(np.uint32),W.astype(np.float32)
def madeira(I,P,N,UV,maxT):
    nc,lab=ilhas(I,len(P)); li=lab[I[:,0]]; mn=np.full((nc,3),1e9); mx=-mn
    for d in range(3): np.minimum.at(mn[:,d],lab,P[:,d]); np.maximum.at(mx[:,d],lab,P[:,d])
    tam=np.linalg.norm(mx-mn,axis=1); ct=np.bincount(li,minlength=nc); od=np.argsort(-tam); ac=np.cumsum(ct[od]); ok=np.zeros(nc,bool); ok[od[ac<=maxT]]=True
    T=I[ok[li]]; u,inv=np.unique(T,return_inverse=True); return inv.reshape(-1,3).astype(np.uint32),np.c_[P[u],N[u],UV[u]].astype(np.float32)
def grava(nome,F,mads,meta):
    C=F[:,:3]; c=np.array([np.median(C[:,0]),(C[:,1].min()*.55+C[:,1].max()*.45),np.median(C[:,2])]); d=C-c; r=np.linalg.norm(d,axis=1); th=np.arctan2(d[:,2],d[:,0]); ph=np.arcsin(np.clip(d[:,1]/np.maximum(r,1e-6),-1,1))
    A,E=24,12; H=np.zeros((E,A)); ia=((th/(2*np.pi)+.5)*A).astype(int)%A; ie=np.clip(((ph/np.pi+.5)*E).astype(int),0,E-1)
    for e in range(E):
        for a in range(A):
            m=(ia==a)&(ie==e); H[e,a]=np.quantile(r[m],.93) if m.sum()>3 else 0
    H[H==0]=np.nan; 
    for _ in range(20):
        if not np.isnan(H).any(): break
        G=np.nanmean(np.stack([np.roll(H,1,1),np.roll(H,-1,1),np.r_[H[1:],H[-1:]],np.r_[H[:1],H[:-1]]]),0); H=np.where(np.isnan(H),G,H)
    R=H[ie,ia]; ao=np.clip((r/R-.3)/.65,0,1); ao=ao*ao*(3-2*ao); ao=.2+.8*ao*np.clip(.55+.45*d[:,1]/R+.25,0.35,1)
    F=np.c_[F,ao].astype(np.float32); F=F[rng.permutation(len(F))]
    J={'centro':c.tolist(),'alt':float(C[:,1].max()),'casca':[A,E],'folhas':len(F),'campos':F.shape[1],'partes':[]}; J.update(meta); o=0
    with open(OUT+nome+'.bin','wb') as f:
        f.write(F.tobytes()); o+=F.nbytes; h=H.astype(np.float32); J['oCasca']=o; f.write(h.tobytes()); o+=h.nbytes
        for nm,(T,V) in mads.items(): J['partes'].append({'nome':nm,'oI':o,'nI':int(T.size),'oV':o+T.nbytes,'nV':len(V)}); f.write(T.tobytes()); f.write(V.tobytes()); o+=T.nbytes+V.nbytes
    json.dump(J,open(OUT+nome+'.json','w')); print(nome,'folhas',len(F),'madeira',{k:len(v[0]) for k,v in mads.items()},round(o/1e6,1),'MB','centro',c.round(2),'raio',H.mean().round(2))
def espalha(rgb,a):   # leva a cor das folhas para o fundo, para nao haver borda preta
    _,(iy,ix)=distance_transform_edt(a<.5,return_indices=True); return rgb[iy,ix]
r=abre('island_tree_02'); F=folhas(*r['island_tree_02_leaves'],True); n0='island_tree_02'
tA=madeira(*r[n0],28000); grava('copaA',F,{'tronco':simples(*tA,.012),'galhos':simples(*madeira(*r[n0+'_branches'],60000),.016),'longe':simples(*tA,.14)},{})
r=abre('jacaranda_tree'); F=folhas(*r['jacaranda_tree_leaves'],False)
tB=madeira(*r['jacaranda_tree_trunk'],230000); grava('copaB',F,{'tronco':simples(*tB,.05),'galhos':simples(*madeira(*r['jacaranda_tree_branches'],120000),.1),'longe':simples(*tB,.6)},{}); 

# textura da folha composta do jacaranda com alfa
c=np.asarray(Image.open(B+'jacaranda_tree/textures/jacaranda_tree_leaves_diff_4k.jpg').convert('RGB')).astype(np.float32)/255; a=np.clip((c.max(2)-.05)/.07,0,1); e=espalha(c,a)
Image.fromarray((np.dstack([e,a])*255).astype(np.uint8),'RGBA').save(OUT+'folhaB.webp',quality=92,method=4)
Image.open(B+'jacaranda_tree/textures/jacaranda_tree_leaves_nor_gl_4k.jpg').save(OUT+'folhaB_n.jpg',quality=92)
# raminho com ~60 folhas pequenas, montado com as folhas fotografadas
c=Image.open(B+'island_tree_02/textures/island_tree_02_leaves_diff_4k.jpg').convert('RGB'); n=Image.open(B+'island_tree_02/textures/island_tree_02_leaves_nor_gl_4k.jpg').convert('RGB'); k=4096/700
cx=[(5,8,108,285),(112,8,240,275),(250,18,342,255),(360,30,458,255),(482,8,576,292),(8,438,130,660),(148,400,250,690),(292,418,396,690)]; sp=[]
for x0,y0,x1,y1 in cx:
    bx=tuple(int(v*k) for v in (x0,y0,x1,y1)); q=np.asarray(c.crop(bx)).astype(np.float32)/255; al=np.clip((q.max(2)-.06)/.06,0,1); 
    from scipy.ndimage import label
    lb,nl=label(al>.5); s=np.bincount(lb.ravel()); s[0]=0; al=al*gaussian_filter((lb==s.argmax()).astype(np.float32),1.5); sp.append((Image.fromarray((np.dstack([espalha(q,al),al])*255).astype(np.uint8),'RGBA'),n.crop(bx)))
S=4096; cor=np.zeros((S,S,3),np.float32); nor=np.zeros((S,S,3),np.float32); nor[...,2]=1; alf=np.zeros((S,S),np.float32)
def cola(i,x,y,ang,tam,luz,mat):
    a,b=sp[i]; h=int(tam); w=max(8,int(tam*a.width/a.height)); a=a.resize((w,h),Image.LANCZOS); b=b.resize((w,h),Image.LANCZOS); L=int(2.1*h); q=Image.new('RGBA',(L,L)); q.paste(a,(L//2-w//2,L//2-h)); m=Image.new('RGB',(L,L),(128,128,255)); m.paste(b,(L//2-w//2,L//2-h)); q=np.asarray(q.rotate(ang,Image.BICUBIC)).astype(np.float32)/255; m=np.asarray(m.rotate(ang,Image.BICUBIC)).astype(np.float32)/127.5-1
    r=np.deg2rad(ang); nx=m[...,0]*np.cos(r)-m[...,1]*np.sin(r); ny=m[...,0]*np.sin(r)+m[...,1]*np.cos(r); inc=rng.normal(0,.28,2); m=np.dstack([nx+inc[0],ny+inc[1],np.maximum(m[...,2],.2)]); m/=np.linalg.norm(m,axis=2,keepdims=True)
    x0,y0=int(x-L//2),int(y-L//2); X0,Y0,X1,Y1=max(0,x0),max(0,y0),min(S,x0+L),min(S,y0+L)
    if X1<=X0 or Y1<=Y0: return
    s=(slice(Y0-y0,Y1-y0),slice(X0-x0,X1-x0)); d=(slice(Y0,Y1),slice(X0,X1)); A=q[...,3][s][...,None]; som=np.clip(alf[d],0,1)[...,None]
    cor[d]=cor[d]*(1-A)+q[...,:3][s]*luz*mat*A; nor[d]=nor[d]*(1-A)+m[s]*A; alf[d]=np.maximum(alf[d],A[...,0])
ram=[]; 
def ramo(x,y,ang,comp,niv):
    n=int(comp/150); px,py,a=x,y,ang
    for i in range(n):
        nx=px-np.sin(np.deg2rad(a))*comp/n; ny=py-np.cos(np.deg2rad(a))*comp/n; ram.append((px,py,nx,ny,niv)); px,py=nx,ny; a+=rng.normal(0,5)
        if niv<2 and i>0 and i<n-1: ramo(px,py,a+(1 if i%2 else -1)*rng.uniform(30,62),comp*rng.uniform(.4,.66)*(1-.4*i/n),niv+1)
    ram.append((px,py,px,py,9))
ramo(S*.5,S*.985,0,S*.86,0)
from PIL import ImageDraw
im=Image.new('L',(S,S)); dr=ImageDraw.Draw(im)
for x,y,u,v,nv in ram:
    if nv<9 and np.hypot(u-S*.5,v-S*.5)<S*.44 or (nv==0 and y>S*.6): dr.line((x,y,u,v),fill=255,width=[22,13,9][nv])
g=np.asarray(im).astype(np.float32)/255; g=gaussian_filter(g,1); cor=cor*(1-g[...,None])+np.array([.23,.17,.10])*g[...,None]; alf=np.maximum(alf,g)
L=[(x,y,u,v,nv) for x,y,u,v,nv in ram if not(nv==0 and y>S*.8)]; rng.shuffle(L)
for j,(x,y,u,v,nv) in enumerate(L):
    x,y,u,v=float(x),float(y),float(u),float(v)
    if np.hypot(x-S*.5,y-S*.5)>S*rng.uniform(.33,.445): continue
    b=np.rad2deg(np.arctan2(-(u-x),-(v-y))) if nv<9 else rng.uniform(-180,180); f=j/len(L)
    for s in (-1,1): cola(int(rng.integers(8)),x+rng.normal(0,8),y+rng.normal(0,8),b+s*rng.uniform(28,75),rng.uniform(190,290),.5+.5*f,np.array([rng.uniform(.8,1.05),1.,rng.uniform(.75,1.)]))
e=espalha(cor,alf); Image.fromarray((np.clip(np.dstack([e,alf]),0,1)*255).astype(np.uint8),'RGBA').save(OUT+'folhaA.webp',quality=92,method=4)
nor/=np.linalg.norm(nor,axis=2,keepdims=True); Image.fromarray(((espalha(nor,alf)*.5+.5)*255).astype(np.uint8)).save(OUT+'folhaA_n.jpg',quality=92)
f=np.full((S,S,3),.55); q=cor if False else e; v=f*(1-alf[...,None])+q*alf[...,None]; Image.fromarray((v*255).clip(0,255).astype(np.uint8)).resize((1000,1000)).save('E:/nave/fotos/raminho.jpg'); print('cobertura do raminho',alf.mean().round(3))