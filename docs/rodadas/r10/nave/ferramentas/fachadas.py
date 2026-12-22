# junta cor+emissao e normal+rugosidade+metal das fachadas 4K em dois lotes
from PIL import Image
import numpy as np
b='E:/nave/projeto/assets/acg/'; o='E:/nave/projeto/assets/sp/'
for i,n in enumerate(['Facade024A','Facade018B','Facade020B','Facade006','Facade001','Facade021B','Facade023B']):
    g=lambda k:Image.open(f'{b}{n}/{n}_4K-JPG_{k}.jpg'); c=np.asarray(g('Color').convert('RGB'))
    try: e=np.asarray(g('Emission').convert('RGB')).max(2)
    except FileNotFoundError: e=np.zeros(c.shape[:2],np.uint8)
    nn=np.asarray(g('NormalGL').convert('RGB')); r=np.asarray(g('Roughness').convert('L')); m=np.asarray(g('Metalness').convert('L'))
    Image.fromarray(np.dstack([c,np.maximum(e,1)]),'RGBA').save(f'{o}f{i}c.webp',quality=90,method=2,exact=True); Image.fromarray(np.dstack([nn[...,0],nn[...,1],r,np.maximum(m,1)]),'RGBA').save(f'{o}f{i}n.webp',quality=92,method=2,exact=True); print(n,'emissao media',e.mean().round(1),'rug',r.mean().round(0),'metal',m.mean().round(0))