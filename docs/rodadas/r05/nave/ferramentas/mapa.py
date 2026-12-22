import json, sys, math
B=(-82,-40,-20,14); src,dst=sys.argv[1],sys.argv[2]
def dentro(p): return B[0]<=p[0]<=B[1+1] and B[1]<=p[1]<=B[3]
def simplifica(l,tol):
    o=[l[0]]
    for p in l[1:-1]:
        if abs(p[0]-o[-1][0])+abs(p[1]-o[-1][1])>tol: o.append(p)
    o.append(l[-1]); return o
def recorta(anel):   # Sutherland-Hodgman na caixa
    for eixo,lim,sinal in ((0,B[0],1),(0,B[2],-1),(1,B[1],1),(1,B[3],-1)):
        o=[]; n=len(anel)
        for i in range(n):
            a,b=anel[i-1],anel[i]; da=(a[eixo]-lim)*sinal; db=(b[eixo]-lim)*sinal
            if (da>=0)!=(db>=0):
                k=da/(da-db); o.append([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k])
            if db>=0: o.append(b)
        anel=o
        if not anel: return []
    return anel
def achata(l): return [round(v,3) for p in l for v in p[:2]]
terra=[]
for f in json.load(open(src+'/ne_10m_land.geojson',encoding='utf8'))['features']:
    g=f['geometry']; ps=g['coordinates'] if g['type']=='MultiPolygon' else [g['coordinates']]
    for p in ps:
        for anel in p:
            r=recorta([q[:2] for q in anel])
            if len(r)>8: terra.append(achata(simplifica(r,.02)))
def linhas(arq,filtro=lambda p:True,tol=.03):
    o=[]
    for f in json.load(open(src+'/'+arq,encoding='utf8'))['features']:
        if not f['geometry'] or not filtro(f['properties']): continue
        g=f['geometry']; ls=g['coordinates'] if g['type']=='MultiLineString' else [g['coordinates']]
        for l in ls:
            at=[]
            for p in l:
                if B[0]<=p[0]<=B[2] and B[1]<=p[1]<=B[3]: at.append(p[:2])
                else:
                    if len(at)>1: o.append(achata(simplifica(at,tol)))
                    at=[]
            if len(at)>1: o.append(achata(simplifica(at,tol)))
    return o
est=linhas('ne_10m_admin_1_states_provinces_lines.geojson',lambda p:(p.get('adm0_name') or p.get('ADM0_NAME'))=='Brazil')
front=linhas('ne_10m_admin_0_boundary_lines_land.geojson')
rios=linhas('ne_10m_rivers_lake_centerlines.geojson',lambda p:(p.get('scalerank') or p.get('SCALERANK') or 9)<=6)
json.dump({'terra':terra,'estados':est+front,'rios':rios},open(dst,'w'),separators=(',',':'))
print(len(terra),len(est),len(front),len(rios))