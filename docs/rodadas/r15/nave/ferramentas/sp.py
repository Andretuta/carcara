# Sao Paulo compacta: predios (contorno + altura), ruas, areas verdes, arvores, relevo e mapa do solo 8K
import json,glob,os,math,urllib.request,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter,map_coordinates
Image.MAX_IMAGE_PIXELS=None
OUT='E:/nave/projeto/assets/sp/'; os.makedirs(OUT,exist_ok=True); LA,LO=-23.5614,-46.6559; KX=111320*math.cos(math.radians(LA)); KZ=110750; rng=np.random.default_rng(3)
def xz(la,lo): return (lo-LO)*KX,-(la-LA)*KZ
# relevo (terrarium, z13)
Z=13; n=2**Z; R='E:/nave/baixados/relevo/'; os.makedirs(R,exist_ok=True)
tx=lambda lo:(lo+180)/360*n; ty=lambda la:(1-math.asinh(math.tan(math.radians(la)))/math.pi)/2*n
X0,X1,Y0,Y1=int(tx(-46.80)),int(tx(-46.50)),int(ty(-23.45)),int(ty(-23.71)); M=np.zeros(((Y1-Y0+1)*256,(X1-X0+1)*256),np.float32)
for x in range(X0,X1+1):
    for y in range(Y0,Y1+1):
        f=f'{R}{x}_{y}.png'
        if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(urllib.request.Request(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read())
        a=np.asarray(Image.open(f).convert('RGB')).astype(np.float32); M[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
M=gaussian_filter(M,2.2); S=7000; ND=561; g=np.linspace(-S,S,ND); GX,GZ=np.meshgrid(g,g); la=LA-GZ/KZ; lo=LO+GX/KX
D=map_coordinates(M,[(np.vectorize(ty)(la[:,0])[:,None]-Y0)*256*np.ones((1,ND))-.5,(np.vectorize(tx)(lo[0])[None,:]-X0)*256*np.ones((ND,1))-.5],order=1).astype(np.float32); base=float(np.floor(D.min())); D-=base; print('relevo',D.min(),D.max(),'base',base)
def alt(x,z): return map_coordinates(D,[np.atleast_1d((np.asarray(z)+S)/(2*S)*(ND-1)),np.atleast_1d((np.asarray(x)+S)/(2*S)*(ND-1))],order=1,mode='nearest')
def dp(p,e):
    if len(p)<3: return p
    a,b=p[0],p[-1]; d=b-a; L=np.hypot(*d); q=p[1:-1]-a; t=np.abs(d[0]*q[:,1]-d[1]*q[:,0])/L if L>1e-9 else np.hypot(q[:,0],q[:,1]); i=int(t.argmax())
    return np.array([a,b]) if t[i]<e else np.r_[dp(p[:i+2],e)[:-1],dp(p[i+1:],e)]
ids=set(); TO=[]; PR=[]; VI=[]; AR=[]; PT=[]; LG={'trunk':(20,4),'trunk_link':(9,3),'primary':(17,4),'primary_link':(8,2),'secondary':(13,3),'secondary_link':(8,2),'tertiary':(10.5,2),'residential':(8.4,1),'living_street':(7,1),'unclassified':(8,1),'service':(5,0),'pedestrian':(8,0),'motorway':(20,4)}; PAUL=[]
for f in sorted(glob.glob('E:/nave/baixados/osm/sp_*.json')):
    for e in json.load(open(f,encoding='utf8')):
        k=(e['type'],e['id'])
        if k in ids: continue
        ids.add(k); t=e.get('tags',{})
        if e['type']=='node':
            if t.get('natural')=='tree': PT.append(xz(e['lat'],e['lon']))
            if t.get('man_made') in ('tower','mast','communications_tower') and 'height' in t: TO.append((*xz(e['lat'],e['lon']),float(t['height']),t.get('name','')))
            continue
        if 'geometry' not in e: continue
        p=np.array([xz(q['lat'],q['lon']) for q in e['geometry'] if q]); 
        if len(p)<2 or np.abs(p).max()>S-60: continue
        if 'building' in t or 'building:part' in t:
            p=p[:-1] if np.allclose(p[0],p[-1]) else p
            if len(p)<3: continue
            i=int(np.argmax(((p-p[0])**2).sum(1))); q=np.r_[dp(p[:i+1],.35)[:-1],dp(np.r_[p[i:],p[:1]],.35)[:-1]]
            if len(q)<3: continue
            A=.5*np.sum(q[:,0]*np.roll(q[:,1],-1)-np.roll(q[:,0],-1)*q[:,1])
            if abs(A)<14: continue
            if A<0: q=q[::-1]
            try: h=float(str(t['height']).replace('m','').strip()) if 'height' in t else float(t['building:levels'])*3.1
            except: h=float(rng.choice([4,6,7.5]))
            PR.append((q,max(2.8,min(h,172)),abs(A),t.get('name','')))
        elif t.get('highway') in LG and t.get('tunnel')!='yes' and t.get('area')!='yes':
            if t.get('name')=='Avenida Paulista': PAUL.append(p)
            w,c=LG[t['highway']]; 
            try: w=max(w,float(t['lanes'])*3.3+1) if 'lanes' in t else w
            except: pass
            VI.append((p,w,c,1 if t.get('oneway')=='yes' else 0))
        elif t.get('leisure') in('park','garden','pitch','swimming_pool') or t.get('natural') in('water','wood','scrub') or t.get('landuse') in('grass','forest','recreation_ground'):
            c={'swimming_pool':3,'pitch':4}.get(t.get('leisure'),2 if t.get('natural')=='water' else 1); AR.append((p,c))
print('predios',len(PR),'vias',len(VI),'areas',len(AR),'paulista',len(PAUL))
# mapa do solo: R gramado/parque, G agua, B sombra ambiente dos predios, A piscina/quadra
N=8192; px=lambda p:[tuple(v) for v in ((p+S)/(2*S)*N)]; im=[Image.new('L',(N,N)) for _ in range(5)]; dr=[ImageDraw.Draw(i) for i in im]
for p,c in AR:
    if len(p)>2: dr[{1:0,2:1,3:3,4:3}[c]].polygon(px(p),fill={1:255,2:255,3:255,4:128}[c])
for q,h,A,nm in PR: dr[2].polygon(px(q),fill=255)
for p,w,c,o in VI:
    if c or w>6: dr[4].line(px(p),fill=255,width=max(1,int(round((w+4)/(2*S)*N))),joint='curve')
P=[np.asarray(i) for i in im]; ao=np.clip(gaussian_filter(P[2].astype(np.float32)/255,5)*1.5,0,1); pq=P[0]&~P[4]
Image.fromarray(np.dstack([pq,P[1],(ao*255).astype(np.uint8)])).save(OUT+'solo.webp',quality=90,method=3); Image.fromarray(P[3]).save(OUT+'solo2.webp',quality=90,method=3)
# arvores: parques, calcadas das ruas residenciais e as mapeadas
oc=(P[2]>0)|(P[1]>0)|(P[3]>0); rua=np.zeros((N,N),bool); r1=Image.new('L',(N,N)); d1=ImageDraw.Draw(r1)
for p,w,c,o in VI: d1.line(px(p),fill=255,width=max(1,int(round(w/(2*S)*N))))
rua=np.asarray(r1)>0; livre=lambda x,z:(lambda i,j:~(oc[j,i]|rua[j,i]))(np.clip(((x+S)/(2*S)*N).astype(int),0,N-1),np.clip(((z+S)/(2*S)*N).astype(int),0,N-1))
T=[]; 
g=rng.uniform(-S+80,S-80,(9000000,2)); i=np.clip(((g+S)/(2*S)*N).astype(int),0,N-1); v=(pq[i[:,1],i[:,0]]>0)&livre(g[:,0],g[:,1]); g=g[v]; c=np.floor(g/5.4).astype(np.int64); _,u=np.unique(c[:,0]*100000+c[:,1],return_index=True); T.append(np.c_[g[u],np.ones(len(u))])
L=[]
for p,w,c,o in VI:
    if c not in(1,2,3): continue
    d=np.diff(p,axis=0); l=np.hypot(d[:,0],d[:,1]); tot=l.sum(); 
    if tot<12: continue
    s=np.arange(rng.uniform(3,9),tot-3,8.5 if c==1 else 13); s=s[rng.random(len(s))<(.62 if c==1 else .5)]; a=np.r_[0,np.cumsum(l)]; j=np.clip(np.searchsorted(a,s)-1,0,len(l)-1); f=((s-a[j])/np.maximum(l[j],1e-6))[:,None]; q=p[j]+d[j]*f; nn=np.c_[-d[j,1],d[j,0]]/np.maximum(l[j],1e-6)[:,None]; sg=rng.choice([-1,1],len(s))[:,None]; L.append(q+nn*sg*(w/2+1.7))
g=np.concatenate(L); g=g[livre(g[:,0],g[:,1])]; T.append(np.c_[g,np.zeros(len(g))]); g=np.array(PT); g=g[np.abs(g).max(1)<S-80]; T.append(np.c_[g,np.zeros(len(g))]); 
g=rng.uniform(-S+80,S-80,(1500000,2)); g=g[livre(g[:,0],g[:,1])]; c=np.floor(g/13).astype(np.int64); _,u=np.unique(c[:,0]*100000+c[:,1],return_index=True); T.append(np.c_[g[u][::2],np.zeros(len(u[::2]))])
T=np.concatenate(T); T=np.c_[T[:,0],alt(T[:,0],T[:,1]),T[:,1],T[:,2]].astype(np.float32); print('arvores',len(T),'parque',int(T[:,3].sum()))
# grava
with open(OUT+'sp.bin','wb') as f:
    J={}; o=0
    def pe(nm,a):
        global o
        a=np.ascontiguousarray(a); J[nm]=[o,int(a.size)]; f.write(a.tobytes()); o+=a.nbytes; r=(-o)%4; f.write(b'\0'*r); o+=r
    nv=np.array([len(q) for q,_,_,_ in PR],np.uint32); C=np.concatenate([q for q,_,_,_ in PR]).astype(np.float32); ini=np.r_[0,np.cumsum(nv)[:-1]].astype(np.int64); yc=alt(C[:,0],C[:,1]); ymin=np.minimum.reduceat(yc,ini)
    pe('pN',nv); pe('pC',C); pe('pH',np.array([(h,y,A) for (q,h,A,_),y in zip(PR,ymin)],np.float32))
    pe('vN',np.array([(len(p),c,o1) for p,w,c,o1 in VI],np.uint32)); pe('vW',np.array([w for _,w,_,_ in VI],np.float32)); V=np.concatenate([p for p,_,_,_ in VI]); pe('vC',np.c_[V[:,0],alt(V[:,0],V[:,1]),V[:,1]].astype(np.float32))
    pe('arv',T); pe('rel',D)
    J.update(S=S,ND=ND,base=base,predios=len(PR),vias=len(VI))
    # eixo da Paulista: junta os trechos, ordena de SE para NO e suaviza
    q=np.concatenate(PAUL); d=np.array([-.707,-.707]); d=np.linalg.svd(q-q.mean(0),full_matrices=False)[2][0]; d=d if d[1]<0 else -d; s=(q-q.mean(0))@d; k=np.linspace(s.min(),s.max(),60); nn=np.array([-d[1],d[0]]); l=(q-q.mean(0))@nn; w=np.array([np.average(l,weights=np.exp(-((s-a)/60)**2)) for a in k]); ax=q.mean(0)+k[:,None]*d+w[:,None]*nn; J['paulista']=np.c_[ax[:,0],alt(ax[:,0],ax[:,1]),ax[:,1]].round(1).tolist()
    J['torres']=[[round(x,1),round(float(alt(x,z)[0]),1),round(z,1),h,nm] for x,z,h,nm in TO if max(abs(x),abs(z))<S-90]; print('torres',J['torres'])
    J['nomes']=[[nm,round(float(q[:,0].mean()),1),round(float(y+h),1),round(float(q[:,1].mean()),1),h] for (q,h,A,nm),y in zip(PR,ymin) if nm and h>60 or nm in('Museu de Arte de São Paulo','MASP','Museu de Arte de São Paulo Assis Chateaubriand')]
json.dump(J,open(OUT+'sp.json','w',encoding='utf8'),ensure_ascii=False); print({k:v for k,v in J.items() if k not in('nomes','paulista')}); print(J['paulista'][0],J['paulista'][-1]); print(J['nomes'][:60])