import json,glob,collections,numpy as np
T=collections.Counter(); hw=collections.Counter(); nb=0; com=0; ids=set(); bb=[99,99,-999,-999]; hs=[]; tg=collections.Counter(); big=[]
for f in sorted(glob.glob('E:/nave/baixados/osm/sp_*.json')):
    for e in json.load(open(f,encoding='utf8')):
        k=(e['type'],e['id'])
        if k in ids: continue
        ids.add(k); t=e.get('tags',{})
        for q in ('building','building:part','highway','leisure','natural','landuse','waterway','railway','aeroway'):
            if q in t: T[q+(':'+t[q] if q in('leisure','natural','landuse','railway') else '')]+=1
        if 'highway' in t: hw[t['highway']]+=1
        if 'building' in t or 'building:part' in t:
            nb+=1; h=None
            try: h=float(str(t['height']).replace('m','').strip()) if 'height' in t else float(t['building:levels'])*3.1 if 'building:levels' in t else None
            except: pass
            if h: com+=1; hs.append(h); big.append((h,t.get('name','')))
            for q in t: tg[q]+=1
        b=e.get('bounds')
        if b: bb=[min(bb[0],b['minlat']),min(99 if bb[1]==99 else bb[1],b['minlon']),max(bb[2],b['maxlat']),max(bb[3],b['maxlon'])]
print(T.most_common(24)); print(hw.most_common(14)); print('predios',nb,'com altura',com,np.percentile(hs,[5,25,50,75,90,99,100]),bb); print(tg.most_common(14)); print(sorted(big,reverse=True)[:24])