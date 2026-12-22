import json,sys,numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
b='E:/nave/projeto/assets/modelos/'
ims=[Image.open(b+p).convert('RGB').resize((700,700)) for p in ['island_tree_02/textures/island_tree_02_leaves_diff_4k.jpg','jacaranda_tree/textures/jacaranda_tree_leaves_diff_4k.jpg','island_tree_02/textures/island_tree_02_branches_diff_4k.jpg','jacaranda_tree/textures/jacaranda_tree_branches_diff_4k.jpg']]
W=Image.new('RGB',(1400,1400)); [W.paste(im,((i%2)*700,(i//2)*700)) for i,im in enumerate(ims)]; W.save('E:/nave/fotos/folhas.jpg',quality=88)
# estrutura das folhas: componentes conexos (ilhas) e tamanho
for d,k in [('island_tree_02',1),('jacaranda_tree',2)]:
    g=json.load(open(b+d+'/'+d+'.gltf' if False else b+d+'/'+[f for f in __import__('os').listdir(b+d) if f.endswith('.gltf')][0])); buf=np.fromfile(b+d+'/'+g['buffers'][0]['uri'],dtype=np.uint8)
    def acc(i):
        a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; t={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']]; n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); return np.frombuffer(buf,dtype=t,count=a['count']*n,offset=o).reshape(a['count'],n) if n>1 else np.frombuffer(buf,dtype=t,count=a['count'],offset=o)
    for p in g['meshes'][0]['primitives']:
        nm=g['materials'][p['material']]['name']; I=acc(p['indices']).astype(np.int64).reshape(-1,3); P=acc(p['attributes']['POSITION']); UV=acc(p['attributes']['TEXCOORD_0'])
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        n=len(P); e=np.concatenate([I[:,[0,1]],I[:,[1,2]]]); nc,lab=connected_components(coo_matrix((np.ones(len(e),bool),(e[:,0],e[:,1])),shape=(n,n)),directed=False)
        ct=np.bincount(lab[I[:,0]]); print(d,nm,'ilhas',nc,'tris/ilha mediana',np.median(ct),'max',ct.max(),'uv',UV.min(0),UV.max(0), list(p['attributes'].keys()))